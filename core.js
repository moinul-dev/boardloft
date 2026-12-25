/* BoardLoft core — shared by new tab, popup, options and background worker.
   All data lives in chrome.storage.local. No network, no account. */
(function (global) {
  'use strict';
  var STORAGE_KEY = 'boardloft_state_v1';
  var LEGACY_STORAGE_KEY = 'linkbasa_state_v1'; /* pre-rebrand installs */
  var BOARD_COLORS = ['#f59e0b', '#10b981', '#3b82f6', '#ec4899', '#8b5cf6', '#ef4444', '#14b8a6', '#f97316'];

  function uid() {
    return Date.now().toString(36) + Math.random().toString(36).slice(2, 9);
  }
  function link(title, url, note, tags) {
    return { id: uid(), title: title || url, url: url, note: note || '', tags: tags || [] };
  }
  function board(name, color, links, isPrivate) {
    return { id: uid(), name: name, color: color || BOARD_COLORS[0], private: !!isPrivate, links: links || [] };
  }
  function page(name, boards) {
    return { id: uid(), name: name, boards: boards || [] };
  }

  function defaultState() {
    return {
      version: 1,
      pages: [
        page('Home', [
          board('Daily', '#f59e0b', [
            link('YouTube', 'https://www.youtube.com'),
            link('Gmail', 'https://mail.google.com'),
            link('Google Drive', 'https://drive.google.com'),
            link('Google Calendar', 'https://calendar.google.com')
          ]),
          board('Work', '#10b981', [
            link('Notion', 'https://www.notion.so'),
            link('Slack', 'https://slack.com'),
            link('Trello', 'https://trello.com'),
            link('Zoom', 'https://zoom.us')
          ]),
          board('Watch Later', '#ec4899', [
            link('YouTube Watch Later', 'https://www.youtube.com/playlist?list=WL')
          ])
        ]),
        page('Work', [
          board('Projects', '#3b82f6', [
            link('Asana', 'https://asana.com'),
            link('Google Docs', 'https://docs.google.com')
          ]),
          board('Tools', '#8b5cf6', [
            link('Canva', 'https://www.canva.com'),
            link('ChatGPT', 'https://chatgpt.com')
          ]),
          board('Private', '#ef4444', [], true)
        ]),
        page('Learning', [
          board('Developer Hub', '#14b8a6', [
            link('GitHub', 'https://github.com'),
            link('MDN Web Docs', 'https://developer.mozilla.org'),
            link('Stack Overflow', 'https://stackoverflow.com')
          ]),
          board('Reading', '#f97316', [
            link('Wikipedia', 'https://www.wikipedia.org'),
            link('BBC News', 'https://www.bbc.com/news'),
            link('Medium', 'https://medium.com')
          ])
        ])
      ],
      trash: [],
      settings: {
        theme: 'dark',
        lang: 'en',
        accent: '#f59e0b',
        wallpaper: { type: 'gradient', value: 'aurora' },
        openInNewTab: true,
        exactSearch: false, searchScope: 'all',
        privacyBlur: false,
        showClock: true,
        showWebSearch: true,
        lastBoardId: null,
        activePageId: null,
        onboarded: false
      }
    };
  }

  function normalizeState(raw) {
    var d = defaultState();
    if (!raw || typeof raw !== 'object' || !Array.isArray(raw.pages)) return d;
    var s = {
      version: 1,
      pages: raw.pages,
      trash: Array.isArray(raw.trash) ? raw.trash : [],
      settings: Object.assign({}, d.settings, raw.settings || {})
    };
    s.pages.forEach(function (p) {
      p.id = p.id || uid(); p.name = p.name || 'Page'; p.boards = Array.isArray(p.boards) ? p.boards : [];
      p.boards.forEach(function (b) {
        b.id = b.id || uid(); b.name = b.name || 'Board'; b.color = b.color || BOARD_COLORS[0];
        b.private = !!b.private; b.links = Array.isArray(b.links) ? b.links : [];
        b.links.forEach(function (l) {
          l.id = l.id || uid(); l.title = l.title || l.url || ''; l.url = l.url || '';
          l.note = l.note || ''; l.tags = Array.isArray(l.tags) ? l.tags : [];
        });
      });
    });
    if (!s.pages.length) s.pages = d.pages;
    return s;
  }

  function hasChromeStorage() {
    return typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local;
  }
  function loadState() {
    if (hasChromeStorage()) {
      return new Promise(function (resolve) {
        chrome.storage.local.get([STORAGE_KEY, LEGACY_STORAGE_KEY], function (res) {
          resolve(normalizeState(res && (res[STORAGE_KEY] || res[LEGACY_STORAGE_KEY])));
        });
      });
    }
    try {
      var raw = global.localStorage && (global.localStorage.getItem(STORAGE_KEY) || global.localStorage.getItem(LEGACY_STORAGE_KEY));
      return Promise.resolve(normalizeState(raw ? JSON.parse(raw) : null));
    } catch (e) { return Promise.resolve(defaultState()); }
  }
  function saveState(state) {
    if (hasChromeStorage()) {
      return new Promise(function (resolve) {
        var obj = {}; obj[STORAGE_KEY] = state;
        chrome.storage.local.set(obj, function () { resolve(state); });
      });
    }
    try { global.localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch (e) {}
    return Promise.resolve(state);
  }

  function allBoards(state) {
    var out = [];
    state.pages.forEach(function (p) {
      p.boards.forEach(function (b) { out.push({ page: p, board: b }); });
    });
    return out;
  }
  function findBoard(state, boardId) {
    var found = null;
    allBoards(state).forEach(function (e) { if (e.board.id === boardId) found = e; });
    return found;
  }
  function findPage(state, pageId) {
    return state.pages.filter(function (p) { return p.id === pageId; })[0] || null;
  }
  function firstBoard(state) {
    var all = allBoards(state);
    return all.length ? all[0] : null;
  }
  function targetBoard(state) {
    return findBoard(state, state.settings.lastBoardId) || firstBoard(state);
  }

  function normalizeUrl(url) {
    url = String(url || '').trim();
    if (!url) return '';
    if (!/^[a-z][a-z0-9+.-]*:/i.test(url)) url = 'https://' + url;
    return url;
  }
  function isWebUrl(url) { return /^https?:\/\//i.test(String(url || '')); }
  function domainOf(url) {
    try { return new URL(url).hostname.replace(/^www\./, ''); } catch (e) { return String(url || ''); }
  }

  function addLink(state, boardId, data, dedupe) {
    var entry = findBoard(state, boardId) || targetBoard(state);
    if (!entry) return null;
    var url = normalizeUrl(data.url);
    if (!url) return null;
    if (dedupe && entry.board.links.some(function (l) { return l.url === url; })) return 'duplicate';
    var l = link(data.title || domainOf(url), url, data.note || '', data.tags || []);
    entry.board.links.push(l);
    state.settings.lastBoardId = entry.board.id;
    return l;
  }

  /* Move a link within/between boards. toIndex = insertion index in target
     board after removal (clamped). Returns true on success. */
  function moveLink(state, linkId, fromBoardId, toBoardId, toIndex) {
    var from = findBoard(state, fromBoardId), to = findBoard(state, toBoardId);
    if (!from || !to) return false;
    var idx = from.board.links.findIndex(function (l) { return l.id === linkId; });
    if (idx < 0) return false;
    var item = from.board.links.splice(idx, 1)[0];
    if (typeof toIndex !== 'number' || toIndex < 0) toIndex = to.board.links.length;
    if (toIndex > to.board.links.length) toIndex = to.board.links.length;
    to.board.links.splice(toIndex, 0, item);
    return true;
  }
  function moveBoard(state, boardId, pageId, toIndex) {
    var owner = null, idx = -1;
    state.pages.forEach(function (p) {
      var i = p.boards.findIndex(function (b) { return b.id === boardId; });
      if (i >= 0) { owner = p; idx = i; }
    });
    var dest = findPage(state, pageId) || owner;
    if (!owner || !dest) return false;
    var item = owner.boards.splice(idx, 1)[0];
    if (typeof toIndex !== 'number' || toIndex < 0 || toIndex > dest.boards.length) toIndex = dest.boards.length;
    dest.boards.splice(toIndex, 0, item);
    return true;
  }
  function movePage(state, pageId, toIndex) {
    var idx = state.pages.findIndex(function (p) { return p.id === pageId; });
    if (idx < 0) return false;
    var item = state.pages.splice(idx, 1)[0];
    if (typeof toIndex !== 'number' || toIndex < 0 || toIndex > state.pages.length) toIndex = state.pages.length;
    state.pages.splice(toIndex, 0, item);
    return true;
  }

  function deleteLink(state, boardId, linkId) {
    var entry = findBoard(state, boardId);
    if (!entry) return false;
    var idx = entry.board.links.findIndex(function (l) { return l.id === linkId; });
    if (idx < 0) return false;
    var item = entry.board.links.splice(idx, 1)[0];
    state.trash.unshift({ id: uid(), type: 'link', item: item, index: idx, pageId: entry.page.id, boardId: boardId, boardName: entry.board.name, deletedAt: Date.now() });
    return true;
  }
  function deleteBoard(state, pageId, boardId) {
    var p = findPage(state, pageId);
    if (!p) return false;
    var idx = p.boards.findIndex(function (b) { return b.id === boardId; });
    if (idx < 0) return false;
    var item = p.boards.splice(idx, 1)[0];
    state.trash.unshift({ id: uid(), type: 'board', item: item, index: idx, pageId: pageId, pageName: p.name, deletedAt: Date.now() });
    return true;
  }
  function deletePage(state, pageId) {
    if (state.pages.length <= 1) return false;
    var idx = state.pages.findIndex(function (p) { return p.id === pageId; });
    if (idx < 0) return false;
    var item = state.pages.splice(idx, 1)[0];
    state.trash.unshift({ id: uid(), type: 'page', item: item, index: idx, deletedAt: Date.now() });
    return true;
  }
  function restoreTrash(state, trashId) {
    var idx = state.trash.findIndex(function (t) { return t.id === trashId; });
    if (idx < 0) return false;
    var t = state.trash.splice(idx, 1)[0];
    if (t.type === 'link') {
      var entry = findBoard(state, t.boardId) || targetBoard(state);
      if (!entry) return false;
      entry.board.links.splice(Math.min(t.index == null ? entry.board.links.length : t.index, entry.board.links.length), 0, t.item);
    } else if (t.type === 'board') {
      var p = findPage(state, t.pageId) || state.pages[0];
      p.boards.splice(Math.min(t.index == null ? p.boards.length : t.index, p.boards.length), 0, t.item);
    } else if (t.type === 'page') {
      state.pages.splice(Math.min(t.index == null ? state.pages.length : t.index, state.pages.length), 0, t.item);
    }
    return true;
  }

  function searchLinks(state, query, exact, scope, currentPageId) {
    query = String(query || '').trim().toLowerCase();
    if (!query) return [];
    var results = [];
    allBoards(state).forEach(function (e) {
      if (scope === 'page' && e.page.id !== currentPageId) return;
      e.board.links.forEach(function (l) {
        var hay = scope === 'title' ? l.title.toLowerCase()
          : scope === 'url' ? (l.url + ' ' + domainOf(l.url)).toLowerCase()
          : [l.title, l.url, domainOf(l.url), l.note, (l.tags || []).join(' ')].join(' ').toLowerCase();
        var match = exact
          ? (l.title.toLowerCase() === query || l.url.toLowerCase() === query ||
             domainOf(l.url).toLowerCase() === query || hay.split(/\s+/).indexOf(query) >= 0)
          : hay.indexOf(query) >= 0;
        if (match) results.push({ link: l, board: e.board, page: e.page });
      });
    });
    return results;
  }

  /* ---------- Import parsers (pure, testable) ---------- */
  function decodeEntities(s) {
    return String(s || '')
      .replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>')
      .replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'")
      .replace(/&#(\d+);/g, function (m, n) { return String.fromCharCode(+n); });
  }
  /* Netscape bookmark HTML: folders (<H3>) become boards. */
  function parseBookmarkHtml(html) {
    var boards = [], current = null;
    var tokenRe = /<h3[^>]*>([^<]*)<\/h3>|<a\s+[^>]*href="([^"]+)"[^>]*>([^<]*)<\/a>/gi;
    var m;
    while ((m = tokenRe.exec(String(html || ''))) !== null) {
      if (m[1] !== undefined) {
        current = board(decodeEntities(m[1]).trim() || 'Imported', BOARD_COLORS[boards.length % BOARD_COLORS.length], []);
        boards.push(current);
      } else if (m[2] && isWebUrl(m[2])) {
        if (!current) {
          current = board('Imported', BOARD_COLORS[0], []);
          boards.push(current);
        }
        current.links.push(link(decodeEntities(m[3]).trim() || domainOf(m[2]), m[2]));
      }
    }
    return boards.filter(function (b) { return b.links.length; });
  }
  function parseTxtUrls(text) {
    var links = [];
    String(text || '').split(/\r?\n/).forEach(function (line) {
      line = line.trim();
      if (!line) return;
      var parts = line.split(/\s*[|\t]\s*/);
      var urlPart = parts.filter(function (p) { return /^(https?:\/\/)?[\w-]+(\.[\w-]+)+/.test(p); })[0];
      if (!urlPart) return;
      var url = normalizeUrl(urlPart);
      var title = parts.length > 1 && parts[0] !== urlPart ? parts[0] : domainOf(url);
      links.push(link(title, url));
    });
    return links;
  }
  /* Chrome bookmarks tree -> boards (folders with links). */
  function boardsFromBookmarkTree(nodes) {
    var boards = [];
    function walk(node, folderName) {
      if (!node) return;
      if (node.url && isWebUrl(node.url)) {
        var name = folderName || 'Imported';
        var b = boards.filter(function (x) { return x.name === name; })[0];
        if (!b) { b = board(name, BOARD_COLORS[boards.length % BOARD_COLORS.length], []); boards.push(b); }
        b.links.push(link(node.title || domainOf(node.url), node.url));
      }
      (node.children || []).forEach(function (c) {
        walk(c, c.children ? (c.title || folderName) : folderName);
      });
    }
    (nodes || []).forEach(function (n) { walk(n, null); });
    return boards.filter(function (b) { return b.links.length; });
  }
  function importBoards(state, boards, pageName, dedupe) {
    var existing = {};
    if (dedupe) allBoards(state).forEach(function (e) {
      e.board.links.forEach(function (l) { existing[l.url] = true; });
    });
    var added = 0, skipped = 0;
    var clean = boards.map(function (b) {
      var links = b.links.filter(function (l) {
        if (dedupe && existing[l.url]) { skipped++; return false; }
        existing[l.url] = true; added++; return true;
      });
      return board(b.name, b.color, links, b.private);
    }).filter(function (b) { return b.links.length; });
    if (clean.length) state.pages.push(page(pageName || 'Imported', clean));
    return { added: added, skipped: skipped, boards: clean.length };
  }
  function exportJson(state) {
    return JSON.stringify({ app: 'BoardLoft', exportedAt: new Date().toISOString(), state: state }, null, 2);
  }
  function parseBackupJson(text) {
    var data = JSON.parse(text);
    var raw = data && data.state ? data.state : data;
    if (!raw || !Array.isArray(raw.pages)) throw new Error('Not a BoardLoft backup file');
    return normalizeState(raw);
  }
  function countLinks(state) {
    return allBoards(state).reduce(function (n, e) { return n + e.board.links.length; }, 0);
  }

  var api = {
    STORAGE_KEY: STORAGE_KEY, LEGACY_STORAGE_KEY: LEGACY_STORAGE_KEY, BOARD_COLORS: BOARD_COLORS,
    uid: uid, link: link, board: board, page: page,
    defaultState: defaultState, normalizeState: normalizeState,
    loadState: loadState, saveState: saveState,
    allBoards: allBoards, findBoard: findBoard, findPage: findPage,
    firstBoard: firstBoard, targetBoard: targetBoard,
    normalizeUrl: normalizeUrl, isWebUrl: isWebUrl, domainOf: domainOf,
    addLink: addLink, moveLink: moveLink, moveBoard: moveBoard, movePage: movePage,
    deleteLink: deleteLink, deleteBoard: deleteBoard, deletePage: deletePage,
    restoreTrash: restoreTrash, searchLinks: searchLinks,
    parseBookmarkHtml: parseBookmarkHtml, parseTxtUrls: parseTxtUrls,
    boardsFromBookmarkTree: boardsFromBookmarkTree, importBoards: importBoards,
    exportJson: exportJson, parseBackupJson: parseBackupJson, countLinks: countLinks
  };
  global.BoardLoftCore = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof self !== 'undefined' ? self : this);
