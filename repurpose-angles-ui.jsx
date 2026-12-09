function repurposeIdeaTitle(source) {
  return source.trim().split(/\r?\n/)[0].replace(/^#+\s*/, '').slice(0, 90) || 'Untitled idea';
}

function openRepurposeIdea(dispatch, ideaId) {
  sessionStorage.setItem(REPURPOSE_SEED_KEY, JSON.stringify({ ideaId }));
  studioOpen(dispatch, 'repurpose', 'ready-content');
}

function openRepurposeIdeasLibrary(dispatch) {
  sessionStorage.setItem('wpr-library-my-ideas', 'yes');
  studioShow(dispatch, 'ready-content');
}

function RepurposeIdeasLibrary({ ideas, onOpen }) {
  const visible = ideas.filter(idea => idea.source.trim() || idea.versions.length);
  return <section aria-labelledby="rp-ideas-heading">
    <h2 id="rp-ideas-heading">My ideas</h2>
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

function RepurposeVersionCard({ version, number, newest, busy, onEdit, onCopy, onRegenerate, onMake, onEditOutput, onOpenEditor, projects }) {
  const [format, setFormat] = React.useState('');
  return <details className="simple-card rp-angle-card" open={newest}>
    <summary>{REPURPOSE_ANGLES[version.angle].label} · Version {number}</summary>
    <label>Hook<textarea rows={2} value={version.hook} onChange={event => onEdit({ hook: event.target.value })}/></label>
    <label>Outline<textarea rows={3} value={version.outline} onChange={event => onEdit({ outline: event.target.value })}/></label>
    <div className="rp-angle-actions">
      <button type="button" className="simple-action simple-secondary" disabled={!version.hook.trim()} onClick={() => onCopy(version.hook)}>Copy hook</button>
      <button type="button" className="simple-action simple-secondary" disabled={!version.hook.trim()&&!version.outline.trim()} onClick={() => onCopy([version.hook, version.outline].filter(Boolean).join('\n\n'))}>Copy angle</button>
      <button type="button" className="simple-action simple-secondary" disabled={busy || !version.source.trim()} onClick={onRegenerate}>Regenerate angle</button>
    </div>
    <div className="rp-format-picker">
      <label>Make it into…<select value={format} onChange={event => setFormat(event.target.value)}>
        <option value="">Choose a format</option>
        {Object.entries(REPURPOSE_FORMATS).map(([key, option]) => <option key={key} value={key}>{option.label}</option>)}
      </select></label>
      <button type="button" className="simple-action" disabled={busy || !format || !version.hook.trim()} onClick={() => onMake(format)}>Create version</button>
    </div>
    {[...version.formats].reverse().map(output => {
      const spec = REPURPOSE_FORMATS[output.format];
      const savedDesign = projects.some(project => project.id === output.projectId);
      return <div className="rp-output" key={output.id}>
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
    try { return JSON.parse(sessionStorage.getItem(REPURPOSE_SEED_KEY) || '{}') || {}; }
    catch { return {}; }
  });
  const ideas = state.repurposeIdeas || [];
  const [ideaId, setIdeaId] = React.useState(() => seed.input
    ? uid() : ideas.find(idea => idea.id === seed.ideaId)?.id || ideas[0]?.id || uid());
  const [mode, setMode] = React.useState('angles');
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
    try { sessionStorage.removeItem(REPURPOSE_SEED_KEY); } catch {}
    if (typeof seed.input === 'string' && seed.input.trim()) patch({ source: seed.input });
  }, []);

  React.useEffect(() => {
    if (copyFallback) { copyField.current?.focus(); copyField.current?.select(); }
  }, [copyFallback]);

  const goLibrary = () => openRepurposeIdeasLibrary(dispatch);
  const back = () => seed.ideaId ? goLibrary() : studioBack(dispatch, 'repurpose', 'words');
  const newIdea = () => {
    setIdeaId(uid()); setNotice(''); setError(''); setCopyFallback('');
  };
  const toggleAngle = angle => {
    if (angles.includes(angle)) patch({ angles: angles.filter(value => value !== angle) });
    else if (angles.length < 3) patch({ angles: [...angles, angle] });
  };
  const run = async (label, task) => {
    if (operation.current) return;
    operation.current = true;
    setBusy(label); setError(''); setNotice('');
    try { await task(); }
    catch (err) { setError(err.message || 'Could not complete that request. Try again.'); }
    finally { operation.current = false; setBusy(''); }
  };
  const makeFormat = async (version, choice) => {
    const output = await generateRepurposeFormat({ version, format: choice, brand: state.brand, vocab: state.vocab, provider });
    update({ versionId: version.id, output });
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
    setNotice(generated.length + (generated.length === 1 ? ' angle added to My ideas.' : ' angles added to My ideas.'));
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
    dispatch({ type: 'create-project', project });
  });

  if (mode === 'formats') return <PlatformRepurposeScreen seedInput={platformSeed?.input} seedPlatforms={platformSeed?.platforms} onExploreAngles={() => setMode('angles')}/>;

  const versionGroups = Object.keys(REPURPOSE_ANGLES).map(angle => versions.filter(version => version.angle === angle));
  const numberedVersions = versionGroups.flatMap(group =>
    group.map((version, index) => ({ version, number: index + 1, newest: index === group.length - 1 })).reverse());

  return <div className="simple-shell rp-angle-shell">
    <SimpleStudioStyles/>
    <StudioSectionHeader title="Repurpose" icon="sparkles" onBack={back} disabled={!!busy}
      backLabel={seed.ideaId ? 'Back to My ideas' : studioBackLabel('repurpose', 'words')}
      actions={<SaveIndicator/>}/>
    <StudioSourceTabs current="repurpose" disabled={!!busy}/>
    <main className="simple-content"><div className="simple-inner rp-angle-main">
      <div className="rp-angle-actions">
        <button type="button" className="simple-action simple-secondary" disabled={!!busy} onClick={goLibrary}>My ideas</button>
        <button type="button" className="simple-action simple-secondary" disabled={!!busy || (!source && !versions.length)} onClick={newIdea}>New idea</button>
        <button type="button" className="simple-action simple-secondary" disabled={!!busy} onClick={() => {
          setPlatformSeed({ input: source, platforms: seed.platforms }); setMode('formats');
        }}>Choose platform formats</button>
      </div>
      <section className="simple-card rp-angle-settings" aria-label="Explore angles">
        <label>Your idea<textarea rows={4} value={source} disabled={!!busy} onChange={event => patch({ source: event.target.value })}/></label>
        <fieldset disabled={!!busy}><legend>Pick up to 3 angles</legend><div className="rp-angle-actions">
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
          setNotice('New version added to My ideas.');
        })}
        onEditOutput={(outputId, outputPatch) => update({ versionId: version.id, outputId, outputPatch })}
        onMake={choice => run('Writing ' + REPURPOSE_FORMATS[choice].label.toLowerCase() + '…', () => makeFormat(version, choice))}
        onOpenEditor={output => openEditor(version, output)}/>)}
    </div></main>
  </div>;
}
