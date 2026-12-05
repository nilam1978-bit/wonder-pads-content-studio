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
    document.getElementById('root').style.display='none';const host=document.createElement('div');Object.assign(host.style,{position:'fixed',inset:'0'});document.body.append(host);
    function Harness(){const [state,dispatch]=React.useReducer(reducer,null,()=>{
      const text=(id,role,font='Georgia',extra={})=>newElement('text',{id,text:'Keep '+id,__role:role,fontFamily:font,x:80,y:200,w:800,fontSize:46,color:'#78265F',...extra});
      const a={id:'a',w:1080,h:1350,bg:{type:'color',value:'#fff'},elements:[text('source','body','Arial'),text('same-body','body','Georgia',{y:400}),text('heading-a','heading')]};
      const b={...a,id:'b',elements:[text('body-b','body','Georgia',{fontWeight:700,italic:true}),text('heading-b','heading'),text('eyebrow-b','eyebrow','Georgia',{textStyle:'eyebrow'}),text('locked','body','Georgia',{locked:true}),text('hidden','body','Georgia',{hidden:true}),text('brand','body','Georgia',{fromBrand:true,role:'handle'})]};
      return {...initialState(),projects:[{id:'p',name:'Font test',activeCanvasId:'a',canvases:[a,b]}],activeProjectId:'p',selection:['source']};
    });window.fontState=state;window.fontDispatch=dispatch;return React.createElement(StoreCtx.Provider,{value:{state,dispatch,retrySave(){}}},React.createElement(FinalProjectWorkspace,{isMobile:true}));}
    ReactDOM.createRoot(host).render(React.createElement(Harness));
  });
  const snapshot=()=>page.evaluate(()=>window.fontState),choose=()=>page.evaluate(()=>window.fontDispatch({type:'set-selection',ids:['source']}));
  const tools=page.getByRole('toolbar',{name:'Selected element tools',exact:true}),panel=()=>page.getByRole('region',{name:'Text style controls',exact:true});
  await tools.getByRole('button',{name:'Text style',exact:true}).click();
  let before=await snapshot();await panel().getByRole('button',{name:'Apply current font',exact:true}).click();
  await panel().getByText('Font applied to selected text.',{exact:true}).waitFor();assert.deepEqual((await snapshot()).projects,before.projects,'This slide affects only the already-selected source');assert.equal((await snapshot()).past.length,before.past.length,'No-op does not create history');
  await tools.getByRole('button',{name:'Scope: This slide',exact:true}).click();
  await panel().getByRole('button',{name:'Apply current font',exact:true}).click();await panel().getByText('Font applied to matching body text on all slides.',{exact:true}).waitFor();
  let after=await snapshot();assert.equal(after.past.length,before.past.length+1);
  const keep=el=>Object.fromEntries(Object.entries(el).filter(([key])=>!['fontFamily','fontWeight','h','brandFontBase'].includes(key)));
  for(let i=0;i<2;i++)for(let j=0;j<after.projects[0].canvases[i].elements.length;j++){
    const a=after.projects[0].canvases[i].elements[j],b=before.projects[0].canvases[i].elements[j];
    if(['source','same-body','body-b'].includes(a.id)){assert.equal(a.fontFamily,'Arial');assert.deepEqual(keep(a),keep(b));assert.equal(a.fontWeight,b.fontWeight);}else assert.deepEqual(a,b);
  }
  await page.setViewportSize({width:320,height:844});assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);const button=await panel().getByRole('button',{name:'Apply current font',exact:true}).boundingBox();assert(button.x>=0&&button.x+button.width<=320);
  await page.getByRole('button',{name:'Undo',exact:true}).click();assert.deepEqual((await snapshot()).projects,before.projects);await page.getByRole('button',{name:'Redo',exact:true}).click();assert.equal((await snapshot()).projects[0].canvases[1].elements[0].fontFamily,'Arial');
  // Closing the panel during font loading cancels the pending action.
  await page.getByRole('button',{name:'Undo',exact:true}).click();await choose();if(!await panel().count())await tools.getByRole('button',{name:'Text style',exact:true}).click();
  await page.evaluate(()=>{window.originalFontChange=fontChangePatch;const pending=new Promise(resolve=>window.releaseFont=resolve);fontChangePatch=()=>pending;});
  await panel().getByRole('button',{name:'Apply current font',exact:true}).click();await panel().getByRole('button',{name:'Done',exact:true}).click();await page.evaluate(()=>{window.releaseFont({});fontChangePatch=window.originalFontChange;});
  assert.deepEqual((await snapshot()).projects,before.projects);assert.deepEqual(errors,[]);
  console.log('PASS: Apply current font respects selected/all-slide scope and body roles; keeps text/size/position/formatting, skips heading/eyebrow/brand/locked/hidden, one-step Undo/Redo, no-op history, cancellation and 320px fit.');
 }catch(error){console.error(errors);throw error;}finally{await browser.close();await new Promise(resolve=>server.close(resolve));}
}
main().catch(error=>{console.error(error);process.exitCode=1;});
