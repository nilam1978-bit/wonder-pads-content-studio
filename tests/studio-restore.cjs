const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const src = fs.readFileSync(path.join(__dirname, '../editor-utils.jsx'), 'utf8');
const storageSrc = fs.readFileSync(path.join(__dirname, '../studio-storage.js'), 'utf8');
const slice = (start, end) => src.slice(src.indexOf(start), src.indexOf(end, src.indexOf(start)));
const reducer = new Function('state', 'action', 'switch(action.type){' +
  slice("    case 'restore-studio':", "    case 'set-save-status':") + '}return state;');
const defaults = () => ({
  view: 'home', activeProjectId: null, projects: [], selection: [], past: [], future: [],
  calendar: [], repurposeIdeas: [], brand: { colors: ['#F1CFEA'], handles: [], savedArrangements: [] },
  carousel: { slides: [] }, saveStatus: 'idle',
});
const model = new Function('initialState', 'reducer',
  slice('function studioSnapshot', 'function StoreProvider') +
  slice('function readStudioBackup', 'Object.assign(window,') +
  'return {readStudioBackup, parseEditableProjectFile, prepareStudioRestore, studioSnapshot};')(defaults, reducer);

const project = id => ({ id, name: id, canvases: [{ id: id + '-slide', elements: [] }] });
const old = { projects: [project('old')], repurposeIdeas: [{ id: 'old-idea' }] };
const incoming = {
  projects: [project('incoming')], calendar: [{ id: 'library-post' }],
  repurposeIdeas: [{ id: 'my-idea', versions: [{ id: 'version' }] }],
  brand: { handles: null }, view: 'repurpose', activeProjectId: 'incoming', past: ['old undo'],
};
const file = JSON.stringify({ version: 2, exportedAt: '2026-12-09T00:00:00Z', state: incoming });
assert.deepEqual(model.readStudioBackup(file).state, incoming);
assert.deepEqual(model.parseEditableProjectFile(JSON.stringify(old)), old);
assert.throws(() => model.readStudioBackup('null'), /workspace backup/);
assert.throws(() => model.readStudioBackup('{}?'), /valid JSON/);
assert.throws(() => model.readStudioBackup('{"projects":[null]}'), /incomplete/);
assert.throws(() => model.readStudioBackup('{"projects":[],"repurposeIdeas":{}}'), /invalid/);
const prepared = model.prepareStudioRestore(incoming);
assert.deepEqual(prepared.repurposeIdeas, incoming.repurposeIdeas);
assert.deepEqual(prepared.calendar, incoming.calendar);
assert.deepEqual(prepared.brand.handles, []);
assert.deepEqual(prepared.past, []);
assert.equal(prepared.activeProjectId, null);
assert.equal(prepared.view, 'home');

const deferred = () => {
  let resolve, reject;
  const promise = new Promise((yes, no) => { resolve = yes; reject = no; });
  return { promise, resolve, reject };
};
const makeController = new Function('studioStorage', 'pending', 'writing', 'restoring', 'restoredState',
  'revision', 'timer', 'dispatch', 'useCallback', 'now', 'prepareStudioRestore', 'studioSnapshot', 'setTimeout', 'clearTimeout',
  storageSrc.slice(storageSrc.indexOf('function studioSaveError')) +
  slice('  const flush = useCallback', '  React.useLayoutEffect') + 'return {flush, restoreStudioBackup};');

async function main() {
  const writes = [], actions = [];
  const pending = { current: old }, writing = { current: null }, restoring = { current: false };
  const stored = { current: null }, revision = { current: 4 }, timer = { current: null };
  const ctl = makeController({
    write(state, expectedRevision) {
      const tx = deferred(); writes.push({ state, expectedRevision, tx }); return tx.promise;
    },
  }, pending, writing, restoring, stored, revision, timer, action => actions.push(action),
  callback => callback, () => 42, model.prepareStudioRestore, model.studioSnapshot, () => 1, () => {});

  const flushing = ctl.flush();
  assert.equal(writes[0].expectedRevision, 4);
  const firstRestore = ctl.restoreStudioBackup(incoming);
  assert.equal(writes.length, 1, 'Restore waits for autosave already in flight');
  writes[0].tx.resolve(5);
  await flushing;
  await Promise.resolve();
  assert.equal(writes[1].expectedRevision, 5);
  assert.deepEqual(writes[1].state.repurposeIdeas, incoming.repurposeIdeas);
  assert(!actions.some(action => action.type === 'restore-studio'), 'No success before the write finishes');
  const conflict = new Error('Concurrent write');
  conflict.name = 'RevisionConflictError';
  writes[1].tx.reject(conflict);
  await assert.rejects(firstRestore, /Another tab saved/);
  assert(!actions.some(action => action.type === 'restore-studio'), 'Failed write keeps the current studio');
  assert.equal(revision.current, 5);

  const secondRestore = ctl.restoreStudioBackup(incoming);
  await Promise.resolve();
  assert.equal(writes[2].expectedRevision, 5);
  writes[2].tx.resolve(6);
  await secondRestore;
  assert.equal(revision.current, 6);
  assert.equal(actions.at(-1).type, 'restore-studio');
  assert.equal(actions.at(-1).state, stored.current);
  assert.equal(actions.at(-1).state.saveStatus, 'saved');
  assert.equal(actions.at(-1).state.projects[0].id, 'incoming');
  assert.equal(pending.current, null);
  console.log('PASS: backup formats, validation, library and ideas, autosave ordering, write conflict and confirmed restore.');
}

main().catch(error => { console.error(error); process.exitCode = 1; });
