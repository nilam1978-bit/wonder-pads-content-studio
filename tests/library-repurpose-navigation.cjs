const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const assert = require('node:assert/strict');

const root = path.join(__dirname, '..');
const read = name => fs.readFileSync(path.join(root, name), 'utf8');
const storage = new Map();
const context = vm.createContext({
  window: {},
  readyPostSlides: post => post.slides || [],
  studioShow: (dispatch, view) => dispatch(view),
  sessionStorage: {
    getItem: key => storage.get(key) ?? null,
    setItem: (key, value) => storage.set(key, value),
    removeItem: key => storage.delete(key),
  },
});
const ui = read('repurpose-angles-ui.jsx');
vm.runInContext(read('website-qa-data.js') + '\n' + read('website-qa.js') + '\n' + read('repurpose-angles.js') +
  '\n' + ui.slice(ui.indexOf('function showRepurpose('), ui.indexOf('function RepurposeIdeasLibrary(')), context);

const post = context.websiteQaInitialEntries().find(entry => entry.qaNumber === 37);
const source = context.libraryRepurposeSource(post);
assert.match(source, /What are the disadvantages of cloth pads\?/);
for (const slide of post.slides) assert(source.includes(slide.body));
assert(source.includes(post.caption));
assert.equal(context.libraryRepurposeSource({ layout: 'source-draft', sourceText: 'My exact words' }), 'My exact words');
assert.match(context.libraryRepurposeSource({ title: 'A Reel', script: 'Film the first step' }), /Film the first step/);
const savedIdea = { id: 'existing', libraryPostId: post.id, source: 'My edited version', versions: [{}] };
assert.equal(context.repurposeLibraryIdea([savedIdea], post.id), savedIdea);

const calls = [];
const dispatch = view => calls.push(view);
context.showRepurpose(dispatch, { input: source, postId: post.id, returnTo: { postId: post.id } });
assert.equal(calls.at(-1), 'repurpose');
assert.equal(JSON.parse(storage.get('simple-preview-repurpose-seed')).input, source);
const returnSeed = { mode: 'angles', ideaId: savedIdea.id, returnTo: { postId: post.id } };
storage.set('wpr-repurpose-canvas-return', JSON.stringify(returnSeed));
context.returnToRepurposeFromCanvas(dispatch, { repurposeIdeaId: savedIdea.id });
assert.deepEqual(JSON.parse(storage.get('simple-preview-repurpose-seed')), returnSeed);
assert(!storage.has('wpr-repurpose-canvas-return'));
context.showLibraryPost(dispatch, post.id);
assert.equal(storage.get('wpr-ready-selected'), post.id);
assert.equal(calls.at(-1), 'ready-content');
assert.equal(context.canvasBackDestination('ready-content', { contentEntryId: post.id }).view, 'ready-content');
assert.equal(context.canvasBackDestination('carousel', { contentEntryId: post.id }).view, 'ready-content');
assert.equal(context.canvasBackDestination('repurpose', {}).view, 'repurpose');
assert.equal(context.canvasBackDestination('home', { contentEntryId: post.id }).view, 'home');
context.returnToRepurposeFromCanvas(dispatch, {});
assert.equal(JSON.parse(storage.get('simple-preview-repurpose-seed')).mode, 'formats');
console.log('PASS: actual Q&A 37 words, draft and Reel inputs, idea reuse, and both canvas return paths.');
