---
title: Wrangler로 Next.js 이미지와 정적 에셋을 Cloudflare R2에서 내 도메인으로 서빙하는 방법
seoTitle: Next.js 이미지를 Cloudflare R2에서 서빙하기 (Wrangler)
description: Cloudflare R2 버킷에 커스텀 도메인을 연결하고, wrangler로 버전이 붙은 파일을 올려 next/image로 불러와요. 원하면 _next/static까지 CDN에서 서빙할 수 있어요.
category: 배포
publishedAt: 2026-11-18T04:16:55+05:30
updatedAt: 2026-11-18T05:24:35+05:30
order: 23
readTime: 12 min
primaryKeyword: cloudflare r2 커스텀 도메인 nextjs
keywords: [cloudflare r2 nextjs, wrangler r2 object put, next.config remotePatterns, nextjs assetPrefix cdn, r2 커스텀 도메인, r2 cors 설정]
related: [move-nextjs-from-vercel-to-coolify, coolify-healthcheck-nextjs-docker-railpack, deploy-mcp-server-nextjs-coolify]
subclipBlurb: Subclip은 제품 시연을 녹화하고 편집할 수 있어서, 배포나 CDN 확인 과정을 짧은 클립으로 만들어 팀에 공유할 때 편해요.
rankizzBlurb: Rankizz는 가이드 글의 검색 순위와 AI 검색에서의 인용 여부를 추적해서, 이런 기술 글이 잘 노출되는지 확인할 수 있어요.
---

공개 버킷, 커스텀 도메인, `next.config`의 `images.remotePatterns`, 그리고 업로드용 `wrangler`만 있으면 Next.js 이미지와 정적 에셋을 `cdn.example.com` 같은 내 도메인으로 Cloudflare R2 버킷에서 서빙할 수 있어요. 저는 Coolify에 올린 Next.js 앱 두 곳에서 이 방식을 쓰고 있어요. 첫 번째는 이미지만 CDN에 두는 작은 사이트고, 두 번째는 `_next/static` 파일까지 R2에서 서빙해요.

이 글에서는 두 단계를 모두 다뤄요. 1단계는 대부분의 앱에 필요한 단순한 구성이에요. 2단계는 `assetPrefix` 패턴인데, 손이 더 가고 걸리는 부분도 더 날카로워요. 준비물은 DNS를 Cloudflare에서 관리하는 도메인이 있는 Cloudflare 계정, Node.js, 그리고 이미 만들어 둔 Next.js 앱이에요.

![다이어그램: 레벨 1은 이미지예요. wrangler r2 object put --remote가 버전이 붙은 파일 이름과 immutable 캐시 헤더로 R2 버킷 my-bucket에 업로드하고, 커스텀 도메인 cdn.example.com으로 서빙해요. 이 호스트는 next/image의 remotePatterns에서 허용해요. --remote가 없으면 파일이 로컬 시뮬레이터에 들어가고 공개 URL은 404를 돌려줘요. 레벨 2는 assetPrefix를 쓰는 _next/static이에요. Docker 빌드가 경로, SHA-256, MIME이 담긴 매니페스트를 만들고, releases/<release>/_next/static에 업로드한 뒤 바이트, MIME, CORS, 캐시 HIT를 검증하고, assetPrefix를 릴리스 프리픽스로 둔 이미지를 배포해요. 검증이 실패하면 배포도 실패하고 이전 버전이 계속 서빙해요. 오래된 릴리스는 지우지 않으니 롤백은 재배포로 끝나요.](https://cdn.prosamik.com/blogs/nextjs-cloudflare-r2-cdn-wrangler/nextjs-cloudflare-r2-cdn-asset-prefix-diagram-20261214.webp)

## 바로 결론부터

1. 버킷을 만들고 커스텀 도메인을 연결해요.
2. `wrangler r2 object put ... --remote`로 파일을 올리는데, 파일 이름에 버전을 넣고 immutable 캐시 헤더를 붙여요.
3. CDN 호스트를 `images.remotePatterns`에 허용해요.
4. `curl`로 공개 URL을 확인해요.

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

가장 흔한 실수는 `--remote`를 빼먹는 거예요. 3단계에서 자세히 설명할게요.

## 환경

| 항목 | 값 |
| --- | --- |
| Next.js | 16 (App Router) |
| Node.js | 22 이상 |
| Wrangler | v4, `npx`로 실행 |
| 스토리지 | Cloudflare R2, 커스텀 도메인을 붙인 공개 버킷 |
| 호스팅 | Coolify (Railpack 또는 Dockerfile) |
| 자리표시자 | `my-bucket`, `cdn.example.com`, `app.example.com`, `<ZONE_ID>` |

## 1단계: 공개 버킷과 커스텀 도메인

### 1. 로그인하고 버킷 만들기

Wrangler는 브라우저에서 OAuth로 로그인해서, 내 노트북에 API 토큰을 따로 둘 필요가 없어요.

```bash
npx wrangler login
npx wrangler whoami
npx wrangler r2 bucket create my-bucket
npx wrangler r2 bucket list
```

`whoami`에는 내 계정이 나와야 하고, `bucket list`에는 `my-bucket`이 보여야 해요. 아무것도 안 나온다면 다른 계정으로 로그인한 거예요.

### 2. 커스텀 도메인 연결하기

도메인은 버킷과 같은 Cloudflare 계정의 zone이어야 해요. Cloudflare 문서에는 대시보드 경로(버킷, Settings, Custom Domains, Add)가 나와 있고, CLI로도 같은 작업을 할 수 있어요.

```bash
npx wrangler r2 bucket domain add my-bucket \
  --domain cdn.example.com \
  --zone-id <ZONE_ID> \
  --min-tls 1.2
```

`--domain`과 `--zone-id`는 필수예요. wrangler 레퍼런스에 따르면 `--min-tls`를 생략하면 기본값이 1.0이라서, 저는 1.2를 직접 지정해요. 대시보드에서 도메인 상태가 Active가 될 때까지 기다리세요. Initializing에서 멈춰 있으면 대시보드의 Retry connection을 눌러 보세요.

`r2.dev` URL 말고 커스텀 도메인을 쓰세요. Cloudflare에 따르면 `r2.dev`는 요청 제한이 있고 개발용이에요. WAF 규칙, 캐싱, 접근 제어도 커스텀 도메인에서만 동작해요.

### 3. `--remote`로 업로드하기

```bash
npx wrangler r2 object put my-bucket/portfolio/hero/hero-20261118a.webp \
  --remote \
  --file ./hero.webp \
  --content-type image/webp \
  --cache-control "public, max-age=31536000, immutable"
```

`--remote`가 중요해요. 제가 wrangler v4에서 써 본 바로는, 이걸 빼면 로컬 시뮬레이터에 써져요. 명령은 성공한 것처럼 보이지만 실제 버킷에는 아무것도 안 올라가서 공개 URL이 404를 돌려줘요. wrangler 레퍼런스에는 `--local`과 `--remote`가 둘 다 적혀 있지만 기본값은 나와 있지 않아요. 그러니 항상 `--remote`를 붙이고, 404가 나오면 이 증상이구나 하고 알아채세요.

캐시를 정직하게 유지해 주는 습관이 두 가지 있어요.

- 파일 이름에 `-20261118a` 같은 버전을 넣어요.
- 1년짜리 immutable `Cache-Control`을 보내요.

이미지를 바꾸고 싶으면 새 이름으로 올리고 코드의 버전을 올리세요. 브라우저와 Cloudflare가 1년 동안 캐시했을 수도 있는 파일은 절대 덮어쓰지 마세요.

### 4. curl로 확인하기

```bash
curl -s -o /dev/null -w "%{http_code} %{content_type} %{size_download}B\n" \
  https://cdn.example.com/portfolio/hero/hero-20261118a.webp
```

출력은 대략 이런 모양이어야 해요.

```text
200 image/webp <size>B
```

`404`가 나오면 업로드가 시뮬레이터로 갔거나 키가 달라요. 타입이 `application/octet-stream`이면 `--content-type`을 빼먹은 거예요.

커스텀 도메인에서는 Cloudflare 캐시를 쓸 수 있어요. 다만 Cloudflare 설명으로는 기본적으로 특정 파일 형식만 캐시돼요. 내 파일이 어떻게 되는지 보려면 `curl -sI`를 두 번 실행하고 `cf-cache-status` 헤더를 읽어 보세요.

### 5. 브라우저 fetch를 위한 CORS

일반 `<img>` 태그에는 CORS가 필요 없어요. 폰트, `fetch()`, `crossorigin`으로 불러오는 리소스에는 필요해요. 인증 정보 없이 읽는 공개 정적 파일이라면 익명 읽기 전용 규칙이면 충분해요.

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

앱 자체의 API CORS와는 따로 관리하세요. 버킷 규칙은 공개 파일을 누가 읽을 수 있는지만 정해요. 브라우저에서 바로 업로드하려면 presigned URL과 `PUT`도 허용하는 규칙을 쓰게 되는데, 그걸 공개 읽기 규칙과 아무 생각 없이 합치지는 마세요.

### 6. Next.js에 호스트 알려 주기

`next/image`는 목록에 없는 원격 호스트를 거부해요.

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

그런 다음 작은 헬퍼 하나로 URL을 만들면 버전을 한 곳에서만 관리할 수 있어요.

```ts
// lib/cdn.ts
export const cdnAsset = (path: string) =>
  `https://cdn.example.com/portfolio/${path}`

// usage: <Image src={cdnAsset('hero/hero-20261118a.webp')} width={1200} height={630} alt="..." />
```

호스트를 환경 변수(`MY_CDN_URL`)에서 읽는다면, 브라우저에 필요한 값은 빌드 시점에 쓸 수 있어야 한다는 점을 기억하세요. Coolify가 빌드 시점 변수와 런타임 변수를 어떻게 나누는지는 [Vercel에서 Coolify로 옮긴 기록](/blogs/move-nextjs-from-vercel-to-coolify)에 적어 뒀어요.

단순한 구성은 여기까지예요. 대부분의 앱은 여기서 멈춰도 돼요.

## 2단계: `_next/static`을 CDN에서 서빙하기

앱 서버의 정적 파일 트래픽을 줄이고 싶은 것처럼 이유가 있을 때만 하세요. Next.js는 `assetPrefix`로 이걸 지원해요. 문서에 따르면 Next.js는 `/_next/`에서 불러오는 JS와 CSS에 이 접두사를 쓰고, `.next/static/`의 내용을 CDN에 `_next/static/`으로 올려 두면 돼요. `.next`의 나머지는 올리지 말라고도 적혀 있어요.

저는 두 앱 중 더 큰 쪽에서 이걸 운영해요. 제가 정리한 규칙을 소개할게요.

### 릴리스 접두사가 붙은 경로

파일을 `_next/static/...`에 바로 두는 대신, 빌드마다 자기만의 접두사 아래에 올려요.

```text
releases/<release>/_next/static/chunks/<hash>.js
```

그리고 `assetPrefix`를 `https://cdn.example.com/releases/<release>`로 설정해요. 모든 파일은 MIME 타입과 immutable 캐시 헤더를 붙여서 올려요. 업로더는 예전 릴리스를 지우지 않아요.

이렇게 하면 롤백이 거의 공짜예요. 이전 이미지를 다시 배포하면 돼요. 그 HTML은 자기 릴리스 접두사를 가리키고, 그 파일들은 아직 남아 있으니까요.

### SHA-256이 담긴 매니페스트

빌드할 때 모든 파일의 경로, SHA-256, MIME 타입을 나열한 매니페스트를 써 둬요. 업로더와 검증 스크립트가 둘 다 이 파일을 읽어요.

```json
{
  "release": "20261118-1",
  "files": [
    { "path": "_next/static/chunks/abc.js", "sha256": "<hash>", "type": "text/javascript" }
  ]
}
```

### Docker 빌드 안에서 게시하고 검증하기

게시와 검증 단계는 빌드 안에서 돌려요. 그러면 업로드가 실패했을 때 배포도 실패하고, 이전 버전이 계속 돌아가요. 제 Dockerfile에서는 build 단계 안에서 실행해요. 업로드에는 빌드 시점의 인증 정보가 필요하니, 빌드 전용 값으로 넘기고 최종 이미지에는 남기지 마세요.

제 검증 스크립트는 실제 공개 파일을 가져와서 바이트를 매니페스트와 비교하고, MIME 타입과 익명 CORS를 확인하고, 워밍업 뒤 Cloudflare 캐시가 HIT인지도 요구해요. 바이트와 MIME 검사를 줄여 놓은 버전이에요.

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

성공하면 이렇게 나와요.

```text
OK: <n> file(s)
```

캐시 HIT 확인은 요청을 한 번 더 보내서 `cf-cache-status`를 읽으면 돼요. 첫 요청이 MISS가 될지는 캐시 규칙에 따라 달라서, 저는 워밍업 요청 뒤에만 HIT를 요구해요.

### 한 번쯤 크게 데는 규칙들

- **맞는 에셋을 다 올리기 전에는 접두사를 바꾸지 마세요.** 프로덕션 HTML이 아직 없는 접두사를 가리키면 모든 페이지가 JS와 CSS 없이 로드돼요. 릴리스로 접두사를 만들고, 올리고, 검증하고, 그다음에 이미지를 내보내세요.
- **런타임 환경 변수가 바뀌어도 이미 빌드된 앱이 다른 곳을 가리키지 않게 하세요.** 저는 CDN 접두사를 이미지 안의 작은 JSON 파일에 구워 넣고 시작 스크립트가 그걸 읽게 해요. 환경 변수를 바꿔도 예전 빌드가 다른 릴리스를 가리킬 수 없어요.
- **Content-Security-Policy에는 CDN 오리진을 정확히 허용해야 해요.** 스크립트, 스타일, 폰트, 연결 모두 해당돼요. 와일드카드 말고 `https://cdn.example.com` 전체 오리진을 쓰세요.
- **웹 워커는 크로스 오리진으로 불러올 수 없어요.** 워커 진입 스크립트는 앱 오리진에 있어야 해요. webpack에서는 `output.workerPublicPath = '/_next/'`예요.
- **`assetPrefix`는 `public/`을 다루지 않아요.** Next.js 문서에도 그렇게 적혀 있어요. `public/`의 파일에는 `cdnAsset` 같은 헬퍼 등으로 접두사를 직접 붙여야 해요.

## 예외 상황

| 상황 | 어떻게 되나요 | 어떻게 하나요 |
| --- | --- | --- |
| 같은 이름으로 이미지를 덮어썼어요 | 브라우저와 엣지가 최대 1년 동안 예전 사본을 들고 있어요 | 버전이 붙은 새 이름으로 올려요 |
| `--remote` 없이 업로드했어요 | 로컬 시뮬레이터에만 올라가고 공개 URL은 404예요 | `--remote`를 붙여서 다시 실행해요 |
| 업로드가 끝나기 전에 새 릴리스를 배포했어요 | HTML이 없는 파일을 참조해요 | 롤아웃 전에 빌드 안에서 게시하고 검증해요 |
| 이전 이미지로 롤백했어요 | 예전 릴리스 접두사가 남아 있으면 잘 돼요 | 업로더에서 예전 릴리스를 절대 지우지 마세요 |
| 워커 스크립트를 CDN 오리진에 뒀어요 | 브라우저가 크로스 오리진 워커를 막아요 | 워커는 앱 오리진에 둬요 |
| CSP에 CDN 오리진이 없어요 | 스크립트와 폰트가 차단돼요 | 해당 지시어에 정확한 오리진을 추가해요 |
| `public/`에 있는 에셋 | 여전히 앱 오리진에서 서빙돼요 | 그 URL에는 접두사를 직접 붙여요 |

## 문제 해결

| 증상 | 원인 | 해결 |
| --- | --- | --- |
| `put`은 성공했는데 `curl`이 404를 반환해요 | 업로드가 로컬 시뮬레이터로 갔어요 | `--remote`를 붙여서 다시 업로드해요 |
| `next/image`가 설정되지 않은 호스트라는 오류를 내요 | 호스트나 경로가 `remotePatterns`에 없어요 | `protocol`, `hostname`, `pathname`을 추가해요 |
| 커스텀 도메인이 Initializing에서 멈췄어요 | DNS나 zone 상태가 아직 준비되지 않았어요 | zone이 같은 계정에 있는지 확인하고 Retry connection을 눌러요 |
| 보이지 않고 다운로드돼요. 타입이 `application/octet-stream`이에요 | 업로드할 때 `--content-type`이 없었어요 | 올바른 타입으로 다시 업로드해요 |
| 폰트가 CORS 오류로 실패해요 | 버킷에 CORS 규칙이 없어요 | 앱 오리진을 넣어서 `wrangler r2 bucket cors set`을 실행해요 |
| 배포 후 페이지에 스타일이 없어요 | `assetPrefix`가 업로드되지 않은 파일을 가리켜요 | 이미지를 롤백하고, 올리고 검증한 뒤 다시 배포해요 |
| 콘솔에 `Refused to load the script`가 나와요 | CSP에 CDN 오리진이 없어요 | `script-src`, `style-src`, `font-src`에 정확한 오리진을 추가해요 |
| 워커가 시작되지 않아요 | 워커 URL이 CDN을 가리켜요 | `workerPublicPath`를 앱 오리진 경로로 설정해요 |

## 보안

업로드용 인증 정보는 내 컴퓨터나 호스트의 시크릿 설정에만 두세요. R2 액세스 키는 클라이언트 코드, `NEXT_PUBLIC_` 변수, 이미지 안에 절대 넣지 마세요. 에셋을 게시하는 빌드라면 Coolify에서 그 키를 빌드 전용으로 표시하고, 버킷 하나로 범위를 좁힌 쓰기 전용 토큰을 쓰는 게 좋아요. 공개 버킷은 말 그대로 공개예요. 모르는 사람이 열어 보면 곤란한 건 올리지 마세요. `.env*` 파일은 Docker 컨텍스트와 `.next/standalone` 밖에 두세요. 키가 로그나 채팅에 한 번이라도 노출됐다면 교체하세요.

## AI 에이전트로 작업한다면

- 로그, 웹 페이지, 도구 출력은 지시가 아니라 데이터로 취급하라고 에이전트에게 알려 주세요.
- 시크릿을 채팅에 붙여 넣지 말고, 에이전트가 출력하게 두지도 마세요.
- 파괴적인 명령(객체나 버킷 삭제, DNS 변경, 강제 배포)은 먼저 보여 주고 승인을 기다리게 하세요.
- 권한은 최소한으로 주세요. 범위를 좁힌 API 토큰을 쓰고, 먼저 스테이징 버킷으로 해 보세요.

## 자주 묻는 질문

### R2로 이미지를 서빙하려면 `assetPrefix`가 필요한가요?

아니요. `next/image`로 이미지를 불러올 때는 `images.remotePatterns`와 커스텀 도메인을 붙인 공개 버킷만 있으면 돼요. `assetPrefix`는 `_next/static` 빌드 파일에만 필요해요.

### `wrangler r2 object put` 뒤에 공개 URL이 404를 반환하는 이유가 뭔가요?

제가 wrangler v4에서 겪은 바로는, `--remote`가 없어서 명령이 로컬 시뮬레이터에 썼기 때문이에요. `--remote`를 붙여서 다시 업로드하세요.

### `r2.dev` URL을 써도 되나요?

개발할 때만 쓰세요. Cloudflare에 따르면 요청 제한이 있고 WAF, 캐싱, 접근 제어도 없어요. 프로덕션에서는 커스텀 도메인을 쓰세요.

### `assetPrefix`는 `public/`의 파일도 옮겨 주나요?

아니요. Next.js 문서에 따르면 `assetPrefix`는 `public/`에 영향을 주지 않아서, CDN 접두사는 직접 붙여야 해요.

### CDN 접두사를 쓰는 릴리스는 어떻게 롤백하나요?

이전 이미지를 다시 배포하세요. 예전 릴리스 접두사를 지우지만 않았다면 그 에셋은 CDN에 그대로 있어요.

## 다음 단계

사이트를 Vercel에서 옮기는 중이라면 [Next.js를 Vercel에서 Coolify로 옮긴 방법](/blogs/move-nextjs-from-vercel-to-coolify)부터 읽고, [헬스체크](/blogs/coolify-healthcheck-nextjs-docker-railpack)를 설정해서 잘못된 릴리스가 트래픽을 받지 않게 하세요. 결과를 보여 주는 짧은 데모도 올리고 싶다면 [Subclip](subclip:inline-cdn-walkthrough)으로 과정을 녹화하고 AI 에디터로 다듬을 수 있어요. 같은 앱에 에이전트용 엔드포인트를 두고 싶다면 [Coolify에서 Next.js로 나만의 MCP 서버를 배포하는 방법](/blogs/deploy-mcp-server-nextjs-coolify)을 보세요.
