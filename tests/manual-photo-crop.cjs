const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const read=p=>fs.readFileSync(path.join(__dirname,'..',p),'utf8'),utils=read('editor-utils.jsx'),source=read('manual-photo-crop.jsx');
const c={clamp:(n,a,b)=>Math.max(a,Math.min(b,n)),uid:()=>1,now:()=>1,FLORAL_STICKERS:[]};vm.createContext(c);
vm.runInContext(source.slice(0,source.indexOf('function ManualPhotoCrop')),c);
vm.runInContext(utils.slice(utils.indexOf('const isIllustration'),utils.indexOf('// Branded backgrounds')),c);
vm.runInContext(utils.slice(utils.indexOf('const HISTORY_LIMIT'),utils.indexOf('// -------------- Snap guides')),c);
const exp=read('editor-export.jsx');vm.runInContext(exp.slice(exp.indexOf('function canvasToSVG'),exp.indexOf('// ---------- File save helper')),c);
const near=(a,b)=>assert(Math.abs(a-b)<1e-6,`${a} != ${b}`),rect={sx:200,sy:100,sw:600,sh:300},bounds={w:1200,h:600};
for(const handle of ['nw','n','ne','e','se','s','sw','w','move'])for(const ratio of [0,1,4/5,16/9])for(const dx of [-2000,-120,0,180,2000])for(const dy of [-2000,-80,0,100,2000]){
 const r=ratio?{sx:300,sy:150,sw:200,sh:200/ratio}:rect,p=c.dragPhotoCrop(r,handle,dx,dy,bounds,ratio);
 assert(p.sx>=-1e-6&&p.sy>=-1e-6&&p.sx+p.sw<=bounds.w+1e-6&&p.sy+p.sh<=bounds.h+1e-6,'Bounds '+JSON.stringify({handle,ratio,dx,dy,p}));assert(p.sw>0&&p.sh>0);
 if(ratio)near(p.sw/p.sh,ratio);if(handle==='move'){near(p.sw,r.sw);near(p.sh,r.sh);}
}
const el={id:'p',type:'image',x:20,y:40,w:300,h:200,src:'photo.jpg',filter:{brightness:120,contrast:100,saturate:100,blur:0}},crop={sourceW:1200,sourceH:600,zoom:1,x:.5,y:.5,rect:{sx:300,sy:200,sw:600,sh:400}},p={...el,crop};
assert.deepEqual(JSON.parse(JSON.stringify(c.photoCropRect(p))),crop.rect);
assert.deepEqual(JSON.parse(JSON.stringify(c.photoCropRect({...p,w:600,h:400}))),crop.rect,'Resize keeps the exact source crop');
const css=c.photoImageStyle(p);assert.equal(css.width,'200%');assert.equal(css.height,'150%');assert.equal(css.transform,'translate(-25%,-33.33333333333333%)');
assert(c.elementToSVG(p,true).includes('viewBox="300 200 600 400"'));
let state={activeProjectId:'proj',projects:[{id:'proj',activeCanvasId:'page',canvases:[{id:'page',elements:[el]}]}],selection:['p'],past:[],future:[]};
state=c.reducer(state,{type:'open-photo-crop',id:'p'});const requestId=state.photoCropTarget.requestId;
const applied=c.reducer(state,{type:'apply-photo-crop',requestId,crop,size:{w:300,h:200}});
assert.equal(applied.past.length,1);assert.equal(applied.projects[0].canvases[0].elements[0].filter.brightness,120);
assert(!c.reducer(applied,{type:'undo'}).projects[0].canvases[0].elements[0].crop);
assert(c.reducer(c.reducer(applied,{type:'undo'}),{type:'redo'}).projects[0].canvases[0].elements[0].crop.rect);
for(const bad of [{...crop.rect,sx:-1},{...crop.rect,sw:1300},{...crop.rect,sh:0},{...crop.rect,sy:NaN}])assert.equal(c.reducer(state,{type:'apply-photo-crop',requestId,crop:{...crop,rect:bad},size:{w:300,h:200}}),state);
assert.equal(c.reducer(state,{type:'apply-photo-crop',requestId,crop,size:{w:300,h:300}}),state,'Reject a stretched manual crop');
for(const shape of ['circle','square','rounded']){
 const svg=c.elementToSVG({...p,type:'frame',shape,filter:{brightness:130,contrast:120,saturate:75,blur:2}},true);
 assert(svg.includes('<feGaussianBlur stdDeviation="2"/>'));assert(svg.includes('values="0.75"'));assert(svg.includes('<g filter="url(#flt-p)">'));assert(svg.includes('clip-path="url(#clip-p)"'));
}
console.log('PASS: 900 manual handle/move/ratio/boundary cases; source-rectangle CSS/SVG and proportional resize; manual crop history/validation; framed-photo filters in SVG exports.');
