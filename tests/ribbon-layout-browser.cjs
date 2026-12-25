// Playwright browser checks. Uses the same environment variables as content-entry-browser.cjs.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const repo=path.resolve(__dirname,'..'),vendor=process.env.CONTENT_TEST_VENDOR_DIR,outputs=process.env.CONTENT_TEST_OUTPUT_DIR||path.join(require('node:os').tmpdir(),'wonder-pads-ribbon-checks');
if(!vendor)throw new Error('Set CONTENT_TEST_VENDOR_DIR to local React, ReactDOM and Babel UMD scripts.');fs.mkdirSync(outputs,{recursive:true});
const sourceText='# From your message to your door\n## Made with care\nA thoughtful choice, made by hand.\n# Start with a conversation\nTell me what you are looking for in a pad.\n# Choose your fabric\nExplore printed cotton and organic solid cotton options.\n# Made by hand\nYour original wording stays here.';
async function main(){
 const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_EXECUTABLE||undefined,args:JSON.parse(process.env.CHROME_ARGS_JSON||'[]')});
 const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true}),errors=[];page.setDefaultTimeout(15000);page.on('pageerror',e=>errors.push(e.message));
 await page.route('https://**',r=>r.abort());
 await page.route('http://127.0.0.1:8770/**',async route=>{
  const file=decodeURIComponent(new URL(route.request().url()).pathname.slice(1))||'index.html',target=file.startsWith('__test-vendor/')?path.join(vendor,file.slice(14)):path.join(repo,file);
  if(!fs.existsSync(target))return route.fulfill({status:404,body:''});let body=fs.readFileSync(target);
  if(file==='index.html')body=body.toString().replace(/https:\/\/unpkg.com\/react@[^"\s]+/,'/__test-vendor/react.development.js').replace(/https:\/\/unpkg.com\/react-dom@[^"\s]+/,'/__test-vendor/react-dom.development.js').replace(/https:\/\/unpkg.com\/@babel\/standalone@[^"\s]+/,'/__test-vendor/babel.min.js').replace(/ integrity="[^"]*"/g,'');
  await route.fulfill({status:200,contentType:file.endsWith('.html')?'text/html; charset=utf-8':file.endsWith('.css')?'text/css; charset=utf-8':/\.jsx?$/.test(file)?'text/javascript; charset=utf-8':'application/octet-stream',body});
 });
 const snapshot=()=>page.evaluate(async()=>(await studioStorage.read())?.state||{});
 async function poll(check){for(let n=0;n<100;n++){const state=await snapshot();if(check(state))return state;await page.waitForTimeout(100);}throw Error('Save did not settle');}
 const element=id=>page.locator(`[data-el-id="${id}"]`);
 const tools=()=>page.getByRole('toolbar',{name:'Selected element tools',exact:true});
 try{
  await page.goto('http://127.0.0.1:8770/');
  await page.getByRole('button',{name:'Brand Kit',exact:true}).click({timeout:60000});await page.getByRole('button',{name:'Edit brand kit',exact:true}).click();
  await page.getByRole('tab',{name:'Custom size',exact:true}).click();await page.getByRole('spinbutton',{name:'Cover logo size',exact:true}).fill('160');await page.getByRole('spinbutton',{name:'Cover logo size',exact:true}).press('Tab');
  await page.getByRole('button',{name:'# Heading Bold',exact:true}).click();await page.getByRole('button',{name:'# Heading Italic',exact:true}).click();await page.getByRole('button',{name:'## Subheading Underline',exact:true}).click();
  await poll(s=>s.brand?.coverLogoSize===160&&s.brand.slideFontHeadingStyle?.bold&&s.brand.slideFontHeadingStyle?.italic&&s.brand.slideFontSubheadingStyle?.underline);
  assert.equal(await page.locator('.modal').evaluate(el=>el.scrollWidth>el.clientWidth),false,'Brand controls fit mobile width');
  await page.screenshot({path:path.join(outputs,'brand-type-options-mobile.png')});
  await page.locator('.modal .icon-btn').first().click();await page.getByRole('button',{name:'Home',exact:true}).click();
  await page.getByRole('button',{name:/Start creating/}).click();await page.locator('#cw-source').fill(sourceText+'\nNo long dash — in this sentence.');await page.getByRole('button',{name:'Prepare slides',exact:true}).click();await page.getByRole('heading',{name:'Find your look',exact:true}).waitFor();
  await page.getByRole('button',{name:'Slide 2',exact:true}).click();await page.screenshot({path:path.join(outputs,'plain-middle-mobile.png')});
  await page.getByRole('button',{name:'Slide 5',exact:true}).click();await page.screenshot({path:path.join(outputs,'closing-mobile.png')});
  await page.getByRole('button',{name:'Slide 1',exact:true}).click();await page.getByRole('button',{name:'Continue editing',exact:true}).click();await page.getByRole('toolbar',{name:'Page tools',exact:true}).waitFor();
  const state=await poll(s=>s.projects?.[0]?.canvases.length===5),project=state.projects[0],cover=project.canvases[0],heading=cover.elements.find(e=>e.__role==='heading');
  assert.equal(cover.elements.find(e=>e.brandSlot==='logo').w,160);assert.equal(heading.fontWeight,700);assert(heading.italic);assert(cover.elements.find(e=>e.__role==='sub').underline);
  assert(!project.canvases.some(c=>c.elements.some(e=>e.type==='text'&&/[\u2013\u2014]/.test(e.text))));
  const pageTools=page.getByRole('toolbar',{name:'Page tools',exact:true});
  await pageTools.getByRole('button',{name:'Layout',exact:true}).tap();
  const layoutDrawer=page.getByRole('region',{name:'Layout',exact:true});
  assert.equal(await layoutDrawer.getByRole('button',{name:'Everyday',exact:true}).getAttribute('aria-pressed'),'true');
  const swatches=layoutDrawer.getByRole('group',{name:'Brand colours',exact:true});
  assert.equal(await swatches.getByRole('button').count(),11);
  assert(await swatches.getByRole('button').evaluateAll(items=>items.every(item=>item.offsetTop===items[0].offsetTop)));
  await layoutDrawer.getByRole('button',{name:'Statement',exact:true}).tap();
  await poll(s=>s.projects[0].canvases[0].mobileLayoutId==='statement');
  await layoutDrawer.getByRole('button',{name:'Orchid question',exact:true}).tap();
  await layoutDrawer.getByRole('button',{name:'Events',exact:true}).tap();
  assert(await layoutDrawer.getByRole('button',{name:'Order Sent',exact:true}).isVisible());
  const styled=(await poll(s=>s.projects[0].canvases[0].colourLookId==='colourful')).projects[0];
  assert.equal(styled.activeCanvasId,cover.id);
  assert.deepEqual(styled.canvases.slice(1),project.canvases.slice(1));
  assert.equal(styled.canvases[0].elements.find(e=>e.id===heading.id).text,heading.text);
  await layoutDrawer.getByRole('button',{name:'Done',exact:true}).tap();
  await page.getByRole('button',{name:/^(Slides,|View all slides)/}).tap();
  await page.getByRole('button',{name:'Open slide 2',exact:true}).tap();
  await pageTools.getByRole('button',{name:'Layout',exact:true}).tap();
  assert.equal(await layoutDrawer.getByRole('group',{name:'Layout category',exact:true}).count(),0);
  assert(await layoutDrawer.getByRole('button',{name:'Statement',exact:true}).isVisible());
  await layoutDrawer.getByRole('button',{name:'Done',exact:true}).tap();
  await page.getByRole('button',{name:/^(Slides,|View all slides)/}).tap();
  await page.getByRole('button',{name:'Open slide '+project.canvases.length,exact:true}).tap();
  await pageTools.getByRole('button',{name:'Layout',exact:true}).tap();
  assert.equal(await layoutDrawer.getByRole('group',{name:'Layout category',exact:true}).count(),0);
  await layoutDrawer.getByRole('button',{name:'Done',exact:true}).tap();
  await pageTools.getByRole('button',{name:'Text',exact:true}).tap();
  const textRibbon=page.getByRole('toolbar',{name:'Text choices',exact:true});
  assert((await textRibbon.boundingBox()).height<=52);
  const ctaButton=textRibbon.getByRole('button',{name:'CTA presets',exact:true});
  const ctaPosition=(await ctaButton.boundingBox()).x;
  await textRibbon.locator('[data-ribbon-scroll]').evaluate(el=>el.scrollLeft=el.scrollWidth);
  assert.equal((await ctaButton.boundingBox()).x,ctaPosition);
  await ctaButton.tap();
  const ctaDrawer=page.getByRole('region',{name:'CTA presets',exact:true});
  await ctaDrawer.getByRole('button',{name:/^Save this post/}).tap();
  const withCta=(await poll(s=>s.projects[0].canvases.at(-1).elements.some(e=>e.ctaTextSlot==='title'&&e.text==='Save this for later'))).projects[0];
  assert.deepEqual(withCta.canvases[0],styled.canvases[0]);
  assert.deepEqual(withCta.canvases.at(-1).bg,styled.canvases.at(-1).bg);
  await ctaDrawer.getByRole('button',{name:'Done',exact:true}).tap();
  await pageTools.getByRole('button',{name:'Text',exact:true}).tap();
  await page.getByRole('button',{name:/^(Slides,|View all slides)/}).tap();
  await page.getByRole('button',{name:'Open slide 1',exact:true}).tap();
  for(let i=0;i<3;i++)await page.getByRole('button',{name:'Undo',exact:true}).click();
  await poll(s=>s.projects[0].canvases[0].colourLookId===cover.colourLookId);

  await element(heading.id).tap();await tools().waitFor();
  for(const width of [390,320]){
   await page.setViewportSize({width,height:844});const ribbon=tools(),fixed=ribbon.getByRole('group',{name:'Selected element actions',exact:true});
   const before=await fixed.boundingBox();assert(before.x>=0&&before.x+before.width<=width);assert((await ribbon.boundingBox()).height<=60);assert((await page.getByRole('toolbar',{name:'Page tools',exact:true}).boundingBox()).height<=60);
   assert.equal(await ribbon.getByRole('button',{name:/Scroll tools/}).count(),0);assert.equal(await ribbon.getByRole('button',{name:'Duplicate element',exact:true}).count(),1);assert.equal(await ribbon.getByRole('button',{name:'Delete element',exact:true}).count(),1);
   const tick=ribbon.getByRole('button',{name:'Done selecting',exact:true});assert.equal(await tick.innerText(),'');assert((await tick.boundingBox()).width>=32);assert.equal(await tick.evaluate(el=>getComputedStyle(el).backgroundColor),'rgb(197, 116, 169)');
   await ribbon.locator('[data-ribbon-scroll]').evaluate(el=>el.scrollLeft=el.scrollWidth);const after=await fixed.boundingBox();assert.equal(Math.round(before.x),Math.round(after.x),'Pinned actions do not move with tools');
   assert(await tick.isVisible());const first=ribbon.locator('.mobile-ribbon-tool').first();assert(['flex','inline-flex'].includes(await first.evaluate(el=>getComputedStyle(el).display)));assert.equal(await first.evaluate(el=>getComputedStyle(el).borderRadius),'12px');
   await ribbon.locator('[data-ribbon-scroll]').evaluate(el=>el.scrollLeft=0);
   await page.screenshot({path:path.join(outputs,'polished-text-ribbon-'+width+'.png')});assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
  }

  for(const width of [320,390]){
   await page.setViewportSize({width,height:844});await tools().getByRole('button',{name:/^Font: /}).tap();let strip=page.getByRole('region',{name:'Font controls',exact:true}),expand=strip.getByRole('button',{name:'Expand Font library',exact:true});
   assert.equal(await strip.getByRole('button',{name:/^Close /}).count(),0);const arrowBefore=await expand.boundingBox();assert.equal(Math.round(arrowBefore.x+arrowBefore.width),Math.round((await strip.boundingBox()).x+(await strip.boundingBox()).width-8-1));
   await strip.locator('.mobile-library-scroll').evaluate(el=>el.scrollLeft=el.scrollWidth);assert.equal((await expand.boundingBox()).x,arrowBefore.x);await strip.getByRole('button',{name:'Use font Lora',exact:true}).tap();await poll(s=>s.projects[0].canvases[0].elements.find(e=>e.id===heading.id).fontFamily==='Lora');
   await page.screenshot({path:path.join(outputs,'horizontal-fonts-'+width+'.png')});await expand.tap();const drawer=page.getByRole('dialog',{name:'Font library',exact:true});await drawer.waitFor();let box=await drawer.boundingBox();assert(box.height<=844/2+.5);assert(box.y+box.height<=844+.5);
   await drawer.getByRole('searchbox',{name:'Search fonts',exact:true}).fill('Caveat');assert.equal(await drawer.getByRole('button',{name:'Use font Caveat',exact:true}).count(),1);assert((await drawer.boundingBox()).height<300,'Sparse font results fit content instead of forcing half screen');await drawer.getByRole('button',{name:'Use font Caveat',exact:true}).tap();await poll(s=>s.projects[0].canvases[0].elements.find(e=>e.id===heading.id).fontFamily==='Caveat');
   await page.screenshot({path:path.join(outputs,'half-screen-fonts-'+width+'.png')});await page.evaluate(()=>{Object.defineProperty(visualViewport,'height',{configurable:true,get:()=>380});visualViewport.dispatchEvent(new Event('resize'));});await page.waitForFunction(()=>document.querySelector('.mobile-library-drawer').getBoundingClientRect().height<=190.5);box=await drawer.boundingBox();assert(box.y+box.height<=380.5);await page.evaluate(()=>{delete visualViewport.height;visualViewport.dispatchEvent(new Event('resize'));});
   await drawer.getByRole('button',{name:'Collapse Font library',exact:true}).tap();await strip.getByRole('button',{name:'Use font '+heading.fontFamily,exact:true}).tap();await poll(s=>s.projects[0].canvases[0].elements.find(e=>e.id===heading.id).fontFamily===heading.fontFamily);await tools().getByRole('button',{name:/^Font: /}).tap();
   await tools().getByRole('button',{name:'Text colour',exact:true}).tap();strip=page.getByRole('region',{name:'Colour controls',exact:true});await strip.getByRole('button',{name:'Text colour #FFFFFF',exact:true}).tap();await poll(s=>s.projects[0].canvases[0].elements.find(e=>e.id===heading.id).color==='#FFFFFF');await strip.getByRole('button',{name:'Expand Colour library',exact:true}).tap();const colours=page.getByRole('dialog',{name:'Colour library',exact:true});assert((await colours.boundingBox()).height<=422.5);await colours.getByRole('button',{name:'Colour #000000',exact:true}).tap();await poll(s=>s.projects[0].canvases[0].elements.find(e=>e.id===heading.id).color==='#000000');await colours.getByRole('button',{name:'Collapse Colour library',exact:true}).tap();await strip.getByRole('button',{name:'Text colour '+heading.color,exact:true}).tap();await tools().getByRole('button',{name:'Text colour',exact:true}).tap();
  }
  await page.setViewportSize({width:390,height:844});
  const fontFor=(slide,id)=>slide.elements.find(e=>e.id===id).fontFamily;
  const headingIds=project.canvases.map(slide=>slide.elements.find(e=>e.__role==='heading').id);
  const body=project.canvases[1].elements.find(e=>e.__role==='body');
  await tools().getByRole('button',{name:'Scope: This slide',exact:true}).tap();
  await tools().getByRole('button',{name:'Scope: All slides',exact:true}).waitFor();
  await tools().getByRole('button',{name:/^Font: /}).tap();
  await page.getByRole('region',{name:'Font controls',exact:true}).getByRole('button',{name:'Use font Lora',exact:true}).tap();
  const scoped=await poll(s=>s.projects[0].canvases.every((slide,i)=>fontFor(slide,headingIds[i])==='Lora'));
  assert.equal(fontFor(scoped.projects[0].canvases[1],body.id),body.fontFamily);
  await page.getByRole('button',{name:'Undo',exact:true}).click();
  await poll(s=>s.projects[0].canvases.every((slide,i)=>fontFor(slide,headingIds[i])===fontFor(project.canvases[i],headingIds[i])));
  if(!await tools().isVisible())await element(heading.id).tap();

  await tools().getByRole('button',{name:'Position',exact:true}).click();const panel=page.getByRole('region',{name:'Position controls',exact:true});await panel.waitFor();
  assert.equal(await tools().getByRole('button',{name:'Position',exact:true}).getAttribute('aria-expanded'),'true');
  await page.waitForFunction(()=>{const button=document.querySelector('button[aria-label="Position"]');return button&&getComputedStyle(button).backgroundColor!=='rgb(255, 255, 255)';});
  assert.notEqual(await tools().getByRole('button',{name:'Position',exact:true}).evaluate(el=>getComputedStyle(el).backgroundColor),'rgb(255, 255, 255)');
  assert.equal(await panel.getByRole('textbox').count(),0);assert.equal(await panel.getByRole('combobox').count(),0);assert.equal(await panel.locator('input').count(),0);assert.equal(await panel.getByRole('button',{name:/Scroll tools/}).count(),0);
  for(const name of ['Move forward one layer','Move backward one layer','Bring to front','Send to back','Align left to slide','Centre horizontally on slide','Align right to slide','Align top to slide','Centre vertically on slide','Align bottom to slide','Nudge left','Nudge right','Nudge up','Nudge down'])assert.equal(await panel.getByRole('button',{name,exact:true}).count(),1);
  await tools().getByRole('button',{name:'Font size',exact:true}).tap();const sizePanel=page.getByRole('region',{name:'Size controls',exact:true});assert.equal(await sizePanel.locator('.mobile-library-expand').count(),0);await sizePanel.getByRole('button',{name:'Increase Text size',exact:true}).tap();await poll(s=>s.projects[0].canvases[0].elements.find(e=>e.id===heading.id).fontSize===heading.fontSize+1);await sizePanel.getByRole('button',{name:'Decrease Text size',exact:true}).tap();await poll(s=>s.projects[0].canvases[0].elements.find(e=>e.id===heading.id).fontSize===heading.fontSize);await page.screenshot({path:path.join(outputs,'compact-size-side-value.png')});await tools().getByRole('button',{name:'Position',exact:true}).tap();
  const oldX=heading.x;await panel.getByRole('button',{name:'Nudge right',exact:true}).click();await poll(s=>s.projects[0].canvases[0].elements.find(e=>e.id===heading.id).x===oldX+10);await page.screenshot({path:path.join(outputs,'compact-context-position-mobile.png')});
  const beforeLayerOrder=(await snapshot()).projects[0].canvases[0].elements.map(e=>e.id);
  assert(beforeLayerOrder.length>=3);
  const previousIndex=beforeLayerOrder.indexOf(heading.id);
  const layerActions=panel.getByRole('group',{name:'Layer order',exact:true});
  if(previousIndex!==beforeLayerOrder.length-1){
    await layerActions.getByRole('button',{name:'Bring to front',exact:true}).tap();
    await poll(s=>s.projects[0].canvases[0].elements.at(-1).id===heading.id);
  }
  await layerActions.getByRole('button',{name:'Move backward one layer',exact:true}).tap();
  const stepped=await poll(s=>s.projects[0].canvases[0].elements.at(-2).id===heading.id);
  await layerActions.getByRole('button',{name:'Send to back',exact:true}).tap();
  const sentBack=await poll(s=>s.projects[0].canvases[0].elements[0].id===heading.id);
  assert.deepEqual(sentBack.projects[0].canvases[0].elements.slice(1).map(e=>e.id),
    stepped.projects[0].canvases[0].elements.filter(e=>e.id!==heading.id).map(e=>e.id));
  for(let n=0;n<(previousIndex===beforeLayerOrder.length-1?2:3);n++)
    await page.getByRole('button',{name:'Undo',exact:true}).click();
  await poll(s=>s.projects[0].canvases[0].elements.every((e,i)=>e.id===beforeLayerOrder[i]));
  if(!await tools().isVisible())await element(heading.id).tap();

  await tools().getByRole('button',{name:'Duplicate element',exact:true}).tap();let saved=await poll(s=>s.projects[0].canvases[0].elements.length===cover.elements.length+1);const duplicate=saved.projects[0].canvases[0].elements.at(-1);assert.equal(duplicate.text,heading.text);
  await tools().getByRole('button',{name:'Delete element',exact:true}).tap();await poll(s=>s.projects[0].canvases[0].elements.length===cover.elements.length);await page.getByRole('button',{name:'Undo',exact:true}).click();await poll(s=>s.projects[0].canvases[0].elements.some(e=>e.id===duplicate.id));
  await element(duplicate.id).tap();await tools().getByRole('button',{name:'Done selecting',exact:true}).tap();assert.equal(await tools().count(),0);
  await element(duplicate.id).tap();await tools().getByRole('button',{name:'Delete element',exact:true}).tap();await poll(s=>s.projects[0].canvases[0].elements.length===cover.elements.length);
  await page.getByRole('button',{name:'Select brand logo',exact:true}).tap();await tools().waitFor();assert.equal(await tools().getByRole('button',{name:'Replace artwork',exact:true}).count(),1);await tools().getByRole('button',{name:'Size',exact:true}).tap();const oldSize=(await snapshot()).projects[0].canvases[0].elements.find(e=>e.brandSlot==='logo').w;await page.getByRole('button',{name:'Increase Image size',exact:true}).tap();await poll(s=>s.projects[0].canvases[0].elements.find(e=>e.brandSlot==='logo').w===oldSize+2);await page.getByRole('button',{name:'Decrease Image size',exact:true}).tap();await poll(s=>s.projects[0].canvases[0].elements.find(e=>e.brandSlot==='logo').w===oldSize);assert.equal(await page.getByRole('slider',{name:'Image size',exact:true}).count(),1);assert.equal(await tools().getByRole('button',{name:'Position',exact:true}).count(),1);assert.equal(await tools().getByRole('button',{name:'Opacity',exact:true}).count(),1);await page.screenshot({path:path.join(outputs,'polished-image-ribbon-mobile.png')});await tools().getByRole('button',{name:'Done selecting',exact:true}).tap();
  const main=page.getByRole('toolbar',{name:'Page tools',exact:true});assert.equal(await main.getByRole('button').count(),6);assert.deepEqual(await main.getByRole('button').evaluateAll(els=>els.map(el=>el.getAttribute('aria-label'))),['Paste onto canvas','Text','Images','Illustrations','Elements','Design actions']);assert.equal(await page.getByRole('button',{name:'Layers',exact:true}).count(),1);
  assert.equal(await main.getByRole('button',{name:'Text',exact:true}).evaluate(el=>getComputedStyle(el).flexDirection),'column');

  for(const width of [320,390]){await page.setViewportSize({width,height:844});for(const button of await main.getByRole('button').all()){const box=await button.boundingBox();assert(box.x>=0&&box.x+box.width<=width);assert(box.width>=32);assert(box.height>=32);}assert.equal(await main.locator('[data-ribbon-scroll]').evaluate(el=>el.scrollWidth>el.clientWidth),false);}
  await main.getByRole('button',{name:'Images',exact:true}).tap();
  const imageStrip=page.getByRole('region',{name:'Images controls',exact:true});
  await imageStrip.waitFor();
  await imageStrip.getByRole('button',{name:'Expand Images library',exact:true}).tap();
  const imageLibrary=page.getByRole('dialog',{name:'Images library',exact:true});
  assert((await imageLibrary.boundingBox()).height<=422.5);
  await imageLibrary.getByRole('button',{name:'Collapse Images library',exact:true}).tap();
  await imageStrip.getByRole('button',{name:'Expand Images library',exact:true}).tap();
  await page.mouse.click(12,100);
  assert.equal(await imageLibrary.count(),0);
  assert.equal(await imageStrip.count(),0);

  await main.getByRole('button',{name:'Images',exact:true}).tap();await page.locator('.mobile-insert-preview input[type=file]').setInputFiles(path.join(repo,'assets/wpr-logo.png'));await poll(s=>s.uploads?.length>0);await page.getByRole('button',{name:'Use image 1',exact:true}).tap();await tools().waitFor();let imageState=await poll(s=>s.projects[0].canvases[0].elements.length===cover.elements.length+1);const imageId=imageState.projects[0].canvases[0].elements.at(-1).id;assert.equal(await page.locator('.sheet').count(),0);assert.equal(await tools().getByRole('button',{name:'Edit words',exact:true}).count(),0);await tools().getByRole('button',{name:'Image fit',exact:true}).tap();await page.getByRole('button',{name:'Fit whole image',exact:true}).tap();await poll(s=>s.projects[0].canvases[0].elements.find(e=>e.id===imageId).imageFit==='contain');await tools().getByRole('button',{name:'Delete element',exact:true}).tap();await poll(s=>s.projects[0].canvases[0].elements.length===cover.elements.length);
  await main.getByRole('button',{name:'Illustrations',exact:true}).tap();
  const artwork=page.getByRole('dialog',{name:'Illustrations library',exact:true});
  await artwork.waitFor();
  await artwork.getByRole('button',{name:'Back to Elements',exact:true}).tap();
  await page.getByRole('toolbar',{name:'Elements choices',exact:true}).getByRole('button',{name:'Illustrations',exact:true}).tap();
  await artwork.waitFor();
  assert.equal(await page.getByRole('region',{name:'Illustrations controls',exact:true}).count(),0);
  const choices=artwork.getByRole('button',{name:/^Add /});
  for(const i of [0,1]){
    await choices.nth(i).tap();
    await artwork.getByText((i+1)+' added to this slide',{exact:true}).waitFor();
    await poll(s=>s.projects[0].canvases[0].elements.length===cover.elements.length+i+1);
    assert(await artwork.isVisible(),'Inserting an illustration leaves the drawer open');
  }
  await artwork.getByRole('button',{name:'Done adding illustrations',exact:true}).tap();
  await artwork.waitFor({state:'hidden'});
  await tools().waitFor();
  assert.equal(await tools().getByRole('button',{name:'Flip',exact:true}).count(),1);
  const inserted=(await snapshot()).projects[0].canvases[0].elements.slice(-2);
  assert.notEqual(inserted[0].stickerId,inserted[1].stickerId);
  for(const illustration of inserted){
    const source=await page.evaluate(id=>FLORAL_STICKERS.find(a=>a.id===id),illustration.stickerId);
    if(!source.crop)assert.equal(illustration.src,source.src);
  }
  for(const remaining of [1,0]){
    await page.getByRole('button',{name:'Undo',exact:true}).click();
    await poll(s=>s.projects[0].canvases[0].elements.length===cover.elements.length+remaining);
  }
  await main.getByRole('button',{name:'Elements',exact:true}).tap();await page.getByRole('toolbar',{name:'Elements choices',exact:true}).getByRole('button',{name:'Shapes',exact:true}).tap();assert.equal(await page.getByRole('region',{name:'Shapes controls',exact:true}).locator('.mobile-library-expand').count(),0);await page.getByRole('button',{name:'Square',exact:true}).tap();await tools().waitFor();let shapeState=await poll(s=>s.projects[0].canvases[0].elements.length===cover.elements.length+1);const shapeId=shapeState.projects[0].canvases[0].elements.at(-1).id;
  await tools().getByRole('button',{name:'Stroke width',exact:true}).tap();let shapePanel=page.getByRole('region',{name:'Stroke controls',exact:true});await shapePanel.getByRole('spinbutton',{name:'Stroke width value',exact:true}).fill('8');await shapePanel.getByRole('spinbutton').press('Tab');await poll(s=>s.projects[0].canvases[0].elements.find(e=>e.id===shapeId).strokeWidth===8);assert.equal(await shapePanel.locator('.mobile-library-expand').count(),0);
  await tools().getByRole('button',{name:'Corner rounding',exact:true}).tap();shapePanel=page.getByRole('region',{name:'Corners controls',exact:true});await shapePanel.getByRole('spinbutton').fill('48');await shapePanel.getByRole('spinbutton').press('Tab');await poll(s=>s.projects[0].canvases[0].elements.find(e=>e.id===shapeId).radius===48);await page.screenshot({path:path.join(outputs,'compact-shape-corners.png')});
  await tools().getByRole('button',{name:'Stroke colour',exact:true}).tap();const strokeStrip=page.getByRole('region',{name:'Stroke controls',exact:true});await strokeStrip.getByRole('button',{name:'Stroke #000000',exact:true}).tap();await poll(s=>s.projects[0].canvases[0].elements.find(e=>e.id===shapeId).stroke==='#000000');await strokeStrip.getByRole('button',{name:'Expand Stroke library',exact:true}).tap();const strokeDrawer=page.getByRole('dialog',{name:'Stroke library',exact:true});await strokeDrawer.waitFor();assert.equal(await strokeDrawer.getByText('Fill',{exact:true}).count(),0);await strokeDrawer.getByRole('button',{name:'Collapse Stroke library',exact:true}).tap();await tools().getByRole('button',{name:'Delete element',exact:true}).tap();await poll(s=>s.projects[0].canvases[0].elements.length===cover.elements.length);
  await main.getByRole('button',{name:'Elements',exact:true}).tap();await page.getByRole('toolbar',{name:'Elements choices',exact:true}).getByRole('button',{name:'Shapes',exact:true}).tap();await page.getByRole('button',{name:'Circle',exact:true}).tap();await tools().waitFor();assert.equal(await tools().getByRole('button',{name:'Fill colour',exact:true}).count(),1);await tools().getByRole('button',{name:'Delete element',exact:true}).tap();await poll(s=>s.projects[0].canvases[0].elements.length===cover.elements.length);
  await main.getByRole('button',{name:'Elements',exact:true}).tap();await page.getByRole('toolbar',{name:'Elements choices',exact:true}).getByRole('button',{name:'Frames',exact:true}).tap();await page.getByRole('button',{name:'Rounded',exact:true}).tap();await page.getByRole('button',{name:'Cancel photo selection',exact:true}).click();await tools().waitFor();assert.equal(await tools().getByRole('button',{name:'Frame',exact:true}).count(),1);await tools().getByRole('button',{name:'Delete element',exact:true}).tap();await poll(s=>s.projects[0].canvases[0].elements.length===cover.elements.length);
  await main.getByRole('button',{name:'Text',exact:true}).tap();await page.getByRole('button',{name:'Body text',exact:true}).tap();await tools().waitFor();let textState=await poll(s=>s.projects[0].canvases[0].elements.length===cover.elements.length+1);const newText=textState.projects[0].canvases[0].elements.at(-1);assert.equal(newText.__role,'body');assert.equal(await page.locator('.sheet').count(),0);assert.equal(await tools().getByRole('button',{name:'Edit words',exact:true}).count(),1);
  await tools().getByRole('button',{name:'Delete element',exact:true}).tap();await poll(s=>s.projects[0].canvases[0].elements.length===cover.elements.length);
  await page.getByRole('button',{name:/^View all slides/}).tap();await page.getByRole('region',{name:'Slides',exact:true}).waitFor();assert.equal(await page.getByRole('dialog',{name:'Slides',exact:true}).count(),0);await page.getByRole('button',{name:'Close slides',exact:true}).tap();await page.locator('[data-canvas-bg]').tap({position:{x:15,y:15}});
  await main.getByRole('button',{name:'Design actions',exact:true}).tap();await page.getByRole('button',{name:'AI',exact:true}).tap();assert.equal(await page.locator('.sheet').count(),0);const aiStrip=page.getByRole('region',{name:'AI controls',exact:true});assert((await aiStrip.boundingBox()).height<100);assert.equal(await aiStrip.locator('.mobile-library-expand').count(),0);const aiAction=aiStrip.getByRole('button',{name:'Improve text',exact:true});assert((await aiAction.boundingBox()).width>90);assert.equal(await main.getByRole('button',{name:'AI',exact:true}).count(),0);await page.screenshot({path:path.join(outputs,'compact-ai-strip.png')});await page.getByRole('combobox',{name:'AI text target',exact:true}).selectOption(heading.id);
  await page.evaluate(()=>{window.aiGenerate=async()=> 'A reviewed suggestion';});await page.getByRole('button',{name:'Improve text',exact:true}).tap();await page.getByRole('button',{name:'Apply wording',exact:true}).waitFor();assert((await page.getByRole('dialog',{name:'Review wording',exact:true}).boundingBox()).height<=422.5);assert.equal((await snapshot()).projects[0].canvases[0].elements.find(e=>e.id===heading.id).text,heading.text);await page.getByRole('button',{name:'Keep current',exact:true}).tap();assert.equal((await snapshot()).projects[0].canvases[0].elements.find(e=>e.id===heading.id).text,heading.text);
  await page.getByRole('button',{name:'Improve text',exact:true}).tap();await page.getByRole('button',{name:'Apply wording',exact:true}).tap();await poll(s=>s.projects[0].canvases[0].elements.find(e=>e.id===heading.id).text==='A reviewed suggestion');
  await tools().getByRole('button',{name:'Done selecting',exact:true}).tap();await page.locator('[data-canvas-bg]').tap({position:{x:15,y:15}});const bg=page.getByRole('toolbar',{name:'Slide tools',exact:true});await bg.waitFor();assert.equal(await bg.getByRole('button',{name:'Duplicate element',exact:true}).count(),0);assert.equal(await bg.getByRole('button',{name:'Delete element',exact:true}).count(),0);await page.screenshot({path:path.join(outputs,'seven-tabs-background.png')});await bg.getByRole('button',{name:'Background fill',exact:true}).tap();await page.getByRole('region',{name:'Background fill controls',exact:true}).waitFor();const bgStrip=page.getByRole('region',{name:'Background fill controls',exact:true});await bgStrip.getByRole('button',{name:'Background gradient 1',exact:true}).tap();await poll(s=>s.projects[0].canvases[0].bg.type==='gradient');await bgStrip.getByRole('button',{name:'Expand Background fill library',exact:true}).tap();const bgDrawer=page.getByRole('dialog',{name:'Background library',exact:true});assert((await bgDrawer.boundingBox()).height<=422.5);const bgFooter=await bgDrawer.locator('header').boundingBox();await bgDrawer.locator('.mobile-library-drawer-body').evaluate(el=>el.scrollTop=el.scrollHeight);assert.equal((await bgDrawer.locator('header').boundingBox()).y,bgFooter.y);await page.screenshot({path:path.join(outputs,'half-screen-backgrounds.png')});await bgDrawer.getByRole('button',{name:'Collapse Background library',exact:true}).tap();await bg.getByRole('button',{name:'Background fill',exact:true}).tap();await bg.getByRole('button',{name:'Background image',exact:true}).tap();await page.getByRole('button',{name:'Use background image 1',exact:true}).tap();await poll(s=>s.projects[0].canvases[0].bg.type==='image');
  // Verify actual PNG output, including editable-logo and closing-footer geometry.
  for(const [index,name] of [[0,'clean-cover-export'],[1,'plain-middle-export'],[4,'closing-export']]){
   const data=await page.evaluate(async canvas=>{const blob=await rasterizeDesign(canvas);return await new Promise(resolve=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.readAsDataURL(blob);});},project.canvases[index]);
   assert(data.startsWith('data:image/png'));fs.writeFileSync(path.join(outputs,name+'.png'),Buffer.from(data.split(',')[1],'base64'));
  }
  assert.deepEqual(errors,[]);console.log('PASS: compact main/context ribbons at 390/320px; all tools accessible without More/scroll arrows; fixed icon actions and prominent tick; layer/alignment/nudge actions with fixed step; duplicate/delete/Undo/Done; image tools; real cover/middle/closing PNG exports.');
 }catch(e){await page.screenshot({path:path.join(outputs,'ribbon-layout-failure.png')});console.error(errors);throw e;}finally{await browser.close();}
}
main().catch(e=>{console.error(e);process.exitCode=1;});
