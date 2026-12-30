const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..'),read=name=>fs.readFileSync(path.join(root,name),'utf8');
const context={window:{}};
vm.createContext(context);
for(const name of ['website-qa-data.js','website-qa.js','prepared-qa-drafts.js'])vm.runInContext(read(name),context);
const add=context.window.addPreparedQaDrafts;
const copy=x=>JSON.parse(JSON.stringify(x));
const qa=context.window.WONDER_WEBSITE_QA_POSTS;
const q11={id:'my-q11',contentEntryId:'wp-website-qa-11',name:'Q&A 11: My personalised question',canvases:[{id:'mine',elements:[{text:'My edits',x:42}]}],finished:true};
const q13={id:'my-q13',contentEntryId:'wp-website-qa-13',name:'My edited shifting post',canvases:[{id:'my-canvas',elements:[{text:'My edits'}]}],archived:true};
const brand={logo:'my-own-logo',colors:['#000000']};
const state={projects:[q11,q13],calendar:qa,contentDraft:{contentEntryId:'wp-website-qa-15',source:'My work in progress'},brand,activeProjectId:q11.id,view:'editor'};
const before=JSON.stringify(state);
const next=add(state,true,123456);
assert.equal(JSON.stringify(state),before,'No original state mutated');
assert.equal(next.brand,brand);
assert.equal(next.activeProjectId,q11.id);
assert.equal(next.view,'editor');
assert.equal(next.projects.at(-2),q11);assert.equal(next.projects.at(-1),q13);
assert.equal(next.contentDraft,state.contentDraft);
assert.deepEqual(copy(next.projects.slice(0,3).map(p=>p.qaNumber)),[12,14,16]);
assert.equal(next.preparedQaDrafts20261230,true);
assert.equal(add(next,true),next);
const deleted={...next,projects:next.projects.filter(p=>p.qaNumber!==12)};
assert.equal(add(deleted,true),deleted,'Deleted drafts are never resurrected');
const fresh={projects:[],calendar:qa,brand};
assert.equal(add(fresh,true),fresh,'No automatic additions to a new browser');
const first=add(fresh,false,123456);
assert.deepEqual(copy(first.projects.map(p=>p.qaNumber)),[12,13,14,15,16]);
for(const p of first.projects){
  assert.equal(p.canvases.length,4);
  assert.equal(p.activeCanvasId,p.canvases[0].id);
  assert.equal(p.finished,false);
  assert(p.caption);
  for(const c of p.canvases){
    assert.equal(c.w,1080);assert.equal(c.h,1350);
    assert(c.elements.some(e=>e.type==='text'&&e.text));
    for(const image of c.elements.filter(e=>e.type==='image'))assert(fs.existsSync(path.join(root,image.src)),image.src);
  }
}
const legacy=copy(qa[11]);legacy.id='legacy-local-q12';
const previous={...state,calendar:[legacy,...qa.filter(p=>p.qaNumber!==12)]};
assert.equal(add(previous,true).projects.find(p=>p.qaNumber===12).contentEntryId,legacy.id);
const withLocal12={...previous,projects:[...previous.projects,{id:'legacy-design',contentEntryId:legacy.id,name:'My customised title'}]};
assert(!add(withLocal12,true).projects.some(p=>p.id==='wpr-prepared-qa-20261230-12'));
const posted={...fresh,calendar:qa.map(p=>p.qaNumber===16?{...p,status:'posted'}:p)};
assert.equal(add(posted,false).projects.length,4);
assert.notEqual(add(fresh,false).projects[0].canvases,first.projects[0].canvases,'Separate import instances are independently editable');
console.log('PASS: all five editable projects and asset references; additive import, legacy links, existing drafts, archived/posted content and safe deletion/reload.');
