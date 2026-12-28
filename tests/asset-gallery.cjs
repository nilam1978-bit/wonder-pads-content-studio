const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const env={window:{}};
for(const file of ['floral-stickers.js','illustration-search.js']){
  vm.runInNewContext(fs.readFileSync(require.resolve('../'+file),'utf8'),env);
}
const {slideArtwork,artworkCompletions,searchIllustrations}=env;
const slide=text=>slideArtwork([{type:'text',text}]);
const tags=artworkCompletions('WA');
for(const term of ['wash','washing machine','water'])assert(tags.includes(term));
for(const term of tags)assert(searchIllustrations(term).length,term);
assert.equal(artworkCompletions('').length,0);
assert.equal(slideArtwork([{type:'text',text:'Wash',hidden:true},{type:'text',text:'Laundry',fromBrand:true}]).length,0);
assert.equal(slide('').length,0);
assert.match(slide('Which side goes against your skin?')[0].label,/placement|underwear|wear/i);
assert.match(slide('How do I store clean pads?')[0].label,/drawer|storage|pouch/i);
const matches=slide('Wash your pads and dry them');
assert(matches.some(i=>/washing machine/i.test(i.label)));
assert(matches.some(i=>/drying|clothesline/i.test(i.label)));
assert(matches.every(i=>!i.hiddenFromGallery));
assert.equal(new Set(matches.map(i=>i.id)).size,matches.length);
console.log('Illustration suggestions, prefix completion, hidden items and relevance passed');
