const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..'),utils=fs.readFileSync(path.join(root,'editor-utils.jsx'),'utf8'),ai=fs.readFileSync(path.join(root,'editor-ai.jsx'),'utf8');
const ctx={now:()=>1,textLayout:el=>({height:el.text.length*2}),applyVoiceRules:text=>text};
vm.createContext(ctx);
vm.runInContext(utils.slice(utils.indexOf('const HISTORY_LIMIT'),utils.indexOf('// -------------- Snap guides')),ctx);
vm.runInContext(ai.slice(ai.indexOf('function slideWritingTargets'),ai.indexOf('async function aiWriteSlides')),ctx);
const text=(id,value,extra={})=>({id,type:'text',text:value,w:400,h:40,x:12,y:34,fontSize:20,...extra});
const project={id:'p',activeCanvasId:'a',canvases:[
  {id:'a',elements:[text('title','One'),text('locked','Locked',{locked:true}),text('hidden','Hidden',{hidden:true}),text('brand','Wonder Pads',{fromBrand:true}),text('empty','')]},
  {id:'b',elements:[text('title','Two'),{id:'photo',type:'image',src:'keep.webp'}]}
]};
const state={activeProjectId:'p',projects:[project],past:[],future:[],selection:[]};
assert.equal(ctx.slideWritingTargets(project,'a',false).length,1);
const targets=ctx.slideWritingTargets(project,'a',true);assert.equal(targets.length,2);assert.notEqual(targets[0].id,targets[1].id);
const response=JSON.stringify({items:targets.map(t=>({id:t.id,text:t.original+' revised'}))});
const items=ctx.parseSlideWriting('```json\n'+response+'\n```',targets,{});
for(const payload of ['invalid','null',JSON.stringify({items:[]}),JSON.stringify({items:[{id:targets[0].id,text:'A'},{id:targets[0].id,text:'B'}]}),JSON.stringify({items:targets.map(t=>({id:t.id,text:''}))})])assert.throws(()=>ctx.parseSlideWriting(payload,targets,{}));
const action={type:'apply-slide-writing',projectId:'p',canvasId:'a',items};
const next=ctx.reducer(state,action);assert.equal(next.past.length,1);assert.equal(next.projects[0].canvases[0].elements[0].text,'One revised');assert.equal(next.projects[0].canvases[1].elements[0].text,'Two revised');
assert.deepEqual(JSON.parse(JSON.stringify(next.projects[0].canvases[0].elements.slice(1))),project.canvases[0].elements.slice(1));
assert.deepEqual(JSON.parse(JSON.stringify(next.projects[0].canvases[1].elements[1])),project.canvases[1].elements[1]);
assert.equal(next.projects[0].canvases[0].elements[0].x,12);
assert.equal(JSON.stringify(ctx.reducer(next,{type:'undo'}).projects[0]),JSON.stringify(project));
assert.equal(JSON.stringify(ctx.reducer(ctx.reducer(next,{type:'undo'}),{type:'redo'}).projects[0]),JSON.stringify(next.projects[0]));
for(const mutate of [p=>p.canvases[1].elements[0].text='Changed',p=>p.canvases[1].elements[0].locked=true,p=>p.canvases[1].elements[0].hidden=true,p=>p.canvases.pop(),p=>p.activeCanvasId='b']){
  const changed=JSON.parse(JSON.stringify(state));mutate(changed.projects[0]);assert.equal(ctx.reducer(changed,action),changed,'Stale suggestions must apply nothing');
}
assert.equal(ctx.reducer(state,{...action,projectId:'other'}),state);
assert.equal(ctx.reducer(state,{...action,items:[items[0],items[0]]}),state);
console.log('PASS: slide scope, identity/locked/hidden exclusion, strict AI response validation, atomic cross-slide apply, one Undo/Redo, stale text/lock/deletion/navigation rejection.');
