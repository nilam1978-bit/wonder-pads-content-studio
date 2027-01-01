// Closing layouts use the same elements, text measurement and preview renderer as the editor.
const CLOSING_LAYOUTS = [
  { id: 'save', name: 'Save for later', title: 'Save this\nfor later', body: 'Keep this handy for your next cycle.', bg: '#F8E9F4' },
  { id: 'question', name: 'What do you think?', title: 'What do you think?', body: 'I’d love to hear what works for you.', bg: '#E6EDDF' },
  { id: 'helpful', name: 'Found this helpful?', title: 'Found this\nhelpful?', body: 'Follow for more cloth pad tips from my sewing table.', bg: '#DCE5EF' },
  { id: 'engage', name: 'Enjoying my content?', title: 'Enjoying my\ncontent?', body: 'A little support goes a long way.', bg: '#FCF8FC' },
  { id: 'photo', name: 'Photo closing', title: 'Thanks for being here', body: 'Handmade with care in Singapore.', bg: '#E8D8E3' },
];
const CLOSING_LOGO_PALETTE = {
  paper: '#FFFDFD', ink: '#24253B', berry: '#A93674', ring: '#E7B8DB',
  pink: '#F3B9DA', blue: '#C7D4E0', green: '#CCDCCC', lilac: '#DED1E7',
};

const CLOSING_SOCIAL_ICONS = [
  { name: 'heart', label: 'Like' },
  { name: 'send', label: 'Share' },
  { name: 'chat', label: 'Comment' },
  { name: 'bookmark', label: 'Save' },
];

function closingLayoutCanvas(canvas, brand, layout, {keepWords=false} = {}) {
  const cream = '#FFF9F3', plum = '#592F50', blush = '#F1CFEA', sage = '#DAE6D6';
  const { paper, ink, berry, ring, pink, blue, green, lilac } = CLOSING_LOGO_PALETTE;
  const logoPalette = ['save', 'helpful', 'engage'].includes(layout.id);
  const textColor = logoPalette ? ink : plum;
  const w = 1080, h = 1350;
  const photoLayout = layout.id === 'photo';
  const old = canvas.elements;
  const authoredText = old.filter(el => el.type === 'text' && !el.qaCoverBadge && !el.locked && !el.fromBrand &&
    !el.brandSlot && !el.engagementAction && !el.endpointDecoration &&
    !['handle', 'action'].includes(el.closingPart) &&
    !['swipe', 'number', 'counter', 'engagementLabel'].includes(el.__role) &&
    (keepWords || el.text !== el.closingSample));
  const heading = authoredText.find(el => el.__role === 'heading') || authoredText.find(el => !el.hidden);
  const body = authoredText.filter(el => el !== heading);
  const oldHandle = old.find(el => el.closingPart === 'handle' || el.brandSlot === 'instagram');
  const handle = oldHandle?.text ?? brand.handles?.find(entry => entry.platform === 'instagram')?.value ?? '@ecoclothpad';
  const priorFrame = old.find(el => el.closingPart === 'photo' && !el.locked && !el.hidden);
  const slidePhoto = old.find(el => ['image', 'frame'].includes(el.type) && el.src && !el.hidden &&
    !el.locked && !el.fromBrand && !el.stickerId && !el.ctaGroup && el.closingPart !== 'portrait' && !isBrandLogo(el));
  const photo = priorFrame?.src ? priorFrame : slidePhoto || priorFrame;
  const assets = old.filter(el => el.qaCoverBadge || (!authoredText.includes(el) && !(photoLayout && el === photo) &&
    (el.locked && !el.fromBrand || !el.fromBrand && !el.contentDecoration && !el.endpointDecoration &&
      !el.ctaGroup && !el.engagementAction && !['swipe', 'number', 'counter', 'engagementLabel'].includes(el.__role) &&
      (!el.closingPart || el.closingPart === 'photo' && el.src))));

  const elements = [];
  const add = (type, patch) => elements.push(newElement(type, { closingPart: 'decoration', ...patch }));
  const rect = (x, y, width, height, fill, radius = 36, extra = {}) =>
    add('rect', { x, y, w: width, h: height, fill, radius, ...extra });
  const icon = (name, x, y, size, color = textColor, extra = {}) =>
    add('icon', { name, x, y, w: size, h: size, color, strokeWidth: 1.6, ...extra });
  const text = (value, x, y, width, fontSize, extra = {}) =>
    add('text', { text: value, x, y, w: width, fontSize, color: textColor, fontFamily: brand.fontBody || 'Montserrat', ...extra });

  let wordsTop = 320, wordsBottom = 660, wordsWidth = 800, wordsAlign = 'center';
  let handleX = 190, handleY = 1150;
  if (photoLayout) {
    rect(110, 405, 860, 490, cream, 58, { opacity: .94 });
    wordsTop = 476;
    wordsBottom = 754;
    wordsWidth = 710;
  } else if (!logoPalette) {
    rect(72, 72, 936, 1206, cream, 64);
  }

  switch (layout.id) {
    case 'save':
      icon('closing_blob', 0, 0, 390, '#DCE8DE');
      icon('closing_blob', 657, 927, 423, pink, { rot: 180 });
      rect(68, 102, 944, 1145, paper, 100);
      rect(102, 133, 876, 1083, 'transparent', 75, { stroke: '#CE97BB', strokeWidth: 3, dashedStroke: true });
      add('circle', { x: 444, y: 192, w: 192, h: 192, fill: '#F6CEE6' });
      icon('bookmark', 492, 240, 96, berry);
      rect(258, 922, 564, 110, berry, 55);
      icon('bookmark', 311, 957, 40, paper);
      wordsTop = 408;
      wordsBottom = 858;
      break;
    case 'question':
      rect(330, 175, 420, 92, sage, 46);
      icon('chat', 510, 190, 60);
      rect(203, 803, 674, 128, sage, 34);
      icon('chat', 253, 847, 42);
      break;
    case 'helpful': {
      icon('closing_blob', 0, 0, 370, '#EEE0EF');
      icon('closing_blob', 750, 1020, 330, green, { rot: 180 });
      icon('closing_arch', 50, 130, 980, paper);
      icon('closing_arch_stitch', 50, 130, 980, '#CE97BB', { strokeWidth: .07 });
      icon('closing_sprig', 783, 768, 125, '#72967F', { strokeWidth: .7 });
      add('circle', { x: 354, y: 648, w: 372, h: 372, fill: ring });
      add('circle', { x: 363, y: 657, w: 354, h: 354, fill: paper });
      const portrait = old.find(el => el.closingPart === 'portrait' && !el.locked);
      add('frame', {
        ...(portrait ? { id: portrait.id, src: portrait.src, crop: portrait.crop, filter: portrait.filter } : { src: brand.logo || '' }),
        x: 375, y: 669, w: 330, h: 330, shape: 'circle', bg: '#F3E6F1', closingPart: 'portrait',
      });
      wordsTop = 250;
      wordsBottom = 633;
      wordsWidth = 720;
      handleY = 1035;
      break;
    }
    case 'engage':
      icon('closing_blob', 680, 0, 400, '#E0E9EF', { flipX: true });
      icon('closing_blob', 0, 870, 480, '#F2D4E8', { flipY: true });
      icon('closing_sprig', 795, 124, 120, '#72967F', { strokeWidth: .7 });
      wordsTop = 140;
      wordsBottom = 590;
      wordsWidth = 860;
      wordsAlign = 'left';
      handleX = 110;
      handleY = 1168;
      break;
  }

  const makeWord = (original, sample, role, size) => {
    const el = newElement('text', {
      ...(original || {}),
      ...(original ? {} : { closingSample: sample }),
      text: original?.text ?? sample,
      closingPart: 'words', __role: original?.__role || role,
      x: (w - wordsWidth) / 2, y: 0, w: wordsWidth, fontSize: size, color: textColor, align: wordsAlign,
      fontFamily: role === 'heading' ? brand.fontHeading || 'Cormorant Garamond' : brand.fontBody || 'Montserrat',
      fontWeight: role === 'heading' ? 600 : 400, lineHeight: role === 'heading' ? 1.08 : 1.32,
    });
    return el;
  };
  const words = applyBrandSlideFonts({ elements: [
    makeWord(heading, layout.title, 'heading', 105),
    ...(body.length ? body.map(el => makeWord(el, '', 'body', 41)) :
      keepWords && heading ? [] : [makeWord(null, layout.body, 'body', 41)]),
  ] }, brand).elements;
  const visible = words.filter(el => !el.hidden);
  const gap = 24, available = wordsBottom - wordsTop - gap * (visible.length - 1);
  let factor = 1;
  for (let attempt = 0; attempt < 36; attempt++) {
    const height = visible.reduce((sum, el) => sum + textLayout({ ...el, fontSize: el.fontSize * factor }).height, 0);
    if (height <= available || factor <= .26) break;
    factor *= .94;
  }
  const heights = visible.map(el => textLayout({ ...el, fontSize: el.fontSize * factor }).height);
  let y = wordsTop + Math.max(0, (available - heights.reduce((sum, height) => sum + height, 0)) / 2);
  for (const el of words) {
    el.fontSize *= factor;
    el.y = y;
    el.h = textLayout(el).height;
    if (!el.hidden) y += el.h + gap;
    elements.push(el);
  }

  const action = (name, label, x, y, width, extra = {}) => {
    const previous = old.find(el => el.closingAction === name);
    text(previous?.text ?? label, x, y, width, 34, {
      ...(previous ? { id: previous.id } : {}),
      __role: 'engagementLabel', closingPart: 'action', closingAction: name, fontWeight: 600, ...extra,
    });
  };
  if (layout.id === 'save') action('bookmark', 'Save this post', 365, 953, 360, { color: paper });
  if (layout.id === 'question') action('chat', 'Tell me in the comments', 302, 840, 540);
  if (layout.id === 'helpful') {
    CLOSING_SOCIAL_ICONS.forEach(({ name, label }, i) => {
      const x = 225 + i * 160;
      icon(name, x + 28, 1132, 56, '#465B6F');
      action(name, label, x, 1197, 112, { fontSize: 25, color: '#465B6F' });
    });
  }
  if (layout.id === 'engage') {
    const tagColors = [pink, blue, green, lilac];
    const tilts = [-7, 5, 5, -5];
    CLOSING_SOCIAL_ICONS.forEach(({ name, label }, i) => {
      const x = 112 + (i % 2) * 454;
      const y = 645 + Math.floor(i / 2) * 215 + (i % 2) * 24;
      const rot = tilts[i];
      const cx = x + 203, cy = y + 72;
      const radians = rot * Math.PI / 180;
      // Turn the label and icon around the fabric tag's centre while keeping each editable.
      const onTag = (left, top, width, height) => {
        const dx = left + width / 2 - cx, dy = top + height / 2 - cy;
        return [cx + dx * Math.cos(radians) - dy * Math.sin(radians) - width / 2,
          cy + dx * Math.sin(radians) + dy * Math.cos(radians) - height / 2];
      };
      rect(x, y, 406, 144, tagColors[i], 25, { rot });
      rect(x + 10, y + 10, 386, 124, 'transparent', 18, {
        rot, stroke: '#756A85', strokeWidth: 3, dashedStroke: true,
      });
      const iconPosition = onTag(x + 55, y + 43, 58, 58);
      icon(name, ...iconPosition, 58, ink, { rot });
      const labelPosition = onTag(x + 129, y + 44, 231, 56);
      action(name, label, ...labelPosition, 231, { rot, fontSize: 40, align: 'left' });
    });
  }
  text(handle, handleX, photoLayout ? 793 : handleY, 700, 36, {
    ...(oldHandle ? { id: oldHandle.id } : {}),
    __role: 'handles', closingPart: 'handle', fontWeight: 600, align: wordsAlign,
  });

  const fitted = resizeSlideToFit({ w, h, elements }, canvas);
  for (const el of fitted.elements.filter(el => el.type === 'text')) el.h = textLayout(el).height;
  let backgroundPhoto = [];
  if (photoLayout) {
    backgroundPhoto = [newElement('frame', {
      ...(photo ? { id: photo.id, src: photo.src, filter: photo.filter, crop: photo.crop,
        flipX: photo.flipX, flipY: photo.flipY } : { src: canvas.bg?.type === 'image' ? canvas.bg.value : '' }),
      closingPart: 'photo', shape: 'rounded', x: 0, y: 0, w: canvas.w, h: canvas.h, bg: layout.bg,
    })];
  }
  // Preserve original photo and artwork layers. The new template sits above those layers.
  return { ...canvas, closingLayoutId: layout.id, occasionLayoutId: null, bg: { type: 'color', value: layout.bg },
    elements: [...backgroundPhoto, ...assets, ...fitted.elements] };
}

function starterSlideLayoutCanvas(canvas, brand, layout, {keepWords=false} = {}) {
  const starter = layout.starter;
  const fitted = starter.brandLayout ? brandBackgroundElements(starter.brandLayout, canvas, brand) : fitTemplateToCanvas(starter, canvas);
  const editable = canvas.elements.filter(el => el.qaCoverBadge || (!el.fromBrand && !el.contentDecoration && !el.ctaGroup &&
    !el.endpointDecoration && !el.engagementAction && !['swipe', 'counter', 'number'].includes(el.__role) &&
    (!el.closingPart || el.closingPart === 'photo' && el.src ||
      el.type === 'text' && el.closingPart === 'words' && (keepWords || el.text !== el.closingSample))));
  const artwork = fitted.filter(el => el.type !== 'text' || el.fromBrand);
  const sample = starter.slideKind ? starterBackgroundElements(starter, canvas, brand).filter(el => !el.fromBrand) :
    fitted.filter(el => el.type === 'text' && !el.fromBrand);
  const elements = editable.some(el => el.type === 'text') ? editable : [...editable, ...sample];
  return { ...canvas, closingLayoutId: null, occasionLayoutId: layout.id,
    bg: { type: 'color', value: starter.bg },
    elements: cleanSlideSwipe([...artwork.filter(el => el.type === 'rect'), ...elements, ...artwork.filter(el => el.type !== 'rect')], canvas) };
}

// Start from the template itself. Copy only authored words when explicitly requested.
// Register only verified full-resolution exports, keyed by template ID.
const originalCtaImages = {
  'helpful-phone': 'closing-art/helpful-phone.webp',
  save: 'closing-art/save.webp',
  "see-you-at-market": "closing-art/see-you-at-market.webp",
  "question": "closing-art/question.webp",
  "helpful": "closing-art/helpful.webp",
  "made-for-you": "closing-art/made-for-you.webp",
  "engage": "closing-art/engage.webp",
  "new-to-cloth": "closing-art/new-to-cloth.webp",
  "favourite-print": "closing-art/favourite-print.webp",
  "pick-print": "closing-art/pick-print.webp",
  "handmade": "closing-art/handmade.webp",
  "wash-day": "closing-art/wash-day.webp",
  "booth": "closing-art/booth.webp",
  "ask-me": "closing-art/ask-me.webp",
  "share-guide": "closing-art/share-guide.webp"
};
function originalCta(id){
  // Keep the legacy image registry for colour edits on previously saved posts.
  return id==='helpful-phone' ? originalCtaImages[id] : null;
}
// Canva Content 4×5. Keep these separate from cover presets and closing slides.
const MIDDLE_TEMPLATES=[
  {id:'middle-education',name:'Educational',middle:true,bg:'#dde5d5',ink:'#31513c',
    label:'CLOTH PAD GUIDE / 01',title:'Cotton side up',
    copy:'The soft cotton topper sits against your skin.\nThe backing rests on your underwear.',
    art:'wp-original-check-comfort-and-pad-placement'},
  {id:'middle-steps',name:'Steps',middle:true,bg:'#fff9fc',ink:'#78265f',
    label:'GETTING STARTED / 02',title:'Check the fit',
    rows:[['Place','Lay the pad along your underwear.'],['Snap','Wrap the wings underneath and fasten.'],
      ['Adjust','Walk a few steps. Shift the pad if needed.']]},
  {id:'middle-explanation',name:'Explanation',middle:true,bg:'#f8e6ef',ink:'#361929',
    label:'PAD CARE / 03',title:'Dry first,\nthen store',
    copy:'The outside can feel dry while the\nmiddle is still damp. Give the thickest\npart a gentle squeeze before you fold.',
    art:'floral-cute-floral-cloth-pad-drying-rack'},
  {id:'middle-compare',name:'Compare',middle:true,bg:'#fff9fc',ink:'#31513c',
    label:'THE FIT GUIDE / 04',title:'Length or width?',
    rows:[['Length','How far the pad reaches from front to back.'],
      ['Width','How much space the pad takes up across\nyour underwear.']]}
];

function middleRows(copy,count){
  // Group complete lines or sentences in order. Never truncate extra points.
  let lines=copy.split(/\n+/).filter(Boolean);
  if(lines.length<count)lines=lines.flatMap(line=>line.split(/(?<=[.!?])\s+/));
  return Array.from({length:count},(_,i)=>{
    const group=lines.splice(0,Math.ceil(lines.length/(count-i)));
    const label=group[0]?.match(/^(.{1,28}:)\s+(.+)$/);
    if(label)return [label[1],[label[2],...group.slice(1)].join('\n')];
    if(group.length>1&&group[0].length<25&&!/[.!?]$/.test(group[0]))return [group.shift(),group.join('\n')];
    return ['',group.join('\n')];
  });
}

function middleTemplateCanvas(canvas,layout,words){
  if(layout.id==='middle-steps'){
    try{return stepPages(canvas,words)[0];}catch{/* Keep the thumbnail available for oversized text. */}
  }
  const elements=[];
  const add=(type,props)=>elements.push(newElement(type,props));
  const rect=(y,x=86,w=908,h=2,fill=layout.ink)=>add('rect',{x,y,w,h,fill,radius:0,contentDecoration:true});
  const text=(role,value,x,y,w,maxHeight,fontSize,fontFamily='Josefin Sans',style={})=>{
    if(!value)return;
    const el=newElement('text',{__role:role,text:value,x,y,w,fontSize,fontFamily,
      color:layout.ink,align:'left',lineHeight:1.26,...style});
    if(textLayout(el).height>maxHeight)el.fontSize=fitTextSize(el,maxHeight);
    el.h=textLayout(el).height;
    elements.push(el);
  };
  const label=words.find(e=>slideFontRole(e,canvas)==='eyebrow');
  const content=words.filter(e=>e!==label).sort((a,b)=>a.y-b.y||a.x-b.x);
  const heading=content.find(e=>slideFontRole(e,canvas)==='heading')||content[0];
  const copy=content.filter(e=>e!==heading).map(e=>e.text).join('\n');
  const custom=!!content.length;
  const title=heading?.text||layout.title;
  const body=custom?copy:layout.copy;
  const serif={italic:true,lineHeight:1.08};
  const bold={fontWeight:700,lineHeight:1.08};
  add('image',{src:'assets/layouts/logo-small.webp',x:856,y:60,w:146,h:146,radius:73,role:'logo',fromBrand:true});
  text('eyebrow',custom?label?.text:layout.label,86,107,745,100,27,'Montserrat',{...bold,letterSpacing:3});
  if(layout.art){
    const side=layout.id==='middle-explanation';
    // Give longer educational copy more space above a smaller illustration.
    const longCopy=!side&&custom&&(body.length>100||body.split('\n').length>2);
    const size=side?398:longCopy?300:498;
    text('heading',title,86,side?261:257,side?506:908,side?420:185,side?112:110,'Instrument Serif',serif);
    add('image',{src:'assets/stickers/'+layout.art+'.webp',stickerId:layout.art,
      x:side?592:(1080-size)/2,y:side?267:1126-size,w:size,h:size,imageFit:'contain',contentDecoration:true});
    text('body',body,86,side?734:456,908,side?450:longCopy?350:166,side?48:43);
  }else{
    const steps=layout.id==='middle-steps';
    text('heading',title,86,steps?265:263,908,180,steps?98:97,'DM Serif Display',{lineHeight:1.08});
    const rows=custom?middleRows(copy,layout.rows.length):layout.rows;
    rows.forEach(([name,detail],i)=>{
      if(steps){
        const y=458+222*i;
        rect(y);
        text('number','0'+(i+1),86,y+26,100,100,62,'Instrument Serif',serif);
        text('sub',name,220,y+26,765,73,45,'Montserrat',bold);
        text('body',detail,220,y+(name?103:30),765,name?110:177,36);
      }else{
        const y=480+337*i;
        rect(y,75,930,295,i?'#f8e6ef':'#dde5d5');
        text('sub',name,125,y+36,820,90,56,'Montserrat',bold);
        text('body',detail,125,y+(name?132:40),830,name?150:220,38);
      }
    });
  }
  rect(1210);
  text('instagram','@ecoclothpad',86,1242,435,60,32,'Josefin Sans',{fromBrand:true,brandSlot:'instagram'});
  text('website','wonder-pads.com',545,1242,449,60,32,'Josefin Sans',{align:'right',fromBrand:true,brandSlot:'website'});
  return resizeSlideToFit({...canvas,w:1080,h:1350,bg:{type:'color',value:layout.bg},elements,
    occasionLayoutId:null,closingLayoutId:null,mobileLayoutId:layout.id},canvas);
}
Object.assign(window,{MIDDLE_TEMPLATES});

function templatePreview(canvas,brand,layout,useText=false){
  if(originalCta(layout.id))useText=false;
  const elements=useText?canvas.elements.filter(el=>el.type==='text'&&!el.hidden&&!el.locked&&
    !el.fromBrand&&!el.brandSlot&&!el.qaCoverBadge&&!el.contentDecoration&&!el.ctaGroup&&
    !el.endpointDecoration&&!el.engagementAction&&(!el.closingPart||el.closingPart==='words')&&
    !['swipe','number','counter','engagementLabel','handles','handle','website','instagram'].includes(el.__role)&&
    el.text?.trim()).map(el=>({...el,closingSample:undefined})):[];
  if(layout.middle)return middleTemplateCanvas(canvas,layout,elements);
  if(layout.id==='market-day'||layout.id==='market-invite')
    elements.push(...canvas.elements.filter(el=>el.closingPart==='event'&&!el.hidden));
  return renderLayoutPreview({...canvas,elements,bg:{type:'color',value:layout.bg||'#ffffff'},
    colourLookId:null,topicId:null},brand,layout,{keepWords:useText});
}

function renderLayoutPreview(canvas, brand, layout, options) {
  try {
    const id=layout.id==='find-your-print'?'favourite-print':layout.id;
    const master=STUDIO_MASTERS.find(m=>m.id===id);
    if(master)return studioMasterCanvas(canvas,brand,master,options);
    return (layout.starter ? starterSlideLayoutCanvas : layout.kind ? occasionLayoutCanvas : closingLayoutCanvas)(canvas, brand, layout, options);
  } catch (error) {
    console.warn('Could not prepare slide layout', layout.id, error);
    return null;
  }
}

function SlideLayoutThumbnail({ canvas, brand, layout, useSlideWords=false }) {
  const ref = React.useRef(null);
  const [visible, setVisible] = React.useState(false);
  React.useEffect(() => {
    if (typeof IntersectionObserver !== 'function') {
      setVisible(true);
      return;
    }
    const observer = new IntersectionObserver(entries => {
      if (entries.some(entry => entry.isIntersecting)) {
        observer.disconnect();
        setVisible(true);
      }
    }, { rootMargin: '72px' });
    observer.observe(ref.current);
    return () => observer.disconnect();
  }, []);
  const thumbnail = React.useMemo(() => visible
    ? renderLayoutPreview(useSlideWords ? canvas : { w: canvas.w, h: canvas.h, bg: canvas.bg, elements: [] },
      brand, layout, {keepWords:useSlideWords})
    : null, [visible, canvas, brand, layout, useSlideWords]);
  return <div ref={ref} className="closing-layout-art studio-layout-placeholder"
    aria-hidden="true" style={{ aspectRatio: canvas.w + ' / ' + canvas.h }}>
    {thumbnail ? <MiniPreview canvas={thumbnail} fluid/> : visible ? 'Preview unavailable' : null}
  </div>;
}

function SlideLayoutsPanel({ canvas, mode, onApplied, allowPairs = false }) {
  const { state, dispatch } = useStore();
  const [selected, setSelected] = React.useState(null);
  const [useText,setUseText]=React.useState(false);
  const [closingTab, setClosingTab] = React.useState('layouts');
  const [reel, setReel] = React.useState(false);
  const [grid, setGrid] = React.useState(false);
  const [pairError,setPairError] = React.useState(false);
  const project = activeProject(state);
  const last = project?.canvases.at(-1);
  const appendCta = last?.id === canvas.id;
  const matchingCta = allowPairs && selected?.matchingCtaId && OCCASION_CLOSINGS.find(layout=>layout.id===selected.matchingCtaId);
  const isCover = mode === 'cover';
  const name = isCover ? 'Cover layouts' : 'Closing layouts';
  const starters = (window.STARTER_TEMPLATES || TEMPLATES).filter(item => (item.slideKind === 'cta') !== isCover)
    .map(item => ({ id: 'starter-' + item.name, name: item.name, starter: item }));
  const layouts = [...studioMasterChoices(isCover?'hook':'cta',isCover ? OCCASION_COVERS : [...CLOSING_LAYOUTS, ...OCCASION_CLOSINGS]), ...starters];
  const reelSize = SIZE_PRESETS.find(size => size.id === 'ig-reel-cover');
  const matchesReel = canvas.w * 16 === canvas.h * 9;
  const preview = React.useMemo(() => selected &&
    templatePreview(reel ? resizeSlideToFit(canvas, reelSize) : canvas, state.brand, selected, useText),
  [canvas, reel, reelSize, selected, state.brand, useText]);

  function applyPair() {
    if (!preview || !matchingCta || !last) return;
    const destination = appendCta ? defaultCanvas('CTA',canvas) : last;
    const cta = templatePreview(destination,state.brand,matchingCta,false);
    if (!cta) { setPairError(true); return; }
    dispatch({type:'apply-cover-cta-pair',projectId:project.id, cover:preview, cta, appendCta});
    setSelected(null);
    onApplied?.();
  }

  function apply() {
    if (!preview) return;
    if (reel) {
      const project = newProject(selected.name + ' · Reel cover', reelSize);
      project.projectType = 'post';
      project.canvases[0] = { ...preview, id: project.activeCanvasId, name: 'Reel cover',
        elements: preview.elements.map(element => ({ ...element, id: uid() })) };
      dispatch({ type: 'create-project', project });
    } else {
      dispatch({ type: 'update-canvas', id: canvas.id, patch: {
        mobileLayoutId:selected.id, closingLayoutId: preview.closingLayoutId, occasionLayoutId: preview.occasionLayoutId,
        bg: preview.bg, elements: preview.elements, colourLookId: null,
      } });
      dispatch({ type: 'set-selection', ids: [] });
    }
    setSelected(null);
    onApplied?.();
  }

  const layoutPicker = selected ? (
    <section className="closing-layout-preview" aria-label={selected.name + ' preview'}>
      <button type="button" className="btn btn-tonal" onClick={() => { setSelected(null); setReel(false); setGrid(false); setPairError(false); }}>
        ← {name}
      </button>
      {isCover && !matchesReel && <button type="button" className="btn btn-tonal" aria-pressed={reel}
        onClick={() => { setReel(!reel); setGrid(false); }}>Reel cover · 9:16</button>}
      {isCover && (reel || matchesReel) && <label className="reel-grid-choice">
        <input type="checkbox" checked={grid} onChange={event => setGrid(event.target.checked)} /> Show profile grid crop
      </label>}
      {preview ? <div className={'closing-layout-art' + (grid ? ' reel-grid-preview' : '')} aria-hidden="true"><MiniPreview canvas={preview} fluid /></div> :
        <p role="status">This layout could not be previewed. Choose another layout.</p>}
      {preview?.elements.some(element => element.type === 'frame' && element.closingPart === 'photo' && !element.src) &&
        <small>After applying, select the frame to add your photo.</small>}
      {!originalCta(selected.id)&&<div className="closing-layout-actions">
        <button type="button" className="btn btn-tonal" aria-pressed={!useText} onClick={()=>setUseText(false)}>Use original</button>
        <button type="button" className="btn btn-tonal" aria-pressed={useText} onClick={()=>setUseText(true)}>{isCover&&selected.studioMaster?'Use my hook':'Use my text'}</button>
      </div>}
      <div className="closing-layout-actions">
        <button type="button" className="btn btn-primary" disabled={!preview} onClick={apply}>
          {reel ? 'Create Reel cover' : matchingCta ? 'Apply cover' : 'Apply to this slide'}
        </button>
        {matchingCta && !reel && <button type="button" className="btn btn-tonal" disabled={!preview} onClick={applyPair}>Apply cover + CTA</button>}
      </div>
      {matchingCta && !reel && <small>{matchingCta.name} {appendCta ? 'will be added as a new last slide.' : 'will go on the last slide.'}</small>}
      {pairError && <p role="alert">The matching CTA could not be prepared.</p>}
    </section>
  ) : (
    <div className="closing-layout-grid" aria-label={name}>
      {layouts.map(layout => {
        return <button type="button" key={layout.id} className="closing-layout-choice" aria-label={(layout.shortName || layout.name) + (allowPairs && layout.matchingCtaId ? ', matching CTA available' : '')}
          aria-current={(canvas.occasionLayoutId || canvas.closingLayoutId) === layout.id ? 'true' : undefined}
          onClick={() => {setUseText(false);setSelected(layout);}}>
          <SlideLayoutThumbnail canvas={canvas} brand={state.brand} layout={layout}/>
          <span>{layout.shortName || layout.name}{(canvas.occasionLayoutId || canvas.closingLayoutId) === layout.id &&
            <span className="studio-layout-check" aria-label="Current layout"> · Applied</span>}</span>
          {allowPairs && layout.matchingCtaId && <span className="mobile-matching-cta" aria-hidden="true"><Icon name="check" size={14}/>Matching CTA</span>}
        </button>;
      })}
    </div>
  );
  return isCover ? layoutPicker : <>
    <div className="mobile-style-tabs" role="group" aria-label="CTA choices">
      <button type="button" aria-pressed={closingTab==='layouts'} onClick={()=>setClosingTab('layouts')}>Layouts</button>
      <button type="button" aria-pressed={closingTab==='presets'} onClick={()=>setClosingTab('presets')}>Text presets</button>
    </div>
    {closingTab==='layouts'&&!selected&&<CtaColours canvas={canvas} project={project}/>}
    {closingTab === 'layouts' ? layoutPicker :
      <CtaTextPresetsPanel key={canvas.id} canvas={canvas} onApplied={onApplied}/>}
  </>;
}


// Master coordinates are in Canva's 1080 × 1350 design space.
// Each item becomes a normal editable layer, with no remote Canva dependency.
function studioMasterChoices(kind, existing) {
  const masters=STUDIO_MASTERS.filter(m=>m.kind===kind);
  existing=existing.filter(item=>item.id!=='find-your-print');
  const originals=new Map(existing.map(item=>[item.id,item]));
  return [...masters.map(m=>({...originals.get(m.id),id:m.id,name:m.name,studioMaster:true})),
    ...existing.filter(item=>!masters.some(m=>m.id===item.id))];
}

function studioMasterCanvas(canvas,brand,master,{keepWords=false,generated=false}={}) {
  const src=master.kind==='cta'&&originalCta(master.id);
  if(src){
    const scale=Math.min(canvas.w/1080,canvas.h/1350);
    const w=1080*scale,h=1350*scale;
    return {...canvas,bg:{type:'color',value:master.bg},mobileLayoutId:master.id,
      closingLayoutId:master.id,occasionLayoutId:null,elements:[newElement('image',{
        src,x:(canvas.w-w)/2,y:(canvas.h-h)/2,w,h,studioMaster:true,closingPart:'decoration'
      })]};
  }
  const hookOnly=master.kind==='hook'&&keepWords&&!generated;
  const elements=[], retained=[], words=[];
  const add=(type,patch)=>elements.push(newElement(type,{closingPart:'decoration',studioMaster:true,...patch}));
  for(const el of canvas.elements){
    if(el.qaCoverBadge){retained.push(el);continue;}
    if(el.locked&&!el.fromBrand&&!el.contentDecoration){retained.push(el);continue;}
    if(el.fromBrand||el.brandSlot||el.endpointDecoration||el.engagementAction||el.ctaGroup||
       el.contentDecoration||el.contentFrame||['number','swipe','counter','engagementLabel'].includes(el.__role))continue;
    if(el.type==='text'&&(!el.closingPart||el.closingPart==='words')){
      if(el.hidden){retained.push(el);continue;}
      if(el.closingSample!==el.text && el.text?.trim())words.push(el);
    }else if(!el.closingPart||el.closingPart==='photo'&&el.src)retained.push(el);
  }
  const eyebrow=words.find(e=>slideFontRole(e,canvas)==='eyebrow');
  const heading=words.find(e=>e!==eyebrow&&slideFontRole(e,canvas)==='heading')||words.find(e=>e!==eyebrow);
  const body=words.filter(e=>e!==heading&&e!==eyebrow);
  const badge=retained.some(e=>e.qaCoverBadge);
  const drawRect=([x,y,w,h,fill,radius,style])=>add('rect',{x,y,w,h,fill,radius,...style});
  const drawPicture=([asset,x,y,w,h,rot=0,radius=0])=>{
    const logo=asset==='logo'||asset==='logo-small';
    add('image',{x,y,w,h,rot,radius,src:'assets/layouts/'+asset+'.webp',
      imageFit:asset==='logo'?'contain':'cover',name:asset,
      ...(logo?{role:'logo',fromBrand:true}:{})});
  };
  const behind=master.behind||0;
  master.pics.slice(0,behind).forEach(drawPicture);
  master.rects.forEach(drawRect);
  master.pics.slice(behind).forEach(drawPicture);
  master.overlay?.forEach(drawRect);
  const slots=new Set(master.words.map(row=>row[0]));
  if(!hookOnly&&eyebrow&&!slots.has('eyebrow'))retained.push(eyebrow);
  const rows=!hookOnly&&master.id==='market-invite'&&body.length
    ? [...master.words,['body','',114,557,466,123,36,'Montserrat','#31513c','left',false,false]]
    : master.words;
  for(const [role,sample,x,y,w,h,size,fontFamily,color,align,italic,bold,rot=0] of rows){
    const eventField=['eventDate','eventTime','eventVenue'].includes(role);
    const editable=['heading','body','eyebrow'].includes(role);
    const contact=['website','instagram'].includes(role);
    const sources=role==='heading'?[heading].filter(Boolean):hookOnly?[]:role==='body'?body:role==='eyebrow'?[eyebrow].filter(Boolean):[];
    if(role==='eyebrow'&&badge&&!eyebrow)continue;
    if(!hookOnly&&editable&&!sources.length&&(heading||generated))continue;
    const list=sources.length?sources:[null];
    const extra=role==='body'&&sources.length&&master.pics.length===1&&master.pics[0][0]==='logo'?Math.max(0,1170-y-h):0;
    const available=(h+extra)/list.length;
    list.forEach((source,index)=>{
      const event=eventField&&canvas.elements.find(e=>e.closingPart==='event'&&e.__role===role&&!e.hidden);
      const text=event?.text??(source?.text||(contact&&brand.handles?.find(entry=>entry.platform===role)?.value)||sample);
      const el=newElement('text',{...source,text,x,y:y+index*available,w,h:available,fontFamily,fontSize:size,
        fontWeight:bold?700:400,color,align,italic,lineHeight:1.08,letterSpacing:0,rot,
        __role:source?.__role||role,studioMaster:true,closingPart:eventField?'event':editable?'words':contact?'handle':'action',
        closingSample:source?undefined:sample,endpointDecoration:!editable&&!eventField,
        ...(contact?{fromBrand:true,brandSlot:role}:{})});
      if(textLayout(el).height>available+3)el.fontSize=Math.max(12,fitTextSize(el,available+3));
      el.h=textLayout(el).height;
      el.y+=Math.max(0,(h/list.length-el.h)/2);
      elements.push(el);
    });
  }
  const fitted=resizeSlideToFit({w:1080,h:1350,elements},canvas).elements;
  return {...canvas,bg:{type:'color',value:master.bg},mobileLayoutId:master.id,
    closingLayoutId:master.kind==='cta'?master.id:null,occasionLayoutId:master.kind==='hook'?master.id:null,
    elements:[...retained.filter(e=>!e.qaCoverBadge),...fitted,...retained.filter(e=>e.qaCoverBadge)]};
}

// 1080 × 1350. Pictures use [asset, x, y, width, height, rotation?, radius?].
// Text uses [role, copy, x, y, width, height, size, family, colour, alignment, italic, bold, rotation?].
const STUDIO_MASTERS = [
  {
    id: "large-text",
    name: "Large text",
    kind: "hook",
    bg: "#dde5d5",
    rects: [
      [86,1210,908,2,"#31513c",0]
    ],
    pics: [
      ["logo",808,0,272,272]
    ],
    words: [
      ["eyebrow","CLOTH PAD GUIDE",86,104,745,47,27,"Montserrat","#31513C","left",false,true],
      ["heading","Which side goes\nagainst your skin?",0,398,1080,298,131,"Chewy","#31513C","center",false,false],
      ["body","A simple guide to wearing\nyour first cloth pad.",86,786,908,141,50,"Josefin Sans","#31513C","center",false,false],
      ["instagram","@ecoclothpad",86,1236,435,56,32,"Josefin Sans","#31513C","left",false,false],
      ["website","wonder-pads.com",545,1236,449,56,32,"Josefin Sans","#31513C","right",false,false]
    ]
  },
  {
    id: "editorial",
    name: "Editorial",
    kind: "hook",
    bg: "#fff9fc",
    rects: [
      [86,1210,908,2,"#78265f",0]
    ],
    pics: [
      ["logo",808,0,272,272]
    ],
    words: [
      ["eyebrow","FROM MY SEWING TABLE",86,104,745,47,27,"Montserrat","#78265F","left",false,true],
      ["heading","Why I make\npads to order",67,356,908,386,171,"Instrument Serif","#78265F","left",true,false],
      ["body","Two people can wear the same size\nand still want a different fit.",91,809,908,133,47,"Josefin Sans","#78265F","left",false,false],
      ["instagram","@ecoclothpad",86,1236,435,56,32,"Josefin Sans","#78265F","left",false,false],
      ["website","wonder-pads.com",545,1236,449,56,32,"Josefin Sans","#78265F","right",false,false]
    ]
  },
  {
    id: "statement",
    name: "Statement",
    kind: "hook",
    bg: "#78265f",
    rects: [
      [86,1210,908,2,"#fff9fc",0]
    ],
    pics: [
      ["logo",808,0,272,272]
    ],
    words: [
      ["eyebrow","Q&A / FIT",86,104,745,47,27,"Montserrat","#FFF9FC","left",false,true],
      ["heading","Longer pads.\nMore coverage.\nBetter fit?",86,312,908,485,145,"Caveat","#FFF9FC","left",false,false],
      ["body","What actually keeps a pad in place?",86,822,777,71,47,"Josefin Sans","#FFF9FC","left",false,false],
      ["instagram","@ecoclothpad",86,1236,435,56,32,"Josefin Sans","#FFF9FC","left",false,false],
      ["website","wonder-pads.com",545,1236,449,56,32,"Josefin Sans","#FFF9FC","right",false,false]
    ]
  },
  {
    id: "framed",
    name: "Framed",
    kind: "hook",
    bg: "#f8e6ef",
    rects: [
      [32,32,1016,3,"#78265f",0],
      [32,1315,1016,3,"#78265f",0],
      [32,32,3,1286,"#78265f",0],
      [1045,32,3,1286,"#78265f",0],
      [86,1210,908,2,"#361929",0]
    ],
    pics: [
      ["logo",808,0,272,272]
    ],
    words: [
      ["eyebrow","THE FIT GUIDE",86,104,745,47,27,"Montserrat","#361929","left",false,true],
      ["heading","Your pace.\nYour period.\nYour choice.",86,281,908,476,142,"Libre Baskerville","#361929","center",false,false],
      ["body","Handmade in Singapore",155,885,770,92,64,"Caveat","#361929","center",false,true],
      ["instagram","@ecoclothpad",86,1236,435,56,32,"Josefin Sans","#361929","left",false,false],
      ["website","wonder-pads.com",545,1236,449,56,32,"Josefin Sans","#361929","right",false,false]
    ]
  },
  {
    id: "wash-day",
    name: "Save this for wash day",
    kind: "cta",
    bg: "#dde5d5",
    rects: [
      [86,1210,908,2,"#31513c",0]
    ],
    pics: [
      ["wash",216,299,649,649],
      ["social",54,1075,324,132],
      ["social-save",853,1075,141,132],
      ["logo-small",856,60,146,146,0,73]
    ],
    words: [
      ["eyebrow","PAD CARE",86,104,745,47,27,"Montserrat","#31513C","left",false,true],
      ["heading","Save this for wash day",74,241,932,124,101,"Instrument Serif","#31513C","center",true,false],
      ["body","Keep the care steps handy.",86,957,908,68,43,"Josefin Sans","#31513C","center",false,false],
      ["instagram","@ecoclothpad",86,1236,435,56,32,"Josefin Sans","#31513C","left",false,false],
      ["website","wonder-pads.com",545,1236,449,56,32,"Josefin Sans","#31513C","right",false,false]
    ]
  },
  {
    id: "ask-me",
    name: "What would you like to ask me?",
    kind: "cta",
    bg: "#78265f",
    rects: [
      [86,1210,908,2,"#fff9fc",0]
    ],
    pics: [
      ["question",652,468,235,235,14],
      ["ask",114,420,599,599,-1],
      ["social",54,1075,324,132],
      ["social-save",853,1075,141,132],
      ["logo-small",856,60,146,146,0,73]
    ],
    words: [
      ["eyebrow","Q&A",86,104,745,47,27,"Montserrat","#FFF9FC","left",false,true],
      ["heading","What would you\nlike to ask me?",86,247,908,254,112,"Instrument Serif","#FFF9FC","center",true,false],
      ["body","Leave your question below.",70,1017,908,68,43,"Josefin Sans","#FFF9FC","center",false,false],
      ["instagram","@ecoclothpad",86,1236,435,56,32,"Josefin Sans","#FFF9FC","left",false,false],
      ["website","wonder-pads.com",545,1236,449,56,32,"Josefin Sans","#FFF9FC","right",false,false]
    ]
  },
  {
    id: "new-to-cloth",
    name: "New to cloth pads?",
    kind: "cta",
    bg: "#f8e6ef",
    rects: [
      [86,1210,908,2,"#361929",0]
    ],
    pics: [
      ["pads",127,262,825,825],
      ["social",54,1075,324,132],
      ["social-save",853,1075,141,132],
      ["logo-small",856,60,146,146,0,73]
    ],
    words: [
      ["eyebrow","CLOTH PAD GUIDE",86,104,745,47,27,"Montserrat","#361929","left",false,true],
      ["heading","New to cloth pads?",86,239,908,112,101,"Instrument Serif","#361929","center",true,false],
      ["body","Follow @ecoclothpad for practical tips.",86,957,908,68,43,"Josefin Sans","#361929","center",false,false],
      ["instagram","@ecoclothpad",86,1236,435,56,32,"Josefin Sans","#361929","left",false,false],
      ["website","wonder-pads.com",545,1236,449,56,32,"Josefin Sans","#361929","right",false,false]
    ]
  },
  {
    id: "share-guide",
    name: "Know someone trying cloth?",
    kind: "cta",
    bg: "#fff9fc",
    rects: [
      [86,1210,908,2,"#78265f",0]
    ],
    pics: [
      ["guide",223,408,635,635],
      ["social",54,1075,324,132],
      ["social-save",853,1075,141,132],
      ["logo-small",856,60,146,146,0,73]
    ],
    words: [
      ["eyebrow","STARTING OUT",86,104,745,47,27,"Montserrat","#78265F","left",false,true],
      ["heading","Know someone\ntrying cloth?",86,263,908,243,112,"Instrument Serif","#78265F","center",true,false],
      ["body","Share this guide with them.",86,981,908,68,43,"Josefin Sans","#78265F","center",false,false],
      ["instagram","@ecoclothpad",86,1236,435,56,32,"Josefin Sans","#78265F","left",false,false],
      ["website","wonder-pads.com",545,1236,449,56,32,"Josefin Sans","#78265F","right",false,false]
    ]
  },
  {
    id: "pick-print",
    name: "Pick your print",
    kind: "cta",
    bg: "#fff9fc",
    rects: [
      [86,1210,908,2,"#31513c",0]
    ],
    pics: [
      ["maker",128,316,608,608],
      ["swatches",632,689,209,209],
      ["social",54,1075,324,132],
      ["social-save",853,1075,141,132],
      ["logo-small",856,60,146,146,0,73]
    ],
    words: [
      ["eyebrow","FROM MY SEWING TABLE",86,104,745,47,27,"Montserrat","#31513C","left",false,true],
      ["heading","Pick your print",86,239,908,112,101,"Instrument Serif","#31513C","center",true,false],
      ["body","Explore the collection at wonder-pads.com",86,957,908,68,43,"Josefin Sans","#31513C","center",false,false],
      ["instagram","@ecoclothpad",86,1236,435,56,32,"Josefin Sans","#31513C","left",false,false],
      ["website","wonder-pads.com",545,1236,449,56,32,"Josefin Sans","#31513C","right",false,false]
    ]
  },
  {
    id: "handmade",
    name: "Thank you",
    kind: "cta",
    bg: "#f8e6ef",
    rects: [
      [86,1210,908,2,"#78265f",0]
    ],
    pics: [
      ["thanks",239,374,602,602],
      ["social",54,1075,324,132],
      ["social-save",853,1075,141,132],
      ["logo-small",856,60,146,146,0,73]
    ],
    words: [
      ["eyebrow","HANDMADE IN SINGAPORE",86,104,745,47,27,"Montserrat","#78265F","left",false,true],
      ["heading","Thank you",86,239,908,112,101,"Instrument Serif","#78265F","center",true,false],
      ["body","Your order keeps my sewing machine busy.",86,997,908,68,43,"Josefin Sans","#78265F","center",false,false],
      ["instagram","@ecoclothpad",86,1236,435,56,32,"Josefin Sans","#78265F","left",false,false],
      ["website","wonder-pads.com",545,1236,449,56,32,"Josefin Sans","#78265F","right",false,false]
    ]
  },
  {
    id: "favourite-print",
    name: "Which print would you pick?",
    kind: "cta",
    bg: "#dde5d5",
    rects: [
      [86,1210,908,2,"#31513c",0]
    ],
    pics: [
      ["folded",191,326,698,698],
      ["social",54,1075,324,132],
      ["social-save",853,1075,141,132],
      ["logo-small",856,60,146,146,0,73]
    ],
    words: [
      ["eyebrow","CUSTOM ORDERS",86,104,745,47,27,"Montserrat","#31513C","left",false,true],
      ["heading","Which print\nwould you pick?",86,239,908,221,101,"Instrument Serif","#31513C","center",true,false],
      ["body","Tell me your favourite below.",86,957,908,68,43,"Josefin Sans","#31513C","center",false,false],
      ["instagram","@ecoclothpad",86,1236,435,56,32,"Josefin Sans","#31513C","left",false,false],
      ["website","wonder-pads.com",545,1236,449,56,32,"Josefin Sans","#31513C","right",false,false]
    ]
  },
  {
    id: "booth",
    name: "See you there!",
    kind: "cta",
    bg: "#fff9fc",
    rects: [
      [86,1210,908,2,"#78265f",0]
    ],
    pics: [
      ["booth",240,375,600,600],
      ["social",54,1075,324,132],
      ["social-save",853,1075,141,132],
      ["logo-small",856,60,146,146,0,73]
    ],
    words: [
      ["eyebrow","POP-UP MARKET",86,104,745,47,27,"Montserrat","#78265F","left",false,true],
      ["heading","See you there!",86,239,908,112,101,"Instrument Serif","#78265F","center",true,false],
      ["body","Come say hello at my booth.",86,1019,908,68,43,"Josefin Sans","#78265F","center",false,false],
      ["instagram","@ecoclothpad",86,1236,435,56,32,"Josefin Sans","#78265F","left",false,false],
      ["website","wonder-pads.com",545,1236,449,56,32,"Josefin Sans","#78265F","right",false,false]
    ]
  },
  {
    id: "save",
    name: "Save for later",
    kind: "cta",
    bg: "#f8e9f4",
    rects: [
      [68,102,944,1145,"#fffdfd",100],
      [258,922,564,110,"#f2d4e8",55],
      [103,134,879,1086,"transparent",78,{"stroke":"#CE97BB","strokeWidth":3,"dashedStroke":true}]
    ],
    pics: [
      ["plum",-148,-185,493,539],
      ["pink",695,1106,432,419],
      ["bookmark",415,192,250,250],
      ["save",340,940,75,75]
    ],
    words: [
      ["heading","Save this\nfor later",140,466,800,256,105,"Playpen Sans","#303247","center",false,false],
      ["body","Keep this handy for your next cycle.",90,745,900,61,40,"Times New Roman","#303247","center",false,false],
      ["action","Save this post",326,942,469,69,48,"Times New Roman","#592f50","center",false,true],
      ["instagram","@ecoclothpad",90,1144,900,56,36,"Times New Roman","#303247","center",false,true]
    ],
    behind: 2
  },
  {
    id: "question",
    name: "Question",
    kind: "cta",
    bg: "#fbf8ee",
    rects: [
      [223,775,635,162,"#592f50",80]
    ],
    pics: [
      ["comment",310,108,460,356],
      ["bubble",247,804,128,116],
      ["paper",112,392,856,367],
      ["social",0,1090,375,153],
      ["social-save",918,1090,162,153]
    ],
    words: [
      ["instagram","@ecoclothpad",437,1132,242,64,40,"Times New Roman","#592f50","center",false,true],
      ["heading","What do you\nthink?",134,458,811,238,97,"Times New Roman","#592f50","center",false,true],
      ["body","I’d love to hear what works for you.",90,1006,900,61,41,"Times New Roman","#592f50","center",false,false],
      ["action","Tell me in the comments",386,825,461,65,41,"Times New Roman","#f2d4e8","center",false,true]
    ]
  },
  {id:'helpful-phone',name:'Helpful · Phone & sewing tag',kind:'cta',bg:'#c4d1b7',rects:[],pics:[],words:[]},
  {
    id: "helpful",
    name: "Helpful",
    kind: "cta",
    bg: "#f6ead9",
    rects: [],
    pics: [
      ["night",0,38,1080,1323],
      ["social",0,1170,382,156],
      ["social-save",935,1170,165,156]
    ],
    words: [
      ["heading","Found this\nhelpful?",261,557,558,240,98,"Times New Roman","#303247","center",false,true],
      ["body","Follow for more cloth pad tips from my sewing table.",353,800,374,146,39,"Times New Roman","#303247","center",false,false],
      ["instagram","@ecoclothpad",419,1023,242,64,40,"Times New Roman","#303247","center",false,true],
      ["website","Wonder-pads.com",434,1201,389,88,60,"Caveat","#592f50","center",false,true]
    ]
  },
  {
    id: "engage",
    name: "Engagement",
    kind: "cta",
    bg: "#fcf8fc",
    rects: [
      [388,435,324,138,"#dcc0df",69],
      [342,602,373,120,"#b6808a",60],
      [348,759,415,138,"#dae6d6",69],
      [409,936,263,120,"#e0e9ef",60],
      [147,1199,366,78,"#8f425c",39],
      [620,1194,384,78,"#8f425c",39]
    ],
    pics: [
      ["heart",382,407,184,184],
      ["share",524,568,188,188],
      ["comment",332,741,179,179],
      ["ribbon",531,931,129,129],
      ["flowers",0,1060,290,290],
      ["flowers",790,0,290,290,180]
    ],
    words: [
      ["body","A little support goes a long way.",187,284,706,67,55,"Kalam","#303247","center",false,true],
      ["action","Like",566,453,131,80,54,"Kalam","#303247","center",false,true],
      ["action","Share",366,626,184,80,54,"Kalam","#303247","center",false,true],
      ["action","Comment",488,789,289,80,54,"Kalam","#303247","center",false,true],
      ["action","Save",425,961,115,69,54,"Kalam","#303247","center",false,true],
      ["heading","Enjoying my content?",60,108,960,125,104,"Caveat","#303247","center",false,true],
      ["instagram","@ecoclothpad",152,1200,356,74,44,"Josefin Sans","#ffffff","center",false,false],
      ["website","wonder-pads.com",625,1195,374,74,40,"Josefin Sans","#ffffff","center",false,false]
    ]
  },
  {
    id: "made-for-you",
    name: "Made for you, with love",
    kind: "cta",
    bg: "#f8e4ef",
    rects: [
      [-240,-240,590,590,"#e6d3e6",295],
      [745,1030,640,640,"#dae6d6",320]
    ],
    pics: [
      ["sewing",105,106,870,1125,0,100]
    ],
    words: [
      ["heading","Made for you, with love",112,110,856,76,52,"Playpen Sans","#303247","center",false,true],
      ["body","Thank you for supporting my little sewing shop.",30,1255,1020,68,38,"Playpen Sans","#303247","center",false,false],
      ["instagram","@ecoclothpad",290,1030,500,89,47,"Playpen Sans","#ffffff","center",false,true]
    ],
    overlay: [
      [290,1010,500,119,"#592f50",59]
    ]
  },
  {
    id: "see-you-at-market",
    name: "See you there!",
    kind: "cta",
    bg: "#e6dbeb",
    rects: [
      [-240,-240,650,650,"#f5d6d5",120],
      [721,982,502,502,"#f2d4e8",251]
    ],
    pics: [
      ["arch",0,15,1080,1310],
      ["stall",256,125,569,569],
      ["social",0,1224,341,119],
      ["social-save",923,1210,125,138]
    ],
    words: [
      ["heading","See you there!",132,631,816,118,93,"Times New Roman","#303247","center",false,true],
      ["body","Save the details or send them to a friend.",140,792,800,58,38,"Times New Roman","#303247","center",false,false],
      ["instagram","@ecoclothpad",290,1030,500,79,53,"Times New Roman","#303247","center",false,true]
    ]
  },
  {
    id: "market-day",
    name: "Pop-up market",
    kind: "hook",
    bg: "#526650",
    rects: [
      [72,180,936,906,"#fff9ee",48],
      [126,268,828,86,"#dae6d6",48],
      [86,1049,295,196,"#f2d6e4",8],
      [102,1056,263,2,"#8b927f",0],
      [392,1047,295,196,"#e7e9da",8],
      [408,1056,263,2,"#8b927f",0],
      [698,1047,295,196,"#e6dbeb",8],
      [714,1056,263,2,"#8b927f",0]
    ],
    pics: [
      ["market",546,379,596,743],
      ["tape",-5,164,285,61,-32],
      ["logo",0,0,262,262],
      ["tape",777,191,285,61,26],
      ["spiral",215,928,32,257,90],
      ["spiral",523,928,32,257,90],
      ["spiral",828,928,32,257,90]
    ],
    words: [
      ["instagram","@ecoclothpad",454,60,554,70,49,"Times New Roman","#fff9ee","right",false,true],
      ["eventDate","Date -",149,284,379,58,35,"Times New Roman","#374836","center",false,true],
      ["eventTime","Time -",552,284,379,58,35,"Times New Roman","#374836","center",false,true],
      ["heading","Save the date",102,383,870,162,133,"Times New Roman","#303247","center",true,false],
      ["body","Come say hello and see the pads in person.",105,589,434,264,74,"Caveat","#303247","left",false,true],
      ["eventVenue","Venue",108,883,430,67,43,"Times New Roman","#303247","left",false,false],
      ["action","Prints",92,1136,278,72,80,"Gochi Hand","#000000","center",false,false,-9.5],
      ["action","Browse",94,1074,284,72,67,"Gochi Hand","#000000","center",false,false,-9.5],
      ["action","About it",396,1136,278,72,80,"Gochi Hand","#000000","center",false,false,-9.5],
      ["action","Ask",395,1074,284,72,67,"Gochi Hand","#000000","center",false,false,-9.5],
      ["action","Hello",700,1136,278,72,80,"Gochi Hand","#000000","center",false,false,-9.5],
      ["action","Say",688,1074,284,72,67,"Gochi Hand","#000000","center",false,false,-9.5]
    ]
  },
  {
    id: "order-note",
    name: "CUSTOM ORDERS",
    kind: "hook",
    bg: "#fff9fc",
    rects: [
      [86,1210,908,2,"#78265f",0]
    ],
    pics: [
      ["custom",247,321,587,628],
      ["pad",115,750,186,186,-23],
      ["social",54,1075,324,132],
      ["social-save",853,1075,141,132],
      ["logo",776,0,304,304]
    ],
    words: [
      ["eyebrow","CUSTOM ORDERS",86,104,745,47,27,"Montserrat","#78265F","left",false,true],
      ["heading","Made for you",86,239,908,112,101,"Instrument Serif","#78265F","center",true,false],
      ["body","Thank you for choosing handmade.",86,957,908,68,43,"Josefin Sans","#78265F","center",false,false],
      ["instagram","@ecoclothpad",86,1236,435,56,32,"Josefin Sans","#78265F","left",false,false],
      ["website","wonder-pads.com",545,1236,449,56,32,"Josefin Sans","#78265F","right",false,false]
    ]
  },
  {
    id: "dispatch",
    name: "ORDER UPDATE",
    kind: "hook",
    bg: "#f8e6ef",
    rects: [
      [86,1210,908,2,"#361929",0]
    ],
    pics: [
      ["scooter",264,408,552,535],
      ["social",54,1075,324,132],
      ["social-save",853,1075,141,132],
      ["logo",776,0,304,304]
    ],
    words: [
      ["heading","On its way",86,239,908,112,101,"Instrument Serif","#361929","center",true,false],
      ["eyebrow","ORDER UPDATE",86,104,745,47,27,"Montserrat","#361929","left",false,true],
      ["body","Your parcel is heading out today.",86,997,908,68,43,"Josefin Sans","#361929","center",false,false],
      ["instagram","@ecoclothpad",86,1236,435,56,32,"Josefin Sans","#361929","left",false,false],
      ["website","wonder-pads.com",545,1236,449,56,32,"Josefin Sans","#361929","right",false,false]
    ]
  },
  {
    id: "market-invite",
    name: "Market",
    kind: "hook",
    bg: "#31513c",
    rects: [
      [68,257,944,803,"#fffaee",0],
      [86,1210,908,2,"#fff9fc",0]
    ],
    pics: [
      ["table",467,505,640,640],
      ["calendar",-18,183,321,321],
      ["social",54,1075,324,132],
      ["social-save",853,1075,141,132],
      ["logo",776,0,304,304]
    ],
    words: [
      ["eyebrow","WONDER PADS / POP-UP",86,104,745,47,27,"Montserrat","#FFF9FC","left",false,true],
      ["heading","Meet me at\nthe market",250,333,580,223,102,"DM Serif Display","#31513C","center",false,false],
      ["action","DATE & TIME",136,692,450,48,28,"Montserrat","#31513C","left",false,true],
      ["action","VENUE",136,879,450,48,28,"Montserrat","#31513C","left",false,true],
      ["instagram","@ecoclothpad",86,1236,435,56,32,"Josefin Sans","#FFF9FC","left",false,false],
      ["website","wonder-pads.com",545,1236,449,56,32,"Josefin Sans","#FFF9FC","right",false,false],
      ["eventDate","[Day]",136,745,450,51,40,"Montserrat","#31513c","left",false,false],
      ["eventTime","[Time]",136,805,450,51,40,"Montserrat","#31513c","left",false,false],
      ["eventVenue","[Venue and booth]",136,946,450,49,39,"Montserrat","#31513c","left",false,false]
    ]
  },
  {
    id: "fabrics",
    name: "NEW FABRICS",
    kind: "hook",
    bg: "#dde5d5",
    rects: [
      [86,1210,908,2,"#31513c",0]
    ],
    pics: [
      ["prints",336,500,408,408],
      ["social",54,1075,324,132],
      ["social-save",853,1075,141,132],
      ["logo",776,0,304,304]
    ],
    words: [
      ["eyebrow","NEW FABRICS",86,104,745,47,27,"Montserrat","#31513C","left",false,true],
      ["heading","Fresh prints\nfor custom pads",86,239,908,221,101,"Instrument Serif","#31513C","center",true,false],
      ["body","Choose your fabric at wonder-pads.com",86,957,908,68,43,"Josefin Sans","#31513C","center",false,false],
      ["instagram","@ecoclothpad",86,1236,435,56,32,"Josefin Sans","#31513C","left",false,false],
      ["website","wonder-pads.com",545,1236,449,56,32,"Josefin Sans","#31513C","right",false,false]
    ]
  },
  {
    id: "stock",
    name: "READY STOCK",
    kind: "hook",
    bg: "#fff9fc",
    rects: [
      [86,1210,908,2,"#78265f",0]
    ],
    pics: [
      ["cart",187,257,705,705],
      ["shop",584,588,183,235,-10],
      ["social",54,1075,324,132],
      ["social-save",853,1075,141,132],
      ["logo",776,0,304,304]
    ],
    words: [
      ["heading","Ready to ship",86,239,908,112,101,"Instrument Serif","#78265F","center",true,false],
      ["eyebrow","READY STOCK",86,104,745,47,27,"Montserrat","#78265F","left",false,true],
      ["body","See available sizes at wonder-pads.com",86,957,908,68,43,"Josefin Sans","#78265F","center",false,false],
      ["instagram","@ecoclothpad",86,1236,435,56,32,"Josefin Sans","#78265F","left",false,false],
      ["website","wonder-pads.com",545,1236,449,56,32,"Josefin Sans","#78265F","right",false,false]
    ]
  }
];

// Regions in the original 1080 x 1350 Canva exports. Always render from
// the source WebP so multiple edits never accumulate compression or tint.
const ctaPrints={
  'helpful-phone':['c4d1b7','254631',[325,235,762,490,'fffdf9','254631','fixed'],
    [482,618,880,667,'fffdf9','293d28','fixed']],
  'ask-me':['78265f','fffafc',[202,246,883,473],[251,1023,812,1075]],
  'wash-day':['dee5d5','31513c',[123,237,958,356],[260,955,819,1020]],
  'pick-print':['fffafc','31513c',[239,238,837,360],[115,951,966,1024]],
  'share-guide':['fffafc','78265f',[215,255,866,512],[254,972,826,1050]],
  'favourite-print':['dee5d5','31513c',[224,236,860,462],[241,954,841,1025]],
  'new-to-cloth':['f8e6ee','361929',[189,234,894,372],[144,954,935,1026]],
  handmade:['f8e6ee','78265f',[331,236,749,365],[105,990,976,1061]],
  booth:['fffafc','78265f',[275,234,811,365],[245,1014,836,1083]],
  save:['f8e9f3','303247',[289,468,791,724,'fffdfe'],[217,742,857,816,'fffdfe'],
    [427,1135,665,1204,'fffdfe'],[404,930,793,1025,'f5d6e7','58304e','badge']],
  question:['fbf8ee','582e4e',[258,478,824,681,'f7f0e5','582e4e','paper'],
    [216,1000,860,1074],[415,1127,672,1195],[396,822,848,891,'582e4e','f5d6e7','badge']],
  helpful:['f6ebda','303247',[297,564,783,800],[301,804,785,950],[346,1016,729,1093],
    [432,1206,826,1280,'e3d4ca','582e4e','paper']],
  engage:['fcf9fc','303247',[127,115,904,236],[168,277,906,370],
    [557,458,684,541,'dbc1dc','303247','badge'],[354,625,552,710,'b57d88','303247','badge'],
    [484,775,752,877,'dbe6d6','303247','badge'],[415,951,548,1034,'e3eaee','303247','badge'],
    [206,1207,490,1268,'8f425c','fffafc','badge'],[693,1207,970,1268,'8f425c','fffafc','badge']],
  'made-for-you':['f8e4ef','303247',[207,111,863,188,'ffffff','303247','fixed'],[90,1260,988,1332],
    [350,1037,726,1120,'582e4e','fffafc','badge']],
  'see-you-at-market':['e7dceb','303247',[241,648,836,767,'cec2ca','303247','paper'],
    [214,790,866,853,'cec2ca','303247','paper'],[359,1030,722,1110,'cec2ca','303247','paper']]
};
function ctaRgb(hex){
  const n=parseInt(hex.replace('#',''),16);
  return [n>>16,(n>>8)&255,n&255];
}
function ctaContrast(bg){
  const [r,g,b]=ctaRgb(bg).map(x=>x<=10?x/3294.6:((x/255+.055)/1.055)**2.4);
  return .2126*r+.7152*g+.0722*b>.19?'#321c30':'#fffafc';
}
function ctaTint(data,id,background,colour,auto=false){
  const [base,ink,...zones]=ctaPrints[id];
  const standard=['ask-me','wash-day','pick-print','share-guide','favourite-print','new-to-cloth','handmade','booth'].includes(id);
  if(standard)zones.push([66,97,790,162],[70,1200,1011,1299]);
  const bg=background&&ctaRgb(background), fg=colour&&ctaRgb(colour);
  const original=ctaRgb(base);
  const clamp=v=>Math.max(0,Math.min(1,v));
  const bands=zones.map(([x,y,x2,y2,b=base,t=ink,kind])=>{
    const paper=ctaRgb(b),text=ctaRgb(t);
    const luma=a=>(a[0]+2*a[1]+a[2])/4;
    const diff=luma(text)-luma(paper);
    return {x,y,x2,y2,kind,paper,text,diff,light:luma(paper),target:(kind==='badge'||kind==='paper'||kind==='fixed')&&auto?ctaRgb(ctaContrast(b)):fg};
  });
  for(let y=0;y<1350;y++){
    const row=bands.filter(z=>y>=z.y&&y<z.y2);
    for(let x=0;x<1080;x++){
      const i=(1080*y+x)*4;
      const r=data[i],g=data[i+1],b=data[i+2];
      let z;
      for(const entry of row)if(x>=entry.x&&x<entry.x2){z=entry;break;}
      if(z){
        const lum=(r+2*g+b)/4;
        const raw=(lum-z.light)/z.diff;
        const floor=z.kind==='paper'?.26:z.kind==='badge'?.12:.035;
        const alpha=clamp((raw-floor)/(0.96-floor));
        const target=z.target||z.text;
        for(let c=0;c<3;c++){
          if(z.kind&&z.kind!=='fixed'){
            if(fg)data[i+c]+=alpha*(target[c]-z.text[c]);
            if(bg&&id==='helpful'&&z.kind==='paper'&&alpha===0){
              const d=Math.max(Math.abs(r-original[0]),Math.abs(g-original[1]),Math.abs(b-original[2]));
              data[i+c]+=clamp((10-d)/5)*(bg[c]-original[c]);
            }
          }else{
            if(!bg||z.kind==='fixed'){
              if(fg)data[i+c]+=alpha*(target[c]-z.text[c]);
              continue;
            }
            const surface=bg;
            data[i+c]=surface[c]+alpha*(target[c]-surface[c]);
          }
        }
        continue;
      }
      if(!bg)continue;
      // Preserve the logo, white illustration panels and decorative cards.
      if(standard&&(x-929)**2+(y-133)**2<73**2)continue;
      if(id==='handmade'&&x>=236&&x<=844&&y>=371&&y<=980)continue;
      if(id==='booth'&&x>=240&&x<=840&&y>=375&&y<=978&&Math.hypot(Math.max(0,Math.abs(x-540)-237),Math.max(0,Math.abs(y-676)-238))<63)continue;
      if(id==='pick-print'&&x>=86&&x<693&&y>=366&&y<926)continue;
      if(id==='question'&&Math.hypot(Math.max(0,Math.abs(x-556)-90),Math.max(0,Math.abs(y-276)-61))<59)continue;
      if(id==='helpful'&&((x-258)**2+(y-284)**2<69**2))continue;
      // Only the sage surround is editable, not green details in the illustrations.
      if(id==='helpful-phone'&&(r!==196||g!==209||b!==183))continue;
      let ref=original,range=standard?18:10;
      if(id==='see-you-at-market'&&y>628&&y<1192&&x>145&&x<935)continue;
      
      if(id==='save'&&Math.hypot(Math.max(0,Math.abs(x-540)-384),Math.max(0,Math.abs(y-669)-479))<88){
        if(Math.hypot(Math.max(0,Math.abs(x-540)-224),y-975)<53)continue;
        
        ref=[255,253,254];
      }
      if(id==='made-for-you'&&x>105&&x<975&&y>106&&y<1232&&Math.hypot(Math.max(0,Math.abs(x-540)-341),Math.max(0,Math.abs(y-669)-469))<94)continue;
      const dist=Math.max(Math.abs(r-ref[0]),Math.abs(g-ref[1]),Math.abs(b-ref[2]));
      const a=clamp((range-dist)/(range-5));
      if(!a)continue;
      for(let c=0;c<3;c++)data[i+c]+=a*(bg[c]-ref[c]);
    }
  }
}
function ctaArtwork(canvas){
  return canvas.elements.find(el=>el.type==='image'&&!el.hidden&&
    Object.values(originalCtaImages).includes(el.ctaSource||el.src));
}
// The first slide is the cover, even after a reorder. Only copy a real fill.
function coverFill(project,canvas){
  const cover=project.canvases[0];
  if(!cover||cover.id===canvas.id)return null;
  const art=ctaArtwork(cover);
  const bg=art?.ctaColours?.bg || (cover.bg?.type==='color'&&cover.bg.value);
  return /^#[0-9a-f]{6}$/i.test(bg)?bg:null;
}
window.coverFill=coverFill;

function ctaMatch(project,canvas){
  const slides=project.canvases.filter(c=>c.id!==canvas.id&&!ctaArtwork(c));
  for(const c of [...slides].reverse()){
    const bg=c.bg?.value;
    if(c.bg?.type!=='color'||!/^#[0-9a-f]{6}$/i.test(bg))continue;
    const text=c.elements.find(e=>e.type==='text'&&!e.hidden&&!e.fromBrand&&/^#[0-9a-f]{6}$/i.test(e.color));
    return {bg,ink:text?.color||ctaContrast(bg),auto:!text,match:true};
  }
  return null;
}
function ctaColourPatch(src,draft,url){
  return draft.reset?{src,ctaSource:undefined,ctaColours:undefined}:
    {src:url,ctaSource:src,ctaColours:draft};
}
function studioTintUrl(image,id,paper,draft){
  const surface=document.createElement('canvas');
  surface.width=1080;surface.height=1350;
  const ctx=surface.getContext('2d');
  ctx.drawImage(image,0,0,1080,1350);
  const pixels=ctx.getImageData(0,0,1080,1350);
  ctaTint(pixels.data,id,draft.bg==='#'+paper?null:draft.bg,draft.ink,draft.auto||draft.match);
  ctx.putImageData(pixels,0,0);
  const url=surface.toDataURL('image/webp',.96);
  if(url==='data:,')throw Error('Encoding failed');
  return url;
}
async function studioTintArtwork(art,bg,ink){
  const src=art.ctaSource||art.src;
  const id=src.split('/').pop().replace('.webp','');
  const image=new Image();
  image.src=src;
  await image.decode();
  const draft={bg,ink,auto:true};
  return ctaColourPatch(src,draft,studioTintUrl(image,id,ctaPrints[id][0],draft));
}
function CtaColours({canvas,project,startWithCover=false}){
  const {dispatch,state}=useStore();
  const art=ctaArtwork(canvas);
  if(!art)return null;
  return <CtaColourPicker startWithCover={startWithCover} key={canvas.id+art.id} canvas={canvas} art={art} project={project}
    brand={state.brand} dispatch={dispatch}/>;
}
function CtaColourPicker({canvas,art,project,brand,dispatch,startWithCover}){
  const src=art.ctaSource||art.src;
  const id=src.split('/').pop().replace('.webp','');
  const [paper,print]=ctaPrints[id];
  const cover=coverFill(project,canvas);
  const original=art.ctaColours||{bg:'#'+paper,ink:'#'+print,auto:true};
  const [draft,setDraft]=React.useState(()=>startWithCover&&cover?{bg:cover,ink:original.ink,auto:false}:null);
  const [preview,setPreview]=React.useState(null);
  const [error,setError]=React.useState(false);
  const settings=draft||original;
  const {bg,ink,auto}=settings;
  const match=ctaMatch(project,canvas);
  React.useEffect(()=>{
    if(!draft||draft.reset)return;
    let cancelled=false;
    const image=new Image();
    const timer=setTimeout(()=>{
      image.onload=()=>{
        if(cancelled)return;
        try{
          const url=studioTintUrl(image,id,paper,draft);
          setPreview({draft,url});
        }catch{setError(true);}
      };
      image.onerror=()=>{if(!cancelled)setError(true);};
      image.src=src;
    },100);
    return ()=>{cancelled=true;clearTimeout(timer);};
  },[draft,src,id,paper]);
  function choose(value){setError(false);setDraft(value);}
  const ready=!!draft&&(draft.reset||preview?.draft===draft);
  function apply(){
    if(!ready)return;
    const next=ctaColourPatch(src,draft,preview?.url);
    dispatch({type:'update-canvas',id:canvas.id,patch:{
      elements:canvas.elements.map(e=>e.id===art.id?{...e,...next}:e),
      bg:{type:'color',value:bg}
    }});
    setDraft(null);setPreview(null);
  }
  const palette=[...new Set(['#f8e6ee','#dee5d5','#fff9ee','#78265f','#31513c','#361929','#ffffff',
    ...(brand.colors||[]).filter(c=>/^#[0-9a-f]{6}$/i.test(c))])];
  function row(label,value,change){
    return <div className="cta-paint-row">
      <label>{label}<input type="color" value={value} onChange={e=>change(e.target.value)}/></label>
      <div>{palette.map(c=><button type="button" key={c} aria-label={label+' '+c}
        aria-pressed={c.toLowerCase()===value.toLowerCase()} style={{backgroundColor:c}}
        onClick={()=>change(c)}/>)}</div>
    </div>;
  }
  return <section className="cta-paint" aria-label="CTA colours">
    <img alt="CTA colour preview" src={draft?.reset?src:draft&&preview?preview.url:art.src}/>
    <div className="cta-paint-tools">
      {row('Background',bg,value=>choose({bg:value,ink:auto?ctaContrast(value):ink,auto}))}
      {row('Text',ink,value=>choose({bg,ink:value,auto:false}))}
      <div className="cta-paint-actions">
        <button type="button" aria-pressed={auto} onClick={()=>choose({bg,ink:ctaContrast(bg),auto:true})}>Auto</button>
        {cover&&<button type="button" onClick={()=>choose({bg:cover,ink,auto:false})}>Match cover</button>}
        {match&&<button type="button" onClick={()=>choose(match)}>Match carousel</button>}
        <button type="button" onClick={()=>choose({bg:'#'+paper,ink:'#'+print,auto:true,reset:true})}>Original</button>
        <button type="button" disabled={!ready} onClick={apply}>Apply</button>
      </div>
      {draft&&!draft.reset&&!auto&&ctaContrast(bg)===ctaContrast(ink)&&<small>Low contrast? Try Auto.</small>}
      {error&&<small role="alert">Couldn’t load the original. Try again online.</small>}
    </div>
  </section>;
}
