# BoardLoft — Smart Bookmark Manager

Your links, beautifully organized. BoardLoft turns every new tab into a visual
bookmark workspace: organize links into **Pages** and colour-coded **Boards**,
drag & drop anything, quick-save with **Ctrl+Shift+Y**, and find any link
instantly with smart search. 100% local — no account, no tracking, no ads.

![BoardLoft new tab](publish-pack/screenshots/01-newtab-dark.png)

## Features

- **Pages & Boards** — unlimited pages, boards with colours and private flag; add, rename,
  delete, drag to reorder pages, boards and links (within and between boards)
- **Quick Save** — toolbar popup, `Ctrl+Shift+Y` anywhere, right-click menu (save page,
  save link, or save to a specific board), and one-click "Save all open tabs"
- **Smart Search** — press `/`, filter by all pages / this page / titles / URLs,
  Exact Match toggle, arrow keys + Enter
- **Privacy Mode** — one click blurs private boards for screen sharing;
  Shift+Click (or the 🕶 button) opens a link in Incognito
- **Import & Backup** — Chrome bookmarks, HTML bookmark files, TXT link lists,
  full JSON backup export/restore, duplicate skipping
- **Trash & Restore** — deleted links, boards and pages restore to their original place
- **Themes** — Dark Glass / Light, 10 gradient wallpapers, your own wallpaper image,
  accent colours, clock & greeting, web search box
- Links support notes and tags; favicons come from Chrome's built-in favicon service
  (no third-party icon server)
- Interface in English by default, with an optional বাংলা (Bangla) language in Settings

## Install (developer mode)

1. Download and unzip `boardloft-extension.zip` (or clone this repo).
2. Open `chrome://extensions` (Chrome) or `brave://extensions` (Brave).
3. Turn on **Developer mode**, click **Load unpacked**, select the folder.
4. Open a new tab — BoardLoft is your workspace. Pin the toolbar icon for quick save.
5. Optional: for Incognito opening, enable **Allow in Incognito** in the extension details.

## Permissions

`storage` (local data), `tabs` (quick-save current/all tabs), `bookmarks` (import only,
never modifies your Chrome bookmarks), `contextMenus` (right-click save), `favicon`
(site icons). No host permissions, no content scripts, no network requests.

## Tests

```bash
node tests/test-core.js                      # unit checks
NODE_PATH=<playwright-core path> node tests/qa-playwright.js   # headless browser checks
```

## Privacy

Everything is stored in `chrome.storage.local` on your device. See `privacy.html`
(canonical copy: https://boardloft.pages.dev/privacy).

Built by Moinul Islam. Original code and design; not affiliated with any other bookmark tool.
