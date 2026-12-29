const FADE_TOOLS = [['colour','Colour'],['opacity','Opacity'],['position','Position'],['coverage','Coverage']];
const FADE_ARROWS = {left:'←',right:'→',top:'↑',bottom:'↓','top-left':'↖','top-right':'↗','bottom-left':'↙','bottom-right':'↘'};

function AddColorFadeButton({onConfigure}={}){
  const {state,dispatch}=useStore();
  return <button type="button" className="mobile-ribbon-tool" aria-label="Color Fade" onClick={onConfigure || (()=>dispatch({type:'add-color-fade',element:newColorFade(activeCanvas(state),state.brand)}))}><Icon name="opacity" size={20}/><span>Fade</span></button>;
}
function ColorFadeControls({el,section,compact=false}){
  const {dispatch}=useStore(),{live,done}=useLiveElementEdit(el.id);
  const update=patch=>{done();if(!el.locked)dispatch({type:'update-element',id:el.id,patch});};
  return <ColorFadeOptions el={el} compact={compact} section={section} onChange={update} onLive={live} onDone={done}/>;
}

function ColorFadeOptions({el,compact,section:activeSection,onChange,onLive=onChange,onDone}){
  const [choice,setChoice]=React.useState('colour');
  const section=activeSection||choice;
  const plan=colorFadePlan(el);
  const slider=(label,key,value)=>compact?<MobileControlSlider label={label} min={0} max={100} unit="%" value={Math.round(value)}
    onLive={v=>onLive(key==='opacity'?{opacity:v/100}:{[key]:v})} onDone={onDone}
    onSet={v=>onChange(key==='opacity'?{opacity:v/100}:{[key]:v})}/>:<label className="color-fade-slider"><span>{label}</span>
    <LiveSlider label={'Color Fade '+label} min={0} max={100} step={1} value={value}
      onLive={v=>onLive(key==='opacity'?{opacity:v/100}:{[key]:v})} onDone={onDone}/>
    <output>{Math.round(value)}%</output>
  </label>;
  const picker=<ColorPicker strip value={plan.color} onChange={fadeColor=>onChange({fadeColor:colorFadeColor(fadeColor)})}/>;
  return <fieldset data-compact={compact} className="color-fade-controls" disabled={!!el.locked} aria-label="Color Fade settings" onBlur={onDone}>
    {compact&&!activeSection&&<div role="group" aria-label="Fade tools" className="color-fade-choices">
      {FADE_TOOLS.map(([id,label])=><button key={id} type="button" aria-pressed={section===id} onClick={()=>setChoice(id)}>{label}</button>)}
    </div>}
    {!compact&&<details><summary>Colour <span className="color-fade-swatch" style={{background:plan.color}}/> {plan.color}</summary>{picker}</details>}
    {(!compact||section==='opacity')&&slider('Opacity','opacity',(el.opacity??1)*100)}
    {compact&&section==='colour'&&picker}
    {(!compact||section==='position')&&
      <div role="group" aria-label="Solid side" className="color-fade-directions">{COLOR_FADE_DIRECTIONS.map(([id,label])=><button type="button" key={id} aria-label={'Solid side '+label} title={label} aria-pressed={(el.fadeDirection||'left')===id} onClick={()=>onChange({fadeDirection:id})}>{compact?FADE_ARROWS[id]:label}</button>)}</div>}
    {(!compact||section==='coverage')&&slider('Coverage','fadeCoverage',plan.coverage*100)}
    <style>{`
      .color-fade-controls{border:0;margin:0;padding:4px;display:grid;grid-template-columns:minmax(0,1fr);gap:6px;min-width:0}
      .color-fade-controls input[type=color]{height:36px;width:44px;flex-shrink:0}
      .color-fade-controls .text-input{min-width:0;width:100%;box-sizing:border-box}
      .color-fade-controls summary{min-height:32px;cursor:pointer}
      .color-fade-swatch{display:inline-block;width:14px;height:14px;border-radius:4px;border:1px solid #E8C5D8;vertical-align:middle}
      .color-fade-choices,.color-fade-directions{display:grid;gap:4px}
      .color-fade-choices{grid-template-columns:repeat(4,minmax(0,1fr))}
      .color-fade-directions{grid-template-columns:repeat(4,minmax(0,1fr))}
      .color-fade-choices button,.color-fade-directions button{min-height:36px;padding:4px 2px;border:1px solid #E8C5D8;border-radius:8px;background:#FAF0F5;color:#6E495E;font-size:11px}
      .color-fade-choices button{display:flex;gap:6px;align-items:center;justify-content:center;font-size:12px}
      .color-fade-controls[data-compact=true] .color-fade-directions{grid-template-columns:repeat(8,minmax(0,1fr));gap:2px}
      .color-fade-controls[data-compact=true] .color-fade-directions button{font-size:18px}
      .color-fade-choices button[aria-pressed=true],.color-fade-directions button[aria-pressed=true]{background:#78265F;color:white}
      .color-fade-slider{display:grid;grid-template-columns:64px minmax(0,1fr) 38px;align-items:center;gap:6px;font-size:12px}
      .color-fade-slider output{text-align:right;font-variant-numeric:tabular-nums}
      .color-fade-slider input[type=range].big-range{width:100%;height:36px;margin:0;accent-color:#C574A9}
    `}</style>
  </fieldset>;
}

function MobileColorFadePanel({onClose,onDone,children}){
  return <section className="mobile-ribbon-panel" aria-label="Color Fade controls"
    onKeyDown={event=>{if(event.key==='Escape'){event.stopPropagation();onClose();}}}>
    {onDone!==undefined&&<header><strong>Color Fade</strong><div style={{display:'flex',gap:12}}>
      {onDone!==undefined&&<button type="button" className="mobile-ribbon-pin" onClick={onClose}>Cancel</button>}
      <button type="button" className="mobile-ribbon-pin" disabled={onDone===null} onClick={onDone||onClose}>Done</button>
    </div></header>}
    <div className="mobile-ribbon-panel-body">{children}</div>
  </section>;
}

function ColorFadeFeatherHandle({el,viewportScale=1,hitScale=1}){
  const {live,done}=useLiveElementEdit(el.id);
  const drag=React.useRef(null);
  const {center,limit,feather,vector:[x1,y1,x2,y2]}=colorFadePlan(el);
  const dx=x2-x1,dy=y2-y1;
  const x=x1+dx*center,y=y1+dy*center;
  // Leave room between the feather handle and the layer's resize handles.
  const travel=limit*.8;
  const position=travel*feather/100;
  const value=Math.round(feather);
  if(!travel) return null;

  const patch=(amount,midpoint)=>({
    fadeCentered:true,fadeCoverage:midpoint*100,
    fadeSoftness:Math.max(0,Math.min(100,Math.round(amount))),
  });
  const start=event=>{
    event.stopPropagation();
    if(event.button!==0 || !event.isPrimary || drag.current)return;
    event.currentTarget.setPointerCapture(event.pointerId);
    const angle=(el.rot||0)*Math.PI/180;
    const a=dx*el.w*viewportScale*travel,b=dy*el.h*viewportScale*travel;
    const axisX=a*Math.cos(angle)-b*Math.sin(angle);
    const axisY=a*Math.sin(angle)+b*Math.cos(angle);
    drag.current={id:event.pointerId,x:event.clientX,y:event.clientY,axisX,axisY,center,feather,last:value};
  };
  const move=event=>{
    const gesture=drag.current;
    if(gesture?.id!==event.pointerId)return;
    event.stopPropagation();
    const {axisX,axisY}=gesture;
    const fraction=((event.clientX-gesture.x)*axisX+(event.clientY-gesture.y)*axisY)/(axisX**2+axisY**2);
    const next=patch(gesture.feather+fraction*100,gesture.center);
    if(next.fadeSoftness===gesture.last)return;
    gesture.last=next.fadeSoftness;
    live(next);
  };
  const finish=event=>{
    if(drag.current?.id!==event.pointerId)return;
    event.stopPropagation();
    if(event.type==='pointerup')move(event);
    drag.current=null;
    done();
  };
  const onKeyDown=event=>{
    const values={ArrowLeft:value-5,ArrowDown:value-5,ArrowRight:value+5,ArrowUp:value+5,Home:0,End:100};
    if(!Object.hasOwn(values,event.key))return;
    event.preventDefault();
    event.stopPropagation();
    if(drag.current)return;
    const next=patch(values[event.key],center);
    if(next.fadeSoftness!==value){live(next);done();}
  };

  return <>
    <svg aria-hidden="true" viewBox="0 0 100 100" preserveAspectRatio="none"
      style={{position:'absolute',inset:0,width:'100%',height:'100%',pointerEvents:'none'}}>
      {['white','#78265F'].map((stroke,i)=><line key={stroke}
        x1={(x+dy*2)*100} y1={(y-dx*2)*100} x2={(x-dy*2)*100} y2={(y+dx*2)*100}
        stroke={stroke} strokeWidth={i?1:3} strokeDasharray={i?'2 2':undefined} vectorEffect="non-scaling-stroke"/>)}
    </svg>
    <button type="button" role="slider" aria-label="Color Fade feather" aria-valuemin={0}
      aria-valuemax={100} aria-valuenow={value} aria-valuetext={value ? value+'% feathered' : 'Crisp split'}
      title="Drag to feather the color edge"
      onPointerDown={start} onPointerMove={move} onPointerUp={finish} onPointerCancel={finish}
      onLostPointerCapture={finish} onTouchStart={event=>event.stopPropagation()} onKeyDown={onKeyDown}
      style={{position:'absolute',left:(x+dx*position)*100+'%',top:(y+dy*position)*100+'%',
        width:44/hitScale,height:44/hitScale,transform:'translate(-50%,-50%)',padding:0,
        background:'transparent',border:0,pointerEvents:'auto',touchAction:'none',cursor:'grab',zIndex:1}}>
      <span aria-hidden="true" style={{display:'grid',placeItems:'center',margin:'auto',
        width:26/hitScale,height:26/hitScale,borderRadius:'50%',background:'white',color:'#78265F',
        boxShadow:'0 0 0 1px #78265F, 0 1px 4px #2A1F2A55'}}>
        <Icon name="opacity" size={15/hitScale}/>
      </span>
    </button>
  </>;
}
