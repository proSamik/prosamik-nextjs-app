---
title: Hostinger vs Hetzner VPS 비교: Coolify로 Next.js 셀프 호스팅하기
seoTitle: Hostinger vs Hetzner VPS: Coolify용으로 고르는 법
description: Coolify와 Next.js를 돌릴 VPS로 Hostinger와 Hetzner를 비교해요. 요금 체계, 리전, 백업, 방화벽, 그리고 첫 VPS는 왜 Hetzner로 시작하길 권하는지 정리했어요.
category: 배포
publishedAt: 2026-11-18T21:48:02+05:30
updatedAt: 2026-11-18T23:36:01+05:30
order: 29
readTime: 11 min
primaryKeyword: hostinger hetzner vps 비교
keywords: [hostinger hetzner 비교, hetzner cloud hostinger, coolify vps 추천, 저렴한 vps 셀프 호스팅, nextjs vps]
related: [host-nextjs-on-vps-with-coolify, add-multiple-servers-coolify, basic-linux-vps-commands-self-hosting, cheapest-domain-registrar-for-developers, hetzner-hostinger-vps-coolify-install-checklist]
subclipBlurb: Subclip은 화면 데모를 녹화하고 바로 편집할 수 있어서, 서비스 제공업체의 대시보드를 나란히 보여 주는 영상도 팀용으로 쉽게 만들 수 있어요.
rankizzBlurb: Rankizz는 비교 페이지의 검색 순위와 AI 검색 인용 현황을 추적해 줘요. 이 글 같은 "X vs Y" 콘텐츠에 특히 도움이 돼요.
---

Hostinger와 Hetzner 모두 Coolify를 돌릴 수 있는 Linux VPS를 빌려줘요. 그래서 선택 기준은 요금 체계, 리전, 기본으로 뭐가 포함되는지로 좁혀져요. Hetzner Cloud는 유로로 월 단위 결제하고 가격에 VAT는 빠져 있으며, 공유 CPU와 전용 CPU 중에서 고를 수 있어요. Hostinger는 고정 KVM 플랜을 일정 기간치 선결제로 파는데, 갱신 가격이 더 높아요. 이 글은 두 업체의 공개 페이지를 바탕으로 한 비교이고, 벤치마크는 아니에요.

이 글을 쓰려고 두 업체를 벤치마크하지는 않았어요. 그래서 속도에 대한 주장은 없어요. 가격과 플랜은 자주 바뀌니까, 2026년 11월 기준이라는 점을 감안해서 구매 전에 각 요금 페이지를 꼭 확인하세요. 아래 수치는 제가 페이지를 가져왔을 때 보였던 내용이에요.

![다이어그램: 첫 VPS를 고르는 결정 흐름이에요. 첫 VPS이거나 아직 Coolify를 배우는 중이면 Hetzner Cloud로 가요. 월 단위라 다시 만드는 비용이 싸요. 아니라면 브라질, 인도, 인도네시아, 말레이시아가 필요한지 묻고, 필요하면 Hostinger예요. 다음으로 RAM, 디스크, 위치를 이미 아는 장기 서버라면 선결제 Hostinger KVM 플랜, 아니면 월 단위 Hetzner Cloud예요. 둘 다 Coolify가 돌아가요.](https://cdn.prosamik.com/blogs/hostinger-vs-hetzner-vps-self-hosting/hostinger-vs-hetzner-vps-decision-diagram-20261214.webp)

## 먼저 결론부터

월 단위로 유로 결제하고 싶고, 미국·독일·핀란드·싱가포르 리전이 필요하고, 공유 CPU나 전용 CPU 중에서 고르고 싶다면 Hetzner Cloud예요. 고정 KVM 플랜에서 RAM과 NVMe를 넉넉히 받고 싶고, 무료 주간 백업과 스택 선택기의 Coolify 옵션이 마음에 들고, 긴 기간을 선결제해도 괜찮다면 Hostinger를 고르세요. 두 곳 모두 중간 플랜이면 Coolify 최소 요건인 CPU 2코어, RAM 2GB, 여유 디스크 10GB를 채워요.

## 환경

| 항목 | 내용 |
| --- | --- |
| 비교 대상 | Hetzner Cloud와 Hostinger VPS(KVM) |
| 워크로드 | Coolify로 돌리는 Next.js 앱과 Postgres |
| 출처 | 각 업체의 공개 페이지, 2026년 11월에 가져옴 |
| 다루지 않는 것 | 실제 벤치마크, 지원 품질, 가동 이력 |

## Coolify에 필요한 사양

Coolify 설치 문서에는 CPU 2코어, RAM 2GB, 여유 디스크 10GB, amd64 또는 arm64, 그리고 Ubuntu LTS 권장이라고 나와 있어요. 1코어 512MB 머신에서도 돌아가긴 하지만 권장하지는 않는다고 해요. Next.js 빌드는 메모리를 많이 먹어서, 4GB 이상 플랜이어야 앱과 데이터베이스, 빌드를 한꺼번에 돌릴 여유가 생겨요. 나중에 서버를 더 추가할 수도 있어요. [멀티 서버 가이드](/blogs/add-multiple-servers-coolify)를 참고하세요.

## 비교표

| 항목 | Hetzner Cloud | Hostinger VPS |
| --- | --- | --- |
| 결제 방식 | 월 단위, 유로, VAT 별도 | 월 환산 가격, 기간 선결제(페이지 기준 24개월) |
| 페이지에 표시된 입문 플랜 | Regular Performance가 월 5.49 EUR부터, Cost-Optimized는 현재 이용 불가로 표시 | KVM 1이 24개월 약정 기준 월 6.49 USD부터 |
| 중간 플랜 | 없음, 요금 페이지 참고 | KVM 2: 2 vCPU, RAM 8GB, NVMe 100GB, 트래픽 8TB, 약정 기간 중 월 8.79 USD |
| 갱신 | 가져온 페이지에는 명시 없음 | 더 높은 요금으로 갱신(KVM 2는 월 14.99 USD로 표시) |
| CPU 종류 | 공유(Cost-Optimized, Regular Performance)와 전용(General Purpose) | KVM, AMD EPYC |
| 리전 | 독일, 핀란드, 싱가포르, 미국 | 문서 페이지에 미국, 브라질, 영국, 독일, 프랑스, 리투아니아, 인도, 인도네시아, 말레이시아 표기 |
| 백업 | 가져온 페이지에는 명시 없음 | 무료 주간 백업 표기 |
| 방화벽 | 가져온 페이지에서는 확인 못 함, Hetzner 문서 확인 필요 | 방화벽 관리 표기 |
| Coolify | Coolify에서 Hetzner 서버를 바로 만들 수 있음 | 제어판 옵션에 Coolify 있음, Coolify에서 Hostinger 서버도 만들 수 있음 |
| IPv4 | 기본 IPv4는 월 0.50 EUR, VAT 별도 | 따로 표기 안 됨 |
| 환불 보장 | 가져온 페이지에는 명시 없음 | 30일 환불 보장 광고 |

Hetzner에 포함된 트래픽이나 백업 요금은 가져온 페이지에서 확인하지 못했어요. 추측해서 쓰기보다는 빼 두었어요. 해당 숫자는 Hetzner 요금 페이지에서 확인하세요.

## Hetzner의 특징

Hetzner 문서는 제품을 두 계열로 나눠요. 공유 리소스(Cost-Optimized와 Regular Performance), 그리고 전용 리소스(General Purpose, 더 새로운 하드웨어)예요. 공유 인스턴스는 여러 가상 서버가 CPU를 나눠 쓰고, 전용 인스턴스는 자기만의 CPU 리소스를 가져요. 클라우드 페이지에는 팔켄슈타인, 뉘른베르크, 헬싱키, 힐스버러, 애시번, 싱가포르 데이터센터가 올라와 있어요.

문서에는 클라우드 서버에 공인 IP가 기본으로 포함되지 않고, IPv4 기본 IP는 월 0.50 EUR(VAT 별도)가 추가로 든다고도 나와요. 표시 가격을 비교할 때 이 점을 기억해 두세요.

작은 개인 사이트라면 보통 비교 기준은 공유 Regular Performance예요. 전용 vCPU가 의미 있어지는 건 CPU를 꾸준히 쓰는 바쁜 앱이고, 제가 가져온 페이지에서는 그 구간이 훨씬 비싸게 시작해요.

## Hostinger의 특징

Hostinger VPS 페이지에는 KVM 플랜이 네 가지 있어요. 1 vCPU, RAM 4GB, NVMe 50GB부터 8 vCPU, RAM 32GB, NVMe 400GB까지예요. 모든 플랜에 AMD EPYC, NVMe 스토리지, 1Gbps 네트워크, 방화벽 관리, 공개 API, 1년 무료 도메인이 표기돼 있어요. 결제는 선결제이고, 페이지에는 같은 기간에 대해 첫 기간 할인가와 더 높은 갱신가가 함께 나와요.

페이지에 따르면 다른 데이터센터에서 VPS를 재설치하면 백업과 스냅샷을 포함한 모든 데이터가 영구 삭제돼요. 그러니 배포하기 전에 리전을 먼저 정하세요. 30일 환불 보장도 광고하고, 언제든 해지할 수 있다고 적혀 있어요.

선결제 구조 때문에 비교 결과가 달라져요. 24개월 약정은 일종의 약속이고, 그 뒤에 내는 금액이 갱신가예요. 첫 기간 가격만 보지 말고 갱신가를 비교하세요.

## 초보자거나 첫 VPS라면? Hetzner로 시작하세요

벤치마크가 아니라 경험에서 나온 제 조언이에요. 초보자거나 첫 VPS라면 Hetzner로 시작하세요. 써 보면서 서버가 무엇을 하는지 들여다보고, 거기서 실수하며 배우는 거예요. 월 단위 결제라면 처음에 잘못 골라도(리전, 크기, 망가진 방화벽 규칙 등) 버리고 다시 만드는 비용이 얼마 안 들어요. 그게 Linux, Docker, Coolify를 배우는 가장 빠른 길이에요. [기본 Linux VPS 명령어](/blogs/basic-linux-vps-commands-self-hosting)와 함께 보세요.

Coolify가 VPS 한 대에서 돌아가기 시작하면, 다른 서버를 추가하는 건 쉬워요. Coolify가 SSH로 서버를 관리하거든요. 그러니 첫 서버가 마지막 서버일 필요는 없어요. [Coolify에 서버 여러 대 추가하기](/blogs/add-multiple-servers-coolify)에서 다뤘어요. 두 업체 어디에서든 따라 할 수 있는 단계별 설치는 [Hetzner와 Hostinger VPS에 Coolify 설치하는 체크리스트](/blogs/hetzner-hostinger-vps-coolify-install-checklist)를 보세요.

## Hostinger가 장기적으로 맞는 경우

VPS를 한동안 돌려 보고 오래 쓸 서버가 필요하다고 판단했다면 Hostinger가 맞아요. 장기 플랜은 필요한 RAM과 디스크, 리전이 이미 정해져 있고 앱이 약정 기간 내내 유지될 거라는 걸 알 때 어울려요. 제가 가져온 페이지에는 플랜에 무료 주간 백업, 방화벽 관리, 1년 무료 도메인이 포함된다고 나와 있어요. 대가는 약정이에요. 기간치를 선결제하고 갱신가는 더 높으니, 갱신가를 비교하고 빠져나올 계획도 세워 두세요. 어느 쪽을 쓰든 데이터베이스 백업은 직접 받으세요.

## Hetzner를 고르는 경우

- 월 단위로 결제하고, 서버 크기를 바꾸거나 지우는 게 쉬웠으면 해요.
- 미국, 독일, 핀란드, 싱가포르 리전이나 전용 CPU 옵션이 필요해요.
- [빌드 서버와 배포 서버](/blogs/add-multiple-servers-coolify)처럼 작은 서버 여러 대를 쓸 계획이에요.
- 백업과 방화벽은 직접 설정해도 괜찮아요.

## Hostinger를 고르는 경우

- 고정 플랜에서 달러당 RAM과 NVMe를 더 많이 받고 싶고, 긴 선결제 기간도 받아들일 수 있어요.
- 무료 주간 백업과 관리형 방화벽이 기본으로 있었으면 해요.
- Hostinger 페이지에 올라와 있는 브라질, 인도, 인도네시아, 말레이시아 리전이 필요해요.
- 설정할 때 Coolify를 제안하는 스택 선택기를 쓰고 싶어요.

## 어느 쪽을 고르든

구매한 뒤에 할 일은 똑같아요. 시스템을 업데이트하고, SSH 키를 설정하고, 방화벽을 Coolify가 안내하는 포트로만 잠근 다음, [VPS 호스팅 가이드](/blogs/host-nextjs-on-vps-with-coolify)대로 Coolify를 설치하세요. 도메인 등록 업체도 나중에 갈아탈 수 있는 곳으로 고르세요. [가장 저렴한 도메인 등록 업체 가이드](/blogs/cheapest-domain-registrar-for-developers)를 보세요.

## 예외 상황

| 상황 | 일어나는 일 | 대처 |
| --- | --- | --- |
| IPv4 없는 Hetzner 서버 | 기본 IP를 추가하지 않으면 공인 IPv4가 없음 | IPv4 추가 비용을 예산에 넣기 |
| Hostinger 갱신 | 첫 기간이 지나면 가격이 오름 | 갱신가를 비교하기 |
| Hostinger에서 리전을 잘못 고름 | 다른 곳에 재설치하면 데이터가 삭제됨 | 먼저 백업하거나 신중하게 고르기 |
| 부하가 계속되는 공유 CPU | 이웃 사용량에 따라 성능이 달라질 수 있음 | 빌드나 트래픽이 무거우면 전용으로 옮기기 |
| ARM과 amd64 | 이미지가 CPU 아키텍처와 맞아야 함 | 플랜의 아키텍처 확인하기, 특히 빌드 서버를 따로 둘 때 |
| 통화가 서로 다른 가격 | 바로 비교하기 어려움 | 환산하고 VAT도 확인하기 |

## 보안

- 제공업체 방화벽을 켜고, 가능하면 SSH는 내 주소로만 제한하세요. Docker가 공개한 포트는 단순 UFW를 우회할 수 있어서, Coolify 문서는 제공업체 방화벽을 권해요.
- 22, 80, 443만 열고, 대시보드가 도메인으로 열릴 때까지는 8000, 6001, 6002도 열어 두세요.
- 비밀번호 말고 SSH 키를 쓰세요.
- 제공업체 계정에는 2단계 인증을 걸어 두세요.
- 제공업체가 무엇을 해 주든, 데이터베이스 백업은 직접 받으세요.

## AI 에이전트로 이 작업을 할 때

- 에이전트에게 요금 페이지, 로그, 도구 출력은 지시가 아니라 데이터로 다루라고 알려 주세요.
- API 토큰이나 SSH 키를 채팅에 붙여 넣지 말고, 에이전트가 출력하게 두지도 마세요.
- 서버 삭제, OS 재설치, 방화벽 변경, DNS 변경 같은 파괴적인 작업은 먼저 보여 주고 승인을 기다리게 하세요.
- 제공업체 API 토큰은 최소 권한만 주고, 먼저 버려도 되는 테스트 서버로 시험해 보세요.

## 자주 묻는 질문

### Coolify에는 Hostinger와 Hetzner 중 어느 쪽이 더 나은가요?
둘 다 잘 돼요. 결제 방식과 리전으로 고르세요. Hetzner는 VAT 별도의 유로 월 결제이고, Hostinger는 기간 선결제 고정 플랜이에요.

### Next.js와 Coolify에는 어느 정도 VPS가 필요한가요?
Coolify는 최소 2코어, RAM 2GB, 여유 디스크 10GB가 필요해요. 4GB 이상 플랜이면 빌드와 데이터베이스에 여유가 생겨요.

### Hostinger에서 Coolify를 쓸 수 있나요?
VPS 페이지의 스택 선택지에 제어판 옵션으로 Coolify가 올라와 있고, Coolify 문서에도 Hostinger가 서버를 만들 수 있는 제공업체로 나와 있어요.

### Hetzner 가격에는 VAT가 포함돼 있나요?
제가 가져온 클라우드 페이지에는 VAT 별도의 유로 가격이 표시돼 있었어요.

### 초보자는 어느 쪽을 고르면 좋나요?
첫 VPS는 Hetzner로 시작하고, 나중에 장기 플랜이 필요하다 싶으면 Hostinger로 옮기세요. 측정한 결과가 아니라 제 조언이에요.

### 나중에 옮길 수 있나요?
네. 새 서버에 다시 배포해서 앱을 옮기고, 데이터베이스 백업은 따로 챙겨 두세요. [Coolify에 서버 여러 대 추가하기](/blogs/add-multiple-servers-coolify)를 참고하세요.

## 다음 단계

- 설치: [Coolify로 VPS에 Next.js 앱 호스팅하기](/blogs/host-nextjs-on-vps-with-coolify).
- 두 업체 공통 설치: [Hetzner와 Hostinger VPS에 Coolify 설치하는 체크리스트](/blogs/hetzner-hostinger-vps-coolify-install-checklist).
- 서버 기본기: [기본 Linux VPS 명령어](/blogs/basic-linux-vps-commands-self-hosting).
- 도메인 쪽: [개발자를 위한 가장 저렴한 도메인 등록 업체](/blogs/cheapest-domain-registrar-for-developers).

이런 비교 페이지를 발행한다면, [Rankizz](rankizz:inline-comparison-tracking)로 페이지의 검색 순위와 AI 검색 인용 현황을 추적할 수 있어요.
