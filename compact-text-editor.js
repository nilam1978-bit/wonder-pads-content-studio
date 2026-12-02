// Same compact editing pattern as IG-carousel: three lines, live text, Done and resize-y.
function CompactTextEditor({el,onDone}){
  const {state,dispatch}=useStore(),field=React.useRef(null),original=React.useRef(el.text||''),current=React.useRef(el.text||'');
  const destination=React.useRef({projectId:state.activeProjectId,canvasId:activeCanvas(state).id,id:el.id});
  const commit=()=>{dispatch({type:'commit-compact-text',...destination.current,originalText:original.current});original.current=current.current;};
  const commitRef=React.useRef(commit);commitRef.current=commit;
  // Opening Edit does not focus the field or summon the keyboard. A user tap does.
  React.useEffect(()=>()=>commitRef.current(),[]);
  current.current=el.text||'';
  const finish=()=>{commit();onDone();};
  return React.createElement('section',{className:'compact-word-editor','aria-label':'Edit text controls',onKeyDown:event=>{event.stopPropagation();if(event.key==='Escape'){event.preventDefault();finish();}}},
    React.createElement('header',null,React.createElement('strong',null,'Edit text'),React.createElement('button',{type:'button',className:'btn btn-primary',onMouseDown:event=>event.preventDefault(),onClick:finish},'Done')),
    React.createElement('textarea',{ref:field,rows:3,'aria-label':'Edit selected words',value:el.text||'',disabled:!!el.locked,
      onChange:event=>{current.current=event.target.value;dispatch({type:'update-element',id:el.id,patch:{text:event.target.value},transient:true});},
      onBlur:commit,placeholder:'Type slide text…'}),
    React.createElement('style',null,'.compact-word-editor{position:absolute;bottom:calc(100% + 6px);left:0;right:0;z-index:50;padding:12px;border:1px solid #E8C5D8;border-radius:16px;background:white;box-shadow:0 8px 24px #36192924;max-height:56dvh;overflow:auto}.compact-word-editor header{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:8px}.compact-word-editor strong{font:700 11px Montserrat,sans-serif;text-transform:uppercase;letter-spacing:.06em;color:#7A2359}.compact-word-editor header button{min-height:32px;padding:6px 12px}.compact-word-editor textarea{display:block;box-sizing:border-box;width:100%;min-height:84px;resize:vertical;padding:8px 12px;border:1px solid #E8C5D8;border-radius:12px;background:#FAF0F5;font:16px/1.5 Montserrat,sans-serif;color:#361929}.compact-word-editor textarea:focus{outline:2px solid #C574A9;outline-offset:1px;background:white}'));
}
Object.assign(window,{CompactTextEditor});
