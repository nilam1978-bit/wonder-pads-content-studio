// Set PLAYWRIGHT_MODULE, CONTENT_TEST_VENDOR_DIR and optionally CHROME_EXECUTABLE/CHROME_ARGS_JSON.
const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),assert=require('node:assert/strict');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright'),vendor=process.env.CONTENT_TEST_VENDOR_DIR;
if(!vendor)throw Error('Set CONTENT_TEST_VENDOR_DIR to React/ReactDOM/Babel UMD files.');
const root=path.resolve(__dirname,'..'),output=process.env.CONTENT_TEST_OUTPUT_DIR||'/tmp/wonder-pads-text-appearance';fs.mkdirSync(output,{recursive:true});
const server=http.createServer((req,res)=>{const name=decodeURIComponent(new URL(req.url,'http://localhost').pathname),file=name.startsWith('/__vendor/')?path.join(vendor,name.slice(10)):path.join(root,name==='/'?'index.html':name);if((!file.startsWith(root+path.sep)&&!file.startsWith(vendor+path.sep))||!fs.existsSync(file)){res.writeHead(404);res.end();return;}res.setHeader('Content-Type',/\.html$/.test(file)?'text/html':/\.(js|jsx)$/.test(file)?'application/javascript':/\.css$/.test(file)?'text/css':/\.png$/.test(file)?'image/png':/\.webp$/.test(file)?'image/webp':'application/octet-stream');let body=fs.readFileSync(file);if(file.endsWith('index.html'))body=body.toString().replace(/https:\/\/unpkg.com\/react@[^\"\s]+/,'/__vendor/react.development.js').replace(/https:\/\/unpkg.com\/react-dom@[^\"\s]+/,'/__vendor/react-dom.development.js').replace(/https:\/\/unpkg.com\/@babel\/standalone@[^\"\s]+/,'/__vendor/babel.min.js').replace(/ integrity=\"[^\"]*\"/g,'');res.end(body);});
async function main(){
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_EXECUTABLE||undefined,args:JSON.parse(process.env.CHROME_ARGS_JSON||'[]')});
 const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true}),errors=[];page.on('pageerror',error=>errors.push(error.message));page.setDefaultTimeout(15000);
 await page.route('https://**',async route=>{const url=route.request().url();const file=url.includes('unpkg.com/react-dom@')?'react-dom.development.js':url.includes('unpkg.com/react@')?'react.development.js':url.includes('unpkg.com/@babel/standalone@')?'babel.min.js':null;return file?route.fulfill({contentType:'application/javascript',body:fs.readFileSync(path.join(vendor,file))}):route.abort();});
 if(process.env.TEST_FONT_FILE)await page.route('**/__qa-font.ttf',route=>route.fulfill({contentType:'font/ttf',body:fs.readFileSync(process.env.TEST_FONT_FILE)}));
 try{
  await page.goto(`http://127.0.0.1:${server.address().port}/`);await page.getByRole('button',{name:'Brand Kit',exact:true}).waitFor({timeout:60000});
  await page.evaluate(()=>{
   document.getElementById('root').style.display='none';const root=document.createElement('div');root.id='appearance-qa-root';Object.assign(root.style,{position:'fixed',inset:'0'});document.body.appendChild(root);
   function Harness(){const [state,dispatch]=React.useReducer(reducer,null,()=>{const text=newElement('text',{id:'qa-text',text:'Soft pads, made with care.\nComfort for your everyday.',x:100,y:160,w:880,fontSize:76,fontFamily:'Arial',fontWeight:400,align:'center',color:'#361929'});text.h=textLayout(text).height;const canvas={id:'qa-page',w:1080,h:1350,name:'Quote',bg:{type:'color',value:'#F1CFEA'},elements:[text]};return {...initialState(),projects:[{id:'qa-project',name:'Appearance test',activeCanvasId:canvas.id,canvases:[canvas],createdAt:1,updatedAt:1}],activeProjectId:'qa-project',selection:[text.id]};});window.appearanceState=state;window.appearanceDispatch=dispatch;return React.createElement(StoreCtx.Provider,{value:{state,dispatch,retrySave(){}}},React.createElement(FinalProjectWorkspace,{isMobile:window.innerWidth<700}));}
   ReactDOM.createRoot(root).render(React.createElement(Harness));
  });
  const selected=()=>page.evaluate(()=>activeCanvas(window.appearanceState).elements[0]);
  await page.getByRole('button',{name:'Text effects',exact:true}).click();await page.getByRole('button',{name:'Shadow',exact:true}).click();assert.equal((await selected()).textEffect,'shadow');
  await page.getByRole('button',{name:'Highlight words',exact:true}).click();await page.getByRole('button',{name:'pads',exact:true}).click();await page.getByRole('button',{name:'Marker',exact:true}).click();assert.deepEqual((await selected()).highlightWords,['pads']);
  const highlightButton=name=>page.getByRole('button',{name,exact:true});
  await highlightButton('Highlight colour #78265F').click();
  await highlightButton('Soft').click();
  await highlightButton('Highlight colour #A8C3A0').click();
  assert.deepEqual((await selected()).keywordHighlightColors,[['pads','#78265F'],['soft','#A8C3A0']]);
  const liveMarks=page.locator('[data-el-id="qa-text"] svg rect');
  assert((await liveMarks.evaluateAll(nodes=>nodes.map(node=>node.getAttribute('fill')))).includes('#A8C3A0'));
  assert((await liveMarks.evaluateAll(nodes=>nodes.map(node=>node.getAttribute('fill')))).includes('#78265F'));
  await highlightButton('Remove highlight from “Soft”').click();
  assert.deepEqual((await selected()).highlightWords,['pads']);
  assert.deepEqual((await selected()).keywordHighlightColors,[['pads','#78265F']]);
  assert((await page.locator('[data-el-id="qa-text"] svg rect').count())>0);await page.screenshot({path:path.join(output,'mobile-highlight.png')});
  const original=await selected();await page.getByRole('button',{name:'Text style',exact:true}).click();await page.getByRole('button',{name:'Cream box',exact:true}).click();assert.equal((await selected()).textEffect,'box');await page.screenshot({path:path.join(output,'mobile-looks.png')});assert.equal((await selected()).text,original.text);assert.equal((await selected()).x,original.x);
  await page.getByRole('button',{name:'Undo',exact:true}).click();assert.equal((await selected()).textEffect,'shadow');await page.getByRole('button',{name:'Redo',exact:true}).click();assert.equal((await selected()).textEffect,'box');await page.evaluate(()=>window.appearanceDispatch({type:'set-selection',ids:['qa-text']}));
  await page.getByRole('button',{name:'Edit words',exact:true}).click();const textarea=page.getByRole('textbox',{name:'Edit selected words',exact:true});assert.equal(await textarea.getAttribute('rows'),'3');await textarea.fill('Soft pads, made with care.\nYour own words stay editable.');await page.getByRole('button',{name:'Done',exact:true}).click();assert((await selected()).text.includes('stay editable'));assert.equal((await selected()).textEffect,'box');
  // SVG must retain spaces at highlight boundaries, including standalone spaces between selected words.
  const spacingChecks=await page.evaluate(()=>{
   const reports=[];
   for(const italic of [false,true])for(const align of ['left','center','right'])for(const letterSpacing of [0,2])for(const style of ['color','underline','marker','pill']){
    const el=newElement('text',{text:'What began as a\nnecessity became\nsomething I love.',fontFamily:'Georgia',fontSize:64,italic,align,letterSpacing,w:900,highlightWords:['began','necessity','something','love'],keywordHighlightStyle:style});
    const plan=textAppearancePlan(el),svg=document.createElementNS('http://www.w3.org/2000/svg','svg');svg.setAttribute('width','900');svg.setAttribute('height',String(plan.height));svg.innerHTML=textAppearanceSVG(el);document.body.appendChild(svg);
    const runs=plan.lines.flatMap(line=>line.runs),nodes=[...svg.querySelectorAll('text')];
    reports.push(...nodes.map((node,i)=>({text:runs[i].text,expected:runs[i].text.length,actual:node.getNumberOfChars(),italic,align,letterSpacing,style})));
    svg.remove();
   }
   return reports;
  });
  assert(spacingChecks.every(run=>run.actual===run.expected),'Highlight boundary spaces were collapsed: '+JSON.stringify(spacingChecks.filter(run=>run.actual!==run.expected).slice(0,5)));
  const beforeSoftPreview=await selected();
  const softEffects=await page.evaluate(()=>{
   return ['shadow','lift','glow','neon'].map(effect=>{
    const el=newElement('text',{text:'I',fontFamily:'Georgia',fontSize:160,w:240,textEffect:effect,textEffectColor:'#361929'}),plan=textAppearancePlan(el),bitmap=textEffectBitmap(el,plan);
    const ctx=bitmap.canvas.getContext('2d'),row=Math.round(-bitmap.y+plan.lines[0].y-plan.fs*.4),data=ctx.getImageData(0,row,bitmap.canvas.width,1).data;
    const alpha=Array.from({length:bitmap.canvas.width},(_,x)=>data[x*4+3]);
    return {effect,peak:Math.max(...alpha),coverage:alpha.filter(value=>value>0).length,jump:Math.max(...alpha.slice(1).map((value,i)=>Math.abs(value-alpha[i]))),copies:textEffectLayers(plan).length,passes:plan.passes.length};
   });
  });
  for(const effect of softEffects){assert(effect.peak>0&&effect.coverage>20,'Missing blur: '+JSON.stringify(effect));assert(effect.jump<15,'Ghosted/discontinuous halo: '+JSON.stringify(effect));assert.equal(effect.copies,effect.passes);}
  // Review the reported large-text case in the actual mobile canvas.
  for(const effect of ['glow','neon']){
   await page.evaluate(effect=>window.appearanceDispatch({type:'update-element',id:'qa-text',patch:{text:'You see flowers\nI see potential pads',fontFamily:'Georgia',fontSize:100,textEffect:effect,textEffectColor:'#361929',highlightWords:[],keywordHighlightStyle:'none'}}),effect);
   await page.screenshot({path:path.join(output,'mobile-'+effect+'.png')});
  }
  await page.evaluate(patch=>window.appearanceDispatch({type:'update-element',id:'qa-text',patch}),beforeSoftPreview);
  const matrix=await page.evaluate(async()=>{
   const reports=[];for(const [effect]of TEXT_EFFECT_OPTIONS)for(const style of ['none','color','underline','marker','pill']){
    const el=newElement('text',{id:'render-'+effect+'-'+style,text:'Soft pads, soft cotton\nMade with care',fontFamily:'Arial',fontWeight:600,fontSize:36,lineHeight:1.25,letterSpacing:1,x:35,y:90,w:350,align:'center',textEffect:effect,textEffectColor:effect==='box'||effect==='pill'?'#78265F':'#963D80',color:effect==='box'||effect==='pill'?'#FFF8EE':'#361929',textOutlineThickness:effect==='outline'?.5:effect==='hollow'?12:undefined,highlightWords:['soft','care'],keywordHighlightStyle:style,keywordHighlightColor:'#E8B8DC',opacity:.7,rot:7});
    const design={w:430,h:420,bg:{type:'color',value:'#F1CFEA'},elements:[el]};const native=await rasterizeDesign(design),svg=await rasterizeSVG(canvasToSVG(design),design.w,design.h,'image/png',1,1);
    const pixels=async blob=>{const bitmap=await createImageBitmap(blob),c=document.createElement('canvas');c.width=design.w;c.height=design.h;const ctx=c.getContext('2d');ctx.drawImage(bitmap,0,0);bitmap.close();return ctx.getImageData(0,0,c.width,c.height).data;};
    const a=await pixels(native),b=await pixels(svg);let diff=0;for(let i=0;i<a.length;i++)if(i%4!==3)diff+=Math.abs(a[i]-b[i]);reports.push({effect,style,mean:diff/(design.w*design.h*3)});
   }
   const canvas=activeCanvas(window.appearanceState),jpeg=await rasterizeDesign(canvas,'image/jpeg'),thumb=await rasterizeDesign(canvas,'image/jpeg',.4,.72);const image=await createImageBitmap(thumb);
   return {reports,jpegType:jpeg.type,jpegBytes:jpeg.size,thumb:[image.width,image.height],persisted:JSON.parse(JSON.stringify(window.appearanceState)).projects[0].canvases[0].elements[0]};
  });
  fs.writeFileSync(path.join(output,'render-comparison.json'),JSON.stringify(matrix,null,2));assert.equal(matrix.jpegType,'image/jpeg');assert(matrix.jpegBytes>1000);assert.deepEqual(matrix.thumb,[432,540]);assert.equal(matrix.persisted.textEffect,'box');
  const worst=Math.max(...matrix.reports.map(report=>report.mean));assert(worst<2,'Preview/download pixel disagreement: '+worst+' '+JSON.stringify(matrix.reports.filter(r=>r.mean>=2)));
  await page.setViewportSize({width:1280,height:900});await page.evaluate(()=>window.appearanceDispatch({type:'set-selection',ids:['qa-text']}));await page.getByRole('tab',{name:'Highlight',exact:true}).click();await page.getByRole('button',{name:'Clear highlights',exact:true}).click();assert.equal((await selected()).highlightWords.length,0);await page.getByRole('tab',{name:'Effects',exact:true}).click();await page.getByRole('button',{name:'Hollow',exact:true}).click();assert.equal((await selected()).textEffect,'hollow');const thickness=page.getByRole('slider',{name:'Outline thickness',exact:true});const pastBefore=await page.evaluate(()=>window.appearanceState.past.length);await thickness.evaluate(node=>{const setter=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set;for(const value of ['3','5']){setter.call(node,value);node.dispatchEvent(new Event('input',{bubbles:true}));}node.dispatchEvent(new Event('change',{bubbles:true}));});assert.equal((await selected()).textOutlineThickness,5);assert.equal(await page.evaluate(()=>window.appearanceState.past.length),pastBefore+1);await page.getByRole('button',{name:'Effect colour #78265F',exact:true}).click();await page.locator('[data-el-id="qa-text"]').dblclick();const inline=page.locator('[data-text-content-id="qa-text"][contenteditable=true]');await inline.fill('Soft pads, still editable on desktop.');await inline.evaluate(node=>node.blur());assert.equal((await selected()).text,'Soft pads, still editable on desktop.');assert.equal((await selected()).textEffect,'hollow');await page.screenshot({path:path.join(output,'desktop-effects.png')});
  if(process.env.TEST_FONT_FILE){
   await page.evaluate(async()=>{const face=new FontFace('Appearance QA Font','url(/__qa-font.ttf)');document.fonts.add(face);window.appearanceDispatch({type:'update-element',id:'qa-text',patch:{fontFamily:'Appearance QA Font'}});await face.load();await document.fonts.ready;});
   await page.waitForFunction(()=>{const el=activeCanvas(window.appearanceState).elements[0],node=document.querySelector('[data-el-id="qa-text"] svg text');return node&&Math.abs(Number(node.getAttribute('x'))-textAppearancePlan(el).lines[0].runs[0].x)<.001;});
  }
  const printHtml=await page.evaluate(()=>{const previous=window.open;let html='';window.open=()=>({document:{write:value=>{html=value;},close(){}}});try{openPrintWindow([activeCanvas(window.appearanceState)],'Quote');}finally{window.open=previous;}return html;});assert(printHtml.includes('fonts.googleapis.com'));assert(printHtml.includes('document.fonts.ready'));assert(printHtml.includes('stroke-width'));assert.deepEqual(errors,[]);console.log('PASS: real Chromium mobile/desktop controls, compact editing, Undo/Redo and persistence; 50 preview/download pixel comparisons (worst mean '+worst.toFixed(3)+'); PNG/JPEG/thumbnail sizes; no page errors.');
 }finally{await browser.close();await new Promise(resolve=>server.close(resolve));}
}
main().catch(error=>{console.error(error);server.close();process.exitCode=1;});
