/* BoardLoft background worker: quick-save command + context menus. */
importScripts('core.js');
var C = self.BoardLoftCore;

function badge(text, color) {
  chrome.action.setBadgeText({ text: text });
  chrome.action.setBadgeBackgroundColor({ color: color || '#10b981' });
  setTimeout(function () { chrome.action.setBadgeText({ text: '' }); }, 2200);
}

function saveTab(tab, boardId) {
  if (!tab || !C.isWebUrl(tab.url)) { badge('!', '#ef4444'); return Promise.resolve(false); }
  return C.loadState().then(function (state) {
    var result = C.addLink(state, boardId || state.settings.lastBoardId,
      { title: tab.title || C.domainOf(tab.url), url: tab.url }, true);
    return C.saveState(state).then(function () {
      badge(result === 'duplicate' ? '=' : '✓', result === 'duplicate' ? '#f59e0b' : '#10b981');
      return result !== 'duplicate';
    });
  });
}

chrome.commands.onCommand.addListener(function (command) {
  if (command !== 'quick-save') return;
  chrome.tabs.query({ active: true, currentWindow: true }, function (tabs) {
    if (tabs && tabs[0]) saveTab(tabs[0], null);
  });
});

function rebuildMenus() {
  chrome.contextMenus.removeAll(function () {
    chrome.contextMenus.create({
      id: 'boardloft-save-page', title: 'Save page to BoardLoft', contexts: ['page']
    });
    chrome.contextMenus.create({
      id: 'boardloft-save-link', title: 'Save link to BoardLoft', contexts: ['link']
    });
    chrome.contextMenus.create({
      id: 'boardloft-save-to', title: 'Save page to board…', contexts: ['page']
    });
    C.loadState().then(function (state) {
      C.allBoards(state).slice(0, 24).forEach(function (e) {
        chrome.contextMenus.create({
          id: 'boardloft-board-' + e.board.id,
          parentId: 'boardloft-save-to',
          title: e.page.name + ' / ' + e.board.name,
          contexts: ['page']
        });
      });
    });
  });
}

chrome.runtime.onInstalled.addListener(rebuildMenus);
chrome.runtime.onStartup.addListener(rebuildMenus);
chrome.storage.onChanged.addListener(function (changes, area) {
  if (area === 'local' && changes[C.STORAGE_KEY]) rebuildMenus();
});

chrome.contextMenus.onClicked.addListener(function (info, tab) {
  if (info.menuItemId === 'boardloft-save-page') {
    saveTab(tab, null);
  } else if (info.menuItemId === 'boardloft-save-link' && info.linkUrl) {
    saveTab({ title: info.selectionText || C.domainOf(info.linkUrl), url: info.linkUrl }, null);
  } else if (String(info.menuItemId).indexOf('boardloft-board-') === 0) {
    saveTab(tab, String(info.menuItemId).replace('boardloft-board-', ''));
  }
});
