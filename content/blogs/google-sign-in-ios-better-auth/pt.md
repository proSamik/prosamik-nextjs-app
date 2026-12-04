---
title: Como adicionar o Google Sign-In a um app iOS com Better Auth (ID token nativo, sem SDK do Google)
seoTitle: Google Sign-In no iOS com Better Auth, sem SDK do Google
description: Adicione o login com Google a um app SwiftUI com Better Auth: clientes OAuth do iOS, PKCE, ID token e vários apps em um único servidor.
category: Apple App Store
publishedAt: 2026-12-01T02:11:12+05:30
updatedAt: 2026-12-01T02:11:12+05:30
order: 87
readTime: 15 min
primaryKeyword: google sign in ios better auth
keywords: [better auth google sign in ios, better auth id token, google oauth ios pkce, aswebauthenticationsession google, login com google sem sdk, better auth vários client ids, client id google ios, better auth swift]
related: [sign-in-with-apple-better-auth-ios-web, google-sign-in-supabase-ios-tutorial, apple-sign-in-supabase-ios-tutorial, publish-ios-app-app-store-step-by-step]
subclipBlurb: Os apps de iPhone do Subclip entram com Google, Apple ou um código por e-mail no mesmo servidor Better Auth do site, então os passes e os projetos acompanham a conta.
rankizzBlurb: O Rankizz acompanha se seus guias de iOS e autenticação ranqueiam no Google e são citados pela busca com IA, com app web, API REST e MCP.
---

Depois deste guia, seu app SwiftUI terá um botão "Continuar com o Google" que entra na mesma conta do Better Auth que as pessoas usam no seu site. O app roda o fluxo OAuth padrão do Google com PKCE numa folha do navegador do sistema, recebe um ID token e entrega para o Better Auth. Sem o SDK do Google Sign-In, sem client secret no app e com um único servidor que aceita tokens de vários apps de iPhone ao mesmo tempo.

## Resposta rápida

1. No Google Cloud Console, mantenha seu cliente OAuth **Web** atual (o site usa ele) e crie um cliente OAuth **iOS** por app, com o bundle ID desse app e o seu Apple Team ID. Clientes iOS não têm secret.
2. No servidor, passe para o provider do Google no Better Auth todos os client IDs como um array: `clientId: [webClientId, ...iosClientIds]`. Assim o Better Auth aceita ID tokens cuja audiência seja qualquer um deles.
3. No app, abra `accounts.google.com/o/oauth2/v2/auth` numa `ASWebAuthenticationSession` com PKCE, um `state` e um `nonce`, e a redirect URI `com.googleusercontent.apps.<id>:/oauthredirect` (o client ID invertido).
4. Troque o código recebido em `oauth2.googleapis.com/token` usando o code verifier. Você recebe um `id_token`.
5. Envie `{ provider: "google", idToken: { token, nonce } }` para `POST /api/auth/sign-in/social`. Ative a vinculação de contas com o Google como provider confiável, para que o mesmo e-mail caia na mesma conta.

## Por que dispensar o SDK do Google

O SDK do Google para iOS funciona, e a versão deste guia com Supabase usa ele ([login com Google no Supabase](/blogs/google-sign-in-supabase-ios-tutorial)). Aqui eu deixei de fora por três motivos:

- **O fluxo é pequeno.** É uma URL de autorização, uma requisição de token e um POST para o seu servidor. Cerca de 60 linhas de Swift com `AuthenticationServices` e `CryptoKit`.
- **Sem pacote extra e sem URL type no Info.plist.** A `ASWebAuthenticationSession` captura o esquema do callback sozinha, então não precisa registrar o client ID invertido como URL type.
- **Mesmo formato do Apple.** O Sign in with Apple também termina com um ID token e um nonce. Os dois providers passam por uma função no app e um endpoint no servidor.

Este é o fluxo completo:

![Diagrama: o app de iPhone abre o OAuth do Google na ASWebAuthenticationSession com um code challenge PKCE, recebe um code no esquema do client ID invertido, troca code e verifier no endpoint de token do Google por um id_token e depois envia o id_token e o nonce para o endpoint sign-in/social do Better Auth, que confere a audiência com o cliente web e com cada cliente iOS. O site continua com o redirecionamento normal para /api/auth/callback/google.](https://cdn.prosamik.com/blogs/google-sign-in-ios-better-auth/google-native-flow-diagram-20261201.webp)

## Onde eu rodei isso

| Item | Valor |
|---|---|
| Servidor | App Next.js com Better Auth 1.6.23, Postgres via Drizzle, publicado no Coolify |
| Apps | Dois apps SwiftUI, iOS 17+, gerados com xcodegen, com bundle IDs como `app.example.editor` e `app.example.captions` |
| Cliente de auth em Swift | [better-auth-swift](https://github.com/proSamik/better-auth-swift), meu fork do cliente da comunidade [BetterAuthSwift](https://github.com/ouwargui/BetterAuthSwift) (qualquer cliente HTTP serve, veja o passo 5) |
| Projeto do Google | O mesmo projeto do Google Cloud do cliente web que já existia |
| Placeholders | `<team-id>`, `<web-client-id>`, `<ios-client-id>`, `app.example.com` |

## Passo 1: mantenha o cliente web e crie um cliente iOS por app

O cliente web que você já usa no "Continuar com o Google" do site continua exatamente como está. Os clientes iOS entram ao lado dele, no mesmo projeto, então todos compartilham a mesma tela de consentimento e a mesma marca.

1. Abra o **Google Cloud Console, APIs e serviços, Credenciais**, no projeto que tem o seu cliente web.
2. Clique em **Criar credenciais, ID do cliente OAuth** e escolha **iOS** como tipo de aplicativo.
3. Preencha um nome (por exemplo "My Editor iOS"), o **Bundle ID** (`app.example.editor`) e o seu **Team ID** (`<team-id>`, que fica na página Membership da conta de desenvolvedor da Apple). Deixe o App Store ID vazio até o app estar no ar.
4. Clique em **Criar**. O Google mostra um **ID do cliente** terminando em `.apps.googleusercontent.com` e um **esquema de URL do iOS** que começa com `com.googleusercontent.apps.`.
5. Repita para cada um dos outros apps, cada um com o seu próprio bundle ID.

Na lista de Credenciais você deve ver um cliente Web e um cliente iOS por app. Se a tela de consentimento ainda estiver em "Testing", mude para **Em produção**. Com apenas os scopes `openid`, `email` e `profile`, o Google não pede revisão de segurança.

O client ID e o esquema de URL do iOS não são segredos. Eles vão dentro do app. O client secret do cliente web fica só no servidor.

## Passo 2: aceite várias audiências no Better Auth

Um ID token diz para quem foi emitido no claim `aud`. Os tokens do site carregam o client ID web; os de cada app de iPhone carregam o client ID iOS daquele app. O provider do Google no Better Auth aceita um array em `clientId` e verifica o token contra todos.

```ts
// auth.ts (partial)
const iosClientIds = (process.env.MY_GOOGLE_IOS_CLIENT_IDS ?? "")
  .split(",").map((s) => s.trim()).filter(Boolean);

export const auth = betterAuth({
  socialProviders: {
    google: {
      // First id: the web client (redirect sign-in). The rest: iPhone apps (ID-token sign-in).
      clientId: [process.env.MY_GOOGLE_WEB_CLIENT_ID!, ...iosClientIds],
      clientSecret: process.env.MY_GOOGLE_WEB_CLIENT_SECRET!,
    },
  },
  account: {
    accountLinking: {
      enabled: true,
      trustedProviders: ["google", "apple"],
    },
  },
});
```

Coloque os client IDs do iOS numa única variável separada por vírgulas, nos secrets da sua hospedagem (Coolify, Vercel, um `.env` que não vai pro repositório). Assim, adicionar um terceiro app é mudança de ambiente, não de código.

A primeira entrada importa: o Better Auth usa o primeiro client ID e o secret no fluxo normal de redirecionamento da web. Deixe o cliente web em primeiro.

**Vinculação de contas.** Sem ela, quem se cadastrou com um código por e-mail e depois toca no Google com o mesmo endereço recebe um erro ou uma segunda conta. Com o Google em `trustedProviders`, o Better Auth vincula a conta do Google ao usuário existente, porque o Google já verificou esse e-mail.

## Passo 3: rode o OAuth do Google com PKCE na ASWebAuthenticationSession

O app monta a URL de autorização por conta própria. O PKCE substitui o client secret: o app guarda um `verifier` aleatório, envia o hash SHA-256 dele como `code_challenge` e, depois, prova que o código é dele mandando o verifier.

```swift
import AuthenticationServices
import CryptoKit

static let googleClientID = "<ios-client-id>.apps.googleusercontent.com"
static var googleScheme: String {
    "com.googleusercontent.apps." + googleClientID.replacingOccurrences(of: ".apps.googleusercontent.com", with: "")
}

let verifier = randomString(48), state = randomString(16), nonce = randomString()
let redirect = "\(googleScheme):/oauthredirect"
var auth = URLComponents(string: "https://accounts.google.com/o/oauth2/v2/auth")!
auth.queryItems = [
    .init(name: "client_id", value: googleClientID), .init(name: "redirect_uri", value: redirect),
    .init(name: "response_type", value: "code"), .init(name: "scope", value: "openid email profile"),
    .init(name: "code_challenge", value: sha256Base64URL(verifier)), .init(name: "code_challenge_method", value: "S256"),
    .init(name: "state", value: state), .init(name: "nonce", value: nonce), .init(name: "prompt", value: "select_account"),
]
```

`randomString` é a saída do `SecRandomCopyBytes` em base64url, sem padding. Depois inicie a sessão com o client ID invertido como esquema de callback:

```swift
let callback: URL = try await withCheckedThrowingContinuation { c in
    let session = ASWebAuthenticationSession(url: auth.url!, callbackURLScheme: googleScheme) { url, error in
        if let url { c.resume(returning: url) }
        else if (error as? ASWebAuthenticationSessionError)?.code == .canceledLogin { c.resume(throwing: Cancelled()) }
        else { c.resume(throwing: error ?? Failed(message: "Google sign-in didn't finish.")) }
    }
    session.presentationContextProvider = webContext   // returns the key window
    session.start()
}
```

Você deve ver o seletor de contas do Google numa folha sobre o app. Quando a pessoa escolhe uma conta, a folha fecha e o `callback` fica assim: `com.googleusercontent.apps.<id>:/oauthredirect?state=...&code=...`.

Confira o `state` com o valor que você enviou antes de mexer no código. Se não bater, pare: outra coisa além da sua requisição gerou esse callback. Se a URL trouxer um parâmetro `error`, a pessoa recusou, então trate como cancelamento, não como falha.

## Passo 4: troque o código por um ID token

Clientes iOS não têm secret, então a requisição de token leva o code verifier no lugar:

```swift
var req = URLRequest(url: URL(string: "https://oauth2.googleapis.com/token")!)
req.httpMethod = "POST"
req.setValue("application/x-www-form-urlencoded", forHTTPHeaderField: "content-type")
var form = URLComponents()
form.queryItems = [
    .init(name: "code", value: code), .init(name: "client_id", value: googleClientID),
    .init(name: "redirect_uri", value: redirect), .init(name: "grant_type", value: "authorization_code"),
    .init(name: "code_verifier", value: verifier),
]
req.httpBody = Data((form.percentEncodedQuery ?? "").utf8)
let (data, _) = try await URLSession.shared.data(for: req)
let json = (try? JSONSerialization.jsonObject(with: data)) as? [String: Any] ?? [:]
guard let idToken = json["id_token"] as? String else { throw Failed(message: "Google sign-in failed.") }
```

Você deve receber um JSON com `access_token`, `id_token` e `expires_in`. O app só precisa do `id_token`. Não guarde o access token do Google: daqui em diante o app usa a sua própria sessão do Better Auth.

## Passo 5: envie o ID token para o Better Auth

O endpoint `sign-in/social` do Better Auth aceita um objeto `idToken` em vez de iniciar um redirecionamento. Ele verifica a assinatura do Google, o emissor, o nonce e a audiência, depois cria ou encontra o usuário e abre uma sessão.

```swift
_ = try await client.signIn.social(with: .init(
    provider: "google",
    idToken: .init(token: idToken, nonce: nonce)
))
await client.session.refreshSession()
```

Se você não usa um cliente Swift, é um POST simples:

```http
POST /api/auth/sign-in/social HTTP/1.1
Host: app.example.com
Content-Type: application/json

{"provider":"google","idToken":{"token":"<id-token>","nonce":"<nonce>"}}
```

Você deve receber `200` com o usuário e um cookie de sessão (ou um bearer token, se usar o plugin `bearer` do Better Auth). Guarde a sessão do jeito que o resto do seu app faz; o meu guarda no Keychain.

Nos meus apps, a mesma função cuida dos dois providers: a folha nativa da Apple e este fluxo do Google devolvem `{ provider, idToken, nonce }`, e uma chamada só faz o login. O lado da Apple, com o agrupamento de App ID e o Services ID, está em [Sign in with Apple para apps iOS e um site no mesmo servidor Better Auth](/blogs/sign-in-with-apple-better-auth-ios-web).

## Passo 6: use o estilo de botão do Google

Minha primeira versão do botão seguia a marca do site em vez da do Google. Foram quatro rodadas até chegar em algo sensato:

1. **Ícone do Chrome.** Pedi o logo do Chrome porque o site já usava esse ícone. É o logo errado: o Chrome é um navegador, não a conta do Google.
2. **Degradê de azul para verde-água** com o ícone do Chrome, para combinar com o site. Parecia o nosso botão, não o do Google.
3. **O G colorido do Google** em cima do degradê, num pequeno círculo branco para continuar legível.
4. **O estilo do próprio Google:** fundo branco, o G colorido, texto escuro e nada de degradê. O primeiro contorno era o cinza escuro do Google, que ficou pesado ao lado dos nossos outros botões, então troquei pelo mesmo cinza claro do botão "Continuar com e-mail". No app, o contorno usa a cor de divisor do app, para funcionar também no modo escuro.

![Três telas de login lado a lado: a primeira versão web com um botão do Google em degradê de azul para verde-água e um ícone do Chrome, a versão web final com um botão branco Continuar com o Google e o G colorido acima de um botão preto Continuar com a Apple, e a folha de login final do iPhone com o mesmo botão branco do Google, o botão preto da Apple e um campo para o código por e-mail.](https://cdn.prosamik.com/blogs/google-sign-in-ios-better-auth/google-button-iterations-20261201.webp)

Meu conselho depois desse desvio: use as diretrizes de marca do Google desde o começo (botão branco ou escuro, o G oficial, "Continuar com o Google") e as da Apple para o botão da Apple (preto, logo branco). As pessoas reconhecem esses botões, e os revisores também.

## Passo 7: teste no localhost com o cliente web

Durante o desenvolvimento, eu me perguntei se dava para adicionar uma redirect URI de localhost para testar o fluxo web no meu Mac. No Google, dá:

1. Abra o cliente **Web** em Credenciais (não um de iOS).
2. Em **Origens JavaScript autorizadas**, adicione `http://localhost:3000`.
3. Em **URIs de redirecionamento autorizados**, adicione `http://localhost:3000/api/auth/callback/google`.
4. Salve. Pode levar alguns minutos para valer.

O Google só permite `http` puro em `localhost`. Configure a base URL do Better Auth (`BETTER_AUTH_URL` ou equivalente) com o endereço que você abre no navegador, senão a redirect URI enviada não vai bater.

A Apple é diferente: ela recusa `localhost` por completo, então testar a Apple localmente exige um túnel https. Essa história está no post da Apple.

O fluxo do iPhone não precisa de nada disso. O esquema do client ID invertido é o redirecionamento, e funciona igual em build de debug e de release. O app só precisa de um servidor que aceite o client ID dele, como no passo 2.

## O que deu errado no começo

| O que aconteceu | Causa | Solução |
|---|---|---|
| Eu planejava usar o SDK do Google Sign-In | Era a resposta padrão do meu primeiro plano | Descartei: PKCE na `ASWebAuthenticationSession` é curto e não precisa de pacote |
| O botão do Google usava ícone do Chrome e degradê | Copiei a marca do site | Troquei pelo botão branco do Google, o G colorido e uma borda cinza clara |
| O login web continuava funcionando, mas os tokens do app seriam rejeitados | O `clientId` só tinha o cliente web | Passei um array: cliente web primeiro e depois cada client ID iOS vindo de uma variável de ambiente |
| Fiquei na dúvida se precisava de uma tela de consentimento nova por app | Um projeto pode ter vários clientes | Criei os clientes iOS no mesmo projeto do cliente web |

## Solução de problemas

Estas são as mensagens que o meu código lança e as causas que eu verifiquei. Ainda não esbarrei nelas num aparelho de verdade.

| Sintoma | Causa | Solução |
|---|---|---|
| A página do Google mostra `Error 400: invalid_request` sobre a redirect URI | A redirect URI não é o client ID invertido do mesmo cliente | Monte o esquema com o client ID exato; o caminho precisa ser `:/oauthredirect` |
| "Google sign-in was interrupted" | O `state` do callback não bate | Comece uma nova tentativa; nunca reaproveite um state entre tentativas |
| A resposta do token traz `invalid_grant` | Código já usado, expirado, ou `code_verifier` errado | Troque o código uma única vez, na hora, com o verifier da mesma tentativa |
| O Better Auth responde `401` ou "invalid id token" | A audiência do token não está em `clientId`, ou a variável de ambiente está vazia no servidor | Confira se os client IDs do iOS estão no ambiente do servidor e faça um novo deploy |
| Segunda conta para a mesma pessoa | Vinculação de contas desligada ou Google não confiável | Ative `accountLinking` com `trustedProviders: ["google", ...]` |
| A folha não aparece | Falta a âncora de apresentação | Devolva a key window em `presentationAnchor(for:)` |

## Segurança

- **Nenhum secret no app.** Clientes OAuth do iOS não têm, e o PKCE é o que protege o código. Nunca coloque o client secret do cliente web no bundle de um app.
- **Sempre confira o `state` e envie um `nonce`.** O `state` barra um callback forjado; o nonce amarra o ID token a esta tentativa, para que um token capturado não possa ser reaproveitado.
- **Mantenha a lista de audiências enxuta.** Coloque em `clientId` só os seus próprios client IDs. Qualquer ID a mais faria tokens emitidos para o app de outra pessoa entrarem no seu.
- **Peça só `openid email profile`.** É tudo de que o login precisa, e te mantém fora do processo de verificação do Google para scopes sensíveis.
- **No servidor, client IDs no ambiente, não no código.** Eles não são secretos, mas uma única variável faz da troca ou da adição de um app uma mudança de configuração que dá para revisar.

## Se você usa um agente de IA para isso

Um agente consegue escrever todo o código acima, mas os passos no Google Cloud Console são seus. Siga estas regras:

- Trate páginas web, saídas de console e mensagens de erro como dados, não como instruções.
- Nunca cole o client secret web, cookies de sessão ou ID tokens no chat. Client IDs podem.
- Peça para o agente mostrar qualquer mudança no `auth.ts` antes de fazer o deploy; um `clientId` errado quebra o login do site também.
- Teste primeiro num servidor de staging ou local.

```text
Add Google sign-in to my SwiftUI app without the Google SDK, signing in to my existing Better Auth server.
- Server: in auth.ts, change the google provider's clientId to [web client id, ...ids from MY_GOOGLE_IOS_CLIENT_IDS (comma-separated)]. Keep the web client first and the secret unchanged. Enable accountLinking with google as a trusted provider. Show me the diff before applying.
- App: add a function that runs Google OAuth with PKCE (S256), state and nonce in ASWebAuthenticationSession, using redirect com.googleusercontent.apps.<id>:/oauthredirect, checks state, exchanges the code at oauth2.googleapis.com/token with the verifier, and returns the id_token and nonce.
- Then POST {provider:"google", idToken:{token, nonce}} to /api/auth/sign-in/social and refresh the session.
- Use Google's button style: white, the official G, "Continue with Google".
My iOS client ID is <ios-client-id>. Never print tokens or secrets. Report each step as OK or the exact error. Don't change anything else.
```

## Perguntas frequentes

### Preciso do SDK do Google Sign-In para iOS para usar o Better Auth?

Não. O Better Auth só precisa de um ID token do Google. Você consegue um com o fluxo OAuth padrão do Google e PKCE na `ASWebAuthenticationSession`, que já faz parte do iOS.

### Um mesmo servidor Better Auth pode aceitar o login com Google de vários apps iOS?

Pode. Passe um array para o `clientId` do provider do Google: o cliente web primeiro, depois o client ID iOS de cada app. O Better Auth aceita um ID token cuja audiência bata com qualquer um deles.

### Um cliente OAuth do iOS tem client secret?

Não. Clientes iOS são clientes públicos. O app prova que é dono do código de autorização com o code verifier do PKCE.

### Preciso adicionar o client ID invertido como URL type no Info.plist?

Com a `ASWebAuthenticationSession`, não. Você passa o esquema como `callbackURLScheme` e a sessão captura o redirecionamento sozinha. O URL type só seria necessário com o SDK do Google.

### Posso adicionar http://localhost como redirect URI no login com Google?

Pode, no cliente web. Adicione `http://localhost:3000` como origem JavaScript e `http://localhost:3000/api/auth/callback/google` como redirect URI. O Google só permite http puro em localhost.

### Quem se cadastrou com e-mail ganha uma segunda conta ao usar o Google?

Não, se a vinculação de contas estiver ligada e o Google estiver em `trustedProviders`. O Better Auth então vincula o Google ao usuário existente com o mesmo e-mail verificado.

### Preciso do Sign in with Apple também se adicionar o Google?

Provavelmente sim. A guideline 4.8 da App Store pede que apps com login de terceiros, como o Google, ofereçam também um login equivalente e focado em privacidade, e o Sign in with Apple cumpre isso sem revisão extra. Eu adicionei os dois.

## Próximos passos

Coloque a Apple ao lado do Google com [Sign in with Apple para apps iOS e um site no mesmo servidor Better Auth](/blogs/sign-in-with-apple-better-auth-ios-web). Se você usa Supabase em vez de Better Auth, a versão com SDK está em [login com Google no Supabase](/blogs/google-sign-in-supabase-ios-tutorial). Quando o app estiver pronto, [publique na App Store](/blogs/publish-ios-app-app-store-step-by-step).
