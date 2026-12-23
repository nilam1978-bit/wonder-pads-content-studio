// One numbered catalogue feeds the Library and linked design/draft names.
const WEBSITE_QA_REVISION = '2026-12-05-numbered';
const WEBSITE_QA_REVISIONS = {8:'2026-12-23-rinse-first'};
const WEBSITE_QA_SERIES = 'wonder-pads-pad-guide';
const qaQuestionKey = value => String(value || '').replace(/^Q(?:\s*&\s*A)?\s*0*\d+\s*[:.\-–—]\s*/i,'')
  .replace(/[–—]/g,'-').replace(/[‘’]/g,"'").replace(/\s+/g,' ').trim().toLowerCase();
const qaSameWords = (a,b) => JSON.stringify(a ?? '').replace(/[–—]/g,'-') === JSON.stringify(b ?? '').replace(/[–—]/g,'-');
const qaNumberLabel = number => 'Q&A '+String(number).padStart(2,'0');
const qaSourceSnapshot = post => ({title:post.title,slides:post.slides,caption:post.caption||'',hashtags:post.hashtags||''});
const qaUploadKey = post => 'website-qa:'+post.qaNumber;
const WEBSITE_QA_POSTS = (window.WONDER_WEBSITE_QA_SOURCE || []).map(raw => {
  const number=Number(raw.title.match(/^Q&A\s+(\d+):/i)?.[1]);
  const slides=raw.slides.map(slide=>({title:slide.heading,body:slide.body}));
  const post={id:'wp-website-qa-'+String(number).padStart(2,'0'),packId:'wp-weeks-1-8',
    qaSeries:WEBSITE_QA_SERIES,qaNumber:number,qaRevision:WEBSITE_QA_REVISIONS[number]||WEBSITE_QA_REVISION,
    title:raw.title,format:'Carousel',layout:'uploaded-carousel',librarySection:'qa-website',
    priority:1000+number,defaultSize:'portrait',stylePair:'clear',includeFullText:false,exactSlides:true,
    hook:slides[0].title,imageText:slides[0].title,slides,caption:raw.caption,hashtags:raw.hashtags,
    platform:'instagram-carousel',status:'queued',confirmed:false,confirmation:'',ts:0,
    notes:'Wonder Pads Pad Guide Q&A. Choose a look; the supplied slide order and wording stay together.'};
  return {...post,text:[post.caption,post.hashtags].filter(Boolean).join('\n\n'),
    uploadKey:qaUploadKey(post),qaSourceSnapshot:qaSourceSnapshot(post)};
}).sort((a,b)=>a.qaNumber-b.qaNumber);
const QA_BY_NUMBER = new Map(WEBSITE_QA_POSTS.map(post=>[post.qaNumber,post]));
const QA_BY_QUESTION = new Map(WEBSITE_QA_POSTS.flatMap(post=>[
  [qaQuestionKey(post.title),post.qaNumber],[qaQuestionKey(post.slides[0].title),post.qaNumber],
]));

function websiteQaOriginal(post){
  if(post.qaSourceSnapshot)return post.qaSourceSnapshot;
  const stable=String(post.uploadKey||'').match(/^website-qa:(\d+)$/);
  if(stable)return QA_BY_NUMBER.get(Number(stable[1]))?.qaSourceSnapshot||null;
  try{const [kind,title,slides,caption,hashtags]=JSON.parse(post.uploadKey);
    return kind==='carousel'?{title,slides,caption,hashtags}:null;
  }catch{return null;}
}
function websiteQaNumber(post){
  if(!post)return null;
  if(post.qaSeries===WEBSITE_QA_SERIES&&QA_BY_NUMBER.has(post.qaNumber))return post.qaNumber;
  // Only recognise the known Pad Guide imports, never unrelated stock posts/writing.
  if(post.packId&&post.packId!=='user-uploads')return null;
  if(post.format!=='Carousel'&&post.kind!=='carousel'&&post.format!=='carousel')return null;
  const original=websiteQaOriginal(post);
  for(const text of [original?.title,original?.slides?.[0]?.title,post.title,post.slides?.[0]?.title,post.slides?.[0]?.heading]){
    const number=QA_BY_QUESTION.get(qaQuestionKey(text));if(number)return number;
  }
  return null;
}
function websiteQaUploadKey(post){const number=websiteQaNumber(post);return number?'website-qa:'+number:null;}
function websiteQaTitle(title,number){
  const source=QA_BY_NUMBER.get(number);
  if(!source)return title;
  if(!title||qaQuestionKey(title)===qaQuestionKey(source.title))return source.title;
  return qaNumberLabel(number)+': '+String(title).replace(/^Q(?:\s*&\s*A)?\s*0*\d+\s*[:.\-–—]\s*/i,'');
}
function websiteQaInitialEntries(){return JSON.parse(JSON.stringify(WEBSITE_QA_POSTS));}
function syncWebsiteQaLibrary(state){
  let changed=false;
  const present=new Set(),entryNumbers=new Map();
  const calendar=(state.calendar||[]).map(entry=>{
    const number=websiteQaNumber(entry);if(!number)return entry;
    present.add(number);entryNumbers.set(entry.id,number);
    const source=QA_BY_NUMBER.get(number);
    if(entry.qaRevision===source.qaRevision&&entry.qaNumber===number&&entry.librarySection==='qa-website')return entry;
    const original=websiteQaOriginal(entry),patch={
      title:websiteQaTitle(entry.title,number),qaSeries:WEBSITE_QA_SERIES,qaNumber:number,
      qaRevision:source.qaRevision,librarySection:'qa-website',uploadKey:source.uploadKey,
      qaSourceSnapshot:source.qaSourceSnapshot,
    };
    // Refresh only unchanged import source fields. Keep personalised words and posted history.
    if(entry.status!=='posted'&&original)for(const key of ['slides','caption','hashtags']){
      if(entry[key]===undefined||qaSameWords(entry[key],original[key]))patch[key]=source[key];
    }
    if((patch.caption!==undefined||patch.hashtags!==undefined) &&
        (entry.text===undefined||qaSameWords(entry.text,[original?.caption,original?.hashtags].filter(Boolean).join('\n\n')))){
      patch.text=[patch.caption??entry.caption,patch.hashtags??entry.hashtags].filter(Boolean).join('\n\n');
    }
    changed=true;return {...entry,...patch};
  });
  for(const source of websiteQaInitialEntries())if(!present.has(source.qaNumber)){
    calendar.push(source);entryNumbers.set(source.id,source.qaNumber);changed=true;
  }
  // Labels follow the same question through My Work and the text workspace. Canvas edits stay intact.
  const rename=item=>{
    const number=entryNumbers.get(item.contentEntryId);if(!number)return item;
    const name=websiteQaTitle(item.name,number);
    if(item.name===name&&item.qaNumber===number)return item;
    changed=true;return {...item,name,qaNumber:number};
  };
  const projects=(state.projects||[]).map(rename),contentDrafts=(state.contentDrafts||[]).map(rename);
  const contentDraft=state.contentDraft?rename(state.contentDraft):state.contentDraft;
  return changed?{...state,calendar,projects,contentDrafts,contentDraft}:state;
}
function compareReadyLibraryPosts(a,b){
  const aq=websiteQaNumber(a),bq=websiteQaNumber(b);
  if(aq||bq)return aq&&bq?aq-bq:aq?1:-1;
  const au=a.packId==='user-uploads',bu=b.packId==='user-uploads';
  return au!==bu?(au?-1:1):au?(b.ts||0)-(a.ts||0)||String(a.title).localeCompare(String(b.title)):
    (a.priority??100)-(b.priority??100)||String(a.title).localeCompare(String(b.title));
}
Object.assign(window,{WONDER_WEBSITE_QA_POSTS:WEBSITE_QA_POSTS,websiteQaNumber,websiteQaTitle,
  websiteQaInitialEntries,websiteQaUploadKey,syncWebsiteQaLibrary,compareReadyLibraryPosts});
