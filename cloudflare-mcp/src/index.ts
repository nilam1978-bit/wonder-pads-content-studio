import { env } from 'cloudflare:workers';
import OAuthProvider from '@cloudflare/workers-oauth-provider';
import { McpServer } from '@modelcontextprotocol/server';
import { createMcpHandler, getMcpAuthContext } from 'agents/mcp/server';
import { z } from 'zod';
import { GitHubHandler } from './github-handler';
import { designKey, ownerPrefix, saveDesign } from './design-store.js';
import type { Props } from './utils';
const result=(data:unknown)=>({content:[{type:'text' as const,text:JSON.stringify(data)}]});
function createServer(){
  const server=new McpServer({name:'Wonder Pads Content Studio',version:'1.0.0'});
  const props=getMcpAuthContext()?.props as Props|undefined;
  const owner=props?.login;
  if(!owner||owner.toLowerCase()!==env.STUDIO_OWNER_LOGIN?.toLowerCase())throw Error('Studio owner authorization required');
  server.registerTool('list_designs',{description:'List cloud design copies explicitly saved to this private studio. Browser-only designs are not automatically uploaded.',inputSchema:z.object({cursor:z.string().optional()}),annotations:{readOnlyHint:true}},async({cursor})=>{
    const page=await env.DESIGNS.list({prefix:ownerPrefix(owner),limit:50,cursor,include:['customMetadata']});
    return result({designs:page.objects.map(object=>({id:object.key.split('/').pop()!.replace(/\.json$/,''),name:object.customMetadata?.name,version:object.etag,updatedAt:object.uploaded})),cursor:page.truncated?page.cursor:null});
  });
  server.registerTool('get_design',{description:'Read an editable cloud design copy. Includes the current version required to save changes.',inputSchema:z.object({id:z.string()}),annotations:{readOnlyHint:true}},async({id})=>{
    const object=await env.DESIGNS.get(designKey(owner,id));if(!object)return {...result({error:'Cloud design not found'}),isError:true};
    return result({id,version:object.etag,backup:await object.json()});
  });
  server.registerTool('save_design_copy',{description:'Save an editable .petal.json backup as a private cloud copy. For a new copy omit previousVersion; to update an existing cloud copy first get its current version. Does not replace browser saves.',inputSchema:z.object({id:z.string(),backupJson:z.string(),previousVersion:z.string().optional()}),annotations:{readOnlyHint:false,destructiveHint:true}},async({id,backupJson,previousVersion})=>{
    try{return result(await saveDesign(env.DESIGNS,owner,id,backupJson,previousVersion));}catch(error){return {...result({error:error instanceof Error?error.message:'Save failed'}),isError:true};}
  });
  return server;
}
const handler=createMcpHandler(createServer);
export default new OAuthProvider<Env>({
  apiRoute:'/mcp',apiHandler:{fetch:(request,bindings,ctx)=>handler(request,bindings,ctx)},
  authorizeEndpoint:'/authorize',clientRegistrationEndpoint:'/register',tokenEndpoint:'/token',
  defaultHandler:GitHubHandler as any,
  resourceMetadata:{resource:env.MCP_RESOURCE}
});
