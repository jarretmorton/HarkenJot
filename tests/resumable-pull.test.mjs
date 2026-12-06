// Resumable pull for GitHub sync. Run with: node tests/resumable-pull.test.mjs
// Slices HJSyncCore out of HarkenJot.html between the HJSYNC-CORE markers and
// checks readBlobs, which every pull reads the repo's files through. The case
// it exists for: a first pull of ~2,500 files on a flaky connection. Before it,
// one failed request threw away everything read so far, every retry began at
// file one, and the retries used up GitHub's hourly limit.
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';

const html = readFileSync(new URL('../HarkenJot.html', import.meta.url), 'utf8');
const m = html.match(/\/\* HJSYNC-CORE-START \*\/([\s\S]*?)\/\* HJSYNC-CORE-END \*\//);
assert.ok(m, 'HJSYNC-CORE markers not found in HarkenJot.html');
const HJSyncCore = new Function('getReadStatus', 'normalizeUrlKey', `${m[1]}\nreturn HJSyncCore;`)(
  () => 'unread', (u) => u,
);
const { readBlobs, gitBlobSha } = HJSyncCore;

let failed = 0;
const check = async (name, fn) => {
  try { await fn(); console.log(`ok   ${name}`); }
  catch (e) { failed++; console.log(`FAIL ${name}: ${e.message}`); }
};

// A repo of n files with real blob SHAs, and a fake GitHub that can be told to
// fail. `calls` counts requests, which is what the hourly limit counts.
const makeRepo = async (n, prefix = 'sources') => {
  const remote = {}, blobs = {};
  for (let i = 0; i < n; i++) {
    const text = `{"file":${i}}\n`;
    const sha = await gitBlobSha(text);
    remote[`${prefix}/${i}/state.json`] = sha;
    blobs[sha] = text;
  }
  return { remote, blobs, paths: Object.keys(remote) };
};
const makeGitHub = (blobs, { failAt = new Set(), corrupt = new Set() } = {}) => {
  const gh = { calls: 0 };
  gh.fetchRaw = async (sha) => {
    const n = ++gh.calls;
    await new Promise(r => setTimeout(r, 0));
    if (failAt.has(n)) { const e = new Error('GitHub didn’t answer in time'); e.network = true; throw e; }
    return corrupt.has(sha) ? blobs[sha].slice(0, -2) : blobs[sha];
  };
  return gh;
};
const makeCache = () => {
  const mem = new Map();
  return { mem, get: async (sha) => mem.get(sha), put: async (sha, text) => { mem.set(sha, text); } };
};

await check('a clean read gets every file, once each', async () => {
  const repo = await makeRepo(300);
  const gh = makeGitHub(repo.blobs);
  const progress = { done: 0, total: 0, reused: 0 };
  const out = await readBlobs(repo.paths, repo.remote, { fetchRaw: gh.fetchRaw, cache: makeCache(), progress });
  assert.equal(gh.calls, 300);
  assert.equal(Object.keys(out).length, 300);
  repo.paths.forEach(p => assert.equal(out[p], repo.blobs[repo.remote[p]]));
  assert.deepEqual(progress, { done: 300, total: 300, reused: 0 });
});

await check('a failure stops new reads and reports how far it got', async () => {
  const repo = await makeRepo(500);
  const gh = makeGitHub(repo.blobs, { failAt: new Set([200]) });
  let err;
  try { await readBlobs(repo.paths, repo.remote, { fetchRaw: gh.fetchRaw, cache: makeCache(), limit: 4 }); }
  catch (e) { err = e; }
  assert.ok(err, 'expected the read to throw');
  assert.equal(err.network, true, 'the original error is rethrown');
  assert.ok(err.progress, 'error carries progress');
  assert.equal(err.progress.total, 500);
  // Requests already in flight finish; nothing new starts after the failure.
  assert.ok(gh.calls <= 200 + 3, `expected at most 203 requests, saw ${gh.calls}`);
  assert.ok(err.progress.done >= 199 - 3 && err.progress.done <= 202, `done was ${err.progress.done}`);
});

await check('a retry reads only what the failed attempt did not get', async () => {
  const repo = await makeRepo(500);
  const cache = makeCache();
  const first = makeGitHub(repo.blobs, { failAt: new Set([200]) });
  let done1 = 0;
  try { await readBlobs(repo.paths, repo.remote, { fetchRaw: first.fetchRaw, cache }); }
  catch (e) { done1 = e.progress.done; }
  assert.equal(cache.mem.size, done1, 'everything read before the stop is cached');

  const second = makeGitHub(repo.blobs);
  const progress = { done: 0, total: 0, reused: 0 };
  const out = await readBlobs(repo.paths, repo.remote, { fetchRaw: second.fetchRaw, cache, progress });
  assert.equal(second.calls, 500 - done1, 'only the missing files are requested');
  assert.equal(progress.reused, done1);
  assert.equal(progress.done, 500);
  repo.paths.forEach(p => assert.equal(out[p], repo.blobs[repo.remote[p]]));
});

await check('a flaky connection still finishes within one read of the library', async () => {
  // Today's case: ~2,525 files, and a request failing every few hundred. With
  // restarts this never finished; resumed, the total cost stays near one pass.
  const repo = await makeRepo(2525);
  const cache = makeCache();
  let total = 0, attempts = 0, out = null;
  const fails = [];
  while (!out && attempts < 50) {
    attempts++;
    const gh = makeGitHub(repo.blobs, { failAt: new Set([317]) });
    try { out = await readBlobs(repo.paths, repo.remote, { fetchRaw: gh.fetchRaw, cache }); }
    catch (e) { fails.push(e.progress.done); }
    total += gh.calls;
  }
  assert.ok(out, 'the read finished');
  assert.equal(Object.keys(out).length, 2525);
  // Each failure can waste at most the requests in flight with it.
  assert.ok(total <= 2525 + attempts * 4, `used ${total} requests over ${attempts} attempts`);
  assert.ok(total < 5000, `must fit GitHub's hourly 5,000; used ${total}`);
});

await check('unchanged files are reused after the repo moves between attempts', async () => {
  const repo = await makeRepo(100);
  const cache = makeCache();
  const gh1 = makeGitHub(repo.blobs, { failAt: new Set([60]) });
  try { await readBlobs(repo.paths, repo.remote, { fetchRaw: gh1.fetchRaw, cache }); } catch (e) { /* stopped */ }
  const cached = cache.mem.size;
  // Of what the first attempt cached, everything but the file that changes.
  const reusable = repo.paths.filter(p => p !== 'sources/0/state.json' && cache.mem.has(repo.remote[p])).length;
  // An agent commits: one file changes, one is added. Same SHAs elsewhere.
  const changedText = '{"file":"changed"}\n';
  const changedSha = await gitBlobSha(changedText);
  const addedText = '{"file":"added"}\n';
  const addedSha = await gitBlobSha(addedText);
  const remote2 = { ...repo.remote, 'sources/0/state.json': changedSha, 'sources/new/state.json': addedSha };
  const blobs2 = { ...repo.blobs, [changedSha]: changedText, [addedSha]: addedText };
  const gh2 = makeGitHub(blobs2);
  const progress = { done: 0, total: 0, reused: 0 };
  const out = await readBlobs(Object.keys(remote2), remote2, { fetchRaw: gh2.fetchRaw, cache, progress });
  assert.equal(out['sources/0/state.json'], changedText, 'the changed file is the new version');
  assert.equal(out['sources/new/state.json'], addedText);
  assert.equal(progress.reused, reusable, `reused ${progress.reused} of ${cached} cached`);
  assert.equal(gh2.calls, 101 - progress.reused);
});

await check('a body that does not hash to its SHA is never cached', async () => {
  const repo = await makeRepo(10);
  const bad = repo.remote[repo.paths[3]];
  const cache = makeCache();
  const gh = makeGitHub(repo.blobs, { corrupt: new Set([bad]) });
  await readBlobs(repo.paths, repo.remote, { fetchRaw: gh.fetchRaw, cache });
  assert.equal(cache.mem.has(bad), false, 'the corrupt body was not cached');
  assert.equal(cache.mem.size, 9);
});

await check('one progress object spans two reads (state first, then text)', async () => {
  const repo = await makeRepo(40);
  const gh = makeGitHub(repo.blobs);
  const progress = { done: 0, total: 25, reused: 0 };
  const seen = [];
  await readBlobs(repo.paths.slice(0, 20), repo.remote, { fetchRaw: gh.fetchRaw, progress, onProgress: (p) => seen.push(p.done) });
  await readBlobs(repo.paths.slice(20), repo.remote, { fetchRaw: gh.fetchRaw, progress, onProgress: (p) => seen.push(p.done) });
  assert.equal(progress.done, 40);
  assert.ok(progress.total >= 40, 'total grows to cover what was read');
  assert.deepEqual(seen, Array.from({ length: 40 }, (_, i) => i + 1), 'progress counts up by one');
});

await check('no cache still works (reads everything, caches nothing)', async () => {
  const repo = await makeRepo(12);
  const gh = makeGitHub(repo.blobs);
  const out = await readBlobs(repo.paths, repo.remote, { fetchRaw: gh.fetchRaw });
  assert.equal(Object.keys(out).length, 12);
  assert.equal(gh.calls, 12);
});

await check('an empty list reads nothing', async () => {
  const gh = makeGitHub({});
  const out = await readBlobs([], {}, { fetchRaw: gh.fetchRaw, cache: makeCache() });
  assert.deepEqual(out, {});
  assert.equal(gh.calls, 0);
});

if (failed) { console.log(`\n${failed} failed`); process.exit(1); }
console.log('\nall passed');
