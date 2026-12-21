// Search by what the artwork depicts. An illustration can belong to more than
// one collection when its subject crosses the original catalog categories.
const ILLUSTRATION_COLLECTIONS = [
  {id:'all', label:'All'},
  {id:'fit', label:'Wearing & Fit', topics:[
    {id:'shapes', label:'Shapes & sizes', match:/\b(size|shape|sizing|length|measuring tape|back coverage|one size)\b/, tags:'fit measurements'},
    {id:'absorbency', label:'Absorbency', match:/\b(absorbency|absorbent|layered pad|pad layers|flow levels)\b/, tags:'flow core layers'},
    {id:'wings', label:'Wings & snaps', match:/\b(wing|wings|snap|snaps|snapped)\b/, tags:'fasten fold'},
    {id:'wearing', label:'How to wear', match:/\b(how to wear|pad placement|underwear|panty|panties|briefs|step [1-3]|flipped sage briefs)\b/, tags:'wear placement'},
  ]},
  {id:'design', label:'Design & Ordering'},
  {id:'care', label:'Wash & Care', topics:[
    {id:'washing', label:'Rinse & wash', match:/\b(rinse|rinsed|rinsing|wash|washed|washing|washer|wash basin|soaking|faucet|bleach|softener|softeners)\b/, tags:'laundry cleaning'},
    {id:'drying', label:'Drying', match:/\b(dry|drying|clothesline|sunlight)\b/, tags:'air dry laundry'},
    {id:'storage', label:'Storage & wet bags', match:/\b(storage|wet bag|wet bags|pouch|drawer)\b/, tags:'store'},
  ]},
  {id:'social', label:'Social & CTA', topics:[
    {id:'swipe', label:'Swipe & next', match:/\b(swipe|swiping|next badge|chevron)\b/, tags:'navigation swipe next arrow'},
    {id:'engagement', label:'Save & share', match:/\b(save this|save post|share|like share|follow|comment|social actions)\b/, tags:'engagement social'},
    {id:'tips', label:'Q&A & tips', match:/\b(qa|faq|myth|quick tip|tips|tap to reveal|steps 1 to 4)\b/, tags:'questions education carousel'},
    {id:'reviews', label:'Reviews', match:/\b(customer love|customer review|customer reviews|testimonial|review stars)\b/, tags:'feedback rating testimonial'},
  ]},
  {id:'shops', label:'Shops & Stalls'},
  {id:'orders', label:'Orders & Parcels', topics:[
    {id:'promos', label:'Ready stock & promos', match:/\b(ready stock|ready made|ready to ship|new arrivals|new drop|special offer|limited batch|bundle and save|gift|shop now)\b/, tags:'promo promotion'},
    {id:'custom', label:'Custom orders', match:/\b(custom|customise|customize|made to order|design your pad|dm to order|order confirmation|order summary)\b/, tags:'personalise bespoke'},
    {id:'delivery', label:'Packing & delivery', match:/\b(packed|packaging|packing|parcel|postage|shipping|delivery|sent|happy mail|on the way|pickup|collection)\b/, tags:'shipping dispatch packing'},
  ]},
  {id:'nature', label:'Flowers & Nature', topics:[
    {id:'flowers', label:'Flowers & leaves', match:/\b(bamboo|flowers?|leafy|leaves|feather|cotton|botanical|seedling)\b/, category:'nature', tags:'botanical nature'},
    {id:'dividers', label:'Dividers', match:/\bdivider\b/, tags:'separator ornamental line'},
    {id:'corners', label:'Corners', match:/\bcorner\b/, tags:'page border decoration'},
  ]},
  {id:'makers', label:'Makers'},
];

function normalizeIllustrationSearch(value) {
  return value.toLowerCase().normalize('NFD').replace(/\p{M}/gu,'')
    .replace(/\bq\s*&\s*a\b/g,'qa').replace(/\bwatercolor\b/g,'watercolour')
    .replace(/['’]/g,'').replace(/[^a-z0-9]+/g,' ').trim();
}

function buildIllustrationIndex(items) {
  return items.filter(item=>!item.hiddenFromGallery).map(item=>{
    const styleSuffix = item.label.match(/\s*·\s*(watercolou?r(?: wash)?)$/i);
    const label = normalizeIllustrationSearch(styleSuffix ? item.label.slice(0,styleSuffix.index) : item.label);
    const subject = normalizeIllustrationSearch(item.label.split(/\s*·\s*Plush\s*·\s*/i)[0].replace(/\s*·\s*watercolou?r(?: wash)?$/i,''));
    const style = styleSuffix ? normalizeIllustrationSearch(styleSuffix[1]) : /\bwatercolour\b/.test(label) ? 'watercolour' : '';
    const collections = new Set([item.category]);
    const topics = new Set();
    const aliases = [];
    for (const collection of ILLUSTRATION_COLLECTIONS) {
      for (const topic of collection.topics || []) {
        if (topic.category && topic.category!==item.category) continue;
        if (!topic.match.test(subject)) continue;
        if (topic.id==='flowers' && /\b(divider|corner)\b/.test(subject)) continue;
        collections.add(collection.id);
        topics.add(topic.id);
        aliases.push(topic.tags);
      }
    }
    if (/\b(washing machine|wash basin and machine|washer)\b/.test(subject)) aliases.push('washing machine washer');
    if (/\b(qa|faq)\b/.test(subject)) aliases.push('qa faq questions answers');
    return {item,label,style,collections,topics,labelWords:new Set(label.split(' ')),words:new Set([label,...aliases].join(' ').split(' '))};
  });
}

const ILLUSTRATION_INDEX = buildIllustrationIndex(FLORAL_STICKERS);

function searchIllustrations(query, category='all', topic='') {
  const normalized = normalizeIllustrationSearch(query);
  // Treat the full style name as a phrase. A search for "wash" alone uses
  // subjects and aliases and cannot match the style suffix.
  const styleMatch = normalized.match(/\bwatercolour(?: wash)?\b/);
  const termsText = normalized.replace(/\bwatercolour(?: wash)?\b/,'').trim();
  const terms = termsText.split(' ').filter(word=>word && !['a','and','the','of','your','with','for','to','in'].includes(word));
  const matchesWord = (words, term) => words.has(term)
    || (term.length>3 && term.endsWith('s') && words.has(term.slice(0,-1)))
    || (term.length>=3 && [...words].some(word=>word.startsWith(term)));
  const results = [];
  for (const entry of ILLUSTRATION_INDEX) {
    if (category!=='all' && !entry.collections.has(category)) continue;
    if (topic && !entry.topics.has(topic)) continue;
    if (styleMatch && !entry.style.startsWith(styleMatch[0])) continue;
    if (!terms.every(term=>matchesWord(entry.words,term))) continue;
    let rank=0;
    if (terms.length) {
      if (entry.label===termsText) rank=0;
      else if ((' '+entry.label+' ').includes(' '+termsText+' ')) rank=1;
      else if (terms.every(term=>matchesWord(entry.labelWords,term))) rank=2;
      else rank=3;
    }
    results.push({item:entry.item,rank});
  }
  return results.sort((a,b)=>a.rank-b.rank).map(result=>result.item);
}
