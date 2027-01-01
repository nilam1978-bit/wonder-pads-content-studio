// Main app — routing between Home and Editor, top bar w/ auto-save & rename, keyboard shortcuts
const { useEffect: mE, useState: mS, useRef: mR } = React;

// ---------- Menu primitive ----------
function Menu({ label, children, minWidth = 220, align = 'start', ariaLabel, triggerClassName }) {
  const [open, setOpen] = mS(false);
  const btnRef = mR(null);
  const menuRef = mR(null);
  mE(() => {
    if (!open) return;
    const onDown = (e) => {
      if (!menuRef.current) return;
      if (menuRef.current.contains(e.target) || btnRef.current?.contains(e.target)) return;
      setOpen(false);
    };
    window.addEventListener('pointerdown', onDown);
    const onEsc = (e) => { if (e.key === 'Escape') { setOpen(false); if (ariaLabel) btnRef.current?.focus(); } };
    window.addEventListener('keydown', onEsc);
    return () => { window.removeEventListener('pointerdown', onDown); window.removeEventListener('keydown', onEsc); };
  }, [open, ariaLabel]);
  return (
    <div style={{ position: 'relative' }}>
      <button ref={btnRef} onClick={() => setOpen(o => !o)} className={triggerClassName || 'btn-ghost'} aria-label={ariaLabel} aria-expanded={open}
        style={triggerClassName ? undefined : { padding: '6px 10px', borderRadius: 8, fontSize: 13,
          background: open ? 'var(--pink-100)' : 'transparent',
          color: open ? 'var(--ink)' : 'var(--ink-2)' }}>
        {label}
      </button>
      {open && (
        <div ref={menuRef}
          onClick={(e) => { if (e.target.closest('[data-menu-item]')) setTimeout(() => setOpen(false), 0); }}
          style={{ position: 'absolute', top: 'calc(100% + 4px)', [align==='end'?'right':'left']: 0, minWidth,
            background: 'white', borderRadius: 12, padding: 6,
            boxShadow: 'var(--shadow-lg)', border: '1px solid var(--line)', zIndex: 1000 }}>
          {children}
        </div>
      )}
    </div>
  );
}

function MenuItem({ icon, label, shortcut, onClick, disabled, danger }) {
  return (
    <button data-menu-item onClick={disabled ? undefined : onClick} disabled={disabled}
      style={{ display: 'flex', alignItems: 'center', gap: 10, width: '100%', padding: '8px 10px', borderRadius: 8,
        fontSize: 13, textAlign: 'left',
        color: disabled ? 'var(--ink-3)' : (danger ? 'var(--pink-600)' : 'var(--ink)'),
        cursor: disabled ? 'not-allowed' : 'pointer', transition: 'background .1s' }}
      onMouseEnter={e => { if (!disabled) e.currentTarget.style.background = 'var(--pink-50)'; }}
      onMouseLeave={e => { e.currentTarget.style.background = 'transparent'; }}>
      <span style={{ width: 16, display: 'inline-flex', justifyContent: 'center', color: 'var(--ink-2)' }}>
        {icon && <Icon name={icon} size={14} />}
      </span>
      <span style={{ flex: 1 }}>{label}</span>
      {shortcut && <span style={{ fontSize: 11, color: 'var(--ink-3)', fontVariantNumeric: 'tabular-nums' }}>{shortcut}</span>}
    </button>
  );
}
function MenuDivider() { return <div style={{ height: 1, background: 'var(--line)', margin: '4px 2px' }} />; }
function MenuLabel({ children }) {
  return <div style={{ fontSize: 10, color: 'var(--ink-3)', fontWeight: 600, textTransform: 'uppercase',
    letterSpacing: '.08em', padding: '8px 10px 4px' }}>{children}</div>;
}

// ---------- Auto-save indicator ----------
function SaveIndicator() {
  const { state } = useStore();
  const [tick, setTick] = mS(0);
  mE(() => {
    const t = setInterval(() => setTick(x => x + 1), 15000);
    return () => clearInterval(t);
  }, []);
  const text = state.saveStatus === 'saving' ? 'Saving…'
    : state.saveStatus === 'error' ? 'Save failed'
    : state.savedAt ? `Saved · ${timeAgo(state.savedAt)}`
    : state.saveStatus === 'saved' ? 'Saved'
    : 'All changes local';
  const dot = state.saveStatus === 'error' ? '#A12E42'
    : state.saveStatus === 'saving' ? 'var(--pink-400)' : '#6EBB8F';
  return (
    <div style={{
      display: 'flex', alignItems: 'center', gap: 6,
      fontSize: 11, color: 'var(--ink-3)',
      padding: '4px 10px', borderRadius: 999,
      background: 'var(--pink-50)',
    }}>
      <span style={{ width: 6, height: 6, borderRadius: '50%', background: dot,
        boxShadow: state.saveStatus === 'saving' ? `0 0 0 4px ${dot}22` : 'none',
        transition: 'all .3s' }} />
      <span key={tick}>{text}</span>
    </div>
  );
}

function SaveErrorBanner() {
  const { state, retrySave, hasPendingSave } = useStore();
  if (state.saveStatus !== 'error') return null;
  return (
    <aside style={{
      position: 'fixed', zIndex: 5000, right: 12, bottom: 12, width: 'min(420px, calc(100vw - 24px))',
      boxSizing: 'border-box', padding: '12px 16px', borderRadius: 10,
      background: '#fff0f2', border: '1px solid #A12E42', color: '#681B2C',
    }}>
      <div role="alert"><strong>Save failed.</strong> {state.saveError}</div>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 8 }}>
        {hasPendingSave
          ? <button className="btn btn-tonal" onClick={retrySave}>Retry save</button>
          : <button className="btn btn-tonal" onClick={() => location.reload()}>Reload studio</button>}
        <button className="btn btn-tonal" onClick={() => exportEditableProjectFile(state)}>Download editable backup</button>
      </div>
    </aside>
  );
}

// ---------- Top bar ----------
function TopBar({ onPreview, onSource, openTool, openSheet, zoomFit, onResize, onBulkCreate, onBack, backLabel }) {
  const clipboard = React.useContext(CanvasPasteContext);
  const { state, dispatch } = useStore();
  const proj = activeProject(state);
  const canvas = activeCanvas(state);
  const [renaming, setRenaming] = mS(false);
  const [renameVal, setRenameVal] = mS('');
  const [downloadOpen, setDownloadOpen] = mS(false);
  const [exporting, setExporting] = mS(false);
  const [saveTemplateOpen, setSaveTemplateOpen] = mS(false);
  const [saveTemplateName, setSaveTemplateName] = mS('');
  const downloadRef = mR(null);
  const downloadBtnRef = mR(null);
  const importRef = mR(null);

  mE(() => { setRenameVal(proj?.name || ''); }, [proj?.id, proj?.name]);

  mE(() => {
    if (!downloadOpen) return;
    const onDown = (e) => {
      if (!downloadRef.current) return;
      if (downloadRef.current.contains(e.target) || downloadBtnRef.current?.contains(e.target)) return;
      setDownloadOpen(false);
    };
    window.addEventListener('pointerdown', onDown);
    return () => window.removeEventListener('pointerdown', onDown);
  }, [downloadOpen]);

  const zoomIn  = () => dispatch({ type: 'set-zoom', zoom: clamp(state.zoom * 1.2, 0.05, 4) });
  const zoomOut = () => dispatch({ type: 'set-zoom', zoom: clamp(state.zoom / 1.2, 0.05, 4) });
  const doExport = async (format, scope = 'all') => {
    setDownloadOpen(false);
    setExporting(true);
    try {
      const cs = scope === 'current' ? [canvas] : proj.canvases;
      const base = (proj.name || 'design').replace(/[^\w-]/g, '_');
      await exportCanvases(cs, format, base);
    } catch (e) {
      alert('Export failed: ' + e.message);
    } finally { setExporting(false); }
  };

  const commitRename = () => {
    if (renameVal.trim()) dispatch({ type: 'rename-project', id: proj.id, name: renameVal.trim() });
    setRenaming(false);
  };

  const saveAsTemplate = () => {
    setSaveTemplateOpen(true);
    setSaveTemplateName((proj.name || 'design') + ' template');
  };
  const commitSaveTemplate = () => {
    dispatch({ type: 'save-template', name: saveTemplateName.trim() });
    setSaveTemplateOpen(false);
  };

  const importPetalFile = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      try {
        const data = JSON.parse(ev.target.result);
        if (data.__petal === 'project' && data.project) {
          const p = data.project;
          validateImportedProject(p);
          p.id = uid();
          p.createdAt = now(); p.updatedAt = now();
          p.canvases = p.canvases.map(c => ({ ...c, id: uid(), elements: c.elements.map(el => ({ ...el, id: uid() })) }));
          p.activeCanvasId = p.canvases[0]?.id;
          dispatch({ type: 'create-project', project: p });
        } else alert('Not a Petal project file');
      } catch (err) { alert('Import failed: ' + err.message); }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  if (!proj || !canvas) return null;

  return (
    <div className="wide-header" style={{
      height: 60, background: 'white', borderBottom: '1px solid var(--line)',
      display: 'flex', alignItems: 'center', padding: '0 20px', gap: 12,
      flexShrink: 0, zIndex: 100, position: 'relative',
    }}>
      <button className="icon-btn" aria-label={backLabel} onClick={onBack}><Icon name="arrow_left" size={19}/></button>
      <button className="wide-count" aria-label="Slide overview" aria-expanded={openSheet==='pages'} onClick={()=>openTool('pages')}>
        <Icon name="grid" size={16}/>{proj.canvases.indexOf(canvas)+1} / {proj.canvases.length}
      </button>
      <div className="wide-menus">
        <Menu label={<Icon name="more" size={20}/>} ariaLabel="Design actions" triggerClassName="icon-btn" align="end">
          <MenuItem icon="sparkle" label="AI" onClick={()=>openTool('ai')}/>
          <MenuItem icon="paste" label="Paste from clipboard" onClick={()=>clipboard.paste()}/>
          <MenuItem icon="text" label="Source text" onClick={onSource}/>
          <MenuItem icon="sliders" label="Advanced properties" onClick={()=>openTool('properties')}/>
          {onResize && <MenuItem icon="duplicate" label="Resize as a copy" onClick={onResize} />}
          {onBulkCreate && <MenuItem icon="duplicate" label="Bulk create" onClick={onBulkCreate} />}
          <MenuItem icon="templates" label="Back to home" onClick={() => { dispatch({ type: 'close-project' }); studioShow(dispatch,'home'); }} />
          <MenuItem icon="plus" label="New design" onClick={() => { dispatch({ type: 'close-project' }); }} />
          <MenuItem icon="duplicate" label="Duplicate design" onClick={() => dispatch({ type: 'duplicate-project', id: proj.id })} />
          <MenuItem icon="save" label="Save as template" onClick={saveAsTemplate} />
          <MenuDivider />
          <MenuItem icon="duplicate" label="Copy slide style" onClick={() => dispatch({type:'open-copy-slide-style',id:canvas.id})} />
          <MenuItem icon="upload" label="Export .petal.json" onClick={() => exportProjectFile(proj)} />
          <MenuItem icon="upload" label="Import .petal.json" onClick={() => importRef.current?.click()} />
        </Menu>
        <input type="file" ref={importRef} accept=".json,.petal.json,application/json" hidden onChange={importPetalFile}/>
      </div>
      <div className="wide-history">
        <button className="icon-btn" aria-label="Undo" disabled={!state.past.length} onClick={()=>dispatch({type:'undo'})}><Icon name="undo" size={18}/></button>
        <button className="icon-btn" aria-label="Redo" disabled={!state.future.length} onClick={()=>dispatch({type:'redo'})}><Icon name="redo" size={18}/></button>
      </div>

      {/* Design name (editable) */}
      <div className="wide-name" style={{ flex: 1, minWidth:0, overflow:'hidden', display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 12 }}>
        {renaming ? (
          <input autoFocus className="text-input"
            style={{ maxWidth: 320, textAlign: 'center', fontSize: 14 }}
            value={renameVal}
            onChange={e => setRenameVal(e.target.value)}
            onBlur={commitRename}
            onKeyDown={e => { if (e.key === 'Enter') e.target.blur(); if (e.key === 'Escape') { setRenameVal(proj.name); setRenaming(false); } }}
          />
        ) : (
          <button onClick={() => setRenaming(true)} className="btn-ghost"
            style={{ padding: '6px 12px', borderRadius: 8, display: 'flex', alignItems: 'center', gap: 8, minWidth:0, maxWidth:'100%', overflow:'hidden' }}>
            <span title={proj.name} style={{ fontSize: 14, fontWeight: 500, color: 'var(--ink)', whiteSpace:'nowrap', overflow:'hidden', textOverflow:'ellipsis',minWidth:0 }}>{proj.name}</span>
            <span style={{ fontSize: 11, color: 'var(--ink-3)', fontVariantNumeric: 'tabular-nums',whiteSpace:'nowrap',flexShrink:0 }}>· {canvas.w}×{canvas.h}</span>
          </button>
        )}
        <SaveIndicator />
      </div>

      {/* Zoom cluster */}
      <div className="wide-zoom" style={{ display: 'flex', alignItems: 'center', gap: 2, background: 'var(--pink-50)', borderRadius: 10, padding: 3 }}>
        <button className="icon-btn tt" aria-label="Zoom out" data-tt="Zoom out" onClick={zoomOut}><Icon name="zoom_out" size={16} /></button>
        <button className="btn-ghost" onClick={zoomFit} style={{ padding: '4px 10px', fontSize: 12, minWidth: 56, fontVariantNumeric: 'tabular-nums' }}>
          {Math.round(state.zoom * 100)}%
        </button>
        <button className="icon-btn tt" aria-label="Zoom in" data-tt="Zoom in" onClick={zoomIn}><Icon name="zoom_in" size={16} /></button>
        <button className="icon-btn tt" aria-label="Fit to screen" data-tt="Fit" onClick={zoomFit}><Icon name="fit" size={16} /></button>
      </div>

      <button className="wide-preview" aria-label="Preview and download" onClick={onPreview}><Icon name="eye" size={18}/><span>Preview</span></button>
      <button className="icon-btn" aria-label="Layers" aria-expanded={openSheet==='layers'} onClick={()=>openTool('layers')}><Icon name="layer" size={19}/></button>
      {/* Download */}
      <div style={{ position: 'relative' }}>
        <button ref={downloadBtnRef} className="icon-btn" title="Quick export" aria-label="Quick export"
          onClick={() => setDownloadOpen(o => !o)} disabled={exporting}
          aria-expanded={downloadOpen}>
          <Icon name="image_export" size={19}/>
        </button>
        {downloadOpen && (
          <div ref={downloadRef}
            style={{ position: 'absolute', top: 'calc(100% + 6px)', right: 0, width: 280, maxHeight:'75dvh',overflowY:'auto',
              background: 'white', borderRadius: 14, padding: 8,
              boxShadow: 'var(--shadow-lg)', border: '1px solid var(--line)', zIndex: 1000 }}>
            <MenuLabel>File type</MenuLabel>
            <ExportOption title="PNG image" desc="High-res raster, transparent bg" icon="image_export" onClick={() => doExport('png')} />
            <ExportOption title="JPEG image" desc="Smaller file, opaque background" icon="image_export" onClick={() => doExport('jpg')} />
            <ExportOption title="PDF (vector)" desc="Print-ready, all pages" icon="pdf" onClick={() => doExport('pdf')} recommended />
            <ExportOption title="SVG (vector)" desc="Editable in other apps" icon="svg_icon" onClick={() => doExport('svg')} />
            <MenuDivider />
            <MenuLabel>Scope</MenuLabel>
            <div style={{ padding: '4px 10px 8px', fontSize: 11, color: 'var(--ink-3)' }}>
              Exports all {proj.canvases.length} page{proj.canvases.length === 1 ? '' : 's'} by default.
            </div>
            <button data-menu-item onClick={() => doExport('png', 'current')}
              style={{ width: '100%', padding: '8px 10px', borderRadius: 8, fontSize: 12,
                textAlign: 'left', color: 'var(--ink-2)', background: 'transparent' }}
              onMouseEnter={e => e.currentTarget.style.background = 'var(--pink-50)'}
              onMouseLeave={e => e.currentTarget.style.background = 'transparent'}>
              Export current page only (PNG)
            </button>
          </div>
        )}
      </div>

      {/* Save-as-template modal */}
      {saveTemplateOpen && (
        <div className="modal-back" onClick={() => setSaveTemplateOpen(false)}>
          <div className="modal" onClick={e => e.stopPropagation()}>
            <h3 style={{ margin: '0 0 6px', fontFamily: 'DM Serif Display', fontWeight: 400, fontSize: 22 }}>Save as template</h3>
            <p style={{ margin: '0 0 14px', color: 'var(--ink-3)', fontSize: 12 }}>
              Save this design so you can start new projects from it.
            </p>
            <input autoFocus className="text-input" value={saveTemplateName}
              onChange={e => setSaveTemplateName(e.target.value)}
              onKeyDown={e => { if (e.key === 'Enter') commitSaveTemplate(); if (e.key === 'Escape') setSaveTemplateOpen(false); }}
              style={{ fontSize: 15, padding: 12 }} />
            <div style={{ display: 'flex', gap: 8, marginTop: 16, justifyContent: 'flex-end' }}>
              <button className="btn btn-ghost" onClick={() => setSaveTemplateOpen(false)}>Cancel</button>
              <button className="btn btn-primary" onClick={commitSaveTemplate}>Save template</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function ExportOption({ title, desc, icon, onClick, recommended }) {
  return (
    <button data-menu-item onClick={onClick}
      style={{ display: 'flex', width: '100%', padding: 10, borderRadius: 10,
        alignItems: 'center', gap: 12, textAlign: 'left', transition: 'background .1s' }}
      onMouseEnter={e => e.currentTarget.style.background = 'var(--pink-50)'}
      onMouseLeave={e => e.currentTarget.style.background = 'transparent'}>
      <div style={{ width: 36, height: 36, borderRadius: 10, background: 'var(--pink-100)',
        color: 'var(--pink-600)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
        <Icon name={icon} size={18} />
      </div>
      <div style={{ flex: 1 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <span style={{ fontSize: 13, fontWeight: 500, color: 'var(--ink)' }}>{title}</span>
          {recommended && (<span style={{ fontSize: 9, fontWeight: 600, textTransform: 'uppercase', letterSpacing: '.06em',
            background: 'var(--pink-200)', color: 'var(--pink-600)', padding: '2px 6px', borderRadius: 4 }}>Recommended</span>)}
        </div>
        <div style={{ fontSize: 11, color: 'var(--ink-3)', marginTop: 2 }}>{desc}</div>
      </div>
    </button>
  );
}

// ---------- Editor screen ----------
function WideKeyboard({dismiss,fit}) {
  const {state,dispatch}=useStore();
  // Keyboard
  mE(() => {
    const onKey = (e) => {
      if (e.defaultPrevented || isTypingInInput(e) || e.target.closest?.('select,dialog,.modal-back,[role=dialog]') || document.querySelector('dialog[open],.modal-back')) return;
      const meta = e.metaKey || e.ctrlKey;
      const canvas = activeCanvas(state);
      if (!canvas) return;
      const editable=canvas.elements.filter(el=>!el.locked&&!el.hidden);
      const ids=editable.filter(el=>state.selection.includes(el.id)).map(el=>el.id);
      if(meta && ['+','=','-','0'].includes(e.key)){
        e.preventDefault();
        if(e.key==='0') fit();
        else dispatch({type:'set-zoom',zoom:clamp(state.zoom*(e.key==='-'?1/1.2:1.2),.05,4)});
        return;
      }
      if (meta && e.key === 'z' && !e.shiftKey) { e.preventDefault(); dispatch({ type: 'undo' }); return; }
      if (meta && (e.key === 'y' || (e.shiftKey && (e.key === 'z' || e.key === 'Z')))) { e.preventDefault(); dispatch({ type: 'redo' }); return; }
      if (meta && e.key === 'd' && ids.length) { e.preventDefault(); dispatch({ type: 'duplicate-elements', ids }); return; }
      if (meta && e.key === 'a') { e.preventDefault(); dispatch({ type: 'set-selection', ids: editable.map(el => el.id) }); return; }
      if (state.selection.length && (e.key === ']' || e.key === '[')) {
        e.preventDefault();
        const id = ids[0];
        const idx = canvas.elements.findIndex(el => el.id === id);
        if (idx < 0) return;
        const to = e.key === ']'
          ? (meta ? canvas.elements.length - 1 : Math.min(idx + 1, canvas.elements.length - 1))
          : (meta ? 0 : Math.max(idx - 1, 0));
        dispatch({ type: 'reorder-element', id, to }); return;
      }
      if ((e.key === 'Backspace' || e.key === 'Delete') && ids.length) {
        e.preventDefault(); dispatch({ type: 'delete-elements', ids }); return;
      }
      if (e.key === 'Escape') { dismiss(); return; }
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.key) && state.selection.length) {
        e.preventDefault();
        const step = e.shiftKey ? 20 : 2;
        const dx = e.key === 'ArrowLeft' ? -step : e.key === 'ArrowRight' ? step : 0;
        const dy = e.key === 'ArrowUp' ? -step : e.key === 'ArrowDown' ? step : 0;
        dispatch({type:'update-elements-batch',updates:editable.filter(el=>ids.includes(el.id))
          .map(el=>({id:el.id,patch:{x:el.x+dx,y:el.y+dy}}))});
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [state, dispatch, dismiss, fit]);
  return null;
}

// A stable string signature of a canvas's user-visible content (for thumbnail effect dep).
function sigForThumb(canvas) {
  if (!canvas) return '';
  try {
    const sources=sigForThumb.sourceCache||(sigForThumb.sourceCache=new Map());
    // Retain only sources still used on the current cover.
    const live=new Set(canvas.elements.map(e=>e.src));
    if(canvas.bg?.type==='image')live.add(canvas.bg.value);
    for(const key of sources.keys())if(!live.has(key))sources.delete(key);
    const sourceKey=src=>{
      if(!src)return '';
      if(sources.has(src))return sources.get(src);
      let hash=2166136261;for(let i=0;i<src.length;i++)hash=Math.imul(hash^src.charCodeAt(i),16777619);
      const key=src.length+':'+(hash>>>0);sources.set(src,key);if(sources.size>24)sources.delete(sources.keys().next().value);return key;
    };
    const bg=canvas.bg?.type==='image'?{...canvas.bg,value:sourceKey(canvas.bg.value)}:canvas.bg;
    return canvas.w + 'x' + canvas.h + '|' + JSON.stringify(bg) + '|' +
      canvas.elements.map(e => e.id + ':' + Math.round(e.x) + ',' + Math.round(e.y) + ',' +
        Math.round(e.w) + ',' + Math.round(e.h) + ',' + Math.round(e.rot||0) + ',' +
        (e.text||'') + ',' + (e.fill||'') + ',' + (e.color||'') + ',' + !!e.flipX + ',' + !!e.flipY + ',' +
        sourceKey(e.src) + ',' + (e.type==='icon' ? e.name : '') + ',' + (e.artworkRevision||'') + ',' + JSON.stringify(e.crop||null) + ',' + JSON.stringify(e.filter||null) + ',' + JSON.stringify([e.opacity,e.fontFamily,e.fontSize,e.fontWeight,e.lineHeight,e.letterSpacing,e.align,e.italic,e.underline,e.textEffect,e.textEffectColor,e.textOutlineThickness,e.highlightWords,e.keywordHighlightStyle,e.keywordHighlightColor,e.keywordHighlightColors,e.fadeColor,e.fadeDirection,e.fadeCoverage,e.fadeSoftness])).join('|');
  } catch { return ''; }
}

function blobToDataURL(blob) {
  return new Promise((res, rej) => {
    const r = new FileReader();
    r.onload = () => res(r.result);
    r.onerror = rej;
    r.readAsDataURL(blob);
  });
}

// ---------- App root ----------
function App() {
  const { state } = useStore();
  const isMobile = useIsMobile();
  const inEditor = !!state.activeProjectId && !!activeProject(state);
  if (inEditor) return <FinalProjectWorkspace isMobile={isMobile} />;
  if (state.view === 'carousel' || state.view === 'words') return <ContentWorkspace key={state.view} startWithWords={state.view==='words'} />;
  if (state.view === 'ready-content') return <ContentLibrary />;
  if (state.view === 'repurpose') return <RepurposeScreen />;
  if (state.view === 'launch') return <LaunchScreen />;
  if (state.view === 'history') return <HistoryScreen />;
  return <SimpleStudioHome />;
}

function RecoveryScreen({retry}){
  const {state,dispatch,retrySave}=useStore();
  mE(()=>{retrySave();},[retrySave]);
  return <main role="alert" style={{padding:24,maxWidth:460,margin:'10vh auto',color:'#48223b'}}>
    <h2 style={{fontFamily:'DM Serif Display'}}>The editor stopped responding</h2>
    <p>The last action may not have worked. Check the save status before leaving.</p>
    <SaveIndicator/>
    <div style={{display:'flex',gap:8,flexWrap:'wrap',marginTop:16}}>
      <button className="btn btn-primary" onClick={retry}>Try again</button>
      <button className="btn btn-tonal" onClick={()=>{dispatch({type:'close-project'});retry();}}>Back to Home</button>
      <button className="btn btn-tonal" onClick={()=>exportEditableProjectFile(state)}>Download editable backup</button>
    </div>
  </main>;
}

class ErrorBoundary extends React.Component {
  constructor(props) { super(props); this.state = { err: null }; }
  static getDerivedStateFromError(err) { return { err }; }
  componentDidCatch(err, info) { console.error('App crash:', err, info); }
  render() {
    if(!this.state.err)return this.props.children;
    if(this.props.workspace)return <RecoveryScreen retry={()=>this.setState({err:null})}/>;
    return <main role="alert" style={{padding:24,marginTop:'12vh'}}>
      <h2>Content Studio couldn’t open</h2>
      <p>Reload to open the last saved version. Recent unsaved changes may be missing.</p>
      <button className="btn btn-primary" onClick={()=>location.reload()}>Reload studio</button>
    </main>;
  }
}

function EditFailureNotice(){
  const {state,dispatch}=useStore();
  if(!state.editFailed)return null;
  return <aside role="alert" style={{position:'fixed',top:'calc(10px + env(safe-area-inset-top))',left:12,right:12,zIndex:5100,
    padding:12,background:'#fff0f5',color:'#68244f',borderRadius:12,display:'flex',alignItems:'center',gap:10}}>
    <span>That edit couldn’t be applied. Your previous work is still open.</span>
    <button className="btn btn-tonal" onClick={()=>dispatch({type:'dismiss-edit-error'})}>OK</button>
  </aside>;
}

ReactDOM.createRoot(document.getElementById('root')).render(
  <ErrorBoundary>
    <StoreProvider>
      <ErrorBoundary workspace>
        <App />
        <FramePhotoPicker />
        <PhotoCropPicker />
        <PhotoCutoutPicker />
      </ErrorBoundary>
      <EditFailureNotice/>
      <SaveErrorBanner />
    </StoreProvider>
  </ErrorBoundary>
);

Object.assign(window, { Menu, MenuItem, MenuDivider, MenuLabel, SaveIndicator, blobToDataURL });

