// Add the prepared website Q&A 17–37 batch without replacing a user's workspace.
(() => {
  const templates = window.WONDER_PREPARED_QA_REMAINING || [];
  const appliedKey = 'preparedQaDrafts20270101';
  const idNumber = value => {
    const match = String(value || '').match(/^wp-website-qa-(\d+)$/);
    return match ? Number(match[1]) : null;
  };
  const titleNumber = value => {
    const match = String(value || '').match(/^Q\s*&\s*A\s+0*(\d+)\s*:/i);
    return match ? Number(match[1]) : null;
  };
  const closingIds = new Set(templates.map(template => template.canvases.at(-1).id));
  const previousClosing = window.isPreparedQaClosing;
  window.isPreparedQaClosing = canvas => closingIds.has(canvas.id) || !!previousClosing?.(canvas);

  function addRemainingQaDrafts(state, automatic = false, stamp = Date.now()) {
    if (state[appliedKey] || templates.length !== 21) return state;
    const byId = new Map(), byNumber = new Map(), excluded = new Set();
    for (const entry of state.calendar || []) {
      const number = idNumber(entry.id) || window.websiteQaNumber?.(entry);
      if (!number) continue;
      byId.set(entry.id, number);
      if (!byNumber.has(number) || idNumber(entry.id)) byNumber.set(number, entry.id);
      if (entry.status === 'posted' || entry.libraryRemoved || entry.libraryUsed) excluded.add(number);
    }
    const repurpose = new Map((state.repurposeIdeas || []).map(idea => [idea.id, idea.libraryPostId]));
    const numberForId = id => idNumber(id) || byId.get(id);
    const numberFor = item => item && (
      numberForId(item.contentEntryId) || numberForId(repurpose.get(item.repurposeIdeaId)) ||
      Number(item.qaNumber) || titleNumber(item.name) || titleNumber(item.title)
    );
    const existing = state.projects || [];
    // Only auto-seed a browser which has already reached the ongoing Q&A series.
    // Fresh browsers have a one-tap button in My Work instead.
    if (automatic && !existing.some(project => {
      const number = numberFor(project);
      return number >= 11 && number <= 37;
    })) return state;
    const occupied = new Set([...existing, state.contentDraft, ...(state.contentDrafts || [])]
      .map(numberFor).filter(Boolean));
    const ids = new Set(existing.map(project => project.id));
    const projects = [];
    for (const template of templates) {
      const number = template.qaNumber;
      if (occupied.has(number) || excluded.has(number) || ids.has(template.id)) continue;
      const project = JSON.parse(JSON.stringify(template));
      project.contentEntryId = byNumber.get(number) || template.contentEntryId;
      project.createdAt = project.updatedAt = stamp - projects.length;
      project.activeCanvasId = project.canvases[0].id;
      project.finished = false;
      project.thumbnail = null;
      projects.push(project);
    }
    // An applied marker also covers skipped/removed designs. Deletion never re-seeds them.
    return { ...state, [appliedKey]: true, projects: [...projects, ...existing] };
  }
  window.addRemainingQaDrafts = addRemainingQaDrafts;
})();
