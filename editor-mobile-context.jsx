// Choice libraries expand; numeric settings stay in one compact row.
function MobileControlSlider({label,value,min,max,step=1,unit='px',onLive,onDone,onSet,valueLabel,mixed=false}){
  const [draft,setDraft]=React.useState(String(value)),[dirty,setDirty]=React.useState(false);React.useEffect(()=>{setDraft(String(Math.round(value*100)/100));setDirty(false);},[value,mixed]);
  const commit=()=>{if(mixed&&!dirty)return;const n=Number(draft);if(draft!==''&&Number.isFinite(n)){const next=clamp(n,min,max);if(next!==value||mixed)onSet(next);setDraft(String(next));}else setDraft(String(value));setDirty(false);};
  return <div className="mobile-control-card" role="group" aria-label={label}><span className="mobile-control-label">{label}</span><div className="mobile-control-slider"><button aria-label={'Decrease '+label} onClick={()=>onSet(clamp(value-step,min,max))}>−</button><LiveSlider label={label} value={value} min={min} max={max} step={step} onLive={onLive} onDone={onDone}/><button aria-label={'Increase '+label} onClick={()=>onSet(clamp(value+step,min,max))}>+</button><label className="mobile-control-value"><input aria-label={valueLabel||label+' value'} type="number" min={min} max={max} step={step} placeholder={mixed?'Mixed':undefined} value={mixed&&!dirty?'':draft} onChange={e=>{setDirty(true);setDraft(e.target.value);}} onBlur={commit} onKeyDown={e=>{if(e.key==='Enter')e.currentTarget.blur();}}/><span>{unit}</span></label></div></div>;
}

function MobileContextShelf({el,tool,title,onClose,children,expand=false}){
  const [open,setOpen]=React.useState(false);
  return <><MobileLibraryStrip title={title} onClose={onClose} onExpand={expand?()=>setOpen(true):undefined}>{children}</MobileLibraryStrip>{open&&<MobileLibraryDrawer title={title+' library'} onDismiss={onClose} onClose={()=>setOpen(false)}><div className="mobile-legacy-details"><MobileLegacyToolTray el={el} tool={tool} onClose={()=>setOpen(false)}/></div></MobileLibraryDrawer>}</>;
}

function MobileStyleChoices({el,update}){
  const [busy,setBusy]=React.useState(false),[error,setError]=React.useState(''),alive=React.useRef(true);React.useEffect(()=>()=>{alive.current=false;},[]);
  const apply=async look=>{setBusy(true);setError('');try{await fontChangePatch({...el,fontWeight:look.fontWeight},look.fontFamily);if(!alive.current)return;const patch={...look,underline:false};delete patch.name;update(patch);}catch(e){if(alive.current)setError('This font could not load. Try again.');}finally{if(alive.current)setBusy(false);}};
  return <div className="mobile-font-look-grid">{TEXT_LOOKS.map(look=><button key={look.name} className="mobile-font-choice" disabled={busy} style={{fontFamily:look.fontFamily,fontWeight:look.fontWeight,fontStyle:look.italic?'italic':'normal'}} onClick={()=>apply(look)}>{look.name}</button>)}{error&&<span role="alert">{error}</span>}</div>;
}

const PHOTO_ADJUSTMENTS=[
  ['brightness','Brightness',100,100,'%'],['contrast','Contrast',100,100,'%'],
  ['saturate','Saturation',100,100,'%'],['blur','Blur',20,0,'px'],
];
function MobileImageAdjustments({el,onClose}){
  const [adjustment,setAdjustment]=React.useState(null),{live,done}=useLiveElementEdit(el.id);
  const current=PHOTO_ADJUSTMENTS.find(option=>option[0]===adjustment);
  const value=current?(el.filter?.[current[0]]??current[3])-current[3]:0;
  const valueLabel=current?(value>0&&current[0]!=='blur'?'+':'')+value+current[4]:'';
  const finish=()=>{done();onClose();};
  return <fieldset className="mobile-ribbon-panel mobile-photo-adjust" role="toolbar" aria-label={current?current[1]+' adjustment':'Photo adjustments'} disabled={!!el.locked}>
    {current?<>
      <button type="button" className="mobile-ribbon-pin" aria-label="Back to adjustments" onClick={()=>{done();setAdjustment(null);}}><Icon name="arrow_left" size={18}/></button>
      <span className="mobile-photo-adjust-label">{current[1]} · <output aria-label={current[1]+' value'}>{valueLabel}</output></span>
      <LiveSlider key={current[0]} label={current[1]} min={-current[3]} max={current[2]} value={value}
        onLive={value=>{if(!el.locked)live({filter:{...el.filter,[current[0]]:value+current[3]}});}} onDone={done}/>
    </>:<div className="mobile-photo-adjust-choices">{PHOTO_ADJUSTMENTS.map(([key,label])=><button key={key} type="button" className="mobile-ribbon-tool" onClick={()=>setAdjustment(key)}>{label}</button>)}</div>}
    <button type="button" className="mobile-ribbon-pin mobile-ribbon-done" aria-label="Done adjusting photo" onClick={finish}><Icon name="check" size={20}/></button>
  </fieldset>;
}
Object.assign(window,{MobileImageAdjustments});

function MobileToolTray({offerFont,el,tool,onClose,allSlides=false}){
  const {state,dispatch}=useStore(),canvas=activeCanvas(state),scoped=allSlides&&el.type==='text'&&tool!=='highlight',{live,done}=useLiveElementEdit(el.id,scoped),host=React.useRef(null);
  const update=patch=>dispatch(mobileStyleAction(state,el.id,patch,scoped));
  const [widthOpen,setWidthOpen]=React.useState(false);
  if(tool==='fade')return <MobileColorFadePanel onClose={onClose}><ColorFadeControls key={el.id} el={el} compact/></MobileColorFadePanel>;
  if(tool==='styles'||tool==='box')return <MobileSelectedTextStyle tool={tool} key={el.id+':'+allSlides} el={el} allSlides={allSlides} onClose={onClose}/>;
  const slider=(label,key,min,max,step=1,value=el[key],make=value=>({[key]:value}),unit='px')=><MobileControlSlider key={label} label={label} unit={unit} value={Number(value)||0} min={min} max={max} step={step} onLive={value=>live(make(value))} onDone={done} onSet={value=>update(make(value))}/>;
  if(['highlight','effects'].includes(tool))return <section className="mobile-ribbon-panel" aria-label={tool==='highlight'?'Highlight controls':'Effects controls'}><TextAppearanceControls key={el.id} el={el} mode={tool} allSlides={scoped} update={update}/></section>;
  if(tool==='font')return <MobileFontLibrary offerFont={offerFont} key={String(allSlides)} el={el} allSlides={allSlides} onClose={onClose}/>;
  if(tool==='adjust')return <MobileImageAdjustments key={el.id} el={el} onClose={onClose}/>;
  if(['colour','outline','accent'].includes(tool)){const field=tool==='outline'?'stroke':tool==='accent'?'iconAccent':colourKey(el),title=el.type==='text'?'Colour':field==='fill'?'Fill':field==='iconAccent'?'Soft fill':field==='stroke'?'Stroke':'Colour';return <MobileColourLibrary onPick={scoped?color=>update({[field]:color}):undefined} key={field} el={el} field={field} title={title} onClose={onClose}/>;}
  if(['position','flip','fit'].includes(tool))return <MobileLegacyToolTray el={el} tool={tool} onClose={onClose}/>;
  if(tool==='size'&&['image','frame'].includes(el.type))return <section className="mobile-ribbon-panel" aria-label="Size controls"><MobileImageSizeTool el={el}/></section>;
  const title=TRAY_LABELS[tool]||tool;
  let content;
  if(tool==='format')content=<><div className="mobile-horizontal-weights"><WeightChips el={el} update={update}/></div>{slider('Letter spacing','letterSpacing',-2,30,.5,el.letterSpacing||0)}{slider('Line spacing','lineHeight',.8,2.4,.05,el.lineHeight||1.2,undefined,'×')}</>;
  if(tool==='opacity')content=slider('Opacity','opacity',0,100,1,(el.opacity??1)*100,value=>({opacity:value/100}),'%');
  if(tool==='shape')content=slider(el.type==='icon'?'Icon stroke width':'Stroke width','strokeWidth',el.type==='icon'?.5:0,el.type==='icon'?3:40,el.type==='icon'?.1:.5,el.strokeWidth??1);
  if(tool==='corners')content=slider('Corner radius','radius',0,200,1,el.radius||0);
  if(tool==='sides')content=slider('Sides','sides',3,12,1,el.sides||6,undefined,'');
  if(tool==='size'){
    if(el.type==='text')content=<>{widthOpen?slider(allSlides?'Box width · this item':'Box width','w',80,Math.max(el.w,canvas.w-el.x),4,el.w):slider('Text size','fontSize',6,600,1,el.fontSize)}<button className="mobile-ribbon-tool" aria-pressed={widthOpen} onClick={()=>setWidthOpen(!widthOpen)}>{widthOpen?'Text size':'Box width'}</button>{[['Small',32],['Body',44],['Heading',76],['Big',112]].map(([name,fontSize])=><button key={name} className="mobile-ribbon-tool" onClick={()=>update({fontSize})}>{name}</button>)}<button className="mobile-ribbon-tool" onClick={()=>update({fontSize:fitTextSize(el,el.h,400)})}>Fit to box</button><button className="mobile-ribbon-tool" onClick={()=>update({fontSize:fitTextSize(el,Math.max(40,canvas.h-el.y-150),el.fontSize||48)})}>Fit to slide</button></>;
    else {const ratio=el.h/Math.max(1,el.w),max=Math.max(canvas.w*1.2,el.w);const scale=w=>el.type==='icon'?illustrationSizePatch(el,w):{w,h:w*ratio,x:el.x+(el.w-w)/2,y:el.y+(el.h-w*ratio)/2};content=<>{slider('Size','w',10,max,2,el.type==='icon'?illustrationSize(el):el.w,scale)}{el.type!=='icon'&&<>{slider('Width','w',10,Math.max(canvas.w*2,el.w),2,el.w)}{slider('Height','h',10,Math.max(canvas.h*2,el.h),2,el.h)}</>}</>;}
  }
  if(tool==='frame')content=<div ref={host} className="mobile-context-frame"><FrameProps el={el} update={update}/></div>;
  if(['replace-icon','replace-artwork'].includes(tool))content=<>{tool==='replace-artwork'&&<button className="mobile-insert-upload" aria-label="Upload replacement" onClick={()=>host.current?.querySelector('input[type=file]')?.click()}><Icon name="upload" size={20}/></button>}<div ref={host} className="mobile-insert-preview">{tool==='replace-icon'?<IconLibraryGrid selected={el.name} accent={el.iconAccent||'none'} onChoose={name=>update({name})}/>:isIllustration(el)||isBrandLogo(el)?<IconsPanel replacement={el} onReplaced={onClose}/>:<ImagesPanel replacement={el} onReplaced={onClose}/>}</div></>;
  return <MobileContextShelf el={el} tool={tool} title={title} onClose={onClose} expand={['styles','replace-icon','replace-artwork'].includes(tool)}>{content}</MobileContextShelf>;
}

async function loadMobileTextScopeFont(el,canvas,project,allSlides,family){
  const role=slideFontRole(el,canvas);
  const targets=(allSlides&&role?project.canvases:[canvas]).flatMap(slide=>slide.elements.filter(target=>
    !target.locked&&!target.hidden&&target.type==='text'&&
    ((slide.id===canvas.id&&target.id===el.id)||(allSlides&&role&&slideFontRole(target,slide)===role))));
  const samples=new Map(targets.map(target=>[[nearestWeight(family,target.fontWeight),!!target.italic].join('|'),target]));
  await Promise.all([...samples.values()].map(target=>fontChangePatch(target,family)));
}

function MobileApplyCurrentFont({el,canvas,project,allSlides,update}){
  const [busy,setBusy]=React.useState(false),[message,setMessage]=React.useState(''),request=React.useRef(0);
  React.useEffect(()=>{setBusy(false);setMessage('');return ()=>{request.current++;};},[el.id,el.fontFamily,canvas.id,allSlides]);
  const apply=async()=>{
    const token=++request.current,role=slideFontRole(el,canvas),family=el.fontFamily;
    setBusy(true);setMessage('');
    try{
      await loadMobileTextScopeFont(el,canvas,project,allSlides,family);
      if(token!==request.current)return;
      update({fontFamily:family});
      setMessage(allSlides&&role?'Font applied to matching '+role+' text on all slides.':'Font applied to selected text.');
    }catch(error){if(token===request.current)setMessage('Could not apply this font. Please try again.');}
    finally{if(token===request.current)setBusy(false);}
  };
  return <div className="mobile-current-font-action">
    <button type="button" className="mobile-ribbon-tool" disabled={busy||el.locked} onClick={apply}>{busy?'Applying…':'Apply current font'}</button>

    {message&&<p role="status">{message}</p>}
  </div>;
}

function MobileTextScope({el,canvas,project,allSlides,setScope}){
  const {dispatch}=useStore();
  const role=slideFontRole(el,canvas);
  if(project.canvases.length<2||!role||el.locked)return null;
  return <div className="text-scope" role="group" aria-label="Apply formatting to">
    <span>{STUDIO_TEXT_ROLES[role]||role}</span>
    <button aria-pressed={!allSlides} onClick={()=>setScope(false)}>This slide</button>
    <button aria-pressed={allSlides} onClick={()=>setScope(true)}>All slides</button>
    {allSlides&&<MobileApplyCurrentFont el={el} canvas={canvas} project={project} allSlides
      update={patch=>dispatch({type:'apply-selected-text-style',projectId:project.id,canvasId:canvas.id,elementId:el.id,allSlides:true,patch})}/>}
  </div>;
}
window.MobileTextScope=MobileTextScope;

function MobileSelectedTextStyle({el,tool,allSlides,onClose}){
  const {state,dispatch}=useStore();
  const update=patch=>dispatch(mobileStyleAction(state,el.id,patch,allSlides));
  const title=tool==='box'?'Text box':'Font looks';
  return <section className="mobile-ribbon-panel" aria-label={title}>
    <header><strong>{title}</strong><button type="button" className="mobile-ribbon-pin" onClick={onClose}>Done</button></header>
    <div className="mobile-ribbon-panel-body mobile-selected-text-style">
      {tool==='box'?<TextAppearanceControls el={el} mode="looks" update={update}/>:<MobileStyleChoices el={el} update={update}/>}
    </div>
  </section>;
}

// Compact, legible glyphs match the size, colour, stroke and corner controls.
function MobileTextColourGlyph({color,mixed=false}){return <span className="mobile-text-colour-glyph" aria-hidden="true">A<span style={{background:mixed?'linear-gradient(90deg,#C574A9 50%,#361929 50%)':color}}/></span>;}
function MobileTextSizeGlyph(){return <span className="mobile-text-size-glyph" aria-hidden="true"><span>A</span><span>A</span></span>;}
function MobileStrokeGlyph(){return <svg aria-hidden="true" width="16" height="16" viewBox="0 0 20 20" fill="none" stroke="currentColor"><path d="M3 4h14" strokeWidth="1"/><path d="M3 9h14" strokeWidth="2"/><path d="M3 15h14" strokeWidth="4"/></svg>;}
function MobileCornerGlyph(){return <svg aria-hidden="true" width="16" height="16" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.7"><path d="M3 17V11a8 8 0 0 1 8-8h6"/></svg>;}
