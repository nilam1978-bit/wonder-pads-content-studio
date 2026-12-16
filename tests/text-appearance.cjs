// Run: node tests/text-appearance.cjs. Optional CANVAS_MODULE enables native font measurement.
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const read=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8');
let createCanvas;
try{createCanvas=require(process.env.CANVAS_MODULE||'@napi-rs/canvas').createCanvas;}catch{createCanvas=()=>({toDataURL:()=> 'data:image/png;base64,',getContext:()=>({measureText:text=>({width:Array.from(text).length*20}),fillText(){},drawImage(){},save(){},restore(){}})});}
const context={window:{},React:{},document:{createElement:()=>createCanvas(1,1)},uid:()=> 'test',now:()=>123,clamp:(n,a,b)=>Math.max(a,Math.min(b,n)),FLORAL_STICKERS:[]};vm.createContext(context);
const util=read('editor-utils.jsx'),render=read('editor-export.jsx');
vm.runInContext(util.slice(util.indexOf('const isIllustration'),util.indexOf('// Branded backgrounds'))+'\n'+util.slice(util.indexOf('const HISTORY_LIMIT'),util.indexOf('// -------------- Snap guides'))+'\n'+render.slice(render.indexOf('let textMeasureContext'),render.indexOf('// ---------- File save helper'))+'\n'+read('text-appearance.js'),context);
const base={id:'quote',type:'text',text:'Soft pads, soft cotton. 💗 café café\nHandmade with care',x:20,y:40,w:650,h:200,fontFamily:'Arial',fontSize:44,fontWeight:400,lineHeight:1.2,letterSpacing:1,align:'center',color:'#361929',rot:12,opacity:.7};
assert.equal(context.hasTextAppearance(base),false);assert.equal(context.hasTextAppearance({...base,highlightWords:'invalid'}),false);
assert.equal(context.textHighlightWords({...base,text:'cafe\u0301 café'}).length,1);
const words=Array.from(context.textHighlightWords(base));assert(words.includes('café'));assert.equal(words.filter(word=>word.toLowerCase()==='soft').length,1);
let toggled={...base,...context.toggleHighlightWord(base,'soft')};assert.equal(toggled.text,base.text);assert.equal(toggled.highlightWords[0],'soft');assert.equal(context.toggleHighlightWord(toggled,'Soft').highlightWords.length,0);
for(const [effect] of context.window.TEXT_EFFECT_OPTIONS)for(const [highlight] of context.window.WORD_HIGHLIGHT_OPTIONS){
 const el={...base,textEffect:effect,textEffectColor:'#78265F',highlightWords:['soft','café'],keywordHighlightStyle:highlight,keywordHighlightColor:'#f1cfea'},plan=context.textAppearancePlan(el),svg=context.elementToSVG(el,true);
 assert.equal(plan.lines.length,context.textLayout(el).lines.length);assert(plan.lines.every(line=>Number.isFinite(line.x)&&Number.isFinite(line.y)));
 const selected=plan.lines.flatMap(line=>line.runs).filter(run=>run.highlighted);assert.equal(selected.length,highlight==='none'?0:4);
 assert(svg.includes('Soft'));assert(svg.includes('rotate(12'));assert(svg.includes('opacity="0.7"'));
 for(const rect of [...plan.plates,...plan.marks])assert(rect.w>=0&&rect.h>0);
 const layers=context.textEffectLayers(plan);assert(layers.every(layer=>Number.isFinite(layer.dx)&&layer.alpha>=0));
}
const multicolour={...base,highlightWords:['soft','café','pads'],keywordHighlightColor:'#C574A9',
 keywordHighlightColors:[['soft','#78265F'],['café','#A8C3A0']]};
const multiPlan=context.textAppearancePlan(multicolour);
assert.deepEqual(Array.from(multiPlan.lines.flatMap(line=>line.runs).filter(run=>run.highlighted),run=>run.color),
 ['#78265F','#C574A9','#78265F','#A8C3A0','#A8C3A0']);
for(const style of ['underline','marker','pill']){
 const el={...multicolour,keywordHighlightStyle:style};
 const marks=context.textAppearancePlan(el).marks;
 assert.deepEqual(Array.from(marks,mark=>mark.color),['#78265F','#C574A9','#78265F','#A8C3A0','#A8C3A0']);
 const svg=context.textAppearanceSVG(el);
 assert(svg.includes('fill="#78265F"')&&svg.includes('fill="#A8C3A0"'));
}
const removed=context.toggleHighlightWord(multicolour,'Soft');
assert.deepEqual(Array.from(removed.keywordHighlightColors),[['café','#A8C3A0']]);
for(const effect of ['shadow','lift','glow','neon']){
 const plan=context.textAppearancePlan({...base,textEffect:effect});
 assert.equal(context.textEffectLayers(plan).length,plan.passes.length,'Soft effects must use actual blur rather than a grid of letter copies');
 assert(context.textEffectLayers(plan).every(layer=>layer.blur>0));
 const bitmap=context.textEffectBitmap({...base,textEffect:effect},plan);assert(bitmap.canvas.width>base.w);assert(bitmap.canvas.height>plan.height);
 assert.equal(context.textEffectBitmap({...base,textEffect:effect},plan),bitmap,'Cache unchanged halos');
 assert(context.textAppearanceSVG({...base,textEffect:effect}).includes('data:image/png;base64,'));
}
assert(context.textEffectLayers(context.textAppearancePlan({...base,textEffect:'echo'})).every(layer=>layer.blur===0),'Echo intentionally keeps distinct offset copies');
const spaced={...base,text:'What began as a\nnecessity became\nsomething I love.',w:1200,italic:true,highlightWords:['began','necessity','something','love'],keywordHighlightStyle:'color'};
for(const line of context.textAppearancePlan(spaced).lines)assert.equal(line.runs.map(run=>run.text).join(''),line.text,'Highlight runs must retain every boundary space');
assert.equal(context.textAppearancePlan({...base,textEffect:'outline'}).strokeWidth,base.fontSize*.025);
for(const value of [.5,2.5,6,12]){const el={...base,textEffect:'outline',textOutlineThickness:value},plan=context.textAppearancePlan(el);assert.equal(plan.strokeWidth,base.fontSize*value/100);assert(context.textAppearanceSVG(el).includes('stroke-width="'+plan.strokeWidth+'"'));}
assert.equal(context.textAppearancePlan({...base,textOutlineThickness:100}).outlineThickness,12);
assert.equal(context.textAppearancePlan({...base,textOutlineThickness:-3}).outlineThickness,.5);
const escaped=context.textAppearanceSVG({...base,text:'<script>alert("x")</script> & sewing',textEffect:'box'});assert(!escaped.includes('<script>'));assert(escaped.includes('&lt;script&gt;'));
for(const look of context.window.QUICK_TEXT_LOOKS){const patch=context.textLookPatch(look.id);assert(!('text' in patch));assert(!('x' in patch));assert(!('fontSize' in patch));assert(!('w' in patch));}
let state={activeProjectId:'p',projects:[{id:'p',activeCanvasId:'c',canvases:[{id:'c',elements:[base]}]}],past:[],future:[],selection:['quote']};
const styled=context.reducer(state,{type:'update-element',id:'quote',patch:{...context.textLookPatch('cream-box'),...context.toggleHighlightWord(base,'pads')}});
const el=s=>s.projects[0].canvases[0].elements[0];assert.equal(el(styled).text,base.text);assert.equal(el(styled).x,base.x);assert.equal(styled.past.length,1);assert.equal(el(context.reducer(styled,{type:'undo'})).textEffect,undefined);assert.equal(el(context.reducer(context.reducer(styled,{type:'undo'}),{type:'redo'})).textEffect,'box');
const reopened=JSON.parse(JSON.stringify(styled));assert.equal(el(reopened).textEffect,'box');assert.equal(el(reopened).highlightWords[0],'pads');
const main=read('editor.jsx');vm.runInContext(main.slice(main.indexOf('function sigForThumb'),main.indexOf('function blobToDataURL')),context);
assert.notEqual(context.sigForThumb({w:1080,h:1350,bg:{},elements:[base]}),context.sigForThumb({w:1080,h:1350,bg:{},elements:[{...base,textEffect:'shadow'}]}));
assert.notEqual(context.sigForThumb({w:1080,h:1350,bg:{},elements:[base]}),context.sigForThumb({w:1080,h:1350,bg:{},elements:[{...base,highlightWords:['pads']}]}));
assert.notEqual(context.sigForThumb({w:1080,h:1350,bg:{},elements:[multicolour]}),context.sigForThumb({w:1080,h:1350,bg:{},elements:[{...multicolour,keywordHighlightColors:[['soft','#FFFFFF']]}]}));
assert.notEqual(context.sigForThumb({w:1080,h:1350,bg:{},elements:[{...base,type:'image',src:'before.png'}]}),context.sigForThumb({w:1080,h:1350,bg:{},elements:[{...base,type:'image',src:'after.png'}]}));
assert.notEqual(context.sigForThumb({w:1080,h:1350,bg:{},elements:[{...base,textEffect:'outline',textOutlineThickness:1}]}),context.sigForThumb({w:1080,h:1350,bg:{},elements:[{...base,textEffect:'outline',textOutlineThickness:6}]}));
console.log('PASS: all effect/highlight combinations, Unicode whole-word/repeated matching, safe SVG text, shared wrapping, non-destructive looks, appearance Undo/Redo/persistence and thumbnail refresh.');
