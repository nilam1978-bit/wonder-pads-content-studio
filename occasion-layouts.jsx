// Cover and closing layouts for Wonder Pads announcements and order updates.
const OCCASION_COVERS = [
  { id: 'custom-thanks', matchingCtaId: 'made-for-you', name: 'Custom Order Thank You', shortName: 'Custom Thank You', heading: 'Thank you for trusting me\nwith your custom order', body: 'I loved making these pads for you.', bg: '#A34E8C', sticker: 'customer-love-stitched-felt', kind: 'note' },
  { id: 'parcel-out', matchingCtaId: 'made-for-you', name: 'Sending Out Orders', shortName: 'Order Sent', heading: 'Sent these pads\nto their new home', body: '', bg: '#FCF9FA', sticker: 'delivery-scooter', kind: 'parcel' },
  { id: 'market-day', matchingCtaId: 'see-you-at-market', name: 'Pop-up Announcement', shortName: 'Pop-up', heading: 'Save the date', body: 'Come say hello and see the pads in person.', bg: '#526650', sticker: 'watercolor-pop-up-booth', kind: 'market' },
  { id: 'new-fabrics', matchingCtaId: 'find-your-print', name: 'New Fabrics', heading: 'New prints\non my sewing table', body: 'Pick a print for your next custom pad.', bg: '#F1EAF3', sticker: 'floral-cotton-print-fabric-swatch-fan', kind: 'photo' },
  { id: 'rts-drop', name: 'Ready Stock Pads', shortName: 'Ready Stock', heading: 'These pads are\nready to go', body: 'Handmade in Singapore and ready to ship.', bg: '#F8E6ED', sticker: 'watercolor-ready-stock', kind: 'photo' },
];

const OCCASION_CLOSINGS = [
  {"id": "made-for-you", "name": "Thank you", "kind": "signature", "heading": "Thank you", "body": "Your order keeps my sewing machine busy.", "tag": "HANDMADE IN SINGAPORE", "bg": "#f8e6ef", "ink": "#78265f", "size": 101, "y": 236, "bodyY": 1005, "art": [["thanks.jpg", 239, 374, 602]]},
  {"id": "find-your-print", "name": "Choose a print", "kind": "signature", "heading": "Which print\nwould you pick?", "body": "Tell me your favourite below.", "tag": "CUSTOM ORDERS", "bg": "#dde5d5", "ink": "#31513c", "size": 101, "y": 236, "bodyY": 965, "art": [["bundle.png", 191, 326, 698]]},
  {"id": "see-you-at-market", "name": "See you there", "kind": "signature", "heading": "See you there!", "body": "Come say hello at my booth.", "tag": "POP-UP MARKET", "bg": "#fff9fc", "ink": "#78265f", "size": 101, "y": 236, "bodyY": 1027, "art": [["market.jpg", 240, 375, 600]]},
];

function occasionLayoutCanvas(canvas, brand, layout, {keepWords=false} = {}) {
  if (layout.kind === "signature") return closingLayoutCanvas(canvas, brand, layout, {keepWords});
  const W = 1080, H = 1350;
  const ink = '#303247', paper = '#FFFDF9', ring = '#C995B6', sage = '#DCE6D8';
  const isPhoto = layout.kind === 'photo';
  const isClosing = layout.kind === 'signature';
  const authored = canvas.elements.filter(element => element.type === 'text' && !element.qaCoverBadge && !element.locked &&
    !element.fromBrand && !element.brandSlot && !element.endpointDecoration && !element.engagementAction &&
    !['handle', 'action'].includes(element.closingPart) &&
    !['swipe', 'number', 'counter', 'engagementLabel'].includes(element.__role) &&
    (keepWords || element.text !== element.closingSample));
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
  const sticker = (id, x, y, w, extra = {}) => {
    const illustration = FLORAL_STICKERS.find(item => item.id === id);
    if (illustration) add('image', { ...illustrationPatch(illustration, x, y, w), ...extra });
  };
  const logo = (x, y, size = 164) => {
    if (brand.logo) add('image', { src: brand.logo, x, y, w: size, h: size, radius: 9999,
      role: 'logo' });
  };
  let artX = 375, artY = 156, artW = 330;
  let color = ink, bodyColor = ink;
  let titleArea = { x: 130, top: 525, width: 820, bottom: 963, align: 'center' };
  let bodyArea;
  let headingSize = 106;

  if (layout.kind === 'note') {
    logo(820, 60, 190);
    color = '#FFF9F8';
    bodyColor = '#FFF2FA';
    titleArea = { x: 96, top: 255, width: 888, bottom: 845, align: 'left' };
    bodyArea = { x: 95, top: 898, width: 545, bottom: 1190, align: 'left' };
    artX = 635; artY = 877; artW = 370;
    headingSize = 118;
  }
  if (layout.kind === 'parcel') {
    logo(58, 51, 190);
    sticker('pink-corner-boutique', 0, 690, 657, { opacity: .67 });
    titleArea = { x: 110, top: 268, width: 860, bottom: 790, align: 'center' };
    bodyArea = { x: 205, top: 807, width: 670, bottom: 945, align: 'center' };
    artX = 659; artY = 961; artW = 398;
    headingSize = 119;
  }
  if (layout.kind === 'market') {
    block(72, 180, 936, 866, '#FFFAEC', 2);
    block(126, 268, 828, 86, '#DCE6D8', 43);
    logo(92, 47, 108);
    titleArea = { x: 124, top: 377, width: 832, bottom: 666, align: 'center' };
    bodyArea = { x: 137, top: 710, width: 499, bottom: 867, align: 'left' };
    artX = 664; artY = 673; artW = 272;
    headingSize = 139;

    // Editable date and location boxes stay independent of the headline.
    const detail = (id, value, x, y, w, size, tone, align) => {
      const previous = canvas.elements.find(element => element.occasionDetail === id);
      add('text', { ...(previous ? { id: previous.id } : {}),
        text: previous?.text ?? value, occasionDetail: id, closingPart: 'action', __role: 'engagementLabel',
        x, y, w, h: 60, fontFamily: brand.fontBody || 'Montserrat',
        fontWeight: 600, fontSize: size, color: tone, align });
    };
    detail('date', 'Date  ·  Time', 155, 286, 770, 35, '#344735', 'center');
    detail('venue', 'Venue', 137, 895, 500, 37, ink, 'left');
    const tabs = ['Browse prints', 'Ask about fit', 'Say hello'];
    const fills = ['#F1D5E4', '#E6E9DB', '#E5DBEE'];
    tabs.forEach((label, index) => {
      const x = 86 + index * 306;
      block(x, 1047, 295, 196, fills[index], 3);
      block(x + 17, 1056, 261, 1, 'transparent', 0, { stroke: '#848D76', strokeWidth: 2, dashedStroke: true });
      detail('tab-' + index, label, x + 12, 1119, 270, 32, ink, 'center');
    });
  }
  if (isPhoto) {
    const ready = layout.id === 'rts-drop';
    motif(ready ? 0 : 765, 0, ready ? 282 : 315, ready ? '#F0CADC' : '#DFD3E9');
    logo(ready ? 830 : 66, 54, 162);
    titleArea = { x: 100, top: 228, width: 880, bottom: 580, align: ready ? 'center' : 'left' };
    bodyArea = { x: 104, top: 594, width: 872, bottom: 691, align: ready ? 'center' : 'left' };
    block(79, 734, 922, 530, '#FFFCFB', 44);
    add('frame', { ...(photo ? { id: photo.id, filter: photo.filter, flipX: photo.flipX, flipY: photo.flipY } : {}),
      src: photo?.src || '', crop: photo?.crop, shape: 'rounded',
      x: 101, y: 755, w: 878, h: 483, bg: ready ? '#F2D7E4' : '#E7DEEE', closingPart: 'photo' });
    artX = ready ? 785 : 739; artY = ready ? 1064 : 1055; artW = ready ? 238 : 268;
    headingSize = 109;
  }
  if (isClosing) {
    motif(0, 0, 335, '#E6D2E7');
    motif(755, 1025, 325, '#DBE6D8', 180);
    block(104, 108, 872, 1128, paper, 86);
    block(290, 1011, 500, 121, layout.bg, 60);
  }
  sticker(layout.sticker, artX, artY, artW);

  const word = (original, sample, role, fontSize, area) => newElement('text', {
    ...original, text: original?.text ?? sample, ...(original ? {} : { closingSample: sample }),
    closingPart: 'words', __role: role, x: area.x, y: area.top, w: area.width, fontSize,
    fontFamily: role === 'heading' ? (isClosing ? brand.fontHeading || 'Cormorant Garamond' : 'Instrument Serif') :
      (brand.fontBody || 'Montserrat'),
    fontWeight: role === 'heading' ? (isClosing ? 600 : 400) : 500,
    ...(role === 'heading' && !isClosing ? { italic: true } : {}),
    color: role === 'heading' ? color : bodyColor, align: area.align, lineHeight: role === 'heading' ? 1.09 : 1.34,
  });
  const remainder = authored.filter(element => element !== heading);
  const details = bodyArea || titleArea;
  const words = applyBrandSlideFonts({ elements: [
    word(heading, layout.heading, 'heading', isClosing ? 96 : headingSize, titleArea),
    ...(remainder.length ? remainder.map(element => word(element, '', element.__role === 'sub' ? 'sub' : 'body', 39, details)) :
      layout.body && (!keepWords || !heading) ? [word(null, layout.body, 'body', 39, details)] : []),
  ] }, brand).elements;

  const placeWords = (group, area) => {
    const visible = group.filter(element => !element.hidden);
    const gap = 23;
    const available = area.bottom - area.top - gap * (visible.length - 1);
    const heightAt = scale => visible.reduce((sum, element) =>
      sum + textLayout({ ...element, fontSize: element.fontSize * scale }).height, 0);
    let scale = 1;
    while (heightAt(scale) > available && scale > .25) scale *= .94;
    let y = area.top + Math.max(0, (available - heightAt(scale)) / 2);
    for (const element of group) {
      element.y = y;
      element.fontSize *= scale;
      element.h = textLayout(element).height;
      if (!element.hidden) y += element.h + gap;
      elements.push(element);
    }
  };
  if (bodyArea) {
    placeWords(words.slice(0, 1), titleArea);
    placeWords(words.slice(1), bodyArea);
  } else {
    placeWords(words, titleArea);
  }
  const defaultHandle = handle || (layout.website ? 'wonder-pads.com' : '@ecoclothpad');
  const customHandle = signature?.text && signature.text !== signature.closingSample && signature.brandSlot !== 'instagram';
  if (isClosing || layout.kind === 'market') add('text', {
    text: customHandle ? signature.text : defaultHandle, closingSample: defaultHandle, closingPart: 'handle',
    __role: 'handles', x: isClosing ? 195 : 254, y: isClosing ? 1043 : 92, w: isClosing ? 690 : 710, h: 52,
    fontFamily: brand.fontBody || 'Montserrat', fontSize: 36, fontWeight: 600,
    color: isClosing ? ink : '#FFF8ED', align: isClosing ? 'center' : 'right',
  });
  const fitted = resizeSlideToFit({ w: W, h: H, elements }, canvas);
  const existing = canvas.elements.filter(element => element.qaCoverBadge ||
    (!authored.includes(element) && element !== photo &&
    (element.locked && !element.fromBrand || !element.fromBrand && !element.contentDecoration &&
      !element.endpointDecoration && !element.engagementAction && !element.ctaGroup &&
      (!element.closingPart || element.closingPart === 'photo' && element.src) &&
      !['swipe', 'number', 'counter', 'engagementLabel'].includes(element.__role))));
  return { ...canvas, occasionLayoutId: layout.id, closingLayoutId: null,
    bg: { type: 'color', value: layout.bg }, elements: [...fitted.elements, ...existing] };
}
