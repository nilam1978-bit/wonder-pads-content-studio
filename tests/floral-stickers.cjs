// node tests/floral-stickers.cjs
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const root=path.join(__dirname,'..'),ctx={window:{}};vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(root,'floral-stickers.js'),'utf8'),ctx);
const items=ctx.window.FLORAL_STICKERS;assert.equal(new Set(items.map(i=>i.id)).size,items.length);
for (const id of ['watercolor-like','watercolor-share','watercolor-comment','watercolor-follow-me']) {
  const item=items.find(entry=>entry.id===id);
  assert(item && item.category==='social' && !item.crop && !item.opaque, id);
}
function stickerWebp(item){
  assert(/^assets\/stickers\/[a-z0-9-]+\.(webp|svg)$/.test(item.src));
  const file=fs.readFileSync(path.join(root,item.src));
  if(item.src.endsWith('.webp')) return file;
  const svg=file.toString('utf8');
  assert(svg.includes(`viewBox="0 0 ${item.width} ${item.height}"`),item.id);
  const embedded=svg.match(/xlink:href="data:image\/webp;base64,([A-Za-z0-9+/=]+)"/);
  assert(embedded,item.id);
  return Buffer.from(embedded[1],'base64');
}
for(const item of items){
  assert(item.width>0&&item.height>0);
  if(item.crop){
    const c=item.crop;
    assert(c.x>=0&&c.y>=0&&c.x+c.w<=item.sheetWidth&&c.y+c.h<=item.sheetHeight);
    assert.equal(item.width,c.w);
    assert.equal(item.height,c.h);
  }
  const bytes=stickerWebp(item);
  assert.equal(bytes.toString('ascii',0,4),'RIFF');
  assert.equal(bytes.toString('ascii',8,12),'WEBP');
}

const originals=items.filter(item=>item.id.startsWith('wp-original-'));
assert.equal(originals.length,132,'All the reviewed standalone illustrations are registered.');
assert.equal(originals.filter(item=>item.highResOriginal && item.label.endsWith(' · High-res original')).length,11);
assert.equal(originals.filter(item=>item.category==='fit').length,19);
assert.equal(originals.filter(item=>item.category==='design').length,22);
assert.equal(new Set(originals.map(item=>item.src)).size,132);
const edited=items.filter(item=>item.id.startsWith('wp-standalone-'));
assert.equal(edited.length,26,'All short-label, blank-tag and sheet-derived edits are registered.');
assert.equal(new Set(edited.map(item=>item.src)).size,26);
for(const [category,count] of Object.entries({design:17,orders:4,makers:3,care:1,nature:1})){
  assert.equal(edited.filter(item=>item.category===category).length,count,category);
}
const wordless=items.filter(item=>item.id.startsWith('wp-wordless-'));
assert.equal(wordless.length,20,'One finished illustration per new wordless concept.');
assert.equal(new Set(wordless.map(item=>item.src)).size,20);
for (const [category,count] of Object.entries({care:9,fit:2,design:2,orders:4,makers:3})) {
  assert.equal(wordless.filter(item=>item.category===category).length,count,category);
}
const reviewed=items.filter(item=>item.id.startsWith('wp-reviewed-'));
assert.equal(reviewed.length,34);
assert.equal(new Set(reviewed.map(item=>item.src)).size,34);
const newWatercolour=items.filter(item=>item.id.startsWith('wp-new-watercolour-'));
assert.equal(newWatercolour.length,46);
assert.equal(new Set(newWatercolour.map(item=>item.src)).size,46);
assert(newWatercolour.every(item=>!item.id.includes('3d-badge')));
const socialPromoAndQuotes=items.filter(item=>/^wp-(social|promo|quote)-/.test(item.id));
assert.equal(socialPromoAndQuotes.length,96);
assert.equal(new Set(socialPromoAndQuotes.map(item=>item.src)).size,96);
const decorativeAndStudio=items.filter(item=>/^wp-(decorative|washi|scene)-/.test(item.id));
assert.equal(decorativeAndStudio.length,43);
assert.equal(new Set(decorativeAndStudio.map(item=>item.src)).size,43);
const archesVignettesAndSets=items.filter(item=>/^wp-(arch|vignette|studio-set)-/.test(item.id));
assert.equal(archesVignettesAndSets.length,30);
assert.equal(new Set(archesVignettesAndSets.map(item=>item.src)).size,30);
const brandBadges=items.filter(item=>item.id.startsWith('wp-brand-badge-'));
assert.equal(brandBadges.length,10);
assert.equal(new Set(brandBadges.map(item=>item.src)).size,10);
const sewingIcons=items.filter(item=>item.id.startsWith('wp-sewing-icons-'));
assert.equal(sewingIcons.length,28);
assert.equal(new Set(sewingIcons.map(item=>item.src)).size,28);
for(const item of [...originals,...edited,...wordless,...reviewed,...newWatercolour,...socialPromoAndQuotes,...decorativeAndStudio,...archesVignettesAndSets,...brandBadges,...sewingIcons]){
  assert(!item.crop&&!item.opaque,item.id);
  const b=stickerWebp(item);
  assert.equal(b.toString('ascii',12,16),'VP8X',item.id);
  assert(b[20]&0x10,`Expected alpha channel for ${item.id}`);
  assert.equal(1+b.readUIntLE(24,3),item.width,item.id);
  assert.equal(1+b.readUIntLE(27,3),item.height,item.id);
}
const html=fs.readFileSync(path.join(root,'index.html'),'utf8');
assert(html.indexOf("'floral-stickers.js'")<html.indexOf("'editor-panels.jsx'"));
assert(html.indexOf("'floral-stickers.js'")<html.indexOf("'illustration-search.js'"));
assert(html.indexOf("'illustration-search.js'")<html.indexOf("'editor-panels.jsx'"));
vm.runInContext(fs.readFileSync(path.join(root,'illustration-search.js'),'utf8'),ctx);
const search=ctx.searchIllustrations;
const hidden=items.filter(item=>item.hiddenFromGallery);
assert.equal(hidden.length,36);
assert(hidden.every(item=>/^watercolor-/.test(item.id)));
assert.equal(search('').length,items.length-hidden.length);
assert.equal(search('watercolor wash').length,65,'Style search should find both new Watercolour Wash packs');
assert(search('wash').every(item=>/wash/i.test(item.label.replace(/ · Watercolour Wash$/,''))));
const washer='wp-watercolour-wash-gentle-wash-basin-and-machine';
assert(search('laundry').some(item=>item.id===washer));
assert(search('washing machine').some(item=>item.id===washer));
assert(!search('washing machine').some(item=>/sewing|^Gentle Wash Basin ·/.test(item.label)));
assert.equal(search('swipe arrow')[0].id,'wp-watercolour-wash-botanical-swipe-arrow');
assert(search('swipe arrow').some(item=>item.id==='wp-watercolour-wash-hand-swiping-arrow'));
assert(search('Q&A').some(item=>item.id==='wp-watercolour-wash-faq-size-guide-booklet'));
assert.equal(search('floral corner','corners').length,3);
assert.equal(search('','dividers').length,5);
assert.equal(search('','decorative-accents').length,70);
assert.equal(search('','washi-tapes').length,9);
assert(search('pincushion','sewing').some(item=>item.id==='wp-sewing-icons-pink-pincushion'));
assert(search('sage zip pouch','storage').some(item=>item.id==='wp-sewing-icons-sage-zip-pouch'));
assert(search('soap bubbles','washing').some(item=>item.id==='wp-sewing-icons-pastel-soap-bubbles'));
assert(search('three washi tapes','washi-tapes').some(item=>item.id==='wp-sewing-icons-three-washi-tapes'));
assert.equal(search('','studio-scenes').length,23);
assert.equal(search('','watercolour-arches').length,14);
assert.equal(search('','vignettes').length,7);
assert.equal(search('','brand-badges').length,10);
assert.equal(search('@ecoclothpad','brand-badges').length,5);
assert.equal(search('wonder-pads.com','brand-badges').length,5);
assert(search('story','vignettes').some(item=>item.id==='wp-vignette-multi-pastel-9x16-story'));
assert(search('hanging pads','studio-scenes').some(item=>item.id==='wp-studio-set-shelf-of-stacked-and-hanging-pads'));
assert(search('gingham','washi-tapes').some(item=>item.id==='wp-washi-blush-pink-gingham-long'));
assert(search('drying cloth pads','drying').some(item=>item.id==='wp-scene-clothesline-drying-cloth-pads'));
for(const item of [...decorativeAndStudio,...archesVignettesAndSets,...sewingIcons]){
  assert(item.topics.length>0,item.id);
  for(const topic of item.topics)assert(search('',topic).includes(item),`Expected ${item.id} in ${topic}`);
}
assert(search('','absorbency').some(item=>item.id==='wp-standalone-absorbency-layered-pad'));
assert(search('','shapes').some(item=>item.id==='wp-standalone-sizes-pad-lineup'));
assert(!search('','shapes').some(item=>item.id==='plush-tag-shapes-ready-stock'));
assert(!search('save','engagement').some(item=>item.id==='watercolor-save'));
assert(search('save','engagement').some(item=>item.id==='wp-watercolour-wash-save-this'));
assert(search('','storefronts').some(item=>item.id==='pink-corner-boutique'));
assert(search('','sewing').some(item=>item.id==='wp-wordless-sewing-in-progress'));
assert(search('','fabrics').some(item=>item.id==='wp-standalone-backers-fleece-swatches'));
assert(search('storybook','storefronts').some(item=>item.id==='wp-reviewed-storybook-market-van'));
assert(search('like heart','engagement').some(item=>item.id==='wp-reviewed-like-heart'));
assert(search('school backpack','storage').some(item=>item.id==='wp-reviewed-pink-school-backpack-period-kit'));
assert(search('Pinterest','platforms').some(item=>item.id==='wp-new-watercolour-pinterest'));
assert(search('soft comfortable','pad-features').some(item=>item.id==='wp-new-watercolour-soft-and-comfortable-ribbon'));
assert(search('reusable no text','pad-features').some(item=>item.id==='wp-new-watercolour-reusable-no-text'));
assert(search('truck','delivery').some(item=>item.id==='wp-new-watercolour-on-its-way-to-you-truck'));
for(const item of socialPromoAndQuotes){
  assert(item.topics.length>0,item.id);
  for(const topic of item.topics){
    assert(search('',topic).includes(item),`Expected ${item.id} in ${topic}`);
  }
}
assert.equal(search('rosebud vine swipe arrow','swipe')[0].id,'wp-social-rosebud-vine-swipe-arrow');
assert(search('flash sale','promos').some(item=>item.id==='wp-promo-flash-sale'));
assert(search('captions','reels').some(item=>item.id==='wp-social-captions-cc-simple'));
assert(search('may calendar','dates').some(item=>item.id==='wp-social-may-calendar'));
assert(search('clock','dates').some(item=>item.id==='wp-social-clock-simple'));
assert(search('quotation marks','quotes').some(item=>item.id==='wp-quote-opening-and-closing-quotation-marks'));
assert(search('time to change','dates').some(item=>item.id==='wp-reviewed-time-to-change-reminder'));
console.log(`PASS: ${items.length} unique bundled illustrations, image metadata, WebP assets and script loading order.`);
