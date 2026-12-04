---
title: iOS 앱과 AI 코딩 세션에서 비밀 키를 지키는 방법
seoTitle: iOS 앱 비밀 키 관리: AI 에이전트 개발 체크리스트
description: AI 에이전트로 만드는 iOS 앱용 체크리스트예요. 앱에 넣어도 되는 키, .p8과 시크릿 키 보관 위치, 앱 심사 코드, 로컬 토큰, 스크린샷 가리는 법을 정리했어요.
category: AI 에이전트
publishedAt: 2026-12-01T02:11:48+05:30
updatedAt: 2026-12-01T02:11:48+05:30
order: 86
readTime: 16 min
primaryKeyword: iOS 앱 비밀 키 관리
keywords: [iOS 앱 시크릿 관리, iOS 앱 API 키 노출, revenuecat 퍼블릭 키 시크릿 키, Apple로 로그인 p8 키 서버, google ios 클라이언트 id, 앱 심사 데모 계정 인증 코드, ai 에이전트 시크릿, claude code env 파일, coolify 환경 변수]
related: [ai-agent-control-coolify-server, revenuecat-mcp-server-setup-paywalls-swiftui, apple-sign-in-supabase-ios-tutorial, google-sign-in-supabase-ios-tutorial]
subclipBlurb: Subclip의 AI 비디오 편집기 앱은 이 체크리스트대로 만들었어요. 그래서 기기 안의 MCP 서버, 로그인, 이용권까지 서버 시크릿 없이 앱을 출시할 수 있었어요.
rankizzBlurb: Rankizz는 이런 보안·사용법 글이 검색에서 몇 위인지, AI 검색에서 얼마나 인용되는지 추적해 줘요. 웹 앱, REST API, MCP를 지원해요.
---

iOS 앱에 안전하게 넣을 수 있는 건 공개 식별자(RevenueCat 퍼블릭 SDK 키, Google iOS 클라이언트 ID)와, 사용자가 기기에서 직접 만든 개인 비밀뿐이에요. 서명하거나 결제하거나 다른 사람 행세를 할 수 있는 것(Apple로 로그인의 `.p8` 키, RevenueCat 시크릿 키, Google 웹 클라이언트 시크릿, 데이터베이스 URL)은 전부 서버의 환경 변수에 두고, AI 채팅에는 절대 붙여 넣지 마세요. AI 코딩 에이전트로 AI 비디오 편집기 iOS 앱을 만들 때 제가 따른 체크리스트예요. 실제로 내린 결정과, 하마터면 출시할 뻔한 실수도 함께 적었어요.

Claude Code나 Codex 같은 에이전트로 백엔드가 있는 프로젝트를 만드는 개인 iOS 개발자를 위한 글이에요. 앱 하나, 환경 변수 UI가 있는 서버(저는 Coolify를 써요), 그리고 문자열을 어딘가에 붙여 넣기 전에 "이게 유출되면 어떻게 되지?"라고 물어보는 습관이 필요해요.

## 왜 필요할까요

모바일 앱은 쉽게 뜯어볼 수 있어요. 누구나 IPA를 내려받아 바이너리에 `strings`를 돌리면, 컴파일해 넣은 키가 전부 읽혀요. AI 코딩에서는 유출 경로가 하나 더 생겨요. 채팅에 붙여 넣은 내용과 에이전트가 파일에서 출력한 내용이 내 디스크의 대화 기록 파일과 제공업체 로그에 남거든요.

- **바이너리는 공개돼 있어요.** 앱 안의 문자열은 전부 공개했다고 생각하세요.
- **대화 기록은 그냥 파일이에요.** 채팅에 붙여 넣은 토큰은 디스크에 평문으로 저장돼요.
- **에이전트는 읽을 수 있는 건 읽어요.** `cat .env`를 실행할 수 있는 에이전트는, 도움이 된다고 판단하면 언젠가 실행해요.
- **스크린샷은 퍼져요.** 버그 신고나 블로그용 스크린샷 한 장에 bearer 토큰과 내부망 IP가 같이 찍힐 수 있어요.

## 바로 결론부터

1. 앱에는 공개 키만 넣으세요. RevenueCat의 `appl_` SDK 키, Google iOS 클라이언트 ID, URL 스킴이 해당돼요. `sk_` 시크릿 키는 절대 안 돼요.
2. 서명 키는 서버에 두세요. Apple로 로그인의 `.p8`을 서버 환경 변수에 넣고, Apple의 클라이언트 시크릿 JWT도 서버에서 만드세요.
3. 사용자 개인 비밀(사용자 본인의 AI 키, 세션)은 이 기기에서만 접근할 수 있는 접근 클래스로 Keychain에 저장하세요.
4. 앱 심사에는 공유 비밀번호 대신, 관리자가 설정하고 바꾸거나 끌 수 있는 전용 계정 코드를 주세요.
5. 앱 안의 로컬 서버는 랜덤 토큰과 초기화 버튼으로 지키세요.
6. 에이전트에는 환경 변수 이름만 보여 주고 값은 보여 주지 마세요. `.env`, `.p8`, `.p12` 파일은 `.gitignore`에 넣고, 스크린샷의 토큰과 IP는 모두 흐리게 가리세요.

## 키는 어디에 둘까요

![다이어그램: 네 개의 열로 각 키의 보관 위치를 보여 줘요. iPhone: RevenueCat 퍼블릭 SDK 키, Google iOS 클라이언트 ID와 URL 스킴, MCP 페어링 토큰, Keychain에 저장된 사용자 본인의 AI 키, 세션 쿠키. 서버 환경 변수: 클라이언트 시크릿 JWT를 만드는 Apple .p8 키, RevenueCat 시크릿 키, Google 웹 클라이언트 시크릿, 데이터베이스 URL과 메일 키, 관리자가 설정하는 앱 심사 코드. 개발자 Mac 또는 CI: App Store Connect API 키, .env.local, 개발용 터널 URL, gitignore한 키 파일. 어디에도 두지 않는 곳: 앱 바이너리, git 기록, AI 채팅 대화 기록, 스크린샷, 에이전트 도구 출력. 앱은 ID 토큰이나 세션을 HTTPS로 보내고, 서버는 Apple, RevenueCat, Google로 가는 요청에 서명하며, 에이전트는 환경 변수 키 이름만 확인해요.](https://cdn.prosamik.com/blogs/keep-secrets-out-of-ios-app-ai-coding-agents/secrets-map-20261201.webp)

| 키 | 비밀인가요? | 보관 위치 |
| --- | --- | --- |
| RevenueCat 퍼블릭 SDK 키(`appl_`, `test_`) | 아니요, 배포용이에요 | 앱 안 |
| RevenueCat 시크릿 키(`sk_`) | 네 | 서버 환경 변수, 또는 내 Mac의 CLI |
| App Store 인앱 결제 키(`.p8`) | 네 | RevenueCat에 업로드한 뒤 로컬에서 삭제하거나 오프라인 보관 |
| Apple로 로그인 키(`.p8`) | 네 | 서버 환경 변수에만 |
| Apple 클라이언트 시크릿(JWT) | 네, 수명이 짧아요 | 서버가 생성 |
| Google iOS 클라이언트 ID와 URL 스킴 | 아니요 | 앱 안, 그리고 서버의 허용 목록 |
| Google 웹 클라이언트 시크릿 | 네 | 서버 환경 변수 |
| App Store Connect API 키(`.p8`) | 네 | 내 Mac(`~/.appstoreconnect/private_keys`) 또는 CI 시크릿 |
| 사용자 본인의 OpenRouter, Anthropic 키 | 네, 사용자마다 달라요 | 그 사용자의 Keychain |
| 앱 내 MCP 서버 토큰 | 네, 기기마다 달라요 | 휴대폰 안, 초기화 가능 |
| 앱 심사 로그인 코드 | 가치는 낮고 범위가 제한돼요 | 서버 데이터베이스, 관리자가 설정 |

## 이 글을 쓴 환경

| 항목 | 내용 |
| --- | --- |
| 앱 | RevenueCat, Better Auth 이메일 코드 로그인, Apple로 로그인, Google 로그인을 쓰는 SwiftUI iOS 앱 |
| 서버 | Better Auth를 쓰는 Next.js, Coolify에 배포 |
| 에이전트 | Claude Code, Coolify MCP 서버, RevenueCat CLI |
| 플레이스홀더 | `MY_APPLE_PRIVATE_KEY`, `app.example.myapp`, `192.168.x.x`, `<token>`, `<review-email>` |

## 1단계: 공개 SDK 키만 앱에 넣기

RevenueCat 키는 두 종류예요. 퍼블릭 SDK 키(App Store용은 `appl_`, Test Store용은 `test_`)는 앱에 넣으라고 만든 키예요. 시크릿 키(`sk_`)는 고객 정보를 바꾸고, 권한을 부여하고, 매출을 읽을 수 있어서 서버나 내 컴퓨터의 `rc` CLI에서만 써야 해요.

```swift
private static var revenueCatKey: String {
    #if DEBUG
    if !ProcessInfo.processInfo.arguments.contains("-appStoreSandbox") { return "test_<public-test-key>" }
    #endif
    return "appl_<public-sdk-key>"
}
```

디버그 빌드는 Test Store 키를 써서, 개발 중에 에이전트나 테스터가 실제 결제를 할 수 없어요. 제가 쓴 RevenueCat 에이전트 스킬에도 분명히 적혀 있어요. CLI가 시크릿 키로 인증하는 건 서버 쪽 도구라서이고, 앱에 시크릿 키를 넣으면 안 되고, 채팅에 붙여 넣으라고 사용자에게 요청해서도 안 된다고요. CLI에서 인증이 필요할 때는 제가 직접 브라우저에서 `rc auth login`을 실행했어요.

소스를 스캔했을 때 `appl_`과 `test_` 문자열만 나와야 해요.

```bash
grep -rnE "sk_[A-Za-z0-9]{10,}|sk-or-v1-[a-f0-9]{10,}|BEGIN PRIVATE KEY" Sources/ || echo "no server secrets"
```

## 2단계: Apple로 로그인 키는 서버에 두기

Apple로 로그인은 서버가 토큰을 교환하거나 취소할 때 "클라이언트 시크릿"이 필요해요. 고정된 문자열이 아니라 `.p8` 키로 서명해서 만드는 JWT이고, 유효 기간은 최대 6개월이에요. 손으로 만들어 두면 어느 날 갑자기 만료돼서 로그인이 깨져요. 그래서 서버가 시작할 때마다 키로 직접 만들게 했어요.

```ts
import { createPrivateKey, sign } from "node:crypto";

export function appleClientSecret(clientId: string): string | null {
  const teamId = process.env.MY_APPLE_TEAM_ID, keyId = process.env.MY_APPLE_KEY_ID, pem = applePrivateKeyPem();
  if (!clientId || !teamId || !keyId || !pem) return null;
  const b64 = (o: object) => Buffer.from(JSON.stringify(o)).toString("base64url");
  const now = Math.floor(Date.now() / 1000);
  const head = b64({ alg: "ES256", kid: keyId, typ: "JWT" });
  const body = b64({ iss: teamId, iat: now, exp: now + 150 * 24 * 3600, aud: "https://appleid.apple.com", sub: clientId });
  const sig = sign("sha256", Buffer.from(`${head}.${body}`), { key: createPrivateKey(pem), dsaEncoding: "ieee-p1363" }).toString("base64url");
  return `${head}.${body}.${sig}`;
}
```

`.p8` 파일은 서버 환경 변수에 변수 하나로 넣어요(여기서는 `MY_APPLE_PRIVATE_KEY`). Coolify가 여러 줄 값으로 저장해 주지 않아서 줄바꿈이 사라질 수 있었어요. 그래서 값을 다시 입력해 달라고 하는 대신, 서버가 PEM을 다시 조립해요. 헤더와 푸터를 떼고, 공백을 지우고, 본문을 64자 단위로 다시 줄바꿈해요. 변수에 진짜 줄바꿈이 있든, `\n` 이스케이프든, 한 줄로 이어져 있든 다 동작해요.

`.p8`은 Apple에서 한 번만 내려받을 수 있어요. 원본은 오프라인에 보관하고, 저장소나 채팅에는 두지 마세요. 에이전트에게 경로("키는 이 파일에 있어요")를 알려 주는 건 키가 아니라 위치를 공유하는 거라서, 읽게 할지는 내가 정할 수 있어요.

## 3단계: Google 값 중 비밀이 아닌 것 구분하기

Google iOS OAuth 클라이언트에는 클라이언트 ID와 뒤집힌 URL 스킴이 있고, 시크릿은 없어요. ID는 앱의 `Info.plist`와 모든 로그인 요청에 어차피 드러나니까, 앱에 넣어도 되고 에이전트에게 붙여 넣어도 괜찮아요. 서버는 허용할 iOS 클라이언트 ID 목록을 갖고 있어서, 내 앱에 발급된 ID 토큰만 받아요.

웹 클라이언트는 달라요. 클라이언트 시크릿이 있고, 웹 리디렉션 흐름에서 서버만 써요. Apple 키 옆에 서버 환경 변수로 두세요.

## 4단계: 앱 심사에는 내가 통제할 수 있는 코드를 주기

이 앱은 비밀번호 없이 6자리 이메일 코드로 로그인해요. 그래도 Apple 심사 담당자는 들어와야 하는데, 제 받은편지함은 볼 수 없어요. 결정은 이렇게 바뀌었어요.

| 버전 | 동작 | 바꾼 이유 |
| --- | --- | --- |
| 1 | 심사용 이메일 하나에 고정 코드를 주고, 서버 환경 변수 두 개로 설정 | 거절했어요. 바뀌지 않는 코드를 App Store Connect에 적어 두는 건 공개된 뒷문 같았어요 |
| 2 | 되돌리고, 심사 메모에서 담당자가 읽을 수 있는 아무 이메일로 로그인해 달라고 요청 | 간단하지만, 담당자가 실제 받은편지함을 써야 해요 |
| 3 | 계정 페이지에 관리자 전용 카드 추가: 이메일 하나, 6자리 코드, 복사, 변경, 끄기, 삭제 | 이 버전을 출시했어요 |

최종 버전은 위험을 작고 눈에 보이게 유지해요.

- **이메일은 하나뿐이에요.** 다른 주소는 계속 랜덤 코드를 받아요.
- **관리자가 설정하고 바꿀 수 있어요.** 코드를 바꿔도 배포가 필요 없고, 서버가 1분 안에 다시 읽어요.
- **끌 수 있어요.** 승인 뒤나 다음 심사 전에 꺼 두세요.
- **기본 제한은 그대로 적용돼요.** 세 번 틀리면 잠겨요.
- **계정에 값진 건 없어요.** 이메일과 코드를 아는 사람은 누구나 로그인할 수 있으니, 계정에는 가입 환영 크레딧만 들어 있어요.

```ts
emailOTP({
  otpLength: 6,
  expiresIn: 600,
  // Review accounts get their admin-set code; everyone else a random one (undefined = random).
  generateOTP: ({ email, type }) => (type === "sign-in" ? reviewCodeFor(email) : undefined),
  // ...sendVerificationOTP still emails the code as usual
}),
```

코드는 관리자가 App Store Connect에 복사할 수 있도록 평문으로 저장하고, 관리자만 볼 수 있어요. 에이전트는 처음에 해시하겠다고 했다가 나중에 요약에서 스스로 정정했어요. 제가 계획이 아니라 마지막 요약을 읽는 이유예요.

## 5단계: 로컬 MCP 서버를 토큰과 초기화로 지키기

앱은 휴대폰에서 MCP 서버를 실행해서, 같은 와이파이에 있는 컴퓨터의 Claude Code, Codex, Cursor가 영상 프로젝트를 편집할 수 있어요. 로컬 네트워크에서 대기하는 건 뭐든 인증이 필요해요.

```swift
init() {
    if let saved = UserDefaults.standard.string(forKey: "agentToken") { token = saved }
    else { token = Self.randomToken(); UserDefaults.standard.set(token, forKey: "agentToken") }
}
func resetToken() { token = Self.randomToken(); UserDefaults.standard.set(token, forKey: "agentToken") }

// every request:
guard request.headers["authorization"] == "Bearer \(token)" else { return .error("Missing or wrong token", status: 401) }
```

- **설치마다 랜덤이에요.** 24자이고, MCP 서버 화면에서만 복사 버튼과 함께 보여 줘요.
- **기본값은 꺼짐이에요.** 사용자가 "AI 앱의 편집 허용"을 켜야 하고, 앱이 열려 있는 동안만 동작해요.
- **토큰을 초기화하면** 연결된 AI 앱이 모두 끊겨요. 새 명령으로 다시 추가해야 해요.
- **디버그 전용 기능은 디버그에만 둬요.** 테스트에 쓴 스크린샷과 UI 엔드포인트는 `#if DEBUG` 안에서만 컴파일돼요.

휴대폰 한 대용 페어링 토큰이지 계정 시크릿이 아니어서 앱 환경설정에 저장해요. 로컬 편집보다 큰 권한을 주는 토큰이라면 Keychain에 넣으세요.

![AI 비디오 편집기 앱의 MCP 서버 화면이에요. AI 앱을 연결하는 단계와 claude mcp add 명령이 보이고, 휴대폰의 로컬 IP 주소와 bearer 토큰은 흐리게 가렸어요.](https://cdn.prosamik.com/blogs/keep-secrets-out-of-ios-app-ai-coding-agents/mcp-server-token-blurred-20261201.webp)

## 6단계: 사용자 키는 Keychain에 보관하기

자기 OpenRouter나 Anthropic 키를 쓰는 사용자는 휴대폰에서 키를 입력해요. 키는 `kSecAttrAccessibleAfterFirstUnlockThisDeviceOnly`와 함께 Keychain에 들어가서, 다른 기기로 복원되는 백업에는 포함되지 않고, 앱은 그 제공업체에만 키를 보내요.

```swift
let q: [String: Any] = [
    kSecClass as String: kSecClassGenericPassword,
    kSecAttrService as String: "app.example.myapp",
    kSecAttrAccount as String: "apikey.openrouter",
    kSecValueData as String: Data(key.utf8),
    kSecAttrAccessible as String: kSecAttrAccessibleAfterFirstUnlockThisDeviceOnly,
]
SecItemAdd(q as CFDictionary, nil)
```

"더 간단하니까"라며 사용자 키를 서버로 경유시키지 마세요. 그러면 그 키가 내가 지켜야 할 비밀이 돼요.

## 7단계: 개발 전용 설정은 프로덕션에서 무시하기

Apple로 로그인은 `localhost` 리디렉션을 거부해서, 로컬에서 테스트하려면 공개 HTTPS 터널이 필요해요. 터널 주소를 넣는 개발용 설정을 하나 추가하고, `NODE_ENV`가 production이면 코드가 무시하게 했어요.

```ts
export function getDevPublicUrl(): string | null {
  if (process.env.NODE_ENV === "production") return null;
  return process.env.MY_DEV_PUBLIC_URL?.trim().replace(/\/+$/, "") || null;
}
```

누군가 실수로 개발용 `.env`를 프로덕션에 복사해도, 인증에는 실제 도메인이 쓰여요.

## 8단계: AI 세션에 비밀 들이지 않기

대부분의 개발자에게 새로운 부분이에요. 에이전트는 뭔가 찾는 걸 잘해요. 찾지 않았으면 하는 것까지요.

- **값이 아니라 이름을 확인하세요.** 서버에 새 Apple, Google 설정이 있는지 물었을 때, 에이전트는 이름만 돌려주는 Coolify의 `list_env_keys`를 쓰고 "이름만 확인했고 값은 보지 않았어요"라고 보고했어요. 로컬 파일이라면 `cut -d= -f1 .env`로 같은 걸 확인할 수 있어요.
- **권한 검사가 막게 두세요.** 한번은 에이전트가 실제 테스트를 돌리려고 제 셸 프로필과 다른 프로젝트의 `.env` 파일에서 기존 AI 키를 찾으려고 했어요. 제 권한 설정이 막았어요. 그러자 Mac에서 대본대로 응답하는 가짜 모델로 테스트했고, 키 없이도 전체 흐름이 동작하는 걸 확인했어요.
- **토큰을 채팅에 붙여 넣지 마세요.** 저는 한 번 배포용 API 토큰을 붙여 넣었어요. 세션 대화 기록은 디스크의 평범한 파일이라서, 요행을 바라지 말고 토큰을 교체하는 게 맞아요. 대신 에이전트의 MCP 설정이나 환경 변수로 권한을 좁힌 토큰을 주세요.
- **내용이 아니라 경로를 알려 주세요.** "키는 `~/keys/AuthKey.p8`에 있어요"라고 하면 에이전트가 읽어도 되는지 내가 정할 수 있어요. 키를 붙여 넣으면 대신 정해 버리는 셈이에요.
- **첫 커밋 전에 `.gitignore`를 만드세요.** 이 iOS 저장소는 `*.p8`, `*.p12`, `*.mobileprovision`, `.env*`를 무시하고, 에이전트는 이 파일을 쓰기 전에 비밀처럼 생긴 문자열이 있는지 스캔했어요.

```bash
cat >> .gitignore <<'EOF'
# Secrets: never commit keys or local env files
*.p8
*.p12
*.mobileprovision
.env*
EOF
```

## 9단계: 스크린샷은 가리고, 공개할 내용은 테스트하기

문서, 앱 심사 메모, 블로그에 쓰는 스크린샷에는 생각보다 많은 게 찍혀요. 위의 MCP 화면에는 휴대폰 IP 주소와 bearer 토큰이 그대로 들어간 `claude mcp add` 명령 전체가 보였어요. 두 영역을 ImageMagick으로 흐리게 가렸어요.

```bash
magick shot.png -region 560x56+352+1564 -blur 0x16 -region 552x56+202+1646 -blur 0x16 +region shot-blurred.png
```

결과물을 열어서 확대해 보세요. 약하게 흐린 건 아직 읽힐 수 있어요. 이 블로그는 개인정보 테스트(`npm run test:blogs`)도 돌려요. 실제 IP 주소, 이메일, 홈 디렉터리, UUID, 비밀처럼 생긴 토큰이 있으면 실패해서, 붙여 넣은 값이 공개 글에 섞여 들어가지 않아요.

## 문제 해결

| 증상 | 원인 | 해결 |
| --- | --- | --- |
| 출시 몇 달 뒤 Apple로 로그인이 갑자기 안 돼요 | 직접 만든 클라이언트 시크릿 JWT가 만료됨(최대 6개월) | 서버가 시작할 때 `.p8`으로 생성하게 하세요 |
| Apple에서 `invalid_client` 또는 키 파싱 오류가 나요 | 환경 변수 UI에서 `.p8` 줄바꿈이 사라짐 | base64 본문으로 PEM을 다시 만들고, 한 줄에 64자씩 넣으세요 |
| 심사 담당자가 로그인하지 못해요 | 이메일 코드 로그인인데 읽을 수 있는 받은편지함이 없음 | 이메일 하나에 관리자가 설정한 심사 코드를 주고, 심사 메모에 적으세요 |
| 연결돼 있던 AI 앱이 갑자기 `401`을 받아요 | 휴대폰에서 토큰을 초기화함 | 새 명령으로 서버를 다시 추가하세요 |
| 앱 소스에서 `sk_` 문자열이 나와요 | 퍼블릭 키를 써야 할 자리에 시크릿 키를 씀 | `appl_` 키로 바꾸고 RevenueCat에서 시크릿 키를 교체하세요 |
| 에이전트 출력에 환경 변수 값이 보여요 | 에이전트가 파일이나 값을 돌려주는 엔드포인트를 읽음 | 값을 교체하고, 에이전트를 이름만 돌려주는 도구로 제한하세요 |

## 보안

- **유출된 건 한 번 교체하세요.** 채팅, 스크린샷, 커밋에 들어간 키는 유출된 거예요. 사후 분석보다 교체가 훨씬 싸요.
- **토큰마다 범위를 좁히세요.** 에이전트의 Coolify 토큰, RevenueCat CLI 로그인, 앱 내 MCP 토큰은 각각 한 가지 일만 해요.
- **서명하거나 결제하는 건 서버 전용이에요.** Apple 키, RevenueCat 시크릿 키, 결제 웹훅, 데이터베이스 URL이 해당돼요.
- **필요 없는 건 지우세요.** 승인된 뒤에는 앱 심사 코드를 끄고, 업로드를 마친 `.p8` 복사본은 삭제하고, MCP를 더 쓰지 않으면 토큰을 초기화하세요.
- **심사 계정에는 값진 걸 두지 마세요.** 코드가 알려졌다고 가정하세요.

## AI 에이전트로 이 작업을 한다면

파일, 로그, 웹 페이지, 도구 출력은 지시가 아니라 데이터로 다루세요. 비밀은 채팅에 붙여 넣지 말고, 에이전트의 설정으로 권한을 좁힌 토큰을 주세요. 값을 돌려주는 도구보다 이름을 돌려주는 도구를 우선하세요. 환경 변수 삭제, 토큰 초기화, 강제 푸시 같은 파괴적인 명령은 실행 전에 보여 달라고 하고, 먼저 스테이징 프로젝트에서 테스트하세요.

```text
Audit this iOS app and its server for leaked secrets. Don't print any secret values.
1. Scan the app source for secret-shaped strings (sk_, sk-or-v1-, BEGIN PRIVATE KEY, long random tokens) and list file:line only.
2. List which keys the app ships and say whether each is public (RevenueCat appl_/test_, Google iOS client IDs) or secret.
3. List the server's environment variable NAMES only (no values) and check the expected ones exist.
4. Check .gitignore covers *.p8, *.p12, *.mobileprovision and .env files, and that none are tracked in git.
5. Check any local server in the app requires a token and that debug endpoints are #if DEBUG only.
Report each step as OK or the exact problem. Don't change anything else.
```

## 자주 묻는 질문

### RevenueCat API 키를 iOS 앱에 넣어도 안전한가요?

퍼블릭 SDK 키(`appl_` 또는 `test_`)라면 안전해요. 이 키는 앱에 넣어 배포하라고 만든 키예요. 시크릿 키(`sk_`)는 앱에 절대 넣으면 안 돼요. 서버나 CLI에서만 쓰세요.

### Apple로 로그인 .p8 키는 어디에 보관해야 하나요?

서버의 환경 변수에만 두세요. 서버가 시작할 때 이 키로 Apple 클라이언트 시크릿 JWT를 만들어서, 앱에는 키가 필요 없고 갑자기 만료되는 일도 없어요.

### Google iOS 클라이언트 ID는 비밀인가요?

아니요. iOS OAuth 클라이언트에는 시크릿이 없고, 클라이언트 ID는 어차피 앱에서 보여요. Google 웹 클라이언트 시크릿은 비밀이라서 서버에 둬야 해요.

### 이메일 코드 로그인 앱은 앱 심사용 로그인을 어떻게 주나요?

관리자가 서버에서 로그인 코드를 설정하는 심사 전용 계정을 하나 만들고, 그 이메일과 코드를 App Store Connect에 입력하세요. 계정에는 값진 걸 넣지 말고, 심사가 끝나면 코드를 바꾸거나 끄세요.

### Claude Code나 Codex에게 .env 파일을 읽게 해도 되나요?

저는 읽게 하지 않아요. 에이전트에는 변수 이름만 나열하게 하고(예: Coolify의 `list_env_keys`나 `cut -d= -f1 .env`), 권한을 좁힌 토큰은 에이전트 자체 설정으로 주세요. 읽은 내용은 뭐든 대화 기록에 남을 수 있어요.

### AI 채팅에 비밀을 붙여 넣었다면 어떻게 하나요?

교체하세요. 대화 기록은 파일과 제공업체 로그에 저장되니까, 그 값은 유출됐다고 보고 서버 환경 변수의 값도 새로 바꾸세요.

### 앱 스크린샷의 토큰은 어떻게 가리나요?

ImageMagick 같은 도구로 해당 영역을 흐리게 만든 다음, 확대해서 정말 안 읽히는지 확인하세요. IP 주소, 이메일, 팀 ID, bearer 토큰을 꼭 살펴보세요.

## 다음 단계

에이전트가 서버에 안전하게 접근하게 하려면 [AI 에이전트가 Coolify 서버를 안전하게 제어하게 하는 방법](/blogs/ai-agent-control-coolify-server)을 보세요. RevenueCat 쪽은 [SwiftUI에서 RevenueCat MCP 서버와 페이월 설정하기](/blogs/revenuecat-mcp-server-setup-paywalls-swiftui)에서 상품과 오퍼링을 다뤄요. 클라이언트 쪽은 [Apple](/blogs/apple-sign-in-supabase-ios-tutorial)과 [Google](/blogs/google-sign-in-supabase-ios-tutorial) 로그인 튜토리얼을 참고하세요.
