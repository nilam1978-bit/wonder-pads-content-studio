function ResizeCopyDialog({ project, onClose, onCreate }) {
  const dialog = React.useRef(null);
  const {state}=useStore();
  const [useKit,setUseKit]=React.useState(false);
  const [presetId, setPresetId] = React.useState('ig-story');
  const [index, setIndex] = React.useState(Math.max(0, project.canvases.findIndex(c => c.id === project.activeCanvasId)));
  const preset = SIZE_PRESETS.find(size => size.id === presetId);
  const resized = React.useMemo(() => project.canvases.map(canvas => {const fitted=resizeSlideToFit(canvas,preset);return useKit?applyKitToCopy(fitted,state.brand):fitted;}), [project.canvases,preset,useKit,state.brand]);
  const sameSize = project.canvases.every(canvas => canvas.w === preset.w && canvas.h === preset.h);
  const preview = resized[index];
  const textOverflow = preview.elements.some(el => el.type === 'text' && !el.hidden &&
    (el.x < 0 || el.y < 0 || el.x + el.w > preview.w || el.y + textLayout(el).height > preview.h));
  React.useEffect(() => { dialog.current.showModal(); }, []);

  function createCopy() {
    const canvases = structuredClone(resized).map(canvas => ({
      ...canvas, id: uid(), elements: canvas.elements.map(el => ({ ...el, id: uid() })),
    }));
    const timestamp = now();
    onCreate({
      ...project, id: uid(), name: project.name + ', ' + preset.name,
      createdAt: timestamp, updatedAt: timestamp, thumbnail: null,
      finished: false, finishedAt: null, contentEntryId: null,
      canvases, activeCanvasId: canvases[index].id,
    });
  }

  return <dialog ref={dialog} className="studio-resize-dialog" aria-labelledby="studio-resize-title"
    onCancel={event => { event.preventDefault(); onClose(); }}>
    <h2 id="studio-resize-title">Resize as a copy</h2>
    <label>New size<select aria-label="New size" value={presetId} onChange={event => setPresetId(event.target.value)}>
      {SIZE_PRESETS.map(size => <option key={size.id} value={size.id}>{size.name} · {size.w} × {size.h}</option>)}
    </select></label>
    <label><input type="checkbox" checked={useKit} onChange={e=>setUseKit(e.target.checked)}/> Use saved Brand Kit settings for this ratio</label>
    <p>Fits every slide proportionally and centres the layout on the new page.</p>
    <div className="studio-resize-preview">
      <MiniPreview canvas={preview} maxW={Math.min(350, window.innerWidth - 72)} maxH={Math.min(400, Math.round(window.innerHeight * .43))} />
    </div>
    {resized.length > 1 && <div className="studio-resize-actions">
      <button className="btn btn-tonal" aria-label="Previous resized slide" disabled={index === 0} onClick={() => setIndex(index - 1)}>‹</button>
      <span>Slide {index + 1} of {resized.length}</span>
      <button className="btn btn-tonal" aria-label="Next resized slide" disabled={index === resized.length - 1} onClick={() => setIndex(index + 1)}>›</button>
    </div>}
    {textOverflow && <p role="status">Some text extends beyond this slide. Check the layout before posting.</p>}
    {sameSize && <p>This design already uses that size.</p>}
    <div className="studio-resize-actions">
      <button className="simple-action simple-secondary" onClick={onClose}>Cancel</button>
      <button className="simple-action" onClick={createCopy} disabled={sameSize}>Create resized copy</button>
    </div>
  </dialog>;
}

// Reuse one slide selection for Photos and every export format.
function PreviewPhotos({pages,name,disabled,onSaved}) {
  const [files,setFiles]=React.useState(null),[busy,setBusy]=React.useState(false),[error,setError]=React.useState('');
  const [imageIndex,setImageIndex]=React.useState(0),[url,setUrl]=React.useState(''),request=React.useRef(0);
  React.useEffect(()=>{setFiles(null);setError('');setBusy(false);setImageIndex(0);return()=>{request.current++;};},[pages,name]);
  React.useEffect(()=>{if(!files?.[imageIndex]){setUrl('');return;}const next=URL.createObjectURL(files[imageIndex]);setUrl(next);return()=>URL.revokeObjectURL(next);},[files,imageIndex]);
  let canShare=false;try{canShare=!!files&&typeof navigator.share==='function'&&!!navigator.canShare?.({files});}catch{}
  const prepare=async()=>{const token=++request.current;setBusy(true);setError('');try{const images=await prepareImageFiles(pages,'png',name);if(token===request.current)setFiles(images);}catch(e){if(token===request.current)setError(e.message||'Could not prepare photos.');}finally{if(token===request.current)setBusy(false);}};
  const share=async()=>{
    const token=++request.current;
    setBusy(true);setError('');
    try{await navigator.share({files});if(token===request.current)onSaved();}
    catch(e){if(token===request.current&&e.name!=='AbortError')setError('Could not open sharing. Use the image preview below or Other downloads.');}
    finally{if(token===request.current)setBusy(false);}
  };
  return <div className="preview-photos">
    <button className="simple-action" disabled={disabled||busy||!pages.length} onClick={files&&canShare?share:prepare}>{busy?(files?'Sharing…':'Preparing photos…'):files&&canShare?'Open share sheet':'Save to Photos'}</button>
    {files&&canShare&&<small role="status">Choose Save Image{files.length>1?'s':''} if your phone offers it.</small>}
    {files&&<details open={!canShare}><summary>Save from image preview</summary><p>Touch and hold the image to save it if your device offers that option.</p>{files.length>1&&<div className="preview-inline"><button aria-label="Previous photo to save" disabled={!imageIndex} onClick={()=>setImageIndex(imageIndex-1)}>←</button><span>Image {imageIndex+1} of {files.length}</span><button aria-label="Next photo to save" disabled={imageIndex===files.length-1} onClick={()=>setImageIndex(imageIndex+1)}>→</button></div>}{url&&<img src={url} alt={'Photo ready to save '+(imageIndex+1)} style={{display:'block',maxWidth:'100%',maxHeight:320,margin:'auto'}}/>}<button className="sc-link" onClick={()=>downloadBlob(files[imageIndex],files[imageIndex].name)}>Download this image instead</button></details>}
    {error&&<p role="alert">{error}</p>}
  </div>;
}

function PreviewDownloads({project,pages,disabled,onClose,onDownload}) {
  const {dispatch}=useStore(),ref=React.useRef(null),[format,setFormat]=React.useState('png');
  React.useEffect(()=>{ref.current.showModal();},[]);
  return <dialog ref={ref} className="preview-download-dialog" aria-labelledby="preview-download-title" onCancel={e=>{e.preventDefault();if(!disabled)onClose();}}>
    <header><h2 id="preview-download-title">Other downloads</h2><button aria-label="Close downloads" disabled={disabled} onClick={onClose}>×</button></header>
    <p>{pages.length} selected slide{pages.length===1?'':'s'}</p>
    <label>Format<select aria-label="Download format" value={format} disabled={disabled} onChange={e=>setFormat(e.target.value)}><option value="png">PNG images</option><option value="jpg">JPEG images</option><option value="pdf">PDF · print / save</option><option value="svg">SVG files</option></select></label>
    {pages.length>1&&['png','jpg'].includes(format)&&<p className="simple-muted">Images download together in a ZIP, in slide order.</p>}
    <button className="simple-action" disabled={disabled||!pages.length} onClick={()=>onDownload(format,pages)}>{disabled?'Preparing files…':'Download'}</button>
    <details><summary>Text & editable backup</summary><button className="sc-link" disabled={disabled} onClick={()=>exportProjectFile(project)}>Save editable backup</button><label>All slide text<textarea readOnly value={canvasSlideText(project.canvases)} onFocus={e=>e.target.select()}/></label>{Object.entries(project.socialCopies||{}).map(([key,words])=><label key={key}>{key==='facebook-post'?'Facebook post':'TikTok hook & script'}<textarea value={words} onChange={e=>dispatch({type:'update-project',id:project.id,patch:{socialCopies:{...project.socialCopies,[key]:e.target.value}}})} onFocus={e=>e.target.select()}/></label>)}</details>
  </dialog>;
}

function ProjectPreview({project,canvas,index,caption,go,onEdit,onDownload,busy,error,copyForPosting,copyNotice,copyFallback,onCloseCopy,fallbackRef}) {
  const {dispatch}=useStore(),[scope,setScope]=React.useState('all'),[chosen,setChosen]=React.useState([]),[downloads,setDownloads]=React.useState(false),[editing,setEditing]=React.useState(false),[captionDraft,setCaptionDraft]=React.useState('');
  const touch=React.useRef(null);
  const startSwipe=event=>{
    const finger=event.touches.length===1 ? event.touches[0] : null;
    touch.current=finger && {id:finger.identifier,x:finger.clientX,y:finger.clientY};
  };
  const endSwipe=event=>{
    const start=touch.current;
    touch.current=null;
    if(!start || event.touches.length) return;
    const finger=Array.from(event.changedTouches).find(item=>item.identifier===start.id);
    if(!finger) return;
    const dx=finger.clientX-start.x;
    const dy=finger.clientY-start.y;
    if(Math.abs(dx)>45 && Math.abs(dx)>Math.abs(dy)*1.4) go(index+(dx<0?1:-1));
  };
  // Swiping through previews should only invalidate a single-slide export.
  const currentPage=scope==='current'?canvas:null;
  const pages=React.useMemo(()=>scope==='all'?project.canvases:scope==='current'?[currentPage]:project.canvases.filter(c=>chosen.includes(c.id)),[scope,project.canvases,currentPage,chosen]);
  const name=(project.name||'design').replace(/[^\w-]/g,'_');
  const markSaved=()=>{if(pages.length===project.canvases.length&&!project.finished)dispatch({type:'update-project',id:project.id,patch:{finished:true,finishedAt:now()}});};
  return <main className="simple-content compact-preview"><section className="final-review" aria-label="Preview and download">
    <div className="preview-image" onTouchStart={startSwipe} onTouchEnd={endSwipe}
      onTouchCancel={()=>{touch.current=null;}}><MiniPreview canvas={canvas} maxW={Math.min(400,window.innerWidth-48)} maxH={Math.min(480,window.innerHeight*.43)}/></div>
    <div className="preview-inline preview-navigation"><button aria-label="Previous preview slide" disabled={!index} onClick={()=>go(index-1)}>←</button><span>Slide {index+1} / {project.canvases.length}</span><button aria-label="Next preview slide" disabled={index===project.canvases.length-1} onClick={()=>go(index+1)}>→</button><span className="preview-divider"/><button className="sc-link" onClick={onEdit}>Edit slide</button></div>
    <div className="preview-scope" role="group" aria-label="Slides to save">{[['all','All slides'],['current','This slide'],['custom','Custom']].map(([id,label])=><button key={id} aria-pressed={scope===id} disabled={busy} onClick={()=>{if(id==='custom'&&scope!=='custom'&&!chosen.length)setChosen([canvas.id]);setScope(id);}}>{label}</button>)}</div>
    {scope==='custom'&&<fieldset className="preview-custom"><legend>Choose slides</legend>{project.canvases.map((c,i)=><label key={c.id}><input type="checkbox" checked={chosen.includes(c.id)} disabled={busy} onChange={e=>setChosen(e.target.checked?[...chosen,c.id]:chosen.filter(id=>id!==c.id))}/>Slide {i+1}</label>)}{!pages.length&&<p role="status">Select at least one slide to save.</p>}</fieldset>}
    <div className="preview-inline preview-caption-actions"><button className="simple-action simple-secondary" disabled={!caption?.trim()} onClick={()=>copyForPosting('caption')}>Copy caption</button><button className="sc-link" onClick={()=>{setCaptionDraft(caption||'');setEditing(true);}}>Edit caption</button></div>
    {!caption?.trim()&&!editing&&<small>No caption yet. Choose Edit caption to add one.</small>}
    {editing&&<div className="preview-caption-editor"><label>Caption<textarea aria-label="Edit caption" value={captionDraft} onChange={e=>setCaptionDraft(e.target.value)}/></label><div className="preview-inline"><button className="simple-action" onClick={()=>{dispatch({type:'update-project',id:project.id,patch:{caption:captionDraft,captionDetached:true}});setEditing(false);}}>Save caption</button><button className="sc-link" onClick={()=>setEditing(false)}>Cancel</button></div></div>}
    {copyNotice&&<p role="status" aria-live="polite">{copyNotice}</p>}
    {copyFallback&&<div className="preview-caption-editor"><label>{copyFallback.label}<textarea ref={fallbackRef} aria-label={`${copyFallback.label} to copy`} readOnly value={copyFallback.words} onFocus={e=>e.target.select()}/></label><button onClick={()=>{fallbackRef.current?.focus();fallbackRef.current?.select();}}>Select all</button><button onClick={onCloseCopy}>Close copy text</button></div>}
    <div className="preview-save-actions"><PreviewPhotos key={JSON.stringify([name,pages.map(p=>p.id)])} pages={pages} name={name} disabled={busy} onSaved={markSaved}/><button className="simple-action simple-secondary" disabled={busy||!pages.length} onClick={()=>setDownloads(true)}>Other downloads</button></div>
    {error&&<p role="alert">{error}</p>}
    {downloads&&<PreviewDownloads project={project} pages={pages} disabled={busy} onClose={()=>setDownloads(false)} onDownload={onDownload}/>}
  </section></main>;
}

function FinalProjectWorkspace({isMobile}){
  const {state,dispatch,retrySave}=useStore();const project=activeProject(state);
  const [step,setStep]=React.useState('design'),[busy,setBusy]=React.useState(false),[error,setError]=React.useState('');
  const [copyFallback,setCopyFallback]=React.useState(null),[copyNotice,setCopyNotice]=React.useState('');
  const fallbackRef=React.useRef(null);
  const [resizeOpen,setResizeOpen]=React.useState(false);
  const openResize=()=>setResizeOpen(true);
  const [bulkOpen,setBulkOpen]=React.useState(false);
  const openBulkCreate=()=>setBulkOpen(true);
  const [dismissedCheck,setDismissedCheck]=React.useState('');
  const copyForPosting=async(kind)=>{
    const words=kind==='caption'?postCaption:kind==='slides'?canvasSlideText(project.canvases):project.socialCopies?.[kind];
    const label=kind==='caption'?'Caption':kind==='slides'?'All slide text':kind==='facebook-post'?'Facebook post':'TikTok hook & script';
    setCopyNotice('');setCopyFallback(null);
    if(!words?.trim()){setCopyNotice(kind==='caption'?'This design has no saved caption.':'There is no slide text to copy.');return;}
    let timer;
    try{
      await Promise.race([navigator.clipboard.writeText(words),new Promise((_,reject)=>{timer=setTimeout(()=>reject(new Error('Clipboard unavailable')),2000);})]);
      setCopyNotice(`${label} copied.`);
    }catch{
      setCopyFallback({label,words});setCopyNotice('Your browser could not copy automatically. Select all below, then use Copy.');
    }finally{clearTimeout(timer);}
  };
  React.useEffect(()=>{dispatch({type:'set-tool',tool:null});},[project.id]);
  const index=Math.max(0,project.canvases.findIndex(c=>c.id===project.activeCanvasId));
  const canvas=project.canvases[index];
  const slideActions=<div aria-label="Slide actions" style={{display:'flex',gap:8,padding:isMobile?'0 12px':'6px 12px',alignItems:'center',flexWrap:'wrap',background:'#fff',fontSize:isMobile?13:undefined}}><span>Slide {index+1} / {project.canvases.length}</span><details style={{position:'relative'}}><summary style={{cursor:'pointer',padding:isMobile?'6px 8px':8}}>Slide actions</summary><div style={{position:'absolute',right:0,top:'100%',zIndex:100,background:'white',padding:12,boxShadow:'0 4px 20px #0003',minWidth:190,display:'grid',gap:8}}><button onClick={()=>dispatch({type:'duplicate-canvas',id:canvas.id})}>Duplicate slide</button><button onClick={event=>{event.currentTarget.closest('details')?.removeAttribute('open');dispatch({type:'open-copy-slide-style',id:canvas.id});}}>Copy style</button><button disabled={index===0} onClick={()=>dispatch({type:'reorder-canvas',from:index,to:index-1})}>Move slide earlier</button><button disabled={index===project.canvases.length-1} onClick={()=>dispatch({type:'reorder-canvas',from:index,to:index+1})}>Move slide later</button><button disabled={project.canvases.length===1} onClick={()=>{if(confirm('Delete this slide? You can restore it with Undo.'))dispatch({type:'delete-canvas',id:canvas.id});}}>Delete slide</button>{project.canvases.length===1&&<small>Keep one slide, or delete the whole design in My Work.</small>}</div></details></div>;
  const contentEntry=(state.calendar||[]).find(e=>e.id===project.contentEntryId);
  const postCaption=project.captionDetached?project.caption:contentEntry?(contentEntry.caption||''):project.caption;
  const crowded=project.canvases.flatMap((c,i)=>c.elements.some(e=>e.type==='text'&&!e.hidden&&(e.y+textLayout(e).height>c.h||e.x+e.w>c.w||e.x<0||e.y<0||e.fontSize<24))?[i+1]:[]);
  const go=i=>dispatch({type:'set-active-canvas',id:project.canvases[Math.max(0,Math.min(project.canvases.length-1,i))].id});
  const download=async(format,pages=project.canvases)=>{setBusy(true);setError('');try{await exportCanvases(pages,format,project.name.replace(/[^\w-]/g,'_'));if(format!=='pdf'&&pages.length===project.canvases.length&&!project.finished)dispatch({type:'update-project',id:project.id,patch:{finished:true,finishedAt:now()}});}catch(e){setError(e.message||'Download failed');}finally{setBusy(false);}};
  const destination = canvasBackDestination(state.view, project);
  const exit = () => {
    dispatch({type:'close-project'});
    if(destination.view==='repurpose')returnToRepurposeFromCanvas(dispatch,project);
    if(destination.view==='ready-content')showLibraryPost(dispatch,project.contentEntryId);
  };
  const nav=<nav className="simple-nav final-progress" aria-label="Carousel workflow"><button onClick={exit}>← {destination.label}</button><button aria-current={step==='design'} onClick={()=>setStep('design')}>Design</button><button aria-current={step==='source'} onClick={()=>setStep('source')}>Source text</button><button aria-current={step==='preview'} onClick={()=>setStep('preview')}>Preview & Download</button></nav>;
  return <CanvasPasteProvider enabled={step==='design'}><div className="simple-workspace"><SimpleStudioStyles/><style>{`.final-progress{justify-content:flex-start!important;padding:6px!important;gap:2px!important}.final-progress button{padding:10px 8px!important;font-size:13px!important}.final-review{display:flex;flex-direction:column;align-items:center;gap:16px}.final-review button{min-height:44px}.final-review .preview-buttons{display:flex;align-items:center;gap:20px}.final-review .preview-image{max-width:100%;overflow:hidden;touch-action:pan-y pinch-zoom}@media(max-width:639px){.studio-section-header.preview-header .studio-section-icon{display:none}}`}</style>
    {state.copyStyleSource?.projectId===project.id&&<CopySlideStyleDialog key={state.copyStyleSource.canvasId} project={project} sourceId={state.copyStyleSource.canvasId} onClose={()=>dispatch({type:'close-copy-slide-style'})}/>}
    {bulkOpen && <BulkCreateDialog project={project} onClose={()=>setBulkOpen(false)} onCreate={copies=>{
      dispatch({type:'create-projects',projects:copies});
      setBulkOpen(false);
      setStep('design');
    }}/>}
    {resizeOpen && <ResizeCopyDialog project={project} onClose={()=>setResizeOpen(false)} onCreate={copy=>{
      dispatch({type:'create-project',project:copy});
      setResizeOpen(false);
      setStep('design');
    }}/>}
    <style>{`.posting-tools{width:100%;max-width:680px;box-sizing:border-box;display:flex;flex-direction:column;gap:12px}.posting-copy-buttons{display:flex;gap:10px;flex-wrap:wrap}.posting-copy-buttons button{flex:1 1 220px}.posting-tools textarea{display:block;width:100%;box-sizing:border-box;min-height:180px;font:16px/1.6 Montserrat,sans-serif}`}</style>
    {crowded.length>0&&dismissedCheck!==crowded.join(',')&&(isMobile
      ?<div role="status" style={{display:'flex',alignItems:'center',gap:6,padding:'2px 4px 2px 12px',background:'#fff3d6',fontSize:12}}><button style={{flex:1,textAlign:'left',padding:'8px 0',background:'transparent',color:'inherit',fontSize:12}} onClick={()=>go(crowded[0]-1)}>⚠ Check slide{crowded.length>1?'s':''} {crowded.join(', ')}, text is tiny or off the page. Tap to open.</button><button aria-label="Dismiss this notice" style={{width:40,height:36,background:'transparent',fontSize:16,color:'inherit'}} onClick={()=>setDismissedCheck(crowded.join(','))}>✕</button></div>
      :<div role="status" style={{padding:'6px 12px',background:'#fff3d6',fontSize:12}}>Check slides {crowded.join(', ')}: some text is very small or extends outside the page. Resize it or use Fit text.</div>)}
    {project.aiError&&<p role="alert" style={{margin:0,padding:'8px 12px',background:'#fff3d6',fontSize:13}}>{project.aiError}</p>}
    {step==='design'&&!isMobile&&slideActions}
    {step==='design'?<div className="simple-design">{isMobile?<MobileEditor onExit={exit} exitLabel={destination.label} onBulkCreate={openBulkCreate} onResize={openResize} onSource={()=>setStep('source')} onPreview={()=>setStep('preview')}/>:<EditorScreen onBack={exit} backLabel={destination.label} onBulkCreate={openBulkCreate} onResize={openResize} progressNav={nav}/>}</div>:step==='source'?<>{nav}<main className="simple-content"><ProjectSourceEditor project={project} caption={postCaption}/></main></>:<><StudioSectionHeader title="Preview & Download" icon="eye" onBack={()=>setStep('design')} backLabel="Back to design" backText={isMobile ? "Design" : undefined} className="preview-header" actions={<SaveIndicator/>}/><ProjectPreview key={project.id} project={project} canvas={canvas} index={index} caption={postCaption} go={go} onEdit={()=>setStep('design')} onDownload={download} busy={busy} error={error} copyForPosting={copyForPosting} copyNotice={copyNotice} copyFallback={copyFallback} onCloseCopy={()=>{setCopyFallback(null);setCopyNotice('');}} fallbackRef={fallbackRef}/></>}
  </div></CanvasPasteProvider>;
}
Object.assign(window,{FinalProjectWorkspace});

