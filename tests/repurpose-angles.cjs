const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const assert = require('node:assert/strict');

const root = path.join(__dirname, '..');
const read = name => fs.readFileSync(path.join(root, name), 'utf8');
const responses = [];
const requests = [];
let nextId = 0;
const sandbox = vm.createContext({
  uid: () => String(++nextId),
  aiComplete: async request => { requests.push(request); return responses.shift(); },
  applyVoiceRules: text => text,
  buildBrandContext: () => 'Use Wonder Pads voice.',
  now: () => 123,
});
vm.runInContext(read('repurpose-angles.js'), sandbox);
const reducerSource = read('editor-utils.jsx');
const firstCase = reducerSource.indexOf("    case 'update-repurpose-idea':");
const end = reducerSource.indexOf("    case 'save-repurpose':", firstCase);
vm.runInContext('function reduce(state,action){switch(action.type){' +
  reducerSource.slice(firstCase, end) + '}return state;}', sandbox);
const source = 'Different flow days call for different pad lengths.';
const inputs = { source, angles: ['educational', 'satire'], brand: {}, vocab: [], provider: 'gemini' };

async function main() {
  responses.push('```json\n' + JSON.stringify({ angles: [
    { key: 'satire', hook: 'Cloth pad opinions sneak up on you.', outline: 'Joke about choosing sizes.' },
    { key: 'educational', hook: 'Choose a pad for your flow.', outline: 'Compare light and heavy days.' },
    { key: 'maker', hook: 'Unrequested', outline: 'Skip this' },
  ] }) + '\n```');
  const first = await sandbox.generateRepurposeAngles(inputs);
  assert.deepEqual(Array.from(first, item => item.angle), ['educational', 'satire']);
  assert.equal(first[0].source, source);
  assert.equal(requests[0].provider, 'gemini');
  assert.match(requests[0].messages[0].content, /Preserve its facts/);
  assert.match(requests[0].messages[1].content, /Playful satire/);

  responses.push(JSON.stringify({ angles: [{ key: 'educational', hook: 'Fresh hook', outline: 'Fresh outline' }] }));
  const second = await sandbox.generateRepurposeAngles({ ...inputs, angles: ['educational'] });
  let state = { repurposeIdeas: [], savedRepurpose: [{ id: 'history-1' }] };
  const update = (id, options) => { state = sandbox.reduce(state, { type: 'update-repurpose-idea', id, ...options }); };
  update('idea-1', { patch: { source, angles: inputs.angles } });
  update('idea-1', { versions: first });
  update('idea-1', { versions: second });
  update('idea-1', { versionId: first[0].id, versionPatch: { hook: 'Edited opening' } });
  update('idea-2', { patch: { source: 'Independent idea' } });

  responses.push(JSON.stringify({ slides: [{ heading: 'Open' }, { heading: 'Explain', body: 'Details' }, { heading: 'Close' }] }));
  const carousel = await sandbox.generateRepurposeFormat({ ...inputs, version: first[0], format: 'carousel' });
  assert.equal(carousel.text, '# Open\n\n# Explain\nDetails\n\n# Close');
  assert.match(requests.at(-1).messages[1].content, /Compare light and heavy days/);
  responses.push(JSON.stringify({ text: 'A caption' }));
  const caption = await sandbox.generateRepurposeFormat({ ...inputs, version: first[0], format: 'caption' });
  update('idea-1', { versionId: first[0].id, output: carousel });
  update('idea-1', { versionId: first[0].id, output: caption });
  update('idea-1', { versionId: first[0].id, outputId: carousel.id, outputPatch: { projectId: 'design-1' } });
  const saved = JSON.parse(JSON.stringify(state));
  const grouped = saved.repurposeIdeas.find(idea => idea.id === 'idea-1');
  assert.equal(grouped.versions.length, 3);
  assert.equal(grouped.versions[0].hook, 'Edited opening');
  assert.equal(grouped.versions[0].formats[0].projectId, 'design-1');
  assert.equal(grouped.versions[0].formats[1].text, 'A caption');
  assert.equal(grouped.versions[2].hook, 'Fresh hook');
  assert.equal(saved.repurposeIdeas.length, 2);
  assert.deepEqual(saved.savedRepurpose, [{ id: 'history-1' }]);

  responses.push(JSON.stringify({ angles: [{ key: 'satire', hook: 'Partial', outline: 'Keeps the valid version' }] }));
  assert.equal((await sandbox.generateRepurposeAngles(inputs)).length, 1);
  responses.push('bad JSON', JSON.stringify({ slides: [{ heading: 'Incomplete' }] }));
  await assert.rejects(sandbox.generateRepurposeAngles(inputs), /unreadable/);
  await assert.rejects(sandbox.generateRepurposeFormat({ ...inputs, version: first[0], format: 'carousel' }), /3–8 slides/);
  console.log('PASS: labelled generation, carousel markers, independent ideas, edit persistence, earlier versions, multiple formats, and malformed responses.');
}

main().catch(error => { console.error(error); process.exitCode = 1; });
