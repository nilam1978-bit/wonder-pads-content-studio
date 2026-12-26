// Run with node tests/batch-text-position.cjs. Exercise the actual page controls and reducer.
const assert=require('node:assert/strict');
const vm=require('node:vm');
const src=require('node:fs').readFileSync(require.resolve('../editor-utils.jsx'),'utf8');
const part=(start,end)=>src.slice(src.indexOf(start),src.indexOf(end,src.indexOf(start)));
const env={now:()=>1,textLayout:el=>({height:el.fontSize*2})};
vm.runInNewContext([
  part('const HISTORY_LIMIT','const StoreCtx ='),
  part('const activeProject =','// ---------------- Responsive hooks'),
  part('function alignElementsToPage','\n}')+'\n}'
].join('\n'),env);
const text={id:'t',type:'text',text:'Keep me',x:30,y:20,w:200,h:80,fontSize:40,fontFamily:'Montserrat'};
const image={id:'i',type:'image',x:100,y:180,w:60,h:50};
const locked={...text,id:'locked',locked:true};
const page={id:'a',w:1080,h:1350,elements:[text,image,locked]};
const project={id:'p',activeCanvasId:'a',canvases:[page,{...page,id:'b'}]};
const start={activeProjectId:'p',projects:[project],selection:['t'],past:[],future:[]};
let state=start;
const dispatch=action=>{state=env.reducer(state,action)};
const elements=()=>state.projects[0].canvases[0].elements;
for(const [dir,x,y] of [['left',0,20],['right',880,20],['hcenter',440,20],['top',30,0],['bottom',30,1270],['vmiddle',30,635]]){
  state=start;
  env.alignElementsToPage(state,dispatch,dir);
  assert.deepEqual({...elements()[0]},{...text,x,y});
  assert.equal(elements()[1],image);
  assert.equal(state.projects[0].canvases[1],project.canvases[1]);
  dispatch({type:'undo'});assert.equal(elements()[0],text);
  dispatch({type:'redo'});assert.equal(elements()[0].x,x);
}
state=start;
dispatch({type:'update-elements-batch',transient:true,updates:[
  {id:'t',patch:{fontSize:48}},{id:'i',patch:{x:12}},{id:'locked',patch:{x:42}}
]});
assert.equal(elements()[0].h,96);
assert.equal(elements()[1].x,12);
assert.equal(elements()[2],locked);
assert.equal(state.past.length,0);
console.log('Text positioning, mixed batch, lock, slide isolation and history passed');
