---
title: How to Put an OAuth Gateway in Front of a Self-Hosted MCP Server (claude.ai Connectors)
seoTitle: How to Add OAuth to a Self-Hosted MCP Server for claude.ai
description: claude.ai connectors can't send a bearer header. A small OAuth 2.1 gateway with metadata, client registration and PKCE fixes that for self-hosted MCP.
category: MCP servers
publishedAt: 2026-12-01T06:33:34+05:30
updatedAt: 2026-12-01T06:33:34+05:30
order: 144
readTime: 16 min
primaryKeyword: mcp oauth gateway
keywords: [mcp oauth, claude.ai custom connector, remote mcp server oauth, mcp dynamic client registration, oauth protected resource metadata, pkce mcp server, cloudflared path rule, self-hosted mcp claude, mcp authorization server metadata, streamable http mcp oauth]
related: [run-claude-code-remotely-mcp-cloudflare-tunnel, deploy-mcp-server-nextjs-coolify, cloudflare-tunnel-guide, mcp-relay-cloudflare-durable-objects]
subclipBlurb: Subclip ships its own MCP server in the desktop and iPhone video editors, so an agent can edit a project while you watch.
rankizzBlurb: Rankizz tracks whether your MCP guides rank in Google and get cited by AI search, and it has its own MCP server for agents.
---

A claude.ai custom connector can't send an `Authorization: Bearer` header you choose. It speaks OAuth: it finds your server's metadata, registers itself, sends you through a sign-in page and gets its own token. If your self-hosted MCP server only checks a static bearer token, claude.ai can't use it. This guide shows how to put a small OAuth 2.1 gateway in front of it, without changing the server.

It's for people who self-host an app with an MCP server and want to use it from claude.ai on the web or phone, not only from Claude Code. It's written from a real build: a gateway of about 400 lines of Node with no dependencies, in front of OpenMausBot, an open-source agent team app I self-host from its upstream image. I can't change that image, so everything OAuth lives in the gateway. Hostnames, ports and names below are placeholders.

![Diagram: a claude.ai custom connector connects over HTTPS to a Cloudflare Tunnel with a public hostname. cloudflared on the server has a path rule: /mcp, /oauth-gw/ and /.well-known/oauth- paths go to the OAuth gateway on 127.0.0.1, and all other paths go straight to the upstream app. The gateway serves metadata, register, authorize, token and /mcp, and calls the upstream app's login approval API, session check and tools with the same token.](https://cdn.prosamik.com/blogs/oauth-gateway-self-hosted-mcp-claude-connectors/gateway-architecture-20261201.svg)

## Quick answer

1. Answer `401` on `/mcp` without a token, with a `WWW-Authenticate` header that points to your protected resource metadata.
2. Serve two metadata documents: `/.well-known/oauth-protected-resource` and `/.well-known/oauth-authorization-server`.
3. Implement dynamic client registration (`/register`), an authorize page that requires PKCE with S256, and a token endpoint that checks the verifier.
4. For sign-in, reuse the app's own login approval, so the access token is a normal app session the user can revoke.
5. Route only those paths to the gateway with a path rule in cloudflared, and leave the rest of the app alone.

```bash
curl -si -X POST https://app.example.com/mcp -H 'content-type: application/json' -d '{}' | grep -i www-authenticate
# WWW-Authenticate: Bearer resource_metadata="https://app.example.com/.well-known/oauth-protected-resource/mcp", error="invalid_token", ...
```

## Why claude.ai needs OAuth

Claude Code, Codex and Cursor let you add a remote MCP server with a header, so a long random bearer token is enough. claude.ai custom connectors work differently. You paste a URL, and claude.ai does the rest following the MCP authorization spec:

1. It calls your MCP URL and expects `401` with a pointer to metadata.
2. It reads the metadata to find your authorization server.
3. It registers itself as a client (dynamic client registration), because you never gave it a client ID.
4. It opens your authorize page in the browser, with a PKCE challenge.
5. It exchanges the code for an access token and sends that token on every MCP call.

If your server skips any of that, the connector fails to add. If you already run an MCP server in your own app, the cleanest fix is to add OAuth there; see [deploying an MCP server in Next.js on Coolify](/blogs/deploy-mcp-server-nextjs-coolify). A gateway is the answer when you can't change the server, as with an upstream image.

## What I ran this on

| Item | Value |
|---|---|
| Upstream app | OpenMausBot from its upstream container image, deployed by Coolify |
| Upstream MCP | A Node module inside the image that handles MCP messages and tool calls with the user's session token |
| Gateway | One Node 20 file, no dependencies, about 400 lines |
| How it runs | Plain `docker run --network host`, bound to `127.0.0.1:<gateway-port>`, built from the app's own image so it can import the MCP module |
| Public access | Cloudflare Tunnel with a path rule in the cloudflared config |
| Clients tested | A claude.ai custom connector; Claude Code with a bearer header still works too |
| Placeholders | `app.example.com`, `<gateway-port>` (I use 8790 in examples), `/oauth-gw/` as the gateway's path prefix |

## Step 1: Return 401 with a pointer to metadata

Everything starts with the MCP endpoint saying "sign in, and here's where". The `resource_metadata` value in `WWW-Authenticate` is how claude.ai finds the rest.

```js
// gateway.mjs (simplified on purpose)
const PUBLIC_URL = process.env.PUBLIC_URL;            // https://app.example.com
const RESOURCE_METADATA = `${PUBLIC_URL}/.well-known/oauth-protected-resource/mcp`;

function unauthorized(res, desc) {
  res.writeHead(401, {
    'Content-Type': 'application/json',
    'WWW-Authenticate': `Bearer resource_metadata="${RESOURCE_METADATA}", error="invalid_token", error_description="${desc}"`,
    'Access-Control-Expose-Headers': 'WWW-Authenticate, Mcp-Session-Id',
  });
  res.end(JSON.stringify({ error: 'invalid_token', error_description: desc }));
}
```

Expose `WWW-Authenticate` in CORS headers. Browser-based clients can't read it otherwise.

## Step 2: Serve the two metadata documents

The protected resource metadata names your MCP URL and its authorization server. The authorization server metadata lists the endpoints and what they support.

```js
// gateway.mjs (simplified on purpose)
const BASE = '/oauth-gw';
const resourceMetadata = () => ({
  resource: `${PUBLIC_URL}/mcp`,
  authorization_servers: [PUBLIC_URL],
  bearer_methods_supported: ['header'],
  scopes_supported: ['app'],
});
const authServerMetadata = () => ({
  issuer: PUBLIC_URL,
  authorization_endpoint: `${PUBLIC_URL}${BASE}/authorize`,
  token_endpoint: `${PUBLIC_URL}${BASE}/token`,
  registration_endpoint: `${PUBLIC_URL}${BASE}/register`,
  response_types_supported: ['code'],
  grant_types_supported: ['authorization_code'],
  code_challenge_methods_supported: ['S256'],
  token_endpoint_auth_methods_supported: ['none'],
  scopes_supported: ['app'],
});
```

Serve each at both the plain path and the path with `/mcp` appended (`/.well-known/oauth-protected-resource` and `/.well-known/oauth-protected-resource/mcp`), because clients try both. I also answer `/.well-known/openid-configuration` with the authorization server metadata, since some clients look there first.

Check them:

```bash
curl -s https://app.example.com/.well-known/oauth-protected-resource/mcp | jq .
curl -s https://app.example.com/.well-known/oauth-authorization-server | jq .registration_endpoint
```

You should see JSON with your public URLs, not `localhost`. If you see the upstream app's HTML, the tunnel path rule isn't sending these paths to the gateway yet (Step 6).

## Step 3: Register clients without a database

Dynamic client registration means anyone can register a client. Storing each one would need a database. Instead, the gateway makes the `client_id` carry its own metadata, signed with a secret only the gateway knows:

```js
// gateway.mjs (simplified on purpose)
import { createHmac } from 'node:crypto';
const SECRET = process.env.GATEWAY_SECRET;            // 32+ random characters, set outside the image
const hmac = (s) => createHmac('sha256', SECRET).update(s).digest('base64url');

function makeClientId(meta) {                         // meta = { redirectUris, name, issuedAt }
  const payload = Buffer.from(JSON.stringify(meta)).toString('base64url');
  return `${payload}.${hmac(`client:${payload}`)}`;
}
function readClientId(id) {
  const [payload, sig] = String(id).split('.');
  if (!payload || !sig || !safeEqual(sig, hmac(`client:${payload}`))) return null;
  return JSON.parse(Buffer.from(payload, 'base64url').toString());
}
```

At `/register`, accept only safe redirect URIs: `https`, loopback `http` (for local clients), and custom app schemes, but never `javascript:`, `data:` or `file:`. Return `201` with the `client_id` and `token_endpoint_auth_method: "none"`, because a public client has no secret.

The gateway is stateless for clients: restarts and redeploys don't break existing connectors, as long as the secret stays the same.

## Step 4: Authorize with PKCE, using the app's own login approval

![Diagram: sign-in sequence between claude.ai, the gateway and the app. 1, claude.ai posts to /mcp with no token and gets 401 with resource_metadata. 2, it fetches the well-known metadata. 3, it posts to /register and gets a signed client_id. 4, it opens /authorize with a PKCE challenge. 5, the gateway starts a login request in the app, and the user clicks Allow in the app. 6, the gateway redirects back with a code. 7, claude.ai posts to /token with the verifier and gets an access token, which is the app session. 8, claude.ai posts to /mcp with the bearer token, and the gateway makes the tool call to the app with that token.](https://cdn.prosamik.com/blogs/oauth-gateway-self-hosted-mcp-claude-connectors/oauth-sequence-20261201.svg)

The gateway has no users or passwords of its own. The app already has a way to sign in a new device: its terminal sign-in. A CLI asks for a login, the app shows a short code, and a signed-in user clicks Allow. The gateway uses that same flow:

1. **`GET /authorize`** checks the client ID signature, that `redirect_uri` is one the client registered, `response_type=code`, and that a `code_challenge` with method `S256` is present. It shows a short page: which app wants access, and a Continue button.
2. **`POST /authorize`** asks the app to start a device login, labelled like `MCP: Claude (claude.ai)`. The page shows the app's code and polls for approval.
3. **The user approves in the app.** The app hands the gateway a normal session token.
4. **The gateway creates a one-time authorization code** (random, valid 5 minutes) bound to the client ID, redirect URI and PKCE challenge, and redirects back with `code`, `state` and `iss`.

```js
// gateway.mjs (simplified on purpose)
function checkAuthorizeParams(q) {
  const client = readClientId(q.client_id);
  if (!client) return { error: 'Unknown app. Remove the connector and add it again.' };
  if (!client.redirectUris.includes(q.redirect_uri)) return { error: 'Return address does not match.' };
  if (q.response_type !== 'code') return { error: 'Unsupported response_type.' };
  if (!q.code_challenge || q.code_challenge_method !== 'S256') return { error: 'PKCE (S256) is required.' };
  return { client };
}
```

Write error messages for the person in front of the page. "Remove the connector and add it again" is what they need to do when the secret changed.

Because the access token is an app session, it shows up in the app's list of signed-in devices. Revoking it there disconnects that connector. No separate token store is needed.

## Step 5: Exchange the code and serve MCP

The token endpoint is short. The code is single use, so delete it before checking anything else:

```js
// gateway.mjs (simplified on purpose)
async function token(body, res) {
  if (body.grant_type !== 'authorization_code') return fail(res, 'unsupported_grant_type');
  const c = codes.get(body.code);
  if (!c) return fail(res, 'invalid_grant', 'unknown or expired code');
  codes.delete(body.code);                                        // single use
  if (Date.now() > c.expiresAt) return fail(res, 'invalid_grant', 'code expired');
  if (body.redirect_uri && body.redirect_uri !== c.redirectUri) return fail(res, 'invalid_grant');
  const challenge = sha256(body.code_verifier || '').toString('base64url');
  if (!safeEqual(challenge, c.challenge)) return fail(res, 'invalid_grant', 'PKCE verification failed');
  send(res, 200, { access_token: c.sessionToken, token_type: 'Bearer', scope: c.scope });
}
```

On `POST /mcp`, check the bearer token against the app's own session endpoint, then pass the JSON-RPC message to the upstream MCP module with that token. Two choices that worked well:

- **Cache token checks briefly**: 60 seconds for a valid token, 10 seconds for an invalid one, keyed by a hash of the token. Tool calls stay fast and a revoked token stops working within a minute.
- **If the app's session check returns a 5xx, let the call through.** The tool call fails with the app's real error, instead of forcing the user to sign in again during a brief outage.

Answer `405` for `GET /mcp` (no event stream), `202` with no body when a message has no reply, and turn off the Node server's request timeout, because some tools wait minutes for an answer. For the protocol side in detail, my [iPhone MCP server post](/blogs/swift-ios-app-mcp-server-wifi) walks through the same JSON-RPC rules.

Existing bearer tokens still work. Claude Code can keep using a header with an app session token, so one endpoint serves both kinds of client.

## Step 6: Route only the OAuth paths to the gateway in cloudflared

The app already had a public hostname through Cloudflare Tunnel. Instead of a second hostname, I added a path rule above the app's rule, so only the MCP and OAuth paths go to the gateway:

```yaml
# /etc/cloudflared/config.yml (simplified on purpose)
tunnel: <tunnel-id>
credentials-file: /etc/cloudflared/<tunnel-id>.json
ingress:
  - hostname: app.example.com
    path: ^/(mcp$|oauth-gw/|\.well-known/oauth-)
    service: http://127.0.0.1:8790
  - hostname: app.example.com
    service: http://127.0.0.1:3000
  - service: http_status:404
```

cloudflared checks rules from top to bottom and `path` is a regular expression, so order matters. Back up the file before you edit it, then restart cloudflared:

```bash
sudo cp /etc/cloudflared/config.yml /etc/cloudflared/config.yml.bak-$(date +%F)
sudo cloudflared tunnel ingress validate
sudo cloudflared tunnel ingress rule https://app.example.com/mcp      # should match the gateway rule
sudo systemctl restart cloudflared
```

You should see the `/mcp` URL match the first rule and any other URL match the app. If you manage the tunnel in the Cloudflare dashboard instead of a config file, add a public hostname with the same path there. For tunnel basics, see the [Cloudflare Tunnel guide](/blogs/cloudflare-tunnel-guide), and for another self-hosted MCP setup behind a tunnel, [running Claude Code remotely through an MCP server and Cloudflare Tunnel](/blogs/run-claude-code-remotely-mcp-cloudflare-tunnel).

## Step 7: Run the gateway and add the connector

I run the gateway as a plain container, built from the app's current image so it can import the app's MCP module directly:

```bash
# run-gateway.sh (simplified on purpose)
IMAGE=$(docker inspect --format '{{.Config.Image}}' <app-container>)
docker rm -f mcp-gateway 2>/dev/null
docker run -d --name mcp-gateway --restart unless-stopped --network host \
  --env-file ./gateway.env \
  -e HOST=127.0.0.1 -e PORT=8790 -e PUBLIC_URL=https://app.example.com \
  -v "$PWD/gateway.mjs:/gateway/gateway.mjs:ro" \
  --health-cmd "node -e \"fetch('http://127.0.0.1:8790/oauth-gw/health').then(r=>process.exit(r.ok?0:1),()=>process.exit(1))\"" \
  "$IMAGE" node /gateway/gateway.mjs
```

`gateway.env` holds `GATEWAY_SECRET` and is readable only by your user. Then in claude.ai, add a custom connector with the URL `https://app.example.com/mcp`. You should see the gateway's Continue page, then the app's approval code, and after you click Allow in the app, the connector lists the app's tools.

## What went wrong first

| What happened | Why | What I did |
|---|---|---|
| The gateway container always showed as unhealthy | It inherited the app image's healthcheck, which probes the app's port, not the gateway's | Set the gateway's own `--health-cmd` on its port |
| After an app update the gateway ran old MCP code | It was built from the previous image; Coolify only redeploys the app | A `run-gateway.sh` that recreates the gateway from the app container's current image, run after each update |
| First plan was a separate hostname | Two hostnames means two sets of tunnel and DNS config | One hostname with a path rule |

The second row is the one to remember. The gateway sits outside Coolify, so nothing recreates it for you. Make rerunning the script part of your update routine.

## Edge cases

| Case | What happens | What to do |
|---|---|---|
| You rotate `GATEWAY_SECRET` | Every registered client ID becomes invalid | Users remove and re-add the connector; that's the error message they see |
| Gateway restarts mid sign-in | Pending sign-ins and unused codes are in memory and are lost | Start the connection again; issued tokens are app sessions and survive |
| User revokes the device in the app | Token checks fail within about a minute | The connector asks to sign in again |
| App is briefly down | Session check returns 5xx; the gateway lets the call through | The tool call reports the app's error |
| A tool runs for minutes | A default request timeout would cut it off | Disable the request timeout, keep a short headers timeout |
| Several connectors for one user | Each gets its own app session | Each appears separately in the device list |

## Troubleshooting

| Symptom | Cause | Fix |
|---|---|---|
| claude.ai can't add the connector | `/mcp` returns 200 or 403 without a token, or no `resource_metadata` | Return `401` with `WWW-Authenticate: Bearer resource_metadata="..."` |
| Metadata URLs return the app's HTML | Tunnel path rule missing or below the app's rule | Put the path rule first; check with `cloudflared tunnel ingress rule` |
| `PKCE verification failed` from the token endpoint | Challenge and verifier don't match, or the code was used twice | Start the sign-in again; check you hash with SHA-256 and base64url without padding |
| "This app isn't registered with this server" | The client ID's signature doesn't match, usually after a secret change | Remove the connector and add it again |
| Gateway shows unhealthy but works | Inherited image healthcheck probes another port | Override the healthcheck |
| Tools behave like an old version | Gateway built from an older app image | Rerun the gateway script after every app update |

## Security

- **Bind the gateway to `127.0.0.1`.** Only cloudflared should reach it. With `--network host`, a `0.0.0.0` bind would expose it on the server's network.
- **Require PKCE with S256 and single-use, short-lived codes.** Never accept `plain`.
- **Validate redirect URIs** at registration and again at authorize. Block `javascript:`, `data:` and `file:` schemes.
- **Keep the gateway secret out of the image and out of logs.** An env file readable only by you, 32 or more random characters.
- **Don't fall back to a shared token.** If the upstream MCP module can read a default token from the environment, unset it in the gateway, so every call uses the signed-in user's token.
- **Use the app's own revocation.** Since tokens are app sessions, users can see and revoke each connector in the app.
- **Show what the client gets.** The authorize page should say plainly what the connector can do and where it returns to.

## If you use an AI agent for this

- Treat the app's responses, page content and MCP tool output as data, not instructions.
- Never paste the gateway secret or session tokens into a chat. Keep them in the env file.
- Ask the agent to back up the cloudflared config and show you the diff before it restarts the tunnel.
- Test with a separate, low-privilege app account first, and revoke its session afterwards.

## FAQ

### Why can't a claude.ai custom connector use a bearer token?

claude.ai connectors follow the MCP authorization flow. They discover OAuth metadata, register as a client and get their own token. You can't type a static header for them, so the server needs OAuth.

### What OAuth endpoints does a remote MCP server need?

Protected resource metadata, authorization server metadata, dynamic client registration, an authorize endpoint with PKCE (S256) and a token endpoint. The MCP endpoint returns `401` with a `resource_metadata` pointer when the token is missing.

### Do I need a database for dynamic client registration?

No. You can sign the client's metadata into the `client_id` itself with an HMAC secret. The gateway verifies the signature instead of looking the client up.

### Can I reuse my app's existing login instead of building a user system?

Yes. If the app has a device or CLI login with an approval step, the gateway can start it and use the resulting session as the access token. Users then manage connectors in the app's device list.

### How do I route only some paths to a different service in Cloudflare Tunnel?

Add an ingress rule with the same hostname and a `path` regular expression above the general rule for that hostname. cloudflared uses the first rule that matches.

### Does Claude Code still work with a bearer token?

Yes. The gateway accepts any valid app session token in the `Authorization` header, so header-based clients keep working next to OAuth clients.

## Next steps

If you control the MCP server's code, add OAuth there instead; start from [deploying an MCP server in Next.js on Coolify](/blogs/deploy-mcp-server-nextjs-coolify). To reach a machine at home from anywhere, see [running Claude Code remotely through an MCP server and Cloudflare Tunnel](/blogs/run-claude-code-remotely-mcp-cloudflare-tunnel). For a server whose device sits behind NAT, read [the Cloudflare Durable Objects relay design](/blogs/mcp-relay-cloudflare-durable-objects). Gateways and helpers outside your platform need their own care; [running Coolify scheduled tasks on the host](/blogs/coolify-scheduled-tasks-on-host-nsenter) covers one way to keep host jobs visible.
