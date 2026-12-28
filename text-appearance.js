// Shared appearance geometry for live SVG, previews/vector exports and native PNG/JPEG text.
const TEXT_EFFECT_OPTIONS=[['none','Plain'],['shadow','Shadow'],['outline','Outline'],['hollow','Hollow'],['lift','Lift'],['echo','Echo'],['glow','Glow'],['neon','Neon'],['pill','Pill'],['box','Box']];
const WORD_HIGHLIGHT_OPTIONS=[['none','Off'],['color','Colour'],['underline','Underline'],['marker','Marker'],['pill','Pill']];
const QUICK_TEXT_LOOKS=[
  {id:'plain',name:'Plain',patch:{textEffect:'none',color:'#361929'}},
  {id:'plum-box',name:'Plum box',patch:{textEffect:'box',textEffectColor:'#78265F',color:'#FFFFFF'}},
  {id:'cream-box',name:'Cream box',patch:{textEffect:'box',textEffectColor:'#FFF8EE',color:'#653451'}},
  {id:'rounded-pill',name:'Rounded pill',patch:{textEffect:'pill',textEffectColor:'#963D80',color:'#FFFFFF'}},
];
function textAppearanceColor(value,fallback){return typeof value==='string'&&/^(#[0-9a-f]{3,8}|rgba?\([\d.,% \t]+\)|[a-z]+)$/i.test(value)?value:fallback;}
function textWordTokens(text){return [...String(text||'').matchAll(/[\p{L}\p{N}][\p{L}\p{N}\p{M}]*(?:['’\-][\p{L}\p{N}\p{M}]+)*/gu)].map(match=>({text:match[0],start:match.index,end:match.index+match[0].length}));}
function textSelectedWords(el){return Array.isArray(el.highlightWords)?el.highlightWords.filter(word=>typeof word==='string'):[];}
const textWordKey=word=>String(word).normalize('NFC').toLowerCase();
function textHighlightWords(el){const unique=new Map();for(const token of textWordTokens(el.text))if(!unique.has(textWordKey(token.text)))unique.set(textWordKey(token.text),token.text);return [...unique.values()];}
function textHighlightColours(el){
  return Array.isArray(el.keywordHighlightColors)
    ? el.keywordHighlightColors.filter(entry=>Array.isArray(entry)&&typeof entry[0]==='string')
    : [];
}
function textHighlightColour(el,word){
  const key=textWordKey(word);
  const fallback=textAppearanceColor(el.keywordHighlightColor,'#C574A9');
  return textAppearanceColor(textHighlightColours(el).find(([wordKey])=>wordKey===key)?.[1],fallback);
}
function toggleHighlightWord(el,word){
  const words=textSelectedWords(el),key=textWordKey(word),active=words.some(w=>textWordKey(w)===key);
  const style=el.keywordHighlightStyle;
  const patch={highlightWords:active?words.filter(w=>textWordKey(w)!==key):[...words,word]};
  if(!active)patch.keywordHighlightStyle=style&&style!=='none'?style:'color';
  if(active&&el.keywordHighlightColors)patch.keywordHighlightColors=textHighlightColours(el).filter(([wordKey])=>wordKey!==key);
  return patch;
}
function hasTextAppearance(el){return el.type==='text'&&(el.strike||TEXT_EFFECT_OPTIONS.some(([id])=>id===el.textEffect&&id!=='none')||Boolean(textSelectedWords(el).length&&el.keywordHighlightStyle!=='none'));}
function textLookPatch(id){return {...(QUICK_TEXT_LOOKS.find(look=>look.id===id)||QUICK_TEXT_LOOKS[0]).patch};}
function textContrastColor(color){const hex=String(color||'').replace('#','');if(!/^[0-9a-f]{3}$|^[0-9a-f]{6}$/i.test(hex))return '#FFFFFF';const full=hex.length===3?[...hex].map(c=>c+c).join(''):hex;const [r,g,b]=[0,2,4].map(i=>parseInt(full.slice(i,i+2),16));return (.299*r+.587*g+.114*b)>158?'#361929':'#FFFFFF';}
let appearanceMeasureContext;
function textAppearancePlan(el){
  if(!appearanceMeasureContext)appearanceMeasureContext=document.createElement('canvas').getContext('2d');
  const ctx=appearanceMeasureContext,fs=el.fontSize||24,lh=fs*(el.lineHeight||1.2),spacing=el.letterSpacing||0;
  ctx.font=`${el.italic?'italic ':''}${el.fontWeight||400} ${fs}px "${el.fontFamily||'sans-serif'}"`;
  if('letterSpacing' in ctx)ctx.letterSpacing='0px';
  const count=s=>Array.from(s).length,offset=s=>ctx.measureText(s).width+count(s)*spacing,measure=s=>ctx.measureText(s).width+Math.max(0,count(s)-1)*spacing;
  const selected=new Set(textSelectedWords(el).map(textWordKey));
  const effect=TEXT_EFFECT_OPTIONS.some(([id])=>id===el.textEffect)?el.textEffect:'none';
  const highlight=WORD_HIGHLIGHT_OPTIONS.some(([id])=>id===el.keywordHighlightStyle)?el.keywordHighlightStyle:'color';
  const color=textAppearanceColor(el.color,'#361929'),accent=textAppearanceColor(el.keywordHighlightColor,'#C574A9');
  const effectColor=textAppearanceColor(el.textEffectColor,['pill','box','echo','glow','neon'].includes(effect)?'#963D80':effect==='outline'?'#FFFFFF':'#361929');
  const startY=4+(lh-fs)/2+fs*.8,lines=textLayout(el).lines.map((text,index)=>{
    const width=measure(text),x=el.align==='right'?el.w-4-width:el.align==='center'?(el.w-width)/2:4,y=startY+index*lh;
    const highlights=highlight==='none'?[]:textWordTokens(text).filter(token=>selected.has(textWordKey(token.text)));
    let cursor=0;const ranges=[];for(const range of highlights){if(range.start>cursor)ranges.push({start:cursor,end:range.start,highlighted:false});ranges.push({...range,highlighted:true});cursor=range.end;}if(cursor<text.length)ranges.push({start:cursor,end:text.length,highlighted:false});
    const runs=ranges.map(range=>{const a=offset(text.slice(0,range.start)),b=offset(text.slice(0,range.end))-(range.end===text.length&&count(text)?spacing:0);return {text:text.slice(range.start,range.end),x:x+a,y,width:Math.max(0,b-a),highlighted:range.highlighted};});
    return {text,width,x,y,runs};
  });
  const plates=[],marks=[];
  if(effect==='box')for(const line of lines)if(line.text.trim())plates.push({x:line.x-fs*.2,y:line.y-fs*.91,w:line.width+fs*.4,h:fs*1.18,r:fs*.12,color:effectColor,alpha:1});
  if(effect==='pill'&&lines.some(line=>line.text.trim())){
    const width=Math.max(...lines.map(line=>line.width)),x=el.align==='right'?el.w-4-width:el.align==='center'?(el.w-width)/2:4;
    if(el.qaCoverBadge)plates.push({x:0,y:0,w:el.w,h:textLayout(el).height,r:fs*.29,color:effectColor,alpha:1});
    else plates.push({x:x-fs*.35,y:lines[0].y-fs*.98,w:width+fs*.7,h:lines.at(-1).y-lines[0].y+fs*1.3,r:fs*.5,color:effectColor,alpha:1});
  }
  for(const line of lines){
    if(el.strike&&line.width)marks.push({x:line.x,y:line.y-fs*.31,w:line.width,h:Math.max(1,fs*.055),r:0,color,alpha:1});
    if(el.underline&&line.width)marks.push({x:line.x,y:line.y+fs*.1,w:line.width,h:Math.max(1,fs*.05),r:0,color,alpha:1});
    for(const run of line.runs){
      const wordColour=run.highlighted?textHighlightColour(el,run.text):accent;
      run.color=run.highlighted&&highlight==='color'?wordColour:run.highlighted&&highlight==='pill'?textContrastColor(wordColour):color;
      if(!run.highlighted)continue;
      if(highlight==='underline')marks.push({x:run.x,y:run.y+fs*.1,w:run.width,h:Math.max(2,fs*.07),r:0,color:wordColour,alpha:1});
      if(highlight==='marker')marks.push({x:run.x-fs*.03,y:run.y-fs*.4,w:run.width+fs*.06,h:fs*.5,r:fs*.04,color:wordColour,alpha:.5});
      if(highlight==='pill')marks.push({x:run.x-fs*.06,y:run.y-fs*.84,w:run.width+fs*.12,h:fs*1.04,r:fs*.2,color:wordColour,alpha:1});
    }
  }
  const passes=effect==='shadow'?[{dx:fs*.05,dy:fs*.07,blur:fs*.035,alpha:.4}]:effect==='lift'?[{dx:0,dy:fs*.08,blur:fs*.13,alpha:.4}]:effect==='echo'?[{dx:fs*.14,dy:fs*.14,blur:0,alpha:.22},{dx:fs*.07,dy:fs*.07,blur:0,alpha:.45}]:effect==='glow'?[{dx:0,dy:0,blur:fs*.14,alpha:.85}]:effect==='neon'?[{dx:0,dy:0,blur:fs*.2,alpha:.8},{dx:0,dy:0,blur:fs*.06,alpha:.95}]:[];
  return {fs,lh,spacing,color,accent,effect,effectColor,lines,plates,marks,passes,height:textLayout(el).height,width:el.w,outlineThickness:Number.isFinite(el.textOutlineThickness)?clamp(el.textOutlineThickness,.5,12):2.5,strokeWidth:Math.max(.1,fs*(Number.isFinite(el.textOutlineThickness)?clamp(el.textOutlineThickness,.5,12):2.5)/100)};
}
function textEffectLayers(plan){return plan.passes;}

// Blur the complete glyph mask once. Spaced copies produce visible ghost letters at large sizes.
// Share the resulting halo bitmap between SVG and native output; foreground text stays vector.
const textEffectBitmapCache=new Map();
if(document.fonts){
  document.fonts.ready.then(()=>textEffectBitmapCache.clear());
  document.fonts.addEventListener?.('loadingdone',()=>textEffectBitmapCache.clear());
}
function textEffectBitmap(el,p){
  const passes=textEffectLayers(p).filter(pass=>pass.blur);
  if(!passes.length)return null;
  const key=JSON.stringify([el.fontFamily,el.fontWeight,el.italic,p.fs,p.spacing,p.effectColor,p.lines,p.height,el.w,passes]);
  if(textEffectBitmapCache.has(key)){
    const hit=textEffectBitmapCache.get(key);textEffectBitmapCache.delete(key);textEffectBitmapCache.set(key,hit);return hit;
  }
  const pad=Math.ceil(Math.max(...passes.map(pass=>pass.blur*4+Math.abs(pass.dx)+Math.abs(pass.dy)))+p.fs*.3);
  const mask=document.createElement('canvas');mask.width=Math.max(1,Math.ceil(el.w+pad*2));mask.height=Math.max(1,Math.ceil(p.height+pad*2));
  const ink=mask.getContext('2d');ink.font=`${el.italic?'italic ':''}${el.fontWeight||400} ${p.fs}px "${el.fontFamily||'sans-serif'}"`;ink.fillStyle=p.effectColor;ink.textBaseline='alphabetic';ink.textAlign='left';
  if('letterSpacing' in ink)ink.letterSpacing=p.spacing+'px';
  for(const run of p.lines.flatMap(line=>line.runs)){
    if(!p.spacing||'letterSpacing' in ink)ink.fillText(run.text,pad+run.x,pad+run.y);
    else {let prefix='';for(const char of Array.from(run.text)){ink.fillText(char,pad+run.x+ink.measureText(prefix).width+Array.from(prefix).length*p.spacing,pad+run.y);prefix+=char;}}
  }
  const canvas=document.createElement('canvas');canvas.width=mask.width;canvas.height=mask.height;const glow=canvas.getContext('2d');
  for(const pass of passes){
    glow.save();glow.globalAlpha=pass.alpha;glow.shadowColor=p.effectColor;glow.shadowBlur=pass.blur*2;
    // Move the source outside the bitmap while placing only its blurred shadow inside it.
    glow.shadowOffsetX=mask.width*2;glow.shadowOffsetY=pass.dy;glow.drawImage(mask,-mask.width*2+pass.dx,0);glow.restore();
  }
  const bitmap={canvas,x:-pad,y:-pad};
  const pixels=canvas.width*canvas.height;
  if(pixels<=8e6){
    let total=pixels;for(const entry of textEffectBitmapCache.values())total+=entry.canvas.width*entry.canvas.height;
    while(textEffectBitmapCache.size&&(textEffectBitmapCache.size>=8||total>8e6)){
      const first=textEffectBitmapCache.keys().next().value,entry=textEffectBitmapCache.get(first);total-=entry.canvas.width*entry.canvas.height;textEffectBitmapCache.delete(first);
    }
    textEffectBitmapCache.set(key,bitmap);
  }
  return bitmap;
}
function appearanceEscape(value){return String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[c]));}
function textAppearanceSVG(el){
  const p=textAppearancePlan(el),esc=appearanceEscape;
  const font=`font-family="${esc(el.fontFamily||'sans-serif')}" font-size="${p.fs}" font-weight="${esc(el.fontWeight||400)}" font-style="${el.italic?'italic':'normal'}" letter-spacing="${p.spacing}" text-anchor="start" xml:space="preserve" style="white-space:pre"`;
  const rect=r=>`<rect x="${r.x}" y="${r.y}" width="${r.w}" height="${r.h}" rx="${r.r}" fill="${esc(r.color)}" opacity="${r.alpha}"/>`;
  const runs=p.lines.flatMap(line=>line.runs);
  // Each highlight run is a separate text node; preserve its leading/trailing spaces.
  const text=(run,attrs='')=>`<text ${font} x="${run.x}" y="${run.y}" ${attrs}>${esc(run.text)}</text>`;
  const bitmap=textEffectBitmap(el,p);
  if(bitmap&&!bitmap.url)bitmap.url=bitmap.canvas.toDataURL('image/png');
  const softShadow=bitmap?`<image x="${bitmap.x}" y="${bitmap.y}" width="${bitmap.canvas.width}" height="${bitmap.canvas.height}" href="${bitmap.url}"/>`:'';
  const shadows=softShadow+textEffectLayers(p).filter(pass=>!pass.blur).map(pass=>`<g transform="translate(${pass.dx} ${pass.dy})" opacity="${pass.alpha}" fill="${esc(p.effectColor)}">${runs.map(run=>text(run)).join('')}</g>`).join('');
  const outline=p.effect==='outline'||p.effect==='hollow'?runs.map(run=>text(run,`fill="none" stroke="${esc(p.effect==='hollow'&&run.highlighted&&['color','pill'].includes(el.keywordHighlightStyle)?run.color:p.effectColor)}" stroke-width="${p.strokeWidth}" stroke-linejoin="round"`)).join(''):'';
  const foreground=p.effect==='hollow'?'':runs.map(run=>text(run,`fill="${esc(run.color)}"`)).join('');
  return p.plates.map(rect).join('')+p.marks.map(rect).join('')+shadows+outline+foreground;
}
function paintTextAppearance(ctx,el){
  const p=textAppearancePlan(el),alpha=ctx.globalAlpha;
  ctx.save();ctx.font=`${el.italic?'italic ':''}${el.fontWeight||400} ${p.fs}px "${el.fontFamily||'sans-serif'}"`;ctx.textAlign='left';ctx.textBaseline='alphabetic';
  if('letterSpacing' in ctx)ctx.letterSpacing=p.spacing+'px';
  const drawRun=(run,stroke=false)=>{
    if(!p.spacing||'letterSpacing' in ctx){ctx[stroke?'strokeText':'fillText'](run.text,run.x,run.y);return;}
    let prefix='';for(const char of Array.from(run.text)){const x=run.x+ctx.measureText(prefix).width+Array.from(prefix).length*p.spacing;ctx[stroke?'strokeText':'fillText'](char,x,run.y);prefix+=char;}
  };
  const rect=r=>{ctx.globalAlpha=alpha*r.alpha;ctx.fillStyle=r.color;ctx.beginPath();ctx.roundRect(r.x,r.y,r.w,r.h,Math.max(0,Math.min(r.r,r.w/2,r.h/2)));ctx.fill();};
  p.plates.forEach(rect);p.marks.forEach(rect);
  const runs=p.lines.flatMap(line=>line.runs);
  const bitmap=textEffectBitmap(el,p);if(bitmap){ctx.globalAlpha=alpha;ctx.drawImage(bitmap.canvas,bitmap.x,bitmap.y);}
  for(const pass of textEffectLayers(p).filter(pass=>!pass.blur)){ctx.save();ctx.globalAlpha=alpha*pass.alpha;ctx.translate(pass.dx,pass.dy);ctx.fillStyle=p.effectColor;
    runs.forEach(run=>drawRun(run));ctx.restore();
  }
  ctx.globalAlpha=alpha;ctx.lineJoin='round';ctx.lineWidth=p.strokeWidth;
  if(p.effect==='outline'||p.effect==='hollow')for(const run of runs){ctx.strokeStyle=p.effect==='hollow'&&run.highlighted&&['color','pill'].includes(el.keywordHighlightStyle)?run.color:p.effectColor;drawRun(run,true);}
  if(p.effect!=='hollow')for(const run of runs){ctx.fillStyle=run.color;drawRun(run);}
  ctx.restore();
}
function drawTextAppearance(ctx,el){
  if(ctx.globalAlpha>=1){paintTextAppearance(ctx,el);return;}
  if(ctx.globalAlpha<=0)return;
  // SVG opacity composites the whole text group once. Match that for overlapping plates/effects.
  const plan=textAppearancePlan(el),pad=Math.ceil(plan.fs*4),layer=document.createElement('canvas');
  layer.width=Math.max(1,Math.ceil(el.w+pad*2));layer.height=Math.max(1,Math.ceil(plan.height+pad*2));
  const context=layer.getContext('2d');context.translate(pad,pad);paintTextAppearance(context,el);ctx.drawImage(layer,-pad,-pad);
}
Object.assign(window,{TEXT_EFFECT_OPTIONS,WORD_HIGHLIGHT_OPTIONS,QUICK_TEXT_LOOKS,textWordTokens,textWordKey,textSelectedWords,textHighlightWords,toggleHighlightWord,hasTextAppearance,textLookPatch,textAppearancePlan,textEffectLayers,textAppearanceSVG,drawTextAppearance});
