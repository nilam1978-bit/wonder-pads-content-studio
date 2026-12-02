interface StudioEnv {
  OAUTH_KV: KVNamespace;
  DESIGNS: R2Bucket;
  GITHUB_CLIENT_ID: string;
  GITHUB_CLIENT_SECRET: string;
  COOKIE_ENCRYPTION_KEY: string;
  MCP_RESOURCE: string;
  STUDIO_OWNER_LOGIN: string;
}

type Env = StudioEnv;
declare namespace Cloudflare { interface Env extends StudioEnv {} }
