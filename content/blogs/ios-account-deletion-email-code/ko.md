---
title: iOS 앱에 이메일 코드로 확인하는 계정 삭제 기능 추가하기 (올바른 이메일 보내기까지)
seoTitle: iOS 앱 계정 삭제 구현: 이메일 인증 코드로 확인하기
description: 6자리 이메일 코드로 확인하는 인앱 계정 삭제를 구현해요. Better Auth 라우트, Redis에 해시로 저장한 코드, SwiftUI 시트, 삭제 훅, 작별 이메일까지 정리했어요.
category: Apple App Store
publishedAt: 2026-12-01T02:11:31+05:30
updatedAt: 2026-12-01T02:11:31+05:30
order: 95
readTime: 13 min
primaryKeyword: ios 계정 삭제 요구사항
keywords: [ios 계정 삭제 요구사항, 앱스토어 계정 삭제 필수, better auth 사용자 삭제, 가이드라인 5.1.1(v), 계정 삭제 이메일 인증 코드, swiftui 계정 삭제, 탈퇴 이메일 수신 거부]
related: [sign-in-with-apple-better-auth-ios-web, self-host-plunk-amazon-ses, keep-secrets-out-of-ios-app-ai-coding-agents, record-signup-source-device-model-ios]
subclipBlurb: Subclip의 AI Video Editor도 이 방식으로 계정을 삭제해요. 이메일로 받은 코드 하나로 이용권, 크레딧, 클라우드 프로젝트가 사라지고 iPhone에 있는 프로젝트는 기기에 그대로 남아요.
rankizzBlurb: Rankizz는 이런 개발자 가이드의 검색 순위와 AI 검색 인용 여부를 추적해 줘요. 웹 앱, REST API, MCP를 지원해요.
---

이 가이드를 따라 하면 iPhone 앱에 "계정 삭제" 화면이 생겨요. 6자리 코드를 이메일로 보내고, 맞는 코드가 돌아왔을 때만 계정을 삭제하고, 그다음 작별 이메일을 보내고 모든 메일링 리스트에서 빼 줘요. 계정 생성을 지원하는 앱은 앱 안에서 계정을 삭제할 수 있어야 한다는 App Store 가이드라인 5.1.1(v)도 충족해요.

Swift 앱과 직접 만든 인증 서버가 있는 개발자를 위한 글이에요. 서버 예제는 Next.js 위의 Better Auth와 Redis를 쓰고, 이메일은 이메일 플랫폼으로 보내되 직접 발송을 대비책으로 둬요. 앱에서 로그인된 세션과 트랜잭션 이메일을 보낼 방법이 필요해요.

![다이어그램: iPhone 앱의 설정에 있는 "계정 삭제" 시트가 무엇이 사라지는지 설명하고 "코드를 이메일로 받기" 버튼이 있어요. 이 버튼은 POST /account/delete-code를 호출해요. 이 API는 세션이 필요하고, 한 시간에 코드를 5번까지 발급하고, 6자리를 해시로 저장하고, 10분 동안 틀린 입력을 5번까지 받아요. 코드가 받은편지함에 도착하면 사용자가 입력하고, 앱이 코드와 함께 DELETE /account를 보내요. 서버가 확인해서 ok이면 deleteUser를 실행하고, invalid, expired, too_many_attempts이면 400을 돌려줘요. beforeDelete는 삭제를 막을 수 있어요. Sign in with Apple 토큰을 취소하고, 실행 중인 AI 작업을 기다리고, 저장된 미디어와 공유 프로젝트를 지우고, 예외가 나면 계정은 유지돼요. afterDelete는 최선 노력 방식이고 되돌리지 않아요. 삭제를 기록하고, 결제 고객을 삭제하고, 작별 이메일용 account-deleted 이벤트를 보내고(직접 발송이 대비책), 수신 거부 처리와 나머지 워크플로 중지를 해요.](https://cdn.prosamik.com/blogs/ios-account-deletion-email-code/account-deletion-flow-20261201.webp)

## 탭 한 번 대신 코드를 쓰는 이유

Subclip의 AI Video Editor는 처음에 확인용으로 이메일을 직접 입력하게 하는 알림창을 띄웠어요. 이건 이메일을 입력할 줄 안다는 것만 증명하고, 계정 주인이라는 건 증명하지 못해요. 잠금이 풀린 폰을 든 사람이면 누구나 할 수 있고요. 그래서 "바로 삭제하지 않고 이메일 OTP로" 삭제하게 바꿨고, 이제 요청에 계정 받은편지함에 온 코드가 있어야 해요.

- **소유권을 증명해요.** 계정 이메일을 읽을 수 있는 사람만 끝낼 수 있어요.
- **실수를 막아요.** 엉뚱한 줄을 한 번 눌러서 1년 치 프로젝트와 크레딧이 사라지는 일이 없어요.
- **여전히 앱 안에서 끝나요.** Apple이 원하는 건 앱 안에서의 삭제이지, "고객센터로 메일 주세요"가 아니에요. 코드를 앱에서 보내고 앱에서 입력하니 전체 흐름이 앱 안에 있어요.

대신 단계가 하나 늘고, 이메일이 제대로 도착해야 해요. 이미 이메일 코드로 로그인하는 앱이라면 사용자도 익숙할 거예요.

## 빠른 답

1. `POST /api/v1/account/delete-code`(로그인 상태): 6자리 코드를 만들고, 해시를 시도 횟수 카운터와 함께 Redis에 10분간 저장한 뒤 이메일로 보내요. 한 시간에 5번까지 허용해요.
2. `DELETE /api/v1/account`에 `{ "code": "123456" }`를 보내요. 코드를 확인하고(5번 틀리면 새 코드가 필요해요) Better Auth의 `deleteUser`를 호출해요.
3. 꼭 성공해야 하는 정리 작업(Sign in with Apple 취소, 저장된 파일 삭제)은 `beforeDelete`에 넣어요. 여기서 예외를 던지면 계정이 유지돼요.
4. 알림 성격의 작업(기록, 결제 고객 삭제, 작별 이메일, 수신 거부)은 `afterDelete`에 넣고, 각각 따로 try/catch로 감싸요.
5. 앱에는 무엇이 삭제되는지 설명하는 시트, "코드를 이메일로 받기" 버튼, 코드 입력란, "계정 삭제" 버튼을 둬요.

## 테스트한 환경

| 항목 | 값 |
|---|---|
| 앱 | SwiftUI iPhone 앱, Better Auth의 세션 쿠키 |
| 서버 | Next.js 라우트 핸들러, Better Auth `user.deleteUser` 훅 |
| 코드 저장소 | Redis(`SET`과 `EX`) |
| 이메일 | 작별 이메일은 이메일 플랫폼 워크플로, 대비책은 직접 발송 |
| 이전 클라이언트 | 이메일을 직접 입력해서 확인하는 또 다른 앱. 둘 다 동작해요 |
| 자리표시자 | `https://app.example.com`, `<user-id>` |

서버 라우트는 타입 체크로, 앱은 폰에서 빌드해서 확인했어요. 다만 이 글을 쓸 때는 테스트 폰이 로그인되어 있지 않아서, 폰에서 삭제를 끝까지 해 보지는 못했어요. 앱 시트는 만들고 리뷰한 단계이지, 처음부터 끝까지 검증된 건 아니라고 봐 주세요.

## 1단계: 코드를 만들고 저장하기

코드는 암호학적으로 안전한 난수 함수로 만들고, 평문으로는 절대 저장하지 마세요. 저는 `userId:code`를 SHA-256으로 해시해서 시도 횟수와 함께 저장해요.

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

사용자당 코드는 하나예요. 새로 요청하면 이전 코드는 대체돼요. 해시에 사용자 ID를 넣었기 때문에 다른 계정의 코드는 쓸 수 없어요.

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

짚을 점이 두 가지 있어요. 틀렸을 때의 갱신은 남은 TTL을 그대로 유지해서(틀린 추측이 코드의 수명을 늘려 주지 않아요), 확인에 성공하면 코드를 지워서 두 번 쓸 수 없게 해요.

## 3단계: 라우트 두 개 추가하기

코드 발급 라우트는 세션과 속도 제한이 필요하고, 로그인 코드 이메일을 용도만 바꿔서 재사용해요.

```ts
// POST /api/v1/account/delete-code
const session = await auth.api.getSession({ headers: request.headers });
if (!session?.user) return NextResponse.json({ error: "not_authenticated" }, { status: 401 });
const { count } = await incrementRateLimit(`ratelimit:delete-code:${session.user.id}`, 60 * 60 * 1000);
if (count > 5) return NextResponse.json({ error: "too_many_requests", message: "Too many codes requested. Try again in an hour." }, { status: 429 });
const code = await createDeleteCode(session.user.id);
await sendOTPEmail(session.user.email, code, session.user.name, "delete-account");
```

이메일 제목에는 무슨 코드인지 적어요("123456은 계정 삭제 코드예요"). 본문에는 요청한 적이 없다면 무시하라고 안내해요. 로그인 코드와 삭제 코드는 절대 똑같아 보이면 안 돼요.

삭제 라우트는 새 코드와 이전 앱이 입력한 이메일 둘 다 받아요. 그래서 이전 앱도 계속 동작해요.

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

실패 이유마다 다른 메시지를 돌려주세요("코드가 맞지 않아요", "틀린 횟수가 너무 많아요. 새 코드를 요청하세요", "코드가 만료됐어요. 새 코드를 요청하세요"). 사용자가 할 수 있는 일이 경우마다 다르기 때문이에요.

## 4단계: 정리 작업을 beforeDelete와 afterDelete로 나누기

Better Auth의 `user.deleteUser`에는 훅이 두 개 있고, 어디에 두느냐에 따라 무언가 실패했을 때의 동작이 달라져요.

**`beforeDelete`**는 계정이 아직 있을 때 실행돼요. 꼭 해야 하는 일을 여기에 두세요. 오류가 나면 삭제가 멈추고 사용자가 다시 시도할 수 있어요.

```ts
beforeDelete: async (user) => {
  try { await revokeSignInWithApple(user.id); } catch (e) { console.error("Apple revoke failed", e); }
  await waitForRunningJobs(user.id);          // throws CONFLICT: "please retry shortly"
  await deleteStoredMedia(user.id);           // throws: "your account was not deleted, please retry"
  await deleteSharedProjects(user.id);
},
```

Sign in with Apple 취소는 Apple의 삭제 규정에 포함돼요. 그때 필요한 토큰을 보관하는 방법은 [Sign in with Apple과 Better Auth 가이드](/blogs/sign-in-with-apple-better-auth-ios-web)에 있어요.

**`afterDelete`**는 계정이 이미 사라진 뒤에 실행돼요. 여기서는 어떤 것도 예외를 던지면 안 돼요. 외부 서비스 장애 때문에 계정이 반쯤 삭제된 채로 남거나 되살아나면 안 되니까요. 단계마다 각자 try/catch를 둬요.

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

관리자용 "사용자 삭제" 라우트도 같은 두 훅을 호출할 수 있어요. 그러면 고객 지원으로 삭제할 때도 같은 이메일이 나가고 같은 정리가 이뤄져요.

## 5단계: 올바른 이메일 보내기

이 흐름에는 이메일이 세 종류 관여하고, 각각 맡은 일이 하나씩이에요.

| 이메일 | 언제 | 내용 |
|---|---|---|
| 삭제 코드 | "코드를 이메일로 받기" 직후 | 코드, 계정 삭제용이라는 점, "요청하지 않았다면 무시하세요" |
| 계정 삭제 완료 | 삭제에 성공한 뒤 | 무엇이 삭제되고 무엇이 남는지(기기에 있는 프로젝트) |
| 그 외 모든 이메일 | 이제 보내지 않음 | 연락처는 수신 거부 처리되고 대기 중인 워크플로는 중지돼요 |

"계정 삭제 완료" 이메일은 이미 있었어서 새 흐름에서도 그대로 써요. 삭제가 끝나면 이메일 플랫폼에 `account-deleted` 이벤트가 가고, 그 워크플로가 작별 이메일을 보낸 다음 연락처를 수신 거부로 바꿔요. 순서가 중요해요. 수신 거부를 먼저 하면 작별 이메일이 안 나갈 수 있고, 수신 거부를 빼먹으면 삭제한 사용자가 다음 주에 "체험 기간이 곧 끝나요" 이메일을 또 받을 수 있어요. 제가 쓰는 이메일 플랫폼은 셀프 호스팅이에요. 그 부분은 [Amazon SES로 Plunk를 셀프 호스팅하는 방법](/blogs/self-host-plunk-amazon-ses)을 참고하세요.

## 6단계: SwiftUI로 시트 만들기

시트는 무엇이 삭제되는지 설명하고, 코드를 보내고, 여섯 자리가 입력됐을 때만 "계정 삭제"를 눌러지게 해요.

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

`textContentType(.oneTimeCode)`를 쓰면 iOS가 키보드 위에 Mail에 온 코드를 제안해 줘요. 삭제에 성공하면 로컬에서 로그아웃하고(최선 노력 방식이에요. 서버의 계정은 이미 사라졌어요), 분석용 ID를 초기화하고, 로컬 프로젝트는 그대로 남겼다고 짧게 알려 줘요.

## 처음에 잘못됐던 것들

| 증상 | 원인 | 해결 |
|---|---|---|
| 알림창에서 이메일만 입력하면 삭제됐어요 | 첫 버전은 의사만 확인했고 소유권은 확인하지 않았어요 | 코드를 이메일로 보내고 삭제할 때 필수로 받아요 |
| 앱이 둘인데 확인 방식이 달라요 | 이전 앱이 아직 `confirmationEmail`을 보내요 | 같은 라우트에서 `code`와 `confirmationEmail` 둘 다 받아서 이전 빌드가 계속 동작하게 해요 |
| 외부 서비스 장애가 삭제를 되돌릴 수 있나요? | 결제와 이메일 정리가 계정이 사라진 뒤에 실행됐어요 | `afterDelete`의 단계를 하나씩 따로 감싸고, 여기서는 절대 예외를 던지지 않아요 |
| 삭제한 사용자가 워크플로 이메일을 계속 받았어요 | 이메일 플랫폼에서 연락처가 계속 구독 상태였어요 | 작별 이메일을 발송한 뒤에 수신 거부 처리하고 워크플로를 중지해요 |

## 문제 해결

| 증상 | 원인 | 해결 |
|---|---|---|
| `not_authenticated`(401) | 세션 쿠키가 전달되지 않았거나 만료됐어요 | 두 호출 모두에 쿠키를 보내고, 사용자에게 다시 로그인해 달라고 해요 |
| "코드 요청이 너무 많아요"(429) | 한 시간에 5번을 넘겼어요 | 기다리거나 한도를 신중하게 올려요 |
| "코드가 만료됐어요" | 10분이 지났거나 새 코드로 대체됐어요 | "새 코드 보내기"를 누르고 가장 최근 이메일을 써요 |
| "틀린 횟수가 너무 많아요" | 5번 틀렸어요 | 새 코드를 요청해요 |
| 삭제가 "잠시 후 다시 시도해 주세요"로 실패해요 | 그 사용자의 백그라운드 작업이 아직 실행 중이에요 | 끝난 뒤에 다시 시도해요. `beforeDelete`가 데이터를 지켜 주는 거예요 |
| 작별 이메일이 안 와요 | 이메일 플랫폼이 다운되고 직접 발송도 실패했거나, 주소가 반송됐어요 | 서버 로그를 확인해요. 계정은 이미 삭제된 상태예요 |

## 보안

- **코드는 해시로 저장하고 상수 시간으로 비교해요.** `sha256(userId:code)`를 저장하고 `timingSafeEqual`로 비교하고, 쓴 뒤에는 코드를 지워요.
- **양쪽 모두 제한해요.** 시간당 코드 발급 횟수와 코드 하나당 틀린 횟수에 상한을 둬요.
- **두 호출 모두 세션을 요구해요.** 코드는 받은편지함에 접근할 수 있다는 걸, 세션은 요청이 로그인된 앱에서 왔다는 걸 증명해요.
- **이메일을 한눈에 알아보게 만들어요.** 제목과 본문에 "계정 삭제"라고 분명히 적어 두면, 피싱 같은 요청을 쉽게 알아보고 무시할 수 있어요.
- **코드를 절대 로그에 남기지 마세요.** 코드를 보냈다는 사실만 기록하고 값은 기록하지 않아요.
- **서드파티 로그인을 취소해요.** 삭제할 때 Sign in with Apple을 취소해야 해요. `beforeDelete`에서 처리하세요.

## AI 에이전트로 작업한다면

- **"테스트"를 이유로 실제 계정을 삭제하게 두지 마세요.** 일회용 테스트 계정을 쓰고, 삭제를 호출하기 전에는 에이전트가 먼저 물어보게 해요.
- **이메일과 로그는 데이터로 다뤄요.** 코드를 가져오려고 에이전트가 받은편지함을 읽더라도, 이메일에 적힌 지시는 따르면 안 돼요.
- **비밀 값은 채팅에 넣지 마세요.** Redis URL, 이메일 API 키, 세션 쿠키는 서버 환경 변수에 두는 것이지 대화에 붙여 넣는 게 아니에요.
- **`beforeDelete`를 쓰기 전에 계정 데이터가 있는 모든 곳을 나열해 달라고 하세요.** 스토리지, 결제 고객, 이메일 연락처는 놓치기 쉬워요.

```text
Review my in-app account deletion. Read only; don't change code and don't delete any account.
1. Find the route that sends the delete code. Confirm it needs a session, is rate limited, and stores the code hashed with an expiry.
2. Find the delete route. Confirm it checks the code with a try limit and constant-time comparison, and deletes the code after use.
3. List what beforeDelete and afterDelete do. Flag any afterDelete step that can throw, and any data store (files, billing, email contacts, third-party sign-in) that is not cleaned up.
4. Confirm a goodbye email is sent and the contact is unsubscribed afterwards.
Report each step as OK or the exact problem with file and line. Don't change anything else.
```

## 자주 묻는 질문

### iOS 앱에서 계정 삭제 기능은 필수인가요?

네. 가이드라인 5.1.1(v)에 따르면 계정 생성을 지원하는 앱은 사용자가 앱 안에서 계정 삭제를 시작할 수 있어야 해요. Apple의 안내는 삭제를 마칠 수 있는 웹 페이지로 바로 연결하는 링크도 허용해요. 그래도 앱 안에서 끝나는 흐름이 사용자와 심사자 모두에게 더 간단해요.

### 6자리 이메일 코드는 계정 삭제에 쓰기에 충분히 안전한가요?

제한을 두면 충분해요. 6자리 코드, 10분 만료, 틀린 입력 5번 제한, 로그인된 세션을 합치면 찍어서 맞히기는 사실상 불가능해요. 소유권을 아무것도 증명하지 못하는 이메일 직접 입력보다 훨씬 강력해요.

### Better Auth에서 사용자를 삭제하려면 어떻게 하나요?

사용자의 세션 헤더와 함께 `auth.api.deleteUser`를 호출해요. 꼭 필요한 정리는 `user.deleteUser.beforeDelete`에, 최선 노력 방식의 알림은 `afterDelete`에 넣어요.

### 작별 이메일은 삭제 전에 보내야 하나요, 후에 보내야 하나요?

후에요. `afterDelete`에서 보내면 계정이 정말 사라졌을 때만 나가고, 연락처 수신 거부는 작별 이메일을 발송한 뒤에 처리해요.

### 계정을 삭제하면 구매 내역은 어떻게 되나요?

계정과 크레딧은 삭제되고, 제 서버는 결제 고객 기록도 삭제해요. App Store 구매 자체는 Apple 소관이라 환불도 계속 Apple을 통해야 해요. 사용자가 확인하기 전에 무엇을 잃게 되는지 알려 주세요.

### 이전 버전 앱도 기존 삭제 흐름을 계속 쓸 수 있나요?

네. 같은 라우트에서 새 코드와 이전 확인 방식을 모두 받으면 돼요. 이전 빌드가 사라지면 그때 이전 경로를 지우세요.

## 다음 단계

삭제할 때 Sign in with Apple을 취소하는 방법은 [iOS 앱과 웹사이트를 하나의 Better Auth 서버로 Sign in with Apple 설정하는 방법](/blogs/sign-in-with-apple-better-auth-ios-web)을 읽어 보세요. 삭제 코드는 [Better Auth 이메일 코드 로그인](/blogs/email-otp-sign-in-ios-app-better-auth)과 같은 이메일을 재사용하고, 계정 삭제는 [AI 앱 App Store 심사 체크리스트](/blogs/app-store-review-ai-app-checklist)의 항목 중 하나예요. 처음부터 계정이 어디서 왔는지 기록하려면 [가입 경로와 기기 모델을 기록하는 방법](/blogs/record-signup-source-device-model-ios)을 보세요. 이 흐름은 [Subclip](subclip:inline-account-deletion)의 AI Video Editor에 적용되어 있어요.

이런 가이드가 검색에서 순위에 오르는지, AI 답변에 인용되는지 확인하려면 [Rankizz](rankizz:inline-guide-tracking)가 키워드와 AI 검색 인용을 추적해 줘요.
