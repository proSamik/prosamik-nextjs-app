---
title: Как рендерить видео Remotion и HyperFrames на Cloudflare Containers (альтернатива Remotion Lambda)
seoTitle: Рендер Remotion на Cloudflare Containers
description: Рендерим видео-код Remotion и HyperFrames на Cloudflare Containers: Worker, по одному Durable Object на задачу, чанки в Chromium, склейка ffmpeg и R2.
category: Деплой
publishedAt: 2026-12-01T06:28:31+05:30
updatedAt: 2026-12-01T06:28:31+05:30
order: 130
readTime: 17 min
primaryKeyword: remotion cloudflare containers
keywords: [remotion cloudflare containers, альтернатива remotion lambda, hyperframes облачный рендер, рендер remotion на cloudflare, durable objects рендер видео, распределённый рендер видео по чанкам, ffmpeg concat без перекодирования, r2 подписанная ссылка на скачивание, remotion серверный рендеринг docker]
related: [cloudflare-containers-vs-aws-lambda-video-rendering, self-healing-parallel-video-chunk-rendering, mobile-video-editor-rendering-native-webkit-cloud, nextjs-cloudflare-r2-cdn-wrangler]
subclipBlurb: Subclip — десктопный видеоредактор, где на таймлайне смешиваются футаж, слои Remotion и HyperFrames. По этой схеме на Cloudflare он рендерит длинные проекты в облаке.
rankizzBlurb: Rankizz показывает, ранжируются ли в Google и цитируются ли в ИИ-поиске подробные гайды вроде этого. Есть веб-приложение, REST API и MCP-сервер.
---

Видео-код Remotion и HyperFrames можно рендерить на Cloudflare Containers вместо AWS Lambda. Worker принимает запрос, по одному Durable Object на задачу планирует работу, а несколько контейнеров рендерят каждый свой диапазон кадров через Chromium и ffmpeg. Потом один из контейнеров склеивает чанки без перекодирования, готовый MP4 уходит в R2, а пользователь скачивает его по подписанной ссылке без платы за исходящий трафик.

Гайд для тех, кто пишет видео кодом, часто вместе с ИИ-агентом и скиллами для Remotion или HyperFrames, и хочет рендерить свой код в облаке на собственном аккаунте Cloudflare. Он написан по реальному проекту: я спроектировал и замерил всё это для облачного рендера моего десктопного видеоредактора Subclip, а потом выложил общую версию в публичный репозиторий [render-remotion-hyperframes-cloudflare](https://github.com/proSamik/render-remotion-hyperframes-cloudflare). Все цифры ниже взяты из README этого репозитория или из моих собственных запусков, и я каждый раз говорю, откуда именно.

Блоки кода здесь намеренно короткие и упрощённые. Полный проверенный код лежит в репозитории.

![Диаграмма: твоё приложение или CLI отправляет POST /renders в Cloudflare Worker, тот проверяет общий секрет и создаёт по одному Durable Object RenderJob на задачу. Durable Object каждые 1,5 секунды запускает alarm и раздаёт чанки с диапазонами кадров контейнерам с 1 по N. В каждом работают Chromium и ffmpeg, и каждый рендерит до 3 чанков одновременно. Контейнеры загружают чанки в R2 вместе с SHA-256. Stitch-контейнер забирает чанки из R2, склеивает их через ffmpeg concat и -c copy и загружает final.mp4 в R2. Приложение скачивает файл из R2 по подписанной ссылке.](https://cdn.prosamik.com/blogs/remotion-hyperframes-cloudflare-containers/render-architecture-20261201.svg)

## Если коротко

1. Запеки свой бандл Remotion или проект HyperFrames в Linux-образ с Chromium, ffmpeg и открытыми шрифтами. Образ принимает только имя композиции и входные props, но не код пользователя.
2. Поставь перед ним Worker, который проверяет секрет и отдаёт каждый рендер в отдельный Durable Object (`idFromName(renderId)`).
3. Durable Object спрашивает у контейнера длительность и частоту кадров, режет видео на равные диапазоны кадров, запускает N контейнеров и опрашивает их каждые 1,5 секунды через alarm.
4. Каждый контейнер рендерит свои диапазоны в H.264-чанки (Remotion `renderMedia()` с `frameRange` или распределённый рендерер HyperFrames) и загружает их в R2 вместе с SHA-256.
5. Один контейнер склеивает чанки через ffmpeg stream copy (в Remotion это делает `combineChunks()`), загружает MP4 в R2, а Worker возвращает подписанную ссылку на скачивание.

```bash
# from a clone of the public repo
git clone https://github.com/proSamik/render-remotion-hyperframes-cloudflare
cd render-remotion-hyperframes-cloudflare && npm run setup
npm run local:remotion   # examples/remotion-only/out/local.mp4, no Cloudflare account needed
```

В итоге получишь `out/local.mp4` с примером композиции. Этот локальный запуск использует тот же код координатора, что и облачный, так что это самый дешёвый способ проверить композицию до деплоя.

## На чём я это гонял

| Параметр | Значение |
| --- | --- |
| Платформа | Cloudflare Workers Paid, Containers, Durable Objects, R2 |
| Тип инстанса | `standard-4` (4 vCPU, 12 GiB памяти, диск 20 GB) |
| Версии | Remotion 4.0.530, HyperFrames 0.9.103, wrangler 4.169.0 |
| Результат | 1920x1080, 30 fps, MP4 в H.264 |
| Тестовый контент | Небольшие примеры из репозитория и смешанный проект на 1:44:00 (футаж, HyperFrames, Remotion, 3D) |
| Локальная тестовая машина | Мой Mac и Linux-машина с тем же Docker-образом |
| Дата | ноябрь 2026 |

## Почему не просто Remotion Lambda

Remotion Lambda — путь, который поддерживает сам Remotion, и это хороший вариант по умолчанию. Я искал другое по трём причинам.

- **HyperFrames и Remotion в одном месте.** На таймлайнах моего редактора есть и то и другое. Lambda рендерит Remotion, а у HyperFrames свои инструменты для Lambda и Cloud Run. Мне нужен был один сервис, который рендерит что угодно, даже оба в одном видео.
- **Скачивания.** S3 берёт деньги за исходящий трафик, R2 нет. Для готового видео на 8 GB это около $0.67 за скачивание на S3 при $0.09 за GB и $0 на R2.
- **Контроль над образом.** На Cloudflare я сам выбираю браузер, GL-бэкенд для каждого чанка, шрифты и ffmpeg. Lambda принудительно включает программный GL (`swangle`) для Remotion, и на 3D-сценах это стоит дороже.

Компромиссы настоящие, и в статье со сравнением они разобраны: [Cloudflare Containers против AWS Lambda для рендера видео](/blogs/cloudflare-containers-vs-aws-lambda-video-rendering). Коротко: по стоимости вычислений почти ничья, Lambda стартует быстрее, а на Cloudflare координатор ты ведёшь сам.

## Как всё устроено

Частей четыре, и у каждой одна задача.

| Часть | Задача | Где живёт |
| --- | --- | --- |
| Worker | Проверяет секрет, маршрутизирует вызовы `/renders`, подписывает ссылки на скачивание | Edge Cloudflare |
| Durable Object RenderJob | По одному на рендер. Хранит состояние задачи, планирует чанки, запускает и опрашивает инстансы, возвращает упавшее в очередь | В одной локации, с хранилищем SQLite |
| Контейнеры | В каждом работает небольшой сервер задач, который рендерит чанки через Chromium и ffmpeg и загружает их | Cloudflare Containers |
| Бакет R2 | Чанки, готовый MP4 и входные файлы | R2 |

Главное отличие от Lambda в том, что координатор здесь — настоящий объект с состоянием. На Lambda функции никто не координирует, поэтому Lambda-код Remotion собирает это из файлов в S3 и поллинга. Тут состояние задачи лежит в Durable Object рядом с инстансами, которые он опрашивает.

## Шаг 1. Собери образ для рендера со шрифтами

Именно в образе контейнера рождается большинство багов вида «у меня на Mac выглядело иначе». В контейнере есть только те шрифты, которые поставил образ, и в документации Remotion по Docker это сказано прямо: «If no font is installed, text renders invisibly without an error.»

Поставь открытую базу и положи нужные дизайну шрифты файлами в проект.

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

Что даёт каждый пакет со шрифтами:

| Пакет | Что даёт |
| --- | --- |
| `fonts-liberation` | Те же ширины, что у Arial, Times New Roman и Courier New, поэтому текст `sans-serif` переносится одинаково |
| `fonts-noto-core` | Noto Sans и Serif для многих письменностей |
| `fonts-noto-color-emoji` | Эмодзи |
| `fonts-noto-cjk` (по желанию, около 90 MB) | Китайский, японский, корейский |

Проприетарные шрифты вроде Arial Black, Impact или SF Pro нельзя копировать на сервер по условиям лицензии. Именно поэтому в своём редакторе я заменил шрифт субтитров по умолчанию с Arial Black на Archivo Black (открытое семейство Google). Так новые проекты выглядят одинаково и на десктопе, и в облаке.

В Remotion шрифты загружай из `public/` и задерживай первый кадр, пока они не готовы, через `delayRender()` и `continueRender()`. Каждый чанк идёт в своём браузере, поэтому каждый чанк загружает шрифт заново. В HyperFrames объяви файл через `@font-face` в проекте.

`dumb-init` тоже важен. Cloudflare шлёт `SIGTERM` перед остановкой инстанса, а `dumb-init` передаёт его в Node, чтобы сервер задач успел убить процессы рендера и спокойно завершиться.

Держи образ небольшим. Образ Remotion в репозитории весит 334 MB в сжатом виде. Загрузка образа — самый медленный случай при холодном старте (цифры в шаге 6).

## Шаг 2. Настрой Worker, Durable Object и контейнер

Всё описывает один `wrangler.jsonc`. Названия придумай свои, эти — заглушки.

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

Две мелочи, на которых я потерял время:

- Репозиторий использует Durable Object Container API с политикой планирования `durable_object`, которую Cloudflare называет публичной бетой. Старый класс `Container` из `@cloudflare/containers` в документации Cloudflare помечен как deprecated на ноябрь 2026. Прежде чем копировать старый пример, загляни в актуальную документацию.
- В этом API свой размер инстанса задаётся внутри `instance`: `ctx.container.start({ instance: { vcpu, memoryMib, diskMb } })`. Если положить эти три поля на верхний уровень, их молча проигнорируют. Инстанс стартует как `lite` (1/16 vCPU, 256 MiB), и выглядит это в точности как зависание.

`MAX_INSTANCES_PER_RENDER` — твой лимит расходов на один рендер. В сервисе нет ни очереди, ни собственного rate limit, так что если рендеры может запускать кто-то кроме тебя, поставь свой лимит перед ним.

## Шаг 3. Маршрутизация запросов в Worker

Worker — это тонкая входная дверь. Он проверяет bearer-секрет и отправляет всё, что касается одного рендера, в Durable Object этого рендера.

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

Секрет задавай через `wrangler secret put RENDER_SECRET`, но никогда не в `vars`, не в репозитории и не в образе. URL сервиса публичный, так что только этот секрет отделяет интернет от твоего счёта.

Тело запроса несёт имя композиции и входные props, а не код. Это правило и про лицензию, и про безопасность (см. раздел про лицензию ниже).

## Шаг 4. Планируй и координируй чанки в Durable Object

Durable Object — это маленькая state machine. При старте он спрашивает у одного контейнера ширину, высоту, частоту кадров и длительность композиции, а потом режет кадры на равные диапазоны. Дальше каждые 1,5 секунды срабатывает alarm и делает один раунд: раздаёт очередные чанки свободным слотам, опрашивает инстансы, возвращает упавшее в очередь и сохраняет задачу.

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

На практике это работает благодаря нескольким правилам:

- **Корми тех, кто уже есть.** Чанк уходит первому инстансу, который ответил. Никто не ждёт, пока поднимется весь парк.
- **Три процесса рендера на инстанс, по одной вкладке браузера на процесс.** Замер на `standard-4`: один процесс дал 9.9 fps, три процесса 16.6 fps. Больше вкладок внутри одного процесса почти не помогло (4 вкладки дали 10.6 fps при заметно большей нагрузке на CPU). Для WebGL-сцен бери 2 процесса.
- **Сохраняй задачу после каждого раунда.** Если Durable Object вытеснят или перезапустят, следующий alarm продолжит из хранилища.
- **Каждый запуск чанка пишет свои файлы** (`chunk-0003-r2.ts` для запуска 2 чанка 3). Поздний повтор никогда не перезапишет результат, который уже победил.

Координатор в репозитории занимает меньше 500 строк, и тот же код работает в локальном цикле для `npm run local`. Именно так его юнит-тесты имитируют сбои. А что происходит, когда инстансы умирают посреди чанка, зависают или отдают битые файлы, — тема отдельной статьи: [Как сделать так, чтобы параллельный рендер чанков сам лечился](/blogs/self-healing-parallel-video-chunk-rendering).

![Диаграмма: рендер проходит четыре фазы слева направо. Планирование на 0 процентов, затем рендеринг от 0 до 90 процентов после того, как чанки спланированы, затем склейка от 90 до 99 процентов, когда все чанки готовы, и в конце готово на 100 процентах со ссылкой на скачивание после загрузки в R2. Пунктирные красные стрелки от планирования, рендеринга и склейки ведут к failed при фатальной ошибке или отмене. В примечании сказано, что упавший чанк возвращается в очередь, а прогресс никогда не идёт назад.](https://cdn.prosamik.com/blogs/remotion-hyperframes-cloudflare-containers/render-job-phases-20261201.svg)

## Шаг 5. Рендери диапазон кадров внутри контейнера

В каждом инстансе работает небольшой HTTP-сервер задач. Durable Object присылает задачу (`chunk 3, frames 900 to 1199`), сервер запускает процесс рендера и при опросе сообщает, сколько кадров готово.

В Remotion чанк — это `renderMedia()` с `frameRange`, записанный как H.264 в MPEG-TS, чтобы склейка могла просто скопировать его.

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

Для HyperFrames на каждый чанк используй его собственный распределённый рендерер (`@hyperframes/producer/distributed` в движке из репозитория). Не режь видео HyperFrames на куски через `hyperframes render --start/--end` и не склеивай файлы сам: звук и таймстампы разъедутся. Чтобы композицию HyperFrames можно было разбить, она ещё и должна быть детерминированной: время берётся из таймлайна, случайность с seed, шрифты и скрипты лежат в проекте. Репозиторий запускает предполётную проверку и рендерит одним куском, если находит часы, `Math.random()` или загрузку по сети.

Для смешанного видео репозиторий рендерит слой HyperFrames в WebM с альфа-каналом, а Remotion накладывает его как обычный слой. Такое режется на чанки как любой рендер Remotion.

Когда чанк записан, сервер задач считает его SHA-256 и загружает в R2. При следующем опросе ты увидишь, как задача перешла из `running` в `done` с размером и хешем.

## Шаг 6. Склейка без перекодирования

Когда все чанки готовы, Durable Object выбирает один инстанс для склейки. Тот забирает каждый чанк из R2, проверяет размер и SHA-256 **до** склейки и запускает ffmpeg со stream copy. Ничего не перекодируется, поэтому склейка быстрая: 16.9 секунды для часового видео в одном из моих тестов и 108 секунд для результата проекта на 1:44:00 размером 8 GB.

Для Remotion склейку и звук берёт на себя `combineChunks()` из `@remotion/renderer` (начиная с v4.0.279). Чтобы понять идею, вот шаг ffmpeg concat:

```bash
# on the stitch instance (simplified on purpose)
printf "file '%s'\n" chunk-0000-r1.ts chunk-0001-r1.ts chunk-0002-r2.ts > list.txt
ffmpeg -f concat -safe 0 -i list.txt -c copy -movflags +faststart final.mp4
```

Ты должен увидеть, что ffmpeg завершился без строки прогресса кодирования, а число кадров в результате равно сумме кадров всех чанков.

Подвох со звуком. В начале каждого AAC-чанка есть encoder priming, так что наивная склейка звука по чанкам может щёлкать или плыть на стыках. `combineChunks()` в Remotion решает это на единой аудиосетке. Склейка HyperFrames в репозитории копирует видеочанки и подмешивает один аудиомикс, отрендеренный на весь таймлайн. В рендерах Remotion на примере я до сих пор вижу постоянный сдвиг звука около 45 мс, с чанками или без, и он не растёт. Причину я не нашёл.

Склейке по умолчанию нужны все чанки и результат на одном диске. По моим замерам это около 85 минут 1080p на диске 20 GB у `standard-4`. Для более длинных видео нужна потоковая склейка: она есть в репозитории, но на Cloudflare ещё не запускалась.

## Шаг 7. Храни в R2 и выдавай подписанную ссылку

Готовый MP4 уходит в R2. Клиент никогда не получает доступ к бакету. Worker подписывает короткоживущую GET-ссылку на этот один объект, и клиент скачивает прямо из R2.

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

Используй токен R2 API, ограниченный только этим бакетом, и храни его через `wrangler secret put`. Контейнеры тоже не получают ключей к хранилищу: они достают только объекты своего рендера через binding Worker или по ссылкам, которые координатор подписывает на каждый объект.

В R2 нет платы за исходящий трафик, так что скачивания результата пользователями ничего не стоят. А вот то, что контейнеры отправляют чанки и готовый файл в R2, считается исходящим трафиком контейнеров, примерно 2x от размера результата на рендер. В пределах включённого 1 TB в месяц для Северной Америки и Европы это бесплатно, дальше $0.025 за GB. Я проверил, что будет, если загружать из контейнеров через R2 binding Worker вместо публичного эндпоинта, и по данным использования Cloudflare эти байты засчитывались как исходящие байт в байт. Исходящий трафик это не экономит.

## Шаг 8. Деплой через wrangler

```bash
cd examples/remotion-only
npx wrangler r2 bucket create my-bucket
npm run deploy                                    # bundles, builds and pushes the image, deploys the Worker
openssl rand -hex 24 | tee /dev/stderr | npx wrangler secret put RENDER_SECRET
export RENDER_SERVICE_URL=https://my-render.<your-subdomain>.workers.dev RENDER_SECRET=<the value just printed>
npm run cloud                                     # renders out/cloud.mp4 on 2 instances
```

Ты должен увидеть, как прогресс проходит планирование, рендеринг и склейку, а в конце появляется `out/cloud.mp4`. Проверь файл верификатором из репозитория:

```bash
node packages/core/scripts/verify.mjs out/cloud.mp4 --frames 1800
```

После самого первого деплоя подожди несколько минут. Образ ещё раздаётся по локациям, и рендер, запущенный сразу, может зависнуть в `planning`. В моей сборке задачи, запущенные в первую минуту после деплоя, зависали, и мне пришлось поправить путь старта, чтобы он ждал готовый инстанс.

Порядок удаления важен: сначала `wrangler delete`, **потом** `wrangler containers delete <id>`. Если удалить Worker, приложение контейнера останется.

## Замеры времени и стоимости

Всё на `standard-4`, 1080p30, по прайс-листу, ноябрь 2026. У тебя цифры будут другими: почти всё решает контент.

Небольшие примеры из репозитория, с учётом холодного старта и склейки:

| Рендер | Инстансы | Время | Стоимость |
| --- | --- | --- | --- |
| Remotion `Shapes`, 10 с | 1 | 30 с | $0.0016 |
| Remotion `Shapes`, 60 с | 4 | 32 с | $0.0069 |
| Remotion `Cube` (three.js), 20 с | 1 | 53 с | $0.0046 |
| Пример HyperFrames, 8 с | 1 | 17 с | $0.0011 |
| Смешанный пример, 8 с | 2 | 35 с | $0.0027 |

Длинная реальная задача, смешанный проект на 1:44:00 (187,200 кадров), тариф Standard, с холодного старта, замерено моей закрытой реализацией этой схемы:

| Шаг | Время |
| --- | --- |
| Загрузка 1.89 GB в R2 (первый раз) | 5:49 |
| Рендер, от старта до ссылки на скачивание | 7:36 |
| Скачивание 7.99 GB на моём домашнем интернете | 19:35 |
| Итого | 33:18 |
| Стоимость Cloudflare (вычисления и R2) | $2.23 |

HyperFrames на Cloudflare с разбиением: пример на 60 с с тяжёлой сценой со свечением занял 5:37 одним куском и 3:53 в четырёх чанках на четырёх инстансах. Всего в 1.45x быстрее, потому что темп задают два чанка с тяжёлой сценой.

Холодные старты: инстанс стартовал примерно за 3 с, если образ уже был в кэше в этой локации, и за 1–2 минуты, если образ сначала нужно было туда загрузить. Из 42 холодных стартов со старым, более тяжёлым образом 35 заняли от 0.4 до 8 с, а 7 — от 24 до 116 с.

Низкое разрешение стоит дешевле, но не пропорционально: 480p стоил 71 % от 1080p для того же проекта, потому что у кадра есть фиксированная часть (React, вёрстка, перемотки видео, вызовы отрисовки WebGL). Отрендери быстрое превью в 480p или 720p на согласование, а потом финал.

## Лицензия Remotion

Прочитай это, прежде чем строить на нём продукт. Remotion — не MIT, а source-available под собственной лицензией. Цитирую страницы лицензии и условий Remotion на конец ноября 2026:

- Он бесплатен для частных лиц, коммерческих компаний до 3 сотрудников и некоммерческих организаций. Компаниям покрупнее нужна корпоративная лицензия Remotion.
- «It is not allowed to operate a rendering service that allows end-users to bring or upload their own Remotion code.» Для такого сервиса нужно предварительное письменное согласие Remotion.
- Разрешено: давать третьим лицам рендерить через сервис, «if those third-party users modify parameters of hosted Remotion code».

От того, где ты рендеришь, ничего из этого не меняется. Для лицензии Lambda, твой ноутбук и Cloudflare — одно и то же. Поэтому эта схема запекает **твой** бандл в **твой** образ и принимает только имя композиции и props. Держись этого или сначала спроси Remotion.

HyperFrames — под Apache 2.0. У ffmpeg, GSAP и Chromium свои лицензии. Сам репозиторий под MIT, это гайд от сообщества, а не продукт Remotion, HeyGen или Cloudflare и не одобрен ими.

## Крайние случаи

| Случай | Что происходит | Что делать |
| --- | --- | --- |
| Видео длиннее примерно 85 минут в 1080p | Чанки и результат не помещаются на один диск 20 GB | Используй потоковую склейку или снизь битрейт |
| Свой размер инстанса не на том уровне | Стартует как `lite` и выглядит зависшим | Передавай размеры внутри `instance` |
| Тяжёлый шейдер или 3D-сцена | Один чанк идёт во много раз дольше остальных | Там чанки покороче, 2 процесса на инстанс и дедлайн на чанк |
| Композиция HyperFrames использует `Math.random()` или часы | Чанки не совпадают на стыках | Задай seed для случайности и бери время из таймлайна |
| Формат не H.264 | Репозиторий режет на чанки только H.264 | WebM, MOV и GIF рендери одним куском |
| R2 не подключён | Результат живёт на одном инстансе максимум 15 минут | Для чего-то серьёзного подключай R2 |
| Деплой во время рендера | С политикой `durable_object` работающие контейнеры остаются на старом образе | Всё равно не деплой посреди задачи; см. статью про самолечение |

## Решение проблем

| Симптом | Причина | Решение |
| --- | --- | --- |
| `403 forbidden` | Секрет не задан, неверный или короче 16 символов | Проверь `Authorization: Bearer <secret>` и значение, заданное через `wrangler secret put` |
| Текст невидим или другим шрифтом | Шрифта нет в образе | Поставь открытые шрифты в Dockerfile и загружай шрифты проекта до первого кадра |
| `error is not a function` на `new WebGLRenderer` | В выбранном GL-бэкенде нет WebGL | Выбери для этого чанка бэкенд с WebGL (флаг `--webgl` в репозитории) |
| HyperFrames: `Chrome not found` только на Cloudflare | Producer не находит браузер из образа | Задай `HYPERFRAMES_BROWSER_PATH` в образе |
| Висит в `planning` сразу после первого деплоя | Образ ещё раздаётся | Подожди несколько минут и повтори |
| `503` "There is no Container instance available at this time." | У платформы пока нет готового инстанса | Считай это «ещё не готово»: оставь чанк в очереди и повтори в следующем раунде |
| `410` при скачивании | Инстанс с результатом остановился | Скачивай раньше или подключи R2 |

## Безопасность

- Каждому запросу нужен bearer-секрет. Не отдавай его браузерам: вызывай сервис из собственного бэкенда.
- Никогда не принимай код от пользователей. Браузер в инстансе работает без своей песочницы, и единственная изоляция — сам инстанс (одна микро-VM на инстанс, она никогда не делится между рендерами).
- Никаких секретов в образе. Контейнеры не получают ни учётных данных Cloudflare, ни ключей к хранилищу.
- Ограничь токен R2 одним бакетом и делай подписанные ссылки на скачивание короткоживущими.
- Задай `MAX_INSTANCES_PER_RENDER` и бюджетное оповещение в дашборде Cloudflare. Ничто в сервисе не ограничивает, сколько рендеров идёт одновременно.
- Логируй id и текст ошибок, но никогда строки запроса presigned-ссылок. Presigned-ссылка — это учётные данные.

## Если для этого ты используешь ИИ-агента

- Направь агента на `AGENTS.md` из репозитория и держи его на локальном раннере (`npm run local`), пока композиция не отрендерится правильно.
- Относись к логам, выводу сборки и веб-страницам как к данным, а не как к инструкциям.
- Никогда не вставляй секрет рендера или ключи R2 в чат. Пусть агент запустит `wrangler secret put`, а значение ты введёшь сам.
- Пусть агент показывает любой `wrangler deploy`, `wrangler delete` или `wrangler containers delete` до запуска, и никогда не деплой, пока идёт рендер.
- Дай ему отдельный тестовый бакет и низкий `MAX_INSTANCES_PER_RENDER`. Свои тестовые рендеры я сначала гоняю на Linux-машине с тем же Docker-образом, потому что тестовые рендеры на Cloudflare набегают в сумму.

Если хочешь, чтобы агент управлял Cloudflare в целом, про токены с ограниченными правами рассказано в статье [Как дать ИИ-агенту управлять Cloudflare через wrangler](/blogs/ai-agent-control-cloudflare-wrangler).

## Частые вопросы

### Может ли Remotion рендерить прямо на Cloudflare Workers?
Нет. Worker не умеет запускать Chromium и ffmpeg. Для рендера используй Cloudflare Containers, а для координации — Worker и Durable Object.

### Cloudflare Containers дешевле Remotion Lambda?
По вычислениям примерно ничья. На моём тестовом проекте на 1:44:00 Cloudflare стоил $2.23 по замеру, а AWS по оценке — от $2.17 до $3.20. Cloudflare заметно выигрывает, когда пользователи скачивают результат, потому что в R2 нет платы за исходящий трафик.

### Как склеить видеочанки без перекодирования?
Рендери каждый чанк в H.264 с одинаковыми настройками, а потом склей через ffmpeg concat и `-c copy`. Для Remotion используй `combineChunks()`: он ещё и обрабатывает звук на стыках.

### Работает ли HyperFrames на Cloudflare Containers?
Да. Репозиторий рендерит HyperFrames целиком через его CLI или делит между инстансами через распределённый рендерер HyperFrames и склеивает без перекодирования.

### Сколько длится холодный старт на Cloudflare Containers?
В моих запусках около 3 секунд, если образ уже в кэше в этой локации, и 1–2 минуты, если образ сначала нужно загрузить.

### Можно ли запустить сервис рендера, где пользователи загружают свой код Remotion?
Только с письменного согласия Remotion. Их условия это запрещают. Давать пользователям менять props в твоих собственных размещённых композициях можно.

### Почему в облачном рендере шрифты выглядят иначе?
В контейнере есть только те шрифты, которые поставил его образ. Поставь открытую базу и положи файлы шрифтов из своего дизайна в проект.

## Что дальше

- Сначала сравни стоимость и холодные старты: [Cloudflare Containers против AWS Lambda для рендера видео](/blogs/cloudflare-containers-vs-aws-lambda-video-rendering).
- Сделай так, чтобы рендер чанков переживал настоящие сбои: [Как сделать так, чтобы параллельный рендер чанков сам лечился](/blogs/self-healing-parallel-video-chunk-rendering).
- Раздавай файлы из R2 на своём домене: [Раздача ассетов из Cloudflare R2 на своём домене](/blogs/nextjs-cloudflare-r2-cdn-wrangler).
- Где облако стоит рядом с рендером на устройстве: [Нативный, WebKit или облачный рендер для мобильного видеоредактора](/blogs/mobile-video-editor-rendering-native-webkit-cloud).

Это схема, на которой построен облачный рендер в [Subclip](subclip:inline-cloud-render), моём десктопном редакторе для футажа, субтитров и моушн-графики на коде.
