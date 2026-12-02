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
  await page.evaluate(()=>{
   const source=activeCanvas(window.appearanceState),target={...JSON.parse(JSON.stringify(source)),id:'target',bg:{type:'color',value:'#ffffff'},elements:[{...source.elements[0],id:'target-text',text:'Keep my words',fontFamily:'Georgia',color:'#123456'}]},other={...JSON.parse(JSON.stringify(target)),id:'other'};
   window.appearanceDispatch({type:'update-project',id:'qa-project',patch:{canvases:[source,target,other]}});
   window.appearanceDispatch({type:'set-selection',ids:[]});
  });
  await page.waitForFunction(()=>activeProject(window.appearanceState).canvases.length===3);
  const before=await page.evaluate(()=>JSON.parse(JSON.stringify(activeProject(window.appearanceState))));
  await page.getByRole('button',{name:/^View all slides/}).click();await page.getByRole('button',{name:'Actions for slide 1',exact:true}).click();await page.getByRole('button',{name:'Copy style',exact:true}).click();
  const dialog=page.getByRole('dialog',{name:'Copy slide style',exact:true});await dialog.waitFor();assert.equal(await dialog.getByRole('button',{name:'Apply style',exact:true}).isEnabled(),false);
  await dialog.getByRole('checkbox',{name:'Apply to slide 2',exact:true}).check();
  await page.screenshot({path:path.join(output,'mobile-copy-style.png')});
  const past=await page.evaluate(()=>window.appearanceState.past.length);await dialog.getByRole('button',{name:'Apply style · 1',exact:true}).click();await dialog.waitFor({state:'hidden'});
  const after=await page.evaluate(()=>activeProject(window.appearanceState));assert.equal(after.canvases[1].elements[0].text,'Keep my words');assert.equal(after.canvases[1].elements[0].fontFamily,'Arial');assert.equal(after.canvases[1].bg.value,'#F1CFEA');assert.deepEqual(after.canvases[2],before.canvases[2]);assert.equal(await page.evaluate(()=>window.appearanceState.past.length),past+1);
  await page.getByRole('button',{name:'Undo',exact:true}).click();assert.deepEqual((await page.evaluate(()=>activeProject(window.appearanceState))).canvases,before.canvases);
  await page.setViewportSize({width:1280,height:900});await page.evaluate(()=>window.appearanceDispatch({type:'set-selection',ids:[]}));
  await page.getByRole('button',{name:'File',exact:true}).click();await page.getByText('Copy slide style',{exact:true}).click();await dialog.waitFor();await dialog.getByRole('button',{name:'All other slides',exact:true}).click();assert.equal(await dialog.getByRole('checkbox',{checked:true}).count(),4);await dialog.getByRole('button',{name:'Cancel',exact:true}).click();assert.deepEqual((await page.evaluate(()=>activeProject(window.appearanceState))).canvases,before.canvases);
  assert.deepEqual(errors,[]);console.log('PASS: mobile slide actions, thumbnail picker, selected target only, preserved words, one-step Undo, desktop File entry, all-other selection and Cancel.');
 }finally{await browser.close();await new Promise(resolve=>server.close(resolve));}
}
main().catch(error=>{console.error(error);server.close();process.exitCode=1;});
