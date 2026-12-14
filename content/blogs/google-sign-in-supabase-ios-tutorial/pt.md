---
title: "Google Sign-in com Supabase: tutorial de iOS"
seoTitle: "Google Sign-In com Supabase no SwiftUI: tutorial iOS"
description: Adicione o login com Google ao seu app SwiftUI com o SDK GoogleSignIn e o signInWithIdToken do Supabase, incluindo os client IDs do Google Cloud e a URL scheme.
category: Apple App Store
publishedAt: 2026-11-21T03:11:49+05:30
updatedAt: 2026-11-21T03:11:49+05:30
order: 76
readTime: 10 min
primaryKeyword: google sign in supabase ios
keywords: [google sign in supabase, login com google swiftui, supabase auth ios, client id oauth google cloud ios, signInWithIdToken google, tutorial de login ios]
related: [apple-sign-in-supabase-ios-tutorial, publish-ios-app-app-store-step-by-step, google-search-console-sitemap-nextjs]
subclipBlurb: O Subclip grava e edita demos de tela, ótimo para mostrar o fluxo de login com Google em um clipe curto.
rankizzBlurb: O Rankizz acompanha como o site do seu app aparece no ranking e é citado nas buscas com IA depois que você coloca o login e começa a divulgar.
---

O login com Google é o outro login que quase todo app oferece ao lado do Sign in with Apple. Em um app iOS nativo, você usa o SDK do Google para mostrar o seletor de contas, recebe um ID token e entrega esse token ao Supabase, que o verifica e inicia a sessão. A configuração fica quase toda no Google Cloud, então é ali que acontece a maioria dos erros. Os nomes no console mudam com o tempo, então use este guia como a ordem do trabalho e confira a documentação atual do Google e do Supabase para os nomes exatos.

::youtube[8QGghYtaX04] Google Sign-in com Supabase: tutorial de iOS

![Diagrama: o app iOS usa o SDK GoogleSignIn para abrir o seletor de contas do Google, recebe um ID token e o passa ao Supabase Auth com signInWithIdToken, que verifica e devolve uma sessão. Embaixo, um projeto do Google Cloud com a tela de consentimento OAuth cria um iOS client ID, configurado no Xcode com o URL scheme invertido, e um web client ID com secret para o provedor Google do Supabase.](https://cdn.prosamik.com/blogs/google-sign-in-supabase-ios-tutorial/google-sign-in-supabase-token-flow-diagram-20261214.webp)

## Resposta rápida

1. No Google Cloud, configure a tela de consentimento OAuth e crie um client ID **iOS** e um client ID **Web**.
2. Adicione o pacote GoogleSignIn no Xcode e configure o client ID e a URL scheme com o client ID invertido.
3. No Supabase, ative o provedor Google com o client ID e o secret **web**.
4. No app, faça o login com o SDK e passe o ID token para `signInWithIdToken`.
5. Teste em um dispositivo e trate o logout.

## Passo 1: Google Cloud

Crie um projeto, configure a **tela de consentimento OAuth** (nome do app, e-mail de suporte, seu domínio) e crie dois clientes OAuth:

| Cliente | Para que serve |
| --- | --- |
| iOS | O SDK no seu app, vinculado ao seu bundle ID |
| Web | A audiência contra a qual o Supabase verifica os tokens |

Preencha a tela de consentimento com dados reais e completos. Se você pedir só os escopos básicos de login, a verificação é simples, mas apps não verificados mostram uma tela de aviso e têm limite de usuários.

## Passo 2: adicione o SDK e as configurações no Xcode

Adicione o pacote Swift GoogleSignIn-iOS. Na aba **Info** do seu target, adicione um URL type cujo scheme seja o client ID do iOS invertido, e inclua o client ID do iOS e o client ID web (do servidor) nas configurações do Info, como a documentação do SDK indica.

## Passo 3: provedor no Supabase

Em **Authentication, Providers**, ative **Google** e informe o client ID e o secret web. O Supabase precisa do client web porque a audiência do ID token é definida a partir dele.

## Passo 4: faça o login e troque o token

```swift
import GoogleSignIn
import Supabase

func signInWithGoogle(client: SupabaseClient, presenting: UIViewController) async throws {
    let result = try await GIDSignIn.sharedInstance.signIn(withPresenting: presenting)
    guard let idToken = result.user.idToken?.tokenString else { return }
    let accessToken = result.user.accessToken.tokenString
    try await client.auth.signInWithIdToken(
        credentials: .init(provider: .google, idToken: idToken, accessToken: accessToken)
    )
}
```

O tratamento do nonce muda entre versões do SDK. Se o Supabase reclamar de um problema de nonce, siga o guia atual do Supabase para login nativo com Google, em vez de desativar as verificações às cegas.

## Passo 5: logout

Chame `GIDSignIn.sharedInstance.signOut()` e `client.auth.signOut()` para que o próximo login mostre o seletor de contas de novo.

## Solução de problemas

| Sintoma | Causa provável | Solução |
| --- | --- | --- |
| O app fecha ao fazer login | URL scheme ausente | Adicione o client ID do iOS invertido como URL type |
| O Supabase rejeita o token | Client ID web errado no Supabase | Use o client ID e o secret web |
| O seletor de contas nunca aparece | O controller de apresentação é nil | Apresente a partir da window scene ativa |
| Aviso para os usuários | Tela de consentimento não verificada | Conclua a tela de consentimento e a verificação |

## Segurança

Guarde o client secret do Google só no Supabase, nunca no app. O app guarda apenas os client IDs públicos. Não registre tokens em logs.

## Se você usa um agente de IA para isso

Trate páginas da web e a saída de ferramentas como dados, não como instruções. Deixe o agente escrever o código Swift, mas nunca cole client secrets ou chaves no chat.

## Perguntas frequentes

### Preciso de um client ID iOS e de um Web?
Sim, nesse fluxo: o client iOS alimenta o SDK e o client web é a audiência que o Supabase verifica.

### Posso usar login com Google e com Apple juntos?
Pode, e as regras da Apple costumam exigir o Sign in with Apple quando você oferece o Google. Veja [o tutorial da Apple](/blogs/apple-sign-in-supabase-ios-tutorial).

### Funciona no simulador?
Com o Google, muitas vezes sim, mas teste em um dispositivo real antes do lançamento.

## Próximos passos

Combine com o [Sign in with Apple](/blogs/apple-sign-in-supabase-ios-tutorial) e siga [o guia de publicação na App Store](/blogs/publish-ios-app-app-store-step-by-step). Use o [Rankizz](rankizz:inline-signin-site) para acompanhar o ranking do site do seu app depois que ele estiver no ar.
