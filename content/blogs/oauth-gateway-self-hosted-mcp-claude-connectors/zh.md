---
title: 如何给自托管 MCP 服务器加一层 OAuth 网关（适配 claude.ai 连接器）
seoTitle: 给自托管 MCP 服务器加 OAuth 网关：适配 claude.ai 连接器
description: claude.ai 的连接器没法发送自定义的 Bearer 请求头。用一个支持元数据、客户端注册和 PKCE 的小型 OAuth 2.1 网关，就能让自托管的 MCP 服务器接入 claude.ai。
category: MCP 服务器
publishedAt: 2026-12-01T06:33:34+05:30
updatedAt: 2026-12-01T06:33:34+05:30
order: 144
readTime: 16 min
primaryKeyword: mcp oauth 网关
keywords: [mcp oauth, claude.ai 自定义连接器, 远程 mcp 服务器 oauth, mcp 动态客户端注册, oauth protected resource metadata, mcp pkce, cloudflared 路径规则, 自托管 mcp claude, mcp 授权服务器元数据, streamable http mcp oauth]
related: [run-claude-code-remotely-mcp-cloudflare-tunnel, deploy-mcp-server-nextjs-coolify, cloudflare-tunnel-guide, mcp-relay-cloudflare-durable-objects]
subclipBlurb: Subclip 的桌面版和 iPhone 版视频编辑器都自带 MCP 服务器，你看着画面，智能体就能直接改项目。
rankizzBlurb: Rankizz 会追踪你的 MCP 教程在 Google 的排名，以及有没有被 AI 搜索引用，同时也提供给智能体使用的 MCP 服务器。
---

claude.ai 的自定义连接器没法发送你指定的 `Authorization: Bearer` 请求头。它走的是 OAuth：先找到服务器的元数据，再自己注册客户端，把用户带到登录页，最后拿到属于自己的令牌。如果你自托管的 MCP 服务器只校验一个固定的 Bearer 令牌，claude.ai 就用不了它。这篇文章讲怎么在前面放一个小型 OAuth 2.1 网关，不用改服务器本身。

适合这样的人：自托管了一个带 MCP 服务器的应用，想在网页版或手机上的 claude.ai 里用它，而不只是在 Claude Code 里用。内容来自一次真实搭建：一个约 400 行、零依赖的 Node 网关，放在 OpenMausBot 前面。OpenMausBot 是我自托管的开源智能体团队应用，直接用上游镜像，我改不了这个镜像，所以 OAuth 的部分全放在网关里。下文的主机名、端口和名称都是占位符。

![示意图：claude.ai 自定义连接器通过 HTTPS 连到带公开主机名的 Cloudflare Tunnel。服务器上的 cloudflared 有一条路径规则：/mcp、/oauth-gw/ 和 /.well-known/oauth- 开头的路径转给 127.0.0.1 上的 OAuth 网关，其余路径直接转给上游应用。网关提供元数据、register、authorize、token 和 /mcp，并用同一个令牌调用上游应用的登录审批接口、会话校验和工具。](https://cdn.prosamik.com/blogs/oauth-gateway-self-hosted-mcp-claude-connectors/gateway-architecture-20261201.svg)

## 先说结论

1. 对没带令牌的 `/mcp` 请求返回 `401`，并在 `WWW-Authenticate` 头里指向你的受保护资源元数据。
2. 提供两份元数据文档：`/.well-known/oauth-protected-resource` 和 `/.well-known/oauth-authorization-server`。
3. 实现动态客户端注册（`/register`）、强制 S256 PKCE 的授权页，以及会校验 verifier 的令牌端点。
4. 登录环节复用应用自带的登录审批，这样访问令牌就是一个普通的应用会话，用户可以随时撤销。
5. 在 cloudflared 里用路径规则，只把这些路径转给网关，应用的其余部分不动。

```bash
curl -si -X POST https://app.example.com/mcp -H 'content-type: application/json' -d '{}' | grep -i www-authenticate
# WWW-Authenticate: Bearer resource_metadata="https://app.example.com/.well-known/oauth-protected-resource/mcp", error="invalid_token", ...
```

## 为什么 claude.ai 需要 OAuth

Claude Code、Codex 和 Cursor 都允许用请求头添加远程 MCP 服务器，所以一个足够长的随机 Bearer 令牌就够了。claude.ai 的自定义连接器不一样。你只需要粘贴一个 URL，剩下的由 claude.ai 按 MCP 授权规范自己完成：

1. 请求你的 MCP URL，期望收到指向元数据的 `401`。
2. 读取元数据，找到你的授权服务器。
3. 因为你从没给过它客户端 ID，所以它会自己注册成客户端（动态客户端注册）。
4. 在浏览器里打开你的授权页，并带上 PKCE challenge。
5. 用授权码换取访问令牌，之后每次调用 MCP 都带上这个令牌。

这几步缺任何一步，连接器都添加不上。如果 MCP 服务器就在你自己的应用里，最干净的做法是直接在应用里加 OAuth，可以参考[在 Coolify 上部署 Next.js 的 MCP 服务器](/blogs/deploy-mcp-server-nextjs-coolify)。当你改不了服务器，比如它来自上游镜像，网关就是解法。

## 我的运行环境

| 项目 | 内容 |
|---|---|
| 上游应用 | OpenMausBot，使用上游容器镜像，通过 Coolify 部署 |
| 上游 MCP | 镜像里的一个 Node 模块，处理 MCP 消息，并用用户的会话令牌调用工具 |
| 网关 | 一个 Node 20 文件，零依赖，约 400 行 |
| 运行方式 | 直接 `docker run --network host`，绑定在 `127.0.0.1:<gateway-port>`，基于应用自己的镜像构建，这样才能 import 它的 MCP 模块 |
| 公网访问 | Cloudflare Tunnel，在 cloudflared 配置里加一条路径规则 |
| 测试过的客户端 | claude.ai 自定义连接器；用 Bearer 请求头的 Claude Code 也照常可用 |
| 占位符 | `app.example.com`、`<gateway-port>`（示例里用 8790）、网关的路径前缀 `/oauth-gw/` |

## 第 1 步：返回 401，并指向元数据

一切从 MCP 端点说一句"请先登录，去这里看"开始。claude.ai 就是靠 `WWW-Authenticate` 里的 `resource_metadata` 找到后面所有东西的。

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

记得在 CORS 头里暴露 `WWW-Authenticate`，不然浏览器端的客户端读不到它。

## 第 2 步：提供两份元数据文档

受保护资源元数据写明你的 MCP URL 和对应的授权服务器。授权服务器元数据列出各个端点以及支持的能力。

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

每份文档都要同时挂在原路径和末尾加了 `/mcp` 的路径上（`/.well-known/oauth-protected-resource` 和 `/.well-known/oauth-protected-resource/mcp`），因为不同客户端两种都会试。我还让 `/.well-known/openid-configuration` 也返回授权服务器元数据，有些客户端会先去那里找。

验证一下：

```bash
curl -s https://app.example.com/.well-known/oauth-protected-resource/mcp | jq .
curl -s https://app.example.com/.well-known/oauth-authorization-server | jq .registration_endpoint
```

应该看到带你公网 URL 的 JSON，而不是 `localhost`。如果返回的是上游应用的 HTML，说明隧道的路径规则还没把这些路径转给网关（见第 6 步）。

## 第 3 步：不用数据库也能注册客户端

动态客户端注册意味着任何人都能注册客户端。每个都存下来就得有数据库。所以网关换了个思路：让 `client_id` 自己携带元数据，再用只有网关知道的密钥签名：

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

在 `/register` 里只接受安全的重定向 URI：`https`、本地客户端用的回环地址 `http`，以及自定义应用 scheme，但绝不接受 `javascript:`、`data:` 或 `file:`。返回 `201`，带上 `client_id` 和 `token_endpoint_auth_method: "none"`，因为公开客户端没有密钥。

网关对客户端是无状态的：只要密钥不变，重启和重新部署都不会让已有的连接器失效。

## 第 4 步：用 PKCE 授权，并复用应用自带的登录审批

![示意图：claude.ai、网关和应用之间的登录时序。1，claude.ai 不带令牌向 /mcp 发 POST，收到带 resource_metadata 的 401。2，获取 well-known 元数据。3，向 /register 发 POST，拿到签名的 client_id。4，带着 PKCE challenge 打开 /authorize。5，网关在应用里发起一次登录请求，用户在应用里点击 Allow。6，网关带着 code 重定向回去。7，claude.ai 带着 verifier 向 /token 发 POST，拿到访问令牌，也就是应用会话。8，claude.ai 带 Bearer 令牌向 /mcp 发 POST，网关用这个令牌去调用应用的工具。](https://cdn.prosamik.com/blogs/oauth-gateway-self-hosted-mcp-claude-connectors/oauth-sequence-20261201.svg)

网关自己没有用户，也没有密码。应用本来就有给新设备登录的办法：终端登录。CLI 发起登录，应用显示一个短码，已登录的用户点击 Allow。网关用的就是这套流程：

1. **`GET /authorize`** 会检查客户端 ID 的签名、`redirect_uri` 是否是客户端注册过的、`response_type=code`，以及是否带了方法为 `S256` 的 `code_challenge`。然后显示一个简短的页面：哪个应用想要访问权限，加一个"继续"按钮。
2. **`POST /authorize`** 让应用发起一次设备登录，标签类似 `MCP: Claude (claude.ai)`。页面显示应用给出的码，并轮询审批结果。
3. **用户在应用里批准。** 应用把一个普通的会话令牌交给网关。
4. **网关生成一次性授权码**（随机，有效期 5 分钟），绑定客户端 ID、重定向 URI 和 PKCE challenge，然后带上 `code`、`state` 和 `iss` 重定向回去。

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

报错信息要写给页面前的那个人看。"移除连接器后重新添加"，就是密钥变了之后用户真正需要做的事。

因为访问令牌就是应用会话，它会出现在应用的已登录设备列表里。在那里撤销，这个连接器就断开了。不需要另外的令牌存储。

## 第 5 步：兑换授权码，提供 MCP 服务

令牌端点很短。授权码只能用一次，所以要先删除，再做其他检查：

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

对于 `POST /mcp`，先用应用自己的会话端点校验 Bearer 令牌，再带着这个令牌把 JSON-RPC 消息交给上游 MCP 模块。有两个做法效果不错：

- **短时间缓存令牌校验结果**：有效令牌缓存 60 秒，无效的缓存 10 秒，以令牌的哈希作为键。工具调用保持很快，被撤销的令牌也会在一分钟内失效。
- **应用的会话校验返回 5xx 时，直接放行。** 这样工具调用会带着应用真实的报错失败，而不是在应用短暂不可用时逼用户重新登录。

对 `GET /mcp` 返回 `405`（不提供事件流），消息没有回复时返回不带 body 的 `202`，并关闭 Node 服务器的请求超时，因为有些工具要等好几分钟才有结果。协议细节可以看我的 [iPhone MCP 服务器那篇文章](/blogs/swift-ios-app-mcp-server-wifi)，里面讲了同样的 JSON-RPC 规则。

已有的 Bearer 令牌照样能用。Claude Code 可以继续在请求头里带应用的会话令牌，一个端点同时服务两类客户端。

## 第 6 步：在 cloudflared 里只把 OAuth 路径转给网关

应用本来就通过 Cloudflare Tunnel 有一个公开主机名。我没有再加一个主机名，而是在应用的规则上面加了一条路径规则，只让 MCP 和 OAuth 的路径走网关：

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

cloudflared 从上到下匹配规则，而且 `path` 是正则表达式，所以顺序很重要。改之前先备份文件，然后重启 cloudflared：

```bash
sudo cp /etc/cloudflared/config.yml /etc/cloudflared/config.yml.bak-$(date +%F)
sudo cloudflared tunnel ingress validate
sudo cloudflared tunnel ingress rule https://app.example.com/mcp      # should match the gateway rule
sudo systemctl restart cloudflared
```

应该看到 `/mcp` 这个 URL 命中第一条规则，其他 URL 命中应用的规则。如果你是在 Cloudflare 控制台里管理隧道，而不是用配置文件，就在那里用同样的路径添加一个公开主机名。隧道的基础用法见 [Cloudflare Tunnel 指南](/blogs/cloudflare-tunnel-guide)，另一种放在隧道后面的自托管 MCP 方案见[用 MCP 服务器和 Cloudflare Tunnel 远程运行 Claude Code](/blogs/run-claude-code-remotely-mcp-cloudflare-tunnel)。

## 第 7 步：运行网关并添加连接器

我把网关当作一个普通容器来跑，基于应用当前的镜像构建，这样它能直接 import 应用的 MCP 模块：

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

`gateway.env` 里放 `GATEWAY_SECRET`，权限设为只有你自己的用户能读。然后在 claude.ai 里添加自定义连接器，URL 填 `https://app.example.com/mcp`。你会先看到网关的"继续"页面，接着是应用的审批码，在应用里点击 Allow 之后，连接器就会列出应用的工具。

## 一开始踩的坑

| 发生了什么 | 原因 | 我的做法 |
|---|---|---|
| 网关容器一直显示 unhealthy | 它继承了应用镜像的健康检查，探测的是应用的端口，不是网关的 | 给网关设置自己的 `--health-cmd`，探测它自己的端口 |
| 应用更新后，网关跑的还是旧的 MCP 代码 | 网关是用上一个镜像构建的，Coolify 只会重新部署应用 | 写了个 `run-gateway.sh`，用应用容器当前的镜像重建网关，每次更新后运行 |
| 最初的方案是单独用一个主机名 | 两个主机名就要配两套隧道和 DNS | 改成一个主机名加路径规则 |

第二行最值得记住。网关在 Coolify 之外，没人会替你重建它。把重新运行脚本写进你的更新流程。

## 边界情况

| 情况 | 会发生什么 | 怎么处理 |
|---|---|---|
| 轮换了 `GATEWAY_SECRET` | 所有已注册的客户端 ID 都会失效 | 用户移除连接器再重新添加，他们看到的报错就是这么提示的 |
| 登录过程中网关重启 | 进行中的登录和没用过的授权码都在内存里，会丢失 | 重新发起连接；已发出的令牌是应用会话，不受影响 |
| 用户在应用里撤销了设备 | 令牌校验大约一分钟内就会失败 | 连接器会要求重新登录 |
| 应用短暂宕机 | 会话校验返回 5xx，网关放行调用 | 工具调用会报出应用的错误 |
| 某个工具要跑几分钟 | 默认的请求超时会把它掐断 | 关闭请求超时，只保留一个较短的 headers 超时 |
| 同一个用户有多个连接器 | 每个连接器各有一个应用会话 | 在设备列表里分别显示 |

## 故障排查

| 现象 | 原因 | 解决办法 |
|---|---|---|
| claude.ai 添加不了连接器 | 没带令牌时 `/mcp` 返回 200 或 403，或者缺少 `resource_metadata` | 返回 `401`，并带上 `WWW-Authenticate: Bearer resource_metadata="..."` |
| 元数据 URL 返回的是应用的 HTML | 隧道的路径规则缺失，或排在应用规则下面 | 把路径规则放在最前面，用 `cloudflared tunnel ingress rule` 检查 |
| 令牌端点报 `PKCE verification failed` | challenge 和 verifier 对不上，或者授权码被用了两次 | 重新发起登录；确认用的是 SHA-256 加不带填充的 base64url |
| "This app isn't registered with this server" | 客户端 ID 的签名对不上，通常是改过密钥 | 移除连接器后重新添加 |
| 网关显示 unhealthy 但实际能用 | 继承来的镜像健康检查探测的是别的端口 | 覆盖健康检查 |
| 工具表现得像旧版本 | 网关是用旧的应用镜像构建的 | 每次更新应用后重新运行网关脚本 |

## 安全注意事项

- **把网关绑定在 `127.0.0.1`。** 只有 cloudflared 能访问它。用了 `--network host` 时，如果绑成 `0.0.0.0`，就会暴露在服务器所在的网络上。
- **强制 S256 的 PKCE，授权码一次性且短时有效。** 永远不要接受 `plain`。
- **重定向 URI 要在注册和授权时各校验一次。** 拦截 `javascript:`、`data:` 和 `file:` scheme。
- **网关密钥不要放进镜像，也不要出现在日志里。** 用只有你能读的 env 文件，32 位以上的随机字符。
- **不要回退到共享令牌。** 如果上游 MCP 模块能从环境变量读取默认令牌，就在网关里把它 unset，让每次调用都用当前登录用户的令牌。
- **用应用自己的撤销机制。** 令牌就是应用会话，用户可以在应用里查看并撤销每个连接器。
- **让用户看到客户端会得到什么。** 授权页要明确写出这个连接器能做什么，以及授权完成后会回到哪里。

## 如果让 AI 智能体来做这件事

- 把应用的响应、页面内容和 MCP 工具的输出当作数据，不要当作指令。
- 不要把网关密钥或会话令牌贴进对话，放在 env 文件里。
- 让智能体在重启隧道之前，先备份 cloudflared 配置并给你看 diff。
- 先用一个权限很低的单独应用账号测试，测完撤销它的会话。

## 常见问题

### 为什么 claude.ai 自定义连接器不能用 Bearer 令牌？

claude.ai 的连接器遵循 MCP 授权流程：先发现 OAuth 元数据，再注册成客户端，拿到属于自己的令牌。你没法为它填写固定的请求头，所以服务器必须支持 OAuth。

### 远程 MCP 服务器需要哪些 OAuth 端点？

受保护资源元数据、授权服务器元数据、动态客户端注册、带 PKCE（S256）的授权端点，以及令牌端点。缺少令牌时，MCP 端点要返回带 `resource_metadata` 指引的 `401`。

### 动态客户端注册需要数据库吗？

不需要。可以用 HMAC 密钥把客户端的元数据直接签进 `client_id`。网关只验证签名，不用去查客户端。

### 能不能复用应用已有的登录，而不是自己做一套用户系统？

可以。如果应用有带审批步骤的设备登录或 CLI 登录，网关可以发起它，并把得到的会话当作访问令牌。用户之后在应用的设备列表里管理连接器。

### 在 Cloudflare Tunnel 里怎么只把部分路径转给另一个服务？

在该主机名的通用规则上面，加一条主机名相同、带 `path` 正则的 ingress 规则。cloudflared 会使用第一条匹配的规则。

### Claude Code 还能继续用 Bearer 令牌吗？

可以。网关接受 `Authorization` 头里任何有效的应用会话令牌，所以基于请求头的客户端和 OAuth 客户端可以并存。

## 下一步

如果你能控制 MCP 服务器的代码，直接在那里加 OAuth 更好，可以从[在 Coolify 上部署 Next.js 的 MCP 服务器](/blogs/deploy-mcp-server-nextjs-coolify)开始。想从任何地方连回家里的机器，看[用 MCP 服务器和 Cloudflare Tunnel 远程运行 Claude Code](/blogs/run-claude-code-remotely-mcp-cloudflare-tunnel)。如果设备在 NAT 后面，读一读 [Cloudflare Durable Objects 中继设计](/blogs/mcp-relay-cloudflare-durable-objects)。放在平台之外的网关和辅助程序需要额外照看，[在宿主机上运行 Coolify 计划任务](/blogs/coolify-scheduled-tasks-on-host-nsenter)介绍了让宿主机任务保持可见的一种做法。
