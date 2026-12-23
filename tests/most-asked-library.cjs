const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const read = name => fs.readFileSync(path.join(__dirname, '..', name), 'utf8');
let id = 0;
const context = vm.createContext({window:{}, uid:()=>String(++id), now:()=>100});
const run = code => vm.runInContext(code, context);
const utils = read('editor-utils.jsx');
run(utils.slice(utils.indexOf('function normalizeLongDashes'), utils.indexOf('function reducer(')));
run(read('ready-content-data.js'));
run(read('website-qa-data.js'));
run(read('website-qa.js'));
run(read('final-carousel.jsx').split('\n').find(line=>line.startsWith('const SLIDE_MARK')));
const ready = read('ready-content.jsx');
run(ready.slice(0, ready.indexOf('function QuotePostPreview')));
const workspace = read('content-workspace.jsx');
run(workspace.slice(0, workspace.indexOf('function contentProjectFromDraft')));
const firstCase = utils.indexOf("    case 'import-ready-posts':");
const nextCase = utils.indexOf("    case 'set-content-draft':", firstCase);
run('function importPosts(state, action) { action=normalizeAppProse(action); switch(action.type) {' +
  utils.slice(firstCase, nextCase) + '}}');

const posts = context.window.WONDER_READY_POSTS;
const archiveIds = ['wp-library-wash','wp-script-42','wp-script-78','wp-story-cost','wp-script-51'];
const savedPost = {...posts.find(post=>post.id===archiveIds[0]), packId:'wp-weeks-1-8', caption:'My edited wording'};
delete savedPost.archived;
const state = {calendar:[savedPost], projects:[{id:'design', contentEntryId:savedPost.id, name:'My design'}]};
const action = {type:'import-ready-posts', posts};
const imported = context.importPosts(state, action);
assert.equal(context.importPosts(imported, action), imported);
const copy = imported.calendar.find(post=>post.id===savedPost.id);
assert.equal(copy.archived, true);
assert.equal(copy.caption, savedPost.caption);
assert.equal(JSON.stringify(imported.projects), JSON.stringify(state.projects));
const archived = context.filterReadyLibrary(imported.calendar, {section:'archive'});
const active = context.filterReadyLibrary(imported.calendar);
for (const id of archiveIds) {
  assert(archived.some(post=>post.id===id), id);
  assert(!active.some(post=>post.id===id), id);
}
assert.equal(context.filterReadyLibrary(imported.calendar, {section:'qa-website'}).length, 37);

const mostAsked = context.filterReadyLibrary(imported.calendar, {section:'questions'});
assert.equal(mostAsked.length, 12);
assert.equal(new Set(mostAsked.map(post=>post.id)).size, 12);
for (const post of mostAsked) {
  assert.equal(context.readySectionName(post), 'Most Asked');
  const draft = context.contentDraftFromPost(post);
  assert.equal(draft.caption, post.caption);
  assert.equal(draft.contentEntryId, post.id);
  assert.equal(draft.slides.length, post.format==='Carousel' ? post.slides.length : 1);
  assert.equal(draft.slides[0].blocks[0].text, post.slides[0]?.title || post.imageText.split(' / ')[0]);
}
console.log('PASS: the 12 Most Asked posts load and go to canvas, and archiving preserves saved words and designs.');
