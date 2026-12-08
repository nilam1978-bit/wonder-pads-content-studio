// One SVG gradient shared by the editor, thumbnails and every export path.
const COLOR_FADE_DIRECTIONS = [
  ['left','Left',[0,.5,1,.5]],['right','Right',[1,.5,0,.5]],
  ['top','Top',[.5,0,.5,1]],['bottom','Bottom',[.5,1,.5,0]],
  ['top-left','Top-left',[0,0,1,1]],['top-right','Top-right',[1,0,0,1]],
  ['bottom-left','Bottom-left',[0,1,1,0]],['bottom-right','Bottom-right',[1,1,0,0]],
];
function colorFadeColor(value){
  let color=String(value||'#F1CFEA').trim();
  if(!/^#[\da-f]{3}$|^#[\da-f]{6}$/i.test(color)){
    try{const ctx=document.createElement('canvas').getContext('2d');ctx.fillStyle='#F1CFEA';ctx.fillStyle=color;color=ctx.fillStyle;}catch{color='#F1CFEA';}
  }
  if(/^#[\da-f]{3}$/i.test(color))color='#'+[...color.slice(1)].map(c=>c+c).join('');
  if(!/^#[\da-f]{6}$/i.test(color)){
    const match=color.match(/^rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/i);
    color=match?'#'+match.slice(1,4).map(c=>Math.max(0,Math.min(255,+c)).toString(16).padStart(2,'0')).join(''):'#F1CFEA';
  }
  return color.toUpperCase();
}
function colorFadePlan(el){
  const percent=(value,fallback)=>Math.max(0,Math.min(100,Number.isFinite(+value)?+value:fallback));
  const coverage=percent(el.fadeCoverage??50,50)/100,softness=percent(el.fadeSoftness??50,50)/100;
  const legacyEnd=coverage+(1-coverage)*softness;
  const center=el.fadeCentered ? coverage : (coverage+legacyEnd)/2;
  const limit=Math.min(center,1-center);
  const halfWidth=el.fadeCentered ? limit*softness : (legacyEnd-coverage)/2;
  return {
    color:colorFadeColor(el.fadeColor),coverage,center,limit,
    start:el.fadeCentered ? center-halfWidth : coverage,
    end:el.fadeCentered ? center+halfWidth : legacyEnd,
    feather:limit ? halfWidth/limit*100 : 0,
    vector:(COLOR_FADE_DIRECTIONS.find(d=>d[0]===el.fadeDirection)||COLOR_FADE_DIRECTIONS[0])[2],
  };
}
function colorFadeSVG(el,id='color-fade-'+uid()){
  const {color,start,end,vector:[x1,y1,x2,y2]}=colorFadePlan(el);
  // Use the same RGB from fully solid to fully clear. Ease the alpha at both edges.
  const steps=el.fadeCentered && end>start ? 8 : 1;
  const stops=[[0,1]];
  for(let i=0;i<=steps;i++){
    const t=i/steps;
    stops.push([start+(end-start)*t,1-(steps===1 ? t : t*t*(3-2*t))]);
  }
  stops.push([1,0]);
  const markup=stops.map(([offset,alpha])=>`<stop offset="${offset}" stop-color="${color}" stop-opacity="${alpha}"/>`).join('');
  return `<defs><linearGradient id="${id}" x1="${x1*100}%" y1="${y1*100}%" x2="${x2*100}%" y2="${y2*100}%" color-interpolation="sRGB">${markup}</linearGradient></defs><rect width="${Math.max(0,el.w)}" height="${Math.max(0,el.h)}" fill="${start===1?color:'url(#'+id+')'}"/>`;
}
function newColorFade(canvas,brand){
  return newElement('color-fade',{x:0,y:0,w:canvas.w,h:canvas.h,fadeColor:colorFadeColor(brand?.colors?.[0]||'#F1CFEA'),fadeDirection:'left',fadeCoverage:50,fadeSoftness:50,fadeCentered:true});
}
function insertColorFade(items,fade){
  const isText=el=>el.type==='text'&&!el.isBackground;
  const firstText=items.findIndex(isText);
  const lastPhoto=items.reduce((last,el,i)=>['image','frame'].includes(el.type)?i:last,-1);
  const at=Math.max(lastPhoto+1,firstText<0?items.length:firstText);
  const before=items.slice(0,at);
  return [...before.filter(el=>!isText(el)),fade,...before.filter(isText),...items.slice(at)];
}
Object.assign(window,{COLOR_FADE_DIRECTIONS,colorFadeColor,colorFadePlan,colorFadeSVG,newColorFade});
