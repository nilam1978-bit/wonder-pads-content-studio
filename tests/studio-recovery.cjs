// node tests/studio-recovery.cjs — exercise the provider's actual effects without a browser.
const assert=require('node:assert/strict');
const vm=require('node:vm');
const src=require('node:fs').readFileSync(require.resolve('../editor-utils.jsx'),'utf8');
const code=src.slice(src.indexOf('function studioSnapshot'),src.indexOf('  if(readFailed||state.loadFailed)'))+
  'return {flush,readFailed,ready,pending};}';
const tick=()=>new Promise(resolve=>setImmediate(resolve));
function mount(read,write){
  let clock=0,index=0,slots=[],effects=[],events={},timers=new Map(),serial=0;
  let state={projects:[],saveStatus:'idle'};
  const dispatch=a=>{state={...state,...a.state,...(a.status?{saveStatus:a.status}:{})}};
  const effect=(fn,deps)=>{
    const j=index++,prev=slots[j];
    if(!prev||deps.some((d,i)=>d!==prev[i])){slots[j]=deps;effects.push(fn);}
  };
  const target={addEventListener:(k,f)=>events[k]=f,visibilityState:'hidden'};
  const env={
    studioStorage:{read,write},studioSaveError:e=>e.message,now:()=>clock,
    useState:v=>{const j=index++;return [slots[j]??v,x=>slots[j]=x]},
    useReducer:()=>[state,dispatch],initialState:()=>({}),useRef:v=>slots[index++]??={current:v},
    useCallback:f=>slots[index++]??=f,useEffect:effect,React:{useLayoutEffect:effect},
    setTimeout:(f,d)=>{timers.set(++serial,{f,at:clock+d});return serial;},clearTimeout:id=>timers.delete(id),
    document:target,window:target,sessionStorage:{getItem:()=>null,removeItem(){}},
    console:{warn(){},error(){}},normalizeAppProse:s=>s,defaultBrand:()=>({handles:[]}),
    defaultCarousel:()=>({}),defaultVocab:()=>[],defaultCopyBlocks:()=>[],defaultProducts:()=>[],defaultLaunchAngles:()=>[],
    refreshStockHookLogos(){},reducer(){throw Error('Invalid edit')}
  };
  vm.runInNewContext(code,env);
  function render(){index=0;const api=env.StoreProvider({});effects.splice(0).forEach(f=>f());return api;}
  render();
  return {render,events,env,state:()=>state,edit:n=>{state={...state,projects:[n]};render();},
    advance:async ms=>{clock+=ms;for(const [id,t] of timers)if(t.at<=clock){timers.delete(id);t.f();}await tick();}};
}
(async()=>{
  let writes=[],release,fail=false;
  const read=async()=>({revision:7,state:{projects:[],brand:{handles:[]}}});
  const app=mount(read,async(s,r)=>{
    writes.push([s.projects[0],r]);
    if(fail)throw Error('Storage full');
    if(writes.length===1)await new Promise(ok=>release=ok);
    return r+1;
  });
  await tick();assert(app.render().ready);
  for(let i=0;i<20;i++){app.edit(i);await app.advance(100);}
  assert.equal(app.state().saveStatus,'saving');
  assert.deepEqual(writes,[[19,7]]);
  app.edit(20);release();await tick();
  assert.deepEqual(writes,[[19,7],[20,8]]);
  assert.equal(app.state().saveStatus,'saved');
  fail=true;app.edit(21);await app.events.pagehide();
  assert.equal(app.state().saveStatus,'error');
  assert.equal(app.render().pending.current.projects[0],21);
  fail=false;await app.render().flush();
  assert.deepEqual(writes.slice(-2),[[21,9],[21,9]]);
  app.edit(22);app.events.visibilitychange();await tick();
  app.edit(23);await app.events.freeze();
  assert.deepEqual(writes.slice(-2),[[22,10],[23,11]]);
  const failed=app.env.studioReducer(app.state(),{type:'edit'});
  assert(failed.editFailed);assert.equal(failed.projects,app.state().projects);
  assert(!('editFailed' in app.env.studioSnapshot(failed)));
  for(const broken of [async()=>{throw Error('read failed')},async()=>({revision:2,state:{}})]){
    const bad=mount(broken,()=>writes.push('unexpected'));
    await tick();assert(bad.render().readFailed);assert(!bad.render().ready);
    await bad.advance(3000);assert(!writes.includes('unexpected'));
  }
  console.log('Checkpoints, serial writes, retry, lifecycle, edit and read failures passed');
})().catch(e=>{console.error(e);process.exitCode=1});
