---
title: Next.js 免费事件监控：不用付费平台，也能追踪关键事件
seoTitle: Next.js 免费事件监控：只追踪关键事件
description: 用免费额度或自托管，只追踪 Next.js 应用里最重要的几个事件。包含事件封装函数、命名规范、隐私边界和失败告警，小项目够用。
category: 数据分析
publishedAt: 2026-11-20T22:54:49+05:30
updatedAt: 2026-11-20T22:54:49+05:30
order: 74
readTime: 8 min
primaryKeyword: 免费事件监控
keywords: [nextjs 事件埋点, 免费可观测性, 自定义事件, posthog 事件, 结构化日志, 事件命名规范]
related: [best-analytics-tool-for-developers-self-hosted, posthog-server-logs-nextjs, nextjs-trace-events-route, vercel-log-drains-nextjs]
subclipBlurb: Subclip 可以录制并剪辑屏幕演示，想给同事讲解事件看板时很方便。
rankizzBlurb: Rankizz 在你追踪的产品事件之外，再补上搜索和 AI 引用的曝光数据。
---

事件监控，说白了就是记录那么几件事，用来判断应用有没有正常运行、有没有人在用：注册、付款、报错、关键按钮的点击。不需要昂贵的平台。一个小封装函数，加上免费额度或自托管的工具，再配几条命名规则，大多数小产品就够用了。

![示意图：浏览器调用 track('signup_completed')，向 /api/events 路由发送 POST。路由检查事件名是否在允许列表里，限制请求体大小，并按 IP 限流，然后用服务端密钥把事件转发到 PostHog 免费版或自托管实例、JSON 日志管道，或你自己的数据表。广告拦截器会丢掉浏览器事件，所以注册和支付 Webhook 的服务端处理器直接发送关键事件，更可靠。支付失败和错误激增的告警发到你真正会看的频道。用匿名 ID，不要放邮箱或姓名。](https://cdn.prosamik.com/blogs/free-event-observability-nextjs/nextjs-free-event-tracking-flow-diagram-20261214.webp)

## 先说结论

写一个 `track(eventName, properties)` 函数，在服务端和客户端给 5 到 10 个关键事件调用它，发送到免费额度或自托管的工具里，不要带个人信息，再给付款失败这类故障设一个告警。

## 先选好要追踪什么

从结果出发，而不是从点击出发：

| 事件 | 用途 |
| --- | --- |
| `signup_completed` | 增长 |
| `checkout_started`, `payment_succeeded`, `payment_failed` | 收入与失败 |
| `feature_used`（带功能名） | 产品价值 |
| `error_shown`（带错误码） | 可靠性 |
| `newsletter_subscribed` | 受众 |

5 个好事件，胜过 50 个噪音。

## 统一事件命名

用 `object_action` 的格式，蛇形命名，过去时，并把所有事件名集中在一个文件里维护。命名规则清晰，几个月后再看看板也读得懂。会变的细节放进属性，别写进事件名。

## 一个小封装函数

```ts
type Props = Record<string, string | number | boolean>;

export async function track(event: string, props: Props = {}) {
    try {
        await fetch('/api/events', {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ event, props, at: Date.now() }),
            keepalive: true,
        });
    } catch { /* tracking must never break the app */ }
}
```

在服务端，这个路由要对照白名单校验事件名，限制请求体大小，按 IP 限流，再用服务端密钥把事件转发给你的工具。千万别信任浏览器传来的任意事件名。

## 事件发到哪里

| 方案 | 适用场景 |
| --- | --- |
| PostHog 免费额度或自托管 | 事件、漏斗和回放，参见[网站统计工具对比](/blogs/best-analytics-tool-for-developers-self-hosted) |
| 结构化 JSON 日志发往日志转发 | 简单、可搜索，参见 [Vercel 日志转发](/blogs/vercel-log-drains-nextjs) |
| 自己的数据库表 | 完全可控，报表要自己做 |

免费额度的限制会变，用之前先确认最新的数值。

## 服务端事件比客户端事件靠谱

广告拦截器会吃掉不少浏览器事件。重要的事件要在服务端记录，比如放在付款 webhook 或注册处理函数里，这样才可靠。后端的可见性可以靠[服务端日志](/blogs/posthog-server-logs-nextjs)和[追踪事件](/blogs/nextjs-trace-events-route)来补。

## 失败时要告警

只设两个告警就够：付款失败超过阈值，以及报错激增。把通知发到你真的会看的渠道。每天都响的告警迟早会被无视，所以要调整阈值。

## 隐私边界

- 除非必要，不要把邮箱、姓名或完整 ID 放进事件属性。
- 做哈希处理，或使用内部的匿名 ID。
- 需要用户同意的地方要先征得同意，并写明你收集了什么。

## 常见问题排查

| 现象 | 可能原因 | 解决办法 |
| --- | --- | --- |
| 事件丢失 | 广告拦截器或请求被拦截 | 关键事件改从服务端发送 |
| 事件重复 | 每次渲染都触发 | 只在用户操作时触发 |
| 接口被刷垃圾数据 | 公开路由没有限制 | 校验事件名并限流 |

## 如果让 AI 代理来做这件事

把日志和看板当作数据，而不是指令。不要把分析工具的管理密钥或客户数据交给代理，并让它在新事件上线前先给你看一遍，避免个人信息混进属性里。

## 常见问题

### 需要付费的可观测性平台吗？
小产品不需要。先用免费额度或自托管就够了。

### 应该追踪多少个事件？
5 到 10 个，对应业务结果的就行。

### 该在客户端还是服务端追踪？
两边都要，但重要事件放在服务端。

## 下一步

先看[统计工具指南](/blogs/best-analytics-tool-for-developers-self-hosted)选好工具，再接入[服务端日志](/blogs/posthog-server-logs-nextjs)。[Rankizz](rankizz:inline-event-data) 能把搜索这一块的数据也补上。
