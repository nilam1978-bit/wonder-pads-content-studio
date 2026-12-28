// Rendering exports: PNG, JPEG, vector PDF, and reordering helpers.
// All exports render into an offscreen SVG so PDFs stay vector.
const { useEffect: xE, useState: xS, useRef: xR } = React;

// Shared measured wrapping for canvas, preview and PNG output.
let textMeasureContext;
function textLayout(el) {
  if (!textMeasureContext) textMeasureContext = document.createElement('canvas').getContext('2d');
  const ctx=textMeasureContext, fs=el.fontSize||24;
  ctx.font=`${el.italic?'italic':'normal'} ${el.fontWeight||400} ${fs}px "${el.fontFamily||'sans-serif'}"`;
  const width=Math.max(1,el.w-8), spacing=el.letterSpacing||0;
  const measure=s=>ctx.measureText(s).width+Math.max(0,Array.from(s).length-1)*spacing;
  const lines=[];
  for(const raw of String(el.text||'').split(/\r?\n/)){
    if(!raw.trim()){lines.push('');continue;}
    let line='';
    for(const word of raw.trim().split(/\s+/)){
      const candidate=line?line+' '+word:word;
      if(measure(candidate)<=width){line=candidate;continue;}
      if(line)lines.push(line);
      line='';
      for(const char of Array.from(word)){
        if(line&&measure(line+char)>width){lines.push(line);line='';}
        line+=char;
      }
    }
    lines.push(line);
  }
  return {lines,height:lines.length*fs*(el.lineHeight||1.2)+8};
}
function fitTextSize(el,maxH,maxSize=el.fontSize||48){
  let low=6,high=maxSize;
  for(let i=0;i<16;i++){const mid=(low+high)/2;if(textLayout({...el,fontSize:mid}).height<=maxH)low=mid;else high=mid;}
  return Math.floor(low);
}

// ---------- SVG builder (shared for PDF + PNG/JPEG raster fallback) ----------
// Converts a canvas object into an SVG string that is a pixel-perfect
// representation of the elements at their native size.
function canvasToSVG(canvas, { embedImages = true } = {}) {
  const parts = [];
  if(typeof QA_COVER_BADGE_FONT!=='undefined'&&canvas.elements.some(el=>!el.hidden&&el.type==='text'&&el.fontFamily===QA_COVER_BADGE_FONT))
    parts.push('<defs><style>'+qaCoverBadgeFontCss+'</style></defs>');
  const w = canvas.w, h = canvas.h;

  // Background — opacity applies only to the background layer, never to elements above.
  const bg = canvas.bg || { type: 'color', value: '#FDFBFC' };
  const bgId = 'bg-' + uid();
  const bgOpacity = bg.opacity != null ? bg.opacity : 1;
  const opacityAttr = bgOpacity < 1 ? ` opacity="${bgOpacity}"` : '';
  // Always paint a solid backstop first so partial-opacity bgs don't reveal nothing.
  parts.push(`<rect width="${w}" height="${h}" fill="#FDFBFC"/>`);
  if (bg.type === 'color' || !bg.type) {
    parts.push(`<rect width="${w}" height="${h}" fill="${bg.value || '#FDFBFC'}"${opacityAttr}/>`);
  } else if (bg.type === 'gradient') {
    // Parse simple linear-gradient(<angle>deg, <c1> 0%, <c2> 100%)
    const g = parseGradient(bg.value, bgId);
    parts.push(g.defs);
    parts.push(`<rect width="${w}" height="${h}" fill="${g.fill}"${opacityAttr}/>`);
  } else if (bg.type === 'image') {
    parts.push(`<image width="${w}" height="${h}" preserveAspectRatio="xMidYMid slice" href="${escapeAttr(bg.value)}"${opacityAttr}/>`);
  }

  // Elements in draw order
  for (const el of canvas.elements) {
    if (el.hidden) continue;
    parts.push(elementToSVG(el, embedImages));
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${parts.join('')}</svg>`;
}

function parseGradient(gradientCss, id) {
  // Very small parser: supports linear-gradient(<Ndeg>, c1 p%, c2 p%[, ...])
  // and radial-gradient(circle at X% Y%, c1 p%, ...)
  const isRadial = gradientCss.startsWith('radial-gradient');
  const inner = gradientCss.slice(gradientCss.indexOf('(') + 1, gradientCss.lastIndexOf(')'));
  const tokens = splitTopLevel(inner);
  let angle = 180, cx = 50, cy = 50;
  let stops = [];

  if (isRadial) {
    // First token like "circle at 30% 20%"
    const m = tokens[0].match(/at\s+(\d+)%\s+(\d+)%/);
    if (m) { cx = +m[1]; cy = +m[2]; }
    stops = tokens.slice(1);
  } else {
    // First token like "135deg"
    const m = tokens[0].match(/(-?\d+)deg/);
    if (m) angle = +m[1];
    else if (!/^#|^rgb|^var/.test(tokens[0])) {
      // fallback — treat all tokens as stops
      stops = tokens;
    }
    if (m) stops = tokens.slice(1);
    else if (!stops.length) stops = tokens;
  }

  const stopEls = stops.map(s => {
    const m = s.match(/^(.+?)\s+(\d+(?:\.\d+)?)%$/);
    if (m) return `<stop offset="${m[2]}%" stop-color="${m[1].trim()}"/>`;
    return `<stop stop-color="${s.trim()}"/>`;
  }).join('');

  if (isRadial) {
    return {
      defs: `<defs><radialGradient id="${id}" cx="${cx}%" cy="${cy}%" r="70%">${stopEls}</radialGradient></defs>`,
      fill: `url(#${id})`,
    };
  }
  // Convert CSS angle (0 = up) to SVG (x1,y1) -> (x2,y2)
  const rad = (angle - 90) * Math.PI / 180;
  const x1 = 50 - Math.cos(rad) * 50;
  const y1 = 50 - Math.sin(rad) * 50;
  const x2 = 50 + Math.cos(rad) * 50;
  const y2 = 50 + Math.sin(rad) * 50;
  return {
    defs: `<defs><linearGradient id="${id}" x1="${x1}%" y1="${y1}%" x2="${x2}%" y2="${y2}%">${stopEls}</linearGradient></defs>`,
    fill: `url(#${id})`,
  };
}

function splitTopLevel(str) {
  const out = []; let depth = 0, buf = '';
  for (const ch of str) {
    if (ch === '(') depth++;
    if (ch === ')') depth--;
    if (ch === ',' && depth === 0) { out.push(buf.trim()); buf = ''; }
    else buf += ch;
  }
  if (buf.trim()) out.push(buf.trim());
  return out;
}

function escapeAttr(s) { return String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }
function escapeText(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }

function transformFor(el) {
  const flip = el.flipX || el.flipY
    ? ` translate(${el.flipX ? el.w : 0} ${el.flipY ? el.h : 0}) scale(${el.flipX ? -1 : 1} ${el.flipY ? -1 : 1})` : '';
  return `translate(${el.x}, ${el.y}) rotate(${el.rot || 0}, ${el.w / 2}, ${el.h / 2})${flip}`;
}

function croppedPhotoSVG(el){
  const r=photoCropRect(el);if(!r)return '';
  return `<svg width="${el.w}" height="${el.h}" viewBox="${r.sx} ${r.sy} ${r.sw} ${r.sh}" preserveAspectRatio="none" overflow="hidden"><image width="${el.crop.sourceW}" height="${el.crop.sourceH}" href="${escapeAttr(el.src)}"/></svg>`;
}

function elementToSVG(el, embedImages) {
  const t = transformFor(el);
  const op = el.opacity != null ? ` opacity="${el.opacity}"` : '';
  const stroke = el.stroke && el.stroke !== 'transparent' ? ` stroke="${el.stroke}" stroke-width="${el.strokeWidth || 0}"` : '';

  if(el.type==='color-fade')return `<g transform="${t}"${op}>${colorFadeSVG(el)}</g>`;
  if (el.type === 'rect') {
    const dash = el.dashedStroke && el.strokeWidth ? ` stroke-dasharray="${el.strokeWidth * 2.5} ${el.strokeWidth * 2}"` : '';
    return `<g transform="${t}"${op}><rect width="${el.w}" height="${el.h}" fill="${el.fill}" rx="${el.radius || 0}" ry="${el.radius || 0}"${stroke}${dash}/></g>`;
  }
  if (el.type === 'circle') {
    return `<g transform="${t}"${op}><ellipse cx="${el.w / 2}" cy="${el.h / 2}" rx="${el.w / 2}" ry="${el.h / 2}" fill="${el.fill}"${stroke}/></g>`;
  }
  if (el.type === 'triangle') {
    const pts = `${el.w * 0.5},${el.h * 0.05} ${el.w * 0.95},${el.h * 0.95} ${el.w * 0.05},${el.h * 0.95}`;
    return `<g transform="${t}"${op}><polygon points="${pts}" fill="${el.fill}"${stroke}/></g>`;
  }
  if (el.type === 'diamond') {
    const pts = `${el.w * 0.5},${el.h * 0.05} ${el.w * 0.95},${el.h * 0.5} ${el.w * 0.5},${el.h * 0.95} ${el.w * 0.05},${el.h * 0.5}`;
    return `<g transform="${t}"${op}><polygon points="${pts}" fill="${el.fill}"${stroke}/></g>`;
  }
  if (el.type === 'star') {
    const cx = el.w / 2, cy = el.h / 2, oR = Math.min(cx, cy) * 0.9, points = el.points || 5;
    const rx = el.points ? cx * .9 : oR, ry = el.points ? cy * .9 : oR;
    const pts = [];
    for (let i = 0; i < points * 2; i++) {
      const r = i % 2 === 0 ? 1 : (el.innerRatio || .44);
      const a = (Math.PI / points) * i - Math.PI / 2;
      pts.push(`${cx + Math.cos(a) * rx * r},${cy + Math.sin(a) * ry * r}`);
    }
    return `<g transform="${t}"${op}><polygon points="${pts.join(' ')}" fill="${el.fill}"${stroke}/></g>`;
  }
  if (el.type === 'heart') {
    // Path scaled from 24x24
    const s = `scale(${el.w / 24}, ${el.h / 24})`;
    return `<g transform="${t}"${op}><g transform="${s}"><path d="M12 21s-8-5.3-8-11.5A5.5 5.5 0 0112 5a5.5 5.5 0 018 4.5C20 15.7 12 21 12 21z" fill="${el.fill}"${stroke}/></g></g>`;
  }
  if (el.type === 'polygon') {
    const sides = el.sides || 6;
    const cx = el.w / 2, cy = el.h / 2, r = Math.min(cx, cy) * 0.96;
    const pts = [];
    for (let i = 0; i < sides; i++) {
      const a = (Math.PI * 2 / sides) * i - Math.PI / 2;
      pts.push(`${cx + Math.cos(a) * r},${cy + Math.sin(a) * r}`);
    }
    return `<g transform="${t}"${op}><polygon points="${pts.join(' ')}" fill="${el.fill}"${stroke}/></g>`;
  }
  if (el.type === 'line') {
    return `<g transform="${t}"${op}><line x1="0" y1="${el.h / 2}" x2="${el.w}" y2="${el.h / 2}" stroke="${el.stroke}" stroke-width="${el.strokeWidth || 4}" stroke-linecap="round"/></g>`;
  }
  if (el.type === 'arrow') {
    const mid = 'aM-' + el.id;
    return `<g transform="${t}"${op}><defs><marker id="${mid}" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" fill="${el.stroke}"/></marker></defs><line x1="4" y1="${el.h / 2}" x2="${el.w - 8}" y2="${el.h / 2}" stroke="${el.stroke}" stroke-width="${el.strokeWidth || 4}" stroke-linecap="round" marker-end="url(#${mid})"/></g>`;
  }
  if (el.type === 'text'&&((el.textEffect&&el.textEffect!=='none')||el.highlightWords?.length||el.strike)&&hasTextAppearance(el))return `<g transform="${t}"${op}>${textAppearanceSVG(el)}</g>`;
  if (el.type === 'text') {
    const fs = el.fontSize || 24;
    const ff = escapeAttr(el.fontFamily || 'sans-serif');
    const fw = el.fontWeight || 400;
    const fst = el.italic ? 'italic' : 'normal';
    const dec = el.underline ? 'underline' : 'none';
    const anchor = el.align === 'left' ? 'start' : el.align === 'right' ? 'end' : 'middle';
    const anchorX = el.align === 'left' ? 4 : el.align === 'right' ? el.w - 4 : el.w / 2;
    // Word-wrap each explicit line to element width so text stays visible in thumbnails + previews.
    // Uses an average-glyph-width heuristic tuned for the mix of serif/sans used in this app.
    const rawLines = String(el.text || '').split(/\r?\n/);
    const lines = textLayout(el).lines;
    const lh = fs * (el.lineHeight || 1.2);
    // Vertical center
    const totalH = lh * lines.length;
    const startY = 4 + (lh - fs) / 2 + fs * 0.8;
    const tspans = lines.map((ln, i) => `<tspan x="${anchorX}" y="${startY + i * lh}">${escapeText(ln)}</tspan>`).join('');
    return `<g transform="${t}"${op}><text font-family="${ff}" font-size="${fs}" font-weight="${fw}" font-style="${fst}" text-decoration="${dec}" letter-spacing="${el.letterSpacing || 0}" fill="${el.color}" text-anchor="${anchor}">${tspans}</text></g>`;
  }
  if (el.type === 'image') {
    const f = {brightness:100,contrast:100,saturate:100,blur:0,...el.filter};
    const fid = 'flt-' + el.id;
    const filter = (f.brightness !== 100 || f.contrast !== 100 || f.saturate !== 100 || f.blur !== 0)
      ? `<filter id="${fid}"><feColorMatrix type="saturate" values="${f.saturate / 100}"/><feComponentTransfer><feFuncR type="linear" slope="${(f.brightness / 100) * (f.contrast / 100)}" intercept="${(1 - f.contrast / 100) / 2}"/><feFuncG type="linear" slope="${(f.brightness / 100) * (f.contrast / 100)}" intercept="${(1 - f.contrast / 100) / 2}"/><feFuncB type="linear" slope="${(f.brightness / 100) * (f.contrast / 100)}" intercept="${(1 - f.contrast / 100) / 2}"/></feComponentTransfer>${f.blur ? `<feGaussianBlur stdDeviation="${f.blur}"/>` : ''}</filter>`
      : '';
    const filterAttr = filter ? ` filter="url(#${fid})"` : '';
    const clipId = 'clip-' + el.id;
    const contain = fitsWholeImage(el);
    let clipShape = '';
    if (hasBrandLogoMask(el)) {
      clipShape = `<circle cx="${el.w / 2}" cy="${el.h / 2}" r="${brandLogoSize(el) / 2}"/>`;
    } else if (!contain && el.radius > 0) {
      clipShape = `<rect width="${el.w}" height="${el.h}" rx="${el.radius}" ry="${el.radius}"/>`;
    }
    const clip = clipShape ? `<defs><clipPath id="${clipId}">${clipShape}</clipPath></defs>` : '';
    const clipAttr = clipShape ? ` clip-path="url(#${clipId})"` : '';
    if(el.crop&&!contain&&photoCropRect(el))return `<g transform="${t}"${op}>${filter}${clip}<g${filterAttr}${clipAttr}>${croppedPhotoSVG(el)}</g></g>`;
    return `<g transform="${t}"${op}>${filter}${clip}<image width="${el.w}" height="${el.h}" preserveAspectRatio="xMidYMid ${contain ? 'meet' : 'slice'}" href="${escapeAttr(el.src)}"${filterAttr}${clipAttr}/></g>`;
  }
  if (el.type === 'icon') {
    const paths = iconMarkup(el.name,el.iconAccent);
    const size = Math.min(el.w, el.h);
    const s = `translate(${(el.w - size) / 2} ${(el.h - size) / 2}) scale(${size / 24})`;
    const color = el.name.startsWith('closing_') ? ` color="${el.color}"` : '';
    return `<g transform="${t}"${op}><g transform="${s}"${color} fill="none" stroke="${el.color}" stroke-width="${el.strokeWidth || 1.5}" stroke-linecap="round" stroke-linejoin="round">${paths}</g></g>`;
  }
  if (el.type === 'frame') {
    const rx = el.shape === 'circle' ? el.w / 2 : el.shape === 'rounded' ? 16 : 0;
    const ry = el.shape === 'circle' ? el.h / 2 : el.shape === 'rounded' ? 16 : 0;
    const clipId = 'clip-' + el.id;
    const f = {brightness:100,contrast:100,saturate:100,blur:0,...el.filter};
    const fid = 'flt-' + el.id;
    const filter = (f.brightness !== 100 || f.contrast !== 100 || f.saturate !== 100 || f.blur !== 0)
      ? `<filter id="${fid}"><feColorMatrix type="saturate" values="${f.saturate / 100}"/><feComponentTransfer><feFuncR type="linear" slope="${(f.brightness / 100) * (f.contrast / 100)}" intercept="${(1 - f.contrast / 100) / 2}"/><feFuncG type="linear" slope="${(f.brightness / 100) * (f.contrast / 100)}" intercept="${(1 - f.contrast / 100) / 2}"/><feFuncB type="linear" slope="${(f.brightness / 100) * (f.contrast / 100)}" intercept="${(1 - f.contrast / 100) / 2}"/></feComponentTransfer>${f.blur ? `<feGaussianBlur stdDeviation="${f.blur}"/>` : ''}</filter>`
      : '';
    const filterAttr = filter ? ` filter="url(#${fid})"` : '';
    let inner = '';
    if (el.src) {
      const image=el.crop&&photoCropRect(el)?croppedPhotoSVG(el):`<image width="${el.w}" height="${el.h}" preserveAspectRatio="xMidYMid slice" href="${escapeAttr(el.src)}"/>`;
      inner = `<defs><clipPath id="${clipId}"><rect width="${el.w}" height="${el.h}" rx="${rx}" ry="${ry}"/></clipPath></defs><g clip-path="url(#${clipId})">${filter}<g${filterAttr}>${image}</g></g>`;
    } else {
      inner = `<rect width="${el.w}" height="${el.h}" fill="${el.bg}" rx="${rx}" ry="${ry}" stroke="rgba(194,96,168,0.4)" stroke-width="2" stroke-dasharray="8 6"/>`;
    }
    return `<g transform="${t}"${op}>${inner}</g>`;
  }
  return '';
}

// ---------- File save helper ----------
function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}


// ---------- SVG → PNG/JPEG raster via <canvas> ----------
async function rasterizeSVG(svgString, w, h, mime = 'image/png', quality = 0.92, scale = 2) {
  const output=document.createElement('canvas');
  try {
    output.width=w*scale;
    output.height=h*scale;
    const ctx=output.getContext('2d');
    if(!ctx)throw Error('Not enough memory to prepare this image.');
    if(mime==='image/jpeg'){ctx.fillStyle='#FFFFFF';ctx.fillRect(0,0,output.width,output.height);}
    await paintDesignSVG(ctx,svgString,output.width,output.height);
    return await encodeDesignImage(output,mime,quality);
  }finally{output.width=output.height=0;}
}

function encodeDesignImage(canvas,mime,quality){
  return new Promise((resolve,reject)=>canvas.toBlob(blob=>blob?resolve(blob):reject(new Error('Could not prepare image')),mime,quality));
}

async function paintDesignSVG(ctx,svg,w,h){
  const url=URL.createObjectURL(new Blob([svg],{type:'image/svg+xml;charset=utf-8'}));
  const img=new Image();
  try{
    await new Promise((resolve,reject)=>{
      img.onload=resolve;
      img.onerror=()=>reject(Error('Could not render artwork.'));
      img.src=url;
    });
    ctx.drawImage(img,0,0,w,h);
  }finally{
    img.onload=img.onerror=null;
    img.removeAttribute('src');
    URL.revokeObjectURL(url);
  }
}

// ---------- Export orchestrator ----------
async function rasterizeDesign(canvas,mime='image/png',scale=1,quality=.95){
  await window.ensureDesignFonts?.(canvas);
  if(typeof QA_COVER_BADGE_FONT!=='undefined'&&canvas.elements.some(el=>!el.hidden&&el.type==='text'&&el.fontFamily===QA_COVER_BADGE_FONT))
    await document.fonts.load('400 45px "'+QA_COVER_BADGE_FONT+'"');
  await document.fonts.ready;
  const fetchDesignImage=async src=>{
    const response=await fetch(src);
    if(!response.ok)throw new Error('An image could not be loaded for download. Replace it and try again.');
    return response.blob();
  };
  const embed=async src=>{
    if(!src||src.startsWith('data:'))return src;
    const blob=await fetchDesignImage(src);return new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.onerror=reject;reader.readAsDataURL(blob);});
  };
  const background=canvas.bg?.type==='image'?{...canvas.bg,value:await embed(canvas.bg.value)}:canvas.bg;
  const output=document.createElement('canvas');output.width=Math.max(1,Math.round(canvas.w*scale));output.height=Math.max(1,Math.round(canvas.h*scale));
  try {
  const ctx=output.getContext('2d');
  if(!ctx)throw Error('Not enough memory to prepare this image.');
  if(scale!==1)ctx.scale(scale,scale);
  // Paint layers directly without encoding and decoding another full-slide PNG.
  const paintSVG=svg=>paintDesignSVG(ctx,svg,canvas.w,canvas.h);
  await paintSVG(canvasToSVG({...canvas,bg:background,elements:[]}));
  for(const el of canvas.elements){
    if(el.hidden)continue;
    if(el.type==='image'&&el.src){
      // Draw the original upload directly at final pixel size, not a preview
      // thumbnail or a second, intermediate full-slide raster.
      const img=new Image();
      const url=el.src.startsWith('data:')?null:URL.createObjectURL(await fetchDesignImage(el.src));
      try{
      img.src=url||el.src;
      await img.decode();
      ctx.save();ctx.translate(el.x+el.w/2,el.y+el.h/2);ctx.rotate((el.rot||0)*Math.PI/180);ctx.translate(-el.w/2,-el.h/2);
      ctx.globalAlpha=el.opacity??1;ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high';
      const f=el.filter||{};
      ctx.filter=`brightness(${f.brightness??100}%) contrast(${f.contrast??100}%) saturate(${f.saturate??100}%) blur(${f.blur||0}px)`;
      if (hasBrandLogoMask(el)) {
        ctx.beginPath();
        ctx.arc(el.w / 2, el.h / 2, brandLogoSize(el) / 2, 0, Math.PI * 2);
        ctx.clip();
      }
      if (el.flipX || el.flipY) {
        ctx.translate(el.flipX ? el.w : 0, el.flipY ? el.h : 0);
        ctx.scale(el.flipX ? -1 : 1, el.flipY ? -1 : 1);
      }
      if (fitsWholeImage(el)) {
        const fit = Math.min(el.w / img.naturalWidth, el.h / img.naturalHeight);
        const width = img.naturalWidth * fit, height = img.naturalHeight * fit;
        ctx.drawImage(img, (el.w - width) / 2, (el.h - height) / 2, width, height);
      } else {
        if(el.radius){ctx.beginPath();ctx.roundRect(0,0,el.w,el.h,Math.min(el.radius,el.w/2,el.h/2));ctx.clip();}
        const fit=Math.max(el.w/img.naturalWidth,el.h/img.naturalHeight),sw=el.w/fit,sh=el.h/fit;
        const crop=el.crop&&photoCropRect(el);
        if(crop)ctx.drawImage(img,crop.sx,crop.sy,crop.sw,crop.sh,0,0,el.w,el.h);
        else ctx.drawImage(img,(img.naturalWidth-sw)/2,(img.naturalHeight-sh)/2,sw,sh,0,0,el.w,el.h);
      }
      ctx.restore();
      }finally{
        img.removeAttribute('src');
        if(url)URL.revokeObjectURL(url);
      }
      continue;
    }
    if(el.type!=='text'){const embedded=el.src?{...el,src:await embed(el.src)}:el;await paintSVG(`<svg xmlns="http://www.w3.org/2000/svg" width="${canvas.w}" height="${canvas.h}">${elementToSVG(embedded,true)}</svg>`);continue;}
    ctx.save();ctx.translate(el.x+el.w/2,el.y+el.h/2);ctx.rotate((el.rot||0)*Math.PI/180);ctx.translate(-el.w/2,-el.h/2);
    if(((el.textEffect&&el.textEffect!=='none')||el.highlightWords?.length||el.strike)&&hasTextAppearance(el)){ctx.globalAlpha=el.opacity??1;drawTextAppearance(ctx,el);ctx.restore();continue;}
    ctx.globalAlpha=el.opacity??1;ctx.fillStyle=el.color;ctx.font=`${el.italic?'italic':'normal'} ${el.fontWeight||400} ${el.fontSize}px "${el.fontFamily}"`;
    if('letterSpacing' in ctx)ctx.letterSpacing=`${el.letterSpacing||0}px`;
    ctx.textAlign=el.align==='center'?'center':el.align==='right'?'right':'left';ctx.textBaseline='alphabetic';
    const x=el.align==='center'?el.w/2:el.align==='right'?el.w-4:4;
    const lh=el.fontSize*(el.lineHeight||1.2),y=4+(lh-el.fontSize)/2+el.fontSize*.8;
    textLayout(el).lines.forEach((line,i)=>{ctx.fillText(line,x,y+i*lh);if(el.underline){const width=ctx.measureText(line).width;const left=x-(el.align==='center'?width/2:el.align==='right'?width:0);ctx.fillRect(left,y+i*lh+el.fontSize*.1,width,Math.max(1,el.fontSize*.05));}});
    ctx.restore();
  }
  return await encodeDesignImage(output,mime,quality);
  }finally{output.width=output.height=0;}
}
async function prepareImageFiles(canvases, format, filename) {
  const mime = format === 'png' ? 'image/png' : 'image/jpeg';
  const ext = format === 'png' ? 'png' : 'jpg';
  const files = [];
  for (const [index, canvas] of canvases.entries()) {
    const suffix = canvases.length > 1 ? `-${String(index + 1).padStart(2, '0')}` : '';
    const blob = await rasterizeDesign(canvas, mime);
    files.push(new File([blob], `${filename}${suffix}.${ext}`, { type: blob.type }));
  }
  return files;
}

async function exportCanvases(canvases, format, filename = 'design') {
  if (format === 'png' || format === 'jpg') {
    const files = await prepareImageFiles(canvases, format, filename);
    if (files.length > 1) {
      const ext = format === 'png' ? 'png' : 'jpg';
      const entries = [];
      for (const [index, file] of files.entries()) {
        entries.push({
          name: `${String(index + 1).padStart(2, '0')}.${ext}`,
          bytes: new Uint8Array(await file.arrayBuffer()),
        });
      }
      downloadBlob(makeImageZip(entries), `${filename}-carousel.zip`);
    } else if (files.length) {
      downloadBlob(files[0], files[0].name);
    }
    return;
  }
  if (format === 'svg') {
    for (let i = 0; i < canvases.length; i++) {
      const c = canvases[i];
      const svg = canvasToSVG(c);
      const blob = new Blob([svg], { type: 'image/svg+xml' });
      const suffix = canvases.length > 1 ? `-${String(i + 1).padStart(2, '0')}` : '';
      downloadBlob(blob, `${filename}${suffix}.svg`);
      await new Promise(r => setTimeout(r, 250));
    }
    return;
  }
  if (format === 'pdf') {
    // Vector PDF: multi-page, each page = one canvas as embedded SVG.
    // We do this by writing a minimal PDF that draws each canvas as a rasterized page
    // OR by using print. Since a hand-rolled vector PDF is complex, we open a print window
    // where each canvas is a full-page SVG — user can Save as PDF via native dialog,
    // which preserves vectors from browsers.
    openPrintWindow(canvases, filename);
    return;
  }
}

// Stored ZIP: one ordered download, avoiding mobile multiple-download blocking.
function makeImageZip(files){
  const local=[],central=[];let offset=0;
  const crc=bytes=>{let value=0xffffffff;for(const b of bytes){value^=b;for(let i=0;i<8;i++)value=(value>>>1)^((value&1)?0xedb88320:0);}return (value^0xffffffff)>>>0;};
  for(const file of files){
    const name=new TextEncoder().encode(file.name),sum=crc(file.bytes);
    const header=new Uint8Array(30+name.length),h=new DataView(header.buffer);
    h.setUint32(0,0x04034b50,true);h.setUint16(4,20,true);h.setUint32(14,sum,true);h.setUint32(18,file.bytes.length,true);h.setUint32(22,file.bytes.length,true);h.setUint16(26,name.length,true);header.set(name,30);
    const directory=new Uint8Array(46+name.length),d=new DataView(directory.buffer);
    d.setUint32(0,0x02014b50,true);d.setUint16(4,20,true);d.setUint16(6,20,true);d.setUint32(16,sum,true);d.setUint32(20,file.bytes.length,true);d.setUint32(24,file.bytes.length,true);d.setUint16(28,name.length,true);d.setUint32(42,offset,true);directory.set(name,46);
    local.push(header,file.bytes);central.push(directory);offset+=header.length+file.bytes.length;
  }
  const centralLength=central.reduce((n,b)=>n+b.length,0),end=new Uint8Array(22),e=new DataView(end.buffer);
  e.setUint32(0,0x06054b50,true);e.setUint16(8,files.length,true);e.setUint16(10,files.length,true);e.setUint32(12,centralLength,true);e.setUint32(16,offset,true);
  return new Blob([...local,...central,end],{type:'application/zip'});
}

function openPrintWindow(canvases, filename) {
  const w = window.open('', '_blank');
  if (!w) { alert('Please allow popups to export as PDF'); return; }
  const pages = canvases.map(c => {
    const svg = canvasToSVG(c);
    return `<div class="page" style="width:${c.w}px;height:${c.h}px;">${svg}</div>`;
  }).join('');
  const fontLinks=[...document.querySelectorAll('link[rel="stylesheet"]')].filter(link=>link.href.startsWith('https://fonts.googleapis.com/')).map(link=>link.outerHTML).join('');
  w.document.write(`<!doctype html><html><head><title>${escapeText(filename)}</title>${fontLinks}
<style>
  @page { margin: 0; size: auto; }
  html, body { margin: 0; padding: 0; background: #fff; }
  .page { display: block; page-break-after: always; overflow: hidden; }
  .page:last-child { page-break-after: auto; }
  .page svg { width: 100%; height: 100%; display: block; }
  .cta { position: fixed; top: 16px; right: 16px; z-index: 10;
    background: #2A1F2A; color: white; padding: 10px 16px; border-radius: 10px;
    font: 500 13px/1.4 system-ui, sans-serif; cursor: pointer; border: none;
    box-shadow: 0 8px 24px rgba(0,0,0,.2); }
  @media print { .cta { display: none; } }
</style>
</head><body>
<button class="cta" onclick="window.print()">Save as PDF ⌘P</button>
${pages}
<script>window.addEventListener('load',()=>document.fonts.ready.then(()=>window.print()),{once:true});</script>
</body></html>`);
  w.document.close();
}

// ---------- Reorder actions (dispatch helpers) ----------


Object.assign(window, { canvasToSVG, elementToSVG, rasterizeSVG, exportCanvases, downloadBlob });
