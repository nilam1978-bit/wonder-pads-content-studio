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
  async function poll(fn){for(let i=0;i<150;i++){const s=await saved();if(s&&fn(s))return s;await page.waitForTimeout(100);}throw Error('Saved state did not settle.');}
  await page.getByRole('button',{name:'Create a post',exact:true}).click();const tabs=page.getByRole('navigation',{name:'Starting point',exact:true});
  assert.equal(await tabs.getByRole('button',{name:'Library',exact:true}).getAttribute('aria-pressed'),'true');
  await tabs.getByRole('button',{name:'Write',exact:true}).click();await page.locator('#cw-source').fill('Keep my unfinished writing draft.');await poll(s=>s.contentDraft?.source==='Keep my unfinished writing draft.');
  await tabs.getByRole('button',{name:'Library',exact:true}).click();await page.getByRole('combobox',{name:'Topic',exact:true}).selectOption('qa-website');
  await page.getByRole('combobox',{name:'Format',exact:true}).selectOption('Reel');
  await page.getByRole('searchbox',{name:'Search posts',exact:true}).fill('no-library-post-matches-this-query');
  await page.getByRole('button',{name:'Clear filters',exact:true}).click();
  assert.equal(await page.getByRole('combobox',{name:'Topic',exact:true}).inputValue(),'all');
  assert.equal(await page.getByRole('combobox',{name:'Format',exact:true}).inputValue(),'');
  assert.equal(await page.getByRole('searchbox',{name:'Search posts',exact:true}).inputValue(),'');
  await page.getByRole('combobox',{name:'Topic',exact:true}).selectOption('qa-website');
  await page.getByRole('searchbox',{name:'Search posts',exact:true}).fill('Q&A 02');await page.locator('.ready-library-grid>button').first().click();
  assert.equal(await page.locator('.library-reading').count(),1);
  assert.equal(await page.getByText('Preparation notes',{exact:true}).count(),0);
  assert.equal(await page.getByText('Organise this post',{exact:true}).count(),0);
  await page.getByRole('button',{name:'Post options',exact:true}).click();
  await page.getByRole('button',{name:'Edit words',exact:true}).click();await page.getByRole('textbox',{name:'Supporting text',exact:true}).first().fill('My inline library correction.');
  let state=await poll(s=>s.calendar.some(p=>p.qaNumber===2&&p.slides[0].body==='My inline library correction.'));const post=state.calendar.find(p=>p.qaNumber===2),count=post.slides.length;
  await page.getByRole('button',{name:'Put on canvas',exact:true}).click();await page.getByRole('button',{name:'Preview and download',exact:true}).waitFor();
  state=await poll(s=>s.projects.some(p=>p.contentEntryId===post.id));const project=state.projects.find(p=>p.contentEntryId===post.id),ids=project.canvases.map(c=>c.id);
  assert.equal(project.canvases.length,count);assert(project.canvases[0].elements.some(e=>e.text==='My inline library correction.'));assert.equal(state.contentDraft.source,'Keep my unfinished writing draft.');assert.equal(await page.getByText('Pick your style',{exact:true}).count(),0);
  await page.getByRole('button',{name:'Preview and download',exact:true}).click();const preview=page.getByRole('region',{name:'Preview and download',exact:true});
  assert.equal(await preview.locator('.preview-image').count(),1);assert.equal(await page.getByRole('button',{name:'Resize as a copy',exact:true}).count(),0);assert.equal(await preview.locator('textarea').count(),0);
  await page.screenshot({path:path.join(output,'compact-preview-mobile.png')});
  // Observe the exact slides passed to native save and each file-export path.
  await page.evaluate(()=>{window.exportsSeen=[];window.photosSeen=[];window.clipboardText='';Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async text=>{window.clipboardText=text;}}});exportCanvases=async(pages,format)=>{window.exportsSeen.push({ids:pages.map(p=>p.id),format});};prepareImageFiles=async(pages,format,name)=>{window.photosSeen.push(pages.map(p=>p.id));return pages.map((p,i)=>new File(['mock'],'slide-'+i+'.png',{type:'image/png'}));};Object.defineProperty(navigator,'share',{configurable:true,value:async ({files})=>{window.sharedCount=files.length;}});Object.defineProperty(navigator,'canShare',{configurable:true,value:()=>true});});
  await preview.getByRole('button',{name:'Copy caption',exact:true}).click();assert.equal(await page.evaluate(()=>window.clipboardText),project.caption);
  await preview.getByRole('button',{name:'Edit caption',exact:true}).click();await preview.getByRole('textbox',{name:'Edit caption',exact:true}).fill('My revised caption.\n#WonderPads');await preview.getByRole('button',{name:'Save caption',exact:true}).click();await poll(s=>s.projects.find(p=>p.id===project.id)?.caption==='My revised caption.\n#WonderPads');await preview.getByRole('button',{name:'Copy caption',exact:true}).click();assert.equal(await page.evaluate(()=>window.clipboardText),'My revised caption.\n#WonderPads');
  const exportSelected=async(format,expected)=>{await preview.getByRole('button',{name:'Other downloads',exact:true}).click();const dialog=page.getByRole('dialog',{name:'Other downloads',exact:true});await dialog.getByRole('combobox',{name:'Download format',exact:true}).selectOption(format);await dialog.getByRole('button',{name:'Download',exact:true}).click();assert.deepEqual(await page.evaluate(()=>window.exportsSeen.at(-1)),{ids:expected,format});await dialog.getByRole('button',{name:'Close downloads',exact:true}).click();};
  await exportSelected('png',ids);
  await preview.getByRole('button',{name:'Next preview slide',exact:true}).click();await preview.getByRole('button',{name:'This slide',exact:true}).click();await exportSelected('jpg',[ids[1]]);
  await preview.getByRole('button',{name:'Custom',exact:true}).click();const choices=preview.getByRole('group',{name:'Choose slides',exact:true});await choices.getByRole('checkbox',{name:'Slide 1',exact:true}).check();await exportSelected('svg',[ids[0],ids[1]]);await exportSelected('pdf',[ids[0],ids[1]]);
  await preview.getByRole('button',{name:'Save to Photos',exact:true}).click();await preview.getByRole('button',{name:'Open share sheet',exact:true}).waitFor();assert.deepEqual(await page.evaluate(()=>window.photosSeen.at(-1)),[ids[0],ids[1]]);await preview.getByRole('button',{name:'Open share sheet',exact:true}).click();assert.equal(await page.evaluate(()=>window.sharedCount),2);
  await choices.getByRole('checkbox',{name:'Slide 1',exact:true}).uncheck();await choices.getByRole('checkbox',{name:'Slide 2',exact:true}).uncheck();assert(await preview.getByRole('button',{name:'Save to Photos',exact:true}).isDisabled());assert(await preview.getByRole('button',{name:'Other downloads',exact:true}).isDisabled());
  await preview.getByRole('button',{name:'This slide',exact:true}).click();await page.evaluate(()=>Object.defineProperty(navigator,'canShare',{configurable:true,value:()=>false}));await preview.getByRole('button',{name:'Save to Photos',exact:true}).click();await preview.getByRole('img',{name:'Photo ready to save 1',exact:true}).waitFor();
  for(const width of [320,390,1280]){await page.setViewportSize({width,height:844});assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false,'No horizontal overflow at '+width);}
  await page.setViewportSize({width:390,height:844});await preview.getByRole('button',{name:'Edit slide',exact:true}).click();await page.getByRole('button',{name:'Preview and download',exact:true}).waitFor();state=await saved();assert.equal(state.projects.find(p=>p.id===project.id).activeCanvasId,ids[1]);
  await page.reload();await page.getByRole('button',{name:'Preview and download',exact:true}).waitFor({timeout:60000});state=await saved();assert.equal(state.projects.find(p=>p.id===project.id).caption,'My revised caption.\n#WonderPads');
  await page.getByRole('button',{name:'Back to Library post',exact:true}).click();
  await page.getByRole('heading',{name:/Q&A 02/}).waitFor();
  await page.getByRole('button',{name:'Back to all posts',exact:true}).click();
  await page.getByRole('searchbox',{name:'Search posts',exact:true}).fill('disadvantages of cloth pads');
  await page.locator('.ready-library-grid').getByRole('button',{name:/Q&A 37/}).click();
  await page.getByRole('button',{name:'Repurpose this post',exact:true}).click();
  const ideaField=page.getByRole('textbox',{name:'Your idea',exact:true});
  assert.match(await ideaField.inputValue(),/What are the disadvantages of cloth pads/);
  await page.getByRole('button',{name:'Back to Library post',exact:true}).click();
  await page.getByRole('heading',{name:/Q&A 37/}).waitFor();
  await page.getByRole('button',{name:'Back to all posts',exact:true}).click();
  await page.getByRole('navigation',{name:'Starting point',exact:true}).getByRole('button',{name:'Repurpose',exact:true}).click();
  await page.getByRole('button',{name:'Choose from Library',exact:true}).click();
  const picker=page.getByRole('dialog',{name:'Choose from Library',exact:true});
  await picker.getByRole('searchbox',{name:'Search posts',exact:true}).fill('disadvantages of cloth pads');
  await picker.getByRole('button',{name:/Q&A 37/}).click();
  assert.match(await ideaField.inputValue(),/What are the disadvantages of cloth pads/);
  await poll(s=>s.repurposeIdeas?.filter(idea=>idea.libraryPostId==='wp-website-qa-37').length===1);
  assert.deepEqual(errors,[]);console.log('PASS: Home Create a post opens Library tab; Write draft preserved; inline library correction goes straight to canvas with exact Q&A slides; compact preview, All/current/custom scope across PNG/JPEG/PDF/SVG and Photos, caption copy/edit persistence, share and fallback, empty selection, Edit slide and 320/390/1280px fit.');
 }catch(error){console.error(errors);await page.screenshot({path:path.join(output,'library-preview-failure.png')});throw error;}finally{await browser.close();await new Promise(resolve=>server.close(resolve));}
}
main().catch(error=>{console.error(error);process.exitCode=1;});
