# Private Content Studio MCP on Cloudflare

This is a separate, optional Worker. Merging it does not deploy a public server, upload designs, change the existing app Worker, or change browser autosave.

It uses Cloudflare's OAuth example (GitHub sign-in, consent, PKCE, state/session binding) and restricts access to `nilam1978-bit`. GitHub is used only to verify identity; its access token is not retained in MCP authorization props. R2 stores explicitly saved editable design copies. Tools list/read/save those copies, with version checks to prevent overwriting a newer change.

## Activate on your Cloudflare account

1. In this directory run `npm ci`, then `npx wrangler login` with your Cloudflare account.
2. Run `npx wrangler kv namespace create OAUTH_KV` and paste its returned ID into `wrangler.jsonc`. Run `npx wrangler r2 bucket create wonder-pads-studio-designs`. R2 must be enabled on the account.
3. Replace `replace-with-your-subdomain` in `MCP_RESOURCE` with the account's Workers subdomain. Keep `STUDIO_OWNER_LOGIN` set to your GitHub login.
4. Create a GitHub OAuth App at https://github.com/settings/developers. Set its homepage to the Worker URL and callback to `https://<worker-host>/callback`.
5. Set the returned client ID and secret using `npx wrangler secret put GITHUB_CLIENT_ID` and `npx wrangler secret put GITHUB_CLIENT_SECRET`. Generate a random 32-byte hex value and set it using `npx wrangler secret put COOKIE_ENCRYPTION_KEY`. Never commit secret values.
6. Run `npm test`, `npm run check`, `npm run build`, then `npm run deploy`.
7. Connect a remote MCP client to `https://<worker-host>/mcp` with OAuth. Sign in as the studio owner and approve access. Check with MCP Inspector first: `npx @modelcontextprotocol/inspector`.

## First usable connection

In Content Studio, choose **Save editable backup**. Provide that `.petal.json` backup to the connected MCP client and ask it to save a cloud copy with a new ID. `list_designs` and `get_design` then work from any connected client. Before updating a saved copy, read its current version and provide `previousVersion` to `save_design_copy`.

These tools operate on explicit cloud copies. Automatic browser-to-cloud sync, live canvas editing and rendering/download tools are not included. Cloud changes do not silently replace an open browser design. This first setup avoids changing how existing designs save; a direct Save to Cloud app button can be added after the endpoint is deployed and its account connection tested.

## Sources and checks

OAuth helper files are adapted from https://github.com/cloudflare/ai/tree/main/demos/remote-mcp-github-oauth (MIT; see THIRD_PARTY_LICENSE). Server transport follows https://developers.cloudflare.com/agents/model-context-protocol/guides/remote-mcp-server/.

`npm test` validates owner-scoped storage paths, project input, atomic new-copy creation and version conflicts. `npm run check` type-checks the Worker. `npm run test:runtime` exercises the actual Workers runtime: missing/forged tokens are blocked, discovery is served, and forged OAuth callback state is rejected. `npm run build` creates a deployment bundle without publishing. Production OAuth callbacks and R2 writes require deployment credentials and must be verified after activation.
