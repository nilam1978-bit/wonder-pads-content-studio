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
  const main=page.getByRole('toolbar',{name:'Page tools',exact:true});
  const choose=async id=>{await page.evaluate(id=>window.appearanceDispatch({type:'set-selection',ids:id?[id]:[]}),id);await settle();};
  async function assertClosed(){await settle();assert.equal(await page.locator('.mobile-ribbon-context').count(),0);assert.equal(await page.locator('.mobile-ribbon-panel').count(),0);assert.equal(await page.locator('.mobile-ribbon-backdrop').count(),0);assert.equal(await page.locator('.compact-word-editor').count(),0);assert.equal(await main.getByRole('button',{name:'Text',exact:true}).getAttribute('aria-expanded'),'false');}
  for(const width of [320,390]){
    await page.setViewportSize({width,height:844});await choose(null);
    for(let i=0;i<3;i++){
      await main.getByRole('button',{name:'Text',exact:true}).tap();const panel=page.getByRole('region',{name:'Text controls',exact:true});await panel.waitFor();
      const panelBox=await panel.boundingBox();await panel.tap({position:{x:4,y:panelBox.height/2}});await settle();assert.equal(await panel.count(),1,'Inside panel padding is not an outside tap');
      await page.locator('.mobile-ribbon-backdrop').tap({position:{x:10,y:110}});await assertClosed();
    }
    for(const name of ['Text','Images','Elements','Style','BG']){
      await main.getByRole('button',{name,exact:true}).tap();assert.equal(await page.locator('.mobile-ribbon-context').count(),1);
      // Touch-only path: no preceding pointer event, as on some mobile interactions.
      await page.locator('[data-mobile-stage]').evaluate(stage=>{const touch=new Touch({identifier:1,target:stage,clientX:8,clientY:110});stage.dispatchEvent(new TouchEvent('touchstart',{bubbles:true,cancelable:true,touches:[touch],targetTouches:[touch]}));stage.dispatchEvent(new TouchEvent('touchend',{bubbles:true,cancelable:true,touches:[],changedTouches:[touch]}));});
      await assertClosed();
    }
    await main.getByRole('button',{name:'Text',exact:true}).tap();await page.locator('.mobile-ribbon-dock').dispatchEvent('pointerdown',{pointerType:'mouse'});await assertClosed();
    await page.locator('[data-el-id="qa-text"]').tap();
    const tools=page.getByRole('toolbar',{name:'Selected element tools',exact:true});await tools.waitFor();
    const labels=await tools.locator('.mobile-ribbon-items > button').evaluateAll(nodes=>nodes.slice(0,5).map(node=>node.getAttribute('aria-label')));
    assert.deepEqual(labels,['Text style','Scope: This slide','Edit words','Font: Arial','Duplicate element']);
    const first=await tools.getByRole('button',{name:'Text style',exact:true}).boundingBox();assert(first.x>=0&&first.x<16);
    await tools.getByRole('button',{name:'Text style',exact:true}).tap();await page.getByRole('region',{name:'Text style controls',exact:true}).waitFor();await page.locator('.mobile-ribbon-backdrop').tap({position:{x:10,y:100}});await assertClosed();
    await choose('qa-text');await tools.getByRole('button',{name:'Edit words',exact:true}).tap();const field=page.getByRole('textbox',{name:'Edit selected words',exact:true});await field.waitFor();assert.equal(await field.evaluate(node=>document.activeElement===node),false);
    const before=await page.evaluate(()=>window.appearanceState.past.length);await field.fill('Words are kept when I tap outside.');await page.locator('.mobile-ribbon-backdrop').tap({position:{x:10,y:100}});await assertClosed();
    assert.equal(await page.evaluate(()=>activeCanvas(window.appearanceState).elements[0].text),'Words are kept when I tap outside.');assert.equal(await page.evaluate(()=>window.appearanceState.past.length),before+1);
    await page.getByRole('button',{name:'Undo',exact:true}).tap();await choose('qa-text');
    const count=await page.evaluate(()=>activeCanvas(window.appearanceState).elements.length);await tools.getByRole('button',{name:'Duplicate element',exact:true}).tap();assert.equal(await page.evaluate(()=>activeCanvas(window.appearanceState).elements.length),count+1);await page.getByRole('button',{name:'Undo',exact:true}).tap();
    await choose('qa-text');await tools.locator('[data-ribbon-scroll]').evaluate(node=>node.scrollLeft=0);await page.screenshot({path:path.join(output,'text-ribbon-order-'+width+'.png')});
    // Mouse outside a selected element also clears the contextual ribbon.
    await page.locator('[data-mobile-stage]').dispatchEvent('pointerdown',{pointerType:'mouse'});await assertClosed();
  }
  assert.deepEqual(errors,[]);console.log('PASS: repeated outside taps, touch-only dismissal, empty dock and mouse dismissal, inside-panel taps, selected text order at 320/390px, passive Edit, preserved text/single Undo and Duplicate.');
 }catch(error){console.error(errors);await page.screenshot({path:path.join(output,'dismiss-failure.png')});throw error;}finally{await browser.close();await new Promise(resolve=>server.close(resolve));}
}
main().catch(error=>{console.error(error);process.exitCode=1;});
