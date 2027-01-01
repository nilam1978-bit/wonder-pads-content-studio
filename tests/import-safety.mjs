// Run with node --test tests/import-safety.mjs. No live workspace or dependencies.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

const read = path => readFileSync(new URL(path, import.meta.url), 'utf8');
const utils = read('../editor-utils.jsx');
const editor = read('../editor.jsx');
// Exercise the actual plain JS sections of the browser-loaded JSX scripts.
const api = runInNewContext([
  utils.slice(utils.indexOf('function validateImportedProject('), utils.indexOf('Object.assign(window, { KIT_COVERS')),
  editor.slice(editor.indexOf('const importPetalFile ='), editor.indexOf('if (!proj || !canvas) return null;', editor.indexOf('const importPetalFile ='))),
  '({readStudioBackup, prepareStudioRestore, importPetalFile})'
].join('\n'), {
  FileReader: class { readAsText(result) { this.onload({target:{result}}); } },
  uid: () => 'fresh', now: () => 1, alert: message => errors.push(message),
  dispatch: action => actions.push(action)
});
const errors = [], actions = [];
const blank = {id:'draft', canvases:[{id:'slide', w:1080, h:1350, elements:[]}]};

function importFile(text) {
  errors.length = actions.length = 0;
  api.importPetalFile({target:{files:[text]}});
}

for (const name of ['no-slides', 'invalid-dimensions']) {
  test(name + ' is rejected before creation or restore', () => {
    const text = read('./fixtures/' + name + '.petal.json');
    importFile(text);
    assert.equal(actions.length, 0);
    assert.equal(errors.length, 1);
    const state = {projects:[blank, JSON.parse(text).project]};
    const expected = name === 'no-slides' ? /at least one slide/ : /positive width and height/;
    assert.match(errors[0], expected);
    for (const data of [state, {state}]) {
      assert.throws(() => api.readStudioBackup(JSON.stringify(data)), expected);
    }
    assert.throws(() => api.prepareStudioRestore(state), expected);
  });
}

test('blank slides and empty workspaces remain valid', () => {
  importFile(JSON.stringify({__petal:'project', project:blank}));
  assert.equal(errors.length, 0);
  assert.equal(actions.length, 1);
  assert.equal(actions[0].type, 'create-project');
  for (const projects of [[], [blank]]) {
    const result = api.readStudioBackup(JSON.stringify({state:{projects}}));
    assert.equal(result.state.projects.length, projects.length);
  }
});
