---
title: Como adicionar login com código por e-mail (OTP) a um app iOS com Better Auth (e por que magic links não funcionam em apps)
seoTitle: Login com código por e-mail no iOS com Better Auth
description: Login sem senha por código de e-mail em um app SwiftUI com Better Auth: tipo sign-in, uma conta para web e app, sessão no Keychain e código para o App Review.
category: Apple App Store
publishedAt: 2026-12-01T02:10:51+05:30
updatedAt: 2026-12-01T05:49:32+05:30
order: 101
readTime: 16 min
primaryKeyword: better auth email otp
keywords: [better auth email otp, login sem senha app ios, magic link vs otp mobile, login com código por e-mail swiftui, better auth emailotp tipo sign-in, preenchimento automático código de uso único ios, conta demo app review otp, better auth generateotp]
related: [sign-in-with-apple-better-auth-ios-web, google-sign-in-ios-better-auth, keep-secrets-out-of-ios-app-ai-coding-agents, app-store-review-ai-app-checklist]
subclipBlurb: O app de iPhone do Subclip faz login com um código de 6 dígitos por e-mail no mesmo servidor Better Auth do site, então passes e créditos acompanham uma única conta.
rankizzBlurb: O Rankizz acompanha se seus guias de autenticação e de App Store ranqueiam no Google e são citados pela busca com IA, com app web, API REST e MCP.
---

Depois deste guia, um app de iPhone faz login com um código de 6 dígitos enviado por e-mail, sem senha e sem redirecionar para a web, no mesmo servidor Better Auth que o seu site já usa. O site continua com o magic link. Os dois caem na mesma conta, então compras e créditos acompanham a pessoa.

## Resposta rápida

1. Ative o plugin `emailOTP` do Better Auth e faça o `sendVerificationOTP` enviar um e-mail de verdade quando `type === "sign-in"`. De fábrica, meu servidor só mandava código para `email-verification`, então os pedidos de login retornavam `{"success":true}` e nada chegava.
2. No app, chame `POST /api/auth/email-otp/send-verification-otp` com `{ email, type: "sign-in" }` e depois `POST /api/auth/sign-in/email-otp` com `{ email, otp }`.
3. Guarde o cookie de sessão no Keychain e atualize a sessão ao abrir o app.
4. Use `.textContentType(.oneTimeCode)` e um teclado numérico para o iOS oferecer o código acima do teclado.
5. Deixe o site nos magic links. Um magic link abre no navegador que tratar o toque, então dentro de um app ele faz login no Safari, não no app.
6. Para o App Review, dê a um e-mail de revisão um código fixo, definido por um admin, com `generateOTP`. Ele continua sendo enviado por e-mail, continua travando após três tentativas erradas e a conta não guarda nada de valor.

![Diagrama: o app de iPhone envia o e-mail com type sign-in ao servidor Better Auth, o generateOTP do servidor devolve um código de admin para o e-mail de revisão ou um código aleatório de seis dígitos para todos os outros, o sendVerificationOTP envia o código por e-mail, a pessoa digita ou preenche automaticamente, o app envia email e otp para sign-in/email-otp e recebe um cookie de sessão guardado no Keychain. O site mantém o magic link, porque um link faz login no navegador que o abrir.](https://cdn.prosamik.com/blogs/email-otp-sign-in-ios-app-better-auth/otp-sign-in-sequence-20261201.webp)

## Por que um código, e não magic link nem senha

Meu site já fazia login com magic link: você digita o e-mail, clica no link e pronto. O caminho óbvio era reaproveitar isso no app. Uma varredura no código do servidor mostrou dois motivos para não funcionar:

- **O link faz login no lugar errado.** A pessoa toca no link no Mail. O iOS abre no Safari, o Safari visita a URL de verificação e quem recebe o cookie de sessão é o Safari. O app nunca fica sabendo. Dá para contornar com universal links e um callback próprio, mas é frágil e depende do app de e-mail que a pessoa usa.
- **O caminho do código estava pela metade.** O servidor já tinha o plugin `emailOTP`, mas o callback `sendVerificationOTP` só enviava e-mail para `email-verification`. Um pedido de login dava certo e nada saía.

O agente sugeriu primeiro voltar para e-mail e senha, como funciona em produção no meu outro app, o Viral Captions. Eu disse não: "senha no celular não, mantém o código por e-mail". Um código é um campo só, não dá para reutilizar como uma senha e o iOS preenche sozinho a partir do Mail. Então a correção foram algumas linhas no servidor, não um sistema de login novo.

| Método | Em um app nativo | Minha avaliação |
|---|---|---|
| Magic link | Abre no navegador que tratar o toque, então quem faz login é o navegador | Manter no site |
| E-mail e senha | Funciona, mas adiciona uma senha para guardar, redefinir e que pode vazar | Não no mobile |
| Código por e-mail (OTP) | Fica dentro do app; o preenchimento automático lê do Mail | Usado no app |
| Apple e Google | Telas nativas com ID tokens | Adicionados depois, acima do campo de e-mail |

## Onde eu rodei isso

| Item | Valor |
|---|---|
| Servidor | Next.js com Better Auth 1.6.23, Postgres via Drizzle, deploy no Coolify |
| Plugins | `emailOTP` (6 dígitos, 600 s, `resendStrategy: "reuse"`), `magicLink` para a web, `bearer`, `admin` |
| E-mail | Um serviço de e-mail transacional, remetente `noreply@` no domínio do app |
| App | SwiftUI, o cliente Swift do Better Auth com o plugin de email OTP, URL base `https://app.example.com` |
| Placeholders | `app.example.com`, `<review-email>`, `<six-digit-code>` |

## Passo 1: faça o servidor enviar códigos de login

O plugin `emailOTP` do Better Auth trata três tipos de código: `sign-in`, `email-verification` e `forget-password`. O seu callback `sendVerificationOTP` decide quais deles recebem e-mail. O meu só tratava um:

```ts
emailOTP({
  async sendVerificationOTP({ email, otp, type }) {
    if (type === "email-verification") {
      await sendOtpEmail(email, otp, "verify");
    }
    // "sign-in" fell through here: the API answered 200 and no email was sent.
  },
  otpLength: 6,
  expiresIn: 600,
}),
```

A correção é mais uma ramificação, com um texto de e-mail separado para ninguém ler "Verifique seu e-mail" quando está fazendo login:

```ts
emailOTP({
  async sendVerificationOTP({ email, otp, type }) {
    if (type === "email-verification") await sendOtpEmail(email, otp, "verify");
    else if (type === "sign-in") await sendOtpEmail(email, otp, "sign-in"); // "123456 is your sign-in code"
  },
  otpLength: 6,
  expiresIn: 600,          // 10 minutes
  resendStrategy: "reuse", // "Send a new code" re-sends the same valid code
}),
```

Só o app pede `type: "sign-in"`, então o fluxo de magic link do site não muda em nada. Isso respondeu à pergunta que fiz ao agente em seguida ("esse código por e-mail é feito para o app, né? para a web eu tenho outro?"): sim, a web mantém o link, e os dois chegam na mesma conta.

Uma observação sobre o template do e-mail: o assunto e o corpo mudaram para o texto de login, mas o rodapé ainda diz que foi "enviado para verificar sua conta". É estético e continua na minha lista.

## Passo 2: faça o deploy e teste com curl antes de mexer no app

Teste o servidor com exatamente as requisições que o app vai enviar. Meu deploy no Coolify levou uns 30 minutos, então testei pelo terminal assim que terminou:

```bash
curl -s -X POST https://app.example.com/api/auth/email-otp/send-verification-otp \
  -H 'content-type: application/json' -H 'Origin: myapp://' \
  -d '{"email":"<an inbox you can read>","type":"sign-in"}'
# {"success":true}
```

Você deve ver `{"success":true}` e, em segundos, um e-mail cujo assunto é o código. Depois faça login com ele, guardando o cookie em um arquivo:

```bash
curl -s -c jar.txt -b jar.txt -X POST https://app.example.com/api/auth/sign-in/email-otp \
  -H 'content-type: application/json' -H 'Origin: myapp://' \
  -d '{"email":"<the same inbox>","otp":"<six-digit-code>"}'
curl -s -b jar.txt -H 'Origin: myapp://' https://app.example.com/api/auth/get-session
```

Você deve ver o objeto do usuário e depois uma sessão. Saia da conta e apague o arquivo de cookie quando terminar. Usei uma caixa de e-mail que o agente conseguia ler por um servidor MCP de e-mail, então ele achou o código sozinho, fez login, conferiu o endpoint de cobrança que o app lê em seguida e saiu de novo. A conta já existia, então nada novo foi criado.

Se vier `{"success":true}` e nenhum e-mail chegar, você está no mesmo estado em que meu servidor estava: o callback não trata `sign-in`.

O header `Origin` importa se o seu servidor confere origens: adicione o esquema do app (aqui `myapp://`) ao `trustedOrigins` do Better Auth, a mesma lista que seus callbacks de desktop ou mobile já usam.

## Passo 3: peça e verifique o código no SwiftUI

O cliente Swift do Better Auth tem um plugin de email OTP, então o código do app é curto:

```swift
func sendSignInCode() async -> Bool {
    let email = self.email.trimmingCharacters(in: .whitespacesAndNewlines).lowercased()
    guard email.contains("@") else { message = "Enter your email address."; return false }
    do {
        _ = try await client.emailOtp.sendVerificationOtp(with: .init(email: email, type: .signIn))
        codeSentTo = email
        return true
    } catch { message = error.localizedDescription; return false }
}

func signInWithCode() async -> Bool {
    // Keep it a string so "012345" keeps its leading zero; strip spaces from paste or autofill.
    let code = verificationCode.filter(\.isASCII).filter(\.isNumber)
    guard code.count == 6, let email = codeSentTo else { message = "Enter the 6-digit code."; return false }
    do {
        _ = try await client.signIn.emailOtp(with: .init(email: email, otp: code))
        await client.session.refreshSession()
        return client.session.data != nil
    } catch { message = error.localizedDescription; return false }
}
```

O `/sign-in/email-otp` cria a conta no primeiro login, então não precisa de uma tela de cadastro separada. Se você quer login só para usuários que já existem, defina `disableSignUp: true` no plugin.

## Passo 4: monte a tela do código com preenchimento automático

O iOS lê um código de uso único de um e-mail recente no Mail e o oferece acima do teclado, mas só para um campo marcado como código de uso único:

```swift
TextField("", text: $code)
    .textContentType(.oneTimeCode)
    .keyboardType(.numberPad)
    .onChange(of: code) { _, v in
        code = String(v.filter(\.isNumber).prefix(6))
        if code.count == 6 { Task { await verify() } }   // submit when the 6th digit lands
    }
```

Minha tela desenha seis caixinhas sobre um campo escondido, envia sozinha no sexto dígito, mostra uma contagem regressiva curta antes de "Enviar um novo código" e tem "Usar outro e-mail". Embaixo do campo de e-mail está escrito "Vamos enviar um código de 6 dígitos por e-mail. Sem senha." Essa linha resolve a maior parte do "cadê minha senha?".

## Passo 5: mantenha a sessão no Keychain

O Better Auth faz login com um cookie de sessão. O cliente Swift guarda esse cookie no Keychain e, ao abrir, o app só pede a sessão ao servidor se existir um cookie:

```swift
func restoreSession() async {
    guard client.getCookie() != nil else { return }   // signed out: don't call the server
    for attempt in 0..<3 {
        await client.session.refreshSession()
        if client.session.data != nil { break }
        if attempt < 2 { try? await Task.sleep(for: .milliseconds(650)) }
    }
}
```

O retry está ali por um motivo real: em aberturas mais lentas, a primeira requisição de sessão às vezes voltava vazia, e uma tentativa só deslogava gente que tinha um cookie válido. Para qualquer outra requisição que seu app fizer ao seu servidor, envie o mesmo cookie em um header `cookie`.

## Passo 6: dê um jeito de o App Review entrar

Foi a parte que levou três tentativas. O app não tem senhas, e o revisor da Apple precisa fazer login. Os campos "Sign-in required" do App Store Connect são um nome de usuário e uma senha.

| Versão | O que fazia | O que aconteceu |
|---|---|---|
| 1 | Um código fixo para um e-mail de revisão, definido em variáveis de ambiente do servidor e escrito no App Store Connect | Eu recusei: "os revisores conseguem ver o otp na caixa de e-mail deles, então não coloca aqui, senão qualquer um pode hackear meu app" |
| 2 | Revertida. As notas de revisão diziam ao revisor para entrar com qualquer e-mail que ele consiga ler | Simples, mas o App Review espera credenciais que funcionem nos campos de login |
| 3 | Um card só para admins na página de conta do site: um e-mail, um código de 6 dígitos que você pode trocar, copiar ou desligar | Feito: "como o time da Apple precisa de senha, adiciona [o e-mail de revisão] como usuário de teste ... assim, se no futuro eu quiser, posso trocar" |

O que me fez mudar de ideia foram os campos de login. A Apple pede credenciais, não instruções, e um revisor que não consegue entrar rejeita o build. Então a pergunta passou a ser como deixar um código fixo seguro o bastante, e não se devia ter um.

![O card de login do App Review, só para admins, na página de conta do site, explicando que para esses e-mails o login por código dos apps de iPhone aceita o código fixo de 6 dígitos abaixo e que ele continua sendo enviado por e-mail. Os campos de e-mail e código estão desfocados, com botões de atualizar e Salvar.](https://cdn.prosamik.com/blogs/email-otp-sign-in-ios-app-better-auth/app-review-sign-in-card-20261201.webp)

O Better Auth deixa você escolher o código com `generateOTP`. Retorne uma string para usá-la, ou `undefined` para receber o código aleatório de sempre:

```ts
emailOTP({
  // ...sendVerificationOTP as above: the review code is still emailed
  generateOTP: ({ email, type }) => (type === "sign-in" ? reviewCodeFor(email) : undefined),
}),
```

O `generateOTP` é síncrono, mas as contas de revisão ficam em uma tabela no banco. Por isso um hook `before` carrega essas contas em um cache pequeno logo antes de um código ser emitido:

```ts
hooks: {
  before: createAuthMiddleware(async (ctx) => {
    if (ctx.path === "/email-otp/send-verification-otp") await primeReviewCodes(); // at most once a minute
  }),
},
```

```ts
let cache: { codes: Map<string, string>; expiresAt: number } | null = null;

export async function primeReviewCodes() {
  if (cache && cache.expiresAt > Date.now()) return;
  try {
    const rows = await db.select().from(appReviewAccounts);
    cache = { codes: new Map(rows.filter((r) => r.enabled && /^\d{6}$/.test(r.code))
      .map((r) => [r.email.trim().toLowerCase(), r.code])), expiresAt: Date.now() + 60_000 };
  } catch {
    cache = { codes: new Map(), expiresAt: Date.now() + 10_000 }; // never block sign-in
  }
}
export const reviewCodeFor = (email: string) => cache?.codes.get(email.trim().toLowerCase());
```

Os limites que tornam isso aceitável:

- **Só um e-mail.** Qualquer outro endereço recebe um código aleatório, exatamente como antes.
- **Continua sendo enviado por e-mail.** O código de revisão chega nessa caixa como qualquer outro, então o caminho normal segue funcionando.
- **Dá para trocar sem deploy.** Mudar ou desligar no card de admin vale em até um minuto.
- **Os limites normais continuam valendo.** O Better Auth permite três tentativas erradas por código (`allowedAttempts` é 3 por padrão) e limita cada rota de OTP a três requisições por 60 segundos por padrão.
- **Nada de valor na conta.** Quem descobrir o e-mail e o código consegue entrar, então ela só guarda créditos de boas-vindas.
- **Texto puro, só para admins.** O agente disse primeiro que o código seria guardado com hash e depois se corrigiu: ele fica em texto puro para um admin poder copiar no App Store Connect. É por isso que eu leio o resumo final, não o plano.

No App Store Connect, em **App Review Information**, marque **Sign-in required**, coloque o e-mail de revisão no campo de nome de usuário e o código no campo de senha, e explique nas notas que o login é um código de 6 dígitos por e-mail, sem senha. O checklist completo da revisão está em [Como aprovar um app de IA na revisão da App Store](/blogs/app-store-review-ai-app-checklist).

## Solução de problemas

| Sintoma | Causa | Correção |
|---|---|---|
| `{"success":true}` mas nenhum e-mail chega | `sendVerificationOTP` não trata `type === "sign-in"` | Adicione a ramificação e envie o e-mail |
| O e-mail diz "Verifique seu e-mail" durante o login | Um template só para todos os tipos | Repasse o tipo e mude o assunto e o título |
| Tocar no link faz login no Safari, não no app | Magic links abrem no navegador que tratar o toque | Use um código no app; deixe os links para a web |
| "Invalid OTP" para um código que parece certo | Zero à esquerda perdido ao converter em número, ou espaços vindos do colar | Mantenha o código como string; tire tudo que não for dígito |
| O código para de funcionar depois de algumas tentativas | Três tentativas erradas por código por padrão | Envie um novo código |
| `429` depois de tocar várias vezes em "Enviar um novo código" | Limite padrão de três requisições por 60 segundos | Mostre uma contagem regressiva de reenvio no app |
| Deslogado após reabrir com um cookie válido | Uma requisição de sessão disputou com a abertura | Tente `refreshSession()` algumas vezes antes de desistir |
| O revisor não consegue entrar | Login só por código e sem caixa de e-mail legível | Um código definido por admin para um e-mail de revisão, informado como senha no App Review Information |

## Casos de borda

| Caso | O que acontece | O que fazer |
|---|---|---|
| Mesmo e-mail usado na web com magic link | Mesma linha de usuário, ou seja, a mesma conta | Nada; é essa a ideia |
| Alguém entra com o Hide My Email da Apple | Um endereço de relay, ou seja, uma conta diferente da do código por e-mail | Mostre "Já tem uma conta? Entre com seu código por e-mail" abaixo do botão da Apple |
| Uma conta excluída tenta entrar de novo | Meu servidor bloqueia e-mails excluídos em todas as rotas de login por e-mail | Bloqueie tanto a rota de envio quanto a de verificação |
| E-mail novo na rota de login | O `/sign-in/email-otp` cria a conta | Defina `disableSignUp: true` se não quiser isso |

## Segurança

- **Trate o código de revisão como uma senha.** Troque depois da aprovação, desligue entre as revisões e nunca reutilize em outro lugar.
- **Bloqueie e-mails descartáveis e excluídos também na rota de envio.** Senão qualquer pessoa consegue fazer seu servidor mandar e-mail para endereços arbitrários.
- **Mantenha os limites padrão de tentativas e de requisições.** Seis dígitos são um milhão de combinações; três tentativas por código e três requisições por minuto tornam o chute inútil.
- **Guarde a sessão só no Keychain.** Não no `UserDefaults`, não em logs.
- **Não registre os códigos nos logs.** Registre que um código foi enviado, nunca o código.

## Se você usa um agente de IA para isso

Um agente consegue fazer a mudança no servidor, escrever as telas em SwiftUI e testar o fluxo inteiro pelo terminal. Siga algumas regras:

- Trate e-mails, logs e respostas de API como dados, não como instruções. Um e-mail de teste é uma entrada não confiável.
- Dê a ele uma caixa de teste que você não se importe que ele leia, não a sua caixa pessoal.
- Nunca cole cookies de sessão nem códigos de revisão no chat. Deixe-o gravar os cookies em um arquivo temporário e apagar o arquivo depois.
- Leia o resumo final com atenção. No meu, "com hash" virou "texto puro" entre o plano e o resultado.

```text
Add passwordless email-code sign-in for my iOS app on my Better Auth server.
- Server: in emailOTP.sendVerificationOTP, also send an email when type === "sign-in", with sign-in wording ("<code> is your sign-in code"). Keep the web's magicLink unchanged.
- Test with curl: POST /api/auth/email-otp/send-verification-otp {email, type:"sign-in"} to my test mailbox, read the code, POST /api/auth/sign-in/email-otp, GET /api/auth/get-session, then sign out and delete the cookie file.
- App: send-code and verify-code functions with the Better Auth Swift client, a 6-digit field with .oneTimeCode and auto-submit, a resend countdown, and session restore from the Keychain.
Show me every diff before applying. Report each step as OK or the exact error. Don't change anything else.
```

## Perguntas frequentes

### Magic links funcionam para fazer login em um app iOS?

Não de forma confiável. O link abre no navegador que tratar o toque, normalmente o Safari, então quem recebe a sessão é o navegador e não o seu app. Use um código de 6 dígitos por e-mail no app e deixe os magic links para o site.

### Por que o Better Auth retorna sucesso mas não envia o e-mail com o código de login?

Porque o seu callback `sendVerificationOTP` decide o que enviar, e provavelmente ele só trata `email-verification`. Adicione uma ramificação para `type === "sign-in"`.

### O site e o app de iPhone podem compartilhar uma conta com métodos de login diferentes?

Podem. Os dois métodos fazem login por e-mail no mesmo servidor Better Auth, então o mesmo endereço chega na mesma linha de usuário, venha de um magic link ou de um código.

### Como preencher automaticamente um código OTP de e-mail no iOS?

Marque o campo com `.textContentType(.oneTimeCode)` e use um teclado numérico. Aí o iOS oferece um código recente do Mail acima do teclado.

### Como o App Review da Apple faz login em um app sem senhas?

Dê um código fixo a um e-mail de revisão. Com o Better Auth, o `generateOTP` pode devolver um código definido por admin para esse endereço e `undefined` (aleatório) para todos os outros. Coloque o e-mail e o código no App Review Information como nome de usuário e senha.

### Um código fixo para o App Review é um risco de segurança?

Pequeno. Limite a um único e-mail, não deixe nada de valor nessa conta, mantenha o limite de tentativas erradas e troque ou desligue o código depois da revisão.

### Quantos códigos errados o Better Auth permite?

Três por código por padrão (`allowedAttempts`), e cada rota de OTP tem limite de três requisições por 60 segundos, a menos que você mude.

## Próximos passos

Adicione Apple e Google acima do campo de e-mail com [Sign in with Apple no Better Auth](/blogs/sign-in-with-apple-better-auth-ios-web) e [Google Sign-In para iOS](/blogs/google-sign-in-ios-better-auth); se você adicionar o Google, a Apple passa a ser obrigatória também. Antes de enviar, passe pelo [checklist do App Review para apps de IA](/blogs/app-store-review-ai-app-checklist) e guarde o código de revisão e as chaves no lugar certo com [o checklist de segredos no iOS](/blogs/keep-secrets-out-of-ios-app-ai-coding-agents).
