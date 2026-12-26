// node tests/studio-memory.cjs
const assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const read=name=>fs.readFileSync(require.resolve('../'+name+'.jsx'),'utf8');
const source=read('editor-utils');
const env={now:()=>1};
vm.runInNewContext(source.slice(source.indexOf('const HISTORY_LIMIT'),source.indexOf('const StoreCtx =')),env);
const pic=Object.freeze({id:'art',type:'image',x:5,y:20,src:'data:image/png;base64,'+'A'.repeat(4000000)});
const page=Object.freeze({id:'c',elements:Object.freeze([pic])});
const p=Object.freeze({id:'p',activeCanvasId:'c',canvases:Object.freeze([page,{...page,id:'b'}])});
let state={projects:[p],activeProjectId:'p',past:[],future:[]};
const run=a=>state=env.reducer(state,a);
for(let x=6;x<100;x++)run({type:'update-element',id:'art',patch:{x},transient:true});
run({type:'commit-transient',snapshot:p});
assert.equal(state.past[0],p);
assert.equal(state.projects[0].canvases[1],p.canvases[1]);
run({type:'undo'});assert.equal(state.projects[0],p);
run({type:'redo'});assert.equal(state.projects[0].canvases[0].elements[0].x,99);
for(const file of ['editor-mobile-editor','editor-mobile-multi','editor-panels','editor-canvas']){
  assert(!read(file).includes('JSON.stringify(activeProject('));
}
const canvases=[],urls=new Set();
let fail=false,draws=0;
const ctx={drawImage(){draws++},save(){},restore(){},translate(){},rotate(){},scale(){}};
const test={
  window:{},Blob,document:{fonts:{ready:Promise.resolve()},createElement(){
    const canvas={getContext:()=>ctx,toBlob(cb){cb(fail?null:new Blob(['ok']))}};
    canvases.push(canvas);return canvas;
  }},
  URL:{createObjectURL(){const u=Symbol();urls.add(u);return u},revokeObjectURL(u){urls.delete(u)}},
  Image:class{set src(v){this.onload?.()}decode(){return Promise.resolve()}removeAttribute(){}},
  canvasToSVG:()=>'<svg/>',elementToSVG:()=>'<rect/>',fetch:async()=>({ok:true,blob:async()=>new Blob()}),
  hasBrandLogoMask:()=>false,fitsWholeImage:()=>true
};
const out=read('editor-export');
vm.runInNewContext(out.slice(out.indexOf('async function rasterizeSVG'),out.indexOf('async function prepareImageFiles')),test);
(async()=>{
  const design={w:1080,h:1350,elements:[{...pic,src:'art.png'},{type:'rect'}]};
  for(let i=0;i<10;i++)await test.rasterizeDesign(design);
  assert.equal(draws,30);assert.equal(canvases.length,10);
  fail=true;
  await assert.rejects(test.rasterizeDesign(design));
  await assert.rejects(test.rasterizeSVG('<svg/>',1080,1350));
  assert.equal(urls.size,0);
  assert(canvases.every(c=>c.width===0&&c.height===0));
  console.log('Gesture history, undo/redo, export buffer and URL cleanup passed');
})().catch(e=>{console.error(e);process.exitCode=1});
