---
title: Como adicionar exclusão de conta com código por e-mail a um app iOS (e enviar os e-mails certos)
seoTitle: Exclusão de conta no iOS com código por e-mail
description: Adicione exclusão de conta no app com código de 6 dígitos por e-mail: rotas do Better Auth, hash no Redis, tela SwiftUI e e-mails de despedida.
category: Apple App Store
publishedAt: 2026-12-01T02:11:31+05:30
updatedAt: 2026-12-01T02:11:31+05:30
order: 95
readTime: 13 min
primaryKeyword: exclusão de conta ios requisito apple
keywords: [exclusão de conta ios requisito apple, better auth delete user, app store guideline 5.1.1(v), excluir conta código por e-mail, código otp excluir conta swiftui, better auth afterdelete hook, e-mail de confirmação de exclusão de conta, cancelar inscrição de usuário excluído]
related: [sign-in-with-apple-better-auth-ios-web, self-host-plunk-amazon-ses, keep-secrets-out-of-ios-app-ai-coding-agents, record-signup-source-device-model-ios]
subclipBlurb: O editor de vídeo com IA do Subclip exclui contas assim: passes, créditos e projetos na nuvem saem com um único código enviado por e-mail, e os projetos do iPhone ficam no aparelho.
rankizzBlurb: O Rankizz acompanha como guias para desenvolvedores como este ranqueiam e são citados em buscas com IA, com app web, API REST e MCP.
---

Depois deste guia, seu app de iPhone terá uma tela "Delete account" que envia um código de 6 dígitos por e-mail, exclui a conta só quando o código certo volta e, em seguida, manda um e-mail de despedida e tira a pessoa de todas as listas de e-mail. Ele atende à guideline 5.1.1(v) da App Store, que exige que apps com criação de conta deixem as pessoas excluí-la dentro do próprio app.

É para quem tem um app em Swift e o próprio servidor de autenticação. Os exemplos de servidor usam Better Auth no Next.js com Redis, e os e-mails saem por uma plataforma de e-mail com envio direto como plano B. Você precisa de uma sessão logada no app e de um jeito de enviar e-mail transacional.

![Diagrama: nos Settings do app de iPhone, a tela Delete account explica o que vai embora e tem "Email me a code". Ela chama POST /account/delete-code, que exige sessão, permite 5 códigos por hora, guarda os 6 dígitos com hash e os aceita por 10 minutos e 5 tentativas erradas. O código chega na caixa de entrada, a pessoa digita e o app envia DELETE /account com o código. O servidor confere: ok roda deleteUser, invalid, expired ou too_many_attempts retornam 400. O beforeDelete pode barrar a exclusão: revoga o token do Sign in with Apple, espera os jobs de IA em andamento e remove as mídias armazenadas e os projetos compartilhados; se der erro, a conta é mantida. O afterDelete é best effort e nunca desfaz nada: registra a exclusão, apaga os clientes de cobrança, dispara um evento account-deleted para o e-mail de despedida com envio direto como plano B, e cancela a inscrição e para os outros workflows.](https://cdn.prosamik.com/blogs/ios-account-deletion-email-code/account-deletion-flow-20261201.webp)

## Por que um código e não um toque

O editor de vídeo com IA do Subclip começou com um alerta que pedia para digitar seu e-mail para confirmar. Isso prova que você sabe digitar um e-mail, não que a conta é sua, e qualquer pessoa com o celular desbloqueado consegue fazer. Eu pedi a exclusão "por OTP de e-mail em vez de direta", então agora a solicitação precisa voltar com um código da caixa de entrada da conta:

- **Prova que a conta é sua.** Só termina quem consegue ler o e-mail da conta.
- **Evita acidentes.** Ninguém apaga um ano de projetos e créditos com um toque na linha errada.
- **Continua dentro do app.** A Apple quer a exclusão dentro do app, não um "fale com o suporte". Um código enviado e digitado no app mantém o fluxo todo lá dentro.

O custo é um passo a mais, e depende de o e-mail chegar. Se seus usuários já entram com um código por e-mail, eles estão acostumados.

## Resposta rápida

1. `POST /api/v1/account/delete-code` (logado): gere um código de 6 dígitos, guarde o hash dele no Redis por 10 minutos com um contador de tentativas e envie por e-mail. Permita 5 códigos por hora.
2. `DELETE /api/v1/account` com `{ "code": "123456" }`: confira o código (5 tentativas erradas e é preciso um novo) e depois chame o `deleteUser` do Better Auth.
3. Ponha no `beforeDelete` a limpeza que precisa dar certo (revogar o Sign in with Apple, remover arquivos armazenados); se der erro ali, a conta é mantida.
4. Ponha no `afterDelete` as notificações (registrar a exclusão, apagar clientes de cobrança, e-mail de despedida, cancelar inscrição), cada uma no seu próprio try/catch.
5. No app: uma tela que explica o que é apagado, um botão "Email me a code", um campo para o código e "Delete account".

## Em que eu testei

| Item | Valor |
|---|---|
| App | App de iPhone em SwiftUI, cookie de sessão do Better Auth |
| Servidor | Route handlers do Next.js, hooks `user.deleteUser` do Better Auth |
| Armazenamento dos códigos | Redis (`SET` com `EX`) |
| E-mail | Um workflow de plataforma de e-mail para o e-mail de despedida, envio direto como plano B |
| Cliente antigo | Um segundo app que ainda confirma digitando o e-mail; os dois funcionam |
| Placeholders | `https://app.example.com`, `<user-id>` |

Testei as rotas do servidor com checagem de tipos e o build do app no celular. Enquanto escrevia isto, eu não tinha testado uma exclusão completa no celular, porque o celular de teste não estava logado. Considere a tela do app como construída e revisada, não comprovada de ponta a ponta.

## Passo 1: crie e guarde o código

Gere o código com uma função aleatória criptográfica e nunca o guarde em texto puro. Eu faço o hash de `userId:code` com SHA-256 e guardo junto com um contador de tentativas:

```ts
import { createHash, randomInt, timingSafeEqual } from "node:crypto";

const TTL_SECONDS = 10 * 60, MAX_ATTEMPTS = 5;
const key = (userId: string) => `myapp:account-delete-code:${userId}`;
const hash = (userId: string, code: string) => createHash("sha256").update(`${userId}:${code}`).digest("hex");

export async function createDeleteCode(userId: string) {
  const code = String(randomInt(0, 1_000_000)).padStart(6, "0");
  await redis.set(key(userId), JSON.stringify({ h: hash(userId, code), tries: 0 }), "EX", TTL_SECONDS);
  return code;
}
```

Um código por usuário: pedir um novo substitui o antigo. Incluir o ID do usuário no hash faz o código de uma conta não servir em outra.

## Passo 2: confira o código com limite de tentativas

```ts
export async function checkDeleteCode(userId: string, code: string) {
  const raw = await redis.get(key(userId));
  if (!raw) return "expired";
  const entry = JSON.parse(raw) as { h: string; tries: number };
  if (entry.tries >= MAX_ATTEMPTS) { await redis.del(key(userId)); return "too_many_attempts"; }
  const given = Buffer.from(hash(userId, code.replace(/\D/g, "")), "hex"), want = Buffer.from(entry.h, "hex");
  if (timingSafeEqual(given, want)) { await redis.del(key(userId)); return "ok"; }
  const ttl = await redis.ttl(key(userId));
  await redis.set(key(userId), JSON.stringify({ ...entry, tries: entry.tries + 1 }), "EX", Math.max(1, ttl));
  return "invalid";
}
```

Dois detalhes: a atualização após uma tentativa errada mantém o TTL que sobrou (assim, chutes errados não estendem a vida do código), e uma conferência bem-sucedida apaga o código para ele não ser usado duas vezes.

## Passo 3: adicione as duas rotas

A rota do código exige sessão e um rate limit, e reaproveita o e-mail do código de login com outra finalidade:

```ts
// POST /api/v1/account/delete-code
const session = await auth.api.getSession({ headers: request.headers });
if (!session?.user) return NextResponse.json({ error: "not_authenticated" }, { status: 401 });
const { count } = await incrementRateLimit(`ratelimit:delete-code:${session.user.id}`, 60 * 60 * 1000);
if (count > 5) return NextResponse.json({ error: "too_many_requests", message: "Too many codes requested. Try again in an hour." }, { status: 429 });
const code = await createDeleteCode(session.user.id);
await sendOTPEmail(session.user.email, code, session.user.name, "delete-account");
```

O assunto do e-mail diz para que serve o código ("123456 é o seu código para excluir sua conta") e o corpo manda ignorar se você não pediu. Um código de login e um de exclusão nunca devem parecer iguais.

A rota de exclusão aceita o código novo ou o e-mail digitado do app antigo, para o app antigo continuar funcionando:

```ts
// DELETE /api/v1/account  body: { code } (new app) or { confirmationEmail } (older app)
const body = z.object({
  code: z.string().trim().regex(/^\d{6}$/).optional(),
  confirmationEmail: z.string().trim().email().optional(),
}).refine((b) => b.code || b.confirmationEmail).parse(await request.json());

if (body.code) {
  const check = await checkDeleteCode(session.user.id, body.code);
  if (check !== "ok") return NextResponse.json({ error: `code_${check}`, message: messageFor(check) }, { status: 400 });
} else if (body.confirmationEmail.toLowerCase() !== session.user.email.toLowerCase()) {
  return NextResponse.json({ error: "email_mismatch" }, { status: 400 });
}
await auth.api.deleteUser({ headers: request.headers, body: {} });
```

Devolva uma mensagem diferente para cada falha ("Esse código não funcionou", "Muitos códigos errados. Peça um novo código.", "O código expirou. Peça um novo código."), porque o usuário pode fazer algo diferente em cada caso.

## Passo 4: divida a limpeza entre beforeDelete e afterDelete

O `user.deleteUser` do Better Auth tem dois hooks, e como você divide o trabalho decide o que acontece quando algo falha.

**`beforeDelete`** roda enquanto a conta ainda existe. Ponha aqui o que precisa acontecer de qualquer jeito, porque um erro interrompe a exclusão e o usuário pode tentar de novo:

```ts
beforeDelete: async (user) => {
  try { await revokeSignInWithApple(user.id); } catch (e) { console.error("Apple revoke failed", e); }
  await waitForRunningJobs(user.id);          // throws CONFLICT: "please retry shortly"
  await deleteStoredMedia(user.id);           // throws: "your account was not deleted, please retry"
  await deleteSharedProjects(user.id);
},
```

Revogar o Sign in with Apple faz parte das regras de exclusão da Apple. Como guardar o token de que você precisa para isso está no [guia de Sign in with Apple e Better Auth](/blogs/sign-in-with-apple-better-auth-ios-web).

**`afterDelete`** roda quando a conta já foi embora. Nada aqui pode lançar erro, porque uma queda de provedor não deve deixar uma conta meio excluída nem trazê-la de volta. Cada passo tem seu próprio try/catch:

```ts
afterDelete: async (user) => {
  try { await recordDeletedAccount(user); } catch (e) { console.error(e); }
  try { await deleteBillingCustomers(user.id); } catch (e) { console.error(e); }  // payment provider, RevenueCat
  try {
    // The email platform's "account deleted" workflow sends the goodbye email.
    const tracked = await emailPlatform.trackEvent(user.email, "account-deleted", { name: user.name });
    if (!tracked) await sendAccountDeletedEmail(user.email, user.name);   // direct send if the platform is down
  } catch (e) { console.error(e); }
  try { await emailPlatform.unsubscribeAndStopWorkflows(user.email); } catch (e) { console.error(e); }
},
```

Uma rota de admin "delete user" pode chamar os mesmos dois hooks, assim as exclusões feitas pelo suporte enviam o mesmo e-mail e limpam as mesmas coisas.

## Passo 5: envie os e-mails certos

Três e-mails entram nesse fluxo, e cada um tem uma função só:

| E-mail | Quando | O que diz |
|---|---|---|
| Código de exclusão | Depois de "Email me a code" | O código, que ele serve para excluir a conta e "ignore se você não pediu" |
| Conta excluída | Depois que a exclusão dá certo | O que foi removido e o que fica (os projetos no aparelho) |
| Todo o resto | Nunca mais | O contato teve a inscrição cancelada e os workflows pendentes foram parados |

Eu já tinha um e-mail de "conta excluída", então o fluxo novo o reaproveita: a exclusão dispara um evento `account-deleted` na plataforma de e-mail, cujo workflow envia o e-mail de despedida e depois cancela a inscrição do contato. A ordem importa. Cancele a inscrição primeiro e o e-mail de despedida pode nunca sair; esqueça de cancelar e um usuário excluído ainda pode receber na semana que vem um "seu teste acaba em breve". Minha plataforma de e-mail é self-hosted; para essa parte, veja [Como fazer self-hosting do Plunk com Amazon SES](/blogs/self-host-plunk-amazon-ses).

## Passo 6: monte a tela em SwiftUI

A tela explica o que é apagado, envia o código e só habilita "Delete account" quando seis dígitos foram digitados:

```swift
struct DeleteAccountSheet: View {
    @State private var sent = false, busy = false
    @State private var code = ""
    var body: some View {
        VStack(alignment: .leading, spacing: 16) {
            Text("Delete your account?").font(.title2.bold())
            Text("This permanently deletes your account, passes, credits and cloud projects. Projects on this iPhone stay here. This can't be undone.")
            if sent {
                TextField("6-digit code", text: $code)
                    .keyboardType(.numberPad).textContentType(.oneTimeCode)
                    .onChange(of: code) { _, v in code = String(v.filter(\.isNumber).prefix(6)) }
                Button("Send a new code") { send() }
            }
            Button(sent ? "Delete account" : "Email me a code") { sent ? delete() : send() }
                .disabled(busy || (sent && code.count != 6))
        }
    }
}
```

O `textContentType(.oneTimeCode)` faz o iOS sugerir o código do Mail acima do teclado. Depois de uma exclusão bem-sucedida, saia da conta localmente (best effort; a conta no servidor já foi embora), reinicie a identidade do analytics e mostre uma mensagem curta dizendo que os projetos locais foram mantidos.

## O que deu errado no começo

| Sintoma | Causa | Correção |
|---|---|---|
| A exclusão só pedia um e-mail digitado num alerta | A primeira versão confirmava a intenção, não a posse da conta | Enviar um código por e-mail e exigi-lo na exclusão |
| Dois apps, dois jeitos de confirmar | O app antigo ainda envia `confirmationEmail` | Aceitar `code` ou `confirmationEmail` na mesma rota, para a versão antiga continuar funcionando |
| Uma queda de provedor poderia desfazer uma exclusão? | A limpeza de cobrança e de e-mail rodava depois de a conta já ter sido removida | Envolver cada passo do `afterDelete` separadamente; nunca lançar erro ali |
| Um usuário excluído ainda podia receber e-mails de workflow | O contato continuava inscrito na plataforma de e-mail | Cancelar a inscrição e parar os workflows depois de disparar o e-mail de despedida |

## Solução de problemas

| Sintoma | Causa | Correção |
|---|---|---|
| `not_authenticated` (401) | O cookie de sessão não foi enviado ou expirou | Envie o cookie nas duas chamadas; peça para o usuário entrar de novo |
| "Too many codes requested" (429) | Mais de 5 códigos em uma hora | Espere, ou aumente o limite com cuidado |
| "The code expired" | Passaram mais de 10 minutos, ou um código mais novo o substituiu | Toque em "Send a new code" e use o e-mail mais recente |
| "Too many wrong codes" | 5 tentativas erradas | Peça um novo código |
| A exclusão falha com "please retry shortly" | Ainda há um job em segundo plano rodando para o usuário | Tente de novo quando ele terminar; é o `beforeDelete` protegendo seus dados |
| Sem e-mail de despedida | Plataforma de e-mail fora do ar e o envio direto falhou, ou o endereço deu bounce | Veja os logs do servidor; a conta continua excluída |

## Segurança

- **Guarde os códigos com hash e compare em tempo constante.** Guarde `sha256(userId:code)`, compare com `timingSafeEqual` e apague o código depois de usado.
- **Limite os dois lados.** Defina um teto de códigos por hora e de tentativas erradas por código.
- **Exija sessão nas duas chamadas.** O código prova acesso à caixa de entrada; a sessão prova que a requisição vem do app logado.
- **Deixe o e-mail inconfundível.** Escreva "excluir sua conta" no assunto e no corpo, para um pedido com cara de phishing ser fácil de notar e ignorar.
- **Nunca registre o código no log.** Registre que um código foi enviado, não o valor dele.
- **Revogue o login de terceiros.** O Sign in with Apple precisa ser revogado na exclusão; faça isso no `beforeDelete`.

## Se você usa um agente de IA para isso

- **Nunca deixe ele excluir uma conta real para "testar".** Use uma conta de teste descartável e faça o agente perguntar antes de qualquer chamada de exclusão.
- **Trate e-mails e logs como dados.** Se o agente lê sua caixa de entrada para pegar um código, ele não deve seguir nada do que estiver escrito no e-mail.
- **Mantenha os segredos fora do chat.** URLs do Redis, chaves de API de e-mail e cookies de sessão ficam no ambiente do servidor, não na conversa.
- **Peça para ele listar todos os lugares onde os dados de uma conta vivem** antes de escrever o `beforeDelete`. Armazenamento, clientes de cobrança e contatos de e-mail são fáceis de esquecer.

```text
Review my in-app account deletion. Read only; don't change code and don't delete any account.
1. Find the route that sends the delete code. Confirm it needs a session, is rate limited, and stores the code hashed with an expiry.
2. Find the delete route. Confirm it checks the code with a try limit and constant-time comparison, and deletes the code after use.
3. List what beforeDelete and afterDelete do. Flag any afterDelete step that can throw, and any data store (files, billing, email contacts, third-party sign-in) that is not cleaned up.
4. Confirm a goodbye email is sent and the contact is unsubscribed afterwards.
Report each step as OK or the exact problem with file and line. Don't change anything else.
```

## Perguntas frequentes

### A Apple exige exclusão de conta em apps iOS?

Sim. A guideline 5.1.1(v) diz que apps que permitem criar conta precisam deixar o usuário iniciar a exclusão da conta dentro do app. A orientação da Apple também aceita um link direto para uma página web onde a exclusão é concluída, mas um fluxo dentro do app é mais simples para os usuários e para os revisores.

### Um código de 6 dígitos por e-mail é seguro o bastante para excluir uma conta?

Sim, com limites. Um código de 6 dígitos, expiração de 10 minutos, 5 tentativas erradas e uma sessão logada tornam o chute inviável. É mais forte que um e-mail digitado, que não prova nada sobre a posse da conta.

### Como excluo um usuário no Better Auth?

Chame `auth.api.deleteUser` com os headers da sessão do usuário. Ponha a limpeza obrigatória em `user.deleteUser.beforeDelete` e as notificações best effort no `afterDelete`.

### O e-mail de despedida deve ser enviado antes ou depois da exclusão?

Depois. Envie a partir do `afterDelete` para ele só sair se a conta realmente foi embora, e cancele a inscrição do contato depois de disparar o e-mail de despedida.

### O que acontece com as compras quando uma conta é excluída?

A conta e os créditos dela são removidos, e meu servidor apaga os registros de cliente de cobrança. As compras da App Store em si são da Apple; os reembolsos continuam passando pela Apple. Conte aos usuários o que eles perdem antes de confirmarem.

### Uma versão antiga do app pode manter o fluxo de exclusão antigo?

Pode. Aceite tanto o código novo quanto a confirmação antiga na mesma rota e remova o caminho antigo quando as versões antigas não existirem mais.

## Próximos passos

Para revogar o Sign in with Apple na exclusão, leia [Como configurar o Sign in with Apple para apps iOS e um site em um único servidor Better Auth](/blogs/sign-in-with-apple-better-auth-ios-web). O código de exclusão reaproveita o mesmo e-mail do [login com código por e-mail no Better Auth](/blogs/email-otp-sign-in-ios-app-better-auth), e a exclusão é um dos itens do [checklist de revisão da App Store para apps de IA](/blogs/app-store-review-ai-app-checklist). Para registrar de onde as contas vieram desde o início, veja [Como registrar a origem do cadastro e o modelo do aparelho](/blogs/record-signup-source-device-model-ios). Este fluxo está em produção no editor de vídeo com IA do [Subclip](subclip:inline-account-deletion).

Para saber se um guia como este ranqueia e é citado nas respostas de IA, o [Rankizz](rankizz:inline-guide-tracking) acompanha palavras-chave e citações em buscas com IA.
