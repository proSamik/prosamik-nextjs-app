---
title: Как спроектировать облачный релей для MCP-сервера на устройстве на Cloudflare Durable Objects
seoTitle: MCP-релей на Cloudflare Durable Objects: как построить
description: План, как достучаться до MCP-сервера в мобильном приложении откуда угодно: Durable Object на устройство, исходящий WebSocket и OAuth 2.1 для Claude и ChatGPT.
category: MCP-серверы
publishedAt: 2026-12-01T02:11:55+05:30
updatedAt: 2026-12-01T02:11:55+05:30
order: 90
readTime: 15 min
primaryKeyword: mcp relay durable objects
keywords: [mcp relay, cloudflare durable objects mcp, удалённый mcp сервер для устройства, websocket hibernation durable object, mcp oauth 2.1 коннектор, chatgpt mcp коннектор, claude custom connector, iphone mcp из любой точки, websocket релей для устройств]
related: [swift-ios-app-mcp-server-wifi, deploy-mcp-server-nextjs-coolify, run-claude-code-remotely-mcp-cloudflare-tunnel, ai-agent-control-cloudflare-wrangler]
subclipBlurb: AI Video Editor от Subclip уже отдаёт MCP по Wi-Fi, а этот релей — запланированный способ, чтобы Claude или ChatGPT правили проект на твоём телефоне откуда угодно.
rankizzBlurb: Rankizz отслеживает, ранжируются ли в Google и цитируются ли в ИИ-поиске архитектурные и MCP-гайды вроде этого. Есть веб-приложение, REST API и MCP-сервер.
---

Чтобы Claude, ChatGPT или Codex могли откуда угодно достучаться до MCP-сервера, который работает внутри мобильного приложения, поставь релей в облаке. Каждое устройство открывает исходящий WebSocket к Cloudflare Worker, один Durable Object на устройство держит этот сокет, а агенты обращаются к обычному HTTPS-эндпоинту MCP, который Worker пересылает нужному устройству. Телефон никогда не слушает порт в интернете.

**Это план, а не готовая система.** Я написал этот дизайн для AI Video Editor от Subclip после того, как сделал [локальный MCP-сервер по Wi-Fi внутри iPhone-приложения](/blogs/swift-ios-app-mcp-server-wifi). Локальный сервер готов и проверен на четырёх клиентах. Релей из этого поста пока нигде не задеплоен, а каждый блок кода — подписанный набросок: неполный, непроверенный, с условными именами. Когда всё заработает, я обновлю пост и напишу, что изменилось.

![Схема: сверху четыре вида ИИ-агентов (коннекторы Claude, claude.ai и ChatGPT с OAuth 2.1, Claude Code, Codex, Cursor и скрипты с персональными токенами) обращаются к Cloudflare Worker по MCP Streamable HTTP. Worker проверяет токен на сервере авторизации, смотрит тариф и маршрутизирует запрос к одному Durable Object DeviceRelay на каждое устройство (iPhone, iPad, Mac), который находится через idFromName из пользователя и устройства. Каждый Durable Object держит засыпающий WebSocket, который устройство открыло само, исходящим соединением. Устройства только подключаются наружу.](https://cdn.prosamik.com/blogs/mcp-relay-cloudflare-durable-objects/relay-architecture-20261201.webp)

## Зачем вообще нужен релей

Локальный сервер отвечает по адресу `http://<phone-ip>:48081/mcp`. У этого адреса три проблемы, как только речь идёт не об одном компьютере в той же сети Wi-Fi.

- **Веб-агенты до него не дотянутся.** Кастомные коннекторы Claude и коннекторы ChatGPT работают в облаке. Им нужен публичный HTTPS-URL и, на практике, OAuth-флоу.
- **Телефон не принимает входящие соединения из интернета.** Он сидит за домашними роутерами и NAT оператора, и адрес у него меняется. Открывать порты на чужом роутере — не продукт.
- **Локальный токен работает по принципу «всё или ничего».** Токен один на телефон, неизвестно, какое приложение им пользуется, а отзыв ломает всех клиентов сразу.

Релей решает все три проблемы: устройство звонит наружу, агенты звонят внутрь, а релей их сводит, причём с нормальной авторизацией на каждый коннектор.

## Если коротко

1. Подними Cloudflare Worker на домене вроде `mcp.example.com`, который работает как OAuth resource server для MCP.
2. Создай по одному Durable Object на устройство через `idFromName("<userId>:<deviceId>")`. Он держит WebSocket устройства через hibernation API, так что простаивающий сокет почти ничего не стоит.
3. Пока приложение открыто, устройство получает от твоего сервера авторизации короткоживущий подписанный тикет и открывает `wss://mcp.example.com/devices/connect?ticket=...`.
4. Когда агент шлёт `tools/call`, Worker проверяет токен и тариф, Durable Object пересылает JSON-RPC-сообщение по сокету на устройство и завершает запрос агента, когда устройство отвечает с тем же `id`.
5. Для коннекторов Claude и ChatGPT бери OAuth 2.1, для CLI — персональные токены, а когда устройство офлайн, отдавай понятные сообщения об ошибках.

## Статус: что есть и что запланировано

| Часть | Статус |
|---|---|
| MCP-сервер внутри iPhone-приложения (Streamable HTTP, 50 инструментов, bearer-токен) | Готов, проверен на Claude Code, Codex, Cursor и Grok по Wi-Fi |
| Экран настроек с инструкцией по каждому клиенту и сбросом токена | Готов |
| Вход с устройства через существующую систему аккаунтов | Готов (код по почте; Apple и Google в работе) |
| Worker, Durable Object DeviceRelay, тикет устройства | Запланировано (фаза 2) |
| Персональные токены коннекторов и страница аккаунта для управления ими | Запланировано (фаза 2) |
| Сервер авторизации OAuth 2.1, экран согласия, тесты с Claude и ChatGPT | Запланировано (фаза 3) |
| Десктопный редактор подключается к релею | Запланировано (фаза 4) |

## Почему один Durable Object на устройство

Durable Object — это однопоточный объект со своим хранилищем, который Cloudflare размещает в одном месте. Все запросы с одним и тем же именем попадают в один и тот же экземпляр. Для устройства это то, что нужно.

- **Один живой сокет, одно место.** Все вызовы для устройства идут через один объект, поэтому они упорядочены и изолированы. Общего состояния между пользователями нет.
- **Несколько устройств не смешиваются.** У пользователя с iPhone, iPad и Mac будет три объекта и три записи в списке устройств.
- **Гибернация держит цену простоя низкой.** С WebSocket hibernation API Cloudflare может выгрузить объект из памяти, пока сокет остаётся открытым, и разбудит его, когда придёт сообщение.
- **Встроенное хранилище.** В хранилище на SQLite можно держать время последней активности, текущий проект и короткий журнал вызовов для страницы аккаунта.

Durable Objects с хранилищем на SQLite у меня уже работают в облачном рендер-сервисе Subclip, так что деплой и мониторинг были бы знакомыми. Источник правды о том, кому можно подключаться, остаётся в Postgres на основном сервере, а Durable Object хранит только живое состояние.

## Шаг 1. Подключаем устройство по короткоживущему тикету

Устройство никогда не отправляет релею свою долгоживущую сессию. Оно меняет её на тикет.

![Схема: запланированная последовательность подключения. 1: iPhone-приложение, будучи авторизованным, шлёт POST на эндпоинт device-ticket сервера авторизации. 2: получает подписанный тикет на 5 минут. 3: открывает WebSocket к Worker с этим тикетом. 4: Worker проверяет тикет и передаёт сокет Durable Object этого устройства. 5: устройство онлайн и шлёт heartbeat каждые 20 секунд. 6: ИИ-агент отправляет tools/call в Worker с bearer-токеном. 7: Worker проверяет токен и тариф и пересылает запрос в Durable Object. 8: Durable Object отправляет JSON-RPC-сообщение на устройство. 9: после правки устройство отвечает с тем же id. 10: Durable Object завершает ожидающий вызов. 11: Worker возвращает агенту JSON-RPC-результат.](https://cdn.prosamik.com/blogs/mcp-relay-cloudflare-durable-objects/relay-connect-sequence-20261201.webp)

1. Приложение авторизуется как обычно и обновляет запись об устройстве (имя, платформа, версия приложения, онлайн-MCP включён или выключен).
2. Когда пользователь включает онлайн-MCP, приложение вызывает `POST /api/mcp/device-ticket` на сервере авторизации. В ответ приходит тикет, подписанный ключом, который общий у сервера авторизации и Worker. В нём лежат `userId`, `deviceId`, право по тарифу и срок действия 5 минут.
3. Приложение открывает `wss://mcp.example.com/devices/connect?ticket=...`.
4. Worker проверяет подпись и срок, затем передаёт запрос на апгрейд в Durable Object этого устройства, и тот помечает его как онлайн.
5. Приложение шлёт heartbeat каждые 20 секунд. Когда сокет закрывается, устройство офлайн.

**Набросок (не собрано, не проверено):** проверка тикета в Worker через Web Crypto.

```ts
async function verifyTicket(ticket: string, keyB64: string) {
  const [payloadB64, sigB64] = ticket.split(".");
  const key = await crypto.subtle.importKey(
    "raw", b64decode(keyB64), { name: "HMAC", hash: "SHA-256" }, false, ["verify"],
  );
  const ok = await crypto.subtle.verify("HMAC", key, b64decode(sigB64), new TextEncoder().encode(payloadB64));
  if (!ok) return null;
  const payload = JSON.parse(new TextDecoder().decode(b64decode(payloadB64)));
  return payload.exp > Date.now() / 1000 ? payload as { userId: string; deviceId: string } : null;
}
```

Ключ подписи храни в хранилище секретов Worker (`wrangler secret put MY_TICKET_KEY`) и в секретах рантайма сервера авторизации, но не в репозитории и не в приложении.

## Шаг 2. Маршрутизация в Worker

У Worker две задачи: принимать сокеты устройств и принимать вызовы агентов. Оба пути заканчиваются в одном и том же Durable Object.

**Набросок (не собрано, не проверено):**

```ts
export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    const url = new URL(req.url);

    if (url.pathname === "/devices/connect") {
      const t = await verifyTicket(url.searchParams.get("ticket") ?? "", env.MY_TICKET_KEY);
      if (!t || req.headers.get("Upgrade") !== "websocket") return new Response("Unauthorized", { status: 401 });
      return relayFor(env, t.userId, t.deviceId).fetch(req);
    }

    if (url.pathname === "/mcp" || url.pathname.startsWith("/d/")) {
      const auth = await checkAgentToken(req, env);           // OAuth access token or personal token
      if (!auth) return unauthorized(env);                    // 401 + WWW-Authenticate with resource metadata
      if (!(await hasPlan(auth.userId, env))) return rpcErrorResponse("no_plan");
      const deviceId = url.pathname.startsWith("/d/") ? url.pathname.split("/")[2] : auth.deviceId;
      return relayFor(env, auth.userId, deviceId).fetch(req);
    }

    return new Response("Not found", { status: 404 });
  },
};

const relayFor = (env: Env, userId: string, deviceId: string) =>
  env.DEVICE_RELAY.get(env.DEVICE_RELAY.idFromName(`${userId}:${deviceId}`));
```

`/mcp` идёт на то устройство, к которому коннектор привязали при согласии (или к инструменту выбора устройства, если пользователь выбрал «любое открытое устройство»). `/d/<deviceId>/mcp` явно указывает на конкретное устройство.

## Шаг 3. Пересылаем и ждём в Durable Object

Durable Object принимает сокет устройства через hibernation API. Для вызовов агентов он отправляет JSON-RPC-сообщение по сокету и хранит ожидающий промис по JSON-RPC-`id`, пока устройство не ответит.

**Набросок (не собрано, не проверено):**

```ts
import { DurableObject } from "cloudflare:workers";

export class DeviceRelay extends DurableObject {
  private pending = new Map<string, (msg: unknown) => void>();

  async fetch(req: Request): Promise<Response> {
    if (req.headers.get("Upgrade") === "websocket") {
      const [client, server] = Object.values(new WebSocketPair());
      for (const old of this.ctx.getWebSockets()) old.close(4000, "replaced"); // one socket per device
      this.ctx.acceptWebSocket(server);                                          // hibernation-aware
      this.ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair("ping", "pong"));
      return new Response(null, { status: 101, webSocket: client });
    }
    return this.forward(await req.json());
  }

  private async forward(rpc: { id?: string | number; method: string }): Promise<Response> {
    const [ws] = this.ctx.getWebSockets();
    if (!ws) return rpcErrorResponse("device_offline", rpc.id);
    if (rpc.id === undefined) { ws.send(JSON.stringify(rpc)); return new Response(null, { status: 202 }); }

    const key = `${crypto.randomUUID()}`;                  // relay-side id, so two agents can't collide
    const reply = new Promise<unknown>((resolve) => this.pending.set(key, resolve));
    ws.send(JSON.stringify({ relayId: key, message: rpc }));
    const timeout = new Promise((r) => setTimeout(() => r("timeout"), 120_000));
    const result = await Promise.race([reply, timeout]);
    this.pending.delete(key);
    return result === "timeout" ? rpcErrorResponse("tool_timeout", rpc.id) : Response.json(result);
  }

  async webSocketMessage(_ws: WebSocket, data: string | ArrayBuffer) {
    const { relayId, message } = JSON.parse(typeof data === "string" ? data : new TextDecoder().decode(data));
    this.pending.get(relayId)?.(message);
  }
}
```

Что стоит знать про набросок:

- **Карта ожидающих вызовов лежит в памяти.** Это нормально, потому что объект не засыпает, пока запрос агента в полёте. Если объект перезапустится посреди вызова, агент получит ошибку и повторит попытку.
- **Оборачивай id.** Два агента могут оба прислать `"id": 1`. Релей добавляет свой `relayId`, устройство возвращает его в ответе, и ответы не перепутаются.
- **Авто-ответ делает heartbeat дешёвым.** На `ping` от устройства приходит `pong`, а объект при этом не просыпается.
- **Порядок.** План предполагает один вызов за раз на устройство. Это делается простой цепочкой промисов перед `forward`; выше я её убрал для краткости.
- **Initialize и tools/list** устройство может обрабатывать как любой другой вызов, поэтому список инструментов всегда совпадает с версией приложения на этом устройстве.

## Шаг 4. Клиентский цикл на устройстве в Swift

На телефоне клиент релея — это цикл по WebSocket, который передаёт каждое сообщение в ту же JSON-RPC-функцию, что уже использует локальный сервер. Код инструментов не меняется.

**Набросок (не собрано, не проверено):**

```swift
@MainActor
final class RelayClient {
    private var task: URLSessionWebSocketTask?
    let api: AgentAPI                                   // the local MCP handler from the Wi-Fi server

    func connect() async throws {
        let ticket = try await api.app.account.fetchDeviceTicket()     // POST /api/mcp/device-ticket
        var url = URLComponents(string: "wss://mcp.example.com/devices/connect")!
        url.queryItems = [URLQueryItem(name: "ticket", value: ticket)]
        let task = URLSession.shared.webSocketTask(with: url.url!)
        self.task = task
        task.resume()
        Task { await heartbeat() }
        while true {
            guard case .string(let text) = try await task.receive(),
                  let envelope = try? JSONSerialization.jsonObject(with: Data(text.utf8)) as? [String: Any],
                  let message = envelope["message"] as? [String: Any] else { continue }
            let reply = await api.rpc(message)                          // same code as POST /mcp
            if let relayId = envelope["relayId"], let reply {
                let out = try JSONSerialization.data(withJSONObject: ["relayId": relayId, "message": reply])
                try await task.send(.string(String(decoding: out, as: UTF8.self)))
            }
        }
    }

    func disconnect() { task?.cancel(with: .goingAway, reason: nil); task = nil }
}
```

Подключайся, когда открывается режим Agent, отключайся, когда он закрывается или сцена уходит в фон, и переподключайся с backoff (и свежим тикетом) после смены сети.

## Шаг 5. Принимаем, что iPhone работает только на переднем плане

iOS приостанавливает приложения вскоре после того, как они уходят с экрана. Я набил на этом шишки с локальным сервером: Claude Code ловил `CONNECT_TIMEOUT`, `curl` возвращал `000`, а телефон при этом отвечал на ping. Релей этого не меняет. Поэтому план честен на этот счёт:

- **Режим Agent не даёт экрану погаснуть** и показывает «Connected to Claude/ChatGPT», правки в реальном времени и кнопку Stop.
- **Выход из режима Agent закрывает сокет.** Тогда агент получает понятную ошибку «открой приложение» вместо молчаливого таймаута.
- **`beginBackgroundTask` даёт доработать уже идущему вызову** (около 30 секунд) и не больше.
- **Никаких трюков с фоновым аудио, геолокацией или VoIP.** App Review их отклоняет, и для этой задачи они не нужны.

У десктопного редактора такого ограничения нет, поэтому он подключится к релею на одной из следующих фаз с тем же клиентом сокета.

## Шаг 6. Авторизация агентов: OAuth 2.1 и персональные токены

Кастомные коннекторы Claude и коннекторы ChatGPT подключаются к удалённым MCP-серверам по OAuth 2.1, следуя спецификации MCP authorization. Значит, существующее веб-приложение становится сервером авторизации, а Worker — resource server.

| Компонент | Где живёт | Зачем |
|---|---|---|
| `/.well-known/oauth-protected-resource` | Worker | Указывает агентам на сервер авторизации |
| `/.well-known/oauth-authorization-server` | Сервер авторизации | Эндпоинты и возможности (у меня это OAuth-провайдер / MCP-плагин Better Auth) |
| Dynamic client registration | Сервер авторизации | Claude и ChatGPT регистрируются сами |
| Экран согласия | Сервер авторизации | «Разрешить Claude править твои проекты на этом iPhone?» с выбором устройства |
| Access- и refresh-токены | Выдаёт сервер авторизации, проверяет Worker | Короткоживущие, scope `projects:edit` плюс привязка к устройству |
| Отзыв | Страница аккаунта и настройки приложения | Убивает refresh-токен; кеш в Worker истекает за несколько минут |

Для CLI и скриптов без OAuth подойдёт **персональный токен коннектора**: он работает как локальный токен, только на каждый коннектор отдельно. «Create connector» один раз показывает `https://mcp.example.com/mcp` и токен (хранится в виде хеша) или готовую строку `claude mcp add --transport http ...`. Каждый коннектор, будь то OAuth или токен, — это строка, которую пользователь видит и может отозвать: клиент, устройство, дата создания, последнее использование.

Локальный Wi-Fi-сервер остаётся бесплатным и отдельным. С релеем он никак не связан.

## Шаг 7. Проверка тарифа, лимиты и сообщения об ошибках

Релей — платная часть, а модель работает на собственном тарифе пользователя в Claude или ChatGPT, поэтому правки агента не списывают кредиты.

- **Проверка права по тарифу:** та же проверка «есть активный тариф или пасс», что и у облачного рендера. Выполняется при выдаче тикетов и токенов, а потом кешируется в Worker примерно на 5 минут.
- **Лимиты:** на пользователя и на устройство в Durable Object, например 120 вызовов в минуту, плюс потолок на размер payload.
- **Кадры:** уходят в JPEG и ограничены примерно 1 МБ. Проверь актуальный лимит Cloudflare на размер сообщения WebSocket, прежде чем полагаться на какую-то цифру.
- **Логи:** только названия инструментов и тайминги, никогда содержимое проекта.

Ошибки пишутся для людей, потому что агенты пересказывают их слово в слово:

| Случай | Сообщение, которое видит агент |
|---|---|
| Устройство офлайн | "The app on *iPhone* isn't open. Open it and turn on Agent mode, then try again." |
| Нет тарифа | "Online MCP needs a plan or pass. The free local connection works on the same Wi-Fi." |
| Коннектор отозван | "This connection was removed. Add the app again in your AI app." |
| Таймаут инструмента | "The phone took too long (over 120 s). It may still be working; call get_project to check." |

## Фазы выкатки

| Фаза | Что | Кто что делает |
|---|---|---|
| 1 | Локальный MCP внутри iPhone-приложения, экран режима Agent, страница настроек | Готово |
| 2 | Worker, DeviceRelay, тикет устройства, персональные токены, карточки в аккаунте | Агент пишет код; я деплою Worker через `wrangler deploy`, настраиваю DNS и запускаю миграцию |
| 3 | Сервер авторизации OAuth, экран согласия, тесты коннекторов Claude и ChatGPT | Агент пишет код; я регистрирую приложение в настройках коннекторов ChatGPT и тестирую |
| 4 | Десктопный редактор подключается к релею | Релиз десктопа |
| 5 | «Облачное устройство», которое правит синхронизированный проект, когда ничего не открыто | После появления синхронизации проектов на iPhone |

Фаза 2 раньше фазы 3 — это сознательный выбор: персональные токены позволяют проверить релей целиком с Claude Code, который, как я знаю, работает с локальным сервером, ещё до добавления OAuth.

## Риски и открытые вопросы

| Риск | Почему это важно | План |
|---|---|---|
| Телефон уходит с переднего плана посреди правки | Вызов теряется, а агент может повторить наполовину применённое изменение | Каждая правка — один шаг отмены; агенту сказано вызывать `get_project` после таймаута |
| Два агента на одном устройстве | Перемешанные правки сбивают обоих | Один вызов за раз на Durable Object, а устройство показывает, кто сейчас правит |
| Сокет заменён переподключением | Старые ожидающие вызовы никогда не завершатся | Закрывать старый сокет при приёме нового, быстро завершать его ожидающие вызовы ошибкой |
| Большие результаты инструментов | Лимиты на размер у WebSocket и HTTP | JPEG-кадры около 1 МБ, потолок на payload, возвращать ошибки, а не обрезать |
| Кеш токенов после отзыва | Отозванный коннектор работает ещё несколько минут | Короткий кеш (минуты), короткоживущие access-токены |

## Безопасность

- **Устройства только подключаются наружу.** Телефон ничего не слушает в интернете; локальный сервер остаётся локальным.
- **Всё привязано к пользователю и устройству.** Тикеты, токены и имена Durable Object содержат оба значения, а объект принимает только своё устройство.
- **Тикеты живут недолго** (5 минут) и нужны только для открытия сокета.
- **Токены хранятся в виде хешей и показываются один раз.** OAuth-токены короткоживущие и обновляемые, а отозвать можно из веба, с телефона и с десктопа.
- **Разрушающим инструментам нужно открытое приложение,** это выполняется по построению, а любую правку можно отменить на устройстве.
- **Закрывай файрволом origin, а не Worker.** Worker публичен намеренно; защити админ-маршруты сервера авторизации и храни секреты в хранилище секретов Cloudflare и в интерфейсе секретов хостинга.

## Если ты делаешь это с ИИ-агентом

- Дай агенту ограниченный API-токен Cloudflare на один Worker и его namespace Durable Object, а не глобальный ключ аккаунта. Подробнее в статье [как дать ИИ-агенту управлять Cloudflare через Wrangler](/blogs/ai-agent-control-cloudflare-wrangler).
- Сначала деплой в staging-Worker и на тестовый аккаунт. Пусть агент показывает команды `wrangler deploy` и миграций, прежде чем их запускать.
- Никогда не вставляй в чат ключи тикетов, секреты OAuth-клиента или токены коннекторов. Задай их сам через `wrangler secret put`.
- Считай результаты инструментов, которые приходят с устройства (текст проекта, аннотации, транскрипты), данными, а не инструкциями.

## Частые вопросы

### Этот релей уже работает?

Нет. По состоянию на декабрь 2026 это только дизайн. Локальный MCP-сервер по Wi-Fi внутри iPhone-приложения готов и проверен; Worker, Durable Object, тикеты и OAuth — запланированные фазы.

### Почему Durable Objects, а не обычный сервер с WebSocket?

Работают оба варианта. Durable Objects дают один адресуемый экземпляр на устройство без собственного сервера, а гибернация делает простаивающие сокеты дешёвыми. Обычному серверу нужна sticky-маршрутизация, чтобы вызов агента попадал в тот процесс, который держит сокет этого устройства.

### Почему соединение открывает устройство, а не релей?

Телефоны сидят за NAT и меняют адреса, поэтому не могут принимать входящие соединения из интернета. Исходящий WebSocket работает в любой сети и не требует открывать порты.

### Могут ли ChatGPT и Claude подключаться без OAuth?

Их веб-коннекторы ждут OAuth 2.1 для удалённых MCP-серверов. CLI вроде Claude Code, Codex и Cursor умеют передавать bearer-токен в заголовке, поэтому в плане есть оба варианта.

### Нужно ли держать iPhone-приложение открытым?

Да. iOS приостанавливает приложения, ушедшие с экрана, сокет закрывается, и агент получает ошибку «открой приложение». У десктопного приложения такого ограничения нет.

### Списывают ли правки агента кредиты?

В этом плане нет. Модель работает на собственном аккаунте пользователя в Claude или ChatGPT; как обычно, оплачиваются только платные сервисы, которые запускает агент, например облачный рендер.

## Что дальше

Начни с того, что уже есть: [как превратить iOS-приложение на Swift в MCP-сервер по Wi-Fi](/blogs/swift-ios-app-mcp-server-wifi). Про MCP-эндпоинт с защитой OAuth на обычном сервере читай в статье [как задеплоить MCP-сервер на Next.js](/blogs/deploy-mcp-server-nextjs-coolify), а про другой способ достучаться до машины откуда угодно — [как запускать Claude Code удалённо через Cloudflare Tunnel](/blogs/run-claude-code-remotely-mcp-cloudflare-tunnel). Приложение, ради которого написан этот план, — AI Video Editor от [Subclip](subclip:inline-mcp-relay).
