// Search by what the artwork depicts. An illustration can belong to more than
// one topic when it depicts several things.
const ILLUSTRATION_TOPICS = [
  {id:'shapes', label:'Shapes & sizes', match:/\b(sizes?|shape|sizing|length|measuring tape|back coverage)\b/, tags:'fit measurements'},
  {id:'absorbency', label:'Absorbency', match:/\b(absorbency|absorbent|layered pad|pad layers?|three layer stack|flow levels|droplets over a pad stack)\b/, tags:'flow core layers'},
  {id:'wings', label:'Wings & snaps', match:/\b(wing|wings|snap|snaps|snapped)\b/, tags:'fasten fold'},
  {id:'wearing', label:'How to wear', match:/\b(how to wear|pad placement|underwear|panty|panties|briefs|step [1-3]|flipped sage briefs)\b/, tags:'wear placement'},
  {id:'fabrics', label:'Fabrics & backers', match:/\b(backers?|swatch(?:es)?|toppers?|cotton boll|leakproof backing|fabric rolls|fabric basket|fabric bundle|folded fabrics?)\b/, tags:'material cloth'},
  {id:'design-tools', label:'Design tools', match:/\b(design|customise|customize|calculator|studio|phone preview|website)\b/, tags:'design'},
  {id:'washing', label:'Rinse & wash', match:/\b(rinse|rinsed|rinsing|wash|washed|washing|washer|wash basin|soaking|faucet|bleach|softener|softeners)\b/, tags:'laundry cleaning'},
  {id:'drying', label:'Drying', match:/\b(dry|drying|clothesline|sunlight)\b/, tags:'air dry laundry'},
  {id:'storage', label:'Storage & wet bags', match:/\b(storage|wet bag|wet bags|pouch|drawer|period kit)\b/, tags:'store'},
  {id:'pad-features', label:'Pad features', match:/\b(breathable cotton|absorbent|leakproof|skin friendly|gentle on skin|no harsh chemicals|reusable arrows|reusable loop|soft (?:and )?comfortable|less waste|cost saving|overnight protection|overnight pad)\b|^reusable (?:ribbon|no text)$/, tags:'features benefits'},
  {id:'swipe', label:'Swipe & next', match:/\b(swipe|swiping|next badge|chevron)\b/, tags:'navigation swipe next arrow'},
  {id:'engagement', label:'Save & share', match:/\b(save this|save post|share|like share|like heart|follow|comment|lets talk|social actions|social cta|tap link|read caption)\b/, tags:'engagement social'},
  {id:'brand-badges', label:'Brand badges', tags:'brand badge'},
  {id:'reels', label:'Reels & video', match:/\b(reel|reels|video|music note|sound on|closed captions|replay)\b/, tags:'reels video'},
  {id:'tips', label:'Q&A & tips', match:/\b(qa|faq|myth|quick tip|tips|tap to reveal|steps 1 to 4)\b/, tags:'questions education carousel'},
  {id:'quotes', label:'Quotes & sayings', match:/\b(quotation marks|quote graphic)\b/, tags:'quote quotes quotation saying'},
  {id:'reviews', label:'Reviews', match:/\b(customer love|customer review|customer reviews|testimonial|review stars)\b/, tags:'feedback rating testimonial'},
  {id:'platforms', label:'Social platforms', match:/\b(instagram|facebook|tiktok|whatsapp|youtube|pinterest|social platforms|social media)\b/, tags:'social channels'},
  {id:'promos', label:'Ready stock & promos', match:/\b(ready stock|ready made|ready to ship|new arrivals|new drop|special offer|limited batch|bundle and save|gift|starter set|shop now)\b/, tags:'promo promotion'},
  {id:'dates', label:'Calendars & clocks', match:/\b(calendar|clock|time to change)\b/, tags:'dates timing schedule'},
  {id:'custom', label:'Custom orders', match:/\b(custom|customise|customize|made to order|design your pad|dm to order|order confirmation|order summary)\b/, tags:'personalise bespoke'},
  {id:'delivery', label:'Packing & delivery', match:/\b(packed|packaging|packing|parcel|postage|shipping|delivery|sent|happy mail|on (?:the|its) way|made with love box|pickup|collection)\b/, tags:'shipping dispatch packing'},
  {id:'thanks', label:'Thank you', match:/\b(thank you|thanks|gratitude)\b/, tags:'appreciation'},
  {id:'storefronts', label:'Storefronts & stalls', match:/\b(shopfront|storefront|shophouse|townhouse|boutique|caravan|van|stall|booth|canopy tent|umbrella cart|market cart|pad cart|umbrella display table)\b/, tags:'shop market'},
  {id:'displays', label:'Shop signs & displays', match:/\b(sign|chalkboard|banner|rack|signpost)\b/, category:'shops', tags:'display signage'},
  {id:'sewing', label:'Sewing & making', match:/\b(sewing|scissors|crafting|thread|handcrafted|handmade in singapore|pincushion|yarn|embroidery hoop|embroidered heart hoop|button jar)\b/, tags:'maker handmade'},
  {id:'brand-story', label:'Brand story', match:/\b(maker|woman led|mascot|crafted locally|handmade with love|women led|small business|founder)\b/, tags:'business brand'},
  {id:'flowers', label:'Flowers & leaves', match:/\b(bamboo|flowers?|leafy|leaves|feather|cotton|botanical|seedling)\b/, category:'nature', tags:'botanical nature'},
  {id:'dividers', label:'Dividers', match:/\bdivider\b/, tags:'separator ornamental line'},
  {id:'corners', label:'Corners', match:/\bcorner\b/, tags:'page border decoration'},
  {id:'decorative-accents', label:'Decorative accents', tags:'decoration accent'},
  {id:'watercolour-arches', label:'Watercolour arches', tags:'arch arches frame'},
  {id:'vignettes', label:'Vignettes', tags:'vignette border overlay'},
  {id:'washi-tapes', label:'Washi tapes', tags:'washi masking tape'},
  {id:'studio-scenes', label:'Studio scenes', tags:'studio scene'},
  {id:'avatars', label:'Avatars', tags:'avatar avatars mascot character maker'},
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
    const topics = new Set();
    const aliases = [];
    for (const topic of ILLUSTRATION_TOPICS) {
      if (item.topics) {
        if (!item.topics.includes(topic.id)) continue;
      } else {
        if (topic.category && topic.category!==item.category) continue;
        if (!topic.match?.test(subject)) continue;
        if (topic.id==='flowers' && /\b(divider|corner)\b/.test(subject)) continue;
      }
      topics.add(topic.id);
      aliases.push(topic.tags);
    }
    if (/\b(washing machine|wash basin and machine|washer)\b/.test(subject)) aliases.push('washing machine washer');
    if (/\b(qa|faq)\b/.test(subject)) aliases.push('qa faq questions answers');
    return {item,label,style,topics,labelWords:new Set(label.split(' ')),words:new Set([label,...aliases].join(' ').split(' '))};
  });
}

const ILLUSTRATION_INDEX = buildIllustrationIndex(FLORAL_STICKERS);

function searchIllustrations(query, topic='') {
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

// Compact search suggests terms that exist in the visible artwork index.
const artTerms = [...new Set(ILLUSTRATION_INDEX.flatMap(({words,label})=>[
  ...words,...(label.split(' ').length<=3?[label]:[])
]))].filter(term=>term.length>2&&!/^\d/.test(term));
function artworkCompletions(query){
  const q=normalizeIllustrationSearch(query);
  if(!q)return [];
  const terms=['wash','washing machine','water','washing','washer','laundry','drying','wet bag',...artTerms];
  return [...new Set(terms.filter(t=>t.startsWith(q)&&t!==q))]
    .filter(t=>artTerms.includes(t)||t.includes(' ')&&searchIllustrations(t).length).slice(0,8);
}

function slideArtwork(elements){
  const text=normalizeIllustrationSearch(elements.filter(e=>e.type==='text'&&!e.hidden&&!e.fromBrand&&!e.brandSlot&&!e.endpointDecoration&&!e.engagementAction)
    .map(e=>e.text).join(' '));
  if(!text)return [];
  const words=new Set(text.split(' '));
  const topics=ILLUSTRATION_TOPICS.filter(t=>t.match?.test(text)||t.tags.split(' ').some(tag=>tag.length>4&&words.has(tag)));
  if(/\b(wash|washing|laundry|washed)\b/.test(text))topics.push({id:'drying'});
  if(/\b(which side|against your skin|wearing)\b/.test(text))topics.push({id:'wearing'});
  const ids=new Set(topics.map(t=>t.id));
  const keywords=[...words].filter(w=>w.length>=4&&!/^(this|that|what|when|your|with|from|they|have|into|which|should|does|cloth|pads|more|about|after|before|there|some|them|will|like|than|only|just|first|make|every|other|these|very|want|need|used|using)$/.test(w));
  return ILLUSTRATION_INDEX.map(({item,topics,labelWords})=>{
    let score=0;
    for(const id of topics)if(ids.has(id))score+=4;
    for(const word of keywords)if(labelWords.has(word))score+=2;
    return {item,score};
  }).filter(x=>x.score).sort((a,b)=>b.score-a.score).slice(0,32).map(x=>x.item);
}
