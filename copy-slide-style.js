// Share presentation only; never copy wording, element geometry or media.
const SLIDE_COPY_TEXT_KEYS=['fontFamily','fontSize','fontWeight','italic','underline','color','align','lineHeight','letterSpacing','opacity','textEffect','textEffectColor','textOutlineThickness','keywordHighlightStyle','keywordHighlightColor'];
function copyStyleTextRole(el){
  if(el.qaCoverBadge)return null;
  if(el.type!=='text'||el.fromBrand||el.locked||el.hidden)return null;
  const role=el.__role||el.role||el.textStyle||'body';
  if(['handle','website','instagram','number','label','swipe'].includes(role)||['handle','label'].includes(el.textStyle))return null;
  return ['heading','h1','h2'].includes(role)?'heading':role==='sub'?'subheading':role;
}
function copySlideStyle(project,sourceId,targetIds,options={}){
  const source=project.canvases.find(c=>c.id===sourceId),targets=new Set(targetIds||[]);
  if(!source||!targets.size||(!options.text&&!options.background))return project;
  const roles=new Map();for(const el of source.elements){const role=copyStyleTextRole(el);if(role){if(!roles.has(role))roles.set(role,[]);roles.get(role).push(el);}}
  let changed=false;
  const canvases=project.canvases.map(canvas=>{
    if(canvas.id===sourceId||!targets.has(canvas.id))return canvas;
    const next={...canvas},counts=new Map();
    if(options.background&&source.bg&&(source.bg.type!=='image'||options.photoBackground))next.bg=JSON.parse(JSON.stringify(source.bg));
    if(options.text)next.elements=canvas.elements.map(el=>{
      const role=copyStyleTextRole(el),matches=roles.get(role);if(!matches?.length)return el;
      const index=counts.get(role)||0;counts.set(role,index+1);
      const from=matches.length===1?matches[0]:matches[index];if(!from)return el;
      const styled={...el};for(const key of SLIDE_COPY_TEXT_KEYS){if(from[key]===undefined)delete styled[key];else styled[key]=from[key];}
      if(Number.isFinite(from.fontSize))styled.fontSize=from.fontSize*Math.min(canvas.w,canvas.h)/Math.min(source.w,source.h);
      styled.h=textLayout(styled).height;
      return JSON.stringify(styled)===JSON.stringify(el)?el:styled;
    });
    if(JSON.stringify(next)===JSON.stringify(canvas))return canvas;
    changed=true;return next;
  });
  return changed?{...project,canvases,thumbnail:null}:project;
}
Object.assign(window,{copySlideStyle,copyStyleTextRole});
