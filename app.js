const DB_NAME = "cairn";
const STORE = "bookmarks";

let db = null;
let currentId = null;
let activeTag = null;
let editingId = null;

function openDB() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      const database = req.result;
      if (!database.objectStoreNames.contains(STORE)) {
        database.createObjectStore(STORE, { keyPath: "id" });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}
function tx(mode) { return db.transaction(STORE, mode).objectStore(STORE); }
function getAllBookmarks() {
  return new Promise((resolve, reject) => {
    const req = tx("readonly").getAll();
    req.onsuccess = () => resolve(req.result || []);
    req.onerror = () => reject(req.error);
  });
}
function getBookmark(id) {
  return new Promise((resolve, reject) => {
    const req = tx("readonly").get(id);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}
function putBookmark(b) {
  return new Promise((resolve, reject) => {
    const req = tx("readwrite").put(b);
    req.onsuccess = () => resolve(b);
    req.onerror = () => reject(req.error);
  });
}
function deleteBookmark(id) {
  return new Promise((resolve, reject) => {
    const req = tx("readwrite").delete(id);
    req.onsuccess = () => resolve();
    req.onerror = () => reject(req.error);
  });
}

function uid() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 8); }
function escapeHtml(str) {
  return String(str).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}
function hostOf(url) {
  try { return new URL(url).hostname.replace(/^www\./, ""); }
  catch { return url; }
}
function parseTags(raw) {
  return (raw || "").split(",").map(t => t.trim().toLowerCase()).filter(Boolean);
}
function formatDate(ts) {
  return new Date(ts).toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" });
}
function download(filename, content, type) {
  const blob = new Blob([content], { type: type || "text/plain;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url; a.download = filename; a.click();
  URL.revokeObjectURL(url);
}

const els = {
  list: document.getElementById("bookmark-list"),
  search: document.getElementById("search"),
  tagFilter: document.getElementById("tag-filter"),
  empty: document.getElementById("empty-state"),
  pane: document.getElementById("detail-pane"),
  title: document.getElementById("detail-title"),
  url: document.getElementById("detail-url"),
  tags: document.getElementById("detail-tags"),
  notes: document.getElementById("detail-notes"),
  meta: document.getElementById("detail-meta"),
  addBtn: document.getElementById("add-btn"),
  importBtn: document.getElementById("import-btn"),
  exportBtn: document.getElementById("export-btn"),
  copyUrl: document.getElementById("copy-url"),
  deleteBtn: document.getElementById("delete-bookmark"),
  modal: document.getElementById("modal"),
  modalTitle: document.getElementById("modal-title"),
  form: document.getElementById("bookmark-form"),
  formUrl: document.getElementById("form-url"),
  formTitle: document.getElementById("form-title"),
  formTags: document.getElementById("form-tags"),
  formNotes: document.getElementById("form-notes"),
  importFile: document.getElementById("import-file"),
};

function collectAllTags(bookmarks) {
  const set = new Set();
  for (const b of bookmarks) for (const t of (b.tags || [])) set.add(t);
  return [...set].sort();
}

function renderTagFilter(bookmarks) {
  const tags = collectAllTags(bookmarks);
  if (tags.length === 0) { els.tagFilter.innerHTML = ""; return; }
  els.tagFilter.innerHTML = tags.map(t => `
    <button data-tag="${escapeHtml(t)}" class="${activeTag === t ? "active" : ""}">${escapeHtml(t)}</button>
  `).join("");
  els.tagFilter.querySelectorAll("button").forEach(btn => {
    btn.addEventListener("click", () => {
      activeTag = activeTag === btn.dataset.tag ? null : btn.dataset.tag;
      renderList();
    });
  });
}

async function renderList() {
  const all = await getAllBookmarks();
  renderTagFilter(all);
  const f = els.search.value.trim().toLowerCase();
  const filtered = all
    .filter(b => {
      if (activeTag && !(b.tags || []).includes(activeTag)) return false;
      if (!f) return true;
      return (b.title || "").toLowerCase().includes(f)
          || (b.url || "").toLowerCase().includes(f)
          || (b.tags || []).some(t => t.includes(f));
    })
    .sort((a, b) => b.created - a.created);

  if (filtered.length === 0) {
    els.list.innerHTML = `<li style="padding:1rem;color:var(--ink-mute);font-size:.85rem">No bookmarks yet. Add one or import from your browser.</li>`;
    return;
  }

  els.list.innerHTML = filtered.map(b => `
    <li class="bookmark-item ${b.id === currentId ? "active" : ""}" data-id="${escapeHtml(b.id)}">
      <h4>${escapeHtml(b.title || hostOf(b.url))}</h4>
      <div class="host">${escapeHtml(hostOf(b.url))}</div>
    </li>
  `).join("");
  els.list.querySelectorAll(".bookmark-item").forEach(item => {
    item.addEventListener("click", () => openBookmark(item.dataset.id));
  });
}

async function openBookmark(id) {
  const b = await getBookmark(id);
  if (!b) return;
  currentId = id;
  els.title.textContent = b.title || hostOf(b.url);
  els.url.textContent = b.url;
  els.url.href = b.url;
  els.tags.innerHTML = (b.tags || []).map(t => `<span>${escapeHtml(t)}</span>`).join("");
  els.notes.textContent = b.notes || "";
  els.meta.textContent = `Saved ${formatDate(b.created)}`;
  els.empty.hidden = true;
  els.pane.hidden = false;
  await renderList();
}

function closeDetail() {
  currentId = null;
  els.pane.hidden = true;
  els.empty.hidden = false;
}

function openModal(bookmark) {
  editingId = bookmark ? bookmark.id : null;
  els.modalTitle.textContent = bookmark ? "Edit bookmark" : "Add bookmark";
  els.formUrl.value = bookmark?.url || "";
  els.formTitle.value = bookmark?.title || "";
  els.formTags.value = (bookmark?.tags || []).join(", ");
  els.formNotes.value = bookmark?.notes || "";
  els.modal.hidden = false;
  els.formUrl.focus();
}
function closeModal() {
  els.modal.hidden = true;
  editingId = null;
  els.form.reset();
}

els.form.addEventListener("submit", async (e) => {
  e.preventDefault();
  const now = Date.now();
  const existing = editingId ? await getBookmark(editingId) : null;
  const b = {
    id: editingId || uid(),
    url: els.formUrl.value.trim(),
    title: els.formTitle.value.trim(),
    tags: parseTags(els.formTags.value),
    notes: els.formNotes.value,
    created: existing?.created || now,
    updated: now,
  };
  await putBookmark(b);
  closeModal();
  await renderList();
  await openBookmark(b.id);
});

els.addBtn.addEventListener("click", () => openModal(null));
els.modal.querySelectorAll("[data-close]").forEach(el => el.addEventListener("click", closeModal));

els.importBtn.addEventListener("click", () => els.importFile.click());

els.importFile.addEventListener("change", async (e) => {
  const file = e.target.files?.[0];
  if (!file) return;
  const text = await file.text();
  const now = Date.now();
  let imported = 0;

  if (file.name.endsWith(".json")) {
    try {
      const data = JSON.parse(text);
      const items = Array.isArray(data) ? data : (data.bookmarks || []);
      for (const item of items) {
        if (!item.url) continue;
        await putBookmark({
          id: uid(), url: item.url, title: item.title || "",
          tags: (item.tags || []).map(t => String(t).toLowerCase()),
          notes: item.notes || "", created: item.created || now, updated: now,
        });
        imported++;
      }
    } catch (err) { alert("Invalid JSON file."); console.error(err); }
  } else {
    const parser = new DOMParser();
    const doc = parser.parseFromString(text, "text/html");
    const anchors = doc.querySelectorAll("a[href]");
    for (const a of anchors) {
      const url = a.getAttribute("href");
      if (!url || !/^https?:\/\//i.test(url)) continue;
      const title = (a.textContent || "").trim();
      const tagsRaw = a.getAttribute("tags") || "";
      const tags = parseTags(tagsRaw);
      await putBookmark({
        id: uid(), url, title, tags, notes: "", created: now, updated: now,
      });
      imported++;
    }
  }
  els.importFile.value = "";
  await renderList();
  alert(`Imported ${imported} bookmark${imported === 1 ? "" : "s"}.`);
});

function toNetscapeHTML(bookmarks) {
  const lines = bookmarks
    .sort((a, b) => a.created - b.created)
    .map(b => {
      const tagsAttr = (b.tags || []).length ? ` TAGS="${escapeHtml(b.tags.join(","))}"` : "";
      const title = escapeHtml(b.title || b.url);
      return `<DT><A HREF="${escapeHtml(b.url)}"${tagsAttr}>${title}</A>`;
    });
  return `<!DOCTYPE NETSCAPE-Bookmark-file-1>
<META HTTP-EQUIV="Content-Type" CONTENT="text/html; charset=UTF-8">
<TITLE>Bookmarks</TITLE>
<H1>Bookmarks</H1>
<DL><p>
${lines.join("\n")}
</DL><p>`;
}

els.exportBtn.addEventListener("click", async () => {
  const bookmarks = await getAllBookmarks();
  if (bookmarks.length === 0) { alert("No bookmarks to export."); return; }
  const date = new Date().toISOString().slice(0, 10);
  download(`cairn-${date}.html`, toNetscapeHTML(bookmarks), "text/html;charset=utf-8");
  download(`cairn-${date}.json`, JSON.stringify(bookmarks, null, 2), "application/json");
});

els.copyUrl.addEventListener("click", async () => {
  if (!currentId) return;
  const b = await getBookmark(currentId);
  if (!b) return;
  try {
    await navigator.clipboard.writeText(b.url);
    els.copyUrl.textContent = "Copied";
    setTimeout(() => (els.copyUrl.textContent = "Copy URL"), 1200);
  } catch { alert("Could not copy to clipboard."); }
});

els.deleteBtn.addEventListener("click", async () => {
  if (!currentId) return;
  if (!confirm("Delete this bookmark? This cannot be undone.")) return;
  await deleteBookmark(currentId);
  closeDetail();
  await renderList();
});

els.search.addEventListener("input", renderList);

(async function init() {
  document.getElementById("year").textContent = new Date().getFullYear();
  db = await openDB();
  await renderList();
})();
