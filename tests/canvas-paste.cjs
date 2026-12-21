// Run: node tests/canvas-paste.cjs (no external dependencies).
// Browser APIs are mocked; these checks do not replace phone/visual testing.
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const read=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8'),utils=read('editor-utils.jsx');
function loadPasteApi(extra={}){
  const context={window:{},React:{createContext:()=>({})},uid:(()=>{let n=0;return()=>String(++n);})(),now:()=>123,clamp:(n,a,b)=>Math.max(a,Math.min(b,n)),FLORAL_STICKERS:[],textLayout:el=>({height:Math.max(40,Math.ceil(el.text.length/30)*50)}),...extra};
  vm.createContext(context);
  vm.runInContext(utils.slice(utils.indexOf('const isIllustration'),utils.indexOf('// Branded backgrounds'))+'\n'+utils.slice(utils.indexOf('const HISTORY_LIMIT'),utils.indexOf('// -------------- Snap guides'))+'\n'+utils.slice(utils.indexOf('const activeProject ='),utils.indexOf('// ---------------- Responsive hooks'))+'\n'+read('canvas-paste.js')+'\nObject.assign(window,{reducer,canvasPasteSnapshot,readCanvasClipboard,prepareCanvasPaste,canvasPasteField,studioPreviewAction});',context);
  return context.window;
}
async function runCanvasPasteChecks(api,assert){
  const {canvasPasteSnapshot,readCanvasClipboard,prepareCanvasPaste,canvasPasteField,studioPreviewAction,reducer}=api;
  const png={type:'image/png',data:'data:image/png;base64,ALPHA'};
  const snapshot=canvasPasteSnapshot({items:[{kind:'file',type:'image/png',getAsFile:()=>png}],files:[png],getData:type=>type==='text/plain'?'Image caption':'<b>HTML</b>'});
  assert.equal(snapshot.files.length,1);assert.equal(snapshot.files[0],png);assert.equal(snapshot.text,'Image caption');
  const fallbackFiles=canvasPasteSnapshot({items:[],files:[png,{type:'image/svg+xml'}],getData:()=>''});assert.equal(fallbackFiles.files.length,1);
  const read=await readCanvasClipboard({read:async()=>[{types:['text/html','image/png','text/plain'],getType:async type=>type==='image/png'?png:{text:async()=>'caption'}}]});assert.equal(read.files[0],png);
  const plain=await readCanvasClipboard({read:async()=>[{types:['text/plain'],getType:async()=>({text:async()=>'Quote\nSecond line'})}]});assert.equal(plain.text,'Quote\nSecond line');
  assert.equal((await readCanvasClipboard({readText:async()=>'Fallback words'})).text,'Fallback words');
  await assert.rejects(()=>readCanvasClipboard({}));await assert.rejects(()=>readCanvasClipboard({read:async()=>{throw Error('Permission denied');}}));
  const canvas={id:'one',w:1080,h:1350,elements:[]};
  const text=await prepareCanvasPaste({text:'A quote\nWith another line',files:[]},canvas,{fontBody:'Lora'});
  assert.equal(text.elements.length,1);assert.equal(text.elements[0].type,'text');assert.equal(text.elements[0].text,'A quote\nWith another line');assert.equal(text.elements[0].fontFamily,'Lora');
  const images=await prepareCanvasPaste({files:[png,png]},canvas,{});
  assert.equal(images.elements.length,2);assert.equal(images.elements[0].src,png.data);assert.equal(images.elements[0].imageFit,'contain');assert.equal(images.elements[0].w/images.elements[0].h,2);
  assert(images.elements[0].w<=canvas.w*.8);assert(images.elements[0].h<=canvas.h*.8);assert.notEqual(images.elements[0].id,images.elements[1].id);
  assert.equal((await prepareCanvasPaste({files:[],text:'   '},canvas)).elements.length,0);
  assert(canvasPasteField({closest:selector=>selector.includes('textarea')?{}:null}));assert(!canvasPasteField({closest:()=>null}));
  const project={id:'p',name:'Saved carousel',activeCanvasId:'two',updatedAt:99,canvases:[canvas,{...canvas,id:'two'}]};
  const state={activeProjectId:'p',projects:[project,{...project,id:'q'}],selection:[],uploads:[],past:[],future:[]};
  const action={type:'paste-canvas-elements',projectId:'p',canvasId:'two',...images};
  const pasted=reducer(state,action);
  assert.equal(pasted.projects[0].canvases[1].elements.length,2);assert.equal(pasted.projects[0].canvases[0].elements.length,0);assert.equal(pasted.past.length,1);assert.equal(pasted.selection.length,2);assert.equal(pasted.uploads.length,1);
  const undo=reducer(pasted,{type:'undo'});assert.equal(undo.projects[0].canvases[1].elements.length,0);
  const redo=reducer(undo,{type:'redo'});assert.equal(redo.projects[0].canvases[1].elements.length,2);
  assert.equal(reducer({...state,activeProjectId:'q'},action).past.length,0);
  assert.equal(reducer(state,{...action,canvasId:'one'}),state);
  assert.equal(reducer(state,{...action,elements:[]}),state);
  const opened=reducer({...state,activeProjectId:null},studioPreviewAction(project));
  assert.equal(opened.activeProjectId,'p');assert.equal(opened.projects[0].activeCanvasId,'two');assert.equal(opened.projects[0].updatedAt,99);assert.equal(opened.projects[0].canvases,project.canvases);assert.equal(opened.past.length,0);
  assert.equal(reducer({...state,activeProjectId:null},{type:'open-project',id:'p'}).projects[0].activeCanvasId,'two');
  assert.equal(studioPreviewAction({...project,activeCanvasId:'missing'}).canvasId,'one');
  assert.equal(reducer(state,{type:'open-project',id:'missing'}),state);
}
async function runCanvasPasteControllerChecks(make,assert){
  let current={activeProjectId:'p',projects:[{id:'p',activeCanvasId:'one',canvases:[{id:'one',w:1080,h:1350,elements:[]},{id:'two',w:1080,h:1350,elements:[]}]}],selection:[],uploads:[],past:[],future:[],brand:{}};
  let index=0,enabled=true,tree;const hooks=[],effects=[],listeners={},pendingReaders=[];
  const doc={activeElement:null,getSelection:()=>({toString:()=>''}),addEventListener:(name,fn)=>{listeners[name]=fn;},removeEventListener:(name,fn)=>{if(listeners[name]===fn)delete listeners[name];}};
  const navigator={clipboard:{readText:async()=>'Words from outside the studio'}},window={};
  const React={createContext:()=>({}),createElement:(type,props,...children)=>({type,props,children}),
    useRef:value=>{const i=index++;return hooks[i]||(hooks[i]={current:value});},
    useState:value=>{const i=index++;if(!(i in hooks))hooks[i]=value;return [hooks[i],value=>{hooks[i]=typeof value==='function'?value(hooks[i]):value;}];},
    useEffect:(effect,deps)=>{const i=index++,old=hooks[i];if(!old||deps.some((value,n)=>value!==old.deps[n])){old?.cleanup?.();hooks[i]={deps};effects.push(()=>{hooks[i].cleanup=effect();});}}};
  const Reader=class{readAsDataURL(file){this.result=file.data;if(file.delay)pendingReaders.push(()=>this.onload());else Promise.resolve().then(()=>this.onload());}};
  const Img=class{set src(value){this.naturalWidth=1200;this.naturalHeight=600;Promise.resolve().then(()=>this.onload());}};
  const timers=new Map();let timerId=0;
  const api=make({React,window,document:doc,navigator,FileReader:Reader,Image:Img,
    setTimeout:(callback,delay)=>{const id=++timerId;timers.set(id,{callback,delay});return id;},
    clearTimeout:id=>timers.delete(id),
    useStore:()=>({state:current,dispatch:action=>{current=api.reducer(current,action);render();}})});
  function render(){index=0;tree=api.CanvasPasteProvider({enabled,children:null});while(effects.length)effects.shift()();return tree;}
  const flush=async()=>{for(let i=0;i<12;i++)await Promise.resolve();render();};
  const event=payload=>({target:{closest:()=>null},clipboardData:{items:payload.files?.map(file=>({kind:'file',type:file.type,getAsFile:()=>file}))||[],getData:type=>type==='text/plain'?(payload.text||''):payload.internal||''},preventDefault(){this.prevented=true;}});
  render();assert(listeners.paste);assert(listeners.copy);
  const form={...event({text:'Typed words'}),target:{closest:()=>({})}};listeners.paste(form);await flush();assert(!form.prevented);assert.equal(current.projects[0].canvases[0].elements.length,0);
  const native=event({text:'A pasted quote'});listeners.paste(native);await flush();assert(native.prevented);assert.equal(current.projects[0].canvases[0].elements[0].text,'A pasted quote');assert.equal(current.past.length,1);
  const notice=()=>tree.children.find(item=>item?.props?.role==='status');
  assert.equal(notice().children[0],'Pasted onto this slide.');
  const [firstTimer]=timers.values();assert.equal(firstTimer.delay,3000);
  const copied={...event({}),clipboardData:{setData(type,value){this[type]=value;}}};listeners.copy(copied);assert(copied.prevented);assert(copied.clipboardData['application/x-wpr-elements']);
  await tree.props.value.paste();await flush();assert.equal(current.projects[0].canvases[0].elements.at(-1).text,'Words from outside the studio','An earlier internal copy must not hijack external text');
  assert.equal(timers.size,1);
  const [secondTimer]=timers.values();assert.notEqual(secondTimer,firstTimer);assert.equal(secondTimer.delay,3000);
  firstTimer.callback();render();assert.equal(notice().children[0],'Pasted onto this slide.');
  secondTimer.callback();render();assert.equal(notice(),undefined);assert.equal(timers.size,0);
  navigator.clipboard.readText=async()=>{throw Error('Permission denied');};
  await tree.props.value.paste();render();assert(hooks[4],'Blocked clipboard reading opens the explicit paste fallback');
  const before=current.projects[0].canvases[0].elements.length;
  const delayed=event({files:[{type:'image/png',data:'data:image/png;base64,ALPHA',delay:true}]});listeners.paste(delayed);
  assert.equal(pendingReaders.length,1);current={...current,projects:[{...current.projects[0],activeCanvasId:'two'}]};render();pendingReaders.shift()();await flush();
  assert.equal(current.projects[0].canvases[0].elements.length,before);assert.equal(current.projects[0].canvases[1].elements.length,0,'Navigation cancels a pending image paste');
  enabled=false;render();assert(!listeners.paste);assert(!listeners.copy);
}

async function main(){
  class Reader{readAsDataURL(file){this.result=file.data;queueMicrotask(()=>this.onload());}}
  class Img{set src(value){this.naturalWidth=1200;this.naturalHeight=600;queueMicrotask(()=>this.onload());}}
  await runCanvasPasteChecks(loadPasteApi({FileReader:Reader,Image:Img}),assert);
  await runCanvasPasteControllerChecks(loadPasteApi,assert);
  const home=read('simple-studio.jsx'),editor=read('editor.jsx');
  assert(home.includes('const action=studioPreviewAction(p)'));
  assert(home.includes('onClick={()=>dispatch(action)}'));
  assert(home.includes('View all →'));
  assert(!home.includes('<button className="feature" onClick={()=>openWork()}'));
  assert(!editor.includes("e.key === 'v' && window.__petalClipboard"));
  console.log('PASS: clipboard text/images and PNG bytes; proportional sizing; one-step Undo/Redo; native input protection; internal Copy/external Paste; denied access fallback; cancelled late images; direct Home preview opening.');
}
main().catch(error=>{console.error(error);process.exitCode=1;});
