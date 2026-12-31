function repurposeIdeaTitle(source) {
  return source.trim().split(/\r?\n/)[0].replace(/^#+\s*/, '').slice(0, 90) || 'Untitled idea';
}

function showRepurpose(dispatch, seed) {
  studioSession.setItem(REPURPOSE_SEED_KEY, JSON.stringify(seed));
  studioShow(dispatch, 'repurpose');
}

function openRepurposeIdea(dispatch, ideaId) {
  showRepurpose(dispatch, { ideaId, returnTo: { myIdeas: true } });
}

function showLibraryPost(dispatch, postId) {
  if (postId) studioSession.setItem('wpr-ready-selected', postId);
  studioSession.removeItem('wpr-library-my-ideas');
  studioShow(dispatch, 'ready-content');
}

function returnToRepurposeFromCanvas(dispatch, project) {
  let seed;
  try { seed = JSON.parse(studioSession.getItem(REPURPOSE_CANVAS_RETURN_KEY) || 'null'); } catch {}
  studioSession.removeItem(REPURPOSE_CANVAS_RETURN_KEY);
  if(seed?.library&&seed.ideaId===project.repurposeIdeaId){
    studioSession.removeItem('wpr-ready-selected');
    studioShow(dispatch,'ready-content');
    return;
  }
  if (seed?.mode === 'formats' && !project.repurposeIdeaId) showRepurpose(dispatch, seed);
  else if (seed?.ideaId && seed.ideaId === project.repurposeIdeaId) showRepurpose(dispatch, seed);
  else if (project.repurposeIdeaId) openRepurposeIdea(dispatch, project.repurposeIdeaId);
  else showRepurpose(dispatch, { mode: 'formats' });
}

function openRepurposeIdeasLibrary(dispatch) {
  studioSession.removeItem('wpr-ready-selected');
  studioSession.removeItem('wpr-library-browse');
  studioSession.setItem('wpr-library-my-ideas', 'yes');
  studioShow(dispatch, 'ready-content');
}

function RepurposeIdeasLibrary({ ideas, onOpen }) {
  const visible = ideas.filter(idea => idea.source.trim() || idea.versions.length);
  return <section aria-labelledby="rp-ideas-heading">
    <h2 id="rp-ideas-heading">My Content</h2>
    {!visible.length && <p className="simple-muted">Ideas and their versions appear here as you work in Repurpose.</p>}
    <div className="simple-grid">
      {visible.map(idea => {
        const formats = idea.versions.reduce((total, version) => total + version.formats.length, 0);
        return <button type="button" className="simple-card rp-idea-tile" key={idea.id} onClick={() => onOpen(idea.id)}>
          <strong>{repurposeIdeaTitle(idea.source)}</strong>
          <span className="simple-muted">{idea.versions.length
            ? idea.versions.length + (idea.versions.length === 1 ? ' angle version' : ' angle versions') + ' · ' + formats + (formats === 1 ? ' post' : ' posts')
            : 'Draft idea'}</span>
        </button>;
      })}
    </div>
  </section>;
}

function RepurposeLibraryPicker({ onClose, onPick }) {
  const { state, dispatch } = useStore();
  const [search, setSearch] = React.useState('');
  const dialog = React.useRef(null);
  React.useEffect(() => {
    dispatch({ type: 'import-ready-posts', posts: window.WONDER_READY_POSTS || [] });
    const node = dialog.current;
    node.showModal();
    return () => node.close();
  }, []);
  const posts = (state.calendar || []).filter(post => !post.libraryRemoved && ['wp-weeks-1-8', 'user-uploads'].includes(post.packId));
  const matches = filterReadyLibrary(posts, { search }).sort(compareReadyLibraryPosts);
  return <dialog ref={dialog} className="cw-review" aria-labelledby="rp-library-picker-title"
    onCancel={event => { event.preventDefault(); onClose(); }}>
    <header className="cw-review-header">
      <h2 id="rp-library-picker-title">Choose from Library</h2>
      <label className="rp-library-search">Search posts<input type="search" value={search} onChange={event => setSearch(event.target.value)}/></label>
    </header>
    <div className="cw-review-body">
      {matches.length ? <div className="rp-library-results">{matches.map(post =>
        <button type="button" key={post.id} disabled={!libraryRepurposeSource(post)}
          onClick={() => onPick(post)}>{post.title}</button>)}</div> : <p role="status">No matching posts.</p>}
    </div>
    <footer className="cw-review-footer"><button type="button" onClick={onClose}>Cancel</button></footer>
    <style>{`
      .rp-library-search{display:grid;gap:4px;font-size:14px;font-weight:600}
      .rp-library-search input{width:100%;min-height:44px;box-sizing:border-box;border:1px solid #ddc5d6;border-radius:8px;padding:8px;font:16px Montserrat,sans-serif}
      .rp-library-results{display:grid;gap:8px}
      .rp-library-results button{text-align:left;overflow-wrap:anywhere}
    `}</style>
  </dialog>;
}

function RewriteCard({version, output, busy, feedback, edit, regenerate, copy, remove, design, projects}) {
  const [editing,setEditing]=React.useState(false);
  const text=output?.text ?? [version.hook,version.outline].filter(Boolean).join('\n\n');
  const tone=REPURPOSE_ANGLES[version.angle]?.label||version.angle;
  const label=tone+(version.rewrite?'':' · '+(REPURPOSE_FORMATS[output?.format]?.label||'Saved idea'));
  const tools=[
    [editing?'Done':'Edit',editing?'check':'edit',()=>setEditing(!editing)],
    ['Regenerate','refresh',regenerate],
    ['Copy','copy',()=>copy(text)],
    ['Delete','trash',remove]
  ];
  return <article className="rewrite-card">
    <header><strong>{label}</strong>
      {tools.map(([name,icon,action])=><button key={name} type="button" disabled={busy || (name==='Copy'&&!text.trim())}
        aria-label={name+' '+label} title={name} onClick={action}><Icon name={icon} size={17}/></button>)}
    </header>
    {editing?<textarea autoFocus rows={7} aria-label={'Edit '+label+' text'} disabled={busy} value={text}
      onChange={e=>edit(e.target.value)}/>:<p>{text}</p>}
    {feedback}
    <footer>{['carousel','post'].map(kind=>{
      const id=kind==='carousel'?output?.projectId:output?.postId;
      const saved=id&&projects.find(p=>p.id===id);
      return <button type="button" key={kind} disabled={busy||(!saved&&!text.trim())}
        onClick={()=>design(kind,text,saved)}>{saved?'Open':'Create'} {kind}</button>;
    })}</footer>
  </article>;
}

function RepurposeScreen({embedded}={}) {
  const { state, dispatch } = useStore();
  const [seed] = React.useState(() => {
    if(embedded)return {ideaId:embedded.idea.id};
    try { return JSON.parse(studioSession.getItem(REPURPOSE_SEED_KEY) || '{}') || {}; }
    catch { return {}; }
  });
  const ideas = state.repurposeIdeas || [];
  const [ideaId, setIdeaId] = React.useState(() => {
    if (seed.input) return repurposeLibraryIdea(ideas, seed.postId)?.id || uid();
    return ideas.find(idea => idea.id === seed.ideaId)?.id || ideas[0]?.id || uid();
  });
  const [mode, setMode] = React.useState(seed.mode === 'formats' ? 'formats' : 'angles');
  const [pickingPost, setPickingPost] = React.useState(false);
  const platformSeed = seed;
  const [busy, setBusy] = React.useState('');
  const [notice, setNotice] = React.useState('');
  const [error, setError] = React.useState('');
  const [copyFallback, setCopyFallback] = React.useState('');
  const copyField = React.useRef(null);
  const operation = React.useRef(false);
  const mounted=React.useRef(true);
  React.useEffect(()=>{mounted.current=true;return ()=>{mounted.current=false;};},[]);
  const idea = ideas.find(item => item.id === ideaId);
  const source = idea?.source ?? '';
  const angles = idea?.angles ?? REPURPOSE_DEFAULT_ANGLES;
  const provider = 'gemini';
  const versions = idea?.versions ?? [];
  const update = changes => dispatch({ type: 'update-repurpose-idea', id: ideaId, ...changes });
  const patch = changes => update({ patch: changes });

  React.useEffect(() => {
    if(embedded)return;
    try { studioSession.removeItem(REPURPOSE_SEED_KEY); } catch {}
    if (!idea && typeof seed.input === 'string' && seed.input.trim()) {
      patch({ source: seed.input, ...(seed.postId ? { libraryPostId: seed.postId } : {}) });
    }
  }, []);

  React.useEffect(() => {
    if (copyFallback) { copyField.current?.focus(); copyField.current?.select(); }
  }, [copyFallback]);

  const goLibrary = () => openRepurposeIdeasLibrary(dispatch);
  const back = () => {
    if (seed.returnTo?.postId) showLibraryPost(dispatch, seed.returnTo.postId);
    else if (seed.returnTo?.myIdeas) goLibrary();
    else studioBack(dispatch, 'repurpose', 'words');
  };
  const backLabel = seed.returnTo?.postId ? 'Back to Library post'
    : seed.returnTo?.myIdeas ? 'Back to My Content' : studioBackLabel('repurpose', 'words');
  const choosePost = post => {
    const text = libraryRepurposeSource(post);
    if (!text) return;
    const existing = repurposeLibraryIdea(ideas, post.id);
    const id = existing?.id || uid();
    if (!existing) dispatch({ type: 'update-repurpose-idea', id, patch: { source: text, libraryPostId: post.id } });
    setIdeaId(id); setPickingPost(false); setError(''); setCopyFallback(''); setNotice('');
  };
  const rememberCanvasReturn = (nextMode = 'angles') => {
    studioSession.setItem(REPURPOSE_CANVAS_RETURN_KEY, JSON.stringify({ ideaId, library:!!embedded, returnTo: seed.returnTo, mode: nextMode }));
  };
  const newIdea = () => {
    setIdeaId(uid()); setNotice(''); setError(''); setCopyFallback('');
  };
  const toggleAngle = angle => {
    if (angles.includes(angle)) patch({ angles: angles.filter(value => value !== angle) });
    else patch({ angles: [...angles, angle] });
  };
  const [target,setTarget]=React.useState('');
  const [focusId,setFocusId]=React.useState('');
  React.useEffect(()=>{
    if(!embedded&&focusId)document.getElementById('version-'+focusId)?.scrollIntoView({block:'start'});
  },[focusId]);
  const run = async (key,label,task) => {
    if(operation.current)return;
    operation.current=true;
    setTarget(key); setBusy(label); setError(''); setNotice(''); setCopyFallback('');
    try {await task();}
    catch(err){setError(err?.message||'Could not finish. Please try again.');}
    finally{operation.current=false;setBusy('');}
  };
  const generate=(key='',previous=null)=>run(key,'Writing…',async()=>{
    const selected=previous?[previous.angle]:angles;
    const results=await rewriteRepurposePosts({source:previous?.source||source,angles:selected,brand:state.brand,vocab:state.vocab,provider});
    update({versions:results});
    setTarget('');
    if(results.length<selected.length)setNotice('Missing tones: '+selected.filter(a=>!results.some(v=>v.angle===a)).map(a=>REPURPOSE_ANGLES[a].label).join(', ')+'. Try those again.');
    else if(embedded)embedded.choose(results[0].formats[0].id);
    else setFocusId(results[results.length-1].id);
  });
  const design=(key,version,output,kind,text,saved)=>run(key,saved?'Opening…':'Creating '+kind+'…',async()=>{
    if(saved){
      rememberCanvasReturn();
      dispatch({type:'open-project',id:saved.id});return;
    }
    let words=text.trim();
    if(kind==='post'){
      // Keep the complete rewrite as the caption and use its opening line as artwork.
      const opening=words.replace(/^#+\s*/, '').match(/^[^\n]*?[.!?](?=\s|$)|^[^\n]+/)?.[0]||words;
      words=opening.length<=110?opening:opening.slice(0,107).replace(/\s+\S*$/,'')+'…';
    }
    if(kind==='carousel'&&output?.format!=='carousel'){
      const generated=await generateRepurposeFormat({version:{...version,source:words,hook:words.split('\n')[0],outline:'Structure this finished post into slides. Keep the wording and tone.'},format:'carousel',brand:state.brand,vocab:state.vocab,provider});
      words=generated.text;
    }
    const draft=contentDraftNew(words);
    draft.name=repurposeIdeaTitle(text);
    draft.caption=output?.format==='carousel'?'':text;
    draft.settings={...draft.settings,format:kind,autoClosing:false,split:'paragraphs'};
    draft.slides=prepareContentSlides(words,draft.settings);
    if(kind==='carousel'&&draft.slides.length<2)throw new Error('Could not separate the slides. Please try again.');
    await loadCarouselFonts(state.brand);
    if(!mounted.current)return;
    const project={...contentProjectFromDraft(draft,state.brand),repurposeIdeaId:ideaId};
    const link=kind==='carousel'?{projectId:project.id}:{postId:project.id};
    if(output)update({versionId:version.id,outputId:output.id,outputPatch:link});
    else update({versionId:version.id,output:{id:uid(),format:'caption',text,...link}});
    rememberCanvasReturn();
    dispatch({type:'create-project',project});
  });
  const feedback=key=>target===key&&<>
    {(busy||notice)&&<div role="status">{busy||notice}</div>}
    {error&&<p role="alert">{error}</p>}
    {copyFallback&&<label>Copy this text<textarea readOnly ref={copyField} value={copyFallback}/></label>}
  </>;
  React.useEffect(()=>{
    if(!seed.versionId)return;
    const box=document.getElementById('version-'+seed.versionId);
    if(box){box.scrollIntoView({block:'start'});}
  },[seed.versionId]);
  if (mode === 'formats') return <PlatformRepurposeScreen seedInput={platformSeed?.input} seedPlatforms={platformSeed?.platforms} onExploreAngles={() => setMode('angles')} onBack={back} backLabel={backLabel}
    onOpenCanvas={() => rememberCanvasReturn('formats')}/>;

  const cards=versions.flatMap(version=>(version.formats.length?[...version.formats].reverse():[null])
    .map(output=>({version,output,key:output?.id||version.id})));
  const renderCard=({version:v,output,key})=><RewriteCard key={key} version={v} output={output}
          projects={state.projects} busy={!!busy} feedback={feedback(key)}
          edit={text=>{
            if(output)update({versionId:v.id,outputId:output.id,outputPatch:{text},versionPatch:v.rewrite?{hook:text.slice(0,90)}:{}});
            else update({versionId:v.id,versionPatch:{hook:text,outline:''}});
          }}
          copy={text=>run(key,'Copying…',async()=>{if(await copyText(text))setNotice('Copied.');else setCopyFallback(text);})}
          regenerate={()=>generate(key,v)}
          remove={()=>{
            if(!confirm('Delete this version? Saved designs will stay in My Work.'))return;
            if(v.formats.length>1)update({versionId:v.id,versionPatch:{formats:v.formats.filter(f=>f.id!==output.id)}});
            else update({removeVersion:v.id});
          }}
          design={(kind,text,saved)=>design(key,v,output,kind,text,saved)}/>;
  if(embedded)return renderCard(embedded);
  return <div className="simple-shell rp-angle-shell">
    <SimpleStudioStyles/>
    <StudioSectionHeader title="Repurpose" icon="sparkles" onBack={back} disabled={!!busy}
      backLabel={backLabel}
      actions={<SaveIndicator/>}/>
    <StudioSourceTabs current="repurpose" disabled={!!busy}/>
    {pickingPost && <RepurposeLibraryPicker onClose={() => setPickingPost(false)} onPick={choosePost}/>}
    <main className="simple-content"><div className="simple-inner rp-angle-main">
      <RewriteStyles/>
      <section className="rewrite-card rewrite-source">
        <RewriteInput key={ideaId} onPick={()=>setPickingPost(true)} onNew={newIdea}
          canReset={!!source||!!versions.length} value={source} busy={!!busy} onChange={source=>patch({source})}/>
        <strong>Rewrite as</strong>
        <div className="rewrite-tones">{Object.entries(REPURPOSE_ANGLES).map(([id,tone])=>
          <button key={id} disabled={!!busy} aria-pressed={angles.includes(id)} onClick={()=>toggleAngle(id)}>{tone.label}</button>)}</div>
        <button className="rewrite-go" disabled={!!busy||!angles.length||!source.trim()} onClick={()=>generate()}>Generate versions</button>
        {feedback('')}
      </section>
      {!!cards.length&&<strong>Rewritten versions · {cards.length}</strong>}
      {[...versions].reverse().map(v=><div id={'version-'+v.id} key={v.id}>
        {cards.filter(c=>c.version===v).map(renderCard)}
      </div>)}
    </div></main>
  </div>;
}

function RewriteInput({value,busy,onChange,onPick,onNew,canReset}){
  const [expanded,setExpanded]=React.useState(false);
  return <>
    <header><strong>Your words</strong>
      <button type="button" aria-expanded={expanded} onClick={()=>setExpanded(v=>!v)}
        onMouseDown={e=>e.preventDefault()}>{expanded?'Collapse':'Expand'}</button>
      <button disabled={busy} onClick={onPick}>From Library</button>
      <button disabled={busy||!canReset} onClick={onNew}>New</button>
    </header>
    <div className="rewrite-field" data-expanded={expanded}>
      {/* Measure wrapped lines on older Safari too. Keep the final empty line after Enter. */}
      <div className="rewrite-measure" aria-hidden="true">{value+' '}</div>
      <textarea aria-label="Your words" placeholder="Paste or type your text…" value={value}
        disabled={busy} onChange={e=>onChange(e.target.value)}/>
    </div>
  </>;
}

function RewriteStyles(){
  return (      <style>{`
        .rp-angle-main .rewrite-card{padding:12px;border-radius:16px;background:white;border:1px solid #efd8e7;min-width:0;display:grid;gap:8px;color:#53203e}
        .rewrite-card header,.rewrite-card footer,.rewrite-tones{display:flex;gap:5px;align-items:center}
        .rewrite-card header strong{flex:1;overflow-wrap:anywhere;font-size:14px}
        .rewrite-card button{border:1px solid #ead1e2;border-radius:10px;min-height:38px;padding:5px 8px;background:white;color:#76265b;font-weight:600;font-size:13px}
        .rewrite-card header button{min-width:36px;display:grid;place-items:center}
        .rp-angle-main .rewrite-source{background:transparent;padding:0;border:0;grid-template-columns:minmax(0,1fr)}
        .rewrite-source header{flex-wrap:wrap}
        .rewrite-source header strong{min-width:82px}
        .rewrite-field{position:relative;min-height:200px;max-height:max(200px,42vh);max-height:max(200px,42dvh);overflow:hidden}
        .rewrite-field[data-expanded=true]{height:70vh;height:70dvh;max-height:none}
        .rewrite-field .rewrite-measure,.rewrite-field textarea{box-sizing:border-box;width:100%;border:1px solid transparent;padding:12px;font:16px/1.45 Montserrat,sans-serif;white-space:pre-wrap;overflow-wrap:anywhere}
        .rewrite-field .rewrite-measure{visibility:hidden;pointer-events:none;user-select:none}
        .rewrite-field textarea{position:absolute;inset:0;height:100%;resize:none;border-color:#ddc5d6;border-radius:12px}
        .rewrite-field:focus-within{box-shadow:0 0 0 2px #78265f;border-radius:12px}
        .rewrite-card footer button{flex:1;background:#fcf1f8}
        .rewrite-card p{white-space:pre-wrap;overflow-wrap:anywhere;font-size:15px;line-height:1.5;margin:0;color:#372534}
        .rewrite-tones{flex-wrap:wrap}
        .rewrite-card button[aria-pressed=true],.rewrite-card button.rewrite-go{background:#77265c;color:white;border-color:#77265c}
        .rewrite-card button:disabled{opacity:.5}
        .rewrite-card [role=alert]{color:#92223a}
        .rp-angle-main>div[id^=version-]{display:grid;gap:8px;min-width:0}
      `}</style>
);
}
function LibraryRewrites({post,entries,search}){
  const [chosen,choose]=React.useState('');
  const query=search.trim().toLowerCase();
  const items=entries.flatMap(({idea,version})=>(version.formats.length?version.formats:[null]).map(output=>({
    idea,version,output,key:output?.id||version.id,
    label:REPURPOSE_ANGLES[version.angle]?.label||version.angle,
    text:output?.text??[version.hook,version.outline].join(' ')
  }))).reverse().sort((a,b)=>b.idea.updatedAt-a.idea.updatedAt);
  const matches=items.filter(item=>!query||[post.title,item.label,item.text].join(' ').toLowerCase().includes(query));
  const available=matches.length?matches:items;
  const active=available.find(item=>item.key===chosen)||available[0];
  if(!active)return null;
  const names=new Map();
  return <section className="rp-angle-main rewrite-group">
    <strong>{post.title}</strong>
    <small>{items.length} {items.length===1?'version':'versions'} · Updated {timeAgo(items[0].idea.updatedAt)}</small>
    <div className="rewrite-switch">{available.map(item=>{
      const name=item.label+(item.output&&item.output.format!=='caption'?' · '+(REPURPOSE_FORMATS[item.output.format]?.label||item.output.format):'');
      const n=(names.get(name)||0)+1;names.set(name,n);
      return <button type="button" key={item.key} aria-pressed={active.key===item.key} onClick={()=>choose(item.key)}>{name}{n>1?' '+n:''}</button>;
    })}</div>
    <RepurposeScreen key={active.idea.id} embedded={{...active,choose}}/>
  </section>;
}
Object.assign(window,{LibraryRewrites,RewriteStyles});
