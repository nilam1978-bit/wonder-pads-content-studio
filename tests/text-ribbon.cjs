// Run with node tests/text-ribbon.cjs
const assert=require('node:assert/strict');
const vm=require('node:vm');
const src=require('node:fs').readFileSync(require.resolve('../editor-utils.jsx'),'utf8');
const part=(start,end)=>src.slice(src.indexOf(start),src.indexOf(end,src.indexOf(start)));
const env={now:()=>1,textLayout:el=>({height:el.fontSize*2})};
vm.runInNewContext([
  part('function slideFontRole','// Defaults only seed'),
  part('const HISTORY_LIMIT','const StoreCtx ='),
  part('const activeProject =','// ---------------- Responsive hooks'),
  part('function alignElementsToPage','\n}')+'\n}'
].join('\n'),env);
env.nearestWeight=(_,weight)=>weight;
const text={id:'t',type:'text',fontRole:'body',text:'Original',fontSize:40,fontFamily:'Montserrat',x:42};
const page={id:'one',elements:[text,{...text,id:'title',fontRole:'heading'}]};
const other={id:'two',elements:[{...text,id:'other',text:'Different words'},{...text,locked:true},{...text,hidden:true},{...text,fromBrand:true}]};
const project={id:'p',activeCanvasId:'one',canvases:[page,other]};
const start={activeProjectId:'p',projects:[project],selection:['t'],past:[],future:[]};
const patch={fontSize:60,align:'right',italic:true,underline:true,strike:true,fontWeight:700,color:'#fff',textEffect:'pill',letterSpacing:2,lineHeight:1.3};
const action={type:'apply-selected-text-style',projectId:'p',canvasId:'one',elementId:'t',allSlides:true,patch:{...patch,text:'bad',x:0}};
const changed=env.reducer(start,action);
const [one,two]=changed.projects[0].canvases;
for(const [key,value] of Object.entries(patch)){
  assert.equal(one.elements[0][key],value);
  assert.equal(two.elements[0][key],value);
}
assert.equal(two.elements[0].text,'Different words');
assert.equal(two.elements[0].x,42);
assert.equal(two.elements[0].h,120);
assert.equal(one.elements[1],page.elements[1]);
for(let i=1;i<4;i++)assert.equal(two.elements[i],other.elements[i]);
assert.equal(env.reducer(start,{...action,allSlides:false}).projects[0].canvases[1],other);
let drag=start;
for(const fontSize of [42,49,54])drag=env.reducer(drag,{...action,transient:true,patch:{fontSize}});
assert.equal(drag.past.length,0);
drag=env.reducer(drag,{type:'commit-transient',snapshot:project});
assert.equal(drag.past.length,1);
assert.equal(env.reducer(drag,{type:'undo'}).projects[0],project);
console.log('Text scopes, role isolation, layout and undo passed');

const mobile=require('node:fs').readFileSync(require.resolve('../editor-mobile-editor.jsx'),'utf8');
vm.runInNewContext(mobile.slice(mobile.indexOf('const matchingStyleFields'),mobile.indexOf('function MatchingStylePrompt')),env);
const edited={...text,fontFamily:'Instrument Serif',italic:true,text:'Local',x:77,highlightWords:['Local']};
const offer=env.matchingStyleChange(text,edited,page,project);
assert.deepEqual({...offer.patch},{fontFamily:'Instrument Serif',italic:true});
assert.equal(env.matchingStyleChange(text,{...edited,fontFamily:text.fontFamily,italic:false},page,project),null);
for(const canvases of [[page],[page,{...other,elements:other.elements.slice(1)}],[page,{...other,elements:[edited]}],[page,{...other,elements:[page.elements[1]]}]]){
  assert.equal(env.matchingStyleChange(text,edited,page,{...project,canvases}),null);
}
const local={...project,canvases:[{...page,elements:[edited,page.elements[1]]},other]};
const bulk=env.reducer({...start,projects:[local]},{...action,patch:offer.patch});
const target=bulk.projects[0].canvases[1].elements[0];
assert.equal(target.fontFamily,'Instrument Serif');
assert.equal(target.italic,true);
assert.equal(target.highlightWords,undefined);
assert.equal(target.text,'Different words');
assert.equal(target.x,42);
assert.equal(env.reducer(bulk,{type:'undo'}).projects[0],local);
console.log('Combined formatting, prompt eligibility and local edit preservation passed');

// Confirming a placement must preserve the IDs on the slide already edited.
env.placementElements=(placement,canvas)=>[{type:'text',id:canvas.id+'-'+placement,fromBrand:true}];
const placement={type:'apply-quick-brand',canvasId:'one',placement:'footer-bar'};
const placed=env.reducer(start,placement);
assert.equal(placed.projects[0].canvases[1],other);
const spread=env.reducer(placed,{...placement,allSlides:true,othersOnly:true});
assert.equal(spread.projects[0].canvases[0],placed.projects[0].canvases[0]);
assert.equal(spread.projects[0].canvases[1].elements.at(-1).id,'two-footer-bar');
assert.equal(env.reducer(spread,{type:'undo'}).projects[0],placed.projects[0]);
const cleared=env.reducer(spread,{...placement,placement:null,allSlides:true});
assert.deepEqual([...cleared.projects[0].canvases[1].elements],other.elements);
assert.deepEqual([...cleared.projects[0].canvases[0].elements],page.elements);
console.log('Brand placement scope, undo and independent elements passed');
