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

// Assign related words from the subject only. A style such as Watercolour Wash
// must never turn every decorative sticker into a laundry result.
const ART_ASSOCIATIONS=[
  [/measuring tape|pad size|size lineup|one size|pad length|back coverage|pad width/, 'size sizing length inches measure measurement measuring tape width compare comparison longer shorter coverage fit shifting leaking'],
  [/underwear|briefs|panty|panties|pad placement/, 'underwear briefs panties panty snug fit placement position wear slipping sliding shifting leaking'],
  [/wing|snap|fasten/, 'wings snap button fastening secure wrap stay place shifting'],
  [/absorben|flow levels|pad layers|pad core|droplets over/, 'absorb absorbent absorbency flow heavy layers core capacity leaking'],
  [/leak|waterproof/, 'leak leaks leaking protection prevent waterproof leakproof barrier'],
  [/washing machine|wash basin and machine|washer/, 'washing machine washer laundry cleaning clean rinse care maintenance cycle'],
  [/\b(wash|washing|rins\w*|soak\w*|laundry|bleach|softener)\b/, 'wash washing rinse laundry clean cleaning pad care stains'],
  [/drying|air dry|clothesline|sunlight/, 'dry drying air sun sunlight laundry care hanging'],
  [/storage|drawer|wet bag|pouch/, 'storage store organise organize carry wet bag pouch travel'],
  [/time to change|change reminder|pad change/, 'change changing clock time reminder frequency hours often how often change pads leaking'],
  [/clock|calendar/, 'time reminder schedule date period tracking'],
  [/overnight|night sky|sleep|bedtime|night pad/, 'night overnight sleep sleeping bedtime heavy flow protection coverage'],
  [/school|backpack|first period/, 'school backpack teen teenager daughter first period beginner emergency kit'],
  [/swatch|fabric|new prints|pattern sample/, 'fabric prints patterns colours colors choices customise customize personality material textile'],
  [/sewing|sew |thread|stitching|crafting|handmade/, 'sew sewing stitching thread maker handmade custom behind scenes'],
  [/warning|caution|exclamation|avoid/, 'warning avoid mistake caution dont disadvantages problem wrong alert'],
  [/confus|question mark|unsure|wondering|faq/, 'confused question unsure doubt help faq wondering ask'],
  [/stack of (?:floral )?cloth pads|pad stack|stacked cloth pads|how many|pad count/, 'how many pads quantity number stash starter supply count'],
  [/question mark/, 'how many pads'],
  [/thank you|gratitude/, 'thanks grateful appreciation support'],
  [/market|booth|stall|pop up/, 'event bazaar market booth popup visit'],
  [/parcel|delivery|packing|postage|shipping/, 'delivery shipping dispatch parcel order sent mail'],
  [/ready stock|ready made/, 'available ready stock rts shop'],
  [/save this|bookmark/, 'save bookmark later'],
  [/eco friendly|less waste|reusable/, 'sustainable eco friendly reuse waste environment']
];
function artStem(w){
  if(w.endsWith('ies')&&w.length>4)return w.slice(0,-3)+'y';
  if(/(ches|shes|xes|sses)$/.test(w))return w.slice(0,-2);
  return w.length>3&&!/(ss|us|is)$/.test(w)?w.replace(/s$/,''):w;
}
// One insertion, deletion, substitution or adjacent transposition.
function artNear(a,b){
  if(a.length<4||b.length<4||Math.abs(a.length-b.length)>1)return false;
  let i=0;
  while(i<a.length&&a[i]===b[i])i++;
  if(a.length!==b.length)return a.length>b.length?a.slice(i+1)===b.slice(i):b.slice(i+1)===a.slice(i);
  return a.slice(i+1)===b.slice(i+1)||(a[i]===b[i+1]&&a[i+1]===b[i]&&a.slice(i+2)===b.slice(i+2));
}

function buildIllustrationIndex(items) {
  return items.filter(item=>!item.hiddenFromGallery).map(item=>{
    const name=item.key?artSearchLabel(item.label):item.label;
    const styleSuffix = name.match(/\s*·\s*(watercolou?r(?: wash)?)$/i);
    const label = normalizeIllustrationSearch(styleSuffix ? name.slice(0,styleSuffix.index) : name);
    const subject = normalizeIllustrationSearch(name.split(/\s*·\s*Plush\s*·\s*/i)[0].replace(/\s*·\s*watercolou?r(?: wash)?$/i,''));
    const style = styleSuffix ? normalizeIllustrationSearch(styleSuffix[1]) : /\bwatercolour\b/.test(label) ? 'watercolour' : '';
    const topics = new Set();
    const aliases = [normalizeIllustrationSearch(item.keywords||'')];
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
    for(const [pattern,tags] of ART_ASSOCIATIONS)if(pattern.test(subject+' '+aliases[0]))aliases.push(tags);
    const tokens=value=>new Set(value.split(' ').filter(Boolean).flatMap(w=>[w,artStem(w)]));
    return {item,label,canonical:label.split(' ').map(artStem).join(' '),style,topics,subjectWords:tokens(subject),labelWords:tokens(label),words:tokens([label,...aliases].join(' '))};
  });
}

const ILLUSTRATION_INDEX = buildIllustrationIndex(FLORAL_STICKERS);

function searchIllustrations(query,topic='',index=ILLUSTRATION_INDEX){
  const q=normalizeIllustrationSearch(query);
  const style=q.match(/\bwatercolour(?: wash)?\b/);
  const phrase=q.replace(/\bwatercolour(?: wash)?\b/,'').trim();
  const terms=[...new Set(phrase.split(' ').filter(t=>t&&!/^(a|an|and|the|of|your|with|for|to|in|i|my|do|does|should|can|is|how|what|are|need|it|on)$/.test(t)))];
  if(phrase&&!terms.length)terms.push(phrase);
  const canonical=phrase.split(' ').map(artStem).join(' ');
  const results=[];
  for(const entry of index){
    if(topic&&!entry.topics.has(topic)||style&&!entry.style.startsWith(style[0]))continue;
    let score=0,miss=false;
    for(const term of terms){
      const stem=artStem(term);
      let best=0;
      for(const word of entry.words){
        if((term==='wash'&&word==='washi')||(term==='washi'&&word==='wash'))continue;
        const direct=entry.labelWords.has(word);
        if(word===term||word===stem)best=Math.max(best,direct?12:7);
        else if(term.length>=2&&word.startsWith(stem))best=Math.max(best,direct?9:5);
        else if(best<4&&artNear(term,word))best=Math.max(best,direct?3:2);
        if(best===12)break;
      }
      if(!best){miss=true;break;}
      score+=best;
    }
    if(miss)continue;
    if(phrase&&entry.canonical===canonical)score+=60;
    else if(phrase&&(' '+entry.canonical+' ').includes(' '+canonical+' '))score+=24;
    if(/\bhow many pads?\b/.test(q)&&/stack.*pads?|pads? stack/.test(entry.label))score+=20;
    if(/\bleak(?:ing|s)?\b/.test(q)&&/size lineup|underwear|time to change|absorbency/.test(entry.label))score+=5;
    if(/\bhow many\b/.test(q)&&/stack of (?:floral )?cloth pads/.test(entry.label))score+=12;
    results.push({item:entry.item,score});
  }
  return results.sort((a,b)=>b.score-a.score).map(r=>r.item);
}

function artSearchLabel(name){
  return name.replace(/\.(png|jpe?g|webp|svg|gif|heic|avif)$/i,'').replace(/([a-z])([A-Z])/g,'$1 $2').replace(/[_-]+/g,' ');
}
function artShortcuts(items,suggested,recent,frequent){
  const lookup=new Map(items.map(i=>[i.id,i]));
  const latest=recent.map(id=>lookup.get(id)).filter(Boolean);
  return [...new Set([...suggested.slice(0,3),...latest.slice(0,2),...frequent.slice(0,3),...items])];
}

function slideArtwork(elements,index=ILLUSTRATION_INDEX){
  const text=normalizeIllustrationSearch(elements.filter(e=>e.type==='text'&&!e.hidden&&!e.fromBrand&&!e.brandSlot&&!e.endpointDecoration&&!e.engagementAction)
    .map(e=>e.text).join(' '));
  if(!text)return [];
  const words=new Set(text.split(' ').map(artStem).filter(w=>w.length>=3&&!/^(out|get|use|its|off|but|may|take|the|and|are|for|can|how|why|not|you|our|any|this|that|what|when|your|with|from|they|have|into|which|should|does|cloth|pad|more|about|after|before|there|some|them|will|like|than|only|just|first|make|every|other|these|very|want|need|used|using|one|two|day|period|wonder|com)$/.test(w)));
  const topics=new Set(ILLUSTRATION_TOPICS.filter(t=>t.match?.test(text)).map(t=>t.id));
  if(/\b(which side|against your skin|wearing)\b/.test(text))topics.add('wearing');
  const fit=/\b(leaks?|leaking|shifting|width|slipping)\b/.test(text);
  const ranked=index.map(({item,label,subjectWords,words:tags,topics:categories})=>{
    let score=0;
    for(const id of categories)if(topics.has(id))score+=3;
    for(const w of words){
      if(w==='back'&&text.includes('back coverage')&&!label.includes('coverage'))continue;
      score+=subjectWords.has(w)?6:w!=='shape'&&tags.has(w)?2:0;
    }
    if(fit&&/size lineup|underwear|warning|absorbency/.test(label))score+=/size lineup/.test(label)?12:6;
    if(text.includes('how many')&&tags.has('many'))score+=16;
    return {item,score};
  }).filter(r=>r.score).sort((a,b)=>b.score-a.score).map(r=>r.item);
  // Keep near-identical variations behind the initial mix of subjects.
  const seen=new Set(),first=[],variants=[];
  for(const item of ranked){
    const label=normalizeIllustrationSearch(item.label);
    const group=ART_ASSOCIATIONS.findIndex(([pattern])=>pattern.test(label));
    const key=group<0?label:group;
    (seen.has(key)?variants:first).push(item);
    seen.add(key);
  }
  return [...first,...variants].slice(0,32);
}
