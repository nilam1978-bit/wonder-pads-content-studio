// Run: node tests/photo-cutout.cjs. No external dependencies.
// Canvas, browser and model APIs are mocked: real device inference/painting still needs browser testing.
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const read=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8'),utils=read('editor-utils.jsx'),exportCode=read('editor-export.jsx');
function makeApi(extra={}){
  const context={window:{},React:{},uid:(()=>{let n=0;return()=>String(++n);})(),now:()=>123,clamp:(n,a,b)=>Math.max(a,Math.min(b,n)),FLORAL_STICKERS:[],textLayout:el=>({height:40+Math.ceil((el.text||'').length/30)*40}),...extra};
  vm.createContext(context);
  vm.runInContext(utils.slice(utils.indexOf('const isIllustration'),utils.indexOf('// Branded backgrounds'))+'\n'+utils.slice(utils.indexOf('const HISTORY_LIMIT'),utils.indexOf('// -------------- Snap guides'))+'\n'+exportCode.slice(exportCode.indexOf('function canvasToSVG'),exportCode.indexOf('// ---------- File save helper'))+'\n'+utils.slice(utils.indexOf('function studioSnapshot'),utils.indexOf('function StoreProvider'))+'\n'+read('photo-cutout.js')+'\n'+read('photo-cutout-ui.js')+'\n'+read('compact-text-editor.js')+'\nObject.assign(window,{reducer,photoCutoutPatch,elementToSVG,studioSnapshot});',context);
  return context.window;
}
async function runPhotoCutoutChecks(api,assert){
  const {reducer,photoCutoutPatch,cutoutWorkingSize,cutoutRelativeMask,equalCutoutAlpha,cutoutBrushPoints,limitCutoutHistory,paintCutoutMask,putCutoutAlpha,cutoutAlpha}=api;
  for(const [w,h,outW,outH]of [[4000,2000,1400,700],[2000,4000,700,1400],[300,200,300,200],[1400,1400,1400,1400]]){const s=cutoutWorkingSize(w,h);assert.equal(s.w,outW);assert.equal(s.h,outH);}
  assert(equalCutoutAlpha(cutoutRelativeMask(new Uint8ClampedArray([255,128,0]),new Uint8ClampedArray([128,64,0])),new Uint8ClampedArray([128,128,0])));
  assert(!equalCutoutAlpha(new Uint8ClampedArray([0]),new Uint8ClampedArray([1])));
  let pixels;const maskContext={createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)}),putImageData:image=>{pixels=image.data;},getImageData:()=>({data:pixels})};
  const alphas=new Uint8ClampedArray([0,64,128,255]);putCutoutAlpha(maskContext,alphas,2,2);assert(equalCutoutAlpha(alphas,cutoutAlpha(maskContext,2,2)));
  for(const r of [4,20,70]){const points=cutoutBrushPoints({x:10,y:10},{x:810,y:410},r);assert(points.length>0);let prev={x:10,y:10};for(const p of points){assert(Math.hypot(p.x-prev.x,p.y-prev.y)<=Math.max(1,r*.22)+1e-6);prev=p;}assert.equal(prev.x,810);assert.equal(prev.y,410);}
  for(const mode of ['erase','restore']){
    const operations=[];const context={save(){},restore(){},set globalCompositeOperation(value){operations.push(value);},createRadialGradient(x,y,inner,x2,y2,outer){assert(inner<outer);return {addColorStop(){}};},beginPath(){},arc(){},fill(){}};
    paintCutoutMask(context,{x:10,y:10},{x:40,y:40},12,0,mode);assert.equal(operations[0],mode==='erase'?'destination-out':'source-over');
  }
  const snapshot=new Uint8ClampedArray(2*1024*1024);let history=[];for(let i=0;i<40;i++)history=limitCutoutHistory(history,snapshot);assert.equal(history.length,12);
  const image={id:'photo',type:'image',src:'data:image/png;base64,T1JJR0lOQUw=',x:20,y:30,w:400,h:500,rot:12,opacity:.8,filter:{brightness:130},crop:{sourceW:2800,sourceH:1400,zoom:2,x:.8,y:.2,rect:{sx:280,sy:140,sw:1120,sh:700}}};
  const fixture=type=>({activeProjectId:'p',projects:[{id:'p',activeCanvasId:'c',canvases:[{id:'c',elements:[{...image,type,shape:'circle'}]},{id:'other',elements:[]}]},{id:'q',activeCanvasId:'qc',canvases:[{id:'qc',elements:[]}]}],past:[],future:[],selection:['photo'],uploads:[]});
  const result={src:'data:image/png;base64,Q1VUT1VU',w:1400,h:700},el=state=>state.projects[0].canvases[0].elements[0];
  for(const type of ['image','frame']){
    const before=fixture(type),opened=reducer(before,{type:'open-photo-cutout',id:'photo',mode:'remove'}),request=opened.photoCutoutTarget;
    const canceled=reducer(opened,{type:'close-photo-cutout'});assert.equal(canceled.projects,before.projects);assert.equal(canceled.past.length,0);
    const applied=reducer(opened,{type:'apply-photo-cutout',requestId:request.requestId,result});assert.equal(applied.past.length,1);assert.equal(el(applied).src,result.src);assert.equal(el(applied).cutout.originalSrc,image.src);
    for(const field of ['x','y','w','h','rot','opacity'])assert.equal(el(applied)[field],image[field]);assert.equal(el(applied).filter.brightness,130);
    assert.equal(el(applied).crop.rect.sx,140);assert.equal(el(applied).crop.rect.sh,350);assert.equal(el(applied).crop.sourceW,1400);assert.equal(el(applied).crop.zoom,2);
    const undo=reducer(applied,{type:'undo'});assert.equal(el(undo).src,image.src);assert(!el(undo).cutout);const redo=reducer(undo,{type:'redo'});assert.equal(el(redo).src,result.src);
    const reopened=reducer(applied,{type:'open-photo-cutout',id:'photo',mode:'brush'}),brushed=reducer(reopened,{type:'apply-photo-cutout',requestId:reopened.photoCutoutTarget.requestId,result:{...result,src:'data:image/png;base64,QlJVU0g='}});assert.equal(el(brushed).cutout.originalSrc,image.src);
    const replaced=reducer(applied,{type:'update-element',id:'photo',patch:{src:'replacement.jpg'}});assert.equal(el(replaced).cutout,null);assert.equal(el(replaced).crop,null);
    const persisted=JSON.parse(JSON.stringify(brushed));assert.equal(el(persisted).cutout.originalSrc,image.src);assert.equal(el(persisted).crop.rect.sx,140);
    for(const change of ['token','project','slide','source','lock','hidden','size','deleted']){
      let state=fixture(type);state=reducer(state,{type:'open-photo-cutout',id:'photo'});const token=state.photoCutoutTarget.requestId;
      if(change==='project')state.activeProjectId='q';if(change==='slide')state.projects[0].activeCanvasId='other';if(change==='source')el(state).src='new.jpg';if(change==='lock')el(state).locked=true;if(change==='hidden')el(state).hidden=true;if(change==='size')el(state).w++;if(change==='deleted')state.projects[0].canvases[0].elements=[];
      assert.equal(reducer(state,{type:'apply-photo-cutout',requestId:change==='token'?'old':token,result}),state);
    }
    for(const bad of [{...result,src:'bad'},{...result,w:0},{...result,h:1401},{...result,w:1.5}])assert.equal(reducer(opened,{type:'apply-photo-cutout',requestId:request.requestId,result:bad}),opened);
  }
  let text=fixture('text');text.projects[0].canvases[0].elements[0]={id:'photo',type:'text',text:'Before',fontSize:40,w:400,h:80};
  text=reducer(text,{type:'update-element',id:'photo',patch:{text:'After'},transient:true});assert.equal(text.past.length,0);
  const done=reducer(text,{type:'commit-compact-text',projectId:'p',canvasId:'c',id:'photo',originalText:'Before'});assert.equal(done.past.length,1);assert.equal(el(reducer(done,{type:'undo'})).text,'Before');
  assert.equal(reducer(done,{type:'commit-compact-text',projectId:'q',canvasId:'c',id:'photo',originalText:'Before'}),done);
  assert.equal(reducer(done,{type:'commit-compact-text',projectId:'p',canvasId:'other',id:'photo',originalText:'Before'}),done);
  assert.equal(reducer(done,{type:'commit-compact-text',projectId:'p',canvasId:'c',id:'photo',originalText:'After'}),done);
}
function runCutoutExportChecks(api,assert){
  const original={id:'image',type:'image',src:'data:image/png;base64,T1JJR0lOQUw=',x:10,y:20,w:400,h:500,opacity:1,rot:0,filter:{brightness:110,contrast:100,saturate:100,blur:0},crop:{sourceW:2800,sourceH:1400,zoom:1,x:.5,y:.5,rect:{sx:400,sy:200,sw:800,sh:1000}}};
  const result={src:'data:image/png;base64,Q1VUT1VU',w:1400,h:700};
  for(const type of ['image','frame']){
    const el={...original,type,shape:'circle',...api.photoCutoutPatch(original,result)};
    const svg=api.elementToSVG(el,true);assert(svg.includes(result.src));assert(!svg.includes(original.src));assert(svg.includes('viewBox="200 100 400 500"'));
  }
  const snapshot=api.studioSnapshot({projects:[],photoCutoutTarget:{requestId:'temporary'},photoCropTarget:{},past:[],future:[],selection:[],saveStatus:'saving'});assert(!('photoCutoutTarget' in snapshot));
}
async function runCompactTextChecks(make,assert){
  let state={activeProjectId:'p',projects:[{id:'p',activeCanvasId:'c',canvases:[{id:'c',elements:[{id:'t',type:'text',text:'Old words',w:400,h:80,fontSize:40}]}]},{id:'q',activeCanvasId:'qc',canvases:[{id:'qc',elements:[]}]}],past:[],future:[],selection:['t']};
  let index=0,done=false,cleanup;const refs=[];
  const React={createElement:(type,props,...children)=>({type,props,children}),useRef:value=>refs[index++]||(refs[index-1]={current:value}),useEffect:fn=>{if(!cleanup)cleanup=fn()||(()=>{});}};
  const api=make({React,window:{},useStore:()=>({state,dispatch:action=>{state=api.reducer(state,action);}}),activeCanvas:s=>{const p=s.projects.find(p=>p.id===s.activeProjectId);return p.canvases.find(c=>c.id===p.activeCanvasId);}});
  const el=()=>state.projects[0].canvases[0].elements[0];
  const render=()=>{index=0;return api.CompactTextEditor({el:el(),onDone:()=>{done=true;}});};
  let tree=render(),textarea=tree.children.find(child=>child?.type==='textarea');assert.equal(textarea.props.rows,3);
  assert(!JSON.stringify(tree).includes('Expand'));assert(!JSON.stringify(tree).includes('aria-modal'));
  textarea.props.onChange({target:{value:'New words'}});tree=render();textarea=tree.children.find(child=>child?.type==='textarea');
  assert.equal(el().text,'New words');assert.equal(state.past.length,0);assert.equal(textarea.props.value,'New words');
  textarea.props.onChange({target:{value:'New words and more'}});tree=render();textarea=tree.children.find(child=>child?.type==='textarea');textarea.props.onBlur();
  assert.equal(state.past.length,1);tree.children[0].children[1].props.onClick();assert(done);assert.equal(state.past.length,1);cleanup();assert.equal(state.past.length,1);
  const restored=api.reducer(state,{type:'undo'});assert.equal(restored.projects[0].canvases[0].elements[0].text,'Old words');
}
async function runEngineAdapterCheck(){
  let config,drawArgs;const stages=[];
  class Img{constructor(){this.naturalWidth=4000;this.naturalHeight=2000;}set src(s){queueMicrotask(()=>this.onload());}}
  const document={createElement:()=>({getContext:()=>({drawImage(...args){drawArgs=args;}}),toBlob:fn=>fn({type:'image/png'})})};
  const context={window:{},Image:Img,document,clamp:(n,a,b)=>Math.max(a,Math.min(b,n)),engine:{removeBackground:async(input,options)=>{config=options;options.progress('fetch:model',50,100);return {type:'image/png',cutout:true};}}};
  vm.createContext(context);vm.runInContext(read('photo-cutout.js')+'\nloadStudioCutoutEngine=async()=>engine;',context);
  const out=await context.window.removeStudioBackground('photo.jpg',message=>stages.push(message));
  assert(out.cutout);assert.equal(config.model,'isnet_fp16');assert.equal(config.device,'cpu');assert.equal(config.output.format,'image/png');assert.equal(drawArgs[3],1400);assert.equal(drawArgs[4],700);assert(stages.some(s=>s.includes('50%')));
}
async function main(){
  const api=makeApi();await runPhotoCutoutChecks(api,assert);runCutoutExportChecks(api,assert);await runCompactTextChecks(makeApi,assert);await runEngineAdapterCheck();
  const mobile=read('editor-mobile-editor.jsx');assert(mobile.includes('<CompactTextEditor'));assert(!mobile.includes('MobileWordsDialog'));assert(!read('compact-text-editor.js').includes('Expand'));
  console.log('PASS: original/cutout masks, bounded brush history, image/frame Apply/Cancel and Undo/Redo, crop/export source agreement, stale/replacement guards, compact live text and one-step history, engine adapter.');
}
main().catch(error=>{console.error(error);process.exitCode=1;});
