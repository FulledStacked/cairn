# Cairn

*A local-first bookmark manager that lives in your browser.*

Part of [Understory Studio](https://FulledStacked.github.io/understory).

## What it is

Cairn is a small bookmark manager that runs entirely in your browser. No account, no
server, no tracking. Your bookmarks live in your browser's IndexedDB — and you can
export them to HTML (importable by Chrome/Firefox/Edge) or JSON at any time.

## Features

- Local-first. No server, no account, no cloud.
- Import from a Netscape bookmarks HTML file (the format browsers export) or a Cairn JSON file.
- Export to both HTML (browser-ready) and JSON (backup/portability).
- Tags with filtering.
- Instant search across title, URL, and tags.
- Manual add/edit with notes field.
- Same aesthetic as Fieldnotes: cream, ink, moss.

## How to use

1. Open the app at `https://FulledStacked.github.io/cairn/`
2. Click **Add bookmark** to create one manually
3. Or click **Import** and drop the `.html` file your browser exported
4. Filter by tag or search by keyword
5. Click **Export** to download both `.html` and `.json` backups

## Tech

- Vanilla HTML/CSS/JS
- IndexedDB for storage
- No build step, no dependencies, no framework

## Licence

MIT — see [LICENSE](LICENSE)
