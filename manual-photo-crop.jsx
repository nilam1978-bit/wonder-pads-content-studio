// Source-pixel bounds keep manual crops identical in the editor and downloads.
function dragPhotoCrop(rect,handle,dx,dy,bounds,ratio=0){
  const min=Math.min(10,bounds.w,bounds.h),right=rect.sx+rect.sw,bottom=rect.sy+rect.sh;
  if(handle==='move')return {...rect,sx:clamp(rect.sx+dx,0,bounds.w-rect.sw),sy:clamp(rect.sy+dy,0,bounds.h-rect.sh)};
  if(!ratio){
    const x=handle.includes('w')?clamp(rect.sx+dx,0,right-min):rect.sx;
    const y=handle.includes('n')?clamp(rect.sy+dy,0,bottom-min):rect.sy;
    const r=handle.includes('e')?clamp(right+dx,x+min,bounds.w):right;
    const b=handle.includes('s')?clamp(bottom+dy,y+min,bounds.h):bottom;
    return {sx:x,sy:y,sw:r-x,sh:b-y};
  }
  const horizontal=/[we]/.test(handle),vertical=/[ns]/.test(handle);
  const ax=handle.includes('w')?right:handle.includes('e')?rect.sx:rect.sx+rect.sw/2;
  const ay=handle.includes('n')?bottom:handle.includes('s')?rect.sy:rect.sy+rect.sh/2;
  const maxW=handle.includes('w')?ax:handle.includes('e')?bounds.w-ax:2*Math.min(ax,bounds.w-ax);
  const maxH=handle.includes('n')?ay:handle.includes('s')?bounds.h-ay:2*Math.min(ay,bounds.h-ay);
  const delta=horizontal&&vertical?(Math.abs(dx)>Math.abs(dy*ratio)?dx*(handle.includes('w')?-1:1):dy*ratio*(handle.includes('n')?-1:1)):horizontal?dx*(handle.includes('w')?-1:1):dy*ratio*(handle.includes('n')?-1:1);
  const w=clamp(rect.sw+delta,Math.min(Math.max(min,min*ratio),maxW,maxH*ratio),Math.min(maxW,maxH*ratio)),h=w/ratio;
  return {sx:clamp(handle.includes('w')?ax-w:handle.includes('e')?ax:ax-w/2,0,Math.max(0,bounds.w-w)),sy:clamp(handle.includes('n')?ay-h:handle.includes('s')?ay:ay-h/2,0,Math.max(0,bounds.h-h)),sw:w,sh:h};
}
function ManualPhotoCrop({el,dimensions,rect,onChange,ratio}){
  const host=React.useRef(null),drag=React.useRef(null);
  const start=(e,handle)=>{
    if(e.button>0||drag.current)return;
    const box=host.current.getBoundingClientRect();
    if(!box.width||!box.height)return;
    drag.current={id:e.pointerId,handle,x:e.clientX,y:e.clientY,rect:{...rect},scaleX:dimensions.w/box.width,scaleY:dimensions.h/box.height};
    e.currentTarget.setPointerCapture?.(e.pointerId);e.preventDefault();e.stopPropagation();
  };
  const move=e=>{const d=drag.current;if(!d||d.id!==e.pointerId)return;onChange(dragPhotoCrop(d.rect,d.handle,(e.clientX-d.x)*d.scaleX*(el.flipX?-1:1),(e.clientY-d.y)*d.scaleY*(el.flipY?-1:1),dimensions,ratio));};
  const end=e=>{if(drag.current?.id===e.pointerId)drag.current=null;};
  const key=(e,handle)=>{if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key))return;e.preventDefault();e.stopPropagation();const step=e.shiftKey?10:1;onChange(dragPhotoCrop(rect,handle,(e.key==='ArrowLeft'?-step:e.key==='ArrowRight'?step:0)*(el.flipX?-1:1),(e.key==='ArrowUp'?-step:e.key==='ArrowDown'?step:0)*(el.flipY?-1:1),dimensions,ratio));};
  const handles=[['nw',0,0],['n',50,0],['ne',100,0],['e',100,50],['se',100,100],['s',50,100],['sw',0,100],['w',0,50]];
  return <div ref={host} className="manual-crop-source" style={{aspectRatio:`${dimensions.w}/${dimensions.h}`,width:Math.min(340,300*dimensions.w/dimensions.h)}} onPointerMove={move} onPointerUp={end} onPointerCancel={end}>
    <div className="manual-crop-oriented" style={{transform:`scale(${el.flipX?-1:1},${el.flipY?-1:1})`}}>
      <img src={el.src} alt="Photo with manual crop boundary" draggable={false} style={{filter:photoFilterStyle(el)}}/>
      <svg className="manual-crop-shade" viewBox={`0 0 ${dimensions.w} ${dimensions.h}`} preserveAspectRatio="none" aria-hidden="true"><path fill="#2a1f2a88" fillRule="evenodd" d={`M0 0H${dimensions.w}V${dimensions.h}H0Z M${rect.sx} ${rect.sy}h${rect.sw}v${rect.sh}h${-rect.sw}Z`}/></svg>
      <div className="manual-crop-boundary" aria-label="Move crop area" role="button" tabIndex={0} style={{left:`${rect.sx/dimensions.w*100}%`,top:`${rect.sy/dimensions.h*100}%`,width:`${rect.sw/dimensions.w*100}%`,height:`${rect.sh/dimensions.h*100}%`}} onPointerDown={e=>start(e,'move')} onKeyDown={e=>key(e,'move')}>
        <div className="manual-crop-grid" aria-hidden="true"/>
        {handles.map(([h,x,y])=><button key={h} type="button" className={'manual-crop-handle handle-'+h} aria-label={'Crop '+h+' handle'} style={{left:x+'%',top:y+'%'}} onPointerDown={e=>start(e,h)} onKeyDown={e=>key(e,h)}/>)}
      </div>
    </div>
  </div>;
}
