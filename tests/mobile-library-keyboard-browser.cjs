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
  const snapshot=()=>page.evaluate(()=>window.appearanceState);
  const choose=async id=>{await page.evaluate(id=>window.appearanceDispatch({type:'set-selection',ids:id?[id]:[]}),id);await settle();};
  const main=page.getByRole('toolbar',{name:'Page tools',exact:true});
  const keyboard=async(height,top=0,scale=1)=>{await page.evaluate(({height,top,scale})=>{for(const [key,value]of Object.entries({height,offsetTop:top,scale}))Object.defineProperty(visualViewport,key,{configurable:true,get:()=>value});visualViewport.dispatchEvent(new Event('resize'));},{height,top,scale});await settle();};
  const reset=async()=>{await page.evaluate(()=>{document.activeElement?.blur();for(const key of ['height','offsetTop','scale'])delete visualViewport[key];visualViewport.dispatchEvent(new Event('resize'));});await settle();};
  async function checkSearch(dialogName,fieldName,query,resultsSelector){
    const dialog=page.getByRole('dialog',{name:dialogName,exact:true}),field=dialog.getByRole('searchbox',{name:fieldName,exact:true});
    await field.fill(query);
    for(const [height,top,scale] of [[400,0,1],[360,100,1],[400,120,1.2]]){
      await keyboard(height,top,scale);
      await page.waitForFunction(()=>document.querySelector('dialog[open]')?.dataset.keyboardOpen==='true');
      const d=await dialog.boundingBox(),f=await field.boundingBox(),body=await dialog.locator('.mobile-library-drawer-body').boundingBox();
      assert(d.y>=top+7&&d.y+d.height<=top+height-7,'Library fits above keyboard: '+dialogName);
      assert(f.y>=body.y&&f.y+f.height<=body.y+body.height,'Search stays fully visible: '+dialogName);
      assert.equal(await field.evaluate(node=>getComputedStyle(node).fontSize),'16px');
      const results=dialog.locator(resultsSelector);assert((await results.boundingBox()).height>=(dialogName==='Font library'?32:60),'Results keep useful space: '+dialogName);
      const before=await field.boundingBox();await results.evaluate(node=>node.scrollTop=node.scrollHeight);assert.deepEqual(await field.boundingBox(),before,'Results scroll independently of search');
      const close=await dialog.getByRole('button',{name:'Collapse '+dialogName,exact:true}).boundingBox();assert(close.y>=top&&close.y+close.height<=top+height);
      assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
    }
    await page.screenshot({path:path.join(output,dialogName.replaceAll(' ','-')+'-keyboard.png')});
    await field.fill('zzzz-no-matching-library-entry');
    await dialog.getByText(/No matching fonts|No illustrations found|No matching icons/).waitFor();
    await field.fill('');assert((await dialog.locator(resultsSelector).getByRole('button').count())>0,'Clearing search restores choices');
    await reset();await dialog.getByRole('button',{name:'Collapse '+dialogName,exact:true}).click();
  }
  for(const width of [320,390]){
    await page.setViewportSize({width,height:844});await choose(null);
    await main.getByRole('button',{name:'Elements',exact:true}).click();await page.getByRole('button',{name:'Illustrations',exact:true}).click();await page.getByRole('button',{name:'Expand Illustrations library',exact:true}).click();
    await checkSearch('Illustrations library','Search illustrations','flower','.mobile-search-results');
    await choose('qa-text');await page.getByRole('button',{name:/^Font: /}).click();await page.getByRole('button',{name:'Expand Font library',exact:true}).click();
    await checkSearch('Font library','Search fonts','Lora','.mobile-font-library-grid');
  }
  await page.evaluate(()=>{const canvas=activeCanvas(window.appearanceState),sticker=FLORAL_STICKERS[0];window.appearanceDispatch({type:'update-canvas',id:canvas.id,patch:{elements:[...canvas.elements,newElement('icon',{id:'qa-icon',name:'heart',x:100,y:100,w:100,h:100}),newElement('image',{id:'qa-art',src:sticker.src,stickerId:sticker.id,x:100,y:100,w:100,h:100})]}});});
  for(const [id,tool,dialog,field,query]of [['qa-icon','Change icon','Change icon library','Search icons','pad'],['qa-art','Replace artwork','Replace artwork library','Search illustrations','flower']]){
    await choose(id);await page.getByRole('button',{name:tool,exact:true}).click();await page.getByRole('button',{name:'Expand '+dialog,exact:true}).click();await checkSearch(dialog,field,query,'.mobile-search-results');
  }
  await main.getByRole('button',{name:'Text',exact:true}).click();assert.equal(await page.getByRole('button',{name:'Text style',exact:true}).count(),0,'Text insertion no longer has Text style');
  for(const name of ['Heading','Subheading','Body text'])await page.getByRole('button',{name,exact:true}).waitFor();
  // Style scope: only the selected text by default; matching roles for All slides.
  await page.evaluate(()=>{const p=activeProject(window.appearanceState),canvases=p.canvases.map((canvas,i)=>({...canvas,elements:[...canvas.elements,newElement('text',{id:'title-'+i,text:'Heading '+i,__role:'heading',fontFamily:'Arial',x:40,y:30,w:600,fontSize:40}),newElement('text',{id:'locked-'+i,text:'Locked words',locked:true,__role:'body',x:50,y:500,w:300}),newElement('text',{id:'brand-'+i,text:'@ecoclothpad',fromBrand:true,role:'handle',x:50,y:700,w:300})]}));window.appearanceDispatch({type:'update-project',id:p.id,patch:{canvases}});});
  const styles=()=>page.getByRole('region',{name:'Text style controls',exact:true});
  const tools=page.getByRole('toolbar',{name:'Selected element tools',exact:true});
  await choose('qa-text');const initial=(await snapshot()).projects[0];
  const scope=tools.getByRole('button',{name:'Scope: This slide',exact:true});await scope.waitFor();
  const styleButton=tools.getByRole('button',{name:'Text style',exact:true}),sb=await styleButton.boundingBox(),sc=await scope.boundingBox();assert(sc.x>=sb.x+sb.width&&sc.x-(sb.x+sb.width)<12,'Scope sits immediately beside Text style');
  await page.setViewportSize({width:320,height:844});await settle();
  const narrowScope=await scope.boundingBox(),pinned=await tools.getByRole('group',{name:'Selected element actions',exact:true}).boundingBox();
  assert(narrowScope.x>=0&&narrowScope.x+narrowScope.width<=pinned.x,'Text style scope is reachable without scrolling at 320px');
  await page.setViewportSize({width:390,height:844});await settle();
  await styleButton.click();let past=(await snapshot()).past.length;await styles().getByRole('button',{name:'Cream box',exact:true}).click();let changed=(await snapshot()).projects[0];assert.equal(changed.canvases[0].elements[0].textEffect,'box');assert.deepEqual(changed.canvases.slice(1),initial.canvases.slice(1));assert.equal((await snapshot()).past.length,past+1);
  await page.getByRole('button',{name:'Undo',exact:true}).click();await choose('qa-text');await tools.getByRole('button',{name:'Scope: This slide',exact:true}).click();await styleButton.click();past=(await snapshot()).past.length;
  await styles().getByRole('button',{name:'Plum box',exact:true}).click();changed=(await snapshot()).projects[0];
  for(let i=0;i<changed.canvases.length;i++)for(const el of changed.canvases[i].elements){const old=initial.canvases[i].elements.find(item=>item.id===el.id);assert.equal(el.text,old.text);for(const key of ['x','y','w','fontSize','rot'])assert.equal(el[key],old[key]);if(el.type==='text'&&!el.locked&&!el.fromBrand&&slideBodyId(el.id))assert.equal(el.textEffect,'box');else assert.deepEqual(el,old);}
  function slideBodyId(id){return ['qa-text','target-text'].includes(id);}
  assert.equal((await snapshot()).past.length,past+1);await page.getByRole('button',{name:'Undo',exact:true}).click();assert.deepEqual((await snapshot()).projects[0],initial);await page.getByRole('button',{name:'Redo',exact:true}).click();assert.equal((await snapshot()).projects[0].canvases[1].elements[0].textEffect,'box');
  await choose('title-0');await tools.getByRole('button',{name:'Scope: This slide',exact:true}).waitFor();await tools.getByRole('button',{name:'Scope: This slide',exact:true}).click();await styleButton.click();await styles().getByRole('button',{name:'Cream box',exact:true}).click();changed=(await snapshot()).projects[0];assert(changed.canvases.every(canvas=>canvas.elements.find(el=>el.id.startsWith('title-')).textEffect==='box'));assert.equal(changed.canvases[1].elements[0].color,'#FFFFFF');
  await page.screenshot({path:path.join(output,'selected-text-style-scope.png')});
  await main.getByRole('button',{name:'Brand',exact:true}).click();await page.getByRole('region',{name:'Typography',exact:true}).waitFor();await page.getByRole('combobox',{name:'Heading font',exact:true}).waitFor();
  await reset();await page.evaluate(()=>{
    const host=document.getElementById('appearance-qa-root');host.style.display='none';
    const root=document.createElement('div');Object.assign(root.style,{position:'fixed',inset:'0'});document.body.append(root);
    ReactDOM.createRoot(root).render(React.createElement(StoreCtx.Provider,{value:{state:window.appearanceState,dispatch:window.appearanceDispatch}},React.createElement(HistoryScreen)));
  });
  const historySearch=page.getByPlaceholder('Search caption, title, hashtag…');await historySearch.waitFor();assert.equal(await historySearch.evaluate(node=>getComputedStyle(node).fontSize),'16px');
  assert.deepEqual(errors,[]);console.log('PASS: keyboard-safe search/scroll/close at 320/390px with viewport offsets and zoom; font/icon/artwork pickers; nearby selected-text scope, role matching, locked/brand protection, preserved words/geometry, single-step Undo/Redo, insertion and Brand Typography.');
 }catch(error){console.error(errors);await page.screenshot({path:path.join(output,'keyboard-style-failure.png')});throw error;}finally{await browser.close();await new Promise(resolve=>server.close(resolve));}
}
main().catch(error=>{console.error(error);process.exitCode=1;});
