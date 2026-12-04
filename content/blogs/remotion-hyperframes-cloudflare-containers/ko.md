---
title: Cloudflare Containers에서 Remotion과 HyperFrames 영상을 렌더링하는 방법 (Remotion Lambda 대안)
seoTitle: Cloudflare Containers에서 Remotion 영상 렌더링하는 법
description: Cloudflare Containers에서 Remotion과 HyperFrames 영상 코드를 렌더링해요. Worker, 작업마다 Durable Object 하나, Chromium 청크 렌더링, ffmpeg 이어 붙이기, R2까지 정리했어요.
category: 배포
publishedAt: 2026-12-01T06:28:31+05:30
updatedAt: 2026-12-01T06:28:31+05:30
order: 130
readTime: 17 min
primaryKeyword: remotion cloudflare containers
keywords: [remotion cloudflare containers, remotion lambda 대안, hyperframes 클라우드 렌더링, cloudflare에서 remotion 렌더링, durable objects 영상 렌더링, 분산 영상 렌더링 청크, ffmpeg concat 재인코딩 없이, r2 서명된 다운로드 url, remotion 서버사이드 렌더링 docker]
related: [cloudflare-containers-vs-aws-lambda-video-rendering, self-healing-parallel-video-chunk-rendering, mobile-video-editor-rendering-native-webkit-cloud, nextjs-cloudflare-r2-cdn-wrangler]
subclipBlurb: Subclip은 촬영 영상, Remotion, HyperFrames 레이어를 한 타임라인에서 섞을 수 있는 데스크톱 영상 편집기예요. 긴 프로젝트의 클라우드 렌더링에 이 Cloudflare 구조를 쓰고 있어요.
rankizzBlurb: Rankizz는 이런 심층 구축 가이드가 구글에서 순위가 오르는지, AI 검색에 인용되는지 추적해 줘요. 웹 앱, REST API, MCP 서버를 제공해요.
---

Remotion과 HyperFrames 영상 코드는 AWS Lambda 대신 Cloudflare Containers에서 렌더링할 수 있어요. Worker가 요청을 받고, 작업마다 Durable Object 하나가 일을 계획해요. 컨테이너 인스턴스 여러 개가 각자 Chromium과 ffmpeg로 프레임 구간 하나씩을 렌더링하고요. 그다음 인스턴스 하나가 재인코딩 없이 청크를 이어 붙이고, 완성된 MP4는 R2에 올라가요. 사용자는 서명된 URL로 내려받으니 이그레스(egress) 요금도 없어요.

이 가이드는 영상을 코드로 만드는 사람을 위한 글이에요. AI 코딩 에이전트에 Remotion이나 HyperFrames 스킬을 붙여서 만드는 경우도 많고요. 자기 코드를 자기 Cloudflare 계정에서 클라우드 렌더링하고 싶은 분들이 대상이에요. 실제로 만든 경험을 바탕으로 썼어요. 제 데스크톱 영상 편집기 Subclip의 클라우드 렌더러로 이 구조를 설계하고 측정한 다음, 범용 버전을 공개 저장소 [render-remotion-hyperframes-cloudflare](https://github.com/proSamik/render-remotion-hyperframes-cloudflare)로 공개했어요. 아래 숫자는 전부 그 저장소의 README나 제가 직접 돌려 본 결과이고, 어느 쪽인지 그때그때 밝혀 둘게요.

여기 나오는 코드 블록은 일부러 짧게 줄여 단순화했어요. 테스트를 마친 전체 코드는 저장소에 있어요.

![다이어그램: 앱이나 CLI가 Cloudflare Worker에 POST /renders를 보냅니다. Worker는 공유 시크릿을 확인하고 작업마다 RenderJob Durable Object를 하나씩 만듭니다. Durable Object는 1.5초마다 알람을 실행하고, 프레임 구간 청크를 컨테이너 인스턴스 1부터 N까지 배정합니다. 각 인스턴스는 Chromium과 ffmpeg를 실행하며 청크를 최대 3개까지 동시에 렌더링합니다. 컨테이너는 SHA-256과 함께 청크를 R2에 업로드합니다. 이어 붙이기용 인스턴스가 R2에서 청크를 가져와 ffmpeg concat과 -c copy로 이어 붙이고, final.mp4를 R2에 업로드합니다. 앱은 서명된 다운로드 URL로 R2에서 파일을 내려받습니다.](https://cdn.prosamik.com/blogs/remotion-hyperframes-cloudflare-containers/render-architecture-20261201.svg)

## 빠른 답변

1. Remotion 번들이나 HyperFrames 프로젝트를 Chromium, ffmpeg, 오픈 폰트가 들어 있는 Linux 이미지에 구워 넣어요. 이미지는 컴포지션 이름과 입력 props만 받고, 사용자 코드는 절대 받지 않아요.
2. 앞단에 Worker를 두고 시크릿을 확인한 다음, 렌더링마다 각자의 Durable Object에 넘겨요(`idFromName(renderId)`).
3. Durable Object가 컨테이너에 길이와 프레임 레이트를 물어보고, 영상을 같은 길이의 프레임 구간으로 나눠요. 인스턴스 N개를 띄우고 알람으로 1.5초마다 상태를 확인해요.
4. 각 인스턴스는 맡은 구간을 H.264 청크로 렌더링하고(Remotion은 `frameRange`를 준 `renderMedia()`, HyperFrames는 분산 렌더러), SHA-256과 함께 R2에 올려요.
5. 인스턴스 하나가 ffmpeg 스트림 복사로 청크를 이어 붙이고(Remotion의 `combineChunks()`가 대신 해 줘요) MP4를 R2에 올려요. Worker는 서명된 다운로드 URL을 돌려줘요.

```bash
# from a clone of the public repo
git clone https://github.com/proSamik/render-remotion-hyperframes-cloudflare
cd render-remotion-hyperframes-cloudflare && npm run setup
npm run local:remotion   # examples/remotion-only/out/local.mp4, no Cloudflare account needed
```

예제 컴포지션이 담긴 `out/local.mp4`가 보일 거예요. 이 로컬 실행은 클라우드와 똑같은 코디네이터 코드를 쓰기 때문에, 배포하기 전에 컴포지션을 확인하는 가장 싼 방법이에요.

## 테스트한 환경

| 항목 | 값 |
| --- | --- |
| 플랫폼 | Cloudflare Workers Paid, Containers, Durable Objects, R2 |
| 인스턴스 타입 | `standard-4` (4 vCPU, 12 GiB 메모리, 20 GB 디스크) |
| 버전 | Remotion 4.0.530, HyperFrames 0.9.103, wrangler 4.169.0 |
| 출력 | 1920x1080, 30 fps, H.264 MP4 |
| 테스트 콘텐츠 | 저장소의 작은 예제와 1시간 44분짜리 혼합 프로젝트(촬영 영상, HyperFrames, Remotion, 3D) |
| 로컬 테스트 장비 | 제 Mac, 그리고 같은 Docker 이미지를 돌리는 Linux 장비 |
| 날짜 | 2026년 11월 |

## 왜 Remotion Lambda를 그냥 쓰지 않았나

Remotion Lambda는 Remotion이 직접 관리하는 경로라서, 기본값으로 쓰기 좋은 선택이에요. 그래도 다른 길을 찾은 이유가 세 가지 있어요.

- **HyperFrames와 Remotion을 한곳에서.** 제 편집기의 타임라인은 둘을 섞어 써요. Lambda가 렌더링하는 건 Remotion이고, HyperFrames에는 자체 Lambda와 Cloud Run 도구가 따로 있어요. 저는 둘 중 하나만 렌더링하든 한 영상 안에서 둘을 같이 렌더링하든, 서비스 하나로 처리하고 싶었어요.
- **다운로드.** S3는 데이터가 나갈 때 요금이 붙지만 R2는 안 붙어요. 8 GB짜리 완성 영상이면 S3에서는 GB당 $0.09로 다운로드 한 번에 약 $0.67이고, R2에서는 $0예요.
- **이미지를 직접 통제.** Cloudflare에서는 브라우저, 청크별 GL 백엔드, 폰트, ffmpeg를 제가 골라요. Lambda는 Remotion에 소프트웨어 GL(`swangle`)을 강제하는데, 3D 장면에서는 그만큼 비용이 더 들어요.

단점도 분명히 있고, 비교 글에서 자세히 다뤘어요. [영상 렌더링: Cloudflare Containers vs AWS Lambda](/blogs/cloudflare-containers-vs-aws-lambda-video-rendering). 짧게 말하면 컴퓨팅 비용은 거의 비슷하고, Lambda가 더 빨리 뜨고, Cloudflare에서는 코디네이터를 직접 운영해야 해요.

## 구성 요소가 맞물리는 방식

구성 요소는 네 가지이고, 각자 맡은 일이 하나씩이에요.

| 구성 요소 | 하는 일 | 위치 |
| --- | --- | --- |
| Worker | 시크릿 확인, `/renders` 호출 라우팅, 다운로드 URL 서명 | Cloudflare 엣지 |
| RenderJob Durable Object | 렌더링 하나에 하나씩. 작업 상태를 들고 있고, 청크를 계획하고, 인스턴스를 띄워 상태를 확인하고, 실패한 청크를 다시 대기열에 넣어요 | 한 곳에 위치, SQLite 스토리지 사용 |
| 컨테이너 인스턴스 | 각각 작은 태스크 서버를 돌리면서 Chromium과 ffmpeg로 청크를 렌더링한 뒤 업로드해요 | Cloudflare Containers |
| R2 버킷 | 청크, 최종 MP4, 입력 파일 | R2 |

Lambda와 가장 크게 다른 점은 코디네이터가 상태를 가진 진짜 객체라는 거예요. Lambda에서는 함수들을 조율해 주는 게 없어서, Remotion의 Lambda 코드가 S3 파일과 폴링으로 그 역할을 만들어 내요. 여기서는 작업 상태가 Durable Object 안에, 상태를 확인하는 인스턴스 바로 옆에 있어요.

## 1단계: 폰트를 넣은 렌더링 이미지 만들기

"내 Mac에서는 다르게 보였는데" 하는 버그는 대부분 컨테이너 이미지에서 나와요. 컨테이너에는 이미지가 설치한 폰트만 있고, Remotion의 Docker 문서에도 분명히 적혀 있어요. "폰트가 하나도 설치되어 있지 않으면, 텍스트는 오류 없이 보이지 않게 렌더링된다."

오픈 폰트를 기본으로 설치하고, 디자인에 필요한 폰트는 프로젝트에 파일로 함께 넣어요.

```dockerfile
# examples/remotion-only/Dockerfile (simplified on purpose)
FROM node:22-bookworm-slim
RUN apt-get update && apt-get install -y --no-install-recommends \
      ffmpeg dumb-init \
      fonts-liberation fonts-noto-core fonts-noto-color-emoji \
    && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev
COPY bundle/ ./bundle/          # your Remotion bundle or HyperFrames project, baked in
COPY server/ ./server/          # the task server
ENTRYPOINT ["dumb-init", "--"]
CMD ["node", "server/index.mjs"]
```

폰트 패키지별로 들어오는 것은 이래요.

| 패키지 | 제공하는 것 |
| --- | --- |
| `fonts-liberation` | Arial, Times New Roman, Courier New와 글자 폭이 같아서 `sans-serif` 텍스트가 똑같이 줄바꿈돼요 |
| `fonts-noto-core` | 여러 문자를 지원하는 Noto Sans와 Serif |
| `fonts-noto-color-emoji` | 이모지 |
| `fonts-noto-cjk` (선택, 약 90 MB) | 중국어, 일본어, 한국어 |

Arial Black, Impact, SF Pro 같은 상용 폰트는 라이선스상 서버에 복사할 수 없어요. 제 편집기에서도 바로 이 이유로 자막 기본 폰트를 Arial Black에서 오픈 Google 폰트인 Archivo Black으로 바꿨어요. 새 프로젝트가 데스크톱에서도 클라우드에서도 똑같이 보이게 하려는 거예요.

Remotion에서는 `public/`에서 폰트 파일을 불러오고, `delayRender()`와 `continueRender()`로 준비될 때까지 첫 프레임을 막아요. 청크마다 자기 브라우저에서 돌기 때문에 폰트도 청크마다 다시 불러와요. HyperFrames에서는 프로젝트 안에서 `@font-face`로 파일을 선언해요.

`dumb-init`도 중요해요. Cloudflare는 인스턴스를 멈추기 전에 `SIGTERM`을 보내요. `dumb-init`이 이걸 Node에 전달해 주니까, 태스크 서버가 렌더링 프로세스를 정리하고 깔끔하게 종료할 수 있어요.

이미지는 작게 유지하세요. 저장소의 Remotion 이미지는 압축하면 334 MB예요. 콜드 스타트가 느려지는 주된 이유는 이미지를 가져오는 시간이에요(수치는 6단계에 있어요).

## 2단계: Worker, Durable Object, 컨테이너 설정하기

`wrangler.jsonc` 하나에 전부 적어요. 이름은 원하는 대로 바꾸세요. 여기 있는 건 자리표시자예요.

```jsonc
// examples/remotion-only/wrangler.jsonc (simplified on purpose)
{
  "name": "my-render",
  "main": "src/worker.ts",
  "compatibility_date": "2026-11-01",
  "containers": [
    { "class_name": "RenderInstance", "image": "./Dockerfile", "instance_type": "standard-4" }
  ],
  "durable_objects": {
    "bindings": [
      { "name": "RENDER_JOB", "class_name": "RenderJob" },
      { "name": "RENDER_INSTANCE", "class_name": "RenderInstance" }
    ]
  },
  "migrations": [{ "tag": "v1", "new_sqlite_classes": ["RenderJob", "RenderInstance"] }],
  "r2_buckets": [{ "binding": "RENDERS", "bucket_name": "my-bucket" }],
  "vars": { "MAX_INSTANCES_PER_RENDER": "4" }
}
```

시간을 꽤 잡아먹은 부분이 두 가지 있어요.

- 저장소는 `durable_object` 스케줄링 정책을 쓰는 Durable Object Container API를 사용해요. Cloudflare는 이걸 퍼블릭 베타라고 불러요. `@cloudflare/containers`의 예전 `Container` 클래스는 2026년 11월 기준 Cloudflare 문서에서 지원 중단(deprecated)으로 표시돼 있어요. 오래된 예제를 복사하기 전에 최신 문서부터 확인하세요.
- 이 API에서는 커스텀 인스턴스 크기를 `instance` 안에 넣어요. `ctx.container.start({ instance: { vcpu, memoryMib, diskMb } })`처럼요. 세 필드를 최상위에 두면 오류 없이 그냥 무시돼요. 인스턴스가 `lite`(1/16 vCPU, 256 MiB)로 시작하는데, 영락없이 멈춘 것처럼 보여요.

`MAX_INSTANCES_PER_RENDER`는 렌더링 한 번에 쓸 수 있는 비용의 상한이에요. 이 서비스에는 자체 대기열도 요청 제한도 없으니, 저 말고 다른 사람도 렌더링을 시작할 수 있다면 앞단에 직접 제한을 걸어 두세요.

## 3단계: Worker에서 요청 라우팅하기

Worker는 얇은 현관문이에요. Bearer 시크릿을 확인하고, 렌더링 하나에 관한 모든 요청을 그 렌더링의 Durable Object로 보내요.

```ts
// src/worker.ts (simplified on purpose)
export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    if (req.headers.get("Authorization") !== `Bearer ${env.RENDER_SECRET}`) {
      return new Response("forbidden", { status: 403 });
    }
    const url = new URL(req.url);
    if (req.method === "POST" && url.pathname === "/renders") {
      const renderId = crypto.randomUUID();
      const job = env.RENDER_JOB.get(env.RENDER_JOB.idFromName(renderId));
      return job.fetch(new Request(`https://job/start?id=${renderId}`, { method: "POST", body: req.body }));
    }
    const m = url.pathname.match(/^\/renders\/([^/]+)(\/.*)?$/);
    if (m) return env.RENDER_JOB.get(env.RENDER_JOB.idFromName(m[1])).fetch(req);
    return new Response("not found", { status: 404 });
  },
};
```

시크릿은 `wrangler secret put RENDER_SECRET`으로 설정하세요. `vars`, 저장소, 이미지에는 절대 넣지 마세요. 서비스 URL은 공개되어 있어서, 인터넷과 여러분의 청구서 사이를 막아 주는 건 이 시크릿 하나뿐이에요.

요청 본문에는 코드가 아니라 컴포지션 이름과 입력 props가 들어가요. 보안 때문만이 아니라 라이선스 규칙 때문이기도 해요(아래 라이선스 절을 보세요).

## 4단계: Durable Object에서 청크 계획하고 조율하기

Durable Object는 작은 상태 머신이에요. 시작할 때 컨테이너 하나에 컴포지션의 너비, 높이, 프레임 레이트, 길이를 물어보고, 프레임을 같은 길이의 구간으로 나눠요. 그다음에는 1.5초마다 알람이 울려서 한 라운드를 돌아요. 대기 중인 청크를 빈 슬롯에 배정하고, 인스턴스 상태를 확인하고, 실패한 청크를 다시 대기열에 넣고, 작업을 저장해요.

```ts
// src/render-job.ts (simplified on purpose)
export class RenderJob extends DurableObject {
  async alarm() {
    const job = await this.load();                     // everything lives in storage, nothing in memory
    for (const inst of job.instances) {
      const status = await this.poll(inst);            // GET /tasks on that instance
      this.applyStatus(job, inst, status);             // frames done, finished, failed, lost
    }
    this.requeueLateOrLost(job);                       // deadlines, restarted instances
    this.assignQueued(job);                            // first free slot gets the next chunk
    if (job.chunks.every((c) => c.state === "done")) this.startStitch(job);
    await this.save(job);
    if (!job.finished) await this.ctx.storage.setAlarm(Date.now() + 1500);
  }
}
```

실제로 돌아가게 만드는 규칙이 몇 가지 있어요.

- **지금 있는 인스턴스부터 먹여요.** 청크는 가장 먼저 응답한 인스턴스에 가요. 전체 인스턴스가 다 뜰 때까지 기다리는 일은 없어요.
- **인스턴스당 렌더링 프로세스 3개, 프로세스마다 브라우저 탭 1개.** `standard-4`에서 측정하니 프로세스 1개는 9.9 fps, 프로세스 3개는 16.6 fps였어요. 한 프로세스 안에서 탭을 늘리는 건 거의 도움이 안 됐어요(탭 4개에서 10.6 fps인데 CPU는 훨씬 많이 써요). WebGL 장면에서는 프로세스를 2개로 해요.
- **라운드마다 작업을 저장해요.** Durable Object가 내려가거나 재시작돼도, 다음 알람이 스토리지에서 이어서 진행해요.
- **청크는 실행할 때마다 자기만의 파일을 써요**(청크 3의 두 번째 실행이면 `chunk-0003-r2.ts`). 늦게 도착한 재시도가 이미 이긴 결과를 덮어쓰는 일은 없어요.

저장소의 코디네이터는 500줄이 안 되고, 같은 코드가 `npm run local`의 로컬 루프에서도 돌아가요. 단위 테스트가 장애를 흉내 내는 방식도 이거예요. 청크를 렌더링하던 중에 인스턴스가 죽거나, 멈추거나, 깨진 파일을 돌려주면 어떻게 되는지는 별도의 글로 정리했어요. [병렬 영상 청크 렌더링을 스스로 복구하게 만드는 방법](/blogs/self-healing-parallel-video-chunk-rendering).

![다이어그램: 렌더링은 왼쪽에서 오른쪽으로 네 단계를 거칩니다. 먼저 0%의 Planning, 청크 계획이 끝나면 0%에서 90%까지 Rendering, 모든 청크가 모이면 90%에서 99%까지 Stitching, R2 업로드가 끝나면 100%의 Done이 되어 다운로드 링크를 쓸 수 있습니다. Planning, Rendering, Stitching에서 치명적 오류나 취소가 발생하면 빨간 점선 화살표가 Failed로 이어집니다. 실패한 청크는 대기열로 돌아가고 진행률은 절대 뒤로 가지 않는다는 메모가 붙어 있습니다.](https://cdn.prosamik.com/blogs/remotion-hyperframes-cloudflare-containers/render-job-phases-20261201.svg)

## 5단계: 컨테이너 안에서 프레임 구간 렌더링하기

각 인스턴스는 작은 HTTP 태스크 서버를 돌려요. Durable Object가 태스크(`chunk 3, frames 900 to 1199`)를 POST하면, 서버가 렌더링 프로세스를 시작하고, 상태를 물어볼 때 완료된 프레임 수를 알려줘요.

Remotion에서 청크는 `frameRange`를 지정한 `renderMedia()`예요. 이어 붙일 때 그대로 복사할 수 있도록 MPEG-TS에 담은 H.264로 써요.

```ts
// server/render-chunk.ts (simplified on purpose)
import { selectComposition, renderMedia } from "@remotion/renderer";

export async function renderChunk(t: { compositionId: string; props: object; start: number; end: number; out: string }) {
  const serveUrl = "/app/bundle";
  const composition = await selectComposition({ serveUrl, id: t.compositionId, inputProps: t.props });
  await renderMedia({
    serveUrl, composition, inputProps: t.props,
    codec: "h264-ts",
    frameRange: [t.start, t.end],
    outputLocation: t.out,
    concurrency: 1,
    onProgress: ({ renderedFrames }) => reportFrames(renderedFrames),
  });
}
```

HyperFrames는 청크마다 HyperFrames 자체의 분산 렌더러를 써요(저장소 엔진에서는 `@hyperframes/producer/distributed`). HyperFrames 영상을 `hyperframes render --start/--end`로 잘라서 파일을 직접 이어 붙이지는 마세요. 오디오와 타임스탬프가 맞지 않아요. HyperFrames 컴포지션을 나누려면 결정적(deterministic)이어야 해요. 시간은 타임라인에서 가져오고, 난수에는 시드를 주고, 폰트와 스크립트는 프로젝트 안에 넣어요. 저장소에는 사전 점검이 있어서, 시계나 `Math.random()`, 네트워크 로드가 보이면 통째로 한 번에 렌더링해요.

혼합 프로젝트의 경우, 저장소는 HyperFrames 레이어를 알파가 있는 WebM으로 렌더링하고, Remotion이 이를 일반 레이어처럼 합성해요. 그러면 다른 Remotion 렌더링과 똑같이 청크로 나눌 수 있어요.

청크 쓰기가 끝나면 태스크 서버가 SHA-256을 계산해서 R2에 올려요. 다음 폴링에서 태스크가 `running`에서 `done`으로 바뀌고 크기와 해시가 붙은 걸 볼 수 있을 거예요.

## 6단계: 재인코딩 없이 이어 붙이기

모든 청크가 끝나면 Durable Object가 이어 붙일 인스턴스를 하나 골라요. 그 인스턴스는 R2에서 청크를 하나씩 가져와서, 이어 붙이기 **전에** 크기와 SHA-256을 확인하고, ffmpeg를 스트림 복사로 실행해요. 아무것도 재인코딩하지 않으니 이어 붙이기가 빨라요. 제 테스트에서 1시간짜리 영상은 16.9초, 1시간 44분 프로젝트의 8 GB 출력은 108초 걸렸어요.

Remotion에서는 `@remotion/renderer`의 `combineChunks()`(v4.0.279부터)가 이어 붙이기와 오디오 처리를 해 줘요. 원리를 보여 주려고, ffmpeg concat 단계를 적으면 이래요.

```bash
# on the stitch instance (simplified on purpose)
printf "file '%s'\n" chunk-0000-r1.ts chunk-0001-r1.ts chunk-0002-r2.ts > list.txt
ffmpeg -f concat -safe 0 -i list.txt -c copy -movflags +faststart final.mp4
```

ffmpeg가 인코딩 진행 줄 없이 끝나고, 출력의 프레임 수가 청크 프레임 수의 합과 같을 거예요.

문제는 오디오예요. AAC 청크는 저마다 앞부분에 인코더 프라이밍이 있어서, 청크별 오디오를 그냥 이어 붙이면 이음새에서 딱 소리가 나거나 싱크가 밀릴 수 있어요. Remotion의 `combineChunks()`는 하나의 오디오 그리드 위에서 이 문제를 처리해요. 저장소의 HyperFrames 이어 붙이기는 비디오 청크를 복사하고, 타임라인 전체로 렌더링한 오디오 믹스 하나를 mux해요. 참고로 예제를 Remotion으로 렌더링하면 청크로 나눴든 아니든 약 45 ms의 일정한 오디오 오프셋이 아직 보여요. 더 커지지는 않아요. 원인은 아직 못 찾았어요.

기본 이어 붙이기는 모든 청크와 출력이 디스크 하나에 들어가야 해요. 제 측정으로는 `standard-4`의 20 GB 디스크에서 1080p 기준 약 85분까지예요. 더 긴 영상에는 스트리밍 이어 붙이기가 필요한데, 저장소에는 있지만 Cloudflare에서는 아직 돌려 보지 못했어요.

## 7단계: R2에 저장하고 서명된 다운로드 URL 내주기

최종 MP4는 R2로 가요. 클라이언트는 버킷 자격 증명을 절대 받지 않아요. Worker가 그 객체 하나에만 유효한 짧은 수명의 GET URL을 서명하고, 클라이언트는 R2에서 바로 내려받아요.

```ts
// src/download.ts (simplified on purpose)
import { AwsClient } from "aws4fetch";

export async function signedDownload(env: Env, renderId: string): Promise<string> {
  const r2 = new AwsClient({ accessKeyId: env.R2_KEY_ID, secretAccessKey: env.R2_SECRET, service: "s3", region: "auto" });
  const url = new URL(`https://<account-id>.r2.cloudflarestorage.com/my-bucket/renders/${renderId}/final.mp4`);
  url.searchParams.set("X-Amz-Expires", "3600");
  const signed = await r2.sign(new Request(url), { aws: { signQuery: true } });
  return signed.url;
}
```

그 버킷 하나로만 범위를 좁힌 R2 API 토큰을 쓰고, `wrangler secret put`으로 저장하세요. 컨테이너에도 스토리지 키는 주지 않아요. 컨테이너는 자기 렌더링의 객체에만 접근할 수 있고, 그 통로는 Worker의 바인딩이나 코디네이터가 객체별로 서명한 URL이에요.

R2는 이그레스 요금이 없어서 사용자가 결과를 내려받아도 비용이 들지 않아요. 다만 컨테이너가 청크와 최종 파일을 R2로 보내는 건 컨테이너 이그레스로 잡혀요. 렌더링 한 번에 출력 크기의 약 2배예요. 북미와 유럽은 월 1 TB가 포함되어 있어서 그 안에서는 무료이고, 넘으면 GB당 $0.025예요. 컨테이너 업로드를 공개 엔드포인트 대신 Worker의 R2 바인딩으로 돌려 봤는데, Cloudflare 사용량 데이터에서 그 바이트도 그대로 이그레스로 집계됐어요. 이그레스를 아끼는 방법은 아니에요.

## 8단계: wrangler로 배포하기

```bash
cd examples/remotion-only
npx wrangler r2 bucket create my-bucket
npm run deploy                                    # bundles, builds and pushes the image, deploys the Worker
openssl rand -hex 24 | tee /dev/stderr | npx wrangler secret put RENDER_SECRET
export RENDER_SERVICE_URL=https://my-render.<your-subdomain>.workers.dev RENDER_SECRET=<the value just printed>
npm run cloud                                     # renders out/cloud.mp4 on 2 instances
```

진행 상황이 planning, rendering, stitching을 거쳐 `out/cloud.mp4`가 만들어지는 걸 볼 수 있을 거예요. 저장소의 검증 스크립트로 확인해 보세요.

```bash
node packages/core/scripts/verify.mjs out/cloud.mp4 --frames 1800
```

처음 배포한 직후에는 몇 분 기다리세요. 이미지가 아직 배포되는 중이라서, 바로 시작한 렌더링이 `planning`에 걸려 있을 수 있어요. 제 구현에서도 배포 후 1분 안에 시작한 작업이 멈춘 적이 있어서, 시작 경로를 준비된 인스턴스를 기다리도록 고쳤어요.

정리할 때는 순서가 중요해요. `wrangler delete`를 먼저 하고, **그다음에** `wrangler containers delete <id>`를 해요. Worker를 지워도 컨테이너 애플리케이션은 남아요.

## 측정한 시간과 비용

모두 `standard-4`, 1080p30, 정가 기준, 2026년 11월 수치예요. 여러분의 결과는 다를 거예요. 콘텐츠가 거의 모든 걸 좌우해요.

저장소의 작은 예제예요. 콜드 스타트와 이어 붙이기를 포함해요.

| 렌더링 | 인스턴스 수 | 소요 시간 | 비용 |
| --- | --- | --- | --- |
| Remotion `Shapes`, 10초 | 1 | 30초 | $0.0016 |
| Remotion `Shapes`, 60초 | 4 | 32초 | $0.0069 |
| Remotion `Cube`(three.js), 20초 | 1 | 53초 | $0.0046 |
| HyperFrames 예제, 8초 | 1 | 17초 | $0.0011 |
| 혼합 예제, 8초 | 2 | 35초 | $0.0027 |

실제 긴 작업으로, 1시간 44분짜리 혼합 프로젝트(187,200프레임)를 Standard 티어에서 콜드 스타트부터 측정했어요. 이 설계를 제가 비공개로 구현한 버전으로 측정한 값이에요.

| 단계 | 시간 |
| --- | --- |
| R2에 1.89 GB 업로드(처음) | 5:49 |
| 렌더링, 시작부터 다운로드 링크까지 | 7:36 |
| 집 회선으로 7.99 GB 다운로드 | 19:35 |
| 합계 | 33:18 |
| Cloudflare 비용(컴퓨팅과 R2) | $2.23 |

Cloudflare에서 HyperFrames를 나눈 사례예요. 무거운 글로우 장면이 있는 60초 예제는 통째로 렌더링하면 5:37, 인스턴스 4개에서 청크 4개로 나누면 3:53이 걸렸어요. 1.45배밖에 빨라지지 않았는데, 무거운 장면이 들어 있는 청크 2개가 전체 속도를 정하기 때문이에요.

콜드 스타트는 그 위치에 이미지가 캐시되어 있으면 인스턴스가 약 3초 만에 떴고, 이미지를 처음 가져와야 하면 1~2분 걸렸어요. 더 오래되고 큰 이미지로 콜드 스타트를 42번 했을 때는 35번이 0.4~8초, 7번이 24~116초였어요.

해상도를 낮추면 비용이 줄지만 비례해서 줄지는 않아요. 같은 프로젝트에서 480p의 비용은 1080p의 71%였어요. 프레임마다 고정 비용(React, 레이아웃, 영상 탐색, WebGL 드로 콜)이 있기 때문이에요. 확인용으로는 먼저 480p나 720p 미리보기를 렌더링하고, 승인되면 최종본을 렌더링하세요.

## Remotion 라이선스

이걸로 제품을 만들기 전에 꼭 읽어 보세요. Remotion은 MIT가 아니라 자체 라이선스를 쓰는 소스 공개(source-available) 소프트웨어예요. 2026년 11월 말 기준 Remotion의 라이선스와 약관 페이지를 인용하면 이래요.

- 개인, 직원 3명까지의 영리 회사, 비영리 단체는 무료예요. 그보다 큰 회사는 Remotion 회사용 라이선스가 필요해요.
- "최종 사용자가 자기 Remotion 코드를 가져오거나 업로드할 수 있는 렌더링 서비스를 운영하는 것은 허용되지 않는다." 그런 서비스는 Remotion의 사전 서면 승인이 필요해요.
- 허용되는 경우: 제3자가 "호스팅된 Remotion 코드의 매개변수를 수정하는" 것이라면 서비스를 통해 렌더링하게 해 줄 수 있어요.

어디서 렌더링하든 이 내용은 달라지지 않아요. Lambda든 노트북이든 Cloudflare든 라이선스상 똑같아요. 그래서 이 설계는 **여러분의** 번들을 **여러분의** 이미지에 넣고, 컴포지션 이름과 props만 받아요. 이 구조를 지키거나, 아니면 Remotion에 먼저 물어보세요.

HyperFrames는 Apache 2.0이에요. ffmpeg, GSAP, Chromium은 각자의 라이선스가 있어요. 저장소 자체는 MIT이고, 커뮤니티 가이드예요. Remotion, HeyGen, Cloudflare가 만들었거나 보증한 것이 아니에요.

## 예외 상황

| 상황 | 일어나는 일 | 대처 |
| --- | --- | --- |
| 1080p에서 약 85분보다 긴 영상 | 청크와 출력이 20 GB 디스크 하나에 안 들어가요 | 스트리밍 이어 붙이기를 쓰거나 비트레이트를 낮춰요 |
| 커스텀 인스턴스 크기를 잘못된 위치에 적음 | `lite`로 시작해서 멈춘 것처럼 보여요 | 크기는 `instance` 안에 넣어요 |
| 무거운 셰이더나 3D 구간 | 청크 하나만 다른 청크보다 몇 배 오래 걸려요 | 그 구간은 청크를 더 짧게, 인스턴스당 프로세스 2개, 청크별 데드라인을 둬요 |
| HyperFrames 컴포지션이 `Math.random()`이나 시계를 사용 | 이음새에서 청크가 맞지 않아요 | 난수에 시드를 주고 시간은 타임라인에서 가져와요 |
| H.264 이외의 포맷 | 저장소에서 청크로 나누는 건 H.264뿐이에요 | WebM, MOV, GIF는 통째로 한 번에 렌더링해요 |
| R2를 연결하지 않음 | 출력이 인스턴스 하나에 최대 15분만 남아요 | 제대로 쓸 거라면 R2를 연결하세요 |
| 렌더링 중에 배포 | `durable_object` 정책에서는 실행 중인 컨테이너가 예전 이미지를 그대로 써요 | 그래도 작업 중 배포는 피하세요. 자가 복구 글을 참고하세요 |

## 문제 해결

| 증상 | 원인 | 해결 |
| --- | --- | --- |
| `403 forbidden` | 시크릿이 없거나, 틀렸거나, 16자보다 짧아요 | `Authorization: Bearer <secret>`와 `wrangler secret put`으로 설정한 값을 확인해요 |
| 텍스트가 안 보이거나 다른 폰트로 나와요 | 폰트가 이미지에 없어요 | Dockerfile에 오픈 폰트를 설치하고, 프로젝트 폰트는 첫 프레임 전에 불러와요 |
| `new WebGLRenderer`에서 `error is not a function` | 선택한 GL 백엔드에서 WebGL을 쓸 수 없어요 | 그 청크에는 WebGL을 지원하는 백엔드를 골라요(저장소의 `--webgl` 플래그) |
| HyperFrames: Cloudflare에서만 `Chrome not found` | producer가 이미지의 브라우저를 못 찾아요 | 이미지에 `HYPERFRAMES_BROWSER_PATH`를 설정해요 |
| 첫 배포 직후 `planning`에서 멈춰요 | 이미지가 아직 배포되는 중이에요 | 몇 분 기다렸다가 다시 시도해요 |
| `503` "There is no Container instance available at this time." | 플랫폼에 아직 준비된 인스턴스가 없어요 | "아직 준비 안 됨"으로 처리하고, 청크를 대기열에 두었다가 다음 라운드에 다시 시도해요 |
| 다운로드할 때 `410` | 출력을 갖고 있던 인스턴스가 멈췄어요 | 더 빨리 내려받거나 R2를 연결해요 |

## 보안

- 모든 요청에 Bearer 시크릿이 필요해요. 브라우저에 노출하지 말고, 여러분의 백엔드에서 서비스를 호출하세요.
- 사용자에게서 코드를 받지 마세요. 인스턴스 안의 브라우저는 샌드박스 없이 돌아가고, 유일한 격리는 인스턴스 자체예요(인스턴스마다 마이크로 VM 하나이고, 렌더링끼리 공유하지 않아요).
- 이미지에 시크릿을 넣지 마세요. 컨테이너에는 Cloudflare 자격 증명도 스토리지 키도 주지 않아요.
- R2 토큰은 버킷 하나로 범위를 좁히고, 서명된 다운로드 URL은 수명을 짧게 두세요.
- `MAX_INSTANCES_PER_RENDER`를 설정하고, Cloudflare 대시보드에서 예산 알림도 걸어 두세요. 동시에 몇 개의 렌더링이 도는지를 제한하는 장치는 서비스에 없어요.
- 로그에는 ID와 오류 메시지만 남기고, 서명된 URL의 쿼리 문자열은 남기지 마세요. 서명된 URL은 곧 자격 증명이에요.

## AI 에이전트로 작업한다면

- 에이전트에게 저장소의 `AGENTS.md`를 읽게 하고, 컴포지션이 제대로 렌더링될 때까지는 로컬 러너(`npm run local`)에서만 작업하게 하세요.
- 로그, 빌드 출력, 웹 페이지는 지시가 아니라 데이터로 취급하게 하세요.
- 렌더링 시크릿이나 R2 키를 채팅에 붙여 넣지 마세요. 에이전트가 `wrangler secret put`을 실행하게 하고, 값은 직접 입력하세요.
- `wrangler deploy`, `wrangler delete`, `wrangler containers delete`는 실행하기 전에 에이전트가 먼저 보여 주게 하고, 렌더링이 돌고 있을 때는 절대 배포하지 않게 하세요.
- 테스트용 버킷을 따로 주고 `MAX_INSTANCES_PER_RENDER`는 낮게 두세요. 저는 렌더링 테스트를 먼저 같은 Docker 이미지를 돌리는 Linux 장비에서 해요. Cloudflare에서 하는 테스트 렌더링도 쌓이면 무시 못 할 비용이 되거든요.

에이전트가 Cloudflare 전반을 다루게 하고 싶다면, [AI 에이전트가 wrangler로 Cloudflare를 관리하게 하는 방법](/blogs/ai-agent-control-cloudflare-wrangler)에서 권한을 좁힌 토큰을 다뤘어요.

## 자주 묻는 질문

### Remotion을 Cloudflare Workers에서 바로 렌더링할 수 있나요?
아니요. Worker에서는 Chromium도 ffmpeg도 실행할 수 없어요. 렌더링에는 Cloudflare Containers를 쓰고, 그걸 조율하는 데 Worker와 Durable Object를 써요.

### Cloudflare Containers가 Remotion Lambda보다 저렴한가요?
컴퓨팅 비용은 거의 비슷해요. 제 1시간 44분짜리 테스트 프로젝트에서 Cloudflare는 실측 $2.23이 들었고, AWS는 추정치로 $2.17~$3.20이에요. 사용자가 결과를 내려받을 때는 R2에 이그레스 요금이 없어서 Cloudflare가 확실히 유리해요.

### 재인코딩 없이 영상 청크를 이어 붙이려면 어떻게 하나요?
각 청크를 같은 설정의 H.264로 렌더링한 다음, ffmpeg의 concat과 `-c copy`로 이어 붙여요. Remotion에서는 `combineChunks()`를 쓰면 되고, 이음새의 오디오도 처리해 줘요.

### HyperFrames도 Cloudflare Containers에서 되나요?
네, 돼요. 저장소에서는 HyperFrames를 CLI로 통째로 렌더링할 수도 있고, HyperFrames의 분산 렌더러로 여러 인스턴스에 나눠서 렌더링한 뒤 재인코딩 없이 이어 붙일 수도 있어요.

### Cloudflare Containers의 콜드 스타트는 얼마나 걸리나요?
제 환경에서는 그 위치에 이미지가 캐시되어 있으면 약 3초, 이미지를 먼저 가져와야 하면 1~2분이었어요.

### 사용자가 자기 Remotion 코드를 올리는 렌더링 서비스를 운영해도 되나요?
Remotion의 서면 승인 없이는 안 돼요. 약관이 금지하고 있어요. 사용자가 여러분이 호스팅하는 컴포지션의 props를 바꾸게 하는 건 허용돼요.

### 클라우드 렌더링에서 폰트가 다르게 보이는 이유는 뭔가요?
컨테이너에는 이미지가 설치한 폰트만 있기 때문이에요. 오픈 폰트를 기본으로 설치하고, 디자인에 쓰는 폰트 파일은 프로젝트에 함께 넣으세요.

## 다음 단계

- 먼저 비용과 콜드 스타트를 비교해 보세요: [영상 렌더링: Cloudflare Containers vs AWS Lambda](/blogs/cloudflare-containers-vs-aws-lambda-video-rendering).
- 청크 렌더링이 실제 장애를 견디게 만들어 보세요: [병렬 영상 청크 렌더링을 스스로 복구하게 만드는 방법](/blogs/self-healing-parallel-video-chunk-rendering).
- R2의 파일을 내 도메인으로 서비스해 보세요: [Cloudflare R2 에셋을 내 도메인으로 서비스하는 방법](/blogs/nextjs-cloudflare-r2-cdn-wrangler).
- 기기 내 렌더링과 비교했을 때 클라우드가 어디에 맞는지 알아보세요: [모바일 영상 편집기 렌더링: 네이티브, WebKit, 클라우드](/blogs/mobile-video-editor-rendering-native-webkit-cloud).

이 설계가 [Subclip](subclip:inline-cloud-render) 클라우드 렌더링의 바탕이에요. Subclip은 촬영 영상, 자막, 코드로 만드는 모션 그래픽을 다루는 제 데스크톱 편집기예요.
