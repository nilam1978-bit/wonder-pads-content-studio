// Navigation hints are optional. Keep the current session usable when
// Safari denies storage or a large repurposing draft exceeds its quota.
const studioSession=(()=>{
  const fallback=new Map();
  return {
    getItem(key){
      if(fallback.has(key))return fallback.get(key);
      try{return sessionStorage.getItem(key);}catch{return null;}
    },
    setItem(key,value){
      try{sessionStorage.setItem(key,value);fallback.delete(key);}
      catch{fallback.set(key,String(value));}
    },
    removeItem(key){
      try{sessionStorage.removeItem(key);fallback.delete(key);}
      catch{fallback.set(key,null);}
    }
  };
})();
window.studioSession=studioSession;
// Wonder Pads studio navigation and shared section header.
// Navigation remembers the entry screen; it never changes a content draft.
function studioParent(view,fallback) {
  const defaults={words:'home','ready-content':'words',repurpose:'words',history:'home',launch:'home',work:'home',brand:'home'};
  const allowed=['home','words','ready-content','repurpose','history','launch','work','brand'];
  let saved;try{saved=studioSession.getItem('wpr-back-'+view);}catch{}
  return allowed.includes(saved)&&saved!==view?saved:(fallback||defaults[view]||'home');
}
function studioShow(dispatch,view) {
  if(['home','work','brand'].includes(view)){
    studioSession.setItem('wpr-simple-section',view);
    dispatch({type:'set-view',view:'home'});
  }else dispatch({type:'set-view',view});
}
function studioOpen(dispatch,view,from='home') {
  // Revisiting the parent (e.g. History -> Repurposer) must not create a loop.
  if(view!==from&&studioParent(from)!==view)studioSession.setItem('wpr-back-'+view,from);
  studioShow(dispatch,view);
}
function studioBack(dispatch,view,fallback) {
  studioShow(dispatch,studioParent(view,fallback));
}
function studioBackLabel(view,fallback) {
  const labels={home:'studio home',words:'your words','ready-content':'ready-made posts',repurpose:'reuse my words',history:'history',work:'My Work',brand:'Brand Kit',launch:'Launch'};
  return 'Back to '+(labels[studioParent(view,fallback)]||'studio home');
}

function StudioSourceTabs(){return null;}

function CreateButton({current,browse,upload}){
  const {dispatch}=useStore();
  const [open,setOpen]=React.useState(false);
  const trigger=React.useRef(null);
  React.useEffect(()=>{
    if(!open)return;
    const dismiss=e=>{if(e.key==='Escape'){setOpen(false);trigger.current?.focus();}};
    document.addEventListener('keydown',dismiss);
    return ()=>document.removeEventListener('keydown',dismiss);
  },[open]);
  const write=()=>{
    studioSession.setItem('wpr-back-words',current);
    dispatch({type:'start-content-draft',draft:freshWritingDraft()});
  };
  const fromLibrary=()=>{
    if(current!=='ready-content')studioSession.removeItem('wpr-library-browse');
    browse();
  };
  return <div className="studio-create">
    {open&&<><div style={{position:'fixed',inset:0,background:'#32152c24'}} onClick={()=>setOpen(false)}/>
      <div className="create-pop" role="group" aria-label="Create options">
        {[[write,'edit','Write or paste'],[fromLibrary,'templates','From Library'],[upload,'upload','Upload content']].map(([action,icon,title])=>action&&
          <button type="button" key={title} onClick={()=>{setOpen(false);action();}}><Icon name={icon} size={18}/>{title}</button>)}
      </div></>}
    <button type="button" ref={trigger} className="create-trigger" aria-label={open?'Close create options':'Create post'} aria-expanded={open} onClick={()=>setOpen(!open)}>
      <span aria-hidden="true">+</span>
    </button>
  </div>;
}

function starterPosts(state,limit,day,skip){
  const occupied=new Set();
  const owners=new Map((state.repurposeIdeas||[]).map(i=>[i.id,i.libraryPostId]));
  for(const idea of state.repurposeIdeas||[])if(idea.versions?.length)occupied.add(idea.libraryPostId);
  for(const item of [...state.projects,state.contentDraft,...(state.contentDrafts||[])]){
    if(!item)continue;
    occupied.add(item.contentEntryId);
    occupied.add(owners.get(item.repurposeIdeaId));
  }
  const seen=new Set();
  const pool=(state.calendar||[]).filter(p=>{
    if(!['wp-weeks-1-8','user-uploads'].includes(p.packId)||p.libraryRemoved||p.libraryUsed||p.status==='posted'||occupied.has(p.id)||!p.title)return false;
    const key=p.title.trim().toLowerCase();
    if(seen.has(key))return false;
    seen.add(key);return true;
  });
  const rank=p=>Array.from(day+'-'+p.id).reduce((n,c)=>Math.imul(n^c.charCodeAt(0),16777619)>>>0,2166136261);
  const ranked=pool.map(p=>({p,score:rank(p)})).sort((a,b)=>a.score-b.score);
  const result=[],topics=new Set(),formats=new Set();
  while(result.length<limit&&ranked.length){
    const score=p=>(skip.includes(p.id)?0:8)+(p.favourite?4:0)+(topics.has(p.librarySection)?0:2)+(formats.has(p.format)?0:1);
    const best=ranked.reduce((a,b)=>score(a.p)>=score(b.p)?a:b);
    ranked.splice(ranked.indexOf(best),1);
    result.push(best.p);topics.add(best.p.librarySection);formats.add(best.p.format);
  }
  return {result,more:pool.length>limit};
}

function StudioSuggestions({limit}){
  const {state,dispatch}=useStore();
  const [day,setDay]=React.useState(()=>new Date().toDateString());
  const [shuffle,setShuffle]=React.useState({n:0,skip:[]});
  React.useEffect(()=>{
    dispatch({type:'import-ready-posts',posts:window.WONDER_READY_POSTS||[]});
    const timer=setInterval(()=>setDay(new Date().toDateString()),60000);
    return ()=>clearInterval(timer);
  },[]);
  const {result,more}=starterPosts(state,limit,day+shuffle.n,shuffle.skip);
  if(!result.length)return null;
  return <>
    <div style={{display:'flex',alignItems:'center',justifyContent:'space-between'}}><h2>Up next from Library</h2>
      {more&&<button className="btn-ghost" onClick={()=>setShuffle({n:shuffle.n+1,skip:result.map(p=>p.id)})}>↻ Shuffle</button>}</div>
    {result.map(p=>{
      const view=()=>{studioSession.setItem('wpr-ready-selected',p.id);studioOpen(dispatch,'ready-content','home');};
      const input=libraryRepurposeSource(p);
      const excerpt=input.startsWith(p.title)?input.slice(p.title.length).trim():input;
      const write=()=>{
        if(readyPostHasPlaceholders(p)||p.confirmation&&!p.confirmed)return view();
        const draft=p.layout==='source-draft'||p.format==='Reel'?contentDraftNew(input,p):contentDraftFromPost(p);
        dispatch({type:'start-content-draft',draft:{...draft,name:p.title,contentEntryId:p.id,caption:p.caption||'',librarySnapshot:input,returnView:'home'}});
      };
      return <article key={p.id} style={{background:'white',borderRadius:13,marginBottom:8}}>
        <button className="resume-row" style={{display:'block',borderRadius:13}} onClick={view}>
          <small style={{margin:'0 0 4px'}}>{readySectionName(p)} · {p.format}</small>
          <strong>{p.title}</strong>
          {excerpt&&<small style={{whiteSpace:'nowrap',overflow:'hidden',textOverflow:'ellipsis'}}>{excerpt}</small>}
        </button>
        <div className="studio-quick">
          <button aria-label={'Favourite '+p.title} aria-pressed={!!p.favourite} onClick={()=>dispatch({type:'update-content-entry',id:p.id,patch:{favourite:!p.favourite}})}><Icon name="heart" size={18}/></button>
          <button className="quick-label" onClick={write}>Write</button>
          <button className="quick-label" disabled={!input} onClick={()=>showRepurpose(dispatch,{input,postId:p.id,returnTo:{postId:p.id}})}>Repurpose</button>
        </div>
      </article>;
    })}
  </>;
}

function StudioDock({current,change,browse,upload}){
  const {dispatch}=useStore();
  function open(id){
    if(id===current)return;
    if(id==='ready-content'){
      studioSession.removeItem('wpr-ready-selected');
      studioOpen(dispatch,id,current);
    }else if(change)change(id);
    else studioShow(dispatch,id);
  }
  return <nav aria-label="Main navigation" style={{position:'relative',display:'flex',flexShrink:0,background:'#fff',borderTop:'1px solid #ead5e2',padding:'5px 8px max(5px,env(safe-area-inset-bottom))'}}>
    {current!=='brand'&&<CreateButton key={current} current={current} upload={upload} browse={browse||(()=>open('ready-content'))}/>}
    {[['home','Home','home'],['ready-content','Library','templates'],['work','My Work','layer']].map(([id,title,icon])=>
      <button key={id} type="button" aria-current={id===current?'page':undefined} onClick={()=>open(id)}
        style={{display:'grid',placeItems:'center',gap:2,padding:4,minHeight:44,flex:1,border:0,borderRadius:11,fontSize:12,fontWeight:700,color:'#652c53',background:id===current?'#f9e4f2':'transparent'}}><Icon name={icon} size={19}/>{title}</button>)}
  </nav>;
}

function StudioQuickActions({title,favourite,onFavourite,checked,onCheck,checkLabel,onDelete,children}){
  return <div className="studio-quick" role="group" aria-label={'Actions for '+title}>
    <button type="button" aria-label={'Favourite '+title} aria-pressed={!!favourite} onClick={onFavourite}><Icon name="heart" size={18}/></button>
    {onCheck&&<button type="button" aria-label={checkLabel+' '+title} aria-pressed={!!checked} onClick={onCheck}><Icon name="check" size={18}/></button>}
    <button type="button" aria-label={'Delete '+title} onClick={onDelete}><Icon name="trash" size={17}/></button>
    {children}
  </div>;
}
window.StudioQuickActions=StudioQuickActions;

function DesignActions({p,dispatch,completed=false,gallery=false}){
  const change=patch=>dispatch({type:'update-project',id:p.id,patch});
  return <StudioQuickActions title={p.name} favourite={p.favourite} onFavourite={()=>change({favourite:!p.favourite})}
    checked={p.finished} checkLabel={p.finished?'Move back to in progress':'Mark completed'}
    onCheck={completed?null:()=>change({finished:!p.finished,finishedAt:p.finished?null:now()})}
    onDelete={()=>{if(confirm('Delete design “'+p.name+'” and its editable slides? Downloads will stay on your device.'))dispatch({type:'delete-project',id:p.id});}}>
    <button type="button" aria-label={gallery?'Duplicate '+p.name:undefined} className={gallery?undefined:'quick-label'} onClick={()=>dispatch({type:'duplicate-project',id:p.id})}>{gallery?<Icon name="duplicate" size={17}/>:'Duplicate'}</button>
    <button type="button" aria-label={gallery?'Edit '+p.name:undefined} className={gallery?undefined:'quick-label'} onClick={()=>dispatch(studioPreviewAction(p))}>{gallery?<Icon name="edit" size={17}/>:'Edit'}</button>
    {completed&&<button type="button" title="Repurpose" aria-label={'Repurpose '+p.name} className={gallery?undefined:'quick-label'} onClick={()=>{studioSession.setItem('wpr-back-repurpose','home');showRepurpose(dispatch,{input:canvasSlideText(p.canvases)||p.sourceText||p.name});}}>{gallery?<Icon name="sparkles" size={17}/>:'Repurpose'}</button>}
  </StudioQuickActions>;
}

function StudioStart({projects,drafts}){
  const {state,dispatch}=useStore();
  const [expanded,expand]=React.useState(false);
  const finished=projects.filter(p=>p.finished).slice(0,6);
  const rows=[
    ...projects.filter(p=>!p.finished).map(p=>{
      const index=Math.max(0,p.canvases.findIndex(c=>c.id===p.activeCanvasId));
      return {project:p,id:p.id,title:p.name,time:p.updatedAt,canvas:p.canvases[index],info:'Design · Slide '+(index+1)+' of '+p.canvases.length,run:()=>dispatch(studioPreviewAction(p))};
    }),
    ...drafts.map(d=>({draft:d,id:d.id,title:d.name||repurposeIdeaTitle(d.source||''),time:d.updatedAt,info:d.slides?.length?'Writing · '+d.slides.length+' slides':'Writing draft',run:()=>dispatch({type:'resume-content-draft',id:d.id})})),
    ...(state.repurposeIdeas||[]).filter(i=>i.versions.length&&!projects.some(p=>p.repurposeIdeaId===i.id&&p.updatedAt>=i.updatedAt)).map(i=>({
      id:i.id,title:state.calendar?.find(p=>p.id===i.libraryPostId)?.title||repurposeIdeaTitle(i.source),time:i.updatedAt,
      info:i.versions.length+(i.versions.length===1?' version ready':' versions ready'),run:()=>openRepurposeIdea(dispatch,i.id)}))
  ].sort((a,b)=>(b.time||0)-(a.time||0));
  return <section className="studio-start">
    <style>{`
      .studio-start{max-width:680px;margin:auto;color:#53203e}
      .completed-strip{display:flex;gap:10px;overflow-x:auto;scroll-snap-type:x proximity;padding:2px 0 6px}
      .completed-strip article{flex:0 0 min(100%,236px);min-width:0;background:white;border-radius:15px;scroll-snap-align:start}
      .completed-strip .completed-open{display:grid;grid-template-columns:72px minmax(0,1fr);align-items:center;gap:10px;width:100%;padding:8px 10px;background:none;border:0;font:inherit;text-align:left;color:inherit;border-radius:15px}
      .completed-open>span{display:grid;place-items:center;overflow:hidden;border-radius:8px;background:#fcf6fa;height:90px}
      .completed-open strong{font-size:13px;line-height:1.32;overflow-wrap:anywhere;display:-webkit-box;-webkit-line-clamp:4;-webkit-box-orient:vertical;overflow:hidden}
      .completed-strip .studio-quick{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:0;padding:1px 4px;border-top:1px solid #f3e5ef;border-radius:0 0 15px 15px}
      .completed-strip .studio-quick button{min-width:0;min-height:44px}
      .completed-strip button:focus-visible{outline:2px solid #782958;outline-offset:-3px}
      .studio-start h2{font:21px 'DM Serif Display',serif;margin:8px 0 6px}
      .studio-start .resume-row{display:flex;align-items:center;gap:13px;width:100%;padding:9px 12px;border:0;border-bottom:1px solid #f3e5ef;background:white;color:inherit;text-align:left}
      .studio-start .resume-row strong{font-size:15px;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
      .studio-start small{display:block;margin-top:4px;color:#79596d}
      .studio-start .resume-design{display:grid;grid-template-columns:72px minmax(0,1fr);gap:0 10px;padding:7px 9px;align-items:center}
      .resume-design .resume-art{grid-row:1/3;display:grid;place-items:center;width:72px;height:90px;overflow:hidden;background:#fbf3f8;border:0;border-radius:9px;padding:0}
      .resume-design .resume-row{padding:0 2px;border:0;min-width:0;overflow-wrap:anywhere}
      .resume-design .resume-row strong{font-size:14px;line-height:1.2}
      .resume-design .resume-row small{margin-top:2px;font-size:11px}
      .studio-start .resume-design .studio-quick{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));max-width:240px;gap:0;padding:0}
      .studio-start .resume-design .studio-quick button{min-width:0;min-height:38px;padding:0}
      .resume-design .studio-quick svg{width:16px;height:16px}
      .simple-header .studio-brand-kit{min-height:40px;padding:6px;display:flex;justify-content:center;align-items:center;gap:5px;font-size:13px;font-weight:600;border-radius:10px}
      .simple-header .studio-brand-kit{padding-inline:12px}
      @media(max-width:640px){.simple-shell header.simple-header{padding:6px 12px 0}.simple-header .brand-lockup{gap:8px}.simple-header .brand-lockup img{width:40px;height:40px}.simple-header .brand-lockup strong{font-size:20px}.simple-header+.simple-content{padding-top:3px}}
    `}</style>
    {rows.length>0&&<><div style={{display:'flex',alignItems:'baseline',justifyContent:'space-between'}}><h2>Continue working</h2>
      {rows.length>3&&<button className="btn-ghost" onClick={()=>expand(!expanded)}>{expanded?"Show less":"See all"}</button>}</div>
      <div style={{borderRadius:18,overflow:'hidden'}}>{rows.slice(0,expanded?rows.length:3).map(row=>row.project?<div key={row.id} className="resume-design" style={{background:'white',borderBottom:'1px solid #ecd3e6'}}>
        <button className="resume-art" aria-label={'Open '+row.title} onClick={row.run}><MiniPreview canvas={row.canvas} maxW={72} maxH={90}/></button>
        <button className="resume-row" onClick={row.run}><span><strong>{row.title}</strong><small>{row.info}</small></span></button>
        <DesignActions p={row.project} dispatch={dispatch} gallery/>
      </div>:<div key={row.id} style={{position:'relative',background:"white",borderBottom:"1px solid #ecd3e6"}}><button className="resume-row" style={row.draft?{paddingRight:48}:undefined} onClick={row.run}>
        <span style={{width:48,height:56,display:'grid',placeItems:'center',background:'#f8e9f3',borderRadius:8,overflow:'hidden',flexShrink:0}}>
          <Icon name={row.info.startsWith('Writing')?'edit':'sparkles'} size={22}/></span>
        <span style={{flex:1}}><strong>{row.title}</strong><small>{row.info}</small></span>{row.draft?null:'›'}</button>{row.draft&&<button type="button" style={{position:'absolute',right:4,top:'50%',transform:'translateY(-50%)',width:42,height:42,border:0,color:'#782958',background:'white'}} aria-label={'Delete draft '+row.title} onClick={()=>{if(confirm('Delete writing draft “'+row.title+'”?'))dispatch({type:'remove-writing-draft',id:row.id});}}><Icon name="trash" size={17}/></button>}</div>)}</div></>}
    <StudioSuggestions limit={Math.max(1,4-rows.length)}/>
    {finished.length>0&&<><h2 id="completed-heading">Recently completed</h2>
      <div className="completed-strip" role="region" aria-labelledby="completed-heading">
        {finished.map(p=><article key={p.id}>
          <button type="button" className="completed-open" aria-label={'Open '+p.name} title={p.name}
            onClick={()=>dispatch(studioPreviewAction(p))}>
            <span><MiniPreview canvas={p.canvases[0]} maxW={72} maxH={90}/></span>
            <strong>{p.name}</strong>
          </button>
          <DesignActions p={p} dispatch={dispatch} completed gallery/>
        </article>)}
      </div></>}
  </section>;
}
function StudioSectionHeader({title,subtitle,icon='text',onBack,backLabel='Back',backText,actions,disabled=false,className=''}) {
  return <><SimpleStudioStyles/><header className={'studio-section-header '+className}>
    <button className="studio-section-back" type="button" onClick={onBack} disabled={disabled} aria-label={backLabel} title={backLabel}><Icon name="arrow_left" size={20}/><span className={backText ? 'studio-back-text' : undefined}>{backText || 'Back'}</span></button>
    <span className="studio-section-icon" aria-hidden="true"><Icon name={icon} size={22}/></span>
    <div className="studio-section-heading"><h1>{title}</h1>{subtitle&&<p>{subtitle}</p>}</div>
    {actions&&<div className="studio-section-actions">{actions}</div>}
  </header></>;
}

function SimpleStudioStyles() {
  return <style>{`

    .studio-section-header{display:flex;align-items:center;gap:12px;padding:14px 24px;border-bottom:1px solid #eadbe6;background:rgba(255,255,255,.8);flex:none;min-width:0;color:#2a1f2a}
    .studio-section-header .studio-section-back{display:flex;align-items:center;justify-content:center;gap:6px;flex:none;min-width:44px;min-height:44px;padding:8px;border:0;border-radius:10px;background:transparent;color:#65505f;font:14px Montserrat,sans-serif;cursor:pointer}
    .studio-section-header .studio-section-icon{display:grid;place-items:center;flex:none;width:42px;height:42px;border-radius:12px;background:#f1cfea;color:#893773}
    .studio-section-heading{min-width:0;flex:1}
    .studio-section-header .studio-section-heading h1{font:24px/1.15 'DM Serif Display',serif;margin:0;overflow-wrap:anywhere;color:#2a1f2a}
    .studio-section-header .studio-section-heading p{font:11px/1.4 Montserrat,sans-serif;letter-spacing:.08em;text-transform:uppercase;color:#826d7e;margin:4px 0 0}
    .studio-section-actions{display:flex;align-items:center;gap:8px;flex:none}.studio-section-actions button{min-width:44px;min-height:44px}
    .studio-section-header button:focus-visible{outline:2px solid #893773;outline-offset:2px}
    @media(max-width:639px){.studio-section-header{gap:8px;padding:6px 12px}.studio-section-header .studio-section-back span:not(.studio-back-text){display:none}.studio-section-header .studio-section-heading h1{font-size:21px}.studio-section-header .studio-section-heading p{font-size:10px;letter-spacing:.04em}.studio-section-header .studio-section-icon{width:36px;height:36px}.studio-section-actions .desktop-only{display:none}}
    @media(max-width:359px){.studio-section-header{gap:7px;padding-inline:10px}.studio-section-header .studio-section-icon{display:none}}
    .studio-create{position:absolute;right:16px;bottom:calc(100% + 12px);z-index:40}
    .create-trigger{position:relative;display:grid;place-items:center;width:54px;height:54px;border:0;border-radius:50%;color:white;background:#702253;box-shadow:0 4px 14px #54204344;font:32px/1 Arial}
    .create-trigger span{transition:transform .16s}
    .create-trigger[aria-expanded=true] span{transform:rotate(45deg)}
    .create-pop{position:absolute;bottom:64px;right:0;border-radius:15px;background:white;box-shadow:0 4px 22px #40193333;padding:5px}
    .create-pop button{display:flex;align-items:center;gap:10px;white-space:nowrap;width:100%;border:0;background:white;padding:12px;color:#64214e;min-height:44px;font-size:14px;font-weight:600;border-radius:10px}
    .create-pop button:hover{background:#fcf1f8}
    .simple-shell .simple-content.with-create{padding-bottom:86px}
    .simple-shell{height:var(--studio-viewport-height,100dvh);display:flex;flex-direction:column;background:#fcf6fa;color:#2a1f2a;overflow:hidden}
    .simple-header{display:flex;align-items:center;justify-content:space-between;padding:16px 24px;background:white;border-bottom:1px solid #efdfeb;gap:12px;flex-shrink:0}
    .simple-header strong{font:24px 'DM Serif Display',serif}.simple-header small{display:block;color:#826d7e;font-size:12px;margin-top:4px}
    .simple-nav{display:flex;gap:6px;padding:8px 20px;background:white;border-bottom:1px solid #efdfeb;overflow:auto;flex-shrink:0}
    .simple-nav button,.simple-shell button{cursor:pointer}.simple-nav button{white-space:nowrap;border:0;border-radius:12px;padding:12px 16px;background:transparent;color:#65505f;font:inherit}
    .simple-nav button[aria-current=true]{background:#f3dced;color:#893773}
    .simple-content{overflow:auto;flex:1;min-height:0;padding:18px 20px 28px}.simple-inner{max-width:1050px;margin:auto}
    .simple-title{font:30px 'DM Serif Display',serif;margin:0 0 8px}.simple-muted{color:#776371;line-height:1.6;font-size:14px}
    .simple-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:12px;margin:12px 0 20px}
    .simple-card{background:white;border:1px solid #ebdbe7;border-radius:18px;padding:22px;text-align:left;color:inherit;min-width:0}
    button.simple-card:hover{border-color:#bf65a5;background:#fffafd}.simple-card h3{font:22px 'DM Serif Display',serif;margin:8px 0}.simple-card p{font-size:14px;color:#776371;line-height:1.5;margin:8px 0}
    .simple-card img{max-width:100%;height:150px;object-fit:contain}.simple-card textarea,.simple-card input{width:100%;box-sizing:border-box;padding:12px;background:#fcf6fa;border:1px solid #dfcbd9;border-radius:10px;font:16px/1.5 inherit;color:#2a1f2a}
    .simple-card textarea{font-size:16px;line-height:1.5;min-height:90px;resize:vertical}.simple-card label{display:block;margin:16px 0 6px;font-size:13px;color:#776371}
    .simple-action{padding:12px 18px;border:0;border-radius:12px;background:#963d80;color:white;font:inherit}.simple-secondary{background:#f1e2ed;color:#653451}
    .simple-workspace{height:var(--studio-viewport-height,100dvh);display:flex;flex-direction:column;overflow:hidden;background:#fcf6fa}
    .simple-design{flex:1;min-height:0;overflow:hidden}.simple-design>div{height:100%!important;min-height:0}
    .studio-resume-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(135px,100%),1fr));gap:8px;width:100%;margin-top:12px}
    .studio-resume-tile{display:flex;align-items:center;gap:8px;min-width:0;min-height:64px;padding:6px;border:1px solid #ecd3e6;border-radius:10px;background:#fff8fd;text-align:left;color:#361929}
    .studio-resume-thumb{flex:0 0 44px;width:44px;height:55px;display:grid;place-items:center;border-radius:5px;overflow:hidden;background:#f7e1f0}
    .studio-resume-thumb img{width:100%;height:100%;object-fit:contain}
    .studio-resume-label{display:grid;gap:3px;min-width:0;font-size:12px;line-height:1.3}
    .studio-resume-label strong{overflow-wrap:anywhere;display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2;overflow:hidden}
    .studio-resume-label small{color:#65505f;font-size:11px}
    .studio-resume-tile:focus-visible{outline:2px solid #78265f;outline-offset:2px}
    .simple-workspace .simple-nav{justify-content:center}.simple-step-end{padding:12px 20px calc(12px + env(safe-area-inset-bottom,0px));background:white;border-top:1px solid #efdfeb;display:flex;justify-content:flex-end;flex-shrink:0}
    @media(max-width:640px){.simple-header{padding:12px 16px}.simple-header strong{font-size:20px}.simple-nav{padding:6px}.simple-nav button{padding:10px;font-size:13px}.simple-content{padding:12px 12px 24px}.simple-title{font-size:27px}.simple-grid{grid-template-columns:1fr;gap:12px}.simple-card{padding:18px}}

    .simple-shell{background:linear-gradient(180deg,#f1cfe9 0,#f8e4f2 280px,#fdf5fa 620px)}
    .simple-shell .simple-header{background:transparent;border:0;padding:18px 28px 4px}
    .brand-lockup{display:flex;align-items:center;gap:12px}.brand-lockup img{width:46px;height:46px;border-radius:12px;object-fit:cover;background:#fff;box-shadow:0 2px 8px rgba(150,60,120,.18)}
    .studio-brand-kit{white-space:nowrap;flex-shrink:0;min-height:44px;padding-inline:12px}
    .studio-work-search{display:flex;align-items:center;flex-wrap:wrap;gap:8px;margin-bottom:16px}
    .studio-work-search input{min-width:0;max-width:100%;padding:12px;border-radius:10px;border:1px solid #dfcbd9}
    .brand-lockup strong{display:block;font:22px/1 'DM Serif Display',serif}.brand-lockup small{display:block;letter-spacing:.16em;font-size:10px;text-transform:uppercase;color:#826d7e;margin-top:5px}
    .simple-shell .simple-nav{background:transparent;border:0;padding:6px 20px 0;gap:6px}
    .simple-shell .simple-nav button{background:#fffaf6;border:1px solid #e0cadb;border-radius:10px;padding:6px 12px;min-height:44px;font-weight:600;font-size:14px;color:#65505f}
    .simple-shell .simple-nav button[aria-current=true]{background:#78265f;border-color:#78265f;color:#fff}
    .studio-hero{display:flex;justify-content:space-between;align-items:flex-end;gap:12px;margin:4px 0 16px}
    .studio-eyebrow{font-size:11px;letter-spacing:.16em;text-transform:uppercase;color:#826d7e}
    .studio-hero h1{font:44px/1.05 'DM Serif Display',serif;margin:8px 0 6px;color:#2a1f2a}.studio-hero p{margin:0;color:#6d5868;font-size:15px;max-width:520px;line-height:1.5}
    .hero-count{text-align:right;font-size:10px;letter-spacing:.16em;text-transform:uppercase;color:#826d7e;white-space:nowrap}.hero-count b{display:block;font:36px/1 'DM Serif Display',serif;color:#2a1f2a;letter-spacing:0}
    .studio-banner{position:relative;overflow:hidden;display:block;width:100%;border:0;text-align:left;border-radius:22px;padding:30px;color:#fff;background:linear-gradient(100deg,#2a1f2a 15%,#7d2960 62%,#c260a8)}
    .studio-banner small{font-size:10px;letter-spacing:.16em;text-transform:uppercase;opacity:.75}.studio-banner h2{font:34px/1.1 'DM Serif Display',serif;margin:8px 0}.studio-banner p{max-width:430px;margin:0;opacity:.92;font-size:14px;line-height:1.55}
    .studio-banner .go{display:inline-block;margin-top:16px;background:#fff;color:#2a1f2a;border-radius:999px;padding:10px 18px;font-weight:600;font-size:14px}
    .studio-banner.studio-create-card{background:#fffafb;color:#2a1f2a;border:1px solid #ecd3e6;padding:24px}.studio-create-card h2{font-size:28px}.studio-banner.studio-create-card .go{background:#893773;color:#fff}
    .studio-banner .deco{position:absolute;right:28px;top:-14px;display:flex;gap:10px;pointer-events:none}.studio-banner .deco i{display:block;width:86px;height:150px;border-radius:12px;background:rgba(241,207,234,.32);transform:rotate(9deg)}.studio-banner .deco i:nth-child(2){margin-top:26px;background:rgba(241,207,234,.22)}.studio-banner .deco i:nth-child(3){margin-top:4px;background:rgba(241,207,234,.4);transform:rotate(14deg)}
    .studio-row{display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:16px;margin:16px 0}
    .feature{display:flex;gap:14px;align-items:flex-start;background:#fff;border:1px solid #ecd3e6;border-radius:20px;padding:20px;text-align:left;color:inherit;box-shadow:0 6px 18px rgba(150,60,120,.07)}
    .feature:hover{border-color:#c260a8}.feature .ico{flex:0 0 44px;height:44px;border-radius:12px;background:#f7e1f0;display:grid;place-items:center;color:#893773}
    .feature small{font-size:10px;letter-spacing:.16em;text-transform:uppercase;color:#826d7e}.feature h3{font:22px/1.15 'DM Serif Display',serif;margin:4px 0 6px}.feature p{margin:0;font-size:14px;color:#6d5868;line-height:1.5}.feature .open{display:inline-block;margin-top:8px;font-size:13px;font-weight:600;color:#893773}
    .studio-strip{display:flex;justify-content:space-between;align-items:center;width:100%;background:rgba(255,255,255,.7);border:1px solid #ecd3e6;border-radius:14px;padding:12px 18px;color:#65505f;font-size:14px;text-align:left}
    body.wpr-typing [aria-label="Slide actions"]{display:none!important}
    .studio-back{display:block;background:transparent;border:0;padding:0 0 8px;color:#893773;font:600 13px inherit;font-family:inherit;cursor:pointer}
    .studio-h2{font:26px 'DM Serif Display',serif;margin:30px 0 4px;color:#2a1f2a}
    .tile-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(170px,1fr));gap:22px;margin:18px 0 32px}
    .tile{position:relative;text-align:left;background:transparent;border:0;padding:0;color:inherit;min-width:0}
    .tile .frame{aspect-ratio:4/5;background:#fff;border-radius:16px;box-shadow:0 8px 22px rgba(150,60,120,.14);display:grid;place-items:center;overflow:hidden;border:2px solid transparent}
    .tile .frame img{width:100%;height:100%;object-fit:contain}.tile:hover .frame{border-color:#c260a8}.tile[aria-current=true] .frame{border-color:#7d2960;box-shadow:0 0 0 3px rgba(125,41,96,.2)}
    .tile h3{font:17px/1.2 'DM Serif Display',serif;margin:10px 2px 2px;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}.tile small{display:block;margin:0 2px;font-size:12px;color:#826d7e}
    .tile .chip{position:absolute;left:8px;top:8px;background:rgba(255,255,255,.92);color:#893773;border-radius:999px;font-size:10px;font-weight:700;letter-spacing:.06em;text-transform:uppercase;padding:4px 9px}
    .studio-quick{display:flex;align-items:center;gap:3px;flex-wrap:wrap;padding:3px 7px;background:white;border-radius:12px;color:#782958}
    .studio-quick button{display:grid;place-items:center;min-width:36px;min-height:38px;border:0;background:transparent;color:inherit;border-radius:10px;padding:0;font-family:inherit;font-size:13px;font-weight:700}
    .studio-quick button[aria-pressed=true]{background:#f7ddee;color:#772457}
    .studio-quick button[aria-pressed=true] svg path:first-child{stroke-width:2.6}
    .studio-quick button:first-child[aria-pressed=true] svg{fill:currentColor}
    .studio-quick button.quick-label{padding:0 9px;border:1px solid #e7cedf}
    .studio-quick button:not(.quick-label)+.quick-label{margin-left:auto}
    .studio-quick button.quick-label:last-child{background:#fcf0f8}
    .studio-quick button:disabled{opacity:.45}
    .work-gallery .tile-wrap{position:relative;min-width:0}
    .work-gallery .tile{display:block;width:100%}
    .work-gallery .studio-quick{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:0;background:transparent;padding:0;margin:0}
    .work-gallery .studio-quick button{width:100%;min-width:0;min-height:40px;padding:0}
    .work-gallery .work-meta{display:block;background:none;border:0;color:#715569;width:100%;font-size:12px;line-height:1.25;padding:7px 0 2px;min-height:28px}
    .work-gallery .tile-wrap .tile-menu{position:absolute;top:auto;bottom:68px;right:0;z-index:20;background:white;border:1px solid #ecd3e6;border-radius:14px;box-shadow:0 8px 24px #50204333;min-width:0;width:100%;padding:4px;box-sizing:border-box;display:grid}
    .tile-menu button{text-align:left;background:transparent;border:0;padding:11px 12px;border-radius:10px;font:inherit;font-size:14px;color:#2a1f2a}.tile-menu button:hover{background:#f7e1f0}.tile-menu .danger{color:#a02e63}
    .sc-shell{background:linear-gradient(180deg,#f1cfe9 0,#f8e4f2 240px,#fdf5fa 560px)!important}.sc-shell .sc-header{background:transparent!important;border-bottom:0!important}
    @media(max-width:640px){.simple-shell .simple-header{padding:14px 16px 2px}.simple-shell .simple-nav{padding:6px 12px 0}.simple-shell .simple-nav button{padding:6px 10px}.studio-hero h1{font-size:34px}.studio-banner{padding:16px}.studio-banner .deco{opacity:.5;right:6px}.tile-grid{grid-template-columns:repeat(2,1fr);gap:16px}}
  `}</style>;
}


function ProjectMenu({p,dispatch}) {
  const [on,setOn]=React.useState(false);
  React.useEffect(()=>{if(!on)return;const close=()=>setOn(false);const t=setTimeout(()=>document.addEventListener('click',close),0);return()=>{clearTimeout(t);document.removeEventListener('click',close);};},[on]);
  return <>
    <button className="work-meta" aria-label={`${p.name}, ${p.canvases.length===1?"1 page":p.canvases.length+" slides"}, ${timeAgo(p.updatedAt)}. Rename or archive`} aria-expanded={on} onClick={e=>{e.stopPropagation();setOn(v=>!v);}}>{p.canvases.length===1?'1 page':p.canvases.length+' slides'} · {timeAgo(p.updatedAt)}</button>
    {on&&<div className="tile-menu" role="menu">
      <button role="menuitem" onClick={()=>{const name=prompt('Rename design',p.name);if(name?.trim())dispatch({type:'rename-project',id:p.id,name:name.trim()});}}>Rename</button>
      <button role="menuitem" onClick={()=>dispatch({type:'update-project',id:p.id,patch:{archived:!p.archived}})}>{p.archived?'Return to My Work':'Move to archive'}</button>
    </div>}
  </>;
}

function SimpleStudioHome() {
  const {state,dispatch}=useStore();
  const [section,setSection]=React.useState(()=>{
    const saved=studioSession.getItem('wpr-simple-section');
    return ['home','work','brand'].includes(saved)?saved:'home';
  });
  const [workTab,setWorkTab]=React.useState(()=>{
    const saved=studioSession.getItem('wpr-work-tab');
    return ['designs','writing','backup'].includes(saved) ? saved : 'designs';
  });
  const [workFilter,setWorkFilter]=React.useState(()=>{
    const saved=studioSession.getItem('wpr-work-filter');
    return ['all','progress','finished','favourites','archive'].includes(saved) ? saved : 'all';
  });
  const [query,setQuery]=React.useState(()=>studioSession.getItem('wpr-work-query') || '');
  const open=id=>dispatch({type:'open-project',id});
  const openBrand=()=>{studioSession.setItem('wpr-back-brand',section);setSection('brand');};
  const brandBack=['home','work'].includes(studioParent('brand'))?studioParent('brand'):'home';
  const allProjects=[...state.projects].sort((a,b)=>b.updatedAt-a.updatedAt);
  const projects=allProjects.filter(p=>!p.archived);
  const inProgress=projects.filter(p=>!p.finished),finishedList=projects.filter(p=>p.finished);
  const shownProjects=allProjects.filter(p=>(workFilter==='archive'?p.archived:!p.archived)&&(workFilter==='all'||workFilter==='archive'||(workFilter==='favourites'?p.favourite:workFilter==='finished'?p.finished:!p.finished))&&p.name.toLowerCase().includes(query.toLowerCase()));
  const textDrafts=[state.contentDraft,...(state.contentDrafts||[])].filter(d=>d&&(d.source?.trim()||d.slides?.length));
  // A draft is only "unfinished" while it has slides and has not yet been saved as a design.
  const hasUnsavedDraft=(state.carousel.slides?.length>0)&&!state.projects.some(p=>p.id===state.carousel.simpleProjectId);
  React.useEffect(()=>studioSession.setItem('wpr-simple-section',section),[section]);
  React.useEffect(()=>{
    studioSession.setItem('wpr-work-tab',workTab);
    studioSession.setItem('wpr-work-filter',workFilter);
    studioSession.setItem('wpr-work-query',query);
  },[workTab,workFilter,query]);
  const projectCard=p=><div className="tile-wrap" key={p.id}>
    <button className="tile" aria-label={'Open '+p.name} onClick={()=>open(p.id)}>
      <div className="frame">{p.thumbnail?<img src={p.thumbnail} alt=""/>:<MiniPreview canvas={p.canvases[0]} maxW={190} maxH={238} fluid/>}</div>
    </button>
    <ProjectMenu p={p} dispatch={dispatch}/>
    <DesignActions p={p} dispatch={dispatch} gallery/>
  </div>;
  return <div className="simple-shell"><SimpleStudioStyles/>
    {section==='home'?<header className="simple-header">
      <button className="brand-lockup" aria-label="Studio home" onClick={()=>setSection('home')} style={{background:'transparent',border:0,padding:0,textAlign:'left',color:'inherit'}}>
        <img src={state.brand?.logo||'assets/wpr-logo.png'} alt=""/><div><strong>Wonder Pads</strong><small>Content Studio</small></div>
      </button>
      <button className="simple-action simple-secondary studio-brand-kit" aria-current={section==='brand' ? 'page' : undefined}
        onClick={openBrand}>Brand Kit</button>
    </header>:<StudioSectionHeader title={section==='work'?'My Work':'Brand Kit'} subtitle={section==='work'?'Your saved designs and writing':'Your look, set once'} icon={section==='work'?'templates':'brand_kit'} onBack={()=>setSection(section==='brand'?brandBack:'home')} backLabel={section==='brand'?studioBackLabel('brand','home'):'Back to studio home'} actions={section!=='brand'&&<button className="simple-action simple-secondary studio-brand-kit" onClick={openBrand}>Brand Kit</button>}/>}
    <main className={section==='brand'?'simple-content':'simple-content with-create'}><div className="simple-inner">
      {section==='home'&&<><StudioStart projects={projects} drafts={textDrafts}/>
      {hasUnsavedDraft&&<button className="studio-strip" onClick={()=>openCarouselDraft(state,dispatch)}>Continue unfinished carousel ›</button>}</>}
      {section==='work'&&<><div className="studio-hero"><div><span className="studio-eyebrow">My work</span><h1>Everything you've made.</h1><p>Tap a design to open it. Tap the page count to rename or archive.</p></div><div className="hero-count"><b>{projects.length}</b>Designs</div></div><nav className="simple-nav" aria-label="My Work sections" style={{padding:'0 0 12px'}}>{[['designs','Designs'],['writing','Saved writing'],['backup','Backup & restore']].map(([id,label])=><button key={id} aria-current={workTab===id} onClick={()=>setWorkTab(id)}>{label}</button>)}</nav>
        {workTab==='designs'&&<>{!state.preparedQaDrafts20261230&&typeof window.addPreparedQaDrafts==='function'&&<button className="studio-strip" onClick={()=>{dispatch({type:'add-prepared-qa-drafts'});setWorkFilter('all');setQuery('');}}>Add prepared Q&amp;A 12–16 drafts ›</button>}<p className="simple-muted">{finishedList.length} finished · {inProgress.length} in progress. A design counts as finished once you download it. You can change that on any card.</p><nav className="simple-nav" aria-label="Filter designs" style={{padding:'0 0 12px'}}>{[['all','All'],['progress','In progress'],['finished','Finished'],['favourites','Favourites'],['archive','Archive']].map(([id,label])=><button key={id} aria-current={workFilter===id} onClick={()=>setWorkFilter(id)}>{label}</button>)}</nav><label className="simple-muted studio-work-search">Find a design <input aria-label="Find a design" value={query} onChange={e=>setQuery(e.target.value)}/></label>{['all','progress'].includes(workFilter)&&textDrafts.filter(d=>(String(d.name||'')+d.source).toLowerCase().includes(query.toLowerCase())).map(d=><button className="studio-draft-card" key={d.id} onClick={()=>dispatch({type:'resume-content-draft',id:d.id})}><strong>Continue with your words</strong><span>{d.name||d.source?.split('\n')[0]?.replace(/^#+\s*/,'')||'Untitled draft'}</span><span>{d.slides?.length?`${d.slides.length} slides · `:''}Edited {timeAgo(d.updatedAt)}</span></button>)}<div className="tile-grid work-gallery">{shownProjects.map(projectCard)}</div>{!shownProjects.length&&<p>{projects.length?'Nothing matches here. Try another filter.':'No designs yet. Start a post from Home.'}</p>}</>}
        {workTab==='backup'&&<BackupRestoreCard/>}
        {workTab==='writing'&&<SavedWritingGallery/>}</>}
      {section==='brand'&&<><div className="studio-hero"><div><span className="studio-eyebrow">My brand</span><h1>Your look, set once.</h1><p>Your logo, colours and handles are reused on every design.</p></div></div><BrandKitSection/></>}
      {section==='work' && workTab==='backup' && <p className="simple-muted">Your work saves automatically in this browser. Download an editable backup to keep a separate copy.</p>}
    </div></main>
    <StudioDock current={section} change={setSection}/>
  </div>;
}

function SimpleSlideStrip() {
  const {state,dispatch}=useStore(), p=activeProject(state);
  const index=p.canvases.findIndex(c=>c.id===p.activeCanvasId);
  const rail=React.useRef(null),drag=React.useRef(null);
  const [collapsed,setCollapsed]=React.useState(false);
  React.useLayoutEffect(()=>{
    rail.current?.querySelector('[aria-current=true]')?.scrollIntoView({block:'nearest',inline:'nearest'});
  },[index,collapsed,p.canvases.length]);
  const select=i=>dispatch({type:'set-active-canvas',id:p.canvases[i].id});
  const toggle=<button className="icon-btn" aria-label={collapsed?'Show thumbnails':'Hide thumbnails'} onClick={()=>setCollapsed(!collapsed)}>
    <Icon name={collapsed?'chevron_u':'chevron_dn'} size={16}/></button>;
  return <nav className="wide-strip" aria-label="Slides">
    {toggle}
    <button className="icon-btn" aria-label="Previous slide" disabled={index<=0} onClick={()=>select(index-1)}>‹</button>
    <div ref={rail}>{!collapsed&&p.canvases.map((c,i)=>
      <button key={c.id} className="wide-thumb" draggable aria-label={'Slide '+(i+1)} aria-current={i===index}
        onDragStart={e=>{drag.current=c.id;e.dataTransfer.setData('text/plain',c.id);e.dataTransfer.effectAllowed='move';}}
        onDragOver={e=>{if(drag.current)e.preventDefault();}} onDragEnd={()=>drag.current=null}
        onDrop={e=>{
          e.preventDefault();
          const from=p.canvases.findIndex(page=>page.id===drag.current);
          if(from>=0&&from!==i)dispatch({type:'reorder-canvas',from,to:i});
          drag.current=null;
        }} onClick={()=>select(i)}>
        <MiniPreview canvas={c} maxW={48} maxH={44}/><span>{i+1}</span>
      </button>)}</div>
    <button className="icon-btn" aria-label="Next slide" disabled={index>=p.canvases.length-1} onClick={()=>select(index+1)}>›</button>
    <AddSlideMenu/>
  </nav>;
}
