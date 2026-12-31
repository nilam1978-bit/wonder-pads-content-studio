// Run with node art-search.test.cjs from the repository root.
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const ctx={window:{}};
vm.runInNewContext(['floral-stickers.js','illustration-search.js'].map(p=>fs.readFileSync(p,'utf8')).join('\n')+
  '\nthis.api={searchIllustrations,slideArtwork,buildIllustrationIndex,artShortcuts,ILLUSTRATION_INDEX};',ctx);
const {searchIllustrations:search,slideArtwork,buildIllustrationIndex,artShortcuts,ILLUSTRATION_INDEX:index}=ctx.api;
for(const [term,expected] of [
  ['wahsing',/washing machine/i],['washing machine',/washing machine/i],
  ['how many pads do I need',/stack of cloth pads/i],['absorb',/absorb/i],
  ['snug underwear',/underwear|briefs/i],['school',/backpack/i],
  ['first period',/school|backpack|first period/i],['avoid',/warning/i],
  ['how often',/change|clock/i],['pad width',/measuring tape/i],
  ['night',/night|sleep/i],['behind the scenes',/handmade|sewing|maker|craft|thread/i]
])assert.match(search(term)[0]?.label||'',expected,term);
assert.equal(search('pad')[0].id,search('pads')[0].id);
assert(!search('wash').some(i=>/washi tape/i.test(i.label)));
assert(search('watercolor wash').length>0);
assert(!search('').some(i=>i.hiddenFromGallery));
assert.equal(search('').length,index.length);
assert(search('leaking').some(i=>/underwear/i.test(i.label)));
const uploads=buildIllustrationIndex([{label:'Pink_schoolBackpack-01.webp',key:'upload-1'},{label:'Sewing_Machine.png',key:'upload-2'}]);
assert.equal(search('teenager','',uploads)[0].key,'upload-1');
assert.equal(search('handmade','',uploads)[0].key,'upload-2');
const slide=[{type:'text',text:'Pad shifting, unsuitable width, leaking and insufficient coverage'}];
assert.equal(slideArtwork(slide.map(e=>({...e,hidden:true}))).length,0);
assert.equal(slideArtwork(slide.map(e=>({...e,fromBrand:true}))).length,0);
const suggestions=slideArtwork(slide);
assert(suggestions.slice(0,5).some(i=>/measuring tape/i.test(i.label)));
assert(suggestions.slice(0,5).some(i=>/underwear|briefs/i.test(i.label)));
const all=search('');
const ordered=artShortcuts(all,suggestions,[all.at(-1).id],[all.at(-2)]);
assert.equal(ordered.length,all.length);
assert(ordered.indexOf(all.at(-1))<6&&ordered.indexOf(all.at(-2))<7);
console.log('Search checks passed for',index.length,'visible illustrations');
