// Content is prepared once. Designs only arrange these blocks; no AI or splitting in rendering.
const CONTENT_LOOKS = [
  {id:'blank',name:'Blank / No template',family:'Blank',bg:'transparent',ink:'#2A1F2A',layout:'blank'},
  {id:'gentle',name:'Soft blush',family:'Floral',bg:'#F1CFEA',ink:'#78265F',accent:'#849879',layout:'center'},
  {id:'informative',name:'Cream editorial',family:'Editorial',bg:'#FFF9FC',ink:'#78265F',accent:'#D489C3',layout:'editorial'},
  {id:'clear',name:'Plum statement',family:'Bold',bg:'#78265F',ink:'#FFF9FC',accent:'#F1CFEA',layout:'bold'},
  {id:'handmade',name:'Berry frame',family:'Floral',bg:'#2A1F2A',ink:'#F1CFEA',accent:'#D489C3',layout:'frame'},
  {id:'playful',name:'Leafy cream',family:'Floral',bg:'#EEF3EA',ink:'#354C38',accent:'#849879',layout:'center'},
  {id:'colourful',name:'Orchid question',family:'Bold',bg:'#BC5AA6',ink:'#2A1F2A',accent:'#F1CFEA',layout:'bold'},
  {id:'floral-lavender',name:'Lavender',family:'Floral',bg:'#F4EEFA',ink:'#493560',accent:'#7652A3',layout:'center',background:'assets/templates/wonder-pads-poster-template-lavender.png'},
  {id:'floral-peach',name:'Peach',family:'Floral',bg:'#FFF3EC',ink:'#803D2C',accent:'#B2533A',layout:'center',background:'assets/templates/wonder-pads-poster-template-peach.png'},
  {id:'floral-sage',name:'Sage',family:'Floral',bg:'#F2F7F0',ink:'#31513C',accent:'#4B7359',layout:'center',background:'assets/templates/wonder-pads-poster-template-sage.png'},
  {id:'floral-slate-blue',name:'Slate blue',family:'Floral',bg:'#EEF3F8',ink:'#314A65',accent:'#4C6F96',layout:'center',background:'assets/templates/wonder-pads-poster-template-slate-blue.png'},
  {id:'floral-deep-plum',name:'Deep plum',family:'Floral',bg:'#54284A',ink:'#FFFFFF',accent:'#E8C6DF',layout:'center',background:'assets/templates/wonder-pads-poster-template-deep-plum.png'},
];
const contentLook = id => CONTENT_LOOKS.find(l=>l.id===id)||CONTENT_LOOKS.find(l=>l.id==='gentle');
const contentBlock = (role,text) => ({id:uid(),role,text:String(text??'')});
function contentCarouselSlides(slides,settings,selectedLook) {
  if(settings.format==='post'||settings.blank||settings.autoClosing===false||!slides.length)return slides;
  const choice=CAROUSEL_CTA_CHOICES.generic;
  const isStandard=s=>s.standardCta||(s.blocks[0]?.text===choice.title&&s.blocks.some(b=>b.text===choice.body));
  const existing=slides.find(isStandard);
  const pages=slides.filter(s=>!isStandard(s)).map(s=>s.kind==='cta'?{...s,kind:'content',originalCanvas:s.originalCanvas?{...s.originalCanvas,slideKind:'content',name:'Slide'}:null}:s);
  const cover=pages.find(s=>s.kind==='hook')||pages[0];
  const look=selectedLook||cover?.look||'gentle';
  const cta=existing?{...existing,kind:'cta',standardCta:true,look,
    originalCanvas:existing.look===look&&existing.standardCta?existing.originalCanvas:null}
    :{...contentSlideFromChunk(choice.title+'\n'+choice.body,'cta'),standardCta:true,look,fit:true};
  return [...pages,cta];
}
function contentSlideFromChunk(chunk,kind='content') {
  const lines=chunk.replace(/\r/g,'').split('\n');
  const blocks=[contentBlock('heading',lines.shift()||'')];let body=[];
  const flush=()=>{if(body.length){blocks.push(contentBlock('body',body.join('\n')));body=[];}};
  for(const line of lines){if(SUB_MARK.test(line)){flush();blocks.push(contentBlock('sub',line.replace(/^\s*##\s+/,'')));}else body.push(line);}
  flush();return {id:uid(),kind,blocks};
}
function prepareContentSlides(source,settings) {
  if(!source.trim())throw new Error('Add your words first.');
  let chunks;
  if(settings.format==='post')chunks=[source.replace(/^\s*#\s+/gm,'')];
  else if(hasSlideMarks(source))chunks=markedChunks(source);
  else if(settings.split==='paragraphs')chunks=source.replace(/\r/g,'').split(/\n\s*\n/).filter(s=>s.trim());
  else if(settings.split==='balanced')chunks=distributeCarouselText(source,Number(settings.count)||4);
  else chunks=[source];
  return contentCarouselSlides(chunks.map((text,i)=>({...contentSlideFromChunk(text,settings.format==='post'?'post':i===0&&settings.cover?'hook':'content'),look:i===0?'gentle':'informative',sourceIndex:i,contentTone:Math.max(0,i-(settings.cover?1:0))%3})),settings);
}
function freshWritingDraft(){
  const draft=contentDraftNew();
  try{
    const saved=JSON.parse(localStorage.getItem('wpr-writing-options')||'{}');
    if(['portrait','post'].includes(saved.size)&&['post','carousel'].includes(saved.format)&&
      ['markers','balanced','paragraphs'].includes(saved.split)&&typeof saved.cover==='boolean'&&Number.isInteger(saved.count)&&saved.count>=2&&saved.count<=30){
      const {size,format,split,count,cover}=saved;
      Object.assign(draft.settings,{size,format,split,count,cover});
    }
  }catch{}
  return draft;
}
function contentDraftNew(source='',post=null) {
  return {id:uid(),source,slides:[],settings:{size:'portrait',format:'carousel',split:'markers',count:4,cover:true,closing:true,...(post?libraryDefaults(post,post.title,source):{})},index:0,caption:'',returnView:'home',updatedAt:now()};
}
function contentSlidesSource(slides,settings) {
  return slides.filter(s=>!s.standardCta).map(s=>{
    const words=s.blocks.map(b=>(b.role==='sub'?'## ':'')+b.text).join('\n');
    return (settings.format==='post'?'':'# ')+words;
  }).join('\n\n');
}
// Library metadata takes precedence over wording. Only specific occasions get specialist artwork.
function libraryLayoutHints(post){
  const section=post.librarySection;
  const title=String(post.title||'');
  const occasion=({popup:'market-day',newhome:'parcel-out',order:'custom-thanks'})[post.kitId]||
    (/\b(pop[- ]?up|bazaar|market day|come (?:visit|meet) me at)\b/i.test(title)?'market-day':
     /\b(ready stock|rts drop)\b/i.test(title)?'rts-drop':
     /\bnew (prints|fabrics)\b/i.test(title)?'new-fabrics':'');
  const topicId=post.topicId||(
    section==='events'||occasion==='market-day'?'news':
    occasion?'product':
    section==='questions'||post.qaCoverBadge||/\bq\s*&\s*a\b/i.test(title)?'qa':
    /\bmyths?\b/i.test(title)?'myths':
    /\b(testimonial|customer review|customer feedback)\b/i.test(title)?'reviews':
    section==='care'?'care':
    section==='start'||section==='fit'||post.middleStyle==='steps'?'education':
    section==='orders'?'product':
    section==='brand'?'behind':
    section==='quotes'||/^(my |I |I'm |I’m )/i.test(title)?'personal':
    /\?\s*$/.test(title)?'qa':'');
  return {topicId,occasion,steps:post.middleStyle==='steps'};
}

function rankedLayouts(kind,heading,body,hints={}){
  const {topicId,occasion,steps}=hints;
  const long=heading.length>58||body.length>160;
  const list=steps||/(^|\n)\s*(?:\d+[.)]|[-•])\s|\b(?:vs\.?|versus|steps?)\s/i.test(heading+'\n'+body);
  if(kind==='cta'){
    const pair={'market-day':'see-you-at-market','new-fabrics':'find-your-print','rts-drop':'find-your-print','custom-thanks':'made-for-you','parcel-out':'made-for-you'}[occasion];
    return [pair,topicId==='product'?'made-for-you':topicId==='personal'?'engage':topicId==='qa'?'question':'save','helpful','engage','framed'].filter(Boolean);
  }
  if(kind==='content')return long||list?['editorial','statement','framed']:['statement','editorial','large-text'];
  const top=long?'editorial':topicId==='myths'?'statement':
    /\?\s*$/.test(heading)||topicId==='qa'?'large-text':
    ['reviews','product','news'].includes(topicId)?'framed':
    list||['personal','behind','education','care'].includes(topicId)?'editorial':
    heading.length<35?'statement':'large-text';
  return [...new Set([occasion,top,'editorial','statement',long?'framed':'large-text'].filter(Boolean))];
}
Object.assign(window,{libraryLayoutHints,rankedLayouts});

function libraryDefaults(post,heading,body){
  const hints=libraryLayoutHints(post);
  // Only auto-apply a kit profile. Special templates can insert placeholders for dates or venues.
  const coverStyle=rankedLayouts('hook',String(heading||''),String(body||''),hints)
    .find(id=>KIT_COVERS.some(layout=>layout.id===id));
  return {...hints,coverStyle};
}
function contentDraftFromPost(post) {
  let slides=readyPostSlides(post);
  if(!slides.length){
    const raw=post.layout==='poster'||post.layout==='bigtext'||post.includeFullText===false?post.imageText||post.title:post.caption||post.imageText||post.title;
    const lines=String(raw||'').replace(/ \/ /g,'\n').split('\n');
    slides=[{title:lines.shift()||post.title,body:lines.join('\n')}];
  }
  const draft=contentDraftNew();
  const qaCoverBadge=typeof websiteQaNumber==='function'&&websiteQaNumber(post)!==null;
  const prepared={...draft,name:post.title,contentEntryId:post.id,caption:post.caption||'',footerLine:post.footerLine||'',returnView:'ready-content',qaCoverBadge,
    settings:{...draft.settings,...libraryDefaults({...post,qaCoverBadge},slides[0].title||post.title,slides[0].body),size:post.defaultSize||'portrait',format:slides.length===1?'post':'carousel',...(post.exactSlides?{autoClosing:false}:{})},
    slides:slides.map((s,i)=>{const slide=contentSlideFromChunk(s.title+'\n'+(s.body||''),slides.length===1?'post':i===0?'hook':'content');if(i===0&&post.footerLine)slide.blocks.push(contentBlock('body',post.footerLine));return {...slide,look:i===0?contentLook(post.stylePair).id:'informative',sourceIndex:i,contentTone:Math.max(0,i-1)%3,photo:!!s.photo};}),
    source:slides.map(s=>'# '+s.title+'\n'+(s.body||'')).join('\n\n')};
  return {...prepared,appliedSource:prepared.source,slides:contentCarouselSlides(prepared.slides,prepared.settings)};
}
function renderDraftPages(draft,brand){
  return draft.slides.map((slide,i)=>generatedSteps(renderContentSlide(slide,draft.settings,brand,{
    slideNumber:i+1,totalSlides:draft.slides.length,qaCoverBadge:i===0&&draft.qaCoverBadge,
  }),slide,draft.settings,brand));
}
// Open prepared library content with its default layout, without an intermediate picker.
function contentProjectFromDraft(draft,brand){
  const pages=renderDraftPages(draft,brand);
  if(!pages.length)throw new Error('Add some image text first.');
  return {id:uid(),name:draft.name||'My design',createdAt:now(),updatedAt:now(),canvases:pages,activeCanvasId:pages[0].id,
    projectType:pages.length===1?'post':'carousel',caption:draft.caption,captionDetached:true,contentWorkspaceSettings:draft.settings,
    generatedSourceText:draft.appliedSource??draft.source,sourceText:draft.source,sourceDraft:draft.source,contentEntryId:draft.contentEntryId,thumbnail:null};
}
function isContentText(e) {
  return e.type==='text'&&!e.qaCoverBadge&&!e.fromBrand&&!e.brandSlot&&!e.engagementAction&&!['swipe','number','counter','brandName','shopName','handles','logo','engagementLabel'].includes(e.__role)&&!e.endpointDecoration;
}
function contentDraftFromProject(project) {
  const draft=contentDraftNew(project.sourceDraft??project.sourceText??'');
  const result={...draft,qaCoverBadge:project.canvases[0]?.elements.some(el=>el.qaCoverBadge),projectId:project.id,name:project.name,caption:project.caption||'',returnView:'editor',
    index:Math.max(0,project.canvases.findIndex(c=>c.id===project.activeCanvasId)),
    settings:{...draft.settings,size:project.canvases[0]?.h===1080?'post':'portrait',format:project.canvases.length===1?'post':'carousel',...(project.carouselSettings?{split:project.carouselSettings.count?'balanced':'markers',count:project.carouselSettings.count||4,cover:!!project.carouselSettings.cover,closing:!!project.carouselSettings.outro}:{}),...project.contentWorkspaceSettings,
      autoClosing:project.canvases.some(c=>c.standardCta),
      coverStyle:project.canvases[0]?.mobileLayoutId??project.contentWorkspaceSettings?.coverStyle??''},
    slides:project.canvases.map((c,i)=>({id:c.id,kind:c.slideKind||'content',standardCta:!!c.standardCta,look:c.contentLook||'gentle',sourceIndex:i,contentTone:c.contentTone||0,originalCanvas:c,
      blocks:c.elements.filter(isContentText).slice().sort((a,b)=>a.y-b.y||a.x-b.x).map(e=>({id:e.contentBlockId||e.id,role:e.__role==='heading'?'heading':e.__role==='sub'?'sub':'body',text:e.text,hidden:!!e.hidden})),
      // Keep user-added photos, shapes and illustrations when restyling a saved canvas.
      assets:c.elements.filter(e=>e.type!=='text'&&!e.fromBrand&&!e.endpointDecoration&&!e.contentDecoration&&!e.engagementAction&&!e.brandSlot)
    }))};
  const applied=project.generatedSourceText??project.sourceText??'';
  const saved=project.sourceDraft??applied,current=contentSlidesSource(result.slides,result.settings);
  let expected='';
  try{expected=contentSlidesSource(prepareContentSlides(applied,result.settings),result.settings);}catch{}
  const canvasChanged=current!==expected;
  // Preserve an unapplied source draft; otherwise reflect the latest canvas words.
  return {...result,source:saved!==applied?saved:canvasChanged?current:saved,appliedSource:canvasChanged?current:applied};
}
function renderContentSlide(slide,settings,brand,options={}) {
  const topic=settings.topicId&&kitTopics(brand).find(t=>t.id===settings.topicId);
  if(slide.originalCanvas&&!options.force){
    const original=slide.originalCanvas;
    return topic&&topic.id!==original.topicId?topicSlide(original,topic,slide.kind):original;
  }
  const cover=slide.kind==='hook'||slide.kind==='post';
  if(settings.coverStyle&&!settings.blank)options={...options,fit:true};
  // Use each detail slide's own words when preparing a new Library design.
  if(slide.kind==='content'&&settings.steps!==undefined&&!options.layoutId&&!options.look&&!settings.blank&&slide.look==='informative'){
    const [heading,...rest]=slide.blocks.filter(b=>!b.hidden).map(b=>b.text||'');
    const [id]=rankedLayouts('content',heading||'',rest.join('\n'),settings);
    const recommended=KIT_COVERS.find(item=>item.id===id);
    if(recommended)options={...options,look:recommended.look};
  }
  const layout=cover&&(!settings.blank||options.layoutId||settings.coverStyle)&&KIT_COVERS.find(t=>t.id===(options.layoutId??settings.coverStyle??brand.defaultCover));
  if(layout)options={...options,look:layout.look,headingScale:layout.headingScale};
  if(topic)options={...options,palette:{bg:topic.bg,ink:topic.body,accent:topic.accent}};
  const finish=c=>topicSlide(c,topic,slide.kind);

  const standard=!!slide.standardCta;
  const style=contentLook(options.look||slide.look);
  const look=options.palette
    ? {...style,bg:options.palette.bg,ink:options.palette.ink,accent:options.palette.accent,background:undefined}
    : style;
  const W=1080,H=settings.size==='post'?1080:1350;
  const badge=options.qaCoverBadge?newQaCoverBadge({w:W,h:H}):null;
  const afterBadge=badge?badge.y+badge.h+40:0;
  if(look.id==='blank'){
    const c={id:slide.id,mobileLayoutId:layout?.id,name:'Slide',slideKind:slide.kind,standardCta:standard,contentLook:'blank',w:W,h:H,
      bg:slide.blankBackground||{type:'color',value:'transparent'},elements:[]};
    const top=Math.max(86,afterBadge);
    let y=top;
    c.elements=slide.blocks.map(b=>{
      const e=newElement('text',{__role:b.role,contentBlockId:b.id,text:b.text,hidden:!!b.hidden,x:86,y,w:W-172,
        fontFamily:'Montserrat',fontSize:b.role==='heading'?64:b.role==='sub'?48:40,color:'#2A1F2A',align:'left',lineHeight:1.3});
      Object.assign(e,seedStudioText(e,c,brand),{y});e.h=textLayout(e).height;if(!e.hidden)y+=e.h+28;return e;
    });
    if(slide.fit||options.fit)for(let pass=0;pass<60&&y-28>H-86;pass++){
      let changed=false;y=top;
      for(const e of c.elements){if(e.hidden)continue;const next=Math.max(e.__role==='heading'?40:28,Math.floor(e.fontSize*.95));if(next<e.fontSize)changed=true;e.fontSize=next;e.y=y;e.h=textLayout(e).height;y+=e.h+28;}
      if(!changed)break;
    }
    anchorKitBlocks(c.elements,c,brand);
    c.elements.push(...(slide.assets||[]),...positionStudioSlots([],c,brand));
    if(badge)c.elements.push(badge);
    return finish(c);
  }
  const middle=slide.kind==='content'&&!standard&&(options.slideNumber??((slide.sourceIndex??1)+1))>1,floralBackground=!!look.background&&!standard&&!middle;
  const background=middle&&look.id==='informative'?['#FFF9FC','#FCF8F2','#F5F8F3'][slide.contentTone||0]:look.bg;
  const c={id:slide.id,mobileLayoutId:layout?.id,name:slide.kind==='hook'?'Cover':slide.kind==='cta'?'Closing slide':'Slide',slideKind:slide.kind,standardCta:standard,contentLook:look.id,contentTone:slide.contentTone||0,w:W,h:H,bg:{type:'color',value:background},elements:[]};
  const els=c.elements,m=86,top=Math.max(afterBadge,standard?100:slide.kind==='content'?130:floralBackground?180:Math.max(180,102+(brand.logo?coverLogoPixels(brand):0))),bottom=floralBackground?H*1153/1350-34:H-(standard?380:210);
  if(floralBackground){
    // Fit the complete uploaded artwork, including its footer, in either ratio.
    const width=H*1080/1350;
    els.push(newElement('image',{src:look.background,x:(W-width)/2,y:0,w:width,h:H,locked:true,fromBrand:true,contentDecoration:true}));
  }
  const shape=(type,patch)=>els.push(newElement(type,{...patch,contentDecoration:true}));
  if(standard||(!middle&&look.layout==='frame'))shape('rect',{x:30,y:30,w:W-60,h:H-60,fill:'transparent',stroke:look.accent,strokeWidth:3,radius:0,contentFrame:true});
  if(!standard&&!middle&&look.layout==='editorial')shape('rect',{x:0,y:H-175,w:W,h:175,fill:look.accent,radius:0});
  const blocks=applyBrandSlideFonts({elements:slide.blocks.map(b=>newElement('text',{...SLIDE_TEXT_STYLES[b.role==='heading'?'h1':b.role==='sub'?'h2':'body'],__role:b.role,contentBlockId:b.id,text:b.text,hidden:!!b.hidden,x:m,y:top,w:W-m*2,fontSize:b.role==='heading'?Math.round((slide.kind==='content'?76:124)*(options.headingScale||1)):b.role==='sub'?58:44,
    ...(standard?{fontSize:b.role==='heading'?78:34}:{}),
    fontFamily:!standard&&look.layout==='bold'?'Montserrat':b.role==='body'?'Montserrat':'DM Serif Display',fontWeight:!standard&&look.layout==='bold'&&b.role==='heading'?800:400,
    color:look.ink,align:standard||look.layout==='center'?'center':'left',lineHeight:b.role==='body'?1.4:1.15}))},brand).elements.map(el=>seedStudioText(el,c,brand));
  let photoY=top;
  const measure=()=>{let y=top,placedPhoto=false;for(const e of blocks){if(e.hidden)continue;if(slide.photo&&!placedPhoto&&e.__role!=='heading'){photoY=y;y+=Math.round(H*.22)+30;placedPhoto=true;}e.y=y;e.h=textLayout(e).height;y+=e.h+(e.__role==='heading'?40:26);}if(slide.photo&&!placedPhoto){photoY=y;y+=Math.round(H*.22)+30;}return y-26;};
  let end=measure();
  if(standard||floralBackground||slide.fit||options.fit){for(let pass=0;pass<60&&end>bottom;pass++){let changed=false;for(const e of blocks){const next=Math.max(e.__role==='heading'?40:28,Math.floor(e.fontSize*.95));if(next<e.fontSize){e.fontSize=next;changed=true;}}end=measure();if(!changed)break;}}
  if(!standard&&look.layout==='center'&&!slide.photo&&end<=bottom){const dy=(bottom-end)/2;blocks.forEach(e=>e.y+=dy);}
  anchorKitBlocks(blocks,c,brand);
  els.push(...blocks);
  if(slide.photo)shape('rect',{x:m,y:photoY,w:W-m*2,h:Math.round(H*.22),fill:'#E8D8E3',radius:16});
  els.push(...(slide.assets||[]));
  if(standard)els.push(...ctaEngagementElements(c,look.ink));
  const branding=floralBackground?positionStudioSlots([],c,brand):brandBackgroundElements(standard?'content-closing':middle?'content-footer':cover?'content-cover':'content-closing',c,brand);
  branding.forEach(e=>{if(e.type==='text')e.color=look.ink;});els.push(...branding);
  if(slide.footerLine)els.push(newElement('text',{text:slide.footerLine,__role:'body',contentBlockId:slide.footerId,x:m,y:H-290,w:W-m*2,fontSize:30,fontFamily:'Montserrat',color:look.ink}));
  if(badge)els.push(badge);
  if(layout&&slide.kind==='hook'&&!slide.photo&&!options.layoutId&&!floralBackground&&blocks.length<=2){
    const master=STUDIO_MASTERS.find(m=>m.id===layout.id);
    if(master)return finish(studioMasterCanvas(c,brand,master,{generated:true}));
  }
  return finish(c);
}
function renderExistingContentLayout(canvas,brand,layout,kind,palette){
  const authored=canvas.elements.filter(el=>isContentText(el)&&!el.locked&&!el.qaCoverBadge&&
    !['handle','action'].includes(el.closingPart)&&!['eyebrow','label','handle','instagram','website'].includes(slideTextRole(el,canvas)))
    .sort((a,b)=>a.y-b.y||a.x-b.x);
  const blocks=authored.map(el=>({
    id:el.id,role:slideFontRole(el,canvas)==='subheading'?'sub':slideFontRole(el,canvas)==='heading'?'heading':'body',
    text:el.text,hidden:!!el.hidden,
  }));
  const ratioBrand=canvas.w===1080&&[1080,1350].includes(canvas.h)?brand:{...brand,slideProfiles:{}};
  const rendered=renderContentSlide({id:canvas.id,kind,blocks,look:layout.look,standardCta:canvas.standardCta},
    {size:canvas.w===canvas.h?'post':'portrait',topicId:canvas.topicId},ratioBrand,{layoutId:layout.id,
      fit:true,headingScale:layout.headingScale,palette,qaCoverBadge:canvas.elements.some(el=>el.qaCoverBadge),
    });
  let fitted=resizeSlideToFit(rendered,canvas);
  if(canvas.w!==rendered.w||canvas.h!==rendered.h){
    const type=kitProfile(fitted,brand).type||{};
    fitted.elements=fitted.elements.map(e=>e.contentBlockId?kitText(e,type[slideFontRole(e,fitted)],canvas.w/1080):e);
    anchorKitBlocks(fitted.elements.filter(e=>e.contentBlockId),fitted,brand);
  }
  const text=new Map(fitted.elements.filter(el=>el.contentBlockId).map(el=>[el.contentBlockId,el]));
  const generatedDecor=fitted.elements.filter(el=>el.contentDecoration&&!el.qaCoverBadge);
  const elements=canvas.elements.filter(el=>!el.contentFrame&&
    !(el.contentDecoration&&((el.type==='rect'&&!el.radius)||el.fromBrand)&&!el.quickBrandPlacement&&!el.qaCoverBadge))
    .map(el=>{
      const next=text.get(el.id);
      if(!next&&kind==='hook'&&!el.locked&&slideFontRole(el,canvas)==='eyebrow')return seedStudioText(el,fitted,brand);
      if(!next)return palette?.ink&&el.type==='text'&&!el.locked?{...el,color:palette.ink}:el;
      const {x,y,w,h,fontFamily,fontSize,fontWeight,italic,underline,align,lineHeight,letterSpacing,color}=next;
      return {...el,x,y,w,h,fontFamily,fontSize,fontWeight,italic,underline,align,lineHeight,letterSpacing,color};
    });
  const result={...canvas,slideKind:kind,mobileLayoutId:layout.id,bg:fitted.bg,contentLook:layout.look,occasionLayoutId:null,closingLayoutId:null,
    elements:[...generatedDecor,...elements]};
  return topicSlide(result,kitTopics(brand).find(t=>t.id===canvas.topicId),kind);
}

function contentOverflow(canvas) {
  return canvas.elements.some(e=>isContentText(e)&&!e.hidden&&(e.y+textLayout(e).height>canvas.h-(canvas.contentLook==='blank'?86:180)||e.x<0||e.x+e.w>canvas.w||e.y<0));
}
function contentSplitSlide(slide) {
  if(slide.standardCta)throw new Error('Keep the standard CTA together. Shorten its text or use Fit text.');
  // Split only at an explicit review action, keeping every character in content blocks.
  const blocks=slide.blocks.map(b=>({...b})),bodyIndex=blocks.findIndex(b=>b.role!=='heading'&&b.text.trim());
  const target=bodyIndex<0?0:bodyIndex,b=blocks[target];if(!b||b.text.length<2)throw new Error('Add more text before splitting this slide.');
  const middle=Math.floor(b.text.length/2),spaces=Array.from(b.text.matchAll(/\s+/g)).map(m=>m.index).filter(i=>i>0);
  const cut=spaces.length?spaces.reduce((best,n)=>Math.abs(n-middle)<Math.abs(best-middle)?n:best,spaces[0]):middle;
  const left=blocks.slice(0,target).concat({...b,text:b.text.slice(0,cut)}),right=[{...b,id:uid(),text:b.text.slice(cut)}].concat(blocks.slice(target+1));
  return [{...slide,originalCanvas:null,blocks:left},{id:uid(),kind:slide.kind==='cta'?'cta':'content',look:slide.look,blocks:right,fit:slide.fit}].map((s,i)=>({...s,kind:slide.kind==='cta'&&i===0?'content':s.kind}));
}
function prepareSourceUpdate(draft) {
  const previous=draft.slides.filter(s=>!s.standardCta),coverLook=draft.slides.find(s=>s.kind==='hook')?.look||draft.slides[0]?.look||'gentle';
  if(draft.settings.blank)return [...prepareContentSlides(draft.source,draft.settings).map((slide,i)=>({...slide,look:'blank',fit:true,assets:previous[i]?.assets||[],blankBackground:previous[i]?.blankBackground})),
    ...(draft.settings.format==='post'?[]:draft.slides.filter(s=>s.standardCta).map(s=>({...s,look:'blank',originalCanvas:null})))];
  return prepareContentSlides(draft.source,draft.settings).map((slide,i)=>({...slide,look:slide.kind==='hook'||slide.standardCta?coverLook:'informative',fit:true,assets:slide.standardCta?[]:previous[i]?.assets||[],photo:!slide.standardCta&&!!previous[i]?.photo}));
}
function contentDraftForSource(project,source) {
  const draft={...contentDraftFromProject(project),source};
  return {...draft,sourceReview:{label:'Review updated slides',source,original:canvasSlideText(project.canvases),slides:prepareSourceUpdate(draft)}};
}
function openContentWords(state,dispatch,source) {
  if(state.contentDraft&&(state.contentDraft.source||state.contentDraft.slides?.length)&&!confirm('Keep your current text workspace and open these words as a new draft? The current draft will be saved in My Work.'))return;
  dispatch({type:'start-content-draft',draft:contentDraftNew(source)});
}

function contentMarkedLine(text,start,end,marker) {
  const lineStart=text.slice(0,start).lastIndexOf('\n')+1;
  const line=text.slice(lineStart),indent=line.match(/^[\t ]*/)[0];
  const previous=line.slice(indent.length).match(/^#{1,2}(?:[\t ]+|(?=\n|$))/)?.[0]||'';
  const prefix=indent+marker,removed=indent.length+previous.length;
  const offset=prefix.length-removed;
  return {text:text.slice(0,lineStart)+prefix+line.slice(removed),start:Math.max(lineStart+prefix.length,start+offset),end:Math.max(lineStart+prefix.length,end+offset)};
}
// Slide edits follow the slide ID. Preserve an existing canvas when only words change.
function replaceBlockWords(slide,blocks){
  if(!slide.originalCanvas)return {...slide,blocks};
  const edits=new Map(blocks.map(b=>[b.id,b.text]));
  const elements=slide.originalCanvas.elements.map(el=>{
    const text=edits.get(el.contentBlockId||el.id);
    if(!isContentText(el)||el.qaCoverBadge||el.locked||text===undefined||text===el.text)return el;
    const next={...el,text};
    return {...next,h:textLayout(next).height};
  });
  return {...slide,blocks,keepTypography:true,originalCanvas:{...slide.originalCanvas,elements}};
}

function wordsOnlySlides(draft,review){
  if(!review||review.initial||review.slides.length!==draft.slides.length)return null;
  if(review.settings&&JSON.stringify(review.settings)!==JSON.stringify(draft.settings))return null;
  const result=[];
  for(const [i,slide] of draft.slides.entries()){
    const incoming=review.slides[i];
    if(!!slide.standardCta!==!!incoming.standardCta)return null;
    if(slide.standardCta){result.push(slide);continue;}
    if(slide.blocks.length!==incoming.blocks.length)return null;
    const blocks=[];
    for(const [j,block] of slide.blocks.entries()){
      const next=incoming.blocks[j];
      if(block.role!==next.role)return null;
      if(block.text!==next.text&&blockReadOnly(slide,block))return null;
      blocks.push({...block,text:next.text});
    }
    result.push(replaceBlockWords(slide,blocks));
  }
  return result;
}
function blockReadOnly(slide,block){
  if(block.hidden)return true;
  if(!slide.originalCanvas)return false;
  const matches=slide.originalCanvas.elements.filter(e=>(e.contentBlockId||e.id)===block.id);
  return matches.length!==1||matches[0].locked||matches[0].qaCoverBadge||!isContentText(matches[0]);
}
function newOutlineState(draft,items,index){
  const settings={...draft.settings,split:'markers'};
  const slides=items.map((s,i)=>{
    if(s.standardCta||settings.format==='post')return s;
    const kind=i===0&&settings.cover?'hook':s.kind==='hook'?'content':s.kind;
    return s.kind===kind?s:{...s,kind,originalCanvas:s.originalCanvas?{...s.originalCanvas,slideKind:kind,name:kind==='hook'?'Cover':'Slide'}:null};
  });
  const source=contentSlidesSource(slides,settings);
  return {slides,index:Math.max(0,Math.min(index,slides.length-1)),settings,source,appliedSource:source,sourceSettings:null,sourceEncoding:null,sourceReview:null};
}
function WritingTabs({words,openWords,openSlides,disabled,children}){
  return <nav className="studio-source-tabs" aria-label="Writing workspace">
    <button aria-pressed={words} disabled={disabled} onClick={openWords}>Words</button>
    <button aria-pressed={!words} disabled={disabled} onClick={openSlides}>Slides</button>{children}
  </nav>;
}
function SlideOutline({draft,index,patch,overflow,preview}){
  const {slides,settings}=draft;
  const focus=React.useRef(slides[index]?.id);
  const editing=React.useRef(null);
  React.useLayoutEffect(()=>{
    if(!focus.current)return;
    const node=document.getElementById('outline-'+focus.current);
    node?.scrollIntoView({block:'nearest'});
    focus.current=null;
  },[slides]);
  const update=(items,i,history=true,scroll=true)=>{
    if(scroll)focus.current=items[i]?.id;
    patch(newOutlineState(draft,items,i),history);
  };
  const editable=slides.filter(s=>!s.standardCta).length;
  function insert(i){
    const page={...contentSlideFromChunk('New heading\nBody text'),look:settings.blank?'blank':'informative',fit:true};
    update([...slides.slice(0,i),page,...slides.slice(i)],i);
  }
  function move(i,j){
    const items=slides.slice();
    items.splice(j,0,...items.splice(i,1));
    update(items,j);
  }
  function merge(i){
    const first=slides[i],second=slides[i+1];
    const blocks=[...first.blocks,...second.blocks.map(b=>b.role==='heading'?{...b,role:'sub'}:b)];
    const joined={...first,blocks,assets:[...(first.assets||[]),...(second.assets||[])],fit:true};
    update([...slides.slice(0,i),joined,...slides.slice(i+2)],i);
  }
  function canMerge(i){
    return i>=0&&i+1<editable&&slides.slice(i,i+2).every(s=>!s.originalCanvas&&!s.photo&&!s.assets?.length);
  }
  return <div className="outline-list">
    {slides.map((s,i)=><article id={'outline-'+s.id} key={s.id} className="outline-card" aria-current={i===index}>
      <header><strong>{i+1} · {s.standardCta?'Closing':s.kind==='hook'?'Cover':settings.format==='post'?'Post':'Slide'}</strong>
        <button onClick={()=>preview(i)}>{overflow.includes(i)?'Check fit':'Preview'}</button></header>
      {s.blocks.map((b,j)=><label key={b.id}>{b.role==='heading'?'Heading':b.role==='sub'?'Subheading':'Body'}
        <textarea rows={b.role==='body'?3:2} readOnly={blockReadOnly(s,b)} value={b.text}
          onFocus={()=>{editing.current=null;patch({index:i});}}
          onChange={e=>{const first=editing.current!==b.id;editing.current=b.id;update(slides.map((page,k)=>k!==i?page:replaceBlockWords(s,s.blocks.map((block,n)=>n===j?{...block,text:e.target.value}:block))),i,first,false);}}/>
      </label>)}
      {!s.standardCta&&settings.format!=='post'&&<div className="outline-tools">
        <button onClick={()=>insert(i+1)}>+ Slide</button>
        <button aria-label={'Move slide '+(i+1)+' up'} disabled={!i} onClick={()=>move(i,i-1)}>↑</button>
        <button aria-label={'Move slide '+(i+1)+' down'} disabled={i+1>=editable} onClick={()=>move(i,i+1)}>↓</button>
        {canMerge(i-1)&&<button onClick={()=>merge(i-1)}>Merge above</button>}
        {canMerge(i)&&<button onClick={()=>merge(i)}>Merge below</button>}
        {!s.originalCanvas&&!s.photo&&!s.assets?.length&&(s.blocks.find(b=>b.role!=='heading'&&b.text.trim())||s.blocks[0])?.text.trim().length>1&&<button onClick={()=>{
          const pair=contentSplitSlide(s);
          if(pair[1].blocks[0].role!=='heading')pair[1].blocks[0]={...pair[1].blocks[0],role:'heading'};
          update([...slides.slice(0,i),...pair,...slides.slice(i+1)],i+1);
        }}>Split</button>}
        {editable>1&&<button onClick={()=>{if(confirm('Remove slide '+(i+1)+'? You can undo this.'))update(slides.filter((_,k)=>k!==i),Math.min(i,editable-2));}}>Remove</button>}
      </div>}
    </article>)}
  </div>;
}

function ContentWorkspace({startWithWords=false}) {
  const {state,dispatch}=useStore(),mobile=useIsMobile();
  const draft=state.contentDraft;
  const opening=React.useRef(false),latestDraft=React.useRef(draft);
  React.useLayoutEffect(()=>{latestDraft.current=draft;return()=>{latestDraft.current=null;};},[draft]);
  const [preview,setPreview]=React.useState(false);
  const [showEntry,setShowEntry]=React.useState(startWithWords);
  const [tab,setTab]=React.useState(draft?.slides?.length?'design':'text'),[fonts,setFonts]=React.useState(false),[error,setError]=React.useState(''),[review,setReview]=React.useState(draft?.sourceReview||null),[busy,setBusy]=React.useState(false);
  const undo=React.useRef([]),redo=React.useRef([]),touch=React.useRef(null),stageRef=React.useRef(null);
  const [zoom,setZoom]=React.useState('fit'),[stageSize,setStageSize]=React.useState({w:600,h:500});
  const [typingSource,setTypingSource]=React.useState(false);
  React.useLayoutEffect(()=>{
    const stage=stageRef.current;if(!stage)return;
    const measure=()=>{const w=stage.clientWidth,h=stage.clientHeight;if(w&&h)setStageSize(previous=>previous.w===w&&previous.h===h?previous:{w,h});};
    measure();const observer=new ResizeObserver(measure);observer.observe(stage);return()=>observer.disconnect();
  },[draft?.slides?.length,mobile,tab,showEntry,preview]);
  React.useEffect(()=>{if(zoom==='fit'&&stageRef.current)stageRef.current.scrollTo(0,0);},[zoom]);
  React.useEffect(()=>{if(!draft){let input='';try{input=JSON.parse(studioSession.getItem('wpr-social-create-draft')||'{}').input||'';}catch{}dispatch({type:'set-content-draft',draft:contentDraftNew(input)});}},[]);
  React.useEffect(()=>{if(draft?.slides?.length&&!draft.settings.blank&&draft.settings.format!=='post'&&draft.settings.autoClosing!==false&&!draft.slides.some(s=>s.standardCta))dispatch({type:'set-content-draft',draft:{...draft,slides:contentCarouselSlides(draft.slides,draft.settings)}});},[draft?.id,draft?.slides,draft?.settings]);
  React.useEffect(()=>{let live=true;setFonts(false);loadCarouselFonts(state.brand).then(()=>{if(live)setFonts(true);}).catch(()=>{if(live)setFonts(true);});return()=>{live=false;};},[state.brand.slideFontHeading,state.brand.slideFontSubheading]);
  const patch=(changes,history=false)=>{if(history){undo.current.push(draft);undo.current=undo.current.slice(-40);redo.current=[];}dispatch({type:'set-content-draft',draft:{...draft,...changes,updatedAt:now()}});setError('');};
  const travel=(from,to)=>{const next=from.current.pop();if(next){to.current.push(draft);dispatch({type:'set-content-draft',draft:next});}};
  const canvases=React.useMemo(()=>draft?.slides?renderDraftPages(draft,state.brand):[],[draft?.slides,draft?.settings,draft?.qaCoverBadge,state.brand,fonts]);
  if(!draft)return <p role="status">Opening your text workspace…</p>;
  const index=Math.min(draft.index||0,Math.max(0,draft.slides.length-1)),slide=draft.slides[index],canvas=canvases[index],overflow=canvases.map((c,i)=>contentOverflow(c)?i:-1).filter(i=>i>=0);
  const fitScale=canvas?Math.min((stageSize.w-24)/canvas.w,(stageSize.h-24)/canvas.h):1;
  const previewScale=zoom==='fit'?Math.max(.05,fitScale):zoom;
  const changeZoom=direction=>setZoom(Math.max(.1,Math.min(2,Math.round((previewScale+direction*.1)*100)/100)));
  const single=canvases.length===1;
  const settings=draft.settings;
  const sourceSettings=draft.sourceSettings||settings;
  const sourceChanged=draft.source!==(draft.appliedSource??contentSlidesSource(draft.slides,settings))||JSON.stringify(sourceSettings)!==JSON.stringify(settings);
  const prepare = () => {
    try {
      const input = readWritingSource(draft.source, draft.sourceEncoding, sourceSettings);
      const slides = input.slides || prepareSourceUpdate({ ...draft, source: input.source, settings: input.settings });
      if(!draft.slides.length){
        patch({...input,slides,index:0,sourceEncoding:null,sourceSettings:null,appliedSource:input.source,originalPaste:draft.source},true);
        setShowEntry(false);setTab('design');setPreview(false);
        return;
      }
      setReview({ ...input, slides, original: draft.slides.length ? contentSlidesSource(draft.slides, settings) : draft.source,
        label: draft.slides.length ? 'Review updated slides' : 'Review your slides', initial: !draft.slides.length });
    } catch(e) { setError(e.message); }
  };
  const previewSplit=()=>{try{const next=contentSplitSlide(slide),slides=[...draft.slides.slice(0,index),...next,...draft.slides.slice(index+1)],splitSettings={...settings,split:'markers'};setReview({slides,source:contentSlidesSource(slides,splitSettings),settings:splitSettings,original:draft.source,label:'Review split into two slides'});}catch(e){setError(e.message);}};
  const back=()=>{latestDraft.current=null;if(draft.projectId)dispatch({type:'open-project',id:draft.projectId});else if(draft.returnView==='ready-content')showLibraryPost(dispatch,draft.contentEntryId);else{setShowEntry(true);setTab('text');}};
  const backLabel=draft.projectId?'Back to saved design':draft.returnView==='ready-content'?'Back to selected post':'Back to your words';
  const proceed=async()=>{
    if(opening.current)return;
    latestDraft.current=draft;
    opening.current=true;setBusy(true);
    try{
      await loadCarouselFonts(state.brand);
      if(latestDraft.current!==draft)return;
      const pages=renderDraftPages(draft,state.brand);
      const original=state.projects.find(p=>p.id===draft.projectId);const project={...(original||{}),id:original?.id||uid(),name:draft.name||draft.slides[0]?.blocks[0]?.text?.slice(0,65)||'My design',createdAt:original?.createdAt||now(),updatedAt:now(),canvases:pages,activeCanvasId:pages[index].id,projectType:pages.length===1?'post':'carousel',caption:draft.caption,captionDetached:true,contentWorkspaceSettings:settings,generatedSourceText:draft.appliedSource??draft.source,sourceText:original?.sourceText??draft.originalPaste??draft.source,sourceDraft:draft.source,contentEntryId:draft.contentEntryId||original?.contentEntryId,thumbnail:null};if(!original&&draft.contentEntryId){const sourcePost=state.calendar?.find(p=>p.id===draft.contentEntryId);if(sourcePost)project.librarySnapshot=draft.librarySnapshot??libraryRepurposeSource(sourcePost);}dispatch({type:'finish-content-draft',project});try{studioSession.removeItem('wpr-social-create-draft');}catch{}}catch(e){setError(e.message);}finally{opening.current=false;setBusy(false);}};
  const previewAi=async()=>{
    setBusy(true);setError('');
    try{
      const result=await aiRepurposeAll({brand:state.brand,vocab:state.vocab,input:draft.source,platforms:['instagram-carousel'],counts:{'instagram-carousel':Number(sourceSettings.count)||4},provider:'gemini'});
      const text=result['instagram-carousel'];
      if(!text?.trim())throw new Error('AI returned no words. Your original text is kept.');
      setReview({source:text,settings:sourceSettings,slides:prepareContentSlides(text,sourceSettings).map(s=>({...s,look:'gentle'})),label:'Review AI wording'});
    }catch(e){setError(e.message);}finally{setBusy(false);}
  };
  const preserved=wordsOnlySlides(draft,review);
  const contentReview=review&&<ContentReview preserve={!!preserved} review={review} original={review.original??draft.source} onCancel={()=>{patch({sourceReview:null});setReview(null);}} onApply={keep=>{patch({slides:keep?preserved:review.slides,index:Math.min(index,review.slides.length-1),sourceReview:null,sourceSettings:null,sourceEncoding:null,settings:review.settings||settings,appliedSource:review.source??draft.source,
    ...(review.name ? { name: review.name } : {}), ...(review.caption !== undefined ? { caption: review.caption } : {}),...(review.source?{source:review.source}:{})},true);setReview(null);setShowEntry(false);setPreview(false);setTab('design');}}/>;
  const changeSourceDraft=(changes,history=false)=>{const sourceChanges={...changes};if(sourceChanges.settings){sourceChanges.sourceSettings=sourceChanges.settings;delete sourceChanges.settings;}patch(sourceChanges,history);};
  function openSlides(){
    if(!slide||sourceChanged){prepare();return;}
    setShowEntry(false);setPreview(false);setTab('design');
  }
  if(showEntry||!slide)return <ContentEntryScreen key={draft.id} draft={{...draft,settings:sourceSettings}} hasSlides={!!slide} onContinue={openSlides} onChange={draft.slides.length?changeSourceDraft:patch} onBack={()=>draft.projectId?dispatch({type:'open-project',id:draft.projectId}):draft.returnView==='ready-content'?showLibraryPost(dispatch,draft.contentEntryId):studioBack(dispatch,'words','home')} backLabel={draft.returnView==='ready-content'?'Back to selected post':undefined} onPrepare={openSlides} onAi={previewAi} busy={busy} error={error}>{contentReview}</ContentEntryScreen>;
  if(!preview&&!sourceChanged)return <div className="cw-shell">
    <SimpleStudioStyles/>
    <style>{`
      .outline-list{flex:1;min-height:0;overflow:auto;padding:8px 12px 36px;overscroll-behavior:contain}
      .outline-card{max-width:670px;margin:0 auto 12px;border:1px solid #efdae7;border-radius:16px;padding:12px;background:white}
      .outline-card[aria-current=true]{border-color:#c587ae}
      .outline-card header,.outline-tools,.outline-history{display:flex;align-items:center;gap:6px}
      .outline-card header{justify-content:space-between;color:#672d53}
      .outline-card label{display:block;font-size:12px;color:#805775;margin:5px 0}
      .outline-card textarea{display:block;box-sizing:border-box;width:100%;margin-top:3px;background:#fffafd;border:1px solid #ebdce7;border-radius:9px;padding:8px;font-family:inherit;font-size:16px;line-height:1.35;color:#352432;resize:vertical}
      .outline-tools{overflow-x:auto}
      .outline-tools button,.outline-card header button,.outline-history button{flex-shrink:0;border:none;background:#faebf5;color:#702750;border-radius:10px;min-height:38px;padding:6px 10px;font-size:13px;font-weight:600}
      .outline-tools button:disabled,.outline-history button:disabled{opacity:.4}
      .outline-history{justify-content:center;flex-wrap:wrap;padding:4px;font-size:13px}
    `}</style>
    <StudioSectionHeader className="cw-header" title="Prepare post" icon="text" onBack={back} backLabel={backLabel} actions={<SaveIndicator/>}/>
    <WritingTabs words={false} openWords={()=>setShowEntry(true)} openSlides={()=>{}} disabled={busy}/>
    <div className="outline-history"><button disabled={!undo.current.length} onClick={()=>travel(undo,redo)}>Undo</button>
      <button disabled={!redo.current.length} onClick={()=>travel(redo,undo)}>Redo</button>
      <span>{single?'Single post':canvases.length+' slides'}</span></div>
    <div style={{display:'flex',gap:6,padding:'2px 12px 6px'}}>
      <select aria-label="Topic colours" style={{flex:1,minWidth:0,height:36,borderRadius:10,color:'#672d53'}} value={settings.topicId||''}
        onChange={e=>{const topicId=e.target.value;patch({settings:{...settings,topicId},sourceSettings:{...sourceSettings,topicId}},true);}}>
        <option value="">Topic colours</option>
        {kitTopics(state.brand).map(t=><option key={t.id} value={t.id}>{t.name}</option>)}
      </select>
      {draft.slides.some(s=>!s.originalCanvas&&['hook','post'].includes(s.kind))&&<select aria-label="Cover style" style={{flex:1,minWidth:0,height:36,borderRadius:10,color:'#672d53'}}
        value={settings.coverStyle??(settings.blank?'':state.brand.defaultCover)??''}
        onChange={e=>{const coverStyle=e.target.value;patch({settings:{...settings,coverStyle},sourceSettings:{...sourceSettings,coverStyle}},true);}}>
        <option value="">Custom cover</option>
        {KIT_COVERS.map(t=><option key={t.id} value={t.id}>{t.name}</option>)}
      </select>}
    </div>
    <SlideOutline draft={draft} index={index} patch={patch} overflow={overflow} preview={i=>{patch({index:i});setTab('design');setPreview(true);}}/>
    {error&&<p role="alert">{error}</p>}<SaveErrorBanner/>
    <footer className="cw-footer"><button disabled={busy} onClick={()=>{setTab('design');setPreview(true);}}>Preview{overflow.length?' · Check '+overflow.length:''}</button>
      <button className="cw-primary" disabled={busy} onClick={proceed}>{busy?'Preparing…':'Design my post'}</button></footer>
    {contentReview}
  </div>;
  return <div className={'cw-shell cw-workspace'+(typingSource?' cw-workspace-typing':'')}><SimpleStudioStyles/><StudioSectionHeader className="cw-header" title="Slide preview" subtitle="Wonder Pads · Content Studio" icon="brand_kit" onBack={()=>sourceChanged?back():setPreview(false)} backLabel={sourceChanged?backLabel:"Back to slides"} actions={<SaveIndicator/>}/><nav className="cw-mobile-tabs" aria-label="Text workspace sections">{['text','design'].map(t=><button key={t} aria-pressed={tab===t} onClick={()=>setTab(t)}>{t==='text'?'Words':'Preview'}</button>)}</nav>
    <div className="cw-body"><div className="cw-columns"><div className="cw-source-column" hidden={mobile&&tab!=='text'}><ContentEntryScreen key={draft.id} embedded hasSlides draft={{...draft,settings:sourceSettings}} dirty={sourceChanged} onChange={changeSourceDraft} onPrepare={prepare} onTypingChange={setTypingSource} busy={busy}/></div><main className="cw-design" hidden={mobile&&tab!=='design'}>{canvas?<><div className="cw-preview-tools" aria-label="Preview controls"><div className="cw-history"><button aria-label="Undo" disabled={!undo.current.length} onClick={()=>travel(undo,redo)}><Icon name="undo" size={16}/><span className="cw-tool-label">Undo</span></button><button aria-label="Redo" disabled={!redo.current.length} onClick={()=>travel(redo,undo)}><Icon name="redo" size={16}/><span className="cw-tool-label">Redo</span></button></div>
      <div className="cw-zoom" role="group" aria-label="Preview zoom"><button aria-pressed={zoom==='fit'} onClick={()=>setZoom('fit')}>Fit</button><button aria-label="Preview at 100 percent" aria-pressed={zoom===1} onClick={()=>setZoom(1)}>100%</button><button aria-label="Zoom out" disabled={previewScale<=.1} onClick={()=>changeZoom(-1)}>−</button><output className="cw-zoom-value" aria-label="Preview zoom level">{Math.round(previewScale*100)}%</output><button aria-label="Zoom in" disabled={previewScale>=2} onClick={()=>changeZoom(1)}>+</button></div></div>
      <div className="cw-preview-heading"><span>{single?'Single post':`Slide ${index+1} of ${canvases.length} · ${slide.kind==='hook'?'Cover':slide.kind==='cta'?'Closing':'Content'}`}</span></div>
      {overflow.includes(index)&&<div className="cw-warning" role="status">Text needs more room. All words are kept.<div><button onClick={()=>patch({slides:draft.slides.map((s,i)=>i===index?{...s,originalCanvas:null,fit:true}:s)},true)}>Fit text</button><button onClick={()=>patch({slides:draft.slides.map((s,i)=>i===index?{...s,originalCanvas:null,look:'informative',fit:true}:s)},true)}>Roomier layout</button><button onClick={previewSplit}>Preview split</button></div></div>}
      <div className="cw-preview-stage" ref={stageRef} data-zoomed={zoom!=='fit'}><div className="cw-preview-surface"><div className="cw-large-preview" style={{width:canvas.w*previewScale,height:canvas.h*previewScale,touchAction:zoom==='fit'?'pan-y':'pan-x pan-y'}} onTouchStart={e=>{touch.current=zoom==='fit'?{x:e.touches[0].clientX,y:e.touches[0].clientY}:null;}} onTouchEnd={e=>{if(touch.current===null)return;const dx=e.changedTouches[0].clientX-touch.current.x,dy=e.changedTouches[0].clientY-touch.current.y;touch.current=null;if(Math.abs(dx)>45&&Math.abs(dx)>Math.abs(dy)*1.4)patch({index:Math.max(0,Math.min(canvases.length-1,index+(dx<0?1:-1)))});}} onTouchCancel={()=>{touch.current=null;}}><MiniPreview canvas={canvas} fluid/></div></div></div>
      <section className="cw-template-browser" aria-label="Slide previews">{!single&&<nav className="cw-thumbnails" aria-label="Carousel slides"><button className="cw-slide-arrow" aria-label="Previous slide" disabled={!index} onClick={()=>patch({index:index-1})}>‹</button>{canvases.map((c,i)=><button key={c.id} aria-label={`Slide ${i+1}${overflow.includes(i)?' needs fitting':''}`} aria-pressed={i===index} onClick={()=>patch({index:i})}><MiniPreview canvas={c} maxW={34} maxH={38}/><span>{i+1}{overflow.includes(i)?' ⚠':''}</span></button>)}<button className="cw-slide-arrow" aria-label="Next slide" disabled={index===canvases.length-1} onClick={()=>patch({index:index+1})}>›</button></nav>}
      </section>
    </>:<div className="cw-empty"><h2>Your words, your look.</h2><p>Prepare your slides to review the wording and slide breaks.</p>{mobile&&<button onClick={()=>setTab('text')}>Enter your text</button>}</div>}</main></div></div>
    {error&&<p className="cw-error" role="alert">{error}</p>}<SaveErrorBanner/><footer className={"cw-footer"+(sourceChanged?" cw-footer-pending":"")}><span>{canvases.length?`${single?'Single post':canvases.length+' slides'}${overflow.length?` · check ${overflow.length} for overflow`:''}`:'Start with your words'}</span>{sourceChanged?<div className="cw-update-choice"><p role="status">Text changes saved. Update slides to apply.</p><div className="cw-choice-actions" role="group" aria-label="Apply source changes"><button disabled={busy||!canvas} onClick={proceed} title="Continue with the current slides. Your text draft stays saved.">Keep current</button><button className="cw-primary" disabled={busy||!draft.source.trim()} onClick={()=>{document.activeElement?.blur();prepare();}}>Update slides</button></div></div>:<button className="cw-primary" disabled={busy||!canvas} onClick={proceed}>{busy?'Preparing…':'Design my post'}</button>}</footer>
    {contentReview}
  </div>;
}
function ContentEntryScreen({backLabel,draft,hasSlides=false,embedded=false,dirty=false,onChange,onBack,onPrepare,onAi,onContinue,onTypingChange,busy,error,children}) {
  const {dispatch,state}=useStore();
  function keepWriting(repurpose){
    const id=draft.contentEntryId||'writing-'+draft.id;
    const existing=state.calendar?.find(p=>p.id===id);
    if(!existing){
      dispatch({type:'add-content-batch',entries:[{id,uploadKey:id,ts:now(),title:repurposeIdeaTitle(source),packId:'user-uploads',librarySection:'uploads',format:'Draft',layout:'source-draft',sourceText:source,caption:draft.caption||'',status:'queued'}]});
      onChange({contentEntryId:id,returnView:'ready-content',librarySnapshot:source.trim()});
    }
    if(existing?.layout==='source-draft'&&existing.sourceText!==source&&existing.id==='writing-'+draft.id){
      dispatch({type:'update-content-entry',id,patch:{sourceText:source,caption:draft.caption||''}});
      onChange({librarySnapshot:source.trim()});
    }
    if(repurpose)showRepurpose(dispatch,{input:source,postId:id,returnTo:{postId:id}});
    else showLibraryPost(dispatch,id);
  }
  const field=React.useRef(null),selection=React.useRef({start:0,end:0}),pendingSelection=React.useRef(null),shell=React.useRef(null);
  const [focused,setFocused]=React.useState(false),[options,setOptions]=React.useState(false),[cleared,setCleared]=React.useState(null),[help,setHelp]=React.useState(false);
  const [shortViewport,setShortViewport]=React.useState(false);
  const [blank, setBlank] = React.useState(false), [uploadError, setUploadError] = React.useState('');
  const uploadVersion = React.useRef(0);
  React.useEffect(() => () => { uploadVersion.current++; }, []);
  async function uploadFile(event) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    const request = ++uploadVersion.current;
    try {
      if (!/\.(txt|json)$/i.test(file.name)) throw Error('Choose a .txt or .json file.');
      if (file.size > 2 * 1024 * 1024) throw Error('Choose a file smaller than 2 MB.');
      const content = (await file.text()).replace(/^\uFEFF/, '');
      if (request !== uploadVersion.current) return;
      setUploadError('');
      setCleared(null);
      onChange({ source: content, sourceEncoding: /\.json$/i.test(file.name) ? 'json' : 'text' });
    } catch (err) {
      if (request === uploadVersion.current) setUploadError(err.message);
    }
  }
  const source=draft.source,settings=draft.settings;
  const jsonInput = isWritingJson(source,draft.sourceEncoding);
  React.useLayoutEffect(()=>{
    const node=shell.current;if(!node)return;
    const measure=()=>setShortViewport((window.innerWidth<640||window.matchMedia('(pointer:coarse)').matches)&&(window.visualViewport?.height||window.innerHeight)<560);
    measure();const observer=new ResizeObserver(measure);observer.observe(node);window.visualViewport?.addEventListener('resize',measure);window.addEventListener('resize',measure);
    return()=>{observer.disconnect();window.visualViewport?.removeEventListener('resize',measure);window.removeEventListener('resize',measure);};
  },[]);
  React.useLayoutEffect(()=>{onTypingChange?.(focused&&shortViewport);return()=>onTypingChange?.(false);},[focused,shortViewport,onTypingChange]);
  React.useLayoutEffect(()=>{
    const range=pendingSelection.current;
    if(!range||!field.current)return;
    pendingSelection.current=null;field.current.focus();field.current.setSelectionRange(range.start,range.end);
    if(range.scrollTop!==undefined)field.current.scrollTop=range.scrollTop;
  });
  const words=source.trim()?source.trim().split(/\s+/).length:0;
  const splitLabel=hasSlideMarks(source)?'My breaks':settings.split==='balanced'?`${settings.count} + closing`:settings.split==='paragraphs'?'Paragraphs':'My breaks';
  const changeSource=text=>{uploadVersion.current++;setCleared(null);setUploadError('');onChange({source:text,sourceEncoding:null});};
  const rememberSelection=()=>{if(field.current)selection.current={start:field.current.selectionStart,end:field.current.selectionEnd};};




  const mark=marker=>{
    const next=contentMarkedLine(source,selection.current.start,selection.current.end,marker);
    selection.current={start:next.start,end:next.end};pendingSelection.current=selection.current;changeSource(next.text);
  };
  const clear=()=>{uploadVersion.current++;setCleared({source,sourceEncoding:draft.sourceEncoding,...selection.current,scrollTop:field.current?.scrollTop||0});onChange({source:'',sourceEncoding:null});selection.current={start:0,end:0};};
  const restore=()=>{const saved=cleared;selection.current={start:saved.start,end:saved.end};pendingSelection.current={...selection.current,scrollTop:saved.scrollTop};onChange({source:saved.source,sourceEncoding:saved.sourceEncoding});setCleared(null);};
  return <div ref={shell} className={(embedded?'cw-source-panel':'cw-shell')+' cw-entry-shell'+(focused&&shortViewport?' cw-entry-typing':'')}>{!embedded&&<SimpleStudioStyles/>}
    {!embedded&&<StudioSectionHeader className="cw-header" title="Your words" icon="text" onBack={onBack} backLabel={backLabel||studioBackLabel('words','home')} disabled={busy} actions={<SaveIndicator/>}/>}
    {!embedded&&<WritingTabs words openWords={()=>{}} openSlides={onContinue} disabled={busy||!source.trim()}>
      <button disabled={busy} onClick={()=>{studioSession.removeItem('wpr-ready-selected');studioOpen(dispatch,'ready-content','words');}}>Library</button>
    </WritingTabs>}




    <main className="cw-entry-main"><div className="cw-entry-paper">
      {embedded && <h2 className="cw-source-title">Your words</h2>}
      {!embedded&&<div className="studio-write-actions">
      <button disabled={busy||jsonInput||!source.trim()} onClick={()=>keepWriting(false)}>Save later</button>
      <button disabled={busy||jsonInput||!source.trim()} onClick={()=>keepWriting(true)}>Repurpose</button>
        <label className="studio-upload-source">Upload<input type="file" accept=".txt,.json,text/plain,application/json"
          aria-label="Upload text or JSON file" disabled={busy} onChange={uploadFile}/></label>
        <button disabled={busy} onClick={()=>setBlank(true)}>Start blank</button>
      </div>}
      {uploadError && <p className="cw-error" role="alert">{uploadError}</p>}
      {blank && <StartBlankDialog onClose={()=>setBlank(false)} />}

      <div className="cw-entry-writing">
        {!jsonInput && <div className="cw-entry-markers" role="toolbar" aria-label="Mark slides"><button onMouseDown={e=>e.preventDefault()} onClick={()=>mark('# ')} disabled={busy}>+ Slide</button><button onMouseDown={e=>e.preventDefault()} onClick={()=>mark('## ')} disabled={busy}>+ Subheading</button><button className="cw-entry-help" aria-label="Help with slide markers" aria-expanded={help} onClick={()=>setHelp(!help)}>?</button><button className="cw-entry-keyboard-done" onClick={()=>field.current?.blur()}>Done</button></div>}
        {help&&!jsonInput&&<p className="cw-entry-marker-help">Tap a line, then + Slide to add # or + Subheading to add ##. Blank lines stay inside the slide.</p>}
        <div className="cw-entry-field"><label className="cw-entry-sr" htmlFor="cw-source">Your source text</label><textarea ref={field} id="cw-source" className="cw-source" value={source} readOnly={busy} onSelect={rememberSelection} onChange={e=>{selection.current={start:e.target.selectionStart,end:e.target.selectionEnd};changeSource(e.target.value);}} onFocus={()=>setFocused(true)} onBlur={()=>{rememberSelection();setFocused(false);}} placeholder="Type or paste text or JSON here…"/>

        </div>
      </div>
      <div className="cw-entry-wordbar"><span>{words} words · {source.length} characters</span><div>{cleared&&<button className="cw-entry-link" onClick={restore}>Undo clear</button>}<button className="cw-entry-link" disabled={!source||busy} onClick={clear}>Clear</button></div></div>
      {cleared&&<p className="cw-entry-clear-notice" role="status">Text cleared. Your post options are kept.</p>}
    </div></main>
    {!embedded&&<>{error&&<p className="cw-error" role="alert">{error}</p>}<SaveErrorBanner/></>}
    {embedded?<footer className="cw-entry-footer cw-source-footer"><div className="cw-source-controls">{settings.format!=='post'&&settings.split!=='markers'&&!hasSlideMarks(source)&&<button className="cw-entry-link" onClick={()=>setOptions('split')}>Slide breaks: {settings.split==='balanced'?'Balanced':'Paragraphs'} · Change</button>}<button className="cw-entry-link" onClick={()=>setOptions('caption')}>Caption</button></div></footer>:<footer className="cw-entry-footer"><div className="cw-entry-footer-inner"><button className="cw-entry-options" aria-haspopup="dialog" aria-expanded={!!options} onClick={()=>setOptions('post')} disabled={busy}><Icon name="menu" size={16}/><span>{settings.format==='post'?'Single post':'Carousel'} · {settings.size==='post'?'1:1':'4:5'}{settings.format!=='post'&&` · ${splitLabel}`}</span><span aria-hidden="true">⌄</span></button>
      <div className="cw-entry-actions"><button disabled={busy||!source.trim()} onClick={onPrepare}>{hasSlides?'View slides':settings.format==='post'?'Prepare post':'Prepare slides'} <span aria-hidden="true">→</span></button><button className="cw-primary" disabled={busy||!source.trim()||jsonInput} onClick={onAi}><Icon name="sparkles" size={16}/>{busy?'Preparing…':'Improve with AI'}</button></div>
    </div></footer>}
    {options&&(embedded?<ContentSourceOptions mode={options} settings={settings} caption={draft.caption} onClose={()=>setOptions(false)} onApply={changes=>{onChange(changes,true);setOptions(false);}}/>:<ContentEntryOptions settings={settings} caption={draft.caption} source={source} onClose={()=>setOptions(false)} onApply={(next,caption)=>{
        if(!draft.projectId&&!draft.contentEntryId){
          const {size,format,split,count,cover}=next;
          try{localStorage.setItem('wpr-writing-options',JSON.stringify({size,format,split,count,cover}));}catch{}
        }
        onChange({settings:next,caption},true);setOptions(false);}}/>)}{children}
  </div>;
}
function ContentSourceOptions({mode,settings,caption,onClose,onApply}) {
  const ref=React.useRef(null),[split,setSplit]=React.useState(settings.split),[count,setCount]=React.useState(settings.count),[text,setText]=React.useState(caption||'');
  React.useEffect(()=>{ref.current.showModal();},[]);
  return <dialog ref={ref} className="cw-entry-dialog" aria-labelledby="cw-source-options-title" onCancel={e=>{e.preventDefault();onClose();}}><form onSubmit={e=>{e.preventDefault();onApply(mode==='caption'?{caption:text}:{settings:{...settings,split,count}});}}><header><h2 id="cw-source-options-title">{mode==='caption'?'Caption':'Slide breaks'}</h2><button type="button" aria-label="Cancel changes" onClick={onClose}>×</button></header><div className="cw-entry-dialog-content">{mode==='caption'?<><label htmlFor="cw-source-caption">Caption</label><textarea id="cw-source-caption" value={text} onChange={e=>setText(e.target.value)}/></>:<><label htmlFor="cw-source-split">Split by</label><select id="cw-source-split" value={split} onChange={e=>setSplit(e.target.value)}><option value="markers">My slide markers (#)</option><option value="paragraphs">Paragraphs</option><option value="balanced">Balanced length</option></select>{split==='balanced'&&<><label htmlFor="cw-source-count">Source slides</label><input id="cw-source-count" type="number" min="2" max="30" value={count} onChange={e=>setCount(Math.min(30,Math.max(2,Number(e.target.value)||2)))}/></>}<p>Your current slides stay unchanged until you update, review and apply.</p></>}</div><footer><button type="button" onClick={onClose}>Cancel</button><button className="cw-primary" type="submit">Save changes</button></footer></form></dialog>;
}
function StartBlankDialog({ onClose }) {
  const { dispatch } = useStore();
  const dialog = React.useRef(null);
  React.useEffect(() => { dialog.current.showModal(); }, []);
  return <dialog className="cw-entry-dialog" ref={dialog} aria-labelledby="studio-blank-title"
    onCancel={event => { event.preventDefault(); onClose(); }}>
    <header><h2 id="studio-blank-title">Start blank</h2><button type="button" aria-label="Close" onClick={onClose}>×</button></header>
    <div className="cw-entry-dialog-content studio-blank-choices">
      {SIZE_PRESETS.filter(size => ['ig-post','ig-portrait','ig-reel-cover'].includes(size.id)).map(size =>
        <button type="button" className="btn btn-tonal" key={size.id} onClick={() => {
          const project = newProject('Blank design', size);
          dispatch({ type: 'create-project', project });
          onClose();
        }}>{size.name} · {size.w} × {size.h}</button>)}
    </div>
  </dialog>;
}

function ContentEntryOptions({settings,caption,source,onClose,onApply}) {
  const ref=React.useRef(null),[next,setNext]=React.useState({...settings}),[nextCaption,setNextCaption]=React.useState(caption);
  React.useEffect(()=>{ref.current.showModal();},[]);
  const set=(key,value)=>setNext(previous=>({...previous,[key]:value}));
  let count=1;
  if(source.trim()&&next.format!=='post'){
    if(hasSlideMarks(source))count=markedChunks(source).length;
    else if(next.split==='paragraphs')count=source.trim().split(/\n\s*\n/).filter(s=>s.trim()).length;
    else if(next.split==='balanced')count=Number(next.count)||4;
  }
  const summary=next.format==='post'?'One single post.':source.trim()?`${count} source slide${count===1?'':'s'} + closing = ${count+1} total.`:'Your slide count will appear after you add your words.';
  return <dialog ref={ref} className="cw-entry-dialog" aria-labelledby="cw-entry-options-title" onCancel={e=>{e.preventDefault();onClose();}} onClick={e=>{if(e.target!==e.currentTarget)return;const box=e.currentTarget.getBoundingClientRect();if(e.clientX<box.left||e.clientX>box.right||e.clientY<box.top||e.clientY>box.bottom)onClose();}}>
    <form onSubmit={e=>{e.preventDefault();onApply(next,nextCaption);}}><header><h2 id="cw-entry-options-title">Post options</h2><button type="button" aria-label="Cancel options" onClick={onClose}>×</button></header>
      <div className="cw-entry-dialog-content"><fieldset><legend>Make a</legend><div className="cw-entry-choices">{[['carousel','Carousel','copy'],['post','Single post','templates']].map(([id,label,icon])=><button type="button" key={id} aria-pressed={next.format===id} onClick={()=>set('format',id)}><Icon name={icon} size={18}/>{label}</button>)}</div></fieldset>
      <fieldset><legend>Ratio</legend><div className="cw-entry-choices">{[['portrait','Portrait · 4:5'],['post','Square · 1:1']].map(([id,label])=><button type="button" key={id} aria-pressed={next.size===id} onClick={()=>set('size',id)}><span className={'cw-entry-ratio '+id} aria-hidden="true"/>{label}</button>)}</div></fieldset>
      <ContentSplitOptions settings={next} source={source} showFormat={false} onChange={set}/><p className="cw-entry-total" role="status">{summary}</p>
      <details><summary>Caption</summary><label htmlFor="cw-entry-caption">Caption</label><textarea id="cw-entry-caption" value={nextCaption} onChange={e=>setNextCaption(e.target.value)}/></details></div>
      <footer><button type="button" onClick={onClose}>Cancel</button><button className="cw-primary" type="submit">Apply options</button></footer>
    </form>
  </dialog>;
}
function ContentSplitOptions({settings,source,onChange,showFormat=true}) {
  const id=React.useId();
  return <div className="cw-split-options">
    {showFormat&&<><label htmlFor={id+'-format'}>Make a</label><select id={id+'-format'} value={settings.format} onChange={e=>onChange('format',e.target.value)}><option value="carousel">Carousel</option><option value="post">Single post</option></select></>}
    {settings.format!=='post'&&<>
      <label htmlFor={id+'-split'}>Split by</label><select id={id+'-split'} value={settings.split} onChange={e=>onChange('split',e.target.value)}><option value="markers">My slide markers (#)</option><option value="paragraphs">Paragraphs</option><option value="balanced">Balanced length</option></select>
      <label htmlFor={id+'-count'}>Source slides</label><input id={id+'-count'} type="number" min="2" max="30" value={settings.count} disabled={hasSlideMarks(source)||settings.split!=='balanced'} onChange={e=>onChange('count',Math.min(30,Math.max(2,Number(e.target.value)||2)))}/>
      <p>{hasSlideMarks(source)?'Your # markers set the source slide count. ## stays inside its slide.':'Count applies to balanced splitting; paragraphs and markers keep your own breaks.'} A standard CTA is added after your words and matches the cover colours.</p>
      <label className="cw-check"><input type="checkbox" checked={settings.cover} onChange={e=>onChange('cover',e.target.checked)}/>First slide is a cover</label>
    </>}
  </div>;
}
function ContentReview({review,original,onCancel,onApply,preserve}) {
  const ref=React.useRef(null);React.useEffect(()=>{ref.current.showModal();ref.current.querySelector('h2')?.focus();},[]);
  return <dialog className="cw-review" ref={ref} onCancel={onCancel} aria-labelledby="cw-review-title">
    <header className="cw-review-header"><h2 id="cw-review-title" tabIndex={-1}>{review.label}</h2><p>{review.slides.length} slides. Check the wording and breaks before applying.</p></header>
    <div className="cw-review-body">{review.source&&<details><summary>Original wording</summary><pre>{original}</pre></details>}{review.slides.map((s,i)=><section key={s.id}><strong>Slide {i+1}{s.standardCta?' · Closing':''}</strong>{s.blocks.map(b=><p key={b.id} style={{whiteSpace:'pre-wrap'}}>{b.text}</p>)}</section>)}</div>
    {!review.initial&&<p style={{fontSize:13,margin:'6px 16px'}}>{preserve?'Update words only keeps your layout. Rebuilding may move artwork.':'Rebuilding may change layouts and move artwork. Check each slide before designing.'}</p>}
    <footer className="cw-review-footer cw-choice-actions" style={{flexWrap:'wrap'}}><button onClick={onCancel}>{review.initial?'Back to writing':'Keep current'}</button><button className={preserve?'':'cw-primary'} onClick={()=>onApply(false)}>{review.initial?'Use these slides':'Rebuild slides'}</button>{preserve&&<button className="cw-primary" onClick={()=>onApply(true)}>Update words only</button>}</footer>
  </dialog>;
}

function ProjectSourceEditor({project,caption}) {
  const {state,dispatch,retrySave}=useStore();
  const [notice,setNotice]=React.useState(''),[saveRequested,setSaveRequested]=React.useState(false);
  const source=project.sourceDraft??project.sourceText??'';
  React.useEffect(()=>{
    if(!saveRequested)return;
    if(state.saveStatus==='saved'){setNotice('Source draft saved. Use Preview updated slides to change your slides.');setSaveRequested(false);}
    if(state.saveStatus==='error'){setNotice('The source draft could not be saved. Your text is still here; try saving again.');setSaveRequested(false);}
  },[saveRequested,state.saveStatus]);
  const preview=()=>{try{document.activeElement?.blur?.();const draft=contentDraftForSource({...project,caption},source);dispatch({type:'start-content-draft',draft});}catch(e){setNotice(e.message||'Could not prepare the source text.');}};
  return <section className="posting-tools source-editor" style={{margin:'0 auto'}}><h2>Edit source text</h2><p>Your source draft saves automatically. To update the slides, preview the changes, apply them, then continue editing.</p>
    <label>Source text<textarea aria-label="Source text" value={source} onChange={e=>{dispatch({type:'update-project',id:project.id,patch:{sourceDraft:e.target.value}});setNotice('');}} style={{minHeight:280}}/></label>
    <p># starts a slide. ## keeps a subheading inside that slide. Your current design is kept while you review.</p>
    <div className="ready-actions"><button className="simple-action" disabled={!source.trim()} onClick={preview}>Preview updated slides</button><button className="simple-action simple-secondary" disabled={saveRequested&&state.saveStatus==='saving'} onClick={()=>{setSaveRequested(true);retrySave();}}>{saveRequested&&state.saveStatus==='saving'?'Saving draft…':'Save source draft'}</button></div>
    {notice&&<p role="status" aria-live="polite">{notice}</p>}
    <details><summary>All current slide text</summary><textarea aria-label="Current slide text" readOnly value={canvasSlideText(project.canvases.map(c=>({...c,elements:c.elements.map(e=>({...e,hidden:false}))})))}/></details>
    {typeof project.sourceText==='string'&&<details><summary>Original paste</summary><textarea aria-label="Original paste" value={project.sourceText} readOnly/><button className="simple-action simple-secondary" onClick={()=>{dispatch({type:'update-project',id:project.id,patch:{sourceDraft:project.sourceText}});setNotice('Original paste restored to the draft. Preview it before changing your slides.');}}>Restore to source draft</button></details>}
  </section>;
}
function SavedWritingGallery() {
  const {state,dispatch}=useStore();const [search,setSearch]=React.useState('');
  const entries=[...(state.savedRepurpose||[]),...(state.savedLaunches||[])].sort((a,b)=>(b.ts||0)-(a.ts||0));
  const writing=entries.flatMap(entry=>{const preferred=entry.outputs?.['instagram-carousel']||entry.outputs?.carousel||entry.sourceText;const text=Array.isArray(preferred)?preferred.join('\n\n'):preferred;return text?[{id:entry.id,text,title:text.split('\n')[0].replace(/^#+\s*/,''),ts:entry.ts}]:[];}).filter(e=>(e.title+' '+e.text).toLowerCase().includes(search.toLowerCase()));
  return <><label className="studio-work-search">Find writing<input type="search" value={search} onChange={e=>setSearch(e.target.value)}/></label><div className="simple-grid">{writing.map(e=><div className="simple-card" key={e.id}><h3>{e.title.slice(0,90)}</h3><p className="cw-writing-excerpt">{e.text}</p><button className="simple-action" onClick={()=>openContentWords(state,dispatch,e.text)}>Use these words</button></div>)}</div>{!writing.length&&<p>No saved writing matches here.</p>}<button className="simple-action simple-secondary" onClick={()=>studioOpen(dispatch,'history','work')}>Open all saved writing and versions</button></>;
}
Object.assign(window,{freshWritingDraft,CONTENT_LOOKS,contentLook,contentDraftNew,contentDraftFromPost,contentDraftFromProject,renderContentSlide,contentOverflow,prepareContentSlides,prepareSourceUpdate,contentDraftForSource,contentSplitSlide,ContentWorkspace,ProjectSourceEditor,SavedWritingGallery});

