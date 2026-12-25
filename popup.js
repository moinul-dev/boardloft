/* BoardLoft popup — quick save current page / all tabs */
(function () {
  'use strict';
  var C = window.BoardLoftCore;
  var I = window.BoardLoftI18n;
  var state = null;
  var currentTab = null;

  function t(k) { return I.t(state.settings.lang, k); }
  function $(id) { return document.getElementById(id); }
  function status(msg) { $('status').textContent = msg; }

  function render() {
    document.body.classList.toggle('light', state.settings.theme === 'light');
    $('tagline').textContent = t('tagline');
    $('btnLang').textContent = state.settings.lang === 'bn' ? '🌐 বাংলা' : '🌐 EN';
    $('lblTitle').textContent = t('linkTitle');
    $('lblBoard').textContent = t('chooseBoard');
    $('lblTags').textContent = t('linkTags');
    $('lblNote').textContent = t('linkNote');
    $('btnSave').textContent = '📌 ' + t('saveThisPage') + '  (Ctrl+Shift+Y)';
    $('btnSaveAll').textContent = '🗂 ' + t('saveAllTabs');
    $('btnWorkspace').textContent = t('openWorkspace') + ' →';
    var sel = $('fBoard');
    sel.innerHTML = '';
    state.pages.forEach(function (p) {
      var group = document.createElement('optgroup');
      group.label = p.name;
      p.boards.forEach(function (b) {
        var opt = document.createElement('option');
        opt.value = b.id;
        opt.textContent = (b.private ? '🔒 ' : '') + b.name;
        group.appendChild(opt);
      });
      sel.appendChild(group);
    });
    var target = C.targetBoard(state);
    if (target) sel.value = target.board.id;
  }

  function saveCurrent() {
    var url = C.normalizeUrl($('fUrl').value);
    if (!C.isWebUrl(url)) { status(t('cannotSave')); return Promise.resolve(false); }
    var boardId = $('fBoard').value;
    var result = C.addLink(state, boardId, {
      title: $('fTitle').value.trim() || C.domainOf(url),
      url: url,
      note: $('fNote').value.trim(),
      tags: $('fTags').value.split(',').map(function (x) { return x.trim().replace(/^#/, ''); }).filter(Boolean)
    }, true);
    return C.saveState(state).then(function () {
      if (result === 'duplicate') status(t('alreadySaved'));
      else {
        var entry = C.findBoard(state, boardId);
        status('✓ ' + t('savedTo') + ' ' + (entry ? entry.board.name : ''));
      }
      return result !== 'duplicate';
    });
  }

  function saveAllTabs() {
    return new Promise(function (resolve) {
      chrome.tabs.query({ currentWindow: true }, function (tabs) {
        var boardId = $('fBoard').value;
        var added = 0;
        (tabs || []).forEach(function (tab) {
          if (!C.isWebUrl(tab.url)) return;
          var r = C.addLink(state, boardId, { title: tab.title || C.domainOf(tab.url), url: tab.url }, true);
          if (r && r !== 'duplicate') added++;
        });
        C.saveState(state).then(function () {
          status('✓ ' + added + ' ' + t('tabsSaved'));
          resolve(added);
        });
      });
    });
  }

  C.loadState().then(function (loaded) {
    state = loaded;
    render();
    if (typeof chrome !== 'undefined' && chrome.tabs) {
      chrome.tabs.query({ active: true, currentWindow: true }, function (tabs) {
        currentTab = tabs && tabs[0];
        if (currentTab) {
          $('fTitle').value = currentTab.title || '';
          $('fUrl').value = currentTab.url || '';
        }
      });
    }
    $('btnSave').onclick = saveCurrent;
    $('btnSaveAll').onclick = saveAllTabs;
    $('btnWorkspace').onclick = function () {
      chrome.tabs.create({ url: chrome.runtime.getURL('newtab.html') });
    };
    $('btnLang').onclick = function () {
      state.settings.lang = state.settings.lang === 'bn' ? 'en' : 'bn';
      C.saveState(state); render();
    };
    /* Test hook */
    window.__boardloftPopup = {
      getState: function () { return state; },
      saveCurrent: saveCurrent,
      saveAllTabs: saveAllTabs,
      setTab: function (tab) {
        currentTab = tab;
        $('fTitle').value = tab.title || '';
        $('fUrl').value = tab.url || '';
      }
    };
  });
})();
