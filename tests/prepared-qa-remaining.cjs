const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..'),read=name=>fs.readFileSync(path.join(root,name),'utf8');
const context={window:{}};
vm.createContext(context);
for(const file of ['website-qa-data.js','website-qa.js','prepared-qa-drafts.js','prepared-qa-remaining-data.js','prepared-qa-remaining.js'])vm.runInContext(read(file),context);
const add=context.window.addRemainingQaDrafts;
const qa=context.window.WONDER_WEBSITE_QA_POSTS, copy=x=>JSON.parse(JSON.stringify(x));
const originalNumber=n=>qa.find(q=>q.qaNumber===n);
const numbers=Array.from({length:21},(_,i)=>i+17);
const q11={id:'my-11',contentEntryId:'wp-website-qa-11',name:'My finished Q11',finished:true,canvases:[{id:'my-slide',elements:[{text:'Personal edits'}]}]};
const q17={id:'my-17',contentEntryId:'wp-website-qa-17',name:'My own title',archived:true,canvases:[{id:'archived-slide',elements:[{text:'Do not overwrite'}]}]};
const q19={id:'my-19',name:'Q&A 19: Edited drying post',canvases:[{id:'edited-slide',elements:[]}]};
const legacy18={...originalNumber(18),id:'legacy-18'};
const state={projects:[q11,q17,q19],brand:{name:'My own Brand Kit'},contentDraft:{contentEntryId:legacy18.id,source:'Draft in progress'},contentDrafts:[{contentEntryId:'wp-website-qa-20'}],calendar:qa.map(q=>q.qaNumber===18?legacy18:q.qaNumber===21?{...q,status:'posted'}:q.qaNumber===22?{...q,libraryRemoved:true}:q.qaNumber===23?{...q,libraryUsed:true}:q),activeProjectId:q11.id,view:'editor'};
const snapshot=JSON.stringify(state);
const updated=add(state,true,1234);
assert.equal(JSON.stringify(state),snapshot,'workspace must not be mutated');
assert.equal(updated.brand,state.brand);assert.equal(updated.contentDraft,state.contentDraft);assert.equal(updated.contentDrafts,state.contentDrafts);
assert.equal(updated.calendar,state.calendar);assert.equal(updated.activeProjectId,q11.id);assert.equal(updated.view,'editor');
assert.deepEqual(copy(updated.projects.slice(0,-3).map(p=>p.qaNumber)),numbers.filter(n=>n>23));
assert.equal(updated.projects.at(-3),q11);assert.equal(updated.projects.at(-2),q17);assert.equal(updated.projects.at(-1),q19);
assert.equal(updated.preparedQaDrafts20270101,true);
assert.equal(add(updated),updated);
assert.equal(add({...updated,projects:updated.projects.filter(p=>p.qaNumber!==24)}).projects.some(p=>p.qaNumber===24),false,'deletion must survive reload');
const fresh={projects:[],calendar:qa,brand:{}};
assert.equal(add(fresh,true),fresh,'fresh browser must opt in');
const all=add(fresh,false,1000);
assert.deepEqual(copy(all.projects.map(p=>p.qaNumber)),numbers);
assert.equal(all.projects.reduce((n,p)=>n+p.canvases.length,0),84);
assert.equal(add({projects:[],calendar:qa,preparedQaDrafts20270101:true},false).projects.length,0);
const ids=new Set();
const unique=id=>{assert(!ids.has(id),'Duplicate ID '+id);ids.add(id)};
const lum=hex=>hex.match(/[0-9a-f]{2}/gi).map(x=>parseInt(x,16)/255).map(x=>x<=.04045?x/12.92:((x+.055)/1.055)**2.4).reduce((a,b,i)=>a+b*[.2126,.7152,.0722][i],0);
const ratio=(a,b)=>{const values=[lum(a),lum(b)].sort((a,b)=>a-b);return (values[1]+.05)/(values[0]+.05)};
const colours=new Set();
for(const p of all.projects){
  unique(p.id);
  const original=originalNumber(p.qaNumber);
  assert.equal(p.name,original.title);assert.equal(p.caption,original.caption);
  assert.equal(p.canvases.length,original.slides.length);
  assert.equal(p.activeCanvasId,p.canvases[0].id);
  assert(!p.finished&&!p.thumbnail);
  assert.equal(p.contentWorkspaceSettings.autoClosing,false);
  assert.equal(p.canvases[0].slideKind,'hook');assert.equal(p.canvases.at(-1).slideKind,'cta');
  assert.equal(p.canvases[0].bg.value,p.canvases.at(-1).bg.value,'CTA matches its cover');
  assert(p.canvases[0].elements.some(e=>e.qaCoverBadge));
  assert(context.window.isPreparedQaClosing(p.canvases.at(-1)));
  colours.add(p.canvases[0].bg.value);
  if(p.canvases.length>=4)assert.notEqual(p.canvases[1].bg.value,p.canvases[2].bg.value,'middle colours should vary');
  for(const [i,c] of p.canvases.entries()){
    unique(c.id);assert.equal(c.w,1080);assert.equal(c.h,1350);
    const authored=c.elements.filter(e=>e.contentBlockId);
    assert.deepEqual(copy(authored.map(e=>e.text)),[original.slides[i].title,original.slides[i].body].filter(Boolean));
    assert(authored.every(e=>!e.locked && !e.hidden && e.type==='text'));
    if(authored.length>1)assert(authored[0].y+authored[0].h<authored[1].y,'title/body overlap');
    for(const e of c.elements){
      unique(e.id);
      assert(e.x>=0&&e.y>=0&&e.x+e.w<=c.w&&e.y+e.h<=c.h, 'Element out of bounds: '+e.id);
      assert(!e.stickerId&&e.type!=='icon'&&e.type!=='frame','No illustration requested');
      if(e.type==='image'){assert(e.fromBrand&&e.role==='logo'&&fs.existsSync(path.join(root,e.src)));}
      if(e.type==='text'&&!e.qaCoverBadge)assert(ratio(c.bg.value,e.color)>=4.5,'insufficient text contrast '+e.id);
      if(e.contentBlockId)assert(e.y+e.h<=1100,'body text must leave footer clearance');
    }
  }
}
assert.equal(colours.size,5,'five topic cover palettes');
assert.equal(add({...fresh,calendar:[legacy18,...qa.filter(q=>q.qaNumber!==18)]},false).projects.find(p=>p.qaNumber===18).contentEntryId,'legacy-18');
assert.notEqual(add(fresh,false).projects[0].canvases,all.projects[0].canvases);
const repurposed={...fresh,projects:[{id:'existing-version',repurposeIdeaId:'idea'}],repurposeIdeas:[{id:'idea',libraryPostId:'wp-website-qa-17'}]};
assert(!add(repurposed).projects.some(p=>p.qaNumber===17));
console.log('PASS: all 21 Q&A designs / 84 editable slides, original text/captions, five palette covers, varied middle colours, matching CTA, contrast, no added illustrations, non-destructive migration and duplicate prevention.');
