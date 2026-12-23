function mergeLibrarySlideWords(first, second) {
  return {
    ...first,
    body: [first.body, second.title, second.body].filter(text=>text?.trim()).join('\n\n'),
    ...(second.photo ? {photo:second.photo} : {}),
  };
}

function LibraryCarouselWords({ post, onChange, headingRef, onDone }) {
  const [rows,setRows]=React.useState(()=>post.slides.map(slide=>({key:uid(),slide})));
  const [history,setHistory]=React.useState([]);
  const lastField=React.useRef(null);
  const focusKey=React.useRef(null);
  const section=React.useRef(null);
  const undoButton=React.useRef(null);
  const doneButton=React.useRef(null);
  const kit=post.kitId&&CAROUSEL_STYLE_PAIRS.find(pair=>pair.id===post.kitId)?.kit;

  React.useLayoutEffect(()=>{
    if(!focusKey.current)return;
    section.current.querySelector('#library-slide-'+focusKey.current)?.focus();
    focusKey.current=null;
  },[rows]);

  const save=next=>{
    setRows(next);
    onChange(next.map(row=>row.slide));
  };
  const update=(next,{field=null,focus=null}={})=>{
    if(!field||field!==lastField.current)setHistory(previous=>[...previous.slice(-29),rows]);
    lastField.current=field;
    focusKey.current=focus;
    save(next);
  };
  const editField=(row,field,value)=>{
    update(rows.map(item=>item.key===row.key?{...item,slide:{...item.slide,[field]:value}}:item),{field:row.key+'-'+field});
  };
  const insert=index=>{
    const row={key:uid(),slide:{title:'',body:''}};
    update([...rows.slice(0,index),row,...rows.slice(index)],{focus:row.key});
  };
  const merge=index=>{
    const first=rows[index],second=rows[index+1];
    const merged={...first,slide:mergeLibrarySlideWords(first.slide,second.slide)};
    update([...rows.slice(0,index),merged,...rows.slice(index+2)],{focus:first.key});
  };
  const move=(index,direction)=>{
    const next=rows.slice();
    const row=next.splice(index,1)[0];
    next.splice(index+direction,0,row);
    update(next,{focus:row.key});
  };
  const undo=()=>{
    if(!history.length)return;
    lastField.current=null;
    save(history.at(-1));
    setHistory(history.slice(0,-1));
    if(history.length===1&&document.activeElement===undoButton.current)doneButton.current.focus();
  };

  return <div ref={section} className="library-carousel-words">
    <div className="library-edit-heading">
      <h2 ref={headingRef} tabIndex={-1}>Edit words</h2>
      <div className="library-edit-actions">
        {history.length>0&&<button ref={undoButton} type="button" className="simple-action simple-secondary" onClick={undo}>Undo</button>}
        <button ref={doneButton} type="button" className="simple-action simple-secondary" onClick={onDone}>Done</button>
      </div>
    </div>
    {kit&&<p className="simple-muted">This template adds its own cover and closing slide on the canvas.</p>}
    {rows.map((row,i)=><section className="library-edit-slide" key={row.key}>
      <div className="library-edit-slide-heading">
        <h3 id={'library-slide-'+row.key} tabIndex={-1}>Slide {i+1}</h3>
        <Menu label="⋯" ariaLabel={'Slide '+(i+1)+' options'} align="end" minWidth={178} triggerClassName="library-post-menu">
          <MenuItem label="Add slide above" onClick={()=>insert(i)}/>
          <MenuItem label="Add slide below" onClick={()=>insert(i+1)}/>
          {i>0&&<MenuItem label="Merge with previous" onClick={()=>merge(i-1)}/>}
          {i<rows.length-1&&<MenuItem label="Merge with next" onClick={()=>merge(i)}/>}
          {i>0&&<MenuItem label="Move up" onClick={()=>move(i,-1)}/>}
          {i<rows.length-1&&<MenuItem label="Move down" onClick={()=>move(i,1)}/>}
        </Menu>
      </div>
      <label>Heading<input aria-label={'Slide '+(i+1)+' heading'} value={row.slide.title||''} onFocus={()=>{lastField.current=null;}} onChange={e=>editField(row,'title',e.target.value)}/></label>
      <label>Supporting text<textarea value={row.slide.body||''} onFocus={()=>{lastField.current=null;}} onChange={e=>editField(row,'body',e.target.value)}/></label>
    </section>)}
    <button type="button" className="simple-action simple-secondary library-add-slide" onClick={()=>insert(rows.length)}>+ Add slide</button>
  </div>;
}

// Browse words first, then choose a design in the shared workspace.
function ContentLibrary() {
  const {state,dispatch}=useStore();
  const [browse]=React.useState(()=>{try{return JSON.parse(sessionStorage.getItem('wpr-library-browse')||'{}')||{};}catch{return {};}});
  const main=React.useRef(null);
  const editHeading=React.useRef(null);
  const [showIdeas,setShowIdeas]=React.useState(()=>sessionStorage.getItem('wpr-library-my-ideas')==='yes');
  React.useEffect(()=>{sessionStorage.removeItem('wpr-library-my-ideas');},[]);
  const [receipt,setReceipt]=React.useState(null),[addedOnly,setAddedOnly]=React.useState(false);
  const [section,setSection]=React.useState(()=>READY_CONTENT_SECTIONS.some(s=>s.id===browse.section)?browse.section:'all'),[format,setFormat]=React.useState(browse.format||''),[search,setSearch]=React.useState(browse.search||'');
  const [selected,setSelected]=React.useState(()=>sessionStorage.getItem('wpr-ready-selected')||''),[edit,setEdit]=React.useState(null),[upload,setUpload]=React.useState(false),[batch,setBatch]=React.useState(browse.batch||''),[notice,setNotice]=React.useState(''),[opening,setOpening]=React.useState(false);
  React.useEffect(()=>{dispatch({type:'import-ready-posts',posts:window.WONDER_READY_POSTS||[]});},[]);
  React.useEffect(()=>{if(edit)editHeading.current?.focus();},[edit]);
  const posts=(state.calendar||[]).filter(p=>p.packId==='wp-weeks-1-8'||p.packId==='user-uploads').slice().sort(compareReadyLibraryPosts);
  const visible=filterReadyLibrary(posts,{section,format,search}).filter(p=>!addedOnly||p.importBatchId===batch),post=posts.find(p=>p.id===selected),isDraft=post?.layout==='source-draft';
  const clearFilters=()=>{setSearch('');setSection('all');setFormat('');setAddedOnly(false);};
  const scrollKey='wpr-library-scroll-'+(post?post.id:'list');
  React.useEffect(()=>{sessionStorage.setItem('wpr-library-browse',JSON.stringify({section,format,search,batch}));},[section,format,search,batch]);
  React.useLayoutEffect(()=>{if(!showIdeas&&main.current)main.current.scrollTop=Number(sessionStorage.getItem(scrollKey))||0;},[showIdeas,scrollKey,visible.length]);
  React.useEffect(()=>{if(upload){sessionStorage.setItem('wpr-library-scroll-list','0');main.current?.scrollTo(0,0);}},[upload]);
  const patch=changes=>dispatch({type:'update-content-entry',id:post.id,patch:changes});
  const select=id=>{setSelected(id);sessionStorage.setItem('wpr-ready-selected',id);setEdit(null);setNotice('');};
  const back=()=>post?select(''):studioBack(dispatch,'ready-content','words');
  const viewAdded=()=>{setSelected('');sessionStorage.removeItem('wpr-ready-selected');setAddedOnly(true);setSection('uploads');setSearch('');setFormat('');sessionStorage.setItem('wpr-library-scroll-list','0');main.current?.scrollTo(0,0);};
  const undoImport=()=>{dispatch({type:'undo-content-batch',batchId:batch});setBatch('');setReceipt(null);setAddedOnly(false);setNotice('Removed the last addition from your library.');};
  const importBatch=items=>{const keys=new Set(posts.map(p=>p.uploadKey).filter(Boolean)),unique=items.filter(p=>{const key=p.uploadKey||contentUploadKey(p);if(keys.has(key))return false;keys.add(key);return true;});if(!unique.length){setNotice('These items are already in your library.');return;}const id=uid(),entries=contentLibraryEntries(unique,id);dispatch({type:'add-content-batch',entries});setReceipt({ids:entries.map(p=>p.id),drafts:entries.filter(p=>p.layout==='source-draft').length});setBatch(id);setUpload(false);setSection(entries.every(isWebsiteQaUpload)?WEBSITE_QA_SECTION:'uploads');setSearch('');setFormat('');setAddedOnly(false);setNotice('');sessionStorage.setItem('wpr-library-scroll-list','0');main.current?.scrollTo(0,0);};
  const startWriting=format=>{const draft=contentDraftNew(post.sourceText);dispatch({type:'start-content-draft',draft:{...draft,name:post.title,contentEntryId:post.id,caption:post.caption||'',returnView:'ready-content',settings:{...draft.settings,format}}});};
  const reuseWriting=()=>showRepurpose(dispatch, {
    input:libraryRepurposeSource(post), postId:post.id, returnTo:{postId:post.id},
  });
  const start=async()=>{
    if(opening)return;
    if(readyPostHasPlaceholders(post)||/\[[^\]]+\]/.test(post.imageText||'')){setNotice('Replace the bracketed details in Edit words before opening the canvas.');setEdit('words');return;}
    if(post.confirmation&&!post.confirmed){setNotice('Check and confirm the product details below first.');return;}
    const draft=contentDraftFromPost(post);
    if(!draft.slides.some(slide=>!slide.standardCta&&slide.blocks.some(block=>block.text.trim()))){setNotice('Add some image text first.');setEdit('words');return;}
    setOpening(true);setNotice('');
    try{await loadCarouselFonts(state.brand);if(!main.current)return;const project=contentProjectFromDraft(draft,state.brand);dispatch({type:'create-project',project});}
    catch(e){setNotice(e.message||'Could not open the canvas. Please try again.');}finally{setOpening(false);}
  };
  const saved=post&&state.projects.filter(p=>p.contentEntryId===post.id).sort((a,b)=>b.updatedAt-a.updatedAt)[0];
  const slides=post&&!isDraft&&post.format!=='Reel'?contentDraftFromPost(post).slides:[];
  const featuredTopics=['all','questions',WEBSITE_QA_SECTION,'brand','start','fit','care','small'];
  const topicIds=[...featuredTopics,...READY_CONTENT_SECTIONS.map(s=>s.id).filter(id=>!featuredTopics.includes(id))];
  if(showIdeas)return <div className="simple-shell">
    <SimpleStudioStyles/>
    <StudioSectionHeader title="Content library" icon="templates" backLabel="Back to library posts" onBack={()=>setShowIdeas(false)}/>
    <StudioSourceTabs current="ready-content"/>
    <main className="simple-content"><div className="simple-inner">
      <RepurposeIdeasLibrary ideas={state.repurposeIdeas||[]} onOpen={id=>openRepurposeIdea(dispatch,id)}/>
    </div></main>
  </div>;
  return <div className="simple-shell ready-library-shell"><SimpleStudioStyles/><StudioSectionHeader title="Content library" icon="templates" onBack={back} backLabel={post?'Back to all posts':studioBackLabel('ready-content','words')}/>{!post && !upload && <StudioSourceTabs current="ready-content"/>}<main ref={main} className="simple-content" onScroll={e=>sessionStorage.setItem(scrollKey,String(e.currentTarget.scrollTop))}><div className="simple-inner">
    {!post?<>{!upload&&<>{receipt&&<LibraryImportNotice receipt={receipt} onOpen={()=>select(receipt.ids[0])} onView={viewAdded} onUndo={undoImport}/>}{addedOnly&&<div className="content-added-filter"><span>Showing your last addition</span><button className="simple-action simple-secondary" onClick={()=>setAddedOnly(false)}>Show all uploads</button></div>}<div className="ready-library-tools"><button type="button" className="simple-action simple-secondary" onClick={()=>setShowIdeas(true)}>My ideas</button><button className="simple-action simple-secondary" onClick={()=>setUpload(true)}>+ Add content</button>{batch&&!receipt&&<button className="simple-action simple-secondary" onClick={undoImport}>Undo last import</button>}</div>
      {!addedOnly&&<><div className="ready-filters ready-search"><label>Search posts<input type="search" value={search} onChange={e=>setSearch(e.target.value)} placeholder="Search topics or words…"/></label></div>
      <div className="ready-filters ready-library-filters"><label>Format<select value={format} onChange={e=>setFormat(e.target.value)}><option value="">All formats</option><option value="Carousel">Carousel</option><option value="Static post">Single post</option><option value="Draft">Draft</option><option value="Reel">Reel script</option></select></label><label>Topic<select aria-label="Topic" value={section} onChange={e=>{setSection(e.target.value);setAddedOnly(false);}}>{topicIds.map(id=><option key={id} value={id}>{({all:'All topics',brand:'My handmade story',start:'Starting cloth',fit:'Fit & flow',care:'Washing & care',small:'Small switches'})[id]||READY_CONTENT_SECTIONS.find(s=>s.id===id)?.name}</option>)}</select></label></div></>}</>}
      {upload&&<ContentUpload existing={posts} onImport={importBatch} onClose={()=>setUpload(false)}/>}
      {!upload&&<><p className="simple-muted ready-result-count" role="status">{visible.length} {visible.length===1?'post':'posts'}</p><div className="ready-library-grid">{visible.map(p=>{const look=contentLook(p.stylePair),count=p.format==='Reel'||p.layout==='source-draft'?0:contentDraftFromPost(p).slides.length,status=readyContentStatus(p);return <button className="simple-card" key={p.id} onClick={()=>select(p.id)}><span className="ready-library-cover" style={{background:look.bg,color:look.ink}}>{p.title}</span><span className="ready-library-info">{p.packId==='user-uploads'&&Date.now()-(p.ts||0)<86400000&&<small className="content-new-badge">New</small>}<span>{p.format==='Static post'?'Single post':p.format}{count?` · ${count===1?'1 page':count+' slides'}`:''}</span><h3>{readySectionName(p)}</h3><span>{status==='draft'?'Saved writing · choose a format later':status==='posted'?'Posted':status==='check'?'Check details first':p.format==='Reel'?'Script ready · filming needed':p.notes&&/photo/i.test(p.notes)?'Text ready · photo suggested':'Text ready · choose any look'}</span></span></button>;})}</div>{!visible.length&&<div><p>No matching posts.</p><button type="button" className="simple-action simple-secondary" onClick={clearFilters}>Clear filters</button></div>}</>}
    </>:<section className="ready-fields library-post-detail">
      <div className="library-post-heading">
        <div>
          <p className="simple-muted">{readySectionName(post)} · {post.format==='Static post'?'Single post':post.format}</p>
          <h1 className="simple-title">{post.title}</h1>
        </div>
        <Menu label="⋯" ariaLabel="Post options" align="end" minWidth={152} triggerClassName="library-post-menu">
          <MenuItem label="Edit words" icon="edit" onClick={()=>setEdit('words')}/>
          <MenuItem label="Edit caption" icon="text" onClick={()=>setEdit('caption')}/>
        </Menu>
      </div>
      <div className="ready-actions library-post-actions">
        {isDraft?<><button type="button" className="simple-action" onClick={()=>startWriting('carousel')}>Make a carousel</button>
          <button type="button" className="simple-action simple-secondary" onClick={()=>startWriting('post')}>Make a single post</button></>
          :post.format!=='Reel'&&<button type="button" className="simple-action" disabled={opening} onClick={start}>{opening?'Opening canvas…':'Put on canvas'}</button>}
        <button type="button" className="simple-action simple-secondary" disabled={!libraryRepurposeSource(post)} onClick={reuseWriting}>Repurpose this post</button>
        {saved&&<button type="button" className="simple-action simple-secondary" onClick={()=>dispatch({type:'open-project',id:saved.id})}>Open saved design</button>}
      </div>
      {notice&&<p role="alert" className="simple-muted">{notice}</p>}
      {post.confirmation&&<div className="cw-warning"><p>{post.confirmation}</p><label className="cw-check"><input type="checkbox" checked={!!post.confirmed} onChange={e=>patch({confirmed:e.target.checked})}/>I checked these details against my actual products and care instructions.</label></div>}
      <div className="library-reading">
        {edit==='words'&&post.format==='Carousel'&&post.slides?.length ?
          <LibraryCarouselWords key={post.id} post={post} headingRef={editHeading}
            onDone={()=>setEdit(null)} onChange={slides=>patch({slides,confirmed:false})}/>
        :edit ? <>
          <div className="library-edit-heading"><h2 ref={editHeading} tabIndex={-1}>{edit==='caption'?'Edit caption':'Edit words'}</h2><button type="button" className="simple-action simple-secondary" onClick={()=>setEdit(null)}>Done</button></div>
          {edit==='caption'?<label>Caption<textarea value={post.caption||''} onChange={e=>patch({caption:e.target.value})}/></label>
            :isDraft?<><label>Title<input aria-label="Draft library title" value={post.title} onChange={e=>patch({title:e.target.value})}/></label><label>Your saved writing<textarea aria-label="Saved writing" value={post.sourceText||''} onChange={e=>patch({sourceText:e.target.value})}/></label></>
            :post.format==='Reel'?<label>Script<textarea value={post.script||''} onChange={e=>patch({script:e.target.value})}/></label>
            :post.slides?.length?post.slides.map((slide,i)=><section className="library-edit-slide" key={i}>
              <label>Slide {i+1} heading<input value={slide.title} onChange={e=>patch({slides:post.slides.map((item,j)=>i===j?{...item,title:e.target.value}:item),confirmed:false})}/></label>
              <label>Supporting text<textarea value={slide.body} onChange={e=>patch({slides:post.slides.map((item,j)=>i===j?{...item,body:e.target.value}:item),confirmed:false})}/></label>
            </section>):<label>Image text<textarea value={post.imageText||post.caption||''} onChange={e=>patch(post.includeFullText!==false&&post.layout!=='poster'&&post.layout!=='bigtext'?{caption:e.target.value,confirmed:false}:{imageText:e.target.value,confirmed:false})}/></label>}
        </>:isDraft||post.format==='Reel'?<p className="library-script">{(isDraft?post.sourceText:post.script)||'No words yet.'}</p>
          :slides.map((slide,i)=><article className="ready-read-slide" key={i}>
            <small>{slides.length===1?'On the image':i===0?'Cover':i===slides.length-1?'Closing slide':`Slide ${i+1}`}</small>
            {slide.blocks.map((block,j)=>block.role==='heading'?<h3 key={j}>{block.text}</h3>:<p key={j}>{block.text}</p>)}
            {slide.photo&&<p className="simple-muted">Add your photo on this slide.</p>}
          </article>)}
      </div>
    </section>}<SaveErrorBanner/>{!post&&notice&&<p role="alert">{notice}</p>}
  </div></main></div>;
}
Object.assign(window,{ContentLibrary});

