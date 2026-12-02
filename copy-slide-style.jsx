function CopySlideStyleDialog({project,sourceId,onClose}){
  const {dispatch}=useStore(),dialog=React.useRef(null);
  const [ids,setIds]=React.useState([]),[text,setText]=React.useState(true),[background,setBackground]=React.useState(true),[photo,setPhoto]=React.useState(false);
  const source=project.canvases.find(c=>c.id===sourceId),others=project.canvases.filter(c=>c.id!==sourceId);
  React.useEffect(()=>{const node=dialog.current;node.showModal();return()=>node.close();},[]);
  if(!source)return null;
  const toggle=id=>setIds(current=>current.includes(id)?current.filter(value=>value!==id):[...current,id]);
  const apply=()=>dispatch({type:'apply-copied-slide-style',sourceId,targetIds:ids,options:{text,background,photoBackground:photo}});
  return <dialog ref={dialog} className="copy-style-dialog" aria-labelledby="copy-style-title" onCancel={event=>{event.preventDefault();onClose();}}>
    <header><h2 id="copy-style-title">Copy slide style</h2><button type="button" aria-label="Close copy style" onClick={onClose}>×</button></header>
    <p>From slide {project.canvases.indexOf(source)+1}. Choose where to apply it.</p>
    <fieldset><legend>Copy</legend><label><input type="checkbox" checked={text} onChange={event=>setText(event.target.checked)}/> Text styling</label><label><input type="checkbox" checked={background} onChange={event=>setBackground(event.target.checked)}/> Background</label>
      {source.bg?.type==='image'&&background&&<label><input type="checkbox" checked={photo} onChange={event=>setPhoto(event.target.checked)}/> Include background photo</label>}
    </fieldset>
    <small>Keeps your words, photos and positions. Copies text styling to matching text boxes. Background replaces the selected slides’ backgrounds.</small>
    <button type="button" className="btn btn-tonal" disabled={!others.length} onClick={()=>setIds(ids.length===others.length?[]:others.map(c=>c.id))}>{ids.length===others.length&&others.length?'Clear selection':'All other slides'}</button>
    {!others.length&&<p>Add another slide first to copy a style to it.</p>}
    <div className="copy-style-grid">{others.map(canvas=><label key={canvas.id} className="copy-style-tile" data-selected={ids.includes(canvas.id)}><input type="checkbox" aria-label={'Apply to slide '+(project.canvases.indexOf(canvas)+1)} checked={ids.includes(canvas.id)} onChange={()=>toggle(canvas.id)}/><MiniPreview canvas={canvas} maxW={115} maxH={125}/><span>Slide {project.canvases.indexOf(canvas)+1}</span></label>)}</div>
    <footer><button type="button" className="btn btn-tonal" onClick={onClose}>Cancel</button><button type="button" className="btn btn-primary" disabled={!ids.length||(!text&&(!background||source.bg?.type==='image'&&!photo))} onClick={apply}>Apply style{ids.length?' · '+ids.length:''}</button></footer>
    <style>{`.copy-style-dialog{box-sizing:border-box;width:min(520px,calc(100vw - 24px));max-height:85dvh;border:1px solid #e8c5d8;border-radius:20px;padding:20px;color:#361929;overflow:auto}.copy-style-dialog::backdrop{background:#2a1f2a80}.copy-style-dialog header,.copy-style-dialog footer{display:flex;justify-content:space-between;align-items:center;gap:12px}.copy-style-dialog h2{font:26px 'DM Serif Display',serif;margin:0}.copy-style-dialog header button{background:transparent;border:0;font-size:28px;min-width:44px;min-height:44px}.copy-style-dialog p{line-height:1.5}.copy-style-dialog fieldset{border:0;padding:0;display:flex;gap:16px;flex-wrap:wrap;margin-bottom:12px}.copy-style-dialog label{cursor:pointer}.copy-style-dialog input{accent-color:#78265f;width:20px;height:20px;vertical-align:middle}.copy-style-dialog small{display:block;line-height:1.5;margin-bottom:12px}.copy-style-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px;margin:16px 0}.copy-style-tile{position:relative;display:flex;flex-direction:column;align-items:center;gap:8px;border:2px solid #eadbe6;border-radius:12px;padding:10px 4px;background:#fff9fc}.copy-style-tile[data-selected=true]{border-color:#78265f;background:#f1cfea}.copy-style-tile input{align-self:flex-end}.copy-style-tile span{font-size:12px}.copy-style-dialog footer{position:sticky;bottom:-20px;background:white;padding:12px 0 6px}.copy-style-dialog footer button{min-height:44px}@media(max-width:400px){.copy-style-grid{grid-template-columns:repeat(2,minmax(0,1fr))}}`}</style>
  </dialog>;
}
