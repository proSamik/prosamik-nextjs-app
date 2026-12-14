---
title: 개발자를 위한 가장 저렴한 도메인 등록 업체: Spaceship, Cloudflare, Porkbun, Namecheap
seoTitle: 가장 싼 도메인 등록 업체: Spaceship vs Cloudflare
description: 개발자 기준으로 매긴 도메인 등록 업체 순위예요. Spaceship, Cloudflare, Porkbun, Namecheap을 갱신 비용, WHOIS 개인정보 보호, DNS, 도메인 이전 규칙으로 비교해요.
category: 배포
publishedAt: 2026-11-18T20:56:02+05:30
updatedAt: 2026-11-18T23:36:01+05:30
order: 30
readTime: 12 min
primaryKeyword: 도메인 등록 업체 추천
keywords: [저렴한 도메인 등록 업체, spaceship 도메인, 도메인 이전, 개발자 도메인 등록, cloudflare 도메인 등록, porkbun namecheap 비교, 도메인 갱신 비용]
related: [transfer-domain-namecheap-to-another-registrar, host-nextjs-on-vps-with-coolify, hostinger-vs-hetzner-vps-self-hosting, move-nextjs-from-vercel-to-coolify]
subclipBlurb: Subclip은 화면 데모를 녹화하고 편집할 수 있어서, 등록 업체의 결제 화면과 DNS 설정 화면을 짧은 따라 하기 영상으로 남길 수 있어요.
rankizzBlurb: Rankizz는 비교 글이 검색에서 몇 위인지, AI 검색에 얼마나 인용되는지 추적해 줘요. 가격이 자주 바뀌는 도메인 업체 비교 글에 잘 맞아요.
---

가장 저렴한 도메인 등록 업체는 첫해 가격이 싼 곳이 아니라, 몇 년간 낸 총비용이 가장 적은 곳이에요. 등록, 갱신, 이전, WHOIS 개인정보 보호, DNS는 가격이 각각 따로 붙을 수 있고, 첫해 할인가가 낮을수록 갱신가가 더 높은 경우가 많아요. 이 글에서는 비교하는 방법과 Spaceship, Cloudflare, Porkbun, Namecheap에 대한 제 개인 순위, 그리고 각 업체의 도메인 이전 방식을 정리했어요.

현재 가격은 적지 않았어요. 가격은 확장자마다 다르고 자주 바뀌거든요. 2026년 11월 기준으로, 원하는 TLD의 정확한 가격은 각 업체의 가격 페이지에서 확인하세요. 제가 확인한 건 각 업체가 가격을 어떤 구조로 매기는지예요.

![다이어그램: 먼저 내 TLD의 갱신 가격을 비교하고, 첫해 가격과 갱신 비용, WHOIS 프라이버시를 도메인을 보유할 기간만큼 더해요. 그다음 DNS가 Cloudflare에 있고 원가로 사고 싶다면 Cloudflare, 무료 프라이버시와 무료 DNS, 이전 시 1년 갱신을 원하면 Porkbun, 이미 도메인이 있다면 Namecheap을 골라요. 어느 쪽이든 네임서버는 Cloudflare로 지정해요.](https://cdn.prosamik.com/blogs/cheapest-domain-registrar-for-developers/domain-registrar-choice-diagram-20261214.webp)

## 바로 결론부터

개발자로서 제 순위는 1위 Spaceship, 2위 Cloudflare, 3위 Porkbun, 4위 Namecheap이에요. 어디까지나 제 개인 순위이고, 가격 벤치마크는 아니에요. Cloudflare가 높은 건 DNS, 네임서버, R2가 좋아서지, 등록이 항상 가장 싸서가 아니에요. 순위보다 중요한 규칙이 하나 있어요. 등록 업체와 DNS 호스트는 달라도 되니까, 어디서 사든 네임서버만 Cloudflare로 돌리면 돼요.

가격 규칙은 이래요. Cloudflare Registrar, Porkbun, Namecheap에서 내가 원하는 확장자의 갱신 가격을 비교하세요. Cloudflare는 마진 없이 원가로 판매한다고 해요. Porkbun은 가격에 ICANN 수수료가 포함돼 있고 WHOIS 개인정보 보호도 무료라고 해요. 개인정보 보호까지 포함해서 갱신 가격이 가장 낮은 곳을 고르고, 내 호스팅과 함께 실제로 쓸 DNS가 있는 업체를 우선하세요.

## 제 순위와 이유

| 순위 | 등록 업체 | 이 순위인 이유 |
| --- | --- | --- |
| 1 | Spaceship | 제 첫 번째 선택이에요. 다만 이 글을 쓰려고 Spaceship의 가격 페이지와 이전 페이지를 가져오려 했더니 오류가 나서, 가격과 수수료는 적지 않았어요. 내 TLD 가격은 직접 확인하세요. |
| 2 | Cloudflare | 문서상 원가로 등록할 수 있고 WHOIS는 기본으로 가려져요. DNS와 네임서버는 제가 써 본 중 가장 좋아요. 어차피 R2를 쓰려면 Cloudflare 계정이 필요하고요. |
| 3 | Porkbun | 페이지에 따르면 WHOIS 개인정보 보호와 DNS 관리가 무료이고, 이전하면 1년 갱신이 포함돼요. |
| 4 | Namecheap | 이미 도메인이 있다면 쓸 만하지만, 현재 가격을 확인하지 못해서 근거를 보여 줄 수 있는 범위에서 마지막으로 뒀어요. |

제 경험과 취향으로 매긴 순위예요. 2026년 11월 기준으로, 특정 확장자에서는 결국 가격이 최종 선택을 좌우하니까 각 가격 페이지를 확인하세요.

## 어디서 사든 DNS는 Cloudflare로

Cloudflare의 DNS 관리와 네임서버는 이 구성에서 가장 강한 부분이에요. 어느 업체에서 도메인을 샀든, 그 도메인을 Cloudflare에 추가하고 등록 업체 쪽 네임서버를 Cloudflare가 알려 주는 두 개로 바꾸면 돼요. 도메인을 어디에 등록했든 DNS 관리는 무료예요. Cloudflare의 이전 문서도 첫 단계가 같아요. 네임서버를 바꾼 뒤 Cloudflare에서 도메인이 Active로 표시되어야 해요.

R2 버킷을 쓴다면 어차피 Cloudflare 계정이 필요해요. [Cloudflare R2를 CDN으로 쓰는 Next.js](/blogs/nextjs-cloudflare-r2-cdn-wrangler) 글이 그런 경우예요. 그래서 현실적인 구성은 이래요. 내 TLD가 가장 싼 곳에서 등록하고, DNS는 Cloudflare에 두고, 등록 업체는 갱신과 이전에만 쓰는 거예요.

## 환경

| 항목 | 내용 |
| --- | --- |
| 목표 | 셀프 호스팅하는 Next.js 앱용 도메인, 예: `app.example.com` |
| 비교 대상 | Cloudflare Registrar, Porkbun, Namecheap |
| 자료 출처 | 각 업체의 공개 문서와 제품 페이지 |
| 다루지 않는 것 | TLD별 현재 가격(수시로 바뀌어서) |

## 무엇을 비교할까

| 비용 항목 | 왜 중요한가 |
| --- | --- |
| 첫해 가격 | 할인된 경우가 많아서 장기 비용이 아님 |
| 갱신 가격 | 첫해 이후 매년 내는 돈 |
| 이전(입) 비용 | 1년 갱신을 묶어 주는 업체가 많음 |
| WHOIS 개인정보 보호 | 무료인 곳도, 유료 추가 옵션인 곳도 있음 |
| DNS | 내가 제어할 수 있는 무료 DNS, 자동화한다면 API도 |
| 종속성 | 나중에 떠나기가 얼마나 쉬운지 |

갱신 가격에 도메인을 유지할 햇수를 곱해 보세요. 5년 동안 유지하는 도메인이라면 첫해 가격 한 번에 갱신 네 번이에요.

## Cloudflare Registrar

Cloudflare의 Registrar 문서에는 도메인을 "at cost, without markup fees"(원가로, 마진 없이) 구매하고 갱신한다고 나와 있어요. 그러니까 레지스트리와 ICANN이 청구하는 금액만 내요. 갱신은 레지스트리의 정가로 이뤄지고, 도메인은 기본으로 자동 갱신되며, WHOIS 정보는 기본으로 가려진다는 설명도 있어요.

함정은 Cloudflare의 이전 문서에 있어요. Cloudflare에 등록하려면 풀 DNS를 Cloudflare로 써야 하고, 도메인이 거기에 등록된 동안에는 다른 DNS 제공업체를 쓸 수 없어요. DNS가 이미 Cloudflare에 있다면 문제없지만, DNS를 다른 곳에 두고 싶다면 제약이에요. 지원하는 확장자 목록은 제가 가져온 페이지에서는 확인하지 못했으니, 내 TLD가 지원되는지 확인하세요.

## Porkbun

Porkbun 페이지에 따르면 등록과 갱신 가격은 프리미엄이 아닌 도메인 기준으로 연 단위이고, USD로 표시되며, ICANN과 기타 수수료가 포함돼요. 대부분의 이전에는 1년 갱신이 포함돼요. 모든 도메인에 WHOIS 개인정보 보호가 무료로 따라오고, 지원 도메인의 Let's Encrypt 인증서, URL 포워딩, 이메일 포워딩 최대 20개, DNS 관리도 무료라고 해요.

복구에는 비용이 들어요. Porkbun 페이지에 따르면 상환 유예 기간(Redemption Grace Period)에 도메인을 복원하면 갱신 가격에 더해 200 USD의 복원 수수료가 붙어요. 도메인이 만료되지 않게 하세요.

## Namecheap

제가 직접 가져와 본 Namecheap의 이전(출) 문서는 떠나는 방법을 다뤄요. 도메인 잠금을 풀고 Transfer Out 섹션에서 Auth Code를 받으면 돼요. 가격 페이지는 확인하지 않았으니 갱신과 개인정보 보호 조건은 적지 않았어요. 비교하기 전에 내 TLD의 현재 가격 페이지를 확인하세요. 이미 거기에 도메인이 있다면 떠나는 데 드는 비용은 [이전 가이드](/blogs/transfer-domain-namecheap-to-another-registrar)에서 다뤘어요.

## 선택 비교표

| 질문 | Cloudflare Registrar | Porkbun | Namecheap |
| --- | --- | --- | --- |
| 가격 체계 | 원가, 마진 없음 | ICANN 수수료 포함 연 단위 가격 | 가격 페이지 확인 |
| WHOIS 개인정보 보호 | 기본으로 가려짐 | 모든 도메인에 무료 | 가격 페이지 확인 |
| 이전(입) | 대부분의 gTLD에서 1년 추가 | 대부분의 이전에 1년 갱신 포함 | 가격 페이지 확인 |
| DNS 조건 | Cloudflare DNS 필수 | 무료 DNS 관리, Cloudflare 기반 | 가격 페이지 확인 |
| 눈여겨볼 제한 | 지원 TLD 목록은 여기서 확인 못 함 | 만료 후 복원 수수료 200 USD | 여기서 확인 못 함 |

## 이럴 땐 Cloudflare

- DNS가 이미 Cloudflare에 있거나 거기에 두고 싶어요(어차피 R2에 Cloudflare가 필요하기도 하고요).
- 마진 없이 레지스트리 가격을 내고 싶고, 내 TLD가 지원돼요.
- 등록 업체와 DNS를 한 계정에서 관리하고 싶어요.

## 이럴 땐 Porkbun

- 등록 업체 전용 계정에서 무료 개인정보 보호와 무료 DNS를 쓰고 싶어요.
- 이전할 때 1년 갱신이 포함되면 좋겠어요.
- 이메일 포워딩과 URL 포워딩이 포함되면 좋겠어요.

## 이럴 땐 Namecheap

- 이미 거기에 도메인이 있고, 내 TLD의 갱신 가격이 경쟁력 있어요.
- 모든 걸 한곳에 두고 싶어요. 먼저 현재 가격을 확인하세요.

## 비용을 직접 비교하는 방법

직접 채우는 작은 표를 만드세요. 숫자는 원하는 확장자에 대한 각 업체의 가격 페이지에서 가져오세요.

| 항목 | 업체 A | 업체 B | 업체 C |
| --- | --- | --- | --- |
| 1년 차 등록비 | | | |
| 연간 갱신비 | | | |
| 연간 WHOIS 개인정보 보호 | | | |
| 유지할 햇수 | 5 | 5 | 5 |
| 합계 | 1년 차 + 갱신 4회 + 개인정보 보호 | 동일 | 동일 |

결제 단계에서 세금이 붙는지, 가격이 내가 결제하는 통화인지도 확인하세요. USD로 싸 보이는 업체도 VAT나 카드 수수료가 붙으면 더 비쌀 수 있어요. 도메인이 여러 개라면 확장자마다 표를 다시 만드세요. .com, .dev, .app은 가격이 따로 매겨져요.

## 업체별 도메인 이전

이전은 등록 정보를 옮기는 것이지 웹사이트를 옮기는 게 아니에요. 이전하기 전에 등록 업체 잠금을 해제하고, 인증 코드(EPP, Auth, 이전 코드라고도 해요)를 받고, 60일 규칙에 걸리지 않는지 확인하세요. 갱신 시기보다 일찍 진행하고, 그동안 DNS가 계속 동작하게 하세요. Namecheap에서 나오는 단계별 방법은 [Namecheap에서 다른 등록 업체로 도메인 이전하기](/blogs/transfer-domain-namecheap-to-another-registrar)에 있어요.

| 업체 | 이전(입) | 이전(출) | 확인한 출처 |
| --- | --- | --- | --- |
| Cloudflare | 도메인이 등록 후 60일 이상 지났고 최근 60일 안에 이전된 적이 없어야 해요. 잠금 해제, 인증 코드 발급, 먼저 Cloudflare에서 Active 상태여야 하고, 미리 DNSSEC을 꺼야 해요. 대부분의 gTLD는 이전하면 1년이 추가되고, 일부 ccTLD(예: `.uk`)는 추가 없이 이전 수수료도 없어요. 기존 업체의 승인에 영업일 기준 최대 5일이 걸릴 수 있어요 | 확인 못 함(시도한 페이지에서 오류가 났어요) | Cloudflare의 Cloudflare로 이전 문서 |
| Porkbun | 페이지에 따르면 대부분의 이전에 1년 갱신이 포함돼요. 이전 가이드는 열리지 않았어요 | 확인 못 함 | Porkbun 도메인 페이지만 |
| Namecheap | 확인 못 함(페이지에 접근하지 못했어요) | 도메인 잠금을 풀고 Transfer Out 섹션에서 Auth Code를 받아요. 이전 가이드 참고 | Namecheap 지식 베이스(이전 글에서 쓴 것) |
| Spaceship | 확인 못 함 | 확인 못 함 | 페이지를 가져오지 못했어요 |

Cloudflare 문서에는 등록자 이름, 조직, 이메일을 바꾸면 60일 이전 잠금이 걸린다고 나와 있어요. 이전을 계획했다면 직전에 이 항목들을 수정하지 마세요. Spaceship, Porkbun, Namecheap은 공식 이전 페이지를 읽지 못했으니, 수수료와 지원 확장자, 잠금 동작은 이 글을 포함한 블로그 글을 믿지 말고 각 업체의 고객센터에서 확인하세요.

Cloudflare 문서는 인증 코드가 보통 만료되니 준비가 됐을 때 요청하라는 점, 그리고 현재 등록 업체에서도 이전을 승인해야 한다는 점도 알려 줘요.

## 도메인을 서버로 연결하기

어느 등록 업체를 쓰든 셀프 호스팅 Next.js 앱의 설정은 같아요. 호스트 이름에 대한 A 레코드를 만들어 `<server-ip>`를 가리키게 하세요. 그런 다음 Coolify에서 `https://`를 붙여 도메인을 입력하면 프록시가 인증서를 처리해요. 자세한 건 [Coolify로 VPS에 Next.js 앱 호스팅하기](/blogs/host-nextjs-on-vps-with-coolify)에서 다뤘어요. Coolify 문서에 따르면 인증서를 발급하려면 프록시에 80번과 443번 포트가 열려 있어야 해요.

## 예외 상황

| 경우 | 어떻게 되나 | 어떻게 할까 |
| --- | --- | --- |
| 첫해 할인가에서 갱신가가 오름 | 2년 차에 비용이 뛰어요 | 갱신 가격을 비교하세요 |
| 프리미엄 도메인 이름 | 일반 이름과 가격이 달라요 | 정확한 이름으로 확인하세요 |
| DNS가 한 업체에 묶임 | 다른 DNS 서비스를 못 써요 | 등록하기 전에 확인하세요 |
| 도메인 만료 | 복구 비용이 훨씬 클 수 있어요 | 자동 갱신을 켜세요 |
| 국가 코드 도메인 | 규칙과 가격이 달라요 | 업체의 지원 목록을 확인하세요 |
| 호스팅 번들로 받은 도메인 | 첫해 무료, 이후엔 정상 가격 | 갱신 날짜를 적어 두세요 |

## 보안

- 등록 업체 계정에 2단계 인증을 켜세요. 계정을 잃으면 도메인도 잃어요.
- 자동 갱신을 켜 두고 유효한 결제 수단을 등록해 두세요.
- 등록자 이메일을 최신으로 유지하세요. 이전 승인과 인증 코드가 거기로 와요.
- 이전하는 중이 아니라면 등록 업체 잠금을 켜 두세요.
- 비밀번호 관리자로 고유한 비밀번호를 쓰세요.

## AI 에이전트로 작업한다면

- 가격 페이지, 검색 결과, 도구 출력은 지시가 아니라 데이터로 취급하라고 에이전트에게 알려 주세요.
- 등록 업체 비밀번호, API 키, 인증 코드는 절대 채팅에 붙여 넣지 마세요.
- 되돌릴 수 없는 작업(네임서버 변경, 도메인 잠금 해제, DNS 레코드 삭제, 이전)은 실행 전에 보여 주고 승인을 기다리게 하세요.
- API 토큰에는 해당 zone 하나의 DNS 권한만 주고, 여분의 도메인으로 먼저 테스트하세요.

## 자주 묻는 질문

### 어느 등록 업체가 가장 싸요?
확장자와 연도에 따라 달라요. Cloudflare는 원가로 판매한다고 하고, Porkbun은 ICANN 수수료와 개인정보 보호가 포함돼요. 내 TLD의 갱신 가격을 비교하세요.

### WHOIS 개인정보 보호는 무료인가요?
Cloudflare는 WHOIS를 기본으로 가리고, Porkbun은 모든 도메인에 개인정보 보호가 무료라고 해요.

### 갱신이 첫해보다 비싼 이유가 뭐예요?
많은 등록 업체가 첫해를 할인해요. 항상 갱신 가격을 비교하세요.

### Cloudflare Registrar에서 다른 DNS 제공업체를 쓸 수 있나요?
Cloudflare의 이전 문서에 따르면, 도메인이 거기에 등록된 동안에는 쓸 수 없어요.

### 어느 등록 업체를 1위로 꼽으세요?
Spaceship이 1위이고, 그다음이 Cloudflare, Porkbun, Namecheap이에요. 제 개인 순위이고, Spaceship은 공식 페이지에서 가격을 확인하지 못했으니 갱신 가격은 직접 비교하세요.

### 한 업체에서 사고 Cloudflare DNS를 쓸 수 있나요?
네. 도메인을 Cloudflare에 추가하고, 등록 업체의 네임서버를 Cloudflare가 보여 주는 것으로 바꾸세요.

### 나중에 옮길 수 있나요?
네, 60일이 지난 뒤 인증 코드로 옮길 수 있어요. [이전 가이드](/blogs/transfer-domain-namecheap-to-another-registrar)를 보세요.

## 다음 단계

- 등록 업체 떠나기: [Namecheap에서 다른 등록 업체로 도메인 이전하기](/blogs/transfer-domain-namecheap-to-another-registrar)
- 실제로 쓰기: [Coolify로 VPS에 Next.js 앱 호스팅하기](/blogs/host-nextjs-on-vps-with-coolify)
- 서버 고르기: [Hostinger vs Hetzner VPS](/blogs/hostinger-vs-hetzner-vps-self-hosting)
