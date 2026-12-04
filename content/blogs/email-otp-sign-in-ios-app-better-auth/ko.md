---
title: Better Auth로 iOS 앱에 이메일 코드(OTP) 로그인 추가하는 법, 그리고 앱에서 매직 링크가 안 되는 이유
seoTitle: Better Auth로 iOS 앱에 이메일 OTP 로그인 구현하기
description: Better Auth 기반 SwiftUI 앱의 비밀번호 없는 이메일 코드 로그인. sign-in OTP 타입, 웹과 앱의 단일 계정, Keychain 세션, App Review용 코드까지 정리했어요.
category: Apple App Store
publishedAt: 2026-12-01T02:10:51+05:30
updatedAt: 2026-12-01T05:49:32+05:30
order: 101
readTime: 16 min
primaryKeyword: better auth 이메일 otp
keywords: [better auth 이메일 otp, ios 앱 비밀번호 없는 로그인, 매직 링크 otp 모바일 차이, swiftui 이메일 코드 로그인, better auth emailotp sign-in, ios 일회용 코드 자동 완성, app review 데모 계정 otp, better auth generateotp]
related: [sign-in-with-apple-better-auth-ios-web, google-sign-in-ios-better-auth, keep-secrets-out-of-ios-app-ai-coding-agents, app-store-review-ai-app-checklist]
subclipBlurb: Subclip의 iPhone 앱은 웹사이트와 같은 Better Auth 서버에 6자리 이메일 코드로 로그인해서, 이용권과 크레딧이 하나의 계정을 따라가요.
rankizzBlurb: Rankizz는 인증과 App Store 가이드 글이 Google에서 순위에 오르는지, AI 검색에 인용되는지 추적해 줘요. 웹 앱, REST API, MCP를 지원해요.
---

이 가이드를 따라 하면 iPhone 앱에서 이메일로 받은 6자리 코드로 로그인할 수 있어요. 비밀번호도, 웹 리디렉션도 필요 없고, 웹사이트가 이미 쓰고 있는 Better Auth 서버를 그대로 써요. 웹사이트는 매직 링크를 그대로 유지해요. 둘 다 같은 계정으로 들어오니까 구매 내역과 크레딧도 사람을 따라가요.

## 바로 결론부터

1. Better Auth의 `emailOTP` 플러그인을 켜고, `type === "sign-in"`일 때도 `sendVerificationOTP`가 실제로 메일을 보내게 하세요. 제 서버는 기본 상태에서 `email-verification` 코드만 메일로 보냈고, 로그인 요청은 `{"success":true}`를 돌려주는데 메일은 오지 않았어요.
2. 앱에서는 `POST /api/auth/email-otp/send-verification-otp`에 `{ email, type: "sign-in" }`을 보낸 다음, `POST /api/auth/sign-in/email-otp`에 `{ email, otp }`를 보내요.
3. 세션 쿠키는 Keychain에 저장하고, 앱을 켤 때 세션을 새로 고쳐요.
4. `.textContentType(.oneTimeCode)`와 숫자 키패드를 쓰면 iOS가 키보드 위에 코드를 제안해 줘요.
5. 웹사이트는 매직 링크를 그대로 두세요. 매직 링크는 탭을 처리한 브라우저에서 열려서, 앱이 아니라 Safari가 로그인돼요.
6. App Review용으로는 `generateOTP`로 리뷰용 이메일 하나에만 관리자가 정한 고정 코드를 주세요. 코드는 그대로 메일로 가고, 세 번 틀리면 잠기고, 그 계정에는 값나가는 게 없어요.

![다이어그램: iPhone 앱이 type을 sign-in으로 해서 이메일을 Better Auth 서버에 보내요. 서버의 generateOTP는 리뷰용 이메일에는 관리자 코드를, 나머지에는 무작위 6자리 코드를 돌려주고, sendVerificationOTP가 코드를 메일로 보내요. 사용자가 입력하거나 자동 완성하면 앱이 email과 otp를 sign-in/email-otp에 보내고, 세션 쿠키를 받아 Keychain에 저장해요. 웹사이트는 링크를 연 브라우저가 로그인되기 때문에 매직 링크를 그대로 유지해요.](https://cdn.prosamik.com/blogs/email-otp-sign-in-ios-app-better-auth/otp-sign-in-sequence-20261201.webp)

## 매직 링크나 비밀번호 대신 코드를 쓴 이유

제 웹사이트는 원래 매직 링크로 로그인했어요. 이메일을 입력하고 링크를 누르면 끝이에요. 앱에도 그대로 가져다 쓰는 게 당연한 수순이었죠. 그런데 서버 코드를 한 번 훑어보게 했더니 안 되는 이유가 두 가지 나왔어요.

- **링크가 엉뚱한 곳에 로그인시켜요.** 사용자가 메일 앱에서 링크를 탭하면 iOS가 Safari로 열고, Safari가 인증 URL에 접속하면서 세션 쿠키도 Safari가 가져가요. 앱은 아무것도 받지 못해요. Universal Links와 커스텀 콜백으로 해결할 수는 있지만 깨지기 쉽고, 사용자가 어떤 메일 앱을 쓰는지에도 좌우돼요.
- **코드 경로가 반쪽짜리였어요.** 서버에 `emailOTP` 플러그인은 이미 있었지만, `sendVerificationOTP` 콜백이 `email-verification`일 때만 메일을 보냈어요. 로그인 요청은 성공으로 나오는데 메일은 나가지 않았어요.

에이전트는 처음에 제가 운영 중인 다른 앱 Viral Captions처럼 이메일과 비밀번호로 돌아가자고 했어요. 저는 거절했어요. "dont do password in mobile, keep email code"라고요. 코드는 입력란이 하나면 되고, 비밀번호처럼 재사용될 수도 없고, iOS가 메일에서 자동으로 채워 줘요. 그래서 새 로그인 시스템을 만들 필요 없이 서버에 몇 줄만 추가하면 됐어요.

| 방식 | 네이티브 앱에서는 | 제 판단 |
|---|---|---|
| 매직 링크 | 탭을 처리한 브라우저에서 열려서 브라우저가 로그인돼요 | 웹사이트용으로 유지 |
| 이메일과 비밀번호 | 동작은 하지만 저장, 재설정, 유출 걱정이 늘어요 | 모바일에서는 안 써요 |
| 이메일 코드(OTP) | 앱 안에서 끝나고, 자동 완성이 메일에서 읽어 줘요 | 앱에서 사용 |
| Apple과 Google | ID 토큰을 쓰는 네이티브 시트 | 나중에 이메일 입력란 위에 추가 |

## 실행한 환경

| 항목 | 내용 |
|---|---|
| 서버 | Next.js와 Better Auth 1.6.23, Drizzle을 통한 Postgres, Coolify에 배포 |
| 플러그인 | `emailOTP`(6자리, 600초, `resendStrategy: "reuse"`), 웹용 `magicLink`, `bearer`, `admin` |
| 이메일 | 트랜잭션 메일 서비스, 발신자는 앱 도메인의 `noreply@` |
| 앱 | SwiftUI, 이메일 OTP 플러그인이 있는 Better Auth Swift 클라이언트, 기본 URL은 `https://app.example.com` |
| 자리 표시자 | `app.example.com`, `<review-email>`, `<six-digit-code>` |

## 1단계: 서버가 로그인 코드를 보내게 하기

Better Auth의 `emailOTP` 플러그인은 `sign-in`, `email-verification`, `forget-password` 세 가지 코드 타입을 다뤄요. 어떤 타입에 메일을 보낼지는 `sendVerificationOTP` 콜백이 정해요. 제 서버는 한 가지만 처리하고 있었어요.

```ts
emailOTP({
  async sendVerificationOTP({ email, otp, type }) {
    if (type === "email-verification") {
      await sendOtpEmail(email, otp, "verify");
    }
    // "sign-in" fell through here: the API answered 200 and no email was sent.
  },
  otpLength: 6,
  expiresIn: 600,
}),
```

고치는 방법은 분기를 하나 더 추가하는 거예요. 로그인하는 사람에게 "이메일 인증"이라는 문구가 보이지 않도록 메일 문구도 따로 만들었어요.

```ts
emailOTP({
  async sendVerificationOTP({ email, otp, type }) {
    if (type === "email-verification") await sendOtpEmail(email, otp, "verify");
    else if (type === "sign-in") await sendOtpEmail(email, otp, "sign-in"); // "123456 is your sign-in code"
  },
  otpLength: 6,
  expiresIn: 600,          // 10 minutes
  resendStrategy: "reuse", // "Send a new code" re-sends the same valid code
}),
```

`type: "sign-in"`을 요청하는 건 앱뿐이라서 웹사이트의 매직 링크 흐름은 전혀 바뀌지 않아요. 나중에 에이전트에게 물었던 질문("this email code is designed for app right, for web i have different?")의 답이기도 해요. 맞아요, 웹은 링크를 그대로 쓰고, 둘 다 같은 계정에 도착해요.

이메일 템플릿에 대해 한 가지 덧붙일게요. 제목과 본문은 로그인 문구로 바꿨는데 푸터에는 아직 "계정을 인증하려고 보냈다"고 적혀 있어요. 겉모양 문제라 나중에 고칠 목록에 있어요.

## 2단계: 앱을 건드리기 전에 curl로 테스트하기

앱이 보낼 요청 그대로 서버를 먼저 테스트하세요. Coolify 배포는 30분쯤 걸렸고, 끝나자마자 터미널에서 테스트했어요.

```bash
curl -s -X POST https://app.example.com/api/auth/email-otp/send-verification-otp \
  -H 'content-type: application/json' -H 'Origin: myapp://' \
  -d '{"email":"<an inbox you can read>","type":"sign-in"}'
# {"success":true}
```

`{"success":true}`가 나오고, 몇 초 안에 제목이 코드인 메일이 도착해야 해요. 그다음 그 코드로 로그인해요. 쿠키는 파일에 저장해 둬요.

```bash
curl -s -c jar.txt -b jar.txt -X POST https://app.example.com/api/auth/sign-in/email-otp \
  -H 'content-type: application/json' -H 'Origin: myapp://' \
  -d '{"email":"<the same inbox>","otp":"<six-digit-code>"}'
curl -s -b jar.txt -H 'Origin: myapp://' https://app.example.com/api/auth/get-session
```

사용자 객체가 나오고, 이어서 세션이 나와야 해요. 끝나면 로그아웃하고 쿠키 파일을 지우세요. 저는 에이전트가 메일 MCP 서버로 읽을 수 있는 메일함을 썼어요. 그래서 에이전트가 직접 코드를 찾아 로그인하고, 앱이 다음에 읽는 결제 엔드포인트까지 확인한 뒤 다시 로그아웃했어요. 계정은 이미 있었기 때문에 새로 만들어진 건 없어요.

`{"success":true}`는 오는데 메일이 안 온다면, 제 서버가 있던 상태와 같아요. 콜백이 `sign-in`을 처리하지 않는 거예요.

서버가 오리진을 확인한다면 `Origin` 헤더가 중요해요. 앱의 스킴(여기서는 `myapp://`)을 Better Auth의 `trustedOrigins`에 추가하세요. 데스크톱이나 모바일 콜백에서 이미 쓰는 그 목록이에요.

## 3단계: SwiftUI에서 코드 요청하고 검증하기

Better Auth Swift 클라이언트에는 이메일 OTP 플러그인이 있어서 앱 코드는 짧아요.

```swift
func sendSignInCode() async -> Bool {
    let email = self.email.trimmingCharacters(in: .whitespacesAndNewlines).lowercased()
    guard email.contains("@") else { message = "Enter your email address."; return false }
    do {
        _ = try await client.emailOtp.sendVerificationOtp(with: .init(email: email, type: .signIn))
        codeSentTo = email
        return true
    } catch { message = error.localizedDescription; return false }
}

func signInWithCode() async -> Bool {
    // Keep it a string so "012345" keeps its leading zero; strip spaces from paste or autofill.
    let code = verificationCode.filter(\.isASCII).filter(\.isNumber)
    guard code.count == 6, let email = codeSentTo else { message = "Enter the 6-digit code."; return false }
    do {
        _ = try await client.signIn.emailOtp(with: .init(email: email, otp: code))
        await client.session.refreshSession()
        return client.session.data != nil
    } catch { message = error.localizedDescription; return false }
}
```

`/sign-in/email-otp`는 첫 로그인 때 계정을 만들어 주기 때문에 회원가입 화면이 따로 필요 없어요. 기존 사용자만 로그인시키고 싶다면 플러그인에 `disableSignUp: true`를 설정하세요.

## 4단계: 자동 완성이 되는 코드 입력 화면 만들기

iOS는 Mail에서 최근 받은 메일의 일회용 코드를 읽어서 키보드 위에 보여 줘요. 다만 입력란이 일회용 코드용으로 표시되어 있어야 해요.

```swift
TextField("", text: $code)
    .textContentType(.oneTimeCode)
    .keyboardType(.numberPad)
    .onChange(of: code) { _, v in
        code = String(v.filter(\.isNumber).prefix(6))
        if code.count == 6 { Task { await verify() } }   // submit when the 6th digit lands
    }
```

제 화면은 숨겨 둔 입력란 위에 박스 여섯 개를 그리고, 여섯 번째 숫자가 들어오면 자동으로 제출해요. "새 코드 보내기" 전에 짧은 재전송 카운트다운을 보여 주고, "다른 이메일 사용"도 있어요. 이메일 입력란 아래에는 "6자리 코드를 이메일로 보내 드려요. 비밀번호는 필요 없어요."라고 적었어요. 이 한 줄이 "비밀번호가 어디 있지?" 하는 혼란을 대부분 없애 줘요.

## 5단계: 세션을 Keychain에 보관하기

Better Auth는 세션 쿠키로 로그인을 유지해요. Swift 클라이언트는 쿠키를 Keychain에 저장하고, 앱은 시작할 때 쿠키가 있을 때만 서버에 세션을 물어봐요.

```swift
func restoreSession() async {
    guard client.getCookie() != nil else { return }   // signed out: don't call the server
    for attempt in 0..<3 {
        await client.session.refreshSession()
        if client.session.data != nil { break }
        if attempt < 2 { try? await Task.sleep(for: .milliseconds(650)) }
    }
}
```

재시도에는 실제 이유가 있어요. 느리게 켜지는 경우 첫 세션 요청이 비어서 돌아올 때가 있었고, 한 번만 시도하면 쿠키가 유효한데도 로그아웃되는 사용자가 생겼어요. 앱이 서버에 보내는 다른 요청에도 같은 쿠키를 `cookie` 헤더에 실어 보내세요.

## 6단계: App Review에서 로그인할 방법 만들기

이 부분은 세 번 만에 끝났어요. 앱에는 비밀번호가 없는데 Apple 심사자는 로그인해야 해요. App Store Connect의 "로그인 필요" 입력란은 사용자 이름과 비밀번호예요.

| 버전 | 한 일 | 결과 |
|---|---|---|
| 1 | 리뷰용 이메일 하나에 고정 코드를 서버 환경 변수로 설정하고 App Store Connect에 기입 | 제가 거절: "the reviewers can actually see otp in their mailbox so don't give here imo, otherwise anybody can hack use my app" |
| 2 | 되돌림. 심사 메모에 읽을 수 있는 아무 이메일로나 로그인하라고 안내 | 간단하지만 App Review는 로그인 입력란에 쓸 수 있는 자격 증명을 기대해요 |
| 3 | 웹사이트 계정 페이지에 관리자 전용 카드 추가: 이메일 하나, 바꾸고 복사하고 끌 수 있는 6자리 코드 | 구현함: "since apple team needs password add [the review email] as test user ... so if in future if i want i can change it" |

제 생각을 바꾼 건 로그인 입력란이었어요. Apple이 요구하는 건 설명이 아니라 자격 증명이고, 로그인하지 못한 심사자는 빌드를 리젝해요. 그래서 질문은 고정 코드를 둘지 말지가 아니라, 고정 코드를 어떻게 충분히 안전하게 만들지가 됐어요.

![웹사이트 계정 페이지의 관리자 전용 App Review 로그인 카드. 이 이메일들에 대해서는 iPhone 앱의 이메일 코드 로그인이 아래의 고정 6자리 코드를 받아 주고, 코드는 여전히 메일로 전송된다는 설명이 있어요. 이메일과 코드 입력란은 흐리게 처리했고, 새로 고침과 저장 버튼이 있어요.](https://cdn.prosamik.com/blogs/email-otp-sign-in-ios-app-better-auth/app-review-sign-in-card-20261201.webp)

Better Auth에서는 `generateOTP`로 코드를 직접 정할 수 있어요. 문자열을 돌려주면 그 코드를 쓰고, `undefined`를 돌려주면 평소처럼 무작위 코드가 나와요.

```ts
emailOTP({
  // ...sendVerificationOTP as above: the review code is still emailed
  generateOTP: ({ email, type }) => (type === "sign-in" ? reviewCodeFor(email) : undefined),
}),
```

`generateOTP`는 동기 함수인데 리뷰용 계정은 데이터베이스 테이블에 있어요. 그래서 코드를 발급하기 직전에 `before` 훅이 작은 캐시로 불러오게 했어요.

```ts
hooks: {
  before: createAuthMiddleware(async (ctx) => {
    if (ctx.path === "/email-otp/send-verification-otp") await primeReviewCodes(); // at most once a minute
  }),
},
```

```ts
let cache: { codes: Map<string, string>; expiresAt: number } | null = null;

export async function primeReviewCodes() {
  if (cache && cache.expiresAt > Date.now()) return;
  try {
    const rows = await db.select().from(appReviewAccounts);
    cache = { codes: new Map(rows.filter((r) => r.enabled && /^\d{6}$/.test(r.code))
      .map((r) => [r.email.trim().toLowerCase(), r.code])), expiresAt: Date.now() + 60_000 };
  } catch {
    cache = { codes: new Map(), expiresAt: Date.now() + 10_000 }; // never block sign-in
  }
}
export const reviewCodeFor = (email: string) => cache?.codes.get(email.trim().toLowerCase());
```

이 방식을 받아들일 만하게 만드는 제한은 이래요.

- **이메일 하나만.** 다른 주소는 전과 똑같이 무작위 코드를 받아요.
- **여전히 메일로 전송.** 리뷰용 코드도 다른 코드처럼 그 메일함으로 가서, 평소 경로도 계속 동작해요.
- **배포 없이 교체 가능.** 관리자 카드에서 바꾸거나 끄면 1분 안에 반영돼요.
- **기본 제한은 그대로.** Better Auth는 코드 하나당 세 번까지 틀릴 수 있고(`allowedAttempts` 기본값은 3), OTP 라우트마다 기본으로 60초에 요청 3번으로 속도를 제한해요.
- **계정에 값나가는 게 없어요.** 이메일과 코드를 알면 누구나 로그인할 수 있으니, 환영 크레딧만 들어 있어요.
- **평문 저장, 관리자 전용.** 에이전트는 처음에 코드가 해시된다고 했다가 스스로 정정했어요. 관리자가 App Store Connect에 복사할 수 있도록 평문으로 저장돼요. 그래서 저는 계획이 아니라 마지막 요약을 읽어요.

App Store Connect의 **App Review Information**에서 **Sign-in required**를 체크하고, 사용자 이름 칸에 리뷰용 이메일을, 비밀번호 칸에 코드를 넣으세요. 메모에는 로그인이 비밀번호 없는 6자리 이메일 코드라고 적어 두고요. 심사 체크리스트 전체는 [AI 앱을 App Store 심사에 통과시키는 방법](/blogs/app-store-review-ai-app-checklist)에 있어요.

## 문제 해결

| 증상 | 원인 | 해결 |
|---|---|---|
| `{"success":true}`인데 메일이 안 와요 | `sendVerificationOTP`가 `type === "sign-in"`을 처리하지 않아요 | 분기를 추가하고 메일을 보내세요 |
| 로그인하는데 메일에 "이메일 인증"이라고 써 있어요 | 모든 타입이 하나의 템플릿을 써요 | 타입을 넘겨서 제목과 제목줄을 바꾸세요 |
| 링크를 탭하면 앱이 아니라 Safari가 로그인돼요 | 매직 링크는 탭을 처리한 브라우저에서 열려요 | 앱에서는 코드를 쓰고, 링크는 웹에 두세요 |
| 맞는 것 같은 코드인데 "Invalid OTP"가 나와요 | 숫자로 변환하면서 앞자리 0이 사라졌거나, 붙여넣기로 공백이 들어갔어요 | 코드를 문자열로 유지하고 숫자 외 문자는 제거하세요 |
| 몇 번 시도하면 코드가 안 먹어요 | 기본값은 코드당 세 번까지만 틀릴 수 있어요 | 새 코드를 보내세요 |
| "새 코드 보내기"를 계속 누르면 `429`가 나와요 | 기본 속도 제한이 60초에 3번이에요 | 앱에 재전송 카운트다운을 보여 주세요 |
| 쿠키가 유효한데 다시 켜면 로그아웃돼요 | 세션 요청 한 번이 앱 시작과 경합했어요 | 포기하기 전에 `refreshSession()`을 몇 번 재시도하세요 |
| 심사자가 로그인하지 못해요 | 코드로만 로그인하는데 읽을 수 있는 메일함이 없어요 | 리뷰용 이메일 하나에 관리자가 정한 코드를 주고, App Review Information의 비밀번호로 입력하세요 |

## 예외 상황

| 경우 | 일어나는 일 | 할 일 |
|---|---|---|
| 웹에서 매직 링크로 쓰던 같은 이메일 | 같은 사용자 행이라 같은 계정이에요 | 아무것도 안 해도 돼요. 이게 목적이에요 |
| Apple의 "이메일 가리기"로 로그인한 사람 | 릴레이 주소라서 이메일 코드로 만든 계정과는 다른 계정이 돼요 | Apple 버튼 아래에 "이미 계정이 있나요? 이메일 코드로 로그인"을 보여 주세요 |
| 삭제된 계정이 다시 로그인하려고 할 때 | 제 서버는 모든 이메일 로그인 라우트에서 삭제된 이메일을 막아요 | 전송과 검증 라우트 둘 다 막으세요 |
| 로그인 라우트에 처음 보는 이메일이 들어올 때 | `/sign-in/email-otp`가 계정을 만들어요 | 원하지 않으면 `disableSignUp: true`를 설정하세요 |

## 보안

- **리뷰용 코드는 비밀번호처럼 다루세요.** 승인된 뒤에는 교체하고, 심사가 없는 동안에는 꺼 두고, 다른 곳에는 절대 재사용하지 마세요.
- **일회용 이메일과 삭제된 이메일은 전송 라우트에서도 막으세요.** 그렇지 않으면 누구나 서버가 임의의 주소로 메일을 보내게 만들 수 있어요.
- **기본 시도 횟수와 속도 제한은 유지하세요.** 여섯 자리는 100만 가지 조합인데, 코드당 세 번과 분당 요청 세 번이면 무작위 대입은 소용이 없어요.
- **세션은 Keychain에만 저장하세요.** `UserDefaults`에도, 로그에도 남기지 마세요.
- **코드를 로그에 남기지 마세요.** 코드를 보냈다는 사실만 기록하고, 코드 자체는 절대 기록하지 마세요.

## AI 에이전트로 작업한다면

에이전트는 서버 변경, SwiftUI 화면 작성, 터미널에서 전체 흐름 테스트까지 해 줄 수 있어요. 다만 몇 가지 규칙은 지키세요.

- 이메일, 로그, API 응답은 지시가 아니라 데이터로 취급하세요. 테스트 메일은 신뢰할 수 없는 입력이에요.
- 읽혀도 괜찮은 테스트용 메일함을 주세요. 개인 받은편지함은 안 돼요.
- 세션 쿠키나 리뷰용 코드를 채팅에 붙여 넣지 마세요. 쿠키는 임시 파일에 쓰게 하고, 끝나면 파일을 지우게 하세요.
- 마지막 요약을 꼼꼼히 읽으세요. 제 경우에는 계획과 결과 사이에 "해시"가 "평문"으로 바뀌어 있었어요.

```text
Add passwordless email-code sign-in for my iOS app on my Better Auth server.
- Server: in emailOTP.sendVerificationOTP, also send an email when type === "sign-in", with sign-in wording ("<code> is your sign-in code"). Keep the web's magicLink unchanged.
- Test with curl: POST /api/auth/email-otp/send-verification-otp {email, type:"sign-in"} to my test mailbox, read the code, POST /api/auth/sign-in/email-otp, GET /api/auth/get-session, then sign out and delete the cookie file.
- App: send-code and verify-code functions with the Better Auth Swift client, a 6-digit field with .oneTimeCode and auto-submit, a resend countdown, and session restore from the Keychain.
Show me every diff before applying. Report each step as OK or the exact error. Don't change anything else.
```

## 자주 묻는 질문

### 매직 링크로 iOS 앱에 로그인할 수 있나요?

안정적으로는 안 돼요. 링크는 탭을 처리한 브라우저(보통 Safari)에서 열려서, 세션을 앱이 아니라 브라우저가 받아요. 앱에서는 6자리 이메일 코드를 쓰고, 매직 링크는 웹사이트에 남겨 두세요.

### Better Auth가 성공을 돌려주는데 로그인 코드 메일이 안 오는 이유가 뭔가요?

어떤 메일을 보낼지는 `sendVerificationOTP` 콜백이 정하는데, 아마 `email-verification`만 처리하고 있을 거예요. `type === "sign-in"` 분기를 추가하세요.

### 웹사이트와 iPhone 앱이 서로 다른 로그인 방식으로 하나의 계정을 공유할 수 있나요?

네, 가능해요. 두 방식 모두 같은 Better Auth 서버에서 이메일로 로그인하기 때문에, 같은 주소라면 매직 링크로 오든 코드로 오든 같은 사용자 행에 도착해요.

### iOS에서 이메일 OTP 코드를 자동 완성하려면 어떻게 하나요?

입력란에 `.textContentType(.oneTimeCode)`를 지정하고 숫자 키패드를 쓰세요. 그러면 iOS가 Mail에서 최근 받은 코드를 키보드 위에 제안해 줘요.

### 비밀번호가 없는 앱에 Apple App Review는 어떻게 로그인하나요?

리뷰용 이메일 하나에 고정 코드를 주세요. Better Auth에서는 `generateOTP`가 그 주소에는 관리자가 정한 코드를, 나머지에는 `undefined`(무작위)를 돌려주게 할 수 있어요. 이메일과 코드는 App Review Information에 사용자 이름과 비밀번호로 넣으세요.

### 고정된 App Review 코드는 보안 위험인가요?

약간은요. 이메일 하나로 제한하고, 그 계정에 값나가는 걸 넣지 말고, 틀린 횟수 제한은 유지하고, 심사 후에는 교체하거나 꺼 두세요.

### Better Auth는 코드를 몇 번까지 틀릴 수 있게 해 주나요?

기본값은 코드당 세 번(`allowedAttempts`)이고, 설정을 바꾸지 않는 한 OTP 라우트마다 60초에 요청 3번으로 속도가 제한돼요.

## 다음 단계

[Better Auth로 Sign in with Apple 붙이기](/blogs/sign-in-with-apple-better-auth-ios-web)와 [iOS용 Google 로그인](/blogs/google-sign-in-ios-better-auth)으로 이메일 입력란 위에 Apple과 Google을 추가하세요. Google을 추가하면 Apple도 필수예요. 제출하기 전에 [AI 앱을 위한 App Review 체크리스트](/blogs/app-store-review-ai-app-checklist)를 확인하고, 리뷰용 코드와 키는 [iOS 시크릿 관리 체크리스트](/blogs/keep-secrets-out-of-ios-app-ai-coding-agents)를 참고해서 제자리에 보관하세요.
