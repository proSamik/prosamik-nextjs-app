---
title: 앱에서 내 웹사이트를 스크래핑하지 않는 법 (데이터를 JSON 피드로 옮기고 폴백 남기기)
seoTitle: iOS 앱에서 내 웹사이트 스크래핑 그만하기: JSON 피드로 전환
description: iOS 앱의 HTML 스크래핑을 Next.js API의 JSON 피드로 바꾸는 방법이에요. 폴백을 남기고 앱을 먼저 배포한 뒤, 목록을 캐시해서 오프라인에서도 보이게 해요.
category: Apple App Store
publishedAt: 2026-12-01T02:13:14+05:30
updatedAt: 2026-12-01T02:13:14+05:30
order: 112
readTime: 12 min
primaryKeyword: 앱 API 웹 스크래핑 차이
keywords: [앱 API 웹 스크래핑 차이, 내 웹사이트 스크래핑 그만, iOS 앱 JSON 피드, Swift 캐시 먼저 보여주기, Next.js Route Handler JSON, iOS HTML 파싱 깨짐, iOS API 하위 호환, Swift URLSession JSON 캐시, 앱과 웹사이트 마크업 분리]
related: [build-video-editor-app-iphone-swiftui, host-nextjs-on-vps-with-coolify, llms-txt-and-markdown-twins-for-ai-agents, render-video-wkwebview-iphone-avassetwriter]
subclipBlurb: iPhone용 Subclip AI Video Editor는 이 글에서 다루는 subclip.app 피드에서 모션 그래픽 템플릿 281개를 불러와요. 포스터와 미리보기도 JSON 응답 하나로 받아요.
rankizzBlurb: Rankizz는 개발자 가이드가 Google에서 순위가 오르는지, AI 검색에 인용되는지 추적해 줘요. 웹 앱, REST API, MCP 서버를 제공해요.
---

앱이 내 웹사이트의 HTML에서 데이터를 읽고 있다면, 누군가 그 페이지를 리디자인하는 날 앱이 깨져요. 해결책은 간단해요. 앱에 필요한 필드를 JSON 엔드포인트에 추가하고, 앱은 그걸 먼저 읽게 하고, 서버 변경이 반영될 때까지만 예전 HTML 파싱을 폴백으로 남겨 두면 돼요. 이 글을 읽고 나면 릴리스 순서를 맞추지 않고도 전환하는 방법과, 목록을 캐시해서 오프라인에서도 보이게 하는 방법을 알 수 있어요.

제 iPhone 앱에서 실제로 있었던 일이에요. Subclip의 AI Video Editor는 subclip.app에 있는 모션 그래픽 템플릿 281개를 보여 줘요. 이름과 카테고리는 제대로 된 API에서 왔는데, 각 템플릿의 포스터 이미지와 미리보기 영상은 공개 갤러리 페이지에서 정규식으로 뽑아 쓰고 있었어요. 아래 코드는 실제 Swift와 Next.js 파일을 간단하게 줄인 거예요.

![다이어그램: 변경 전에는 iPhone 앱이 검색 API에서 이름과 카테고리를 받고, 공개 갤러리 HTML을 내려받아 정규식으로 포스터와 미리보기 링크를 뽑았어요. 페이지 레이아웃이 바뀌면 깨져요. 변경 후에는 앱이 캐시된 목록을 먼저 보여 주고, 검색 API의 응답 하나로 name, category, posterUrl, previewUrl, portrait를 받아요. 항목에 posterUrl이 없을 때만 갤러리 페이지를 가져오고, 목록은 Caches 폴더의 web-templates.json에 저장해요. 템플릿 코드는 사용할 때만 내려받아요.](https://cdn.prosamik.com/blogs/stop-scraping-own-website-json-feed/templates-feed-before-after-20261201.webp)

## 내 사이트를 스크래핑하면 왜 문제일까요

양쪽 다 내 것이니까 별일 없을 것 같지만, 그렇지 않아요.

- **페이지는 사람을 위해 만든 거예요.** 갤러리를 리디자인하는 사람은 방문자를 생각하지, 마크업을 grep하는 앱은 생각하지 않아요. 레이아웃이 바뀌거나 필드 이름이 달라지거나 프레임워크 버전이 달라지면, 정규식에 보이는 내용이 조용히 바뀌어요.
- **앱은 빨리 고칠 수 없어요.** 웹 페이지는 배포 한 번이면 고쳐지지만, 깨진 앱은 새 빌드, App Review, 사용자 업데이트를 기다려야 해요.
- **조용히 실패해요.** 제 경우엔 크래시가 나지 않아요. 템플릿은 이름과 함께 그대로 보이지만, 썸네일도 미리보기도 없는 회색 카드가 돼요. 오류가 뜨지 않으니 제보해 주는 사람도 없어요.
- **무거워요.** 앱은 새로고침할 때마다 갤러리 페이지 전체를 내려받았어요. 링크 몇백 개를 읽으려고요.

Claude가 이 위험을 처음 짚어 줬을 때 제 반응은 "미안, 무슨 말인지 모르겠어"였어요. 쉽게 말하면 이래요. 앱은 상세 정보를 앱용으로 만든 목록에서, 이미지는 사람용으로 만든 페이지에서 가져왔는데, 사람용 페이지는 바뀌기 마련이에요.

## 빠른 답

1. 앱이 무엇을 스크래핑하는지 찾아요(여기서는 `posterUrl`, `previewUrl`, 화면 방향). 서버에 이미 그 값이 있는지 확인해요.
2. 앱이 이미 호출하는 JSON 엔드포인트에 추가해요. 필드를 추가해도 기존 클라이언트는 깨지지 않아요.
3. 앱에서는 JSON 필드가 있으면 그걸 쓰고, 없을 때만 HTML을 가져와서 파싱해요.
4. 앱은 준비되면 내고, 서버도 준비되면 배포해요. 어느 쪽이 먼저여도 돼요.
5. 마지막으로 성공한 목록을 기기에 캐시하고, 먼저 보여 준 뒤 네트워크 호출이 끝나면 바꿔요.
6. 모든 서버가 새 필드를 돌려주면 HTML 폴백을 지워요.

## 제 환경

| 항목 | 값 |
|---|---|
| 웹 | `/api/motion-templates/search`에 있는 Next.js App Router Route Handler |
| 앱 | SwiftUI iPhone 앱, `URLSession`, `JSONSerialization` |
| 데이터 | 템플릿 281개(HyperFrames, Remotion, HTML/CSS). 각각 포스터 이미지와 미리보기 영상이 있어요 |
| 캐시 | 앱의 Caches 디렉터리에 둔 JSON 파일 하나 |
| 이 글의 자리표시자 | `app.example.com`, `/api/templates/search`, `/templates` |

## 1단계: 앱이 무엇을 스크래핑하는지 찾기

앱에서 HTML을 파싱하는 곳을 찾아요. 제 앱에서는 함수 하나가 갤러리 페이지에 내장된 페이지 데이터에 정규식을 돌리고 있었어요.

```swift
static func media(fromGallery html: String) -> [String: (poster: String, preview: String, portrait: Bool)] {
    let s = html.replacingOccurrences(of: "\\\"", with: "\"")
    let re = try! NSRegularExpression(pattern:
        #"\{"key":"([a-z0-9-]+/[a-z0-9-]+)","name":"[^"]*","href":"[^"]*","engineName":"[^"]*","posterUrl":"([^"]+)","previewUrl":"([^"]+)","portrait":(true|false)\}"#)
    // ... collect key -> (poster, preview, portrait)
}
```

이 패턴은 웹 프레임워크가 페이지에 직렬화해 넣는 데이터의 필드 순서와 이스케이프에 딱 맞춰져 있어요. 갤러리 컴포넌트를 조금만 바꿔도 깨져요. 스크래퍼가 뽑는 값을 전부 적어 두세요. 그게 피드에 필요한 필드예요.

## 2단계: JSON 피드에 필드 추가하기

페이지가 그 값을 어디서 가져오는지 확인해요. 제 경우엔 서버의 모든 템플릿 레코드에 이미 `posterUrl`, `previewUrl`, `width`, `height`가 있었어요. 검색 피드에만 빠져 있었던 거예요. 변경은 Route Handler의 세 줄이었어요.

```ts
export const revalidate = 3600;

export async function GET(request: Request) {
  const entries = templatesIn({ kind: 'hub' }).map((t) => ({
    key: t.key,
    name: t.name,
    href: templatePath(t),
    engineName: engineName(t.engine),
    categoryName: categoryName(t.category),
    summary: t.summary ?? '',
    // Card media for the apps, so they never parse the gallery page.
    posterUrl: t.posterUrl,
    previewUrl: t.previewUrl,
    portrait: t.height > t.width,
  }));
  return NextResponse.json({ entries }, {
    headers: { 'Cache-Control': 'public, s-maxage=3600, stale-while-revalidate=86400' },
  });
}
```

필드를 추가하는 건 하위 호환이 돼요. 이 피드를 같이 쓰는 웹사이트 검색창은 읽지 않는 필드를 무시해요. 앱이 이 구조에 의존한다는 주석을 남겨 두면, 다음 사람이 필드를 줄이지 않아요.

배포하고 나서 curl로 새 필드가 보이는지 확인해요.

```bash
curl -s "https://app.example.com/api/templates/search?locale=en" | head -c 400
```

## 3단계: 피드를 먼저 읽고, 안 되면 페이지로 폴백하기

앱이 서버 배포를 기다리면 안 돼요. 게다가 오래된 서버(또는 CDN에 캐시된 응답)가 한동안 예전 형태를 돌려줄 수도 있어요. 그래서 앱은 새 필드가 있으면 그걸 쓰고, 어떤 항목이라도 필드가 없을 때만 페이지를 가져와요.

```swift
let list = try await fetch("https://app.example.com/api/templates/search?locale=en")
let entries = (try JSONSerialization.jsonObject(with: list) as? [String: Any])?["entries"] as? [[String: Any]] ?? []

// Older servers don't send media. Only then read it from the public page.
var media: [String: (poster: String, preview: String, portrait: Bool)] = [:]
if entries.contains(where: { $0["posterUrl"] == nil }),
   let page = try? await fetch("https://app.example.com/templates") {
    media = Self.media(fromGallery: String(decoding: page, as: UTF8.self))
}

let templates = entries.compactMap { e -> WebTemplate? in
    guard let key = e["key"] as? String, let name = e["name"] as? String else { return nil }
    let m = media[key]
    return WebTemplate(key: key, name: name,
                       poster: (e["posterUrl"] as? String) ?? m?.poster,
                       preview: (e["previewUrl"] as? String) ?? m?.preview,
                       portrait: (e["portrait"] as? Bool) ?? m?.portrait ?? false)
}
```

짚어 둘 점이 세 가지예요.

- **폴백은 `try?`예요.** 페이지를 가져오지 못하거나 정규식이 실패해도, 템플릿은 이미지 없이 보여요. 목록이 뜨느냐는 피드가 결정해요.
- **필드별로 폴백해요.** 각 필드는 피드 값을 우선하고, 피드가 주지 않았을 때만 스크래핑한 값을 써요.
- **날짜와 조건을 적은 주석을 남겨요.** 제 코드에는 폴백이 "모든 서버가 이 값을 돌려주면 지워도 된다"고 적혀 있어요. 이 메모가 없으면 쓰지 않는 코드가 영원히 남아요.

서버를 배포하기 전에 폰에서 확인했어요. 폴백을 거쳐서 템플릿 281개 모두에 썸네일이 떴어요. 배포 후에는 같은 빌드가 피드를 쓰고, 페이지는 아예 내려받지 않아요.

## 4단계: 목록을 캐시하고 백그라운드에서 새로고침하기

템플릿은 홈 화면, 템플릿 탭, 에디터의 Motion 시트에 나와요. 그래서 목록이 바로 뜨고 오프라인에서도 동작해야 해요. 앱은 마지막으로 저장한 목록을 먼저 보여 주고, 네트워크 응답이 오면 바꿔요.

```swift
private var cacheURL: URL {
    FileManager.default.urls(for: .cachesDirectory, in: .userDomainMask)[0]
        .appendingPathComponent("templates.json")
}

func load(force: Bool = false) async {
    if templates.isEmpty, let data = try? Data(contentsOf: cacheURL),
       let cached = try? JSONDecoder().decode([WebTemplate].self, from: data) {
        templates = cached                              // instant, also offline
    }
    guard force || !loading else { return }
    loading = true; defer { loading = false }
    do {
        let next = try await fetchTemplates()           // Step 3
        guard !next.isEmpty else { throw URLError(.zeroByteResource) }
        templates = next
        if let data = try? JSONEncoder().encode(next) { try? data.write(to: cacheURL) }
    } catch {
        if templates.isEmpty { self.error = "Couldn't load templates. Check your connection." }
    }
}
```

- **정상 목록을 빈 목록으로 덮어쓰지 않아요.** 빈 응답은 오류로 취급해서, 배포가 잘못돼도 캐시가 날아가지 않아요.
- **보여 줄 게 없을 때만 오류를 띄워요.** 캐시된 목록이 있으면 새로고침에 실패해도 조용히 넘어가요.
- **Documents가 아니라 Caches예요.** 저장 공간이 부족하면 iOS가 Caches를 비울 수 있는데, 다시 내려받을 수 있는 데이터라면 괜찮아요.
- **무거운 데이터는 쓸 때 가져와요.** 목록은 작아요. 템플릿의 소스 코드는 "Use template"을 눌렀을 때만 별도 엔드포인트에서 가져오고, 그 엔드포인트는 로그인한 계정이 있어야 해요.

웹사이트에 새로 올린 템플릿은 다음에 그 화면을 열 때 나타나요. 앱 업데이트는 필요 없어요. 템플릿 탭에서 당겨서 새로고침하면 `load(force: true)`가 호출돼요.

## 5단계: 어느 쪽을 먼저 내도 되고, 나중에 폴백 지우기

앱이 두 형태를 모두 처리하니까 릴리스를 맞출 필요가 없어요.

| 상황 | 앱의 동작 |
|---|---|
| 예전 서버, 새 앱 | 피드에 `posterUrl`이 없어서 앱이 페이지를 가져와 파싱해요(예전처럼) |
| 새 서버, 예전 앱 | 예전 앱은 새 필드를 무시하고 계속 페이지를 파싱해요 |
| 새 서버, 새 앱 | 앱은 피드만 쓰고, 페이지는 내려받지 않아요 |
| 오프라인 | 앱이 캐시된 목록을 보여 주고, 이미지와 미리보기는 온라인으로 돌아오면 각 URL에서 불러와요 |

서버를 배포하고 예전 앱 버전이 사라지면, 폴백과 정규식을 지워요. 그때까지는 피드가 다 채워져 있으면 페이지를 가져오지 않으니까 남겨 둬도 비용이 들지 않아요.

## 문제 해결

| 증상 | 원인 | 해결 |
|---|---|---|
| 템플릿 이름은 나오는데 카드가 회색이에요 | 페이지가 바뀐 뒤 스크래퍼가 더는 매칭되지 않아요 | 피드에 미디어 필드를 추가해요. 이번 전환이 막으려던 바로 그 문제예요 |
| 배포했는데 새 필드가 안 보여요 | CDN이 캐시된 예전 응답을 계속 주고 있어요(`s-maxage=3600`) | 캐시 시간이 지나길 기다리거나 퍼지해요. 그동안 앱은 폴백으로 동작해요 |
| 배포한 뒤에도 앱이 페이지를 내려받아요 | `posterUrl`이 없는 항목이 하나 이상 있어요 | 서버에서 미디어가 빠진 템플릿을 찾아요. "어느 한 항목이라도"가 조건인 건 의도한 거예요 |
| 처음 실행했는데 오프라인이라 목록이 비어요 | 아직 캐시가 없어요 | 정상이에요. 처음 실행할 때는 네트워크가 한 번 필요해요 |
| 피드가 빈 `entries` 배열을 돌려줘요 | 서버의 잘못된 배포나 필터 버그 | 빈 응답은 오류로 취급하니까 앱은 캐시된 목록을 유지해요. 서버를 고치세요 |

## 보안

- **공개 피드에는 공개 데이터만 돌려줘요.** 포스터와 미리보기 URL은 원래 페이지에 공개돼 있었어요. 템플릿 소스 코드는 로그인이 필요한 엔드포인트 뒤에 그대로 있어요.
- **URL을 무조건 믿지 마세요.** 앱은 피드가 가리키는 곳에서 이미지와 영상을 불러와요. 내 CDN 도메인에서 제공하고, 피드는 HTTPS로 유지하세요.
- **클라이언트를 식별하세요.** 제 앱은 `X-Subclip-Client` 헤더를 보내요. 보안은 아니지만, 로그에서 앱 트래픽을 구분하고 따로 속도 제한을 걸 수 있어요.
- **공개 피드에 캐시 헤더를 붙이는 건 괜찮지만, 개인화된 데이터는 안 돼요.** 여기서 `public, s-maxage`가 맞는 건, 모든 사용자가 같은 목록을 받기 때문이에요.

## AI 에이전트로 작업한다면

- 앱이 내 도메인의 HTML을 파싱하는 곳을 전부 찾아 달라고 하세요. 빠르고 효과가 큰 점검이에요.
- API에 필드를 추가만 하고 삭제나 이름 변경은 하지 않게 하고, 배포 전에 웹 타입 체크를 돌리게 하세요.
- 배포 전에 현재 운영 서버를 대상으로 앱을 테스트하게 해서, 폴백 경로가 동작하는지 확인하세요.
- 위험을 쉬운 말로 설명해 달라고도 하세요. 저는 그게 필요했고, 덕분에 변경을 쉽게 결정할 수 있었어요.

## 에이전트로 테스트하기

```text
Audit my iOS app for scraping of my own website. 1) Search the Swift sources for
NSRegularExpression, "html", and fetches of non-/api/ URLs on my domain, and list each
with file and line. 2) For each one, name the API endpoint that should provide that data
instead, and the fields to add. 3) Don't change any code. Report each step as OK or the
exact error.
```

## 자주 묻는 질문

### 앱이 자기 웹사이트를 스크래핑하면 안 좋은가요?

앱이 의존하는 내용이라면 안 좋아요. 페이지는 사람을 위해 설계돼서 리디자인에 따라 바뀌고, 앱은 새 릴리스 없이는 고칠 수 없어요. JSON 엔드포인트는 안정적인 약속이에요.

### 앱과 서버를 동시에 릴리스해야 하나요?

아니요. 앱이 새 JSON 필드를 우선 쓰고, 없으면 예전 출처로 폴백하게 만들면 어느 쪽을 먼저 내도 돼요.

### API에 필드를 추가하면 기존 클라이언트가 깨지나요?

보통은 안 깨져요. JSON 클라이언트는 읽지 않는 필드를 무시해요. 필드를 삭제하거나 이름을 바꿀 때 깨져요.

### SwiftUI 앱에서 목록을 바로 띄우려면 어떻게 하나요?

마지막으로 성공한 응답을 Caches 디렉터리의 파일에 저장하고 먼저 보여 줘요. 그다음 네트워크에서 새로고침하고, 새 목록이 비어 있지 않을 때만 바꿔요.

### 웹사이트의 새 항목을 보여 주려면 앱 업데이트가 필요한가요?

앱이 실행할 때 API에서 목록을 읽는다면 필요 없어요. 새 항목은 앱이 다음에 목록을 새로고침할 때 나타나요.

### HTML 폴백은 언제 지워도 되나요?

모든 서버가 새 필드를 돌려주고, 페이지가 필요한 예전 앱 버전을 더는 쓰지 않을 때예요. 이 조건을 코드 주석으로 남겨 두세요.

## 다음 단계

앱의 나머지가 어떻게 만들어졌는지는 [Subclip AI Video Editor의 아키텍처](/blogs/build-video-editor-app-iphone-swiftui)를 읽어 보세요. 서버 쪽은 [Coolify로 내 VPS에 Next.js 앱 호스팅하기](/blogs/host-nextjs-on-vps-with-coolify)를 참고하세요. 페이지를 스크래핑하는 대신 깔끔한 기계 판독용 사본을 제공한다는 같은 발상이 [AI 에이전트를 위한 llms.txt와 Markdown 트윈](/blogs/llms-txt-and-markdown-twins-for-ai-agents)에도 깔려 있어요. 이 글의 템플릿은 [Subclip](subclip:inline-templates-feed) iPhone 앱에 들어 있는 것들이에요.
