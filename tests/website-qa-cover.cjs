const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const read = name => fs.readFileSync(path.join(__dirname,'..',name),'utf8');
const take = (name, start, end) => {
  const source = read(name);
  const from=source.indexOf(start),to=source.indexOf(end,from);
  assert(from>=0&&to>from,name);
  return source.slice(from,to);
};
let id = 0;
const context = vm.createContext({
  window:{},
  uid:()=>String(++id),
  now:()=>1000,
  clamp:(n,min,max)=>Math.min(max,Math.max(min,n)),
  document:{createElement:()=>({getContext:()=>({
    font:'',
    measureText(text){return {width:text.length*Number(this.font.match(/([\d.]+)px/)[1])*.55};},
  })})},
});
const run = source => vm.runInContext(source,context);
run(read('qa-cover-badge-font.js').split('\n').find(line=>line.startsWith('const QA_COVER_BADGE_FONT')));
run(take('editor-utils.jsx','const newElement =','// Tiny logos'));
run(take('editor-utils.jsx','const SLIDE_TEXT_STYLES','function starterBackgroundElements'));
run(take('editor-utils.jsx','function applyBrandSlideFonts','function slideTextRole'));
run(take('editor-export.jsx','let textMeasureContext','function fitTextSize'));
run(take('ready-content.jsx','function readyPostSlides','function fullSinglePostCanvas'));
run(read('final-carousel.jsx').split('\n').find(line=>line.startsWith('const SLIDE_MARK')));
run(read('website-qa-data.js'));
run(read('website-qa.js'));
run(take('content-workspace.jsx','const CONTENT_LOOKS','function contentOverflow'));

const posts = context.window.WONDER_WEBSITE_QA_POSTS;
assert.equal(posts.length,37);
for(const post of posts){
  for(const brand of [{},{logo:'logo.png',coverLogoSize:250}]){
    const draft=context.contentDraftFromPost(post);
    const project=context.contentProjectFromDraft(draft,brand);
    assert.equal(project.canvases.length,post.slides.length);
    const [cover,...inside]=project.canvases;
    const badges=cover.elements.filter(element=>element.qaCoverBadge);
    assert.equal(badges.length,1,post.title);
    const [badge]=badges;
    const heading=cover.elements.find(element=>element.__role==='heading');
    assert.equal(badge.text,'Q & A series');
    assert.equal(badge.textEffect,'pill');
    assert.equal(badge.locked,false);
    assert.equal(heading.text,post.slides[0].title);
    assert(heading.y>=badge.y+badge.h+40,post.title);
    const logo=cover.elements.find(element=>element.brandSlot==='logo');
    if(logo)assert(logo.x>badge.x+badge.w,post.title);
    assert(!inside.some(slide=>slide.elements.some(element=>element.qaCoverBadge)),post.title);
  }
}
const [first]=posts;
const legacy={...first,id:'old-import',packId:'user-uploads',title:first.slides[0].title,qaSeries:undefined,qaNumber:undefined};
const legacyDesign=context.contentProjectFromDraft(context.contentDraftFromPost(legacy),{});
assert.equal(legacyDesign.canvases[0].elements.filter(element=>element.qaCoverBadge).length,1);
const unrelated={id:'ordinary',packId:'user-uploads',format:'Carousel',title:'Ordinary post',
  stylePair:'clear',exactSlides:true,slides:[{title:'Cover'},{title:'Second slide'}]};
const control=context.contentProjectFromDraft(context.contentDraftFromPost(unrelated),{});
assert(!control.canvases.some(slide=>slide.elements.some(element=>element.qaCoverBadge)));
console.log('PASS: Website Q&A projects open with one editable cover badge, clear of the heading and logo.');
