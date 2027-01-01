// Run with Playwright, CONTENT_TEST_VENDOR_DIR and optional CHROME_EXECUTABLE.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const repo=path.resolve(__dirname,'..'),vendor=process.env.CONTENT_TEST_VENDOR_DIR;
if(!vendor)throw Error('Set CONTENT_TEST_VENDOR_DIR to React, ReactDOM and Babel UMD scripts.');
const url='http://127.0.0.1:8771/';
async function main(){
  const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_EXECUTABLE||undefined,args:JSON.parse(process.env.CHROME_ARGS_JSON||'[]')});
  const errors=[];
  async function getPage(viewport){
    const page=await browser.newPage({viewport,isMobile:viewport.width<640,hasTouch:viewport.width<640});
    page.on('pageerror',error=>errors.push(error.message));page.setDefaultTimeout(15000);
    await page.route('https://**',r=>r.abort());
    await page.route(url+'**',async route=>{
      const u=new URL(route.request().url()),file=u.pathname==='/'?'index.html':decodeURIComponent(u.pathname.slice(1));
      const target=file.startsWith('__test-vendor/')?path.join(vendor,file.slice(14)):path.join(repo,file);
      if(!fs.existsSync(target))return route.fulfill({status:404,body:''});
      let body=fs.readFileSync(target);
      if(file==='index.html')body=body.toString().replace(/https:\/\/unpkg.com\/react@[^"\s]+/,'/__test-vendor/react.development.js').replace(/https:\/\/unpkg.com\/react-dom@[^"\s]+/,'/__test-vendor/react-dom.development.js').replace(/https:\/\/unpkg.com\/@babel\/standalone@[^"\s]+/,'/__test-vendor/babel.min.js').replace(/ integrity="[^"]*"/g,'');
      const type=file.endsWith('.html')?'text/html; charset=utf-8':file.endsWith('.css')?'text/css; charset=utf-8':/\.jsx?$/.test(file)?'text/javascript; charset=utf-8':file.endsWith('.svg')?'image/svg+xml':file.endsWith('.webp')?'image/webp':file.endsWith('.png')?'image/png':'application/octet-stream';
      await route.fulfill({status:200,contentType:type,body});
    });
    await page.goto(url);await page.getByRole('button',{name:'Brand Kit',exact:true}).waitFor({timeout:60000});return page;
  }
  async function read(page){return page.evaluate(async()=>(await studioStorage.read())?.state);}
  async function poll(page,predicate){for(let i=0;i<100;i++){let s=await read(page);if(s&&predicate(s))return s;await page.waitForTimeout(100);}throw Error('State not saved');}
  const work=async(page)=>{await page.getByRole('button',{name:'My Work',exact:true}).click();};
  const createQ=async(page,n)=>{
    await page.getByRole('button',{name:'Library',exact:true}).click();
    await page.getByRole('button',{name:'Website Q&A',exact:true}).click();
    await page.getByRole('searchbox',{name:'Search posts'}).fill('Q&A '+n+':');
    await page.locator('article').filter({hasText:new RegExp('Q&A '+n+':')}).getByRole('button').first().click();
    await page.getByRole('button',{name:'Create design',exact:true}).click();
    await page.getByRole('button',{name:'Preview and download'}).waitFor();
    await poll(page,s=>s.projects.some(p=>p.contentEntryId==='wp-website-qa-'+n));
    await page.getByRole('button',{name:'Back to Library post'}).click();
  };
  try{
    const mobile=await getPage({width:390,height:844});
    await createQ(mobile,11);await createQ(mobile,17);
    await work(mobile);
    const before=await poll(mobile,s=>s.projects.length===2);
    assert(!before.preparedQaDrafts20270101);
    await mobile.reload();
    await mobile.getByRole('button',{name:/Open Q&A 18:/}).waitFor({timeout:60000});
    const after=await poll(mobile,s=>s.preparedQaDrafts20270101&&s.projects.length===27);
    for(const prior of before.projects){
      const current=after.projects.find(p=>p.id===prior.id);
      assert.deepEqual(current.canvases,prior.canvases);
      assert.equal(current.caption,prior.caption);
    }
    assert.deepEqual(after.brand,before.brand);
    assert.equal(after.projects.filter(p=>p.contentEntryId==='wp-website-qa-17').length,1);
    await mobile.getByRole('button',{name:/Open Q&A 18:/}).click();
    await mobile.getByRole('button',{name:'Slides, 1 of 4',exact:true}).waitFor();
    assert(await mobile.getByText('Can I use the same pad with different underwear?',{exact:true}).count()>0);
    await mobile.getByRole('button',{name:'Back to studio',exact:true}).click();await work(mobile);
    mobile.on('dialog',d=>d.accept());
    await mobile.getByRole('button',{name:/Delete Q&A 18:/}).click();
    await poll(mobile,s=>s.projects.length===26);
    await mobile.reload();await mobile.getByRole('button',{name:/Open Q&A 19:/}).waitFor({timeout:60000});
    assert.equal(await mobile.getByRole('button',{name:/Open Q&A 18:/}).count(),0);
    assert.equal((await read(mobile)).projects.length,26);
    await mobile.close();
    const desktop=await getPage({width:1280,height:900});await work(desktop);
    const add=desktop.getByRole('button',{name:/Add prepared Q&A 17–37 drafts/});await add.waitFor();
    await add.click();const prepared=await poll(desktop,s=>s.projects.length===21&&s.preparedQaDrafts20270101);
    assert.equal(prepared.projects.reduce((n,p)=>n+p.canvases.length,0),84);
    assert.equal(await add.count(),0);
    await desktop.getByRole('button',{name:/Open Q&A 37:/}).waitFor();
    await desktop.reload();await desktop.getByRole('button',{name:/Open Q&A 37:/}).waitFor({timeout:60000});
    assert.equal((await read(desktop)).projects.length,21);
    assert.deepEqual(errors,[]);
    console.log('PASS: mobile upgrade adds both missing Q&A batches without modifying existing Q11/Q17 or Brand Kit; fresh desktop opt-in adds 21 editable carousels; deletion survives reload.');
  }finally{await browser.close();}
}
main().catch(e=>{console.error(e);process.exitCode=1;});
