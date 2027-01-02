// Mobile editor screen — canvas fills viewport, tools open as bottom sheets,
// selection triggers a compact properties bar at the bottom.

const { useState: meS, useEffect: meE, useRef: meR, useMemo: meM } = React;

const { useState: mbS, useEffect: mbE, useRef: mbR, useMemo: mbM, useCallback: mbCB } = React;

// ==================== BOTTOM SHEET PRIMITIVE ====================
function BottomSheet({ open, onClose, title, height = '70vh', scrollKey, children, actionRight, backdropClass = '' }) {
  const sheetRef = mbR(null);
  const drag = mbR(null);
  const [dragY, setDragY] = mbS(0);
  const [dragging, setDragging] = mbS(false);

  const closeRef=mbR(onClose);
  closeRef.current=onClose;
  const bodyRef=mbR(null),savedScroll=mbR(null);
  React.useLayoutEffect(()=>{
    if(!open||!scrollKey)return;
    // The layer list owns its own drag scrolling. Other sheets scroll the body.
    const node=bodyRef.current?.querySelector('.mobile-layer-list')||bodyRef.current;
    if(!node)return;
    if(savedScroll.current?.key===scrollKey)node.scrollTop=savedScroll.current.top;
    const remember=()=>{savedScroll.current={key:scrollKey,top:node.scrollTop};};
    node.addEventListener('scroll',remember,{passive:true});
    return ()=>node.removeEventListener('scroll',remember);
  },[open,scrollKey]);

  mbE(() => {
    if (!open) return;
    const onKey = e => {if(e.key==='Escape'&&!e.defaultPrevented&&!document.querySelector('dialog[open]'))closeRef.current();};
    window.addEventListener('keydown',onKey);
    const previous=document.body.style.overflow;
    document.body.style.overflow='hidden';
    return ()=>{
      window.removeEventListener('keydown',onKey);
      document.body.style.overflow=previous;
    };
  },[open]);

  mbE(() => {
    if (open) return;
    drag.current = null;
    setDragY(0);
    setDragging(false);
  }, [open]);

  const onHandleDown = (event) => {
    if (event.button !== 0 || drag.current) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    drag.current = { pointerId: event.pointerId, startY: event.clientY };
    setDragging(true);
  };

  const onHandleMove = (event) => {
    if (drag.current?.pointerId !== event.pointerId) return;
    setDragY(Math.max(0, event.clientY - drag.current.startY));
  };

  const finishDrag = (event) => {
    if (drag.current?.pointerId !== event.pointerId) return;
    const distance = event.clientY - drag.current.startY;
    const height = sheetRef.current?.offsetHeight;
    drag.current = null;
    setDragging(false);
    setDragY(0);
    if (event.type === 'pointerup' && height && distance > height * 0.28) onClose();
  };

  if (!open) return null;

  return (
    <div className={'sheet-back ' + backdropClass} data-editor-sheet={scrollKey?title:undefined} onClick={onClose}>
      <div className="sheet safe-bottom" data-editor-panel={scrollKey?title:undefined} ref={sheetRef} data-dragging={dragging}
        onClick={e => e.stopPropagation()}
        style={{
          height,
          transform: dragY ? `translateY(${dragY}px)` : undefined,
        }}>
        <div className="sheet-handle"
          onPointerDown={onHandleDown}
          onPointerMove={onHandleMove}
          onPointerUp={finishDrag}
          onPointerCancel={finishDrag}
          onLostPointerCapture={finishDrag} />
        {(title || actionRight) && (
          <div style={{
            padding: scrollKey?'0 12px 4px':'4px 20px 12px',
            display: 'flex', alignItems: 'center', justifyContent: 'space-between',
            borderBottom: '1px solid var(--line)',
            flexShrink: 0,
          }}>
            <div style={{ fontFamily: 'DM Serif Display', fontSize: 20, fontWeight: 400 }}>
              {title}
            </div>
            <div style={{ display: 'flex', gap: 4, alignItems: 'center' }}>
              {actionRight}
              <button className="icon-btn" aria-label="Close" onClick={onClose}>
                <Icon name="x" size={18} />
              </button>
            </div>
          </div>
        )}
        <div className="scroll" ref={bodyRef} style={{flex:1,minHeight:0,overflowY:scrollKey&&title==='Layers'?'hidden':'auto',padding:scrollKey?'6px 10px':12}}>
          {children}
        </div>
      </div>
    </div>
  );
}

function SheetAction({ icon, label, onClick, danger }) {
  return (
    <button onClick={onClick} style={{
      display: 'flex', alignItems: 'center', gap: 14, padding: 14,
      borderRadius: 12, textAlign: 'left',
      color: danger ? 'var(--pink-600)' : 'var(--ink)',
      background: 'transparent',
      transition: 'background .12s',
    }}
    onTouchStart={e => e.currentTarget.style.background = 'var(--pink-50)'}
    onTouchEnd={e => e.currentTarget.style.background = 'transparent'}
    onMouseEnter={e => e.currentTarget.style.background = 'var(--pink-50)'}
    onMouseLeave={e => e.currentTarget.style.background = 'transparent'}
    >
      <Icon name={icon} size={18} style={{ color: danger ? 'var(--pink-500)' : 'var(--ink-2)' }} />
      <span style={{ fontSize: 14, fontWeight: 500 }}>{label}</span>
    </button>
  );
}

function MobileEditor({ wide=false, onExit, exitLabel, onPreview, onSource, onResize, onBulkCreate }) {
  const Workspace=wide?'div':React.Fragment;
  const phoneClipboard=React.useContext(CanvasPasteContext);
  const { state, dispatch } = useStore();
  const proj = activeProject(state);
  const canvas = activeCanvas(state);

  const [openSheet, setOpenSheet] = meS(null);
  const [fadeDraft,setFadeDraft]=meS(null);
  const [multiSelecting,setMultiSelecting]=meS(false);
  // The active tool opens above the ribbon without changing the canvas layout.
  const originalText=meR(null);
  const [finishing,setFinishing]=meS(false);
  const [tray, setTray] = meS(null);
  const [fitRequest,setFitRequest]=meS(0);
  // Edit words in the compact popover above the existing ribbon.
  const [wordDraft,setWordDraft]=meS(null),[wordPreview,setWordPreview]=meS(null);
  const canvasHost=meR(null);
  const editingId=null,setEditingId=()=>{},endEdit=()=>{};
  const beginEdit=id=>{
    const el=canvas.elements.find(e=>e.id===id);
    if(!el||el.locked||el.type!=='text')return;
    setFinishing(false);setTray(null);setOpenSheet(null);setWordDraft({id,canvasId:canvas.id});
  };
  const closeWords=()=>{document.activeElement?.blur?.();setWordDraft(null);};

  const primaryEl = canvas ? canvas.elements.find(e => e.id === state.selection[0]) : null;
  const toggleSelected=id=>{const el=canvas.elements.find(e=>e.id===id);if(!el||el.locked||el.hidden)return;dispatch({type:'set-selection',ids:state.selection.includes(id)?state.selection.filter(x=>x!==id):[...state.selection,id]});};
  const startMultiple=()=>{setWordDraft(null);setMultiSelecting(true);setTray(null);dispatch({type:'set-selection',ids:state.selection.filter(id=>canvas.elements.some(e=>e.id===id&&!e.locked&&!e.hidden))});};
  meE(()=>{
    setMultiSelecting(false);
    setOpenSheet(current=>['add-fade','icons'].includes(current)?null:current);
  },[proj?.id,canvas?.id]);
  meE(()=>{if(state.selection.length>1)setMultiSelecting(true);},[state.selection.length]);
  // Stop typing if the selection moves to something else.
  meE(() => { if (editingId && (!primaryEl || primaryEl.id !== editingId)) endEdit(); }, [primaryEl?.id, editingId]);

  // A tool belongs to the item it was opened for.
  meE(() => {
    setTray(null);
    if((!wide||openSheet==='text')&&['text','images','elements','shapes','frames'].includes(openSheet))setOpenSheet(null);
  }, [canvas?.id, primaryEl?.id]);
  meE(()=>{setWordDraft(d=>d&&(d.canvasId!==canvas?.id||d.id!==primaryEl?.id||primaryEl?.locked||primaryEl?.hidden)?null:d);},[canvas?.id,primaryEl?.id,primaryEl?.locked,primaryEl?.hidden]);
  meE(()=>{if(openSheet)setWordDraft(null);},[openSheet]);

  // Regenerate thumbnail
  const thumbSig = React.useMemo(()=>proj ? sigForThumb(proj.canvases[0]) : '',[proj?.canvases[0]]);
  meE(() => {
    if (!proj) return;
    let cancelled=false;
    const t = setTimeout(async () => {
      try {
        const p = activeProject(state);
        const c = p?.canvases[0];
        if (!c) return;
        const blob = c.elements.some(hasTextAppearance)?await rasterizeDesign(c,'image/jpeg',.4,.72):await rasterizeSVG(canvasToSVG(c),c.w,c.h,'image/jpeg',.72,.4);
        if (!blob||cancelled) return;
        const url = await blobToDataURL(blob);
        if(!cancelled)dispatch({ type: 'update-project-thumbnail', id: p.id, thumbnail: url });
      } catch (e) { /* ignore */ }
    }, 1500);
    return () => {cancelled=true;clearTimeout(t);};
  }, [thumbSig, proj?.id]);

  meE(()=>{
    const outside=event=>{
      if(event.touches?.length>1)return;
      if(wide&&['style','icons','images','shapes','frames','brand'].includes(openSheet)&&event.target.closest?.('[data-mobile-stage]'))return;
      if(wide&&event.target.closest?.('.wide-header,.wide-panel,.wide-main-tools,.wide-slide-actions'))return;
      const target=event.target;
      // Only actual controls are inside. Blank dock padding must also dismiss.
      if(target.closest?.('.matching-style,.mobile-ribbon,.mobile-ribbon-panel,.mobile-elements-library,.compact-word-editor,dialog,.sheet-back,.mobile-ribbon-backdrop'))return;
      setTray(null);setWordDraft(null);
      if(['text','images','icons','elements','shapes','frames','ai','style','bg','add-fade'].includes(openSheet))setOpenSheet(null);
      if(!multiSelecting && (target.closest?.('.mobile-ribbon-dock') || (target.closest?.('[data-mobile-stage]')&&!target.closest?.('[data-el-id],[data-mobile-element-control]')))){
        dispatch({type:'set-selection',ids:[]});
      }
    };
    document.addEventListener('pointerdown',outside,true);
    document.addEventListener('touchstart',outside,true);
    return()=>{document.removeEventListener('pointerdown',outside,true);document.removeEventListener('touchstart',outside,true);};
  },[openSheet,multiSelecting,wide]);
  // Remember the immutable element at selection time, including edits made in different trays.
  React.useLayoutEffect(()=>{
    originalText.current=state.selection.length===1&&primaryEl?.type==='text'?primaryEl:null;
    setFinishing(false);
  },[proj?.id,canvas?.id,primaryEl?.id,state.selection.length,multiSelecting]);
  const sessionText=originalText.current;
  const change=finishing&&canvas&&proj&&matchingStyleChange(sessionText,primaryEl,canvas,proj);
  meE(()=>{
    if(finishing&&!change&&originalText.current===sessionText){setFinishing(false);dispatch({type:'set-selection',ids:[]});}
  },[finishing,!!change]);
  if (!proj || !canvas) return null;

  const openTool = (tool) => {
    setWordDraft(null);
    setTray(null);
    dispatch({ type: 'set-tool', tool: tool==='elements'?'shapes':tool });
    if(wide&&['text','images','icons','shapes','frames'].includes(tool))setMultiSelecting(false);
    if(tool==='pages'){setMultiSelecting(false);dispatch({type:'set-selection',ids:[]});}
    setOpenSheet(current => current===tool && (wide||['style','bg','text','elements','images'].includes(tool)) ? null : tool);
  };

  const closeSheet = () => {
    setFadeDraft(null);
    setOpenSheet(null);
  };
  const draft=openSheet==='add-fade' && fadeDraft?.projectId===proj.id && fadeDraft.canvasId===canvas.id ? fadeDraft : null;
  const beginFade=()=>{
    setFadeDraft({projectId:proj.id,canvasId:canvas.id,element:newColorFade(canvas,state.brand),colourChosen:false});
    setMultiSelecting(false);
    setOpenSheet('add-fade');
  };
  const updateFade=patch=>setFadeDraft(current=>current&&({
    ...current,element:{...current.element,...patch},
    colourChosen:current.colourChosen||Object.hasOwn(patch,'fadeColor'),
  }));
  const applyFade=()=>{
    if(!draft?.colourChosen)return;
    dispatch({type:'add-color-fade',element:draft.element});
    closeSheet();
  };

  const pickTool = (tool) => {setFinishing(false);setWordDraft(null);setTray(t => (t === tool ? null : tool));};
  const clearSelection = () => {
    setFinishing(false);
    setWordDraft(null);
    setTray(null);setMultiSelecting(false);
    dispatch({ type: 'set-selection', ids: [] });
  };
  const dismissRibbon=event=>{
    // Consume the tap on the backdrop before removing it.
    if(event.cancelable)event.preventDefault();
    event.stopPropagation();
    document.activeElement?.blur?.();
    if(!openSheet&&(wordDraft||tray)){
      setTray(null);setWordDraft(null);
      return;
    }
    closeSheet();clearSelection();
  };
  const slideIndex = proj.canvases.findIndex(page => page.id === canvas.id);
  const swipeSlide = direction => {
    const target = proj.canvases[slideIndex + direction];
    if (target) dispatch({ type: 'set-active-canvas', id: target.id });
  };
  const activeTray = primaryEl && (!primaryEl.locked || tray === 'position') && trayToolsFor(primaryEl).includes(tray) ? tray : null;

  return (
    <div className={(wide?'studio-phone-editor studio-wide':'studio-phone-editor')+(isStudioIPad?' studio-ipad':'')} style={{
      height: 'var(--studio-viewport-height, 100dvh)', width: '100%', overflow: 'hidden',
      display: 'flex', flexDirection: 'column',
      background: 'var(--pink-100)',
    }}>
      {/* Top bar */}
      {wide ? <>
        <WideKeyboard fit={()=>setFitRequest(v=>v+1)} dismiss={()=>{if(openSheet)closeSheet();else if(tray||wordDraft){setTray(null);setWordDraft(null);}else clearSelection();}}/>
        <TopBar onBack={onExit} backLabel={exitLabel} onPreview={onPreview} onSource={onSource} openSheet={openSheet} openTool={openTool}
          zoomFit={()=>setFitRequest(v=>v+1)} onBulkCreate={onBulkCreate} onResize={onResize}/>
        <div className="wide-main-tools mobile-ribbon-dock">
          <MobileRibbon label="Page tools"><MobilePageTools activeTool={openSheet} onOpen={openTool}/></MobileRibbon>
        </div>
      </> : <MobileEditorTopBar slideIndex={slideIndex} slideCount={proj.canvases.length} pagesOpen={openSheet==='pages'}
        onPages={() => openSheet==='pages' ? closeSheet() : openTool('pages')}
        onBack={onExit} backLabel={exitLabel}
        onDownload={() => onPreview ? onPreview() : openTool('download')}
        layersOpen={openSheet==='layers'}
        onLayers={() => openTool('layers')}
        onActions={() => openTool('more')}
        onUndo={() => dispatch({ type: 'undo' })}
        onRedo={() => dispatch({ type: 'redo' })}
        canUndo={state.past.length > 0}
        canRedo={state.future.length > 0}
      />}

      <Workspace {...(wide?{className:'wide-workspace'}:{})}>
      {wide&&['icons','images','frames','shapes'].includes(openSheet)&&
        <aside className="wide-panel wide-assets">
          <MobileAssetGallery key={openSheet} inline tool={openSheet} onClose={closeSheet}
            onBack={['frames','shapes'].includes(openSheet)?()=>openTool('elements'):undefined} onConfigureFade={beginFade}/>
        </aside>}
      {wide&&openSheet==='style'&&<aside className="wide-panel wide-layout">
        <MobileSlideLayout wide key={canvas.id} canvas={canvas} project={proj} onClose={closeSheet}/>
      </aside>}
      {wide&&openSheet==='brand'&&<aside className="wide-panel wide-brand">
        <BrandPanel key={canvas.id} compact onClose={closeSheet} onEditKit={()=>setOpenSheet('edit-kit')}/>
        <button className="btn btn-primary" onClick={()=>setOpenSheet('edit-kit')}>Edit Brand Kit</button>
      </aside>}
      {/* Canvas area */}
      <div ref={canvasHost} style={{ flex: 1, minHeight: 0, position: 'relative' }}>
        {openSheet==='pages'?<MobilePagesOverview wide={wide} inline onClose={closeSheet}/>:<MobileCanvasArea wide={wide} wordPreview={wordDraft?.id===wordPreview?.id?wordPreview:null} showActions={!wordDraft&&!openSheet&&!activeTray} fadePreview={draft?.colourChosen ? draft.element : null} fitRequest={fitRequest} onSwipe={openSheet ? undefined : swipeSlide} editingId={editingId} setEditingId={setEditingId}
          showTransformHandles={!activeTray && !openSheet&&!multiSelecting&&state.selection.length<2} multiSelecting={multiSelecting} onToggleSelection={toggleSelected}
          onOverview={!openSheet && !multiSelecting ? () => openTool('pages') : undefined}
          onEditWords={beginEdit} onBackground={()=>{if(!multiSelecting)clearSelection();}} />}
      </div>

      {wide&&['layers','properties'].includes(openSheet)&&
        <aside className="wide-panel wide-inspector">
          <header><strong>{openSheet==='layers'?'Layers':'Advanced properties'}</strong>
            <button className="icon-btn" aria-label="Close panel" onClick={closeSheet}><Icon name="x" size={18}/></button></header>
          {openSheet==='layers'?<MobileLayersPanel multiSelecting={multiSelecting} onSelectMode={startMultiple} onToggle={toggleSelected} onClose={closeSheet}/>:
            <div className="wide-props">{state.selection.length>1?<button className="btn btn-tonal" onClick={closeSheet}>Edit selected elements</button>:primaryEl?<ElementProperties key={primaryEl.id} el={primaryEl}/>:<CanvasProperties/>}</div>}
        </aside>}
      </Workspace>
      <div className={wide?'mobile-ribbon-dock wide-context':'mobile-ribbon-dock'} hidden={openSheet==='pages'}>
        {!wide&&(['text','images','icons','elements','shapes','frames','ai','style','bg'].includes(openSheet)||draft||(!openSheet&&(wordDraft||activeTray)))&&<div className="mobile-ribbon-backdrop" aria-hidden="true" onClick={dismissRibbon}/>}
        {(wide?['text','elements','ai']:['text','images','icons','elements','shapes','frames','ai']).includes(openSheet)&&<div className="mobile-ribbon-context">
          {openSheet==='ai' ? <MobileAiTools key={canvas.id} canvas={canvas} selected={primaryEl} onClose={closeSheet}/> :
            ['elements','shapes','frames','icons'].includes(openSheet) ? <MobileElementsLibrary key={canvas.id} tool={openSheet} onChoose={openTool} onClose={closeSheet} onConfigureFade={beginFade}/> :
              <MobileInsertLibrary key={canvas.id+openSheet} tool={openSheet} onClose={closeSheet}/>}
        </div>}
        {draft&&<div className="mobile-ribbon-context">
          <MobileColorFadePanel onClose={closeSheet} onDone={draft.colourChosen?applyFade:null}>
            <ColorFadeOptions el={draft.element} compact onChange={updateFade}/>
          </MobileColorFadePanel>
        </div>}
        {!wide&&openSheet==='style' && <MobileSlideLayout key={canvas.id} canvas={canvas} project={proj} onClose={closeSheet} />}
        {openSheet==='bg' && <MobileSlideBackground key={canvas.id} canvas={canvas} project={proj} onClose={closeSheet} />}
        {(multiSelecting||state.selection.length>1)&&!openSheet&&<div className="mobile-ribbon-context"><MobileMultiTools onDone={clearSelection}/></div>}
        {primaryEl && !multiSelecting&&state.selection.length<2 && !openSheet && (
          <div className={'mobile-ribbon-context'+(primaryEl.type==='text'?' text-tools':'')}>
            {wordDraft?.id===primaryEl.id&&primaryEl.type==='text'&&!primaryEl.locked&&<CompactTextEditor key={canvas.id+primaryEl.id} el={primaryEl} preview={wordPreview} setPreview={setWordPreview} onDone={closeWords}/>}
            {activeTray && !openSheet && !wordDraft && (
              <MobileToolTray key={primaryEl.id + activeTray} el={primaryEl} tool={activeTray} onClose={() => setTray(null)} />
            )}
            {change&&<MatchingStylePrompt change={change} el={primaryEl} project={proj} canvas={canvas} dismiss={clearSelection}/>}
            <MobileRibbon key={primaryEl.id} label="Selected element tools"
              end={<div className="mobile-ribbon-fixed-actions" role="group" aria-label="Selected element actions">


                <button className="mobile-ribbon-pin mobile-ribbon-done" aria-label="Done selecting" title="Done" onClick={()=>{
                  if(primaryEl.type!=='text'||finishing)return clearSelection();
                  setTray(null);setWordDraft(null);setFinishing(true);
                }}><Icon name="check" size={22}/></button>
              </div>}>
              {wide&&primaryEl.type==='text'&&<button className="mobile-ribbon-tool" onClick={()=>openTool('ai')}>AI</button>}
              <MobileSelectionTools el={primaryEl} activeTool={activeTray} onLayers={()=>openTool('layers')}
                onTool={tool => tool === 'words' ? beginEdit(primaryEl.id) : pickTool(tool)} />
            </MobileRibbon>
          </div>
        )}
        {!wide&&<MobileRibbon label="Page tools"><MobilePageTools activeTool={openSheet} onOpen={openTool} /></MobileRibbon>}
        {wide&&!openSheet&&!primaryEl&&!multiSelecting&&<div className="wide-slide-actions">
          <button onClick={()=>openTool('ai')}><Icon name="sparkle" size={16}/> AI</button>
          <button onClick={()=>dispatch({type:'open-copy-slide-style',id:canvas.id})}>Copy style</button>
          <button onClick={()=>dispatch({type:'duplicate-canvas',id:canvas.id})}>Duplicate slide</button>
          {phoneClipboard.saved?.length>0&&<button onClick={()=>phoneClipboard.pasteSaved()}>Paste</button>}
          <button onClick={()=>openTool('properties')}>Size &amp; details</button>
        </div>}
      </div>

      {!wide&&openSheet==='brand'&&<MobileLibraryDrawer title="Brand" compact onClose={closeSheet}>
        <BrandPanel key={canvas.id} compact onClose={closeSheet} onEditKit={()=>setOpenSheet('edit-kit')}/>
      </MobileLibraryDrawer>}
      {openSheet==='edit-kit'&&<BrandKitModal onClose={()=>setOpenSheet('brand')}/>}

      <BottomSheet open={openSheet === 'more'} onClose={closeSheet} title="Design actions" height="auto">
        <SheetAction icon="sparkle" label="AI" onClick={() => openTool('ai')} />
        <SheetAction icon="paste" label="Paste from clipboard" onClick={()=>{closeSheet();phoneClipboard.paste();}} />
        {onSource && <SheetAction icon="text" label="Source text" onClick={() => { closeSheet(); onSource(); }} />}
        <SheetAction icon="text" label="Rename design" onClick={() => setOpenSheet('rename')} />
        <SheetAction icon="duplicate" label="Copy style" onClick={()=>{
          closeSheet();
          dispatch({type:'open-copy-slide-style',id:canvas.id});
        }} />
        <SheetAction icon="fit" label="Fit to screen" onClick={() => { setFitRequest(value => value + 1); closeSheet(); }} />
        {onResize && <SheetAction icon="duplicate" label="Resize as a copy" onClick={() => { closeSheet(); onResize(); }} />}
        {onBulkCreate && <SheetAction icon="grid" label="Bulk create" onClick={() => { closeSheet(); onBulkCreate(); }} />}
        <SheetAction icon="duplicate" label="Duplicate design" onClick={() => {
          dispatch({ type: 'duplicate-project', id: proj.id });
          closeSheet();
        }} />
        <SheetAction icon="save" label="Save as template" onClick={() => {
          const name = prompt('Template name', proj.name)?.trim();
          if (name) {
            dispatch({ type: 'save-template', name });
            closeSheet();
          }
        }} />
        <SheetAction icon="save" label="Save editable backup" onClick={() => { exportProjectFile(proj); closeSheet(); }} />
      </BottomSheet>

      {/* Layers sheet */}
      <BottomSheet open={!wide&&openSheet === 'layers'} onClose={closeSheet} title="Layers" scrollKey={canvas.id} height="calc(var(--studio-viewport-height, 100dvh) * .5)">
        <MobileLayersPanel multiSelecting={multiSelecting} onSelectMode={startMultiple} onToggle={toggleSelected} onClose={closeSheet}/>
      </BottomSheet>

      {/* Download */}
      <BottomSheet open={openSheet === 'download'} onClose={closeSheet}
        title="Download" height="auto">
        <MobileDownloadOptions proj={proj} canvas={canvas} onDone={closeSheet} />
      </BottomSheet>

      {/* Rename */}
      {openSheet === 'rename' && (
        <MobileRenameSheet proj={proj} onClose={closeSheet}
          onRename={n => { dispatch({ type: 'rename-project', id: proj.id, name: n }); closeSheet(); }} />
      )}

    </div>
  );
}

function MobileEditorTopBar({ slideIndex, slideCount, pagesOpen, onPages, onBack, backLabel = 'Back to studio', onDownload, layersOpen, onLayers, onUndo, onRedo, canUndo, canRedo, onActions }) {
  return <header className="safe-top studio-editor-header">
    <button type="button" className="icon-btn" aria-label={backLabel} title={backLabel} onClick={onBack}><Icon name="arrow_left" size={19}/></button>
    <button type="button" className="studio-page-count" aria-label={`Slides, ${slideIndex+1} of ${slideCount}`}
      aria-expanded={pagesOpen} onClick={onPages}>
      <Icon name="grid" size={15}/><span>{slideIndex+1} / {slideCount}</span>
    </button>
    <div className="studio-header-history" role="group" aria-label="Edit history">
      <button type="button" className="icon-btn" aria-label="Undo" disabled={!canUndo} onClick={onUndo}><Icon name="undo" size={17}/></button>
      <button type="button" className="icon-btn" aria-label="Redo" disabled={!canRedo} onClick={onRedo}><Icon name="redo" size={17}/></button>
    </div>
    <button type="button" className="icon-btn studio-preview-action" aria-label="Preview and download" onClick={onDownload}><Icon name="eye" size={19}/></button>
    <button type="button" className="icon-btn studio-layers-action" aria-label="Layers" title="Layers"
      aria-expanded={layersOpen} onClick={onLayers}><Icon name="layer" size={19}/></button>
    <button type="button" className="icon-btn" aria-label="Design actions" onClick={onActions}><Icon name="more" size={19}/></button>
  </header>;
}

function MobilePagesStrip({ proj, onOpen }) {
  const { dispatch } = useStore();
  const activeIndex = Math.max(0, proj.canvases.findIndex(c => c.id === proj.activeCanvasId));
  const go = (index) => dispatch({ type: 'set-active-canvas', id: proj.canvases[index].id });
  const arrowStyle = {
    flexShrink: 0, width: 36, height: 36, alignSelf: 'center', border: 0,
    borderRadius: 18, background: 'rgba(255,255,255,.72)', color: 'var(--pink-600)',
    fontSize: 22,
  };
  return (
    <div style={{
      display: 'flex', gap: 6, overflowX: 'auto',
      padding: '8px 12px', background: 'white',
      borderTop: '1px solid var(--line)',
      flexShrink: 0,
    }} className="scroll">
      <button aria-label="Previous slide" disabled={activeIndex === 0}
        onClick={() => go(activeIndex - 1)} style={{ ...arrowStyle, opacity: activeIndex === 0 ? .3 : 1 }}>‹</button>
      {proj.canvases.map((c, i) => {
        const active = c.id === proj.activeCanvasId;
        return (
          <button key={c.id} onClick={() => dispatch({ type: 'set-active-canvas', id: c.id })}
            onDoubleClick={onOpen}
            style={{
              padding: 2, borderRadius: 6, background: 'transparent',
              flexShrink: 0, display: 'flex', flexDirection: 'column', alignItems: 'center',
              gap: 2,
            }}>
            <div style={{
              width: 44, aspectRatio: `${c.w}/${c.h}`,
              maxHeight: 60, background: c.bg?.value || '#FDFBFC',
              border: active ? '2px solid var(--pink-500)' : '1px solid var(--line)',
              borderRadius: 4, overflow: 'hidden',
              boxShadow: active ? 'var(--shadow-sm)' : 'none',
            }}><MiniPreview canvas={c} maxW={44} maxH={60}/></div>
            <div style={{ fontSize: 9, color: active ? 'var(--pink-500)' : 'var(--ink-3)',
              fontWeight: active ? 600 : 400, fontVariantNumeric: 'tabular-nums' }}>
              {i + 1}
            </div>
          </button>
        );
      })}
      <button aria-label="Next slide" disabled={activeIndex >= proj.canvases.length - 1}
        onClick={() => go(activeIndex + 1)} style={{ ...arrowStyle, opacity: activeIndex >= proj.canvases.length - 1 ? .3 : 1 }}>›</button>
      <button onClick={() => dispatch({ type: 'add-canvas' })}
        style={{
          padding: '0 12px', borderRadius: 6, background: 'transparent',
          flexShrink: 0, display: 'flex', flexDirection: 'column', alignItems: 'center',
          gap: 2, color: 'var(--pink-500)', border: '1.5px dashed var(--pink-400)',
          minWidth: 44,
        }}>
        <Icon name="plus" size={16} />
        <div style={{ fontSize: 9, fontWeight: 500 }}>Add</div>
      </button>
    </div>
  );
}

function MobileCanvasArea({ wide=false, wordPreview, showActions, fadePreview, fitRequest, onSwipe, onEditWords, editingId: editingIdProp, setEditingId: setEditingIdProp, showTransformHandles = true, onOverview, onBackground, multiSelecting=false, onToggleSelection }) {
  const { state, dispatch } = useStore();
  const canvas = activeCanvas(state);
  const [slideMenu,setSlideMenu]=meS(null);
  const slideTap=meR(null);
  meE(()=>{
    setSlideMenu(null);
    slideTap.current=null;
  },[canvas?.id,showActions,multiSelecting,state.zoom]);
  meE(()=>{
    if(!slideMenu)return;
    const outside=e=>{if(!e.target.closest?.('[data-slide-actions]'))setSlideMenu(null);};
    const escape=e=>{if(e.key==='Escape')setSlideMenu(null);};
    document.addEventListener('pointerdown',outside,true);
    document.addEventListener('keydown',escape);
    return()=>{document.removeEventListener('pointerdown',outside,true);document.removeEventListener('keydown',escape);};
  },[slideMenu]);
  const swipeStart = meR(null);
  const stageRef = meR(null);
  const multiTap = meR(null);
  const [pan, setPan] = meS({ x: 0, y: 0 });
  const [guides, setGuides] = meS([]);
  const [stageSize, setStageSize] = meS(null);
  meE(() => {
    const stage = stageRef.current;
    if (!stage) return;
    const measure = () => {
      const { width, height } = stage.getBoundingClientRect();
      setStageSize({ width, height });
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(stage);
    return () => observer.disconnect();
  }, [canvas?.id]);
  const gestureRef = meR(null);
  const endElementGesture = meR(null);
  const endPinch = meR(null);
  const fitZoom = meR(1);
  meE(() => () => {
    endElementGesture.current?.();
    endPinch.current?.();
  }, []);
  const [editingLocal, setEditingLocal] = meS(null);
  const editingId = editingIdProp !== undefined ? editingIdProp : editingLocal;
  const setEditingId = setEditingIdProp || setEditingLocal;
  const editingRef = meR(editingId); editingRef.current = editingId;

  // Center canvas
  meE(() => {
    if (!stageRef.current || !canvas) return;
    const rect = stageRef.current.getBoundingClientRect();
    const scaledW = canvas.w * state.zoom;
    const scaledH = canvas.h * state.zoom;
    setPan({ x: (rect.width - scaledW) / 2, y: (rect.height - scaledH) / 2 });
  }, [canvas?.id, canvas?.w, canvas?.h]);

  // Keep manual zoom across panel changes. Fit uses the actual measured stage.
  const lastFit=meR(null);
  const frameKey=canvas?.id+':'+canvas?.w+':'+canvas?.h+':'+fitRequest;
  // Split View and narrow desktop windows can keep resizing below the
  // 640px breakpoint. Ignore keyboard/tray height changes in compact mode.
  const desktopPointer = meM(() => window.matchMedia('(pointer: fine)'), []);
  const trackWidth = wide || isStudioIPad || desktopPointer.matches;
  const frameWidth = trackWidth ? stageSize?.width : undefined;
  const frameHeight = wide ? stageSize?.height : undefined;
  meE(()=>{
    const node=stageRef.current;
    if(!node||!wide)return;
    const wheel=e=>{
      e.preventDefault();
      if(!e.ctrlKey&&!e.metaKey&&state.zoom<=fitZoom.current)return;
      if(e.ctrlKey||e.metaKey)dispatch({type:'set-zoom',zoom:clamp(state.zoom*Math.exp(-e.deltaY*.003),.05,4)});
      else {
        const limit=(delta,span,size)=>clamp(delta,Math.min(20,span-size-20),Math.max(20,span-size-20));
        setPan(p=>({x:limit(p.x-(e.shiftKey?e.deltaY:e.deltaX),node.clientWidth,canvas.w*state.zoom),
          y:limit(p.y-(e.shiftKey?0:e.deltaY),node.clientHeight,canvas.h*state.zoom)}));
      }
    };
    let space=false,drag=null;
    const key=e=>{
      if(e.code!=='Space')return;
      if(e.type==='keydown'&&(isTypingInInput(e)||e.target.closest?.('button,select,dialog')))return;
      space=e.type==='keydown';
      if(space)e.preventDefault();
    };
    const start=e=>{
      if(e.pointerType!=='mouse'||!(e.button===1||space&&e.button===0))return;
      e.stopPropagation();e.preventDefault();
      node.setPointerCapture(e.pointerId);
      drag={x:e.clientX,y:e.clientY,id:e.pointerId};
    };
    const move=e=>{
      if(drag?.id!==e.pointerId)return;
      const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
      drag.x=e.clientX;drag.y=e.clientY;
      setPan(p=>({x:p.x+dx,y:p.y+dy}));
    };
    const reset=()=>{drag=null;space=false;};
    node.addEventListener('wheel',wheel,{passive:false});
    node.addEventListener('pointerdown',start,true);
    node.addEventListener('pointermove',move);
    node.addEventListener('lostpointercapture',reset);
    window.addEventListener('keydown',key);
    window.addEventListener('keyup',key);
    window.addEventListener('blur',reset);
    return()=>{
      node.removeEventListener('wheel',wheel);
      node.removeEventListener('pointerdown',start,true);
      node.removeEventListener('pointermove',move);
      node.removeEventListener('lostpointercapture',reset);
      window.removeEventListener('keydown',key);
      window.removeEventListener('keyup',key);
      window.removeEventListener('blur',reset);
    };
  },[wide,state.zoom,canvas?.w,canvas?.h]);
  // Auto-fit on first mount
  meE(() => {
    if (!stageRef.current || !canvas) return;
    const rect = stageRef.current.getBoundingClientRect();
    if(trackWidth&&lastFit.current===frameKey&&Math.abs(state.zoom-fitZoom.current)>.0005){
      setPan({x:(rect.width-canvas.w*state.zoom)/2,y:(rect.height-canvas.h*state.zoom)/2});
      return;
    }
    lastFit.current=frameKey;
    const availW = rect.width - 40;
    const availH = rect.height - 40;
    const z = clamp(Math.min(availW / canvas.w, availH / canvas.h), 0.05, 4);
    fitZoom.current = z;
    skipZoomPan.current = prevZoom.current === z ? false : z;
    setPan({ x: (rect.width - canvas.w * z) / 2, y: (rect.height - canvas.h * z) / 2 });
    dispatch({ type: 'set-zoom', zoom: z });
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [canvas?.id, fitRequest, wide, trackWidth?frameKey:null, frameWidth, frameHeight]);

  // Tool trays and the keyboard must not change the user's canvas framing.
  // Initial fit and explicit zoom remain available.
  const skipZoomPan = meR(false);

  const prevZoom = meR(state.zoom);
  meE(() => {
    if (!stageRef.current) return;
    if (skipZoomPan.current !== false) {
      if (Math.abs(skipZoomPan.current - state.zoom) < 0.0005) { skipZoomPan.current = false; prevZoom.current = state.zoom; }
      return;
    }
    const rect = stageRef.current.getBoundingClientRect();
    const cx = rect.width / 2, cy = rect.height / 2;
    setPan(p => ({
      x: cx - (cx - p.x) * (state.zoom / prevZoom.current),
      y: cy - (cy - p.y) * (state.zoom / prevZoom.current),
    }));
    prevZoom.current = state.zoom;
  }, [state.zoom]);

  // Follow just the initiating input stream. A touch can also generate pointer events.
  // Coalesce movement to one update per frame and flush the last sample before Undo.
  const trackTransform = (start, original, calculate) => {
    const touch = !!start.touches;
    const id = touch ? start.touches[0].identifier : start.pointerId;
    const snapshot = activeProject(state);
    const events = touch ? ['touchmove','touchend','touchcancel'] : ['pointermove','pointerup','pointercancel'];
    let frame = null, pending = null, changed = false;
    const flush = () => {
      frame = null;
      if (!pending) return;
      const patch = calculate(pending);
      pending = null;
      if (!patch) return;
      const different = Object.keys(patch).some(key => patch[key] !== original[key]);
      if (!changed && !different) return;
      changed = different;
      dispatch({type:'update-element', id:original.id, transient:true, patch});
    };
    const move = event => {
      const point = touch ? Array.from(event.touches).find(t => t.identifier === id)
        : event.pointerId === id ? event : null;
      if (!point) return;
      if (event.cancelable) event.preventDefault();
      pending = point;
      if (frame === null) frame = requestAnimationFrame(flush);
    };
    const finish = event => {
      if (event && event.type !== 'blur' && (touch
        ? !Array.from(event.changedTouches).some(t => t.identifier === id)
        : event.pointerId !== id)) return;
      window.removeEventListener(events[0], move);
      window.removeEventListener(events[1], finish);
      window.removeEventListener(events[2], finish);
      window.removeEventListener('blur', finish);
      endElementGesture.current = null;
      if (frame !== null) cancelAnimationFrame(frame);
      flush();
      setGuides([]);
      if (changed) dispatch({type:'commit-transient', snapshot});
    };
    endElementGesture.current = finish;
    window.addEventListener(events[0], move, {passive:false});
    window.addEventListener(events[1], finish);
    window.addEventListener(events[2], finish);
    window.addEventListener('blur', finish);
  };

  const startElementDrag = (e, elId) => {
    if (e.touches && e.touches.length > 1) return; // ignore multi-touch on element
    if (editingRef.current === elId) return; // let the finger place the cursor inside the text
    if (endElementGesture.current || gestureRef.current || (e.touches && e.touches.length !== 1)) return;
    e.stopPropagation();
    const el = canvas.elements.find(x => x.id === elId);
    if (el?.locked) return;

    const wasSelected = state.selection.includes(elId);
    // Set selection immediately
    if (!wasSelected) {
      dispatch({ type: 'set-selection', ids: [elId] });
    }

    const clientX = e.touches ? e.touches[0].clientX : e.clientX;
    const clientY = e.touches ? e.touches[0].clientY : e.clientY;

    let moved = false;
    trackTransform(e, el, point => {
      if (!moved && Math.hypot(point.clientX-clientX, point.clientY-clientY) <= 8) return;
      moved = true;
      const dx = (point.clientX-clientX) / state.zoom;
      const dy = (point.clientY-clientY) / state.zoom;
      const orig = el;
      const proposedX = orig.x + dx;
      const proposedY = orig.y + dy;
      const dragBox = {
        l: proposedX, t: proposedY, r: proposedX + orig.w, b: proposedY + orig.h,
        cx: proposedX + orig.w / 2, cy: proposedY + orig.h / 2,
      };
      const others = canvas.elements
        .filter(x => x.id !== elId && !x.hidden)
        .map(x => ({ l: x.x, t: x.y, r: x.x + x.w, b: x.y + x.h,
          cx: x.x + x.w / 2, cy: x.y + x.h / 2 }));
      const canvasBox = { l: 0, t: 0, r: canvas.w, b: canvas.h,
        cx: canvas.w / 2, cy: canvas.h / 2 };
      const snap = computeSnapGuides(dragBox, others, canvasBox, 10 / state.zoom);
      setGuides(snap.guides);
      return {x:orig.x + dx + snap.dx, y:orig.y + dy + snap.dy};
    });
  };

  const startResize = (e, elId, handleKey) => {
    e.preventDefault();
    if (endElementGesture.current || gestureRef.current || (e.touches && e.touches.length !== 1)) return;
    e.stopPropagation();
    const el = canvas.elements.find(x => x.id === elId);
    if (!el || el.locked) return;
    const clientX = e.touches ? e.touches[0].clientX : e.clientX;
    const clientY = e.touches ? e.touches[0].clientY : e.clientY;
    const startData = {
      startX: clientX, startY: clientY,
      orig: { ...el },
      handle: handleKey,
    };
    trackTransform(e, el, ({clientX:cx, clientY:cy}) => {
      const dx = (cx - startData.startX) / state.zoom;
      const dy = (cy - startData.startY) / state.zoom;
      const h = startData.handle;
      let nx = startData.orig.x, ny = startData.orig.y;
      let nw = startData.orig.w, nh = startData.orig.h;
      if (h.includes('e')) nw = Math.max(20, startData.orig.w + dx);
      if (h.includes('w')) { nw = Math.max(20, startData.orig.w - dx); nx = startData.orig.x + (startData.orig.w - nw); }
      if (h.includes('s')) nh = Math.max(20, startData.orig.h + dy);
      if (h.includes('n')) { nh = Math.max(20, startData.orig.h - dy); ny = startData.orig.y + (startData.orig.h - nh); }
      const isCorner = h === 'nw' || h === 'ne' || h === 'sw' || h === 'se';
      const patch = { x: nx, y: ny, w: nw, h: nh };
      if (keepsAspectOnResize(startData.orig) && isCorner) {
        Object.assign(patch, startData.orig.rot % 360
          ? rotatedCornerResize(startData.orig, h, dx, dy, 20)
          : proportionalElementResize(startData.orig, h, nw, nh, 20));
      }
      if (startData.orig.type === 'text' && isCorner) {
        const sx = nw / startData.orig.w;
        const sy = nh / startData.orig.h;
        const factor = Math.max(6 / (startData.orig.fontSize || 24),
          Math.abs(sx - 1) >= Math.abs(sy - 1) ? sx : sy);
        patch.w = startData.orig.w * factor;
        patch.h = startData.orig.h * factor;
        patch.x = h.includes('w') ? startData.orig.x + startData.orig.w - patch.w : startData.orig.x;
        patch.y = h.includes('n') ? startData.orig.y + startData.orig.h - patch.h : startData.orig.y;
        patch.fontSize = (startData.orig.fontSize || 24) * factor;
      }
      return patch;
    });
  };

  const startRotate = (e, elId) => {
    e.preventDefault();
    if (endElementGesture.current || gestureRef.current || (e.touches && e.touches.length !== 1)) return;
    e.stopPropagation();
    const el = canvas.elements.find(x => x.id === elId);
    if (!el || el.locked) return;
    const point = e.touches ? e.touches[0] : e;
    const stageRect = stageRef.current.getBoundingClientRect();
    const centerX = stageRect.left + pan.x + (el.x + el.w / 2) * state.zoom;
    const centerY = stageRect.top + pan.y + (el.y + el.h / 2) * state.zoom;
    const startAngle = Math.atan2(point.clientY - centerY, point.clientX - centerX) * 180 / Math.PI;
    const startData = {
      startAngle,
      startRotation: el.rot || 0,
    };
    trackTransform(e, el, p => {
      const angle = Math.atan2(p.clientY - centerY, p.clientX - centerX) * 180 / Math.PI;
      let rotation = startData.startRotation + angle - startData.startAngle;
      if (p.shiftKey) rotation = Math.round(rotation / 15) * 15;
      return {rot:rotation};
    });
  };

  // Stage-level touch (pinch zoom, pan, tap-empty to deselect)
  const onStageTouchStart = (e) => {
    if (!multiSelecting&&(e.target.hasAttribute?.('data-canvas-bg') || e.target === e.currentTarget) && e.touches.length === 1) {
      const finger = e.touches[0];
      swipeStart.current = !editingRef.current && state.zoom <= fitZoom.current * 1.05
        ? { x: finger.clientX, y: finger.clientY } : null;
      dispatch({ type: 'set-selection', ids: [] });
    }
    if (e.touches.length === 2 && !gestureRef.current) {
      endElementGesture.current?.();
      e.preventDefault();
      const [t1, t2] = e.touches;
      const midX = (t1.clientX + t2.clientX) / 2;
      const midY = (t1.clientY + t2.clientY) / 2;
      const dist = Math.hypot(t2.clientX - t1.clientX, t2.clientY - t1.clientY);
      if (!dist) return;
      gestureRef.current = {
        startDist: dist, startZoom: state.zoom,
        startMidX: midX, startMidY: midY,
        startPan: { ...pan },
      };
      const move = (ev) => {
        if (!gestureRef.current || ev.touches.length !== 2) return;
        ev.preventDefault();
        const [a, b] = ev.touches;
        const newDist = Math.hypot(b.clientX - a.clientX, b.clientY - a.clientY);
        const newMidX = (a.clientX + b.clientX) / 2;
        const newMidY = (a.clientY + b.clientY) / 2;
        const zoomFactor = newDist / gestureRef.current.startDist;
        const { startZoom, startPan } = gestureRef.current;
        const rawZoom = startZoom * zoomFactor;
        if (onOverview && startZoom <= fitZoom.current * 1.05 && zoomFactor < 0.85 && rawZoom <= fitZoom.current * 0.75) {
          up();
          skipZoomPan.current = prevZoom.current === startZoom ? false : startZoom;
          setPan(startPan);
          dispatch({ type: 'set-zoom', zoom: startZoom });
          onOverview();
          return;
        }
        const newZoom = clamp(rawZoom, 0.05, 4);
        // Pan to keep midpoint locked
        const rect = stageRef.current.getBoundingClientRect();
        const anchorX = gestureRef.current.startMidX - rect.left;
        const anchorY = gestureRef.current.startMidY - rect.top;
        const newAnchorX = newMidX - rect.left;
        const newAnchorY = newMidY - rect.top;
        const zRatio = newZoom / gestureRef.current.startZoom;
        setPan({
          x: newAnchorX - (anchorX - gestureRef.current.startPan.x) * zRatio,
          y: newAnchorY - (anchorY - gestureRef.current.startPan.y) * zRatio,
        });
        skipZoomPan.current = prevZoom.current === newZoom ? false : newZoom;
        dispatch({ type: 'set-zoom', zoom: newZoom });
      };
      const up = () => {
        gestureRef.current = null;
        endPinch.current = null;
        window.removeEventListener('touchmove', move);
        window.removeEventListener('touchend', up);
        window.removeEventListener('touchcancel', up);
      };
      endPinch.current = up;
      window.addEventListener('touchmove', move, { passive: false });
      window.addEventListener('touchend', up);
      window.addEventListener('touchcancel', up);
    }
  };

  if (!canvas) return null;

  const visibleElements=fadePreview ? insertColorFade(canvas.elements,fadePreview)
    :wordPreview?.canvasId===canvas.id?canvas.elements.map(el=>el.id===wordPreview.id&&el.text===wordPreview.source
      ?{...el,text:wordPreview.text,h:wordPreview.h}:el):canvas.elements;
  const primary = canvas.elements.find(el => state.selection.includes(el.id));
  const handlePosition = primary && stageSize && !primary.locked && !primary.hidden && !editingId && showTransformHandles
    ? mobileTransformHandlePosition(primary, state.zoom, pan, stageSize)
    : null;

  return (
    <div ref={stageRef} data-mobile-stage
      onTouchStartCapture={e => {
        if (e.touches.length === 2) {
          slideTap.current=null;
          multiTap.current=null;
          swipeStart.current=null;
          onStageTouchStart(e);
          e.stopPropagation();
        }
      }}
      onTouchStart={onStageTouchStart}
      onTouchCancel={() => { swipeStart.current = null; }}
      onTouchEnd={event => {
        const start = swipeStart.current;
        swipeStart.current = null;
        if (!start || !onSwipe || event.touches.length) return;
        const finger = event.changedTouches[0];
        const dx = finger.clientX - start.x, dy = finger.clientY - start.y;
        if (Math.abs(dx) >= 46 && Math.abs(dx) > Math.abs(dy) * 1.5) onSwipe(dx < 0 ? 1 : -1);
      }}
      style={{
        position: 'absolute', inset: 0, overflow: 'hidden',
        background: 'var(--pink-100)',
        touchAction: 'none',
      }}
      className="checker">
      <div style={{
        position: 'absolute',
        left: pan.x, top: pan.y,
        width: canvas.w * state.zoom, height: canvas.h * state.zoom,
        boxShadow: '0 3px 16px rgba(78,31,62,.14), 0 1px 3px rgba(78,31,62,.08)',
      }}>
        <div data-canvas-bg
          onPointerDown={e=>{
            if(e.target!==e.currentTarget||!e.isPrimary||e.button!==0)return;
            if(showActions&&!slideMenu&&!multiSelecting&&!editingId)
              slideTap.current={id:e.pointerId,x:e.clientX,y:e.clientY};
            onBackground?.();
          }}
          onPointerCancel={()=>{slideTap.current=null;}}
          onPointerMove={e=>{
            const tap=slideTap.current;
            if(tap&&Math.hypot(tap.x-e.clientX,tap.y-e.clientY)>10)slideTap.current=null;
          }}
          onPointerUp={e=>{
            const tap=slideTap.current;
            slideTap.current=null;
            if(!tap||tap.id!==e.pointerId||e.target!==e.currentTarget||
              Math.hypot(tap.x-e.clientX,tap.y-e.clientY)>10)return;
            const rect=stageRef.current.getBoundingClientRect();
            setSlideMenu({x:e.clientX-rect.left,y:e.clientY-rect.top});
          }}
          style={{
            position: 'absolute',
            width: canvas.w, height: canvas.h,
            transform: `scale(${state.zoom})`,
            transformOrigin: 'top left',
            background: renderBg(canvas.bg),
            overflow: 'hidden',
          }}>
          {visibleElements.map(el => el===fadePreview
            ? <div key={el.id} aria-hidden="true" data-color-fade-preview><ElementView el={el}/></div>
            : (
            <div key={el.id} data-mobile-element-control={el.id}
              onDoubleClick={wide&&el.type==='text'?()=>onEditWords(el.id):undefined}
              onPointerDownCapture={e=>{if(wide&&e.shiftKey&&!multiSelecting){e.stopPropagation();onToggleSelection(el.id);return;}if(multiSelecting){e.stopPropagation();e.preventDefault();multiTap.current={id:el.id,pointer:e.pointerId,x:e.clientX,y:e.clientY};}}}
              onPointerUpCapture={e=>{if(multiSelecting){e.stopPropagation();const tap=multiTap.current;multiTap.current=null;if(tap?.pointer===e.pointerId&&tap.id===el.id&&!gestureRef.current&&Math.hypot(e.clientX-tap.x,e.clientY-tap.y)<8)onToggleSelection(el.id);}}}
              onPointerCancelCapture={()=>{multiTap.current=null;}}
              onTouchStartCapture={e=>{if(multiSelecting&&e.touches.length===1)e.stopPropagation();}}
              onClickCapture={e=>{if(multiSelecting){e.stopPropagation();e.preventDefault();}}}
              onTouchStart={(e) => { if (!el.locked) startElementDrag(e, el.id); }}
              onPointerDown={(e) => { if (e.pointerType !== 'touch' && !el.locked) startElementDrag(e, el.id); }}

              style={{ position: 'absolute', left: 0, top: 0, pointerEvents:el.type==='color-fade'&&!state.selection.includes(el.id)?'none':undefined,
                cursor: el.locked ? 'not-allowed' : 'move' }}
            >
              <ElementView el={el} selected={state.selection.includes(el.id)}
                dispatch={dispatch} scale={state.zoom}
                editing={editingId === el.id} setEditing={setEditingId} />
              {/* Invisible, finger-sized grab area around items that are tiny on a phone screen. */}
              {!el.locked && !el.hidden && (el.type!=='color-fade'||state.selection.includes(el.id)) && editingId !== el.id && (() => {
                const z = Math.max(0.05, state.zoom);
                const padX = Math.max(0, (48 / z - el.w) / 2), padY = Math.max(0, (48 / z - el.h) / 2);
                if (!padX && !padY) return null;
                return <div aria-hidden="true" style={{ position: 'absolute', left: el.x - padX, top: el.y - padY,
                  width: el.w + 2 * padX, height: el.h + 2 * padY, transform: `rotate(${el.rot || 0}deg)`,
                  background: 'transparent' }} />;
              })()}
              {isBrandLogo(el) && !el.hidden&&<button
                aria-label="Select brand logo" aria-pressed={state.selection.includes(el.id)}
                title="Tap to edit logo" style={logoHitTarget(el,state.zoom)}
                onTouchStart={e=>{e.stopPropagation();if(el.locked)dispatch({type:'set-selection',ids:[el.id]});else startElementDrag(e,el.id);}}
                onPointerDown={e=>{e.stopPropagation();if(e.pointerType!=='touch'){if(el.locked)dispatch({type:'set-selection',ids:[el.id]});else startElementDrag(e,el.id);}}}
                onClick={e=>{e.stopPropagation();dispatch({type:'set-selection',ids:[el.id]});}} />}
            </div>
          ))}
          {guides.map((g, i) => g.type === 'v' ? (
            <div key={i} style={{
              position: 'absolute', background: 'var(--pink-500)',
              left: g.x - 0.5, top: -1000, width: 1, height: canvas.h + 2000,
              pointerEvents: 'none', zIndex: 999,
            }} />
          ) : (
            <div key={i} style={{
              position: 'absolute', background: 'var(--pink-500)',
              top: g.y - 0.5, left: -1000, height: 1, width: canvas.w + 2000,
              pointerEvents: 'none', zIndex: 999,
            }} />
          ))}
        </div>

        {(multiSelecting||state.selection.length>1)&&<MobileMultiOverlay pan={pan} zoom={state.zoom}/>}
        {/* Selection overlay */}
        {primary && !multiSelecting&&state.selection.length<2 && !editingId && (
          <MobileSelectionOverlay el={primary} scale={state.zoom}
            onResize={(handle, e) => startResize(e, primary.id, handle)}
            onMove={(e) => startElementDrag(e, primary.id)} />
        )}
      </div>

      {showActions&&!primary&&stageSize&&slideMenu&&!editingId&&!multiSelecting&&
        <SlideActions canvas={canvas} stage={stageSize} point={slideMenu} dismiss={()=>setSlideMenu(null)}/>}
      {showActions&&primary&&stageSize&&!editingId&&<SelectionBubble canvas={canvas} pan={pan} stage={stageSize} handles={handlePosition}/>}
      {handlePosition && <div data-mobile-element-control={primary.id} className="mobile-transform-handles" role="group" aria-label="Canvas transform handles" style={handlePosition}>
        <MobileTransformHandle icon="rotate_element" label="Drag to rotate" onDrag={e => startRotate(e, primary.id)} />
        <MobileTransformHandle icon="move_element" label="Drag to move" onDrag={e => startElementDrag(e, primary.id)} />
      </div>}

    </div>
  );
}

function mobileTransformHandlePosition(el, zoom, pan, stage) {
  // Keep the controls upright beside the rotated selection and above the contextual ribbon.
  const angle = (el.rot || 0) * Math.PI / 180;
  const halfHeight = (Math.abs(el.w * Math.sin(angle)) + Math.abs(el.h * Math.cos(angle))) * zoom / 2;
  const centerX = pan.x + (el.x + el.w / 2) * zoom;
  const centerY = pan.y + (el.y + el.h / 2) * zoom;
  const halfGroupWidth = 50, halfTarget = 22, gap = 36;
  const topLimit = halfTarget + 4;
  const bottomLimit = Math.max(topLimit, stage.height - 60 - halfTarget - 4);
  const below = centerY + halfHeight + gap + halfTarget;
  const above = centerY - halfHeight - gap - halfTarget;
  const preferred = below <= bottomLimit ? below : above;
  return {
    left: clamp(centerX, halfGroupWidth, Math.max(halfGroupWidth, stage.width - halfGroupWidth)),
    top: clamp(preferred, topLimit, bottomLimit),
  };
}

function MobileTransformHandle({ icon, label, onDrag }) {
  return <button type="button" className="mobile-transform-handle" aria-label={label} title={label}
    onTouchStart={e => { e.stopPropagation(); if (e.touches.length === 1) onDrag(e); }}
    onPointerDown={e => { e.stopPropagation(); if (e.pointerType !== 'touch' && e.button === 0) onDrag(e); }}>
    <span aria-hidden="true"><Icon name={icon} size={16} stroke={1.8} /></span>
  </button>;
}

function MobileSelectionOverlay({ el, scale, onResize, onMove }) {
  const bw = el.w * scale, bh = el.h * scale;
  // "Small" = hard to hold on a phone. Then: the handles sit just OUTSIDE the box so they never
  // cover it, and an extra finger-sized grab area makes the item easy to drag.
  const small = bw < 120 || bh < 56;
  const style = {
    position: 'absolute',
    left: el.x * scale, top: el.y * scale,
    width: bw, height: bh,
    transform: `rotate(${el.rot}deg)`,
    transformOrigin: 'center center',
    pointerEvents: 'none',
  };
  const out = small ? 16 : 0; // how far outside the box the handles sit
  const handles = [
    { key: 'nw', x: '0%', y: '0%', dx: -out, dy: -out, cursor: 'nwse-resize' },
    { key: 'ne', x: '100%', y: '0%', dx: out, dy: -out, cursor: 'nesw-resize' },
    { key: 'se', x: '100%', y: '100%', dx: out, dy: out, cursor: 'nwse-resize' },
    { key: 'sw', x: '0%', y: '100%', dx: -out, dy: out, cursor: 'nesw-resize' },
    ...(el.type === 'text' ? [
      { key: 'e', x: '100%', y: '50%', dx: out, dy: 0, cursor: 'ew-resize', side: true },
      { key: 'w', x: '0%', y: '50%', dx: -out, dy: 0, cursor: 'ew-resize', side: true },
    ] : []),
  ];
  return (
    <div data-mobile-element-control={el.id} style={style}>
      <div style={{ position: 'absolute', inset: 0, outline: '2px solid var(--pink-500)' }} />
      {el.type==='color-fade' && !el.locked && !el.hidden &&
        <ColorFadeFeatherHandle key={el.id} el={el} viewportScale={scale}/>}
      {onMove && (bw < 56 || bh < 56) && (
        <div aria-hidden="true" style={{
          position: 'absolute', left: '50%', top: '50%',
          width: Math.max(bw, 56), height: Math.max(bh, 56),
          transform: 'translate(-50%,-50%)', pointerEvents: 'auto', touchAction: 'none',
        }}
          onTouchStart={(e) => { onMove(e); }}
          onPointerDown={(e) => { if (e.pointerType !== 'touch') onMove(e); }} />
      )}
      {handles.filter(h => !keepsAspectOnResize(el) || h.key.length === 2).map(h => (
        <button key={h.key} type="button" aria-label={`Resize ${h.key}`}
          style={{
            position: 'absolute', left: `calc(${h.x} + ${h.dx}px)`, top: `calc(${h.y} + ${h.dy}px)`,
            width: h.side ? 34 : 38, height: h.side ? 48 : 38,
            transform: 'translate(-50%,-50%)', padding: 0,
            background: 'transparent', border: 0, boxShadow: 'none',
            pointerEvents: 'auto',
            touchAction: 'none',
            cursor: h.cursor,
          }}
          onTouchStart={(e) => { e.stopPropagation(); onResize(h.key, e); }}
          onPointerDown={(e) => { if (e.pointerType !== 'touch') { e.stopPropagation(); onResize(h.key, e); } }}
        >
          <span aria-hidden="true" style={{
            position: 'absolute', left: '50%', top: '50%',
            width: h.side ? 6 : 10, height: h.side ? 16 : 10,
            transform: 'translate(-50%,-50%)',
            background: 'white', border: '1.5px solid var(--pink-500)',
            borderRadius: h.side ? 999 : 4, boxSizing: 'border-box',
            boxShadow: '0 1px 3px rgba(0,0,0,.2)', pointerEvents: 'none',
          }} />
        </button>
      ))}
    </div>
  );
}

function MobileRibbon({ label, children, end }) {
  const rail=meR(null);
  React.useLayoutEffect(()=>{
    const node=rail.current;
    if(!node)return;
    const measure=()=>{
      const max=node.scrollWidth-node.clientWidth;
      node.dataset.moreLeft=String(node.scrollLeft>2);
      node.dataset.moreRight=String(node.scrollLeft<max-2);
    };
    const scroll=e=>{
      if(e.ctrlKey||e.metaKey||e.deltaX||node.scrollWidth<=node.clientWidth||!node.closest('.studio-wide'))return;
      e.preventDefault();
      node.scrollLeft+=e.deltaY;
    };
    node.addEventListener('wheel',scroll,{passive:false});
    const observer=new ResizeObserver(measure);
    observer.observe(node);
    observer.observe(node.firstElementChild);
    node.addEventListener('scroll',measure,{passive:true});
    measure();
    return ()=>{observer.disconnect();node.removeEventListener('wheel',scroll);node.removeEventListener('scroll',measure);};
  },[]);
  return (
    <div className="mobile-ribbon" role="toolbar" aria-label={label}>
      <div ref={rail} className="mobile-ribbon-scroll" data-ribbon-scroll>
        <div className="mobile-ribbon-items">{children}</div>
      </div>
      {end}
    </div>
  );
}

function MobileElementsLibrary({tool,onChoose,onClose,onConfigureFade}){
  if(tool==='elements')return <MobileRibbon label="Elements choices" end={<MobileRibbonClose onClose={onClose} label="Close Elements"/>}>
    <AddColorFadeButton onConfigure={onConfigureFade}/>
    {[['frames','frames','Frames'],['shapes','shapes','Shapes']].map(([id,icon,label])=>
      <button type="button" key={id} className="mobile-ribbon-tool" onClick={()=>onChoose(id)}><Icon name={icon} size={20}/><span>{label}</span></button>)}
  </MobileRibbon>;
  return <MobileAssetGallery key={tool} tool={tool} onBack={tool==='icons'?undefined:()=>onChoose('elements')} onClose={onClose} onConfigureFade={onConfigureFade}/>;
}

function MobileAssetGallery({inline=false,tool,onBack,onClose,onConfigureFade}){
  const [expanded,setExpanded]=meS(false),[name,setName]=meS('');
  const touch=meR(null),hold=meR(null),hide=meR(null),held=meR(false);
  const title={icons:'Illustrations',images:'Images',shapes:'Shapes',frames:'Frames'}[tool];
  const cancel=()=>clearTimeout(hold.current);
  meE(()=>()=>{cancel();clearTimeout(hide.current);},[]);
  const start=e=>{
    if(e.touches.length!==1){touch.current=null;cancel();return;}
    const grid=e.target.closest('.asset-grid');
    const {clientX:x,clientY:y}=e.touches[0];
    touch.current={x,y,grid,top:!grid?.scrollTop};
  };
  const finish=e=>{
    const origin=touch.current;
    touch.current=null;
    if(!origin||tool==='frames')return;
    const finger=e.changedTouches[0],dy=finger.clientY-origin.y;
    if(Math.abs(dy)<44||Math.abs(dy)<Math.abs(finger.clientX-origin.x)*1.5)return;
    if(dy<0)setExpanded(true);
    else if(origin.top)setExpanded(false);
  };
  const toolbar=({search,filters,upload,busy,status}={})=><><div className="asset-tools">
    {onBack&&<button type="button" aria-label="Back to Elements" onClick={onBack}><Icon name="arrow_left" size={17}/></button>}
    {search||<strong>{title}</strong>}
    {upload&&<button type="button" disabled={busy} className="asset-upload" onClick={upload}
      aria-label={busy?'Uploading':'Upload '+title.toLowerCase()} title="Upload" aria-busy={busy}>
      {busy?'…':<Icon name="upload" size={19}/>}</button>}
    {tool!=='frames'&&<button type="button" aria-label={expanded?'Collapse gallery':'Expand gallery'} aria-expanded={expanded} onClick={()=>setExpanded(v=>!v)}><Icon name={expanded?'chevron_dn':'chevron_u'} size={16}/></button>}
    <button type="button" aria-label={'Done adding '+title.toLowerCase()} onClick={onClose}><Icon name="check" size={18}/></button>
    {status&&<small key={status} role="status">{status}</small>}
  </div>{filters}</>;
  const Container=inline?InlineAssetPanel:MobileLibraryDrawer;
  return <Container title={title} compact verticalArt={tool==='icons'&&expanded} onClose={onClose}>
    <div className="asset-gallery" data-gallery={tool} data-expanded={expanded&&tool!=='frames'}
      onTouchStart={start} onTouchEnd={finish} onTouchCancel={()=>{touch.current=null;cancel();}}
      onPointerDown={e=>{
        cancel();held.current=false;setName('');
        const button=e.target.closest('.illustration-choice');
        if(!button||tool==='icons')return;
        hold.current=setTimeout(()=>{
          held.current=true;setName(button.title);clearTimeout(hide.current);
          hide.current=setTimeout(()=>setName(''),1800);
        },450);
      }}
      onPointerMove={e=>{const t=touch.current;if(t&&Math.hypot(e.clientX-t.x,e.clientY-t.y)>8)cancel();}}
      onPointerUp={cancel} onPointerCancel={cancel}
      onContextMenu={e=>{if(e.target.closest('.illustration-choice'))e.preventDefault();}}
      onClickCapture={e=>{if(held.current&&e.target.closest('.illustration-choice')){e.preventDefault();e.stopPropagation();held.current=false;}}}>
      {tool==='icons'?<IconsPanel gallery={toolbar} compactArt={!inline&&!expanded}/>:
       tool==='images'?<ImagesPanel gallery={toolbar}/>:
       tool==='shapes'?<ShapesPanel gallery={toolbar} onConfigureFade={onConfigureFade}/>:<FramesPanel gallery={toolbar}/>}
      {name&&<output className="asset-name">{name}</output>}
    </div>
  </Container>;
}

function InlineAssetPanel({children}){
  const drop=e=>{
    e.preventDefault();
    const input=e.currentTarget.querySelector('input[type=file]');
    if(!input||input.disabled)return;
    const images=new DataTransfer();
    for(const file of e.dataTransfer.files)if(file.type.startsWith('image/'))images.items.add(file);
    if(!images.files.length)return;
    input.files=images.files;
    input.dispatchEvent(new Event('change',{bubbles:true}));
  };
  return <div className="wide-gallery" onDragOver={e=>e.preventDefault()} onDrop={drop}>{children}</div>;
}

function MobileInsertLibrary({tool,onClose}){
  const {state}=useStore();
  const [ctaOpen,setCtaOpen]=meS(false);
  const canvas=activeCanvas(state),project=activeProject(state);
  if(tool==='text'&&ctaOpen)return <MobileDesignPicker title="CTA presets" onClose={()=>setCtaOpen(false)}>
    <MobileCtaWording canvas={canvas}/>
  </MobileDesignPicker>;
  if(tool==='text')return <MobileTextPresets onCta={isMobileClosingSlide(canvas,project)?()=>setCtaOpen(true):undefined}/>;
  return <MobileAssetGallery tool="images" onClose={onClose}/>;
}

function MobileImageSizeTool({el}){
  const {state,dispatch}=useStore(),canvas=activeCanvas(state),{live,done}=useLiveElementEdit(el.id);
  const logo=isBrandLogo(el),square=logo||isSquareFrame(el),art=isIllustration(el),size=square?brandLogoSize(el):art?illustrationSize(el):el.w,max=Math.max(Math.max(canvas.w,canvas.h)*1.2,size);
  const patch=v=>square?brandLogoSizePatch(el,v):art?illustrationSizePatch(el,v):photoSizePatch(el,v);
  const set=v=>dispatch({type:'update-element',id:el.id,patch:patch(clamp(v,10,max))});
  const reset=square?brandLogoSizePatch(el):art?illustrationSizePatch(el):null;
  return <div className="mobile-photo-size-controls"><MobileControlSlider label={el.type==='frame'?'Frame size':'Image size'} valueLabel={logo?'Logo size':el.type==='frame'?'Frame size value':'Image size value'} value={size} min={10} max={max} step={2} onLive={v=>live(patch(v))} onDone={done} onSet={set}/>{reset&&(Math.abs(reset.w-el.w)>.01||Math.abs(reset.h-el.h)>.01)&&<button className="mobile-ribbon-tool" onClick={()=>dispatch({type:'update-element',id:el.id,patch:reset})}>Reset proportions</button>}</div>;
}

function MobileLibraryDrawer({title,compact=false,verticalArt=false,onClose,onDismiss=onClose,onBack,closeLabel='Collapse '+title,closeIcon='chevron_dn',children}){
  const ref=meR(null),id=React.useId();
  const viewport=()=>{
    const vv=window.visualViewport,height=vv?.height||window.innerHeight,top=vv?.offsetTop||0,width=vv?.width||window.innerWidth,left=vv?.offsetLeft||0;
    const field=document.activeElement;
    const typing=!!field?.matches('textarea,input:not([type]),input[type="text"],input[type="search"],input[type="number"],[contenteditable="true"]');
    // Safari can resize both viewports or pan before the keyboard finishes opening.
    // Keep asset search independent of the ribbon throughout that transition.
    const searching=compact&&field?.type==='search'&&!!ref.current?.contains(field);
    const keyboard=searching||(typing&&!!ref.current?.contains(field)&&window.innerHeight-height>100);
    const ribbon=document.querySelector('.studio-wide') ? top+height : (document.querySelector('.mobile-ribbon-context')||document.querySelector('.mobile-ribbon-dock'))?.getBoundingClientRect().top??top+height;
    // Typing gets the space above the keyboard, independent of the moving canvas/ribbon.
    const anchor=keyboard?top+height-8:Math.min(top+height-8,Math.max(top+Math.min(100,height-16),ribbon-6));
    return {height,top,left,anchor,keyboard,searching,panelWidth:Math.min(576,width-(width<640?16:0)),panelLeft:left+(width-Math.min(576,width-(width<640?16:0)))/2,maxHeight:keyboard?Math.max(0,height-16):Math.max(0,Math.min(height*.56,anchor-top-8))};
  };
  const [view,setView]=meS(viewport);
  meE(()=>{
    let frame;
    const resize=()=>{cancelAnimationFrame(frame);frame=requestAnimationFrame(()=>setView(previous=>{const next=viewport();return Object.keys(next).every(key=>next[key]===previous[key])?previous:next;}));};
    const dialog=ref.current;
    // Opening Art is for browsing. Only an explicit search tap should type.
    if(compact)dialog.setAttribute('autofocus','');
    dialog.showModal();resize();
    window.visualViewport?.addEventListener('resize',resize);window.visualViewport?.addEventListener('scroll',resize);window.addEventListener('resize',resize);
    window.addEventListener('scroll',resize);
    document.addEventListener('focusin',resize);document.addEventListener('focusout',resize);
    const observer=typeof ResizeObserver==='function'?new ResizeObserver(resize):null;
    for(const node of [document.getElementById('root'),document.querySelector('.mobile-ribbon-context')])if(node)observer?.observe(node);
    return()=>{cancelAnimationFrame(frame);observer?.disconnect();window.visualViewport?.removeEventListener('resize',resize);window.visualViewport?.removeEventListener('scroll',resize);window.removeEventListener('resize',resize);window.removeEventListener('scroll',resize);document.removeEventListener('focusin',resize);document.removeEventListener('focusout',resize);dialog.close();};
  },[]);
  // Pin search to the visible top. iOS can pan the viewport without changing
  // innerHeight, leaving a bottom-positioned dialog behind the keyboard.
  const searchInset='max(8px, env(safe-area-inset-top, 0px))';
  const art=compact&&title==='Illustrations';
  const pinned=verticalArt||(!art&&view.searching);
  const inset=verticalArt?'max(12px, env(safe-area-inset-top, 0px), 10svh)':searchInset;
  const anchor=art?Math.min(view.anchor,view.top+view.height-(window.innerHeight-view.height>100?56:8)):view.anchor;
  const space=verticalArt
    ? `min(78svh, max(0px, calc(${view.height}px - ${inset} - ${view.searching?56:12}px)))`
    : view.searching
    ? `max(0px, calc(${view.height}px - ${searchInset} - 60px))`
    : view.maxHeight+'px';
  return <dialog ref={ref} data-art={art} data-art-modal={verticalArt} aria-labelledby={compact?undefined:id} aria-label={compact?title:undefined} className={compact?"mobile-library-drawer asset-dialog":"mobile-library-drawer"} data-keyboard-open={view.keyboard} onPointerDown={e=>{if(e.target!==e.currentTarget)return;const r=e.currentTarget.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)onDismiss();}} style={{'--asset-space':space,top:pinned?`calc(${view.top}px + ${inset})`:anchor,transform:pinned?'none':'translateY(-100%)',bottom:'auto',left:view.panelLeft,right:'auto',width:view.panelWidth,height:verticalArt||view.keyboard&&!compact?space:'auto',maxHeight:space}} onCancel={e=>{e.preventDefault();onClose();}}>
    {!compact&&<header>
      {onBack&&<button type="button" className="mobile-ribbon-pin" aria-label="Back to Elements" onClick={onBack}><Icon name="arrow_left" size={18}/></button>}
      <h2 id={id}>{title}</h2>
      <button type="button" className="mobile-ribbon-pin" aria-label={closeLabel} title={closeLabel} onClick={onClose}><Icon name={closeIcon} size={20}/></button>
    </header>}
    <div className="mobile-library-drawer-body">{children}</div>
  </dialog>;
}

function MobileLibraryStrip({title,onExpand,onClose,children,extra}){
  return <section className="mobile-ribbon-panel mobile-library-strip" aria-label={title+' controls'}><div className="mobile-library-strip-row"><div className="mobile-library-scroll" aria-label={title+' choices'}>{children}</div>{onExpand&&<button className="mobile-ribbon-pin mobile-library-expand" aria-label={'Expand '+title+' library'} title="Full library" onClick={onExpand}><Icon name="chevron_u" size={20}/></button>}</div>{extra}</section>;
}

function MobileFontLibrary({el,onClose,onPick}){
  const {state,dispatch}=useStore(),[open,setOpen]=meS(false),[search,setSearch]=meS(''),[category,setCategory]=meS('all'),[error,setError]=meS(''),seq=meR(0),latest=meR(null);latest.current={state,el};
  meE(()=>()=>{seq.current++;latest.current=null;},[]);
  const choicesRef=meR(null);
  React.useLayoutEffect(()=>{
    const list=choicesRef.current?.closest('.mobile-library-scroll');
    if(!list)return;
    const box=list.getBoundingClientRect(),item=choicesRef.current.getBoundingClientRect();
    if(item.bottom>box.bottom||item.top<box.top)list.scrollTop+=item.top-box.top-(box.height-item.height)/2;
  },[el.id]);
  const pick=async family=>{
    const request=++seq.current;
    setError('');
    try{
      if(onPick){await onPick(family);return;}
      const patch=await fontChangePatch(el,family),current=latest.current;
      if(request!==seq.current||!current)return;
      const live=activeCanvas(current.state)?.elements.find(e=>e.id===el.id);
      if(!live||live.locked)return;
      dispatch({type:'update-element',id:el.id,patch:{...patch,fontWeight:nearestWeight(family,live.fontWeight)}});

    }catch(e){if(latest.current&&request===seq.current)setError('Could not load this font. Try again.');}
  };
  const choices=ALL_FONT_OPTIONS.filter(f=>(category==='all'||f.kind===category)&&(f.family+' '+f.label).toLowerCase().includes(search.toLowerCase()));
  const button=(f,inline=false)=><button ref={inline&&el.fontFamily===f.family?choicesRef:null} key={f.family} className="mobile-font-choice" aria-label={'Use font '+f.family} aria-pressed={el.fontFamily===f.family} disabled={el.locked} style={{fontFamily:'"'+f.family+'", sans-serif'}} onClick={()=>pick(f.family)}>{f.label}</button>;
  return <><MobileLibraryStrip title="Font" onExpand={()=>setOpen(true)} onClose={onClose} extra={!open&&error&&<p role="alert">{error}</p>}>{ALL_FONT_OPTIONS.map(f=>button(f,true))}</MobileLibraryStrip>{open&&<MobileLibraryDrawer title="Font library" onDismiss={onClose} onClose={()=>setOpen(false)}><div className="mobile-library-search"><input type="search" className="text-input" aria-label="Search fonts" placeholder="Search fonts" value={search} onChange={e=>setSearch(e.target.value)}/><select className="pk-select" aria-label="Font category" value={category} onChange={e=>setCategory(e.target.value)}><option value="all">All fonts</option>{FONT_GROUPS.map(g=><option key={g.kind} value={g.kind}>{g.label}</option>)}</select></div><div className="mobile-font-library-grid">{choices.map(f=>button(f))}</div>{!choices.length&&<p>No matching fonts.</p>}{error&&<p role="alert">{error}</p>}</MobileLibraryDrawer>}</>;
}

function MobileColourLibrary({el,onClose,onPick,field='color',title='Colour'}){
  const {state,dispatch}=useStore(),[open,setOpen]=meS(false),original=meR(el[field]);
  const colors=[...new Set([...(state.brand.colors||BRAND_PALETTE),...PLUM_SAGE_PALETTE,...NEUTRAL_PALETTE,...COMPLEMENT_PALETTE,...(field==='stroke'||field==='iconAccent'?['transparent']:[]),original.current,el[field]])].filter(Boolean);
  const change=color=>{if(onPick){onPick(color);return;}if(!el.locked)dispatch({type:'update-element',id:el.id,patch:{[field]:color}});};
  return <><MobileLibraryStrip title={title} onExpand={()=>setOpen(true)} onClose={onClose}><button className="mobile-library-custom" aria-label={el.type==='text'?'Custom text colour':'Custom '+title.toLowerCase()+' colour'} onClick={()=>setOpen(true)}>+</button>{colors.map(color=><button key={color} className="mobile-library-swatch" style={{background:color}} aria-label={(el.type==='text'?'Text colour':title)+' '+color} aria-pressed={el[field]?.toLowerCase()===color.toLowerCase()} disabled={el.locked} onClick={()=>change(color)}/>)}</MobileLibraryStrip>{open&&<MobileLibraryDrawer title={title+' library'} onDismiss={onClose} onClose={()=>setOpen(false)}><ColorPicker value={el[field]||'#000000'} onChange={change}/></MobileLibraryDrawer>}</>;
}

function MobileRibbonClose({onClose, label}) {
  return <button type="button" className="mobile-ribbon-pin mobile-design-close" aria-label={label} onClick={onClose}><Icon name="x" size={18}/></button>;
}

function MobileDesignPicker({ title, onClose, headerChoices, children }) {
  return <section className="mobile-ribbon-panel mobile-design-picker" aria-label={title}>
    <header>{!headerChoices&&<strong>{title}</strong>}{headerChoices}<button type="button" className="mobile-ribbon-pin" onClick={onClose}>Done</button></header>
    <div className="mobile-ribbon-panel-body">{children}</div>
  </section>;
}

const MOBILE_EVERYDAY_LAYOUTS=[...MIDDLE_TEMPLATES,...KIT_COVERS];

function isMobileClosingSlide(canvas,project){
  return !!canvas&&(canvas.slideKind==='cta'||canvas.standardCta||
    (project?.canvases.length>1&&project.canvases.at(-1)?.id===canvas.id&&
      (!canvas.slideKind||(canvas.slideKind==='content'&&window.isPreparedQaClosing?.(canvas)))));
}

function mobileLayoutChoices(tab,kind,canvas,project){
  const all=kind==='content'?MOBILE_EVERYDAY_LAYOUTS:kind==='hook'
    ?studioMasterChoices('hook',OCCASION_COVERS)
    :studioMasterChoices('cta',[...CLOSING_LAYOUTS,...OCCASION_CLOSINGS]);
  if(tab==='all')return all;
  const words=canvas.elements.filter(e=>isContentText(e)&&!e.hidden);
  const title=words.find(e=>slideFontRole(e,canvas)==='heading')||words[0];
  const heading=title?.text||'';
  const body=words.filter(e=>e!==title).map(e=>e.text).join('\n');
  if(kind==='content'){
    const first=/\b(vs|versus|compare|difference|or)\b/i.test(heading)?'middle-compare'
      :/\bsteps?\b|(?:^|\n)\s*(?:\d+[.)]|[-•])\s/i.test(heading+'\n'+body)?'middle-steps'
      :body.length>100?'middle-explanation':'middle-education';
    return [...MIDDLE_TEMPLATES].sort((a,b)=>Number(b.id===first)-Number(a.id===first));
  }
  const settings=project.contentWorkspaceSettings||{};
  const hints=libraryLayoutHints({title:kind==='hook'?heading:project.name});
  const ids=rankedLayouts(kind,heading,body,{...hints,...settings,topicId:canvas.topicId||settings.topicId||hints.topicId});
  return [...new Set(ids)].map(id=>all.find(item=>item.id===id)).filter(Boolean).slice(0,4);
}

function MobileLayoutThumbnail({canvas,brand,layout,kind,palette}){
  const preview=React.useMemo(()=>{
    if(layout.saved)return resizeSlideToFit(layout.saved,canvas);
    if(!layout.look)return templatePreview(canvas,brand,layout);
    const sample=canvas.elements.some(el=>isContentText(el)&&!el.hidden&&!el.qaCoverBadge)
      ? canvas
      : {...canvas,elements:[...canvas.elements,newElement('text',{__role:'heading',textStyle:'h1',text:'Your heading'})]};
    return renderExistingContentLayout(sample,brand,layout,kind,palette);
  },[canvas,brand,layout,kind,palette]);
  return preview?<MiniPreview canvas={preview} fluid/>:null;
}

function LayoutCategories({categories,active,onChoose}){
  const rail=React.useRef(null);
  React.useLayoutEffect(()=>{
    const row=rail.current,button=row.querySelector('[aria-pressed=true]');
    if(!button)return;
    const edge=row.getBoundingClientRect(),item=button.getBoundingClientRect();
    if(item.left<edge.left)row.scrollLeft+=item.left-edge.left-10;
    if(item.right>edge.right)row.scrollLeft+=item.right-edge.right+10;
  },[active]);
  return <div ref={rail} className="mobile-style-drawer-tabs layout-categories" role="group" aria-label="Layout category">
    {categories.map(([id,label])=><button type="button" key={id} aria-pressed={id===active}
      onClick={()=>onChoose(id)}>{label}</button>)}
  </div>;
}

function MobileSlideLayout({canvas,project,onClose,wide=false}){
  const {state,dispatch}=useStore();
  const [tab,setTab]=meS(wide?'recommended':'all');
  const [error,setError]=meS(false);
  const closing=isMobileClosingSlide(canvas,project);
  const cover=!closing&&canvas.slideKind!=='content'&&canvas.id===project.canvases[0].id;
  const kind=closing?'cta':cover?'hook':'content';
  const [pending,setPending]=meS(null);
  // Keep suggestions slide-specific, but make every collection reachable.
  const [collection,setCollection]=meS(kind);
  const collections=React.useMemo(()=>[
    ['hook','Covers',mobileLayoutChoices('all','hook',canvas,project)],
    ['content','Middle slides',MOBILE_EVERYDAY_LAYOUTS],
    ['cta','CTA',mobileLayoutChoices('all','cta',canvas,project)],
    ['starter','Starters',[...STARTER_TEMPLATES,...TEMPLATES].map(starter=>({
      id:'starter-'+starter.name,name:starter.name,starter
    }))],
    ['saved','My templates',(state.templates||[]).flatMap(template=>
      (template.canvases||[]).map((saved,i)=>({
        id:'saved-'+template.id+'-'+saved.id,name:template.name+' · '+(i+1),saved
      })))],
  ],[state.templates,canvas,project]);
  const suggested=mobileLayoutChoices('recommended',kind,canvas,project);
  const categories=[
    ['recommended','Suggested',suggested],
    ...collections.map(([id,label,items])=>[id,({content:'Content',saved:'Saved'})[id]||label,items])
  ].filter(([, ,items])=>items.length);
  const active=tab==='recommended'?'recommended':collection;
  const choices=tab==='recommended'?suggested:collections.find(([id])=>id===collection)[2];
  const templateKind=!wide&&tab==='all'?collection:kind;
  const renderKind=tab==='all'&&collection==='content'?'content':kind;
  const colours=CONTENT_LOOKS.filter(look=>look.id!=='blank');
  const chosenColour=colours.find(look=>look.id===canvas.colourLookId);
  const activeLayout=canvas.mobileLayoutId||canvas.occasionLayoutId||canvas.closingLayoutId;
  function apply(layout,useText=false){
    if(layout.id==='middle-steps'){
      const words=useText?canvas.elements.filter(e=>isContentText(e)&&!e.hidden&&!e.locked&&e.text?.trim()):[];
      try{
        if(applySteps(dispatch,project,canvas,stepPages(canvas,words)))setPending(null);
      }catch(error){alert(error.message);}
      return;
    }
    const preview=layout.saved?resizeSlideToFit(structuredClone(layout.saved),canvas):layout.look
      ? renderExistingContentLayout(canvas,state.brand,layout,renderKind,chosenColour)
      : templatePreview(canvas,state.brand,layout,useText);
    if(!preview){setError(true);return;}
    const topic=kitTopics(state.brand).find(t=>t.id===canvas.topicId);
    const styled=layout.look&&topic?topicSlide(preview,topic,renderKind):preview;
    dispatch({type:'update-canvas',id:canvas.id,patch:{
      bg:styled.bg,elements:layout.saved?styled.elements.map(el=>({...el,id:uid()})):styled.elements,contentLook:styled.contentLook,
      mobileLayoutId:layout.id,colourLookId:layout.look?(chosenColour?.id??null):null,
      occasionLayoutId:styled.occasionLayoutId,closingLayoutId:styled.closingLayoutId,
    }});
    dispatch({type:'set-selection',ids:[]});
    setError(false);
    setPending(null);
  }
  if(pending)return <div className="mobile-ribbon-context mobile-design-context">
    <MobileDesignPicker title="Preview" onClose={onClose} headerChoices={
      <button type="button" className="mobile-ribbon-tool" onClick={()=>setPending(null)}>← Layouts</button>}>
      <div style={{display:'flex',alignItems:'center',justifyContent:'center',gap:16}}>
        <div style={{width:'min(38vw, 17vh)',aspectRatio:canvas.w+'/'+canvas.h}}>
          <MobileLayoutThumbnail canvas={canvas} brand={state.brand} layout={pending} kind={renderKind} palette={chosenColour}/>
        </div>
        <div style={{display:'grid',gap:8}}>
          <button type="button" className="btn btn-primary" onClick={()=>apply(pending)}>{pending.saved?'Use this slide':pending.look?'Apply layout':'Use original'}</button>
          {!pending.saved&&!pending.look&&!originalCta(pending.id)&&<button type="button" className="btn btn-tonal" onClick={()=>apply(pending,true)}>{templateKind==='hook'&&pending.studioMaster?'Use my hook':'Use my text'}</button>}
        </div>
      </div>
      {error&&<p role="alert">Could not apply this layout.</p>}
    </MobileDesignPicker>
  </div>;
  return <div className="mobile-ribbon-context mobile-design-context">
    <MobileDesignPicker title="Layout" onClose={onClose} headerChoices={
      !wide?<LayoutCategories categories={categories} active={active} onChoose={id=>{
        setTab(id==='recommended'?'recommended':'all');
        if(id!=='recommended')setCollection(id);
        setError(false);
      }}/>:<div className="mobile-style-drawer-tabs" role="group" aria-label="Layout category">
        {[['recommended','Recommended'],['all','All layouts']].map(([id,label])=><button type="button" key={id}
          aria-pressed={tab===id} onClick={()=>{setTab(id);setError(false);}}>{label}</button>)}
      </div>}>
      {wide&&tab==='all'&&<select className="studio-collection" aria-label="Template collection" value={collection}
        onChange={e=>{setCollection(e.target.value);setError(false);}}>
        {collections.map(([id,label,items])=><option key={id} value={id}>{label} ({items.length})</option>)}
      </select>}
      {!choices.length&&<p>{tab==='recommended'?'Open All layouts to choose a template.':'Use Save as template in the design menu to add slides here on this device.'}</p>}
      <div className="mobile-layout-rail" key={canvas.id+tab+collection} aria-label="Layout thumbnails">
        {choices.map(layout=><button type="button" key={layout.id} className="mobile-layout-thumb"
          aria-label={layout.shortName||layout.name} title={layout.shortName||layout.name}
          aria-pressed={activeLayout===layout.id} onClick={()=>{setError(false);if(layout.look&&kind==='content')apply(layout);else setPending(layout);}}>
          <MobileLayoutThumbnail canvas={canvas} brand={state.brand} layout={layout} kind={renderKind} palette={chosenColour}/>
        </button>)}
      </div>
      {error&&<p role="alert">This layout couldn’t be applied.</p>}
    </MobileDesignPicker>
  </div>;
}

function MobileCtaWording({canvas}){
  const {state,dispatch}=useStore();
  const [draft,setDraft]=meS(null),[error,setError]=meS(false);
  const targets=ctaPresetTargets(canvas,true);
  const current={eyebrow:targets.eyebrow?.text||'',title:targets.title?.text||'',body:targets.body?.text||''};
  const apply=preset=>{
    const elements=ctaPresetElements(canvas,state.brand,preset,true);
    if(!elements){setError(true);return;}
    dispatch({type:'update-canvas',id:canvas.id,patch:{elements}});
    setError(false);
    setDraft(null);
  };
  return <div className="mobile-cta-wording">
    {draft?<form className="mobile-cta-fields" onSubmit={event=>{event.preventDefault();apply(draft);}}>
      {[['eyebrow','Eyebrow'],['title','Heading'],['body','Supporting text']].map(([key,label])=>
        <label key={key}>{label}
          <textarea rows={key==='body'?3:1} value={draft[key]} onChange={event=>setDraft({...draft,[key]:event.target.value})}/>
        </label>)}
      <div className="mobile-cta-actions">
        <button type="button" onClick={()=>{setDraft(null);setError(false);}}>Cancel</button>
        <button type="submit">Save wording</button>
      </div>
    </form>:<>
      {CTA_TEXT_PRESETS.map(preset=>{
        const applied=Object.keys(current).every(key=>current[key]===preset[key]);
        return <button className="mobile-cta-row" key={preset.id} type="button" aria-pressed={applied} onClick={()=>apply(preset)}>
          <span><strong>{{save:'Save this post',message:'Message me',shop:'Explore the shop'}[preset.id]||preset.label}</strong><small>{preset.title}</small></span>
          {applied&&<Icon name="check" size={16}/>}
        </button>;
      })}
      <button className="mobile-cta-row" type="button" onClick={()=>{setDraft(current);setError(false);}}>Edit wording<Icon name="chevron_r" size={16}/></button>
    </>}
    {error&&<p role="alert">The wording could not fit or the CTA text is locked.</p>}
  </div>;
}

function MobileSlideTextFonts() {
  const { state,dispatch } = useStore();
  const canvas = activeCanvas(state),project = activeProject(state);
  const [allSlides,setAllSlides] = meS(false);
  const fontRequest = meR(0);
  meE(()=>()=>{fontRequest.current++;},[canvas.id]);
  const targetSlides = allSlides ? project.canvases : [canvas];
  const setFont = async (role, family) => {
    const request = ++fontRequest.current;
    const samples = new Map();
    for (const slide of targetSlides) {
      for (const el of slide.elements) {
        if (slideFontRole(el,slide)!==role || el.locked || el.fontFamily===family) continue;
        const key = [family, nearestWeight(family, el.fontWeight), !!el.italic].join('|');
        if (!samples.has(key)) samples.set(key, [el, family]);
      }
    }
    await Promise.all([...samples.values()].map(([el, family])=>fontChangePatch(el,family)));
    if (request===fontRequest.current) dispatch({type:'set-slide-text-font',fonts:{[role]:family},canvasId:canvas.id,allSlides});
  };

  return <div className="mobile-design-panel">
    <SlideScopeChip allSlides={allSlides} onToggle={()=>setAllSlides(value=>!value)} disabled={project.canvases.length<2}/>
    <div className="mobile-text-style-fields">
      {[['heading','Heading font'],['body','Body font']].map(([role,label])=>{
        const targets = targetSlides.flatMap(slide=>slide.elements
          .filter(el=>!el.locked && slideFontRole(el,slide)===role));
        const family = targets[0]?.fontFamily;
        const selected = family && targets.every(el=>el.fontFamily===family) ? family : '';
        return <label key={role}>{label}
          <select className="pk-select" value={selected} disabled={!targets.length} onChange={event=>setFont(role,event.target.value)}>
            {!selected && <option value="" disabled>{targets.length ? 'Mixed fonts' : 'No editable '+role+' text'}</option>}
            {selected && !ALL_FONT_OPTIONS.some(font=>font.family===selected) && <option value={selected}>{selected}</option>}
            {ALL_FONT_OPTIONS.map(font=><option key={font.family} value={font.family}>{font.family}</option>)}
          </select>
        </label>;
      })}
    </div>
  </div>;
}

// Rank subjects by the question first. Series names and generic CTA copy
// are deliberately absent. Each pair is a cover and a softer reading colour.
const studioSchemes = {
  sage:['#C4D1B7','#F2F7F0'], forest:['#31513C','#EEF3EA'],
  plum:['#78265F','#FFF9FC'], lilac:['#F4EEFA','#FFF9FC'],
  berry:['#54284A','#F4EEFA'], blush:['#F1CFEA','#FFF9FC'],
  peach:['#FCE5D8','#FFF3EC'], cocoa:['#694632','#FFF8EE'],
  slate:['#314A65','#EEF3F8'], cream:['#FFF8EE','#FFF3EC']
};
const studioSubjects = [
  ['Washing & care',/\b(wash\w*|laundry|rinse\w*|rinsing|stain\w*|soak\w*|dry\w*|detergent\w*|clean\w*|fabric softener|soap)\b/g,'sage forest slate lilac'],
  ['First periods',/\b(first period|school\w*|daughter\w*|teen\w*|puberty|tween\w*)\b/g,'blush berry peach plum'],
  ['Absorbency',/\b(absorb\w*|leak\w*|heavy|heavier|flood\w*|overnight|gush\w*|flow)\b/g,'plum lilac slate blush'],
  ['Fit & comfort',/\b(fit\w*|shift\w*|slip\w*|bunch\w*|siz\w*|longer|length|width|wings?|coverage|asym\w*|comfort\w*|underwear|place|rash\w*)\b/g,'lilac berry sage slate'],
  ['Getting started',/\b(first cloth|beginner\w*|start\w*|new to|which side|against (your |my )?skin|how to wear|switch\w*)\b/g,'blush plum sage forest'],
  ['Planning',/\b(how many|stash|travel\w*|packs?|how often|chang\w*|budget\w*|cost\w*|sav(e|ing)s?)\b/g,'peach cocoa sage slate'],
  ['Behind the scenes',/\b(sew\w*|stitch\w*|handmade|making|made to order|make pads|behind the scenes|threads?)\b/g,'cream cocoa blush forest'],
  ['Fabrics & prints',/\b(fabric\w*|prints?|patterns?|cotton|hemp|bamboo|backers?|toppers?|materials?)\b/g,'sage berry peach forest'],
  ['Markets & events',/\b(pop[- ]?up|markets?|bazaar\w*|booth|events?)\b/g,'forest cream plum blush'],
  ['Orders & stock',/\b(orders?|stock|shipping|delivery|parcel\w*|shop|custom|dispatch\w*)\b/g,'peach plum blush cocoa'],
];
function studioSuggestions(project,projects){
  const words=c=>c.elements.filter(e=>!e.hidden&&isContentText(e)).map(e=>e.text).join(' ').toLowerCase();
  const [first,...rest]=project.canvases;
  const question=words(first);
  const body=rest.filter(c=>!c.standardCta&&c.slideKind!=='cta'&&!ctaArtwork(c)).map(words).join(' ');
  const fallback=[project.name,project.caption].join(' ').toLowerCase();
  let subject='Wonder Pads', keys='blush forest lilac plum sage slate peach cocoa', best=0;
  for(const [label,pattern,choices] of studioSubjects){
    const hits=text=>new Set(text.match(pattern)).size;
    const score=hits(question)*10+Math.min(6,hits(body)*2)+Math.min(1,hits(fallback));
    if(score>best){best=score;subject=label;keys=choices;}
  }
  const recent=projects.filter(p=>p.id!==project.id&&p.canvases?.[0]?.bg?.type==='color')
    .sort((a,b)=>b.updatedAt-a.updatedAt).map(p=>String(p.canvases[0].bg.value).toUpperCase()).filter(c=>/^#[A-F0-9]{6}$/.test(c)).slice(0,4);
  const rank=key=>{
    const colour=studioSchemes[key][0], index=recent.indexOf(colour);
    const dark=studioLuminance(colour)<.18;
    return (index<0?0:10-index)+(recent.length&&dark===(studioLuminance(recent[0])<.18)?1:0);
  };
  return {subject,pairs:keys.split(' ').sort((a,b)=>rank(a)-rank(b)).map(key=>studioSchemes[key])};
}

function SmartColours({project,canvas,state,dispatch,onClose}){
  const {subject,pairs}=meM(()=>studioSuggestions(project,state.projects),[project,state.projects]);
  const [index,setIndex]=meS(0), [busy,setBusy]=meS(false), [error,setError]=meS('');
  const [cover,middle]=pairs[index%pairs.length];
  const slides=project.canvases;
  const current=meR(project);
  current.current=project;
  meE(()=>()=>{current.current=null;},[]);
  async function apply(){
    setBusy(true);setError('');
    try{
      const changes=[];
      for(const [i,c] of slides.entries()){
        const art=ctaArtwork(c);
        if(!art&&c.bg?.type!=='color')continue;
        const bg=i===0||art||isMobileClosingSlide(c,project)?cover:middle;
        const ink=studioReadableInk(bg);
        const patch=art?await studioTintArtwork(art,bg,ink):null;
        changes.push({id:c.id,bg,ink,artId:art?.id,patch});
      }
      if(current.current!==project){
        setError('The post changed. Try again.');return;
      }
      if(!changes.length){setError('This post only has image or gradient backgrounds.');return;}
      dispatch({type:'apply-studio-colours',projectId:project.id,changes});
      onClose();
    }catch{setError('Couldn’t load the CTA artwork. No slides changed. Try again online.');}
    finally{setBusy(false);}
  }
  const topics=kitTopics(state.brand);
  return <div className="studio-smart">
    <strong aria-live="polite">{subject}</strong>
    <div className="studio-pair" aria-live="polite">
      {(slides.length===1?[[cover,'Slide']]:[[cover,'Cover & CTA'],[middle,'Content']]).map(([bg,label])=>
        <span key={label} style={{background:bg,color:studioReadableInk(bg)}} aria-label={label+' '+bg}>{label}</span>)}
    </div>
    {slides.some(c=>c.bg?.type!=='color'&&!ctaArtwork(c))&&<small>Image and gradient backgrounds stay as they are.</small>}
    <div className="studio-pair">
      <button className="btn btn-tonal" disabled={busy} onClick={()=>{setIndex(i=>i+1);setError('');}}>Shuffle</button>
      <button className="btn btn-primary" disabled={busy} onClick={apply}>{busy?'Applying…':slides.length===1?'Apply':'Apply to all'}</button>
    </div>
    {error&&<small role="alert">{error}</small>}
    {!!topics.length&&<select aria-label="Topic colours for all slides" disabled={busy} value={canvas.topicId||''}
      onChange={e=>dispatch({type:'set-topic-colours',topicId:e.target.value})}>
      <option disabled value="">Brand Kit colours · all slides</option>
      {topics.map(t=><option key={t.id} value={t.id}>{t.name} · all slides</option>)}
    </select>}
  </div>;
}

function MobileSlideBackground({ canvas, project, onClose }) {
  const { state, dispatch } = useStore();
  const cta=ctaArtwork(canvas);
  const [mode,setMode] = meS(cta?'cta':null);
  const cover=coverFill(project,canvas);
  const [contrast,setContrast]=meS(true);
  const showingCta=mode==='cta'||mode==='cta-cover';
  function matchCover(){
    // Never extend a cover match to unrelated slides, even after a bulk edit.
    setAllSlides(false);
    if(cta){setMode('cta-cover');return;}
    dispatch({type:'set-slide-background',canvasId:canvas.id,allSlides:false,
      bg:{type:'color',value:cover},replace:true,autoContrast:contrast});
  }
  const [allSlides,setAllSlides] = meS(false);
  const file = meR(null), uploadVersion = meR(0);
  meE(()=>()=>{uploadVersion.current++;},[]);
  const apply = (bg,replace=false) => dispatch({type:'set-slide-background',canvasId:canvas.id,allSlides,bg,replace,autoContrast:contrast});
  const choose = (type,value) => apply({type,value});
  const colors = [...new Set([...(state.brand.colors||BRAND_PALETTE),...CONTENT_LOOKS.filter(l=>l.id!=='blank').map(l=>l.bg),...BRAND_PALETTE,...NEUTRAL_PALETTE,...COMPLEMENT_PALETTE])];
  const swatch = (type,value,label) => <button type="button" key={type+value} aria-label={label}
    className={'mobile-bg-swatch' + (type==='image' ? ' mobile-bg-image' : '')}
    style={{background:type==='image'?'url("'+value+'") center/cover':value}}
    aria-pressed={canvas.bg?.type===type&&canvas.bg?.value===value} onClick={()=>choose(type,value)} />;

  function upload(event) {
    const image = event.target.files?.[0];
    event.target.value = '';
    if (!image) return;
    const request = ++uploadVersion.current;
    const reader = new FileReader();
    reader.onload = () => {
      if (request!==uploadVersion.current) return;
      dispatch({type:'add-upload',src:reader.result});
      choose('image',reader.result);
    };
    reader.readAsDataURL(image);
  }

  const florals = CONTENT_LOOKS.filter(look=>look.background);
  const uploads = [...new Set(state.uploads||[])].filter(src=>!florals.some(look=>look.background===src));
  const saved = (state.savedBackgrounds||[]).filter(bg=>bg.kind==='bg-only' &&
    !florals.some(look=>look.background===bg.bg.value) && (bg.bg.type==='image')===(mode==='images'));
  const choices = [['smart','Smart colours'],['fill','Fill'],['images','Image'],['floral','Floral backgrounds']];
  return <div className="mobile-ribbon-context mobile-design-context">
    {showingCta&&cta&&<MobileDesignPicker title="CTA colours" onClose={onClose}><CtaColours canvas={canvas} project={project} startWithCover={mode==='cta-cover'}/></MobileDesignPicker>}
    {mode==='smart'&&<MobileDesignPicker title="Smart colours" onClose={()=>setMode(null)}>
      <SmartColours project={project} canvas={canvas} state={state} dispatch={dispatch} onClose={onClose}/>
    </MobileDesignPicker>}
    {mode && mode!=='smart' && !showingCta && <MobileDesignPicker key={mode} title={choices.find(([id])=>id===mode)[1]} onClose={()=>setMode(null)}>
    <div className="mobile-design-panel">
    {mode==='images' ? <>
      <button type="button" className="btn btn-tonal" onClick={()=>file.current.click()}>Upload background image</button>
      <input ref={file} hidden type="file" accept="image/*" aria-label="Background image file" onChange={upload}/>
      <div className="mobile-bg-image-grid">{uploads.map((src,i)=>swatch('image',src,'Use background image '+(i+1)))}</div>
    </> : mode==='floral' ? <div className="mobile-floral-grid" aria-label="Wonder Pads floral backgrounds">
      {florals.map(look=><button type="button" key={look.id} className="mobile-floral-choice"
        aria-pressed={canvas.bg?.type==='image' && canvas.bg.value===look.background} onClick={()=>choose('image',look.background)}>
        <img src={look.background} alt="" loading="lazy"/><span>{look.name}</span>
      </button>)}
    </div> : <>
      {cover&&<button type="button" className="btn btn-tonal" onClick={matchCover}>
        <span aria-hidden="true" className="mobile-ribbon-swatch" style={{background:cover}}/> Match cover
      </button>}
      <label className="studio-contrast"><input type="checkbox" checked={contrast} onChange={e=>setContrast(e.target.checked)}/>Auto contrast for solid colours</label>
      <div className="mobile-bg-swatches" role="group" aria-label="Background fills">
        {colors.map(c=>swatch('color',c,'Background colour '+c))}
        {GRADIENTS.map((g,i)=>swatch('gradient',g,'Background gradient '+(i+1)))}
      </div>
      <label className="mobile-custom-fill">Custom colour<input type="color"
        value={/^#[0-9a-f]{6}$/i.test(canvas.bg?.value) ? canvas.bg.value : '#fdfbfc'}
        onChange={event=>choose('color',event.target.value)}/></label>
    </>}
    {['fill','images'].includes(mode) && !!saved.length && <section>
      <h3>Saved backgrounds</h3>
      <div className="mobile-bg-swatches">{saved.map(bg=><button type="button" key={bg.id}
        className="mobile-bg-swatch" style={{background:renderBg(bg.bg)}} aria-label={'Saved background '+bg.name}
        onClick={()=>apply(bg.bg,true)}/>)}</div>
    </section>}
    </div>
    </MobileDesignPicker>}
    <MobileRibbon label="Background tools" end={<MobileRibbonClose onClose={onClose} label="Close BG"/>}>
      {cta&&<button type="button" className="mobile-ribbon-tool" aria-expanded={showingCta} onClick={()=>setMode('cta')}>CTA colours</button>}
      {mode!=='smart'&&<SlideScopeChip allSlides={allSlides} onToggle={()=>setAllSlides(value=>!value)} disabled={project.canvases.length<2}/>}
      {choices.map(([id,label])=><button type="button" key={id} className="mobile-ribbon-tool"
        aria-expanded={mode===id} onClick={()=>setMode(value=>value===id ? null : id)}>{label}</button>)}
    </MobileRibbon>
  </div>;
}

function MobileTextPresets({onCta}){
  const {state,dispatch}=useStore(),canvas=activeCanvas(state);
  const presets=[
    ['qa-cover-badge','eyebrow','Q & A series badge','Q&A badge'],
    ['eyebrow','eyebrow','Eyebrow'],['h1','heading','Heading'],
    ['h2','sub','Subheading'],['body','body','Body text'],
  ];
  function add(style,role,label){
    if(style==='qa-cover-badge'){dispatch({type:'add-qa-cover-badge'});return;}
    const element=style==='eyebrow'?newEyebrowText(canvas):newElement('text',{
      ...SLIDE_TEXT_STYLES[style],text:label,textStyle:style,__role:role,x:86,y:canvas.h*.35,w:canvas.w-172,
    });
    dispatch({type:'add-element',element});
  }
  return <MobileRibbon label="Text choices" end={onCta&&
    <button type="button" className="mobile-ribbon-tool mobile-text-cta" onClick={onCta}>CTA presets</button>}>
    {presets.map(([style,role,label,caption=label])=><button key={style} type="button"
      className="mobile-ribbon-tool" aria-label={label} onClick={()=>add(style,role,label)}>{caption}</button>)}
  </MobileRibbon>;
}

function MobileAiTools({canvas,onClose}){
  const {state,dispatch}=useStore(),project=activeProject(state);
  const [allSlides,setAllSlides]=meS(false),[tone,setTone]=meS(false),[result,setResult]=meS(null),[busy,setBusy]=meS(false),[error,setError]=meS('');
  const request=meR(0),targets=slideWritingTargets(project,canvas.id,allSlides);
  meE(()=>{request.current++;setResult(null);setError('');setBusy(false);setTone(false);},[project.id,canvas.id,allSlides]);
  meE(()=>()=>{request.current++;},[]);
  const write=async(action)=>{
    const seq=++request.current;setBusy(true);setError('');setTone(false);setResult(null);
    try {
      const items=await aiWriteSlides({brand:state.brand,vocab:state.vocab,targets,action});
      if(seq===request.current){
        if(!items.length)setError('The wording is already the same. Try another action.');
        else setResult({projectId:project.id,canvasId:canvas.id,items});
      }
    } catch(e){if(seq===request.current)setError(e.message||'Could not revise this text.');}
    finally{if(seq===request.current)setBusy(false);}
  };
  const apply=()=>{
    const stale=state.activeProjectId!==result.projectId||project.activeCanvasId!==result.canvasId||result.items.some(item=>{
      const el=project.canvases.find(c=>c.id===item.canvasId)?.elements.find(e=>e.id===item.elementId);
      return !el||el.locked||el.hidden||el.text!==item.original;
    });
    if(stale){setError('The text changed. Review a fresh suggestion before applying.');return;}
    dispatch({type:'apply-slide-writing',...result});onClose();
  };
  const disabled=busy||!targets.length;
  return <>
    <MobileRibbon label="AI writing tools" end={<MobileRibbonClose onClose={onClose} label="Close AI"/>}>
      <SlideScopeChip allSlides={allSlides} onToggle={()=>setAllSlides(v=>!v)} disabled={busy||project.canvases.length<2}/>
      {[['rewrite','Rewrite'],['shorten','Shorten'],['expand','Expand'],['regenerate','Regenerate']].map(([action,label])=><button key={action} className="mobile-ribbon-tool" disabled={disabled} onClick={()=>write(action)}>{label}</button>)}
      <button className="mobile-ribbon-tool" disabled={disabled} aria-expanded={tone} onClick={()=>setTone(v=>!v)}><span>Tone</span><Icon name="chevron_dn" size={14}/></button>
    </MobileRibbon>
    {busy&&<div className="mobile-ai-status" role="status">Writing suggestions for {allSlides?'all slides':'this slide'}…</div>}
    {error&&!result&&<div className="mobile-ai-error" role="alert">{error}</div>}
    {tone&&<MobileLibraryDrawer title="Tone & writing actions" onClose={()=>setTone(false)}><div className="mobile-ai-tone">{[['professional','Professional'],['friendly','Friendly'],['casual','Casual'],['continue','Continue Writing']].map(([action,label])=><button key={action} className="btn btn-tonal" onClick={()=>write(action)}>{label}</button>)}</div></MobileLibraryDrawer>}
    {result&&<MobileLibraryDrawer title="Review wording" onClose={()=>setResult(null)}><div className="mobile-ai-review">
      {result.items.map(item=><section key={item.id}><strong>Slide {item.slide}</strong><details><summary>Current wording</summary><pre>{item.original}</pre></details><p>Suggested wording</p><pre>{item.text}</pre></section>)}
      <div className="mobile-ai-review-actions"><button className="btn btn-tonal" onClick={()=>setResult(null)}>Keep current</button><button className="btn btn-primary" onClick={apply}>Apply wording</button></div>
      {error&&<p role="alert">{error}</p>}
    </div></MobileLibraryDrawer>}
  </>;
}

function MobilePageTools({ activeTool, onOpen }) {
  const tools = [
    ['text','text','Text'],['images','images','Images'],['icons','flower','Art'],
    ['elements','shapes','Elements'],['style','sliders','Layout'],['bg','bg','BG'],['brand','brand_kit','Brand'],
  ];
  return (
    <>
      {tools.map(([id, icon, label]) => (
        <button key={id} className="mobile-ribbon-tool mobile-ribbon-page-tool"
          aria-label={label} title={label} aria-expanded={activeTool === id||(id==='elements'&&['shapes','frames'].includes(activeTool))} onClick={() => onOpen(id)}>
          <Icon name={icon} size={21} stroke={1.7} />
          <span>{label}</span>
        </button>
      ))}

    </>
  );
}

// ======================================================================
// SELECTION TOOLBAR + LIVE TOOL TRAY (phone)
// The toolbar is one flat, horizontally scrollable row. Every button shows its
// current value (font name, size, colour) so you can read the state at a glance.
// ======================================================================
const SHAPE_TYPES = ['rect', 'circle', 'triangle', 'star', 'heart', 'diamond', 'polygon'];

// Which tray tools make sense for each kind of item.
function trayToolsFor(el) {
  if(el.type==='color-fade')return [...FADE_TOOLS.map(([id])=>'fade-'+id),'size','position'];
  if (el.type === 'text') return ['font', 'size', 'colour', 'highlight', 'effects', 'box', 'styles', 'format', 'opacity', 'position'];
  if (el.type === 'image') return ['size','flip','fit','replace-artwork','adjust',...(!fitsWholeImage(el)?['corners']:[]),'opacity','position'];
  if (el.type === 'icon') return ['colour','shape',...(CARE_ICON_LIBRARY.some(i=>i.id===el.name)?['accent']:[]), 'size', 'flip', 'replace-icon', 'opacity', 'position'];
  if (el.type === 'frame') return ['size', ...(el.src?['adjust']:[]), 'frame', 'opacity', 'position'];
  return ['colour',...(SHAPE_TYPES.includes(el.type)?['outline','shape']:['shape']),...(el.type==='rect'?['corners']:[]),...(el.type==='polygon'?['sides']:[]), 'size', 'opacity', 'position'];
}
const TRAY_LABELS = { fade:'Color Fade', styles: 'Text styles', font: 'Font', size: 'Size', colour: 'Colour', format: 'Spacing', opacity: 'Opacity', position: 'Position', highlight:'Highlight', effects:'Effects', flip: 'Flip', adjust: 'Adjust image', frame: 'Frame', fit:'Image fit', shape:'Stroke',corners:'Corners',sides:'Sides',outline:'Stroke',accent:'Soft fill', 'replace-icon': 'Change icon', 'replace-artwork': 'Replace artwork' };
// The property that holds this item's main colour.
function colourKey(el) {
  if (el.type === 'text' || el.type === 'icon') return 'color';
  if (SHAPE_TYPES.includes(el.type)) return 'fill';
  return 'stroke';
}

function ToolBtn({ label, onClick, active, children, keepFocus }) {
  return (
    <button onClick={onClick} aria-label={label} aria-pressed={!!active}
      onMouseDown={keepFocus ? (e) => e.preventDefault() : undefined}
      style={{
        flex: '0 0 auto', width: 48, minHeight: 48, padding: '4px 2px', borderRadius: 12,
        display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 3,
        background: active ? 'var(--pink-100)' : 'transparent',
        color: active ? 'var(--pink-600)' : 'var(--ink-2)',
      }}>
      <span style={{ height: 24, display: 'flex', alignItems: 'center', justifyContent: 'center', maxWidth: '100%' }}>{children}</span>
      <span style={{ fontSize: 11, fontWeight: 600, whiteSpace: 'nowrap', letterSpacing: '.01em' }}>{label}</span>
    </button>
  );
}

function MobileIconAction({ label, icon, onClick, disabled, pressed, iconStyle }) {
  return <button type="button" className="mobile-ribbon-tool mobile-ribbon-icon"
    aria-label={label} title={label} aria-pressed={pressed} disabled={disabled} onClick={onClick}>
    <Icon name={icon} size={19} style={iconStyle} />
  </button>;
}

function MobileSelectionTools({ el, activeTool, onTool, allSlides=false, onLayers }) {
  const {state,dispatch}=useStore();
  const locked = !!el.locked;
  const change=patch=>{if(!locked&&patch)dispatch(mobileStyleAction(state,el.id,patch,allSlides));};
  const divider=<span className="mobile-ribbon-divider" aria-hidden="true"/>;
  const chip = 'mobile-ribbon-tool';
  const toolIcons={words:'edit',size:'resize',flip:'flip_horizontal',adjust:'sliders',position:'move_element',opacity:'opacity',styles:'text',format:'sliders','replace-artwork':'images','replace-icon':'icons',frame:'frames',fit:'fit',sides:'hexagon',accent:'bg'};
  const tool=(label,key,content=label)=><button className={chip} aria-label={label} aria-expanded={key === 'words' ? undefined : activeTool===key} disabled={locked&&key!=='position'} onClick={()=>onTool(key)}>{toolIcons[key]&&<Icon name={toolIcons[key]} size={17}/>}{(key==='font'||key==='size'||!toolIcons[key])&&<span>{content}</span>}{key==='font'&&<Icon name="chevron_d" size={13}/>}</button>;
  const update = patch => dispatch({ type: 'update-element', id: el.id, patch });
  return <>
    {el.type!=='text'&&el.type!=='color-fade'&&<MobileIconAction label="Duplicate element" icon="duplicate" onClick={()=>dispatch({type:'duplicate-elements',ids:[el.id]})}/>}
    {el.type==='text'?<>
      {el.pointId&&<PointTools el={el}/>}
      <MobileIconAction label="Edit words" icon="edit" disabled={locked} onClick={()=>onTool('words')}/>{divider}
      {tool('Font: '+el.fontFamily,'font',<span className="mobile-ribbon-font">{el.fontFamily}</span>)}
      <button className={chip+' mobile-ribbon-icon'} aria-label="Font size" title="Font size" aria-expanded={activeTool==='size'} disabled={locked} onClick={()=>onTool('size')}>{isStudioIPad?Math.round(el.fontSize):<MobileTextSizeGlyph/>}</button>
      <button className={chip+' mobile-ribbon-icon mobile-text-colour-tool'} aria-label="Text colour" aria-expanded={activeTool==='colour'} disabled={locked} onClick={()=>onTool('colour')}><MobileTextColourGlyph color={el.color}/></button>
      {divider}
      <button className={chip+' mobile-ribbon-icon'} aria-label="Bold" aria-pressed={isBoldText(el)} disabled={locked||!boldWeightFor(el.fontFamily)} onClick={()=>change(toggleBoldPatch(el))}><b>B</b></button>
      <button className={chip+' mobile-ribbon-icon'} aria-label="Italic" aria-pressed={!!el.italic} disabled={locked} onClick={()=>change({italic:!el.italic})}><i>I</i></button>
      <button className={chip+' mobile-ribbon-icon'} aria-label="Underline" aria-pressed={!!el.underline} disabled={locked} onClick={()=>change({underline:!el.underline})}><u>U</u></button>
      <button className={chip+' mobile-ribbon-icon'} aria-label="Strikethrough" aria-pressed={!!el.strike} disabled={locked} onClick={()=>change({strike:!el.strike})}><s>S</s></button>
      {divider}
      <button className={chip+' mobile-ribbon-icon'} aria-label={'Alignment: '+el.align} disabled={locked} onClick={()=>change({align:el.align==='left'?'center':el.align==='center'?'right':'left'})}><Icon name={el.align==='center'?'align_c':el.align==='right'?'align_r':'align_l'} size={16}/></button>
      <button className={chip} aria-expanded={activeTool==='format'} disabled={locked} onClick={()=>onTool('format')}>Spacing</button>
      {tool('Position','position')}
      {divider}
      {tool('Highlight words','highlight','Highlight')}
      {tool('Text box','box')}
      {tool('Text effects','effects','Effects')}
      <button className={chip} aria-expanded={activeTool==='styles'} disabled={locked} onClick={()=>onTool('styles')}>Font looks</button>
      {divider}
      {!el.fromBrand&&!el.qaCoverBadge&&!el.brandSlot&&!el.endpointDecoration&&
        <select aria-label="Text role" className="pk-select" style={{width:102,flexShrink:0}} disabled={locked}
          value={el.fontRole||slideFontRole(el,activeCanvas(state))||'custom'} onChange={e=>update({fontRole:e.target.value})}>
          {Object.entries(STUDIO_TEXT_ROLES).map(([key,label])=><option key={key} value={key}>{label}</option>)}
        </select>}
      {divider}
    </>:<>
      {el.type==='color-fade'&&FADE_TOOLS.map(([id,label])=><React.Fragment key={id}>{tool(label,'fade-'+id)}</React.Fragment>)}
      {['image','frame'].includes(el.type)&&<button type="button" className="mobile-ribbon-tool" aria-label="Crop photo" disabled={locked||!el.src} onClick={()=>dispatch({type:'open-photo-crop',id:el.id})}><Icon name="crop" size={18}/><span>Crop</span></button>}
      <PhotoCutoutActions el={el} mobile/>
      {tool('Size','size')}
      {(isIllustration(el)||el.type==='image') && tool('Flip','flip')}
      {trayToolsFor(el).includes('outline')&&tool('Stroke colour','outline',<><span className="mobile-ribbon-swatch" style={{background:el.stroke}}/>Stroke</>)}
      {trayToolsFor(el).includes('shape')&&<button className={chip+' mobile-ribbon-icon'} aria-label="Stroke width" aria-expanded={activeTool==='shape'} disabled={locked} onClick={()=>onTool('shape')}><MobileStrokeGlyph/></button>}
      {trayToolsFor(el).includes('corners')&&<button className={chip+' mobile-ribbon-icon'} aria-label="Corner rounding" aria-expanded={activeTool==='corners'} disabled={locked} onClick={()=>onTool('corners')}><MobileCornerGlyph/></button>}
      {trayToolsFor(el).includes('sides')&&tool('Polygon sides','sides')}{trayToolsFor(el).includes('accent')&&tool('Soft fill','accent',<><span className="mobile-ribbon-swatch" style={{background:el.iconAccent}}/>Fill</>)}
      {trayToolsFor(el).includes('colour') && tool(colourKey(el)==='fill'?'Fill colour':colourKey(el)==='stroke'?'Stroke colour':'Colour','colour',<><span className="mobile-ribbon-swatch" style={{background:el[colourKey(el)]}}/>{colourKey(el)==='fill'?'Fill':colourKey(el)==='stroke'?'Stroke':'Colour'}</>)}
      {el.type==='image' && tool('Image fit','fit')}
      {['image','frame'].includes(el.type)&&el.src && tool('Adjust image','adjust','Adjust')}
      {el.type==='image' && tool('Replace artwork','replace-artwork','Replace')}
      {el.type==='icon' && tool('Change icon','replace-icon')}
      {el.type==='frame' && tool('Frame','frame')}
    </>}
    {['text','color-fade'].includes(el.type)&&<MobileIconAction label="Duplicate element" icon="duplicate" onClick={()=>dispatch({type:'duplicate-elements',ids:[el.id]})}/> }
    {el.type!=='text'&&tool(el.type==='color-fade'?'Arrange layer':'Position','position')}
    {el.type==='text'&&onLayers&&<MobileIconAction label="Layers" icon="layer" onClick={onLayers}/>}
    {el.type!=='color-fade'&&tool('Opacity','opacity')}
    <MobileIconAction label={el.locked ? 'Unlock' : 'Lock'} icon={el.locked ? 'unlock' : 'lock'} onClick={() => update({ locked: !el.locked })} />
    <MobileIconAction label={el.hidden ? 'Show' : 'Hide'} icon={el.hidden ? 'eye' : 'eye_off'} onClick={() => update({ hidden: !el.hidden })} />
  </>;
}

function MobileLegacyToolTray({ el, tool, onClose }) {
  const {dispatch}=useStore();
  const update = patch => dispatch({type:'update-element',id:el.id,patch});
  const label = TRAY_LABELS[tool];
  if(tool==='font')return <MobileFontLibrary el={el} onClose={onClose}/>;
  if(tool==='colour'&&el.type==='text')return <MobileColourLibrary el={el} onClose={onClose}/>;
  return (
    <section className="mobile-ribbon-panel" aria-label={label + ' controls'}>
      <div className="mobile-ribbon-panel-body">
        {tool === 'styles' && <>
          <TextLookPicker el={el} update={update} />
          <SlideTextStyleControls el={el} update={update} />
        </>}
        {tool === 'font' && <FontPicker el={el} maxHeight={Math.round((window.visualViewport?.height || window.innerHeight) * 0.27)} />}
        {tool === 'size' && <SizeTool el={el} />}
        {tool === 'colour' && <ColourTool el={el} />}
        {tool==='shape'&&(el.type==='icon'?<IconProps el={el} update={update} showFlip={false} showLibrary={false}/>:SHAPE_TYPES.includes(el.type)?<ShapeProps el={el} update={update}/>:<LineProps el={el} update={update}/>)}
        {tool === 'format' && <FormatTool el={el} />}
        {tool === 'opacity' && <OpacityTool el={el} />}
        {tool === 'position' && <PositionTool el={el} />}
        {tool === 'flip' && <div className="mobile-ribbon-icon-group" role="group" aria-label="Flip illustration">
          <MobileIconAction label="Flip horizontal" icon="flip_horizontal" pressed={!!el.flipX} onClick={() => update({ flipX: !el.flipX })} />
          <MobileIconAction label="Flip vertical" icon="flip_vertical" pressed={!!el.flipY} onClick={() => update({ flipY: !el.flipY })} />
        </div>}
        {tool === 'adjust' && <ImageProps el={el} update={update} showFlip={false} />}
        {tool === 'frame' && <FrameProps el={el} update={update} />}
        {tool === 'replace-icon' && <IconLibraryGrid selected={el.name} accent={el.iconAccent||'none'} onChoose={name=>update({name})} />}
        {tool === 'replace-artwork' && (isIllustration(el)||isBrandLogo(el)?<IconsPanel replacement={el} onReplaced={onClose}/>:<ImagesPanel replacement={el} onReplaced={onClose}/>)}
        {tool==='fit'&&<div className="mobile-ribbon-icon-group">{['contain','cover'].map(fit=><button key={fit} className="mobile-ribbon-tool" aria-pressed={(el.imageFit||(fitsWholeImage(el)?'contain':'cover'))===fit} onClick={()=>update({imageFit:fit})}>{fit==='contain'?'Fit whole image':'Fill image box'}</button>)}</div>}
      </div>
    </section>
  );
}

// ---- Colour ----
function ColourTool({ el }) {
  const { dispatch } = useStore();
  const update = patch => dispatch({ type: 'update-element', id: el.id, patch });
  if (SHAPE_TYPES.includes(el.type)) return <ShapeProps el={el} update={update} />;
  if (el.type === 'icon') return <IconProps el={el} update={update} showFlip={false} showLibrary={false} />;
  const key = colourKey(el);
  return <ColorPicker value={el[key]} onChange={v => update({ [key]: v })} />;
}

// ---- Size: text gets a size slider + box width; everything else scales as a whole ----
function SizeTool({ el, full=false }) {
  const { state, dispatch } = useStore();
  const canvas = activeCanvas(state);
  const { live, done } = useLiveElementEdit(el.id);
  if (el.type === 'text') {
    const maxW = Math.max(Math.round(el.w), Math.round(canvas.w - el.x));
    return (
      <div>
        <FontSizeControl el={el} />
        <div style={{ height: 14 }} />
        <SliderRow label="Box width (wraps the words)" value={Math.round(el.w)} min={80} max={maxW} step={4} unit=" px"
          onLive={v => live({ w: v })} onDone={done}
          onStep={d => dispatch({ type: 'update-element', id: el.id, patch: { w: clamp(el.w + d, 80, maxW) } })} />
        <button className="btn btn-tonal" onClick={() => dispatch({
          type: 'update-element', id: el.id, patch: { fontSize: fitTextSize(el, el.h, 400) },
        })}>Fit to box</button>
      </div>
    );
  }
  if(['image','frame'].includes(el.type)&&!full)return <MobileImageSizeTool el={el}/>;
  if (isBrandLogo(el)) {
    const update = patch => dispatch({ type: 'update-element', id: el.id, patch });
    return <BrandLogoSizeControl el={el} update={update} />;
  }
  if (isIllustration(el)) {
    const update = patch => dispatch({ type: 'update-element', id: el.id, patch });
    return <IllustrationSizeControl el={el} update={update} />;
  }
  // Scale about the centre, keeping the shape's proportions.
  const ratio = el.h / Math.max(1, el.w);
  const cx = el.x + el.w / 2, cy = el.y + el.h / 2;
  const maxW = Math.round(Math.max(canvas.w * 1.2, el.w));
  const apply = (nw) => ({ x: cx - nw / 2, y: cy - (nw * ratio) / 2, w: nw, h: nw * ratio });
  const setDimension = (key, value) => {
    if (value === '' || !Number.isFinite(Number(value))) return;
    const size = Math.max(10, Number(value));
    dispatch({ type: 'update-element', id: el.id, patch: ['image','frame'].includes(el.type)?photoSizePatch(el,key==='w'?size:size*el.w/el.h):{[key]:size} });
  };
  const isLine = el.type === 'line' || el.type === 'arrow';
  return (
    <div>
      <SliderRow label="Size" value={Math.round(el.w)} min={24} max={maxW} step={2} unit=" px"
        onLive={v => live(apply(v))} onDone={done}
        onStep={d => dispatch({ type: 'update-element', id: el.id, patch: apply(clamp(el.w + d, 24, maxW)) })} />
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 8 }}>
        <LabeledInput label="Width" value={Math.round(el.w)} onChange={v => setDimension('w', v)} />
        <LabeledInput label="Height" value={Math.round(el.h)} onChange={v => setDimension('h', v)} />
      </div>
      {isLine && <>
        <div style={{ height: 10 }} />
        <SliderRow label="Thickness" value={Math.round(el.strokeWidth || 4)} min={1} max={40} unit=" px"
          onLive={v => live({ strokeWidth: v })} onDone={done}
          onStep={d => dispatch({ type: 'update-element', id: el.id, patch: { strokeWidth: clamp((el.strokeWidth || 4) + d, 1, 40) } })} />
      </>}
    </div>
  );
}

// ---- See-through ----
function OpacityTool({ el }) {
  const { dispatch } = useStore();
  const { live, done } = useLiveElementEdit(el.id);
  const pct = Math.round((el.opacity ?? 1) * 100);
  return <SliderRow label="Visibility" value={pct} min={5} max={100} unit="%" onLive={v => live({ opacity: v / 100 })} onDone={done}
    onStep={d => dispatch({ type: 'update-element', id: el.id, patch: { opacity: clamp(pct + d, 5, 100) / 100 } })} />;
}

// ---- Format: bold / italic / underline, alignment, weight, spacing ----
function FormatTool({ el }) {
  const { dispatch } = useStore();
  const { live, done } = useLiveElementEdit(el.id);
  const update = patch => dispatch({ type: 'update-element', id: el.id, patch });
  const ls = Number(el.letterSpacing || 0), lh = Number(el.lineHeight || 1.2);
  return <div>
    <SectionLabel>Weight</SectionLabel>
    <WeightChips el={el} update={update} />
    <SliderRow label="Letter spacing" value={ls} min={-2} max={30} step={0.5}
      onLive={v => live({ letterSpacing: v })} onDone={done}
      onStep={d => update({ letterSpacing: clamp(ls + d, -2, 30) })} />
    <SliderRow label="Line spacing" value={Math.round(lh * 100) / 100} min={0.8} max={2.4} step={0.05}
      onLive={v => live({ lineHeight: v })} onDone={done}
      onStep={d => update({ lineHeight: Math.round(clamp(lh + d, 0.8, 2.4) * 100) / 100 })} />
  </div>;
}

function PositionTool({ el }) {
  const { state, dispatch } = useStore();
  const step = 10;
  const canvas = activeCanvas(state);
  const index = canvas.elements.findIndex(item => item.id === el.id);
  const last = canvas.elements.length - 1;
  const move = to => dispatch({ type: 'reorder-element', id: el.id, to });
  const update = patch => dispatch({ type: 'update-element', id: el.id, patch });
  const layerActions = [
    ['Forward', 'Move forward one layer', 'layer_forward', index + 1, index === last],
    ['Backward', 'Move backward one layer', 'layer_backward', index - 1, index === 0],
    ['To front', 'Bring to front', 'layer_front', last, index === last],
    ['To back', 'Send to back', 'layer_back', 0, index === 0],
  ];
  const aligns = [
    ['left', 'Align left to slide', 'align_l'],
    ['hcenter', 'Centre horizontally on slide', 'align_c'],
    ['right', 'Align right to slide', 'align_r'],
    ['top', 'Align top to slide', 'align_top'],
    ['vmiddle', 'Centre vertically on slide', 'align_middle'],
    ['bottom', 'Align bottom to slide', 'align_bottom'],
  ];
  const nudges = [
    ['Nudge left', 'arrow', -step, 0, { transform: 'rotate(180deg)' }],
    ['Nudge right', 'arrow', step, 0],
    ['Nudge up', 'arrow_up', 0, -step],
    ['Nudge down', 'arrow_down', 0, step],
  ];
  return <>
    <MobileRibbon label="Position actions">
      <div className="mobile-ribbon-icon-group" role="group" aria-label="Align to slide">
        {aligns.map(([pos, label, icon]) =>
          <MobileIconAction key={pos} label={label} icon={icon} disabled={el.locked}
            onClick={() => alignElementsToPage(state, dispatch, pos)} />)}
      </div>
      <span className="mobile-ribbon-divider" aria-hidden="true" />
      <div className="mobile-ribbon-icon-group" role="group" aria-label="Layer order">
        {layerActions.map(([caption,label,icon,to,disabled]) =>
          <button type="button" key={icon} className="mobile-ribbon-tool" aria-label={label} title={label}
            disabled={disabled} onClick={()=>move(to)}><Icon name={icon} size={19}/></button>)}
      </div>
      <span className="mobile-ribbon-divider" aria-hidden="true" />
      <div className="mobile-ribbon-icon-group" role="group" aria-label="Nudge">
        {nudges.map(([label, icon, dx, dy, iconStyle]) =>
          <MobileIconAction key={label} label={label} icon={icon} iconStyle={iconStyle} disabled={el.locked}
            onClick={() => update({ x: el.x + dx, y: el.y + dy })} />)}
      </div>
    </MobileRibbon>
  </>;
}

function MobilePagesOverview({ onClose, inline=false, wide=false }) {
  const { state, dispatch } = useStore();
  const project = activeProject(state);
  const dialog = meR(null);
  const [menuId, setMenuId] = meS(null);
  const [adding, setAdding] = meS(false);
  const draggedPage = meR(null);
  const [split,setSplit]=meS(null);
  const merge=index=>{
    const first=project.canvases[index],last=project.canvases[index+1];
    const page=mergePages(first,last);
    if(page)replaceSlides(dispatch,project,first,[page],2);
    setMenuId(null);
  };
  const [menuAnchor,setMenuAnchor]=meS({left:8,top:8});

  meE(() => {
    if(inline)return;
    const element = dialog.current;
    element.showModal();
    return () => element.close();
  }, [inline]);

  const run = action => {
    dispatch(action);
    dispatch({ type: 'set-selection', ids: [] });
    setMenuId(null);
  };

  meE(()=>{if(!inline||split)return;const escape=event=>{if(event.key==='Escape'){event.stopPropagation();if(menuId)setMenuId(null);else onClose();}};document.addEventListener('keydown',escape);return()=>document.removeEventListener('keydown',escape);},[inline,menuId,onClose,split]);
  const Surface=inline?'section':'dialog';
  return <Surface ref={dialog} className={'mobile-pages-overview'+(inline?' mobile-pages-workspace':'')} aria-labelledby="mobile-pages-title" role={inline?'region':undefined} onPointerDown={event=>{if(!event.target.closest('.mobile-page-actions,.mobile-page-caption button'))setMenuId(null);}}
    onCancel={e => { e.preventDefault(); onClose(); }}>
    <header className="safe-top">
      <h2 id="mobile-pages-title">Slides</h2>
      {(!inline||wide) && <button className="icon-btn" aria-label="Close slides" onClick={onClose}><Icon name="x" size={20} /></button>}
    </header>
    {split&&<SplitSlideDialog page={split} close={()=>setSplit(null)} done={pages=>{
      replaceSlides(dispatch,project,split,pages,1,1);
      setSplit(null);
    }}/>}
    <div className="mobile-pages-grid" onScroll={()=>setMenuId(null)}>
      {project.canvases.map((page, index) => {
        const active = page.id === project.activeCanvasId;
        const menuOpen = menuId === page.id;
        return <section key={page.id} className="mobile-page-tile">
          <button className="mobile-page-preview" draggable={wide}
            onDragStart={event=>{
              draggedPage.current=page.id;
              event.dataTransfer.setData('text/plain',page.id);
              event.dataTransfer.effectAllowed='move';
            }}
            onDragEnd={()=>{draggedPage.current=null;}}
            onDragOver={event=>{if(draggedPage.current)event.preventDefault();}}
            onDrop={event=>{
              const from=project.canvases.findIndex(c=>c.id===draggedPage.current);
              draggedPage.current=null;
              if(from<0)return;
              event.preventDefault();
              if(from!==index)run({type:'reorder-canvas',from,to:index});
            }}
            aria-label={`Open slide ${index + 1}`}
            aria-current={active ? 'page' : undefined} onClick={() => {
              dispatch({ type: 'set-active-canvas', id: page.id });
              onClose();
            }}>
            <MiniPreview canvas={page} fluid />
          </button>
          <div className="mobile-page-caption">
            <span>Slide {index + 1}</span>
            <button className="icon-btn" aria-label={`Actions for slide ${index + 1}`}
              aria-expanded={menuOpen} onClick={event => {const r=event.currentTarget.getBoundingClientRect();setMenuAnchor({left:Math.max(8,Math.min(r.right-205,window.innerWidth-213)),top:Math.max(8,Math.min(r.bottom+4,(window.visualViewport?.height||window.innerHeight)-370))});setMenuId(menuOpen ? null : page.id);}}>
              <Icon name="more" size={20} />
            </button>
          </div>
          {menuOpen && <div className="mobile-page-actions" style={menuAnchor} role="group" aria-label={`Slide ${index + 1} actions`}>
            <button onClick={() => run({ type: 'duplicate-canvas', id: page.id })}><Icon name="duplicate" size={16}/>Duplicate slide</button>
            <button disabled={index === 0} onClick={() => run({ type: 'reorder-canvas', from: index, to: index - 1 })}><Icon name="arrow_up" size={16}/>Move earlier</button>
            <button disabled={index === project.canvases.length - 1} onClick={() => run({ type: 'reorder-canvas', from: index, to: index + 1 })}><Icon name="arrow_down" size={16}/>Move later</button>
            <button disabled={!index} onClick={()=>merge(index-1)}>Merge with previous</button>
            <button disabled={index===project.canvases.length-1} onClick={()=>merge(index)}>Merge with next</button>
            <button disabled={!canSplitPage(page)} onClick={()=>{setMenuId(null);setSplit(page);}}>Split slide</button>
            <button className="mobile-slide-clear" disabled={page.elements.length === 0} onClick={() => {
              if (confirm('Remove all elements on this slide?')) run({ type: 'update-canvas', id: page.id, patch: { elements: [] } });
            }}><Icon name="x" size={16}/>Clear slide</button>
            <button className="mobile-slide-delete" disabled={project.canvases.length === 1} onClick={() => {
              if (confirm('Delete this slide? You can restore it with Undo.')) run({ type: 'delete-canvas', id: page.id });
            }}><Icon name="trash" size={16}/>Delete slide</button>
          </div>}
        </section>;
      })}
      <button className="mobile-add-page" aria-expanded={adding} onClick={() => setAdding(!adding)}>
        <Icon name="plus" size={20} /> Add slide
      </button>
      {adding && <div className="studio-add-slide-options">
        <button className="btn btn-primary" onClick={() => { run({type:'add-canvas'}); onClose(); }}>Match design size</button>
        <BlankPagesGrid dispatch={run} onAdded={onClose}/>
      </div>}
    </div>
  </Surface>;
}

function MobileDownloadOptions({ proj, canvas, onDone }) {
  const [exporting, setExporting] = meS(false);
  const doExport = async (format, scope) => {
    setExporting(true);
    try {
      const cs = scope === 'current' ? [canvas] : proj.canvases;
      const base = (proj.name || 'design').replace(/[^\w-]/g, '_');
      await exportCanvases(cs, format, base);
      onDone?.();
    } catch (e) { alert('Export failed: ' + e.message); }
    setExporting(false);
  };
  return (
    <div style={{ display: 'grid', gap: 6, paddingBottom: 8 }}>
      <SheetAction icon="image_export" label="Export as PNG"
        onClick={() => doExport('png')} />
      <SheetAction icon="image_export" label="Export as JPEG"
        onClick={() => doExport('jpg')} />
      <SheetAction icon="pdf" label="Export as PDF (vector)"
        onClick={() => doExport('pdf')} />
      <SheetAction icon="svg_icon" label="Export as SVG"
        onClick={() => doExport('svg')} />
      <div style={{ height: 1, background: 'var(--line)', margin: '4px 0' }} />
      <SheetAction icon="upload" label="Export current page only (PNG)"
        onClick={() => doExport('png', 'current')} />
      <SheetAction icon="upload" label="Export .petal.json (backup)"
        onClick={() => { exportProjectFile(proj); onDone?.(); }} />
      {exporting && <div style={{ padding: 12, textAlign: 'center', color: 'var(--pink-500)', fontSize: 12 }}>
        Exporting…
      </div>}
    </div>
  );
}

function MobileRenameSheet({ proj, onClose, onRename }) {
  const [val, setVal] = meS(proj.name);
  return (
    <div className="sheet-back" onClick={onClose}>
      <div className="sheet" onClick={e => e.stopPropagation()} style={{ height: 'auto' }}>
        <div className="sheet-handle" />
        <div style={{ padding: '4px 20px 20px' }}>
          <h3 style={{ margin: '0 0 12px', fontFamily: 'DM Serif Display', fontWeight: 400, fontSize: 20 }}>
            Rename design
          </h3>
          <input autoFocus className="text-input" value={val}
            onChange={e => setVal(e.target.value)}
            onKeyDown={e => { if (e.key === 'Enter') onRename(val.trim()); }}
            style={{ fontSize: 16, padding: 12 }} />
          <div style={{ display: 'flex', gap: 8, marginTop: 16 }}>
            <button className="btn btn-ghost" onClick={onClose}
              style={{ flex: 1, justifyContent: 'center' }}>Cancel</button>
            <button className="btn btn-primary" onClick={() => onRename(val.trim())}
              style={{ flex: 1, justifyContent: 'center' }}>Rename</button>
          </div>
        </div>
      </div>
    </div>
  );
}

Object.assign(window, {
  trayToolsFor, MobileToolTray, ToolBtn,
  MobileEditor, MobileEditorTopBar, MobilePagesStrip,
  MobileCanvasArea, MobileSelectionOverlay, MobilePagesOverview, MobileDownloadOptions, MobileRenameSheet,
});


function selectionActionTop(above,below,left,height,handles){
  const min=26,max=Math.max(min,height-86);
  const nearby=handles&&Math.abs(handles.left-left)<120;
  const fits=y=>y>=min&&y<=max&&(!nearby||Math.abs(handles.top-y)>=51);
  // Try both sides, then stack beyond the transform controls, away from the selection.
  const positions=[above,below];
  if(nearby)positions.push(handles.top-51,handles.top+51);
  const clear=positions.find(y=>fits(y)&&(y<=above||y>=below));
  if(clear!==undefined)return clear;
  // Oversized selections can fill the stage. Keep actions reachable at the nearest edge.
  const edges=min-above<=below-max?[min,max]:[max,min];
  return edges.find(fits)??edges[0];
}

function SlideActions({canvas,stage,point,dismiss}){
  const clipboard=React.useContext(CanvasPasteContext),{dispatch}=useStore();
  const actions=[];
  const fade=[...canvas.elements].reverse().find(el=>el.type==='color-fade'&&!el.hidden&&!el.locked);
  if(fade)actions.push(['Select colour fade','opacity',()=>dispatch({type:'set-selection',ids:[fade.id]})]);
  if(clipboard.saved?.length)actions.push(['Paste','paste',()=>clipboard.pasteSaved()]);
  actions.push(['Duplicate slide','duplicate',()=>dispatch({type:'duplicate-canvas',id:canvas.id})]);
  const half=actions.length*22+6;
  const left=clamp(point.x,half,Math.max(half,stage.width-half));
  const top=clamp(point.y<74?point.y+46:point.y-46,27,Math.max(27,stage.height-27));
  const stop=e=>e.stopPropagation();
  return <div data-slide-actions role="group" aria-label="Slide actions"
    onPointerDown={stop} onTouchStart={stop} onTouchEnd={stop} onClick={stop}
    style={{position:'absolute',zIndex:50,left,top,transform:'translate(-50%,-50%)',background:'white',display:'flex',borderRadius:24,padding:2,boxShadow:'0 2px 12px #42243c33'}}>
    {actions.map(([label,icon,run])=><button key={label} type="button" title={label} aria-label={label}
      onClick={()=>{dismiss();run();}} style={{width:44,height:44,padding:0,display:'grid',placeItems:'center',border:0,background:'transparent',color:'#572c50'}}>
      <Icon name={icon} size={19}/>
    </button>)}
  </div>;
}

function SelectionBubble({canvas,pan,stage,handles}){
  const {state,dispatch}=useStore(),clipboard=React.useContext(CanvasPasteContext);
  const items=canvas.elements.filter(e=>state.selection.includes(e.id)&&!e.hidden);
  if(!items.length||items.some(e=>e.locked))return null;
  const ids=items.map(e=>e.id),z=state.zoom;
  const bounds=items.map(e=>{
    const a=(e.rot||0)*Math.PI/180,c=Math.abs(Math.cos(a)),s=Math.abs(Math.sin(a));
    const x=pan.x+(e.x+e.w/2)*z,y=pan.y+(e.y+e.h/2)*z;
    const dx=(e.w*c+e.h*s)*z/2,dy=(e.w*s+e.h*c)*z/2;
    return {left:x-dx,right:x+dx,top:y-dy,bottom:y+dy};
  });
  const edge=(key,fn)=>fn(...bounds.map(b=>b[key]));
  const left=clamp((edge('left',Math.min)+edge('right',Math.max))/2,69,Math.max(69,stage.width-69));
  const above=edge('top',Math.min)-42,below=edge('bottom',Math.max)+42;
  const top=selectionActionTop(above,below,left,stage.height,handles);
  const stop=e=>e.stopPropagation();
  return <div role="group" aria-label="Selection actions" data-mobile-element-control={ids[0]}
    onPointerDown={stop} onTouchStart={stop} onTouchEnd={stop} onClick={stop}
    style={{position:'absolute',zIndex:50,left,top,transform:'translate(-50%,-50%)',background:'white',display:'flex',borderRadius:24,padding:2,boxShadow:'0 2px 12px #42243c33'}}>
    {[
      ['Copy to another slide','copy',()=>clipboard.saveSelection(items)],
      ['Duplicate','duplicate',()=>dispatch({type:'duplicate-elements',ids})],
      ['Delete','trash',()=>dispatch({type:'delete-elements',ids})]
    ].map(([label,icon,run])=><button key={label} type="button" aria-label={label} title={label} onClick={run}
      style={{padding:0,width:43,height:42,display:'grid',placeItems:'center',background:'none',border:0,color:icon==='trash'?'#a12e42':'#572c50'}}>
      <Icon name={icon} size={19}/></button>)}
  </div>;
}

const matchingStyleFields = {
  fontFamily:'Font',fontWeight:'Weight',italic:'Italic',underline:'Underline',strike:'Strikethrough',
  fontSize:'Size',color:'Colour',align:'Alignment',lineHeight:'Line spacing',letterSpacing:'Letter spacing',
  textEffect:'Effect',textEffectColor:'Effect colour',textOutlineThickness:'Outline width',opacity:'Opacity'
};
function matchingStyleChange(before,el,canvas,project){
  if(!before||!el||before.id!==el.id||el.type!=='text'||el.locked||project.canvases.length<2)return null;
  const role=slideFontRole(el,canvas);
  if(!role)return null;
  const defaults={italic:false,underline:false,strike:false,fontWeight:400,align:'left',letterSpacing:0,lineHeight:1.2,textEffect:'none',opacity:1};
  const patch={},labels=[];
  for(const [key,label] of Object.entries(matchingStyleFields)){
    const value=el[key]??defaults[key];
    if(value===undefined||value===(before[key]??defaults[key]))continue;
    patch[key]=value;
    labels.push(key==='fontFamily'?value:key==='fontSize'?value+' px':key==='color'?value:
      typeof value==='boolean'&&!value?label+' off':label);
  }
  const entries=Object.entries(patch);
  if(!entries.length)return null;
  const other=project.canvases.some(page=>page.id!==canvas.id&&page.elements.some(item=>
    !item.locked&&!item.hidden&&slideFontRole(item,page)===role&&entries.some(([key,value])=>(item[key]??defaults[key])!==value)));
  return other?{role,patch,labels}:null;
}

function MatchingStylePrompt({change,el,project,canvas,dismiss}){
  const {dispatch}=useStore();
  const names={heading:'headings',subheading:'subheadings',body:'body text',eyebrow:'eyebrows',cta:'CTAs'};
  const apply=()=>{
    dispatch({type:'apply-selected-text-style',projectId:project.id,canvasId:canvas.id,elementId:el.id,allSlides:true,patch:change.patch});
    dismiss();
  };
  return <div className="matching-style" role="group" aria-label="Apply formatting">
    <strong>Apply changes to all {names[change.role]||'matching text'}?</strong>
    <span>{change.labels.join(' · ')}</span>
    <button onClick={apply}>Apply to all</button>
    <button onClick={dismiss}>Just this one</button>
  </div>;
}
