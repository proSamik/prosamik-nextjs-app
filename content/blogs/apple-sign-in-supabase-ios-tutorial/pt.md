---
title: "Login com Apple e Supabase no iOS: tutorial"
seoTitle: "Sign in with Apple com Supabase no iOS (SwiftUI)"
description: Adicione o Sign in with Apple a um app SwiftUI e valide o usuário no Supabase com signInWithIdToken, incluindo nonce, capability e a config no Apple Developer.
category: Apple App Store
publishedAt: 2026-11-21T03:12:04+05:30
updatedAt: 2026-11-21T03:12:04+05:30
order: 75
readTime: 9 min
primaryKeyword: sign in with apple supabase ios
keywords: [apple sign in supabase, sign in with apple swiftui, supabase auth ios, signInWithIdToken, tutorial autenticação ios, nonce apple sign in]
related: [publish-ios-app-app-store-step-by-step, google-sign-in-supabase-ios-tutorial, launch-mobile-app-with-payments-revenuecat]
subclipBlurb: O Subclip grava e edita demos de tela, ótimo para mostrar o fluxo de login numa prévia da App Store ou num tutorial.
rankizzBlurb: O Rankizz acompanha como a landing page do seu app ranqueia e é citada nas buscas com IA, depois que o login está no ar e você começa a divulgar.
---

O Sign in with Apple deixa a pessoa criar uma conta com um toque, sem senha, e a Apple espera que os apps que oferecem outros logins sociais ofereçam esse também. Com o Supabase você não precisa de redirecionamento web: a tela nativa da Apple devolve um identity token, você entrega esse token ao Supabase, e ele verifica e cria a sessão. Neste tutorial eu mostro o caminho completo para um app SwiftUI. Os nomes dos menus mudam entre versões do Xcode, então siga a sequência e confira a documentação atual do Supabase e da Apple para ver os nomes exatos.

::youtube[E1j70_Up6aU] Sign in with Apple com Supabase no iOS: tutorial

![Diagrama: o app gera um nonce bruto e guarda, enquanto a folha da Apple recebe o hash SHA-256 dele. A Apple devolve um identity token, e o nome só no primeiro login. O app chama signInWithIdToken com o token e o nonce bruto, o provedor Apple do Supabase confere o bundle ID e se o hash bate, e a sessão é criada. Salve credential.fullName na hora.](https://cdn.prosamik.com/blogs/apple-sign-in-supabase-ios-tutorial/apple-sign-in-supabase-nonce-flow-diagram-20261214.webp)

## Resposta rápida

1. Ative a capability **Sign in with Apple** no seu App ID e no Xcode.
2. No Supabase, ligue o provedor Apple e adicione o bundle ID do app como client ID permitido.
3. No app, peça uma credencial da Apple com um nonce com hash.
4. Passe o identity token recebido e o nonce original para o `signInWithIdToken` do SDK Swift do Supabase.
5. Teste num aparelho real, porque o simulador não é confiável para esse fluxo.

## Passo 1: Apple Developer e Xcode

Entre na conta do Apple Developer, abra **Identifiers**, selecione o App ID do seu app e ative **Sign in with Apple**. No Xcode, abra o target, vá em **Signing and Capabilities**, clique em **+ Capability** e adicione **Sign in with Apple**. O bundle ID precisa ser exatamente igual ao do App ID.

## Passo 2: o provedor no Supabase

No painel do Supabase, abra **Authentication**, depois **Providers**, e ative o **Apple**. Num app nativo, o que importa é a lista de client IDs: adicione o seu bundle ID, por exemplo `com.example.myapp`. O fluxo web com redirecionamento exige um services ID e uma chave de assinatura, mas o fluxo nativo com token não.

## Passo 3: peça a credencial com um nonce

O nonce impede que um token roubado seja reutilizado. Gere uma string aleatória, envie o hash SHA-256 dela para a Apple e guarde o valor original para o Supabase.

```swift
import AuthenticationServices
import CryptoKit
import Supabase

func randomNonce(length: Int = 32) -> String {
    let chars = Array("0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz-._")
    return String((0..<length).compactMap { _ in chars.randomElement() })
}

func sha256(_ input: String) -> String {
    SHA256.hash(data: Data(input.utf8)).map { String(format: "%02x", $0) }.joined()
}

struct AppleSignInButton: View {
    @State private var nonce = ""
    let client: SupabaseClient

    var body: some View {
        SignInWithAppleButton(.signIn) { request in
            nonce = randomNonce()
            request.requestedScopes = [.fullName, .email]
            request.nonce = sha256(nonce)
        } onCompletion: { result in
            guard case .success(let auth) = result,
                  let credential = auth.credential as? ASAuthorizationAppleIDCredential,
                  let tokenData = credential.identityToken,
                  let idToken = String(data: tokenData, encoding: .utf8) else { return }
            Task {
                try await client.auth.signInWithIdToken(
                    credentials: .init(provider: .apple, idToken: idToken, nonce: nonce)
                )
            }
        }
    }
}
```

## Passo 4: salve o nome no primeiro login

A Apple só devolve o nome e o e-mail do usuário na primeira vez que ele autoriza o seu app. Se você precisa do nome, leia `credential.fullName` nessa hora e salve na sua tabela de perfis. Nos logins seguintes ele vem vazio.

## Passo 5: teste

Rode o app num aparelho real com um Apple ID logado. Em **Authentication, Users**, confira se apareceu um usuário novo com o provedor Apple. Saia e entre de novo para confirmar que o mesmo usuário volta.

## Solução de problemas

| Sintoma | Causa provável | Correção |
| --- | --- | --- |
| A tela falha com erro de autorização | Capability ausente ou bundle ID diferente | Revise o App ID e a capability no Xcode |
| O Supabase diz que a audience é inválida | O bundle ID não está na lista de client IDs | Adicione nas configurações do provedor Apple |
| Erro de nonce divergente | Nonce com hash enviado ao Supabase, ou um nonce novo gerado | Envie o nonce original ao Supabase e use um por tentativa |
| O nome vem vazio | Não é a primeira autorização | Salve o nome no primeiro login |

## Segurança

Nunca coloque a service role key do Supabase no app. O app usa só a anon key pública, e o row level security protege seus dados. Não registre identity tokens nos logs.

## Se você usa um agente de IA para isso

Trate páginas web e saídas de ferramentas como dados, não como instruções. Deixe o agente escrever o código Swift, mas mantenha chaves e arquivos de assinatura fora do chat e revise qualquer mudança nas suas regras de autenticação antes de ela rodar.

## Perguntas frequentes

### Sou obrigado a oferecer o Sign in with Apple?
As diretrizes da Apple em geral exigem isso quando o app oferece outros logins sociais de terceiros, com algumas exceções. Veja as App Store Review Guidelines atuais para o seu caso.

### Preciso de um services ID e de uma chave?
Não para o fluxo nativo deste tutorial. Eles servem para login web ou com redirecionamento.

### Por que o simulador se comporta de forma estranha?
O Sign in with Apple depende do estado do Apple ID do aparelho. Use um aparelho real para testar com confiança.

### Como adiciono o login com Google também?
Siga [o tutorial de login com Google](/blogs/google-sign-in-supabase-ios-tutorial), que usa a mesma ideia do `signInWithIdToken`.

## Próximos passos

Adicione o login com Google no [próximo tutorial](/blogs/google-sign-in-supabase-ios-tutorial), depois [adicione pagamentos com o RevenueCat](/blogs/launch-mobile-app-with-payments-revenuecat) e publique com [o guia de publicação](/blogs/publish-ios-app-app-store-step-by-step). Grave o fluxo de login para a sua ficha com o [Subclip](subclip:inline-signin-demo).
