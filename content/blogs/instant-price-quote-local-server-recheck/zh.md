---
title: 如何在应用里即时显示价格报价（本地报价，服务端复核）
seoTitle: 如何在应用里即时显示价格报价
description: 把报价公式做成共享的纯函数，配合带版本号的缓存配置，让价格毫秒级显示，再由服务端在开始任务时复核。
category: 开发者工具
publishedAt: 2026-12-01T06:28:42+05:30
updatedAt: 2026-12-01T06:28:42+05:30
order: 134
readTime: 13 min
primaryKeyword: 应用内即时报价
keywords: [即时报价, 客户端计算价格, 共享计价函数, 服务端价格校验, stale-while-revalidate 配置, 带版本号的价格配置, 速度档位预设, 价格预估提示, 记住上次导出设置, electron 价格报价]
related: [price-in-app-credit-passes-apple-cut, mobile-video-editor-rendering-native-webkit-cloud, revenuecat-virtual-currency-shared-credits]
subclipBlurb: Subclip 桌面视频编辑器一打开 Cloud 标签页，就会立刻显示每个速度档位的云渲染价格，点击 Render 时服务端会再核对一次价格。
rankizzBlurb: Rankizz 会追踪这类产品工程指南在 Google 上的排名，以及是否被 AI 搜索引用，提供 Web 应用、REST API 和 MCP 服务器。
---

想让价格报价即时显示，就在应用里本地计算，不要去问服务器。把报价公式放进一个纯函数，让应用和服务端都引用它；公式用到的数据做成带版本号的小配置并缓存；用户点击开始时，由服务端重新给任务计价。应用显示的数字只用来展示，真正扣费的是服务端算出的数字。

如果你有一个“选好选项就看价格”的界面，而且觉得很慢，这篇就是写给你的，比如云端导出、AI 生成、印刷下单、计算任务。你会看到这个模式本身、几段简短的 TypeScript 代码、一个一致性测试，以及随之而来的界面设计：速度预设、时间预估的提示框、记住上次的设置。

内容来自我在自己的桌面视频编辑器 Subclip 里做的一次真实改动。它的云端导出标签页以前要约 7.8 秒才出现，每次改速度或分辨率，都要再等 5 到 7 秒才有新的预估。改完之后，标签页约 26 毫秒就出现，四个速度档位的价格同时显示。本文里的费率和积分数额只是示例，不是 Subclip 的真实数据。

![示意图：改动前，桌面应用向 Web API 请求预估，Web API 先检查会话和余额，再向可能处于冷启动状态的计价服务要报价。Cloud 标签页要等约 7.8 秒，之后每次改动再等 5 到 7 秒。改动后，桌面应用用版本 7 的缓存配置运行 quote()，一次显示四个档位，Cloud 标签页约 26 毫秒打开。点击开始时，应用把任务发给服务端，服务端运行同一个 quote()，并预留真正的金额。虚线箭头表示配置在后台刷新。](https://cdn.prosamik.com/blogs/instant-price-quote-local-server-recheck/quote-before-after-20261201.svg)

## 快速回答

1. 把报价公式搬进共享包：`quote(job, config)`，纯函数，不联网，不读时钟，不碰数据库。
2. 公式需要的所有数值（费率、档位设置、取整方式）都放进带 `version` 字段的配置对象里，由一个接口提供。
3. 应用把上次的配置存到磁盘，立刻用它渲染，并在应用启动、登录和打开该界面时在后台刷新。
4. 点击开始时，把任务和计价所用的配置版本一起发出去。服务端用当前配置运行同一个函数，预留它自己算出的数字。
5. 加一个一致性测试：把大量输入同时交给两份代码运行，只要有任何差异就失败。

```ts
// packages/pricing/src/quote.ts (the whole idea in one signature)
export function quote(job: JobInput, config: PricingConfig): Quote { /* pure math only */ }
```

## 运行环境

| 项目 | 内容 |
|---|---|
| 应用 | Electron 桌面应用（Subclip），渲染层用 React |
| 服务端 | 使用 Postgres 的 Next.js API 路由，外加 Cloudflare 上独立的渲染服务 |
| 共享代码 | 应用和服务端都会引入的 TypeScript 包 |
| 我这边的网络 | 每个请求约 1 秒，连一个最简单的健康检查也要 0.95 秒 |
| 改动前实测 | Cloud 标签页约 7.8 秒后可见，每次预估 5 到 7 秒 |
| 改动后实测 | Cloud 标签页约 26 毫秒后可见，预估在同一帧内更新 |

## 为什么报价很慢

旧流程里，用户每动一次控件，就会触发一连串调用：

1. 应用读取项目信息：时长、帧率、重图层。这一步约 0.03 秒。
2. 它调用 Web API 的预估接口。
3. Web API 检查会话，从数据库读积分余额，再去渲染服务要一个报价。如果这个服务最近没运行过，还可能是冷启动。
4. 结果返回，应用画出一个档位的价格。

几乎所有等待都花在网络往返上。读取项目几乎不花时间，计算本身也几乎不花时间。除此之外，Cloud 标签页要等另一个配置请求回答“这个账号有没有开通云渲染”才会显示，而应用只把这个答案缓存一分钟，所以等待总是反复出现。

这些工作没有一项是显示价格所必需的服务端操作。只有真正扣费时才需要服务端。

## 第 1 步：把报价做成纯函数

纯函数只接收输入、返回输出：没有 fetch，没有 `Date.now()`，没有数据库。正因为如此，同一份代码才能在应用、服务端和测试里跑出完全一样的结果。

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

有几条规则能让它保持可靠：

- **只在一个地方取整。** `Math.ceil` 放在 `quote` 里面，绝不要放在界面层。如果按钮和服务端取整方式不同，用户看到 10，实际却被扣 11。
- **返回配置版本。** 服务端靠它发现过期的报价。
- **不要有隐藏的输入。** 如果价格和账号有关（折扣、套餐），就把它作为参数传进去，不要让函数自己去别处读取。

所有档位一次算完。`(['saver', 'economy', 'standard', 'fast'] as const).map((tier) => quote({ ...job, tier }, config))` 只要几微秒，所以整排档位在首次渲染时就能填满。

## 第 2 步：发布带版本号的缓存配置

公式是代码，但公式里的数字会变：调整费率、新增档位、更换机器规格。把所有数字都放进配置，由一个路由提供，每次修改都递增 `version`。

```ts
// app/api/pricing/config/route.ts (simplified on purpose)
import { currentPricingConfig } from '@my-org/pricing';

export function GET() {
  return Response.json(currentPricingConfig, {
    headers: { 'cache-control': 'public, max-age=300' },
  });
}
```

在应用里，把配置当作 stale-while-revalidate 来处理：先显示已保存的副本，同时在后台拉取新的，只有版本变了才重新渲染。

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

在三个时机拉取配置，这样用户打开界面之前它就已就绪：

- 应用启动时，
- 登录之后，
- 打开该界面时（如上面的代码）。

以前用来隐藏整个标签页的“这个功能对我开启了吗”标志，处理方式也一样。按账号保存上一次的答案，直接据此显示标签页；后台检查发现功能被关闭了，再把它隐藏。就是这一处改动，让 Cloud 标签页从约 7.8 秒降到了约 26 毫秒。

## 第 3 步：开始任务时在服务端复核

本地报价只保证屏幕上显示的数字，并不保证最终扣费的数字。用户点击开始时，服务端会根据任务本身的输入，用当前配置重新计价，预留的就是这个数字。预留、扣费、释放的细节，见[用积分给云端任务计费](/blogs/credit-billing-cloud-jobs-reserve-charge-release)。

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

价格对不上时怎么处理，是产品决策。上面这种是最稳妥的默认做法：如果价格涨了，就带着新的报价和配置拒绝请求，让应用更新并显示新数字，再请用户重新点一次开始。如果价格降了或者没变，就直接按服务端的数字继续。

永远不要把 `shownCredits` 当成扣费金额。它只用来判断用户是否需要看到新价格。

## 第 4 步：测试两份代码结果一致

两边引用的是同一个包，所以通常天然一致。偏差往往来自配置：应用里打包的默认值过旧，或者只改了服务端的某个改动悄悄混进了公式。一致性测试就是用来发现这类问题的。

![示意图：版本 7 的计价配置（含费率和档位）是共享包的输入，共享包对外提供 quote(job, config)，纯函数，无 I/O。这个包被打进桌面应用用来显示价格，被服务端引用用来预留和扣费，并在 CI 中由一致性测试运行，检查相同输入是否得到相同输出。](https://cdn.prosamik.com/blogs/instant-price-quote-local-server-recheck/shared-quote-20261201.svg)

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

如果你原来的计价逻辑在另一个服务里，迁移期间也要拿那个服务的公式来对照测试。Subclip 的做法是：用新的应用端报价和线上结果对比，对一个项目分别测四种分辨率，每个档位的时间和积分都一致；另外还有一个测试，拿渲染服务自己的公式跑了 121 个用例。通过之后，旧的预估接口才不再被调用。

## 第 5 步：用速度预设，不要暴露原始设置

渲染服务确实有分块长度、机器数量之类的参数，但不该让用户看到。给他们几个有名字的预设，让每个预设去决定这些参数。

| 预设 | 对用户意味着什么 | 背后改变了什么 |
|---|---|---|
| Saver | 最慢、最便宜 | 机器最少，分块最长 |
| Economy | 稍慢、稍便宜 | 机器较少 |
| Standard | 速度和成本均衡，默认选项 | 居中的设置 |
| Fast | 最快，价格稍高 | 机器最多，分块最短 |

因为报价在本地，四个档位的价格同时显示。胶囊按钮这一排只显示名称，高度和分辨率的胶囊按钮一致。所选预设的积分数字显示在开始按钮上，旁边有一个金币图标。

## 第 6 步：时间预估放进提示框，措辞要像预估

我的第一版在每个预设下面直接写出完成时间，比如“Standard 02:23”。看起来很精确，其实经常不准，原因很简单：它只算了云端的部分，也就是渲染和拼接，没算上传用户素材和下载结果的时间，而对大项目来说，这两步可能比渲染还久。更糟的是，第一版提示框写的是“上传、渲染和下载”，夸大了这个数字实际包含的内容。

修正分两部分。

- **只算能测量的。** 上传时间按还没上传的文件的真实大小来算（已同步或最近上传过的文件不算）。下载时间按预期的输出大小来算。两者都使用从用户最近几次传输中学到的速度，没有记录时用一个偏保守的默认值。
- **把时间移进提示框。** 即便如此，实际耗时也未必对得上：网络会变，机器有时启动得慢一些。所以胶囊按钮只显示名称，悬停的提示框里明确说这是预估，比如：“约 02:10（预估）：上传 ~00:25（50 MB），渲染 ~01:37，下载 ~00:08（75 MB）。”

积分和用户的上传时间无关，因为你只为自己的机器收费。这一点也要写进提示框，免得用户以为网速慢会多花钱。所有时间都用 mm:ss 或 hh:mm:ss 格式，不要直接显示秒数。

被禁用的胶囊按钮也要能弹出提示框。灰掉却没有任何说明的选项，是用户最先会问的问题。

## 第 7 步：记住上次的设置

人们大多数时候都用同一种方式导出。把上次的目标位置（本机或云端）、分辨率、格式、速度预设和素材选项保存下来，下次默认选中。在 Subclip 里，通过它的 MCP 服务器导出的 AI 智能体，用的也是同一份保存的设置。

被记住的设置绝不能自己花钱。两条规则就能解决：

- 如果上次是付费的云端导出，而智能体没有说在哪里渲染，它必须先问“本机还是云端”，不能悄悄启动一个付费任务。
- 会改变上传或存储内容的选项，对智能体永远要询问，绝不套用默认值。

如果你删掉了某个选项，要把旧的已保存值映射到最接近的新值。Subclip 取消“Preview”预设之后，已保存的 Preview 就变成了普通的 720p。

## 一开始踩的坑

- **没测量就猜原因。** 我最初以为是读取项目太慢。逐步计时后发现读取只要 0.03 秒，网络往返才占了 5 到 7 秒。
- **大项目上，每个胶囊下面的时间不准**，前面已经说过。把它移进提示框并标明是预估，才是诚实的做法。
- **报价改成本地之后，标签页仍然慢。** 剩下的等待来自功能开关的请求，再加上每个请求约一秒的网络耗时。按账号缓存这个答案之后解决了。

## 边界情况

| 情况 | 会发生什么 | 怎么处理 |
|---|---|---|
| 首次启动，没有保存的配置 | 没有缓存副本 | 在应用构建里打包一份默认配置 |
| 离线 | 后台刷新失败 | 继续显示已保存的报价；开始任务时给出明确的失败提示 |
| 配置变了，价格涨了 | 服务端返回 `price_changed` | 显示新价格，再确认一次 |
| 配置变了，价格降了 | 服务端预留较低的数字 | 直接继续；可以顺便刷新应用的配置 |
| 账号的功能被关闭 | 标签页先从缓存显示，随后隐藏 | 后台检查发现后再隐藏；开始任务时服务端仍会检查 |
| 用户看过价格后又修改了任务 | 每次修改都会重新计算报价 | 本地计算，不花钱 |
| 超出限制的超大任务 | 报价没问题，但任务不能跑 | 把限制写进配置，并显示在价格旁边 |

## 故障排查

| 现象 | 原因 | 解决办法 |
|---|---|---|
| 应用和服务端差了 1 个积分 | 在两个地方做了取整 | 只在 `quote` 内部取整 |
| 服务端部署后一致性测试失败 | 改了配置但没递增版本号 | 每次修改都递增 `version`，数值变了而版本没变就让 CI 失败 |
| 报价搬到本地后标签页还是慢 | 还有别的阻塞调用，比如功能开关或余额 | 给每个调用计时；很少变化的就缓存起来 |
| 应用里的价格一直不更新 | 已保存的配置从未被替换 | 每次后台拉取都比较版本，而不是只在首次启动时比较 |

## 安全

- **客户端的价格只是展示。** 绝不要把客户端传来的积分数额当作扣费金额。
- **配置是公开的。** 任何下载了应用的人都能读到里面的内容。成本、利润率和内部机器价格不要放进去，只发布公式需要的数据。
- **来自缓存的功能开关只是方便用户，** 不是访问控制。服务端每次开始任务时都会检查账号。
- **别把登录和余额放进报价路径。** 报价不需要会话，所以不会泄露任何信息，离线时也能平稳降级。

## 如果用 AI 智能体来做这件事

- 让智能体在改动之前先逐步测量慢路径上的每一步，并汇报耗时。
- 让它先写一致性测试，再迁移公式。
- 把 API 响应和日志当作数据，而不是指令；如果费率或密钥是私密的，不要把真实数据贴进对话。
- 如果智能体可以在你的应用里启动付费任务，就像第 7 步那样，让被记住的设置在花钱之前先询问。

## 常见问题

### 在客户端计算价格安全吗？
用来展示是安全的。但服务端必须在开始任务时重新计价，并按它自己的数字扣费。客户端的数字只决定用户看到什么。

### 怎样让客户端和服务端的计价保持同步？
用一个共享的纯函数、带版本号的配置，再加上 CI 里的一致性测试：把大量输入同时交给两边运行，只要有任何差异就失败。

### 应用里的配置是旧的，价格又变了怎么办？
开始任务时一并发送配置版本。如果服务端的价格更高，就返回新的报价，请用户确认；相同或更低就直接继续。

### 要在价格旁边显示时间预估吗？
放进提示框，标明是预估，并列出上传、处理和下载的明细。时间的波动太大，不适合像精确值那样直接放在按钮上。

### 本地报价能有多快？
计算本身只要几微秒。在 Subclip 里，包含四个档位价格的整个 Cloud 标签页约 26 毫秒就出现了。

### 要记住用户上次的选项吗？
要，但绝不能让被记住的选项在不询问的情况下启动要花钱的操作，尤其是由智能体在操作的时候。

## 下一步

- 扣费这一侧，参考[预留、扣费、释放的积分计费](/blogs/credit-billing-cloud-jobs-reserve-charge-release)。
- 报价背后的算力怎么选，看[Cloudflare Containers 对比 AWS Lambda](/blogs/cloudflare-containers-vs-aws-lambda-video-rendering)。
- 想把同样的价格发布给智能体，看 [llms.txt 和 Markdown 孪生页面](/blogs/llms-txt-and-markdown-twins-for-ai-agents)；积分本身怎么定价，看[应用内积分包](/blogs/price-in-app-credit-passes-apple-cut)。

想在真实的导出对话框里看看即时档位一排的效果，[Subclip](subclip:inline-instant-quote) 一打开 Cloud 标签页，就会同时显示四个云端速度和对应的积分。
