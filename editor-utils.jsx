// Multi-project state + reducer + history + helpers
const { useReducer, useEffect, useRef, useState, useCallback, useMemo, createContext, useContext } = React;

const uid = () => Math.random().toString(36).slice(2, 9);
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const now = () => Date.now();

// Canvas size presets
const SIZE_PRESETS = [
  { id: 'ig-post',      name: 'Instagram Post',     w: 1080, h: 1080, group: 'Social' },
  { id: 'ig-portrait',  name: 'Instagram Portrait', w: 1080, h: 1350, group: 'Social' },
  { id: 'ig-reel-cover', name: 'Instagram Reel cover', w: 1080, h: 1920, group: 'Social' },
  { id: 'ig-story',     name: 'Instagram Story',    w: 1080, h: 1920, group: 'Social' },
  { id: 'fb-post',      name: 'Facebook Post',      w: 1200, h: 630,  group: 'Social' },
  { id: 'yt-thumb',     name: 'YouTube Thumbnail',  w: 1280, h: 720,  group: 'Social' },
  { id: 'tiktok',       name: 'TikTok Video',       w: 1080, h: 1920, group: 'Social' },
  { id: 'presentation', name: 'Presentation 16:9',  w: 1920, h: 1080, group: 'Print' },
  { id: 'a4-l',         name: 'A4 Landscape',       w: 1123, h: 794,  group: 'Print' },
  { id: 'poster',       name: 'Poster 18×24',       w: 1800, h: 2400, group: 'Print' },
  { id: 'square-sm',    name: 'Square 800',         w: 800,  h: 800,  group: 'Print' },
];

const defaultCanvas = (name = 'Page 1', preset = SIZE_PRESETS[0]) => ({
  id: uid(),
  name,
  w: preset.w, h: preset.h,
  bg: { type: 'color', value: '#FDFBFC' },
  elements: [],
});

function defaultNewPageSize(project) {
  const sizeKey = canvas => `${canvas.w}x${canvas.h}`;
  const counts = new Map();
  for (const canvas of project.canvases) {
    const key = sizeKey(canvas);
    counts.set(key, (counts.get(key) || 0) + 1);
  }

  // Match the most common size so a stray square page cannot set the default.
  // If sizes are tied, prefer the active page.
  let best = project.canvases.find(canvas => canvas.id === project.activeCanvasId) || project.canvases[0];
  if (!best) return SIZE_PRESETS[0];
  for (const canvas of project.canvases) {
    if (counts.get(sizeKey(canvas)) > counts.get(sizeKey(best))) best = canvas;
  }
  return best;
}

function resizeSlideToFit(canvas, { w, h }) {
  const scale = Math.min(w / canvas.w, h / canvas.h);
  const offsetX = (w - canvas.w * scale) / 2;
  const offsetY = (h - canvas.h * scale) / 2;
  const elements = canvas.elements.map(el => {
    const next = { ...el, x: offsetX + el.x * scale, y: offsetY + el.y * scale, w: el.w * scale, h: el.h * scale };
    for (const key of ['fontSize', 'letterSpacing', 'radius', 'strokeWidth']) {
      if (Number.isFinite(el[key]) && !(key === 'strokeWidth' && el.type === 'icon')) next[key] = el[key] * scale;
    }
    if (el.filter?.blur) next.filter = { ...el.filter, blur: el.filter.blur * scale };
    return next;
  });
  return { ...canvas, w, h, elements };
}

const isIllustration = el => el.type === 'icon' || !!el.stickerId || !!el.ctaGroup;

const isBrandLogo = el => el.type === 'image' && (el.role === 'logo' || el.brandSlot === 'logo');
const hasBrandLogoMask = el => isBrandLogo(el) && el.src === 'assets/wpr-logo.png';
const keepsAspectOnResize = el => isIllustration(el) || el.type==='image' || el.type==='frame';
const isSquareFrame = el => el.type==='frame'&&['circle','square'].includes(el.shape);
const fitsWholeImage = el => el.imageFit?el.imageFit==='contain':isBrandLogo(el)||isIllustration(el);
const brandLogoSize = el => Math.min(el.w, el.h);

function illustrationAspect(el) {
  if (el.type === 'icon') return 1;
  if (Number.isFinite(el.artworkAspect) && el.artworkAspect > 0) return el.artworkAspect;
  const sticker = FLORAL_STICKERS.find(item => item.id === el.stickerId);
  return sticker ? sticker.width / sticker.height : el.w / el.h;
}

function illustrationSize(el) {
  const aspect = illustrationAspect(el);
  return Math.min(el.w, el.h * aspect) * Math.max(1, 1 / aspect);
}

function illustrationSizePatch(el, size = illustrationSize(el)) {
  const aspect = illustrationAspect(el);
  const w = size * Math.min(1, aspect);
  const h = size * Math.min(1, 1 / aspect);
  return { w, h, x: el.x + (el.w - w) / 2, y: el.y + (el.h - h) / 2 };
}

function brandLogoSizePatch(el, size = brandLogoSize(el)) {
  return { w: size, h: size, x: el.x + (el.w - size) / 2, y: el.y + (el.h - size) / 2 };
}

// Project canvas movement onto the visible diagonal. The element rotates
// about its centre, so move that centre by half the diagonal change.
function rotatedCornerResize(el, handle, dx, dy, min) {
  const angle = el.rot * Math.PI / 180;
  const cos = Math.cos(angle), sin = Math.sin(angle);
  const x = handle.includes('w') ? -el.w : el.w;
  const y = handle.includes('n') ? -el.h : el.h;
  const vx = x * cos - y * sin, vy = x * sin + y * cos;
  const scale = Math.max(min / el.w, min / el.h,
    1 + (dx * vx + dy * vy) / (vx * vx + vy * vy));
  const w = el.w * scale, h = el.h * scale;
  return {
    w, h,
    x: el.x + (el.w - w + vx * (scale - 1)) / 2,
    y: el.y + (el.h - h + vy * (scale - 1)) / 2,
  };
}

function proportionalElementResize(el, handle, width, height, min) {
  if (isBrandLogo(el)||isSquareFrame(el)) {
    const dx = width - el.w;
    const dy = height - el.h;
    const delta = Math.abs(dx) >= Math.abs(dy) ? dx : dy;
    const size = Math.max(min, brandLogoSize(el) + delta);
    const x = handle.includes('w') ? el.x + el.w - size : el.x;
    const y = handle.includes('n') ? el.y + el.h - size : el.y;
    return { w: size, h: size, x, y };
  }

  const sx = width / el.w;
  const sy = height / el.h;
  const factor = Math.abs(sx - 1) >= Math.abs(sy - 1) ? sx : sy;
  if(!isIllustration(el)){
    const scale=Math.max(min/el.w,min/el.h,factor),w=el.w*scale,h=el.h*scale;
    return {w,h,x:handle.includes('w')?el.x+el.w-w:el.x,y:handle.includes('n')?el.y+el.h-h:el.y};
  }
  const size = Math.max(min, illustrationSize(el) * factor);
  const { w, h } = illustrationSizePatch(el, size);
  return { w, h, x: handle.includes('w') ? el.x + el.w - w : el.x, y: handle.includes('n') ? el.y + el.h - h : el.y };
}

const newElement = (type, patch = {}) => {
  const base = {
    id: uid(), type,
    x: 100, y: 100, w: 200, h: 200,
    rot: 0, opacity: 1, locked: false, hidden: false,
  };
  const defaults = {
    text: { text: 'Add your text', fontFamily: 'Montserrat', fontSize: 46, fontWeight: 400, italic: false, underline: false, align: 'center', color: '#2A1F2A', letterSpacing: 0, lineHeight: 1.2 },
    rect: { fill: '#F1CFEA', stroke: 'transparent', strokeWidth: 0, radius: 12 },
    circle: { fill: '#D98BC6', stroke: 'transparent', strokeWidth: 0 },
    triangle: { fill: '#E8B8DC', stroke: 'transparent', strokeWidth: 0 },
    line: { stroke: '#2A1F2A', strokeWidth: 4 },
    star: { fill: '#D98BC6', stroke: 'transparent', strokeWidth: 0 },
    heart: { fill: '#D98BC6', stroke: 'transparent', strokeWidth: 0 },
    polygon: { fill: '#F1CFEA', stroke: 'transparent', strokeWidth: 0, sides: 6 },
    diamond: { fill: '#E8B8DC', stroke: 'transparent', strokeWidth: 0 },
    arrow: { stroke: '#2A1F2A', strokeWidth: 4 },
    image: { src: '', filter: { brightness: 100, contrast: 100, saturate: 100, blur: 0 }, radius: 0 },
    icon: { name: 'sparkle', color: '#C260A8', strokeWidth: 1.5 },
    'color-fade': {fadeColor:'#F1CFEA',fadeDirection:'left',fadeCoverage:50,fadeSoftness:50},
    frame: { shape: 'circle', src: '', bg: '#F7E1F0' },
  };
  return { ...base, ...defaults[type], ...patch };
};

function photoFilterStyle(el){const f=el.filter||{};return `brightness(${f.brightness??100}%) contrast(${f.contrast??100}%) saturate(${f.saturate??100}%) blur(${f.blur||0}px)`;}

function photoSizePatch(el,width){
  if(isBrandLogo(el)||isSquareFrame(el))return brandLogoSizePatch(el,Math.max(10,width));
  const w=Math.max(10,width),h=w*el.h/Math.max(1,el.w);
  return {w,h,x:el.x+(el.w-w)/2,y:el.y+(el.h-h)/2};
}
function photoCropRect(el){
  const c=el.crop;
  if(!c||!Number.isFinite(c.sourceW)||!Number.isFinite(c.sourceH)||c.sourceW<=0||c.sourceH<=0)return null;
  if(c.rect){const r=c.rect;return ['sx','sy','sw','sh'].every(k=>Number.isFinite(r[k]))&&r.sx>=0&&r.sy>=0&&r.sw>0&&r.sh>0&&r.sx+r.sw<=c.sourceW+1e-7&&r.sy+r.sh<=c.sourceH+1e-7?{...r}:null;}
  const zoom=clamp(Number(c.zoom)||1,1,5),x=clamp(Number(c.x)||0,0,1),y=clamp(Number(c.y)||0,0,1);
  const scale=Math.max(el.w/c.sourceW,el.h/c.sourceH)*zoom,sw=el.w/scale,sh=el.h/scale;
  return {sx:(c.sourceW-sw)*x,sy:(c.sourceH-sh)*y,sw,sh};
}
function photoImageStyle(el){
  const contain=el.type!=='frame'&&fitsWholeImage(el),c=!contain&&el.crop;
  const r=c?.rect&&photoCropRect(el);
  if(r)return {width:`${c.sourceW/r.sw*100}%`,height:`${c.sourceH/r.sh*100}%`,maxWidth:'none',display:'block',objectFit:'fill',transform:`translate(${-r.sx/c.sourceW*100}%,${-r.sy/c.sourceH*100}%)`,pointerEvents:'none'};
  const x=c?clamp(Number(c.x)||0,0,1)*100:50,y=c?clamp(Number(c.y)||0,0,1)*100:50,zoom=c?clamp(Number(c.zoom)||1,1,5):1;
  return {width:'100%',height:'100%',display:'block',objectFit:contain?'contain':'cover',objectPosition:`${x}% ${y}%`,transform:`scale(${zoom})`,transformOrigin:`${x}% ${y}%`,pointerEvents:'none'};
}

const DEFAULT_COVER_LOGO_SIZE = 250;
const MIN_COVER_LOGO_SIZE = 48;
const MAX_COVER_LOGO_SIZE = 250;
const coverLogoPixels = (brand = {}) => clamp(Number(brand.coverLogoSize) || DEFAULT_COVER_LOGO_SIZE, MIN_COVER_LOGO_SIZE, MAX_COVER_LOGO_SIZE);
const coverLogoSizeOn = (canvas, brand) => coverLogoPixels(brand) * Math.min(canvas.w, canvas.h) / 1080;

// Branded backgrounds use the short side for readable type and square logos.
// Semantic slots let ratio changes reflow branding without resetting user edits.
function brandBackgroundElements(kind, canvas, brand = defaultBrand()) {
  const W=canvas.w,H=canvas.h,s=Math.min(W,H)/1080,m=64*s,logo=80*s,band=140*s;
  const ink='#2A1F2A',cream='#FDFBFC',dark=kind==='footer'||kind==='frame',color=dark?cream:ink;
  const website=brand.handles?.find(h=>h.platform==='website')?.value||'';
  const social=brand.handles?.find(h=>h.platform==='instagram')?.value||'';
  const els=[];
  const add=(slot,type,patch)=>els.push(newElement(type,{...patch,fromBrand:true,role:slot,brandLayout:kind,brandSlot:slot}));
  const text=(slot,value,x,y,w,align='left',tone=color)=>value&&add(slot,'text',{text:value,x,y,w,h:44*s,fontSize:32*s,fontFamily:brand.fontBody||'Montserrat',fontWeight:500,lineHeight:1.3,align,color:tone});
  const image=(x,y,size=logo)=>{if(brand.logo)add('logo','image',{src:brand.logo,x,y,w:size,h:size,radius:9999});};
  const rect=(slot,x,y,w,h,fill)=>add(slot,'rect',{x,y,w,h,fill,radius:0});
  const compact=(y,tone=color)=>{
    const footerLogo=108*s;
    image(m,y+16*s,footerLogo);
    const x=m+footerLogo+28*s,w=W-x-m,gap=28*s,col=(w-gap)/2;
    text('instagram',social,x,y+45*s,col,'left',tone);
    text('website',website,x+col+gap,y+45*s,col,'left',tone);
    for(const el of els.filter(e=>e.type==='text'))el.h=50*s;
  };
  if(kind==='content-cover'){const size=coverLogoSizeOn(canvas,brand);image(W-86*s-size,70*s,size);return positionStudioSlots(els,canvas,brand);}
  if(kind==='content-footer'){
    text('instagram',social,86*s,H-112*s,W-172*s,'left',ink);
    for(const el of els){el.fontSize=28*s;el.h=48*s;}
    return positionStudioSlots(els,canvas,brand);
  }
  if(kind==='content-closing'){
    image(86*s,H-170*s,80*s);
    const x=brand.logo?190*s:86*s,w=W-x-86*s;
    const gap=24*s,col=(w-gap)/2;
    text('instagram',social,x,H-148*s,col,'left',ink);
    text('website',website,x+col+gap,H-148*s,col,'left',ink);
    for(const el of els.filter(e=>e.type==='text')){
      el.fontSize=28*s;el.h=48*s;
      if(typeof textLayout==='function')while(el.fontSize>18*s&&textLayout(el).height>48*s)el.fontSize-=s;
    }
    return positionStudioSlots(els,canvas,brand);
  }
  if(kind==='hook'){image(W-160*s,50*s,96*s);return els;}
  if(kind==='header'){
    rect('brandBar',0,0,W,band,'#F1CFEA');compact(0);
  }else if(kind==='footer'||kind==='frame'){
    if(kind==='frame')rect('writingPanel',32*s,32*s,W-64*s,H-band-48*s,cream);
    else rect('brandBar',0,H-band,W,band,ink);
    compact(H-band);
  }else if(kind==='strip'||kind==='signature'){
    if(kind==='strip')rect('brandBar',0,H-band,W,band,cream);
    compact(H-band,ink);
  }else{
    compact(H-band,ink);
  }
  return els;
}

// Tiny logos still get a finger-sized target. This never changes artwork/export.
function logoHitTarget(el,zoom){
  const padX=Math.max(0,(44/Math.max(.05,zoom)-el.w)/2);
  const padY=Math.max(0,(44/Math.max(.05,zoom)-el.h)/2);
  return {position:'absolute',left:el.x-padX,top:el.y-padY,width:el.w+2*padX,height:el.h+2*padY,
    transform:`rotate(${el.rot||0}deg)`,background:'transparent',border:0,padding:0,touchAction:'none',cursor:el.locked?'not-allowed':'move'};
}
function refreshStockHookLogos(saved){
  for(const project of saved.projects||[])for(const canvas of project.canvases||[]){
    const s=Math.min(canvas.w,canvas.h)/1080;
    for(const el of canvas.elements||[]){
      if(el.type!=='image'||el.brandLayout!=='hook'||el.brandSlot!=='logo'||el.locked)continue;
      // Upgrade only untouched old placement; preserve uploaded source and edits.
      if(Math.abs(el.w-64*s)<.01&&Math.abs(el.h-64*s)<.01&&Math.abs(el.x-(canvas.w-150*s))<.01&&Math.abs(el.y-50*s)<.01){
        el.x=canvas.w-160*s;el.w=el.h=96*s;
      }
    }
  }
}

function reflowBrandBackground(canvas, W, H, brand) {
  const layouts = [...new Set(canvas.elements.map(e => e.brandLayout).filter(Boolean))];
  const maps = new Map(layouts.map(kind => [kind, {
    old: brandBackgroundElements(kind, canvas, brand),
    next: brandBackgroundElements(kind, {...canvas,w:W,h:H}, brand),
  }]));
  const scale = Math.min(W,H)/Math.min(canvas.w,canvas.h);
  return canvas.elements.map(el => {
    if(el.contentFrame){
      const oldMargin=30*Math.min(canvas.w,canvas.h)/1080,margin=30*Math.min(W,H)/1080;
      return {...el,x:margin+(el.x-oldMargin)*scale,y:margin+(el.y-oldMargin)*scale,w:W-2*margin+(el.w-(canvas.w-2*oldMargin))*scale,h:H-2*margin+(el.h-(canvas.h-2*oldMargin))*scale,strokeWidth:el.strokeWidth*scale};
    }
    if(el.engagementAction){
      const old=ctaEngagementElements(canvas).find(e=>e.type===el.type&&e.engagementAction===el.engagementAction);
      const next=ctaEngagementElements({...canvas,w:W,h:H}).find(e=>e.type===el.type&&e.engagementAction===el.engagementAction);
      if(old&&next){const patch={};for(const key of ['x','y','w','h'])patch[key]=next[key]+(el[key]-old[key])*scale;if(el.type==='text')patch.fontSize=el.fontSize*scale;return {...el,...patch};}
    }
    const map = maps.get(el.brandLayout);
    if (!map) {
      // Contain the existing composition in the new ratio, never crop its text.
      const basis=el._ratioBasis||{w:canvas.w,h:canvas.h};
      const before=Math.min(canvas.w/basis.w,canvas.h/basis.h),fit=Math.min(W/basis.w,H/basis.h),factor=fit/before;
      const oldX=(canvas.w-basis.w*before)/2,oldY=(canvas.h-basis.h*before)/2;
      const dx=(W-basis.w*fit)/2,dy=(H-basis.h*fit)/2;
      const next={...el,_ratioBasis:basis,x:dx+(el.x-oldX)*factor,y:dy+(el.y-oldY)*factor,w:el.w*factor,h:el.h*factor};
      if(el.type==='text'){next.fontSize=el.fontSize*factor;if(el.letterSpacing!=null)next.letterSpacing=el.letterSpacing*factor;}
      if(el.radius!=null)next.radius=el.radius*factor;
      return next;
    }
    const old = map.old.find(e => e.brandSlot === el.brandSlot);
    const next = map.next.find(e => e.brandSlot === el.brandSlot);
    if (!old || !next) return el;
    const patch = {};
    for (const key of ['x','y','w','h']) patch[key] = next[key] + (el[key]-old[key])*scale;
    if (el.type === 'text') patch.fontSize = el.fontSize * scale;
    return {...el,...patch};
  });
}

const SLIDE_TEXT_STYLES = {
  eyebrow:{label:'Eyebrow',fontFamily:'Montserrat',fontSize:28,fontWeight:600,lineHeight:1.2,letterSpacing:2,align:'left'},
  label:{label:'Label',fontFamily:'Montserrat',fontSize:30,fontWeight:500,lineHeight:1.3},
  h1:{label:'H1 · Cover title',fontFamily:'Cormorant Garamond',fontSize:96,fontWeight:600,lineHeight:1.1},
  h2:{label:'H2 · Slide heading',fontFamily:'Cormorant Garamond',fontSize:76,fontWeight:600,lineHeight:1.15},
  body:{label:'Body',fontFamily:'Montserrat',fontSize:46,fontWeight:400,lineHeight:1.4},
  handle:{label:'Contact details',fontFamily:'Montserrat',fontSize:32,fontWeight:500,lineHeight:1.3},
};
function newEyebrowText(canvas) {
  const scale=Math.min(canvas.w,canvas.h)/1080;
  const colour=canvas.elements.find(el=>el.type==='text'&&!el.fromBrand&&!el.hidden)?.color
    || (canvas.bg?.type==='color'&&typeof textContrastColor==='function'?textContrastColor(canvas.bg.value):'#361929');
  const el=newElement('text',{...SLIDE_TEXT_STYLES.eyebrow,text:'Eyebrow text',textStyle:'eyebrow',__role:'eyebrow',
    x:86*scale,y:canvas.h*.06,w:canvas.w*.62,fontSize:28*scale,letterSpacing:2*scale,color:colour,locked:false});
  delete el.label;el.h=textLayout(el).height;
  return el;
}
function newQaCoverBadge(canvas) {
  const s=Math.min(canvas.w,canvas.h)/1080;
  const el=newElement('text',{text:'Q & A series',textStyle:'eyebrow',__role:'eyebrow',qaCoverBadge:true,
    x:118*s,y:canvas.h*.085,w:306*s,fontSize:45*s,fontFamily:QA_COVER_BADGE_FONT,
    fontWeight:400,lineHeight:1.42,align:'center',color:'#2A1F2A',
    textEffect:'pill',textEffectColor:'#F1CFEA',locked:false});
  el.h=textLayout(el).height;
  return el;
}
function restoreQaCoverBadge(badge, canvas) {
  const layoutChangedBadge=badge.closingPart==='words';
  if (badge.locked || (!layoutChangedBadge && badge.fontFamily===QA_COVER_BADGE_FONT &&
      badge.fontWeight===400 && !badge.italic && badge.align==='center' && badge.textEffect==='pill')) return badge;
  const original=newQaCoverBadge(canvas);
  const restored={...badge,
    fontFamily:original.fontFamily,fontWeight:original.fontWeight,fontSize:original.fontSize,
    italic:false,underline:false,align:original.align,lineHeight:original.lineHeight,letterSpacing:original.letterSpacing,
    textStyle:original.textStyle,__role:original.__role,textEffect:original.textEffect,textEffectColor:original.textEffectColor,
    ...(layoutChangedBadge?{x:original.x,y:original.y,w:original.w}:{})
  };
  delete restored.brandFontBase;
  delete restored.closingPart;
  delete restored.closingSample;
  restored.h=textLayout(restored).height;
  return restored;
}
function ctaEngagementElements(canvas,color='#2A1F2A') {
  const scale=Math.min(canvas.w,canvas.h)/1080;
  const ink=String(color).replace(/[^#a-zA-Z0-9(),.% -]/g,'');
  // A vector block is one selectable, movable, duplicatable and resizable object.
  const paths=['<path d="M8 4h16v25l-8-5-8 5z"/>','<path d="M4 5h24v18H14l-8 6v-6H4z"/>','<circle cx="12" cy="10" r="6"/><path d="M2 29v-4c0-9 20-9 20 0v4M27 9v12m-6-6h12"/>'];
  const svg='<svg xmlns="http://www.w3.org/2000/svg" width="900" height="115" viewBox="0 0 900 115">'+['Save','Comment','Follow'].map((label,i)=>'<g transform="translate('+(150+i*300)+',0)" fill="none" stroke="'+ink+'" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><g transform="translate(-27,0) scale(1.7)">'+paths[i]+'</g><text x="0" y="105" text-anchor="middle" fill="'+ink+'" stroke="none" font-family="Arial,sans-serif" font-size="30">'+label+'</text></g>').join('')+'</svg>';
  return [newElement('image',{src:'data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg),x:(canvas.w-900*scale)/2,y:canvas.h-310*scale,w:900*scale,h:115*scale,ctaGroup:true,engagementAction:'group',__role:'engagementGroup',alt:'Save, Comment, Follow'})];
}
function starterBackgroundElements(template, canvas, brand = defaultBrand()) {
  const els=brandBackgroundElements(template.brandLayout,canvas,brand);
  if(template.slideKind){
    const scale=Math.min(canvas.w,canvas.h)/1080;
    const title=newElement('text',{...SLIDE_TEXT_STYLES.h1,textStyle:'h1',__role:'heading',
      text:template.slideKind==='hook'?'Your hook goes here':'Save this for later',
      x:86*scale,y:canvas.h*(template.slideKind==='hook'?.25:.3),w:canvas.w-172*scale,
      fontSize:96*scale,align:template.slideKind==='cta'?'center':'left'});
    delete title.label;title.h=textLayout(title).height;
    els.push(title);
    if(template.slideKind==='cta')els.push(...ctaEngagementElements(canvas));
  }
  return els;
}

// Content heading fonts are independent of logo/shop typography.
function applyBrandSlideFonts(canvas, brand = {}) {
  let changed=false;
  const elements=canvas.elements.map(el=>{
    if(!kitProfile(canvas,brand).place?.logo&&!brand.brandPositions?.logo&&el.brandLayout==='content-cover'&&el.brandSlot==='logo'&&brand.coverLogoSize){
      const size=coverLogoSizeOn(canvas,brand);
      if(el.w===size&&el.h===size)return el;
      changed=true;return {...el,x:el.x+el.w-size,w:size,h:size};
    }
    if(el.type!=='text'||el.qaCoverBadge||el.fromBrand||el.brandSlot||el.engagementAction||el.endpointDecoration)return el;
    const role=el.__role||el.role;
    const key=role==='heading'?'slideFontHeading':role==='sub'?'slideFontSubheading':null;
    if(!key)return el;
    const family=brand[key],style=brand[key+'Style']||{},base=el.brandFontBase;
    const custom=!!family||Object.keys(style).length>0;
    if(!custom&&!base)return el;
    const original=base||{fontFamily:el.fontFamily,fontWeight:el.fontWeight,italic:el.italic,underline:el.underline};
    const font=family||original.fontFamily;
    const target=style.bold===undefined?original.fontWeight:style.bold?700:400;
    const weight=style.bold!==undefined?target:typeof nearestWeight==='function'?nearestWeight(font,target):target;
    const next={...el,fontFamily:font,fontWeight:weight,italic:style.italic??original.italic,underline:style.underline??original.underline};
    if(custom)next.brandFontBase=original;else delete next.brandFontBase;
    if(['fontFamily','fontWeight','italic','underline'].every(k=>next[k]===el[k])&&JSON.stringify(next.brandFontBase)===JSON.stringify(base))return el;
    changed=true;return next;
  });
  return changed?{...canvas,elements}:canvas;
}
function applyBrandFontsToState(state,brand) {
  const project=p=>{
    const canvases=p.canvases.map(c=>applyBrandSlideFonts(c,brand));
    return canvases.some((c,i)=>c!==p.canvases[i])?{...p,canvases,thumbnail:null,updatedAt:now()}:p;
  };
  const draft=d=>d?{...d,slides:(d.slides||[]).map(s=>s.originalCanvas?{...s,originalCanvas:applyBrandSlideFonts(s.originalCanvas,brand)}:s)}:d;
  return {...state,brand,projects:state.projects.map(project),
    templates:(state.templates||[]).map(t=>t.canvases?project(t):t),
    contentDraft:draft(state.contentDraft),contentDrafts:(state.contentDrafts||[]).map(draft),
    past:(state.past||[]).map(project),future:(state.future||[]).map(project)};
}
function slideTextRole(el,canvas) {
  if(el.textStyle) return el.textStyle;
  const role=el.__role || el.role;
  if(role==='heading') return canvas.name==='Cover'?'h1':'h2';
  if(role==='number'||role==='label'||role==='swipe'||el.text==='Swipe →') return 'label';
  if(role==='handle'||role==='website'||role==='instagram') return 'handle';
  return 'body';
}
const STUDIO_TEXT_ROLES={heading:'Heading',subheading:'Subheading',body:'Body',eyebrow:'Eyebrow',cta:'CTA',custom:'Custom'};
function slideFontRole(el,canvas){
  if(el.type!=='text'||el.qaCoverBadge||el.fromBrand||el.brandSlot||el.hidden||el.endpointDecoration||el.engagementAction)return null;
  if(el.fontRole)return el.fontRole==='custom'?null:el.fontRole;
  const role=slideTextRole(el,canvas);
  if(role==='eyebrow'||el.__role==='eyebrow')return 'eyebrow';
  if(['label','handle'].includes(role))return null;
  if(el.ctaTextSlot==='title')return 'heading';
  if(el.ctaTextSlot==='body'||el.__role==='cta'||role==='cta')return 'cta';
  if(el.__role==='sub'||(!el.__role&&role==='h2'))return 'subheading';
  if(role==='h1'||role==='h2'||el.__role==='heading')return 'heading';
  // Generated standard closings use the body block for the action line.
  if(canvas.standardCta&&el.contentBlockId&&el.__role==='body')return 'cta';
  return role==='body'?'body':null;
}
// Defaults only seed new text. Existing projects keep their own overrides.
const KIT_COVERS=[
  {id:'large-text',name:'Large text',look:'gentle',headingScale:1.25},
  {id:'editorial',name:'Editorial',look:'informative'},
  {id:'statement',name:'Statement',look:'clear'},
  {id:'framed',name:'Framed',look:'handmade'},
];
function kitTopics(brand){
  return brand.topicColours??[
    ['qa','Q&A','#7A2F75','#FFFFFF','#F1CFEA','#EED0EA'],
    ['education','Educational','#DDE5D5','#31513C','#304831','#60774F'],
    ['myths','Myths vs Facts','#D98BC6','#4A1E48','#361931','#78265F'],
    ['care','How-to / Care','#C4D1B7','#254631','#293D28','#4B7359'],
    ['product','Product spotlight','#F1CFEA','#78265F','#4A1E48','#9B4F96'],
    ['behind','Behind the scenes','#FFF8EE','#694632','#503329','#986248'],
    ['reviews','Customer reviews','#EED0EA','#4A1E48','#45213F','#7A2F75'],
    ['news','Announcements','#60774F','#FFFFFF','#FFFFFF','#F2F7F0'],
    ['personal','Personal stories','#FCE5D8','#692C50','#532641','#904363']
  ].map(([id,name,bg,heading,body,accent])=>({id,name,bg,heading,body,accent}));
}
function topicSlide(c,t,kind=c.slideKind){
  if(!t)return c;
  const middle=kind==='content'&&!c.standardCta;
  const tint=hex=>hex.replace(/[a-f0-9]{2}/gi,v=>Math.round(178.5+.3*parseInt(v,16)).toString(16));
  const ink=hex=>{
    if(!middle)return hex;
    const [r,g,b]=hex.slice(1).match(/../g).map(pair=>parseInt(pair,16));
    return .299*r+.587*g+.114*b>135?'#35232E':hex;
  };
  return {...c,topicId:t.id,bg:{type:'color',value:middle?tint(t.bg):t.bg},elements:c.elements.map(e=>{
    if(e.locked||e.qaCoverBadge||e.hidden)return e;
    if(e.contentFrame)return {...e,stroke:ink(t.accent)};
    if(e.type==='rect'&&e.contentDecoration&&!e.radius)return {...e,fill:t.accent,opacity:.15};
    if(e.type!=='text')return e;
    const role=slideFontRole(e,c);
    return {...e,color:ink(role==='heading'?t.heading:['eyebrow','subheading','cta'].includes(role)?t.accent:t.body)};
  })};
}
const KIT_RATIOS=[
  ['4:5',1080,1350],['1:1',1080,1080],['9:16',1080,1920],['16:9',1280,720],
  ['Facebook',1200,630],['A4 landscape',1123,794],['3:4',1800,2400]
];
function kitProfileKey(c){
  const ratio=KIT_RATIOS.find(([,w,h])=>w*c.h===h*c.w);
  const kind=c.standardCta||c.slideKind==='cta'||c.name==='Closing slide'?'Closing':c.slideKind==='hook'||c.slideKind==='post'||c.name==='Cover'?'Cover':'Content';
  return ratio?ratio[0]+'-'+kind:'';
}
function kitProfile(c,brand){
  const id=kitProfileKey(c),profile=brand?.slideProfiles?.[id]||{};
  // Keep old saved values intact, but ignore stray CTA overrides on non-closing slides.
  if(id.endsWith('-Cover')&&c.mobileLayoutId){
    const custom=brand?.slideProfiles?.[id+'@'+c.mobileLayoutId]?.type;
    if(custom){
      const {cta,...type}={...profile.type,...custom};
      return {...profile,type};
    }
  }
  if(!id.endsWith('-Closing')&&profile.type?.cta){
    const {cta,...type}=profile.type;
    return {...profile,type};
  }
  return profile;
}
function kitText(el,style,scale=1){
  if(!style)return el;
  const next={...el};
  if(style.family)next.fontFamily=style.family;
  if(style.size)next.fontSize=style.size*scale;
  if(style.letterSpacing!=null)next.letterSpacing=style.letterSpacing*scale;
  for(const key of ['lineHeight','italic','underline','align','fontWeight'])if(style[key]!=null)next[key]=style[key];
  if(style.family||style.fontWeight)next.fontWeight=nearestWeight(next.fontFamily,next.fontWeight);
  delete next.brandFontBase;
  if(style.boxWidth)next.w=1080*scale*style.boxWidth/100;
  next.h=textLayout(next).height;
  return next;
}
function positionKitText(el,style,canvas){
  if(!style?.position)return el;
  const {x,y}=style.position;
  return {...el,x:clamp(x*canvas.w,0,Math.max(0,canvas.w-el.w)),
    y:clamp(y*canvas.h,0,Math.max(0,canvas.h-el.h))};
}
// Layout and auto-fit compute their own Y coordinates. Restore the first
// anchor per role afterwards and keep repeated paragraphs in reading order.
function anchorKitBlocks(blocks,canvas,brand){
  const styles=kitProfile(canvas,brand).type;
  if(!styles)return;
  const seen=new Set();
  const original=blocks.map(e=>[e.x,e.y]);
  let bottom=0,anchored=false;
  for(const e of blocks){
    if(e.hidden||e.locked)continue;
    const role=slideFontRole(e,canvas),style=styles[role];
    if(style?.position&&!seen.has(role)){
      Object.assign(e,positionKitText(e,style,canvas));
      seen.add(role);
      anchored=true;
    }else if(anchored&&e.y<bottom)e.y=bottom;
    if(anchored&&e.y+e.h>canvas.h){
      blocks.forEach((block,i)=>{[block.x,block.y]=original[i];});
      return;
    }
    bottom=e.y+e.h+26;
  }
}
function seedStudioText(el,canvas,brand){
  const role=slideFontRole(el,canvas);
  if(!role||el.locked)return el;
  const profile=kitProfile(canvas,brand);
  const next=kitText(el,brand?.newTextDefaults?.[role]);
  return positionKitText(kitText(next,profile.type?.[role],canvas.w/1080),profile.type?.[role],canvas);
}
function kitItems(brand){
  return [['logo','Logo',brand.logo],['shopName','Name',brand.shopName],['tagline','Tagline',brand.tagline],
    ...(brand.handles||[]).map(h=>[h.id,platformById(h.platform)?.label||h.platform,h.value])].filter(row=>row[2]);
}
function kitItemDefault(key,brand){
  const handle=brand.handles?.find(h=>h.id===key);
  const defaults=key==='logo'?{size:124,x:.92,y:.05}:key==='shopName'?{size:40,x:.5,y:.07}:
    key==='tagline'?{size:26,x:.5,y:.91}:{size:28,x:handle?.platform==='website' ? .91 : .09,y:.95};
  return {...defaults,...brand.brandPositions?.[key],visible:true};
}
function positionStudioBrand(el,canvas,brand,key){
  const pref=kitProfile(canvas,brand).place?.[key]||brand?.brandPositions?.[key];
  if(!pref)return el;
  const scale=canvas.w/1080,size=Math.min(canvas.h,pref.size*scale);
  const next=el.type==='image'?{...el,w:size,h:size}:{...el,fontSize:size,w:Math.min(canvas.w,Math.max(240*scale,size*(String(el.text).length*.65+2))),align:'center'};
  if(next.type==='text'){
    if(pref.family)next.fontFamily=pref.family;
    for(const k of ['italic','underline','align','fontWeight'])if(pref[k]!=null)next[k]=pref[k];
    if(pref.letterSpacing!=null)next.letterSpacing=pref.letterSpacing*scale;
    next.h=textLayout(next).height;
  }
  next.x=Math.max(0,canvas.w-next.w)*pref.x;
  next.y=Math.max(0,canvas.h-next.h)*pref.y;
  return next;
}
function kitElement(key,value,canvas,brand){
  const common={fromBrand:true,brandSlot:key,kitKey:key,role:key,brandLayout:'kit'};
  const item=key==='logo'?newElement('image',{...common,src:value,radius:9999}):
    newElement('text',{...common,text:value,fontFamily:key==='shopName'?brand.fontHeading:brand.fontBody});
  return positionStudioBrand(item,canvas,brand,key);
}
function positionStudioSlots(elements,canvas,brand){
  const prefs=kitProfile(canvas,brand).place||{},seen=new Set(),result=[];
  for(const el of elements){
    const key=el.kitKey||(el.brandSlot==='logo'?'logo':brand.handles?.find(h=>h.platform===el.brandSlot)?.id);
    seen.add(key);
    if(el.locked){result.push(el);continue;}
    if(prefs[key]?.visible===false)continue;
    result.push(positionStudioBrand(el,canvas,brand,key));
  }
  if(Object.keys(prefs).length)for(const [key,,value] of kitItems(brand)){
    if(!seen.has(key)&&prefs[key]?.visible)result.push(kitElement(key,value,canvas,brand));
  }
  return result;
}
function applyKitToCopy(canvas,brand){
  const profile=kitProfile(canvas,brand);
  if(!profile.type&&!profile.place)return canvas;
  const elements=canvas.elements.map(el=>el.locked?el:kitText(el,profile.type?.[slideFontRole(el,canvas)],canvas.w/1080));
  anchorKitBlocks(elements.filter(e=>!e.locked&&profile.type?.[slideFontRole(e,canvas)]?.position),canvas,brand);
  return {...canvas,elements:positionStudioSlots(elements,canvas,brand)};
}
function applySlideFonts(canvas, fonts) {
  let changed = false;
  const elements = canvas.elements.map(el => {
    const family = !el.locked && fonts[slideFontRole(el, canvas)];
    if (!family || family === el.fontFamily) return el;
    changed = true;
    const next = { ...el, fontFamily: family, fontWeight: nearestWeight(family, el.fontWeight) };
    delete next.brandFontBase;
    return { ...next, h: textLayout(next).height };
  });
  return changed ? { ...canvas, elements } : canvas;
}
function styleSlideText(canvas) {
  const scale=Math.min(canvas.w,canvas.h)/1080;
  let elements=canvas.elements.map(el=>{
    if(el.type!=='text'||el.qaCoverBadge||el.fromBrand)return el;
    const role=slideTextRole(el,canvas),style=SLIDE_TEXT_STYLES[role]||SLIDE_TEXT_STYLES.body;
    const next={...el,...style,textStyle:role,fontSize:style.fontSize*scale};
    delete next.label;
    next.h=textLayout(next).height;
    return next;
  });
  const title=elements.find(e=>e.__role==='heading'&&!e.qaCoverBadge);
  if(title)elements=elements.map(e=>e.__role==='body'&&!e.qaCoverBadge?{...e,y:title.y+title.h+42*scale}:e);
  return {...canvas,elements:cleanSlideSwipe(elements,canvas)};
}
function cleanSlideSwipe(elements,canvas) {
  const scale=Math.min(canvas.w,canvas.h)/1080;
  const branded=elements.some(e=>e.brandLayout);
  const y=canvas.h-(branded?260:140)*scale;
  const contentBottom=Math.max(0,...elements.filter(e=>e.type==='text'&&!e.fromBrand&&!e.hidden&&e.text!=='Swipe →'&&e.__role!=='handle'&&e.__role!=='number').map(e=>e.y+textLayout(e).height));
  return elements.map(e=>e.text==='Swipe →'?{...e,__role:'swipe',textStyle:'label',x:canvas.w-280*scale,y,w:194*scale,h:40*scale,fontFamily:'Montserrat',fontWeight:500,fontSize:30*scale,hidden:contentBottom+24*scale>y}:e);
}

// -------------- Project factory --------------
const newProject = (name, preset = SIZE_PRESETS[0], seedElements = []) => {
  const canvas = defaultCanvas('Page 1', preset);
  canvas.elements = seedElements.map(e => newElement(e.type, e.patch || e));
  return {
    id: uid(),
    name: name || 'Untitled design',
    createdAt: now(),
    updatedAt: now(),
    thumbnail: null,
    canvases: [canvas],
    activeCanvasId: canvas.id,
  };
};

function newBlankProject(size='portrait') {
  const project=newProject('My blank post',{w:1080,h:size==='post'?1080:1350});
  project.canvases[0]={...project.canvases[0],contentLook:'blank',bg:{type:'color',value:'transparent'}};
  return {...project,projectType:'post',contentWorkspaceSettings:{size,format:'post',blank:true,cover:false,closing:false}};
}

// -------------- Reducer with history --------------
const HISTORY_LIMIT = 60;

function normalizeLongDashes(value) {
  return String(value).replace(/(^|\n)[ \t]*[\u2013\u2014][ \t]*/g,'$1').replace(/(\d)[\u2013\u2014](?=\d)/g,'$1-').replace(/[ \t]*[\u2013\u2014][ \t]*/g,', ').replace(/,\s*([,.!?;:])/g,'$1');
}
function normalizeAppProse(value,key='') {
  if(typeof value==='string')return !/(^id$|Id$|^ids$|Ids$|^src$|^logo$|^uploads$|url$|uri$|fontFamily|^fontHeading$|^fontBody$|^slideFont|apiKey|token|password|secret)/i.test(key)&&! /^(https?:|data:|assets\/)/.test(value)?normalizeLongDashes(value):value;
  if(Array.isArray(value))return value.map(v=>normalizeAppProse(v,key));
  if(!value||Object.prototype.toString.call(value)!=='[object Object]')return value;
  const result={};for(const [k,v] of Object.entries(value))result[k]=normalizeAppProse(v,k);return result;
}

function framePhotoContext(state,target) {
  if(!target||state.activeProjectId!==target.projectId)return null;
  const project=state.projects.find(p=>p.id===target.projectId);
  if(!project||project.activeCanvasId!==target.canvasId)return null;
  const canvas=project.canvases.find(c=>c.id===target.canvasId);
  const frame=canvas?.elements.find(e=>e.id===target.elementId&&e.type==='frame'&&!e.locked&&!e.hidden);
  return frame?{project,canvas,frame}:null;
}

function photoCropContext(state,target){
  if(!target||state.activeProjectId!==target.projectId)return null;
  const project=state.projects.find(p=>p.id===target.projectId);
  if(!project||project.activeCanvasId!==target.canvasId)return null;
  return project.canvases.find(c=>c.id===target.canvasId)?.elements.find(e=>e.id===target.elementId&&['image','frame'].includes(e.type)&&e.src===target.src&&!e.locked&&!e.hidden&&e.w===target.w&&e.h===target.h)||null;
}

function photoCutoutContext(state,target){
  if(!target||state.activeProjectId!==target.projectId)return null;
  const project=state.projects.find(p=>p.id===target.projectId);
  if(!project||project.activeCanvasId!==target.canvasId)return null;
  return project.canvases.find(c=>c.id===target.canvasId)?.elements.find(e=>e.id===target.elementId&&['image','frame'].includes(e.type)&&e.src===target.src&&e.w===target.w&&e.h===target.h&&!e.locked&&!e.hidden)||null;
}
function photoCutoutPatch(el,result){
  const crop=el.crop?{...el.crop,sourceW:result.w,sourceH:result.h}:el.crop;
  if(crop?.rect&&el.crop.sourceW>0&&el.crop.sourceH>0){
    const x=result.w/el.crop.sourceW,y=result.h/el.crop.sourceH;
    crop.rect={sx:crop.rect.sx*x,sy:crop.rect.sy*y,sw:crop.rect.sw*x,sh:crop.rect.sh*y};
  }
  return {src:result.src,cutout:{originalSrc:el.cutout?.originalSrc||el.src,w:result.w,h:result.h},...(crop?{crop}:{})};
}

function studioLuminance(hex){
  const [r,g,b]=hex.slice(1).match(/../g).map(pair=>{
    const v=parseInt(pair,16)/255;
    return v<=.04045?v/12.92:((v+.055)/1.055)**2.4;
  });
  return .2126*r+.7152*g+.0722*b;
}
function studioReadableInk(bg,preferred){
  const base=studioLuminance(bg)+.05;
  const readable=hex=>{
    if(!/^#[0-9a-f]{6}$/i.test(hex))return false;
    const ratio=(studioLuminance(hex)+.05)/base;
    return Math.max(ratio,1/ratio)>=4.5;
  };
  return [preferred,'#321C30','#FFFFFF','#000000'].find(readable);
}
function applySlideBackground(canvas, action) {
  const previous = canvas.bg || { type: 'color', value: '#FDFBFC' };
  const bg = action.replace ? action.bg : { ...previous, ...action.bg };
  const artwork = (action.artwork || []).map(({ id, ...element }) =>
    newElement(element.type, { ...element, isBackground: true }));
  const bgEqual = Object.keys(bg).length === Object.keys(previous).length &&
    Object.entries(bg).every(([key, value]) => previous[key] === value);
  const auto=action.autoContrast&&bg.type==='color'&&/^#[0-9a-f]{6}$/i.test(bg.value);
  const adjust=el=>{
    if(el.type!=='text'||el.locked||el.qaCoverBadge||el.hidden)return el;
    const color=action.ink||(auto&&studioReadableInk(bg.value,el.color));
    return color&&color!==el.color?{...el,color}:el;
  };
  const recoloured = (action.ink||auto)&&canvas.elements.some(el=>adjust(el)!==el);
  const colourLookId = action.lookId ?? (bgEqual ? canvas.colourLookId : null);
  const isOldPoster = el => el.type === 'image' && el.fromBrand && el.contentDecoration;
  const removeOldPoster = action.lookId && canvas.elements.some(isOldPoster);
  if (!artwork.length && bgEqual && !recoloured && !removeOldPoster && colourLookId === canvas.colourLookId) return canvas;
  let elements = removeOldPoster ? canvas.elements.filter(el => !isOldPoster(el)) : canvas.elements;
  if (recoloured) elements = elements.map(adjust);
  return { ...canvas, bg, colourLookId, elements: artwork.length ? [...artwork, ...elements] : elements };
}

function reducer(state, action) {
  // Gesture history already contains an immutable project from this store.
  // Walking it again would duplicate the entire object graph for every drag.
  if(action.type!=='commit-transient')action=normalizeAppProse(action);
  // History is per active project. We mutate state.projects, then push snapshot to state.past.
  const activeProjectMutate = (mutator, opts = {}) => {
    const idx = state.projects.findIndex(p => p.id === state.activeProjectId);
    if (idx < 0) return state;
    const proj = state.projects[idx];
    const next = mutator(proj);
    if (next === proj) return state;
    next.updatedAt = now();
    const projects = [...state.projects];
    projects[idx] = next;
    // History
    if (!opts.transient) {
      const past = [...state.past, proj].slice(-HISTORY_LIMIT);
      return { ...state, projects, past, future: [] };
    }
    return { ...state, projects };
  };

  const patchCanvas = (proj, canvasId, patch) => ({
    ...proj,
    canvases: proj.canvases.map(c => c.id === canvasId ? { ...c, ...patch } : c),
  });

  const mutateScopedSlides = update => activeProjectMutate(project => {
    if (project.activeCanvasId !== action.canvasId ||
        !project.canvases.some(canvas => canvas.id === action.canvasId)) return project;
    const canvases = project.canvases.map(canvas =>
      action.allSlides || canvas.id === action.canvasId ? update(canvas) : canvas);
    return canvases.some((canvas, index) => canvas !== project.canvases[index])
      ? { ...project, canvases }
      : project;
  });

  switch (action.type) {
    case 'import-ready-posts': {
      const existing=new Set((state.calendar||[]).map(p=>p.id));
      const added=action.posts.filter(p=>!existing.has(p.id)).map(p=>({...p,packId:'wp-weeks-1-8',ts:p.date?new Date(p.date+'T12:00:00').getTime():Date.now(),platform:p.format==='Carousel'?'instagram-carousel':'instagram-caption',text:p.caption+'\n\n'+p.hashtags,status:'queued',confirmed:false}));
      // Correct only unchanged stock copy. Never overwrite the user's words,
      // posted entries, or existing canvas designs.
      let updated=false;
      const calendar=(state.calendar||[]).map(entry=>{
        if(entry.packId!=='wp-weeks-1-8')return entry;
        const source=action.posts.find(p=>p.id===entry.id),patch={};
        if(!source)return entry;
        // Convert untouched Reel library copy as one unit. Keep personal edits,
        // posted entries and already-created designs intact.
        if(source.reelConversionFrom && entry.format==='Reel'){
          const unchanged=Object.entries(source.reelConversionFrom).every(([key,value])=>
            JSON.stringify(entry[key]??null)===JSON.stringify(value));
          const hasDesign=(state.projects||[]).some(p=>p.contentEntryId===entry.id);
          if(entry.status==='posted'||hasDesign||!unchanged)return entry;
          updated=true;
          return {...entry,...source,platform:'instagram-carousel',text:source.caption+'\n\n'+source.hashtags};
        }
        for(const key of ['librarySection','priority','stylePair','middleStyle','defaultSize','archived','hookLabel'])
          if(entry[key]===undefined&&source[key]!==undefined)patch[key]=source[key];
        for(const [key,old] of Object.entries(entry.status==='posted'?{}:source.previousCopy||{}))
          if(JSON.stringify(entry[key])===JSON.stringify(old))patch[key]=source[key];
        // Unedited saved copies of the occasion templates move to the new cover/closing structure together.
        if(patch.slides!==undefined&&source.kitId){patch.kitId=source.kitId;patch.stylePair=source.stylePair;}
        if(!Object.keys(patch).length)return entry;
        updated=true;
        const next={...entry,...patch};
        if(patch.caption!==undefined)next.text=next.caption+'\n\n'+next.hashtags;
        return next;
      });
      const next=added.length||updated?{...state,calendar:[...calendar,...added]}:state;
      return typeof syncWebsiteQaLibrary==='function'?syncWebsiteQaLibrary(next):next;
    }
    // ---------- App-level navigation ----------
    case 'set-content-draft':
      return {...state,contentDraft:action.draft};
    case 'start-content-draft': {
      const current=state.contentDraft;
      const drafts=current&&(current.source||current.slides?.length)?[current,...(state.contentDrafts||[]).filter(d=>d.id!==current.id)]:state.contentDrafts||[];
      return {...state,contentDraft:action.draft,contentDrafts:drafts,activeProjectId:null,view:'carousel'};
    }
    case 'resume-content-draft': {
      const next=(state.contentDrafts||[]).find(d=>d.id===action.id);
      if(!next)return {...state,activeProjectId:null,view:'carousel'};
      const current=state.contentDraft;
      return {...state,contentDraft:next,contentDrafts:[...(current?[current]:[]),...(state.contentDrafts||[]).filter(d=>d.id!==next.id&&d.id!==current?.id)],activeProjectId:null,view:'carousel'};
    }
    case 'finish-content-draft': {
      const project=action.project,existing=state.projects.find(p=>p.id===project.id);
      return {...state,projects:existing?state.projects.map(p=>p.id===project.id?project:p):[project,...state.projects],activeProjectId:project.id,
        contentDraft:null,past:existing?[existing]:[],future:[],selection:[],tool:null};
    }
    case 'open-project': {
      const project=state.projects.find(p=>p.id===action.id);
      if(!project)return state;
      const canvasId=project.canvases.some(c=>c.id===action.canvasId)?action.canvasId:project.activeCanvasId;
      return { ...state, projects:canvasId===project.activeCanvasId?state.projects:state.projects.map(p=>p.id===project.id?{...p,activeCanvasId:canvasId}:p),
        activeProjectId:action.id,tool:null,past:[],future:[],selection:[] };
    }
    case 'close-project':
      return { ...state, view:'home', activeProjectId: null, past: [], future: [], selection: [] };

    // ---------- Project CRUD ----------
    case 'add-remaining-qa-drafts':
      return typeof window.addRemainingQaDrafts === 'function' ? window.addRemainingQaDrafts(state) : state;
    case 'add-prepared-qa-drafts':
      return typeof window.addPreparedQaDrafts === 'function' ? window.addPreparedQaDrafts(state) : state;
    case 'create-project':
    case 'create-projects': {
      const projects = action.projects || [action.project || newProject(action.name, action.preset, action.seedElements)];
      if (!projects.length) return state;
      return {
        ...state,
        projects: [...projects, ...state.projects],
        activeProjectId: projects[0].id, tool: null,
        past: [], future: [], selection: [],
      };
    }
    case 'delete-project': {
      // If this design was the saved copy of the carousel draft, drop the draft too,
      // otherwise the deleted design comes back as an "Unfinished draft".
      const wasDraft = state.carousel && state.carousel.simpleProjectId === action.id;
      return {
        ...state,
        projects: state.projects.filter(p => p.id !== action.id),
        activeProjectId: state.activeProjectId === action.id ? null : state.activeProjectId,
        carousel: wasDraft ? { ...state.carousel, slides: [], simpleProjectId: null } : state.carousel,
      };
    }
    case 'rename-project': {
      const projects = state.projects.map(p => p.id === action.id ? { ...p, name: action.name, updatedAt: now() } : p);
      return { ...state, projects };
    }
    case 'duplicate-project': {
      const src = state.projects.find(p => p.id === action.id);
      if (!src) return state;
      const dup = JSON.parse(JSON.stringify(src));
      dup.id = uid();
      dup.name = src.name + ' (copy)';
      dup.finished = false; dup.finishedAt = null; dup.archived = false; dup.favourite = false;
      dup.createdAt = now();
      dup.updatedAt = now();
      dup.canvases = dup.canvases.map(c => ({ ...c, id: uid(), elements: c.elements.map(el => ({ ...el, id: uid() })) }));
      dup.activeCanvasId = dup.canvases[0]?.id;
      return { ...state, projects: [dup, ...state.projects] };
    }
    case 'update-project-thumbnail': {
      const projects = state.projects.map(p => p.id === action.id ? { ...p, thumbnail: action.thumbnail } : p);
      return { ...state, projects };
    }
    case 'update-project': {
      // Generic patch, e.g. { appliedStarter: 'Made-to-Order' }
      const projects = state.projects.map(p => p.id === action.id ? { ...p, ...action.patch, updatedAt: now() } : p);
      return { ...state, projects };
    }

    // ---------- Custom template CRUD ----------
    case 'save-template': {
      const proj = state.projects.find(p => p.id === state.activeProjectId);
      if (!proj) return state;
      const tpl = {
        id: uid(),
        name: action.name || (proj.name + ' template'),
        createdAt: now(),
        thumbnail: proj.thumbnail,
        canvases: JSON.parse(JSON.stringify(proj.canvases)),
      };
      return { ...state, templates: [tpl, ...state.templates] };
    }
    case 'delete-template':
      return { ...state, templates: state.templates.filter(t => t.id !== action.id) };
    case 'apply-template': {
      // Apply a template's first canvas as new project OR to current active canvas
      const tpl = state.templates.find(t => t.id === action.id) || action.template;
      if (!tpl) return state;
      const first = tpl.canvases[0];
      return activeProjectMutate(proj => patchCanvas(proj, proj.activeCanvasId, {
        elements: first.elements.map(el => ({ ...el, id: uid() })),
        bg: first.bg,
      }));
    }

    // ---------- Canvas within active project ----------
    case 'replace-slide-range': {
      const project=activeProject(state);
      const index=project?.canvases.findIndex(c=>c.id===action.id);
      if(!project||project.id!==action.projectId||index<0||!action.pages.length||index+action.count>project.canvases.length)return state;
      const canvases=project.canvases.slice();
      canvases.splice(index,action.count,...action.pages);
      const next=activeProjectMutate(p=>({...p,canvases,activeCanvasId:action.pages[action.focus].id,
        projectType:canvases.length>1?'carousel':'post'}));
      return {...next,selection:[]};
    }
    case 'update-canvas':
      return activeProjectMutate(proj => {
        const c = proj.canvases.find(c => c.id === action.id);
        const patch = {...action.patch};
        if (c && (patch.w || patch.h) && !patch.elements) {
          patch.elements = reflowBrandBackground(c, patch.w || c.w, patch.h || c.h, state.brand);
        }
        return patchCanvas(proj, action.id, patch);
      });

    case 'apply-cover-cta-pair': {
      const {cover,cta,appendCta} = action;
      const next = activeProjectMutate(proj => {
        const last = proj.canvases.at(-1);
        if (proj.id!==action.projectId) return proj;
        if (action.canvasId) {
          if (proj.activeCanvasId!==action.canvasId || proj.canvases[0]?.id!==cover.id ||
              (cta ? last?.id!==cta.id || cover.id===cta.id : last?.id!==cover.id)) return proj;
        } else if (proj.activeCanvasId!==cover.id ||
            (appendCta ? last?.id!==cover.id : last?.id!==cta.id || cover.id===cta.id)) return proj;
        const canvases = proj.canvases.map(canvas=>{
          const layout = canvas.id===cover.id ? cover : canvas.id===cta?.id ? cta : null;
          return layout ? {...canvas,bg:layout.bg,elements:layout.elements,
            occasionLayoutId:layout.occasionLayoutId,closingLayoutId:layout.closingLayoutId,
            colourLookId:layout.colourLookId ?? null} : canvas;
        });
        if (appendCta) canvases.push(cta);
        return appendCta ? {...proj,canvases,projectType:'carousel',
          contentWorkspaceSettings:{...proj.contentWorkspaceSettings,format:'carousel'}} : {...proj,canvases};
      });
      return next===state ? state : {...next,selection:[]};
    }

    case 'apply-selected-text-style':
      return activeProjectMutate(project => {
        if (project.id !== action.projectId || project.activeCanvasId !== action.canvasId) return project;
        const sourceCanvas = project.canvases.find(canvas => canvas.id === action.canvasId);
        const source = sourceCanvas?.elements.find(el => el.id === action.elementId);
        if (!source || source.type !== 'text' || source.locked || source.hidden) return project;
        const role = slideFontRole(source, sourceCanvas);
        const allowed = ['fontSize','align','strike','opacity','fontFamily','fontWeight','italic','underline','lineHeight','letterSpacing','color','textEffect','textEffectColor','textOutlineThickness'];
        const patch = Object.fromEntries(Object.entries(action.patch || {}).filter(([key]) => allowed.includes(key)));
        if (!Object.keys(patch).length) return project;
        const canvases = project.canvases.map(canvas => {
          let changed = false;
          const elements = canvas.elements.map(el => {
            const target = canvas.id === sourceCanvas.id && el.id === source.id;
            const matching = action.allSlides && role && slideFontRole(el, canvas) === role;
            if ((!target && !matching) || el.type !== 'text' || el.locked || el.hidden) return el;
            if (Object.entries(patch).every(([key,value]) => el[key] === value)) return el;
            changed = true;
            const next = {...el,...patch};
            if (patch.fontWeight && !patch.fontFamily) next.fontWeight=nearestWeight(next.fontFamily,patch.fontWeight);
            if (patch.fontFamily) { next.fontWeight = nearestWeight(next.fontFamily, next.fontWeight); delete next.brandFontBase; }
            return {...next,h:textLayout(next).height};
          });
          return changed ? {...canvas,elements} : canvas;
        });
        return canvases.some((canvas,index) => canvas !== project.canvases[index]) ? {...project,canvases} : project;
      },{transient:action.transient});

    case 'set-slide-text-font':
      return mutateScopedSlides(canvas => applySlideFonts(canvas, action.fonts));

    case 'apply-studio-colours':
      return activeProjectMutate(p=>{
        if(p.id!==action.projectId)return p;
        const changes=new Map(action.changes.map(change=>[change.id,change]));
        return {...p,thumbnail:null,canvases:p.canvases.map(c=>{
          const change=changes.get(c.id);
          if(!change)return c;
          const {bg,ink,artId,patch}=change;
          const next=applySlideBackground(c,{replace:true,bg:{type:'color',value:bg},ink});
          return {...next,topicId:null,colourLookId:null,elements:next.elements.map(el=>{
            if(patch&&el.id===artId)return {...el,...patch};
            if(el.contentFrame&&!el.locked)return {...el,stroke:ink};
            return el;
          })};
        })};
      });
    case 'set-topic-colours': {
      const topic=kitTopics(state.brand).find(t=>t.id===action.topicId);
      if(!topic)return state;
      return activeProjectMutate(p=>({...p,
        contentWorkspaceSettings:{...p.contentWorkspaceSettings,topicId:topic.id},
        canvases:p.canvases.map((c,i)=>topicSlide({...c,colourLookId:null},topic,c.slideKind||(i===0?'hook':i===p.canvases.length-1?'cta':'content')))
      }));
    }
    case 'set-slide-background':
      return mutateScopedSlides(canvas => applySlideBackground(canvas, action));

    case 'apply-quick-brand': {
      const next = mutateScopedSlides(canvas => {
        if(action.othersOnly && canvas.id===action.canvasId)return canvas;
        const placed = canvas.elements.filter(element => element.quickBrandPlacement);
        const unplaced = canvas.elements.filter(element => !element.quickBrandPlacement);
        if (!action.placement) return placed.length ? { ...canvas, elements: unplaced } : canvas;
        const elements = placementElements(action.placement, canvas, state.brand, canvas.id === activeProject(state)?.canvases[0]?.id)
          .filter(element => element.type !== 'image' || element.src)
          .map(element => ({ ...element, quickBrandPlacement: true }));
        return elements.length ? { ...canvas, elements: [...unplaced, ...elements] } : canvas;
      });
      if (next === state) return state;
      const remaining = activeCanvas(next)?.elements || [];
      return { ...next, selection: state.selection.filter(id => remaining.some(element => element.id === id)) };
    }

    case 'open-copy-slide-style':
      return {...state,copyStyleSource:{projectId:state.activeProjectId,canvasId:action.id}};
    case 'close-copy-slide-style':return {...state,copyStyleSource:null};
    case 'apply-copied-slide-style': {
      const next=activeProjectMutate(project=>copySlideStyle(project,action.sourceId,action.targetIds,action.options));
      return {...next,copyStyleSource:null};
    }

    case 'apply-slide-text-styles':
      return activeProjectMutate(proj=>({...proj,canvases:proj.canvases.map(c=>action.scope==='all'||c.id===proj.activeCanvasId?styleSlideText(c):c)}));

    case 'add-canvas':
      return activeProjectMutate(proj => {
        const size = action.preset || defaultNewPageSize(proj);
        const c = defaultCanvas(`Page ${proj.canvases.length + 1}`, size);
        const current=proj.canvases.find(page=>page.id===proj.activeCanvasId)||proj.canvases[0];
        if(current?.contentLook==='blank'){
          c.contentLook='blank';c.bg={type:'color',value:'transparent'};
          return {...proj,canvases:[...proj.canvases,c],activeCanvasId:c.id,projectType:'carousel',
            contentWorkspaceSettings:{...proj.contentWorkspaceSettings,format:'carousel',blank:proj.canvases.every(page=>page.contentLook==='blank')}};
        }
        return { ...proj, canvases: [...proj.canvases, c], activeCanvasId: c.id };
      });

    case 'delete-canvas':
      return activeProjectMutate(proj => {
        if (proj.canvases.length <= 1) return proj;
        const idx = proj.canvases.findIndex(c => c.id === action.id);
        const canvases = proj.canvases.filter(c => c.id !== action.id);
        const activeCanvasId = proj.activeCanvasId === action.id
          ? canvases[Math.max(0, idx - 1)].id : proj.activeCanvasId;
        return { ...proj, canvases, activeCanvasId };
      });

    case 'duplicate-canvas':
      return activeProjectMutate(proj => {
        const src = proj.canvases.find(c => c.id === action.id);
        if (!src) return proj;
        const idx = proj.canvases.findIndex(c => c.id === action.id);
        const dup = {
          ...JSON.parse(JSON.stringify(src)),
          id: uid(),
          name: src.name + ' copy',
          elements: src.elements.map(el => ({ ...el, id: uid() })),
        };
        const canvases = [...proj.canvases.slice(0, idx + 1), dup, ...proj.canvases.slice(idx + 1)];
        return { ...proj, canvases, activeCanvasId: dup.id };
      });

    case 'reorder-canvas':
      return activeProjectMutate(proj => {
        const arr = [...proj.canvases];
        const [moved] = arr.splice(action.from, 1);
        arr.splice(action.to, 0, moved);
        return { ...proj, canvases: arr };
      });

    case 'set-active-canvas':
      return {
        ...state,
        projects: state.projects.map(p => p.id === state.activeProjectId ? { ...p, activeCanvasId: action.id } : p),
        selection: [],
      };

    // ---------- Element CRUD ----------
    case 'open-photo-cutout': {
      const project=state.projects.find(p=>p.id===state.activeProjectId),element=project?.canvases.find(c=>c.id===project.activeCanvasId)?.elements.find(e=>e.id===action.id);
      if(!element?.src||!['image','frame'].includes(element.type)||element.locked||element.hidden)return state;
      return {...state,photoCutoutTarget:{projectId:project.id,canvasId:project.activeCanvasId,elementId:element.id,src:element.src,w:element.w,h:element.h,mode:action.mode==='remove'?'remove':'brush',requestId:uid()}};
    }
    case 'close-photo-cutout':return {...state,photoCutoutTarget:null};
    case 'apply-photo-cutout': {
      const target=state.photoCutoutTarget,element=photoCutoutContext(state,target),result=action.result;
      if(!element||target.requestId!==action.requestId||!result||!/^data:image\/png;base64,[A-Za-z0-9+/=\r\n]+$/.test(result.src)||!['w','h'].every(k=>Number.isInteger(result[k])&&result[k]>0&&result[k]<=1400))return state;
      const patch=photoCutoutPatch(element,result);
      const next=activeProjectMutate(proj=>patchCanvas(proj,target.canvasId,{elements:proj.canvases.find(c=>c.id===target.canvasId).elements.map(e=>e.id===element.id?{...e,...patch}:e)}));
      return {...next,photoCutoutTarget:null};
    }
    case 'commit-compact-text': {
      const project=state.projects.find(p=>p.id===state.activeProjectId),canvas=project?.canvases.find(c=>c.id===action.canvasId),element=canvas?.elements.find(e=>e.id===action.id);
      if(project?.id!==action.projectId||project?.activeCanvasId!==action.canvasId||element?.type!=='text'||typeof action.originalText!=='string'||element.text===action.originalText)return state;
      const original={...element,text:action.originalText};original.h=textLayout(original).height;
      const snapshot=patchCanvas(project,canvas.id,{elements:canvas.elements.map(e=>e.id===element.id?original:e)});
      return reducer(state,{type:'commit-transient',snapshot});
    }
    case 'open-photo-crop': {
      const project=state.projects.find(p=>p.id===state.activeProjectId),el=project?.canvases.find(c=>c.id===project.activeCanvasId)?.elements.find(e=>e.id===action.id);
      if(!el?.src||!['image','frame'].includes(el.type)||el.locked||el.hidden)return state;
      return {...state,photoCropTarget:{projectId:project.id,canvasId:project.activeCanvasId,elementId:el.id,src:el.src,w:el.w,h:el.h,requestId:uid()}};
    }
    case 'close-photo-crop':return {...state,photoCropTarget:null};
    case 'apply-photo-crop': {
      const t=state.photoCropTarget,el=photoCropContext(state,t),crop=action.crop;
      if(!el||t.requestId!==action.requestId||!photoCropRect({...el,crop})||!['zoom','x','y'].every(k=>Number.isFinite(crop[k]))||crop.zoom<1||crop.zoom>5||crop.x<0||crop.x>1||crop.y<0||crop.y>1)return state;
      const side=Math.min(el.w,el.h),size=isSquareFrame(el)?{w:side,h:side}:el.type==='frame'?{w:el.w,h:el.h}:action.size;
      if(!size||!Number.isFinite(size.w)||!Number.isFinite(size.h)||size.w<10||size.h<10)return state;
      if(crop.rect&&Math.abs(size.w/size.h-crop.rect.sw/crop.rect.sh)>1e-6)return state;
      const patch={crop:{...crop},imageFit:'cover',w:size.w,h:size.h,x:el.x+(el.w-size.w)/2,y:el.y+(el.h-size.h)/2};
      const next=activeProjectMutate(proj=>patchCanvas(proj,t.canvasId,{elements:proj.canvases.find(c=>c.id===t.canvasId).elements.map(e=>e.id===el.id?{...e,...patch}:e)}));
      return {...next,photoCropTarget:null};
    }
    case 'open-frame-photo': {
      const project=state.projects.find(p=>p.id===state.activeProjectId);
      const target={projectId:project?.id,canvasId:project?.activeCanvasId,elementId:action.id,requestId:uid()};
      return framePhotoContext(state,target)?{...state,framePhotoTarget:target,selection:[action.id]}:state;
    }
    case 'close-frame-photo':
      return {...state,framePhotoTarget:null};
    case 'set-frame-photo': {
      const target=state.framePhotoTarget;
      if(!target||action.request?.requestId!==target.requestId||!framePhotoContext(state,target)||typeof action.src!=='string'||!action.src)return state;
      const next=activeProjectMutate(proj=>patchCanvas(proj,target.canvasId,{
        elements:proj.canvases.find(c=>c.id===target.canvasId).elements.map(e=>e.id===target.elementId?{...e,src:action.src,cutout:null,...(e.crop?{crop:null}:{})}:e),
      }));
      return {...next,framePhotoTarget:null,...imageSlots(state,state.uploads?.includes(action.src)?state.uploads:[action.src,...(state.uploads||[])].slice(0,24))};
    }
    case 'paste-canvas-elements': {
      const project=state.projects.find(p=>p.id===state.activeProjectId);
      if(!project||project.id!==action.projectId||project.activeCanvasId!==action.canvasId||!project.canvases.some(c=>c.id===action.canvasId)||!action.elements?.length)return state;
      const next=activeProjectMutate(proj=>patchCanvas(proj,action.canvasId,{
        elements:[...proj.canvases.find(c=>c.id===action.canvasId).elements,...action.elements],
      }));
      return {...next,selection:action.elements.map(el=>el.id),...imageSlots(state,[...new Set([...(action.uploads||[]),...(state.uploads||[])])].slice(0,24))};
    }
    case 'add-color-fade': {
      const next=activeProjectMutate(project=>{const canvas=project.canvases.find(c=>c.id===project.activeCanvasId);
        return patchCanvas(project,canvas.id,{elements:insertColorFade(canvas.elements,action.element)});
      });
      return {...next,selection:[action.element.id]};
    }
    case 'add-qa-cover-badge': {
      const project=state.projects.find(p=>p.id===state.activeProjectId),cover=project?.canvases[0];
      if(!cover)return state;
      const existing=cover.elements.find(el=>el.qaCoverBadge&&!el.hidden);
      if(existing){
        const badge=restoreQaCoverBadge(existing,cover);
        if(badge!==existing){
          const next=activeProjectMutate(p=>({...patchCanvas(p,cover.id,{
            elements:cover.elements.map(el=>el.id===badge.id?badge:el),
          }),activeCanvasId:cover.id}));
          return {...next,selection:[badge.id]};
        }
        return {...state,selection:[existing.id],
          projects:project.activeCanvasId===cover.id?state.projects:state.projects.map(p=>p.id===project.id?{...p,activeCanvasId:cover.id}:p)};
      }
      const badge=newQaCoverBadge(cover);
      return {...activeProjectMutate(p=>({...patchCanvas(p,cover.id,{elements:[...cover.elements,badge]}),
        activeCanvasId:cover.id})),selection:[badge.id]};
    }
    case 'add-element':
      return {
        ...activeProjectMutate(proj => patchCanvas(proj, proj.activeCanvasId, {
          elements: [...proj.canvases.find(c => c.id === proj.activeCanvasId).elements, seedStudioText(action.element,activeCanvas(state),state.brand)],
        })),
        selection: [action.element.id],
      };

    case 'update-element':
      return activeProjectMutate(proj => {
        const cId = proj.activeCanvasId;
        return patchCanvas(proj, cId, {
          elements: proj.canvases.find(c => c.id === cId).elements
            .map(e => {
              if(e.id !== action.id) return e;
              const merged=deepMerge(e,action.patch);
              if(action.patch.src!==undefined&&action.patch.src!==e.src){
                if(!Object.prototype.hasOwnProperty.call(action.patch,'crop'))merged.crop=null;
                if(!Object.prototype.hasOwnProperty.call(action.patch,'cutout'))merged.cutout=null;
              }
              if(merged.type==='text') merged.h=textLayout(merged).height;
              return merged;
            }),
        });
      }, { transient: action.transient });

    case 'commit-transient': {
      if(!action.snapshot||action.snapshot.id!==state.activeProjectId)return state;
      const past = [...state.past, action.snapshot].slice(-HISTORY_LIMIT);
      return { ...state, past, future: [] };
    }

    case 'commit-text-edit': {
      const project = state.projects.find(p => p.id === state.activeProjectId);
      const canvas = project?.canvases.find(c => c.id === project.activeCanvasId);
      const element = canvas?.elements.find(e => e.id === action.id);
      if (!element) return state;
      const next = element.text === action.text ? state : reducer(state, {
        type: 'update-element', id: action.id, patch: { text: action.text }, transient: true,
      });
      if (action.text === action.originalText) return next;
      const original = { ...element, text: action.originalText };
      original.h = textLayout(original).height;
      const snapshot = patchCanvas(project, canvas.id, {
        elements: canvas.elements.map(e => e.id === action.id ? original : e),
      });
      return reducer(next, { type: 'commit-transient', snapshot });
    }

    case 'delete-elements':
      return {
        ...activeProjectMutate(proj => patchCanvas(proj, proj.activeCanvasId, {
          elements: proj.canvases.find(c => c.id === proj.activeCanvasId).elements
            .filter(e => !action.ids.includes(e.id)),
        })),
        selection: [],
      };

    case 'duplicate-elements': {
      let newIds = [];
      const nextState = activeProjectMutate(proj => {
        const c = proj.canvases.find(c => c.id === proj.activeCanvasId);
        const dupes = c.elements
          .filter(e => action.ids.includes(e.id))
          .map(e => ({ ...JSON.parse(JSON.stringify(e)), id: uid(), x: e.x + 20, y: e.y + 20 }));
        newIds = dupes.map(d => d.id);
        return patchCanvas(proj, proj.activeCanvasId, { elements: [...c.elements, ...dupes] });
      });
      return { ...nextState, selection: newIds };
    }

    case 'reorder-elements':
      return activeProjectMutate(proj=>{const c=proj.canvases.find(c=>c.id===proj.activeCanvasId),ids=action.ids||[];
        if(ids.length!==c.elements.length||new Set(ids).size!==ids.length||ids.some(id=>!c.elements.some(e=>e.id===id))||ids.every((id,i)=>id===c.elements[i].id))return proj;
        const map=new Map(c.elements.map(e=>[e.id,e]));return patchCanvas(proj,c.id,{elements:ids.map(id=>map.get(id))});});
    case 'reorder-element':
      return activeProjectMutate(proj => {
        const c = proj.canvases.find(c => c.id === proj.activeCanvasId);
        const arr = [...c.elements];
        const from = arr.findIndex(e => e.id === action.id);
        if (from < 0) return proj;
        const [moved] = arr.splice(from, 1);
        arr.splice(action.to, 0, moved);
        return patchCanvas(proj, proj.activeCanvasId, { elements: arr });
      });

    case 'set-selection':
      return { ...state, selection: action.ids };

    // ---------- Undo/Redo ----------
    case 'undo': {
      if (!state.past.length) return state;
      const proj = state.projects.find(p => p.id === state.activeProjectId);
      if (!proj) return state;
      const prev = state.past[state.past.length - 1];
      const projects = state.projects.map(p => p.id === state.activeProjectId ? prev : p);
      return {
        ...state, projects,
        past: state.past.slice(0, -1),
        future: [proj, ...state.future].slice(0, HISTORY_LIMIT),
        selection: [],
      };
    }
    case 'redo': {
      if (!state.future.length) return state;
      const proj = state.projects.find(p => p.id === state.activeProjectId);
      if (!proj) return state;
      const nxt = state.future[0];
      const projects = state.projects.map(p => p.id === state.activeProjectId ? nxt : p);
      return {
        ...state, projects,
        past: [...state.past, proj].slice(-HISTORY_LIMIT),
        future: state.future.slice(1),
        selection: [],
      };
    }

    // ---------- Brand ----------
    case 'update-brand': {
      const brand={...state.brand,...action.patch};
      return ['slideFontHeading','slideFontSubheading','slideFontHeadingStyle','slideFontSubheadingStyle','coverLogoSize'].some(key=>key in action.patch)
        ?applyBrandFontsToState(state,brand):{...state,brand};
    }
    case 'add-brand-handle':
      return { ...state, brand: { ...state.brand, handles: [...state.brand.handles, { id: uid(), platform: 'instagram', value: '', ...action.handle }] } };
    case 'update-brand-handle':
      return { ...state, brand: { ...state.brand, handles: state.brand.handles.map(h => h.id === action.id ? { ...h, ...action.patch } : h) } };
    case 'remove-brand-handle':
      return { ...state, brand: { ...state.brand, handles: state.brand.handles.filter(h => h.id !== action.id) } };
    case 'add-brand-color':
      return { ...state, brand: { ...state.brand, colors: [...state.brand.colors, action.color] } };
    case 'remove-brand-color':
      return { ...state, brand: { ...state.brand, colors: state.brand.colors.filter((_, i) => i !== action.index) } };

    // ---------- Voice do/don't/tags (arrays on brand) ----------
    case 'add-brand-voice-do':
      return { ...state, brand: { ...state.brand, voiceDo: [...(state.brand.voiceDo || []), action.value] } };
    case 'update-brand-voice-do':
      return { ...state, brand: { ...state.brand, voiceDo: state.brand.voiceDo.map((v, i) => i === action.index ? action.value : v) } };
    case 'remove-brand-voice-do':
      return { ...state, brand: { ...state.brand, voiceDo: state.brand.voiceDo.filter((_, i) => i !== action.index) } };
    case 'add-brand-voice-dont':
      return { ...state, brand: { ...state.brand, voiceDont: [...(state.brand.voiceDont || []), action.value] } };
    case 'update-brand-voice-dont':
      return { ...state, brand: { ...state.brand, voiceDont: state.brand.voiceDont.map((v, i) => i === action.index ? action.value : v) } };
    case 'remove-brand-voice-dont':
      return { ...state, brand: { ...state.brand, voiceDont: state.brand.voiceDont.filter((_, i) => i !== action.index) } };
    case 'update-brand-voice-tags':
      return { ...state, brand: { ...state.brand, voiceTags: action.tags } };
    case 'add-voice-example':
      return { ...state, brand: { ...state.brand, voiceExamples: [...(state.brand.voiceExamples || []), { id: uid(), text: '', note: '', ...action.example }] } };
    case 'update-voice-example':
      return { ...state, brand: { ...state.brand, voiceExamples: (state.brand.voiceExamples || []).map(e => e.id === action.id ? { ...e, ...action.patch } : e) } };
    case 'remove-voice-example':
      return { ...state, brand: { ...state.brand, voiceExamples: (state.brand.voiceExamples || []).filter(e => e.id !== action.id) } };

    // ---------- Vocabulary ----------
    case 'add-vocab':
      return { ...state, vocab: [...state.vocab, { id: uid(), term: '', def: '', ...action.entry }] };
    case 'update-vocab':
      return { ...state, vocab: state.vocab.map(v => v.id === action.id ? { ...v, ...action.patch } : v) };
    case 'remove-vocab':
      return { ...state, vocab: state.vocab.filter(v => v.id !== action.id) };

    // ---------- Copy blocks ----------
    case 'add-copy-block':
      return { ...state, copyBlocks: [...state.copyBlocks, { id: 'b_' + uid(), title: 'Untitled', category: 'general', content: '', ...action.block }] };
    case 'update-copy-block':
      return { ...state, copyBlocks: state.copyBlocks.map(b => b.id === action.id ? { ...b, ...action.patch } : b) };
    case 'remove-copy-block':
      return { ...state, copyBlocks: state.copyBlocks.filter(b => b.id !== action.id) };

    // ---------- Products ----------
    case 'add-product':
      return { ...state, products: [...state.products, { id: uid(), name: 'New product', absorbency: '', length: '', fabric: '', price: 0, notes: '', ...action.product }] };
    case 'update-product':
      return { ...state, products: state.products.map(p => p.id === action.id ? { ...p, ...action.patch } : p) };
    case 'remove-product':
      return { ...state, products: state.products.filter(p => p.id !== action.id) };

    // ---------- Saved history ----------
    case 'update-repurpose-idea': {
      const ideas=state.repurposeIdeas||[];
      const next=updateRepurposeIdeas(ideas,{...action,updatedAt:now()});
      return next===ideas?state:{...state,repurposeIdeas:next};
    }
    case 'save-repurpose':
      return { ...state, savedRepurpose: [action.entry, ...state.savedRepurpose] };
    case 'remove-repurpose':
      return { ...state, savedRepurpose: state.savedRepurpose.filter(e => e.id !== action.id) };
    case 'save-launch':
      return { ...state, savedLaunches: [action.entry, ...state.savedLaunches] };
    case 'remove-launch':
      return { ...state, savedLaunches: state.savedLaunches.filter(e => e.id !== action.id) };

    // ---------- Content library ----------
    case 'add-content-batch': {
      const keys=new Set((state.calendar||[]).map(p=>p.uploadKey).filter(Boolean));
      const entries=action.entries.filter(p=>{if(!p.uploadKey||keys.has(p.uploadKey))return false;keys.add(p.uploadKey);return true;});
      return entries.length?{...state,calendar:[...(state.calendar||[]),...entries]}:state;
    }
    case 'undo-content-batch':
      return {...state,calendar:(state.calendar||[]).filter(p=>p.importBatchId!==action.batchId)};
    case 'remove-writing-draft':
      return {...state,contentDraft:state.contentDraft?.id===action.id?null:state.contentDraft,
        contentDrafts:(state.contentDrafts||[]).filter(d=>d.id!==action.id)};
    case 'remove-library-item':
      if(action.idea)return {...state,repurposeIdeas:(state.repurposeIdeas||[]).filter(i=>i.id!==action.id)};
      // Keep seeded IDs so startup imports cannot resurrect removed cards.
      return {...state,calendar:(state.calendar||[]).filter(p=>p.id!==action.id||p.packId==='wp-weeks-1-8'||p.qaNumber!=null||action.seeded)
        .map(p=>p.id===action.id?{...p,libraryRemoved:true}:p)};
    case 'update-content-entry':
      return { ...state, calendar: (state.calendar || []).map(e => e.id === action.id ? { ...e, ...action.patch } : e) };

    // ---------- Saved backgrounds (Petal — My Backgrounds) ----------
    // Stored as SNAPSHOTS. `bg` is deep-cloned on save so future edits to the source canvas
    // never mutate the saved copy.
    case 'save-background':
      return { ...state, savedBackgrounds: [action.entry, ...(state.savedBackgrounds || [])].slice(0, 60) };
    case 'remove-background':
      return { ...state, savedBackgrounds: (state.savedBackgrounds || []).filter(b => b.id !== action.id) };
    case 'rename-background':
      return { ...state, savedBackgrounds: (state.savedBackgrounds || []).map(b => b.id === action.id ? { ...b, name: action.name } : b) };

    // ---------- Named branding arrangements ----------
    // Snapshots of a set of independent brand elements (logo, name, handle, website, socials).
    // Applied elements are deep-cloned with fresh IDs so they stay independently editable.
    case 'save-brand-arrangement':
      return {
        ...state,
        brand: {
          ...state.brand,
          savedArrangements: [action.entry, ...((state.brand.savedArrangements || []).filter(a => a.name !== action.entry.name))].slice(0, 30),
        },
      };
    case 'remove-brand-arrangement':
      return {
        ...state,
        brand: {
          ...state.brand,
          savedArrangements: (state.brand.savedArrangements || []).filter(a => a.id !== action.id),
        },
      };

    // A reviewed writing suggestion is one atomic edit, including across slides.
    case 'apply-slide-writing': {
      if(action.projectId!==state.activeProjectId||!action.items?.length)return state;
      return activeProjectMutate(project=>{
        if(project.activeCanvasId!==action.canvasId)return project;
        const seen=new Set();
        for(const item of action.items){
          const key=JSON.stringify([item.canvasId,item.elementId]);
          const el=project.canvases.find(c=>c.id===item.canvasId)?.elements.find(e=>e.id===item.elementId);
          if(seen.has(key)||!el||el.type!=='text'||el.locked||el.hidden||el.fromBrand||el.brandSlot||el.engagementAction||el.endpointDecoration||el.text!==item.original||typeof item.text!=='string'||!item.text.trim())return project;
          seen.add(key);
        }
        const updates=new Map(action.items.map(item=>[JSON.stringify([item.canvasId,item.elementId]),item.text]));
        return {...project,canvases:project.canvases.map(canvas=>({...canvas,elements:canvas.elements.map(el=>{
          const text=updates.get(JSON.stringify([canvas.id,el.id]));
          if(text===undefined)return el;
          const next={...el,text};return {...next,h:textLayout(next).height};
        })}))};
      });
    }

    // ---------- Element batch update (used by page-position controls) ----------
    case 'update-elements-batch': {
      if (!action.updates?.length) return state;
      const patchMap = new Map(action.updates.map(u => [u.id, u.patch]));
      return activeProjectMutate(proj => {
        const cId = proj.activeCanvasId;
        return patchCanvas(proj, cId, {
          elements: proj.canvases.find(c => c.id === cId).elements
            .map(e => {
              if (e.locked || !patchMap.has(e.id)) return e;
              const next = deepMerge(e, patchMap.get(e.id));
              if (next.type === 'text') next.h = textLayout(next).height;
              return next;
            }),
        });
      }, {transient:action.transient});
    }

    // ---------- Carousel ----------
    case 'set-view':
      return { ...state, view: action.view };
    case 'update-carousel':
      return { ...state, carousel: { ...state.carousel, ...action.patch } };
    case 'reset-carousel':
      return { ...state, carousel: defaultCarousel() };

    // ---------- UI state ----------
    case 'set-zoom': return { ...state, zoom: action.zoom };
    case 'set-tool': return { ...state, tool: action.tool };
    case 'set-search': return { ...state, search: action.search };

    // ---------- Persistence ----------
    case 'restore-studio':
      return action.state;
    case 'load-state': {
      const next={...state,repurposeIdeas:[],...action.state};
      return typeof syncWebsiteQaLibrary==='function'?syncWebsiteQaLibrary(next):next;
    }
    case 'set-save-status':
      return { ...state, saveStatus: action.status, saveError: action.error || '', savedAt: action.savedAt ?? state.savedAt };
    case 'add-upload':
      return { ...state, ...imageSlots(state,[action.src, ...state.uploads.filter(src => src !== action.src)].slice(0,24),action.name) };

    default:
      return state;
  }
}

function deepMerge(target, patch) {
  const out = { ...target };
  for (const k in patch) {
    const v = patch[k];
    if (v && typeof v === 'object' && !Array.isArray(v) && target[k] && typeof target[k] === 'object') {
      out[k] = deepMerge(target[k], v);
    } else {
      out[k] = v;
    }
  }
  return out;
}

// -------------- Snap guides --------------
function computeSnapGuides(dragBox, otherBoxes, canvasBox, threshold = 6) {
  const guides = [];
  const xs = [{ v: dragBox.l, side: 'l' }, { v: dragBox.cx, side: 'cx' }, { v: dragBox.r, side: 'r' }];
  const ys = [{ v: dragBox.t, side: 't' }, { v: dragBox.cy, side: 'cy' }, { v: dragBox.b, side: 'b' }];
  const targets = [...otherBoxes, { ...canvasBox, isCanvas: true }];

  let bestX = null, bestY = null;
  for (const x of xs) for (const t of targets) for (const tx of [t.l, t.cx, t.r]) {
    const d = Math.abs(x.v - tx);
    if (d < threshold && (!bestX || d < bestX.d)) bestX = { d, snap: tx, side: x.side };
  }
  for (const y of ys) for (const t of targets) for (const ty of [t.t, t.cy, t.b]) {
    const d = Math.abs(y.v - ty);
    if (d < threshold && (!bestY || d < bestY.d)) bestY = { d, snap: ty, side: y.side };
  }

  let dx = 0, dy = 0;
  if (bestX) {
    dx = bestX.snap - (bestX.side === 'l' ? dragBox.l : bestX.side === 'cx' ? dragBox.cx : dragBox.r);
    guides.push({ type: 'v', x: bestX.snap });
  }
  if (bestY) {
    dy = bestY.snap - (bestY.side === 't' ? dragBox.t : bestY.side === 'cy' ? dragBox.cy : dragBox.b);
    guides.push({ type: 'h', y: bestY.snap });
  }
  return { dx, dy, guides };
}


// -------------- Store --------------
const StoreCtx = createContext(null);
const useStore = () => useContext(StoreCtx);

const STORAGE_KEY = 'wpr-simple-preview-v1';
const OPEN_DESIGN_KEY = 'wpr-open-design';
const LEGACY_KEY = 'wpr-simple-preview-legacy';
const UPLOADS_KEY = 'simple-preview-uploads';

function migrateLegacy() {
  // Convert the old single-workspace to a single project.
  const raw = localStorage.getItem(LEGACY_KEY);
  if (!raw) return null;
  const legacy = JSON.parse(raw);
  if (!Array.isArray(legacy?.canvases)) throw Error('Invalid legacy design');
  return {
    id: uid(),
    name: 'My first design',
    createdAt: now() - 86400000,
    updatedAt: now(),
    thumbnail: null,
    canvases: legacy.canvases,
    activeCanvasId: legacy.activeCanvasId || legacy.canvases[0]?.id,
  };
}

const defaultBrand = () => ({
  shopName: 'Wonder Pads Reusables',
  tagline: 'Your one stop shop for healthy menstruation',
  aboutLine: 'Handmade reusable cloth pads with printed cotton toppers, with organic solid cotton toppers available as options.',
  logo: 'assets/wpr-logo.png',
  fontHeading: 'Cormorant Garamond',
  fontBody: 'Montserrat',
  handles: [
    { id: uid(), platform: 'instagram', value: '@ecoclothpad' },
    { id: uid(), platform: 'website',   value: 'wonder-pads.com' },
  ],
  colors: ['#F1CFEA', '#E8B8DC', '#D98BC6', '#C260A8', '#2A1F2A', '#FDFBFC'],
  // AI voice
  voiceTags: ['warm', 'friendly', 'chatty', 'affirming', 'body-positive', 'cozy', 'no-nonsense', 'handmade'],
  voiceDo: [
    "talk like you're texting a friend",
    "use lowercase sometimes for softness",
    "say 'your flow' 'your body' 'your rhythm'",
    "be reassuring about the switch to cloth",
    "celebrate periods, don't hide them",
    "keep sentences short & warm",
  ],
  voiceDont: [
    "avoid clinical / medical-sounding language",
    "no shame-y phrases like 'discreet' or 'hidden'",
    "no fake urgency or hype (\"LAST CHANCE!!!\")",
    "no jargon without explaining it",
    "avoid pink-tax pastels-only aesthetic clichés",
  ],
  // Writing style toggles (post-processed and reinforced in the system prompt)
  voiceRules: {
    capitalizeSentences: true,   // Capitalise the first letter of every sentence
    avoidEmDashes: true,         // Replace — and – with commas / periods
  },
  // Real posts the user has written — the AI matches this tone more strongly than any Do/Don't rule.
  voiceExamples: [],       // [{ id, text, note? }]
  savedArrangements: [],   // [{ id, name, elements: Element[] }] — named brand layouts (logo/handle/etc arrangement)
});

// Content data: seeded from CONTENT_SEED on first load, editable by the user.
const defaultVocab = () => (typeof CONTENT_SEED !== 'undefined')
  ? CONTENT_SEED.vocab.map(v => ({ ...v, id: uid() }))
  : [];
const defaultCopyBlocks = () => (typeof CONTENT_SEED !== 'undefined')
  ? CONTENT_SEED.copyBlocks.map(b => ({ ...b }))
  : [];
const defaultProducts = () => (typeof CONTENT_SEED !== 'undefined')
  ? CONTENT_SEED.products.map(p => ({ ...p, id: uid() }))
  : [];
const defaultLaunchAngles = () => (typeof CONTENT_SEED !== 'undefined')
  ? [...CONTENT_SEED.launchAngles]
  : [];

const defaultCarousel = () => ({
  text: '',
  style: 'cover-list',
  size: 'ig-post',
  applyBrand: true,
  addCover: true,
  addOutro: true,
  swipeHint: true,
  textScale: 1,        // global multiplier applied to every text element (0.7 → 1.25)
  showNumbers: true,   // draw "01" / "02" slide numbers on content slides
  activeSlideIdx: 0,
});

const initialState = () => ({
  view: 'home',                 // 'home' | 'editor' | 'carousel' | 'repurpose' | 'launch' | 'history'
  projects: [],
  preparedQaDrafts20261230: false,
  preparedQaDrafts20270101: false,
    contentDraft: null,
    contentDrafts: [],
  templates: [],
  brand: defaultBrand(),
  carousel: defaultCarousel(),
  // Content Repurposer data
  vocab: defaultVocab(),
  copyBlocks: defaultCopyBlocks(),
  products: defaultProducts(),
  launchAngles: defaultLaunchAngles(),
  repurposeIdeas: [],
  savedRepurpose: [],           // [{ id, sourceText, outputs, ts }]
  savedLaunches: [],            // [{ id, productId, angle, outputs, ts }]
  calendar: typeof websiteQaInitialEntries==='function'?websiteQaInitialEntries():[], // Legacy storage key for library posts and existing backups.
  savedBackgrounds: [],         // [{ id, name, kind: 'bg-only' | 'complete', bg, elements?, w?, h?, createdAt }] — frozen snapshots
  uploads: [],
  activeProjectId: null,
  selection: [],
  tool: 'templates',
  framePhotoTarget: null,
  zoom: 0.4,
  search: '',
  past: [],
  future: [],
  saveStatus: 'idle',
  saveError: '',
  savedAt: null,
});

// Keep the optional filename list aligned with the existing 24 image slots.
function imageSlots(state,uploads,name){
  const labels=new Map((state.uploads||[]).map((src,i)=>[src,state.uploadNames?.[i]||'']));
  if(name)labels.set(uploads[0],name);
  return {uploads,uploadNames:uploads.map(src=>labels.get(src)||'')};
}

function studioSnapshot(state) {
  const { past, future, selection, framePhotoTarget, photoCropTarget, photoCutoutTarget, saveStatus, saveError, savedAt, editFailed, loadFailed, ...persist } = state;
  return persist;
}

// A failed editing command must not unmount the store or discard a pending save.
function studioReducer(state,action){
  if(action.type==='dismiss-edit-error')return {...state,editFailed:false};
  try{return reducer(state,action);}
  catch(error){
    console.error('Studio command failed',action.type,error);
    if(action.type==='load-state'||action.type==='restore-studio')return {...state,loadFailed:true};
    return {...state,editFailed:true};
  }
}

function StoreProvider({ children }) {
  const [state, dispatch] = useReducer(studioReducer, null, initialState);
  const [ready, setReady] = useState(false);
  const revision = useRef(null);
  const loaded = useRef(false);
  const migrate = useRef(false);
  const pending = useRef(null);
  const writing = useRef(null);
  const restoring = useRef(false);
  const restoredState = useRef(null);
  const timer = useRef(null);
  const deadline = useRef(null);
  const [readFailed,setReadFailed]=useState(false);
  const stopTimers=useCallback(()=>{
    clearTimeout(timer.current);
    clearTimeout(deadline.current);
    deadline.current=null;
  },[]);

  useEffect(() => {
    let active = true;
    async function load() {
      const record = await studioStorage.read();
      if(record && (!record.state || !Array.isArray(record.state.projects)))throw Error('Invalid workspace record');
      if (!active) return;
      revision.current = record?.revision ?? null;
      let saved = record?.state;
      if (!saved) {
        const raw = localStorage.getItem(STORAGE_KEY);
        if (raw) {
          saved = JSON.parse(raw);
          if(!Array.isArray(saved?.projects))throw Error('Invalid legacy workspace');
        }
        if (!saved) {
          const legacy = migrateLegacy();
          if (legacy) saved = { projects: [legacy] };
        }
        const uploads = JSON.parse(localStorage.getItem(UPLOADS_KEY) || '[]');
        if (Array.isArray(uploads) && uploads.length) saved = { ...saved, uploads };
        migrate.current = !!saved;
      }
      if (saved) {
        saved=normalizeAppProse(saved);
        // Backfill brand + carousel if missing (older data)
        if (!saved.brand) saved.brand = defaultBrand();
        else saved.brand = { ...defaultBrand(), ...saved.brand };
        // Correct only obsolete shipped defaults; keep custom brand data intact.
        if(saved.brand.fontHeading==='DM Serif Display')saved.brand.fontHeading='Cormorant Garamond';
        if(saved.brand.fontBody==='Instrument Sans')saved.brand.fontBody='Montserrat';
        saved.brand.handles = (saved.brand.handles || defaultBrand().handles).map(h => ({...h,
          value: h.value === '@wonderpadsreusables' ? '@ecoclothpad' : h.value === 'wonderpadsreusables.com' ? 'wonder-pads.com' : h.value,
        }));
        if (!saved.carousel) saved.carousel = defaultCarousel();
        else saved.carousel = { ...defaultCarousel(), ...saved.carousel };
        // Backfill Content Repurposer data
        if (!saved.vocab || !saved.vocab.length) saved.vocab = defaultVocab();
        if (!saved.copyBlocks || !saved.copyBlocks.length) saved.copyBlocks = defaultCopyBlocks();
        if (!saved.products || !saved.products.length) saved.products = defaultProducts();
        if (!saved.launchAngles || !saved.launchAngles.length) saved.launchAngles = defaultLaunchAngles();
        if (!saved.savedRepurpose) saved.savedRepurpose = [];
        if (!saved.savedLaunches) saved.savedLaunches = [];
        if (!saved.calendar) saved.calendar = [];
        if (!saved.savedBackgrounds) saved.savedBackgrounds = [];
        if(typeof refreshWonderBrandCopy==='function')refreshWonderBrandCopy(saved);
        refreshStockHookLogos(saved);
        // Seed this batch only after reading the existing workspace. Persist it
        // through the normal versioned save path, never by restoring a backup.
        if (typeof window.addPreparedQaDrafts === 'function') {
          const prepared = window.addPreparedQaDrafts(saved, true);
          if (prepared !== saved) { saved = prepared; migrate.current = true; }
        }
        if (typeof window.addRemainingQaDrafts === 'function') {
          const prepared = window.addRemainingQaDrafts(saved, true);
          if (prepared !== saved) { saved = prepared; migrate.current = true; }
        }
        // A tab that reloads while editing resumes its saved design.
        let openDesign;
        try { openDesign = sessionStorage.getItem(OPEN_DESIGN_KEY); } catch {}
        const project = saved.projects?.find(project => project.id === openDesign &&
          project.canvases?.some(canvas => canvas.id === project.activeCanvasId));
        // Let saved fonts register before measuring a resumed design. Keep offline startup bounded.
        if(saved.brand.fontImports?.length){
          await Promise.race([window.restoreKitFonts(saved.brand,project),new Promise(resolve=>setTimeout(resolve,2500))]);
          if(!active)return;
        }
        dispatch({ type: 'load-state', state: {
          ...saved, editFailed:false, loadFailed:false, view: project ? saved.view || 'home' : 'home',
          activeProjectId: project?.id || null, past: [], future: [], selection: [],
          saveStatus: record ? 'saved' : 'idle',
        } });
      }
      setReady(true);
    }
    load().catch(error => {
      if (!active) return;
      console.warn('Could not open studio workspace', error);
      setReadFailed(true);
    });
    return () => { active = false; };
  }, []);

  const flush = useCallback(() => {
    stopTimers();
    if (restoring.current || writing.current || !pending.current) return writing.current;
    dispatch({ type: 'set-save-status', status: 'saving' });
    const saving = async () => {
      try {
        while (pending.current && !restoring.current) {
          const snapshot = pending.current;
          revision.current = await studioStorage.write(snapshot, revision.current);
          if (pending.current === snapshot) pending.current = null;
        }
        if (!pending.current) dispatch({ type: 'set-save-status', status: 'saved', savedAt: now() });
      } catch (error) {
        console.warn('Save failed', error);
        dispatch({ type: 'set-save-status', status: 'error', error: studioSaveError(error) });
      }
    };
    writing.current = saving().finally(() => { writing.current = null; });
    return writing.current;
  }, [stopTimers]);

  const restoreStudioBackup = useCallback(async backup => {
    if (restoring.current) throw new Error('A restore is already in progress.');
    const restored = prepareStudioRestore(backup);
    restoring.current = true;
    stopTimers();
    try {
      // Let a started write finish before replacing the workspace at its new revision.
      await writing.current;
      revision.current = await studioStorage.write(studioSnapshot(restored), revision.current);
      pending.current = null;
      const next = { ...restored, saveStatus: 'saved', savedAt: now() };
      restoredState.current = next;
      window.restoreKitFonts?.(next.brand);
      dispatch({ type: 'restore-studio', state: next });
    } catch (error) {
      if (pending.current) timer.current = setTimeout(flush, 250);
      throw new Error(studioSaveError(error));
    } finally {
      restoring.current = false;
    }
  }, [flush,stopTimers]);

  React.useLayoutEffect(() => {
    if (!ready || state.loadFailed) return;
    try {
      if (state.activeProjectId) sessionStorage.setItem(OPEN_DESIGN_KEY, state.activeProjectId);
      else sessionStorage.removeItem(OPEN_DESIGN_KEY);
    } catch {}
  }, [ready, state.activeProjectId]);

  // Queue the latest committed edit before the next paint, including text input.
  React.useLayoutEffect(() => {
    if (!ready || state.loadFailed) return;
    const shouldWrite = loaded.current || migrate.current;
    loaded.current = true;
    const committedRestore = restoredState.current === state;
    restoredState.current = null;
    if (!shouldWrite || committedRestore) return;
    pending.current = studioSnapshot(state);
    if(state.saveStatus!=='saving'&&state.saveStatus!=='error'){
      dispatch({type:'set-save-status',status:'saving'});
    }
    // Continuous edits still get a checkpoint, even without a pause.
    if(deadline.current===null)deadline.current=setTimeout(flush,2000);
    clearTimeout(timer.current);
    timer.current = setTimeout(flush, 250);
  }, [
    ready, flush, state.projects, state.preparedQaDrafts20261230, state.preparedQaDrafts20270101, state.templates,
    state.brand, state.vocab, state.copyBlocks, state.products, state.launchAngles,
    state.repurposeIdeas, state.savedRepurpose, state.savedLaunches, state.calendar,
    state.savedBackgrounds, state.carousel, state.uploads, state.contentDraft, state.contentDrafts,
  ]);

  useEffect(() => {
    const onHidden = () => { if (document.visibilityState === 'hidden') flush(); };
    const beforeUnload = event => {
      if (!pending.current && !restoring.current) return;
      flush();
      event.preventDefault();
      event.returnValue = true;
    };
    document.addEventListener('visibilitychange', onHidden);
    document.addEventListener('freeze',flush);
    window.addEventListener('pagehide', flush);
    window.addEventListener('beforeunload', beforeUnload);
    return () => {
      document.removeEventListener('visibilitychange', onHidden);
      document.removeEventListener('freeze',flush);
      window.removeEventListener('pagehide', flush);
      window.removeEventListener('beforeunload', beforeUnload);
      stopTimers();
      if(pending.current&&!restoring.current)flush();
    };
  }, [flush,stopTimers]);

  if(readFailed||state.loadFailed)return <main role="alert" style={{padding:24,maxWidth:460,margin:'12vh auto'}}>
    <h2>We couldn’t open your saved work</h2>
    <p>Saving is paused to protect your designs. Close other Studio tabs and try again. Keep your browser data intact.</p>
    <button className="btn btn-primary" onClick={()=>location.reload()}>Try again</button>
  </main>;
  if (!ready) return <p role="status" style={{ padding: 24 }}>Opening saved work…</p>;
  return (
    <StoreCtx.Provider value={{ state, dispatch, retrySave: flush, restoreStudioBackup, hasPendingSave: !!pending.current || state.saveStatus==='saving' }}>
      {children}
    </StoreCtx.Provider>
  );
}

const activeProject = (state) => state.projects.find(p => p.id === state.activeProjectId);
const activeCanvas = (state) => {
  const proj = activeProject(state);
  return proj?.canvases.find(c => c.id === proj.activeCanvasId);
};

// ---------------- Responsive hooks ----------------
function useMediaQuery(query) {
  const [matches, setMatches] = useState(() =>
    typeof window !== 'undefined' ? window.matchMedia(query).matches : false
  );
  useEffect(() => {
    const mql = window.matchMedia(query);
    const onChange = (e) => setMatches(e.matches);
    setMatches(mql.matches);
    if (mql.addEventListener) mql.addEventListener('change', onChange);
    else mql.addListener(onChange); // Safari fallback
    return () => {
      if (mql.removeEventListener) mql.removeEventListener('change', onChange);
      else mql.removeListener(onChange);
    };
  }, [query]);
  return matches;
}

function useIsMobile() {
  const matches = useMediaQuery('(max-width: 639px)');
  // Dev override: ?mobile=1 forces mobile mode for testing on desktop.
  if (typeof window !== 'undefined') {
    try {
      const p = new URLSearchParams(window.location.search);
      if (p.get('mobile') === '1') return true;
      if (p.get('mobile') === '0') return false;
    } catch {}
  }
  return matches;
}

// Page-position aligner — moves the current selection so its bounding box sits at the
// requested side of the canvas. Ported from Petal. Independent of text alignment.
function alignElementsToPage(state, dispatch, position) {
  const canvas = activeCanvas(state);
  const elements = canvas?.elements.filter(el => state.selection.includes(el.id)) || [];
  if (!canvas || !elements.length) return false;
  const left = Math.min(...elements.map(el => el.x));
  const top = Math.min(...elements.map(el => el.y));
  const right = Math.max(...elements.map(el => el.x + el.w));
  const bottom = Math.max(...elements.map(el => el.y + el.h));
  const groupW = right - left, groupH = bottom - top;
  let dx = 0, dy = 0;
  if (position === 'left')    dx = -left;
  if (position === 'hcenter') dx = (canvas.w - groupW) / 2 - left;
  if (position === 'right')   dx = canvas.w - right;
  if (position === 'top')     dy = -top;
  if (position === 'vmiddle') dy = (canvas.h - groupH) / 2 - top;
  if (position === 'bottom')  dy = canvas.h - bottom;
  if (dx === 0 && dy === 0) return false;
  dispatch({
    type: 'update-elements-batch',
    updates: elements.map(el => ({ id: el.id, patch: { x: el.x + dx, y: el.y + dy } })),
  });
  return true;
}

// ------- Backup / Restore editable project -------
// Export the current workspace, including changes that have not reached storage.
function exportEditableProjectFile(state) {
  try { localStorage.setItem('wpr-last-backup', String(Date.now())); } catch {}
  const payload = {
    app: 'Wonder Pads Content Studio',
    version: 2,
    exportedAt: new Date().toISOString(),
    state: studioSnapshot(state),
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
  a.download = `wonder-pads-content-studio-backup-${stamp}.json`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

// Single-design imports generate fresh IDs. Restores keep the original IDs.
function validateImportedProject(project, keepIds = false) {
  if (!Array.isArray(project?.canvases) || !project.canvases.length) {
    throw new Error('Each design must contain at least one slide.');
  }
  if (keepIds && !project.id) throw new Error('A design in this backup is missing its ID.');
  for (const [index, slide] of project.canvases.entries()) {
    if (!Number.isFinite(slide?.w) || slide.w <= 0 || !Number.isFinite(slide.h) || slide.h <= 0) {
      throw new Error('Slide ' + (index + 1) + ' needs a positive width and height.');
    }
    if ((keepIds && !slide.id) || !Array.isArray(slide.elements) ||
        slide.elements.some(el => !el || typeof el !== 'object' || Array.isArray(el))) {
      throw new Error('Slide ' + (index + 1) + ' is incomplete.');
    }
  }
}

function validateWorkspaceProjects(state) {
  if (!Array.isArray(state?.projects)) throw new Error('This file is not a Content Studio workspace backup.');
  for (const project of state.projects) validateImportedProject(project, true);
}

// Current backups wrap the workspace. Older exports contain the workspace directly.
function readStudioBackup(text) {
  let parsed;
  try { parsed = JSON.parse(text); }
  catch { throw new Error('This file is not valid JSON. Choose a Content Studio backup.'); }
  const state = parsed?.state ?? parsed;
  validateWorkspaceProjects(state);
  for (const key of ['templates', 'vocab', 'copyBlocks', 'products', 'launchAngles', 'repurposeIdeas',
    'savedRepurpose', 'savedLaunches', 'calendar', 'savedBackgrounds', 'contentDrafts', 'uploads']) {
    if (state[key] != null && !Array.isArray(state[key])) throw new Error('This backup has an invalid ' + key + ' list.');
  }
  if (state.brand != null && (typeof state.brand !== 'object' || Array.isArray(state.brand) ||
      ['handles', 'colors', 'savedArrangements'].some(key => state.brand[key] != null && !Array.isArray(state.brand[key])))) {
    throw new Error('The Brand Kit in this backup is invalid.');
  }
  return { state, exportedAt: parsed?.state ? parsed.exportedAt : undefined };
}

function parseEditableProjectFile(text) {
  return readStudioBackup(text).state;
}

function prepareStudioRestore(backup) {
  validateWorkspaceProjects(backup);
  const defaults = initialState();
  // A full restore replaces the workspace. Older files get defaults for fields
  // added since they were exported.
  const saved = Object.fromEntries(Object.entries(studioSnapshot(backup)).filter(([, value]) => value != null));
  return reducer(defaults, { type: 'load-state', state: {
    ...defaults, ...saved, brand: {
      ...defaults.brand, ...saved.brand,
      handles: saved.brand?.handles ?? defaults.brand.handles,
      colors: saved.brand?.colors ?? defaults.brand.colors,
      savedArrangements: saved.brand?.savedArrangements ?? defaults.brand.savedArrangements,
    },
    carousel: { ...defaults.carousel, ...saved.carousel },
    view: 'home', activeProjectId: null, tool: null, search: '',
  } });
}

Object.assign(window, { KIT_COVERS,kitTopics,topicSlide,KIT_RATIOS,positionKitText,anchorKitBlocks,kitProfileKey,kitProfile,kitText,kitItems,kitItemDefault,kitElement,applyKitToCopy,positionStudioSlots,STUDIO_TEXT_ROLES, seedStudioText, positionStudioBrand, slideFontRole, uid, clamp, now, SIZE_PRESETS, defaultCanvas, newElement, framePhotoContext, photoCutoutContext, photoCutoutPatch, isSquareFrame, photoCropContext, photoCropRect, photoImageStyle, photoFilterStyle, photoSizePatch, newProject, newBlankProject, defaultBrand, defaultCarousel, reducer, initialState, computeSnapGuides, brandBackgroundElements, reflowBrandBackground, SLIDE_TEXT_STYLES, newEyebrowText, slideTextRole, styleSlideText, cleanSlideSwipe, starterBackgroundElements, StoreCtx, useStore, StoreProvider, activeProject, activeCanvas, useMediaQuery, useIsMobile, alignElementsToPage, exportEditableProjectFile, parseEditableProjectFile, validateImportedProject, STORAGE_KEY });


