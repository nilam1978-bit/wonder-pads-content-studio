const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),path=require('node:path');
const ctx={window:{},uid:()=> 'test',newElement:(type,patch)=>({type,opacity:1,...patch})};vm.createContext(ctx);vm.runInContext(fs.readFileSync(path.join(__dirname,'../color-fade.js'),'utf8'),ctx);Object.assign(ctx,ctx.window);
const el=ctx.newColorFade({w:1080,h:1350},{colors:['#4A1E48']});assert.equal(el.w,1080);assert.equal(el.h,1350);assert.equal(el.fadeColor,'#4A1E48');assert.equal(el.fadeCoverage,50);assert.equal(el.fadeSoftness,50);assert.equal(el.opacity,1);
for(const [direction] of ctx.COLOR_FADE_DIRECTIONS){
  const p=ctx.colorFadePlan({...el,fadeDirection:direction,fadeSoftness:0});
  assert.equal(p.start,.5);assert.equal(p.end,.5);assert.equal(p.vector.length,4);
}
const close=(actual,expected)=>assert(Math.abs(actual-expected)<1e-10,`${actual} != ${expected}`);
const plan=ctx.colorFadePlan(el);
assert.equal(plan.start,.25);assert.equal(plan.end,.75);
for(const fadeCoverage of [5,35,50,90]){
  for(const fadeSoftness of [0,20,50,100]){
    const p=ctx.colorFadePlan({...el,fadeCoverage,fadeSoftness});
    assert(p.start>=0 && p.end<=1);
    close((p.start+p.end)/2,fadeCoverage/100);
    close(p.center-p.start,p.end-p.center);
  }
}
assert.equal(ctx.colorFadePlan({...el,fadeSoftness:100}).end,1);
assert.equal(ctx.colorFadePlan({...el,fadeCoverage:100}).end,1);
assert.equal(ctx.colorFadePlan({...el,fadeCoverage:0,fadeSoftness:0}).end,0);
const legacy={...el,fadeCentered:undefined,fadeCoverage:35,fadeSoftness:80};
const previous=ctx.colorFadePlan(legacy);
close(previous.start,.35);close(previous.end,.87);
const converted=ctx.colorFadePlan({...legacy,fadeCentered:true,fadeCoverage:previous.center*100,fadeSoftness:previous.feather});
close(previous.center,converted.center);close(previous.start,converted.start);close(previous.end,converted.end);
assert.equal(ctx.colorFadeColor('#abc'),'#AABBCC');
const svg=ctx.colorFadeSVG(el);
assert(!svg.includes('transparent'));assert(!svg.includes('filter='));
assert.equal((svg.match(/stop-color="#4A1E48"/g)||[]).length,11);
assert(svg.includes('offset="0.5" stop-color="#4A1E48" stop-opacity="0.5"'));
assert(svg.includes('offset="0.3125" stop-color="#4A1E48" stop-opacity="0.95703125"'));
assert.equal((ctx.colorFadeSVG(legacy).match(/stop-opacity=/g)||[]).length,4);
console.log('PASS: crisp and centered feather stops, smooth opacity, all directions, edge coverage and legacy compatibility.');
const insert=vm.runInContext('insertColorFade',ctx);
const photo={type:'image'},text={type:'text'},frame={type:'frame'},shape={type:'rect'};
const original=[text,photo,shape,frame];
assert.deepEqual(Array.from(insert(original,el)),[photo,shape,frame,el,text]);
assert.deepEqual(original,[text,photo,shape,frame]);
assert.deepEqual(Array.from(insert([],el)),[el]);
console.log('PASS: preview and commit share photo → fade → text stacking without changing the source array.');
