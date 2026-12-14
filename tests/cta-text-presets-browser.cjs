// Set PLAYWRIGHT_MODULE, CONTENT_TEST_VENDOR_DIR and optionally CHROME_EXECUTABLE/CHROME_ARGS_JSON.
const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),assert=require('node:assert/strict');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright'),vendor=process.env.CONTENT_TEST_VENDOR_DIR;
if(!vendor)throw Error('Set CONTENT_TEST_VENDOR_DIR to React/ReactDOM/Babel UMD files.');
const root=path.resolve(__dirname,'..'),output=process.env.CONTENT_TEST_OUTPUT_DIR||'/tmp/wonder-pads-cta-presets';fs.mkdirSync(output,{recursive:true});
const server=http.createServer((req,res)=>{const name=decodeURIComponent(new URL(req.url,'http://localhost').pathname),file=name.startsWith('/__vendor/')?path.join(vendor,name.slice(10)):path.join(root,name==='/'?'index.html':name);if((!file.startsWith(root+path.sep)&&!file.startsWith(vendor+path.sep))||!fs.existsSync(file)){res.writeHead(404);res.end();return;}res.setHeader('Content-Type',/\.html$/.test(file)?'text/html':/\.(js|jsx)$/.test(file)?'application/javascript':/\.css$/.test(file)?'text/css':/\.png$/.test(file)?'image/png':/\.webp$/.test(file)?'image/webp':'application/octet-stream');let body=fs.readFileSync(file);if(file.endsWith('index.html'))body=body.toString().replace(/https:\/\/unpkg.com\/react@[^\"\s]+/,'/__vendor/react.development.js').replace(/https:\/\/unpkg.com\/react-dom@[^\"\s]+/,'/__vendor/react-dom.development.js').replace(/https:\/\/unpkg.com\/@babel\/standalone@[^\"\s]+/,'/__vendor/babel.min.js').replace(/ integrity=\"[^\"]*\"/g,'');res.end(body);});
async function main(){
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_EXECUTABLE||undefined,args:JSON.parse(process.env.CHROME_ARGS_JSON||'[]')});
 const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true}),errors=[];page.on('pageerror',error=>errors.push(error.message));page.setDefaultTimeout(15000);
 await page.route('https://**',async route=>{const url=route.request().url();const file=url.includes('unpkg.com/react-dom@')?'react-dom.development.js':url.includes('unpkg.com/react@')?'react.development.js':url.includes('unpkg.com/@babel/standalone@')?'babel.min.js':null;return file?route.fulfill({contentType:'application/javascript',body:fs.readFileSync(path.join(vendor,file))}):route.abort();});
 try{
  await page.goto(`http://127.0.0.1:${server.address().port}/`);
  await page.getByRole('button',{name:'Brand Kit',exact:true}).waitFor({timeout:60000});
  await page.evaluate(()=>{
    document.getElementById('root').style.display='none';
    const root=document.createElement('div');Object.assign(root.style,{position:'fixed',inset:'0'});document.body.appendChild(root);
    function Harness(){
      const [state,dispatch]=React.useReducer(reducer,null,()=>{
        const cover={id:'cover',w:1080,h:1350,bg:{type:'color',value:'#78265F'},elements:[newQaCoverBadge({w:1080,h:1350})]};
        const slide=renderContentSlide({...contentSlideFromChunk('Existing CTA\nExisting body','cta'),standardCta:true},
          {size:'portrait'},defaultBrand());
        const closing={...slide,id:'cta',elements:[...slide.elements,newElement('image',{id:'test-art',x:715,y:920,w:150,h:150,src:'assets/wpr-logo.png'})]};
        return {...initialState(),projects:[{id:'post',name:'CTA test',activeCanvasId:'cta',canvases:[cover,closing],createdAt:1,updatedAt:1}],activeProjectId:'post',selection:[]};
      });
      const [mobile,setMobile]=React.useState(true);
      window.ctaState=state;window.ctaDispatch=dispatch;window.ctaSetMobile=setMobile;
      return React.createElement(StoreCtx.Provider,{value:{state,dispatch,retrySave(){}}},React.createElement(FinalProjectWorkspace,{key:String(mobile),isMobile:mobile}));
    }
    ReactDOM.createRoot(root).render(React.createElement(Harness));
  });
  const state=()=>page.evaluate(()=>window.ctaState);
  const pageTools=page.getByRole('toolbar',{name:'Page tools',exact:true});
  await pageTools.waitFor();
  const project=async()=>(await state()).projects[0], initial=await project();
  const original=initial.canvases[1], assetIds=original.elements.filter(e=>e.type!=='text'||e.fromBrand).map(e=>e.id);
  const mobilePicker=async()=>{
    if(await page.getByRole('region',{name:'CTA templates',exact:true}).count()===0){
      if(await page.getByRole('toolbar',{name:'Style tools',exact:true}).count()===0)
        await pageTools.getByRole('button',{name:'Style',exact:true}).tap();
      await page.getByRole('button',{name:'CTA',exact:true}).tap();
    }
    await page.getByRole('button',{name:'Text presets',exact:true}).tap();
    return page.getByRole('region',{name:'CTA text presets',exact:true});
  };
  await page.setViewportSize({width:320,height:844});
  let panel=await mobilePicker();
  assert.deepEqual(await panel.getByRole('group',{name:'Choose CTA wording'}).getByRole('button').allTextContents(),
    ['Stay connected','Save','Share','Follow','Shop','Message','Custom order','Thank you','Visit us']);
  await panel.getByRole('button',{name:'Stay connected',exact:true}).tap();
  await panel.getByText('Follow @ecoclothpad',{exact:false}).waitFor();
  await panel.getByRole('button',{name:'Replace CTA text on this slide'}).tap();
  let current=await project(),closing=current.canvases[1];
  assert.deepEqual(current.canvases[0],initial.canvases[0]);
  assert.deepEqual(closing.bg,original.bg);
  assert.deepEqual(closing.elements.filter(e=>assetIds.includes(e.id)),original.elements.filter(e=>assetIds.includes(e.id)));
  const words=closing.elements.filter(e=>e.ctaTextSlot);
  assert.equal(words.length,3);
  assert(words.find(e=>e.ctaTextSlot==='body').text.includes('@ecoclothpad'));
  assert(!words.some(e=>e.text.includes('@wonderpads')));
  assert.equal(words.find(e=>e.ctaTextSlot==='title').id,original.elements.find(e=>e.__role==='heading').id);
  assert.equal((await state()).past.length,1);
  await page.getByRole('button',{name:'Undo',exact:true}).tap();
  assert.deepEqual((await project()).canvases,initial.canvases);
  await page.setViewportSize({width:390,height:844});
  panel=await mobilePicker();await panel.getByRole('button',{name:'Custom order',exact:true}).tap();
  await panel.getByRole('button',{name:'Replace CTA text on this slide'}).tap();
  panel=await mobilePicker();await panel.getByRole('button',{name:'Follow',exact:true}).tap();
  await panel.getByRole('button',{name:'Replace CTA text on this slide'}).tap();
  closing=(await project()).canvases[1];
  assert.equal(closing.elements.filter(e=>e.ctaTextSlot).length,3);
  assert.equal(closing.elements.find(e=>e.ctaTextSlot==='title').text,'Follow for cloth pad tips');
  const newTitle=closing.elements.find(e=>e.ctaTextSlot==='title');
  await page.getByRole('button',{name:'Layers',exact:true}).tap();
  await page.locator('[data-mobile-layer="'+newTitle.id+'"] .mobile-layer-name').tap();
  await page.getByRole('button',{name:'Edit words',exact:true}).tap();
  await page.getByRole('textbox',{name:'Edit selected words',exact:true}).fill('A custom follow title');
  await page.getByRole('button',{name:'Done',exact:true}).tap();
  assert.equal((await project()).canvases[1].elements.find(e=>e.id===newTitle.id).text,'A custom follow title');
  const measured=await page.evaluate(()=>{
    const brand=defaultBrand(), w=1080;
    for(const h of [1080,1350,1920]){
      const blank={w,h,bg:{type:'color',value:'transparent'},elements:[]};
      const busy={...blank,elements:[newElement('image',{x:70,y:400,w:940,h:450,src:'assets/wpr-logo.png'})]};
      for(const preset of CTA_TEXT_PRESETS){
        const elements=ctaPresetElements(blank,brand,preset);
        if(elements?.length!==3 || elements.some(el=>el.x<0||el.x+el.w>w||el.y<0||el.y+el.h>h||el.color==='#FFFFFF'))return false;
      }
      const busyResult=ctaPresetElements(busy,brand,CTA_TEXT_PRESETS[0]);
      if(busyResult?.slice(1).some(el=>el.y<850&&el.y+el.h>400))return false;
      if(!ctaPresetElements(busy,brand,CTA_TEXT_PRESETS[1]))return false;
      const locked={...blank,elements:[newElement('text',{locked:true,ctaTextSlot:'title'})]};
      if(ctaPresetElements(locked,brand,CTA_TEXT_PRESETS[0])!==null)return false;
    }
    return true;
  });
  assert.equal(measured,true);
  await page.setViewportSize({width:1250,height:850});
  await page.evaluate(()=>window.ctaSetMobile(false));
  await page.getByRole('button',{name:'Layouts',exact:true}).first().click();
  await page.getByRole('button',{name:'Endings',exact:true}).click();
  await page.getByRole('button',{name:'Text presets',exact:true}).click();
  panel=page.getByRole('region',{name:'CTA text presets',exact:true});await panel.getByRole('button',{name:'Message',exact:true}).click();
  await panel.getByRole('button',{name:'Replace CTA text on this slide'}).click();
  assert((await project()).canvases[1].elements.find(e=>e.ctaTextSlot==='body').text.includes('DM @ecoclothpad'));
  assert.deepEqual(errors,[]);
  console.log('PASS: all nine presets, 320/390px mobile and desktop, editable text, preserved slide/artwork, one-step Undo, repeat, and bounds across three ratios.');
 }catch(error){console.error(errors);await page.screenshot({path:path.join(output,'cta-presets-failure.png')});throw error;}
 finally{await browser.close();await new Promise(resolve=>server.close(resolve));}
}
main().catch(error=>{console.error(error);process.exitCode=1;});
