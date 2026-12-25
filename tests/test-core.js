/* BoardLoft core unit tests: node tests/test-core.js */
const C = require('../core.js');
let pass = 0, fail = 0;
function check(name, ok) {
  if (ok) { pass++; console.log('PASS', name); }
  else { fail++; console.log('FAIL', name); }
}

let s = C.defaultState();
check('default pages/boards/links', s.pages.length === 3 && C.countLinks(s) >= 10);
check('private board exists', C.allBoards(s).some(e => e.board.private));

const first = C.firstBoard(s).board;
const added = C.addLink(s, first.id, { title: 'Example', url: 'example.com/x' }, true);
check('addLink normalizes url', added && added.url === 'https://example.com/x');
check('addLink dedupe', C.addLink(s, first.id, { title: 'Dup', url: 'https://example.com/x' }, true) === 'duplicate');
check('lastBoard remembered', s.settings.lastBoardId === first.id);

// move link between boards + reorder
const second = s.pages[0].boards[1];
check('moveLink between boards', C.moveLink(s, added.id, first.id, second.id, 0) && second.links[0].id === added.id);
check('moveLink reorder within', C.moveLink(s, added.id, second.id, second.id, 2) && second.links[2].id === added.id);
check('moveBoard reorder', C.moveBoard(s, second.id, s.pages[0].id, 0) && s.pages[0].boards[0].id === second.id);
check('movePage reorder', C.movePage(s, s.pages[2].id, 0) && s.pages[0].name === 'Learning');

// trash + restore to original place
const beforeIdx = second.links.findIndex(l => l.id === added.id);
check('deleteLink to trash', C.deleteLink(s, second.id, added.id) && s.trash.length === 1);
check('restore link original index', C.restoreTrash(s, s.trash[0].id) && second.links[beforeIdx].id === added.id);
const ownerPage = s.pages.find(p => p.boards.some(b => b.id === second.id));
const boardCount = ownerPage.boards.length;
check('deleteBoard to trash', C.deleteBoard(s, ownerPage.id, second.id) && ownerPage.boards.length === boardCount - 1);
check('restore board', C.restoreTrash(s, s.trash[0].id) && ownerPage.boards.length === boardCount);
check('deletePage blocked at 1 page', (() => { const one = C.defaultState(); one.pages = [one.pages[0]]; return C.deletePage(one, one.pages[0].id) === false; })());

// search + exact + scope
check('search substring', C.searchLinks(s, 'yout', false).length >= 1);
check('search exact word', C.searchLinks(s, 'youtube', true).length >= 1);
check('search exact rejects partial', C.searchLinks(s, 'yout', true).length === 0);
check('search scope title', C.searchLinks(s, 'github', false, 'title').length === 1);
check('search scope url', C.searchLinks(s, 'github.com', false, 'url').length === 1);
check('search scope page', C.searchLinks(s, 'github', false, 'page', s.pages.find(p => p.name === 'Work').id).length === 0);

// HTML import
const html = `<!DOCTYPE NETSCAPE-Bookmark-file-1><DL><p>
<DT><H3>Dev</H3><DL><p><DT><A HREF="https://developer.mozilla.org/">MDN &amp; Docs</A>
<DT><A HREF="https://stackoverflow.com/">Stack Overflow</A></DL><p>
<DT><H3>News</H3><DL><p><DT><A HREF="https://www.bbc.com/">BBC</A></DL></DL>`;
const boards = C.parseBookmarkHtml(html);
check('parse HTML folders to boards', boards.length === 2 && boards[0].name === 'Dev' && boards[0].links.length === 2);
check('parse HTML entities', boards[0].links[0].title === 'MDN & Docs');
const imp = C.importBoards(s, boards, 'Imported', true);
check('importBoards adds page', imp.added === 3 && s.pages[s.pages.length - 1].name === 'Imported');
const imp2 = C.importBoards(s, C.parseBookmarkHtml(html), 'Imported', true);
check('importBoards dedupe', imp2.added === 0 && imp2.skipped === 3);

// TXT import
const txtLinks = C.parseTxtUrls('https://example.org\nMy Site | mysite.com\nnot a url line\n\nhttps://a.b.co/path');
check('parse TXT urls', txtLinks.length === 3 && txtLinks[1].title === 'My Site' && txtLinks[1].url === 'https://mysite.com');

// Chrome tree import
const tree = [{ children: [
  { title: 'Bookmarks bar', children: [
    { title: 'Folder A', children: [{ title: 'One', url: 'https://one.example.com' }] },
    { title: 'Two', url: 'https://two.example.com' }
  ]}
]}];
const treeBoards = C.boardsFromBookmarkTree(tree);
check('chrome tree to boards', treeBoards.length === 2 && C.countLinks({ pages: [{ boards: treeBoards }] }) === 2);

// JSON round-trip
const json = C.exportJson(s);
const restored = C.parseBackupJson(json);
check('JSON backup round-trip', C.countLinks(restored) === C.countLinks(s) && restored.pages.length === s.pages.length);
let threw = false;
try { C.parseBackupJson('{"hello":1}'); } catch (e) { threw = true; }
check('JSON invalid rejected', threw);

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
