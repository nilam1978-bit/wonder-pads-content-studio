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

function RepurposeVersionCard({ version, number, newest, busy, onEdit, onCopy, onRegenerate, onMake, onEditOutput, onOpenEditor, projects }) {
  const [format, setFormat] = React.useState('');
  const [feedback, setFeedback] = React.useState(null);
  const outputNode = React.useRef(null);
  React.useEffect(() => {
    if (feedback?.id) outputNode.current?.scrollIntoView({block:'nearest'});
  }, [feedback]);
  const create = async () => {
    setFeedback({pending:true});
    try {
      const output = await onMake(format);
      setFeedback(output ? {id:output.id} : null);
    } catch (err) {
      setFeedback({error:err?.message || 'Could not create this version. Please try again.'});
    }
  };
  const outputs = [...version.formats].reverse();
  const matching = outputs.filter(item => item.format === format);
  const ordered = [...matching, ...outputs.filter(item => item.format !== format)];
  return <details id={'version-'+version.id} className="simple-card rp-angle-card" open={newest}>
    <summary>{REPURPOSE_ANGLES[version.angle].label} · Version {number}</summary>
    <label>Hook<textarea rows={2} value={version.hook} onChange={event => onEdit({ hook: event.target.value })}/></label>
    <label>Outline<textarea rows={3} value={version.outline} onChange={event => onEdit({ outline: event.target.value })}/></label>
    <div className="rp-angle-actions">
      <button type="button" className="simple-action simple-secondary" disabled={!version.hook.trim()} onClick={() => onCopy(version.hook)}>Copy hook</button>
      <button type="button" className="simple-action simple-secondary" disabled={!version.hook.trim()&&!version.outline.trim()} onClick={() => onCopy([version.hook, version.outline].filter(Boolean).join('\n\n'))}>Copy angle</button>
      <button type="button" className="simple-action simple-secondary" disabled={busy || !version.source.trim()} onClick={onRegenerate}>Regenerate angle</button>
    </div>
    <div className="rp-format-picker">
      <label>Make it into…<select value={format} disabled={busy} onChange={event => { setFeedback(null); setFormat(event.target.value); }}>
        <option value="">Choose a format</option>
        {Object.entries(REPURPOSE_FORMATS).map(([key, option]) => <option key={key} value={key}>{option.label}</option>)}
      </select></label>
      <button type="button" className="simple-action" disabled={busy || !format || !version.hook.trim()} onClick={create}>
        {feedback?.pending ? 'Creating…' : format === 'carousel' ? 'Create carousel' : 'Create version'}
      </button>
    </div>
    {feedback?.error ? <p role="alert">{feedback.error}</p> :
      <div role="status" aria-live="polite">
        {feedback?.pending ? 'Creating ' + REPURPOSE_FORMATS[format].label.toLowerCase() + '…'
          : feedback?.id && matching.some(o=>o.id===feedback.id) ? (format==='carousel' ? 'Carousel ready. Tap Open in editor to design your slides.' : 'Version ready.')
          : format && !matching.length && outputs.length ? 'No ' + REPURPOSE_FORMATS[format].label.toLowerCase() + ' yet. Your earlier versions are below.' : ''}
      </div>}
    {ordered.map(output => {
      const spec = REPURPOSE_FORMATS[output.format];
      const savedDesign = projects.some(project => project.id === output.projectId);
      return <div className="rp-output" key={output.id} ref={feedback?.id===output.id ? outputNode : null}>
        <label>{spec.label}<textarea rows={5} value={output.text} onChange={event => onEditOutput(output.id, { text: event.target.value })}/></label>
        <div className="rp-angle-actions">
          <button type="button" className="simple-action simple-secondary" disabled={!output.text.trim()} onClick={() => onCopy(output.text)}>{spec.copyLabel}</button>
          {output.format === 'carousel' && <button type="button" className="simple-action simple-secondary" disabled={busy || (!savedDesign && !output.text.trim())} onClick={() => onOpenEditor(output)}>{savedDesign ? 'Open saved design' : 'Open in editor'}</button>}
        </div>
      </div>;
    })}
  </details>;
}

function RepurposeScreen() {
  const { state, dispatch } = useStore();
  const [seed] = React.useState(() => {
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
  const [platformSeed, setPlatformSeed] = React.useState(null);
  const [busy, setBusy] = React.useState('');
  const [notice, setNotice] = React.useState('');
  const [error, setError] = React.useState('');
  const [copyFallback, setCopyFallback] = React.useState('');
  const copyField = React.useRef(null);
  const operation = React.useRef(false);
  const idea = ideas.find(item => item.id === ideaId);
  const source = idea?.source ?? '';
  const angles = idea?.angles ?? REPURPOSE_DEFAULT_ANGLES;
  const provider = idea?.provider ?? 'built-in';
  const format = idea?.format ?? '';
  const versions = idea?.versions ?? [];
  const update = changes => dispatch({ type: 'update-repurpose-idea', id: ideaId, ...changes });
  const patch = changes => update({ patch: changes });

  React.useEffect(() => {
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
    studioSession.setItem(REPURPOSE_CANVAS_RETURN_KEY, JSON.stringify({ ideaId, returnTo: seed.returnTo, mode: nextMode }));
  };
  const newIdea = () => {
    setIdeaId(uid()); setNotice(''); setError(''); setCopyFallback('');
  };
  const toggleAngle = angle => {
    if (angles.includes(angle)) patch({ angles: angles.filter(value => value !== angle) });
    else if (angles.length < 3) patch({ angles: [...angles, angle] });
  };
  const run = async (label, task, inline = false) => {
    if (operation.current) return;
    operation.current = true;
    setBusy(label); setError(''); setNotice('');
    try { return await task(); }
    catch (err) { if (inline) throw err; setError(err.message || 'Could not complete that request. Try again.'); }
    finally { operation.current = false; setBusy(''); }
  };
  const makeFormat = async (version, choice) => {
    const output = await generateRepurposeFormat({ version, format: choice, brand: state.brand, vocab: state.vocab, provider });
    update({ versionId: version.id, output });
    return output;
  };
  const generate = () => run('Writing angles…', async () => {
    const generated = await generateRepurposeAngles({ source, angles, brand: state.brand, vocab: state.vocab, provider });
    update({ versions: generated });
    const warnings = [];
    if (generated.length !== angles.length) warnings.push('Some angles were missing. You can generate them again.');
    if (format) {
      setBusy('Making ' + REPURPOSE_FORMATS[format].label.toLowerCase() + ' versions…');
      const results = await Promise.allSettled(generated.map(version => makeFormat(version, format)));
      if (results.some(result => result.status === 'rejected')) warnings.push('Some posts could not be generated. Their angles are saved so you can try each format again.');
    }
    setNotice(generated.length + (generated.length === 1 ? ' angle added to My Content.' : ' angles added to My Content.'));
    setError(warnings.join(' '));
  });
  const copy = async text => {
    if (!text.trim()) return;
    if (await copyText(text)) {
      setCopyFallback(''); setNotice('Copied.');
    } else {
      setNotice(''); setCopyFallback(text);
    }
  };
  const openEditor = (version, output) => run('Opening editor…', async () => {
    const existing = state.projects.find(project => project.id === output.projectId);
    if (existing) {
      rememberCanvasReturn();
      dispatch({ type: 'open-project', id: existing.id });
      return;
    }
    const draft = contentDraftNew(output.text);
    draft.name = version.hook.trim().slice(0, 90) || repurposeIdeaTitle(source);
    draft.settings = { ...draft.settings, autoClosing: false, split: 'paragraphs' };
    draft.slides = prepareContentSlides(output.text, draft.settings);
    await loadCarouselFonts(state.brand);
    const project = { ...contentProjectFromDraft(draft, state.brand), repurposeIdeaId: ideaId };
    update({ versionId: version.id, outputId: output.id, outputPatch: { projectId: project.id } });
    rememberCanvasReturn();
    dispatch({ type: 'create-project', project });
  });

  React.useEffect(()=>{
    if(!seed.versionId)return;
    const box=document.getElementById('version-'+seed.versionId);
    if(box){box.open=true;box.scrollIntoView({block:'start'});}
  },[seed.versionId]);
  if (mode === 'formats') return <PlatformRepurposeScreen seedInput={platformSeed?.input} seedPlatforms={platformSeed?.platforms} onExploreAngles={() => setMode('angles')} onBack={back} backLabel={backLabel}
    onOpenCanvas={() => rememberCanvasReturn('formats')}/>;

  const versionGroups = Object.keys(REPURPOSE_ANGLES).map(angle => versions.filter(version => version.angle === angle));
  const numberedVersions = versionGroups.flatMap(group =>
    group.map((version, index) => ({ version, number: index + 1, newest: index === group.length - 1 })).reverse());
  return <div className="simple-shell rp-angle-shell">
    <SimpleStudioStyles/>
    <StudioSectionHeader title="Repurpose" icon="sparkles" onBack={back} disabled={!!busy}
      backLabel={backLabel}
      actions={<SaveIndicator/>}/>
    <StudioSourceTabs current="repurpose" disabled={!!busy}/>
    {pickingPost && <RepurposeLibraryPicker onClose={() => setPickingPost(false)} onPick={choosePost}/>}
    <main className="simple-content"><div className="simple-inner rp-angle-main">
      <div className="rp-angle-actions">
        <button type="button" className="simple-action simple-secondary" disabled={!!busy} onClick={goLibrary}>My Content</button>
        <button type="button" className="simple-action simple-secondary" disabled={!!busy || (!source && !versions.length)} onClick={newIdea}>New idea</button>
        <button type="button" className="simple-action simple-secondary" disabled={!!busy} onClick={() => {
          setPlatformSeed({ input: source, platforms: seed.platforms }); setMode('formats');
        }}>Choose platform formats</button>
      </div>
      <section className="rp-angle-settings" aria-label="Explore angles">
        <button type="button" className="simple-action simple-secondary" disabled={!!busy} onClick={() => setPickingPost(true)}>Choose from Library</button>
        <label>Your idea<textarea rows={4} value={source} disabled={!!busy} onChange={event => patch({ source: event.target.value })}/></label>
        <fieldset disabled={!!busy}><legend>Angles · {angles.length} selected · up to 3 per round</legend><div className="rp-angle-actions">
          {Object.entries(REPURPOSE_ANGLES).map(([key, option]) => <button type="button" key={key} className="simple-action simple-secondary"
            aria-pressed={angles.includes(key)} disabled={!angles.includes(key) && angles.length >= 3} onClick={() => toggleAngle(key)}>{option.label}</button>)}
        </div></fieldset>
        <div className="rp-angle-settings-row">
          <label>Format (optional)<select value={format} disabled={!!busy} onChange={event => patch({ format: event.target.value })}>
            <option value="">Angles only</option>
            {Object.entries(REPURPOSE_FORMATS).map(([key, option]) => <option value={key} key={key}>{option.label}</option>)}
          </select></label>
          <label>Writer<select value={provider} disabled={!!busy} onChange={event => patch({ provider: event.target.value })}>
            <option value="built-in">Built-in</option><option value="gemini">Gemini</option>
          </select></label>
        </div>
        <button type="button" className="simple-action" disabled={!!busy || !angles.length || !source.trim()} onClick={generate}>
          {versions.length ? 'Generate more angles' : 'Generate angles'}
        </button>
      </section>
      <div role="status" aria-live="polite">{busy || notice}</div>
      {error && <p role="alert">{error}</p>}
      {copyFallback && <section className="simple-card">
        <label>Copy this text<textarea readOnly value={copyFallback} ref={copyField} onFocus={event => event.currentTarget.select()}/></label>
        <button type="button" className="simple-action simple-secondary" onClick={() => setCopyFallback('')}>Close copy text</button>
      </section>}
      {numberedVersions.map(({ version, number, newest }) => <RepurposeVersionCard key={version.id} version={version} number={number} newest={newest}
        busy={!!busy} projects={state.projects} onCopy={copy}
        onEdit={versionPatch => update({ versionId: version.id, versionPatch })}
        onRegenerate={() => run('Writing a fresh angle…', async () => {
          const generated = await generateRepurposeAngles({ source: version.source, angles: [version.angle], brand: state.brand, vocab: state.vocab, provider });
          update({ versions: generated });
          setNotice('New version added to My Content.');
        })}
        onEditOutput={(outputId, outputPatch) => update({ versionId: version.id, outputId, outputPatch })}
        onMake={choice => run('Writing ' + REPURPOSE_FORMATS[choice].label.toLowerCase() + '…', () => makeFormat(version, choice), true)}
        onOpenEditor={output => openEditor(version, output)}/>)}
    </div></main>
  </div>;
}
