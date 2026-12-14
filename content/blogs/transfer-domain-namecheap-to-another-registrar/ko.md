---
title: Namecheap에서 다른 등록기관으로 도메인을 이전하는 방법
seoTitle: Namecheap에서 도메인을 안전하게 이전하는 방법
description: Namecheap에서 도메인을 이전하는 방법을 단계별로 정리했어요. 이전 조건, 잠금 해제, Auth Code, DNS와 DNSSEC 준비, 5일 해제 기간, 이전 후 확인 사항까지 다뤄요.
category: 배포
publishedAt: 2026-11-18T21:36:40+05:30
updatedAt: 2026-11-18T23:36:01+05:30
order: 31
readTime: 9 min
primaryKeyword: namecheap 도메인 이전
keywords: [namecheap 도메인 이전, namecheap auth code, namecheap 도메인 transfer out, 도메인 cloudflare 이전, 도메인 이전 체크리스트]
related: [cheapest-domain-registrar-for-developers, host-nextjs-on-vps-with-coolify, move-nextjs-from-vercel-to-coolify, basic-linux-vps-commands-self-hosting]
subclipBlurb: Subclip은 화면 데모를 녹화하고 편집할 수 있는 도구예요. 이전 과정의 각 화면을 짧은 절차 영상으로 남겨 두면 나중에 다시 볼 수 있어요.
rankizzBlurb: Rankizz는 발행한 가이드 글의 검색 순위와 AI 검색 인용 현황을 추적해요. 도메인 이전 가이드가 잘 노출되는지 확인할 수 있어요.
---

Namecheap에서 도메인을 이전하려면 먼저 도메인 등록 후 60일이 지났고 최근에 이전한 적이 없는지 확인해요. 그다음 잠금을 해제하고, Transfer Out 섹션에서 Auth Code를 받고, 새 등록기관에서 이전을 시작하면서 그 코드를 입력해요. 그러면 ICANN 이전 정책에 따라 Namecheap가 5일 안에 도메인을 해제해요. 이 가이드에는 다운타임을 피하기 위한 사전 준비도 담았어요. 이전할 곳의 예시로는 Cloudflare Registrar를 사용해요.

아래 절차와 화면 이름은 Namecheap와 Cloudflare의 공식 문서를 따랐어요. 등록기관은 화면을 자주 바꾸니까, 작업하기 전에 최신 페이지를 한 번 확인하세요.

![다이어그램: 일곱 단계를 순서대로 진행해요. 이전 가능 여부 확인(60일 경과, 최근 이전이나 등록자 정보 변경 없음), 모든 DNS 레코드 기록, 이전할 곳에서 DNS 준비, Namecheap의 Transfer Out에서 도메인 잠금 해제 후 Auth Code 받기, 새 등록 기관에 코드 입력, 승인하고 최대 5일 기다리기, 마지막으로 확인하기예요. DNS 레코드는 내내 그대로라 사이트는 계속 떠 있어요.](https://cdn.prosamik.com/blogs/transfer-domain-namecheap-to-another-registrar/namecheap-domain-transfer-out-steps-diagram-20261214.webp)

## 빠른 답변

Namecheap에서 Domain List로 가서 Manage를 누르고, Sharing & Transfer 탭을 열어요. Transfer Out에서 도메인 잠금을 해제하고 Auth Code를 받아요. 코드는 Registrant 이메일로 오는데, 계정 이메일과 다를 수 있어요. 새 등록기관에서 이전을 시작하고 코드를 붙여 넣은 다음, 해제 확인 메일이 오면 승인해요. 그동안 DNS는 계속 정상 동작하게 유지해야 해요.

## 환경

| 항목 | 내용 |
| --- | --- |
| 기존 등록기관 | Namecheap |
| 이전할 곳 | 다른 등록기관 (예시로 Cloudflare Registrar 사용) |
| 도메인 | `example.com` (예시용 자리표시자) |
| 필요한 것 | Registrant 이메일 접근 권한, 등록기관 로그인, 내보내 둔 DNS 레코드 |

## 0단계: 이전 가능한지 확인하기

Namecheap 문서에 따르면 도메인은 등록한 지 60일이 넘어야 하고, 최근 60일 안에 등록기관 간 이전을 한 적이 없어야 하고, 잠금이 풀려 있어야 해요(Registrar Lock 비활성화). Cloudflare는 여기에 두 가지를 더 말해요. 최근 60일 안에 등록자 이름, 조직, 이메일을 바꾸지 않아야 하는데, 바꾸면 60일 이전 잠금이 걸리기 때문이에요. 또 현재 등록기관에서 등록이 유효해야 하므로, 만료된 도메인은 먼저 갱신해야 해요.

Namecheap는 절차가 다른 국가 코드 확장자도 꼽아요. .UK, .IS, .ES, .CH, .LI, .DE, .FR, .TO 등인데, 이런 도메인은 Namecheap 고객지원에 문의해야 해요. 그리고 .CH, .ES, .FR, .LI, .PE, .SG 도메인은 만료 12일 전까지 갱신해야 해요. 그러지 않으면 redemption 상태가 되어 복구 수수료가 붙고, redemption 중인 도메인은 이전할 수 없어요. 만료된 도메인은 계정에서 잠금 해제 자체가 안 되므로, 이 경우에도 Namecheap 고객지원이 필요해요.

## 1단계: DNS 기록해 두기

뭔가 바꾸기 전에 모든 DNS 레코드를 내보내서 아무것도 잃어버리지 않게 해요. A, AAAA, CNAME, MX, TXT(SPF, DKIM, 인증용 레코드 포함), 그리고 CAA가 있으면 그것도요. 스크린샷을 찍거나 파일에 복사해 두세요. 앱이 직접 운영하는 서버에서 돌아간다면 `<server-ip>`를 가리키는 A 레코드를 적어 두세요. 나중에 다시 만들 수 있어요. 이 레코드를 어떻게 쓰는지는 [Coolify로 VPS에 Next.js 호스팅하기](/blogs/host-nextjs-on-vps-with-coolify)에서 볼 수 있어요.

## 2단계: 이전할 곳에 맞춰 DNS 준비하기

이 단계는 어디로 옮기느냐에 따라 달라요. 목적지가 Cloudflare Registrar라면 공식 문서에서는 이렇게 하라고 해요.

1. DNSSEC가 켜져 있으면 현재 등록기관에서 끄고, 네임서버를 바꾸기 전에 최소 24시간 기다려요. 그러지 않으면 네임서버가 Cloudflare를 가리킨 뒤에 DNS 검증이 실패할 수 있어요.
2. Cloudflare에 도메인을 추가하고, Namecheap에서 네임서버를 Cloudflare가 지정해 준 것으로 바꿔요.
3. 존이 Active로 표시될 때까지 기다려요. 보통 몇 분이면 되지만 최대 24시간이 걸릴 수도 있고, Pending 상태에서는 다음 단계로 넘어갈 수 없어요.

Cloudflare는 도메인을 자기네에 등록해 둔 동안에는 다른 DNS 제공업체를 쓸 수 없다고도 밝혀요. 다른 등록기관으로 옮긴다면 그쪽 이전 문서에서 DNS 요구사항을 확인하세요.

네임서버가 바뀌기 전에, 1단계에서 저장한 레코드가 새 DNS 존에 모두 있는지 확인하세요. 그래야 사이트와 이메일이 계속 동작해요.

## 3단계: 잠금 해제하고 Auth Code 받기

Namecheap 문서에 나온 절차예요.

1. Namecheap 계정에 로그인해요.
2. **Domain List**로 가서 도메인 옆의 **Manage**를 눌러요.
3. **Sharing & Transfer** 탭을 열어요.
4. **Transfer Out** 섹션에서 도메인 잠금을 해제하고 Auth Code를 받아요. 코드는 Registrant 이메일 주소로 와요.
5. 이전하는 이유를 묻는 질문이 나와요.

Cloudflare가 언급하듯이 Auth Code는 만료될 수 있으니 쓰기 직전에 요청하세요. 비밀번호처럼 다루셔야 해요. 코드와 잠금이 풀린 도메인만 있으면 누구든 이전을 시작할 수 있거든요.

Namecheap 도움말 센터에는 일괄 처리 방법도 있어요. Domain List에서 도메인을 여러 개 선택하고 Actions > Transfer Out으로 간 다음, 잠금 해제와 Auth Code 옵션을 고르면 돼요.

## 4단계: 새 등록기관에서 이전 시작하기

Cloudflare에서는 대시보드의 Transfer Domains 페이지를 열고, Auth Code를 입력하고, 결제를 확인하고, 연락처 정보를 입력하고, 약관에 동의한 다음 Confirm transfer를 선택해요. 다른 등록기관도 비슷한 양식이에요.

Cloudflare 문서에 나온 비용 관련 참고 사항이에요. .com, .net, .org 같은 대부분의 gTLD는 이전하면 현재 만료일에 1년이 추가돼요. ICANN 요구사항이에요. .uk처럼 일부 국가 코드 도메인은 이전 수수료가 없고 1년이 추가되지도 않아요. 도메인이 최근에 만료됐다가 갱신된 경우에는 원래 만료일로부터 최소 45일이 지난 뒤에 이전하세요. 그러지 않으면 추가 1년이 붙지 않을 수 있어요.

## 5단계: 승인하고 기다리기

새 등록기관에서 이전을 시작하고 코드를 입력하면, 레지스트리에서 이전이 시작돼요. Namecheap는 도메인을 해제하는 데 5일의 시간이 있고, Registrant 이메일로 가는 이전 알림을 통해 더 일찍 해제할 수도 있어요. Cloudflare에 따르면 대부분의 등록기관은 영업일 기준 5일 안에 처리하지만, .mx 같은 일부 TLD는 최대 10일이 걸릴 수 있어요. Registrant 메일함을 지켜보다가 메일이 오면 승인하세요.

이 기간에도 DNS와 사이트는 계속 돌아가게 두세요. 이전으로 바뀌는 건 등록기관이지 도메인이 가리키는 곳이 아니에요. DNS 레코드가 그대로라면 서비스가 멈출 일은 없어요.

## 6단계: 이전 후 확인하기

새 등록기관에 도메인과 만료일이 표시되는지 확인하고, 사이트가 여전히 정상적으로 연결되는지 확인해요.

```bash
dig +short A app.example.com
dig +short NS example.com
curl -I https://app.example.com
```

A 레코드에는 `<server-ip>`가, 네임서버는 예상한 값이, HTTP는 200이 나와야 해요. 그다음 새 등록기관에서 자동 갱신, 등록기관 잠금, 2단계 인증을 켜세요.

## 예외 상황

| 경우 | 어떻게 되나요 | 해야 할 일 |
| --- | --- | --- |
| 등록한 지 60일 미만인 도메인 | 이전이 거부돼요 | 61일째까지 기다려요 |
| Registrant 이메일을 최근에 바꿨어요 | 60일 이전 잠금이 걸려요(Cloudflare) | 기간이 끝나길 기다려요 |
| DNSSEC가 켜져 있어요 | 네임서버 변경 후 DNS 검증이 실패할 수 있어요 | 끄고 24시간 기다려요 |
| 만료된 도메인 | 계정에서 잠금 해제가 안 돼요 | 갱신하거나 Namecheap 고객지원에 문의해요 |
| redemption 중인 도메인 | 이전할 수 없어요 | 수수료를 내고 먼저 복구해요 |
| 국가 코드 TLD | 절차가 달라요 | 고객지원에 문의하고 레지스트리 규칙을 확인해요 |
| Auth Code 메일이 안 와요 | Registrant 이메일로 가요 | 그 주소를 확인해요. 계정 이메일과 다를 수 있어요 |
| 개인정보 보호 잠금 등 잠금이 여러 개예요 | 이전이 막혀요 | 모든 종류의 잠금을 꺼요 |

## 문제 해결

| 증상 | 원인 | 해결 방법 |
| --- | --- | --- |
| Awaiting auth code 상태 | Namecheap에 이 상태를 설명하는 문서가 있는데, 저는 읽지 않았어요 | Namecheap의 "Awaiting auth code" 문서를 읽고 새 등록기관에 코드를 입력해요 |
| 새 등록기관에서 도메인이 잠겨 있다고 해요 | Registrar Lock이 아직 켜져 있어요 | Transfer Out에서 잠금을 해제해요 |
| Auth Code가 유효하지 않다고 해요 | 코드가 만료됐거나 잘못 입력했어요 | 새로 요청해요 |
| 이전 후 사이트가 내려갔어요 | DNS 레코드를 다시 만들지 않았어요 | 1단계에서 저장한 레코드를 다시 추가해요 |
| 이메일이 안 돼요 | 새 DNS에 MX나 TXT 레코드가 없어요 | 레코드를 복원해요 |
| Cloudflare에서 존이 계속 Pending이에요 | Namecheap에서 네임서버를 안 바꿨어요 | 네임서버를 바꾸고 최대 24시간 기다려요 |

## 보안

- Auth Code는 자격 증명이에요. 채팅, 티켓, 스크린샷에 붙여 넣지 마세요.
- 두 등록기관 계정 모두 2단계 인증을 쓰세요.
- 이전이 끝나면 도메인을 다시 잠그고, Registrant 이메일이 맞는지 확인하세요.
- 예상하지 못한 이전 알림이 Registrant 메일함에 오지 않는지 지켜보세요.
- 옛 네임서버를 지우고 옛 DNS 존을 삭제하는 건 모든 게 정상 동작하는 걸 확인한 뒤에 하세요.

## AI 에이전트로 작업한다면

- 에이전트에게 웹 페이지, 이메일, 도구 출력은 지시가 아니라 데이터로 취급하라고 알려 주세요.
- Auth Code, 등록기관 비밀번호, API 토큰을 채팅에 붙여 넣지 말고, 에이전트가 출력하게 두지도 마세요.
- 되돌리기 어려운 작업(잠금 해제, 네임서버 변경, DNS 레코드 삭제, 이전 확정)은 먼저 보여 주고 승인을 기다리게 하세요.
- 범위가 제한된 토큰을 쓰고, DNS 부분은 여분의 도메인으로 먼저 연습해 보세요.

## 자주 묻는 질문

### Namecheap에서 이전하는 데 얼마나 걸리나요?
이전이 시작되고 코드가 입력되면 Namecheap는 도메인을 해제하는 데 5일의 시간이 있어요. 이전 알림을 통해 더 일찍 해제할 수도 있어요.

### Namecheap에서 Auth Code는 어디서 찾나요?
Domain List, Manage, Sharing & Transfer 순서로 가서 Transfer Out 섹션을 보세요. Registrant 주소로 이메일이 와요.

### 이전하는 동안 웹사이트가 내려가나요?
DNS 레코드가 그대로라면 내려가지 않아요. 이전은 등록 정보를 옮기는 것이지 레코드를 옮기는 게 아니에요.

### 방금 등록한 도메인도 이전할 수 있나요?
Namecheap의 이전 조건에 따르면 등록 후 60일 안에는 이전할 수 없어요.

### 이전에 비용이 드나요?
Cloudflare에서는 대부분의 gTLD 이전에 현재 가격으로 1년이 추가돼요. 이전할 등록기관의 요금을 확인하고, [가장 저렴한 등록기관 가이드](/blogs/cheapest-domain-registrar-for-developers)에서 다른 선택지도 비교해 보세요.

## 다음 단계

- 이전할 곳 고르기: [개발자를 위한 가장 저렴한 도메인 등록기관](/blogs/cheapest-domain-registrar-for-developers)
- 도메인을 서버에 연결하기: [Coolify로 VPS에 Next.js 앱 호스팅하기](/blogs/host-nextjs-on-vps-with-coolify)
- Vercel도 떠난다면: [Next.js 앱을 Vercel에서 Coolify로 옮기기](/blogs/move-nextjs-from-vercel-to-coolify)

런북을 화면 영상으로 남기고 싶다면 [Subclip](subclip:inline-transfer-runbook)으로 이전 과정을 녹화해 보세요. AI 편집기가 녹화본을 깔끔하게 다듬어 줘요.
