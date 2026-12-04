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
   document.getElementById('root').style.display='none';const root=document.createElement('div');root.id='appearance-qa-root';Object.assign(root.style,{position:'fixed',left:'0',right:'0',top:'var(--studio-viewport-top,0px)',height:'var(--studio-viewport-height,100dvh)'});document.body.appendChild(root);
   function Harness(){const [state,dispatch]=React.useReducer(reducer,null,()=>{const text=newElement('text',{id:'qa-text',text:'Soft pads, made with care.\nComfort for your everyday.',x:100,y:160,w:880,fontSize:76,fontFamily:'Arial',fontWeight:400,align:'center',color:'#361929'});text.h=textLayout(text).height;const canvas={id:'qa-page',w:1080,h:1350,name:'Quote',bg:{type:'color',value:'#F1CFEA'},elements:[text]};return {...initialState(),projects:[{id:'qa-project',name:'Appearance test',activeCanvasId:canvas.id,canvases:[canvas],createdAt:1,updatedAt:1}],activeProjectId:'qa-project',selection:[text.id]};});window.appearanceState=state;window.appearanceDispatch=dispatch;return React.createElement(StoreCtx.Provider,{value:{state,dispatch,retrySave(){}}},React.createElement(FinalProjectWorkspace,{isMobile:window.innerWidth<700}),React.createElement(FramePhotoPicker));}
   ReactDOM.createRoot(root).render(React.createElement(Harness));
  });
  await page.evaluate(()=>{
   const source=activeCanvas(window.appearanceState),target={...JSON.parse(JSON.stringify(source)),id:'target',bg:{type:'color',value:'#ffffff'},elements:[{...source.elements[0],id:'target-text',text:'Keep my words',fontFamily:'Georgia',color:'#123456'}]},other={...JSON.parse(JSON.stringify(target)),id:'other'};
   window.appearanceDispatch({type:'update-project',id:'qa-project',patch:{canvases:[source,target,other]}});
   window.appearanceDispatch({type:'set-selection',ids:[]});
  });

  const settle=()=>page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
  const state=()=>page.evaluate(()=>window.appearanceState);
  const choose=async id=>{await page.evaluate(id=>window.appearanceDispatch({type:'set-selection',ids:id?[id]:[]}),id);await settle();};
  const element=async id=>(await state()).projects[0].canvases[0].elements.find(el=>el.id===id);
  const cdp=await page.context().newCDPSession(page);
  async function drag(point,dx,dy){
    await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:point.x,y:point.y}]});
    for(let i=1;i<=5;i++){await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:point.x+dx*i/5,y:point.y+dy*i/5}]});await settle();}
    await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await settle();
  }
  async function dragCenter(id,dx,dy){const b=await page.locator('[data-el-id="'+id+'"]').boundingBox();await drag({x:b.x+b.width/2,y:b.y+b.height/2},dx,dy);}
  await page.evaluate(()=>{const canvas=activeCanvas(window.appearanceState),small=newElement('text',{id:'small-body',text:'Q & A series',fontFamily:'Georgia',fontSize:36,lineHeight:1.2,align:'center',x:80,y:0,w:920,textStyle:'body',__role:'body'});small.h=textLayout(small).height;window.appearanceDispatch({type:'update-canvas',id:canvas.id,patch:{elements:[...canvas.elements,small]}});});
  for(const width of [320,390]){
    await page.setViewportSize({width,height:844});await choose('small-body');
    const before=await element('small-body'),past=(await state()).past.length;
    await dragCenter('small-body',25,50);let after=await element('small-body');
    assert(Math.abs(after.y-before.y)>20,'Already-selected small body text must drag through its expanded grab area');assert.equal((await state()).selection[0],'small-body');assert.equal(after.text,before.text);assert.equal(after.fontSize,before.fontSize);assert.equal((await state()).past.length,past+1);
    await page.getByRole('button',{name:'Undo',exact:true}).click();assert.deepEqual(await element('small-body'),before);
    await choose('small-body');const move=await page.getByRole('button',{name:'Drag to move',exact:true}).boundingBox();await drag({x:move.x+move.width/2,y:move.y+move.height/2},35,35);after=await element('small-body');assert(Math.abs(after.x-before.x)>20&&Math.abs(after.y-before.y)>20,'Move handle must drag the same small text');assert.equal((await state()).selection[0],'small-body');await page.getByRole('button',{name:'Undo',exact:true}).click();
    await choose('small-body');const resize=await page.getByRole('button',{name:'Resize w',exact:true}).boundingBox();await drag({x:resize.x+resize.width/2,y:resize.y+resize.height/2},-12,0);assert((await element('small-body')).w>before.w,'Resize control remains interactive');assert.equal((await element('small-body')).fontSize,before.fontSize);await page.getByRole('button',{name:'Undo',exact:true}).click();
    await choose('qa-text');const large=await element('qa-text');await dragCenter('qa-text',0,35);assert(Math.abs((await element('qa-text')).y-large.y)>20,'Large text still drags');await page.getByRole('button',{name:'Undo',exact:true}).click();
  }
  const initial=(await state()).projects[0].canvases[0],past=(await state()).past.length;
  await page.getByRole('toolbar',{name:'Page tools',exact:true}).getByRole('button',{name:'Text',exact:true}).click();await page.getByRole('button',{name:'Eyebrow',exact:true}).click();
  let eyebrow=(await state()).projects[0].canvases[0].elements.at(-1);
  assert.equal(eyebrow.textStyle,'eyebrow');assert.equal(eyebrow.__role,'eyebrow');assert.equal(eyebrow.locked,false);assert.equal(eyebrow.x,86);assert.equal(eyebrow.y,81);assert.equal(eyebrow.w,1080*.62);assert.equal(eyebrow.align,'left');assert.equal((await state()).past.length,past+1);
  assert.deepEqual((await state()).projects[0].canvases[0].elements.slice(0,-1),initial.elements,'Inserting eyebrow does not move existing content');
  const presets=await page.evaluate(()=>[[1080,1080],[1080,1920],[720,900]].map(([w,h])=>{const canvas={w,h,elements:[],bg:{type:'color',value:'#78265F'}},el=newEyebrowText(canvas);return {w,h,x:el.x,y:el.y,width:el.w,font:el.fontSize,locked:el.locked,role:slideFontRole(el,canvas),color:el.color};}));
  for(const p of presets){assert.equal(p.y,p.h*.06);assert.equal(p.width,p.w*.62);assert(Math.abs(p.x-86*Math.min(p.w,p.h)/1080)<1e-8);assert(Math.abs(p.font-28*Math.min(p.w,p.h)/1080)<1e-8);assert.equal(p.role,'eyebrow');assert.equal(p.locked,false);assert.equal(p.color,'#FFFFFF');}
  await page.getByRole('button',{name:'Edit words',exact:true}).click();await page.getByRole('textbox',{name:'Edit selected words',exact:true}).fill('Q & A series');await page.getByRole('button',{name:'Done',exact:true}).click();
  const beforeMove=await element(eyebrow.id);await dragCenter(eyebrow.id,0,40);assert(Math.abs((await element(eyebrow.id)).y-beforeMove.y)>20,'Eyebrow remains movable after insertion');await page.getByRole('button',{name:'Undo',exact:true}).click();
  await choose(eyebrow.id);await page.screenshot({path:path.join(output,'eyebrow-at-default-position.png')});
  // Eyebrows form their own styling role and are not treated as body text.
  await page.evaluate(()=>{const source=activeCanvas(window.appearanceState),project=activeProject(window.appearanceState),target=project.canvases[1],eyebrow=newEyebrowText(target);window.appearanceDispatch({type:'update-canvas',id:target.id,patch:{elements:[...target.elements,eyebrow]}});window.appearanceDispatch({type:'apply-selected-text-style',projectId:project.id,canvasId:source.id,elementId:source.elements.at(-1).id,allSlides:true,patch:{color:'#654321'}});});
  assert.equal((await state()).projects[0].canvases[1].elements.at(-1).color,'#654321');assert.equal((await state()).projects[0].canvases[1].elements[0].color,'#123456');
  assert.deepEqual(errors,[]);console.log('PASS: native touch drag on selected small body text, move handle and side resize at 320/390px, large text, one-step Undo, independent eyebrow insertion/top placement across ratios, editing/moving and separate style role.');
 }catch(error){console.error(errors);await page.screenshot({path:path.join(output,'eyebrow-drag-failure.png')});throw error;}finally{await browser.close();await new Promise(resolve=>server.close(resolve));}
}
main().catch(error=>{console.error(error);process.exitCode=1;});
