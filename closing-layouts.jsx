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

