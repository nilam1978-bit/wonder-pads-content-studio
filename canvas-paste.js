// Clipboard inserts are local and atomic; uploads retain their original bytes/transparency.
const CanvasPasteContext = React.createContext(null);
const CANVAS_IMAGE_TYPE = /^image\/(png|jpeg|webp|gif|avif|bmp)$/i;
function canvasPasteField(target){
  return !!target?.closest?.('input,textarea,[contenteditable="true"],[role="textbox"]');
}
function canvasPasteDestination(state){
  const project=activeProject(state),canvas=activeCanvas(state);
  return project&&canvas?{projectId:project.id,canvasId:canvas.id}:null;
}
function studioPreviewAction(project){
  const canvas=project.canvases.find(c=>c.id===project.activeCanvasId)||project.canvases[0];
  return {type:'open-project',id:project.id,canvasId:canvas?.id};
}
function canvasPasteSnapshot(data){
  const files=Array.from(data?.items||[]).filter(item=>item.kind==='file'&&CANVAS_IMAGE_TYPE.test(item.type)).map(item=>item.getAsFile()).filter(Boolean);
  if(!files.length)files.push(...Array.from(data?.files||[]).filter(file=>CANVAS_IMAGE_TYPE.test(file.type)));
  return {files,text:data?.getData('text/plain')||'',internal:data?.getData('application/x-wpr-elements')||''};
}
async function readCanvasClipboard(clipboard){
  if(clipboard?.read){
    const items=await clipboard.read(),files=[];
    for(const item of items){
      const type=item.types.find(type=>CANVAS_IMAGE_TYPE.test(type));
      if(type)files.push(await item.getType(type));
    }
    if(files.length)return {files,text:''};
    for(const item of items)if(item.types.includes('text/plain'))return {files:[],text:await (await item.getType('text/plain')).text()};
    return {files:[],text:''};
  }
  if(clipboard?.readText)return {files:[],text:await clipboard.readText()};
  throw Error('Use your device’s Paste menu below.');
}
function readCanvasImage(file){
  return new Promise((resolve,reject)=>{
    const reader=new FileReader();
    reader.onerror=()=>reject(Error('This copied image could not be read. Try copying it again.'));
    reader.onload=()=>{
      const image=new Image();
      image.onload=()=>image.naturalWidth&&image.naturalHeight?resolve({src:reader.result,w:image.naturalWidth,h:image.naturalHeight}):reject(Error('This copied image has no size.'));
      image.onerror=()=>reject(Error('This copied image could not be opened. Try PNG or JPEG.'));
      image.src=reader.result;
    };
    reader.readAsDataURL(file);
  });
}
async function prepareCanvasPaste(payload,canvas,brand={}){
  if(payload.files?.length){
    const images=await Promise.all(payload.files.map(readCanvasImage));
    return {elements:images.map((image,index)=>{
      const scale=Math.min(1,canvas.w*.8/image.w,canvas.h*.8/image.h),w=image.w*scale,h=image.h*scale;
      return newElement('image',{src:image.src,w,h,x:(canvas.w-w)/2+Math.min(index*12,canvas.w*.05),y:(canvas.h-h)/2+Math.min(index*12,canvas.h*.05),imageFit:'contain'});
    }),uploads:images.map(image=>image.src)};
  }
  if(payload.text?.trim()){
    const w=canvas.w*.8,fontSize=Math.max(16,Math.min(44,canvas.w/18));
    const element=newElement('text',{text:payload.text,w,x:(canvas.w-w)/2,y:canvas.h*.2,fontSize,fontFamily:brand.fontBody||'Montserrat'});
    element.h=textLayout(element).height;
    return {elements:[element],uploads:[]};
  }
  return {elements:[],uploads:[]};
}
function captureCanvasTextTarget(){
  const el=document.activeElement;
  if(!el||el.disabled||el.readOnly||!canvasPasteField(el))return null;
  if(el.tagName==='TEXTAREA'||el.tagName==='INPUT'){
    if(typeof el.selectionStart!=='number')return null;
    return {el,value:el.value,start:el.selectionStart,end:el.selectionEnd};
  }
  if(el.isContentEditable){
    const selection=document.getSelection();
    return {el,value:el.textContent,range:selection?.rangeCount?selection.getRangeAt(0).cloneRange():null};
  }
  return null;
}
function insertCanvasText(target,text){
  if(!target||!target.el.isConnected)return false;
  const {el}=target,doc=el.ownerDocument;
  if('start' in target){
    if(el.value!==target.value)return false;
    const value=target.value.slice(0,target.start)+text+target.value.slice(target.end);
    const prototype=el.tagName==='TEXTAREA'?doc.defaultView.HTMLTextAreaElement.prototype:doc.defaultView.HTMLInputElement.prototype;
    Object.getOwnPropertyDescriptor(prototype,'value').set.call(el,value);
    el.dispatchEvent(new doc.defaultView.Event('input',{bubbles:true}));
    el.focus();el.setSelectionRange(target.start+text.length,target.start+text.length);return true;
  }
  if(!el.isContentEditable||el.textContent!==target.value||!target.range||!el.contains(target.range.commonAncestorContainer))return false;
  const range=target.range,node=doc.createTextNode(text);
  range.deleteContents();range.insertNode(node);range.setStartAfter(node);range.collapse(true);
  const selection=doc.getSelection();selection.removeAllRanges();selection.addRange(range);
  el.dispatchEvent(new doc.defaultView.Event('input',{bubbles:true}));el.focus();return true;
}
function CanvasPasteButton({mobile=false}){
  const clipboard=React.useContext(CanvasPasteContext);
  if(mobile&&clipboard?.saved)return React.createElement(React.Fragment,null,
    React.createElement('button',{type:'button',className:'mobile-ribbon-tool mobile-ribbon-page-tool',onClick:clipboard.pasteSaved,
      style:{background:'#f1cfea',color:'#612953'},'aria-label':'Paste copied elements'},
      React.createElement(Icon,{name:'paste',size:21}),React.createElement('span',null,'Paste')),
    React.createElement('button',{type:'button',className:'mobile-ribbon-tool mobile-ribbon-page-tool',title:'Clear copy',onClick:clipboard.clearSaved,'aria-label':'Clear copied elements and return to phone clipboard'},React.createElement(Icon,{name:'close',size:16}),React.createElement('span',null,'Clear')));
  return React.createElement('button',{type:'button',className:mobile?'mobile-ribbon-tool mobile-ribbon-page-tool':'btn-ghost',disabled:!clipboard||clipboard.busy,
    'aria-label':'Paste onto canvas',title:'Paste text, a photo or a sticker',onMouseDown:event=>event.preventDefault(),onClick:()=>clipboard?.paste(),
    style:mobile?undefined:{display:'flex',flexDirection:'column',alignItems:'center',gap:4,padding:'10px 4px',margin:'0 8px',borderRadius:12}},
    React.createElement(Icon,{name:'paste',size:mobile?21:22}),React.createElement('span',{style:mobile?undefined:{fontSize:10}},clipboard?.busy?'Pasting…':'Paste'));
}
function CanvasPasteFallback({request,onClose,onInsert}){
  const ref=React.useRef(null),[text,setText]=React.useState('');
  React.useEffect(()=>{ref.current.showModal();},[]);
  return React.createElement('dialog',{ref,className:'canvas-paste-dialog','aria-labelledby':'canvas-paste-title',onCancel:event=>{event.preventDefault();onClose();}},
    React.createElement('h2',{id:'canvas-paste-title'},'Paste onto canvas'),
    React.createElement('p',null,'Touch and hold below, then choose Paste. On a computer, use Ctrl/Cmd + V.'),
    React.createElement('textarea',{'aria-label':'Paste text or a copied image here',autoFocus:true,value:text,onChange:event=>setText(event.target.value),
      onPaste:event=>{const payload=canvasPasteSnapshot(event.clipboardData);if(payload.files.length){event.preventDefault();onInsert(payload,request);}}}),
    React.createElement('div',null,React.createElement('button',{type:'button',className:'btn btn-tonal',onClick:onClose},'Cancel'),
      React.createElement('button',{type:'button',className:'btn btn-primary',disabled:!text.trim(),onClick:()=>onInsert({files:[],text},request)},'Paste text')),
    React.createElement('style',null,'.canvas-paste-dialog{width:min(420px,calc(100% - 32px));box-sizing:border-box;border:1px solid #decbd9;border-radius:16px;padding:20px;background:#fff9fc}.canvas-paste-dialog::backdrop{background:#2a1f2a66}.canvas-paste-dialog textarea{width:100%;box-sizing:border-box;min-height:150px;font:16px/1.5 Montserrat,sans-serif}.canvas-paste-dialog>div{display:flex;gap:10px;justify-content:flex-end;margin-top:16px}'));
}
function CanvasPasteProvider({enabled,children}){
  const {state,dispatch}=useStore(),latest=React.useRef(state),sequence=React.useRef(0);
  latest.current=state;
  const [saved,setSaved]=React.useState(null);
  React.useEffect(()=>setSaved(null),[state.activeProjectId]);
  function saveSelection(elements){
    setSaved(JSON.parse(JSON.stringify(elements)));
    setNotice({message:'Copied. Tap Paste on another slide.',dismissAfter:1700});
  }
  function pasteSaved(){
    if(!enabled||!saved)return;
    dispatch({type:'paste-canvas-elements',...canvasPasteDestination(latest.current),
      elements:JSON.parse(JSON.stringify(saved)).map(el=>({...el,id:uid()}))});
  }
  const [busy,setBusy]=React.useState(false),[notice,setNotice]=React.useState(null),[fallback,setFallback]=React.useState(null);
  const projectId=state.activeProjectId,canvasId=activeCanvas(state)?.id;
  React.useEffect(()=>{sequence.current++;setBusy(false);setFallback(null);setNotice(null);return()=>{sequence.current++;};},[enabled,projectId,canvasId]);
  React.useEffect(()=>{
    if(!notice?.dismissAfter)return;
    const timer=setTimeout(()=>setNotice(current=>current===notice?null:current),notice.dismissAfter);
    return()=>clearTimeout(timer);
  },[notice]);
  const internalElements=payload=>{
    try{
      if(payload.internal&&payload.internal===JSON.stringify(window.__petalClipboard))return window.__petalClipboard;
      if(payload.text&&payload.text===window.__petalClipboardText)return window.__petalClipboard;
    }catch{}
    return null;
  };
  const insert=async(payload,request)=>{
    const token=++sequence.current;setBusy(true);setNotice(null);setFallback(null);
    try{
      if(!enabled||!request?.destination)return;
      if(request.textTarget&&!payload.files?.length){
        if(!insertCanvasText(request.textTarget,payload.text||''))throw Error('The text box changed. Tap it and paste again.');
        return;
      }
      const snapshot=latest.current,project=activeProject(snapshot),canvas=activeCanvas(snapshot);
      if(project?.id!==request.destination.projectId||canvas?.id!==request.destination.canvasId)return;
      const internal=payload.files?.length?null:internalElements(payload);
      if(!internal?.length&&!payload.files?.length&&payload.text&&!canvas.elements.length){
        const words=[{text:payload.text,x:0,y:0}];
        if(stepCopy(words).explicit){
          applySteps(dispatch,project,canvas,stepPages(canvas,words));
          return;
        }
      }
      const prepared=Array.isArray(internal)&&internal.length?{elements:internal.map(el=>({...el,id:uid(),x:el.x+20,y:el.y+20})),uploads:[]}:
        await prepareCanvasPaste(payload,canvas,snapshot.brand);
      if(token!==sequence.current)return;
      if(!prepared.elements.length){setNotice({message:'Copy some text, a photo or a sticker image, then try Paste.'});return;}
      dispatch({type:'paste-canvas-elements',...request.destination,...prepared});
      setNotice({
        message:prepared.elements.length===1?'Pasted onto this slide.':prepared.elements.length+' items pasted onto this slide.',
        dismissAfter:3000,
      });
    }catch(error){if(token===sequence.current)setNotice({message:error.message||'Could not paste this item.'});}
    finally{if(token===sequence.current)setBusy(false);}
  };
  const copy=()=>{
    const snapshot=latest.current,canvas=activeCanvas(snapshot),elements=canvas?.elements.filter(el=>snapshot.selection.includes(el.id));
    if(!elements?.length)return;
    window.__petalClipboard=JSON.parse(JSON.stringify(elements));
    const text=elements.filter(el=>el.type==='text').map(el=>el.text).join('\n')||'Wonder Pads copied elements '+uid();
    window.__petalClipboardText=text;
    // Keep local Copy/Paste available if this browser cannot write the system clipboard.
    window.__petalClipboardLocal=true;
    try{if(navigator.clipboard?.writeText)Promise.resolve(navigator.clipboard.writeText(text)).then(()=>{if(window.__petalClipboardText===text)window.__petalClipboardLocal=false;},()=>{});}catch{}
    return {elements,text};
  };
  const paste=async()=>{
    if(!enabled)return;
    const request={destination:canvasPasteDestination(latest.current),textTarget:captureCanvasTextTarget()},token=++sequence.current;
    setNotice(null);setBusy(true);
    try{
      const payload=await readCanvasClipboard(navigator.clipboard);
      if(token===sequence.current)await insert(payload,request);
    }catch{
      if(token===sequence.current){
        if(window.__petalClipboardLocal&&window.__petalClipboard?.length)await insert({internal:JSON.stringify(window.__petalClipboard)},request);
        else{setFallback(request);setBusy(false);}
      }
    }
  };
  React.useEffect(()=>{
    if(!enabled)return;
    const onPaste=event=>{
      if(event.defaultPrevented||canvasPasteField(event.target)||event.target.closest?.('dialog,[role="dialog"]'))return;
      const payload=canvasPasteSnapshot(event.clipboardData);
      if(!payload.files.length&&!payload.text&&!payload.internal)return;
      event.preventDefault();insert(payload,{destination:canvasPasteDestination(latest.current)});
    };
    const onCopy=event=>{
      if(event.defaultPrevented||canvasPasteField(event.target)||event.target.closest?.('dialog,[role="dialog"]')||document.getSelection()?.toString())return;
      const snapshot=latest.current,canvas=activeCanvas(snapshot),elements=canvas?.elements.filter(el=>snapshot.selection.includes(el.id));
      if(!elements?.length||!event.clipboardData)return;
      const text=elements.filter(el=>el.type==='text').map(el=>el.text).join('\n')||'Wonder Pads copied elements '+uid();
      window.__petalClipboard=JSON.parse(JSON.stringify(elements));window.__petalClipboardText=text;window.__petalClipboardLocal=false;
      event.clipboardData.setData('application/x-wpr-elements',JSON.stringify(elements));event.clipboardData.setData('text/plain',text);event.preventDefault();
    };
    document.addEventListener('paste',onPaste);document.addEventListener('copy',onCopy);
    return()=>{document.removeEventListener('paste',onPaste);document.removeEventListener('copy',onCopy);};
  },[enabled,projectId,canvasId]);
  return React.createElement(CanvasPasteContext.Provider,{value:{paste,copy,busy,saved,saveSelection,pasteSaved,clearSaved:()=>setSaved(null)}},children,
    notice&&React.createElement('div',{role:'status',className:'canvas-paste-notice'},notice.message,React.createElement('button',{type:'button','aria-label':'Dismiss paste message',onClick:()=>setNotice(null)},'×')),
    fallback&&React.createElement(CanvasPasteFallback,{request:fallback,onClose:()=>setFallback(null),onInsert:insert}),
    React.createElement('style',null,'.canvas-paste-notice{position:fixed;z-index:3000;bottom:190px;left:50%;transform:translateX(-50%);max-width:calc(100% - 32px);box-sizing:border-box;padding:10px 14px;border:1px solid #decbd9;border-radius:12px;background:#fff9fc;color:#2a1f2a;font:13px/1.5 Montserrat,sans-serif;box-shadow:0 4px 16px #0002}.canvas-paste-notice button{margin-left:10px;min-width:32px;min-height:32px;background:transparent}'));
}
Object.assign(window,{CanvasPasteProvider,CanvasPasteButton,CanvasPasteContext,captureCanvasTextTarget,insertCanvasText,studioPreviewAction});
