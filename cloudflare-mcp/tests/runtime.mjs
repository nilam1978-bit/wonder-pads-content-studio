// Run after npm run build; uses local Workers, KV and R2 only.
import {Miniflare,convertV4MiniflareOptions} from 'miniflare';import assert from 'node:assert/strict';
const mf=new Miniflare(convertV4MiniflareOptions({modules:true,scriptPath:'dist/index.js',compatibilityDate:'2026-12-02',compatibilityFlags:['nodejs_compat','global_fetch_strictly_public'],kvNamespaces:['OAUTH_KV'],r2Buckets:['DESIGNS'],bindings:{MCP_RESOURCE:'https://studio.example/mcp',STUDIO_OWNER_LOGIN:'nilam1978-bit'},cf:false}));
try{
 const response=await mf.dispatchFetch('https://studio.example/mcp',{method:'POST',headers:{'Content-Type':'application/json',Accept:'application/json, text/event-stream'},body:JSON.stringify({jsonrpc:'2.0',id:1,method:'tools/list'})});
 assert.equal(response.status,401);assert(response.headers.get('WWW-Authenticate')?.includes('oauth-protected-resource'));
 const forged=await mf.dispatchFetch('https://studio.example/mcp',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer forged',Accept:'application/json, text/event-stream'},body:'{"jsonrpc":"2.0","id":1,"method":"tools/list"}'});assert.equal(forged.status,401);
 const metadataUrl=response.headers.get('WWW-Authenticate').match(/resource_metadata="([^"]+)"/)[1];
 const metadata=await mf.dispatchFetch(metadataUrl);assert.equal(metadata.status,200);assert.equal((await metadata.json()).resource,'https://studio.example/mcp');
 const callback=await mf.dispatchFetch('https://studio.example/callback?state=forged&code=forged');assert.equal(callback.status,400);
 console.log('PASS: actual Workers runtime blocks missing/forged tokens, serves OAuth discovery and rejects a forged callback state.');
}finally{await mf.dispose();}
