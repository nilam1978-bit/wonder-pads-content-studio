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
  const [browse]=React.useState(()=>{try{return JSON.parse(studioSession.getItem('wpr-library-browse')||'{}')||{};}catch{return {};}});
  const main=React.useRef(null),launch=React.useRef(null);
  const editHeading=React.useRef(null);
  const [tab,setTab]=React.useState(()=>studioSession.getItem('wpr-library-my-ideas')==='yes'?'My Content':browse.tab||'All');
  const [progress,setProgress]=React.useState(browse.progress||'');
  const [another,setAnother]=React.useState(false);
  const [review,setReview]=React.useState(false);
  React.useEffect(()=>{studioSession.removeItem('wpr-library-my-ideas');},[]);
  const [receipt,setReceipt]=React.useState(null),[addedOnly,setAddedOnly]=React.useState(false);
  const [section,setSection]=React.useState(()=>READY_CONTENT_SECTIONS.some(s=>s.id===browse.section)?browse.section:'all'),[format,setFormat]=React.useState(browse.format||''),[search,setSearch]=React.useState(browse.search||'');
  const [selected,setSelected]=React.useState(()=>studioSession.getItem('wpr-ready-selected')||''),[edit,setEdit]=React.useState(null),[upload,setUpload]=React.useState(false),[batch,setBatch]=React.useState(browse.batch||''),[notice,setNotice]=React.useState(''),[opening,setOpening]=React.useState(false);
  React.useLayoutEffect(()=>{
    const active=main.current?.querySelector?.('nav[aria-label="Library collections"] [aria-pressed=true]');
    if(active)active.parentElement.scrollLeft=Math.max(0,active.offsetLeft-active.parentElement.offsetLeft-20);
  },[tab,selected,upload]);
  React.useEffect(()=>{dispatch({type:'import-ready-posts',posts:window.WONDER_READY_POSTS||[]});},[]);
  React.useEffect(()=>{if(edit)editHeading.current?.focus();},[edit]);
  const posts=(state.calendar||[]).filter(p=>!p.libraryRemoved&&(p.packId==='wp-weeks-1-8'||p.packId==='user-uploads')).slice().sort(compareReadyLibraryPosts);
  const ideas=state.repurposeIdeas||[];
  const groups=new Map(),designs=new Map();
  const add=(map,key,value)=>{if(!map.has(key))map.set(key,[]);map.get(key).push(value);};
  const ids=new Set(posts.map(p=>p.id));
  const standalone=[];
  for(const idea of ideas){
    const linked=ids.has(idea.libraryPostId),id=linked?idea.libraryPostId:'idea-'+idea.id;
    add(groups,id,idea);
    if(!linked&&(idea.source.trim()||idea.versions.length))standalone.push({id,idea,title:repurposeIdeaTitle(idea.source),format:'Draft',layout:'source-draft',sourceText:idea.source,librarySection:'uploads'});
  }
  const owner=new Map([...groups].flatMap(([key,items])=>items.map(i=>[i.id,key])));
  for(const design of state.projects) add(designs,owner.get(design.repurposeIdeaId)||design.contentEntryId,design);
  const versions=id=>(groups.get(id)||[]).flatMap(idea=>idea.versions.map(version=>({idea,version})));
  const statusOf=p=>{
    if((p.idea||p).libraryUsed)return 'Used';
    const list=designs.get(p.id)||[];
    return list.some(d=>!d.finished)?'In progress':list.length||p.status==='posted'?'Completed':'Unused';
  };
  const matches=p=>{
    if(addedOnly)return p.importBatchId===batch;
    if(progress&&statusOf(p)!==progress)return false;
    const qa=p.librarySection===WEBSITE_QA_SECTION||isWebsiteQaUpload(p);
    if(tab==='Website Q&A')return qa;
    if(tab==='Ready-made')return !qa&&p.packId==='wp-weeks-1-8';
    if(tab==='My Content')return !!p.idea||p.packId==='user-uploads'||groups.has(p.id);
    if(tab==='Repurposed')return versions(p.id).length>0;
    if(tab==='Favourites')return !!(p.idea||p).favourite;
    return true;
  };
  const visible=filterReadyLibrary([...standalone,...posts].filter(matches),{section,format}).filter(p=>{
    const q=search.trim().toLowerCase();
    return !q||filterReadyLibrary([p],{section,format,search}).length||versions(p.id).some(({version:v})=>[REPURPOSE_ANGLES[v.angle]?.label,v.hook,v.outline,...v.formats.map(f=>f.text)].join(' ').toLowerCase().includes(q));
  }),post=posts.find(p=>p.id===selected),isDraft=post?.layout==='source-draft';
  if(tab==='Repurposed'&&!addedOnly)visible.sort((a,b)=>Math.max(...groups.get(b.id).map(i=>i.updatedAt))-Math.max(...groups.get(a.id).map(i=>i.updatedAt)));
  const clearFilters=()=>{setTab("All");setProgress("");setSearch('');setSection('all');setFormat('');setAddedOnly(false);};
  const scrollKey='wpr-library-scroll-'+(post?post.id:'list');
  React.useEffect(()=>{studioSession.setItem('wpr-library-browse',JSON.stringify({section,format,search,batch,tab,progress}));},[section,format,search,batch,tab,progress]);
  React.useLayoutEffect(()=>{if(main.current)main.current.scrollTop=Number(studioSession.getItem(scrollKey))||0;},[tab,scrollKey,visible.length]);
  React.useEffect(()=>{if(upload){studioSession.setItem('wpr-library-scroll-list','0');main.current?.scrollTo(0,0);}},[upload]);
  const patch=changes=>dispatch({type:'update-content-entry',id:post.id,patch:changes});
  const select=id=>{launch.current=null;setOpening(false);setAnother(false);setReview(false);setSelected(id);studioSession.setItem('wpr-ready-selected',id);setEdit(null);setNotice('');};
  const back=()=>upload?setUpload(false):post?select(''):studioShow(dispatch,'home');
  const viewAdded=()=>{setSelected('');studioSession.removeItem('wpr-ready-selected');setAddedOnly(true);setSection('uploads');setSearch('');setFormat('');studioSession.setItem('wpr-library-scroll-list','0');main.current?.scrollTo(0,0);};
  const undoImport=()=>{dispatch({type:'undo-content-batch',batchId:batch});setBatch('');setReceipt(null);setAddedOnly(false);setNotice('Removed the last addition from your library.');};
  const importBatch=items=>{const keys=new Set(posts.map(p=>p.uploadKey).filter(Boolean)),unique=items.filter(p=>{const key=p.uploadKey||contentUploadKey(p);if(keys.has(key))return false;keys.add(key);return true;});if(!unique.length){setNotice('These items are already in your library.');return;}const id=uid(),entries=contentLibraryEntries(unique,id);dispatch({type:'add-content-batch',entries});setTab("All");setProgress("");setReceipt({ids:entries.map(p=>p.id),drafts:entries.filter(p=>p.layout==='source-draft').length});setBatch(id);setUpload(false);setSection(entries.every(isWebsiteQaUpload)?WEBSITE_QA_SECTION:'uploads');setSearch('');setFormat('');setAddedOnly(false);setNotice('');studioSession.setItem('wpr-library-scroll-list','0');main.current?.scrollTo(0,0);};
  const startWriting=format=>{const draft=contentDraftNew(post.sourceText,post);dispatch({type:'start-content-draft',draft:{...draft,librarySnapshot:libraryRepurposeSource(post),name:post.title,contentEntryId:post.id,caption:post.caption||'',returnView:'ready-content',settings:{...draft.settings,format}}});};
  const reuseWriting=()=>showRepurpose(dispatch, {
    input:libraryRepurposeSource(post), postId:post.id, returnTo:{postId:post.id},
  });
  const start=async()=>{
    if(opening||launch.current)return;
    if(readyPostHasPlaceholders(post)||/\[[^\]]+\]/.test(post.imageText||'')){setNotice('Replace the bracketed details in Edit words before opening the canvas.');setEdit('words');return;}
    if(post.confirmation&&!post.confirmed){setNotice('Check and confirm the product details below first.');return;}
    const draft=contentDraftFromPost(post);
    if(!draft.slides.some(slide=>!slide.standardCta&&slide.blocks.some(block=>block.text.trim()))){setNotice('Add some image text first.');setEdit('words');return;}
    const token={};
    launch.current=token;
    setOpening(true);setNotice('');
    try{
      await loadCarouselFonts(state.brand);
      if(!main.current||launch.current!==token)return;
      const project=contentProjectFromDraft(draft,state.brand);
      project.librarySnapshot=libraryRepurposeSource(post);
      dispatch({type:'create-project',project});
    }catch(e){
      if(launch.current===token)setNotice(e.message||'Could not open the canvas. Please try again.');
    }finally{
      if(launch.current===token){launch.current=null;setOpening(false);}
    }
  };
  const originals=post?state.projects.filter(p=>p.contentEntryId===post.id&&!p.repurposeIdeaId).sort((a,b)=>Number(!!a.finished)-Number(!!b.finished)||b.updatedAt-a.updatedAt):[];
  const saved=originals[0];
  const pending=post&&[state.contentDraft,...(state.contentDrafts||[])].find(d=>d?.contentEntryId===post.id&&!d.projectId);
  const changed=saved&&saved.librarySnapshot!==undefined&&saved.librarySnapshot!==libraryRepurposeSource(post);
  const resume=p=>dispatch({type:'open-project',id:p.id});
  const copyDesign=(replace=false)=>{
    const copy=JSON.parse(JSON.stringify(saved));
    if(replace){
      if(readyPostHasPlaceholders(post)||post.confirmation&&!post.confirmed){setNotice('Check the post details before reusing this design.');return;}
      const fresh=contentProjectFromDraft(contentDraftFromPost(post),state.brand);
      const boxes=c=>c.elements.filter(e=>isContentText(e)&&!e.qaCoverBadge&&!e.hidden).sort((a,b)=>a.y-b.y);
      if(copy.canvases.length!==fresh.canvases.length||copy.canvases.some((c,i)=>{
        const old=boxes(c),next=boxes(fresh.canvases[i]);
        return old.length!==next.length||old.some((e,j)=>e.locked||e.__role!==next[j].__role);
      })){setNotice('Slide structure differs or text is locked. Start fresh to keep your existing design safe.');return;}
      copy.canvases.forEach((c,i)=>{
        const next=boxes(fresh.canvases[i]);
        boxes(c).forEach((e,j)=>{e.text=next[j].text;e.h=textLayout(e).height;});
      });
      Object.assign(copy,{caption:fresh.caption,sourceText:fresh.sourceText,sourceDraft:fresh.sourceDraft,generatedSourceText:fresh.generatedSourceText,librarySnapshot:libraryRepurposeSource(post)});
    }
    Object.assign(copy,{id:uid(),name:saved.name+' (copy)',finished:false,finishedAt:null,archived:false,thumbnail:null,createdAt:now(),updatedAt:now()});
    copy.canvases.forEach(c=>{c.id=uid();c.elements.forEach(e=>e.id=uid());});
    copy.activeCanvasId=copy.canvases[0].id;
    dispatch({type:'create-project',project:copy});
  };
  const slides=post&&!isDraft&&post.format!=='Reel'?contentDraftFromPost(post).slides:[];
  const featuredTopics=['all','questions',WEBSITE_QA_SECTION,'brand','start','fit','care','small'];
  const topicIds=[...featuredTopics,...READY_CONTENT_SECTIONS.map(s=>s.id).filter(id=>!featuredTopics.includes(id))];
  const countLabel=<span role="status" style={{whiteSpace:'nowrap',fontSize:12,color:'#73536a'}}>{visible.length} {visible.length===1?'post':'posts'}</span>;
  const filtered=!!(search||progress||format||section!=='all');
  const topicNames={all:'Topic',brand:'My handmade story',start:'Starting cloth',fit:'Fit & flow',care:'Washing & care',small:'Small switches'};
  const filterSelect=(label,value,set,options,compact={})=>{
    const active=value!==options[0][0];
    return <label className="library-choice" data-active={active}>
      <span aria-hidden="true">{compact[value]||options.find(([key])=>key===value)?.[1]||label}</span>
      <select aria-label={label} value={value} onChange={e=>set(e.target.value)}>
        {options.map(([key,name])=><option key={key} value={key}>{name}</option>)}
      </select>
    </label>;
  };
  return <div className="simple-shell ready-library-shell"><SimpleStudioStyles/><StudioSectionHeader title="Content library" icon="templates" className="library-heading"
    onBack={back} backLabel={post?'Back to all posts':'Home'}/><main ref={main} className="simple-content with-create" onScroll={e=>studioSession.setItem(scrollKey,String(e.currentTarget.scrollTop))}><div className="simple-inner">
    {!post?<>{!upload&&<>{receipt&&<LibraryImportNotice receipt={receipt} onOpen={()=>select(receipt.ids[0])} onView={viewAdded} onUndo={undoImport}/>}{addedOnly&&<div className="content-added-filter"><span>Showing your last addition</span><button className="simple-action simple-secondary" onClick={()=>setAddedOnly(false)}>Show all uploads</button></div>}{batch&&!receipt&&<div className="ready-library-tools"><button className="simple-action simple-secondary" onClick={undoImport}>Undo last import</button></div>}
      {addedOnly?countLabel:<div className="library-browse">
        <nav aria-label="Library collections">
          {['All','Repurposed','Ready-made','Website Q&A','My Content','Favourites'].map(label=><button type="button" key={label} aria-label={label} aria-pressed={tab===label}
            onClick={()=>{clearFilters();setTab(label);}}>{label==='Favourites'?<Icon name="heart" size={17}/>:label}</button>)}
        </nav>
        <div className="library-find">
          <label><Icon name="search" size={16}/><input aria-label="Search posts" type="search" value={search} onChange={e=>setSearch(e.target.value)} placeholder="Search posts…"/></label>
          {countLabel}
          {filtered&&<button type="button" aria-label="Clear search and filters" onClick={()=>{setSearch('');setProgress('');setFormat('');setSection('all');}}>Clear</button>}
        </div>
        <div className="library-choices">
          {filterSelect('Status',progress,setProgress,[['','Status'],...['Unused','Used','In progress','Completed'].map(x=>[x,x])])}
          {filterSelect('Format',format,setFormat,[['','Format'],['Carousel','Carousel'],['Static post','Single post'],['Draft','Draft'],['Reel','Reel script']])}
          {filterSelect('Topic',section,setSection,topicIds.map(id=>[id,topicNames[id]||READY_CONTENT_SECTIONS.find(s=>s.id===id)?.name||id]),{brand:'My story',start:'Starting',care:'Care',small:'Switches',[WEBSITE_QA_SECTION]:'Website Q&A'})}
        </div>
      </div>}</>}
      {upload&&<ContentUpload existing={posts} onImport={importBatch} onClose={()=>setUpload(false)}/>}
      {!upload&&<><style>{`
        .post-list .rewrite-group{display:flex;flex-direction:column;min-width:0;max-width:none;gap:6px;margin:0;background:white;border-radius:15px;padding:12px;color:#53203e}
        .rewrite-group .rewrite-switch{display:flex;gap:5px;overflow-x:auto}
        .rewrite-switch button{border:0;background:#fbf1f8;color:#702657;border-radius:10px;font-weight:600;padding:9px;white-space:nowrap}
        .rewrite-switch button[aria-pressed=true]{background:#702657;color:white}
        .post-list .rewrite-group .rewrite-card{padding:0;border:none}
        .post-list .rewrite-group .rewrite-card header strong{display:none}
        .rewrite-group .rewrite-card header{justify-content:flex-end}
        .post-list .rewrite-group small{color:#755269}
        @media(max-width:640px){.ready-library-shell .library-heading{gap:6px;padding:4px 12px 4px 6px}.ready-library-shell .library-heading .studio-section-heading h1{font-size:clamp(18px,5vw,21px)}}
        @media(max-width:370px){.ready-library-shell .library-heading .studio-section-icon{display:none}}
        .library-browse{display:grid;gap:7px;margin:0 0 10px;grid-template-columns:minmax(0,1fr)}
        .library-browse nav,.library-find,.library-find label{display:flex;align-items:center;gap:6px}
        .library-browse nav{overflow-x:auto;scrollbar-width:none}
        .library-browse button{background:white;color:#692850;border:none;border-radius:18px;white-space:nowrap;font-size:12px;font-weight:700;min-height:36px;padding:0 10px;display:grid;place-items:center}
        .library-browse button[aria-pressed=true]{background:#702657;color:white}
        .library-find label{flex:1;min-width:0;position:relative;color:#82446b}
        .library-find label svg{position:absolute;left:10px;pointer-events:none}
        .library-find input[type=search]{width:100%;min-width:0;box-sizing:border-box;font-size:16px;background:white;border:1px solid #e6ccdd;border-radius:11px;height:39px;padding:0 8px 0 32px}
        .library-find button{background:none;padding:0 3px;text-decoration:underline}
        .library-choices{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px}
        .library-choices .library-choice{position:relative;display:flex;align-items:center;justify-content:space-between;background:white;color:#622249;border:1px solid #e6ccdd;border-radius:10px;min-height:37px;padding:0 9px;gap:4px;font-size:13px;font-weight:600}
        .library-choice span{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
        .library-choice:after{content:'';width:6px;height:6px;border:solid currentColor;border-width:0 1.5px 1.5px 0;transform:translateY(-2px) rotate(45deg);flex:none}
        .library-choice[data-active=true]{background:#fadced;border-color:#b55e96}
        .library-choice:focus-within{outline:2px solid #76265b}
        .library-choice select{position:absolute;inset:0;width:100%;height:100%;opacity:0;font-size:16px;cursor:pointer}
        .post-list{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,340px),1fr));gap:10px}
        .post-list article{background:white;border:1px solid #e9cde0;border-radius:16px;overflow:hidden;display:flex;flex-direction:column;min-width:0}
        .post-list .post-summary{flex:1;width:100%;text-align:left;padding:12px 14px 9px;background:none;border:none;color:#482139;display:flex;flex-direction:column;gap:5px}
        .post-summary .post-meta{display:flex;align-items:center;width:100%;gap:6px;flex-wrap:wrap;font-size:12px;font-weight:700;color:#782958}
        .post-meta span:last-child{margin-left:auto;background:#fbf0f7;padding:3px 6px;border-radius:6px}
        .post-summary strong,.post-summary .excerpt{display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2;overflow:hidden;overflow-wrap:anywhere;font-size:16px;line-height:1.3}
        .post-summary .excerpt{font-size:14px;color:#755269}
        .post-list .studio-quick{border-top:1px solid #f0dfea;border-radius:0;margin:0 6px;padding:5px 1px}
      `}</style>{tab==='Repurposed'&&<RewriteStyles/>}<div className="post-list">{visible.map(p=>{
        if(tab==='Repurposed'&&!addedOnly)return <LibraryRewrites key={p.id} post={p} entries={versions(p.id)} search={search}/>;
        const item=p.idea||p,source=p.idea?p.idea.source:libraryRepurposeSource(p);
        const prepared=p.format==='Reel'||p.layout==='source-draft'?null:contentDraftFromPost(p);
        const count=prepared?.slides.length||0,n=versions(p.id).length;
        const excerpt=String(prepared?.source||source||'').replace(/^#+\s*/gm,'').replace(/\s+/g,' ').trim();
        const title=p.title.trim().replace(/\s+/g,' ');
        let preview=excerpt;
        while(title&&preview.toLowerCase().startsWith(title.toLowerCase()))preview=preview.slice(title.length).trim();
        const open=()=>p.idea?openRepurposeIdea(dispatch,item.id):select(p.id);
        const change=patch=>dispatch({type:p.idea?'update-repurpose-idea':'update-content-entry',id:item.id,patch});
        const hasDesign=state.projects.some(d=>d.contentEntryId===p.id&&!d.repurposeIdeaId);
        const write=()=>{
          const existing=[state.contentDraft,...(state.contentDrafts||[])].find(d=>d&&d.contentEntryId===p.id&&!d.projectId);
          if(existing)return dispatch({type:'resume-content-draft',id:existing.id});
          if(hasDesign||(!p.idea&&(readyPostHasPlaceholders(p)||p.confirmation&&!p.confirmed)))return open();
          const draft=prepared||contentDraftNew(source,p);
          dispatch({type:'start-content-draft',draft:{...draft,name:p.title,contentEntryId:p.id,caption:p.caption||'',librarySnapshot:source,returnView:'ready-content'}});
        };
        const remove=()=>{
          if(confirm('Delete “'+p.title+'” from Library? '+(p.idea?'This also deletes its saved versions. ':'')+'Your designs and writing drafts will stay.'))
            dispatch({type:'remove-library-item',id:item.id,idea:!!p.idea,seeded:p.librarySection===WEBSITE_QA_SECTION});
        };
        return <article key={p.id}>
          <button type="button" className="post-summary" onClick={open}>
            <span className="post-meta"><span>{p.idea?'My Content':readySectionName(p)}</span>
              <span>{p.format==='Static post'?'Single post':p.format}{count>1?' · '+count+' slides':''}</span>
              {n>0&&<span>{n} {n===1?'version':'versions'}</span>}
              <span>{p.status==='posted'?'Posted':statusOf(p)}</span></span>
            <strong>{p.title}</strong>
            {preview&&<span className="excerpt">{preview}</span>}
            {readyContentStatus(p)==='check'&&<small>Check details first</small>}
          </button>
          <StudioQuickActions title={p.title} favourite={item.favourite} onFavourite={()=>change({favourite:!item.favourite})}
            checked={item.libraryUsed} checkLabel={item.libraryUsed?'Clear used mark for':'Mark used'} onCheck={()=>change({libraryUsed:!item.libraryUsed})} onDelete={remove}>
            <button type="button" className="quick-label" onClick={write}>{hasDesign?'Continue':'Write'}</button>
            <button type="button" className="quick-label" disabled={!source&&!p.idea} onClick={()=>p.idea?open():showRepurpose(dispatch,{input:source,postId:p.id,returnTo:{postId:p.id}})}>Repurpose</button>
          </StudioQuickActions>
        </article>;
      })}</div>{!visible.length&&<div><p>{tab==='Repurposed'&&!filtered?'Tap Repurpose on a Library post to save your first rewrite here.':'No matching posts.'}</p><button type="button" className="simple-action simple-secondary" onClick={clearFilters}>Clear filters</button></div>}</>}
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
        {saved&&<button className="simple-action" onClick={()=>changed?setReview(true):resume(saved)}>{changed?'Review changes':saved.finished?'View design':'Continue design'}</button>}
        {pending&&<button className="simple-action" onClick={()=>dispatch({type:'resume-content-draft',id:pending.id})}>Continue writing</button>}
        {!pending&&(!saved||another)&&(isDraft?<><button type="button" className="simple-action" onClick={()=>startWriting('carousel')}>Make a carousel</button>
          <button type="button" className="simple-action simple-secondary" onClick={()=>startWriting('post')}>Make a single post</button></>
          :post.format!=='Reel'&&<button type="button" className="simple-action" disabled={opening} onClick={start}>{opening?'Opening canvas…':saved?'Start fresh':'Create design'}</button>)}
        <button type="button" className="simple-action simple-secondary" disabled={!libraryRepurposeSource(post)} onClick={reuseWriting}>Repurpose this post</button>
        {saved&&<button className="simple-action simple-secondary" aria-expanded={another} onClick={()=>setAnother(!another)}>{another?'Cancel':'Create another design'}</button>}
        {saved&&another&&<><button className="simple-action simple-secondary" onClick={()=>copyDesign()}>Duplicate design</button>
          {!isDraft&&<button className="simple-action simple-secondary" onClick={()=>copyDesign(true)}>Reuse design with new words</button>}</>}
      </div>
      {review&&changed&&<div className="simple-card"><h3>Original wording</h3><p style={{whiteSpace:'pre-wrap'}}>{saved.librarySnapshot}</p><h3>Updated wording</h3><p style={{whiteSpace:'pre-wrap'}}>{libraryRepurposeSource(post)}</p>
        <button className="simple-action" onClick={()=>resume(saved)}>Open existing design</button> <button className="simple-action simple-secondary" onClick={()=>setAnother(true)}>Create another design</button></div>}
      {originals.length>1&&<details><summary>All designs ({originals.length})</summary>{originals.map(p=><button className="simple-action simple-secondary" key={p.id} onClick={()=>resume(p)}>{p.name} · {timeAgo(p.updatedAt)}</button>)}</details>}
      {versions(post.id).length>0&&<section><h3>Versions</h3>{versions(post.id).map(({idea,version:v})=>
        <button type="button" className="simple-card" style={{width:'100%',textAlign:'left',marginBottom:6}} key={v.id}
          onClick={()=>showRepurpose(dispatch,{ideaId:idea.id,versionId:v.id,returnTo:{postId:post.id}})}>
          <strong>{REPURPOSE_ANGLES[v.angle]?.label||v.angle}</strong> · {v.hook}
          <small style={{display:'block'}}>{v.formats.map(f=>REPURPOSE_FORMATS[f.format]?.label||f.format).join(' · ')||'Outline ready'}</small>
        </button>)}</section>}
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
  </div></main>{!upload&&<StudioDock current="ready-content" browse={()=>{select('');clearFilters();main.current?.scrollTo(0,0);}} upload={()=>{select('');setUpload(true);}} change={id=>{select('');studioShow(dispatch,id);}}/>}</div>;
}
Object.assign(window,{ContentLibrary});

