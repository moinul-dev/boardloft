/* BoardLoft new-tab workspace */
(function () {
  'use strict';
  var C = window.BoardLoftCore;
  var I = window.BoardLoftI18n;
  var state = null;
  var activePageId = null;
  var searchSelection = 0;
  var WALLPAPERS = {
    aurora: 'radial-gradient(1100px 600px at 15% -10%, rgba(16,185,129,.55), transparent 60%), radial-gradient(1000px 650px at 90% 0%, rgba(59,130,246,.5), transparent 60%), radial-gradient(900px 700px at 50% 115%, rgba(245,158,11,.38), transparent 60%), linear-gradient(160deg, #0b1226, #101a33 55%, #0a0f1e)',
    sunset: 'radial-gradient(1000px 600px at 80% -10%, rgba(236,72,153,.55), transparent 60%), radial-gradient(900px 650px at 10% 110%, rgba(249,115,22,.5), transparent 60%), linear-gradient(160deg, #1d1033, #2b1230 55%, #170d24)',
    ocean: 'radial-gradient(1000px 620px at 20% -10%, rgba(20,184,166,.5), transparent 60%), radial-gradient(900px 600px at 95% 100%, rgba(37,99,235,.55), transparent 60%), linear-gradient(165deg, #06202b, #082f3f 55%, #051824)',
    grape: 'radial-gradient(1000px 620px at 85% -10%, rgba(139,92,246,.6), transparent 60%), radial-gradient(900px 600px at 5% 105%, rgba(59,130,246,.45), transparent 60%), linear-gradient(160deg, #150f2e, #1e1542 55%, #100b22)',
    lightSky: 'radial-gradient(1000px 600px at 15% -10%, rgba(125,211,252,.8), transparent 60%), radial-gradient(900px 650px at 90% 110%, rgba(253,224,171,.9), transparent 60%), linear-gradient(160deg, #eef6ff, #f7fbff 55%, #fff7e8)',
    rose: 'radial-gradient(1000px 620px at 15% -10%, rgba(244,63,94,.55), transparent 60%), radial-gradient(900px 600px at 95% 105%, rgba(168,85,247,.5), transparent 60%), linear-gradient(160deg, #240a18, #33102a 55%, #1a0814)',
    forest: 'radial-gradient(1000px 620px at 85% -10%, rgba(34,197,94,.45), transparent 60%), radial-gradient(900px 600px at 5% 105%, rgba(13,148,136,.5), transparent 60%), linear-gradient(160deg, #071a12, #0b2a1c 55%, #06140d)',
    lightRose: 'radial-gradient(1000px 600px at 15% -10%, rgba(253,186,200,.9), transparent 60%), radial-gradient(900px 650px at 90% 110%, rgba(221,214,254,.95), transparent 60%), linear-gradient(160deg, #fff5f7, #fdfaff 55%, #fffaf0)',
    lightPeach: 'radial-gradient(1000px 600px at 85% -10%, rgba(254,215,170,.95), transparent 60%), radial-gradient(900px 650px at 5% 110%, rgba(254,240,138,.8), transparent 60%), linear-gradient(160deg, #fffaf2, #fffdf7 55%, #fefce8)',
    lightMint: 'radial-gradient(1000px 600px at 85% -10%, rgba(167,243,208,.9), transparent 60%), radial-gradient(900px 650px at 5% 110%, rgba(191,219,254,.9), transparent 60%), linear-gradient(160deg, #f2fbf6, #f8fcff 55%, #fdfdf5)'
  };

  function t(key) { return I.t(state.settings.lang, key); }
  function $(id) { return document.getElementById(id); }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function save() { return C.saveState(state); }
  function toast(msg) {
    var el = $('toast');
    el.textContent = msg;
    el.classList.remove('hidden');
    clearTimeout(toast._timer);
    toast._timer = setTimeout(function () { el.classList.add('hidden'); }, 3400);
  }
  function faviconUrl(url) {
    try {
      if (typeof chrome !== 'undefined' && chrome.runtime && chrome.runtime.getURL) {
        return chrome.runtime.getURL('_favicon/?pageUrl=' + encodeURIComponent(url) + '&size=32');
      }
    } catch (e) {}
    return '';
  }
  function faviconHtml(l) {
    var letter = esc((C.domainOf(l.url) || '?').charAt(0).toUpperCase());
    var src = faviconUrl(l.url);
    if (!src) return '<span class="favicon-wrap"><span class="favicon-letter">' + letter + '</span></span>';
    return '<span class="favicon-wrap"><span class="favicon-letter">' + letter + '</span>' +
      '<img class="fav-img" src="' + esc(src) + '" alt="" style="position:absolute"></span>';
  }
  function openLink(l) {
    if (state.settings.openInNewTab) window.open(l.url, '_blank', 'noopener');
    else window.location.href = l.url;
  }
  function openIncognito(l) {
    function fail() { toast(t('incognitoFailed')); }
    try {
      chrome.windows.create({ url: l.url, incognito: true }, function (win) {
        if (chrome.runtime.lastError || !win) fail();
      });
    } catch (e) { fail(); }
  }

  /* ---------- render ---------- */
  function applySettings() {
    var s = state.settings;
    document.body.classList.toggle('light', s.theme === 'light');
    document.body.classList.toggle('privacy-on', !!s.privacyBlur);
    document.documentElement.style.setProperty('--accent', s.accent);
    var wp = $('wallpaper');
    if (s.wallpaper && s.wallpaper.type === 'image' && s.wallpaper.value) {
      wp.style.background = 'url(' + s.wallpaper.value + ') center/cover no-repeat';
    } else {
      var key = (s.wallpaper && s.wallpaper.value) || 'aurora';
      wp.style.background = WALLPAPERS[key] || WALLPAPERS.aurora;
    }
    $('tagline').textContent = t('tagline');
    $('search').placeholder = t('searchPlaceholder');
    $('exactText').textContent = t('exact');
    var scopeSel = $('searchScope');
    var scopeVal = s.searchScope || 'all';
    scopeSel.innerHTML = [['all', t('scopeAll')], ['page', t('scopePage')], ['title', t('scopeTitle')], ['url', t('scopeUrl')]]
      .map(function (o) { return '<option value="' + o[0] + '"' + (o[0] === scopeVal ? ' selected' : '') + '>' + esc(o[1]) + '</option>'; }).join('');
    $('exactToggle').checked = !!s.exactSearch;
    $('webSearch').placeholder = t('webSearchPlaceholder');
    $('hero').style.display = (s.showClock || s.showWebSearch) ? '' : 'none';
    $('clock').style.display = s.showClock ? '' : 'none';
    $('greeting').style.display = s.showClock ? '' : 'none';
    $('webSearchForm').style.display = s.showWebSearch ? '' : 'none';
    $('btnPrivacy').textContent = s.privacyBlur ? '🙈' : '👁';
    $('btnPrivacy').title = t('privacy');
    $('btnPrivacy').classList.toggle('active', !!s.privacyBlur);
    $('btnLang').textContent = s.lang === 'bn' ? '🌐 বাংলা' : '🌐 EN';
    $('btnTheme').textContent = s.theme === 'light' ? '🌙' : '☀️';
    $('btnTheme').title = t('theme');
    $('btnTrash').textContent = '🗑' + (state.trash.length ? ' ' + state.trash.length : '');
    $('btnTrash').title = t('trash');
    $('btnHelp').title = t('help');
    $('btnSettings').textContent = '⚙️';
    $('btnSettings').title = t('settings');
    $('btnAddPage').textContent = '+ ' + t('addPage');
    $('btnAddBoard').textContent = '+ ' + t('addBoard');
    $('footerNote').textContent = 'BoardLoft · ' + t('privacyNote');
    if (!s.onboarded) {
      $('onboarding').classList.remove('hidden');
      $('onboardingText').textContent = t('onboarding');
      $('btnOnboardingOk').textContent = t('gotIt');
    } else $('onboarding').classList.add('hidden');
    document.documentElement.lang = s.lang === 'bn' ? 'bn' : 'en';
  }

  function activePage() {
    return C.findPage(state, activePageId) || state.pages[0];
  }

  function renderPages() {
    var wrap = $('pageTabs');
    wrap.innerHTML = '';
    state.pages.forEach(function (p) {
      var tab = document.createElement('div');
      tab.className = 'page-tab' + (p.id === activePage().id ? ' active' : '');
      tab.draggable = true;
      tab.dataset.pageId = p.id;
      tab.title = t('dragHint');
      tab.innerHTML = '<span>' + esc(p.name) + '</span>' +
        '<span class="tab-actions">' +
        '<button data-act="rename" title="' + esc(t('rename')) + '">✏️</button>' +
        '<button data-act="delete" title="' + esc(t('delete')) + '">✕</button></span>';
      tab.addEventListener('click', function (ev) {
        var act = ev.target.dataset && ev.target.dataset.act;
        if (act === 'rename') { pageModal(p); return; }
        if (act === 'delete') { deletePageFlow(p); return; }
        activePageId = p.id;
        state.settings.activePageId = p.id;
        save(); render();
      });
      tab.addEventListener('dragstart', function (ev) {
        ev.dataTransfer.setData('text/boardloft-page', p.id);
        ev.dataTransfer.effectAllowed = 'move';
      });
      tab.addEventListener('dragover', function (ev) {
        if (!ev.dataTransfer.types.includes('text/boardloft-page')) return;
        ev.preventDefault(); tab.classList.add('drag-over');
      });
      tab.addEventListener('dragleave', function () { tab.classList.remove('drag-over'); });
      tab.addEventListener('drop', function (ev) {
        ev.preventDefault(); tab.classList.remove('drag-over');
        var draggedId = ev.dataTransfer.getData('text/boardloft-page');
        var idx = state.pages.findIndex(function (x) { return x.id === p.id; });
        if (draggedId && C.movePage(state, draggedId, idx)) { save(); render(); }
      });
      wrap.appendChild(tab);
    });
  }

  function linkItemHtml(l, boardId) {
    var tags = (l.tags || []).length ? '<div class="link-tags">' + esc(l.tags.map(function (x) { return '#' + x; }).join(' ')) + '</div>' : '';
    return faviconHtml(l) +
      '<div class="link-text"><div class="link-title">' + esc(l.title) + '</div>' +
      '<div class="link-domain">' + esc(C.domainOf(l.url)) + (l.note ? ' · ' + esc(l.note) : '') + '</div>' + tags + '</div>' +
      '<div class="link-actions">' +
      '<button class="icon-btn" data-act="copy" title="' + esc(t('copyUrl')) + '">⧉</button>' +
      '<button class="icon-btn" data-act="incognito" title="' + esc(t('openIncognito')) + '">🕶</button>' +
      '<button class="icon-btn" data-act="edit" title="' + esc(t('edit')) + '">✏️</button>' +
      '<button class="icon-btn" data-act="delete" title="' + esc(t('delete')) + '">✕</button></div>';
  }

  function renderBoards() {
    var wrap = $('boards');
    wrap.innerHTML = '';
    var p = activePage();
    p.boards.forEach(function (b) {
      var el = document.createElement('section');
      el.className = 'board' + (b.private ? ' private' : '');
      el.dataset.boardId = b.id;
      el.style.setProperty('--board-color', b.color);
      el.innerHTML =
        '<div class="board-head">' +
        '<span class="board-grip" draggable="true" title="' + esc(t('dragHint')) + '">⠿</span>' +
        '<span class="board-dot"></span>' +
        '<span class="board-name">' + esc(b.name) + '</span>' +
        (b.private ? '<span class="lock-badge" title="' + esc(t('privateBoard')) + '">🔒</span>' : '') +
        '<span class="board-count">' + b.links.length + '</span>' +
        '<span class="board-actions">' +
        '<button class="icon-btn" data-act="add" title="' + esc(t('addLink')) + '">＋</button>' +
        '<button class="icon-btn" data-act="edit" title="' + esc(t('edit')) + '">✏️</button>' +
        '<button class="icon-btn" data-act="delete" title="' + esc(t('delete')) + '">✕</button>' +
        '</span></div><div class="board-links"></div>';
      var list = el.querySelector('.board-links');
      if (!b.links.length) list.innerHTML = '<div class="empty-board">' + esc(t('emptyBoard')) + '</div>';
      b.links.forEach(function (l) {
        var item = document.createElement('div');
        item.className = 'link-item';
        item.draggable = true;
        item.dataset.linkId = l.id;
        item.title = l.url;
        item.innerHTML = linkItemHtml(l, b.id);
        item.addEventListener('click', function (ev) {
          var act = ev.target.dataset && ev.target.dataset.act;
          if (act === 'copy') {
            if (navigator.clipboard) navigator.clipboard.writeText(l.url);
            toast(t('copied')); return;
          }
          if (act === 'incognito') { openIncognito(l); return; }
          if (act === 'edit') { linkModal(b, l); return; }
          if (act === 'delete') {
            C.deleteLink(state, b.id, l.id); save(); render(); return;
          }
          if (ev.shiftKey) openIncognito(l); else openLink(l);
        });
        item.addEventListener('dragstart', function (ev) {
          ev.dataTransfer.setData('text/boardloft-link', JSON.stringify({ linkId: l.id, fromBoardId: b.id }));
          ev.dataTransfer.effectAllowed = 'move';
          item.classList.add('dragging');
        });
        item.addEventListener('dragend', function () { item.classList.remove('dragging'); clearDropMarks(); });
        list.appendChild(item);
      });
      el.querySelector('.board-head').addEventListener('click', function (ev) {
        var act = ev.target.dataset && ev.target.dataset.act;
        if (act === 'add') linkModal(b, null);
        else if (act === 'edit') boardModal(p, b);
        else if (act === 'delete') {
          if (confirm(t('deleteBoardConfirm'))) { C.deleteBoard(state, p.id, b.id); save(); render(); }
        }
      });
      var grip = el.querySelector('.board-grip');
      grip.addEventListener('dragstart', function (ev) {
        ev.dataTransfer.setData('text/boardloft-board', b.id);
        ev.dataTransfer.effectAllowed = 'move';
      });
      el.addEventListener('dragover', function (ev) {
        var types = ev.dataTransfer.types;
        if (types.includes('text/boardloft-link') || types.includes('text/boardloft-board')) {
          ev.preventDefault();
          el.classList.add('drag-over');
          if (types.includes('text/boardloft-link')) markDropPosition(el, ev.clientY);
        }
      });
      el.addEventListener('dragleave', function (ev) {
        if (!el.contains(ev.relatedTarget)) { el.classList.remove('drag-over'); clearDropMarks(); }
      });
      el.addEventListener('drop', function (ev) {
        ev.preventDefault();
        el.classList.remove('drag-over');
        var linkData = ev.dataTransfer.getData('text/boardloft-link');
        var boardId = ev.dataTransfer.getData('text/boardloft-board');
        clearDropMarks();
        if (linkData) {
          var d = JSON.parse(linkData);
          var idx = dropIndex(el, ev.clientY, d.linkId);
          if (C.moveLink(state, d.linkId, d.fromBoardId, b.id, idx)) { save(); render(); }
        } else if (boardId) {
          var bIdx = p.boards.findIndex(function (x) { return x.id === b.id; });
          if (C.moveBoard(state, boardId, p.id, bIdx)) { save(); render(); }
        }
      });
      wrap.appendChild(el);
    });
  }

  function clearDropMarks() {
    document.querySelectorAll('.drop-before,.drop-after').forEach(function (n) {
      n.classList.remove('drop-before', 'drop-after');
    });
  }
  function markDropPosition(boardEl, clientY) {
    clearDropMarks();
    var items = boardEl.querySelectorAll('.link-item');
    for (var i = 0; i < items.length; i++) {
      var r = items[i].getBoundingClientRect();
      if (clientY < r.top + r.height / 2) { items[i].classList.add('drop-before'); return; }
    }
    if (items.length) items[items.length - 1].classList.add('drop-after');
  }
  function dropIndex(boardEl, clientY, draggedLinkId) {
    var items = Array.prototype.slice.call(boardEl.querySelectorAll('.link-item'))
      .filter(function (n) { return n.dataset.linkId !== draggedLinkId; });
    for (var i = 0; i < items.length; i++) {
      var r = items[i].getBoundingClientRect();
      if (clientY < r.top + r.height / 2) return i;
    }
    return items.length;
  }

  function render() {
    applySettings();
    renderPages();
    renderBoards();
    if ($('search').value.trim()) renderSearch();
  }


  function matchWallpaperToTheme() {
    var s = state.settings;
    if (!s.wallpaper || s.wallpaper.type !== 'gradient') return;
    var isLightWp = String(s.wallpaper.value).indexOf('light') === 0;
    if (s.theme === 'light' && !isLightWp) s.wallpaper = { type: 'gradient', value: 'lightSky' };
    if (s.theme === 'dark' && isLightWp) s.wallpaper = { type: 'gradient', value: 'aurora' };
  }

  /* ---------- clock ---------- */
  function tickClock() {
    var now = new Date();
    var hh = now.getHours(), mm = String(now.getMinutes()).padStart(2, '0');
    var h12 = hh % 12 || 12;
    $('clock').textContent = h12 + ':' + mm;
    var greet = hh < 5 ? 'goodNight' : hh < 12 ? 'goodMorning' : hh < 17 ? 'goodAfternoon' : hh < 21 ? 'goodEvening' : 'goodNight';
    var dateStr = now.toLocaleDateString(state.settings.lang === 'bn' ? 'bn-BD' : 'en-GB',
      { weekday: 'long', day: 'numeric', month: 'long' });
    $('greeting').textContent = t(greet) + ' · ' + dateStr;
  }

  /* ---------- search ---------- */
  function renderSearch() {
    var q = $('search').value.trim();
    var box = $('searchResults');
    if (!q) { box.classList.add('hidden'); box.innerHTML = ''; return; }
    var results = C.searchLinks(state, q, state.settings.exactSearch, state.settings.searchScope || 'all', activePage().id);
    if (searchSelection >= results.length) searchSelection = Math.max(0, results.length - 1);
    box.classList.remove('hidden');
    var html = '<div class="sr-head">' + results.length + ' ' + esc(t('resultsFor')) + '</div>';
    if (!results.length) html += '<div class="empty-board">' + esc(t('noResults')) + '</div>';
    results.slice(0, 30).forEach(function (r, i) {
      html += '<div class="sr-item' + (i === searchSelection ? ' selected' : '') + '" data-i="' + i + '">' +
        faviconHtml(r.link) +
        '<div class="link-text"><div class="link-title">' + esc(r.link.title) + '</div>' +
        '<div class="link-domain">' + esc(C.domainOf(r.link.url)) + '</div></div>' +
        '<span class="sr-where">' + esc(r.page.name) + ' / ' + esc(r.board.name) + '</span></div>';
    });
    box.innerHTML = html;
    box.querySelectorAll('.sr-item').forEach(function (node) {
      node.addEventListener('click', function (ev) {
        var l = results[+node.dataset.i].link;
        if (ev.shiftKey) openIncognito(l); else openLink(l);
      });
    });
    box._results = results;
  }

  /* ---------- modals ---------- */
  function openModal(html) {
    $('modal').innerHTML = html;
    $('modalBackdrop').classList.remove('hidden');
    var first = $('modal').querySelector('input[type="text"],input[type="url"]');
    if (first) { first.focus(); first.select(); }
  }
  function closeModal() {
    $('modalBackdrop').classList.add('hidden');
    $('modal').innerHTML = '';
  }
  $('modalBackdrop').addEventListener('click', function (ev) {
    if (ev.target === $('modalBackdrop')) closeModal();
  });

  function linkModal(boardObj, existing) {
    var l = existing || { title: '', url: '', note: '', tags: [] };
    openModal(
      '<h2>' + esc(existing ? t('edit') : t('addLink')) + ' · ' + esc(boardObj.name) + '</h2>' +
      '<div class="field"><label>' + esc(t('linkUrl')) + '</label><input type="url" id="fUrl" value="' + esc(l.url) + '" placeholder="https://example.com"></div>' +
      '<div class="field"><label>' + esc(t('linkTitle')) + '</label><input type="text" id="fTitle" value="' + esc(l.title) + '"></div>' +
      '<div class="field"><label>' + esc(t('linkNote')) + '</label><input type="text" id="fNote" value="' + esc(l.note) + '"></div>' +
      '<div class="field"><label>' + esc(t('linkTags')) + '</label><input type="text" id="fTags" value="' + esc((l.tags || []).join(', ')) + '"></div>' +
      '<div class="modal-actions"><button class="cancel-btn" id="mCancel">' + esc(t('cancel')) + '</button>' +
      '<button class="primary-btn" id="mSave">' + esc(t('save')) + '</button></div>');
    $('mCancel').onclick = closeModal;
    $('mSave').onclick = function () {
      var url = C.normalizeUrl($('fUrl').value);
      if (!url) { $('fUrl').focus(); return; }
      var data = {
        url: url,
        title: $('fTitle').value.trim() || C.domainOf(url),
        note: $('fNote').value.trim(),
        tags: $('fTags').value.split(',').map(function (x) { return x.trim().replace(/^#/, ''); }).filter(Boolean)
      };
      if (existing) Object.assign(existing, data);
      else C.addLink(state, boardObj.id, data, false);
      save(); closeModal(); render();
    };
  }

  function boardModal(pageObj, existing) {
    var b = existing || { name: '', color: C.BOARD_COLORS[pageObj.boards.length % C.BOARD_COLORS.length], private: false };
    var selectedColor = b.color;
    openModal(
      '<h2>' + esc(existing ? t('edit') : t('addBoard')) + '</h2>' +
      '<div class="field"><label>' + esc(t('boardName')) + '</label><input type="text" id="fName" value="' + esc(b.name) + '"></div>' +
      '<div class="field"><label>' + esc(t('boardColor')) + '</label><div class="color-row" id="fColors">' +
      C.BOARD_COLORS.map(function (c) {
        return '<span class="color-swatch' + (c === selectedColor ? ' selected' : '') + '" data-color="' + c + '" style="background:' + c + '"></span>';
      }).join('') + '</div></div>' +
      '<div class="switch-row"><span>🔒 ' + esc(t('privateBoard')) + '</span><input type="checkbox" id="fPrivate"' + (b.private ? ' checked' : '') + '></div>' +
      '<div class="modal-actions"><button class="cancel-btn" id="mCancel">' + esc(t('cancel')) + '</button>' +
      '<button class="primary-btn" id="mSave">' + esc(t('save')) + '</button></div>');
    $('fColors').addEventListener('click', function (ev) {
      if (!ev.target.dataset.color) return;
      selectedColor = ev.target.dataset.color;
      $('fColors').querySelectorAll('.color-swatch').forEach(function (n) {
        n.classList.toggle('selected', n.dataset.color === selectedColor);
      });
    });
    $('mCancel').onclick = closeModal;
    $('mSave').onclick = function () {
      var name = $('fName').value.trim();
      if (!name) { $('fName').focus(); return; }
      if (existing) {
        existing.name = name; existing.color = selectedColor; existing.private = $('fPrivate').checked;
      } else {
        pageObj.boards.push(C.board(name, selectedColor, [], $('fPrivate').checked));
      }
      save(); closeModal(); render();
    };
  }

  function pageModal(existing) {
    openModal(
      '<h2>' + esc(existing ? t('rename') : t('addPage')) + '</h2>' +
      '<div class="field"><label>' + esc(t('pageName')) + '</label><input type="text" id="fName" value="' + esc(existing ? existing.name : '') + '"></div>' +
      '<div class="modal-actions"><button class="cancel-btn" id="mCancel">' + esc(t('cancel')) + '</button>' +
      '<button class="primary-btn" id="mSave">' + esc(t('save')) + '</button></div>');
    $('mCancel').onclick = closeModal;
    $('mSave').onclick = function () {
      var name = $('fName').value.trim();
      if (!name) { $('fName').focus(); return; }
      if (existing) existing.name = name;
      else {
        var p = C.page(name, [C.board(t('addBoard'), C.BOARD_COLORS[0], [])]);
        state.pages.push(p);
        activePageId = p.id;
      }
      save(); closeModal(); render();
    };
  }

  function deletePageFlow(p) {
    if (state.pages.length <= 1) { toast(t('lastPage')); return; }
    if (!confirm(t('deletePageConfirm'))) return;
    C.deletePage(state, p.id);
    activePageId = state.pages[0].id;
    save(); render();
  }

  function trashModal() {
    var html = '<h2>🗑 ' + esc(t('trash')) + '</h2>';
    if (!state.trash.length) html += '<div class="empty-board">' + esc(t('trashEmpty')) + '</div>';
    state.trash.forEach(function (item) {
      var title = item.item.title || item.item.name || '';
      var sub = item.type + (item.boardName ? ' · ' + t('deletedFrom') + ' ' + item.boardName : '') +
        (item.pageName ? ' · ' + t('deletedFrom') + ' ' + item.pageName : '') +
        ' · ' + new Date(item.deletedAt).toLocaleDateString();
      html += '<div class="trash-item"><div class="t-text"><div class="t-title">' + esc(title) + '</div>' +
        '<div class="t-sub">' + esc(sub) + '</div></div>' +
        '<button class="small-btn" data-restore="' + item.id + '">' + esc(t('restore')) + '</button>' +
        '<button class="small-btn danger" data-purge="' + item.id + '">' + esc(t('deleteForever')) + '</button></div>';
    });
    html += '<div class="modal-actions">' +
      (state.trash.length ? '<button class="cancel-btn" id="mEmpty">' + esc(t('emptyTrash')) + '</button>' : '') +
      '<button class="primary-btn" id="mClose">' + esc(t('close')) + '</button></div>';
    openModal(html);
    $('mClose').onclick = closeModal;
    var emptyBtn = $('mEmpty');
    if (emptyBtn) emptyBtn.onclick = function () { state.trash = []; save(); render(); trashModal(); };
    $('modal').querySelectorAll('[data-restore]').forEach(function (btn) {
      btn.onclick = function () { C.restoreTrash(state, btn.dataset.restore); save(); render(); trashModal(); };
    });
    $('modal').querySelectorAll('[data-purge]').forEach(function (btn) {
      btn.onclick = function () {
        state.trash = state.trash.filter(function (x) { return x.id !== btn.dataset.purge; });
        save(); render(); trashModal();
      };
    });
  }

  function helpModal() {
    openModal('<h2>' + esc(t('shortcutsTitle')) + '</h2>' +
      '<div class="shortcut-row"><span>' + esc(t('scSearch')) + '</span><kbd>/</kbd></div>' +
      '<div class="shortcut-row"><span>' + esc(t('scQuickSave')) + '</span><kbd>Ctrl+Shift+Y</kbd></div>' +
      '<div class="shortcut-row"><span>' + esc(t('scNavigate')) + '</span><kbd>↑</kbd><kbd>↓</kbd><kbd>Enter</kbd></div>' +
      '<div class="shortcut-row"><span>' + esc(t('scIncognito')) + '</span><kbd>Shift+Click</kbd></div>' +
      '<div class="shortcut-row"><span>' + esc(t('scClose')) + '</span><kbd>Esc</kbd></div>' +
      '<div class="modal-actions"><button class="primary-btn" id="mClose">' + esc(t('close')) + '</button></div>');
    $('mClose').onclick = closeModal;
  }

  function settingsModal() {
    var s = state.settings;
    var wallpaperKeys = ['aurora', 'sunset', 'ocean', 'grape', 'rose', 'forest', 'lightSky', 'lightMint', 'lightRose', 'lightPeach'];
    openModal(
      '<h2>⚙️ ' + esc(t('settings')) + '</h2>' +
      '<div class="switch-row"><span>' + esc(t('theme')) + '</span><select id="sTheme">' +
      '<option value="dark"' + (s.theme === 'dark' ? ' selected' : '') + '>' + esc(t('darkGlass')) + '</option>' +
      '<option value="light"' + (s.theme === 'light' ? ' selected' : '') + '>' + esc(t('light')) + '</option></select></div>' +
      '<div class="switch-row"><span>' + esc(t('language')) + '</span><select id="sLang">' +
      '<option value="en"' + (s.lang === 'en' ? ' selected' : '') + '>English</option>' +
      '<option value="bn"' + (s.lang === 'bn' ? ' selected' : '') + '>বাংলা</option></select></div>' +
      '<div class="field" style="margin-top:14px"><label>' + esc(t('accent')) + '</label><div class="color-row" id="sAccent">' +
      C.BOARD_COLORS.map(function (c) {
        return '<span class="color-swatch' + (c === s.accent ? ' selected' : '') + '" data-color="' + c + '" style="background:' + c + '"></span>';
      }).join('') + '</div></div>' +
      '<div class="field"><label>' + esc(t('wallpaper')) + '</label><div class="wallpaper-row" id="sWallpaper">' +
      wallpaperKeys.map(function (k) {
        var sel = s.wallpaper && s.wallpaper.type === 'gradient' && s.wallpaper.value === k;
        return '<span class="wallpaper-swatch' + (sel ? ' selected' : '') + '" data-wp="' + k + '" style="background:' + WALLPAPERS[k] + '"></span>';
      }).join('') +
      '<button class="import-btn" id="sUploadWp" style="padding:8px 14px">🖼 ' + esc(t('uploadWallpaper')) + '</button></div></div>' +
      '<div class="switch-row"><span>' + esc(t('openBehavior')) + '</span><select id="sOpen">' +
      '<option value="new"' + (s.openInNewTab ? ' selected' : '') + '>' + esc(t('newTab')) + '</option>' +
      '<option value="same"' + (!s.openInNewTab ? ' selected' : '') + '>' + esc(t('sameTab')) + '</option></select></div>' +
      '<div class="switch-row"><span>' + esc(t('showClock')) + '</span><input type="checkbox" id="sClock"' + (s.showClock ? ' checked' : '') + '></div>' +
      '<div class="switch-row"><span>' + esc(t('showWebSearch')) + '</span><input type="checkbox" id="sWebSearch"' + (s.showWebSearch ? ' checked' : '') + '></div>' +
      '<div class="settings-section">' + esc(t('importExport')) + '</div>' +
      '<div class="switch-row"><span>' + esc(t('dedupe')) + '</span><input type="checkbox" id="sDedupe" checked></div>' +
      '<div class="import-grid">' +
      '<button class="import-btn" id="impChrome">🌐 ' + esc(t('importChrome')) + '</button>' +
      '<button class="import-btn" id="impHtml">📄 ' + esc(t('importHtml')) + '</button>' +
      '<button class="import-btn" id="impTxt">📝 ' + esc(t('importTxt')) + '</button>' +
      '<button class="import-btn" id="expJson">💾 ' + esc(t('exportJson')) + '</button>' +
      '<button class="import-btn" id="impJson">♻️ ' + esc(t('importJson')) + '</button>' +
      '</div>' +
      '<div class="modal-actions"><button class="primary-btn" id="mClose">' + esc(t('close')) + '</button></div>');

    $('mClose').onclick = closeModal;
    $('sTheme').onchange = function () { s.theme = this.value; matchWallpaperToTheme(); save(); render(); settingsModal(); };
    $('sLang').onchange = function () { s.lang = this.value; save(); render(); tickClock(); settingsModal(); };
    $('sAccent').addEventListener('click', function (ev) {
      if (!ev.target.dataset.color) return;
      s.accent = ev.target.dataset.color; save(); render(); settingsModal();
    });
    $('sWallpaper').addEventListener('click', function (ev) {
      if (!ev.target.dataset.wp) return;
      s.wallpaper = { type: 'gradient', value: ev.target.dataset.wp };
      save(); render(); settingsModal();
    });
    $('sUploadWp').onclick = function () { $('fileWallpaper').click(); };
    $('sOpen').onchange = function () { s.openInNewTab = this.value === 'new'; save(); };
    $('sClock').onchange = function () { s.showClock = this.checked; save(); render(); };
    $('sWebSearch').onchange = function () { s.showWebSearch = this.checked; save(); render(); };
    $('impChrome').onclick = importChromeBookmarks;
    $('impHtml').onclick = function () { $('fileHtml').click(); };
    $('impTxt').onclick = function () { $('fileTxt').click(); };
    $('impJson').onclick = function () { $('fileJson').click(); };
    $('expJson').onclick = exportBackup;
  }

  function dedupeWanted() {
    var el = $('sDedupe');
    return el ? el.checked : true;
  }
  function reportImport(result) {
    toast(t('imported') + ': ' + result.added + ' ' + t('linksWord') +
      (result.skipped ? ' · ' + result.skipped + ' ' + t('skippedWord') : ''));
  }
  function importChromeBookmarks() {
    try {
      chrome.bookmarks.getTree(function (tree) {
        if (chrome.runtime.lastError) { toast(t('importFailed') + chrome.runtime.lastError.message); return; }
        var boards = C.boardsFromBookmarkTree(tree);
        var result = C.importBoards(state, boards, 'Chrome Bookmarks', dedupeWanted());
        save(); closeModal(); render(); reportImport(result);
      });
    } catch (e) { toast(t('importFailed') + e.message); }
  }
  function readFile(input, handler) {
    var file = input.files && input.files[0];
    input.value = '';
    if (!file) return;
    var reader = new FileReader();
    reader.onload = function () { handler(String(reader.result || '')); };
    reader.onerror = function () { toast(t('importFailed') + 'read error'); };
    reader.readAsText(file);
  }
  function exportBackup() {
    var blob = new Blob([C.exportJson(state)], { type: 'application/json' });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'boardloft-backup-' + new Date().toISOString().slice(0, 10) + '.json';
    a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 2000);
  }

  /* ---------- wiring ---------- */
  function wire() {
    $('btnAddPage').onclick = function () { pageModal(null); };
    $('btnAddBoard').onclick = function () { boardModal(activePage(), null); };
    $('btnPrivacy').onclick = function () {
      state.settings.privacyBlur = !state.settings.privacyBlur;
      save(); render();
    };
    $('btnLang').onclick = function () {
      state.settings.lang = state.settings.lang === 'bn' ? 'en' : 'bn';
      save(); render(); tickClock();
    };
    $('btnTheme').onclick = function () {
      state.settings.theme = state.settings.theme === 'light' ? 'dark' : 'light';
      matchWallpaperToTheme();
      save(); render();
    };
    $('btnTrash').onclick = trashModal;
    $('btnHelp').onclick = helpModal;
    $('btnSettings').onclick = settingsModal;
    $('btnOnboardingOk').onclick = function () {
      state.settings.onboarded = true; save(); render();
    };
    $('search').addEventListener('input', function () { searchSelection = 0; renderSearch(); });
    $('searchScope').addEventListener('change', function () {
      state.settings.searchScope = this.value; save(); renderSearch();
    });
    $('exactToggle').addEventListener('change', function () {
      state.settings.exactSearch = this.checked; save(); renderSearch();
    });
    $('webSearchForm').addEventListener('submit', function (ev) {
      ev.preventDefault();
      var q = $('webSearch').value.trim();
      if (q) window.location.href = 'https://www.google.com/search?q=' + encodeURIComponent(q);
    });
    $('fileHtml').addEventListener('change', function () {
      readFile(this, function (text) {
        try {
          var result = C.importBoards(state, C.parseBookmarkHtml(text), 'Imported', dedupeWanted());
          save(); closeModal(); render(); reportImport(result);
        } catch (e) { toast(t('importFailed') + e.message); }
      });
    });
    $('fileTxt').addEventListener('change', function () {
      readFile(this, function (text) {
        var links = C.parseTxtUrls(text);
        var result = C.importBoards(state, [C.board('Imported', C.BOARD_COLORS[2], links)], 'Imported', dedupeWanted());
        save(); closeModal(); render(); reportImport(result);
      });
    });
    $('fileJson').addEventListener('change', function () {
      readFile(this, function (text) {
        try {
          var restored = C.parseBackupJson(text);
          if (!confirm(t('restoreConfirm'))) return;
          state = restored;
          activePageId = state.pages[0].id;
          save(); closeModal(); render();
          toast(t('imported') + ': ' + C.countLinks(state) + ' ' + t('linksWord'));
        } catch (e) { toast(t('importFailed') + e.message); }
      });
    });
    $('fileWallpaper').addEventListener('change', function () {
      var file = this.files && this.files[0];
      this.value = '';
      if (!file) return;
      var reader = new FileReader();
      reader.onload = function () {
        var img = new Image();
        img.onload = function () {
          var canvas = document.createElement('canvas');
          var scale = Math.min(1, 1600 / img.width);
          canvas.width = Math.round(img.width * scale);
          canvas.height = Math.round(img.height * scale);
          canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
          state.settings.wallpaper = { type: 'image', value: canvas.toDataURL('image/jpeg', 0.82) };
          save(); render();
        };
        img.src = String(reader.result);
      };
      reader.readAsDataURL(file);
    });
    document.addEventListener('keydown', function (ev) {
      var tag = (document.activeElement && document.activeElement.tagName) || '';
      var typing = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';
      if (ev.key === '/' && !typing) {
        ev.preventDefault();
        $('search').focus();
      } else if (ev.key === 'Escape') {
        if (!$('modalBackdrop').classList.contains('hidden')) closeModal();
        else if ($('search').value) { $('search').value = ''; renderSearch(); }
      } else if (document.activeElement === $('search') && (ev.key === 'ArrowDown' || ev.key === 'ArrowUp' || ev.key === 'Enter')) {
        var results = $('searchResults')._results || [];
        if (!results.length) return;
        ev.preventDefault();
        if (ev.key === 'ArrowDown') searchSelection = Math.min(results.length - 1, searchSelection + 1);
        else if (ev.key === 'ArrowUp') searchSelection = Math.max(0, searchSelection - 1);
        else { openLink(results[searchSelection].link); return; }
        renderSearch();
      }
    });
    if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.onChanged) {
      chrome.storage.onChanged.addListener(function (changes, area) {
        if (area === 'local' && changes[C.STORAGE_KEY]) {
          var incoming = C.normalizeState(changes[C.STORAGE_KEY].newValue);
          if (JSON.stringify(incoming) !== JSON.stringify(state)) {
            state = incoming;
            if (!C.findPage(state, activePageId)) activePageId = state.pages[0].id;
            render(); tickClock();
          }
        }
      });
    }
  }

  document.addEventListener('error', function (ev) {
    if (ev.target && ev.target.classList && ev.target.classList.contains('fav-img')) ev.target.remove();
  }, true);

  C.loadState().then(function (loaded) {
    state = loaded;
    activePageId = state.settings.activePageId && C.findPage(state, state.settings.activePageId)
      ? state.settings.activePageId : state.pages[0].id;
    wire();
    render();
    tickClock();
    setInterval(tickClock, 20000);
    if (location.hash === '#settings') settingsModal();
    /* Test hook (also handy for debugging in console). */
    window.__boardloft = {
      getState: function () { return state; },
      setState: function (s) { state = C.normalizeState(s); activePageId = state.pages[0].id; return save().then(render); },
      core: C, render: render, toast: toast
    };
  });
})();
