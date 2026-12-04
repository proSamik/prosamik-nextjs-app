---
title: iOS 앱 2개와 웹사이트에 Sign in with Apple 붙이기: Better Auth 서버 하나로 끝내는 방법
seoTitle: Better Auth로 iOS·웹에 Sign in with Apple 붙이는 법
description: Better Auth 서버 하나로 iOS 앱 2개와 웹사이트에 Sign in with Apple을 설정해요. App ID 그룹, Services ID, client secret JWT, 이메일 릴레이, ngrok 테스트까지 정리했어요.
category: Apple App Store
publishedAt: 2026-12-01T02:12:52+05:30
updatedAt: 2026-12-01T02:12:52+05:30
order: 88
readTime: 24 min
primaryKeyword: sign in with apple better auth
keywords: [better auth 애플 로그인, sign in with apple ios 웹, sign in with apple app id 그룹, apple services id 리턴 url, apple client secret jwt, sign in with apple localhost ngrok, apple 이메일 가리기 릴레이 spf, sign in with apple 토큰 취소 계정 삭제]
related: [google-sign-in-ios-better-auth, apple-sign-in-supabase-ios-tutorial, launch-ios-app-app-store-connect-api-agent, cloudflare-tunnel-guide]
subclipBlurb: Subclip의 iPhone 앱 2개와 웹사이트는 Better Auth 서버 하나에 같은 Sign in with Apple 설정을 공유해요. Apple ID가 같으면 어디서 로그인해도 같은 Subclip 계정이에요.
rankizzBlurb: Rankizz는 Apple과 인증 관련 가이드 글이 Google에서 상위에 노출되는지, AI 검색에 인용되는지 추적해 줘요. 웹 앱, REST API, MCP를 지원해요.
---

이 글을 끝까지 따라 하면 iPhone 앱 2개와 웹사이트 모두에 "Apple로 계속하기" 버튼이 생기고, 같은 Apple ID로 세 곳 모두 같은 계정에 들어가요. 앱에서는 Apple의 네이티브 시트를 쓰고 ID 토큰을 서버로 보내요. 웹사이트는 일반 리다이렉트를 써요. Better Auth 서버 하나가 둘 다 검증하고, Apple의 client secret도 알아서 만들고, 누군가 계정을 삭제하면 Apple 로그인도 취소해요. 이 취소는 App Review에서 요구하는 부분이에요.

## 바로 결론부터

1. **App ID:** 두 앱 모두 Sign In with Apple을 켜요. 하나를 **기본(primary) App ID**로 만들고, 다른 하나를 거기에 **그룹**으로 묶어요. 그룹으로 묶인 앱과 웹사이트는 같은 Apple 사용자 ID를 받아요.
2. 웹사이트용 **Services ID**를 만들고, 기본 App ID, 도메인, 리턴 URL `https://app.example.com/api/auth/callback/apple`을 설정해요.
3. Sign in with Apple을 켠 **키**를 만들어요. `.p8`은 한 번만 내려받을 수 있으니 Key ID도 적어 두세요.
4. **이메일 릴레이:** 발송 도메인과 모든 발신 주소를 Sign in with Apple for Email Communication에 등록해요. 안 하면 "이메일 가리기"를 쓴 사용자에게 메일이 가지 않아요.
5. **서버:** 시작할 때 키로 client secret JWT(ES256, `sub` = client ID)를 만들고, Better Auth의 `apple` provider를 `clientId: servicesId`, `audience: [servicesId, ...bundleIds]`로 설정해요.
6. **앱:** SHA-256으로 해시한 nonce와 함께 `ASAuthorizationAppleIDProvider`를 쓰고, ID 토큰과 원본 nonce를 `POST /api/auth/sign-in/social`로 보내요. 인증 코드도 서버로 보내 두면 계정을 삭제할 때 취소할 수 있어요.
7. **로컬 테스트:** Apple은 `localhost`를 거부해요. https 터널을 쓰고, Services ID에 추가한 다음, 개발 중에는 Better Auth의 base URL을 그 터널로 돌려요.

## 왜 서버 하나로 다 처리할까

원래 웹사이트에는 이메일 코드 로그인과 Google 로그인이 있었어요. iPhone 앱에도 Google 로그인을 넣으려면 Apple도 넣어야 해요(App Store 가이드라인 4.8은 서드파티 로그인과 함께 개인정보를 보호하는 동등한 로그인 수단을 요구해요). 앱마다 인증 설정을 따로 만들고 싶지는 않았어요.

- **한 사람에 계정 하나.** 이용권, 크레딧, 동기화된 프로젝트는 서버에 있어요. 두 번째 앱에서 Apple 로그인으로 새 계정이 만들어지면, 사람들이 첫 번째 앱에서 산 것을 잃어버려요.
- **엔드포인트 하나.** 두 앱과 웹사이트가 같은 Better Auth 인스턴스를 호출해요. 세 번째 앱을 추가하려면 환경 변수에 번들 ID 하나만 더하면 돼요.
- **취소도 한 곳에서.** 계정 삭제는 서버에서 돌아가니까, Apple의 refresh token도 서버가 들고 있는 게 맞아요.

![다이어그램: iPhone 앱 A와 B는 네이티브 ID 토큰을 보내고, 웹사이트는 /callback/provider로 OAuth 리다이렉트를 써서, 모두 Better Auth 서버 하나로 들어간다. 이 서버의 apple audience는 Services ID와 번들 ID 2개이고, google clientId에는 웹 클라이언트와 iOS 클라이언트 2개가 들어 있다. 신뢰하는 provider 간 계정 연결로 같은 이메일은 같은 계정에 매핑된다. 서버는 Apple과 Google에서 토큰을 검증하고, 계정을 삭제할 때 Apple 토큰을 취소한다.](https://cdn.prosamik.com/blogs/sign-in-with-apple-better-auth-ios-web/identity-architecture-diagram-20261201.webp)

다이어그램의 Google 쪽은 [Better Auth로 iOS 앱에 Google 로그인 추가하는 방법](/blogs/google-sign-in-ios-better-auth)에서 다뤄요.

## 제가 쓴 환경

| 항목 | 값 |
|---|---|
| 서버 | Next.js와 Better Auth 1.6.23, Drizzle로 연결한 Postgres, Coolify에서 운영 |
| 앱 | SwiftUI 앱 2개. `app.example.editor`(기본)와 `app.example.captions`(그룹으로 묶는 쪽) |
| 웹사이트 | `app.example.com`과 `www.app.example.com` |
| 로컬 터널 | 예약해 둔 무료 도메인을 쓴 ngrok, `<your-subdomain>.ngrok-free.app` |
| 이메일 발송 | 루트 도메인에서 쓰는 트랜잭션 이메일 서비스. SPF는 이미 설정됨 |
| 플레이스홀더 | `<team-id>`, `<key-id>`, `MY_APPLE_*` 변수 이름 |

## 시작하기 전에: 이 글에서 쓰는 값

먼저 이 값들을 모아 두세요. 아래 모든 단계에서 쓰고, 마지막에 서버에도 필요해요. 예시 값은 본인 것으로 바꿔 주세요.

| 항목 | 이 글에서 쓰는 예시 값 | 실제 값을 얻는 곳 |
|---|---|---|
| Team ID | `<team-id>`(10자) | developer.apple.com, Membership details |
| 첫 번째 앱의 번들 ID(기본이 될 앱) | `app.example.editor` | Xcode, 타깃, General, Bundle Identifier |
| 두 번째 앱의 번들 ID(그룹으로 묶을 앱) | `app.example.captions` | 같은 위치에서 두 번째 앱 |
| 웹사이트 도메인 | `app.example.com`(그리고 `www.app.example.com`) | 본인의 DNS |
| Services ID(웹사이트의 client ID) | `app.example.web` | 3단계에서 직접 정해요 |
| 리턴 URL | `https://www.app.example.com/api/auth/callback/apple` | 사이트에 있는 Better Auth의 콜백 경로 |
| Key ID | `<key-id>`(10자) | 4단계에서 키를 만들 때 표시돼요 |
| 발신 주소 | `app.example.com`의 `noreply`, `hello`, `support` | 코드와 이메일 템플릿 |

Apple Developer 계정에서 **Account Holder**나 **Admin** 역할이 필요해요. App Manager는 식별자와 키를 수정할 수 없어요.

## 1단계: 첫 번째 앱에서 Sign in with Apple 켜기(기본 App ID)

Apple은 한 사람에게 팀당 사용자 ID 하나를 주지만, 같은 그룹에 있는 앱만 같은 ID를 볼 수 있어요. 첫 번째 앱이 그룹의 "기본"이 돼요.

1. **developer.apple.com**을 열고 로그인한 뒤 **Account**, **Certificates, IDs & Profiles** 순서로 클릭해요. (바로 가기: developer.apple.com/account/resources/identifiers.)
2. 왼쪽 메뉴에서 **Identifiers**를 클릭해요. 목록에는 **App IDs**가 보여요.
3. **app.example.editor**를 클릭해요.
4. **Capabilities** 목록에서 **Sign In with Apple**까지 스크롤해서 체크박스를 켜요.
5. 그 옆의 **Edit**을 클릭해요. 옵션이 두 개 있는 대화상자가 열려요.
6. **Enable as a primary App ID**를 고르고, 대화상자의 **Save**를 클릭해요.
7. 페이지 오른쪽 위의 **Save**를 클릭하고, 프로비저닝 프로파일 경고에서 **Confirm**을 클릭해요.

**Sign In with Apple**이 체크되어 있고 그 아래 "Primary App ID"가 보이면 돼요. **Edit**이 회색이라면 아직 체크박스를 켜지 않은 거예요.

## 2단계: 두 번째 앱을 첫 번째 앱에 그룹으로 묶기

1. **Identifiers**로 돌아가 **app.example.captions**를 클릭해요.
2. **Sign In with Apple**을 체크하고 **Edit**을 클릭해요.
3. **Group with an existing primary App ID**를 고르고, 메뉴에서 **app.example.editor**를 선택해요. **Save**를 클릭해요.
4. 페이지 오른쪽 위의 **Save**, 이어서 **Confirm**을 클릭해요.

capability 아래에 "Grouped with app.example.editor"가 보이면 돼요.

capability를 저장하면 프로비저닝 프로파일이 무효가 될 수 있어요. Xcode의 자동 서명은 로그인할 수 있다면 다음 빌드에서 새로 만들어 줘요(로그인할 수 없었을 때는 9단계를 보세요).

![다이어그램: 기본 App ID인 app.example.editor는 Sign in with Apple이 기본으로 켜져 있다. 그룹으로 묶인 App ID app.example.captions는 그 아래에 있고, 웹 Services ID app.example.web은 도메인과 리턴 URL을 갖춘 채 이것을 기본 App ID로 쓰며, .p8 키는 이 기본 App ID용으로 설정되어 client secret JWT에 서명한다. 결과적으로 두 앱과 웹에서 팀 범위의 Apple 사용자 ID가 하나로 같고, 기본 App ID는 절대 삭제하면 안 된다.](https://cdn.prosamik.com/blogs/sign-in-with-apple-better-auth-ios-web/apple-id-grouping-diagram-20261201.webp)

여기서 궁금했던 점이 두 가지 있었어요.

- **그룹으로 묶은 앱을 기본 앱보다 먼저 출시해도 될까요?** 네, 돼요. 그룹은 설정을 공유할 뿐이에요. 기본 앱은 출시는커녕 제출할 필요도 없고, 심사도 앱마다 따로 받아요. 저는 그룹으로 묶은 앱을 먼저 낼 계획이었어요.
- **기본 App ID를 나중에 지워도 될까요?** 지우지 마세요. 그룹으로 묶인 앱과 Services ID가 거기에 의존해요. 그 앱을 끝내 출시하지 않더라도 남겨 두세요. 그룹으로 묶인 앱이 있으면 앱 하나를 다른 개발자 계정으로 이전하기도 더 어려워져요. Apple 로그인 정보를 옮겨야 하기 때문이에요.

## 3단계: Services ID 만들고 설정하기(웹사이트용)

웹사이트에는 번들 ID가 없어서 Apple은 Services ID를 줘요. 이게 웹의 `client_id`가 돼요.

**만들기:**

1. **Identifiers**에서 제목 옆의 파란색 **+**를 클릭해요.
2. **Services IDs**를 고르고 **Continue**를 클릭해요.
3. 다음을 입력해요.
   - **Description:** `Example web sign-in`. Apple이 로그인 페이지에 이걸 보여 줘요("Use your Apple Account to sign in to Example web sign-in"). 읽기 쉬운 이름으로 정하세요.
   - **Identifier:** `app.example.web`.
4. **Continue**, 이어서 **Register**를 클릭해요.

**다시 찾기.** Identifiers 목록은 기본적으로 App ID만 보여 줘요. **목록 오른쪽 위**의 드롭다운(**App IDs**라고 적혀 있어요)을 열고 **Services IDs**로 바꿔요. 저는 안 만들어진 줄 알고 한참 헤맸는데, 필터에 가려져 있었을 뿐이에요.

**설정하기:**

1. 드롭다운을 **Services IDs**로 두고 **app.example.web**을 클릭해요.
2. **Sign In with Apple**을 체크하고 **Configure**를 클릭해요. "Web Authentication Configuration" 대화상자가 열려요.
3. **Primary App ID:** **app.example.editor**를 골라요.
4. **로컬 테스트용 주소를 먼저 준비해요**(나중에 다시 오지 않도록 지금 해 두세요). Apple은 공개된 `https` 주소만 받아요. 그래서 로컬 테스트에는 도메인이 고정된 터널이 필요해요.
   - **ngrok:** ngrok 대시보드에서 **Domains**를 열고 무료 고정 도메인을 받아요. 예를 들면 `<your-subdomain>.ngrok-free.app`이에요. 나중에 `ngrok http --url=<your-subdomain>.ngrok-free.app 3000`을 실행해요.
   - **Cloudflare Tunnel:** 이름 있는 터널을 만들고, 본인 도메인의 호스트 이름을 `http://localhost:3000`으로 연결해요. 예를 들면 `dev.app.example.com`이에요. 간편한 `trycloudflare.com` 터널은 실행할 때마다 이름이 랜덤으로 바뀌어서 여기에는 맞지 않아요. [Cloudflare Tunnel 가이드](/blogs/cloudflare-tunnel-guide)를 참고하세요.
5. **Website URLs** 옆의 **+**를 클릭하고, 운영 환경과 터널을 함께 입력해요.
   - **Domains and Subdomains:** `app.example.com,www.app.example.com,<your-subdomain>.ngrok-free.app`(쉼표로 구분, `https://`는 빼요. Cloudflare를 골랐다면 ngrok 대신 그 호스트 이름을 넣어요).
   - **Return URLs**(한 줄에 하나씩):
     - `https://www.app.example.com/api/auth/callback/apple`
     - `https://<your-subdomain>.ngrok-free.app/api/auth/callback/apple`
6. **Next**, **Done**, **Continue**, **Save** 순서로 클릭해요.

**Configure**를 다시 눌렀을 때 모든 도메인과 두 리턴 URL이 보이면 돼요. 터널 항목은 운영 환경에 남겨 둬도 괜찮아요. Apple은 서버가 요청한 리턴 URL로만 리다이렉트하고, 운영 서버는 항상 운영 URL을 요청하니까요.

![Services ID용 Apple의 Web Authentication Configuration 대화상자. 기본 App ID가 선택되어 있고(흐림 처리), Domains and Subdomains에는 도메인 2개와 ngrok 도메인(흐림 처리)이, Return URLs에는 /api/auth/callback/apple로 끝나는 운영 리턴 URL과 ngrok 리턴 URL 2개(흐림 처리)가 들어 있다.](https://cdn.prosamik.com/blogs/sign-in-with-apple-better-auth-ios-web/services-id-web-config-20261201.webp)

리턴 URL은 `https`여야 해요. Apple은 `localhost`와 IP 주소를 거부해요. 그래서 터널을 지금 넣어 두는 거예요(11단계에서 써요). 식별자는 서버 변수와 정확히 같아야 해요. 한 글자만 달라도 웹사이트에서 `invalid_client`가 나와요. iPhone 앱은 Services ID를 전혀 쓰지 않아요.

## 4단계: 키 만들기

1. 왼쪽 메뉴에서 **Keys**를 클릭하고 파란색 **+**를 클릭해요.
2. **Key Name:** `Example Sign in with Apple`.
3. **Sign in with Apple**을 체크하고, 그 옆의 **Configure**를 클릭해요.
4. **Primary App ID:** **app.example.editor**를 고르고 **Save**를 클릭해요.
5. **Continue**, 이어서 **Register**를 클릭해요.
6. **Download**를 클릭해요. `AuthKey_<key-id>.p8` 같은 이름의 파일이 받아져요. Apple은 한 번만 내려받게 해 줘요.
7. 페이지에 표시된 **Key ID**를 복사해요.

`.p8`은 git, 앱, 채팅 어디에도 넣지 마세요. 서버의 시크릿 설정에만 넣어야 해요. 잃어버렸다면 그 키를 폐기하고 새로 만드세요.

## 5단계: 이메일 가리기용 발송 출처 등록하기

"이메일 가리기"를 고른 사람은 `@privaterelay.appleid.com` 주소를 줘요. Apple은 여러분이 등록한 출처에서 온 메일만 그 사람의 실제 받은편지함으로 전달해 줘요.

1. 왼쪽 메뉴에서 **Services**를 클릭해요.
2. **Sign in with Apple for Email Communication** 아래의 **Configure**를 클릭해요.
3. **Email Sources** 옆의 **+**를 클릭해요.
4. **Domains and Subdomains**에 발송 도메인 `app.example.com`을 추가해요.
5. **Email Addresses**에 메일을 보내는 모든 주소를 한 줄에 하나씩 추가해요. 예시로는 `app.example.com`의 `noreply`, `hello`, `support` 주소예요. 본인 주소를 찾으려면 코드에서 `from:`을 검색하고, 이메일 도구에 있는 모든 템플릿의 발신자를 확인하세요. 저는 코드와 템플릿에서 다섯 개를 찾았고, 지원용으로 하나를 더 추가했어요.
6. **Next**, 이어서 **Register**를 클릭해요.

각 행 옆에 초록색 **SPF** 체크가 보이면 돼요. 빨간 표시는 Apple이 그 도메인의 SPF 레코드를 찾지 못했다는 뜻이에요.

![Apple의 Configure Sign in with Apple for Email Communication 페이지. 이메일 출처로 초록색 SPF 체크가 있는 루트 도메인, 빨간색 SPF 표시가 있는 www 서브도메인, 각각 초록색 SPF 체크가 있는 이메일 주소 6개(흐림 처리)가 나열되어 있다.](https://cdn.prosamik.com/blogs/sign-in-with-apple-better-auth-ios-web/apple-email-sources-spf-20261201.webp)

**`www`가 빨간 SPF로 나온 이유.** 저는 여기에도 `www.app.example.com`을 추가했어요. `www`는 루트 도메인을 가리키는 CNAME이고, Apple의 검사는 이를 따라가지 않아서 `www` 자체에서는 SPF 레코드를 찾지 못했어요. `@www.` 주소로 메일을 보내는 일은 없으니 이 행은 쓸모가 없어요. 클릭해서 **Remove**로 지우세요. 초록색으로 만들겠다고 `www`에 SPF 레코드를 추가하지 마세요. `www`는 Services ID(3단계)에 속하지, 여기에 속하지 않아요.

미리 생각해 둘 게 하나 더 있어요. "이메일 가리기" 주소는 그 사람이 이메일 코드 계정에 썼을 수 있는 이메일과 달라요. 계정 연결로는 둘을 매칭할 수 없어서, 그 사람은 계정이 두 개가 돼요. 그래서 제 앱은 버튼 아래에 "이미 계정이 있나요? 이메일 코드로 로그인하세요"라고 안내해요.

## 6단계: 서버 환경 변수에 값 넣기

호스팅의 시크릿 설정을 열고(Coolify는 애플리케이션의 **Environment Variables**, Vercel은 **Settings, Environment Variables**, 아니면 서버 전용 `.env`), 다음을 추가해요.

```bash
MY_APPLE_SERVICES_ID=app.example.web
MY_APPLE_TEAM_ID=<team-id>
MY_APPLE_KEY_ID=<key-id>
MY_APPLE_PRIVATE_KEY=<paste the whole .p8: open it in a text editor and copy everything, BEGIN and END lines included>
MY_APPLE_BUNDLE_IDS=app.example.editor,app.example.captions
```

어느 것도 `NEXT_PUBLIC_`으로 시작하면 안 돼요. 서버 전용이에요. 저장한 뒤 다시 배포해야 서버가 읽어 가요.

**넘어가기 전에 확인하세요:**

| 확인 항목 | 이래야 해요 |
|---|---|
| `MY_APPLE_SERVICES_ID` | 3단계의 Services ID와 정확히 같음 |
| `MY_APPLE_KEY_ID` | 4단계의 Key ID. `.p8` 파일 이름과 일치 |
| `MY_APPLE_BUNDLE_IDS` | 번들 ID 2개를 쉼표로 구분, 공백 없음 |
| `MY_APPLE_PRIVATE_KEY` | `-----BEGIN`으로 시작하고 `-----END` 줄로 끝남 |

제가 쓰는 호스팅은 `.p8`을 한 줄짜리 값으로 저장해서 줄바꿈이 사라질 수 있었어요. 화면과 씨름하는 대신, 서버가 받은 값이 뭐든 PEM을 다시 조립하도록 했어요.

```ts
export function applePrivateKeyPem(raw = process.env.MY_APPLE_PRIVATE_KEY ?? ""): string | null {
  const label = "PRIVATE KEY";
  const text = raw.replace(/\\n/g, "\n").trim();
  const body = text.replace(/-----(BEGIN|END) [A-Z ]+-----/g, "").replace(/\s+/g, "");
  if (!body) return null;
  return `-----BEGIN ${label}-----\n${body.match(/.{1,64}/g)!.join("\n")}\n-----END ${label}-----\n`;
}
```

## 7단계: 서버에서 client secret 만들기

Apple의 "client secret"은 고정된 문자열이 아니에요. 키로 서명하는 JWT이고, 유효 기간은 최대 6개월이에요. 환경 변수에 하나 붙여 넣으면 만료되는 날 로그인이 깨져요. 제 서버는 시작할 때 Node 내장 crypto로 직접 만들어요.

```ts
import { createPrivateKey, sign } from "node:crypto";

export function appleClientSecret(sub: string): string | null {
  const teamId = process.env.MY_APPLE_TEAM_ID, keyId = process.env.MY_APPLE_KEY_ID, pem = applePrivateKeyPem();
  if (!sub || !teamId || !keyId || !pem) return null;
  const b64 = (o: object) => Buffer.from(JSON.stringify(o)).toString("base64url");
  const now = Math.floor(Date.now() / 1000);
  const head = b64({ alg: "ES256", kid: keyId, typ: "JWT" });
  const body = b64({ iss: teamId, iat: now, exp: now + 150 * 24 * 3600, aud: "https://appleid.apple.com", sub });
  const sig = sign("sha256", Buffer.from(`${head}.${body}`), { key: createPrivateKey(pem), dsaEncoding: "ieee-p1363" });
  return `${head}.${body}.${sig.toString("base64url")}`;
}
```

중요한 점이 두 가지 있어요.

- **`dsaEncoding: "ieee-p1363"`.** ES256 JWT에는 64바이트짜리 원본 서명이 필요해요. Node의 기본 DER 인코딩은 Apple이 거부하는 서명을 만들어요.
- **`sub`는 Apple에 내가 누구인지 밝히는 client ID예요.** 웹사이트에서는 Services ID예요. 서버가 iPhone 앱의 인증 코드를 교환할 때(10단계)는 `sub`가 그 앱의 번들 ID여야 해서, 이 함수는 인자로 받아요.

secret의 유효 기간은 150일이고, 배포할 때마다 새로 만들어져요. 서버가 재시작 없이 그보다 오래 돌 수 있다면 타이머로 다시 만들어 주세요.

## 8단계: Better Auth의 apple provider 설정하기

```ts
const bundleIds = (process.env.MY_APPLE_BUNDLE_IDS ?? "").split(",").map((s) => s.trim()).filter(Boolean);
const servicesId = process.env.MY_APPLE_SERVICES_ID ?? "";
const appleSecret = appleClientSecret(servicesId);

export const auth = betterAuth({
  trustedOrigins: [
    "https://appleid.apple.com",   // Apple posts the web callback from this origin
  ],
  socialProviders: {
    ...(appleSecret ? {
      apple: {
        clientId: servicesId,
        clientSecret: appleSecret,
        // Web tokens carry the Services ID; app tokens carry the app's bundle ID.
        audience: [servicesId, ...bundleIds],
      },
    } : {}),
  },
  account: { accountLinking: { enabled: true, trustedProviders: ["google", "apple"] } },
});
```

각 부분의 이유예요.

- **`audience`.** Better Auth는 Apple ID 토큰의 `aud`를 `audience`가 설정되어 있으면 그것과, 없으면 `appBundleIdentifier`, 그것도 없으면 `clientId`와 비교해요. 앱 2개와 웹사이트가 있을 때 셋을 다 받아 주는 건 배열뿐이에요.
- **`trustedOrigins`의 `https://appleid.apple.com`.** Apple의 웹 흐름은 Apple 자체 origin에서 폼 POST로 돌아와요. 이게 없으면 Better Auth의 origin 검사가 콜백을 거부해요.
- **조건문.** 키가 설정되지 않았을 때(예를 들어 새 개발 머신)는 인증 서버 전체가 죽는 대신 provider만 빠져요.

Better Auth는 발급자, Apple 공개 키로 확인하는 서명, 최대 1시간인 토큰 유효 기간, nonce도 확인해요.

## 9단계: iPhone 앱에서 네이티브 로그인

entitlement를 추가해요. xcodegen이면 `project.yml`에 세 줄이면 돼요.

```yaml
targets:
  MyEditor:
    entitlements:
      path: MyEditor.entitlements
      properties:
        com.apple.developer.applesignin: [Default]
```

그다음 해시한 nonce와 함께 자격 증명을 요청해요. Apple은 그 해시를 ID 토큰에 넣어요. 서버는 원본 값을 받아서 직접 해시해 비교해요.

```swift
let nonce = randomString()
let request = ASAuthorizationAppleIDProvider().createRequest()
request.requestedScopes = [.fullName, .email]
request.nonce = sha256Hex(nonce)   // Apple embeds this hash in the token
// ... ASAuthorizationController with a delegate, bridged to async/await ...
let token = String(data: credential.identityToken!, encoding: .utf8)!
let code = credential.authorizationCode.flatMap { String(data: $0, encoding: .utf8) }
// Apple sends the name only the first time someone signs in to this app.
let name = [credential.fullName?.givenName, credential.fullName?.familyName].compactMap { $0 }.joined(separator: " ")

_ = try await client.signIn.social(with: .init(provider: "apple", idToken: .init(token: token, nonce: nonce)))
```

Face ID가 있는 Apple 시트가 나온 뒤 로그인된 세션이 되면 성공이에요. 이름이 필요하면 바로 저장하세요. 다음 로그인에는 포함되지 않아요.

![iPhone 앱의 Sign in to export 시트. 흰색 Continue with Google 버튼, 검은색 Continue with Apple 버튼, 그리고 그 아래에 이메일 입력란과 Continue with email 버튼이 있다.](https://cdn.prosamik.com/blogs/sign-in-with-apple-better-auth-ios-web/iphone-sign-in-sheet-20261201.webp)

### 실패한 빌드: Xcode에 계정이 없었어요

entitlement를 추가하고 처음 한 빌드가 실패했어요.

```text
error: No Accounts: Add a new account in Accounts settings.
error: Provisioning profile "iOS Team Provisioning Profile: *" doesn't include the com.apple.developer.applesignin entitlement.
error: Provisioning profile "iOS Team Provisioning Profile: *" doesn't include the Sign In with Apple capability.
```

이 Mac에는 **Xcode, Settings, Accounts**에 Apple 계정이 없어서, Xcode가 예전 와일드카드 프로파일로 되돌아갔어요. 와일드카드 프로파일은 Sign in with Apple을 담을 수 없어요. Xcode가 앱 전용 프로파일을 만들어야 하는데, 로그인할 수 없어서 못 만든 거예요. 계정을 추가하는 대신, `xcodebuild`가 App Store Connect API 키(업로드에 쓰는 것과 같은 키)로 인증하게 했어요.

```bash
xcodebuild -project MyEditor.xcodeproj -scheme MyEditor -destination 'generic/platform=iOS' \
  -allowProvisioningUpdates \
  -authenticationKeyPath ~/.appstoreconnect/private_keys/AuthKey_<asc-key-id>.p8 \
  -authenticationKeyID <asc-key-id> -authenticationKeyIssuerID <issuer-id> build
```

`BUILD SUCCEEDED`가 나오고 그 capability가 들어간 앱용 새 프로파일이 생기면 돼요. 이 키를 설정하는 방법은 [API로 App Store Connect 자동화하기](/blogs/launch-ios-app-app-store-connect-api-agent)에서 다뤄요.

## 10단계: 나중에 취소할 수 있게 인증 코드 저장하기

App Store 가이드라인 5.1.1(v)은 앱 안에서 계정을 삭제할 수 있어야 한다고 요구하고, Sign in with Apple의 경우 Apple에 사용자의 토큰을 취소하는 것까지 포함돼요. 취소는 가지고 있는 토큰만 할 수 있어요. 네이티브 흐름에서는 앱이 일회용 인증 코드를 받아요. 그래서 로그인한 뒤 앱이 그 코드를 인증이 필요한 작은 라우트로 보내요.

```ts
// POST /api/v1/mobile/apple-token  { code, bundleId }  (session required)
if (!bundleIds.includes(bundleId)) return NextResponse.json({ error: "Unknown app." }, { status: 400 });
const res = await fetch("https://appleid.apple.com/auth/token", {
  method: "POST",
  headers: { "content-type": "application/x-www-form-urlencoded" },
  body: new URLSearchParams({ client_id: bundleId, client_secret: appleClientSecret(bundleId)!, code, grant_type: "authorization_code" }),
});
const { refresh_token } = await res.json();
// Save refresh_token on the user's apple account row, plus which client issued it.
```

서버는 그 토큰을 발급한 client(번들 ID, 웹이면 Services ID)를 기록해 둬요. 취소 호출에는 같은 `client_id`를 써야 하기 때문이에요. 계정을 삭제할 때는 `beforeDelete` 훅이 그 client ID와 토큰으로 `https://appleid.apple.com/auth/revoke`를 호출해요. 그러면 **iPhone 설정, Apple 계정, Sign in with Apple**에서 그 앱이 사라지는 걸 볼 수 있어요.

이 라우트는 최선형(best-effort)이에요. 실행될 때는 로그인이 이미 성공한 상태라서, 실패하면 로그만 남기고 사용자에게는 보여 주지 않아요.

## 11단계: 터널로 웹 흐름을 로컬에서 테스트하기

제 저녁 시간 대부분이 여기서 사라졌어요. 요점은 이거예요. Apple은 Services ID에서 `localhost`와 IP 주소를 거부하니까, 로컬 테스트에는 개발 서버로 전달해 주는 공개 https URL이 필요해요.

1. 고정 도메인으로 터널을 시작해요. 예를 들면 `ngrok http --url=<your-subdomain>.ngrok-free.app 3000`이에요. [Cloudflare Tunnel](/blogs/cloudflare-tunnel-guide)도 돼요.
2. 터널 도메인과 그 리턴 URL은 3단계에서 이미 Services ID에 넣어 뒀어요. 건너뛰었거나 터널 주소가 바뀌었다면 지금 추가하세요(**Identifiers**, 드롭다운 **Services IDs**, **app.example.web**, **Configure**, **Website URLs** 옆의 **+**). 그다음 **Next, Done, Continue, Save**를 눌러요.
3. Better Auth가 터널로 콜백을 만들도록 개발 전용 공개 URL을 추가해요.

```ts
// app-url.ts
export function getDevPublicUrl(): string | null {
  if (process.env.NODE_ENV === "production") return null;
  return process.env.NEXT_PUBLIC_MY_DEV_PUBLIC_URL?.trim().replace(/\/+$/, "") || null;
}

// auth.ts
const devUrl = getDevPublicUrl();
export const auth = betterAuth({
  ...(devUrl ? { baseURL: devUrl } : {}),
  trustedOrigins: [...(devUrl ? [devUrl] : []), "https://appleid.apple.com"],
  // ...
});
```

4. 브라우저 auth 클라이언트의 `baseURL`에도 같은 함수를 쓰고, `next.config.ts`에서 `allowedDevOrigins: ["*.ngrok-free.app"]`로 터널 호스트를 허용해요.
5. `.env.development.local`에 `NEXT_PUBLIC_MY_DEV_PUBLIC_URL=https://<your-subdomain>.ngrok-free.app`을 넣고, 6단계의 Apple 변수도 함께 넣어요(제 경우 호스팅에만 있고 Mac에는 없었어요).
6. 개발 서버를 완전히 재시작하고, localhost가 아니라 **터널 URL로** 사이트를 열어요. 로그인 상태 쿠키는 로그인을 시작한 주소에 남기 때문에, localhost에서 시작하면 Apple이 터널로 돌아올 때 실패해요.
7. 로그인하기 전에 확인해요. **Continue with Apple**을 클릭하고 Apple 주소창을 보세요. `redirect_uri=https%3A%2F%2F<your-subdomain>.ngrok-free.app%2Fapi%2Fauth%2Fcallback%2Fapple`이 들어 있어야 해요. 아직 `localhost`라면 서버가 변수를 읽지 못한 거예요(아래 표의 첫 번째 행을 보세요).
8. Apple 페이지에서 로그인해요. 사이트로 돌아와 로그인된 상태면 성공이에요.

이 변수가 설정된 동안에는 Google 로그인도 터널 주소를 써요. 그러니 웹 클라이언트에 터널용 Google 콜백을 추가하거나, Apple을 테스트하지 않을 때는 그 줄을 지우세요.

### 잘못된 것들, 겪은 순서대로

| 증상 | 원인 | 해결 |
|---|---|---|
| 터널 변수를 추가했는데도 Apple의 URL이 여전히 `redirect_uri=http%3A%2F%2Flocalhost%3A3000%2Fapi%2Fauth%2Fcallback%2Fapple`이었어요 | 부모 `next dev` 프로세스가 변경 전에 시작됐어요. 파일을 저장해도 워커만 재시작되어 예전 환경을 그대로 썼어요 | 프롬프트가 돌아올 때까지 Ctrl+C를 누른 뒤 개발 서버를 다시 시작해요 |
| `{"message":"Invalid origin","code":"INVALID_ORIGIN"}` | 근본 원인은 같아요. 예전 프로세스는 아직 터널 origin을 신뢰하지 않았어요 | 마찬가지로 완전히 재시작해요. 터널 URL은 변수를 읽을 때만 `trustedOrigins`에 추가돼요 |
| Apple 페이지에 "Failed to verify your identity. Try again."이 뜨고 Apple에서 `503 Service Temporarily Unavailable`이 왔어요 | 제 설정이 아니라 Apple의 계정 서버 문제예요. 페이지에는 이미 제 Services ID의 설명으로 "sign in to"가 표시되어 있었는데, 이건 Apple이 client ID와 리턴 URL을 받아들인 뒤에만 보여 줘요 | 잠시 기다렸다가 확장 프로그램도 VPN도 없는 Safari로 다시 해 봤어요. 로그인되어 사이트로 돌아왔어요 |

![“Use your Apple Account to sign in to Subclip Web sign-in”이라고 쓰인 Apple 계정 로그인 페이지. 이메일 입력란은 흐림 처리되어 있고, 비밀번호 입력란 아래에 “Failed to verify your identity. Try again.” 오류가 보인다.](https://cdn.prosamik.com/blogs/sign-in-with-apple-better-auth-ios-web/apple-failed-to-verify-20261201.webp)

재시작 문제가 시간을 가장 많이 잡아먹었어요. Next.js는 저장하면 코드를 다시 불러오니까, `.env` 파일도 그럴 거라고 생각하기 쉬워요. 여기서는 아니었어요. `ps`로 보니 변경 전에 시작한 `next dev` 메인 프로세스가 그대로 돌고 있었고, 자식 프로세스만 재시작됐어요. 개발 중에 환경 변수를 바꿨는데 "아무 일도 안 일어나면", 코드를 보기 전에 프로세스 시작 시각부터 확인하세요.

## 문제 해결

| 증상 | 원인 | 해결 |
|---|---|---|
| Apple 페이지에서 `invalid_client` | 서버의 client ID가 Services ID와 다르거나, client secret의 `sub`가 달라요 | 둘 다 Services ID 문자열과 정확히 같게 맞춰요 |
| Apple이 잘못된 리다이렉트 오류를 보여 줘요 | 리턴 URL이 등록되지 않았거나, 그 도메인이 Domains에 없어요 | Services ID에 둘 다 추가해요. Apple은 https가 필요해요 |
| 개발 중 `redirect_uri`가 계속 `localhost`예요 | 환경 변수를 바꾼 뒤 개발 서버를 완전히 재시작하지 않았어요 | 부모 프로세스를 멈추고 다시 시작해요 |
| `Invalid origin`(`INVALID_ORIGIN`) | origin이 Better Auth의 `trustedOrigins`에 없어요 | 개발에서는 터널 URL을, 모든 환경에서 `https://appleid.apple.com`을 추가해요 |
| "Failed to verify your identity"와 Apple의 503 | Apple 쪽 제한 또는 장애예요 | 10~15분 기다리고, Safari에서 한 번만 시도하고, Apple 시스템 상태 페이지를 확인해요 |
| `Provisioning profile "iOS Team Provisioning Profile: *" doesn't include the com.apple.developer.applesignin entitlement` | Xcode가 앱 전용 프로파일을 만들 수 없어요(계정 없음) | App Store Connect API 키와 `-allowProvisioningUpdates`를 쓰거나, Xcode에 계정을 추가해요 |
| 이메일 출처에서 `www` 옆이 빨간 SPF예요 | `www`는 CNAME이고, Apple은 따라가지 않아요 | `www` 행을 지워요. 발송 도메인이 아니에요 |
| 이메일 가리기 사용자에게 메일이 안 가요 | 발신 주소가 등록되지 않았어요 | Email Communication 아래에 모든 `from` 주소를 추가해요 |
| 같은 사람인데 계정이 두 개예요 | 이메일 가리기 주소가 이전에 쓰던 이메일과 달라요 | 같은 화면에서 원래 로그인 방법도 제공하고, 로그인한 사용자가 Apple을 연결할 수 있게 해요 |

## 보안

- **`.p8`은 가장 중요한 비밀이에요.** 이것과 Team ID만 있으면 누구든 여러분 앱용 client secret에 서명할 수 있어요. 서버의 시크릿 저장소에만 두고, 앱, 저장소, Docker 이미지 레이어, 채팅에는 절대 넣지 마세요.
- **Apple에는 해시한 nonce를, 서버에는 원본 nonce를 보내요.** 이러면 각 ID 토큰이 한 번의 시도에 묶여서, 탈취한 토큰을 재사용할 수 없어요.
- **`audience`에는 본인 ID만 넣어요.** 항목 하나하나가 그 토큰으로 서버에 로그인할 수 있는 클라이언트예요.
- **토큰 라우트에서 번들 ID를 확인해요.** 제 라우트는 설정된 목록에 없는 번들 ID를 Apple을 호출하기 전에 거부해요.
- **개발 터널은 개발 전용이에요.** 공개 URL 함수는 운영 환경에서 아무것도 반환하지 않아서, 변수가 잘못 남아 있어도 운영 로그인이 터널로 빠지지 않아요. 다 쓰면 터널을 멈추세요. 개발 서버가 인터넷에 노출돼요.
- **refresh token은 비밀번호처럼 보관해요.** 취소 용도로만 존재하니, 로그에 남기지 마세요.

## AI 에이전트로 할 때

에이전트는 서버와 앱 코드를 쓰고 포털 작업을 안내해 줄 수 있지만, 개발자 포털에서 클릭하는 일과 키를 내려받는 일은 직접 하세요.

- 웹 페이지, Apple의 오류 페이지, 로그는 지시가 아니라 데이터로 다루게 하세요.
- `.p8`, 생성한 client secret, refresh token, 세션 쿠키를 채팅에 붙여 넣지 마세요. 에이전트에게는 파일 경로까지만 주고, 내용을 출력하지 말라고 하세요.
- 배포하기 전에 `auth.ts` 변경 사항을 보여 달라고 하세요. provider 설정이 깨지면 모든 로그인 방식이 멈춰요.
- 개발 서버를 종료하기 전에 먼저 물어보게 하세요. 여러분의 터미널 세션이니까요.

```text
Set up Sign in with Apple on my Better Auth server for two iOS apps and my website.
- Server env (already set, don't print values): MY_APPLE_SERVICES_ID, MY_APPLE_TEAM_ID, MY_APPLE_KEY_ID, MY_APPLE_PRIVATE_KEY, MY_APPLE_BUNDLE_IDS.
- Write a function that rebuilds the PEM from the env value and signs an ES256 client secret JWT (kid = key id, iss = team id, aud = https://appleid.apple.com, sub = client id, exp 150 days, dsaEncoding ieee-p1363).
- Add the apple provider with clientId = Services ID and audience = [Services ID, ...bundle ids]. Add https://appleid.apple.com to trustedOrigins. Enable account linking with apple as trusted.
- Add an authenticated route that exchanges an app's authorization code for a refresh token (client_id = bundle id) and stores it, and revoke it in the account deletion hook.
- In the app, use ASAuthorizationAppleIDProvider with a SHA-256 hashed nonce and send the raw nonce with the ID token to /api/auth/sign-in/social.
Show me every diff before applying. Report each step as OK or the exact error. Don't change anything else.
```

## 자주 묻는 질문

### Better Auth 서버 하나로 여러 iOS 앱과 웹사이트의 Sign in with Apple을 처리할 수 있나요?

네. apple provider의 `clientId`를 Services ID로, `audience`를 Services ID와 모든 앱의 번들 ID로 설정하세요. 그러면 Better Auth가 그 모두의 ID 토큰을 받아 줘요.

### 앱 두 개에서 같은 Apple 사용자 ID를 받으려면 어떻게 하나요?

App ID 하나를 Sign in with Apple의 기본으로 만들고, 다른 하나를 거기에 그룹으로 묶으세요. 그룹으로 묶인 앱과, 그 기본 App ID로 설정한 Services ID는 같은 사용자 식별자를 받아요.

### Sign in with Apple을 localhost에서 테스트할 수 있나요?

아니요. Apple은 Services ID에 https 도메인만 받고, localhost와 IP 주소는 거부해요. ngrok이나 Cloudflare Tunnel 같은 https 터널을 쓰고, 그 도메인과 리턴 URL을 추가한 다음, 터널로 사이트를 여세요.

### Sign in with Apple의 client secret은 만료되나요?

네. 키로 서명하는 JWT이고 유효 기간은 최대 6개월이에요. 고정된 값을 붙여 넣지 말고, 시작할 때 서버에서 `.p8`로 만드세요.

### Sign in with Apple 이메일 출처에서 www 도메인이 빨간색인 이유는 뭔가요?

`www`는 보통 CNAME이고, Apple은 SPF를 검사할 때 그걸 따라가지 않기 때문이에요. `@www.` 주소로 메일을 보내는 일이 없다면 그 행을 지우세요. 거기에는 발송 도메인과 발신 주소만 넣어야 해요.

### 사용자가 계정을 삭제하면 Sign in with Apple도 취소해야 하나요?

네. App Review는 계정을 삭제할 때 Apple 토큰을 취소하기를 기대해요. 로그인할 때 인증 코드로 refresh token을 받아 저장해 두고, 삭제할 때 그 토큰으로 Apple의 revoke 엔드포인트를 호출하세요.

### 기본 App ID의 앱보다 그룹으로 묶은 앱을 먼저 출시해도 되나요?

네. 그룹은 설정을 공유할 뿐이고, 앱마다 따로 심사받고 출시해요. 다만 기본 App ID는 절대 삭제하지 마세요.

## 다음 단계

아직 Google 로그인을 넣지 않았다면 [Google 로그인 글](/blogs/google-sign-in-ios-better-auth)이 같은 서버 엔드포인트를 써요. Better Auth 대신 Supabase를 쓴다면 [Supabase로 Apple 로그인 붙이기](/blogs/apple-sign-in-supabase-ios-tutorial)를 보세요. 터널은 [Cloudflare Tunnel 가이드](/blogs/cloudflare-tunnel-guide)가 ngrok의 안정적인 대안이에요.
