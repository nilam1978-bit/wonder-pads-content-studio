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
  const saved=()=>page.evaluate(async()=>(await studioStorage.read())?.state);
  async function poll(fn){for(let i=0;i<150;i++){const s=await saved();if(s&&fn(s))return s;await page.waitForTimeout(80);}throw Error('State not saved');}
  const project=s=>s.projects.find(p=>p.id==='fade-project'),elements=s=>project(s).canvases[0].elements;
  await page.evaluate(async()=>{const c=document.createElement('canvas');c.width=1080;c.height=1350;const g=c.getContext('2d');g.fillStyle='#178EA1';g.fillRect(0,0,1080,1350);g.fillStyle='#ECDDB5';g.fillRect(700,0,380,1350);const photo=newElement('image',{id:'photo',src:c.toDataURL(),x:0,y:0,w:1080,h:1350});const text=newElement('text',{id:'tiny',text:'Small text stays easy to grab',__role:'body',x:100,y:250,w:600,fontSize:22,fontFamily:'Arial',align:'left'});text.h=textLayout(text).height;const canvas={id:'fade-page',w:1080,h:1350,bg:{type:'color',value:'#fff'},elements:[photo,text]};const state={...initialState(),projects:[{id:'fade-project',name:'Color Fade test',createdAt:1,updatedAt:1,activeCanvasId:canvas.id,canvases:[canvas]}],activeProjectId:'fade-project'};const record=await studioStorage.read();await studioStorage.write(state,record?.revision??null);sessionStorage.setItem('wpr-open-design','fade-project');});
  await page.reload();await page.getByRole('button',{name:'Preview and download',exact:true}).waitFor({timeout:60000});
  const openFade=async()=>{
    await page.getByRole('toolbar',{name:'Page tools',exact:true}).getByRole('button',{name:'Elements',exact:true}).click();
    await page.getByRole('button',{name:'Color Fade',exact:true}).click();
  };
  const panel=page.getByRole('region',{name:'Color Fade controls',exact:true});
  const preview=page.locator('[data-color-fade-preview]');
  const chooseColour=async()=>{
    await panel.getByRole('button',{name:'Colour',exact:true}).click();
    await panel.getByRole('button',{name:'Colour #4A1E48',exact:true}).first().click();
    await preview.waitFor();
    assert.equal(elements(await saved()).filter(e=>e.type==='color-fade').length,0);
  };
  await openFade();
  assert.equal(await preview.count(),0);
  assert(await panel.getByRole('button',{name:'Done',exact:true}).isDisabled());
  await panel.getByRole('button',{name:'Fade position',exact:true}).click();
  await panel.getByRole('button',{name:'Right',exact:true}).click();
  assert.equal(await preview.count(),0);
  await chooseColour();
  await panel.getByRole('button',{name:'Cancel',exact:true}).click();
  assert.equal(await preview.count(),0);
  assert.equal(elements(await saved()).filter(e=>e.type==='color-fade').length,0);
  await openFade();await chooseColour();
  await panel.getByRole('button',{name:'Done',exact:true}).click();
  assert.equal(await panel.count(),0);
  assert.equal(await preview.count(),0);
  let state=await poll(s=>elements(s).some(e=>e.type==='color-fade')),fade=elements(state).find(e=>e.type==='color-fade');const id=fade.id;
  assert.equal(fade.x,0);assert.equal(fade.y,0);assert.equal(fade.w,1080);assert.equal(fade.h,1350);assert.equal(fade.opacity,1);assert.deepEqual(elements(state).map(e=>e.id),['photo',id,'tiny']);
  const stackCheck=await page.evaluate(()=>{const state=initialState(),photo=newElement('image',{id:'p'}),text=newElement('text',{id:'t'}),canvas={id:'c',w:1080,h:1350,elements:[text,photo]},project={id:'p',canvases:[canvas],activeCanvasId:'c'};state.projects=[project];state.activeProjectId='p';const fade=newColorFade(canvas,state.brand),added=reducer(state,{type:'add-color-fade',element:fade}),undone=reducer(added,{type:'undo'});return {added:added.projects[0].canvases[0].elements.map(el=>el.type),restored:JSON.stringify(undone.projects[0].canvases[0].elements)===JSON.stringify(canvas.elements)};});assert.deepEqual(stackCheck.added,['image','color-fade','text']);assert(stackCheck.restored,'Undo restores even an interleaved original stack');
  const tools=page.getByRole('toolbar',{name:'Selected element tools',exact:true}),controls=()=>page.getByRole('group',{name:'Color Fade settings',exact:true});
  await tools.getByRole('button',{name:'Color Fade',exact:true}).click();
  await controls().getByRole('button',{name:'Fade position',exact:true}).click();
  for(const [direction,label]of [['right','Right'],['top','Top'],['bottom','Bottom'],['top-left','Top-left'],['top-right','Top-right'],['bottom-left','Bottom-left'],['bottom-right','Bottom-right'],['left','Left']]){await controls().getByRole('button',{name:label,exact:true}).click();await poll(s=>elements(s).find(e=>e.id===id).fadeDirection===direction);}
  const slide=async(label,value,key)=>{const node=controls().getByRole('slider',{name:'Color Fade '+label,exact:true});await node.evaluate((node,value)=>{Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(node,value);node.dispatchEvent(new Event('input',{bubbles:true}));node.dispatchEvent(new Event('change',{bubbles:true}));},value);await poll(s=>elements(s).find(e=>e.id===id)[key]===(key==='opacity'?value/100:value));};
  await slide('Coverage',35,'fadeCoverage');await controls().getByRole('button',{name:'Colour',exact:true}).click();await slide('Opacity',70,'opacity');
  await page.getByRole('button',{name:'Undo',exact:true}).click();await poll(s=>elements(s).find(e=>e.id===id).opacity===1);await page.getByRole('button',{name:'Redo',exact:true}).click();await poll(s=>elements(s).find(e=>e.id===id).opacity===.7);
  await page.getByRole('button',{name:'Layers',exact:true}).click();await page.locator('[data-mobile-layer="'+id+'"]').getByRole('button',{name:'Color Fade',exact:true}).click();
  if(await controls().count())await page.getByRole('region',{name:'Color Fade controls',exact:true}).getByRole('button',{name:'Done',exact:true}).click();
  console.log('Checked mobile controls and Undo/Redo');
  // Standard touch move and resize handles.
  const cdp=await page.context().newCDPSession(page),settle=()=>page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
  async function drag(locator,dx,dy){const b=await locator.boundingBox(),x=b.x+b.width/2,y=b.y+b.height/2;await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y}]});for(let i=1;i<=5;i++){await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:x+dx*i/5,y:y+dy*i/5}]});await settle();}await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await settle();}
  const feather=page.getByRole('slider',{name:'Color Fade feather',exact:true});
  await drag(feather,30,0);
  const adjusted=elements(await poll(s=>elements(s).find(e=>e.id===id).fadeSoftness>50)).find(e=>e.id===id);
  assert.equal(adjusted.fadeCoverage,35);
  assert.equal(adjusted.x,0);assert.equal(adjusted.y,0);
  await drag(feather,-100,0);
  await poll(s=>elements(s).find(e=>e.id===id).fadeSoftness===0);
  await page.getByRole('button',{name:'Undo',exact:true}).click();
  await poll(s=>elements(s).find(e=>e.id===id).fadeSoftness===adjusted.fadeSoftness);
  const before=elements(await saved()).find(e=>e.id===id);await drag(page.getByRole('button',{name:'Drag to move',exact:true}),15,15);state=await poll(s=>elements(s).find(e=>e.id===id).x!==before.x);fade=elements(state).find(e=>e.id===id);assert(fade.y!==before.y);
  await drag(page.getByRole('button',{name:'Resize se',exact:true}),-28,-28);await poll(s=>elements(s).find(e=>e.id===id).w<fade.w);
  await tools.getByRole('button',{name:'Duplicate element',exact:true}).click();state=await poll(s=>elements(s).filter(e=>e.type==='color-fade').length===2);await tools.getByRole('button',{name:'Delete element',exact:true}).click();await poll(s=>elements(s).filter(e=>e.type==='color-fade').length===1);await page.getByRole('button',{name:'Undo',exact:true}).click();await poll(s=>elements(s).filter(e=>e.type==='color-fade').length===2);await page.getByRole('button',{name:'Redo',exact:true}).click();await poll(s=>elements(s).filter(e=>e.type==='color-fade').length===1);
  await page.getByRole('button',{name:'Layers',exact:true}).click();await page.locator('[data-mobile-layer="'+id+'"]').getByRole('button',{name:'Color Fade',exact:true}).click();
  await tools.getByRole('button',{name:'Position',exact:true}).click();await page.getByRole('button',{name:'Bring to front',exact:true}).click();await poll(s=>elements(s).at(-1).id===id);await tools.getByRole('button',{name:'Done selecting',exact:true}).click();
  const tiny=page.locator('[data-el-id="tiny"]'),tinyBox=await tiny.boundingBox();await page.touchscreen.tap(tinyBox.x+tinyBox.width/2,tinyBox.y+tinyBox.height/2);await tools.getByRole('button',{name:'Edit words',exact:true}).waitFor();assert.equal(await page.locator('[data-el-id="'+id+'"]').evaluate(el=>getComputedStyle(el).pointerEvents),'none');
  // Reload keeps the new type/settings and the existing photo/text unchanged.
  state=await saved();const savedFade=elements(state).find(e=>e.id===id);await page.reload();await page.getByRole('button',{name:'Layers',exact:true}).waitFor({timeout:60000});state=await saved();assert.deepEqual(elements(state).find(e=>e.id===id),savedFade);assert.equal(elements(state)[0].src.startsWith('data:image/png'),true);assert.equal(elements(state).find(e=>e.id==='tiny').fontSize,22);
  await page.setViewportSize({width:320,height:844});await page.getByRole('button',{name:'Layers',exact:true}).click();await page.locator('[data-mobile-layer="'+id+'"]').getByRole('button',{name:'Color Fade',exact:true}).click();await tools.getByRole('button',{name:'Color Fade',exact:true}).click();assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);await page.screenshot({path:path.join(output,'color-fade-controls-phone.png')});
  console.log('Checked move, resize, layers, tap-through, reload and 320px controls');
  await page.setViewportSize({width:1280,height:900});await page.getByRole('button',{name:'☰ More',exact:true}).click();await page.getByRole('button',{name:'Shapes',exact:true}).click();await page.getByRole('button',{name:'Color Fade',exact:true}).click();await page.getByRole('group',{name:'Color Fade settings',exact:true}).waitFor();assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
  let desktopState=await poll(s=>elements(s).filter(e=>e.type==='color-fade').length===2);const desktopFade=elements(desktopState).filter(e=>e.type==='color-fade').find(e=>e.id!==id);await page.getByRole('group',{name:'Color Fade settings',exact:true}).getByRole('button',{name:'Right',exact:true}).click();await poll(s=>elements(s).find(e=>e.id===desktopFade.id).fadeDirection==='right');
  const deskBox=await page.locator('[data-el-id="'+desktopFade.id+'"]').boundingBox();await page.mouse.move(deskBox.x+deskBox.width*.6,deskBox.y+deskBox.height*.6);await page.mouse.down();await page.mouse.move(deskBox.x+deskBox.width*.6+16,deskBox.y+deskBox.height*.6+16,{steps:5});await page.mouse.up();await poll(s=>elements(s).find(e=>e.id===desktopFade.id).x!==0);
  const deskHandle=await page.getByRole('button',{name:'Resize nw',exact:true}).boundingBox();await page.mouse.move(deskHandle.x+deskHandle.width/2,deskHandle.y+deskHandle.height/2);await page.mouse.down();await page.mouse.move(deskHandle.x+deskHandle.width/2+20,deskHandle.y+deskHandle.height/2+20,{steps:5});await page.mouse.up();await poll(s=>elements(s).find(e=>e.id===desktopFade.id).w<desktopFade.w);
  console.log('Checked desktop add, direction, mouse move/resize');
  // Compare actual ElementView pixels against actual downloaded PNGs, not only shared markup.
  await page.evaluate(()=>{document.getElementById('root').style.display='none';const host=document.createElement('div');host.id='fade-compare';Object.assign(host.style,{position:'fixed',left:0,top:0,width:'400px',height:'300px',overflow:'hidden'});document.body.append(host);window.fadeCompareRoot=ReactDOM.createRoot(host);window.renderFadeCompare=(softness,direction='left',opacity=1)=>{const photo=newElement('image',{id:'compare-photo',src:document.createElement('canvas').toDataURL(),x:0,y:0,w:400,h:300});const c=document.createElement('canvas');c.width=400;c.height=300;const ctx=c.getContext('2d');ctx.fillStyle='#178EA1';ctx.fillRect(0,0,400,300);ctx.fillStyle='#ECDDB5';ctx.fillRect(280,0,120,300);photo.src=c.toDataURL();const fade=newElement('color-fade',{id:'compare-fade',x:0,y:0,w:400,h:300,fadeColor:'#4A1E48',fadeDirection:direction,fadeCoverage:50,fadeSoftness:softness,fadeCentered:true,opacity});window.fadeCompareCanvas={w:400,h:300,bg:{type:'color',value:'#FFFFFF'},elements:[photo,fade]};window.fadeCompareRoot.render(React.createElement(React.Fragment,null,...window.fadeCompareCanvas.elements.map(el=>React.createElement(ElementView,{key:el.id,el,selected:false,dispatch(){},scale:1}))));};});
  for(const [softness,direction,opacity]of [[0,'left',1],[70,'left',1],[70,'top-right',.65]]){
    await page.evaluate(args=>window.renderFadeCompare(...args),[softness,direction,opacity]);await settle();
    const screen=await page.locator('#fade-compare').screenshot();const event=page.waitForEvent('download');await page.evaluate(()=>exportCanvases([window.fadeCompareCanvas],'png','color-fade-check'));const download=await event,bytes=fs.readFileSync(await download.path());assert(bytes.length>500);
    const result=await page.evaluate(async({screen,png})=>{const read=async src=>{const image=new Image();image.src='data:image/png;base64,'+src;await image.decode();const c=document.createElement('canvas');c.width=400;c.height=300;const ctx=c.getContext('2d');ctx.drawImage(image,0,0);return ctx.getImageData(0,0,400,300).data;};const [a,b]=await Promise.all([read(screen),read(png)]);let max=0,total=0;for(let i=0;i<a.length;i++){const diff=Math.abs(a[i]-b[i]);max=Math.max(max,diff);total+=diff;}return {max,mean:total/a.length,left:[...b.slice((150*400+50)*4,(150*400+50)*4+4)],right:[...b.slice((150*400+390)*4,(150*400+390)*4+4)]};},{screen:screen.toString('base64'),png:bytes.toString('base64')});
    assert(result.max<=2,'Editor/download pixel mismatch: '+JSON.stringify({softness,direction,result}));if(!softness){assert.deepEqual(result.left,[74,30,72,255]);assert.deepEqual(result.right,[236,221,181,255]);}
    fs.writeFileSync(path.join(output,'color-fade-'+softness+'-'+direction+'.png'),bytes);
  }
  assert.deepEqual(errors,[]);console.log('PASS: mobile add/default layering, eight directions, brand colour, coverage and opacity, on-canvas feathering, touch move/resize, duplicate/delete/reorder, Undo/Redo, tap-through to tiny text, save/reopen, desktop add/controls, and actual hard/soft/diagonal-opacity PNGs matching ElementView within 2 RGB levels.');
 }catch(error){console.error(errors);await page.screenshot({path:path.join(output,'color-fade-failure.png')});throw error;}finally{await browser.close();await new Promise(resolve=>server.close(resolve));}
}
main().catch(error=>{console.error(error);process.exitCode=1;});
