function AddColorFadeButton({onAdded}){
  const {state,dispatch}=useStore();
  return <button type="button" className="mobile-ribbon-tool" aria-label="Color Fade" onClick={()=>{dispatch({type:'add-color-fade',element:newColorFade(activeCanvas(state),state.brand)});onAdded?.();}}><Icon name="opacity" size={20}/><span>Color Fade</span></button>;
}
function ColorFadeControls({el}){
  const {dispatch}=useStore(),{live,done}=useLiveElementEdit(el.id),plan=colorFadePlan(el);
  const update=patch=>{done();if(!el.locked)dispatch({type:'update-element',id:el.id,patch});};
  const slider=(label,key,value)=><label className="color-fade-slider" key={key}><span>{label}<output>{Math.round(value)}%</output></span><LiveSlider label={'Color Fade '+label} min={0} max={100} step={1} value={value} onLive={v=>{if(!el.locked)live(key==='opacity'?{opacity:v/100}:{[key]:v});}} onDone={done}/></label>;
  return <fieldset className="color-fade-controls" disabled={!!el.locked} aria-label="Color Fade settings" onBlur={done}>
    <details><summary style={{minHeight:36,cursor:'pointer'}}>Color <span style={{display:'inline-block',width:18,height:18,borderRadius:4,background:plan.color,verticalAlign:'middle',border:'1px solid #E8C5D8'}}/> {plan.color}</summary><ColorPicker value={plan.color} onChange={fadeColor=>update({fadeColor:colorFadeColor(fadeColor)})}/></details>
    <div role="group" aria-label="Solid side" className="color-fade-directions">{COLOR_FADE_DIRECTIONS.map(([id,label])=><button type="button" key={id} aria-pressed={(el.fadeDirection||'left')===id} onClick={()=>update({fadeDirection:id})}>{label}</button>)}</div>
    {slider('Coverage','fadeCoverage',plan.coverage*100)}
    {slider('Softness','fadeSoftness',el.fadeSoftness??50)}
    {slider('Opacity','opacity',(el.opacity??1)*100)}
    <small>Select Color Fade from Layers to move or resize it. When deselected, taps pass through to your photo and text.</small>
    <style>{`.color-fade-controls{border:0;margin:0;padding:8px;display:grid;gap:12px;min-width:0}.color-fade-controls input[type=color]{height:36px;width:44px;flex-shrink:0}.color-fade-controls .text-input{min-width:0;width:100%;box-sizing:border-box}.color-fade-directions{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:4px}.color-fade-directions button{min-height:36px;padding:4px 2px;border:1px solid #E8C5D8;border-radius:8px;background:#FAF0F5;color:#6E495E;font-size:11px}.color-fade-directions button[aria-pressed=true]{background:#78265F;color:white}.color-fade-slider{display:grid;gap:4px;font-size:12px}.color-fade-slider>span{display:flex;justify-content:space-between}.color-fade-slider input{width:100%;min-height:32px;margin:0;accent-color:#C574A9}.color-fade-controls small{font-size:11px;line-height:1.4;color:#6E495E}`}</style>
  </fieldset>;
}
