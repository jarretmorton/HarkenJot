// The Home screen widget's list. Run with: node tests/widget-list.test.mjs
// Slices buildWidgetList out of HarkenJot.html between the HJWIDGET markers.
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';

const html = readFileSync(new URL('../HarkenJot.html', import.meta.url), 'utf8');
const m = html.match(/\/\* HJWIDGET-START \*\/([\s\S]*?)\/\* HJWIDGET-END \*\//);
assert.ok(m, 'HJWIDGET markers not found in HarkenJot.html');
const build = new Function('getReadStatus', 'safeHostname', `${m[1]}\nreturn buildWidgetList;`)(
  (s) => s.status || 'unread', (u) => new URL(u).hostname,
);

let failed = 0;
const check = (name, fn) => {
  try { fn(); console.log(`ok   ${name}`); }
  catch (e) { failed++; console.log(`FAIL ${name}: ${e.message}`); }
};

const list = build([
  { id: 'a', type: 'article', title: 'A', url: 'https://www.example.com/x', content: 'secret text' },
  { id: 'b', type: 'podcast', title: 'B', url: 'https://feeds.example/rss', showName: 'A Show', status: 'inProgress' },
  { id: 'c', type: 'youtube', title: 'C', url: 'https://youtu.be/1', channelName: 'A Channel', status: 'read' },
  { id: 'd', type: 'text', title: '', url: '' },
]);

check('finished sources are left out, in progress leads', () => assert.deepEqual(list.items.map(i => i.id), ['b', 'a', 'd']));
check('last played leads what is in progress, the rest keep their order', () => {
  const s = (id, status) => ({ id, title: id, status });
  const all = [s('new'), s('p1', 'inProgress'), s('p2', 'inProgress'), s('p3', 'inProgress'), s('p4', 'inProgress'), s('done', 'read')];
  assert.deepEqual(build(all, { p2: 5, p4: 9, new: 99, done: 100 }).items.map(i => i.id), ['p4', 'p2', 'p1', 'p3', 'new']);
});
check('counts', () => assert.deepEqual([list.total, list.open], [4, 3]));
check('where each is from', () => assert.deepEqual(list.items.map(i => i.from), ['A Show', 'example.com', '']));
check('no title', () => assert.equal(list.items[2].title, 'Untitled'));
check('titles and ids only, no text', () => {
  assert.deepEqual(Object.keys(list.items[1]).sort(), ['from', 'id', 'status', 'title', 'type']);
  assert.ok(!JSON.stringify(list).includes('secret'));
});
check('at most 100, with the full count kept', () => {
  const many = build(Array.from({ length: 140 }, (_, i) => ({ id: `s${i}`, title: `S${i}` })));
  assert.deepEqual([many.items.length, many.open], [100, 140]);
});
check('empty library', () => assert.deepEqual(build([]).items, []));

if (failed) { console.log(`${failed} failed`); process.exit(1); }
console.log('all passed');
