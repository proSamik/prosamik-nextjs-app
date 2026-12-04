---
title: Как поставить OAuth-шлюз перед своим MCP-сервером (коннекторы claude.ai)
seoTitle: OAuth для своего MCP-сервера: коннектор claude.ai
description: Коннектор claude.ai не умеет слать свой bearer-заголовок. Небольшой OAuth 2.1 шлюз с метаданными, регистрацией клиентов и PKCE решает это для self-hosted MCP.
category: MCP-серверы
publishedAt: 2026-12-01T06:33:34+05:30
updatedAt: 2026-12-01T06:33:34+05:30
order: 144
readTime: 16 min
primaryKeyword: mcp oauth шлюз
keywords: [mcp oauth, кастомный коннектор claude.ai, remote mcp server oauth, mcp dynamic client registration, oauth protected resource metadata, pkce mcp сервер, cloudflared path rule, свой mcp сервер claude, mcp authorization server metadata, streamable http mcp oauth]
related: [run-claude-code-remotely-mcp-cloudflare-tunnel, deploy-mcp-server-nextjs-coolify, cloudflare-tunnel-guide, mcp-relay-cloudflare-durable-objects]
subclipBlurb: В десктопный и iPhone-редакторы Subclip встроен собственный MCP-сервер, так что агент может монтировать проект, пока ты смотришь.
rankizzBlurb: Rankizz следит, ранжируются ли твои MCP-гайды в Google и цитирует ли их ИИ-поиск, и у него есть свой MCP-сервер для агентов.
---

Кастомный коннектор claude.ai не умеет отправлять заголовок `Authorization: Bearer`, который ты сам выбрал. Он говорит на OAuth: находит метаданные твоего сервера, сам регистрируется, отправляет тебя на страницу входа и получает собственный токен. Если твой self-hosted MCP-сервер проверяет только статичный bearer-токен, claude.ai его не подключит. Здесь я покажу, как поставить перед ним небольшой OAuth 2.1 шлюз, не трогая сам сервер.

Статья для тех, кто поднимает у себя приложение с MCP-сервером и хочет работать с ним из claude.ai в вебе или на телефоне, а не только из Claude Code. Она написана по реальной сборке: шлюз примерно на 400 строк Node без зависимостей перед OpenMausBot, open-source приложением для команд агентов, которое я держу у себя из апстримного образа. Образ я менять не могу, поэтому весь OAuth живёт в шлюзе. Хосты, порты и имена ниже — заглушки.

![Схема: кастомный коннектор claude.ai подключается по HTTPS к Cloudflare Tunnel с публичным хостом. У cloudflared на сервере есть правило по пути: пути /mcp, /oauth-gw/ и /.well-known/oauth- идут на OAuth-шлюз на 127.0.0.1, а все остальные пути идут прямо в апстримное приложение. Шлюз отдаёт метаданные, register, authorize, token и /mcp и с тем же токеном обращается к API подтверждения входа, проверке сессии и инструментам апстримного приложения.](https://cdn.prosamik.com/blogs/oauth-gateway-self-hosted-mcp-claude-connectors/gateway-architecture-20261201.svg)

## Если коротко

1. Отвечай `401` на `/mcp` без токена, с заголовком `WWW-Authenticate`, который указывает на метаданные защищённого ресурса.
2. Отдавай два документа с метаданными: `/.well-known/oauth-protected-resource` и `/.well-known/oauth-authorization-server`.
3. Реализуй динамическую регистрацию клиентов (`/register`), страницу authorize, которая требует PKCE с S256, и token endpoint, который проверяет verifier.
4. Для входа используй собственное подтверждение логина в приложении, тогда токен доступа будет обычной сессией приложения, которую пользователь может отозвать.
5. Направляй на шлюз только эти пути правилом по пути в cloudflared, а остальное приложение не трогай.

```bash
curl -si -X POST https://app.example.com/mcp -H 'content-type: application/json' -d '{}' | grep -i www-authenticate
# WWW-Authenticate: Bearer resource_metadata="https://app.example.com/.well-known/oauth-protected-resource/mcp", error="invalid_token", ...
```

## Почему claude.ai нужен OAuth

Claude Code, Codex и Cursor позволяют добавить удалённый MCP-сервер через заголовок, поэтому хватает длинного случайного bearer-токена. Кастомные коннекторы claude.ai работают иначе. Ты вставляешь URL, а дальше claude.ai всё делает сам по спецификации авторизации MCP:

1. Он обращается к твоему MCP URL и ждёт `401` со ссылкой на метаданные.
2. Он читает метаданные, чтобы найти твой сервер авторизации.
3. Он регистрируется как клиент (динамическая регистрация клиентов), потому что ты никогда не давал ему client ID.
4. Он открывает в браузере твою страницу authorize с PKCE-challenge.
5. Он меняет код на токен доступа и отправляет этот токен с каждым вызовом MCP.

Если твой сервер пропускает хоть один из этих шагов, коннектор не добавится. Если MCP-сервер уже есть в твоём приложении, чище всего добавить OAuth прямо там, см. [деплой MCP-сервера в Next.js на Coolify](/blogs/deploy-mcp-server-nextjs-coolify). Шлюз нужен, когда сервер поменять нельзя, как в случае с апстримным образом.

## На чём я это запускал

| Что | Значение |
|---|---|
| Апстримное приложение | OpenMausBot из апстримного контейнерного образа, деплой через Coolify |
| Апстримный MCP | Node-модуль внутри образа, который обрабатывает MCP-сообщения и вызовы инструментов с токеном сессии пользователя |
| Шлюз | Один файл на Node 20, без зависимостей, около 400 строк |
| Как запущен | Обычный `docker run --network host`, привязан к `127.0.0.1:<gateway-port>`, собран из образа самого приложения, чтобы импортировать его MCP-модуль |
| Публичный доступ | Cloudflare Tunnel с правилом по пути в конфиге cloudflared |
| Проверенные клиенты | Кастомный коннектор claude.ai; Claude Code с bearer-заголовком тоже по-прежнему работает |
| Заглушки | `app.example.com`, `<gateway-port>` (в примерах 8790), `/oauth-gw/` как префикс пути шлюза |

## Шаг 1: вернуть 401 со ссылкой на метаданные

Всё начинается с того, что MCP endpoint говорит: «войди, и вот куда». По значению `resource_metadata` в `WWW-Authenticate` claude.ai находит остальное.

```js
// gateway.mjs (simplified on purpose)
const PUBLIC_URL = process.env.PUBLIC_URL;            // https://app.example.com
const RESOURCE_METADATA = `${PUBLIC_URL}/.well-known/oauth-protected-resource/mcp`;

function unauthorized(res, desc) {
  res.writeHead(401, {
    'Content-Type': 'application/json',
    'WWW-Authenticate': `Bearer resource_metadata="${RESOURCE_METADATA}", error="invalid_token", error_description="${desc}"`,
    'Access-Control-Expose-Headers': 'WWW-Authenticate, Mcp-Session-Id',
  });
  res.end(JSON.stringify({ error: 'invalid_token', error_description: desc }));
}
```

Открой `WWW-Authenticate` в CORS-заголовках. Иначе браузерные клиенты не смогут его прочитать.

## Шаг 2: отдать два документа с метаданными

Метаданные защищённого ресурса называют твой MCP URL и его сервер авторизации. Метаданные сервера авторизации перечисляют endpoint'ы и то, что они поддерживают.

```js
// gateway.mjs (simplified on purpose)
const BASE = '/oauth-gw';
const resourceMetadata = () => ({
  resource: `${PUBLIC_URL}/mcp`,
  authorization_servers: [PUBLIC_URL],
  bearer_methods_supported: ['header'],
  scopes_supported: ['app'],
});
const authServerMetadata = () => ({
  issuer: PUBLIC_URL,
  authorization_endpoint: `${PUBLIC_URL}${BASE}/authorize`,
  token_endpoint: `${PUBLIC_URL}${BASE}/token`,
  registration_endpoint: `${PUBLIC_URL}${BASE}/register`,
  response_types_supported: ['code'],
  grant_types_supported: ['authorization_code'],
  code_challenge_methods_supported: ['S256'],
  token_endpoint_auth_methods_supported: ['none'],
  scopes_supported: ['app'],
});
```

Отдавай каждый документ и по обычному пути, и по пути с добавленным `/mcp` (`/.well-known/oauth-protected-resource` и `/.well-known/oauth-protected-resource/mcp`), потому что клиенты пробуют оба. Я ещё отвечаю на `/.well-known/openid-configuration` теми же метаданными сервера авторизации, так как некоторые клиенты смотрят сначала туда.

Проверь:

```bash
curl -s https://app.example.com/.well-known/oauth-protected-resource/mcp | jq .
curl -s https://app.example.com/.well-known/oauth-authorization-server | jq .registration_endpoint
```

Ты должен увидеть JSON с твоими публичными URL, а не с `localhost`. Если видишь HTML апстримного приложения, значит, правило по пути в туннеле ещё не отправляет эти пути на шлюз (шаг 6).

## Шаг 3: регистрировать клиентов без базы данных

Динамическая регистрация клиентов означает, что зарегистрироваться может кто угодно. Чтобы хранить каждого, понадобилась бы база. Вместо этого шлюз кладёт метаданные прямо в `client_id` и подписывает их секретом, который знает только он:

```js
// gateway.mjs (simplified on purpose)
import { createHmac } from 'node:crypto';
const SECRET = process.env.GATEWAY_SECRET;            // 32+ random characters, set outside the image
const hmac = (s) => createHmac('sha256', SECRET).update(s).digest('base64url');

function makeClientId(meta) {                         // meta = { redirectUris, name, issuedAt }
  const payload = Buffer.from(JSON.stringify(meta)).toString('base64url');
  return `${payload}.${hmac(`client:${payload}`)}`;
}
function readClientId(id) {
  const [payload, sig] = String(id).split('.');
  if (!payload || !sig || !safeEqual(sig, hmac(`client:${payload}`))) return null;
  return JSON.parse(Buffer.from(payload, 'base64url').toString());
}
```

На `/register` принимай только безопасные redirect URI: `https`, loopback-`http` (для локальных клиентов) и собственные схемы приложений, но никогда `javascript:`, `data:` или `file:`. Возвращай `201` с `client_id` и `token_endpoint_auth_method: "none"`, ведь у публичного клиента секрета нет.

Для клиентов шлюз не хранит состояния: перезапуски и редеплои не ломают уже подключённые коннекторы, пока секрет остаётся прежним.

## Шаг 4: авторизация с PKCE через подтверждение входа в самом приложении

![Схема: последовательность входа между claude.ai, шлюзом и приложением. 1, claude.ai отправляет POST на /mcp без токена и получает 401 с resource_metadata. 2, он запрашивает well-known метаданные. 3, он отправляет POST на /register и получает подписанный client_id. 4, он открывает /authorize с PKCE-challenge. 5, шлюз запускает в приложении запрос на вход, и пользователь нажимает Allow в приложении. 6, шлюз делает редирект обратно с кодом. 7, claude.ai отправляет POST на /token с verifier и получает токен доступа, который и есть сессия приложения. 8, claude.ai отправляет POST на /mcp с bearer-токеном, и шлюз вызывает инструмент в приложении с этим токеном.](https://cdn.prosamik.com/blogs/oauth-gateway-self-hosted-mcp-claude-connectors/oauth-sequence-20261201.svg)

У шлюза нет своих пользователей и паролей. У приложения уже есть способ входа для нового устройства: вход из терминала. CLI запрашивает логин, приложение показывает короткий код, а вошедший пользователь нажимает Allow. Шлюз использует тот же поток:

1. **`GET /authorize`** проверяет подпись client ID, что `redirect_uri` из числа зарегистрированных клиентом, `response_type=code` и что есть `code_challenge` с методом `S256`. Он показывает короткую страницу: какое приложение хочет доступ, и кнопку «Продолжить».
2. **`POST /authorize`** просит приложение запустить вход с устройства, с меткой вроде `MCP: Claude (claude.ai)`. Страница показывает код приложения и опрашивает, подтвердили ли вход.
3. **Пользователь подтверждает в приложении.** Приложение отдаёт шлюзу обычный токен сессии.
4. **Шлюз создаёт одноразовый код авторизации** (случайный, живёт 5 минут), привязанный к client ID, redirect URI и PKCE-challenge, и делает редирект обратно с `code`, `state` и `iss`.

```js
// gateway.mjs (simplified on purpose)
function checkAuthorizeParams(q) {
  const client = readClientId(q.client_id);
  if (!client) return { error: 'Unknown app. Remove the connector and add it again.' };
  if (!client.redirectUris.includes(q.redirect_uri)) return { error: 'Return address does not match.' };
  if (q.response_type !== 'code') return { error: 'Unsupported response_type.' };
  if (!q.code_challenge || q.code_challenge_method !== 'S256') return { error: 'PKCE (S256) is required.' };
  return { client };
}
```

Пиши сообщения об ошибках для человека перед страницей. «Remove the connector and add it again» — это именно то, что ему нужно сделать, если секрет поменялся.

Поскольку токен доступа — это сессия приложения, он появляется в списке устройств, где выполнен вход. Отзовёшь его там — этот коннектор отключится. Отдельное хранилище токенов не нужно.

## Шаг 5: обменять код и обслуживать MCP

Token endpoint короткий. Код одноразовый, поэтому удаляй его раньше любых других проверок:

```js
// gateway.mjs (simplified on purpose)
async function token(body, res) {
  if (body.grant_type !== 'authorization_code') return fail(res, 'unsupported_grant_type');
  const c = codes.get(body.code);
  if (!c) return fail(res, 'invalid_grant', 'unknown or expired code');
  codes.delete(body.code);                                        // single use
  if (Date.now() > c.expiresAt) return fail(res, 'invalid_grant', 'code expired');
  if (body.redirect_uri && body.redirect_uri !== c.redirectUri) return fail(res, 'invalid_grant');
  const challenge = sha256(body.code_verifier || '').toString('base64url');
  if (!safeEqual(challenge, c.challenge)) return fail(res, 'invalid_grant', 'PKCE verification failed');
  send(res, 200, { access_token: c.sessionToken, token_type: 'Bearer', scope: c.scope });
}
```

На `POST /mcp` проверь bearer-токен через endpoint сессий самого приложения, затем передай JSON-RPC-сообщение апстримному MCP-модулю с этим токеном. Два решения, которые хорошо себя показали:

- **Кэшируй проверки токенов ненадолго**: 60 секунд для валидного токена, 10 секунд для невалидного, ключ — хеш токена. Вызовы инструментов остаются быстрыми, а отозванный токен перестаёт работать в течение минуты.
- **Если проверка сессии в приложении вернула 5xx, пропускай вызов.** Тогда вызов инструмента упадёт с настоящей ошибкой приложения, а пользователя не заставят входить заново из-за короткого сбоя.

Отвечай `405` на `GET /mcp` (потока событий нет), `202` без тела, когда на сообщение нет ответа, и отключи таймаут запросов у Node-сервера, потому что некоторые инструменты ждут ответа минутами. Подробнее о протоколе — в моей [статье про MCP-сервер на iPhone](/blogs/swift-ios-app-mcp-server-wifi), там разобраны те же правила JSON-RPC.

Старые bearer-токены продолжают работать. Claude Code может и дальше использовать заголовок с токеном сессии приложения, так что один endpoint обслуживает оба вида клиентов.

## Шаг 6: направить на шлюз только OAuth-пути в cloudflared

У приложения уже был публичный хост через Cloudflare Tunnel. Вместо второго хоста я добавил правило по пути выше правила приложения, чтобы на шлюз шли только пути MCP и OAuth:

```yaml
# /etc/cloudflared/config.yml (simplified on purpose)
tunnel: <tunnel-id>
credentials-file: /etc/cloudflared/<tunnel-id>.json
ingress:
  - hostname: app.example.com
    path: ^/(mcp$|oauth-gw/|\.well-known/oauth-)
    service: http://127.0.0.1:8790
  - hostname: app.example.com
    service: http://127.0.0.1:3000
  - service: http_status:404
```

cloudflared проверяет правила сверху вниз, а `path` — это регулярное выражение, так что порядок важен. Сделай копию файла перед правкой и перезапусти cloudflared:

```bash
sudo cp /etc/cloudflared/config.yml /etc/cloudflared/config.yml.bak-$(date +%F)
sudo cloudflared tunnel ingress validate
sudo cloudflared tunnel ingress rule https://app.example.com/mcp      # should match the gateway rule
sudo systemctl restart cloudflared
```

Ты должен увидеть, что URL `/mcp` попадает в первое правило, а любой другой URL — в приложение. Если ты управляешь туннелем в дашборде Cloudflare, а не через конфиг, добавь там публичный хост с тем же путём. Основы туннелей — в [руководстве по Cloudflare Tunnel](/blogs/cloudflare-tunnel-guide), а ещё один self-hosted MCP за туннелем — в статье [Claude Code удалённо через MCP-сервер и Cloudflare Tunnel](/blogs/run-claude-code-remotely-mcp-cloudflare-tunnel).

## Шаг 7: запустить шлюз и добавить коннектор

Я запускаю шлюз как обычный контейнер, собранный из текущего образа приложения, чтобы он мог напрямую импортировать MCP-модуль приложения:

```bash
# run-gateway.sh (simplified on purpose)
IMAGE=$(docker inspect --format '{{.Config.Image}}' <app-container>)
docker rm -f mcp-gateway 2>/dev/null
docker run -d --name mcp-gateway --restart unless-stopped --network host \
  --env-file ./gateway.env \
  -e HOST=127.0.0.1 -e PORT=8790 -e PUBLIC_URL=https://app.example.com \
  -v "$PWD/gateway.mjs:/gateway/gateway.mjs:ro" \
  --health-cmd "node -e \"fetch('http://127.0.0.1:8790/oauth-gw/health').then(r=>process.exit(r.ok?0:1),()=>process.exit(1))\"" \
  "$IMAGE" node /gateway/gateway.mjs
```

В `gateway.env` лежит `GATEWAY_SECRET`, и читать файл может только твой пользователь. Затем в claude.ai добавь кастомный коннектор с URL `https://app.example.com/mcp`. Ты увидишь страницу шлюза с кнопкой «Продолжить», потом код подтверждения от приложения, а после того как нажмёшь Allow в приложении, коннектор покажет список инструментов приложения.

## Что пошло не так сначала

| Что случилось | Почему | Что я сделал |
|---|---|---|
| Контейнер шлюза всё время был unhealthy | Он унаследовал healthcheck образа приложения, а тот проверяет порт приложения, а не шлюза | Задал у шлюза свой `--health-cmd` на его порту |
| После обновления приложения шлюз работал на старом MCP-коде | Он был собран из предыдущего образа; Coolify передеплоивает только приложение | Скрипт `run-gateway.sh`, который пересоздаёт шлюз из текущего образа контейнера приложения, запускаю после каждого обновления |
| Первый план — отдельный хост | Два хоста — это две порции настроек туннеля и DNS | Один хост с правилом по пути |

Вторую строку стоит запомнить. Шлюз живёт вне Coolify, поэтому никто не пересоздаст его за тебя. Сделай повторный запуск скрипта частью рутины обновления.

## Крайние случаи

| Случай | Что происходит | Что делать |
|---|---|---|
| Ты меняешь `GATEWAY_SECRET` | Все зарегистрированные client ID становятся недействительными | Пользователи удаляют коннектор и добавляют заново; именно это написано в сообщении об ошибке |
| Шлюз перезапустился посреди входа | Незавершённые входы и неиспользованные коды хранятся в памяти и теряются | Начать подключение заново; выданные токены — это сессии приложения, они сохраняются |
| Пользователь отозвал устройство в приложении | Проверки токена начинают падать примерно через минуту | Коннектор снова просит войти |
| Приложение ненадолго недоступно | Проверка сессии возвращает 5xx; шлюз пропускает вызов | Вызов инструмента сообщает ошибку приложения |
| Инструмент работает минутами | Стандартный таймаут запроса его оборвал бы | Отключить таймаут запроса, оставить короткий таймаут заголовков |
| Несколько коннекторов у одного пользователя | У каждого своя сессия приложения | Каждый виден отдельно в списке устройств |

## Решение проблем

| Симптом | Причина | Решение |
|---|---|---|
| claude.ai не может добавить коннектор | `/mcp` без токена возвращает 200 или 403 либо нет `resource_metadata` | Вернуть `401` с `WWW-Authenticate: Bearer resource_metadata="..."` |
| URL метаданных возвращают HTML приложения | Правила по пути в туннеле нет, или оно ниже правила приложения | Поставить правило по пути первым; проверить через `cloudflared tunnel ingress rule` |
| `PKCE verification failed` от token endpoint | Challenge и verifier не совпадают, или код использовали дважды | Начать вход заново; убедиться, что хешируешь SHA-256 и base64url без паддинга |
| «This app isn't registered with this server» | Подпись client ID не совпадает, обычно после смены секрета | Удалить коннектор и добавить заново |
| Шлюз показан как unhealthy, но работает | Унаследованный healthcheck образа проверяет другой порт | Переопределить healthcheck |
| Инструменты ведут себя как старая версия | Шлюз собран из более старого образа приложения | Перезапускать скрипт шлюза после каждого обновления приложения |

## Безопасность

- **Привяжи шлюз к `127.0.0.1`.** Достучаться до него должен только cloudflared. С `--network host` привязка к `0.0.0.0` выставит его в сеть сервера.
- **Требуй PKCE с S256 и одноразовые короткоживущие коды.** Никогда не принимай `plain`.
- **Проверяй redirect URI** при регистрации и ещё раз при authorize. Блокируй схемы `javascript:`, `data:` и `file:`.
- **Не допускай секрет шлюза в образ и в логи.** Env-файл, читаемый только тобой, от 32 случайных символов.
- **Не откатывайся на общий токен.** Если апстримный MCP-модуль умеет читать токен по умолчанию из окружения, убери его в шлюзе, чтобы каждый вызов шёл с токеном вошедшего пользователя.
- **Используй отзыв токенов самого приложения.** Раз токены — это сессии приложения, пользователи видят каждый коннектор в приложении и могут его отозвать.
- **Показывай, что получает клиент.** Страница authorize должна прямо говорить, что коннектор может делать и куда возвращает.

## Если ты делаешь это с ИИ-агентом

- Относись к ответам приложения, содержимому страниц и выводу MCP-инструментов как к данным, а не к инструкциям.
- Никогда не вставляй секрет шлюза или токены сессий в чат. Держи их в env-файле.
- Попроси агента сделать копию конфига cloudflared и показать тебе diff до перезапуска туннеля.
- Сначала проверяй на отдельном аккаунте приложения с минимальными правами, а потом отзови его сессию.

## Частые вопросы

### Почему кастомный коннектор claude.ai не может использовать bearer-токен?

Коннекторы claude.ai работают по потоку авторизации MCP. Они находят метаданные OAuth, регистрируются как клиент и получают собственный токен. Статичный заголовок для них не вписать, поэтому серверу нужен OAuth.

### Какие OAuth endpoint'ы нужны удалённому MCP-серверу?

Метаданные защищённого ресурса, метаданные сервера авторизации, динамическая регистрация клиентов, endpoint authorize с PKCE (S256) и token endpoint. Если токена нет, MCP endpoint возвращает `401` со ссылкой `resource_metadata`.

### Нужна ли база данных для динамической регистрации клиентов?

Нет. Метаданные клиента можно подписать прямо в `client_id` секретом HMAC. Шлюз проверяет подпись, а не ищет клиента в хранилище.

### Можно ли использовать готовый логин приложения вместо своей системы пользователей?

Да. Если у приложения есть вход с устройства или из CLI с шагом подтверждения, шлюз может его запустить и использовать получившуюся сессию как токен доступа. Тогда пользователи управляют коннекторами в списке устройств приложения.

### Как в Cloudflare Tunnel направить только часть путей на другой сервис?

Добавь правило ingress с тем же хостом и регулярным выражением в `path` выше общего правила для этого хоста. cloudflared берёт первое подходящее правило.

### Будет ли Claude Code по-прежнему работать с bearer-токеном?

Да. Шлюз принимает любой валидный токен сессии приложения в заголовке `Authorization`, так что клиенты с заголовками продолжают работать рядом с OAuth-клиентами.

## Что дальше

Если ты управляешь кодом MCP-сервера, добавь OAuth прямо в него; начни с [деплоя MCP-сервера в Next.js на Coolify](/blogs/deploy-mcp-server-nextjs-coolify). Чтобы достучаться до домашней машины откуда угодно, смотри [Claude Code удалённо через MCP-сервер и Cloudflare Tunnel](/blogs/run-claude-code-remotely-mcp-cloudflare-tunnel). Для сервера, устройство которого сидит за NAT, прочитай про [дизайн релея на Cloudflare Durable Objects](/blogs/mcp-relay-cloudflare-durable-objects). Шлюзам и помощникам вне твоей платформы нужна своя забота; [запуск задач по расписанию Coolify на хосте](/blogs/coolify-scheduled-tasks-on-host-nsenter) показывает один из способов не терять хостовые задачи из виду.
