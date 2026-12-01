function PhotoCutoutActions({el,mobile=false}){
  const {dispatch}=useStore();
  if(!['image','frame'].includes(el.type)||!el.src)return null;
  const button=(mode,label)=>React.createElement('button',{type:'button',className:mobile?'mobile-ribbon-tool':'btn btn-tonal',
    disabled:!!el.locked||!!el.hidden,'aria-label':label,onClick:()=>dispatch({type:'open-photo-cutout',id:el.id,mode})},label);
  return React.createElement(React.Fragment,null,button('remove','Remove BG'),button('brush','Brush'));
}
function PhotoCutoutPicker(){
  const {state,dispatch}=useStore(),target=state.photoCutoutTarget,el=photoCutoutContext(state,target);
  React.useEffect(()=>{if(target&&!el)dispatch({type:'close-photo-cutout'});},[target,!!el]);
  return el?React.createElement(PhotoCutoutDialog,{key:target.requestId,target,el}):null;
}
function PhotoCutoutDialog({target,el}){
  const {dispatch}=useStore(),dialog=React.useRef(null),viewport=React.useRef(null),canvas=React.useRef(null);
  const work=React.useRef(null),live=React.useRef(true),sequence=React.useRef(0),points=React.useRef(new Map()),stroke=React.useRef(null),pinch=React.useRef(null);
  const past=React.useRef([]),future=React.useRef([]),base=React.useRef(null),resetMask=React.useRef(null),originalAlpha=React.useRef(null),paintRef=React.useRef(null);
  const [ready,setReady]=React.useState(false),[busy,setBusy]=React.useState(false),[error,setError]=React.useState(''),[status,setStatus]=React.useState('Loading photo…');
  const [size,setSize]=React.useState({w:1,h:1}),[view,setView]=React.useState({w:340,h:300});
  const [mode,setMode]=React.useState('restore'),[brushSize,setBrushSize]=React.useState(42),[softness,setSoftness]=React.useState(35);
  const [background,setBackground]=React.useState('checker'),[ghost,setGhost]=React.useState(true),[zoom,setZoom]=React.useState(1),[pan,setPan]=React.useState({x:0,y:0});
  const [dirty,setDirty]=React.useState(false),[history,setHistory]=React.useState({past:0,future:0}),[cursor,setCursor]=React.useState(null);
  const originalSrc=el.cutout?.originalSrc||el.src;
  const close=()=>{sequence.current++;dispatch({type:'close-photo-cutout'});};
  const redraw=()=>{
    const w=work.current;if(!w||!canvas.current)return;
    const ctx=canvas.current.getContext('2d');ctx.clearRect(0,0,w.w,w.h);ctx.globalCompositeOperation='source-over';ctx.drawImage(w.source,0,0);
    ctx.globalCompositeOperation='destination-in';ctx.drawImage(w.mask,0,0);ctx.globalCompositeOperation='source-over';
  };
  const readMask=()=>cutoutAlpha(work.current.mask.getContext('2d'),work.current.w,work.current.h);
  const restore=alpha=>{putCutoutAlpha(work.current.mask.getContext('2d'),alpha,work.current.w,work.current.h);redraw();};
  const sync=()=>{setHistory({past:past.current.length,future:future.current.length});setDirty(!equalCutoutAlpha(base.current,readMask()));};
  const loadMask=async src=>{
    const image=await loadCutoutImage(src),w=work.current;
    if(!live.current||!w)return;
    const temp=document.createElement('canvas');temp.width=w.w;temp.height=w.h;const ctx=temp.getContext('2d');ctx.drawImage(image,0,0,w.w,w.h);
    const alpha=cutoutRelativeMask(originalAlpha.current,cutoutAlpha(ctx,w.w,w.h));restore(alpha);return alpha;
  };
  const remove=async()=>{
    const token=++sequence.current;setBusy(true);setError('');setStatus('Preparing photo…');
    let url;
    try{
      const blob=await removeStudioBackground(originalSrc,message=>{if(live.current&&token===sequence.current)setStatus(message);});
      if(!live.current||token!==sequence.current)return;
      url=URL.createObjectURL(blob);const image=await loadCutoutImage(url);
      if(!live.current||token!==sequence.current)return;
      const w=work.current,temp=document.createElement('canvas');temp.width=w.w;temp.height=w.h;
      const ctx=temp.getContext('2d');ctx.drawImage(image,0,0,w.w,w.h);
      const alpha=cutoutRelativeMask(originalAlpha.current,cutoutAlpha(ctx,w.w,w.h));
      restore(alpha);resetMask.current=alpha;past.current=[];future.current=[];sync();
      setStatus('Cutout ready. Use Restore or Erase to tidy it, then Apply.');
    }catch(err){if(live.current&&token===sequence.current){setError(err.message||'Background removal could not finish. Try again, or use the brush.');setStatus('Your original design has not changed.');}}
    finally{if(url)URL.revokeObjectURL(url);if(live.current&&token===sequence.current)setBusy(false);}
  };
  React.useEffect(()=>{
    dialog.current.showModal();live.current=true;
    const measure=()=>{const rect=viewport.current?.getBoundingClientRect();if(rect?.width&&rect.height)setView({w:rect.width,h:rect.height});};
    const observer=typeof ResizeObserver!=='undefined'?new ResizeObserver(measure):null;observer?.observe(viewport.current);window.addEventListener('resize',measure);measure();
    (async()=>{
      try{
        const original=await loadCutoutImage(originalSrc);if(!live.current)return;
        const dims=cutoutWorkingSize(original.naturalWidth,original.naturalHeight),source=document.createElement('canvas'),mask=document.createElement('canvas');
        source.width=mask.width=canvas.current.width=dims.w;source.height=mask.height=canvas.current.height=dims.h;
        source.getContext('2d').drawImage(original,0,0,dims.w,dims.h);work.current={source,mask,...dims};
        originalAlpha.current=cutoutAlpha(source.getContext('2d'),dims.w,dims.h);
        const alpha=await loadMask(el.src);if(!live.current)return;
        base.current=alpha;resetMask.current=alpha;setSize(dims);setReady(true);setStatus('Restore details or erase unwanted areas. Changes stay here until Apply.');
        if(target.mode==='remove')remove();
      }catch(err){if(live.current){setError(err.message||'Could not load photo.');setStatus('Your original design has not changed.');}}
    })();
    return()=>{live.current=false;sequence.current++;observer?.disconnect();window.removeEventListener('resize',measure);points.current.clear();work.current=null;};
  },[]);
  const undo=()=>{if(!work.current||busy||!past.current.length||stroke.current)return;future.current.push(readMask());restore(past.current.pop());sync();};
  const redo=()=>{if(!work.current||busy||!future.current.length||stroke.current)return;past.current=limitCutoutHistory(past.current,readMask());restore(future.current.pop());sync();};
  const reset=()=>{if(!ready||busy)return;const current=readMask();if(equalCutoutAlpha(current,resetMask.current))return;past.current=limitCutoutHistory(past.current,current);future.current=[];restore(resetMask.current);sync();};
  const imagePoint=e=>{const rect=canvas.current.getBoundingClientRect(),w=work.current;if(!rect.width||!rect.height)return {x:0,y:0};return {x:clamp((e.clientX-rect.left)*w.w/rect.width,-brushSize,w.w+brushSize),y:clamp((e.clientY-rect.top)*w.h/rect.height,-brushSize,w.h+brushSize)};};
  const mark=(a,b)=>{const w=work.current;paintCutoutMask(w.mask.getContext('2d'),a,b,brushSize/2,softness,mode);redraw();setDirty(true);};
  const endStroke=cancel=>{
    const draft=stroke.current;if(!draft)return;
    if(cancel)restore(draft.before);else if(!equalCutoutAlpha(draft.before,readMask())){past.current=limitCutoutHistory(past.current,draft.before);future.current=[];}
    stroke.current=null;sync();
  };
  const onDown=e=>{
    if(!ready||busy||(e.button!==undefined&&e.button>0))return;
    e.preventDefault();e.currentTarget.setPointerCapture?.(e.pointerId);
    points.current.set(e.pointerId,{x:e.clientX,y:e.clientY});
    if(points.current.size===2){
      endStroke(true);paintRef.current=null;const [a,b]=[...points.current.values()];
      pinch.current={distance:Math.max(1,Math.hypot(a.x-b.x,a.y-b.y)),x:(a.x+b.x)/2,y:(a.y+b.y)/2,zoom,pan:{...pan}};
      return;
    }
    if(points.current.size!==1)return;
    if(mode==='pan'){paintRef.current={id:e.pointerId,x:e.clientX,y:e.clientY,pan:{...pan}};return;}
    const point=imagePoint(e);stroke.current={id:e.pointerId,before:readMask(),last:point};mark(point,point);
  };
  const onMove=e=>{
    if(e.pointerType!=='touch'&&ready){const r=viewport.current.getBoundingClientRect();setCursor({x:e.clientX-r.left,y:e.clientY-r.top});}
    if(!points.current.has(e.pointerId)||!work.current||busy)return;
    points.current.set(e.pointerId,{x:e.clientX,y:e.clientY});
    if(points.current.size>=2&&pinch.current){
      const [a,b]=[...points.current.values()],p=pinch.current;
      setZoom(clamp(p.zoom*Math.hypot(a.x-b.x,a.y-b.y)/p.distance,1,4));setPan({x:p.pan.x+(a.x+b.x)/2-p.x,y:p.pan.y+(a.y+b.y)/2-p.y});return;
    }
    const p=paintRef.current;
    if(p?.id===e.pointerId&&mode==='pan'){setPan({x:p.pan.x+e.clientX-p.x,y:p.pan.y+e.clientY-p.y});return;}
    const draft=stroke.current;
    if(draft?.id===e.pointerId){const next=imagePoint(e);mark(draft.last,next);draft.last=next;}
  };
  const onEnd=(e,cancel=false)=>{
    if(stroke.current?.id===e.pointerId)endStroke(cancel);
    points.current.delete(e.pointerId);
    if(points.current.size<2)pinch.current=null;
    if(!points.current.size)paintRef.current=null;
  };
  const apply=()=>{
    if(!ready||busy||!dirty||stroke.current)return;
    try{
      const w=work.current;redraw();const src=canvas.current.toDataURL('image/png');
      dispatch({type:'apply-photo-cutout',requestId:target.requestId,result:{src,w:w.w,h:w.h}});
    }catch(err){setError(err.message||'Could not save this cutout. Try again.');}
  };
  const h=React.createElement,fit=Math.min(view.w/size.w,view.h/size.h)*.94;
  const checker='conic-gradient(#ddd 25%,#fff 0 50%,#ddd 0 75%,#fff 0)';
  const btn=(text,fn,disabled=false,pressed)=>h('button',{type:'button',className:'btn btn-tonal',onClick:fn,disabled,'aria-pressed':pressed},text);
  return h('dialog',{ref:dialog,className:'photo-cutout-dialog','aria-labelledby':'photo-cutout-title',onCancel:e=>{e.preventDefault();close();},
    onKeyDown:e=>{e.stopPropagation();const key=e.key.toLowerCase();if((e.metaKey||e.ctrlKey)&&!['INPUT','TEXTAREA'].includes(e.target.tagName)&&['z','y'].includes(key)){e.preventDefault();key==='y'||e.shiftKey?redo():undo();}}},
    h('header',null,h('h2',{id:'photo-cutout-title'},'Restore & Erase Brush'),btn('Cancel',close)),
    h('p',null,'Brush with one finger. Pinch with two fingers to zoom and move.'),
    h('div',{className:'cutout-row'},btn('Restore',()=>setMode('restore'),!ready||busy,mode==='restore'),btn('Erase',()=>setMode('erase'),!ready||busy,mode==='erase'),btn('Move',()=>setMode('pan'),!ready||busy,mode==='pan'),btn('Undo',undo,!history.past||busy),btn('Redo',redo,!history.future||busy)),
    h('div',{ref:viewport,className:'cutout-viewport',style:{background:background==='checker'?checker:background==='blush'?'#F1CFEA':'#29212a',backgroundSize:background==='checker'?'18px 18px':undefined},
      onPointerDown:onDown,onPointerMove:onMove,onPointerUp:e=>onEnd(e),onPointerCancel:e=>onEnd(e,true),onLostPointerCapture:e=>onEnd(e,true),onPointerLeave:()=>setCursor(null)},
      h('div',{className:'cutout-stage',style:{width:size.w*fit,height:size.h*fit,transform:'translate('+pan.x+'px,'+pan.y+'px) scale('+zoom+')'}},
        ghost&&ready&&h('img',{src:originalSrc,alt:'',draggable:false,style:{position:'absolute',inset:0,width:'100%',height:'100%',opacity:.2,pointerEvents:'none'}}),
        h('canvas',{ref:canvas,'aria-label':'Photo cutout brush canvas',style:{display:'block',width:'100%',height:'100%',position:'relative',pointerEvents:'none'}})),
      cursor&&mode!=='pan'&&ready&&!busy&&h('span',{className:'cutout-cursor',style:{left:cursor.x,top:cursor.y,width:brushSize*fit*zoom,height:brushSize*fit*zoom}})),
    h('div',{className:'cutout-row'},btn('−',()=>setZoom(z=>Math.max(1,z-.5)),!ready||busy),btn(Math.round(zoom*100)+'%',()=>{setZoom(1);setPan({x:0,y:0});},!ready||busy),btn('+',()=>setZoom(z=>Math.min(4,z+.5)),!ready||busy),
      h('label',null,h('input',{type:'checkbox',checked:ghost,onChange:e=>setGhost(e.target.checked)}),' Show original'),
      h('select',{'aria-label':'Cutout preview background',value:background,onChange:e=>setBackground(e.target.value)},h('option',{value:'checker'},'Grid'),h('option',{value:'blush'},'Pink'),h('option',{value:'dark'},'Dark'))),
    h('div',{className:'cutout-sliders'},h('label',null,'Brush size · '+brushSize+' px',h('input',{type:'range',min:8,max:140,step:2,value:brushSize,'aria-label':'Cutout brush size',disabled:busy,onChange:e=>setBrushSize(+e.target.value)})),
      h('label',null,'Soft edge · '+softness+'%',h('input',{type:'range',min:0,max:95,step:5,value:softness,'aria-label':'Cutout brush softness',disabled:busy,onChange:e=>setSoftness(+e.target.value)}))),
    h('p',{role:'status'},status),error&&h('p',{role:'alert'},error),
    h('footer',null,btn(busy?'Removing…':'Remove BG',remove,!ready||busy),btn('Reset cutout',reset,!ready||busy),h('button',{type:'button',className:'btn btn-primary',disabled:!ready||busy||!dirty,onClick:apply},'Apply cutout')),
    h('style',null,'.photo-cutout-dialog{box-sizing:border-box;width:min(620px,calc(100% - 20px));max-height:92dvh;overflow:auto;padding:14px;border:1px solid #E8C5D8;border-radius:18px;background:#fff9fc;color:#361929;font:13px/1.45 Montserrat,sans-serif}.photo-cutout-dialog::backdrop{background:#2a1f2a88}.photo-cutout-dialog header,.photo-cutout-dialog footer,.cutout-row{display:flex;gap:8px;align-items:center;justify-content:space-between;flex-wrap:wrap}.photo-cutout-dialog h2{margin:0;font:22px Georgia,serif}.photo-cutout-dialog button{min-height:36px;padding:7px 10px}.cutout-viewport{position:relative;display:flex;align-items:center;justify-content:center;width:100%;height:min(38dvh,350px);min-height:140px;overflow:hidden;touch-action:none;user-select:none;border:1px solid #decbd9;border-radius:12px;margin:8px 0}.cutout-stage{position:relative;flex:none;transform-origin:center}.cutout-cursor{position:absolute;border:1px solid #fff;outline:1px solid #7A2359;box-sizing:border-box;border-radius:50%;transform:translate(-50%,-50%);pointer-events:none}.cutout-sliders{display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-top:10px}.cutout-sliders label{min-width:0}.cutout-sliders input{display:block;width:100%}.photo-cutout-dialog select{padding:7px;border:1px solid #E8C5D8;border-radius:8px;background:white}.photo-cutout-dialog footer{margin-top:10px}'));
}
Object.assign(window,{PhotoCutoutActions,PhotoCutoutPicker});
