// Each operation replaces adjacent pages in a single undoable project edit.
function replaceSlides(dispatch, project, page, pages, count=1, focus=0) {
  dispatch({type:'replace-slide-range',projectId:project.id,id:page.id,pages,count,focus});
}

function slideFurniture(e) {
  return e.fromBrand || e.brandSlot || e.contentFrame || e.role==='logo' ||
    ['swipe','counter','website','instagram','handle'].includes(e.__role) ||
    (e.contentDecoration && e.type==='rect' && !e.pointId && e.h<=4);
}
function slideGroups(page) {
  const groups=new Map();
  for(const e of page.elements.filter(e=>!slideFurniture(e))){
    const key=e.pointId||e.id;
    if(!groups.has(key))groups.set(key,[]);
    groups.get(key).push(e);
  }
  return [...groups.values()].sort((a,b)=>a[0].y-b[0].y);
}
function canSplitPage(page){
  const groups=slideGroups(page);
  return groups.length>1||(groups.length===1&&groups[0].length===1&&groups[0][0].type==='text'&&groups[0][0].text.trim().length>1);
}
function splitPage(page, selected, cursor) {
  const first=[],second=[];
  for(const e of page.elements){
    if(slideFurniture(e)){
      first.push(e);
      second.push({...e,id:uid()});
    }else if(cursor && e.id===cursor.id){
      const a={...e,text:e.text.slice(0,cursor.at).trimEnd()};
      const b={...e,id:uid(),text:e.text.slice(cursor.at).trimStart(),contentBlockId:undefined};
      a.h=textLayout(a).height;
      b.h=textLayout(b).height;
      first.push(a);
      second.push(b);
    }else (selected.has(e.id)?second:first).push(e);
  }
  // Leave custom placements intact on the original and pull new content below the logo.
  const body=second.filter(e=>!slideFurniture(e));
  const top=Math.max(page.h*.08,...second.filter(e=>slideFurniture(e)&&e.y<page.h*.3).map(e=>e.y+e.h+16));
  const dy=Math.min(0,top-Math.min(...body.map(e=>e.y)));
  const make=(elements,next)=>({...page,...(next?{id:uid(),name:page.name+' (continued)',slideKind:page.slideKind==='hook'?'content':page.slideKind}:{}),
    elements:elements.map(e=>next&&!slideFurniture(e)?{...e,y:e.y+dy}:e)});
  return [make(first,false),make(second,true)];
}
function splitAtCaret(state,dispatch,el,at){
  if(!el.text.slice(0,at).trim()||!el.text.slice(at).trim())return false;
  const page=activeCanvas(state);
  const after=slideGroups(page).filter(g=>g[0].y>el.y).flat().map(e=>e.id);
  replaceSlides(dispatch,activeProject(state),page,splitPage(page,new Set(after),{id:el.id,at}),1,1);
  return true;
}
function SplitSlideDialog({page,close,done}){
  const ref=React.useRef(null);
  const groups=slideGroups(page);
  const [picked,pick]=React.useState(()=>new Set(groups.slice(Math.ceil(groups.length/2)).map(g=>g[0].id)));
  React.useEffect(()=>{ref.current.showModal();},[]);
  const single=groups.length===1&&groups[0].length===1&&groups[0][0].type==='text'?groups[0][0]:null;
  const [at,setAt]=React.useState(0);
  const valid=single?single.text.slice(0,at).trim()&&single.text.slice(at).trim():picked.size&&picked.size<groups.length;
  return <dialog ref={ref} className="slide-split" onCancel={close} aria-label="Split slide">
    <h3>Split slide</h3>
    {single?<><p>Tap between words to choose where to split.</p>
      <textarea readOnly rows={6} value={single.text} onClick={e=>setAt(e.target.selectionStart)} onKeyUp={e=>setAt(e.target.selectionStart)}/></>:
      <><p>Move checked items to the next slide.</p>
      {groups.map(group=>{
        const id=group[0].id;
        return <label key={id}><input type="checkbox" checked={picked.has(id)} onChange={()=>{
          const next=new Set(picked);if(next.has(id))next.delete(id);else next.add(id);pick(next);
        }}/>{group.filter(e=>e.text).map(e=>e.text).join(' ')||group[0].name||group[0].type}</label>;
      })}</>}
    <footer><button className="btn" onClick={close}>Cancel</button>
    <button className="btn btn-primary" disabled={!valid} onClick={()=>{
      const ids=groups.filter(g=>picked.has(g[0].id)).flat().map(e=>e.id);
      done(splitPage(page,new Set(ids),single?{id:single.id,at}:null));
    }}>Split</button></footer>
  </dialog>;
}
function mergePages(first,last){
  const furniture=first.elements.filter(slideFurniture);
  const top=Math.max(first.h*.06,...furniture.filter(e=>e.y<first.h*.3).map(e=>e.y+e.h+16));
  const end=Math.min(first.h*.94,...furniture.filter(e=>e.y>first.h*.7).map(e=>e.y-16));
  const parts=[first,last].map(page=>{
    const items=page.elements.filter(e=>!slideFurniture(e));
    const y=Math.min(...items.map(e=>e.y));
    return {items,y,height:items.length?Math.max(...items.map(e=>e.y+e.h))-y:0,width:page.w};
  });
  const gap=first.h*.024;
  const scale=Math.min(1,first.w/last.w,(end-top-gap)/Math.max(1,parts[0].height+parts[1].height));
  if(scale<=0){alert('There is no room between the header and footer to merge these slides.');return null;}
  let offset=top;
  const elements=parts.flatMap(part=>{
    const result=part.items.map(e=>{
      const copy={...e,x:(first.w-part.width*scale)/2+e.x*scale,y:offset+(e.y-part.y)*scale,w:e.w*scale,h:e.h*scale};
      for(const k of ['fontSize','radius','letterSpacing','strokeWidth'])if(Number.isFinite(e[k]))copy[k]*=scale;
      if(copy.type==='text')copy.h=textLayout(copy).height;
      return copy;
    });
    offset+=part.height*scale+gap;
    return result;
  });
  if((scale<.65||elements.some(e=>e.type==='text'&&e.fontSize<26))&&
    !confirm('The merged slide may be hard to read. Merge anyway?'))return null;
  return {...first,elements:[...elements,...furniture]};
}

// Detect explicit markers first, keeping surrounding prose out of the list.
const stepMarker=/^\s*(?:\d{1,3}[.)]|0\d|[-*•✓✔→♡])\s+/;
function stepCopy(words){
  const sorted=[...words].sort((a,b)=>a.y-b.y||a.x-b.x);
  if(sorted.some(e=>e.pointId)&&sorted.every(e=>e.stepPart)){
    const ids=[...new Set(sorted.map(e=>e.pointId).filter(Boolean))];
    const rows=ids.map(id=>['sub','body'].map(role=>sorted.find(e=>e.pointId===id&&e.__role===role)?.text||''));
    const prose=predicate=>sorted.filter(predicate).map(e=>e.text).join('\n');
    return {rows,title:prose(e=>e.__role==='heading'),intro:prose(e=>e.stepIntro),outro:prose(e=>e.stepOutro)};
  }
  const heading=sorted.find(e=>(e.__role==='heading'||e.textStyle==='h1')&&!stepMarker.test(e.text)&&!e.text.includes('\n'));
  const lines=sorted.filter(e=>e!==heading&&e.__role!=='eyebrow').flatMap(e=>e.text.split(/\r?\n/)).map(t=>t.trim()).filter(Boolean);
  let title=heading?.text||'';
  let intro='',outro='';
  const marked=lines.filter(t=>stepMarker.test(t));
  let points;
  if(marked.length){
    const start=lines.indexOf(marked[0]),end=lines.lastIndexOf(marked.at(-1));
    const prefix=lines.slice(0,start);
    if(!title)title=prefix.shift()||'';
    intro=prefix.join('\n');
    outro=lines.slice(end+1).join('\n');
    points=[];
    for(const line of lines.slice(start,end+1)){
      if(stepMarker.test(line))points.push(line.replace(stepMarker,''));
      else points[points.length-1]+='\n'+line;
    }
  }else{
    if(!title&&lines.length>1&&sorted.length>1&&!/[.!?]$/.test(lines[0]))title=lines.shift();
    if(lines.length>=3&&lines.at(-1).length>100&&lines.at(-1).length>2*lines[0].length)outro=lines.pop();
    points=lines;
  }
  const rows=points.map(t=>{
    const match=t.match(/^(.{1,28}:)\s+([\s\S]+)$/);
    return match?[match[1],match[2]]:['',t];
  });
  return {title,intro,outro,rows,explicit:marked.length>=2};
}

function stepPages(canvas,words,model){
  const layout=MIDDLE_TEMPLATES.find(l=>l.id==='middle-steps');
  const data=model||(words.length?stepCopy(words):layout);
  const colour=layout.ink;
  const pages=[];
  let index=0;
  function build(rows,size,gap,last){
    const elements=[];
    let y=246;
    function add(type,props){const e=newElement(type,{...props,stepPart:true}); elements.push(e);return e;}
    function text(role,value,x,width,fontSize,props={}){
      if(!value)return 0;
      const e=add('text',{__role:role,text:value,x,y,w:width,fontSize,fontFamily:'Josefin Sans',lineHeight:1.18,align:'left',color:colour,...props});
      e.h=textLayout(e).height;
      return e.h;
    }
    add('image',{src:'assets/layouts/logo-small.webp',x:856,y:60,w:146,h:146,radius:73,role:'logo',fromBrand:true});
    text('eyebrow',data.label||words.find(e=>e.__role==='eyebrow')?.text,86,744,27,{y:107,fontFamily:'Montserrat',fontWeight:700});
    if(data.title)y+=text('heading',data.title,86,908,size*2.15,{fontFamily:'DM Serif Display',lineHeight:1.08})+gap;
    if(!index&&data.intro)y+=text('body',data.intro,86,908,size,{stepIntro:true})+gap;
    rows.forEach(([label,detail],i)=>{
      const pointId=uid(),start=y,n=index+i+1+(data.offset||0);
      const marker=data.style==='dot'?'•':data.style==='tick'?'✓':String(n).padStart(2,'0');
      add('rect',{pointId,x:86,y,w:908,h:2,radius:0,fill:colour,contentDecoration:true});
      y+=gap*.5;
      const mh=text('number',marker,86,114,size*1.45,{pointId,fontFamily:'Instrument Serif',italic:true,lineHeight:1.04});
      if(label)y+=text('sub',label,220,774,size*1.08,{pointId,fontFamily:'Montserrat',fontWeight:700})+6;
      y+=text('body',detail,220,774,size,{pointId});
      y=Math.max(y,start+gap*.5+mh)+gap;
    });
    if(last&&data.outro)y+=text('body',data.outro,86,908,size,{stepOutro:true});
    add('rect',{x:86,y:1210,w:908,h:2,fill:colour,radius:0,contentDecoration:true});
    text('instagram','@ecoclothpad',86,435,32,{y:1242,fromBrand:true,brandSlot:'instagram'});
    text('website','wonder-pads.com',545,449,32,{y:1242,fromBrand:true,brandSlot:'website',align:'right'});
    return {elements,y};
  }
  do{
    let count=Math.min(12,data.rows.length-index),result;
    for(;count>=0;count--){
      const rows=data.rows.slice(index,index+count);
      for(const [size,gap] of [[40,50],[40,33],[40,20],[36,17],[32,14],[28,12]]){
        result=build(rows,size,gap,index+count===data.rows.length);
        if(result.y<=1190)break;
      }
      if(result.y<=1190||count<=1)break;
    }
    if(result.y>1190)throw Error('One point or paragraph is too long. Split the text first.');
    const page=resizeSlideToFit({...canvas,id:pages.length?uid():canvas.id,w:1080,h:1350,
      elements:result.elements,bg:{type:'color',value:layout.bg},mobileLayoutId:layout.id,closingLayoutId:null,occasionLayoutId:null},canvas);
    pages.push(page);
    index+=count;
  }while(index<data.rows.length);
  return pages;
}

function applySteps(dispatch,project,page,pages){
  if(pages.length>1&&!confirm('Keep the text readable by splitting this list across '+pages.length+' slides?'))return false;
  replaceSlides(dispatch,project,page,pages);
  return true;
}
function PointTools({el}){
  const {state,dispatch}=useStore();
  const page=activeCanvas(state);
  const groups=slideGroups(page).filter(g=>g[0].pointId);
  const index=groups.findIndex(g=>g[0].pointId===el.pointId);
  if(index<0||['heading','eyebrow','stepIntro','stepOutro'].some(k=>
    page.elements.filter(e=>e.stepPart&&(e.__role===k||e[k])).length>1))return null;
  const marker=groups[0].find(e=>e.__role==='number')?.text||'01';
  const style=marker==='•'?'dot':marker==='✓'?'tick':'number';
  function change(action){
    const get=predicate=>page.elements.find(e=>e.stepPart&&predicate(e))?.text;
    const rows=groups.map(g=>['sub','body'].map(role=>g.find(e=>e.__role===role)?.text||''));
    if(action==='add'){
      const value=prompt('New point');
      if(!value?.trim())return;
      rows.splice(index+1,0,['',value.trim()]);
    }else if(action==='remove')rows.splice(index,1);
    const data={rows,style:action==='style'?({number:'dot',dot:'tick',tick:'number'})[style]:style,
      offset:Math.max(0,(Number(marker)||1)-1),label:get(e=>e.__role==='eyebrow'),
      title:get(e=>e.__role==='heading'),intro:get(e=>e.stepIntro),outro:get(e=>e.stepOutro)};
    try{
      const pages=stepPages(page,[],data);
      const extra=page.elements.filter(e=>!e.pointId&&!e.stepPart);
      for(const [i,p] of pages.entries()){
        p.bg=page.bg;
        p.elements=p.elements.filter(e=>!slideFurniture(e)).map(e=>{
          const source=page.elements.find(x=>x.stepPart&&x.__role===e.__role&&!!x.pointId===!!e.pointId);
          return source?{...e,color:source.color,fill:source.fill}:e;
        });
        p.elements.push(...page.elements.filter(slideFurniture).map(e=>i?{...e,id:uid()}:e));
        if(!i)p.elements.push(...extra.filter(e=>!slideFurniture(e)));
      }
      applySteps(dispatch,activeProject(state),page,pages);
    }catch(error){alert(error.message);}
  }
  return <>
    <button className="mobile-ribbon-tool" onClick={()=>change('add')}>+ Point</button>
    <button className="mobile-ribbon-tool" disabled={groups.length===1} onClick={()=>change('remove')}>− Point</button>
    <button className="mobile-ribbon-tool" onClick={()=>change('style')}>Bullet style</button>
  </>;
}
function generatedSteps(page,slide,settings,brand){
  if(slide.kind!=='content'||slide.originalCanvas||slide.photo||slide.assets?.length||slide.footerLine||slide.blocks.some(b=>b.hidden))return page;
  const words=slide.blocks.map((b,y)=>({text:b.text,__role:b.role,y,x:0}));
  if(!stepCopy(words).explicit)return page;
  try{
    const pages=stepPages(page,words);
    // Draft previews keep their original one-to-one mapping with the slide outline.
    if(pages.length===1)return topicSlide(pages[0],kitTopics(brand).find(t=>t.id===settings.topicId),slide.kind);
  }catch{}
  return page;
}
const isStudioIPad=/iPad/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
Object.assign(window,{PointTools,SplitSlideDialog,canSplitPage,slideGroups,mergePages,replaceSlides,splitAtCaret,stepPages,stepCopy,applySteps,generatedSteps,isStudioIPad});
