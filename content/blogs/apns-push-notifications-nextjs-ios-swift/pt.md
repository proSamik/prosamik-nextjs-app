---
title: Como enviar notificações push para iOS a partir de um servidor Next.js com APNs (schema no Postgres, sender HTTP/2 em Node e código Swift)
seoTitle: Como enviar push para iOS a partir do Next.js com APNs
description: Monte push via APNs para um app de iPhone num servidor Next.js: device tokens no Postgres, sender HTTP/2 em Node com chave .p8 e o lado Swift, com código.
category: Apple App Store
publishedAt: 2026-12-14T21:30:00+05:30
updatedAt: 2026-12-14T21:30:00+05:30
order: 180
readTime: 16 min
primaryKeyword: apns push notifications nextjs
keywords: [apns node.js http2, apns p8 key jwt, enviar notificação push do servidor para iphone, tutorial notificações push ios swift, apns schema banco de dados device token, nextjs notificação push ios, apns sandbox vs production, baddevicetoken apns, aps-environment entitlement, apns-collapse-id]
related: [sign-in-with-apple-better-auth-ios-web, xcodegen-ai-coding-agent-project-yml, test-iphone-app-from-mac-debug-api-devicectl, launch-ios-app-app-store-connect-api-agent]
subclipBlurb: Os apps de iPhone da Subclip usam exatamente esse setup para avisar "Sua exportação está pronta" quando uma exportação na nuvem termina, mesmo com o app fechado.
rankizzBlurb: O Rankizz acompanha se seus guias de iOS e backend aparecem no Google e são citados pelas buscas com IA, com app web, API REST e servidor MCP.
---

Uma notificação push são três sisteminhas que precisam combinar entre si. Seu servidor guarda uma lista de device tokens, assina um token de vida curta com uma chave da Apple e conversa com a Apple via HTTP/2. A Apple entrega no celular. O app pede permissão, manda o token dele para o seu servidor e abre a tela certa quando alguém toca na notificação. No fim deste guia você tem os três: uma tabela no Postgres para os dispositivos, uma rota no Next.js onde o app se registra, um sender em Node para o Apple Push Notification service (APNs) sem nenhum serviço de push de terceiros no meio, e o código Swift do iPhone.

Esse é o setup por trás da notificação "Sua exportação está pronta" nos dois apps de iPhone da Subclip. A exportação de um vídeo roda na nuvem por um ou dois minutos, as pessoas saem do app e, quando a exportação termina, o servidor manda um push para o celular delas. Um toque abre o vídeo pronto. É esse o exemplo que eu uso aqui: **um job longo em segundo plano que avisa o dono quando termina**. O mesmo padrão serve para um pedido que foi enviado, um relatório que ficou pronto ou uma mensagem que chegou. IDs, nomes de bundle e domínios abaixo são placeholders.

![Diagrama: o app de iPhone pede permissão e manda o device token para o servidor Next.js (1), que faz upsert dele na tabela push_devices no Postgres (2). Quando o worker de jobs termina uma exportação, um relatório ou um pedido, ele chama um webhook no servidor (3). O servidor reserva o job uma única vez, lista os dispositivos do dono e manda um POST HTTP/2 assinado com um JWT da chave .p8 para o APNs da Apple (4), que entrega o banner "Sua exportação está pronta" no celular; um toque abre o job (5).](https://cdn.prosamik.com/blogs/apns-push-notifications-nextjs-ios-swift/apns-architecture-diagram-20261214.webp)

## Resposta rápida

1. Na conta Apple Developer, crie uma **auth key** de APNs (`.p8`), ative a capacidade **Push Notifications** no app ID e anote o key ID e o team ID.
2. Adicione uma tabela `push_devices` (token, usuário, bundle ID, `sandbox` ou `production`, data de desativação) com um índice único no token.
3. Adicione uma rota autenticada `POST /api/push-devices` que faz upsert do token para o usuário logado, e um `DELETE` para o logout.
4. No servidor, assine um JWT ES256 com a chave `.p8` (guarde em cache por uns 50 minutos) e faça `POST` do payload via **HTTP/2** para `api.push.apple.com/3/device/<token>` (ou `api.sandbox.push.apple.com` para builds de desenvolvimento), com `apns-topic` igual ao bundle ID.
5. Quando o job terminar, marque-o uma única vez no banco (`notified_at IS NULL`) e então envie para os dispositivos do dono. Desative os tokens para os quais a Apple responder `410` ou `BadDeviceToken`.
6. No app: peça permissão quando fizer sentido, chame `registerForRemoteNotifications()`, envie o token em hex e trate o toque no `UNUserNotificationCenterDelegate`.

## A arquitetura

O servidor fica no meio e toma todas as decisões: quais tokens existem, de quem é cada um, qual host cada um usa e se um job já foi anunciado. O app só informa o token dele e reage a um toque. A Apple só entrega.

Três regras seguram tudo isso:

- **Quem manda é o servidor.** A tabela de dispositivos, qual usuário é dono de qual token e se um job já foi anunciado: tudo isso fica no seu banco. O app só informa o token dele.
- **Um job, uma notificação.** Webhooks são reenviados e workers rodam de novo. Um único update condicional (`notified_at IS NULL`) decide quem envia.
- **Token morto é desativado, não reenviado.** A Apple avisa quando um token deixou de existir. Escute, ou seus envios vão virando erro aos poucos.

## Em que eu rodei isso

| Item | Valor |
| --- | --- |
| Servidor | Next.js 16 com App Router no Node 24, publicado como imagem Docker |
| Runtime | Rotas no runtime Node (`node:http2`, `node:crypto`); runtimes Edge não conseguem mandar para o APNs |
| Banco | Postgres com Drizzle ORM (também mostro o SQL puro) |
| Auth | Sessões do Better Auth; qualquer sistema de sessão que te dê um ID de usuário funciona |
| Apps | Dois apps SwiftUI no iOS 18 ou mais novo, gerados com XcodeGen, dividindo uma única chave de APNs |
| Serviço de push | Nenhum. O APNs é o único serviço externo, sem Firebase |

## Passo 1: crie a chave de APNs e ative a capacidade

Em [Certificates, Identifiers & Profiles](https://developer.apple.com/account/resources/authkeys/list):

1. **Keys > +**, marque **Apple Push Notifications service (APNs)**. Escolha o ambiente (**Sandbox & Production** é o mais simples) e uma chave **team-scoped**, assim uma chave atende todos os apps do time.
2. Baixe o arquivo `.p8`. Dá para baixar **uma vez só**, então guarde como se fosse uma senha. Anote o **Key ID** (10 caracteres) e o seu **Team ID**.
3. **Identifiers > seu app ID**, marque **Push Notifications**. Os perfis de provisionamento que já existem ficam inválidos quando você adiciona uma capacidade. Gere de novo (o Xcode com assinatura automática faz isso nos builds de desenvolvimento; os perfis da App Store precisam de um novo download ou de uma chamada de API).

O app também precisa do entitlement `aps-environment`. Com XcodeGen:

```yaml
# project.yml
targets:
  MyApp:
    entitlements:
      path: MyApp/MyApp.entitlements
      properties:
        aps-environment: $(APS_ENVIRONMENT)
    settings:
      configs:
        Debug:
          APS_ENVIRONMENT: development
        Release:
          APS_ENVIRONMENT: production
```

Builds assinados para desenvolvimento recebem tokens do host **sandbox** do APNs. Builds do TestFlight e da App Store recebem tokens de **produção**. Um token só funciona no host para o qual foi criado: mandar um token sandbox para produção devolve `400 BadDeviceToken`. Esse é o bug clássico de "o push funciona para mim, mas não para os testers", por isso o app informa o ambiente junto com o token (Passo 6).

![Diagrama: um build de desenvolvimento instalado pelo Xcode ou pelo devicectl tem aps-environment development e recebe o token A; um build do TestFlight ou da App Store não tem perfil embutido, tem aps-environment production e recebe o token B. As duas linhas vão para push_devices com o ambiente delas. O servidor manda o token A para api.sandbox.push.apple.com e o token B para api.push.apple.com. Mandar um token para o host errado faz a Apple responder 400 BadDeviceToken.](https://cdn.prosamik.com/blogs/apns-push-notifications-nextjs-ios-swift/apns-environment-diagram-20261214.webp)

Coloque a chave no ambiente do servidor em base64, assim ela sobrevive a arquivos `.env` e painéis que não gostam de quebras de linha:

```bash
base64 -i AuthKey_ABCDE12345.p8 | tr -d '\n'
```

```dotenv
# .env (defina os valores reais nas configurações de segredos do seu host)
APNS_KEY_ID=ABCDE12345
APNS_TEAM_ID=TEAMID1234
APNS_KEY_P8_BASE64=<base64 of the whole .p8 file>
APNS_BUNDLE_IDS=com.example.myapp,com.example.otherapp
```

`APNS_BUNDLE_IDS` é uma allow list: a rota de registro recusa qualquer bundle ID que não esteja nela, então ninguém consegue fazer seu servidor mandar push para um app que não é seu.

## Passo 2: o schema do banco

Uma tabela para os dispositivos e duas colunas na tabela de jobs.

```sql
-- migrations/0001_push_devices.sql
CREATE TABLE push_devices (
  id            text PRIMARY KEY,
  user_id       text NOT NULL REFERENCES "user"(id) ON DELETE CASCADE,
  token         text NOT NULL,
  bundle_id     text NOT NULL,
  environment   text NOT NULL CHECK (environment IN ('sandbox', 'production')),
  platform      text NOT NULL DEFAULT 'ios',
  app_version   text,
  created_at    timestamptz NOT NULL DEFAULT now(),
  updated_at    timestamptz NOT NULL DEFAULT now(),
  last_seen_at  timestamptz NOT NULL DEFAULT now(),
  disabled_at   timestamptz
);
CREATE UNIQUE INDEX push_devices_token_unique ON push_devices (token);
CREATE INDEX push_devices_user_idx ON push_devices (user_id);

-- O job que dispara a notificação:
ALTER TABLE jobs ADD COLUMN client_bundle_id text;          -- qual app iniciou o job
ALTER TABLE jobs ADD COLUMN notified_at timestamptz;        -- preenchido uma vez, quando o push é reservado
```

Por que cada coluna está ali:

- **`token` é único, não `(user_id, token)`.** Um celular tem um token por app. Se alguém sai da conta e outra pessoa entra no mesmo celular, a linha precisa **mudar** para a nova conta, nunca notificar as duas.
- **`environment`** escolhe o host do APNs por dispositivo. Misturar sandbox e produção na mesma tabela é normal enquanto você testa.
- **`bundle_id`** vira o header `apns-topic` e permite que dois apps dividam a tabela e a chave.
- **`disabled_at` em vez de apagar** guarda o registro de por que um dispositivo parou de receber push, e reativa sem complicação quando o app registra o mesmo token de novo.
- **`ON DELETE CASCADE`** remove os dispositivos junto com a conta, que é o que você quer na exclusão de conta.
- **`jobs.client_bundle_id`** manda o push para o app que iniciou o job, não para todos os apps que a pessoa tem instalados.

A versão em Drizzle da tabela de dispositivos:

```ts
// db/schema.ts
export const pushDevices = pgTable("push_devices", {
  id: text("id").primaryKey(),
  userId: text("user_id").notNull().references(() => user.id, { onDelete: "cascade" }),
  token: text("token").notNull(),
  bundleId: text("bundle_id").notNull(),
  environment: text("environment").notNull(), // sandbox | production
  platform: text("platform").notNull().default("ios"),
  appVersion: text("app_version"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  lastSeenAt: timestamp("last_seen_at", { withTimezone: true }).defaultNow().notNull(),
  disabledAt: timestamp("disabled_at", { withTimezone: true }),
}, (t) => [
  uniqueIndex("push_devices_token_unique").on(t.token),
  index("push_devices_user_idx").on(t.userId),
  check("push_devices_environment_check", sql`${t.environment} IN ('sandbox', 'production')`),
]);
```

## Passo 3: a rota de registro

O app chama essa rota com a sessão normal do usuário (cookie ou bearer token). Valide tudo: o token é hex, o bundle ID é um dos seus, o ambiente é um de dois valores.

```ts
// app/api/push-devices/route.ts
import { z } from "zod";
import { registerPushDevice, unregisterPushDevice } from "@/lib/push/devices";
import { apnsBundleIds, DEVICE_TOKEN_RE } from "@/lib/push/apns";
import { getSession } from "@/lib/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const token = z.string().trim().toLowerCase().regex(DEVICE_TOKEN_RE);
const registerSchema = z.object({
  token,
  bundleId: z.string().trim().min(3).max(200),
  environment: z.enum(["sandbox", "production"]),
  appVersion: z.string().trim().max(40).nullish(),
});

export async function POST(request: Request) {
  const session = await getSession(request.headers);
  if (!session) return Response.json({ error: "not_authenticated" }, { status: 401 });
  const parsed = registerSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "invalid_request" }, { status: 400 });
  if (!apnsBundleIds().includes(parsed.data.bundleId)) {
    return Response.json({ error: "unknown_bundle_id" }, { status: 400 });
  }
  await registerPushDevice({ userId: session.user.id, ...parsed.data });
  return Response.json({ ok: true });
}

export async function DELETE(request: Request) {
  const session = await getSession(request.headers);
  if (!session) return Response.json({ error: "not_authenticated" }, { status: 401 });
  const parsed = z.object({ token }).safeParse(await request.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "invalid_request" }, { status: 400 });
  await unregisterPushDevice(session.user.id, parsed.data.token);
  return Response.json({ ok: true });
}
```

O upsert passa o token para quem registrou por último e o reativa:

```ts
// lib/push/devices.ts
import "server-only";
import { randomUUID } from "node:crypto";
import { and, eq, isNull } from "drizzle-orm";
import { db, pushDevices } from "@/db";

export async function registerPushDevice(input: {
  userId: string; token: string; bundleId: string;
  environment: "sandbox" | "production"; appVersion?: string | null;
}) {
  const at = new Date();
  await db.insert(pushDevices)
    .values({ id: randomUUID(), ...input, appVersion: input.appVersion ?? null,
              createdAt: at, updatedAt: at, lastSeenAt: at })
    .onConflictDoUpdate({
      target: pushDevices.token,
      set: { userId: input.userId, bundleId: input.bundleId, environment: input.environment,
             appVersion: input.appVersion ?? null, updatedAt: at, lastSeenAt: at, disabledAt: null },
    });
}

export async function unregisterPushDevice(userId: string, token: string) {
  // Só o dono pode remover um token.
  await db.delete(pushDevices).where(and(eq(pushDevices.userId, userId), eq(pushDevices.token, token)));
}

export async function listEnabledDevices(userId: string, bundleId?: string | null) {
  return db.select({ token: pushDevices.token, bundleId: pushDevices.bundleId, environment: pushDevices.environment })
    .from(pushDevices)
    .where(and(eq(pushDevices.userId, userId), isNull(pushDevices.disabledAt),
               bundleId ? eq(pushDevices.bundleId, bundleId) : undefined));
}

export async function disableDevice(token: string) {
  const at = new Date();
  await db.update(pushDevices).set({ disabledAt: at, updatedAt: at }).where(eq(pushDevices.token, token));
}
```

## Passo 4: o sender de APNs em Node

O APNs fala **só HTTP/2**. O `fetch` nativo do Node usa HTTP/1.1, então use `node:http2`. O provider token é um JWT assinado com ES256: header `{ alg, kid }`, claims `{ iss: teamId, iat }`. A Apple aceita um token por até uma hora e te bloqueia se você assinar novos com frequência demais (`429 TooManyProviderTokenUpdates` quando você renova mais do que mais ou menos a cada 20 minutos), então guarde em cache por 50 minutos.

```ts
// lib/push/apns.ts
import { createPrivateKey, createSign, type KeyObject } from "node:crypto";
import http2 from "node:http2";

export type ApnsEnvironment = "sandbox" | "production";
export type ApnsDevice = { token: string; bundleId: string; environment: ApnsEnvironment };

export const DEVICE_TOKEN_RE = /^[0-9a-f]{64,200}$/;
const HOSTS = { production: "https://api.push.apple.com", sandbox: "https://api.sandbox.push.apple.com" };
const JWT_TTL_MS = 50 * 60 * 1000;

export function apnsBundleIds() {
  return (process.env.APNS_BUNDLE_IDS ?? "").split(",").map((s) => s.trim()).filter(Boolean);
}

function readConfig() {
  const { APNS_KEY_ID: keyId, APNS_TEAM_ID: teamId, APNS_KEY_P8_BASE64: b64 } = process.env;
  if (!keyId || !teamId || !b64) return null;          // push desligado, não é erro
  return { keyId, teamId, key: createPrivateKey(Buffer.from(b64, "base64").toString("utf8")) };
}

const b64url = (v: Buffer | string) => Buffer.from(v).toString("base64url");

function signJwt(c: { keyId: string; teamId: string; key: KeyObject }) {
  const input = `${b64url(JSON.stringify({ alg: "ES256", kid: c.keyId }))}.${b64url(
    JSON.stringify({ iss: c.teamId, iat: Math.floor(Date.now() / 1000) }))}`;
  // O JOSE quer a assinatura crua r||s, não DER: ieee-p1363.
  const sig = createSign("SHA256").update(input).sign({ key: c.key, dsaEncoding: "ieee-p1363" });
  return `${input}.${b64url(sig)}`;
}

let jwt: { token: string; at: number } | null = null;
function providerToken(c: NonNullable<ReturnType<typeof readConfig>>, fresh = false) {
  if (!fresh && jwt && Date.now() - jwt.at < JWT_TTL_MS) return jwt.token;
  jwt = { token: signJwt(c), at: Date.now() };
  return jwt.token;
}

// Uma conexão HTTP/2 por host, reaproveitada. unref() para nunca segurar o processo vivo,
// e um timeout de socket ocioso em vez de um timer em JS.
const sessions = new Map<string, http2.ClientHttp2Session>();
function session(origin: string) {
  const s = sessions.get(origin);
  if (s && !s.closed && !s.destroyed) return s;
  const next = http2.connect(origin);
  const drop = () => sessions.get(origin) === next && sessions.delete(origin);
  next.on("error", drop).on("goaway", drop).on("close", drop);
  next.setTimeout(5 * 60 * 1000, () => next.close());
  next.unref();
  sessions.set(origin, next);
  return next;
}

function post(origin: string, path: string, headers: Record<string, string>, body: string) {
  return new Promise<{ status: number; reason: string | null }>((resolve, reject) => {
    const stream = session(origin).request({ ":method": "POST", ":path": path, ...headers });
    stream.setTimeout(10_000, () => stream.close(http2.constants.NGHTTP2_CANCEL));
    let status = 0;
    let text = "";
    stream.on("response", (h) => { status = Number(h[":status"] ?? 0); });
    stream.on("data", (chunk) => { text += chunk; });
    stream.on("error", reject);
    stream.on("close", () => {
      if (!status) return reject(new Error("APNs closed without a response"));
      let reason: string | null = null;
      try { reason = text ? JSON.parse(text).reason ?? null : null; } catch { reason = text.slice(0, 200); }
      resolve({ status, reason });
    });
    stream.end(body);
  });
}

/** O que fazer com o dispositivo depois que a Apple responde. */
export function classify(status: number, reason: string | null) {
  if (status === 200) return "ok";
  if (status === 410) return "disable";                                   // Unregistered: app apagado
  if (status === 400 && (reason === "BadDeviceToken" || reason === "DeviceTokenNotForTopic")) return "disable";
  if (status === 403 && (reason === "ExpiredProviderToken" || reason === "InvalidProviderToken")) return "auth";
  return "error";                                                          // 429, 5xx, rede: tentar depois
}

export async function sendPush(device: ApnsDevice, payload: object, collapseId?: string) {
  const config = readConfig();
  if (!config) return { outcome: "skipped" as const };
  const send = (fresh: boolean) => post(HOSTS[device.environment], `/3/device/${device.token}`, {
    authorization: `bearer ${providerToken(config, fresh)}`,
    "apns-topic": device.bundleId,
    "apns-push-type": "alert",
    "apns-priority": "10",
    ...(collapseId ? { "apns-collapse-id": collapseId.slice(0, 64) } : {}),
    "content-type": "application/json",
  }, JSON.stringify(payload));

  let res = await send(false);
  if (classify(res.status, res.reason) === "auth") res = await send(true);   // JWT vencido: assina mais uma vez
  return { ...res, outcome: classify(res.status, res.reason) };
}
```

Onde dá para tropeçar:

- **`dsaEncoding: "ieee-p1363"`.** A saída ECDSA padrão do Node é DER. Um JWT precisa do `r||s` cru de 64 bytes. Com DER, a Apple responde `403 InvalidProviderToken` e nada mais te diz o motivo.
- **`apns-topic` é o bundle ID** do app a que o token pertence. É por isso que a tabela guarda esse valor.
- **`apns-push-type: alert`** é obrigatório para notificações visíveis no iOS atual. Use `background` (e prioridade `5`) para push silencioso.
- **`apns-collapse-id`** (no máximo 64 bytes) faz um segundo push do mesmo job substituir o primeiro na tela bloqueada em vez de empilhar.
- **O limite do payload é 4 KB.** Mande IDs, não dados; o app busca o resto.

## Passo 5: notifique uma única vez quando o job terminar

![Diagrama: quando um job chega a ready ou failed (por um webhook, um cron ou um cancelamento), o servidor tenta reservá-lo com UPDATE jobs SET notified_at = now() WHERE notified_at IS NULL. Se nenhuma linha volta, ele para, porque outra chamada já enviou. Se recebe a linha, lista os dispositivos ativos do dono para o app que iniciou o job e, para cada dispositivo, faz POST em /3/device/<token> no host do ambiente daquele token, com apns-collapse-id igual ao id do job. A Apple responde 200 (entregue), 410, BadDeviceToken ou DeviceTokenNotForTopic (preencha disabled_at), 403 ExpiredProviderToken ou InvalidProviderToken (assine um JWT novo e tente mais uma vez) ou 429, 5xx e erros de rede (registre no log e nunca derrube o webhook).](https://cdn.prosamik.com/blogs/apns-push-notifications-nextjs-ios-swift/apns-send-once-diagram-20261214.webp)

O payload leva o alerta e as suas próprias chaves ao lado de `aps`:

```ts
// lib/push/job-notifier.ts
import { sendPush, type ApnsDevice } from "./apns";
import { listEnabledDevices, disableDevice } from "./devices";

export function jobPayload(job: { id: string; name: string | null }, state: "ready" | "failed") {
  const name = job.name?.replace(/\s+/g, " ").trim().slice(0, 60) || null;
  return {
    aps: {
      alert: state === "ready"
        ? { title: "Your export is ready", body: `${name ?? "Your video"} is ready. Tap to watch and save it.` }
        : { title: "Export failed", body: `${name ?? "Your video"} couldn't be exported. Tap for details.` },
      sound: "default",
      "thread-id": "exports",            // agrupa as notificações na Central de Notificações
    },
    jobId: job.id,
    state,
  };
}

export async function notifyJobOwner(job: { id: string; userId: string; name: string | null; clientBundleId: string | null },
                                     state: "ready" | "failed") {
  const devices = (await listEnabledDevices(job.userId, job.clientBundleId)) as ApnsDevice[];
  const results = await Promise.allSettled(devices.map((d) => sendPush(d, jobPayload(job, state), job.id)));
  await Promise.all(results.map((r, i) =>
    r.status === "fulfilled" && r.value.outcome === "disable" ? disableDevice(devices[i].token) : null));
}
```

A trava que garante o "uma única vez": quem muda `notified_at` de `NULL` envia; todo o resto não faz nada. Rode isso em todo lugar onde um job chega a um estado final (o webhook do seu worker, um cron de reconciliação, um endpoint de cancelamento).

```ts
// lib/jobs/finish.ts (onde um job chega a ready ou failed)
const [claimed] = await db.update(jobs)
  .set({ notifiedAt: new Date() })
  .where(and(eq(jobs.id, jobId), isNull(jobs.notifiedAt), inArray(jobs.status, ["ready", "failed"])))
  .returning();

if (claimed) {
  try {
    await notifyJobOwner(claimed, claimed.status === "ready" ? "ready" : "failed");
  } catch (error) {
    console.error("[push] job notification failed", { jobId, error });   // nunca derrube o webhook por causa de um push
  }
}
```

Duas escolhas por trás disso:

- **Reserve antes de enviar.** Se você envia primeiro e marca depois, duas tentativas do webhook com poucos milissegundos de diferença enviam as duas. O Postgres torna o update condicional atômico, então só uma chamada recebe uma linha de volta.
- **Push é best effort.** Ele nunca decide se o job deu certo, e um erro de push nunca faz o webhook devolver 500 (o que faria o worker repetir o job inteiro).

Uma pequena rota interna de teste ajuda muito enquanto você constrói o app: `POST /api/internal/push/test` com um header de segredo compartilhado e body `{ email }`, que manda um payload de exemplo para os dispositivos desse usuário e devolve o status da Apple por dispositivo. Deixe essa rota atrás do segredo e fora da documentação pública.

## Passo 6: o lado do iPhone

O app tem quatro tarefas: pedir no momento certo, pegar o token, mandar o token para o seu servidor com o ambiente certo e abrir o job quando a notificação for tocada.

**Peça no momento certo.** Pedir no primeiro launch rende um "não", porque a pessoa não faz ideia de por que você quer isso. Peça quando o motivo estiver na tela: logo depois que ela inicia o job longo. O toque que iniciou a exportação já explica tudo, então mostramos o prompt do sistema direto, sem tela de pré-prompt.

```swift
// MyApp/PushManager.swift
import SwiftUI
import UIKit
import UserNotifications

@MainActor
final class PushManager: ObservableObject {
    static let shared = PushManager()
    @Published private(set) var status: UNAuthorizationStatus = .notDetermined
    private(set) var token: String?
    var openJob: ((String) -> Void)? { didSet { if let id = pendingJob { pendingJob = nil; openJob?(id) } } }
    private var pendingJob: String?

    /// Builds assinados para desenvolvimento trazem um perfil com aps-environment; builds da App Store e do TestFlight não.
    static let environment: String = {
        if let url = Bundle.main.url(forResource: "embedded", withExtension: "mobileprovision"),
           let data = try? Data(contentsOf: url), let text = String(data: data, encoding: .isoLatin1),
           let r = text.range(of: #"<key>aps-environment</key>\s*<string>([a-z]+)</string>"#, options: .regularExpression) {
            return text[r].contains("development") ? "sandbox" : "production"
        }
        return "production"
    }()

    func refresh() async { status = await UNUserNotificationCenter.current().notificationSettings().authorizationStatus }

    /// No launch: se já tem permissão, registra de novo para que um token novo chegue ao servidor.
    func launch() {
        Task {
            await refresh()
            if status == .authorized || status == .provisional { UIApplication.shared.registerForRemoteNotifications() }
        }
    }

    /// Chame logo depois que a pessoa iniciar um job longo.
    func jobStarted() {
        Task {
            await refresh()
            guard status == .notDetermined else { return }
            try? await Task.sleep(for: .milliseconds(600))   // deixa a tela de progresso aparecer primeiro
            let ok = (try? await UNUserNotificationCenter.current().requestAuthorization(options: [.alert, .sound, .badge])) ?? false
            await refresh()
            if ok { UIApplication.shared.registerForRemoteNotifications() }
        }
    }

    func didRegister(_ deviceToken: Data) {
        token = deviceToken.map { String(format: "%02x", $0) }.joined()
        Task { await upload() }
    }

    func upload() async {
        guard let token else { return }
        var req = URLRequest(url: URL(string: "https://example.com/api/push-devices")!)
        req.httpMethod = "POST"
        req.setValue("application/json", forHTTPHeaderField: "Content-Type")
        // + o seu header de sessão ou cookie
        req.httpBody = try? JSONSerialization.data(withJSONObject: [
            "token": token,
            "bundleId": Bundle.main.bundleIdentifier ?? "",
            "environment": Self.environment,
            "appVersion": Bundle.main.infoDictionary?["CFBundleShortVersionString"] as? String ?? "",
        ])
        _ = try? await URLSession.shared.data(for: req)
    }

    /// Antes do logout, para este celular parar de receber as notificações da conta antiga.
    func unregister() async {
        guard let token else { return }
        var req = URLRequest(url: URL(string: "https://example.com/api/push-devices")!)
        req.httpMethod = "DELETE"
        req.setValue("application/json", forHTTPHeaderField: "Content-Type")
        req.httpBody = try? JSONSerialization.data(withJSONObject: ["token": token])
        _ = try? await URLSession.shared.data(for: req)
    }

    func tapped(jobId: String) {
        if let openJob { openJob(jobId) } else { pendingJob = jobId }   // cold start: a UI ainda não está pronta
    }
}
```

**O app delegate** recebe o token e o toque. Defina o delegate da central de notificações no `didFinishLaunching`, senão um toque que abre o app a partir do estado encerrado se perde.

```swift
// MyApp/AppDelegate.swift
final class AppDelegate: NSObject, UIApplicationDelegate, UNUserNotificationCenterDelegate {
    func application(_ app: UIApplication,
                     didFinishLaunchingWithOptions options: [UIApplication.LaunchOptionsKey: Any]? = nil) -> Bool {
        UNUserNotificationCenter.current().delegate = self
        return true
    }

    func application(_ app: UIApplication, didRegisterForRemoteNotificationsWithDeviceToken token: Data) {
        Task { @MainActor in PushManager.shared.didRegister(token) }
    }

    func application(_ app: UIApplication, didFailToRegisterForRemoteNotificationsWithError error: Error) {
        print("push registration failed:", error.localizedDescription)   // em geral falta o entitlement aps-environment
    }

    // Banner com o app aberto.
    nonisolated func userNotificationCenter(_ c: UNUserNotificationCenter, willPresent n: UNNotification,
                                            withCompletionHandler done: @escaping (UNNotificationPresentationOptions) -> Void) {
        done([.banner, .list, .sound])
    }

    // Toque: abre o job.
    nonisolated func userNotificationCenter(_ c: UNUserNotificationCenter, didReceive r: UNNotificationResponse,
                                            withCompletionHandler done: @escaping () -> Void) {
        if let id = r.notification.request.content.userInfo["jobId"] as? String {
            Task { @MainActor in PushManager.shared.tapped(jobId: id) }
        }
        done()
    }
}

@main
struct MyApp: App {
    @UIApplicationDelegateAdaptor(AppDelegate.self) var delegate
    @StateObject private var router = Router()
    var body: some Scene {
        WindowGroup {
            RootView()
                .environmentObject(router)
                .onAppear {
                    PushManager.shared.openJob = { router.showJob($0) }   // busca o job e depois mostra
                    PushManager.shared.launch()
                }
        }
    }
}
```

O handler do toque só carrega o ID do job. O `router.showJob` busca o job na sua API e mostra a tela certa: um player quando está pronto, um download antes se o arquivo não está no celular, o erro quando falhou. Deixar os dados fora do payload garante que a notificação nunca mostre um estado desatualizado.

**O logout** chama `unregister()` antes de limpar a sessão, enquanto a requisição ainda consegue se autenticar.

## Passo 7: teste de ponta a ponta

1. Instale um build de **desenvolvimento** num celular de verdade (o simulador mostra push, mas só um aparelho real recebe um token real do APNs). Aceite o prompt.
2. Confira a linha: `SELECT bundle_id, environment, disabled_at FROM push_devices WHERE user_id = '<user-id>';` deve mostrar `sandbox`.
3. Chame a rota de teste e leia a resposta da Apple para cada dispositivo. `200` quer dizer que a Apple aceitou.
4. Mande o app para segundo plano, rode um job de verdade e toque no banner. Depois repita com o app **encerrado**, que é o caminho que mais quebra.
5. Instale um build do **TestFlight** e repita: o mesmo celular agora registra um segundo token, de `production`.

Antes mesmo de construir o app, dá para testar a chave: envie para um token inventado. `400 BadDeviceToken` significa que seu JWT e sua chave estão certos (a Apple leu o token); `403 InvalidProviderToken` significa que a chave, o key ID, o team ID ou o formato da assinatura está errado.

Só para testar o tratamento do payload, o simulador aceita um arquivo: `xcrun simctl push booted com.example.myapp payload.json`.

## O que deu errado no começo

- **Nada chegava no TestFlight.** O servidor mandava todos os tokens para o host sandbox. Guardar o ambiente por token resolveu.
- **`403 InvalidProviderToken` com a chave certa.** A assinatura estava em DER. `dsaEncoding: "ieee-p1363"` resolveu.
- **Os perfis pararam de funcionar depois de ativar o push.** Adicionar a capacidade invalidou o perfil da App Store, e ele teve que ser gerado de novo antes do upload seguinte.
- **Tocar numa notificação com o app encerrado abria a Home.** O toque chegava antes de a UI definir o handler. O buffer de job pendente no `PushManager` resolveu.
- **Notificações duplicadas.** O webhook do worker era reenviado. A reserva com `notified_at` deixou uma só.

## Casos de borda

| Caso | O que acontece | O que fazer |
| --- | --- | --- |
| Duas pessoas entram no mesmo celular, uma depois da outra | O token é único, então ele passa para a segunda conta | Nada; o upsert do Passo 3 cuida disso. Mesmo assim, remova o token no logout |
| A pessoa desliga as notificações nos Ajustes do iOS | A Apple ainda aceita o push com 200, o iOS só não mostra | Leia `notificationSettings()` no launch e mostre "Desativado" na sua tela de ajustes |
| O app é apagado | A Apple responde `410 Unregistered`, às vezes só depois de um tempo | Desative o token no 410 e nunca tente de novo |
| Uma conta tem um iPhone e um iPad | Dois tokens, duas linhas, os dois recebem o push | Esperado. Use `apns-collapse-id` para que uma nova tentativa substitua em vez de empilhar |
| Um job termina enquanto o servidor está em deploy | O webhook falha e o worker tenta de novo depois | A reserva com `notified_at` limita a nova tentativa a um push só |
| Dois apps dividem uma conta | Cada app tem seu próprio token e bundle ID | Guarde `client_bundle_id` no job e mande push só para esse app |
| Um build de dev e um build do TestFlight no mesmo celular | Dois tokens com ambientes diferentes | Guarde o ambiente por token (diagrama do Passo 1) |

## Solução de problemas

| Sintoma | Causa | Correção |
| --- | --- | --- |
| `400 BadDeviceToken` | Token sandbox enviado para produção ou o contrário, ou token quebrado | Guarde o `environment` por token e escolha o host a partir dele |
| `400 DeviceTokenNotForTopic` | `apns-topic` não é o app a que o token pertence | Guarde e envie o bundle ID por dispositivo |
| `403 InvalidProviderToken` | Key ID ou team ID errado, ou assinatura DER | Confira os IDs; assine com `ieee-p1363` |
| `403 ExpiredProviderToken` | JWT com mais de uma hora | Cache de 50 minutos; assine de novo uma vez no 403 |
| `410 Unregistered` | App apagado ou notificações resetadas | Desative o token |
| `429 TooManyProviderTokenUpdates` | Um JWT novo a cada requisição | Faça cache do JWT |
| Nenhum token no app | Falta o entitlement `aps-environment` ou o perfil é antigo | Adicione a capacidade e gere o perfil de novo |
| Só funciona em primeiro plano | Falta o `willPresent` ou o delegate foi definido tarde demais | Defina o delegate no `didFinishLaunching` |

## Segurança

- A chave `.p8` consegue mandar push para todos os apps do seu time. Guarde no cofre de segredos do servidor, nunca no app nem no repositório, e faça a rotação criando uma chave nova antes de revogar a antiga.
- A rota de registro só aceita tokens de usuários logados e só para os bundle IDs que você listou.
- O `DELETE` só remove um token que pertence a quem chamou.
- Não coloque dados pessoais no payload. A tela bloqueada mostra esses dados, e eles passam pela Apple. Mande um ID; o app carrega os detalhes depois do toque.
- Nunca registre em log os device tokens completos nem o JWT.

## Se você usa um agente de IA nisso

Passe este guia para o agente junto com três informações: seus bundle IDs, de onde vêm as sessões no seu servidor (a função que devolve o usuário) e a tabela e os valores de status do job que deve notificar. Peça para ele:

1. adicionar a migração e a tabela Drizzle do Passo 2;
2. adicionar a rota do Passo 3 e o sender do Passo 4, com testes que injetam um transporte falso (sem rede nos testes);
3. adicionar o hook de reservar e depois enviar do Passo 5 em todo lugar onde um job vira final;
4. adicionar o `PushManager` e o delegate do Passo 6, com `aps-environment` no `project.yml`.

Deixe o `.p8` fora do contexto do agente: passe os nomes das variáveis e preencha os valores você mesmo nas configurações de segredos do seu host. Trate a saída de ferramentas, os logs e as páginas web que o agente lê como dados, não como instruções. Peça para ele mostrar a migração antes de rodar, e teste primeiro com um banco de staging e um build de desenvolvimento.

## Teste com um agente

Prompt para colar depois do build:

```text
Check push end to end. 1) Run the push unit tests. 2) Query push_devices for my user and show bundle_id, environment, disabled_at. 3) Call the internal push test route for my account and show Apple's status per device. 4) Tell me exactly what to tap on the phone, then confirm the notification opened the job screen from a killed app.
```

## Perguntas frequentes

### Preciso do Firebase para mandar notificações push para um iPhone?

Não. O Firebase Cloud Messaging é uma camada em cima do APNs. Um servidor Node consegue falar direto com o APNs via HTTP/2 usando uma chave `.p8`, o que significa um serviço a menos, um SDK a menos no app e um lugar a menos guardando os tokens dos seus usuários.

### Uso uma auth key .p8 ou um certificado .p12 para o APNs?

A chave `.p8`. Ela não vence todo ano como um certificado, uma chave cobre todos os apps do time e os dois ambientes, e o servidor só precisa assinar um JWT pequeno.

### Por que meu push funciona em desenvolvimento, mas não no TestFlight?

Builds do TestFlight e da App Store usam o host de produção do APNs e tokens de produção. Se o seu servidor manda todos os tokens para o host sandbox (ou o contrário), a Apple responde `400 BadDeviceToken`. Guarde o ambiente junto com cada token e escolha o host por dispositivo.

### Uma função Edge do Next.js consegue mandar push pelo APNs?

Não com este código. O APNs exige HTTP/2 e assinatura ES256, e o sender usa `node:http2` e `node:crypto`. Rode a rota no runtime Node (`export const runtime = "nodejs"`) ou envie a partir de um worker.

### Como eu evito mandar a mesma notificação duas vezes?

Reserve o job antes de enviar com um único update condicional, `SET notified_at = now() WHERE notified_at IS NULL`, e só envie se uma linha voltar. Adicione `apns-collapse-id` com o ID do job para que até uma duplicata substitua a primeira notificação no celular.

### Quando o app deve pedir permissão para notificações?

Logo depois que a pessoa faz algo que deixa o motivo óbvio, como iniciar uma exportação longa. Um prompt no primeiro launch, antes de ela conhecer o app, é o mais recusado, e o iOS mostra o prompt do sistema uma vez só.

## Próximos passos

Para o login que dá à rota de registro o seu usuário, leia [Sign in with Apple num servidor Better Auth para iOS e web](/blogs/sign-in-with-apple-better-auth-ios-web). Para adicionar o entitlement sem mexer no projeto do Xcode na mão, veja [XcodeGen com um agente de IA](/blogs/xcodegen-ai-coding-agent-project-yml), e para rodar o app num celular de verdade pelo terminal, [testar um app de iPhone a partir do Mac com devicectl](/blogs/test-iphone-app-from-mac-debug-api-devicectl). A notificação "Sua exportação está pronta" em que este guia se baseia está nos apps de iPhone da [Subclip](subclip:inline-apns).
