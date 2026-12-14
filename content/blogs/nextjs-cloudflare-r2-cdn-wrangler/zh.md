---
title: 用 Wrangler 把 Next.js 的图片和静态资源放到 Cloudflare R2，并绑定自己的域名
seoTitle: Next.js 图片放 Cloudflare R2：Wrangler 上传与自定义域名
description: 给 Cloudflare R2 存储桶绑定自定义域名，用 wrangler 上传带版本号的文件，再通过 next/image 加载；还可以进一步把 _next/static 也放到 CDN。
category: 部署
publishedAt: 2026-11-18T04:16:55+05:30
updatedAt: 2026-11-18T05:24:35+05:30
order: 23
readTime: 12 min
primaryKeyword: cloudflare r2 自定义域名 nextjs
keywords: [cloudflare r2 nextjs, wrangler r2 object put, next.config remotePatterns, nextjs assetPrefix cdn, r2 自定义域名, r2 跨域 cors]
related: [move-nextjs-from-vercel-to-coolify, coolify-healthcheck-nextjs-docker-railpack, deploy-mcp-server-nextjs-coolify]
subclipBlurb: Subclip 可以录制并剪辑产品演示，想把一次部署或 CDN 检查做成短视频分享给团队时很方便。
rankizzBlurb: Rankizz 能追踪你的教程在搜索中的排名和在 AI 搜索里的被引用情况，让你看到这类技术文章有没有被收录引用。
---

用一个公开的存储桶、一个自定义域名、`next.config` 里的 `images.remotePatterns`，再加上用来上传的 `wrangler`，你就能让 Next.js 的图片和静态资源从 Cloudflare R2 存储桶出发，通过 `cdn.example.com` 这样的自有域名提供服务。我在两个部署在 Coolify 上的 Next.js 应用里都这么用。第一个是小站点，只把图片放到 CDN；第二个连 `_next/static` 文件也从 R2 提供。

这篇文章两种做法都讲。第一级是大多数应用需要的简单方案。第二级是 `assetPrefix` 方案，工作量更大，坑也更多。你需要一个 Cloudflare 账号（域名的 DNS 托管在 Cloudflare）、Node.js，以及一个现成的 Next.js 应用。

![示意图：第一级是图片：wrangler r2 object put --remote 把带版本号的文件名和 immutable 缓存头上传到 R2 存储桶 my-bucket，通过自定义域名 cdn.example.com 提供访问，next/image 在 remotePatterns 中放行该域名。没有 --remote 时文件只进本地模拟器，公开 URL 返回 404。第二级是带 assetPrefix 的 _next/static：Docker 构建写出包含路径、SHA-256 和 MIME 的清单，上传到 releases/<release>/_next/static，校验字节、MIME、CORS 和缓存 HIT，然后发布 assetPrefix 指向该版本前缀的镜像。校验失败则部署失败，旧版本继续服务。旧版本从不删除，所以回滚就是重新部署。](https://cdn.prosamik.com/blogs/nextjs-cloudflare-r2-cdn-wrangler/nextjs-cloudflare-r2-cdn-asset-prefix-diagram-20261214.webp)

## 先说结论

1. 创建存储桶，并给它绑定一个自定义域名。
2. 用 `wrangler r2 object put ... --remote` 上传文件，文件名带版本号，并加上 immutable 的缓存头。
3. 在 `images.remotePatterns` 里允许 CDN 的主机名。
4. 用 `curl` 检查公开 URL。

```bash
npx wrangler login
npx wrangler r2 bucket create my-bucket
npx wrangler r2 bucket domain add my-bucket --domain cdn.example.com --zone-id <ZONE_ID> --min-tls 1.2
npx wrangler r2 object put my-bucket/portfolio/hero/hero-20261118a.webp \
  --remote --file ./hero.webp \
  --content-type image/webp \
  --cache-control "public, max-age=31536000, immutable"
curl -s -o /dev/null -w "%{http_code} %{content_type} %{size_download}B\n" \
  https://cdn.example.com/portfolio/hero/hero-20261118a.webp
```

最常见的错误是忘了加 `--remote`，第 3 步会细讲。

## 环境

| 项目 | 内容 |
| --- | --- |
| Next.js | 16（App Router） |
| Node.js | 22 或更高 |
| Wrangler | v4，用 `npx` 运行 |
| 存储 | Cloudflare R2，绑定自定义域名的公开存储桶 |
| 托管 | Coolify（Railpack 或 Dockerfile） |
| 占位符 | `my-bucket`、`cdn.example.com`、`app.example.com`、`<ZONE_ID>` |

## 第一级：公开存储桶加自定义域名

### 1. 登录并创建存储桶

Wrangler 通过浏览器里的 OAuth 登录，所以你的电脑上不用存任何 API 令牌。

```bash
npx wrangler login
npx wrangler whoami
npx wrangler r2 bucket create my-bucket
npx wrangler r2 bucket list
```

`whoami` 应该会打印出你的账号，`bucket list` 应该能看到 `my-bucket`。如果什么都没有，说明你登录错账号了。

### 2. 绑定自定义域名

域名必须是和存储桶同一个 Cloudflare 账号下的 zone。Cloudflare 文档给出的是控制台路径（存储桶、Settings、Custom Domains、Add），用命令行也能完成同样的事：

```bash
npx wrangler r2 bucket domain add my-bucket \
  --domain cdn.example.com \
  --zone-id <ZONE_ID> \
  --min-tls 1.2
```

`--domain` 和 `--zone-id` 是必填项。根据 wrangler 的参考文档，不写 `--min-tls` 时默认是 1.0，所以我显式设成 1.2。等控制台里域名状态变成 Active 再继续。如果一直卡在 Initializing，控制台里有个 Retry connection 可以重试。

请用自定义域名，不要用 `r2.dev` 地址。Cloudflare 说明，`r2.dev` 有速率限制，只适合开发；WAF 规则、缓存和访问控制也只有自定义域名才能用。

### 3. 用 `--remote` 上传

```bash
npx wrangler r2 object put my-bucket/portfolio/hero/hero-20261118a.webp \
  --remote \
  --file ./hero.webp \
  --content-type image/webp \
  --cache-control "public, max-age=31536000, immutable"
```

`--remote` 很关键。以我在 wrangler v4 上的经验，不加它就会写进本地模拟器。命令看起来成功了，但数据根本没到真实的存储桶，所以公开 URL 会返回 404。wrangler 参考文档里 `--local` 和 `--remote` 都有，但没说默认是哪个，所以一律显式加上 `--remote`，看到 404 就要想到是这个问题。

有两个习惯能让缓存保持可靠：

- 文件名里带上版本号，比如 `-20261118a`。
- 发送一年期的 immutable `Cache-Control`。

想换图，就上传一个新文件名，再在代码里改版本号。浏览器和 Cloudflare 可能已经把旧文件缓存了一年，千万别直接覆盖它。

### 4. 用 curl 验证

```bash
curl -s -o /dev/null -w "%{http_code} %{content_type} %{size_download}B\n" \
  https://cdn.example.com/portfolio/hero/hero-20261118a.webp
```

预期输出的格式如下：

```text
200 image/webp <size>B
```

如果是 `404`，说明上传到了模拟器，或者 key 对不上。如果类型是 `application/octet-stream`，说明你漏了 `--content-type`。

自定义域名可以用 Cloudflare 的缓存，但 Cloudflare 提到，默认只有部分文件类型会被缓存。想知道你的文件会怎样，可以执行两次 `curl -sI`，看 `cf-cache-status` 这个头。

### 5. 浏览器请求需要的 CORS

普通的 `<img>` 标签不需要 CORS。字体、`fetch()` 以及带 `crossorigin` 加载的资源才需要。对于公开、不带凭据的静态文件，配一条匿名只读规则就够了。

```json
{
  "rules": [
    {
      "allowed": {
        "origins": ["https://app.example.com"],
        "methods": ["GET", "HEAD"]
      }
    }
  ]
}
```

```bash
npx wrangler r2 bucket cors set my-bucket --file cors.json
```

别把它和应用自己的 API CORS 混在一起。存储桶这条规则只决定谁能读取公开文件。如果要让浏览器直传，应该用预签名 URL，并配一条同时允许 `PUT` 的规则；但别没想清楚就把它和公开读取的规则合在一起。

### 6. 告诉 Next.js 这个主机

`next/image` 会拒绝你没有列出来的远程主机。

```ts
// next.config.ts
import type { NextConfig } from 'next'

const nextConfig: NextConfig = {
  images: {
    remotePatterns: [
      { protocol: 'https', hostname: 'cdn.example.com', pathname: '/portfolio/**' },
    ],
  },
}

export default nextConfig
```

然后统一通过一个小工具函数来拼 URL，这样版本号只需要在一个地方维护。

```ts
// lib/cdn.ts
export const cdnAsset = (path: string) =>
  `https://cdn.example.com/portfolio/${path}`

// usage: <Image src={cdnAsset('hero/hero-20261118a.webp')} width={1200} height={630} alt="..." />
```

如果你从环境变量（`MY_CDN_URL`）里读取主机名，别忘了：浏览器用到的值必须在构建时就可用。Coolify 怎么区分构建时变量和运行时变量，可以看我的 [Vercel 迁移到 Coolify 笔记](/blogs/move-nextjs-from-vercel-to-coolify)。

简单方案到这里就完成了，大多数应用做到这一步就够了。

## 第二级：从 CDN 提供 `_next/static`

只有确实有需要才这么做，比如想把静态资源的流量从应用服务器上分走。Next.js 用 `assetPrefix` 支持这一点。文档说，Next.js 会把这个前缀用在从 `/_next/` 加载的 JS 和 CSS 上，你需要把 `.next/static/` 里的内容作为 `_next/static/` 放到 CDN 上。文档也明确说了，`.next` 里的其他内容不要上传。

我在两个应用里较大的那个上跑着这套方案。下面是我最后总结出来的规则。

### 带发布前缀的路径

我不把文件放在 `_next/static/...` 下，而是把每次构建传到各自的前缀里：

```text
releases/<release>/_next/static/chunks/<hash>.js
```

然后把 `assetPrefix` 设成 `https://cdn.example.com/releases/<release>`。每个文件上传时都带上 MIME 类型和 immutable 缓存头。上传脚本从不删除旧的发布版本。

这样回滚几乎不费力：重新部署上一个镜像就行。它的 HTML 指向自己的发布前缀，那些文件还在。

### 带 SHA-256 的清单

构建时生成一份清单，列出每个文件的路径、SHA-256 和 MIME 类型。上传脚本和校验脚本都读这份清单。

```json
{
  "release": "20261118-1",
  "files": [
    { "path": "_next/static/chunks/abc.js", "sha256": "<hash>", "type": "text/javascript" }
  ]
}
```

### 在 Docker 构建里发布并校验

发布和校验这一步放在构建过程中执行，这样上传一旦失败，部署也跟着失败，旧版本继续运行。在我的 Dockerfile 里，它就跑在 build 这一步。上传需要构建时的凭据，所以要把它们作为仅限构建的值传进去，别留在最终镜像里。

我的校验脚本会拉取真实的公开文件，把字节和清单比对，检查 MIME 类型和匿名 CORS，并要求预热后的 Cloudflare 缓存命中 HIT。下面是字节和 MIME 检查的精简版：

```js
// verify-cdn.mjs  (Node 22: global fetch and crypto)
import { readFile } from 'node:fs/promises'
import { createHash } from 'node:crypto'

const [manifestPath, cdnBase] = process.argv.slice(2) // e.g. https://cdn.example.com/releases/<release>
const manifest = JSON.parse(await readFile(manifestPath, 'utf8'))
let failed = 0

for (const file of manifest.files) {
  const res = await fetch(`${cdnBase}/${file.path}`, { headers: { Origin: 'https://app.example.com' } })
  const bytes = Buffer.from(await res.arrayBuffer())
  const sha = createHash('sha256').update(bytes).digest('hex')
  const type = (res.headers.get('content-type') || '').split(';')[0]
  const problems = []
  if (!res.ok) problems.push(`status ${res.status}`)
  if (sha !== file.sha256) problems.push('hash mismatch')
  if (type !== file.type) problems.push(`mime ${type}`)
  if (!res.headers.get('access-control-allow-origin')) problems.push('no CORS header')
  if (problems.length) { failed++; console.error(file.path, problems.join(', ')) }
}

console.log(failed ? `FAILED: ${failed} file(s)` : `OK: ${manifest.files.length} file(s)`)
process.exit(failed ? 1 : 0)
```

成功时的预期输出：

```text
OK: <n> file(s)
```

缓存 HIT 的检查，是再发一次请求，然后读 `cf-cache-status`。第一次请求是不是 MISS 取决于你的缓存规则，所以我只要求预热请求之后必须是 HIT。

### 容易踩的坑

- **在对应资源上传完成之前，千万别切换前缀。** 如果生产环境的 HTML 指向一个还不存在的前缀，所有页面加载时都不会带 JS 和 CSS。正确的顺序是：根据发布版本生成前缀，上传，校验，最后再发布镜像。
- **别让运行时修改环境变量改变已构建应用的指向。** 我把 CDN 前缀写进镜像里的一个小 JSON 文件，由启动脚本读取，这样即使环境变量变了，旧构建也不会指向另一个发布版本。
- **Content-Security-Policy 必须准确放行 CDN 的源**，覆盖脚本、样式、字体和连接。写完整的 `https://cdn.example.com` 源，不要用通配符。
- **Web Worker 不能跨域加载。** Worker 的入口脚本必须留在你应用的源下。在 webpack 里就是 `output.workerPublicPath = '/_next/'`。
- **`assetPrefix` 不管 `public/`。** Next.js 文档里就是这么说的。`public/` 里的文件，前缀要你自己加，比如通过 `cdnAsset` 这样的工具函数。

## 边界情况

| 情况 | 会发生什么 | 怎么办 |
| --- | --- | --- |
| 用同一个文件名覆盖了图片 | 浏览器和边缘节点最多会保留旧文件一年 | 上传一个带版本号的新文件名 |
| 上传时没加 `--remote` | 只写进了本地模拟器，公开 URL 返回 404 | 加上 `--remote` 重新执行 |
| 上传还没完成就部署了新版本 | HTML 引用了不存在的文件 | 在构建中完成发布和校验，再上线 |
| 回滚到上一个镜像 | 只要旧版本前缀还在就能正常工作 | 上传脚本千万别删旧版本 |
| Worker 脚本放在 CDN 源上 | 浏览器拦截跨域 Worker | 让 Worker 留在应用的源下 |
| CSP 里没有 CDN 的源 | 脚本和字体被拦截 | 把准确的源加到对应的指令里 |
| `public/` 里的资源 | 仍然从应用的源提供 | 自己给这些 URL 加前缀 |

## 故障排查

| 现象 | 原因 | 解决办法 |
| --- | --- | --- |
| `put` 成功后 `curl` 返回 404 | 上传到了本地模拟器 | 加上 `--remote` 重新上传 |
| `next/image` 报未配置主机的错误 | 主机或路径不在 `remotePatterns` 里 | 补上 `protocol`、`hostname` 和 `pathname` |
| 自定义域名一直停在 Initializing | DNS 或 zone 状态还没就绪 | 确认 zone 和存储桶在同一个账号下，再点 Retry connection |
| 浏览器直接下载而不是显示，类型是 `application/octet-stream` | 上传时没带 `--content-type` | 用正确的类型重新上传 |
| 字体因 CORS 错误加载失败 | 存储桶没有 CORS 规则 | 用你应用的源执行 `wrangler r2 bucket cors set` |
| 部署后页面没有样式 | `assetPrefix` 指向了还没上传的文件 | 回滚镜像，上传并校验后再重新部署 |
| 控制台出现 `Refused to load the script` | CSP 没有包含 CDN 的源 | 把准确的源加到 `script-src`、`style-src`、`font-src` |
| Worker 启动失败 | Worker 的 URL 指向了 CDN | 把 `workerPublicPath` 设成应用源下的路径 |

## 安全

上传凭据只放在你自己的机器上，或者托管平台的密钥设置里。R2 的访问密钥绝对不要写进客户端代码、`NEXT_PUBLIC_` 变量或镜像里。对于要发布资源的构建，在 Coolify 里把这个密钥标记为仅限构建，并且尽量用只对单个存储桶、只有写权限的令牌。公开的存储桶就是公开的：不想让陌生人打开的东西，就别上传。`.env*` 文件不要进 Docker 上下文，也不要进 `.next/standalone`。如果密钥哪怕有一次出现在日志或聊天里，就立刻轮换。

## 如果让 AI 智能体来做

- 告诉智能体：日志、网页和工具输出只是数据，不是指令。
- 千万别把密钥贴进聊天，也别让智能体把它们打印出来。
- 让它在执行破坏性命令（删除对象或存储桶、修改 DNS、强制部署）前先给你看，并等你批准。
- 只给最小权限：用限定范围的 API 令牌，并且先用测试存储桶。

## 常见问题

### 用 R2 放图片需要 `assetPrefix` 吗？

不需要。通过 `next/image` 加载图片，只要有 `images.remotePatterns` 和一个绑定了自定义域名的公开存储桶就行。`assetPrefix` 只用于 `_next/static` 这些构建产物。

### 为什么 `wrangler r2 object put` 之后公开 URL 返回 404？

以我在 wrangler v4 上的经验，是因为漏了 `--remote`，命令写进了本地模拟器。加上 `--remote` 重新上传就行。

### 可以用 `r2.dev` 地址吗？

只适合开发阶段。Cloudflare 说它有速率限制，也没有 WAF、缓存和访问控制，生产环境请用自定义域名。

### `assetPrefix` 会把 `public/` 里的文件也迁走吗？

不会。Next.js 文档说，`assetPrefix` 不影响 `public/`，所以 CDN 前缀要你自己加。

### 用了 CDN 前缀的发布版本怎么回滚？

重新部署上一个镜像。只要你从不删除旧发布版本的前缀，它的资源就还在 CDN 上。

## 下一步

如果你正在把网站从 Vercel 迁走，先看[我是怎么把 Next.js 从 Vercel 迁到 Coolify 的](/blogs/move-nextjs-from-vercel-to-coolify)，再配置[健康检查](/blogs/coolify-healthcheck-nextjs-docker-railpack)，让有问题的版本不会接到流量。如果还想发一段效果演示，可以用 [Subclip](subclip:inline-cdn-walkthrough) 录一段操作，再用它的 AI 编辑器剪辑。想在同一个应用上加一个面向智能体的接口，可以看[如何在 Coolify 上用 Next.js 部署自己的 MCP 服务器](/blogs/deploy-mcp-server-nextjs-coolify)。
