function TextAppearanceControls({el,mode='effects',update,allSlides=false}){
  const {state}=useStore();
  const [selectedWord,setSelectedWord]=React.useState('');
  const activeWords=new Set(textSelectedWords(el).map(textWordKey));
  const words=mode==='highlight'?textHighlightWords(el):[];
  const currentWord=words.find(word=>textWordKey(word)===selectedWord&&activeWords.has(selectedWord));
  const wordColour=currentWord?textHighlightColour(el,currentWord):el.keywordHighlightColor||'#C574A9';
  const colors=[...new Set([wordColour,el.textEffectColor||'#963D80',...(state.brand.colors||[]),...PLUM_SAGE_PALETTE,'#78265F','#F1CFEA','#FFF8EE','#FFFFFF','#361929','#A8C3A0'].map(color=>String(color).toUpperCase()))].filter(color=>/^#[0-9a-f]{3,8}$/i.test(color));
  const disabled=!!el.locked;
  const swatches=(value,label,onChange)=><div className="text-appearance-colors" role="group" aria-label={label}>{colors.map(color=><button type="button" key={color} aria-label={label+' '+color} aria-pressed={value?.toLowerCase()===color.toLowerCase()} disabled={disabled} title={color} style={{background:color}} onClick={()=>onChange(color)}/>)}<input type="color" aria-label={'Custom '+label.toLowerCase()} disabled={disabled} value={/^#[0-9a-f]{6}$/i.test(value)?value:'#963D80'} onChange={e=>onChange(e.target.value)}/></div>;
  const choice=(id,label,active,patch)=><button type="button" key={id} disabled={disabled} className="text-appearance-choice" aria-pressed={active} onClick={()=>update(patch)}>{label}</button>;
  return <div className="text-appearance-controls" data-mode={mode} aria-label={mode==='highlight'?'Word highlight controls':mode==='looks'?'Quick text looks':'Text effect controls'}>
    {mode==='highlight'?<>
      <div className="text-appearance-choices">{WORD_HIGHLIGHT_OPTIONS.map(([id,label])=>choice(id,label,(el.keywordHighlightStyle||'color')===id,{keywordHighlightStyle:id}))}</div>
      <p>{words.length?'Tap a word, then choose its colour. Matching words share a highlight.':'Write or paste some words first.'}</p>
      <div className="text-highlight-words">{words.map(word=>{
        const key=textWordKey(word), active=activeWords.has(key);
        return <button type="button" key={key} className="text-appearance-choice" disabled={disabled}
          aria-pressed={selectedWord===key&&active} onClick={()=>{
            setSelectedWord(key);
            if(!active)update(toggleHighlightWord(el,word));
            else if(el.keywordHighlightStyle==='none')update({keywordHighlightStyle:'color'});
          }}>
          {active&&<span className="text-highlight-dot" style={{background:textHighlightColour(el,word)}} aria-hidden="true"/>}
          {word}
        </button>;
      })}</div>
      {currentWord&&<>
        <p>Colour for “{currentWord}”</p>
        {swatches(wordColour,'Highlight colour',colour=>update({
          keywordHighlightColors:[...textHighlightColours(el).filter(([key])=>key!==selectedWord),[selectedWord,colour]],
        }))}
        <button type="button" className="btn btn-tonal" disabled={disabled} onClick={()=>{
          setSelectedWord('');
          update(toggleHighlightWord(el,currentWord));
        }}>Remove highlight from “{currentWord}”</button>
      </>}
      <button type="button" className="btn btn-tonal" disabled={disabled||!activeWords.size} onClick={()=>{
        setSelectedWord('');
        update({highlightWords:[],keywordHighlightColors:[],keywordHighlightStyle:'none'});
      }}>Clear highlights</button>
    </>:mode==='looks'?<>
      <div className="text-appearance-choices">{QUICK_TEXT_LOOKS.map(look=><button key={look.id} type="button" className="text-appearance-look" disabled={disabled} onClick={()=>update(textLookPatch(look.id))}><span style={{background:look.patch.textEffect==='none'?'transparent':look.patch.textEffectColor,color:look.patch.color,borderRadius:look.patch.textEffect==='pill'?999:5}}><span className="text-appearance-preview" aria-hidden="true">Aa</span><span>{look.name}</span></span></button>)}</div>
      {['pill','box'].includes(el.textEffect)&&<><p>Backdrop colour</p>{swatches(textAppearancePlan(el).effectColor,'Backdrop colour',color=>update({textEffectColor:color}))}</>}
    </>:<>
      <div className="text-appearance-choices">{TEXT_EFFECT_OPTIONS.map(([id,label])=>choice(id,label,(el.textEffect||'none')===id,{textEffect:id}))}</div>
      {['outline','hollow'].includes(el.textEffect)&&<TextOutlineThickness key={el.id} el={el} allSlides={allSlides}/>}
      {swatches(textAppearancePlan(el).effectColor,'Effect colour',color=>update({textEffectColor:color}))}
    </>}
    <style>{`.text-appearance-look .text-appearance-preview{display:none}.text-appearance-look>span>span{padding:0}.text-appearance-controls{padding:10px;display:flex;flex-direction:column;gap:10px;min-width:0;max-height:min(330px,42dvh);overflow:auto;overscroll-behavior:contain}.text-appearance-controls p{font:12px/1.5 Montserrat,sans-serif;margin:0;color:#6d5868}.text-appearance-choices,.text-highlight-words,.text-appearance-colors{display:flex;flex-wrap:wrap;gap:6px;align-items:center}.text-appearance-choice,.text-appearance-look{border:1px solid #E8C5D8;border-radius:10px;padding:8px 10px;min-height:36px;background:#fff9fc;color:#653451;font:600 12px Montserrat,sans-serif}.text-appearance-choice[aria-pressed=true]{background:#78265F;color:white;border-color:#78265F}.text-appearance-colors button,.text-appearance-colors input{height:32px;width:32px;min-width:32px;border:1px solid #decbd9;border-radius:50%;padding:0}.text-appearance-colors button[aria-pressed=true]{outline:2px solid #78265F;outline-offset:2px}.text-appearance-look span{display:inline-block;padding:5px 9px}.text-appearance-controls button:focus-visible{outline:2px solid #963D80;outline-offset:2px}`}</style>
    <style>{'.text-highlight-dot{display:inline-block;width:9px;height:9px;margin-right:5px;border:1px solid #c8a3bc;border-radius:50%}'}</style>
  </div>;
}
Object.assign(window,{TextAppearanceControls});

// Re-measure after a web font arrives so inline preview wrapping matches native downloads.
function useAppearanceFonts(active){
  const [revision,setRevision]=React.useState(0);
  React.useEffect(()=>{
    if(!active||!document.fonts)return;
    let alive=true;const refresh=()=>{if(alive)setRevision(value=>value+1);};
    document.fonts.ready.then(refresh);document.fonts.addEventListener?.('loadingdone',refresh);
    return()=>{alive=false;document.fonts.removeEventListener?.('loadingdone',refresh);};
  },[active]);
  return revision;
}
Object.assign(window,{useAppearanceFonts});

function TextOutlineThickness({el,allSlides}){
  const {live,done}=useLiveElementEdit(el.id,allSlides),plan=textAppearancePlan(el);
  return <fieldset disabled={!!el.locked} onBlur={done} style={{border:0,padding:0,margin:0,minWidth:0}}>
    <label style={{display:'flex',justifyContent:'space-between',gap:8,fontSize:12}}>Outline thickness <output aria-label="Outline width">{plan.strokeWidth.toFixed(1)} px</output></label>
    <LiveSlider label="Outline thickness" min={.5} max={12} step={.5} value={plan.outlineThickness} onLive={value=>{if(!el.locked)live({textOutlineThickness:value});}} onDone={done}/>
    <div style={{display:'flex',justifyContent:'space-between',fontSize:10,color:'#826d7e'}}><span>Thin</span><span>Thick</span></div>
  </fieldset>;
}
