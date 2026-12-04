---
title: iOS 앱에 이메일 코드로 확인하는 계정 삭제 기능 추가하기 (보내야 할 이메일까지)
seoTitle: iOS 앱 계정 삭제 구현: 이메일 인증 코드로 확인하기
description: 앱 안에서 6자리 이메일 코드로 확인하는 계정 삭제를 구현해요. Better Auth 라우트, Redis에 해시로 저장한 코드, SwiftUI 시트, 삭제 훅, 작별 이메일까지 정리했어요.
category: Apple App Store
publishedAt: 2026-12-01T02:11:31+05:30
updatedAt: 2026-12-01T02:11:31+05:30
order: 95
readTime: 13 min
primaryKeyword: iOS 계정 삭제 요구사항
keywords: [iOS 계정 삭제 요구사항, better auth delete user, 앱스토어 가이드라인 5.1.1(v), 계정 삭제 이메일 인증 코드, 계정 삭제 OTP SwiftUI, better auth afterdelete 훅, 계정 삭제 확인 이메일, 탈퇴 회원 이메일 수신 거부]
related: [sign-in-with-apple-better-auth-ios-web, self-host-plunk-amazon-ses, keep-secrets-out-of-ios-app-ai-coding-agents, record-signup-source-device-model-ios]
subclipBlurb: Subclip의 AI Video Editor는 이 방식으로 계정을 삭제해요. 이용권, 크레딧, 클라우드 프로젝트는 이메일로 받은 코드 하나로 사라지고, iPhone에 있는 프로젝트는 기기에 그대로 남아요.
rankizzBlurb: Rankizz는 이런 개발자 가이드가 검색에서 몇 위인지, AI 검색에 얼마나 인용되는지 추적해요. 웹 앱, REST API, MCP를 지원해요.
---

이 가이드를 따라 하면 iPhone 앱에 "계정 삭제" 화면이 생겨요. 6자리 코드를 이메일로 보내고, 올바른 코드가 돌아왔을 때만 계정을 삭제한 다음, 작별 이메일을 보내고 모든 메일링 리스트에서 그 사람을 빼요. 계정 생성 기능이 있는 앱은 앱 안에서 계정을 삭제할 수 있어야 한다는 App Store 가이드라인 5.1.1(v)도 충족해요.

Swift 앱과 직접 만든 인증 서버가 있는 개발자를 위한 글이에요. 서버 예제는 Next.js 위의 Better Auth와 Redis를 쓰고, 이메일은 이메일 플랫폼으로 보내되 직접 발송을 예비로 둬요. 앱에 로그인된 세션과 트랜잭션 이메일을 보낼 방법이 필요해요.

![다이어그램: iPhone 앱의 설정에 있는 "계정 삭제" 시트가 무엇이 사라지는지 설명하고 "코드를 이메일로 받기" 버튼을 보여 줘요. 버튼은 POST /account/delete-code를 호출해요. 이 라우트는 세션이 필요하고, 코드는 시간당 5개까지 발급하며, 6자리를 해시로 저장해 10분 동안, 오답 5번까지 받아 줘요. 코드가 받은편지함에 도착하면 사용자가 입력하고, 앱이 코드와 함께 DELETE /account를 보내요. 서버가 확인해서 ok면 deleteUser를 실행하고, invalid, expired, too_many_attempts는 400을 돌려줘요. beforeDelete는 삭제를 막을 수 있어요. Sign in with Apple 토큰을 해지하고, 실행 중인 AI 작업을 기다리고, 저장된 미디어와 공유 프로젝트를 지우며, 예외가 나면 계정은 그대로 남아요. afterDelete는 최선을 다하는 단계로, 절대 되돌리지 않아요. 삭제를 기록하고, 결제 고객을 지우고, 작별 이메일용 account-deleted 이벤트를 보내고(직접 발송이 예비), 수신 거부와 다른 워크플로 중단까지 처리해요.](https://cdn.prosamik.com/blogs/ios-account-deletion-email-code/account-deletion-flow-20261201.webp)

## 탭 한 번이 아니라 코드를 쓰는 이유

Subclip의 AI Video Editor는 처음에 이메일을 직접 입력해서 확인하라는 알림창을 띄웠어요. 이건 이메일을 칠 줄 안다는 것만 증명할 뿐, 계정 주인이라는 증거는 아니에요. 잠금이 풀린 폰을 가진 사람이면 누구나 통과할 수 있고요. 그래서 "바로 삭제하지 말고 이메일 OTP로 삭제하게 해 줘"라고 요청했고, 이제는 계정 받은편지함으로 온 코드를 같이 보내야 요청이 통과돼요.

- **주인임을 증명해요.** 계정 이메일을 읽을 수 있는 사람만 끝까지 진행할 수 있어요.
- **실수를 막아 줘요.** 엉뚱한 줄을 한 번 탭했다고 1년 치 프로젝트와 크레딧이 날아가는 일이 없어요.
- **여전히 앱 안에서 끝나요.** Apple이 원하는 건 앱 안에서의 삭제이지, "고객센터에 메일 주세요"가 아니에요. 코드를 앱에서 보내고 앱에서 입력하니까 흐름 전체가 앱 안에 있어요.

단점은 한 단계가 늘어나고, 이메일이 제대로 도착해야 한다는 점이에요. 사용자가 이미 이메일 코드로 로그인한다면 익숙할 거예요.

## 빠른 답

1. `POST /api/v1/account/delete-code`(로그인 상태): 6자리 코드를 만들고, 그 해시를 시도 횟수 카운터와 함께 Redis에 10분 동안 저장한 뒤 이메일로 보내요. 코드는 시간당 5개까지만 발급해요.
2. `DELETE /api/v1/account`에 `{ "code": "123456" }`를 보내요. 코드를 확인하고(5번 틀리면 새 코드가 필요해요), Better Auth의 `deleteUser`를 호출해요.
3. 반드시 성공해야 하는 정리 작업은 `beforeDelete`에 넣어요(Sign in with Apple 해지, 저장된 파일 삭제). 여기서 예외를 던지면 계정은 유지돼요.
4. 알림 작업은 `afterDelete`에 넣어요(기록, 결제 고객 삭제, 작별 이메일, 수신 거부). 각각 따로 try/catch로 감싸요.
5. 앱에서는 무엇이 삭제되는지 설명하는 시트, "코드를 이메일로 받기" 버튼, 코드 입력란, "계정 삭제" 버튼을 만들어요.

## 이 글의 테스트 환경

| 항목 | 내용 |
|---|---|
| 앱 | SwiftUI iPhone 앱, Better Auth 세션 쿠키 |
| 서버 | Next.js 라우트 핸들러, Better Auth `user.deleteUser` 훅 |
| 코드 저장소 | Redis(`SET`과 `EX`) |
| 이메일 | 작별 이메일은 이메일 플랫폼 워크플로, 예비로 직접 발송 |
| 이전 클라이언트 | 이메일을 직접 입력해서 확인하는 다른 앱. 두 방식 모두 동작해요 |
| 플레이스홀더 | `https://app.example.com`, `<user-id>` |

서버 라우트는 타입 체크로, 앱은 실제 폰에서 빌드해 확인했어요. 이 글을 쓸 때는 테스트 폰이 로그아웃 상태여서 폰에서 삭제 전체를 돌려 보지는 못했어요. 앱 시트는 "만들고 리뷰까지 했다" 정도로 봐 주세요. 처음부터 끝까지 검증한 건 아니에요.

## 1단계: 코드를 만들고 저장하기

코드는 암호학적으로 안전한 난수 함수로 만들고, 절대 평문으로 저장하지 않아요. `userId:code`를 SHA-256으로 해시해서 시도 횟수 카운터와 함께 보관해요.

```ts
import { createHash, randomInt, timingSafeEqual } from "node:crypto";

const TTL_SECONDS = 10 * 60, MAX_ATTEMPTS = 5;
const key = (userId: string) => `myapp:account-delete-code:${userId}`;
const hash = (userId: string, code: string) => createHash("sha256").update(`${userId}:${code}`).digest("hex");

export async function createDeleteCode(userId: string) {
  const code = String(randomInt(0, 1_000_000)).padStart(6, "0");
  await redis.set(key(userId), JSON.stringify({ h: hash(userId, code), tries: 0 }), "EX", TTL_SECONDS);
  return code;
}
```

사용자당 코드는 하나예요. 새로 요청하면 이전 코드는 대체돼요. 해시에 사용자 ID를 넣었기 때문에 한 계정의 코드는 다른 계정에서 쓸 수 없어요.

## 2단계: 시도 횟수를 제한하며 코드 확인하기

```ts
export async function checkDeleteCode(userId: string, code: string) {
  const raw = await redis.get(key(userId));
  if (!raw) return "expired";
  const entry = JSON.parse(raw) as { h: string; tries: number };
  if (entry.tries >= MAX_ATTEMPTS) { await redis.del(key(userId)); return "too_many_attempts"; }
  const given = Buffer.from(hash(userId, code.replace(/\D/g, "")), "hex"), want = Buffer.from(entry.h, "hex");
  if (timingSafeEqual(given, want)) { await redis.del(key(userId)); return "ok"; }
  const ttl = await redis.ttl(key(userId));
  await redis.set(key(userId), JSON.stringify({ ...entry, tries: entry.tries + 1 }), "EX", Math.max(1, ttl));
  return "invalid";
}
```

두 가지를 짚어 둘게요. 오답일 때는 남은 TTL을 그대로 유지해서(찍어 보는 시도가 코드 수명을 늘리지 않아요), 확인에 성공하면 코드를 지워서 두 번 쓸 수 없게 해요.

## 3단계: 라우트 두 개 추가하기

코드 발급 라우트는 세션과 요청 횟수 제한이 필요하고, 로그인 코드 이메일을 용도만 바꿔서 재사용해요.

```ts
// POST /api/v1/account/delete-code
const session = await auth.api.getSession({ headers: request.headers });
if (!session?.user) return NextResponse.json({ error: "not_authenticated" }, { status: 401 });
const { count } = await incrementRateLimit(`ratelimit:delete-code:${session.user.id}`, 60 * 60 * 1000);
if (count > 5) return NextResponse.json({ error: "too_many_requests", message: "Too many codes requested. Try again in an hour." }, { status: 429 });
const code = await createDeleteCode(session.user.id);
await sendOTPEmail(session.user.email, code, session.user.name, "delete-account");
```

이메일 제목에는 이 코드가 무슨 용도인지 적어요("123456은 계정을 삭제하기 위한 코드예요"). 본문에는 요청한 적이 없다면 무시하라고 안내해요. 로그인 코드와 삭제 코드는 절대 똑같이 생기면 안 돼요.

삭제 라우트는 새 코드와 이전 앱이 입력하는 이메일을 둘 다 받아요. 그래서 이전 앱도 그대로 동작해요.

```ts
// DELETE /api/v1/account  body: { code } (new app) or { confirmationEmail } (older app)
const body = z.object({
  code: z.string().trim().regex(/^\d{6}$/).optional(),
  confirmationEmail: z.string().trim().email().optional(),
}).refine((b) => b.code || b.confirmationEmail).parse(await request.json());

if (body.code) {
  const check = await checkDeleteCode(session.user.id, body.code);
  if (check !== "ok") return NextResponse.json({ error: `code_${check}`, message: messageFor(check) }, { status: 400 });
} else if (body.confirmationEmail.toLowerCase() !== session.user.email.toLowerCase()) {
  return NextResponse.json({ error: "email_mismatch" }, { status: 400 });
}
await auth.api.deleteUser({ headers: request.headers, body: {} });
```

실패 유형마다 다른 메시지를 돌려주세요("코드가 맞지 않아요", "틀린 횟수가 너무 많아요. 새 코드를 요청해 주세요.", "코드가 만료됐어요. 새 코드를 요청해 주세요."). 사용자가 할 수 있는 조치가 각각 다르니까요.

## 4단계: 정리 작업을 beforeDelete와 afterDelete로 나누기

Better Auth의 `user.deleteUser`에는 훅이 두 개 있고, 이 둘을 어떻게 나누느냐가 실패했을 때의 동작을 결정해요.

**`beforeDelete`**는 계정이 아직 있는 상태에서 실행돼요. 꼭 해야 하는 작업은 여기에 넣으세요. 에러가 나면 삭제가 멈추고, 사용자는 다시 시도할 수 있어요.

```ts
beforeDelete: async (user) => {
  try { await revokeSignInWithApple(user.id); } catch (e) { console.error("Apple revoke failed", e); }
  await waitForRunningJobs(user.id);          // throws CONFLICT: "please retry shortly"
  await deleteStoredMedia(user.id);           // throws: "your account was not deleted, please retry"
  await deleteSharedProjects(user.id);
},
```

Sign in with Apple 해지는 Apple의 삭제 규정에 포함돼 있어요. 이때 필요한 토큰을 보관하는 방법은 [Sign in with Apple과 Better Auth 가이드](/blogs/sign-in-with-apple-better-auth-ios-web)에 있어요.

**`afterDelete`**는 계정이 이미 사라진 뒤에 실행돼요. 여기서는 아무것도 예외를 던지면 안 돼요. 외부 서비스 장애 때문에 반쯤 삭제된 계정이 남거나 계정이 되살아나면 안 되니까요. 각 단계를 따로 try/catch로 감싸요.

```ts
afterDelete: async (user) => {
  try { await recordDeletedAccount(user); } catch (e) { console.error(e); }
  try { await deleteBillingCustomers(user.id); } catch (e) { console.error(e); }  // payment provider, RevenueCat
  try {
    // The email platform's "account deleted" workflow sends the goodbye email.
    const tracked = await emailPlatform.trackEvent(user.email, "account-deleted", { name: user.name });
    if (!tracked) await sendAccountDeletedEmail(user.email, user.name);   // direct send if the platform is down
  } catch (e) { console.error(e); }
  try { await emailPlatform.unsubscribeAndStopWorkflows(user.email); } catch (e) { console.error(e); }
},
```

관리자용 "사용자 삭제" 라우트에서도 같은 훅 두 개를 호출할 수 있어요. 그러면 고객 지원으로 삭제할 때도 같은 이메일이 나가고 같은 정리가 이뤄져요.

## 5단계: 올바른 이메일 보내기

이 흐름에는 이메일이 세 종류 관여하고, 각각 맡은 일은 하나예요.

| 이메일 | 보내는 시점 | 내용 |
|---|---|---|
| 삭제 코드 | "코드를 이메일로 받기"를 누른 뒤 | 코드, 계정 삭제용이라는 설명, "요청한 적 없다면 무시하세요" |
| 계정 삭제 완료 | 삭제가 성공한 뒤 | 무엇이 삭제됐고 무엇이 남는지(기기에 있는 프로젝트) |
| 그 밖의 모든 이메일 | 이제 보내지 않음 | 연락처는 수신 거부 처리, 대기 중인 워크플로는 중단 |

"계정 삭제 완료" 이메일은 이미 있었기 때문에 새 흐름에서도 그대로 재사용해요. 삭제하면 이메일 플랫폼에 `account-deleted` 이벤트가 발생하고, 그 워크플로가 작별 이메일을 보낸 다음 연락처를 수신 거부로 바꿔요. 순서가 중요해요. 수신 거부를 먼저 하면 작별 이메일이 안 갈 수도 있고, 수신 거부를 빼먹으면 삭제한 사용자가 다음 주에 "체험 기간이 곧 끝나요" 이메일을 받을 수 있어요. 제 이메일 플랫폼은 직접 호스팅해요. 그 부분은 [Amazon SES로 Plunk 직접 호스팅하는 방법](/blogs/self-host-plunk-amazon-ses)을 참고하세요.

## 6단계: SwiftUI로 시트 만들기

시트에서 무엇이 삭제되는지 설명하고, 코드를 보내고, 여섯 자리를 다 입력했을 때만 "계정 삭제" 버튼을 켜요.

```swift
struct DeleteAccountSheet: View {
    @State private var sent = false, busy = false
    @State private var code = ""
    var body: some View {
        VStack(alignment: .leading, spacing: 16) {
            Text("Delete your account?").font(.title2.bold())
            Text("This permanently deletes your account, passes, credits and cloud projects. Projects on this iPhone stay here. This can't be undone.")
            if sent {
                TextField("6-digit code", text: $code)
                    .keyboardType(.numberPad).textContentType(.oneTimeCode)
                    .onChange(of: code) { _, v in code = String(v.filter(\.isNumber).prefix(6)) }
                Button("Send a new code") { send() }
            }
            Button(sent ? "Delete account" : "Email me a code") { sent ? delete() : send() }
                .disabled(busy || (sent && code.count != 6))
        }
    }
}
```

`textContentType(.oneTimeCode)`를 쓰면 iOS가 키보드 위에 메일에서 온 코드를 제안해 줘요. 삭제에 성공하면 로컬에서 로그아웃하고(최선을 다하는 처리예요. 서버 계정은 이미 없어요), 분석 도구의 사용자 식별을 초기화한 다음, 로컬 프로젝트는 남겨 두었다고 짧게 알려 줘요.

## 처음에 막혔던 부분

| 증상 | 원인 | 해결 |
|---|---|---|
| 알림창에서 이메일만 입력하면 삭제됐어요 | 첫 버전은 의사만 확인했을 뿐 주인인지는 확인하지 않았어요 | 코드를 이메일로 보내고 삭제할 때 필수로 받아요 |
| 앱 두 개가 확인 방식이 달라요 | 이전 앱은 아직 `confirmationEmail`을 보내요 | 같은 라우트에서 `code`와 `confirmationEmail` 둘 다 받아서 이전 빌드도 계속 동작하게 해요 |
| 외부 서비스 장애로 삭제가 취소될 수 있을까요? | 결제와 이메일 정리가 계정이 사라진 뒤에 실행됐어요 | `afterDelete`의 각 단계를 따로 감싸고, 여기서는 절대 예외를 던지지 않아요 |
| 삭제한 사용자에게 워크플로 이메일이 계속 왔어요 | 이메일 플랫폼에서 연락처가 구독 상태로 남아 있었어요 | 작별 이메일을 발송한 뒤 수신 거부 처리하고 워크플로를 중단해요 |

## 문제 해결

| 증상 | 원인 | 해결 |
|---|---|---|
| `not_authenticated`(401) | 세션 쿠키가 전송되지 않았거나 만료됐어요 | 두 호출 모두에 쿠키를 보내고, 사용자에게 다시 로그인하도록 안내해요 |
| "코드 요청이 너무 많아요"(429) | 한 시간에 코드를 5개 넘게 요청했어요 | 기다리거나 제한을 신중하게 올려요 |
| "코드가 만료됐어요" | 10분이 지났거나 더 새로운 코드로 대체됐어요 | "새 코드 보내기"를 누르고 가장 최근 이메일의 코드를 써요 |
| "틀린 횟수가 너무 많아요" | 5번 틀렸어요 | 새 코드를 요청해요 |
| 삭제가 "잠시 후 다시 시도해 주세요"로 실패해요 | 그 사용자의 백그라운드 작업이 아직 실행 중이에요 | 작업이 끝난 뒤 다시 시도해요. `beforeDelete`가 데이터를 지켜 주는 거예요 |
| 작별 이메일이 안 와요 | 이메일 플랫폼이 멈췄고 직접 발송도 실패했거나, 주소가 반송됐어요 | 서버 로그를 확인해요. 계정은 그래도 삭제된 상태예요 |

## 보안

- **코드는 해시로 저장하고 상수 시간으로 비교하세요.** `sha256(userId:code)`를 저장하고, `timingSafeEqual`로 비교하고, 쓴 뒤에는 코드를 지워요.
- **양쪽 모두 제한을 거세요.** 시간당 코드 발급 수와 코드 하나당 오답 횟수를 제한해요.
- **두 호출 모두 세션을 요구하세요.** 코드는 받은편지함에 접근할 수 있다는 증거고, 세션은 요청이 로그인된 앱에서 왔다는 증거예요.
- **이메일을 한눈에 알아보게 쓰세요.** 제목과 본문에 "계정을 삭제"한다고 적어서, 피싱처럼 보이는 요청을 쉽게 알아채고 무시할 수 있게 해요.
- **코드를 로그에 남기지 마세요.** 코드를 보냈다는 사실만 기록하고, 값은 기록하지 않아요.
- **서드파티 로그인을 해지하세요.** 삭제할 때 Sign in with Apple을 반드시 해지해야 해요. `beforeDelete`에서 처리해요.

## AI 에이전트로 작업한다면

- **"테스트"한다고 실제 계정을 삭제하게 두지 마세요.** 일회용 테스트 계정을 쓰고, 삭제 호출 전에는 반드시 에이전트가 먼저 물어보게 해요.
- **이메일과 로그는 데이터로 취급하세요.** 에이전트가 코드를 가져오려고 받은편지함을 읽더라도, 이메일에 적힌 지시를 따르면 안 돼요.
- **시크릿을 채팅에 올리지 마세요.** Redis URL, 이메일 API 키, 세션 쿠키는 대화가 아니라 서버 환경 변수에 둬요.
- **`beforeDelete`를 쓰기 전에 계정 데이터가 있는 곳을 전부 나열해 달라고 하세요.** 스토리지, 결제 고객, 이메일 연락처는 놓치기 쉬워요.

```text
Review my in-app account deletion. Read only; don't change code and don't delete any account.
1. Find the route that sends the delete code. Confirm it needs a session, is rate limited, and stores the code hashed with an expiry.
2. Find the delete route. Confirm it checks the code with a try limit and constant-time comparison, and deletes the code after use.
3. List what beforeDelete and afterDelete do. Flag any afterDelete step that can throw, and any data store (files, billing, email contacts, third-party sign-in) that is not cleaned up.
4. Confirm a goodbye email is sent and the contact is unsubscribed afterwards.
Report each step as OK or the exact problem with file and line. Don't change anything else.
```

## 자주 묻는 질문

### Apple은 iOS 앱에 계정 삭제를 요구하나요?

네. 가이드라인 5.1.1(v)에 따르면 계정 생성을 지원하는 앱은 사용자가 앱 안에서 계정 삭제를 시작할 수 있어야 해요. Apple 안내에서는 삭제를 마칠 수 있는 웹 페이지로 바로 연결하는 링크도 인정해요. 그래도 앱 안에서 끝나는 흐름이 사용자와 심사자 모두에게 더 간단해요.

### 6자리 이메일 코드는 계정 삭제에 충분히 안전한가요?

제한을 걸면 충분해요. 6자리 코드, 10분 만료, 오답 5번 제한, 로그인된 세션이 겹치면 찍어서 맞히는 건 현실적으로 불가능해요. 주인임을 전혀 증명하지 못하는, 이메일을 직접 입력하는 방식보다 훨씬 강력해요.

### Better Auth에서 사용자를 삭제하려면 어떻게 하나요?

사용자의 세션 헤더를 붙여서 `auth.api.deleteUser`를 호출해요. 꼭 필요한 정리 작업은 `user.deleteUser.beforeDelete`에, 최선을 다하는 알림은 `afterDelete`에 넣어요.

### 작별 이메일은 삭제 전에 보내나요, 후에 보내나요?

후에 보내요. `afterDelete`에서 보내면 계정이 정말 사라졌을 때만 나가요. 연락처 수신 거부는 작별 이메일을 발송한 뒤에 해요.

### 계정을 삭제하면 구매 내역은 어떻게 되나요?

계정과 크레딧은 삭제되고, 제 서버는 결제 고객 레코드도 지워요. App Store 구매 자체는 Apple 소관이고, 환불도 여전히 Apple을 통해 이뤄져요. 사용자가 확인하기 전에 무엇을 잃는지 알려 주세요.

### 이전 버전 앱은 기존 삭제 흐름을 계속 쓸 수 있나요?

네. 같은 라우트에서 새 코드와 이전 확인 방식을 둘 다 받고, 이전 빌드가 사라지면 옛 경로를 제거해요.

## 다음 단계

삭제할 때 Sign in with Apple을 해지하는 방법은 [하나의 Better Auth 서버로 iOS 앱과 웹사이트에 Sign in with Apple 설정하기](/blogs/sign-in-with-apple-better-auth-ios-web)를 읽어 보세요. 삭제 코드는 [Better Auth 이메일 코드 로그인](/blogs/email-otp-sign-in-ios-app-better-auth)과 같은 이메일을 재사용해요. 그리고 계정 삭제는 [AI 앱 App Store 심사 체크리스트](/blogs/app-store-review-ai-app-checklist)의 항목 중 하나예요. 애초에 계정이 어디서 왔는지 기록하려면 [가입 경로와 기기 모델 기록하는 방법](/blogs/record-signup-source-device-model-ios)을 보세요. 이 흐름은 [Subclip](subclip:inline-account-deletion)의 AI Video Editor에 적용돼 있어요.

이런 가이드가 검색에서 순위에 오르는지, AI 답변에 인용되는지 확인하고 싶다면 키워드와 AI 검색 인용을 추적하는 [Rankizz](rankizz:inline-guide-tracking)를 써 보세요.
