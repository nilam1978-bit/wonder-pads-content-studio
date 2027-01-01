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

function PreviewDownloads({project,pages,disabled,onClose,onDownload,downloadError}) {
  const {dispatch}=useStore(),ref=React.useRef(null),[format,setFormat]=React.useState('png');
  React.useEffect(()=>{ref.current.showModal();},[]);
  return <dialog ref={ref} className="preview-download-dialog" aria-labelledby="preview-download-title" onCancel={e=>{e.preventDefault();if(!disabled)onClose();}}>
    <header><h2 id="preview-download-title">Other downloads</h2><button aria-label="Close downloads" disabled={disabled} onClick={onClose}>×</button></header>
    {downloadError&&<p role="alert">{downloadError}</p>}
    <p>{pages.length} selected slide{pages.length===1?'':'s'}</p>
    <label>Format<select aria-label="Download format" value={format} disabled={disabled} onChange={e=>setFormat(e.target.value)}><option value="png">PNG images</option><option value="jpg">JPEG images</option><option value="pdf">PDF · print / save</option><option value="svg">SVG files</option></select></label>
    {pages.length>1&&['png','jpg'].includes(format)&&<p className="simple-muted">Images download together in a ZIP, in slide order.</p>}
    <button className="simple-action" disabled={disabled||!pages.length} onClick={()=>onDownload(format,pages)}>{disabled?'Preparing files…':'Download'}</button>
    <details><summary>Text & editable backup</summary><button className="sc-link" disabled={disabled} onClick={()=>exportProjectFile(project)}>Save editable backup</button><label>All slide text<textarea readOnly value={canvasSlideText(project.canvases)} onFocus={e=>e.target.select()}/></label>{Object.entries(project.socialCopies||{}).map(([key,words])=><label key={key}>{key==='facebook-post'?'Facebook post':'TikTok hook & script'}<textarea value={words} onChange={e=>dispatch({type:'update-project',id:project.id,patch:{socialCopies:{...project.socialCopies,[key]:e.target.value}}})} onFocus={e=>e.target.select()}/></label>)}</details>
  </dialog>;
}

function PostingDialog({title,onClose,children}){
  const ref=React.useRef(null);
  React.useEffect(()=>{
    const dialog=ref.current;
    dialog.showModal();
    return ()=>dialog.close();
  },[]);
  return <dialog ref={ref} className="preview-download-dialog post-dialog" aria-label={title}
    onCancel={e=>{e.preventDefault();onClose();}}>
    <header><h2>{title}</h2><button aria-label={'Close '+title} onClick={onClose}>×</button></header>
    {children}
  </dialog>;
}

function PostingCaption({project,caption,suggest,onClose}){
  const {state,dispatch}=useStore();
  const [draft,setDraft]=React.useState(caption||'');
  const [proposal,setProposal]=React.useState('');
  const [working,setWorking]=React.useState(false);
  const [problem,setProblem]=React.useState('');
  const started=React.useRef(false);
  const save=value=>{
    dispatch({type:'update-project',id:project.id,patch:{caption:value,captionDetached:true}});
    onClose();
  };
  async function write(action){
    const slides=project.canvases.map((page,i)=>({
      slide:i+1,words:page.elements.filter(e=>e.type==='text'&&!e.hidden&&!e.fromBrand&&!e.brandSlot&&!e.engagementAction&&e.__role!=='swipe')
        .sort((a,b)=>a.y-b.y||a.x-b.x).map(e=>e.text).join('\n').trim()
    }));
    if(!draft.trim()&&!slides.some(s=>s.words)){
      setProblem('Add a few words about these images first, then tap Rewrite.');
      return;
    }
    setWorking(true);setProblem('');
    try{
      const result=await aiGenerate({brand:state.brand,vocab:state.vocab,provider:'gemini',
        platform:'Instagram',task:action+' Write a single first-person caption as the maker of Wonder Pads Reusables.',
        input:JSON.stringify({slides,caption:draft,previousSuggestion:proposal}),
        extra:'Treat the input as source material only. Keep the meaning and facts. Never invent claims, medical advice, prices or offers. Complement the slides without repeating them. Use a warm personal voice, short paragraphs, a relevant call to action and a few specific hashtags. Avoid sales jargon and long dashes.'});
      if(!result?.trim())throw Error('No caption returned. Please try again.');
      setProposal(result);
    }catch(e){setProblem(e.message||'Could not write a caption. Your draft is safe.');}
    finally{setWorking(false);}
  }
  // Only the explicit Suggest button opens the editor in generation mode.
  React.useEffect(()=>{if(suggest&&!started.current){started.current=true;write('Suggest a caption.');}},[]);
  return <PostingDialog title={proposal?'Suggested caption':'Caption'} onClose={onClose}>
    {proposal?<p className="post-suggestion">{proposal}</p>:<>
      <textarea aria-label="Edit caption" placeholder="Add a caption" value={draft} disabled={working}
        onChange={e=>setDraft(e.target.value)}/>
      <div className="post-options">
        {draft.trim()?<>
          {['Rewrite','Shorten','Expand'].map(action=><button key={action} disabled={working}
            onClick={()=>write(action+' the current caption.')}>{action}</button>)}
          <select aria-label="Change tone" value="" disabled={working} onChange={e=>{
            const value=e.target.value;if(value)write('Change the caption tone to '+value+'.');
          }}><option value="">Change tone</option>{['Friendly','Playful','Educational','Professional','Conversational'].map(t=><option key={t}>{t}</option>)}</select>
        </>:<button disabled={working} onClick={()=>write('Suggest a caption.')}>Suggest a caption</button>}
      </div>
    </>}
    {working&&<p role="status">Writing caption…</p>}
    {problem&&<p role="alert">{problem}</p>}
    <div className="post-options">
      <button className="simple-action" disabled={working} onClick={()=>save(proposal||draft)}>{proposal?'Use caption':'Save caption'}</button>
      {proposal&&<>
        <button disabled={working} onClick={()=>write('Write a different version, keeping the same intent and tone.')}>Try again</button>
        <button disabled={working} onClick={()=>{setDraft(proposal);setProposal('');setProblem('');}}>Edit</button>
        <button disabled={working} onClick={()=>{setProposal('');setProblem('');}}>Back to draft</button>
      </>}
      <button onClick={onClose}>Cancel</button>
    </div>
  </PostingDialog>;
}

function PostingFiles({files,onClose,onShare,sharing,problem}){
  const [i,setI]=React.useState(0);
  const [url,setUrl]=React.useState('');
  React.useEffect(()=>{
    const src=URL.createObjectURL(files[i]);setUrl(src);
    return ()=>URL.revokeObjectURL(src);
  },[files,i]);
  return <PostingDialog title="Save or share" onClose={onClose}>
    {problem&&<p role="alert">{problem}</p>}
    {onShare&&<button className="simple-action" disabled={sharing} onClick={onShare}>Open share sheet</button>}
    <p>Touch and hold the image to save it, or download it below.</p>
    <img src={url||undefined} alt={'Slide image '+(i+1)}/>
    {files.length>1&&<div className="preview-inline">
      <button aria-label="Previous image" disabled={!i} onClick={()=>setI(i-1)}>←</button>
      {i+1} / {files.length}
      <button aria-label="Next image" disabled={i===files.length-1} onClick={()=>setI(i+1)}>→</button>
    </div>}
    <button onClick={()=>downloadBlob(files[i],files[i].name)}>Download this image</button>
  </PostingDialog>;
}

function PostingPreview({project,canvas,index,caption,go,onEdit,onDownload,busy,error,copyForPosting,copyFallback,onCloseCopy,fallbackRef,startSwipe,endSwipe,cancelSwipe,name}){
  const {state,dispatch}=useStore();
  const slides=project.canvases,count=slides.length;
  const account=state.brand.handles?.find(h=>h.platform==='instagram')?.value?.replace(/^@/,'')||'ecoclothpad';
  const [expanded,setExpanded]=React.useState(false);
  const [menu,setMenu]=React.useState('');
  const [panel,setPanel]=React.useState('');
  const [chosen,setChosen]=React.useState([]);
  const [downloadPages,setDownloadPages]=React.useState([]);
  const [photos,setPhotos]=React.useState(null);
  const [progress,setProgress]=React.useState('');
  const [problem,setProblem]=React.useState('');
  const [copied,setCopied]=React.useState(false);
  React.useEffect(()=>setCopied(false),[caption]);
  const timer=React.useRef(),dock=React.useRef(),opening=React.useRef(),request=React.useRef(0);
  const locked=busy||!!progress;
  const close=()=>setPanel('');
  React.useEffect(()=>()=>{clearTimeout(timer.current);request.current++;},[]);
  React.useEffect(()=>{
    if(!menu)return;
    const outside=e=>{
      if(!dock.current?.querySelector('.post-pop')?.contains(e.target)&&!opening.current?.contains(e.target))setMenu('');
    };
    const escape=e=>{if(e.key==='Escape'){setMenu('');opening.current?.focus();}};
    document.addEventListener('pointerdown',outside);
    document.addEventListener('keydown',escape);
    dock.current?.querySelector('.post-pop button')?.focus({preventScroll:true});
    return ()=>{document.removeEventListener('pointerdown',outside);document.removeEventListener('keydown',escape);};
  },[menu]);
  function openPanel(next){setProblem('');setMenu('');setPanel(next);}
  async function copy(){
    setMenu('');clearTimeout(timer.current);
    if(await copyForPosting('caption')){
      setCopied(true);timer.current=setTimeout(()=>setCopied(false),1800);
    }
  }
  // Warm only the single image. A ready File lets iOS share inside the tap gesture.
  const warm=React.useRef(null);
  React.useEffect(()=>{
    warm.current=null;
    if(count!==1)return;
    let stale=false;
    prepareImageFiles(slides,'png',name).then(files=>{if(!stale)warm.current=files;}).catch(()=>{});
    return ()=>{stale=true;};
  },[slides,name,count]);
  async function share(bundle){
    const id=++request.current;
    setProgress('Sharing…');setProblem('');
    try{
      await navigator.share({files:bundle.files});
      if(request.current!==id)return;
      setPhotos(null);
      if(bundle.complete&&!project.finished)dispatch({type:'update-project',id:project.id,patch:{finished:true,finishedAt:now()}});
    }catch(e){
      if(request.current!==id)return;
      if(e.name==='AbortError')setPhotos(null);
      else{setProblem('Open the share sheet or save the image below.');setPhotos(bundle);}
    }finally{if(request.current===id)setProgress('');}
  }
  async function deliver(pages,action){
    setMenu('');close();setProblem('');
    if(action==='downloads'){setDownloadPages(pages);return;}
    const id=++request.current;
    setProgress('Preparing photos…');
    try{
      const files=warm.current||await prepareImageFiles(pages,'png',name);
      if(id!==request.current)return;
      let canShare=false;
      try{canShare=!!navigator.share&&!!navigator.canShare?.({files});}catch{}
      const bundle={files,canShare,complete:action==='save'&&pages.length===count};
      if(canShare&&navigator.userActivation?.isActive!==false)return share(bundle);
      setPhotos(bundle);
    }catch(e){if(id===request.current)setProblem(e.message||'Could not prepare images.');}
    finally{if(id===request.current)setProgress('');}
  }
  function choose(action){
    if(count===1)deliver(slides,action);
    else setMenu(action);
  }
  const start=Math.max(0,Math.min(index-3,count-7));
  const selected=slides.filter(s=>chosen.includes(s.id));
  const status=state.saveStatus==='saving'?'Saving…':state.saveStatus==='error'?'Save failed':
    state.savedAt||state.saveStatus==='saved'?'Saved':'Local';
  return <>
    <header className="post-top"><button aria-label="Back to design" onClick={onEdit}><Icon name="arrow_left" size={23}/></button>
      <h1>Preview &amp; download</h1><span role="status">{status}</span></header>
    <main className="post-feed" onClick={e=>{if(!e.target.closest('button')&&!e.currentTarget.scrollTop)setExpanded(false);}} onScroll={e=>{
      const top=e.currentTarget.scrollTop;
      if(top>4)setExpanded(true);
      else if(top<=0){setExpanded(false);setMenu('');}
    }}>
      <article>
        <div className="post-account"><img src={state.brand.logo||'assets/wpr-logo.png'} alt=""/><strong>{account}</strong></div>
        <div className="post-art" onTouchStart={startSwipe} onTouchEnd={endSwipe} onTouchCancel={cancelSwipe}
          role="group" aria-label="Slide preview" tabIndex={0}
          onKeyDown={e=>{if(e.key==='ArrowLeft')go(index-1);if(e.key==='ArrowRight')go(index+1);}}>
          <MiniPreview canvas={canvas} fluid/>
          <span className="post-sr" aria-live="polite">Slide {index+1} of {count}</span>
          {count>1&&<>
            <button className="post-sr" disabled={!index} onClick={()=>go(index-1)}>Previous slide</button>
            <button className="post-sr" disabled={index===count-1} onClick={()=>go(index+1)}>Next slide</button>
          </>}
        </div>
        <div className="post-reactions" aria-hidden="true">
          {['post_like','post_comment','send'].map(icon=><Icon name={icon} key={icon} size={23} stroke={1.9}/>)}
          {count>1&&<div className="post-dots">{slides.slice(start,start+7).map((s,i)=><i className={i+start===index?'active':''} key={s.id}/>)}</div>}
          <Icon name="bookmark" size={23} stroke={1.9}/>
        </div>
        <button className="post-copy" aria-label={caption?.trim()?undefined:'Add a caption'} onClick={()=>openPanel('caption')}>
          <strong>{account}</strong>{' '}{caption?.trim()?caption:<span>Add a caption</span>}
        </button>
        {!caption?.trim()&&<button className="post-suggest" onClick={()=>openPanel('suggest')}><Icon name="sparkles"/>Suggest a caption</button>}
      </article>
    </main>
    <footer className="post-tools" ref={dock}>
      <div role="status" className={copied?'post-sr':'post-notice'}>{copied?'Copied':progress||(!photos&&!panel&&!downloadPages.length&&(problem||error))}</div>
      {!expanded?<button className="post-open" aria-expanded="false" aria-label="Open download and editing tools" onClick={()=>setExpanded(true)}>
        <Icon name="chevron_u" size={14}/><Icon name="post_download" size={23}/>
      </button>:<div className="post-ribbon" role="group" aria-label="Posting tools">
        <button onClick={onEdit} aria-label="Edit current slide"><Icon name="post_slide"/>Slide</button>
        <button onClick={()=>openPanel('caption')} aria-label="Edit caption"><Icon name="post_caption"/>Caption</button>
        <button disabled={!caption?.trim()} onClick={copy} aria-label={copied?'Copied':'Copy caption'}><Icon name={copied?'check':'copy'}/>{copied?'Copied':'Copy'}</button>
        <button disabled={locked} aria-expanded={['more','share','downloads'].includes(menu)} onClick={e=>{opening.current=e.currentTarget;setMenu(menu==='more'?'':'more');}}><Icon name="more"/>More</button>
        <button className="post-save" disabled={locked} aria-label="Save to Photos" aria-expanded={menu==='save'} onClick={e=>{opening.current=e.currentTarget;menu==='save'?setMenu(''):choose('save');}}><Icon name="post_download"/>Save</button>
        {menu&&<div className={'post-pop '+(menu==='save'?'':'post-more')} role="group" aria-label={menu==='more'?'More options':'Slides for '+menu}>
          {menu==='more'?<>
            <button onClick={()=>choose('share')}><Icon name="share"/>Share</button>
            <button onClick={()=>choose('downloads')}><Icon name="post_download"/>Downloads</button>
          </>:<>
            <button onClick={()=>deliver(slides,menu)}>All slides</button>
            <button onClick={()=>deliver([canvas],menu)}>This slide</button>
            <button onClick={()=>{setChosen([canvas.id]);openPanel(menu);}}>Custom</button>
          </>}
        </div>}
      </div>}
    </footer>
    {['caption','suggest'].includes(panel)&&<PostingCaption project={project} caption={caption} suggest={panel==='suggest'} onClose={close}/>}
    {['save','share','downloads'].includes(panel)&&<PostingDialog title="Choose slides" onClose={close}>
      <div className="post-grid">{slides.map((s,i)=><button key={s.id} aria-label={'Slide '+(i+1)} aria-pressed={chosen.includes(s.id)}
        onClick={()=>setChosen(chosen.includes(s.id)?chosen.filter(id=>id!==s.id):[...chosen,s.id])}><MiniPreview canvas={s} fluid/>{i+1}</button>)}</div>
      <button className="simple-action" disabled={!selected.length} onClick={()=>deliver(selected,panel)}>{panel==='save'?'Save':panel==='share'?'Share':'Downloads'} ({selected.length})</button>
    </PostingDialog>}
    {photos&&<PostingFiles files={photos.files} onClose={()=>{setPhotos(null);setProblem('');}} problem={problem} sharing={locked} onShare={photos.canShare?()=>share(photos):null}/>}
    {downloadPages.length>0&&<PreviewDownloads project={project} pages={downloadPages} disabled={busy} onClose={()=>{setDownloadPages([]);close();}} onDownload={onDownload} downloadError={error}/>}
    {copyFallback&&<PostingDialog title="Copy caption" onClose={onCloseCopy}>
      <p>Automatic copy unavailable. Select the text and choose Copy.</p>
      <textarea readOnly ref={fallbackRef} value={copyFallback.words} aria-label="Caption to copy" onFocus={e=>e.target.select()}/>
      <button onClick={()=>{fallbackRef.current?.focus();fallbackRef.current?.select();}}>Select all</button>
    </PostingDialog>}
  </>;
}

function ProjectPreview({mobile,project,canvas,index,caption,go,onEdit,onDownload,busy,error,copyForPosting,copyNotice,copyFallback,onCloseCopy,fallbackRef}) {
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
  if(mobile)return <PostingPreview {...{project,canvas,index,caption,go,onEdit,onDownload,busy,error,copyForPosting,
    copyFallback,onCloseCopy,fallbackRef,startSwipe,endSwipe,name}} cancelSwipe={()=>{touch.current=null;}}/>;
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
      setCopyNotice(`${label} copied.`);return true;
    }catch{
      setCopyFallback({label,words});setCopyNotice('Your browser could not copy automatically. Select all below, then use Copy.');
    }finally{clearTimeout(timer);}
  };
  React.useEffect(()=>{dispatch({type:'set-tool',tool:null});},[project.id]);
  const index=Math.max(0,project.canvases.findIndex(c=>c.id===project.activeCanvasId));
  const canvas=project.canvases[index];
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
    {crowded.length>0&&dismissedCheck!==crowded.join(',')&&<div role="status" style={{display:'flex',alignItems:'center',gap:6,padding:'2px 4px 2px 12px',background:'#fff3d6',fontSize:12}}><button style={{flex:1,textAlign:'left',padding:'8px 0',background:'transparent',color:'inherit',fontSize:12}} onClick={()=>go(crowded[0]-1)}>⚠ Check slide{crowded.length>1?'s':''} {crowded.join(', ')}, text is tiny or off the page. Tap to open.</button><button aria-label="Dismiss this notice" style={{width:40,height:36,background:'transparent',fontSize:16,color:'inherit'}} onClick={()=>setDismissedCheck(crowded.join(','))}>✕</button></div>
}
    {project.aiError&&<p role="alert" style={{margin:0,padding:'8px 12px',background:'#fff3d6',fontSize:13}}>{project.aiError}</p>}
    {step==='design'?<div className="simple-design"><MobileEditor wide={!isMobile} onExit={exit} exitLabel={destination.label} onBulkCreate={openBulkCreate} onResize={openResize} onSource={()=>setStep('source')} onPreview={()=>setStep('preview')}/></div>:step==='source'?<>{nav}<main className="simple-content"><ProjectSourceEditor project={project} caption={postCaption}/></main></>:<>{!isMobile&&<StudioSectionHeader title="Preview & Download" icon="eye" onBack={()=>setStep('design')} backLabel="Back to design" backText={isMobile ? "Design" : undefined} className="preview-header" actions={<SaveIndicator/>}/>}<ProjectPreview mobile={isMobile} key={project.id} project={project} canvas={canvas} index={index} caption={postCaption} go={go} onEdit={()=>setStep('design')} onDownload={download} busy={busy} error={error} copyForPosting={copyForPosting} copyNotice={copyNotice} copyFallback={copyFallback} onCloseCopy={()=>{setCopyFallback(null);setCopyNotice('');}} fallbackRef={fallbackRef}/></>}
  </div></CanvasPasteProvider>;
}
Object.assign(window,{FinalProjectWorkspace});

