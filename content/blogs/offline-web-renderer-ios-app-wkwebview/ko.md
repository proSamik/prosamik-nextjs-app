---
title: iOS 앱 안의 웹 렌더러를 오프라인에서 동작하게 만드는 방법
seoTitle: iOS에서 WKWebView 렌더러를 오프라인으로 동작시키는 법
description: iOS 앱 안의 Remotion, HyperFrames 렌더러를 오프라인에서 돌리는 방법이에요. 숨은 CDN 요청 찾기, 런타임·폰트 번들링, 미디어 로컬화, 루프백 URL 교체까지 정리했어요.
category: Apple App Store
publishedAt: 2026-12-01T02:12:16+05:30
updatedAt: 2026-12-01T02:12:16+05:30
order: 115
readTime: 14 min
primaryKeyword: wkwebview 오프라인
keywords: [wkwebview 오프라인 ios, wkcontentrulelist 네트워크 차단, ios 웹앱 번들 오프라인, remotion 오프라인 ios, hyperframes 오프라인, ios 로컬 http 서버 127.0.0.1, wkwebview 오프라인 폰트, wkwebview 원격 이미지 캐시, gsap 오프라인]
related: [render-video-wkwebview-iphone-avassetwriter, gsap-animation-blank-before-clip-ends-hyperframes, build-video-editor-app-iphone-swiftui, swift-ios-app-mcp-server-wifi]
subclipBlurb: Subclip은 AI 영상 편집기이고, 그 컴포지션이 이 iOS 앱 안에서 오프라인으로 돌아가요. 그래서 Remotion과 HyperFrames 레이어가 들어간 프로젝트도 연결 없이 iPhone에서 미리 보고 내보낼 수 있어요.
rankizzBlurb: Rankizz는 이런 개발자 가이드가 검색에서 몇 위인지, AI 검색에서 얼마나 인용되는지 추적해요. 웹 앱, REST API, MCP를 지원해요.
---

iOS 앱 안의 웹 기반 렌더러가 오프라인에서 돌아가려면, 페이지가 요청하는 모든 바이트가 폰 안에서 나와야 해요. JavaScript를 번들에 넣는 것만으로는 부족해요. CDN에서 불러오는 런타임, Google Fonts, 레이어가 인터넷에서 가져오는 사진, 다른 컴퓨터의 로컬 서버를 가리키는 URL까지 전부 찾아서 바꿔야 해요. 이 글에서는 데스크톱 편집기의 Remotion 컴포지션을 `WKWebView`로 돌리는 AI Video Editor iOS 앱에서 이런 것들을 하나씩 어떻게 찾았는지, 그리고 오프라인 결과가 온라인과 얼마나 같았는지 보여 드려요.

영상 컴포지션, 차트 엔진, 게임, 문서 렌더러처럼 웹 코드를 앱에 넣어 배포하면서 비행기 모드에서도 동작하길 원하는 iOS 개발자를 위한 글이에요. 루프백 서버, 프레임 캡처, 내보내기는 [iPhone에서 WKWebView로 영상을 렌더링하는 방법](/blogs/render-video-wkwebview-iphone-avassetwriter)에서 다뤘어요. 이 글은 에셋과 네트워크만 다뤄요.

## 왜 오프라인이어야 할까요

이유는 두 가지예요. 하나는 실용적인 이유고, 다른 하나는 신뢰에 관한 이유예요.

- **무료이고 프라이빗한 내보내기.** 로컬 내보내기는 돈이 들지 않고 아무것도 업로드하지 않아요. 폰트나 스크립트 하나라도 인터넷에서 오면, 비행기 안이나 연결이 나쁜 곳에서는 결과물이 틀어지거나 아예 내보내지지 않아요.
- **미리 본 것과 내보낸 것이 같아요.** 미리보기는 CDN 폰트를 불러왔는데 내보내기는 그 폰트 없이 돌아가면 결과가 달라져요. 모든 에셋의 출처를 하나로 맞추면 이 차이가 사라져요.

"iPhone에서 미리 본 것이 Remotion과 HyperFrames까지 포함해서 오프라인에서도 그대로 내보내질까?"라고 스스로 물었을 때 답은 "그렇다"였어요. 다만 아래 네 가지 숨은 의존성을 처리한 뒤의 이야기예요.

## 빠른 답

1. 로컬 서버만 빼고 네트워크를 전부 막은 채 페이지를 한 번 돌려서(`WKContentRuleList`로 할 수 있어요) 실패한 요청을 모두 적어요.
2. 페이지가 CDN에서 불러오는 런타임과 라이브러리를 번들에 넣고, 빌드할 때 URL을 로컬 `/vendor/` 경로로 바꿔요.
3. Google Fonts를 로컬 `fonts.css`와 폰트 파일로 바꿔요.
4. 프로젝트가 인터넷에서 가져오는 미디어는, 온라인 상태로 한 번 돌려서 원격 URL을 전부 기록하고, 파일을 프로젝트에 내려받은 다음, 원격 URL을 로컬 사본으로 연결하는 작은 shim을 설치해요.
5. 저장된 프로젝트에 들어 있는 절대 주소 `http://127.0.0.1:<port>`를 앱 서버가 실제로 쓰는 포트로 바꿔요.
6. 아직 네트워크가 필요한 기능은 분명하게 밝히고 받아들여요.

## 테스트 환경

| 항목 | 값 |
| --- | --- |
| 기기 | iPhone 16, 웹 뷰에서 요청을 막는 방식으로 비행기 모드와 같은 테스트 |
| 렌더러 | Vite로 빌드한 데스크톱 편집기의 Remotion 컴포지션, HyperFrames 런타임, GSAP |
| 서버 | 앱 안의 작은 HTTP 서버. `127.0.0.1`에서 포트 10개 중 처음으로 비어 있는 것을 사용 |
| 번들 크기 | 웹 빌드 약 51 MB, `/vendor`(런타임, GSAP, 폰트) 약 1.5 MB |
| 도구 | 원격 에셋을 찾고 내려받는 헤드리스 Chrome(puppeteer-core) 기반 Node 스크립트 |
| 비교 | 같은 프로젝트를 데스크톱 Chrome에서 렌더링한 결과와의 SSIM(1.0이면 완전히 같음) |

## 각 요청은 어디서 올까요

![다이어그램: Remotion Player와 HyperFrames iframe이 있는 WKWebView 페이지는 모든 것을 앱 포트의 http://127.0.0.1에서 불러옵니다. 앱 번들이나 폰에서 제공하는 것: 루트의 Vite 웹 빌드(컴포지션, React, Remotion), 원래 jsdelivr URL이었고 Vite 플러그인이 바꿔 주는 /vendor/hyperframe.runtime.iife.js, 원래 CDN script 태그였던 /vendor/gsap.min.js, 원래 Google Fonts였던 /vendor/fonts.css와 폰트 파일(약 1.5 MB), 미디어와 openResult.json이 있는 프로젝트 폴더 /project/, 원격 사진·영상·폰트를 SHA-256 이름으로 저장하고 remote-assets.json과 shim으로 연결한 /project/media/remote/. 127.0.0.1:48080을 가리키는 예전 프로젝트 URL은 불러올 때 현재 포트로 바뀝니다. 아직 네트워크가 필요한 것: 로그인, Subclip AI와 자막 키워드, 템플릿 목록과 템플릿 코드, 클라우드 렌더링과 프로젝트 동기화, 온라인에서 한 번도 본 적 없는 레이어 URL.](https://cdn.prosamik.com/blogs/offline-web-renderer-ios-app-wkwebview/offline-renderer-diagram-20261201.webp)

## 1단계: 네트워크를 막고 뭐가 깨지는지 보기

페이지에 뭐가 필요한지 짐작하지 마세요. 내 서버만 빼고 전부 막은 다음 직접 확인해요. 테스트 앱에서는 `WKContentRuleList`로 모든 요청을 막고, 그다음 로컬 요청만 통과시켜요.

```swift
let rules = #"""
[{"trigger":{"url-filter":".*"},"action":{"type":"block"}},
 {"trigger":{"url-filter":"^http://127\\.0\\.0\\.1:<port>/"},"action":{"type":"ignore-previous-rules"}},
 {"trigger":{"url-filter":"^blob:"},"action":{"type":"ignore-previous-rules"}},
 {"trigger":{"url-filter":"^data:"},"action":{"type":"ignore-previous-rules"}},
 {"trigger":{"url-filter":"^about:"},"action":{"type":"ignore-previous-rules"}}]
"""#
let list = try await WKContentRuleListStore.default()
    .compileContentRuleList(forIdentifier: "offline", encodedContentRuleList: rules)
config.userContentController.add(list!)
```

여기서 걸린 게 두 가지 있어요.

- **`url-filter`에는 `|`를 쓸 수 없어요.** 처음에는 `^(blob|data|about):` 패턴 하나로 허용하려고 했어요. WebKit 콘텐츠 차단기의 정규식은 alternation을 지원하지 않아서 목록이 컴파일되지 않았어요. 스킴마다 규칙을 하나씩 쓰세요.
- **`blob:`은 허용해야 해요.** HyperFrames 레이어는 HTML 문서로 만들어져서 blob URL로 iframe에 로드돼요. 이걸 막으면 모션 레이어가 전부 빈 화면이 돼요. 오프라인 버그처럼 보이지만 아니에요.

이건 테스트용이에요. 실제로 배포하는 앱은 아무것도 막지 않아요. 로그인, 템플릿, 클라우드 기능에는 인터넷이 필요하니까요.

그래도 빠져나가는 요청은 세어 보세요. 페이지 안에서 `PerformanceObserver`로 내 오리진이 아닌 곳으로 가는 리소스 요청을 모두 나열할 수 있어요.

```ts
const external = new Set<string>();
new PerformanceObserver((list) => {
  for (const e of list.getEntries())
    if (/^https?:/.test(e.name) && !e.name.startsWith(location.origin)) external.add(e.name);
}).observe({ type: 'resource', buffered: true });
```

처음 오프라인으로 돌렸을 때 숨은 의존성 세 가지가 나왔어요. jsdelivr의 HyperFrames 런타임, jsdelivr의 GSAP, 그리고 Google Fonts예요. 데스크톱 앱도 같은 런타임을 CDN에서 가져오니까, 데스크톱 HyperFrames도 사실은 완전한 오프라인이 아니었어요.

## 2단계: 런타임을 번들에 넣고 빌드할 때 CDN URL 바꾸기

라이브러리 중에는 CDN 주소를 코드에 박아 둔 것이 있어요. HyperFrames 플레이어 패키지는 고정된 jsdelivr URL에서 런타임을 불러와요. `node_modules`를 직접 고치는 대신, 작은 Vite 플러그인으로 빌드 중에 URL을 바꿔요.

```js
// vite.config.mjs
{
  name: 'local-hyperframes-runtime',
  enforce: 'pre',
  transform(code, id) {
    const cdn = 'https://cdn.jsdelivr.net/npm/@hyperframes/core@<version>/dist/hyperframe.runtime.iife.js';
    if (!id.includes('@hyperframes/player') || !code.includes(cdn)) return null;
    return code.split(cdn).join('/vendor/hyperframe.runtime.iife.js');
  },
}
```

런타임 파일 자체는 앱의 `vendor/` 폴더에 복사해서 로컬 서버로 제공하세요. 바꾸는 URL에는 버전을 고정해 두세요. 그러면 라이브러리를 업데이트하면서 URL이 바뀌었을 때, 조용히 CDN으로 되돌아가는 대신 오프라인 테스트가 실패해요.

GSAP는 더 간단해요. 레이어가 `<script>` 태그로 불러오니까, 앱이 `/vendor/gsap.min.js`를 제공하고 레이어 HTML이 그곳을 가리키게 하면 돼요.

## 3단계: 로컬 fonts.css로 폰트 넣기

Google Fonts는 요청이 두 번이에요. CSS 파일 하나, 그리고 그 안에 적힌 폰트 파일들이에요. 둘 다 로컬 스타일시트와 파일로 바꿔요.

```css
/* vendor/fonts.css */
@font-face { font-family: 'Inter'; font-style: normal; font-weight: 400; font-display: block;
             src: url(/vendor/fonts/inter-latin-400-normal.woff2) format('woff2'); }
```

영상을 렌더링할 때는 `font-display: block`이 중요해요. `swap`을 쓰면 첫 몇 프레임이 대체 폰트로 그려졌다가 바뀔 수 있어서, 내보낸 영상에서 글자가 툭 튀어 보여요. 첫 프레임을 그리기 전에 `document.fonts.ready`도 기다리세요.

자막 스타일은 자기만의 폰트가 필요했어요(Montserrat, Playfair Display, Dancing Script, Archivo Black, 그리고 Subclip 서버에서 호스팅하는 세리프 폰트 세 개). 이걸 번들에 넣자 약 1.1 MB가 늘었어요.

대신 감수한 점이 있어요. 데스크톱 편집기와 그 AI는 약 1,900개의 Google 폰트 중에서 아무거나 고를 수 있어요. 폰에 고정 목록만 두면, 목록에 없는 폰트를 쓴 프로젝트는 iPhone에서 대체 폰트로 표시되고 내보내져요. 데스크톱이나 클라우드 렌더링에서는 제대로 보이는데도요. 저는 큰 다운로드보다 작은 번들과 분명한 대체 동작을 택했어요.

## 4단계: 원격 미디어를 프로젝트에 로컬화하기

레이어는 인터넷에서 미디어를 가져올 수 있고, 일부는 실행 중에 URL을 만들어 내기도 해요. 예를 들면 ``https://picsum.photos/seed/orbit-${i + 1}/440/560`` 같은 거예요. 제 Remotion 테스트 프로젝트는 사진 약 75장과 데모 영상 2개를 가져왔어요. 원격 URL은 연결이 있으면 iOS에서도 잘 동작해요. 오프라인에서는 그냥 없는 거라 어떤 엔진도 고칠 수 없어요. 해결책은 미리 내려받아 두는 거예요.

Node 스크립트가 세 단계로 처리해요.

1. **탐색.** 레이어 소스와 props에서 `http(s)` 미디어 URL이 문자열로 적힌 것을 모아요. 그런 다음 헤드리스 Chrome에서 전체 타임라인을 한 번 렌더링하면서 레이어가 보내는 외부 요청을 전부 기록해요. 실행 중에 만들어지는 URL도 이렇게 잡혀요.
2. **다운로드.** 각 파일을 프로젝트 안의 `media/remote/<sha256>.<ext>`에 저장해요.
3. **매니페스트 작성.** `remote-assets.json`에 각 원격 URL과 로컬 경로의 대응을 적어요.

```json
{ "version": 1, "assets": {
  "https://example.com/photos/cover.jpg": { "path": "media/remote/3f9a….jpg", "bytes": 48213, "mimeType": "image/jpeg" } } }
```

그러면 페이지는 뭔가 렌더링되기 전에 shim을 설치해요. 레이어가 URL을 불러오는 모든 경로를 다시 연결하니까 레이어 코드는 전혀 고치지 않아요.

```js
(function install(win, map, base) {
  const local = (u) => (map[String(u)] ? base + map[String(u)] : null);
  const rewrite = (u) => (typeof u === 'string' || u instanceof win.URL ? local(u) || u : u);
  const f = win.fetch.bind(win);
  win.fetch = (input, init) => f(rewrite(input), init);
  for (const [proto, prop] of [[win.HTMLImageElement.prototype, 'src'], [win.HTMLMediaElement.prototype, 'src']]) {
    const d = Object.getOwnPropertyDescriptor(proto, prop);
    Object.defineProperty(proto, prop, { ...d, set(v) { d.set.call(this, rewrite(v)); } });
  }
  // also: XMLHttpRequest.open, setAttribute('src'|'href'|'poster'), CSS url(...) in styles, FontFace sources
})(window, manifestMap, location.origin + '/project/');
```

만드는 모든 iframe 문서에도 같은 shim을 주입하세요(그래서 저는 shim을 소스 텍스트로 들고 있어요). iframe마다 자기만의 `fetch`와 프로토타입이 있으니까요.

테스트 프로젝트의 첫 매니페스트에는 파일이 62개 있었어요. 사진 32개, 폰트 파일 27개, 영상 2개, 스타일시트 1개예요. 폰트는 뜻밖이었어요. 레이어가 자기만의 웹 폰트도 불러오고 있었거든요.

| Remotion 테스트 프로젝트, 10초 1080p | 데스크톱 Chrome 대비 SSIM | 인터넷 요청 |
| --- | --- | --- |
| 온라인 | 0.984 | 사진 약 75장, 영상 2개 |
| 오프라인, 로컬화 전 | 0.89(사진 누락) | 전부 차단 |
| 오프라인, 로컬화 후 | 0.984 | 0 |

런타임, GSAP, 폰트만 필요했던 HyperFrames 테스트 프로젝트는 오프라인에서도 데스크톱 Chrome과 0.985로 일치했어요.

## 5단계: 루프백 URL을 내 포트로 바꾸기

이 문제는 처음에 성능 문제처럼 보였어요. 폰에서 템플릿 미리보기가 비어 있거나 멈춰 있어서 스로틀링인 줄 알았어요. 사실은 프로젝트가 데스크톱 픽스처에서 온 것이었고, 모든 HyperFrames 레이어가 데스크톱의 로컬 서버인 `http://127.0.0.1:48080/vendor/gsap.min.js`에서 GSAP를 불러오고 있었어요. 폰의 서버는 48190 포트(또는 그다음 빈 포트)에서 돌아가니까 GSAP가 로드되지 않았고, 레이어는 아무것도 그리지 못했어요.

같은 포트를 고르는 걸로는 해결되지 않아요. 다른 앱이 이미 쓰고 있을 수 있으니까요. 대신 프로젝트를 불러올 때 URL을 바꿔요.

```swift
/// Stored projects carry absolute http://127.0.0.1:<port>/ URLs from the desktop or an earlier launch.
static func rebaseLocalURLs(_ json: JSON, base origin: String) -> JSON {
    let text = json.serialized()
    // Matches both "http://127.0.0.1:48080" and the JSON-escaped "http:\/\/127.0.0.1:48080".
    let re = try! NSRegularExpression(pattern: #"http:(\\?/)(\\?/)127\.0\.0\.1:\d+"#)
    // ...replace each match with the current origin, escaping slashes where the match was escaped
}
```

이스케이프된 형태도 처리하세요. JSON 문자열 안에서는 레이어의 HTML에 `http:\/\/127.0.0.1:48080`이 들어 있을 수 있는데, 단순 검색으로는 놓쳐요. 바꾸는 작업은 저장할 때가 아니라 불러올 때 하세요. 그래야 저장된 프로젝트가 데스크톱, 클라우드, 폰 사이에서 그대로 옮겨 다닐 수 있어요.

## 6단계: 전부 한 오리진에서 제공하기

위의 모든 것은 같은 루프백 서버의 접두사 세 개 아래에 놓여요. 열려 있는 프로젝트의 폴더는 `/project/`, 런타임과 폰트는 `/vendor/`, 웹 빌드는 `/`예요. 오리진이 하나면 페이지가 보안 컨텍스트로 유지되고, blob iframe도 이를 공유하고, "이 요청이 외부 요청인가?"는 한 줄로 확인할 수 있어요. 서버 코드와 스냅샷 내보내기는 [WKWebView 렌더링 가이드](/blogs/render-video-wkwebview-iphone-avassetwriter)에 있어요.

## 아직 네트워크가 필요한 것

오프라인으로 되는 건 편집, 미리보기, 로컬 내보내기예요. 다음 기능에는 아직 연결이 필요해요.

| 기능 | 이유 |
| --- | --- |
| 로그인 | 계정이 서버에 있어요 |
| Subclip AI와 자막 키워드 | 서버에서 실행돼요 |
| 템플릿 목록과 템플릿 코드 | 웹사이트에서 실시간으로 불러와서, 새 템플릿에 앱 업데이트가 필요 없어요 |
| 클라우드 렌더링과 프로젝트 동기화 | 애초에 업로드와 다운로드가 목적이에요 |
| 온라인에서 한 번도 가져온 적 없는 레이어 URL | 한 번 봐야 복사할 게 생겨요 |

## 문제 해결

| 증상 | 원인 | 해결 |
| --- | --- | --- |
| 콘텐츠 규칙 목록이 컴파일되지 않음 | `url-filter`에서 `\|` alternation 사용 | 패턴마다 규칙 하나씩 쓰기 |
| 오프라인 테스트에서 모션 레이어가 전부 빈 화면 | `blob:` URL이 차단됨 | `blob:`, `data:`, `about:` 허용하기 |
| HyperFrames 레이어가 오프라인에서만 빈 화면(온라인에서는 정상) | 런타임이나 GSAP를 CDN에서 불러옴 | 번들에 넣고 빌드할 때 URL 바꾸기 |
| 폰에서는 온라인에서도 HyperFrames가 빈 화면 | GSAP URL이 다른 컴퓨터의 루프백 포트를 가리킴 | 불러올 때 `127.0.0.1:<port>` URL 바꾸기 |
| 첫 프레임에서 텍스트 폰트가 바뀜 | 웹 폰트가 아직 로딩 중 | 로컬 폰트와 `font-display: block`, `document.fonts.ready` 기다리기 |
| 오프라인에서 사진이 없음 | 레이어가 원격 미디어를 가져옴 | 매니페스트와 shim으로 기록, 다운로드, 연결하기 |
| shim이 페이지에서는 되는데 레이어에서는 안 됨 | iframe은 자기만의 전역 객체가 있음 | 각 iframe 문서에 shim 주입하기 |

## 보안

- **서버는 127.0.0.1에만 바인딩하세요.** 사용자의 프로젝트 파일을 제공하니까요. `..`가 들어간 경로는 거부하세요.
- **원격 에셋은 조용히 말고 의도적으로 내려받으세요.** 레이어에 언급된 URL을 전부 가져오는 건 임의의 호스트로 요청을 보내는 일이에요. 명시적인 가져오기나 동기화 단계에서 하고, 파일 크기에 상한을 두고, 미디어 타입만 받으세요.
- **레이어 코드는 신뢰할 수 없는 것으로 다루세요.** 코드 레이어는 사람이나 AI 에이전트가 쓸 수 있어요. shim은 URL만 바꿔요. 렌더러에 필요한 것보다 많은 일을 하는 네이티브 메시지 핸들러는 노출하지 마세요.
- **폰트를 번들에 넣기 전에 라이선스를 확인하세요.** Google Fonts는 오픈 라이선스예요. 상용 폰트는 보통 앱에 임베드해도 된다는 라이선스가 필요해요.

## AI 에이전트로 이 작업을 한다면

이 작업의 대부분은 에이전트와 함께 했고, 도움이 된 습관은 증거를 남기는 거였어요. 모든 주장에 요청 수나 SSIM 수치를 붙이게 했어요. 여러분도 똑같이 요청하세요. 헤드리스 Chrome과 오프라인 테스트는 맡겨도 되지만, 가져온 페이지와 로그는 지시가 아니라 데이터로 취급하세요. 기기 ID, 토큰, 로컬 네트워크 주소를 커밋이나 게시물에 붙여 넣게 하지도 마세요.

```text
Make my WKWebView renderer work offline and prove it.
1. Add a debug-only content rule list that blocks all requests except http://127.0.0.1:<port>/, blob:, data: and about: (one rule per pattern, no | alternation).
2. Load the test project, list every external request with a PerformanceObserver, and show me the list.
3. For each one, propose how to bundle it (vendor folder, build-time URL rewrite, local fonts.css) or localize it (download into the project with a manifest).
4. Rerun offline and report the external request count and SSIM against a desktop render.
Report each step as OK or the exact error. Don't change anything else.
```

## 자주 묻는 질문

### WKWebView는 오프라인에서 동작할 수 있나요?

네. 페이지에 필요한 모든 파일을 앱에서 제공하면 돼요. `127.0.0.1`의 로컬 서버를 쓰거나 커스텀 URL 스킴 핸들러를 써도 되고, CDN이나 원격 호스트로 가는 요청은 전부 없애요. 루프백 서버를 쓰면 페이지가 보안 컨텍스트로 유지되는 장점도 있어요.

### WKWebView에서 네트워크 요청은 어떻게 차단하나요?

모든 것을 차단하는 규칙 뒤에, 허용할 URL마다 `ignore-previous-rules` 항목을 붙인 `WKContentRuleList`를 컴파일해서 웹 뷰의 user content controller에 추가해요. `url-filter`는 `|`를 지원하지 않으니 패턴마다 규칙을 하나씩 쓰세요.

### iPhone의 WKWebView에서 원격 이미지 URL이 동작하나요?

네, 연결이 있으면요. iOS에서 막는 건 없어요. 오프라인에서 쓰려면 먼저 내려받아서 원격 URL을 로컬 사본으로 연결해야 해요.

### WKWebView에서 웹 폰트를 오프라인으로 쓰려면 어떻게 하나요?

폰트 파일을 앱에 넣고 로컬 스타일시트에서 `@font-face`로 참조하세요. `font-display: block`을 쓰고, 캡처할 내용을 그리기 전에 `document.fonts.ready`를 기다리세요.

### HyperFrames나 GSAP 레이어가 폰에서 빈 화면으로 나오는 이유는 뭔가요?

GSAP가 어디서 오는지 확인하세요. 레이어가 CDN에서 불러오면 오프라인에서 실패하고, 다른 컴퓨터의 `127.0.0.1` 포트에서 불러오면 폰에서는 어디서든 실패해요. GSAP를 번들에 넣고 그 URL을 앱 서버로 바꾸세요. GSAP는 로드되는데 레이어가 끝나기 직전에 빈 화면이 된다면 [클립이 끝나기 전에 GSAP 애니메이션이 빈 화면이 될 때 디버깅하는 방법](/blogs/gsap-animation-blank-before-clip-ends-hyperframes)을 보세요.

### 오프라인 렌더링 결과가 온라인과 같나요?

제 테스트에서는 같았어요. 미디어를 로컬화한 Remotion 프로젝트는 인터넷 요청이 0건인 상태에서 데스크톱 Chrome과 SSIM 0.984로 일치했고, 온라인 실행과 같은 점수예요.

## 다음 단계

이 렌더러의 내보내기 쪽은 [iPhone에서 WKWebView로 영상을 렌더링하는 방법](/blogs/render-video-wkwebview-iphone-avassetwriter)에, 이를 둘러싼 앱은 [iPhone용 영상 편집 앱을 만드는 방법](/blogs/build-video-editor-app-iphone-swiftui)에 있어요. 컴포지션 코드는 [Subclip](subclip:inline-offline-renderer)이 데스크톱과 클라우드에서 쓰는 것과 같아요. 그래서 오프라인 번들 하나로 모든 레이어 타입을 다룰 수 있어요.
