// Closing layouts use the same elements, text measurement and preview renderer as the editor.
const CLOSING_LAYOUTS = [
  {"id": "save", "name": "Wash day", "title": "Save this for wash day", "body": "Keep the care steps handy.", "tag": "PAD CARE", "bg": "#dde5d5", "ink": "#31513c", "size": 101, "y": 238, "bodyY": 965, "art": [["wash.png", 216, 299, 649]]},
  {"id": "question", "name": "Ask me", "title": "What would you\nlike to ask me?", "body": "Leave your question below.", "tag": "Q&A", "bg": "#78265f", "ink": "#fff9fc", "size": 112, "y": 242, "bodyY": 1025, "art": [["bubble.png", 739, 684, 307], ["ask.png", 114, 420, 599]]},
  {"id": "helpful", "name": "Follow", "title": "New to cloth pads?", "body": "Follow @ecoclothpad for practical tips.", "tag": "CLOTH PAD GUIDE", "bg": "#f8e6ef", "ink": "#361929", "size": 101, "y": 236, "bodyY": 965, "art": [["box.png", 127, 262, 825]]},
  {"id": "engage", "name": "Share", "title": "Know someone\ntrying cloth?", "body": "Share this guide with them.", "tag": "STARTING OUT", "bg": "#fff9fc", "ink": "#78265f", "size": 112, "y": 258, "bodyY": 989, "art": [["book.png", 223, 408, 635]]},
  {"id": "photo", "name": "Pick your print", "title": "Pick your print", "body": "Explore the collection at wonder-pads.com", "tag": "FROM MY SEWING TABLE", "bg": "#fff9fc", "ink": "#31513c", "size": 101, "y": 236, "bodyY": 965, "art": [["prints.jpg", 86, 316, 608], ["swatch", 672, 518, 274]]},
];
const CLOSING_SOCIAL_ICONS = [
  { name: 'heart', label: 'Like' },
  { name: 'send', label: 'Share' },
  { name: 'chat', label: 'Comment' },
  { name: 'bookmark', label: 'Save' },
];

// Canva coordinates use a 1080 × 1350 artboard. Keep every part editable.
function closingLayoutCanvas(canvas, brand, layout, {keepWords=false} = {}) {
  const elements = [];
  const add = (type, props) => elements.push(newElement(type,{closingPart:'decoration', ...props}));
  const old = canvas.elements;
  const copy = old.filter(el => el.type === 'text' && !el.locked && !el.fromBrand && !el.brandSlot &&
    !el.qaCoverBadge && !el.endpointDecoration && !el.contentDecoration && !el.engagementAction &&
    (!el.closingPart || el.closingPart === 'words') &&
    !['swipe','number','counter','engagementLabel'].includes(el.__role));
  // Replace only intact generated pairs when explicitly choosing another closing.
  const defaults = new Map([
    ['A little more comfort, your way.', ["Follow @ecoclothpad for more cloth pad tips.\nShare this with a friend who might find it helpful.\n\nExplore ready-to-ship pads and fabrics:\nwonder-pads.com\n\nNeed help choosing? Message me, I’m happy to help.","Follow @ecoclothpad for more cloth pad tips.\nShare this with a friend who might find it helpful.\n\nExplore ready-to-ship pads at Wonder Pads Reusables — Custom Handmade Cloth Pads Singapore (wonder-pads.com)"]],
    ['New to cloth pads?', ['Follow @ecoclothpad for practical tips.']],
  ]);
  const generated = copy.length === 2 && defaults.get(copy[0].text)?.includes(copy[1].text);
  const authored = generated ? [] : copy.filter(el => el.text !== el.closingSample);
  const label = authored.find(el => ['label','eyebrow'].includes(el.__role));
  const heading = authored.find(el => el.__role === 'heading') ||
    authored.find(el => el !== label && !el.hidden && el.__role !== 'body');
  const body = authored.filter(el => el !== heading && el !== label);
  const assets = old.filter(el => !copy.includes(el) && (el.qaCoverBadge || (el.locked && !el.fromBrand) ||
    (!el.fromBrand && !el.endpointDecoration && !el.contentDecoration && !el.ctaGroup && !el.engagementAction &&
    (!el.closingPart || el.closingPart === 'photo' && el.src) &&
    !['swipe','number','counter','engagementLabel'].includes(el.__role))));
  const art = (name,x,y,w,h=w) => add('image',{x,y,w,h,src:name==='swatch'
    ? 'assets/stickers/floral-cotton-print-fabric-swatch-fan.webp' : 'assets/closing/'+name});
  for (const item of layout.art) art(...item);
  art('social.png',54,1060,253,168);
  art('bookmark.png',873,1060,111,168);
  if (brand.logo) add('image',{src:brand.logo,x:856,y:60,w:146,h:146,radius:9999,fromBrand:true,brandSlot:'logo'});
  add('rect',{x:86,y:1210,w:908,h:2,fill:layout.ink,radius:0});
  function line(role, value, original, size, y, maxHeight, extra={}) {
    const title = role==='heading', tag = role==='eyebrow';
    const el = newElement('text',{
      ...(original || {closingSample:value}), text:original?.text ?? value,
      closingPart:'words',__role:role,x:86,y,w:908,fontSize:size,color:layout.ink,
      fontFamily:title?'Instrument Serif':tag?'Montserrat':'Josefin Sans',
      italic:title,fontWeight:tag?700:400,letterSpacing:tag?3:0,
      align:tag?'left':'center',lineHeight:title?1.08:1.26,...extra,
    });
    while (textLayout(el).height>maxHeight && el.fontSize>12) el.fontSize--;
    el.h=textLayout(el).height;
    elements.push(el);
  }
  line('eyebrow',layout.tag,label,27,111,90,{w:745});
  line('heading',layout.title || layout.heading,heading,layout.size,layout.y,
    (layout.title || layout.heading).includes('\n') ? 252 : 132,
    {x:74,w:932});
  if (body.length) {
    const start = Math.min(layout.bodyY,1060-body.length*64);
    const step = (1060-start)/body.length;
    body.forEach((el,i)=>line('body','',el,43,start+i*step,step-4));
  } else if (!keepWords || !heading) {
    line('body',layout.body,null,43,layout.bodyY,Math.max(55,1060-layout.bodyY));
  }
  for (const [slot,fallback,x,align] of [['instagram','@ecoclothpad',86,'left'],['website','wonder-pads.com',545,'right']]) {
    const value=brand.handles?.find(h=>h.platform===slot)?.value || fallback;
    line('handles',value,null,32,1246,48,{x,w:449,align,closingPart:'handle',brandSlot:slot,fromBrand:true});
  }
  const fitted=resizeSlideToFit({w:1080,h:1350,elements},canvas);
  const paired=layout.kind==='signature';
  return {...canvas,closingLayoutId:paired?null:layout.id,occasionLayoutId:paired?layout.id:null,
    bg:{type:'color',value:layout.bg},elements:[...assets,...fitted.elements]};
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

function renderLayoutPreview(canvas, brand, layout, options) {
  try {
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
  const layouts = [...(isCover ? OCCASION_COVERS : [...CLOSING_LAYOUTS, ...OCCASION_CLOSINGS]), ...starters];
  const reelSize = SIZE_PRESETS.find(size => size.id === 'ig-reel-cover');
  const matchesReel = canvas.w * 16 === canvas.h * 9;
  const preview = React.useMemo(() => selected &&
    renderLayoutPreview(reel ? resizeSlideToFit(canvas, reelSize) : canvas, state.brand, selected),
  [canvas, reel, reelSize, selected, state.brand]);

  function applyPair() {
    if (!preview || !matchingCta || !last) return;
    const destination = appendCta ? defaultCanvas('CTA',canvas) : last;
    const cta = renderLayoutPreview(destination,state.brand,matchingCta);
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
        closingLayoutId: preview.closingLayoutId, occasionLayoutId: preview.occasionLayoutId,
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
          onClick={() => setSelected(layout)}>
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
    {closingTab === 'layouts' ? layoutPicker :
      <CtaTextPresetsPanel key={canvas.id} canvas={canvas} onApplied={onApplied}/>}
  </>;
}
