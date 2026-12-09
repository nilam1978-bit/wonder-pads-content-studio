// Home dashboard — Recent designs, New from preset, My templates, Starter templates
const { useState: hS, useRef: hR, useEffect: hE, useMemo: hM } = React;

// Big-text covers (restored from the first version of the app). These carry their own words and layout.
// Wording is a placeholder only: no prices, dates or customer quotes. Replace every line with your own.
const BIG_TEXT_STARTERS = [
  // Dark plum story announcement (portrait 1080x1350)
  {name:'Big text · Plum announcement',preset:SIZE_PRESETS[1],bg:'#7d2960',accent:'#FDFBFC',
    els:[
      {type:'text',patch:{text:'WONDER PADS  ·  NEWS',fontFamily:'Instrument Sans',fontSize:26,color:'#F1CFEA',x:80,y:100,w:920,h:40,align:'left',letterSpacing:6,fontWeight:600}},
      {type:'text',patch:{text:'big news\nhere.',fontFamily:'DM Serif Display',fontSize:230,color:'#FDFBFC',x:80,y:380,w:920,h:560,align:'left',italic:true,lineHeight:1}},
      {type:'rect',patch:{fill:'#D98BC6',x:80,y:1050,w:100,h:6,radius:4}},
      {type:'text',patch:{text:'Add one or two short lines\nof detail here.',fontFamily:'Instrument Sans',fontSize:36,color:'#F1CFEA',x:80,y:1090,w:920,h:140,align:'left',lineHeight:1.45}},
    ]},
  // Orchid product spotlight
  {name:'Big text · Orchid spotlight',preset:SIZE_PRESETS[0],bg:'#D98BC6',accent:'#FDFBFC',
    els:[
      {type:'text',patch:{text:'FEATURED',fontFamily:'Instrument Sans',fontSize:24,color:'#FDFBFC',x:100,y:130,w:880,h:40,align:'left',letterSpacing:8,fontWeight:700}},
      {type:'text',patch:{text:'your pad\nname.',fontFamily:'DM Serif Display',fontSize:190,color:'#FDFBFC',x:100,y:200,w:880,h:460,align:'left',italic:true,lineHeight:1.05}},
      {type:'rect',patch:{fill:'#FDFBFC',x:100,y:720,w:880,h:1,radius:0}},
      {type:'text',patch:{text:'length  ·  top fabric  ·  absorbency',fontFamily:'Instrument Sans',fontSize:28,color:'#FDFBFC',x:100,y:760,w:880,h:40,align:'left',letterSpacing:1}},
      {type:'text',patch:{text:'wonder-pads.com',fontFamily:'Instrument Sans',fontSize:26,color:'#FDFBFC',x:480,y:900,w:500,h:40,align:'right',letterSpacing:2}},
    ]},
  // Blush "drop" announcement
  {name:'Big text · Blush announcement',preset:SIZE_PRESETS[0],bg:'#F7E1F0',accent:'#C260A8',
    els:[
      {type:'text',patch:{text:'DAY  ·  TIME',fontFamily:'Instrument Sans',fontSize:28,color:'#C260A8',x:100,y:130,w:880,h:40,align:'left',letterSpacing:8,fontWeight:700}},
      {type:'text',patch:{text:'new drop\nis coming.',fontFamily:'DM Serif Display',fontSize:180,color:'#2A1F2A',x:100,y:220,w:880,h:460,align:'left',lineHeight:1.05}},
      {type:'rect',patch:{fill:'#D98BC6',x:100,y:720,w:80,h:5,radius:4}},
      {type:'text',patch:{text:'Add what is new and\nwhen it is available.',fontFamily:'Instrument Sans',fontSize:34,color:'#56454F',x:100,y:760,w:880,h:160,align:'left',lineHeight:1.45}},
    ]},
  // Pink quote card
  {name:'Big text · Pink quote',preset:SIZE_PRESETS[0],bg:'#F1CFEA',accent:'#7d2960',
    els:[
      {type:'text',patch:{text:'“',fontFamily:'DM Serif Display',fontSize:400,color:'#D98BC6',x:80,y:60,w:300,h:400,align:'left'}},
      {type:'text',patch:{text:'your words or\na kind message\ngo here.',fontFamily:'DM Serif Display',fontSize:84,color:'#2A1F2A',x:100,y:340,w:880,h:460,italic:true,align:'left',lineHeight:1.2}},
      {type:'rect',patch:{fill:'#7d2960',x:100,y:840,w:60,h:3,radius:2}},
      {type:'text',patch:{text:'name, or a Wonder Pads customer',fontFamily:'Instrument Sans',fontSize:24,color:'#56454F',x:100,y:870,w:600,h:40,align:'left',letterSpacing:3}},
      {type:'text',patch:{text:'thank you.',fontFamily:'Caveat',fontSize:64,color:'#C260A8',x:700,y:850,w:280,h:80,align:'right',italic:true}},
    ]},
  // Sage pop-up announcement
  {name:'Big text · Pop-up announcement',preset:SIZE_PRESETS[1],bg:'#4F6B53',accent:'#FDFBFC',
    els:[
      {type:'circle',patch:{fill:'#5C7A60',x:640,y:-160,w:620,h:620}},
      templateIllustration('floral-charming-reusable-pad-market-stall', 690, 65, 315),
      templateIllustration('floral-reusable-cloth-pad-and-fabric-swatches', 715, 960, 275),
      {type:'text',patch:{text:'POP-UP  ·  DAY & DATE',fontFamily:'Instrument Sans',fontSize:26,color:'#E3EEDF',x:80,y:100,w:570,h:40,align:'left',letterSpacing:6,fontWeight:600}},
      {type:'text',patch:{text:'come say\nhello.',fontFamily:'DM Serif Display',fontSize:230,color:'#FDFBFC',x:80,y:380,w:920,h:560,align:'left',italic:true,lineHeight:1}},
      {type:'rect',patch:{fill:'#F1CFEA',x:80,y:1050,w:100,h:6,radius:4}},
      {type:'text',patch:{text:'Event name\nTime  ·  Venue and address',fontFamily:'Instrument Sans',fontSize:36,color:'#E3EEDF',x:80,y:1090,w:600,h:140,align:'left',lineHeight:1.45}},
    ]},
  // Cream event reminder
  {name:'Big text · Event reminder',preset:SIZE_PRESETS[0],bg:'#FDFBFC',accent:'#4F6B53',
    els:[
      {type:'circle',patch:{fill:'#EEF3EA',x:700,y:-180,w:520,h:520}},
      templateIllustration('market-direction-signpost', 780, 0, 225),
      templateIllustration('floral-adorable-reusable-pad-cart', 675, 715, 310),
      {type:'text',patch:{text:'TOMORROW',fontFamily:'Instrument Sans',fontSize:28,color:'#4F6B53',x:100,y:130,w:560,h:40,align:'left',letterSpacing:8,fontWeight:700}},
      {type:'text',patch:{text:'see you\nthere.',fontFamily:'DM Serif Display',fontSize:190,color:'#2A1F2A',x:100,y:220,w:880,h:460,align:'left',italic:true,lineHeight:1.05}},
      {type:'rect',patch:{fill:'#4F6B53',x:100,y:720,w:80,h:5,radius:4}},
      {type:'text',patch:{text:'Event name\nTime  ·  Venue',fontFamily:'Instrument Sans',fontSize:34,color:'#56454F',x:100,y:760,w:560,h:160,align:'left',lineHeight:1.45}},
    ]},
];

// Blank brand backgrounds: keep the familiar Wonder Pads palette, not sample claims.
const STARTER_TEMPLATES = [
  {name:'Hook · Blush',preset:SIZE_PRESETS[0],bg:'#F1CFEA',accent:'#C260A8',brandLayout:'hook',slideKind:'hook'},
  {name:'Closing CTA · Blush',preset:SIZE_PRESETS[0],bg:'#F1CFEA',accent:'#C260A8',brandLayout:'signature',slideKind:'cta'},
  {name:'Hook · Cream',preset:SIZE_PRESETS[1],bg:'#FDFBFC',accent:'#C260A8',brandLayout:'hook',slideKind:'hook'},
  {name:'Closing CTA · Cream',preset:SIZE_PRESETS[1],bg:'#FDFBFC',accent:'#C260A8',brandLayout:'signature',slideKind:'cta'},
  {name:'Blush · Corner branding',preset:SIZE_PRESETS[0],bg:'#F7E1F0',accent:'#C260A8',brandLayout:'corner'},
  {name:'Cream · Header bar',preset:SIZE_PRESETS[0],bg:'#FDFBFC',accent:'#F1CFEA',brandLayout:'header'},
  {name:'Soft blush · Handle strip',preset:SIZE_PRESETS[0],bg:'#FBF0F7',accent:'#7d2960',brandLayout:'strip'},
  {name:'Orchid · Footer bar',preset:SIZE_PRESETS[0],bg:'#D98BC6',accent:'#FDFBFC',brandLayout:'footer'},
  {name:'Pink · Signature',preset:SIZE_PRESETS[0],bg:'#F1CFEA',accent:'#7d2960',brandLayout:'signature'},
  {name:'Plum · Writing frame',preset:SIZE_PRESETS[1],bg:'#7d2960',accent:'#FDFBFC',brandLayout:'frame'},
].map(t => ({...t,els:starterBackgroundElements(t,t.preset).map(el=>({type:el.type,patch:el}))}));
// Big-text covers first (they are the eye-catching ones), then the blank branded backgrounds.
// All big-text looks are 4:5 portrait. Square layouts are centred on the taller canvas (the full-bleed corner circle stays put).
BIG_TEXT_STARTERS.forEach(t => {
  if (t.preset.w === t.preset.h) {
    const dy = (SIZE_PRESETS[1].h - t.preset.h) / 2;
    t.els.forEach(e => { if (typeof e.patch.y === 'number' && e.patch.y >= 0) e.patch.y += dy; });
    t.preset = SIZE_PRESETS[1];
  }
});
STARTER_TEMPLATES.unshift(...BIG_TEXT_STARTERS);

function timeAgo(ts) {
  if (!ts) return '';
  const diff = Date.now() - ts;
  const m = Math.floor(diff / 60000);
  if (m < 1) return 'just now';
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ago`;
  const d = Math.floor(h / 24);
  if (d < 30) return `${d}d ago`;
  const mo = Math.floor(d / 30);
  return `${mo}mo ago`;
}

// A mini svg-preview of a canvas (used for cards without a rasterized thumbnail yet).
function MiniPreview({ canvas, maxW = 240, maxH = 240, fluid = false }) {
  useAppearanceFonts(!!canvas?.elements.some(hasTextAppearance));
  if (!canvas) return null;
  const scale = Math.min(maxW / canvas.w, maxH / canvas.h);
  const w = canvas.w * scale;
  const h = canvas.h * scale;
  const svg = canvasToSVG(canvas);
  if (fluid) return <div className="mobile-page-art" style={{ aspectRatio: `${canvas.w} / ${canvas.h}` }}
    aria-hidden="true" dangerouslySetInnerHTML={{ __html: svg }} />;
  return (
    <div style={{
      width: w, height: h,
      background: canvas.bg?.value || '#FDFBFC',
      borderRadius: 0, boxShadow: 'none',
      overflow:'hidden', position:'relative',
    }}><div style={{width:canvas.w,height:canvas.h,transform:`scale(${scale})`,transformOrigin:'top left'}} dangerouslySetInnerHTML={{__html:svg}}/></div>
  );
}


// ------------------ Home ------------------


// Export helpers
function exportProjectFile(project) {
  const payload = {
    __petal: 'project',
    version: 1,
    exportedAt: now(),
    project: JSON.parse(JSON.stringify(project)),
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  downloadBlob(blob, `${(project.name || 'design').replace(/[^\w-]/g, '_')}.petal.json`);
}

function StudioRestoreReview({ backup, busy, error, onCancel, onDownload, onRestore }) {
  const dialog = hR(null);
  hE(() => {
    const node = dialog.current;
    node.showModal();
    node.querySelector('h2')?.focus();
    return () => node.close();
  }, []);
  const saved = backup.state;
  const ideas = saved.repurposeIdeas || [];
  const angles = ideas.reduce((total, idea) => total + (idea?.versions?.length || 0), 0);
  const writing = (saved.savedRepurpose?.length || 0) + (saved.savedLaunches?.length || 0) +
    (saved.contentDrafts?.length || 0) + (saved.contentDraft ? 1 : 0);
  const exported = new Date(backup.exportedAt ?? NaN);
  return <dialog ref={dialog} className="cw-review" aria-labelledby="studio-restore-title"
    onCancel={event => { event.preventDefault(); if (!busy) onCancel(); }}>
    <header className="cw-review-header">
      <h2 id="studio-restore-title" tabIndex={-1}>Review backup</h2>
      <p style={{ overflowWrap: 'anywhere' }}>{backup.name}
        {Number.isFinite(exported.getTime()) && <> · {exported.toLocaleString()}</>}
      </p>
    </header>
    <div className="cw-review-body">
      <ul>
        <li>{saved.projects.length} designs · {saved.projects.reduce((total, project) => total + project.canvases.length, 0)} slides</li>
        <li>{(saved.calendar || []).filter(post => ['wp-weeks-1-8', 'user-uploads'].includes(post?.packId)).length} library posts</li>
        <li>{ideas.length} Repurpose ideas · {angles} angle versions</li>
        <li>{writing} writing drafts and history entries</li>
        <li>{saved.savedBackgrounds?.length || 0} saved backgrounds{saved.brand && ' · Brand Kit included'}</li>
      </ul>
      <p><strong>Restoring replaces the work in this browser.</strong> You can download a copy of your current studio here first.</p>
      <button type="button" disabled={busy} onClick={onDownload}>Download current backup</button>
      {error && <p role="alert" className="cw-error">{error}</p>}
      {busy && <p role="status">Saving the restored studio…</p>}
    </div>
    <footer className="cw-review-footer cw-choice-actions">
      <button type="button" disabled={busy} onClick={onCancel}>Cancel</button>
      <button type="button" className="cw-primary" disabled={busy} onClick={onRestore}>Restore backup</button>
    </footer>
  </dialog>;
}

function BackupRestoreCard() {
  const { state, restoreStudioBackup } = useStore();
  const fileRef = hR(null);
  const [backup, setBackup] = hS(null);
  const [busy, setBusy] = hS(false);
  const [error, setError] = hS('');
  const [notice, setNotice] = hS('');

  const onFile = async event => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    setError('');
    setNotice('');
    setBusy(true);
    try { setBackup({ ...readStudioBackup(await file.text()), name: file.name }); }
    catch (err) { setError(err.message || 'Could not read this backup.'); }
    finally { setBusy(false); }
  };

  const onRestore = async () => {
    setBusy(true);
    setError('');
    try {
      await restoreStudioBackup(backup.state);
      setBackup(null);
      setNotice('Backup restored and saved in this browser.');
    } catch (err) {
      setError((err.message || 'Could not restore this backup.') + ' Your current studio is still open.');
    } finally { setBusy(false); }
  };

  const nProjects = state.projects.length;
  const nDesigns  = state.projects.reduce((sum, p) => sum + p.canvases.length, 0);
  const nBackgrounds = (state.savedBackgrounds || []).length;
  const nArrangements = (state.brand.savedArrangements || []).length;

  return (
    <div className="wpr-backup-restore-card" style={{ padding: '10px 0 20px', maxWidth: 1400, margin: '0 auto', width: '100%', boxSizing: 'border-box' }}>
      <div style={{
        background: 'white', border: '1px solid var(--line)', borderRadius: 20,
        padding: 20, display: 'flex', alignItems: 'center', gap: 20, flexWrap: 'wrap',
      }}>
        <div style={{
          width: 48, height: 48, borderRadius: 14,
          background: 'var(--pink-100)', color: 'var(--pink-600)',
          display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0,
        }}>
          <Icon name="save" size={20} />
        </div>
        <div style={{ flex: 1, minWidth: 'min(220px, 100%)' }}>
          <div style={{ fontSize: 10, color: 'var(--ink-3)', letterSpacing: '.14em', textTransform: 'uppercase', fontWeight: 600, marginBottom: 4 }}>
            Editable project safety
          </div>
          <div style={{ fontFamily: 'DM Serif Display', fontSize: 20, color: 'var(--ink)', lineHeight: 1.15 }}>
            Back up everything to a file
          </div>
          <div style={{ fontSize: 12, color: 'var(--ink-2)', marginTop: 4, lineHeight: 1.5 }}>
            {nProjects} project{nProjects === 1 ? '' : 's'} · {nDesigns} canvas{nDesigns === 1 ? '' : 'es'} · {nBackgrounds} saved bg · {nArrangements} arrangement{nArrangements === 1 ? '' : 's'} · Brand Kit · library and ideas
          </div>
        </div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
          <button onClick={() => exportEditableProjectFile(state)}
            style={{
              padding: '10px 16px', background: 'var(--ink)', color: 'white',
              border: 'none', borderRadius: 10, cursor: 'pointer', fontSize: 13, fontWeight: 500,
              display: 'inline-flex', alignItems: 'center', gap: 6, fontFamily: 'inherit',
            }}>
            <Icon name="upload" size={14} style={{ transform: 'rotate(180deg)' }} /> Download studio backup
          </button>
          <button disabled={busy} onClick={() => fileRef.current?.click()}
            className="btn btn-tonal"
            style={{ padding: '10px 16px', fontSize: 13, display: 'inline-flex', alignItems: 'center', gap: 6 }}>
            <Icon name="upload" size={14} /> Choose backup to restore
          </button>
          <input ref={fileRef} type="file" accept=".json,application/json" hidden onChange={onFile} />
        </div>
      </div>
      {busy && !backup && <p role="status">Reading backup…</p>}
      {notice && <p role="status">{notice}</p>}
      {!backup && error && <p role="alert" className="cw-error">{error}</p>}
      {backup && <StudioRestoreReview backup={backup} busy={busy} error={error}
        onCancel={() => { setError(''); setBackup(null); }}
        onDownload={() => exportEditableProjectFile(state)} onRestore={onRestore}/>}
    </div>
  );
}

Object.assign(window, { STARTER_TEMPLATES, exportProjectFile, timeAgo, MiniPreview, BackupRestoreCard });
