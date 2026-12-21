// Set PLAYWRIGHT_MODULE, CONTENT_TEST_VENDOR_DIR and optionally CHROME_EXECUTABLE/CHROME_ARGS_JSON.
const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),assert=require('node:assert/strict');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright'),vendor=process.env.CONTENT_TEST_VENDOR_DIR&&path.resolve(process.env.CONTENT_TEST_VENDOR_DIR);
if(!vendor)throw Error('Set CONTENT_TEST_VENDOR_DIR to React/ReactDOM/Babel UMD files.');
const root=path.resolve(__dirname,'..'),output=process.env.CONTENT_TEST_OUTPUT_DIR||'/tmp/wonder-pads-library-writing';fs.mkdirSync(output,{recursive:true});
const server=http.createServer((req,res)=>{const name=decodeURIComponent(new URL(req.url,'http://localhost').pathname),file=name.startsWith('/__vendor/')?path.join(vendor,name.slice(10)):path.join(root,name==='/'?'index.html':name);if((!file.startsWith(root+path.sep)&&!file.startsWith(vendor+path.sep))||!fs.existsSync(file)){res.writeHead(404);res.end();return;}res.setHeader('Content-Type',/\.html$/.test(file)?'text/html':/\.(js|jsx)$/.test(file)?'application/javascript':/\.css$/.test(file)?'text/css':/\.png$/.test(file)?'image/png':/\.webp$/.test(file)?'image/webp':'application/octet-stream');let body=fs.readFileSync(file);if(file.endsWith('index.html'))body=body.toString().replace(/https:\/\/unpkg.com\/react@[^"\s]+/,'/__vendor/react.development.js').replace(/https:\/\/unpkg.com\/react-dom@[^"\s]+/,'/__vendor/react-dom.development.js').replace(/https:\/\/unpkg.com\/@babel\/standalone@[^"\s]+/,'/__vendor/babel.min.js').replace(/ integrity="[^"]*"/g,'');res.end(body);});
async function main(){
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_EXECUTABLE||undefined});
 const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true}),errors=[];
 page.on('pageerror',e=>errors.push(e.message));page.setDefaultTimeout(15000);
 await page.route('https://**',r=>r.abort());
 let calls=[],mode='valid',pending;
 await page.route('**/api/gemini',async r=>{
  const messages=r.request().postDataJSON().messages,content=messages[1].content;
  const targets=JSON.parse(content.slice(content.indexOf('\n')+1));calls.push({content,targets});
  if(mode==='delay')await new Promise(resolve=>pending=resolve);
  if(mode==='error')return r.fulfill({status:503,contentType:'application/json',body:JSON.stringify({error:'Test writer unavailable'})});
  const text=mode==='invalid'?'not json':JSON.stringify({items:targets.map(t=>({id:t.id,text:t.text+' revised'}))});
  await r.fulfill({contentType:'application/json',body:JSON.stringify({text})});
 });
 try{
  await page.goto(`http://127.0.0.1:${server.address().port}/`);
  await page.waitForFunction(()=>typeof FinalProjectWorkspace==='function',{},{timeout:60000});
  await page.evaluate(()=>{
   document.getElementById('root').style.display='none';const root=document.createElement('div');root.id='writing-qa-root';document.body.appendChild(root);
   function Harness(){
    const [state,dispatch]=React.useReducer(reducer,null,()=>{
     const text=newElement('text',{id:'title',text:'Soft pads, made with care.',x:100,y:160,w:880,fontSize:76,fontFamily:'Arial'});text.h=textLayout(text).height;
     const canvas={id:'a',w:1080,h:1350,name:'One',bg:{type:'color',value:'#F1CFEA'},elements:[text,newElement('text',{text:'Wonder Pads',fromBrand:true})]};
     const second={...canvas,id:'b',name:'Two',elements:[{...text,text:'Comfort for your everyday.'}]};
     return {...initialState(),projects:[{id:'p',name:'Writing check',activeCanvasId:'a',canvases:[canvas,second],createdAt:1,updatedAt:1}],activeProjectId:'p',selection:[]};
    });
    window.qaState=state;window.qaDispatch=dispatch;
    return React.createElement(StoreCtx.Provider,{value:{state,dispatch,retrySave(){}}},React.createElement(FinalProjectWorkspace,{isMobile:true}));
   }
   ReactDOM.createRoot(root).render(React.createElement(Harness));
  });
  const button=name=>page.getByRole('button',{name,exact:true});
  const settle=()=>page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
  for(const width of [320,390]){
   await page.setViewportSize({width,height:844});
   await button('Elements').click();await button('Illustrations').click();await button('Expand Illustrations library').click();
   const drawer=page.getByRole('dialog',{name:'Illustrations library',exact:true});
   await drawer.getByRole('searchbox',{name:'Search illustrations'}).fill('Plush');await settle();
   assert.equal(await drawer.getByRole('button',{name:/^Add .* \u00b7 Plush \u00b7 /}).count(),105);
   const group=drawer.getByRole('group',{name:'Illustration collection'});
   await group.getByRole('button',{name:/^Wash & Care/}).click();await settle();assert.equal(await drawer.getByRole('button',{name:/^Add .* \u00b7 Plush \u00b7 /}).count(),8);
   await group.getByRole('button',{name:/^Orders & Parcels/}).click();await settle();assert.equal(await drawer.getByRole('button',{name:/^Add .* \u00b7 Plush \u00b7 /}).count(),97);
   const search=drawer.getByRole('searchbox',{name:'Search illustrations'});
   await search.fill('');
   const fit=group.getByRole('button',{name:/^Wearing & Fit/});
   await fit.click();
   assert.equal(await drawer.locator('.illustration-choice').count(),Number((await fit.innerText()).match(/\((\d+)\)$/)[1]));
   const topics=drawer.getByRole('group',{name:'Illustration subcategories'});
   await topics.getByRole('button',{name:'Absorbency',exact:true}).click();await settle();
   assert(await drawer.getByRole('button',{name:'Add Absorbency · Layered pad',exact:true}).isVisible());
   assert.equal(await drawer.getByRole('button',{name:'Add Extra back coverage',exact:true}).count(),0);
   const design=group.getByRole('button',{name:/^Design & Ordering/});
   await design.click();
   assert.equal(await topics.count(),0);
   assert.equal(await drawer.locator('.illustration-choice').count(),Number((await design.innerText()).match(/\((\d+)\)$/)[1]));
   await search.fill('Choose Backer');
   assert(await drawer.getByRole('button',{name:/^Add Choose Backer/}).count()>0);
   await group.getByRole('button',{name:/^Flowers & Nature/}).click();
   await topics.getByRole('button',{name:'Corners',exact:true}).click();
   await search.fill('floral corner');await settle();
   assert.equal(await drawer.locator('.illustration-choice').count(),2);
   await group.getByRole('button',{name:/^All /}).click();
   await search.fill('washing machine');await settle();
   assert(await drawer.getByRole('button',{name:'Add Gentle Wash Basin and Machine · Watercolour Wash',exact:true}).isVisible());
   assert.equal(await drawer.getByRole('button',{name:/Add .*Sewing Machine/i}).count(),0);
   await search.fill('save');await settle();
   assert(await drawer.getByRole('button',{name:'Add Save This · Watercolour Wash',exact:true}).isVisible());
   assert.equal(await drawer.getByRole('button',{name:'Add Save · Watercolour',exact:true}).count(),0);
   await search.fill('Plush');
   await group.getByRole('button',{name:/^All /}).click();
   const grid=drawer.locator('.illustration-grid');
   assert.equal(await grid.evaluate(n=>getComputedStyle(n).gridTemplateColumns.split(' ').length),4);
   assert(await grid.evaluate(n=>n.scrollHeight>n.clientHeight));
   assert(await drawer.evaluate(n=>n.getBoundingClientRect().left>=0&&n.getBoundingClientRect().right<=innerWidth));
   await page.screenshot({path:path.join(output,'gallery-'+width+'.png')});
   await button('Collapse Illustrations library').click();await button('Back to Elements').click();await button('Shapes').click();await button('Expand Shapes library').click();
   const shapes=page.getByRole('dialog',{name:'Shapes library',exact:true});
   for(const name of ['Rectangle','Text Card','Pill Badge','Circle','Starburst','Divider'])await shapes.getByRole('button',{name,exact:true}).waitFor();
   assert(await shapes.locator('.shape-preset-grid').evaluate(n=>n.scrollHeight>n.clientHeight));
   await page.screenshot({path:path.join(output,'shapes-'+width+'.png')});
   await button('Collapse Shapes library').click();await button('Back to Elements').click();await button('Close Elements').click();
  }
  // Exercise real insertion and SVG export for the new geometry.
  for(const name of ['Text Card','Pill Badge','Starburst','Divider']){
   await button('Elements').click();await button('Shapes').click();await button('Expand Shapes library').click();
   await page.getByRole('dialog',{name:'Shapes library'}).getByRole('button',{name,exact:true}).click();
   await page.evaluate(()=>window.qaDispatch({type:'set-selection',ids:[]}));await settle();
  }
  const geometry=await page.evaluate(()=>activeCanvas(window.qaState).elements.slice(-4).map(el=>({el,svg:elementToSVG(el,true)})));
  assert.equal(geometry[0].el.radius,28);assert(geometry[0].svg.includes('rx="28"'));
  assert.equal(geometry[1].el.radius,60);assert.equal(geometry[1].el.w/geometry[1].el.h,3.5);
  assert.equal(geometry[2].el.points,12);assert.equal(geometry[2].svg.match(/points="([^"]+)"/)[1].split(' ').length,24);
  assert.equal(geometry[3].el.type,'line');assert.equal(geometry[3].el.w,600);
  const openAI=async()=>{await button('Design actions').click();await button('AI').click();};
  await openAI();await button('Rewrite').click();await page.getByRole('dialog',{name:'Review wording'}).waitFor();
  assert.equal(calls.at(-1).targets.length,1);assert(calls.at(-1).content.includes('clarity'));
  await button('Keep current').click();
  assert.equal(await page.evaluate(()=>activeCanvas(window.qaState).elements[0].text),'Soft pads, made with care.');
  await button('Scope: This slide').click();await button('Shorten').click();await page.getByRole('dialog',{name:'Review wording'}).waitFor();
  assert.equal(calls.at(-1).targets.length,2);assert(calls.at(-1).content.includes('Shorten'));
  await button('Apply wording').click();
  await page.waitForFunction(()=>window.qaState.projects[0].canvases.every(c=>/revised$/i.test(c.elements[0].text)));
  await page.evaluate(()=>window.qaDispatch({type:'undo'}));await settle();
  assert.equal(await page.evaluate(()=>window.qaState.projects[0].canvases[1].elements[0].text),'Comfort for your everyday.');
  await openAI();
  for(const name of ['Expand','Regenerate']){await button(name).click();await page.getByRole('dialog',{name:'Review wording'}).waitFor();await button('Keep current').click();}
  for(const name of ['Professional','Friendly','Casual','Continue Writing']){
   await button('Tone').click();await page.getByRole('dialog',{name:'Tone & writing actions'}).waitFor();
   await page.screenshot({path:path.join(output,'tone.png')});
   await button(name).click();await page.getByRole('dialog',{name:'Review wording'}).waitFor();await button('Keep current').click();
  }
  await button('Rewrite').click();await page.getByRole('dialog',{name:'Review wording'}).waitFor();
  await page.evaluate(()=>window.qaDispatch({type:'update-element',id:'title',patch:{text:'My newer wording'}}));await settle();
  await button('Apply wording').click();await page.getByRole('alert').filter({hasText:'The text changed'}).waitFor();
  assert.equal(await page.evaluate(()=>activeCanvas(window.qaState).elements[0].text),'My newer wording');await button('Keep current').click();
  mode='invalid';await button('Rewrite').click();await page.getByRole('alert').filter({hasText:'incomplete suggestion'}).waitFor();
  mode='error';await button('Rewrite').click();await page.getByRole('alert').filter({hasText:'Test writer unavailable'}).waitFor();
  mode='delay';await button('Rewrite').click();await page.getByRole('status').filter({hasText:'Writing suggestions'}).waitFor();
  await button('Close AI').click();pending();await page.waitForTimeout(100);assert.equal(await page.getByRole('dialog',{name:'Review wording'}).count(),0);
  await button('Elements').click();await button('Illustrations').click();await button('Expand Illustrations library').click();
  const fitLibrary=page.getByRole('dialog',{name:'Illustrations library',exact:true});
  await fitLibrary.getByRole('button',{name:/^Wearing & Fit/}).click();
  const comfort=fitLibrary.getByRole('button',{name:'Add Check comfort and pad placement',exact:true});
  assert(await comfort.locator('img').evaluate(async img=>{await img.decode();return img.naturalWidth>=1000;}));
  await comfort.click();
  const fitId='wp-original-check-comfort-and-pad-placement';
  await page.waitForFunction(id=>activeCanvas(window.qaState).elements.some(el=>el.stickerId===id),fitId);
  const artwork=await page.evaluate(id=>{
    const el=activeCanvas(window.qaState).elements.find(e=>e.stickerId===id);
    return {source:el.src,svg:elementToSVG(el,false)};
  },fitId);
  assert.equal(artwork.source,`assets/stickers/${fitId}.webp`);
  assert(artwork.svg.includes(artwork.source),'Export uses the full-size artwork.');
  assert.deepEqual(errors,[]);console.log('PASS: 320/390px four-column searchable/category gallery, transparent sticker insertion and SVG export, scroll and drawer bounds, six shape choices, shape insertion/export, every AI action, This slide/All slides, cancel/apply/single Undo, malformed/server errors and closed-request cancellation.');
 }catch(error){console.error(errors);fs.writeFileSync(path.join(output,'failure.txt'),await page.locator('body').innerText());await page.screenshot({path:path.join(output,'failure.png')});throw error;}
 finally{if(pending)pending();await browser.close();await new Promise(resolve=>server.close(resolve));}
}
main().catch(error=>{console.error(error);process.exitCode=1;});
