// Closing layouts use the same elements, text measurement and preview renderer as the editor.
const CLOSING_LAYOUTS = [
  { id: 'save', name: 'Save for later', title: 'Save this for later', body: 'Keep this handy for your next cycle.', bg: '#F1CFEA' },
  { id: 'question', name: 'What do you think?', title: 'What do you think?', body: 'I’d love to hear what works for you.', bg: '#E6EDDF' },
  { id: 'helpful', name: 'Found this helpful?', title: 'Found this helpful?', body: 'Follow for more cloth pad tips.', bg: '#F7E1F0' },
  { id: 'engage', name: 'Enjoying my content?', title: 'Enjoying my content?', body: 'A little support goes a long way.', bg: '#FCF5ED' },
  { id: 'photo', name: 'Photo closing', title: 'Thanks for being here', body: 'Handmade with care in Singapore.', bg: '#E8D8E3' },
];
const CLOSING_SOCIAL_ICONS = [
  { name: 'heart', label: 'Like' },
  { name: 'send', label: 'Share' },
  { name: 'chat', label: 'Comment' },
  { name: 'bookmark', label: 'Save' },
];

function closingLayoutCanvas(canvas, brand, layout) {
  const cream = '#FFF9F3', plum = '#592F50', blush = '#F1CFEA', sage = '#DAE6D6';
  const w = 1080, h = 1350;
  const photoLayout = layout.id === 'photo';
  const old = canvas.elements;
  const authoredText = old.filter(el => el.type === 'text' && !el.locked && !el.fromBrand &&
    !el.brandSlot && !el.engagementAction && !el.endpointDecoration &&
    !['handle', 'action'].includes(el.closingPart) &&
    !['swipe', 'number', 'counter', 'engagementLabel'].includes(el.__role) &&
    el.text !== el.closingSample);
  const heading = authoredText.find(el => el.__role === 'heading') || authoredText.find(el => !el.hidden);
  const body = authoredText.filter(el => el !== heading);
  const oldHandle = old.find(el => el.closingPart === 'handle' || el.brandSlot === 'instagram');
  const handle = oldHandle?.text ?? brand.handles?.find(entry => entry.platform === 'instagram')?.value ?? '@ecoclothpad';
  const priorFrame = old.find(el => el.closingPart === 'photo' && !el.locked && !el.hidden);
  const slidePhoto = old.find(el => ['image', 'frame'].includes(el.type) && el.src && !el.hidden &&
    !el.locked && !el.fromBrand && !el.stickerId && !el.ctaGroup && !isBrandLogo(el));
  const photo = priorFrame?.src ? priorFrame : slidePhoto || priorFrame;
  const assets = old.filter(el => !authoredText.includes(el) && !(photoLayout && el === photo) &&
    (el.locked && !el.fromBrand || !el.fromBrand && !el.contentDecoration && !el.endpointDecoration &&
      !el.ctaGroup && !el.engagementAction && !['swipe', 'number', 'counter', 'engagementLabel'].includes(el.__role) &&
      (!el.closingPart || el.closingPart === 'photo' && el.src)));

  const elements = [];
  const add = (type, patch) => elements.push(newElement(type, { closingPart: 'decoration', ...patch }));
  const rect = (x, y, width, height, fill, radius = 36, extra = {}) =>
    add('rect', { x, y, w: width, h: height, fill, radius, ...extra });
  const icon = (name, x, y, size, color = plum) =>
    add('icon', { name, x, y, w: size, h: size, color, strokeWidth: 1.6 });
  const text = (value, x, y, width, fontSize, extra = {}) =>
    add('text', { text: value, x, y, w: width, fontSize, color: plum, fontFamily: brand.fontBody || 'Montserrat', ...extra });

  let wordsTop = 320, wordsBottom = 660, wordsWidth = 800;
  if (photoLayout) {
    rect(110, 405, 860, 490, cream, 58, { opacity: .94 });
    wordsTop = 476;
    wordsBottom = 754;
    wordsWidth = 710;
  } else {
    rect(72, 72, 936, 1206, cream, 64);
  }

  switch (layout.id) {
    case 'save':
      rect(103, 103, 874, 1144, 'transparent', 50, { stroke: '#BC8DAE', strokeWidth: 3 });
      add('circle', { x: 465, y: 142, w: 150, h: 150, fill: blush });
      icon('bookmark', 498, 175, 84);
      rect(298, 805, 484, 118, blush, 59);
      icon('bookmark', 345, 845, 38);
      break;
    case 'question':
      rect(330, 175, 420, 92, sage, 46);
      icon('chat', 510, 190, 60);
      rect(203, 803, 674, 128, sage, 34);
      icon('chat', 253, 847, 42);
      break;
    case 'helpful':
      rect(132, 124, 816, 988, '#FBEDF5', 300);
      wordsTop = 276;
      wordsBottom = 624;
      add('circle', { x: 457, y: 661, w: 166, h: 166, fill: cream });
      if (brand.logo) add('image', { src: brand.logo, x: 474, y: 678, w: 132, h: 132, role: 'logo', radius: 66 });
      else icon('user_plus', 504, 708, 72);
      break;
    case 'engage':
      rect(365, 197, 350, 12, blush, 6);
      break;
  }

  const makeWord = (original, sample, role, size) => {
    const el = newElement('text', {
      ...(original || {}),
      ...(original ? {} : { closingSample: sample }),
      text: original?.text ?? sample,
      closingPart: 'words', __role: original?.__role || role,
      x: (w - wordsWidth) / 2, y: 0, w: wordsWidth, fontSize: size, color: plum, align: 'center',
      fontFamily: role === 'heading' ? brand.fontHeading || 'Cormorant Garamond' : brand.fontBody || 'Montserrat',
      fontWeight: role === 'heading' ? 600 : 400, lineHeight: role === 'heading' ? 1.08 : 1.32,
    });
    return el;
  };
  const words = applyBrandSlideFonts({ elements: [
    makeWord(heading, layout.title, 'heading', 105),
    ...(body.length ? body.map(el => makeWord(el, '', 'body', 41)) : [makeWord(null, layout.body, 'body', 41)]),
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

  const action = (name, label, x, y, width) => {
    const previous = old.find(el => el.closingAction === name);
    text(previous?.text ?? label, x, y, width, 34, {
      ...(previous ? { id: previous.id } : {}),
      __role: 'engagementLabel', closingPart: 'action', closingAction: name, fontWeight: 600,
    });
  };
  if (layout.id === 'save') action('bookmark', 'Save', 385, 836, 320);
  if (layout.id === 'question') action('chat', 'Tell me in the comments', 302, 840, 540);
  if (layout.id === 'helpful' || layout.id === 'engage') {
    const tiles = layout.id === 'engage';
    CLOSING_SOCIAL_ICONS.forEach(({ name, label }, i) => {
      const x = 122 + i * 211, y = tiles ? 789 : 900;
      if (tiles) rect(x, y, 201, 181, i % 2 ? sage : blush, 30);
      icon(name, x + 70, y + 25, 61);
      action(name, label, x, y + 105, 201);
    });
  }
  text(handle, 190, photoLayout ? 793 : 1150, 700, 36, {
    ...(oldHandle ? { id: oldHandle.id } : {}),
    __role: 'handles', closingPart: 'handle', fontWeight: 600,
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
  return { ...canvas, closingLayoutId: layout.id, bg: { type: 'color', value: layout.bg },
    elements: [...backgroundPhoto, ...assets, ...fitted.elements] };
}

function ClosingLayoutsPanel({ canvas, onApplied }) {
  const { state, dispatch } = useStore();
  const [selected, setSelected] = React.useState(null);
  const thumbnails = React.useMemo(() => CLOSING_LAYOUTS.map(layout => ({
    layout, canvas: closingLayoutCanvas({ w: canvas.w, h: canvas.h, bg: canvas.bg, elements: [] }, state.brand, layout),
  })), [canvas.w, canvas.h, canvas.bg, state.brand]);
  const preview = React.useMemo(() => selected && closingLayoutCanvas(canvas, state.brand, selected),
    [canvas, state.brand, selected]);
  function apply() {
    dispatch({ type: 'update-canvas', id: canvas.id, patch: {
      closingLayoutId: preview.closingLayoutId, bg: preview.bg, elements: preview.elements,
    } });
    dispatch({ type: 'set-selection', ids: [] });
    setSelected(null);
    onApplied?.();
  }
  return selected ? (
    <section className="closing-layout-preview" aria-label={selected.name + ' preview'}>
      <button type="button" className="btn btn-tonal" onClick={() => setSelected(null)}>← All closing layouts</button>
      <div className="closing-layout-art" aria-hidden="true"><MiniPreview canvas={preview} fluid /></div>
      {selected.id === 'photo' && !preview.elements[0].src && <small>After applying, select the frame to add your photo.</small>}
      <button type="button" className="btn btn-primary" onClick={apply}>Apply to this slide</button>
    </section>
  ) : (
    <div className="closing-layout-grid" aria-label="Closing layouts">
      {thumbnails.map(({ layout, canvas: thumbnail }) => (
        <button type="button" key={layout.id} className="closing-layout-choice"
          aria-current={canvas.closingLayoutId === layout.id ? 'true' : undefined} onClick={() => setSelected(layout)}>
          <div className="closing-layout-art" aria-hidden="true"><MiniPreview canvas={thumbnail} fluid /></div>
          <span>{layout.name}</span>
        </button>
      ))}
    </div>
  );
}
