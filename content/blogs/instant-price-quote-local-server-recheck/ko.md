---
title: 앱에서 가격 견적을 바로 보여 주는 방법 (로컬 계산, 서버 재확인)
seoTitle: 앱에서 가격 견적을 즉시 보여 주는 방법
description: 견적 공식을 공유 순수 함수로 만들고 버전이 붙은 설정을 캐시하면 가격이 밀리초 만에 떠요. 서버는 시작할 때 한 번 더 확인해요.
category: 개발자 도구
publishedAt: 2026-12-01T06:28:42+05:30
updatedAt: 2026-12-01T06:28:42+05:30
order: 134
readTime: 13 min
primaryKeyword: 앱 가격 견적 즉시 표시
keywords: [가격 견적 즉시 표시, 클라이언트 가격 계산, 공유 가격 계산 함수, 서버 가격 검증, stale-while-revalidate 설정, 버전 있는 가격 설정, 속도 프리셋, 예상 시간 툴팁, 마지막 내보내기 설정 기억, electron 가격 견적]
related: [price-in-app-credit-passes-apple-cut, mobile-video-editor-rendering-native-webkit-cloud, revenuecat-virtual-currency-shared-credits]
subclipBlurb: Subclip 데스크톱 영상 편집기는 Cloud 탭을 여는 순간 모든 속도 단계의 클라우드 렌더링 가격을 보여 주고, Render를 누르면 서버가 가격을 한 번 더 확인해요.
rankizzBlurb: Rankizz는 이런 제품 개발 가이드가 Google에서 얼마나 상위에 오르고 AI 검색에 인용되는지 추적해요. 웹 앱, REST API, MCP 서버로 쓸 수 있어요.
---

가격 견적을 바로 보여 주려면 서버에 묻지 말고 앱 안에서 계산하세요. 견적 공식을 앱과 서버가 함께 import하는 순수 함수 하나에 넣어요. 공식에 필요한 값은 버전 번호가 붙은 작은 설정으로 만들어 캐시해서 내려보내요. 그리고 사용자가 시작을 누르면 서버가 작업 가격을 다시 계산해요. 앱이 보여 주는 숫자는 표시용이고, 실제로 청구되는 숫자는 서버가 계산한 값이에요.

"옵션을 고르면 가격이 나오는" 화면이 느리게 느껴지는 분들을 위한 글이에요. 클라우드 내보내기, AI 생성, 인쇄 주문, 컴퓨팅 작업 같은 경우가 해당돼요. 이 패턴, 짧은 TypeScript 코드, 패리티 테스트, 그리고 함께 따라온 UI 선택들(속도 프리셋, 예상 시간 툴팁, 마지막 설정 기억)을 정리했어요.

제 데스크톱 영상 편집기 Subclip에서 실제로 바꾼 내용을 바탕으로 썼어요. Cloud 내보내기 탭은 예전에 뜨기까지 약 7.8초 걸렸고, 속도나 해상도를 바꿀 때마다 새 견적이 나오기까지 5~7초를 기다려야 했어요. 바꾼 뒤에는 탭이 약 26ms 만에 열리고, 네 가지 속도 단계의 가격이 한꺼번에 나와요. 이 글의 요율과 크레딧 수치는 예시이고, Subclip의 실제 값이 아니에요.

![다이어그램: 변경 전에는 데스크톱 앱이 웹 API에 견적을 요청하고, 웹 API가 세션과 잔액을 확인한 뒤 콜드 스타트일 수 있는 가격 서비스에 견적을 요청해요. Cloud 탭은 약 7.8초를 기다렸고, 이후 변경할 때마다 5~7초를 기다렸어요. 변경 후에는 데스크톱 앱이 버전 7의 캐시된 설정으로 quote()를 실행해서 네 단계를 한꺼번에 보여 주고, Cloud 탭은 약 26ms 만에 열려요. 시작을 누르면 앱이 작업을 서버로 보내고, 서버가 같은 quote()를 실행해서 실제 금액을 확보해요. 점선 화살표는 설정이 백그라운드에서 갱신되는 것을 나타내요.](https://cdn.prosamik.com/blogs/instant-price-quote-local-server-recheck/quote-before-after-20261201.svg)

## 빠른 답변

1. 견적 공식을 공유 패키지로 옮겨요. `quote(job, config)`는 순수 함수라서 네트워크, 시계, 데이터베이스를 쓰지 않아요.
2. 공식에 필요한 모든 숫자(요율, 단계별 설정, 반올림 방식)는 `version` 필드가 있는 설정 객체에 넣어요. 엔드포인트 하나로 내려보내요.
3. 앱은 마지막 설정을 디스크에 저장해 두고 바로 그걸로 화면을 그려요. 앱 시작, 로그인, 화면을 열 때 백그라운드에서 갱신해요.
4. 시작할 때는 작업과 견적에 쓴 설정 버전을 함께 보내요. 서버는 최신 설정으로 같은 함수를 실행하고 자기 숫자를 확보해요.
5. 많은 입력을 두 복사본에 모두 돌려서 하나라도 다르면 실패하는 패리티 테스트를 추가해요.

```ts
// packages/pricing/src/quote.ts (the whole idea in one signature)
export function quote(job: JobInput, config: PricingConfig): Quote { /* pure math only */ }
```

## 테스트한 환경

| 항목 | 값 |
|---|---|
| 앱 | Electron 데스크톱 앱(Subclip), 렌더러는 React |
| 서버 | Postgres를 쓰는 Next.js API 라우트와, Cloudflare의 별도 렌더링 서비스 |
| 공유 코드 | 앱과 서버가 둘 다 import하는 TypeScript 패키지 |
| 제 자리의 네트워크 | 요청 하나에 약 1초. 단순한 헬스 체크도 0.95초 걸렸어요 |
| 변경 전 측정 | Cloud 탭이 보이기까지 약 7.8초, 견적 한 번에 5~7초 |
| 변경 후 측정 | Cloud 탭이 보이기까지 약 26ms, 견적은 같은 프레임에 갱신 |

## 견적이 느렸던 이유

예전 흐름은 사용자가 컨트롤을 건드릴 때마다 호출이 줄줄이 이어졌어요.

1. 앱이 프로젝트 정보(길이, 프레임 레이트, 무거운 레이어)를 읽어요. 약 0.03초 걸려요.
2. 웹 API의 견적 라우트를 호출해요.
3. 웹 API가 세션을 확인하고, 데이터베이스에서 크레딧 잔액을 읽고, 렌더링 서비스에 견적을 요청해요. 이 서비스는 한동안 실행된 적이 없으면 콜드 스타트일 수 있어요.
4. 답이 돌아오면 앱이 한 단계의 가격을 그려요.

대기 시간은 거의 전부 네트워크 왕복이었어요. 프로젝트를 읽는 건 순식간이고, 계산 자체도 순식간이에요. 게다가 Cloud 탭은 "이 계정에서 클라우드 렌더링이 켜져 있는가"를 묻는 별도의 설정 호출이 답할 때까지 숨겨져 있었어요. 앱이 그 답을 1분만 들고 있어서 대기가 자꾸 돌아왔어요.

가격을 보여 주는 데는 이 작업 중 서버가 필요한 게 하나도 없었어요. 서버는 청구할 때 필요해요.

## 1단계: 견적을 순수 함수로 만들기

순수 함수는 입력을 받아 출력을 돌려주는 함수예요. fetch도, `Date.now()`도, 데이터베이스도 쓰지 않아요. 그래서 같은 코드를 앱에서도, 서버에서도, 테스트에서도 돌릴 수 있고 결과가 똑같아요.

```ts
// packages/pricing/src/quote.ts (simplified on purpose, illustrative numbers)
export type Tier = 'saver' | 'economy' | 'standard' | 'fast';
export type Resolution = '480p' | '720p' | '1080p' | '1440p' | '4k';

export interface JobInput {
  durationSec: number;
  fps: number;
  resolution: Resolution;
  heavyLayers: number; // effects that cost more to draw
  tier: Tier;
}

export interface PricingConfig {
  version: number;
  creditsPerWorkUnit: number;
  resolutionFactor: Record<Resolution, number>;
  heavyLayerFactor: number;
  tiers: Record<Tier, { costFactor: number; parallelism: number; startupSec: number }>;
}

export interface Quote { credits: number; renderSec: number; configVersion: number }

export function quote(job: JobInput, c: PricingConfig): Quote {
  const frames = Math.max(1, Math.round(job.durationSec * job.fps));
  const work = frames * c.resolutionFactor[job.resolution] * (1 + job.heavyLayers * c.heavyLayerFactor);
  const t = c.tiers[job.tier];
  return {
    credits: Math.max(1, Math.ceil(work * c.creditsPerWorkUnit * t.costFactor)),
    renderSec: Math.ceil(t.startupSec + work / t.parallelism),
    configVersion: c.version,
  };
}
```

몇 가지 규칙을 지키면 안전해요.

- **반올림은 한 곳에서만.** `Math.ceil`은 `quote` 안에서 하고, UI에서는 절대 하지 않아요. 버튼과 서버가 다르게 반올림하면 사용자는 10으로 보고 11을 청구받아요.
- **설정 버전을 반환해요.** 서버가 오래된 견적을 알아채는 데 써요.
- **숨은 입력을 만들지 않아요.** 가격이 계정에 따라 달라진다면(할인, 요금제) 인자로 넘겨요. 함수가 어딘가에서 몰래 읽어 오면 안 돼요.

모든 단계의 가격은 한꺼번에 계산해요. `(['saver', 'economy', 'standard', 'fast'] as const).map((tier) => quote({ ...job, tier }, config))`는 마이크로초면 끝나서, 첫 렌더링에 단계 목록이 모두 채워져요.

## 2단계: 버전이 붙은 설정을 캐시해서 내려주기

공식은 코드지만 그 안의 숫자는 바뀌어요. 요율을 조정하고, 단계를 추가하고, 머신 사양을 바꾸니까요. 모든 숫자를 설정에 넣고, 라우트 하나로 내려보내고, 바뀔 때마다 `version`을 올려요.

```ts
// app/api/pricing/config/route.ts (simplified on purpose)
import { currentPricingConfig } from '@my-org/pricing';

export function GET() {
  return Response.json(currentPricingConfig, {
    headers: { 'cache-control': 'public, max-age=300' },
  });
}
```

앱에서는 설정을 stale-while-revalidate처럼 다뤄요. 저장된 복사본을 먼저 보여 주고, 백그라운드에서 새 설정을 가져오고, 버전이 바뀌었을 때만 다시 그려요.

```ts
// src/renderer/pricing/usePricingConfig.ts (simplified on purpose)
export function usePricingConfig() {
  const [config, setConfig] = useState<PricingConfig | null>(() => readSaved('pricing-config'));

  useEffect(() => {
    let alive = true;
    fetch('https://app.example.com/api/pricing/config')
      .then((r) => (r.ok ? r.json() : null))
      .then((fresh: PricingConfig | null) => {
        if (!alive || !fresh) return;
        if (fresh.version !== config?.version) {
          save('pricing-config', fresh);
          setConfig(fresh);
        }
      })
      .catch(() => {}); // offline: keep showing the saved copy
    return () => { alive = false; };
  }, []);

  return config ?? bundledDefaultConfig; // ships inside the app for the very first launch
}
```

설정을 가져오는 시점은 세 군데예요. 사용자가 화면을 열기 전에 준비가 끝나 있게 해요.

- 앱 시작 때
- 로그인 직후
- 화면을 열 때(위 코드)

탭 전체를 숨기던 "이 기능이 나한테 켜져 있는가" 플래그도 똑같아요. 마지막 답을 계정별로 저장해 두고 그걸로 탭을 바로 보여 줘요. 백그라운드 확인에서 기능이 꺼졌다고 나오면 그때 숨겨요. 이 변경 하나로 Cloud 탭이 약 7.8초에서 약 26ms로 빨라졌어요.

## 3단계: 시작할 때 서버에서 다시 확인하기

로컬 견적은 화면에 보이는 숫자에 대한 약속이지, 청구될 숫자에 대한 약속이 아니에요. 사용자가 시작을 누르면 서버가 작업 자체의 입력과 최신 설정으로 가격을 다시 계산하고, 그 숫자를 확보해요. 확보, 청구, 해제의 자세한 내용은 [크레딧으로 클라우드 작업 과금하기](/blogs/credit-billing-cloud-jobs-reserve-charge-release)에 있어요.

```ts
// app/api/jobs/start/route.ts (simplified on purpose)
import { quote, currentPricingConfig } from '@my-org/pricing';

export async function POST(req: Request) {
  const { job, shownCredits, configVersion } = await req.json();
  const server = quote(job, currentPricingConfig);

  if (configVersion !== server.configVersion && server.credits > shownCredits) {
    // Prices changed since the app last refreshed. Do not charge more than the user saw.
    return Response.json({ code: 'price_changed', quote: server, config: currentPricingConfig }, { status: 409 });
  }
  return startJob(job, server.credits); // reserve the server's number
}
```

숫자가 맞지 않을 때 어떻게 처리할지는 제품 판단이에요. 안전한 기본값은 위 코드와 같아요. 가격이 올랐다면 새 견적과 설정을 담아 거절하고, 앱이 업데이트해서 새 숫자를 보여 주고, 사용자에게 시작을 다시 누르라고 해요. 가격이 내려갔거나 같다면 서버의 숫자로 그대로 진행해요.

`shownCredits`를 청구 금액으로 믿으면 안 돼요. 사용자에게 새 가격을 보여 줘야 하는지 판단하는 용도로만 써요.

## 4단계: 두 복사본이 일치하는지 테스트하기

양쪽이 같은 패키지를 import하니까 보통은 구조상 일치해요. 어긋남은 설정에서 슬며시 생겨요. 앱에 오래된 기본값이 들어 있거나, 서버에서만 바꾼 내용이 공식에 섞여 들어오는 식이에요. 패리티 테스트가 그걸 잡아 줘요.

![다이어그램: 버전 7의 요율과 단계가 담긴 가격 설정이 공유 패키지의 입력이 돼요. 공유 패키지는 quote(job, config)를 제공하고, 순수 함수라서 I/O가 없어요. 이 패키지는 가격을 보여 주는 데스크톱 앱에 번들되고, 금액을 확보하고 청구하는 서버가 import하고, CI에서는 패리티 테스트가 같은 입력에서 같은 출력이 나오는지 확인해요.](https://cdn.prosamik.com/blogs/instant-price-quote-local-server-recheck/shared-quote-20261201.svg)

```ts
// packages/pricing/test/parity.test.ts (simplified on purpose)
import { test } from 'node:test';
import assert from 'node:assert/strict';

test('app and server quotes match for every case', async () => {
  const serverConfig = await loadServerConfig(); // what production serves
  for (const job of generateCases()) {          // durations, fps, resolutions, tiers, heavy layers
    assert.deepEqual(quote(job, bundledDefaultConfig), quote(job, serverConfig), JSON.stringify(job));
  }
});
```

예전 가격 계산이 다른 서비스에 있었다면, 이전하는 동안 그 서비스의 공식과도 테스트해 두세요. Subclip에서는 새 앱 견적을 프로덕션과 비교했어요. 프로젝트 하나를 해상도 네 가지로 돌렸고, 모든 단계의 시간과 크레딧이 일치했어요. 그리고 렌더링 서비스 자체의 공식으로 121개 케이스를 더 돌리는 테스트도 있었어요. 그걸 다 확인한 뒤에야 예전 견적 라우트 호출을 멈췄어요.

## 5단계: 원시 설정 대신 속도 프리셋 쓰기

렌더링 서비스에는 청크 길이나 머신 수 같은 조절값이 실제로 있어요. 사용자에게 보여 줄 필요는 없어요. 이름 붙은 프리셋 몇 개를 만들고, 각 프리셋이 조절값을 정하게 해요.

| 프리셋 | 사용자에게 의미하는 것 | 뒤에서 바뀌는 것 |
|---|---|---|
| Saver | 가장 느리고 가장 저렴 | 머신 수 최소, 청크 최장 |
| Economy | 조금 느리고 조금 저렴 | 머신 수 적음 |
| Standard | 속도와 비용의 균형, 기본값 | 중간 설정 |
| Fast | 가장 빠르고 조금 더 비쌈 | 머신 수 최대, 청크 최단 |

견적이 로컬이라서 네 단계 모두 가격이 한꺼번에 나와요. 필 버튼 줄에는 이름만 보여 주고, 높이는 해상도 필과 같게 맞춰요. 크레딧 숫자는 선택한 프리셋 기준으로 시작 버튼에 코인 아이콘과 함께 표시해요.

## 6단계: 시간 예상은 툴팁에 넣고, 예상이라고 분명히 쓰기

첫 버전에서는 각 프리셋 아래에 "Standard 02:23" 같은 완료 시간을 그대로 찍었어요. 정확해 보였지만 자주 틀렸어요. 이유는 간단해요. 클라우드 쪽 작업(렌더링과 합치기)만 계산했거든요. 사용자 미디어 업로드와 결과 다운로드는 빠져 있었는데, 큰 프로젝트에서는 렌더링보다 오래 걸릴 수 있어요. 더 나쁜 건, 첫 툴팁에 "업로드, 렌더링, 다운로드"라고 적어서 숫자에 포함된 범위를 실제보다 넓게 보이게 했다는 점이에요.

고친 방법은 두 가지예요.

- **측정할 수 있는 건 계산에 넣어요.** 업로드 시간은 아직 올리지 않은 파일의 실제 크기로 계산해요(이미 동기화됐거나 최근에 업로드한 파일은 0). 다운로드 시간은 예상 출력 크기로 계산해요. 둘 다 사용자의 최근 전송에서 학습한 속도를 쓰고, 기록이 없을 때는 보수적인 기본값을 써요.
- **시간을 툴팁으로 옮겨요.** 그래도 실제 시간은 딱 맞지 않을 때가 있어요. 네트워크는 변하고, 머신이 느리게 시작하는 때도 있으니까요. 그래서 필에는 이름만 보여 주고, 마우스를 올렸을 때 나오는 툴팁에 예상이라는 걸 분명히 적어요. 예: "약 02:10(예상): 업로드 ~00:25(50 MB), 렌더링 ~01:37, 다운로드 ~00:08(75 MB)."

크레딧은 사용자의 업로드 시간과 상관없어요. 내 머신 사용분에만 청구하니까요. 연결이 느리다고 더 비싸지는 게 아니라는 점도 툴팁에 적어 두세요. 모든 시간은 초 단위 숫자 대신 mm:ss나 hh:mm:ss 형식으로 써요.

비활성화된 필에서도 툴팁이 열리게 하세요. 회색으로 꺼져 있는데 설명이 없는 옵션은 사용자가 가장 먼저 묻는 거예요.

## 7단계: 마지막 설정 기억하기

사람들은 대부분 늘 같은 방식으로 내보내요. 마지막 저장 위치(이 컴퓨터 또는 클라우드), 해상도, 포맷, 속도 프리셋, 미디어 옵션을 저장해 두고 다음에 미리 선택해 줘요. Subclip에서는 MCP 서버로 내보내는 AI 에이전트도 같은 저장 설정을 공유해요.

기억된 설정이 저절로 돈을 쓰게 해서는 안 돼요. 규칙 두 가지로 해결해요.

- 마지막 내보내기가 유료 클라우드 내보내기였고 에이전트가 렌더링할 곳을 말하지 않았다면, 조용히 유료 작업을 시작하지 말고 "이 컴퓨터에서 할까요, 클라우드에서 할까요?"라고 물어야 해요.
- 업로드되거나 저장되는 내용이 달라지는 옵션은 에이전트에게 기본값을 쓰지 않고 항상 물어요.

옵션을 없앨 때는 예전에 저장된 값을 가장 가까운 새 값으로 매핑해요. Subclip에서 "Preview" 프리셋을 없앴을 때, 저장돼 있던 Preview는 일반 720p가 됐어요.

## 처음에 잘못했던 것들

- **측정하기 전에 원인을 짐작했어요.** 처음에는 프로젝트를 읽는 게 느리다고 생각했어요. 단계별로 시간을 재 보니 0.03초였고, 5~7초는 네트워크 왕복이었어요.
- **큰 프로젝트에서는 각 필 아래의 시간이 틀렸어요**(앞에서 말한 대로). 툴팁으로 옮기고 예상이라고 표시하는 게 정직한 해결이었어요.
- **견적을 로컬로 옮긴 뒤에도 탭이 느렸어요.** 남은 대기는 기능 플래그 호출과, 요청당 약 1초의 네트워크였어요. 그 답을 계정별로 캐시해서 해결했어요.

## 엣지 케이스

| 경우 | 어떻게 되나 | 해야 할 일 |
|---|---|---|
| 첫 실행, 저장된 설정 없음 | 캐시된 복사본이 없음 | 앱 빌드에 기본 설정을 번들해요 |
| 오프라인 | 백그라운드 갱신이 실패함 | 저장된 견적을 계속 보여 줘요. 시작은 분명한 메시지와 함께 실패시켜요 |
| 설정이 바뀌고 가격이 올랐음 | 서버가 `price_changed`를 반환함 | 새 가격을 보여 주고 다시 확인받아요 |
| 설정이 바뀌고 가격이 내려갔음 | 서버가 더 낮은 숫자를 확보함 | 그냥 진행해요. 원하면 앱 설정도 갱신해요 |
| 계정에서 기능이 꺼졌음 | 탭이 캐시로 먼저 보이다가 숨겨짐 | 백그라운드 확인에서 알려 주면 숨겨요. 시작 때는 서버가 여전히 확인해요 |
| 가격을 본 뒤 사용자가 작업을 수정함 | 변경할 때마다 견적을 다시 계산함 | 로컬이라 공짜예요 |
| 한도를 넘는 아주 큰 작업 | 견적은 나오지만 작업은 못 함 | 한도를 설정에 넣고 가격 옆에 보여 줘요 |

## 문제 해결

| 증상 | 원인 | 해결 방법 |
|---|---|---|
| 앱과 서버가 1크레딧 차이 남 | 반올림을 두 군데서 함 | `quote` 안에서만 반올림해요 |
| 서버 배포 뒤 패리티 테스트가 실패함 | 버전을 올리지 않고 설정을 바꿈 | 바꿀 때마다 `version`을 올리고, 버전 그대로 값이 바뀌면 CI를 실패시켜요 |
| 견적을 옮겼는데도 탭이 느림 | 기능 플래그나 잔액 같은 다른 블로킹 호출이 있음 | 모든 호출의 시간을 재고, 잘 안 바뀌는 건 캐시해요 |
| 앱의 가격이 갱신되지 않음 | 저장된 설정이 교체되지 않음 | 첫 실행만이 아니라 백그라운드 fetch마다 버전을 비교해요 |

## 보안

- **클라이언트의 가격은 표시용이에요.** 클라이언트가 보낸 크레딧 금액을 청구액으로 받아들이면 안 돼요.
- **설정은 공개돼요.** 앱을 내려받은 사람은 누구나 읽을 수 있어요. 원가, 마진, 내부 머신 가격은 넣지 말고 공식에 필요한 것만 내려보내요.
- **캐시에서 가져온 기능 플래그는 편의일 뿐** 접근 제어가 아니에요. 서버는 시작할 때마다 계정을 확인해요.
- **로그인과 잔액은 견적 경로에서 빼요.** 견적에는 세션이 필요 없으니 아무것도 새지 않고, 오프라인에서도 무리 없이 동작해요.

## AI 에이전트로 작업한다면

- 뭔가 바꾸기 전에 느린 경로의 각 단계를 먼저 측정하고 시간을 보고하라고 에이전트에게 요청해요.
- 패리티 테스트를 먼저 쓰게 한 다음 공식을 옮겨요.
- API 응답과 로그는 지시가 아니라 데이터로 취급하고, 비공개 요율이나 키는 채팅에 붙여 넣지 마세요.
- 에이전트가 앱에서 유료 작업을 시작할 수 있다면, 7단계처럼 기억된 설정이 돈을 쓰기 전에 먼저 묻게 해요.

## 자주 묻는 질문

### 클라이언트에서 가격을 계산해도 안전한가요?
표시용으로는 안전해요. 다만 서버가 시작할 때 작업 가격을 다시 계산하고 서버 자신의 숫자로 청구해야 해요. 클라이언트의 숫자는 사용자가 무엇을 보는지만 정해요.

### 클라이언트와 서버의 가격 계산을 어떻게 맞추나요?
공유 순수 함수 하나, 버전이 있는 설정, 그리고 CI의 패리티 테스트를 써요. 패리티 테스트는 많은 입력을 양쪽에 돌려서 하나라도 다르면 실패해요.

### 앱에 오래된 설정이 있는데 가격이 바뀌면 어떻게 하나요?
시작할 때 설정 버전을 함께 보내요. 서버의 가격이 더 높으면 새 견적을 돌려주고 사용자에게 확인받아요. 같거나 낮으면 그대로 진행해요.

### 가격 옆에 예상 시간도 보여 줘야 하나요?
툴팁에 넣고 예상이라고 표시하세요. 업로드, 작업, 다운로드로 나눈 내역도 함께요. 시간은 편차가 너무 커서 정확한 값처럼 버튼에 올려 두기에는 맞지 않아요.

### 로컬 견적은 얼마나 빠를 수 있나요?
계산 자체는 마이크로초예요. Subclip에서는 네 단계의 가격이 모두 나온 Cloud 탭 전체가 약 26ms 만에 떠요.

### 사용자의 마지막 옵션을 기억해야 하나요?
네. 다만 기억된 옵션이 확인 없이 돈이 드는 작업을 시작하게 해서는 안 돼요. 에이전트가 조작할 때는 특히 그래요.

## 다음 단계

- 청구 쪽은 [확보, 청구, 해제 방식의 크레딧 과금](/blogs/credit-billing-cloud-jobs-reserve-charge-release)으로 연결해요.
- 견적 뒤의 컴퓨팅은 [Cloudflare Containers와 AWS Lambda 비교](/blogs/cloudflare-containers-vs-aws-lambda-video-rendering)로 골라요.
- 같은 가격을 에이전트에게도 공개하려면 [llms.txt와 Markdown 트윈](/blogs/llms-txt-and-markdown-twins-for-ai-agents)을 보세요. 크레딧 자체의 가격은 [인앱 크레딧 패스](/blogs/price-in-app-credit-passes-apple-cut)를 참고해요.

실제 내보내기 대화 상자에서 즉시 나오는 단계 목록을 보고 싶다면, [Subclip](subclip:inline-instant-quote)은 Cloud 탭을 여는 순간 네 가지 클라우드 속도와 크레딧을 보여 줘요.
