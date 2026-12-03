// Cover and closing layouts for Wonder Pads announcements and order updates.
const OCCASION_COVERS = [
  { id: 'custom-thanks', name: 'Custom Order Thank You', heading: 'Thank you for\nyour custom order', body: 'I loved making this one for you.', bg: '#F8E4EF', sticker: 'watercolor-thank-you', kind: 'note' },
  { id: 'parcel-out', name: 'Sending Out Orders', heading: 'On its way\nto you', body: 'Handmade and packed with care.', bg: '#E6EAF2', sticker: 'watercolor-packed-with-care', kind: 'parcel' },
  { id: 'market-day', name: 'Pop-up Announcement', heading: 'Come say hello!', body: 'Date · Time\nVenue', bg: '#E6EBDD', sticker: 'watercolor-pop-up-booth', kind: 'market' },
  { id: 'new-fabrics', name: 'New Fabrics', heading: 'New prints\non my sewing table', body: 'Pick a fabric for your next custom pad.', bg: '#F0EAF3', sticker: 'floral-cotton-print-fabric-swatch-fan', kind: 'photo' },
  { id: 'rts-drop', name: 'Ready Stock Pads', heading: 'New pads in\nready stock', body: 'See the pads that are ready to go.', bg: '#F7E5EB', sticker: 'watercolor-ready-stock', kind: 'photo' },
];

const OCCASION_CLOSINGS = [
  { id: 'made-for-you', name: 'A Little Thank You', heading: 'Made for you,\nwith love', body: 'Thank you for supporting my little sewing shop.', bg: '#F8E4EF', sticker: 'watercolor-thank-you', kind: 'signature' },
  { id: 'find-your-print', name: 'Find Your Print', heading: 'Which print\nwould you pick?', body: 'Tell me below or browse the prints online.', bg: '#E6EAF2', sticker: 'floral-cotton-print-fabric-swatch-fan', kind: 'signature', website: true },
  { id: 'see-you-at-market', name: 'See You There', heading: 'See you there!', body: 'Save the details or send them to a friend.', bg: '#E6EBDD', sticker: 'watercolor-pop-up-booth', kind: 'signature' },
];

function occasionLayoutCanvas(canvas, brand, layout) {
  const W = 1080, H = 1350;
  const ink = '#303247', paper = '#FFFDF9', ring = '#C995B6', sage = '#DCE6D8';
  const isPhoto = layout.kind === 'photo';
  const authored = canvas.elements.filter(element => element.type === 'text' && !element.locked &&
    !element.fromBrand && !element.brandSlot && !element.endpointDecoration && !element.engagementAction &&
    !['handle', 'action'].includes(element.closingPart) &&
    !['swipe', 'number', 'counter', 'engagementLabel'].includes(element.__role) &&
    element.text !== element.closingSample);
  const heading = authored.find(element => element.__role === 'heading') || authored.find(element => !element.hidden);
  const signature = canvas.elements.find(element => element.closingPart === 'handle' || element.brandSlot === 'instagram');
  const handle = brand.handles?.find(entry => entry.platform === (layout.website ? 'website' : 'instagram'))?.value;
  const inheritedPhoto = isPhoto && canvas.elements.find(element => ['image', 'frame'].includes(element.type) &&
    element.src && !element.hidden && !element.locked && !element.stickerId && !element.fromBrand &&
    !element.ctaGroup && element.closingPart !== 'portrait' && !isBrandLogo(element));
  const previousFrame = isPhoto && canvas.elements.find(element => element.closingPart === 'photo' && !element.locked);
  const photo = previousFrame?.src ? previousFrame : inheritedPhoto || previousFrame;
  const elements = [];
  const add = (type, patch) => elements.push(newElement(type, { closingPart: 'decoration', ...patch }));
  const block = (x, y, w, h, fill, radius, extra = {}) => add('rect', { x, y, w, h, fill, radius, ...extra });
  const motif = (x, y, size, color, rot = 0) =>
    add('icon', { name: 'closing_blob', x, y, w: size, h: size, color, rot });
  let artX = 335, artY = 135, artW = 410, top = 590, bottom = 1055, align = 'center';
  let margin = 130;

  if (layout.kind === 'note') {
    motif(0, 0, 315, '#EBC5DD');
    motif(758, 1028, 322, sage, 180);
    block(95, 75, 890, 1180, paper, 76);
    block(126, 108, 828, 1114, 'transparent', 57, { stroke: ring, strokeWidth: 3, dashedStroke: true });
  }
  if (layout.kind === 'parcel') {
    block(73, 80, 934, 1170, paper, 66);
    block(116, 132, 848, 585, '#E8EDF4', 48);
    artX = 265; artY = 156; artW = 550; top = 750; bottom = 1090;
  }
  if (layout.kind === 'market') {
    block(72, 86, 936, 1165, paper, 62);
    block(130, 797, 820, 327, '#EDF1E9', 44);
    artX = 320; artY = 105; artW = 440; top = 555; bottom = 1088;
  }
  if (isPhoto) {
    block(72, 83, 936, 1168, paper, 65);
    add('frame', { ...(photo ? { id: photo.id, filter: photo.filter, flipX: photo.flipX, flipY: photo.flipY } : {}),
      src: photo?.src || '', crop: photo?.crop, shape: 'rounded',
      x: 120, y: 137, w: 840, h: 527, bg: layout.bg, closingPart: 'photo' });
    artX = 690; artY = 450; artW = 230; top = 716; bottom = 1080; align = 'left'; margin = 123;
  }
  if (layout.kind === 'signature') {
    motif(0, 0, 335, '#E6D2E7');
    motif(755, 1025, 325, '#DBE6D8', 180);
    block(104, 108, 872, 1128, paper, 86);
    block(290, 1011, 500, 121, layout.bg, 60);
    artX = 375; artY = 156; artW = 330; top = 525; bottom = 963;
  }

  const illustration = FLORAL_STICKERS.find(sticker => sticker.id === layout.sticker);
  if (illustration) add('image', illustrationPatch(illustration, artX, artY, artW));

  const word = (original, sample, role, fontSize) => newElement('text', {
    ...original, text: original?.text ?? sample, ...(original ? {} : { closingSample: sample }),
    closingPart: 'words', __role: role, x: margin, y: top, w: W - margin * 2, fontSize,
    fontFamily: (role === 'heading' ? brand.fontHeading : brand.fontBody) || (role === 'heading' ? 'Cormorant Garamond' : 'Montserrat'),
    fontWeight: role === 'heading' ? 600 : 500, color: ink, align, lineHeight: role === 'heading' ? 1.09 : 1.34,
  });
  const remainder = authored.filter(element => element !== heading);
  const words = applyBrandSlideFonts({ elements: [
    word(heading, layout.heading, 'heading', layout.kind === 'market' ? 104 : 96),
    ...(remainder.length ? remainder.map(element => word(element, '', element.__role === 'sub' ? 'sub' : 'body', 39)) : [word(null, layout.body, 'body', 39)]),
  ] }, brand).elements;

  const visible = words.filter(element => !element.hidden);
  const gap = 23;
  const available = bottom - top - gap * (visible.length - 1);
  const heightAt = scale => visible.reduce((sum, element) =>
    sum + textLayout({ ...element, fontSize: element.fontSize * scale }).height, 0);
  let scale = 1;
  while (heightAt(scale) > available && scale > .25) scale *= .94;
  let y = top + Math.max(0, (available - heightAt(scale)) / 2);
  for (const element of words) {
    element.y = y;
    element.fontSize *= scale;
    element.h = textLayout(element).height;
    if (!element.hidden) y += element.h + gap;
    elements.push(element);
  }
  const defaultHandle = handle || (layout.website ? 'wonder-pads.com' : '@ecoclothpad');
  const customHandle = signature?.text && signature.text !== signature.closingSample && signature.brandSlot !== 'instagram';
  add('text', {
    text: customHandle ? signature.text : defaultHandle, closingSample: defaultHandle, closingPart: 'handle',
    __role: 'handles', x: 195, y: layout.kind === 'signature' ? 1043 : 1165, w: 690, h: 52,
    fontFamily: brand.fontBody || 'Montserrat', fontSize: 36, fontWeight: 600, color: ink,
  });
  const fitted = resizeSlideToFit({ w: W, h: H, elements }, canvas);
  const existing = canvas.elements.filter(element => !authored.includes(element) && element !== photo &&
    (element.locked && !element.fromBrand || !element.fromBrand && !element.contentDecoration &&
      !element.endpointDecoration && !element.engagementAction && !element.ctaGroup &&
      (!element.closingPart || element.closingPart === 'photo' && element.src) &&
      !['swipe', 'number', 'counter', 'engagementLabel'].includes(element.__role)));
  return { ...canvas, occasionLayoutId: layout.id, closingLayoutId: null,
    bg: { type: 'color', value: layout.bg }, elements: [...fitted.elements, ...existing] };
}
