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
  // Older cover pairs still request the retired print CTA.
  if(id==='find-your-print')id='favourite-print';
  return Object.hasOwn(originalCtaImages,id)?originalCtaImages[id]:null;}
function templatePreview(canvas,brand,layout,useText=false){
  if(originalCta(layout.id))useText=false;
  const elements=useText?canvas.elements.filter(el=>el.type==='text'&&!el.hidden&&!el.locked&&
    !el.fromBrand&&!el.brandSlot&&!el.qaCoverBadge&&!el.contentDecoration&&!el.ctaGroup&&
    !el.endpointDecoration&&!el.engagementAction&&(!el.closingPart||el.closingPart==='words')&&
    !['swipe','number','counter','engagementLabel','handles','handle','website','instagram'].includes(el.__role)&&
    el.text?.trim()).map(el=>({...el,closingSample:undefined})):[];
  if(layout.id==='market-day'||layout.id==='market-invite')
    elements.push(...canvas.elements.filter(el=>el.closingPart==='event'&&!el.hidden));
  return renderLayoutPreview({...canvas,elements,bg:{type:'color',value:layout.bg||'#ffffff'},
    colourLookId:null,topicId:null},brand,layout,{keepWords:useText});
}

function renderLayoutPreview(canvas, brand, layout, options) {
  try {
    const master=STUDIO_MASTERS.find(m=>m.id===layout.id);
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
  const masters=STUDIO_MASTERS.filter(m=>m.kind===kind&&m.id!=='find-your-print');
  existing=existing.filter(item=>item.id!=='find-your-print');
  const originals=new Map(existing.map(item=>[item.id,item]));
  return [...masters.map(m=>({...originals.get(m.id),id:m.id,name:m.name,studioMaster:true})),
    ...existing.filter(item=>!masters.some(m=>m.id===item.id))];
}

// Coordinates are in the original 1080 x 1350 Canva page.
// Only cover the printed headline when the user requests editable wording.
const studioCoverArt = {
  'large-text':['#dee5d5',150,370,780,336,130,'Chewy'],
  editorial:['#fffafc',45,340,945,420,170,'Instrument Serif','left',true],
  statement:['#78265f',80,290,920,500,138,'Josefin Sans','left'],
  framed:['#f8e6ee',65,280,950,480,137,'Libre Baskerville'],
  'order-note':['#fffafc',275,245,530,118,100,'Instrument Serif','center',true],
  dispatch:['#f8e6ee',300,238,480,135,102,'Instrument Serif','center',true],
  stock:['#fffafc',269,240,520,134,102,'Instrument Serif','center',true],
  fabrics:['#dee5d5',222,240,613,238,101,'Instrument Serif','center',true],
  'market-invite':['#fffaee',279,333,550,217,94,'DM Serif Display'],
  'market-day':['#fef9ed',164,395,738,129,117,'Instrument Serif','center',true]
};
function studioCoverCanvas(canvas,master,keepWords,generated){
  const [fill,x,y,w,h,size,font,align='center',italic=false]=studioCoverArt[master.id];
  const elements=[];
  const art=(type,opts)=>elements.push(newElement(type,{studioMaster:true,closingPart:'decoration',...opts}));
  art('image',{src:'cover-art/'+master.id+'.webp',x:0,y:0,w:1080,h:1350,locked:true});
  const mask=(x,y,w,h,fill)=>art('rect',{x,y,w,h,fill,radius:0,locked:true});
  function field(role,text,x,y,w,h,fontSize,fontFamily,color,align,italic=false,bold=false){
    const el=newElement('text',{text,x,y,w,h,fontSize,fontFamily,color,align,italic,
      fontWeight:bold?700:400,lineHeight:1.06,letterSpacing:0,__role:role,
      studioMaster:true,closingPart:role==='heading'?'words':'event'});
    while(el.fontSize>12&&textLayout(el).height>h)el.fontSize--;
    el.h=textLayout(el).height;
    el.y+=(h-el.h)/2;
    elements.push(el);
  }
  if(keepWords||generated){
    const words=canvas.elements.filter(e=>e.type==='text'&&!e.hidden&&!e.locked&&!e.fromBrand&&
      !e.endpointDecoration&&(!e.closingPart||e.closingPart==='words')&&e.text?.trim()&&
      !['eyebrow','number','counter','swipe','website','instagram','handle'].includes(e.__role));
    const hook=words.find(e=>e.__role==='heading')||words[0];
    const sample=master.words.find(row=>row[0]==='heading');
    mask(x,y,w,h,fill);
    field('heading',hook?.text||sample[1],x+8,y,w-16,h,size,font,sample[8],align,italic);
  }
  if(master.id==='market-day'){
    mask(221,281,490,60,'#dae6d7');
    mask(94,880,145,68,fill);
  }
  for(const [role,sample,fx,fy,fw,fh,fs,family,ink,alignment,slant,bold] of master.words){
    if(!role.startsWith('event'))continue;
    const previous=canvas.elements.find(e=>e.closingPart==='event'&&e.__role===role);
    field(role,previous?.text||sample,fx,fy,master.id==='market-invite'?385:fw,fh,fs,
      master.id==='market-day'?'Libre Baskerville':family,ink,alignment,slant,bold);
  }
  return {...canvas,bg:{type:'color',value:master.bg},mobileLayoutId:master.id,
    closingLayoutId:null,occasionLayoutId:master.id,
    elements:resizeSlideToFit({w:1080,h:1350,elements},canvas).elements};
}

function studioMasterCanvas(canvas,brand,master,{keepWords=false,generated=false}={}) {
  if(master.kind==='hook'&&Object.hasOwn(studioCoverArt,master.id)&&!generated)
    return studioCoverCanvas(canvas,master,keepWords,generated);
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
  for(const [x,y,w,h,fill,radius] of master.rects)add('rect',{x,y,w,h,fill,radius});
  for(const [id,x,y,w,h] of master.pics){
    if(id==='logo'){
      if(brand.logo)add('image',{x,y,w,h,src:brand.logo,role:'logo',radius:9999,fromBrand:true});
      continue;
    }
    const item=FLORAL_STICKERS.find(a=>a.id===id);
    if(!item)continue;
    const width=Math.min(w,h*item.width/item.height);
    add('image',illustrationPatch(item,x+(w-width)/2,y+(h-width*item.height/item.width)/2,width));
  }
  const slots=new Set(master.words.map(row=>row[0]));
  if(!hookOnly&&eyebrow&&!slots.has('eyebrow'))retained.push(eyebrow);
  const rows=!hookOnly&&master.id==='market-invite'&&body.length
    ? [...master.words,['body','',114,557,466,123,36,'Montserrat','#31513c','left',false,false]]
    : master.words;
  for(const [role,sample,x,y,w,h,size,fontFamily,color,align,italic,bold] of rows){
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
      const text=source?.text||(contact&&brand.handles?.find(entry=>entry.platform===role)?.value)||sample;
      const el=newElement('text',{...source,text,x,y:y+index*available,w,h:available,fontFamily,fontSize:size,
        fontWeight:bold?700:400,color,align,italic,lineHeight:1.1,letterSpacing:0,rot:0,
        __role:source?.__role||role,studioMaster:true,closingPart:eventField?'event':editable?'words':contact?'handle':'action',
        closingSample:source?undefined:sample,endpointDecoration:!editable&&!eventField,
        ...(contact?{fromBrand:true,brandSlot:role}:{})});
      while(el.fontSize>12&&textLayout(el).height>available+3)el.fontSize--;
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

const STUDIO_MASTERS = [
  {"id": "large-text", "name": "Large text", "kind": "hook", "bg": "#dde5d5", "rects": [[86, 1210, 908, 2, "#31513c", 0]], "pics": [["logo", 856, 60, 146, 146]], "words": [["eyebrow", "CLOTH PAD GUIDE", 86, 111, 745, 34, 27, "Montserrat", "#31513c", "left", false, true], ["heading", "Which side goes\nagainst your skin?", 86, 318, 908, 238, 110, "Instrument Serif", "#31513c", "center", true, false], ["body", "A simple guide to wearing\nyour first cloth pad.", 86, 795, 908, 126, 50, "Montserrat", "#31513c", "center", false, false], ["instagram", "@ecoclothpad", 86, 1246, 435, 40, 32, "Montserrat", "#31513c", "left", false, false], ["website", "wonder-pads.com", 545, 1246, 449, 40, 32, "Montserrat", "#31513c", "right", false, false]]},
  {"id": "editorial", "name": "Editorial", "kind": "hook", "bg": "#fff9fc", "rects": [[86, 1210, 908, 2, "#78265f", 0]], "pics": [["logo", 856, 60, 146, 146]], "words": [["eyebrow", "FROM MY SEWING TABLE", 86, 111, 745, 34, 27, "Montserrat", "#78265f", "left", false, true], ["heading", "Why I make\npads to order", 86, 275, 883, 331, 145, "Instrument Serif", "#78265f", "left", true, false], ["body", "Two people can wear the same size\nand still want a different fit.", 86, 675, 908, 118, 47, "Montserrat", "#78265f", "left", false, false], ["instagram", "@ecoclothpad", 86, 1246, 435, 40, 32, "Montserrat", "#78265f", "left", false, false], ["website", "wonder-pads.com", 545, 1246, 449, 40, 32, "Montserrat", "#78265f", "right", false, false]]},
  {"id": "statement", "name": "Statement", "kind": "hook", "bg": "#78265f", "rects": [[86, 1210, 908, 2, "#fff9fc", 0]], "pics": [["logo", 856, 60, 146, 146]], "words": [["eyebrow", "Q&A / FIT", 86, 111, 745, 34, 27, "Montserrat", "#fff9fc", "left", false, true], ["heading", "Longer pads.\nMore coverage.\nBetter fit?", 86, 335, 908, 352, 105, "Instrument Serif", "#fff9fc", "left", true, false], ["body", "What actually keeps a pad in place?", 86, 831, 777, 56, 47, "Montserrat", "#fff9fc", "left", false, false], ["instagram", "@ecoclothpad", 86, 1246, 435, 40, 32, "Montserrat", "#fff9fc", "left", false, false], ["website", "wonder-pads.com", 545, 1246, 449, 40, 32, "Montserrat", "#fff9fc", "right", false, false]]},
  {"id": "framed", "name": "Framed", "kind": "hook", "bg": "#f8e6ef", "rects": [[32, 32, 1016, 3, "#78265f", 0], [32, 1315, 1016, 3, "#78265f", 0], [32, 32, 3, 1286, "#78265f", 0], [1045, 32, 3, 1286, "#78265f", 0], [86, 1210, 908, 2, "#361929", 0]], "pics": [["logo", 856, 60, 146, 146]], "words": [["eyebrow", "THE FIT GUIDE", 86, 111, 745, 34, 27, "Montserrat", "#361929", "left", false, true], ["heading", "Your pace.\nYour period.\nYour choice.", 86, 275, 908, 460, 142, "Instrument Serif", "#361929", "center", true, false], ["body", "Handmade in Singapore", 86, 908, 908, 53, 42, "Montserrat", "#361929", "center", false, false], ["instagram", "@ecoclothpad", 86, 1246, 435, 40, 32, "Montserrat", "#361929", "left", false, false], ["website", "wonder-pads.com", 545, 1246, 449, 40, 32, "Montserrat", "#361929", "right", false, false]]},
  {"id": "wash-day", "name": "Save this for wash day", "kind": "cta", "bg": "#dde5d5", "rects": [[86, 1210, 908, 2, "#31513c", 0]], "pics": [["logo", 856, 60, 146, 146], ["wp-recovered-period-wash-schedule-calendar", 215, 374, 650, 555]], "words": [["eyebrow", "PAD CARE", 86, 111, 745, 34, 27, "Montserrat", "#31513c", "left", false, true], ["heading", "Save this for wash day", 74, 238, 932, 121, 101, "Instrument Serif", "#31513c", "center", true, false], ["body", "Keep the care steps handy.", 86, 965, 908, 54, 43, "Montserrat", "#31513c", "center", false, false], ["instagram", "@ecoclothpad", 86, 1246, 435, 40, 32, "Montserrat", "#31513c", "left", false, false], ["website", "wonder-pads.com", 545, 1246, 449, 40, 32, "Montserrat", "#31513c", "right", false, false]]},
  {"id": "ask-me", "name": "What would you like to ask me?", "kind": "cta", "bg": "#78265f", "rects": [[86, 1210, 908, 2, "#fff9fc", 0]], "pics": [["logo", 856, 60, 146, 146], ["wp-social-question-mark-bubble-botanical", 240, 515, 600, 480]], "words": [["eyebrow", "Q&A", 86, 111, 745, 34, 27, "Montserrat", "#fff9fc", "left", false, true], ["heading", "What would you\nlike to ask me?", 86, 242, 908, 253, 112, "Instrument Serif", "#fff9fc", "center", true, false], ["body", "Leave your question below.", 70, 1025, 908, 54, 43, "Montserrat", "#fff9fc", "center", false, false], ["instagram", "@ecoclothpad", 86, 1246, 435, 40, 32, "Montserrat", "#fff9fc", "left", false, false], ["website", "wonder-pads.com", 545, 1246, 449, 40, 32, "Montserrat", "#fff9fc", "right", false, false]]},
  {"id": "new-to-cloth", "name": "New to cloth pads?", "kind": "cta", "bg": "#f8e6ef", "rects": [[86, 1210, 908, 2, "#361929", 0]], "pics": [["logo", 856, 60, 146, 146], ["floral-stack-of-cloth-pads-corrected-shapes", 200, 367, 680, 570]], "words": [["eyebrow", "CLOTH PAD GUIDE", 86, 111, 745, 34, 27, "Montserrat", "#361929", "left", false, true], ["heading", "New to cloth pads?", 86, 236, 908, 109, 101, "Instrument Serif", "#361929", "center", true, false], ["body", "Follow @ecoclothpad for practical tips.", 86, 965, 908, 54, 43, "Montserrat", "#361929", "center", false, false], ["instagram", "@ecoclothpad", 86, 1246, 435, 40, 32, "Montserrat", "#361929", "left", false, false], ["website", "wonder-pads.com", 545, 1246, 449, 40, 32, "Montserrat", "#361929", "right", false, false]]},
  {"id": "share-guide", "name": "Know someone trying cloth?", "kind": "cta", "bg": "#fff9fc", "rects": [[86, 1210, 908, 2, "#78265f", 0]], "pics": [["logo", 856, 60, 146, 146], ["watercolor-share", 245, 520, 590, 445]], "words": [["eyebrow", "STARTING OUT", 86, 111, 745, 34, 27, "Montserrat", "#78265f", "left", false, true], ["heading", "Know someone\ntrying cloth?", 86, 258, 908, 242, 112, "Instrument Serif", "#78265f", "center", true, false], ["body", "Share this guide with them.", 86, 989, 908, 54, 43, "Montserrat", "#78265f", "center", false, false], ["instagram", "@ecoclothpad", 86, 1246, 435, 40, 32, "Montserrat", "#78265f", "left", false, false], ["website", "wonder-pads.com", 545, 1246, 449, 40, 32, "Montserrat", "#78265f", "right", false, false]]},
  {"id": "pick-print", "name": "Pick your print", "kind": "cta", "bg": "#fff9fc", "rects": [[86, 1210, 908, 2, "#31513c", 0]], "pics": [["logo", 856, 60, 146, 146], ["wp-original-pastel-handmade-sewing-machine-scene", 86, 360, 590, 570], ["floral-cotton-print-fabric-swatch-fan", 685, 540, 263, 263]], "words": [["eyebrow", "FROM MY SEWING TABLE", 86, 111, 745, 34, 27, "Montserrat", "#31513c", "left", false, true], ["heading", "Pick your print", 86, 236, 908, 109, 101, "Instrument Serif", "#31513c", "center", true, false], ["body", "Explore the collection at wonder-pads.com", 86, 965, 908, 54, 43, "Montserrat", "#31513c", "center", false, false], ["instagram", "@ecoclothpad", 86, 1246, 435, 40, 32, "Montserrat", "#31513c", "left", false, false], ["website", "wonder-pads.com", 545, 1246, 449, 40, 32, "Montserrat", "#31513c", "right", false, false]]},
  {"id": "handmade", "name": "Thank you", "kind": "cta", "bg": "#f8e6ef", "rects": [[86, 1210, 908, 2, "#78265f", 0]], "pics": [["logo", 856, 60, 146, 146], ["watercolor-thank-you", 240, 365, 600, 610]], "words": [["eyebrow", "HANDMADE IN SINGAPORE", 86, 111, 745, 34, 27, "Montserrat", "#78265f", "left", false, true], ["heading", "Thank you", 86, 236, 908, 109, 101, "Instrument Serif", "#78265f", "center", true, false], ["body", "Your order keeps my sewing machine busy.", 86, 1005, 908, 54, 43, "Montserrat", "#78265f", "center", false, false], ["instagram", "@ecoclothpad", 86, 1246, 435, 40, 32, "Montserrat", "#78265f", "left", false, false], ["website", "wonder-pads.com", 545, 1246, 449, 40, 32, "Montserrat", "#78265f", "right", false, false]]},
  {"id": "favourite-print", "name": "Which print would you pick?", "kind": "cta", "bg": "#dde5d5", "rects": [[86, 1210, 908, 2, "#31513c", 0]], "pics": [["logo", 856, 60, 146, 146], ["floral-cotton-print-fabric-swatch-fan", 210, 473, 660, 465]], "words": [["eyebrow", "CUSTOM ORDERS", 86, 111, 745, 34, 27, "Montserrat", "#31513c", "left", false, true], ["heading", "Which print\nwould you pick?", 86, 236, 908, 218, 101, "Instrument Serif", "#31513c", "center", true, false], ["body", "Tell me your favourite below.", 86, 965, 908, 54, 43, "Montserrat", "#31513c", "center", false, false], ["instagram", "@ecoclothpad", 86, 1246, 435, 40, 32, "Montserrat", "#31513c", "left", false, false], ["website", "wonder-pads.com", 545, 1246, 449, 40, 32, "Montserrat", "#31513c", "right", false, false]]},
  {"id": "booth", "name": "See you there!", "kind": "cta", "bg": "#fff9fc", "rects": [[86, 1210, 908, 2, "#78265f", 0]], "pics": [["logo", 856, 60, 146, 146], ["watercolor-pop-up-booth", 240, 375, 600, 600]], "words": [["eyebrow", "POP-UP MARKET", 86, 111, 745, 34, 27, "Montserrat", "#78265f", "left", false, true], ["heading", "See you there!", 86, 236, 908, 109, 101, "Instrument Serif", "#78265f", "center", true, false], ["body", "Come say hello at my booth.", 86, 1027, 908, 54, 43, "Montserrat", "#78265f", "center", false, false], ["instagram", "@ecoclothpad", 86, 1246, 435, 40, 32, "Montserrat", "#78265f", "left", false, false], ["website", "wonder-pads.com", 545, 1246, 449, 40, 32, "Montserrat", "#78265f", "right", false, false]]},
  {"id": "save", "name": "Save for later", "kind": "cta", "bg": "#f8e9f4", "rects": [[68, 102, 944, 1145, "#fffdfd", 48], [258, 922, 564, 110, "#f2d4e8", 55]], "pics": [["wp-social-blush-floral-save-bookmark", 415, 192, 250, 250]], "words": [["heading", "Save this\nfor later", 140, 472, 800, 240, 105, "DM Serif Display", "#303247", "center", false, false], ["body", "Keep this handy for your next cycle.", 90, 751, 900, 45, 41, "Montserrat", "#303247", "center", false, false], ["action", "Save this post", 326, 948, 469, 53, 48, "Montserrat", "#592f50", "center", false, true], ["instagram", "@ecoclothpad", 90, 1150, 900, 40, 36, "Montserrat", "#303247", "center", false, true]]},
  {"id": "question", "name": "Question", "kind": "cta", "bg": "#fbf8ee", "rects": [[223, 775, 635, 162, "#592f50", 80]], "pics": [["watercolor-comment", 310, 108, 460, 330]], "words": [["instagram", "@ecoclothpad", 437, 1138, 242, 48, 40, "Montserrat", "#592f50", "center", false, true], ["heading", "What do you think?", 134, 464, 811, 222, 97, "DM Serif Display", "#592f50", "center", false, true], ["body", "I’d love to hear what works for you.", 90, 1012, 900, 45, 41, "Montserrat", "#592f50", "center", false, false], ["action", "Tell me in the comments", 255, 834, 570, 49, 41, "Montserrat", "#f2d4e8", "center", false, true]]},
  {id:'helpful-phone',name:'Helpful · Phone & sewing tag',kind:'cta',bg:'#c4d1b7',rects:[],pics:[],words:[]},
  {"id": "helpful", "name": "Helpful", "kind": "cta", "bg": "#dce5ef", "rects": [[95, 35, 890, 1090, "#fffdf9", 300]], "pics": [["wp-recovered-follow-like-share-phone", 250, 55, 580, 488]], "words": [["heading", "Found this\nhelpful?", 261, 563, 558, 224, 98, "DM Serif Display", "#303247", "center", false, true], ["body", "Follow for more cloth pad tips from my sewing table.", 150, 802, 780, 130, 39, "Montserrat", "#303247", "center", false, false], ["instagram", "@ecoclothpad", 419, 1029, 242, 48, 40, "Montserrat", "#303247", "center", false, true], ["website", "Wonder-pads.com", 434, 1207, 389, 72, 60, "Montserrat", "#592f50", "center", false, true]]},
  {"id": "engage", "name": "Engagement", "kind": "cta", "bg": "#fcf8fc", "rects": [[388, 435, 324, 138, "#dcc0df", 69], [342, 602, 373, 120, "#b6808a", 60], [348, 759, 415, 138, "#dae6d6", 69], [409, 936, 263, 120, "#e0e9ef", 60]], "pics": [["wp-social-like-heart-simple", 405, 455, 80, 80], ["wp-social-share-paper-plane-simple", 590, 615, 80, 80], ["wp-social-comment-bubble-simple", 365, 780, 80, 80], ["wp-social-save-bookmark-simple", 567, 954, 80, 80]], "words": [["body", "A little support goes a long way.", 187, 284, 706, 67, 55, "Montserrat", "#303247", "left", false, false], ["action", "Like", 566, 453, 131, 80, 67, "Montserrat", "#303247", "left", false, false], ["action", "Share", 366, 626, 184, 80, 67, "Montserrat", "#303247", "left", false, true], ["action", "Comment", 488, 789, 289, 80, 67, "Montserrat", "#303247", "left", false, true], ["action", "Save", 425, 961, 115, 69, 58, "Montserrat", "#303247", "left", false, true], ["heading", "Enjoying my content?", 60, 108, 960, 125, 104, "DM Serif Display", "#303247", "left", false, true]]},
  {"id": "made-for-you", "name": "Made for you, with love", "kind": "cta", "bg": "#f8e4ef", "rects": [[-240, -240, 590, 590, "#e6d3e6", 80], [745, 1030, 640, 640, "#dae6d6", 80], [105, 106, 870, 1125, "#fffdf9", 48], [290, 1010, 500, 119, "#f8e4ef", 59]], "pics": [["watercolor-thank-you", 340, 150, 400, 390]], "words": [["heading", "Made for you,\nwith love", 132, 551, 816, 205, 93, "DM Serif Display", "#303247", "center", false, true], ["body", "Thank you for supporting my little\nsewing shop.", 140, 823, 800, 84, 38, "Montserrat", "#303247", "center", false, false], ["instagram", "@ecoclothpad", 90, 1046, 900, 38, 35, "Montserrat", "#303247", "center", false, true]]},
  {"id": "find-your-print", "name": "Which print would you pick?", "kind": "cta", "bg": "#e6eaf2", "rects": [[-240, -240, 590, 590, "#e6d3e6", 80], [745, 1030, 640, 640, "#dae6d6", 80], [105, 106, 870, 1125, "#fffdf9", 48], [290, 1010, 500, 119, "#e6eaf2", 59]], "pics": [["floral-cotton-print-fabric-swatch-fan", 374, 151, 332, 332]], "words": [["heading", "Which print\nwould you pick?", 132, 551, 816, 205, 93, "DM Serif Display", "#303247", "center", false, true], ["body", "Tell me below or browse the prints\nonline.", 140, 823, 800, 84, 38, "Montserrat", "#303247", "center", false, false], ["website", "wonder-pads.com", 90, 1046, 900, 38, 35, "Montserrat", "#303247", "center", false, true]]},
  {"id": "see-you-at-market", "name": "See you there!", "kind": "cta", "bg": "#e6dbeb", "rects": [[105, 70, 870, 1110, "#fffdf9", 80], [290, 1010, 500, 119, "#e6ebdd", 59]], "pics": [["watercolor-pop-up-booth", 256, 125, 569, 494]], "words": [["heading", "See you there!", 132, 637, 816, 102, 93, "DM Serif Display", "#303247", "center", false, true], ["body", "Save the details or send them to a friend.", 140, 798, 800, 42, 38, "Montserrat", "#303247", "center", false, false], ["instagram", "@ecoclothpad", 290, 1036, 500, 63, 53, "Montserrat", "#303247", "center", false, true]]},
  {"id": "market-day", "name": "Pop-up market", "kind": "hook", "bg": "#526650", "rects": [[72, 180, 936, 906, "#fff9ee", 48], [126, 268, 828, 86, "#dae6d6", 48], [86, 1049, 295, 196, "#f2d6e4", 80], [102, 1056, 263, 2, "#8b927f", 0], [392, 1047, 295, 196, "#e7e9da", 80], [408, 1056, 263, 2, "#8b927f", 0], [698, 1047, 295, 196, "#e6dbeb", 80], [714, 1056, 263, 2, "#8b927f", 0]], "pics": [["watercolor-pop-up-booth", 556, 500, 440, 525], ["logo", 40, 25, 130, 130]], "words": [["instagram", "@ecoclothpad", 454, 66, 554, 54, 49, "Montserrat", "#fff9ee", "right", false, true], ["eventDate", "Date -", 149, 290, 379, 42, 35, "Montserrat", "#374836", "center", false, true], ["eventTime", "Time -", 552, 290, 379, 42, 35, "Montserrat", "#374836", "center", false, true], ["heading", "Save the date", 102, 389, 870, 146, 133, "DM Serif Display", "#303247", "center", true, false], ["body", "Come say hello and see the pads in person.", 105, 595, 434, 248, 74, "Montserrat", "#303247", "left", false, true], ["eventVenue", "Venue", 108, 889, 430, 51, 43, "Montserrat", "#303247", "left", false, false], ["action", "Prints", 92, 1142, 278, 56, 80, "Montserrat", "#000000", "center", false, false], ["action", "Browse", 94, 1080, 284, 56, 67, "Montserrat", "#000000", "center", false, false], ["action", "About it", 396, 1142, 278, 56, 80, "Montserrat", "#000000", "center", false, false], ["action", "Ask", 395, 1080, 284, 56, 67, "Montserrat", "#000000", "center", false, false], ["action", "Hello", 700, 1142, 278, 56, 80, "Montserrat", "#000000", "center", false, false], ["action", "Say", 688, 1080, 284, 56, 67, "Montserrat", "#000000", "center", false, false]]},
  {"id": "order-note", "name": "CUSTOM ORDERS", "kind": "hook", "bg": "#fff9fc", "rects": [[86, 1210, 908, 2, "#78265f", 0]], "pics": [["logo", 831, 45, 203, 203], ["watercolor-thank-you", 247, 363, 587, 576]], "words": [["eyebrow", "CUSTOM ORDERS", 86, 111, 745, 34, 27, "Montserrat", "#78265f", "left", false, true], ["heading", "Made for you", 86, 236, 908, 109, 101, "Instrument Serif", "#78265f", "center", true, false], ["body", "Thank you for choosing handmade.", 86, 965, 908, 54, 43, "Montserrat", "#78265f", "center", false, false], ["instagram", "@ecoclothpad", 86, 1246, 435, 40, 32, "Montserrat", "#78265f", "left", false, false], ["website", "wonder-pads.com", 545, 1246, 449, 40, 32, "Montserrat", "#78265f", "right", false, false]]},
  {"id": "dispatch", "name": "ORDER UPDATE", "kind": "hook", "bg": "#f8e6ef", "rects": [[86, 1210, 908, 2, "#361929", 0]], "pics": [["logo", 831, 32, 230, 230], ["delivery-scooter", 214, 365, 653, 610]], "words": [["eyebrow", "ORDER UPDATE", 86, 111, 745, 34, 27, "Montserrat", "#361929", "left", false, true], ["heading", "On its way", 86, 236, 908, 109, 101, "Instrument Serif", "#361929", "center", true, false], ["body", "Your parcel is heading out today.", 86, 1005, 908, 54, 43, "Montserrat", "#361929", "center", false, false], ["instagram", "@ecoclothpad", 86, 1246, 435, 40, 32, "Montserrat", "#361929", "left", false, false], ["website", "wonder-pads.com", 545, 1246, 449, 40, 32, "Montserrat", "#361929", "right", false, false]]},
  {"id": "market-invite", "name": "Market", "kind": "hook", "bg": "#31513c", "rects": [[68, 257, 944, 803, "#fffaee", 48], [86, 1210, 908, 2, "#fff9fc", 0]], "pics": [["logo", 836, 32, 225, 225], ["watercolor-pop-up-booth", 590, 543, 406, 490]], "words": [["eyebrow", "WONDER PADS / POP-UP", 86, 111, 745, 34, 27, "Montserrat", "#fff9fc", "left", false, true], ["heading", "Meet me at\nthe market", 86, 330, 908, 220, 102, "DM Serif Display", "#31513c", "center", false, false], ["action", "DATE & TIME", 136, 699, 450, 35, 28, "Montserrat", "#31513c", "left", false, true], ["eventDate", "[Day]", 136, 745, 450, 51, 40, "Montserrat", "#31513c", "left", false, false], ["eventTime", "[Time]", 136, 805, 450, 51, 40, "Montserrat", "#31513c", "left", false, false], ["action", "VENUE", 136, 886, 450, 35, 28, "Montserrat", "#31513c", "left", false, true], ["eventVenue", "[Venue and booth]", 136, 946, 450, 49, 39, "Montserrat", "#31513c", "left", false, false], ["instagram", "@ecoclothpad", 86, 1246, 435, 40, 32, "Montserrat", "#fff9fc", "left", false, false], ["website", "wonder-pads.com", 545, 1246, 449, 40, 32, "Montserrat", "#fff9fc", "right", false, false]]},
  {"id": "fabrics", "name": "NEW FABRICS", "kind": "hook", "bg": "#dde5d5", "rects": [[86, 1210, 908, 2, "#31513c", 0]], "pics": [["logo", 831, 36, 218, 218], ["floral-cotton-print-fabric-swatch-fan", 336, 500, 408, 408]], "words": [["eyebrow", "NEW FABRICS", 86, 111, 745, 34, 27, "Montserrat", "#31513c", "left", false, true], ["heading", "Fresh prints\nfor custom pads", 86, 236, 908, 218, 101, "Instrument Serif", "#31513c", "center", true, false], ["body", "Choose your fabric at wonder-pads.com", 86, 965, 908, 54, 43, "Montserrat", "#31513c", "center", false, false], ["instagram", "@ecoclothpad", 86, 1246, 435, 40, 32, "Montserrat", "#31513c", "left", false, false], ["website", "wonder-pads.com", 545, 1246, 449, 40, 32, "Montserrat", "#31513c", "right", false, false]]},
  {"id": "stock", "name": "READY STOCK", "kind": "hook", "bg": "#fff9fc", "rects": [[86, 1210, 908, 2, "#78265f", 0]], "pics": [["logo", 831, 36, 218, 218], ["watercolor-ready-stock", 245, 363, 586, 586]], "words": [["eyebrow", "READY STOCK", 86, 111, 745, 34, 27, "Montserrat", "#78265f", "left", false, true], ["heading", "Ready to ship", 86, 236, 908, 109, 101, "Instrument Serif", "#78265f", "center", true, false], ["body", "See available sizes at wonder-pads.com", 86, 965, 908, 54, 43, "Montserrat", "#78265f", "center", false, false], ["instagram", "@ecoclothpad", 86, 1246, 435, 40, 32, "Montserrat", "#78265f", "left", false, false], ["website", "wonder-pads.com", 545, 1246, 449, 40, 32, "Montserrat", "#78265f", "right", false, false]]}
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
function CtaColours({canvas,project}){
  const {dispatch,state}=useStore();
  const art=ctaArtwork(canvas);
  if(!art)return null;
  return <CtaColourPicker key={canvas.id+art.id} canvas={canvas} art={art} project={project}
    brand={state.brand} dispatch={dispatch}/>;
}
function CtaColourPicker({canvas,art,project,brand,dispatch}){
  const src=art.ctaSource||art.src;
  const id=src.split('/').pop().replace('.webp','');
  const [paper,print]=ctaPrints[id];
  const [draft,setDraft]=React.useState(null);
  const [preview,setPreview]=React.useState(null);
  const [error,setError]=React.useState(false);
  const settings=draft||art.ctaColours||{bg:'#'+paper,ink:'#'+print,auto:true};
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
          const surface=document.createElement('canvas');
          surface.width=1080;surface.height=1350;
          const ctx=surface.getContext('2d');
          ctx.drawImage(image,0,0,1080,1350);
          const pixels=ctx.getImageData(0,0,1080,1350);
          ctaTint(pixels.data,id,draft.bg==='#'+paper?null:draft.bg,draft.ink,draft.auto||draft.match);
          ctx.putImageData(pixels,0,0);
          const url=surface.toDataURL('image/webp',.96);
          if(url==='data:,')throw Error('Encoding failed');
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
        {match&&<button type="button" onClick={()=>choose(match)}>Match carousel</button>}
        <button type="button" onClick={()=>choose({bg:'#'+paper,ink:'#'+print,auto:true,reset:true})}>Original</button>
        <button type="button" disabled={!ready} onClick={apply}>Apply</button>
      </div>
      {draft&&!draft.reset&&!auto&&ctaContrast(bg)===ctaContrast(ink)&&<small>Low contrast? Try Auto.</small>}
      {error&&<small role="alert">Couldn’t load the original. Try again online.</small>}
    </div>
  </section>;
}
