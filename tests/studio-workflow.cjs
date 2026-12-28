const fs=require('fs'),vm=require('vm'),assert=require('node:assert/strict');
const env={QA_COVER_BADGE_FONT:'Badge',SUB_MARK:/^## /,CAROUSEL_CTA_CHOICES:{generic:{title:'Try it',body:'Save this'}},window:{},textLayout:e=>({height:e.fontSize*1.3}),nearestWeight:(f,w)=>w,createContext:()=>null,assert,coverLogoPixels:()=>85,ctaEngagementElements:()=>[],platformById:()=>({})};
const u=fs.readFileSync(require.resolve('../editor-utils.jsx'),'utf8'),c=fs.readFileSync(require.resolve('../content-workspace.jsx'),'utf8');
const mobile=fs.readFileSync(require.resolve('../editor-mobile-editor.jsx'),'utf8');
const nav=fs.readFileSync(require.resolve('../simple-studio.jsx'),'utf8');
vm.runInNewContext(nav.slice(0,nav.indexOf('// Wonder Pads studio navigation'))+
 mobile.slice(mobile.indexOf('function isMobileClosingSlide'),mobile.indexOf('function mobileLayoutChoices'))+
 u.slice(u.indexOf('const uid ='),u.indexOf('function applySlideFonts'))+c.slice(0,c.indexOf('function contentOverflow'))+`
const b={handles:[{id:'ig',platform:'instagram',value:'@ecoclothpad'}],defaultCover:'statement',slideProfiles:{
 '4:5-Cover@statement':{type:{heading:{size:100,family:'Nunito'}}},
 '4:5-Cover@editorial':{type:{heading:{size:72,family:'Josefin Sans'}}},
 '4:5-Cover':{place:{ig:{visible:true,size:32,x:.1,y:.88,family:'Roboto',italic:true,align:'right',letterSpacing:1}}}
}};
const block={role:'heading',id:'title',text:'My words'};
for(const t of kitTopics(b))for(const layout of KIT_COVERS)for(const kind of ['hook','content','cta']){
 const page=renderContentSlide({id:'a',blocks:[block],kind,look:'blank'},{topicId:t.id,coverStyle:layout.id},b);
 const title=page.elements.find(e=>e.contentBlockId);
 assert.equal(title.text,'My words');
 if(kind==='content')assert.notEqual(page.bg.value,t.bg);
 else assert.equal(page.bg.value,t.bg);
 if(kind==='hook'){
 const ig=page.elements.find(e=>e.kitKey==='ig');
 assert.equal(ig.fontFamily,'Roboto');assert.equal(ig.align,'right');assert(ig.italic);
 if(layout.id==='statement')assert.equal(title.fontFamily,'Nunito');
 if(layout.id==='editorial')assert.equal(title.fontFamily,'Josefin Sans');
 const again=topicSlide(page,kitTopics(b)[0]);
 assert.equal(again.elements.find(e=>e.contentBlockId).fontFamily,title.fontFamily);
 assert.equal(again.elements.find(e=>e.kitKey==='ig').x,ig.x);
 }
}
const one=renderContentSlide({id:'a',kind:'hook',blocks:[block]},{topicId:'education'},b);
const two=renderExistingContentLayout(one,b,KIT_COVERS[1],'hook');
assert.equal(two.bg.value,'#DDE5D5');
assert.equal(two.elements.find(e=>e.contentBlockId).fontFamily,'Josefin Sans');
assert.equal(two.elements.find(e=>e.kitKey==='ig').fontFamily,'Roboto');
studioSession.setItem('wpr-ready-selected','one');
assert.equal(studioSession.getItem('wpr-ready-selected'),'one');
studioSession.removeItem('wpr-ready-selected');
assert.equal(studioSession.getItem('wpr-ready-selected'),null);
const originalDraft={...contentDraftNew('Words'),qaCoverBadge:true,settings:{size:'portrait',format:'carousel',autoClosing:false,topicId:'education'},
 slides:[{id:'a',kind:'hook',blocks:[block]},{id:'b',kind:'content',blocks:[block]}]};
const project=contentProjectFromDraft(originalDraft,b);
const last=project.canvases[1];
assert(!isMobileClosingSlide(last,project));
assert(isMobileClosingSlide({...last,slideKind:'cta'},project));
assert.equal(project.canvases[0].elements.filter(e=>e.qaCoverBadge).length,1);
const reopened=contentDraftFromProject(project);
assert.equal(reopened.settings.autoClosing,false);
assert.equal(reopened.settings.coverStyle,'statement');
assert(reopened.qaCoverBadge);
const pages=renderDraftPages(reopened,{...b,slideFontHeading:'Legacy font'});
assert.equal(pages.length,2);
assert.equal(pages[0].elements.find(e=>e.contentBlockId).fontFamily,'Nunito');
assert.equal(pages[0].elements.find(e=>e.kitKey==='ig').fontFamily,'Roboto');
const manual=renderContentSlide({kind:'hook',look:'blank',blocks:[block]},{blank:true},b);
assert.equal(manual.contentLook,'blank');
const empty=renderContentSlide({kind:'content',look:'gentle',blocks:[block]}, {},{handles:[]});
assert(!empty.elements.some(e=>e.brandSlot));
for(const [ratio,w,h] of KIT_RATIOS){
 const prefs={...b,slideProfiles:{[ratio+'-Cover@statement']:{type:{heading:{family:'Custom',position:{x:.07,y:.21},boxWidth:65}}},
 [ratio+'-Cover']:{place:{ig:{visible:false}}}}};
 const copy=applyKitToCopy(resizeSlideToFit(one,{w,h}),prefs);
 const heading=copy.elements.find(e=>e.contentBlockId);
 assert.equal(heading.fontFamily,'Custom');
 assert(Math.abs(heading.y-h*.21)<.01);
 assert(!copy.elements.some(e=>e.kitKey==='ig'));
}
assert.equal(renderContentSlide({blocks:[block],kind:'hook'},{topicId:'education'},b).mobileLayoutId,'statement');
`,env);
console.log('108 topic/layout cases, resize, brand visibility, Q&A, navigation and reopening passed')

// Use the actual layout catalogues and Library records.
const read=name=>fs.readFileSync(require.resolve('../'+name),'utf8');
const occasions=read('occasion-layouts.jsx'),closings=read('closing-layouts.jsx');
vm.runInNewContext(read('ready-content-data.js'),env);
vm.runInNewContext(occasions.slice(0,occasions.indexOf('function occasionLayoutCanvas'))+
 closings.slice(0,closings.indexOf('];')+2)+
 mobile.slice(mobile.indexOf('const MOBILE_EVERYDAY_LAYOUTS'),mobile.indexOf('function isMobileClosingSlide'))+
 mobile.slice(mobile.indexOf('function mobileLayoutChoices'),mobile.indexOf('function MobileLayoutThumbnail'))+
 `
function readyPostSlides(post){return post.slides}
const guide=window.WONDER_READY_POSTS.find(p=>p.title.startsWith('Which side of a cloth pad'));
const pop=window.WONDER_READY_POSTS.find(p=>p.kitId==='popup');
const guideDraft=contentDraftFromPost(guide);
assert.equal(guideDraft.settings.topicId,'education');
const guideDesign=contentProjectFromDraft(guideDraft,b);
const [front,inside]=guideDesign.canvases;
assert.equal(front.bg.value,'#DDE5D5');
assert.equal(front.mobileLayoutId,'large-text');
assert(front.elements.some(e=>e.text===guide.slides[0].title));
const ids=(page,kind,tab='recommended',p=guideDesign)=>mobileLayoutChoices(tab,kind,page,p).map(l=>l.id);
assert(!ids(front,'hook').includes('market-day'));
assert(ids(front,'hook','all').includes('market-day'));
assert.equal(ids(inside,'content')[0],'editorial');
assert.equal(ids(guideDesign.canvases.at(-1),'cta')[0],'save');
const event=contentProjectFromDraft(contentDraftFromPost(pop),b);
assert.equal(ids(event.canvases[0],'hook','recommended',event)[0],'market-day');
assert.equal(ids(event.canvases.at(-1),'cta','recommended',event)[0],'see-you-at-market');
assert.equal(contentDraftNew('A long post',pop).settings.topicId,'news');
assert.equal(rankedLayouts('hook','x'.repeat(90),'')[0],'editorial');
assert.equal(rankedLayouts('content','Tips','1. Start')[0],'editorial');
assert.equal(libraryLayoutHints({librarySection:'questions'}).topicId,'qa');
assert.equal(libraryLayoutHints({title:'Ready stock drop'}).occasion,'rts-drop');
`,env);
console.log('Library guide, event, topic colours and slide recommendations passed');
