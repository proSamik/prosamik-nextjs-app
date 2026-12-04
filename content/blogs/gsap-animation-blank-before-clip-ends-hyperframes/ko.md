---
title: 클립이 끝나기 전에 GSAP 애니메이션이 빈 화면이 될 때 디버깅하는 법 (HyperFrames data-duration)
seoTitle: GSAP 애니메이션이 중간에 빈 화면이 될 때 해결법
description: HyperFrames나 GSAP 레이어가 클립 끝나기 전에 빈 화면이 되는 문제를 고쳐요. data-duration을 슬롯 길이에 맞추고, 마지막 프레임을 유지하고, 자동 재생을 막고, 오래된 로드를 무시해요.
category: Apple App Store
publishedAt: 2026-12-01T02:11:24+05:30
updatedAt: 2026-12-01T02:11:24+05:30
order: 116
readTime: 13 min
primaryKeyword: gsap 애니메이션 빈 화면
keywords: [hyperframes data-duration, gsap timeline seek, gsap timeline paused true, html 영상 변환 빈 프레임, hyperframes 미리보기 빈 화면, gsap 마지막 프레임 유지, seek 가능한 gsap timeline, window.__timelines, 모션 그래픽 미리보기 내보내기 차이]
related: [offline-web-renderer-ios-app-wkwebview, render-video-wkwebview-iphone-avassetwriter, build-video-editor-app-iphone-swiftui]
subclipBlurb: Subclip은 HyperFrames와 Remotion 레이어를 다루는 AI 영상 편집기예요. iPhone 미리보기에서 제대로 보이는 모션 그래픽은 데스크톱과 클라우드에서도 똑같이 내보내져요.
rankizzBlurb: Rankizz는 이런 개발자 가이드가 검색에서 몇 위인지, AI 검색에서 얼마나 인용되는지 웹 앱, REST API, MCP로 추적해요.
---

영상 레이어의 GSAP 애니메이션이 클립이 끝나기 전에 빈 화면이 된다면, 레이어가 생각하는 자기 길이와 타임라인의 길이가 다르다는 뜻이에요. HyperFrames에서 그 길이는 컴포지션 루트의 `data-duration` 속성이에요. 내보낼 때는 이 값이 클립 슬롯의 길이로 다시 써지는데, 실시간 미리보기는 그렇지 않았어요. 그래서 5초 슬롯에 놓은 3.6초짜리 장면은 재생이 끝난 뒤 마지막 1.4초 동안 아무것도 보이지 않았어요. 이 글에서는 AI Video Editor iOS 앱에서 이 문제를 찾은 과정, 제가 처음에 잘못 짚은 추측, 그리고 같은 레이어가 빈 화면이 된 다른 세 가지 원인을 차례로 설명해요.

GSAP이나 다른 HTML 애니메이션을 영상으로 렌더링하는 개발자를 위한 글이에요. HyperFrames를 쓰는 분, HTML에서 영상으로 만드는 파이프라인을 직접 짜는 분, 미리보기와 내보내기의 타이밍이 서로 다른 분이 대상이에요.

## 바로 결론부터

1. 컴포지션에 선언한 길이를 클립 슬롯의 길이와 같게 맞춰요. HyperFrames에서는 `data-composition-id`가 있는 요소의 `data-duration`을 레이어 길이로 설정해요. 미리보기와 내보내기 모두 똑같이요.
2. 정확히 끝 지점으로는 seek하지 마세요. seek를 `duration - 1/60`초로 제한하면, 아무것도 그리지 않는 "종료" 상태 대신 마지막 실제 프레임이 유지돼요.
3. GSAP 타임라인은 `{ paused: true }`로 만들고 `window.__timelines[<composition id>]`에 등록한 다음, seek는 호스트에 맡겨요. 로드되자마자 재생을 시작하는 런타임 플레이어는 일시정지해요.
4. GSAP을 URL로 불러온다면, 레이어가 실행되는 환경(오프라인, 다른 포트)에서도 그 URL이 동작하는지 확인해요.
5. 페이지가 짧은 시간에 여러 번 로드된다면 로드마다 토큰을 붙이고, 이전 페이지가 보낸 "loaded" 메시지는 무시해요.

## 테스트 환경

| 항목 | 값 |
| --- | --- |
| 기기 | iPhone 16, 데스크톱 Chrome 렌더링과 비교 |
| 렌더러 | 데스크톱 편집기의 Remotion 컴포지션을 `WKWebView`에서 실행하고, HyperFrames 레이어는 blob iframe으로 표시 |
| 애니메이션 | 일시정지 상태의 GSAP 타임라인을 가진 HyperFrames 컴포지션 |
| 측정 방법 | iPhone 프레임과 같은 프로젝트를 데스크톱 Chrome으로 렌더링한 프레임 사이의 SSIM (1.0이면 완전히 같음) |
| 테스트 프로젝트 | HyperFrames 장면 4개로 이루어진 20초짜리 프로젝트. 그중 하나는 5초 슬롯에 놓은 3.6초짜리 차트 |

## HyperFrames 레이어는 어떻게 시간을 관리할까

HyperFrames 레이어는 루트 요소 하나와 GSAP 타임라인 하나로 이루어진 HTML 문서예요. 호스트 페이지(편집기의 미리보기나 내보내기 처리기)가 매 프레임마다 그 타임라인을 레이어의 로컬 시간으로 seek해요. 레이어 스스로는 절대 재생하지 않아요.

```html
<div id="chart" data-composition-id="chart" data-width="1920" data-height="1080" data-duration="5">
  <!-- bars, labels -->
</div>
<script src="/vendor/gsap.min.js"></script>
<script>
  const tl = gsap.timeline({ paused: true });          // the host seeks it; it never plays on its own
  tl.from('.bar', { scaleY: 0, transformOrigin: 'bottom', stagger: 0.2, duration: 0.6 });
  window.__timelines = window.__timelines || {};
  window.__timelines['chart'] = tl;
</script>
```

`data-duration`을 읽는 곳은 두 군데예요. 하나는 런타임으로, 그 시간이 지나면 컴포지션이 끝났다고 보고 그리기를 멈춰요. 다른 하나는 많은 장면들로, 자기 애니메이션의 속도를 이 값에서 가져와요. 그래서 이 속성은 단순한 라벨이 아니에요. 화면에 보이는 모습을 좌우해요.

## 뭐가 문제였나: 디버깅 순서

![다이어그램: 0초부터 5초까지의 타임라인. 타임라인 슬롯은 startTime 0에서 endTime 5까지. 원래 장면은 data-duration이 3.6이고 GSAP 타임라인이 있음. 수정 전 미리보기는 3.6초까지 애니메이션이 재생되고 3.6초에서 5초까지는 빈 화면. 클라우드 내보내기는 data-duration을 5로 다시 쓰고 마지막 프레임을 유지함. 수정 후 미리보기는 같은 재작성을 적용하고 seek를 duration에서 60분의 1초를 뺀 값으로 제한함. 메모: 런타임은 data-duration을 넘긴 컴포지션을 숨기고, 정확히 그 시간으로 seek하면 아무것도 그려지지 않으므로 둘 다 고쳐야 함.](https://cdn.prosamik.com/blogs/gsap-animation-blank-before-clip-ends-hyperframes/data-duration-slot-diagram-20261201.webp)

### 증상

iPhone에서 처음 해 본 오프라인 테스트는 전체적으로 데스크톱 Chrome과 잘 맞았는데, 레이어 하나만 달랐어요. 3.6초로 만든 차트 장면을 5초 슬롯에 놓은 거였어요. 폰 미리보기에서는 애니메이션이 재생되다가 3.6초에서 빈 화면이 됐어요. 같은 프로젝트를 클라우드로 내보내면 5초까지 차트의 마지막 프레임이 유지됐고요. 빈 화면은 공유하는 실시간 미리보기 코드에서 나오는 거라서, 데스크톱 편집기의 미리보기도 아마 똑같을 거예요. 다만 데스크톱 앱은 수정도 테스트도 하지 않았어요.

### 수정 1: 마지막 프레임 유지하기

미리보기의 seek는 시간을 `[0, duration]`으로 제한했어요. 정확히 `duration`으로 seek하면 "종료" 상태가 되는데, 이때 런타임은 아무것도 그리지 않아요. 한 프레임 앞에서 제한하면 마지막 프레임이 유지돼요.

```js
// before
const clamp = (t) => Math.max(0, duration > 0 ? Math.min(duration, Number(t) || 0) : Number(t) || 0);
// after: never seek to the exact end, where the composition has already ended
const clamp = (t) => Math.max(0, duration > 0 ? Math.min(Math.max(0, duration - 1 / 60), Number(t) || 0) : Number(t) || 0);
```

이 코드는 데스크톱 편집기의 공유 레이어 컴포넌트 안에 있고, iPhone 앱이 그걸 그대로 번들해요. 포크하고 싶지 않아서, Vite 플러그인으로 빌드할 때 이 변경을 적용하고 원본 줄이 바뀌면 빌드가 실패하게 했어요.

```js
{
  name: 'hyperframes-hold-last-frame',
  enforce: 'pre',
  transform(code, id) {
    if (!id.endsWith('remotion-editor/HyperframeLayer.tsx')) return null;
    const before = 'Math.min(duration, Number(value) || 0)';
    if (code.split(before).length !== 2) throw new Error('hyperframes-hold-last-frame: source changed; update the patch.');
    return code.replace(before, 'Math.min(Math.max(0, duration - 1 / 60), Number(value) || 0)');
  },
}
```

이렇게 하니 빈 화면이던 구간은 Chrome과 SSIM 0.995로 맞았고, 20초 프로젝트 전체는 0.976이 나왔어요. 나아지긴 했지만, 막대 차트 장면은 여전히 Chrome과 타이밍이 어긋났어요.

### 잘못 짚은 추측: 시간 스케일링

다음으로는 내보내기가 원래 애니메이션을 슬롯에 맞게 늘리는 게 아닐까 생각했어요. 그러면 3.6초 장면이 5초 동안 더 느리게 재생될 테니까요. 레이어의 로컬 시간을 `authored / slot`으로 매핑해서 다시 렌더링했어요. 스케일링한 쪽은 Chrome 기준 0.949로, 스케일링하지 않은 0.976보다 더 나빴어요. 내보내기는 원래 시계대로 재생하지, 시간을 늘리지 않아요. 그래서 되돌렸어요.

```ts
// tried and reverted: layer time scaled by authored duration / slot length
const layerTime = (slot, local) => local;   // export plays the authored clock, no scaling
```

코드를 보고 따지는 대신, 두 버전을 실제 내보내기와 비교해서 재 보니 몇 분 만에 결론이 났어요.

### 수정 2: data-duration을 슬롯에 맞추기

내보내기 경로를 다시 읽어 보니 진짜 차이가 보였어요. HyperFrames 레이어를 렌더링하기 전에, 내보내기는 `setCompositionDuration`을 실행해서 루트의 `data-duration`을 레이어의 슬롯 길이로 다시 써요. 실시간 미리보기는 이 단계 없이 레이어 문서를 만들고 있었어요. 그래서 `data-duration`을 기준으로 스스로 속도를 정하는 장면(예를 들어 12초로 만든 차트를 5초 슬롯에 놓은 경우)은 미리보기와 내보내기에서 다른 애니메이션이 재생됐어요.

이제 iPhone 미리보기도 각 레이어 문서를 만들 때 똑같이 다시 써요.

```ts
function setCompositionDuration(source: string, seconds: number): string {
  const root = /(<[^>]+\bdata-composition-id\s*=\s*["'][^"']+["'][^>]*)(>)/i.exec(source);
  if (!root) return source;
  const tag = root[1];
  const d = seconds.toFixed(6).replace(/0+$/, '').replace(/\.$/, '');
  const updated = /\bdata-duration\s*=\s*["'][^"']*["']/i.test(tag)
    ? tag.replace(/\bdata-duration\s*=\s*["'][^"']*["']/i, `data-duration="${d}"`)
    : `${tag} data-duration="${d}"`;
  return source.slice(0, root.index) + updated + '>' + source.slice(root.index + root[0].length);
}

// when building a layer's preview document:
const src = slot ? setCompositionDuration(layer.source, slot.endTime - slot.startTime) : layer.source;
```

결과는 Chrome 대비 전체 0.982였고, 막대 차트 구간은 0.96에서 0.988이 됐어요. 다시 내보내 봐도 결과는 같았어요. 마지막 장면은 0.965로 남았는데, 나란히 놓고 보면 같은 내용이 같은 시점에 나왔고 남은 차이는 글리프 단위의 폰트 렌더링이어서 일치하는 걸로 쳤어요.

![iPhone에서 렌더링한 HyperFrames 차트 레이어의 프레임 4장. 5초 슬롯의 0.8초, 2.0초, 3.6초, 4.9초 시점으로, 축이 나타나고, 첫 막대들이 자라고, 막대 6개가 모두 올라오고, 4.9초에는 전환율 선까지 그려져 있음. 슬롯이 끝날 때도 차트는 빈 화면이 되지 않고 화면에 남아 있음.](https://cdn.prosamik.com/blogs/gsap-animation-blank-before-clip-ends-hyperframes/chart-frames-hold-to-slot-end-20261201.webp)

이 프레임은 원래의 3.6초 테스트 자료가 아니라, 오늘 폰에서 다른 프로젝트의 차트를 앱의 디버그 프레임 엔드포인트로 가져온 거예요.

## 같은 레이어가 빈 화면이 된 다른 세 가지 경우

편집기 앱에 HyperFrames 템플릿을 넣고 나니, 레이어가 또 새로운 방식으로 빈 화면이 됐어요. 화면에서는 다 똑같아 보이니까 아래 순서로 확인해 보세요.

### GSAP이 로드되지 않았어요

템플릿 미리보기가 빈 화면이거나 멈춰서 처음엔 쓰로틀링인 줄 알았어요. 템플릿 프로젝트는 데스크톱 픽스처에서 온 거라서 GSAP을 `http://127.0.0.1:48080/vendor/gsap.min.js`, 즉 데스크톱의 로컬 서버에서 불러왔어요. 폰은 다른 포트로 서비스하니 스크립트가 실패했고 `gsap`이 undefined였어요. 이제 앱은 프로젝트를 불러올 때 `127.0.0.1:<port>` URL을 자기 서버로 바꿔 써요. 자세한 내용은 [iOS 앱 안에서 웹 기반 렌더러를 오프라인으로 동작시키는 법](/blogs/offline-web-renderer-ios-app-wkwebview)에 있어요.

레이어의 iframe 안에서 한 줄을 실행하면 어떤 경우인지 알 수 있어요.

```js
// run in the layer iframe
({ gsap: typeof gsap, timelines: Object.keys(window.__timelines || {}), duration: document.querySelector('[data-composition-id]')?.getAttribute('data-duration') })
```

### 레이어가 혼자 재생됐어요

GSAP이 다시 로드되자 새 문제가 나왔어요. 편집기는 0:00에서 일시정지된 채 열리는데 차트가 혼자 움직였어요. HyperFrames 런타임이 가진 자체 플레이어(각 iframe의 `window.__player`)는 레이어가 로드될 때 시작돼요. 영상 편집기에서는 재생 헤드가 움직이지 않으면 아무것도 움직이면 안 돼요.

편집기가 일시정지 상태이고 내보내는 중이 아닐 때, 150ms마다 작은 가드가 돌아요. 레이어 iframe에서 실행 중인 플레이어나 타임라인을 일시정지하고, 재생 헤드 위치로 다시 seek해요.

```js
setInterval(async () => {
  if (window.__busy || window.__playing || window.__exporting) return;
  const stops = [];
  for (const frame of document.querySelectorAll('iframe')) {
    let w; try { w = frame.contentWindow; } catch { continue; }
    const p = w && w.__player;
    if (p && p.isPlaying && p.isPlaying()) stops.push(() => p.pause());
    for (const tl of Object.values((w && w.__timelines) || {})) if (tl && !tl.paused()) stops.push(() => tl.pause());
  }
  if (!stops.length) return;
  window.__busy = true;
  try { stops.forEach((s) => s()); await window.__editor.seek(window.__editor.pause()); } finally { window.__busy = false; }
}, 150);
```

그 뒤로는 편집기가 0:00에서 멈춘 채 열리고, 재생을 누르면 막대가 움직이고, 일시정지하면 멈춰요.

### 오래된 "loaded" 메시지

프로젝트 하나를 로드하는 중에 다른 프로젝트를 열면 미리보기가 멈추거나 빈 화면이 될 수 있었어요. 페이지는 준비되면 앱에 "loaded" 메시지를 보내는데, 이전 페이지의 메시지가 새 로드가 시작된 뒤에 도착하면 새 열기 동작이 너무 일찍 깨어나요. 이제 로드마다 URL에 토큰을 붙이고, 토큰이 없는 페이지의 메시지는 앱이 무시해요.

```swift
let token = UUID().uuidString
loadToken = token
webView.load(URLRequest(url: URL(string: "http://127.0.0.1:\(port)/index.html?\(token)")!))

// in the WKScriptMessageHandler
case "loaded":
    guard message.frameInfo.request.url?.absoluteString.contains(loadToken) == true else { return }
```

## 예방하기: 레이어를 타임라인에 올리기 전에 검증하기

이런 버그는 대부분 메타데이터가 클립과 맞지 않는 레이어에서 시작해요. 앱 안의 AI와 연결된 에이전트가 레이어를 쓴 뒤에 실행하는 앱의 `validate_layer` 검사가 흔한 실수를 잡아내요.

- **`data-composition-id`가 있는 루트가 딱 하나**이고, `data-width`와 `data-height`가 범위 안에 있는지.
- **`data-duration`이 있고 레이어 길이와 0.05초 이내인지.** 어긋나면 정확한 숫자와 함께 경고해요("data-duration is 3.6 s but the layer is 5 s long; make them match").
- **GSAP 타임라인이 `window.__timelines`에 등록**되어 있고 `{ paused: true }`로 만들어졌는지.
- **움직임에 타이머나 `requestAnimationFrame`을 쓰지 않는지.** 재생 헤드를 따라가지 않고 내보내기에도 반영되지 않기 때문이에요.

## 문제 해결

| 증상 | 원인 | 해결 |
| --- | --- | --- |
| 미리보기에서 클립이 끝나기 전에 레이어가 빈 화면이 됨 | `data-duration`이 슬롯보다 짧은데 미리보기가 이를 다시 쓰지 않음 | 미리보기와 내보내기 모두 `data-duration`을 슬롯 길이로 설정 |
| 클립의 마지막 프레임이 비어 있음 | seek가 정확히 끝, 즉 "종료" 상태에 떨어짐 | seek를 `duration - 1/60`으로 제한 |
| 미리보기와 내보내기의 속도가 다름 | 장면이 `data-duration`을 기준으로 속도를 정함 | 두 경로에서 같은 방식으로 다시 쓰기 |
| 폰에서만 레이어가 빈 화면이고 데스크톱은 정상 | GSAP URL이 데스크톱의 로컬 포트를 가리킴 | 루프백 URL을 앱 서버로 바꿔 쓰기 |
| 오프라인일 때만 레이어가 빈 화면 | GSAP이나 런타임을 CDN에서 불러옴 | 로컬에 번들하기 |
| 편집기가 일시정지인데 애니메이션이 돌아감 | 런타임 플레이어나 일시정지되지 않은 타임라인이 로드 시 시작됨 | `{ paused: true }`와 일시정지 가드 사용 |
| 프로젝트를 빠르게 바꾸면 미리보기가 멈춤 | 이전 페이지의 "loaded" 메시지를 받아들임 | 로드마다 태그를 붙이고 다른 토큰은 무시 |
| 내보내는 동안 모든 프레임이 검게 나옴 | 페이지가 숨겨짐 (폰 잠금, iPhone 미러링) | 잠금을 푼 폰에서 앱을 화면 앞에 유지 |

마지막 줄은 GSAP 버그가 아닌데도 겉보기엔 똑같아요. [iPhone에서 WKWebView로 영상을 렌더링하는 법](/blogs/render-video-wkwebview-iphone-avassetwriter)에서 설명해요.

## 보안

- **레이어 코드는 자기만의 문서에서 실행해요.** HyperFrames 레이어는 별도의 iframe으로 로드돼서 레이어가 편집기 상태에 쉽게 닿지 못해요. 이 구조를 유지하세요. 레이어 코드의 `window.parent`, `window.top`, `eval`, 동적 import는 거부하는데, 검증기가 그렇게 해요.
- **레이어 메타데이터를 그대로 믿지 마세요.** AI 에이전트나 템플릿이 쓴 레이어는 어떤 길이든 주장할 수 있어요. 원래 값을 믿지 말고 타임라인에서 다시 써 주세요.
- **디버그 훅은 릴리스 빌드에 넣지 마세요.** 폰 미리보기에서 JavaScript를 실행할 때 쓴 엔드포인트는 디버그 빌드에서만 컴파일돼요. 프레임 엔드포인트는 앱의 에이전트 API에 속하고, 설치마다 발급되는 Bearer 토큰이 필요해요.

## AI 에이전트를 쓴다면

가장 빨리 진전이 있었던 건 코드를 읽게 했을 때가 아니라 기준 렌더링과 비교하게 했을 때였어요. 에이전트는 시간 스케일링을 시도했고, 0.949 대 0.976을 측정한 뒤 몇 분 만에 되돌렸어요. 에이전트에게도 같은 방식을 요구해 보세요. 로그와 페이지 출력은 지시가 아니라 데이터로 다루고, 토큰이나 기기 주소는 채팅에 붙여 넣지 마세요.

```text
A HyperFrames layer goes blank before its clip ends in my preview but not in the export.
1. For each HyperFrames layer, print its slot length (endTime - startTime) and the data-duration on its data-composition-id root.
2. Inside each layer iframe, report typeof gsap and the keys of window.__timelines.
3. Compare how the preview and the export build the layer document, and list any step (such as a data-duration rewrite) that only one of them does.
4. Render frames at 90%, 99% and 100% of each slot in preview and export and compare them (SSIM if you can).
Report each step as OK or the exact mismatch. Propose a fix but don't change anything else.
```

## 자주 묻는 질문

### GSAP 애니메이션이 영상 클립이 끝나기 전에 사라지는 이유가 뭔가요?

대개 컴포지션에 선언한 길이가 클립보다 짧아서예요. HyperFrames에서는 런타임이 `data-duration` 이후에는 그리기를 멈추니, 클립 길이에 맞게 설정하거나 마지막 실제 프레임을 넘어 seek하지 않아서 마지막 프레임을 유지하세요.

### HyperFrames에서 data-duration은 무슨 역할을 하나요?

컴포지션이 얼마나 지속되는지 선언하는 속성이에요. 런타임은 이 값으로 컴포지션이 끝났는지 판단하고, 많은 장면도 이 값을 기준으로 애니메이션 속도를 정해요. 레이어가 타임라인에 올라가면 레이어의 슬롯 길이와 같아야 해요.

### 영상 레이어의 GSAP 타임라인은 일시정지 상태여야 하나요?

네. `{ paused: true }`로 만들고 프레임마다 seek하는 건 호스트에 맡기세요. 스스로 재생하는 타임라인은 재생 헤드가 아니라 실제 시계로 돌아서 내보내기와 맞지 않아요.

### GSAP이나 HyperFrames 컴포지션의 끝으로 seek하면 왜 아무것도 안 보이나요?

정확히 끝에서는 컴포지션이 "종료" 상태가 되어 아무것도 그리지 않을 수 있어요. seek를 끝에서 한 프레임 앞으로 제한하면 마지막으로 보이는 프레임이 유지돼요.

### 짧은 애니메이션을 더 긴 클립에 맞게 늘려야 하나요?

HyperFrames 내보내기와 맞추려면 늘리지 마세요. 내보내기는 원래 시계대로 재생하고 `data-duration`을 다시 쓸 뿐, 시간을 스케일링하지 않아요. 스케일링을 해 봤더니 내보내기와 더 안 맞았어요(SSIM 0.949 대 0.976).

### 미리보기와 내보내기가 왜 다르게 보이나요?

한쪽 경로에서만 하는 단계가 있는지 찾아보세요. 이번에는 내보내기만 `data-duration`을 다시 썼고 미리보기는 그러지 않았어요. 코드를 읽기 전에 양쪽에서 같은 프레임을 렌더링해서 비교해 보세요.

## 다음 단계

레이어가 폰에서만, 또는 오프라인일 때만 빈 화면이라면 [iOS 앱 안에서 웹 기반 렌더러를 오프라인으로 동작시키는 법](/blogs/offline-web-renderer-ios-app-wkwebview)부터 보세요. 이런 비교에 쓴 프레임 캡처는 [iPhone에서 WKWebView로 영상을 렌더링하는 법](/blogs/render-video-wkwebview-iphone-avassetwriter)에 있어요. [Subclip](subclip:inline-hyperframes-duration)의 iPhone 편집기에서는 클립과 맞지 않는 `data-duration`을 레이어가 쓰이기 전에 레이어 검증기가 알려 줘요.
