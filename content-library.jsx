// Browse words first, then choose a design in the shared workspace.
function ContentLibrary() {
  const {state,dispatch}=useStore();
  const [browse]=React.useState(()=>{try{return JSON.parse(sessionStorage.getItem('wpr-library-browse')||'{}')||{};}catch{return {};}});
  const main=React.useRef(null);
  const [showIdeas,setShowIdeas]=React.useState(()=>sessionStorage.getItem('wpr-library-my-ideas')==='yes');
  React.useEffect(()=>{sessionStorage.removeItem('wpr-library-my-ideas');},[]);
  const [receipt,setReceipt]=React.useState(null),[addedOnly,setAddedOnly]=React.useState(false);
  const [section,setSection]=React.useState(()=>READY_CONTENT_SECTIONS.some(s=>s.id===browse.section)?browse.section:'all'),[format,setFormat]=React.useState(browse.format||''),[search,setSearch]=React.useState(browse.search||'');
  const [selected,setSelected]=React.useState(()=>sessionStorage.getItem('wpr-ready-selected')||''),[edit,setEdit]=React.useState(false),[upload,setUpload]=React.useState(false),[batch,setBatch]=React.useState(browse.batch||''),[notice,setNotice]=React.useState(''),[opening,setOpening]=React.useState(false);
  React.useEffect(()=>{dispatch({type:'import-ready-posts',posts:window.WONDER_READY_POSTS||[]});},[]);
  const posts=(state.calendar||[]).filter(p=>p.packId==='wp-weeks-1-8'||p.packId==='user-uploads').slice().sort(compareReadyLibraryPosts);
  const visible=filterReadyLibrary(posts,{section,format,search}).filter(p=>!addedOnly||p.importBatchId===batch),post=posts.find(p=>p.id===selected),isDraft=post?.layout==='source-draft';
  const clearFilters=()=>{setSearch('');setSection('all');setFormat('');setAddedOnly(false);};
  const scrollKey='wpr-library-scroll-'+(post?post.id:'list');
  React.useEffect(()=>{sessionStorage.setItem('wpr-library-browse',JSON.stringify({section,format,search,batch}));},[section,format,search,batch]);
  React.useLayoutEffect(()=>{if(!showIdeas&&main.current)main.current.scrollTop=Number(sessionStorage.getItem(scrollKey))||0;},[showIdeas,scrollKey,visible.length]);
  React.useEffect(()=>{if(upload){sessionStorage.setItem('wpr-library-scroll-list','0');main.current?.scrollTo(0,0);}},[upload]);
  const patch=changes=>dispatch({type:'update-content-entry',id:post.id,patch:changes});
  const select=id=>{setSelected(id);sessionStorage.setItem('wpr-ready-selected',id);setEdit(false);setNotice('');};
  const back=()=>post?select(''):studioBack(dispatch,'ready-content','words');
  const viewAdded=()=>{setSelected('');sessionStorage.removeItem('wpr-ready-selected');setAddedOnly(true);setSection('uploads');setSearch('');setFormat('');sessionStorage.setItem('wpr-library-scroll-list','0');main.current?.scrollTo(0,0);};
  const undoImport=()=>{dispatch({type:'undo-content-batch',batchId:batch});setBatch('');setReceipt(null);setAddedOnly(false);setNotice('Removed the last addition from your library.');};
  const importBatch=items=>{const keys=new Set(posts.map(p=>p.uploadKey).filter(Boolean)),unique=items.filter(p=>{const key=p.uploadKey||contentUploadKey(p);if(keys.has(key))return false;keys.add(key);return true;});if(!unique.length){setNotice('These items are already in your library.');return;}const id=uid(),entries=contentLibraryEntries(unique,id);dispatch({type:'add-content-batch',entries});setReceipt({ids:entries.map(p=>p.id),drafts:entries.filter(p=>p.layout==='source-draft').length});setBatch(id);setUpload(false);setSection(entries.every(isWebsiteQaUpload)?WEBSITE_QA_SECTION:'uploads');setSearch('');setFormat('');setAddedOnly(false);setNotice('');sessionStorage.setItem('wpr-library-scroll-list','0');main.current?.scrollTo(0,0);};
  const startWriting=format=>{const draft=contentDraftNew(post.sourceText);dispatch({type:'start-content-draft',draft:{...draft,name:post.title,contentEntryId:post.id,caption:[post.caption,post.hashtags].filter(Boolean).join('\n\n'),returnView:'ready-content',settings:{...draft.settings,format}}});};
  const reuseWriting=()=>showRepurpose(dispatch, {
    input:libraryRepurposeSource(post), postId:post.id, returnTo:{postId:post.id},
  });
  const start=async()=>{
    if(opening)return;
    if(readyPostHasPlaceholders(post)||/\[[^\]]+\]/.test(post.imageText||'')){setNotice('Replace the bracketed details in Edit words before opening the canvas.');setEdit(true);return;}
    if(post.confirmation&&!post.confirmed){setNotice('Check and confirm the product details below first.');return;}
    const draft=contentDraftFromPost(post);
    if(!draft.slides[0]?.blocks.some(b=>b.text.trim())){setNotice('Add some image text first.');setEdit(true);return;}
    setOpening(true);setNotice('');
    try{await loadCarouselFonts(state.brand);if(!main.current)return;const project=contentProjectFromDraft(draft,state.brand);dispatch({type:'create-project',project});}
    catch(e){setNotice(e.message||'Could not open the canvas. Please try again.');}finally{setOpening(false);}
  };
  const saved=post&&state.projects.filter(p=>p.contentEntryId===post.id).sort((a,b)=>b.updatedAt-a.updatedAt)[0];
  const slides=post&&!isDraft&&post.format!=='Reel'?contentDraftFromPost(post).slides:[];
  const featuredTopics=['all',WEBSITE_QA_SECTION,'brand','start','fit','care','small'];
  const topicIds=[...featuredTopics,...READY_CONTENT_SECTIONS.map(s=>s.id).filter(id=>!featuredTopics.includes(id))];
  if(showIdeas)return <div className="simple-shell">
    <SimpleStudioStyles/>
    <StudioSectionHeader title="Content library" icon="templates" backLabel="Back to library posts" onBack={()=>setShowIdeas(false)}/>
    <StudioSourceTabs current="ready-content"/>
    <main className="simple-content"><div className="simple-inner">
      <RepurposeIdeasLibrary ideas={state.repurposeIdeas||[]} onOpen={id=>openRepurposeIdea(dispatch,id)}/>
    </div></main>
  </div>;
  return <div className="simple-shell ready-library-shell"><SimpleStudioStyles/><StudioSectionHeader title="Content library" subtitle="Save ideas or choose ready-made words" icon="templates" onBack={back} backLabel={post?'Back to all posts':studioBackLabel('ready-content','words')}/>{!post && !upload && <StudioSourceTabs current="ready-content"/>}<main ref={main} className="simple-content" onScroll={e=>sessionStorage.setItem(scrollKey,String(e.currentTarget.scrollTop))}><div className="simple-inner">
    {!post?<>{!upload&&<>{receipt&&<LibraryImportNotice receipt={receipt} onOpen={()=>select(receipt.ids[0])} onView={viewAdded} onUndo={undoImport}/>}{addedOnly&&<div className="content-added-filter"><span>Showing your last addition</span><button className="simple-action simple-secondary" onClick={()=>setAddedOnly(false)}>Show all uploads</button></div>}<div className="ready-library-tools"><button type="button" className="simple-action simple-secondary" onClick={()=>setShowIdeas(true)}>My ideas</button><button className="simple-action simple-secondary" onClick={()=>setUpload(true)}>+ Add content</button>{batch&&!receipt&&<button className="simple-action simple-secondary" onClick={undoImport}>Undo last import</button>}</div>
      {!addedOnly&&<><p className="simple-muted">Choose a topic. Read the slides. Make it yours.</p>
      <div className="ready-filters ready-search"><label>Search posts<input type="search" value={search} onChange={e=>setSearch(e.target.value)} placeholder="Search topics or words…"/></label></div>
      <div className="ready-filters ready-library-filters"><label>Format<select value={format} onChange={e=>setFormat(e.target.value)}><option value="">All formats</option><option value="Carousel">Carousel</option><option value="Static post">Single post</option><option value="Draft">Draft</option><option value="Reel">Reel script</option></select></label><label>Topic<select aria-label="Topic" value={section} onChange={e=>{setSection(e.target.value);setAddedOnly(false);}}>{topicIds.map(id=><option key={id} value={id}>{({all:'All topics',brand:'My handmade story',start:'Starting cloth',fit:'Fit & flow',care:'Washing & care',small:'Small switches'})[id]||READY_CONTENT_SECTIONS.find(s=>s.id===id)?.name}</option>)}</select></label></div></>}</>}
      {upload&&<ContentUpload existing={posts} onImport={importBatch} onClose={()=>setUpload(false)}/>}
      {!upload&&<><p className="simple-muted" role="status">{visible.length} {visible.length===1?'item':'items'} · tap a card to read</p><div className="ready-library-grid">{visible.map(p=>{const look=contentLook(p.stylePair),count=p.format==='Reel'||p.layout==='source-draft'?0:contentDraftFromPost(p).slides.length,status=readyContentStatus(p);return <button className="simple-card" key={p.id} onClick={()=>select(p.id)}><span className="ready-library-cover" style={{background:look.bg,color:look.ink}}>{p.title}</span><span className="ready-library-info">{p.packId==='user-uploads'&&Date.now()-(p.ts||0)<86400000&&<small className="content-new-badge">New</small>}<span>{p.format==='Static post'?'Single post':p.format}{count?` · ${count===1?'1 page':count+' slides'}`:''}</span><h3>{readySectionName(p)}</h3><span>{status==='draft'?'Saved writing · choose a format later':status==='posted'?'Posted':status==='check'?'Check details first':p.format==='Reel'?'Script ready · filming needed':p.notes&&/photo/i.test(p.notes)?'Text ready · photo suggested':'Text ready · choose any look'}</span></span></button>;})}</div>{!visible.length&&<div><p>No matching posts.</p><button type="button" className="simple-action simple-secondary" onClick={clearFilters}>Clear filters</button></div>}</>}
    </>:<section className="ready-fields"><p className="simple-muted">{readySectionName(post)} · {post.format==='Static post'?'Single post':post.format}</p><h1 className="simple-title">{post.title}</h1>
      {!isDraft&&<button type="button" className="simple-action simple-secondary" disabled={!libraryRepurposeSource(post)}
        onClick={reuseWriting}>Repurpose this post</button>}
      {isDraft?<LibrarySourceDraft post={post} onChange={patch} onStart={startWriting} onReuse={reuseWriting} onOpenDesign={saved?()=>dispatch({type:'open-project',id:saved.id}):undefined}/>:post.format==='Reel'?<><h2>Filming script</h2><pre style={{whiteSpace:'pre-wrap',font:'inherit'}}>{post.script}</pre></>:<><div className="ready-actions"><button className="simple-action" disabled={opening} onClick={start}>{opening?'Opening canvas…':'Use this content'}</button>{saved&&<button className="simple-action simple-secondary" onClick={()=>dispatch({type:'open-project',id:saved.id})}>Open saved design</button>}<button className="simple-action simple-secondary" aria-pressed={edit} onClick={()=>setEdit(!edit)}>{edit?'Done editing words':'Edit words'}</button></div><p className="simple-muted">{slides.length===1?'One image':`${slides.length} slides in this order`}. Open the canvas to design; these words stay the same.{saved?' Your existing design is kept.':''}</p>
        <div className="ready-read-slides">{slides.map((s,i)=><article className="ready-read-slide" key={s.id}><small>{slides.length===1?'On the image':i===0?'Cover':i===slides.length-1?'Closing slide':`Slide ${i+1}`}</small>{s.blocks.map((b,j)=>b.role==='heading'?<h3 key={j}>{b.text}</h3>:<p key={j}>{b.text}</p>)}{s.photo&&<p className="simple-muted">Add your photo on this slide.</p>}</article>)}</div>
        {edit&&<div className="simple-card"><h2>Edit words</h2>{post.slides?.length?post.slides.map((s,i)=><section key={i}><label>Slide {i+1} heading<input value={s.title} onChange={e=>patch({slides:post.slides.map((x,j)=>i===j?{...x,title:e.target.value}:x),confirmed:false})}/></label><label>Supporting text<textarea value={s.body} onChange={e=>patch({slides:post.slides.map((x,j)=>i===j?{...x,body:e.target.value}:x),confirmed:false})}/></label></section>):<label>Image text<textarea value={post.imageText||post.caption||''} onChange={e=>patch(post.includeFullText!==false&&post.layout!=='poster'&&post.layout!=='bigtext'?{caption:e.target.value,confirmed:false}:{imageText:e.target.value,confirmed:false})}/></label>}{post.kitId&&<p className="simple-muted">The occasion cover and closing words can be edited in the text workspace.</p>}</div>}
      </>}
      {post.confirmation&&<div className="cw-warning"><p>{post.confirmation}</p><label className="cw-check"><input type="checkbox" checked={!!post.confirmed} onChange={e=>patch({confirmed:e.target.checked})}/>I checked these details against my actual products and care instructions.</label></div>}
      <details><summary>Caption & hashtags</summary><label>Caption<textarea value={post.caption||''} onChange={e=>patch({caption:e.target.value})}/></label><label>Hashtags<input value={post.hashtags||''} onChange={e=>patch({hashtags:e.target.value})}/></label></details><details><summary>Preparation notes</summary><p style={{whiteSpace:'pre-wrap'}}>{post.notes||'No additional preparation needed.'}</p>{post.footerLine&&<p>Small footer: {post.footerLine}</p>}</details><details><summary>Organise this post</summary><div className="ready-actions">{!isDraft&&<button className="simple-action simple-secondary" onClick={()=>patch({status:post.status==='posted'?'queued':'posted'})}>{post.status==='posted'?'Mark not posted':'Mark posted'}</button>}<button className="simple-action simple-secondary" onClick={()=>patch({archived:!post.archived})}>{post.archived?'Return to library':'Move to Archive'}</button></div></details>
    </section>}<SaveErrorBanner/>{notice&&<p role="alert">{notice}</p>}
  </div></main><style>{`.ready-filters{display:flex;gap:12px;flex-wrap:wrap;margin:16px 0}.ready-filters label{flex:1 1 160px;font-size:14px}.ready-filters input,.ready-filters select{display:block;width:100%;box-sizing:border-box;min-height:44px;margin-top:5px;border:1px solid #dfcbd9;border-radius:10px;padding:10px;font:16px Montserrat,sans-serif}.ready-fields textarea{display:block;width:100%;box-sizing:border-box;min-height:150px;padding:12px;border:1px solid #dfcbd9;border-radius:10px;font:16px/1.5 Montserrat,sans-serif}.ready-fields input:not([type=checkbox]){width:100%;box-sizing:border-box;padding:12px;font:16px Montserrat,sans-serif}.ready-fields label{display:block;margin:14px 0}.ready-fields details{padding:14px 0;border-bottom:1px solid #eadbe6}.ready-actions{display:flex;gap:10px;flex-wrap:wrap;margin:16px 0}.ready-actions button{min-height:44px}.ready-library-tools{display:flex;justify-content:flex-end;gap:8px;flex-wrap:wrap;margin:0 0 16px}.ready-library-tools button{min-height:44px;font-size:14px}
    .ready-search{margin:16px 0}.ready-topic-tabs{display:flex;flex-wrap:wrap;gap:8px;margin:16px 0}
    .ready-library-shell .ready-topic-tabs button{display:block;min-height:44px;max-width:100%;padding:8px 14px;border:1px solid #d9bfd2;border-radius:999px;background:#fff8fd;color:#653451;font:14px/1.3 Montserrat,sans-serif;white-space:normal;text-align:center}
    .ready-library-shell .ready-topic-tabs button[aria-pressed=true]{background:#78265f;border-color:#78265f;color:#fff}
    .ready-topic-tabs button:focus-visible{outline:2px solid #893773;outline-offset:2px}
    .ready-library-filters{display:grid;grid-template-columns:repeat(2,minmax(0,1fr))}
    .ready-library-filters label,.ready-filters select{min-width:0}.ready-filters select{max-width:100%;background:#fff;color:#2a1f2a}
    @media(max-width:639px){.ready-topic-tabs{gap:6px}.ready-library-shell .ready-topic-tabs button{padding:8px 11px;font-size:13px}.ready-library-shell .simple-content{padding-top:16px}}
`}</style></div>;
}
Object.assign(window,{ContentLibrary});

