// Wording presets are separate from closing layouts: they only edit text on this slide.
const CTA_TEXT_PRESETS = [
  { id: 'generic', label: 'Stay connected', eyebrow: 'STAY CONNECTED', title: 'A little more comfort, your way.',
    body: 'Follow @ecoclothpad for more cloth pad tips.\nShare this with a friend who might find it helpful.\n\nExplore ready-to-ship pads at Wonder Pads Reusables — Custom Handmade Cloth Pads Singapore (wonder-pads.com)' },
  { id: 'save', label: 'Save', eyebrow: 'SAVE FOR LATER', title: 'Save this for later',
    body: 'Keep these cloth pad care & sizing tips handy for your next cycle.' },
  { id: 'share', label: 'Share', eyebrow: 'PASS IT ON', title: 'Share this with a friend',
    body: 'Send this post to someone curious about switching to breathable reusable pads.' },
  { id: 'follow', label: 'Follow', eyebrow: 'FOLLOW ALONG', title: 'Follow for cloth pad tips',
    body: 'Practical care guides, new fabric drops, and honest advice for your flow.' },
  { id: 'shop', label: 'Shop', eyebrow: 'EXPLORE THE SHOP', title: 'Explore the shop',
    body: 'Browse pantyliners, day pads, overnight pads & wet bags at Wonder Pads Reusables — Custom Handmade Cloth Pads Singapore (wonder-pads.com).' },
  { id: 'message', label: 'Message', eyebrow: 'ASK ME ANYTHING', title: 'Send me a message',
    body: 'Not sure which length or absorbency fits best? DM @ecoclothpad on Instagram.' },
  { id: 'order', label: 'Custom order', eyebrow: 'CUSTOM ORDER', title: 'Want something made just for you?',
    body: 'Message @ecoclothpad to pick your prints, topper fabric, and absorbency.' },
  { id: 'thanks', label: 'Thank you', eyebrow: 'HANDMADE WITH CARE', title: 'Thank you for choosing handmade',
    body: 'Every Wonder Pad is sewn to last years. Message @ecoclothpad anytime.' },
  { id: 'visit', label: 'Visit us', eyebrow: 'POP-UP BOOTH', title: 'See you there!',
    body: 'Come feel the fabrics in person. Questions before the event? DM @ecoclothpad.' },
];

function ctaPresetTargets(canvas, useSlideText=false, includeLocked=false) {
  const copy = canvas.elements.filter(el => el.type === 'text' && !el.hidden && (includeLocked || !el.locked) &&
    !el.fromBrand && !el.qaCoverBadge && !el.brandSlot && !el.contentDecoration &&
    !el.endpointDecoration && (!el.closingPart || el.closingPart === 'words'));
  const isClosing = useSlideText || canvas.slideKind === 'cta' || canvas.standardCta || canvas.closingLayoutId ||
    OCCASION_CLOSINGS.some(layout => layout.id === canvas.occasionLayoutId);
  const hasPreset = canvas.elements.some(el => el.ctaTextSlot);
  const byRole = (slot, roles) => copy.find(el => el.ctaTextSlot === slot) ||
    (isClosing && !hasPreset ? copy.find(el => roles.includes(el.__role)) : undefined);
  return { eyebrow: byRole('eyebrow', ['eyebrow', 'label']), title: byRole('title', ['heading']),
    body: byRole('body', ['body']) };
}

function ctaPresetElements(canvas, brand, preset, useSlideText=false) {
  const { w, h, elements } = canvas, scale = Math.min(w, h) / 1080;
  const targets = ctaPresetTargets(canvas, useSlideText);
  const replacing = Object.values(targets).filter(Boolean);
  // Avoid doubling a CTA or replacing words the user explicitly locked.
  if (elements.some(el => el.ctaTextSlot && el.locked) ||
      (useSlideText && Object.values(ctaPresetTargets(canvas,true,true)).some(el=>el?.locked))) return null;
  const anchor = targets.title || targets.body || targets.eyebrow;
  const defaultInk = canvas.bg?.type === 'color' && /^#[0-9a-f]{3,6}$/i.test(canvas.bg.value) ? textContrastColor(canvas.bg.value) : '#361929';
  const inset = 86 * scale, pageTop = 54 * scale, pageBottom = h - pageTop;
  const x = anchor?.x ?? inset, width = anchor?.w ?? w - 2 * inset;
  if (x < 0 || x + width > w + .1 || width <= 8) return null;

  const slots = [
    ['eyebrow', 'eyebrow', 'eyebrow', 30, brand.fontBody, 600, 1.2],
    ['title', 'heading', 'h2', 80, brand.slideFontHeading || brand.fontHeading, 600, 1.1],
    ['body', 'body', 'body', 39, brand.fontBody, 400, 1.35],
  ];
  const drafts = slots.filter(([slot])=>!useSlideText || targets[slot] || preset[slot]).map(([slot, role, style, fontSize, fontFamily, fontWeight, lineHeight]) => {
    const original = targets[slot];
    const fallback = { x, w: width, align: anchor?.align || 'left', color: anchor?.color || defaultInk,
      fontSize: fontSize * scale, fontFamily: fontFamily || (slot === 'title' ? 'Cormorant Garamond' : 'Montserrat'),
      fontWeight, lineHeight, letterSpacing: slot === 'eyebrow' ? 2 * scale : 0 };
    const element=newElement('text', { ...fallback, ...original, text: preset[slot], __role: role,
      textStyle: style, ctaTextSlot: slot, closingPart: 'words', locked: false, hidden: false });
    return original?element:seedStudioText(element,canvas,brand);
  });

  if (!drafts.length) return elements;

  // Find a clear vertical band without touching artwork, the footer or any other text.
  // Background-size artwork and template decoration (frames, paper, borders) stay behind the words.
  const pad = 15 * scale;
  const left = Math.min(...drafts.map(el => el.x)), right = Math.max(...drafts.map(el => el.x + el.w));
  const occupied = elements.filter(el => !el.hidden && !replacing.includes(el) &&
    el.x < right && el.x + el.w > left && (el.type === 'text' || el.closingPart === 'photo' ||
      el.closingPart === 'portrait' || el.ctaGroup || el.engagementAction || (['image', 'frame', 'icon'].includes(el.type) &&
      !el.contentDecoration && (el.closingPart !== 'decoration' || el.stickerId) &&
      !(el.type === 'image' && el.w >= w * .9 && el.h >= h * .9))))
    .map(el => [Math.max(pageTop, el.y - pad),
      Math.min(pageBottom, el.y + (el.type === 'text' ? textLayout(el).height : el.h) + pad)])
    .filter(([a,b]) => b > a).sort((a,b) => a[0] - b[0]);
  const gaps = [];
  let start = pageTop;
  for (const [a,b] of occupied) {
    if (a > start) gaps.push([start,a]);
    start = Math.max(start,b);
  }
  if (start < pageBottom) gaps.push([start,pageBottom]);
  const targetY = anchor ? Math.min(...replacing.map(el => el.y)) : h * .18;
  const gap = 18 * scale;
  let placed;
  for (let factor = 1; factor >= .59 && !placed; factor -= .05) {
    const sized = drafts.map(el => {
      const out = { ...el, fontSize: Math.max(Math.min(el.fontSize, 24 * scale), el.fontSize * factor) };
      return { ...out, h: textLayout(out).height };
    });
    const total = sized.reduce((sum, el) => sum + el.h, gap * (sized.length - 1));
    const options = gaps.filter(([a,b]) => b-a >= total)
      .map(([a,b]) => clamp(targetY, a, b-total))
      .sort((a,b) => Math.abs(a-targetY) - Math.abs(b-targetY));
    if (options.length) {
      let y = options[0];
      placed = sized.map(el => { const out = {...el,y}; y += el.h + gap; return out; });
    }
  }
  if (!placed) return null;
  const edits = new Map(placed.map(el => [el.id,el]));
  const existing = new Set(replacing.map(el => el.id));
  return [...elements.map(el => edits.get(el.id) || el), ...placed.filter(el => !existing.has(el.id))];
}

function CtaTextPresetsPanel({ canvas, onApplied }) {
  const { state, dispatch } = useStore();
  const [id, setId] = React.useState(null);
  const [error, setError] = React.useState(false);
  const preset = CTA_TEXT_PRESETS.find(item => item.id === id);
  const replacing = Object.values(ctaPresetTargets(canvas)).some(Boolean);
  function apply() {
    const elements = ctaPresetElements(canvas, state.brand, preset);
    if (!elements) { setError(true); return; }
    dispatch({ type: 'update-canvas', id: canvas.id, patch: { elements } });
    dispatch({ type: 'set-selection', ids: [] });
    setId(null);
    setError(false);
    onApplied?.('cta-text-preset');
  }
  return <section aria-label="CTA text presets">
    <div className="mobile-style-tabs" role="group" aria-label="Choose CTA wording" style={{gridTemplateColumns:'repeat(3, minmax(0, 1fr))'}}>
      {CTA_TEXT_PRESETS.map(item => <button key={item.id} type="button" aria-pressed={id === item.id}
        onClick={() => { setId(item.id); setError(false); }}>{item.label}</button>)}
    </div>
    {preset ? <div className="closing-layout-preview" aria-label="CTA wording preview">
      <small>{preset.eyebrow}</small>
      <strong>{preset.title}</strong>
      <p style={{whiteSpace:'pre-line',margin:0}}>{preset.body}</p>
      <button type="button" className="btn btn-primary" onClick={apply}>
        {replacing ? 'Replace CTA text on this slide' : 'Add text to this slide'}
      </button>
      {error && <small role="alert">There isn’t enough room for these words, or the preset text is locked. Try another slide or unlock the text.</small>}
    </div> : <small>Choose wording for this slide without changing its design.</small>}
  </section>;
}
