// Load the actual application modules in index.html order, then mount MobileEditor.
// Set CONTENT_TEST_VENDOR_DIR and optionally JSDOM_MODULE (as in photo-crop-ui.cjs).
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {JSDOM}=require(process.env.JSDOM_MODULE||'jsdom'),vendor=process.env.CONTENT_TEST_VENDOR_DIR;
if(!vendor)throw Error('Set CONTENT_TEST_VENDOR_DIR to React/ReactDOM/Babel UMD files.');
const Babel=require(path.join(vendor,'babel.min.js')),read=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8'),html=read('index.html');
const dom=new JSDOM('<div id="root"></div>',{runScripts:'outside-only',url:'http://localhost'}),w=dom.window;
const style=w.document.createElement('style');style.textContent=html.match(/<style>([\s\S]*?)<\/style>/)[1];w.document.head.appendChild(style);
for(const f of ['react.development.js','react-dom.development.js'])w.eval(fs.readFileSync(path.join(vendor,f),'utf8'));
Object.defineProperty(w,'innerWidth',{value:390,configurable:true});
w.matchMedia=()=>({matches:true,addEventListener(){},removeEventListener(){},addListener(){},removeListener(){}});
w.ResizeObserver=class{observe(){}disconnect(){}};
w.document.fonts={ready:Promise.resolve(),load:async()=>[],check:()=>true};
w.requestAnimationFrame=cb=>w.setTimeout(cb,1);w.cancelAnimationFrame=id=>w.clearTimeout(id);
w.HTMLElement.prototype.scrollTo=function(){};w.HTMLElement.prototype.scrollIntoView=function(){};
w.HTMLDialogElement.prototype.showModal=function(){this.setAttribute('open','');};w.HTMLDialogElement.prototype.close=function(){this.removeAttribute('open');};
w.HTMLCanvasElement.prototype.getContext=()=>({font:'',measureText:s=>({width:s.length*20}),save(){},restore(){},translate(){},rotate(){},scale(){},clearRect(){},fillRect(){},drawImage(){}});
w.Image=class{constructor(){this.naturalWidth=1200;this.naturalHeight=600;}set src(value){queueMicrotask(()=>this.onload?.());}async decode(){}};
w.URL.createObjectURL=()=> 'blob:test';w.URL.revokeObjectURL=()=>{};
const files=[...html.match(/const APP_FILES = \[([\s\S]*?)\];/)[1].matchAll(/'([^']+)'/g)].map(m=>m[1]);
for(const file of files){let code=read(file);if(file==='editor.jsx')code=code.slice(0,code.indexOf('ReactDOM.createRoot('));w.eval(file.endsWith('.jsx')?Babel.transform(code,{sourceType:'script',presets:['env','react']}).code:code);}
// Avoid thumbnail image encoding; it is unrelated to the controls under test.
w.eval('rasterizeDesign=async()=>new Blob(["preview"],{type:"image/png"});');
w.eval(Babel.transform(`function Harness({kind}){const [state,dispatch]=React.useReducer(reducer,null,()=>{const el=newElement(kind==='photo'||kind==='logo'?'image':'frame',{id:'selected',src:kind==='logo'?'assets/wpr-logo.png':'photo.jpg',...(kind==='logo'?{role:'logo'}:{}),shape:kind==='rounded'?'rounded':kind==='square'?'square':'circle',x:100,y:80,w:398,h:300});const page={id:'page',w:1080,h:1350,bg:{type:'color',value:'#fff'},elements:[el]};return {...initialState(),activeProjectId:'project',projects:[{id:'project',name:'Test photo',activeCanvasId:'page',canvases:[page]}],selection:[el.id]};});window.latest=state;window.send=dispatch;return <StoreCtx.Provider value={{state,dispatch,retrySave(){}}}><MobileEditor/><PhotoCropPicker/></StoreCtx.Provider>;}window.Harness=Harness;`,{sourceType:'script',presets:['env','react']}).code);
const root=w.ReactDOM.createRoot(w.document.getElementById('root')),wait=()=>new Promise(resolve=>setTimeout(resolve,15));
const button=name=>[...w.document.querySelectorAll('button')].find(b=>(b.getAttribute('aria-label')||b.textContent).trim()===name);
const click=name=>{assert(button(name),name);w.ReactDOM.flushSync(()=>button(name).click());};
const photo=()=>w.latest.projects[0].canvases[0].elements[0];
async function main(){
 for(const kind of ['photo','circle','square','rounded','logo']){
  w.ReactDOM.flushSync(()=>root.render(w.React.createElement(w.Harness,{key:kind,kind})));await wait();
  assert(button('Crop photo'),'Crop is directly available on the actual selected-element toolbar');assert(!button('Crop / fit'));
  click('Size');const size=w.document.querySelector('[aria-label="Size controls"]');assert(size);
  assert.equal(size.querySelectorAll('input[type=range]').length,1,'One uniform-size slider, never separate Width/Height sliders');
  assert.equal(size.querySelector('.mobile-library-scroll'),null,'Size is not hidden in a horizontal scroll strip');
  assert.equal(w.getComputedStyle(size.querySelector('.mobile-control-card')).width,'100%');
  if(['circle','square','logo'].includes(kind)){click('Reset proportions');assert.equal(photo().w,photo().h,'Reset repairs the stretched shape');}
  const input=size.querySelector('input[type=range]');
  w.ReactDOM.flushSync(()=>{Object.getOwnPropertyDescriptor(w.HTMLInputElement.prototype,'value').set.call(input,'480');input.dispatchEvent(new w.Event('input',{bubbles:true}));});
  w.ReactDOM.flushSync(()=>input.dispatchEvent(new w.Event('change',{bubbles:true})));
  assert.equal(photo().w,480);assert(Math.abs(photo().w/photo().h-(kind==='circle'||kind==='square'||kind==='logo'?1:398/300))<1e-8,kind+' resizes proportionally');
  click('Size');assert(!button('Resize e'),'Stretching side handles are absent');assert(button('Resize se'));
  const touch=(node,type,x,y)=>{const event=new w.Event(type,{bubbles:true,cancelable:true});Object.defineProperty(event,'touches',{value:type==='touchend'?[]:[{clientX:x,clientY:y}]});w.ReactDOM.flushSync(()=>node.dispatchEvent(event));};
  const before=photo().w/photo().h;touch(button('Resize se'),'touchstart',100,100);touch(w,'touchmove',140,115);touch(w,'touchend',140,115);assert(Math.abs(photo().w/photo().h-before)<1e-8,'Actual corner-drag handler keeps the ratio for '+kind);
  assert(button('Adjust image'),'Photo adjustments available for '+kind);
  click('Adjust image');assert.equal(w.document.querySelectorAll('.mobile-photo-adjust-choices button').length,4);
  click('Brightness');const brightness=w.document.querySelector('[aria-label="Brightness"]');
  w.ReactDOM.flushSync(()=>{Object.getOwnPropertyDescriptor(w.HTMLInputElement.prototype,'value').set.call(brightness,'25');brightness.dispatchEvent(new w.Event('input',{bubbles:true}));});
  click('Done adjusting photo');assert.equal(photo().filter.brightness,125);
  assert([...w.document.querySelectorAll('img')].some(img=>img.src.endsWith(kind==='logo'?'assets/wpr-logo.png':'photo.jpg')&&img.style.filter.includes('brightness(125%)')),'Actual canvas applies photo filter for '+kind);
  w.ReactDOM.flushSync(()=>w.send({type:'undo'}));assert.equal(photo().filter?.brightness??100,100);
  w.ReactDOM.flushSync(()=>w.send({type:'redo'}));assert.equal(photo().filter.brightness,125);
  w.ReactDOM.flushSync(()=>w.send({type:'set-selection',ids:['selected']}));
  click('Crop photo');await wait();assert(w.document.querySelector('dialog.photo-crop-dialog[open]'),'Direct Crop opens the real crop editor');
  assert(w.document.querySelector(kind==='photo'||kind==='logo'?'.manual-crop-boundary':'[aria-label="Crop zoom"]'));click('Cancel crop');assert.equal(w.document.querySelector('dialog.photo-crop-dialog'),null);
 }
 console.log('PASS: actual MobileEditor in application load order exposes direct Crop; Size has one full-width control; photos/frames/logo resize proportionally; circle/square recover from oval dimensions; Crop opens the real dialog; frames and photos share working adjustments/Undo/Redo and canvas filters.');
}
main().catch(e=>{console.error(e);process.exitCode=1;}).finally(()=>{w.ReactDOM.flushSync(()=>root.unmount());w.close();});
