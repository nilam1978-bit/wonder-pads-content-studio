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
  const library=async()=>{await page.getByRole('button',{name:/Start creating/}).first().click();await page.getByRole('button',{name:'Library',exact:true}).click();await page.getByRole('combobox',{name:'Topic',exact:true}).selectOption('qa-website');};
  const saved=()=>page.evaluate(async()=>(await studioStorage.read())?.state);
  const poll=async fn=>{for(let i=0;i<100;i++){const s=await saved();if(s&&fn(s))return s;await page.waitForTimeout(100);}throw Error('State not saved');};
  await library();
  await page.waitForFunction(()=>document.querySelectorAll('.ready-library-grid>button').length===37);
  const titles=await page.locator('.ready-library-grid>button .ready-library-cover').allTextContents();
  assert.equal(titles.length,37);titles.forEach((title,i)=>assert(title.includes('Q&A '+String(i+1).padStart(2,'0')),title));
  let s=await poll(s=>s.calendar.filter(p=>p.qaNumber).length===37);
  await page.getByRole('searchbox',{name:'Search posts',exact:true}).fill('Q&A 02');assert.equal(await page.locator('.ready-library-grid>button').count(),1);
  await page.locator('.ready-library-grid>button').first().click();
  const source=await page.evaluate(()=>window.WONDER_WEBSITE_QA_SOURCE.find(p=>p.title.startsWith('Q&A 02:')));
  assert.equal(await page.locator('.ready-read-slide').count(),source.slides.length);
  await page.getByRole('button',{name:'Use this content · choose a look',exact:true}).click();
  s=await poll(s=>s.contentDraft?.name===source.title);assert.equal(s.contentDraft.slides.length,source.slides.length);
  await page.reload();await page.getByRole('button',{name:'Brand Kit',exact:true}).waitFor({timeout:60000});
  s=await saved();assert.equal(s.calendar.filter(p=>p.qaNumber).length,37);assert.equal(s.contentDraft.name,source.title);
  assert.deepEqual(errors,[]);
  console.log('PASS: real app compiles and boots; all 37 numbered Q&A shown in order; Q2 search, exact slide count, named draft and reload persistence.');
 }catch(error){console.error(errors);throw error;}finally{await browser.close();server.close();}
}
main().catch(error=>{console.error(error);process.exitCode=1;});
