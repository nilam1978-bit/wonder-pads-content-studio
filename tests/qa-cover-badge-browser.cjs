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
 try{
  await page.goto(`http://127.0.0.1:${server.address().port}/`);
  const brandKit=page.getByRole('button',{name:'Brand Kit',exact:true});
  await brandKit.click({timeout:60000});
  await page.getByRole('button',{name:'Edit brand kit',exact:true}).click();
  assert.equal(await page.getByRole('button',{name:'250 px',exact:true}).getAttribute('aria-pressed'),'true');
  await page.getByRole('tab',{name:'Custom size',exact:true}).click();
  const defaultLogoInput=page.getByRole('spinbutton',{name:'Cover logo size',exact:true});
  assert.equal(await defaultLogoInput.inputValue(),'250');
  assert.equal(await defaultLogoInput.getAttribute('max'),'250');
  await page.locator('.modal .icon-btn').first().click();
  await page.evaluate(()=>{
    document.getElementById('root').style.display='none';
    const root=document.createElement('div');Object.assign(root.style,{position:'fixed',inset:'0'});document.body.appendChild(root);
    function Harness(){
      const [state,dispatch]=React.useReducer(reducer,null,()=>{
        const heading=newElement('text',{id:'original-heading',text:'Do I need to wash my pads?',x:110,y:300,w:800,fontSize:96,fontFamily:'Georgia',italic:true,color:'#FFFFFF'});
        const cover={id:'cover',w:1080,h:1350,bg:{type:'color',value:'#72265D'},elements:[heading]};
        const inside={...cover,id:'inside',elements:[]};
        return {...initialState(),projects:[{id:'post',name:'Q&A test',activeCanvasId:inside.id,canvases:[cover,inside],createdAt:1,updatedAt:1}],activeProjectId:'post',selection:[]};
      });
      window.badgeState=state;window.badgeDispatch=dispatch;
      return React.createElement(StoreCtx.Provider,{value:{state,dispatch,retrySave(){}}},React.createElement(FinalProjectWorkspace,{isMobile:true}));
    }
    ReactDOM.createRoot(root).render(React.createElement(Harness));
  });
  const state=()=>page.evaluate(()=>window.badgeState);
  const tools=page.getByRole('toolbar',{name:'Page tools',exact:true});
  await tools.waitFor();
  const initial=await state();
  let badge;
  for(const width of [320,390]){
    await page.setViewportSize({width,height:844});
    await tools.getByRole('button',{name:'Text',exact:true}).click();
    await page.getByRole('button',{name:'Q & A series badge',exact:true}).click();
    await page.locator('[data-text-content-id][aria-label="Q & A series"]').waitFor();
    const added=await state(),[cover,inside]=added.projects[0].canvases;
    badge=cover.elements.find(e=>e.qaCoverBadge);
    assert.equal(added.projects[0].activeCanvasId,'cover');
    assert.deepEqual(inside,initial.projects[0].canvases[1]);
    assert.deepEqual(cover.elements[0],initial.projects[0].canvases[0].elements[0]);
    assert.equal(cover.elements.length,2);assert.equal(added.past.length,1);
    assert.equal(badge.type,'text');assert.equal(badge.text,'Q & A series');
    assert.equal(badge.fontFamily,'Wonder Pads Badge Serif');assert.equal(badge.textEffectColor,'#F1CFEA');
    assert.equal(badge.x,118);assert.equal(badge.y,1350*.085);assert.equal(badge.locked,false);
    assert.equal(added.selection[0],badge.id);
    await page.evaluate(()=>window.badgeDispatch({type:'set-active-canvas',id:'inside'}));
    await page.evaluate(()=>window.badgeDispatch({type:'add-qa-cover-badge'}));
    assert.equal((await state()).projects[0].canvases[0].elements.length,2,'Repeat does not create an overlapping badge');
    assert.equal((await state()).past.length,1);
    if(width===320){
      await page.getByRole('button',{name:'Undo',exact:true}).click();
      assert.deepEqual((await state()).projects[0].canvases,initial.projects[0].canvases);
      await page.evaluate(()=>window.badgeDispatch({type:'set-active-canvas',id:'inside'}));
    }
  }
  const result=await page.evaluate(async()=>{
    const cover=activeCanvas(window.badgeState),badge=cover.elements.find(e=>e.qaCoverBadge);
    const faces=await document.fonts.load('400 45px "Wonder Pads Badge Serif"');
    const plan=textAppearancePlan(badge);
    const solo={...cover,elements:[badge]},svg=canvasToSVG(solo);
    async function pixels(blob,clip){
      const img=await createImageBitmap(blob),can=document.createElement('canvas');can.width=img.width;can.height=img.height;
      const ctx=can.getContext('2d');ctx.drawImage(img,0,0);
      return ctx.getImageData(...clip).data;
    }
    const blob=await rasterizeDesign(solo), clip=[Math.floor(badge.x)+25,Math.floor(badge.y)+13,badge.w-50,46];
    const png=await pixels(blob,clip), vec=await pixels(await rasterizeSVG(svg,cover.w,cover.h,'image/png',1,1),clip);
    const bytes=new Uint8Array(await blob.arrayBuffer());
    const diff=png.reduce((sum,v,i)=>sum+Math.abs(v-vec[i]),0)/png.length;
    const darkPixels=png.filter((v,i)=>i%4===0&&v<120).length;
    return {faces:faces.map(f=>f.status),lines:plan.lines.length,svgHasFont:svg.includes('data:font/woff;base64'),diff,darkPixels,png:[...bytes]};
  });
  assert.deepEqual(result.faces,['loaded']);assert.equal(result.lines,1);assert(result.svgHasFont);
  assert(result.darkPixels>500);assert(result.diff<12,`Vector preview and PNG diverge: ${result.diff}`);
  fs.writeFileSync(path.join(output,'qa-cover-badge-export.png'),Buffer.from(result.png));
  await page.getByRole('button',{name:'Edit words',exact:true}).click();
  await page.getByRole('textbox',{name:'Edit selected words',exact:true}).fill('Pads & care');
  await page.getByRole('button',{name:'Done',exact:true}).click();
  assert.equal((await state()).projects[0].canvases[0].elements.find(e=>e.id===badge.id).text,'Pads & care');
  await tools.getByRole('button',{name:'Brand',exact:true}).tap();
  await page.getByRole('button',{name:'Logo',exact:true}).tap();
  await page.getByRole('button',{name:'Close',exact:true}).tap();
  let [cover,inside]=(await state()).projects[0].canvases;
  let logo=cover.elements.find(e=>e.role==='logo');
  assert.equal(logo.w,250);assert.equal(logo.h,250);
  assert.deepEqual(inside,initial.projects[0].canvases[1]);
  const selected=page.getByRole('toolbar',{name:'Selected element tools',exact:true});
  await selected.getByRole('button',{name:'Size',exact:true}).tap();
  await page.getByRole('button',{name:'Increase Image size',exact:true}).tap();
  assert.equal((await state()).projects[0].canvases[0].elements.find(e=>e.id===logo.id).w,252);
  await selected.getByRole('button',{name:'Done selecting',exact:true}).tap();
  await tools.getByRole('button',{name:'Brand',exact:true}).tap();
  await page.getByRole('button',{name:'Top right',exact:true}).tap();
  await page.getByRole('button',{name:'Close',exact:true}).tap();
  [cover,inside]=(await state()).projects[0].canvases;
  const corner=cover.elements.find(e=>e.quickBrandPlacement);
  assert.equal(corner.w,250);assert.equal(corner.h,250);assert(corner.x>cover.w/2);
  assert.equal(cover.elements.find(e=>e.id===logo.id).w,252,'Placement leaves previously sized artwork intact');
  assert.deepEqual(inside,initial.projects[0].canvases[1]);
  assert.deepEqual(errors,[]);
  console.log('PASS: 320/390px insertion from slide two, cover-only scope, repeat/undo, editable words, offline-pinned font and PNG/SVG rendering; new 250px cover logo, Brand Kit, top-right placement and size adjustment.');
 }catch(error){console.error(errors);await page.screenshot({path:path.join(output,'qa-cover-badge-failure.png')});throw error;}
 finally{await browser.close();await new Promise(resolve=>server.close(resolve));}
}
main().catch(error=>{console.error(error);process.exitCode=1;});
