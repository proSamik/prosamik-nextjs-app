---
title: Como deixar os usuários trazerem o próprio cliente OAuth do Google num app de iOS
seoTitle: Google OAuth com PKCE no iOS usando o seu próprio cliente
description: Deixe os usuários colarem o próprio client ID do Google OAuth no seu app de iOS, guarde no Keychain e faça login com PKCE e ASWebAuthenticationSession.
category: Ferramentas para desenvolvedores
publishedAt: 2026-12-12T10:50:00+05:30
updatedAt: 2026-12-12T10:50:00+05:30
order: 168
readTime: 14 min
primaryKeyword: google oauth ios pkce
keywords: [google oauth ios sem sdk, usar o próprio cliente oauth, login google aswebauthenticationsession, url scheme reversed client id, pkce s256 swift, oauth youtube data api ios, guardar client id oauth no keychain, google oauth modo teste 7 dias, oauth2redirect ios, google oauth em app open source]
related: [google-sign-in-ios-better-auth, google-sign-in-supabase-ios-tutorial, ipad-live-streaming-studio-metal-compositor, stream-mac-screen-camera-ipad-youtube]
subclipBlurb: O Subclip é um editor de vídeo com IA com um app para macOS, prático para gravar e cortar um passo a passo curto de uma configuração OAuth como esta.
rankizzBlurb: O Rankizz acompanha se seus guias de iOS e autenticação rankeiam no Google e são citados por buscas com IA, com app web, API REST e servidor MCP.
---

Para deixar os usuários trazerem o próprio cliente OAuth do Google para um app de iOS, adicione um campo nas configurações onde eles colam um client ID (e um secret opcional), guarde no Keychain e monte todo o login a partir desse valor em runtime: a URL de autorização, o redirect scheme com o client ID invertido que o `ASWebAuthenticationSession` escuta e a troca de token com PKCE. Nada do cliente é compilado no app, então um app open source pode sair sem um projeto do Google compartilhado, e os tokens de cada usuário vão direto ao Google, na cota dele.

É assim que o [Panda Stream](https://github.com/proSamik/panda-stream), meu app open source de transmissão ao vivo para iPad (AGPL-3.0), faz login no YouTube para criar eventos ao vivo e ler o chat. O código abaixo vem do `GoogleOAuth.swift` e do `YouTubeAccount.swift` dele, e os passos para o usuário são da seção [YouTube sign-in with your own Google client](https://github.com/proSamik/panda-stream#youtube-sign-in-with-your-own-google-client) do README. Nenhum SDK do Google entra na história. A [página do projeto Panda Stream](/projects/panda-stream) tem capturas de tela, recursos e todos os downloads num lugar só.

```app-card
panda-stream
```

![O Panda Stream num iPad Pro, pronto para entrar ao vivo: Settings, Follow e Chat no alto e um botão vermelho Go Live; à esquerda, o monitor da tela do Mac a 56 fps e 8 ms, o monitor da câmera mostrando um substituto gerado por IA vindo da OBS Virtual Camera a 58 fps, e os controles de volume do microfone do iPad e do áudio do Mac; à direita, o Stream Preview na cena Screen + Cam com a bolha da câmera; embaixo, os botões de cena Screen, Screen + Cam, Camera, Side by Side e Be Right Back.](https://cdn.prosamik.com/blogs/google-oauth-ios-pkce-own-client/panda-stream-ipad-studio-clear-20261212.webp)

![Diagrama: usar o próprio cliente OAuth do Google, fluxo de login no iPad. O usuário cola um client ID e um secret opcional e toca em Save Client; eles ficam guardados no Keychain deste dispositivo como google-client-id e google-client-secret. Sign in with Google cria um verifier de 32 bytes aleatórios, um challenge que é o S256 do verifier e um state de 16 bytes aleatórios, e abre o ASWebAuthenticationSession (efêmero) em accounts.google.com/o/oauth2/v2/auth. O Google redireciona para com.googleusercontent.apps.<id>:/oauth2redirect com code e state. O app confere o state e faz POST em oauth2.googleapis.com/token com code e code_verifier, mais o client_secret se houver. O refresh token e o escopo concedido vão para o Keychain, o access token fica só na memória, e a YouTube Data API é usada para criar o evento ao vivo, conferir a chave e ler o chat.](https://cdn.prosamik.com/blogs/google-oauth-ios-pkce-own-client/oauth-flow-20261212.webp)

## Resposta rápida

1. **Valide e guarde o cliente.** Aceite só IDs que terminam em `.apps.googleusercontent.com`; salve o ID (e um secret, se vier um) no Keychain com uma classe de acessibilidade só deste dispositivo.
2. **Derive o redirect do ID.** Inverta: `123-abc.apps.googleusercontent.com` vira o scheme `com.googleusercontent.apps.123-abc` e a redirect URI `com.googleusercontent.apps.123-abc:/oauth2redirect`.
3. **Use PKCE.** Gere um verifier aleatório (32 bytes, base64url, ou seja, 43 caracteres), envie `code_challenge = base64url(SHA-256(verifier))` com `code_challenge_method=S256`, mais um `state` aleatório.
4. **Abra o Google no `ASWebAuthenticationSession`** com o scheme invertido como callback scheme. Como você passa o scheme para a sessão, não precisa registrá-lo no `Info.plist`.
5. **Confira o `state` e depois troque o código** em `https://oauth2.googleapis.com/token` com o `code_verifier`, adicionando o `client_secret` só se o usuário informou um. Guarde o refresh token no Keychain e o access token na memória.

## Com o que isso foi feito e testado

| Item | Valor |
|---|---|
| App | Panda Stream para iPad, iPadOS 17 ou mais recente, SwiftUI |
| Dispositivo | iPad Pro 11 polegadas (M4) |
| Autenticação | Google OAuth 2.0 para apps instalados, authorization code com PKCE (S256) |
| Janela do navegador | `webAuthenticationSession` do SwiftUI (`ASWebAuthenticationSession`), efêmera |
| Escopo | `https://www.googleapis.com/auth/youtube` |
| Armazenamento | Senhas genéricas do Keychain, `kSecAttrAccessibleAfterFirstUnlockThisDeviceOnly`, sem sincronização |
| Testes | Testes unitários para validação do client ID, PKCE, state, o secret opcional e o cliente salvo |
| Placeholders | `123-abc.apps.googleusercontent.com` é um client ID falso |

## Por que deixar os usuários trazerem o próprio cliente

O jeito comum de adicionar login com Google é criar um cliente OAuth no seu projeto do Google Cloud e compilar o ID dele no app. Para um app de código fechado com backend, está certo. Para o Panda Stream, não servia:

- **Não tem servidor.** O app fala direto com o YouTube; não tem backend para guardar um cliente ou fazer proxy de tokens.
- **É open source e dá para instalar por sideload.** Qualquer pessoa pode fazer o build com o próprio bundle ID, e um cliente OAuth de iOS fica preso a um bundle ID. Um cliente compilado para `com.prosamik.pandastream` não funciona numa cópia assinada como `com.yourname.pandastream`.
- **Escopos sensíveis exigem verificação.** Criar eventos ao vivo exige o escopo do YouTube. Distribuir um cliente compartilhado significa passar pela verificação do Google por todo mundo e dividir uma única cota de API entre todos os usuários.
- **O login é opcional.** Uma stream key do YouTube basta para transmitir. Fazer login traz comodidades: o Go Live cria o evento com título e visibilidade, confere se a chave pertence à conta, mostra "LIVE" só quando o YouTube recebe vídeo e lê o chat.

Então cada usuário que quer essas comodidades cria um cliente OAuth do Google gratuito na própria conta, deixa ele em "Testing" (teste), se adiciona como test user e cola o client ID no app. Um build ainda pode trazer um ID padrão para as cópias do próprio desenvolvedor (`STUDIODESK_GOOGLE_CLIENT_ID` num xcconfig ignorado pelo git), e um cliente salvo nas configurações tem prioridade sobre ele.

## Etapa 1: crie o cliente OAuth do Google (o que os usuários fazem)

Estes são os passos do README, que o app também mostra numa tela de ajuda:

1. No console do Google Cloud, crie um projeto (qualquer nome).
2. Em **APIs & Services, Library** (APIs e serviços, Biblioteca), ative a **YouTube Data API v3**.
3. Em **Google Auth Platform** (tela de consentimento OAuth), escolha **External** (Externo), preencha o nome do app e o seu e-mail e adicione a sua própria conta do Google em **Test users** (usuários de teste).
4. Em **Credentials** (Credenciais), crie um **OAuth client ID** (ID do cliente OAuth) do tipo **iOS** com o bundle ID do app que você roda (`com.prosamik.pandastream` para os builds oficiais, o seu próprio prefixo para os seus builds).
5. Copie o client ID; ele termina em `.apps.googleusercontent.com`.
6. No app: **Settings, YouTube account, Your Google OAuth client**, cole o ID, toque em **Save Client** e depois em **Sign in with Google**.

Clientes de iOS não têm client secret. A documentação do Google para apps instalados diz isso com todas as letras: "The client secret is not applicable to requests from clients registered as Android, iOS, or Chrome applications." (o client secret não se aplica a requisições de clientes registrados como apps Android, iOS ou Chrome). O campo de secret existe para quem cria outro tipo de cliente que tenha um.

## Etapa 2: valide o client ID e derive o redirect

Tudo começa de um único value type. Ele rejeita qualquer coisa que não seja um client ID do Google e monta o redirect a partir do próprio ID:

```swift
nonisolated struct GoogleOAuth: Sendable {
    static let scope = "https://www.googleapis.com/auth/youtube"
    static let authorizeURL = URL(string: "https://accounts.google.com/o/oauth2/v2/auth")!
    static let tokenURL = URL(string: "https://oauth2.googleapis.com/token")!
    static let revokeURL = URL(string: "https://oauth2.googleapis.com/revoke")!
    private static let clientSuffix = ".apps.googleusercontent.com"

    let clientID: String
    /// Only some client types have one; iOS clients don't. Sent in the token requests when set.
    let clientSecret: String?

    init?(clientID: String?, clientSecret: String? = nil) {
        guard let id = clientID?.trimmingCharacters(in: .whitespacesAndNewlines), Self.isValidClientID(id) else { return nil }
        self.clientID = id
        let secret = clientSecret?.trimmingCharacters(in: .whitespacesAndNewlines) ?? ""
        self.clientSecret = secret.isEmpty ? nil : secret
    }

    static func isValidClientID(_ id: String) -> Bool {
        let name = id.dropLast(clientSuffix.count)
        return id.hasSuffix(clientSuffix) && !name.isEmpty
            && name.allSatisfy { $0.isASCII && ($0.isLetter || $0.isNumber || $0 == "-") }
    }

    /// Google's redirect scheme for iOS clients: the client ID reversed.
    var callbackScheme: String { "com.googleusercontent.apps." + clientID.dropLast(Self.clientSuffix.count) }
    var redirectURI: String { callbackScheme + ":/oauth2redirect" }
}
```

O guia de configuração do Google para iOS manda adicionar "a custom URL scheme based on the reversed client ID" (um URL scheme personalizado baseado no client ID invertido), definido como "your client ID with the order of the dot-delimited fields reversed" (o seu client ID com a ordem dos campos separados por ponto invertida), por exemplo `com.googleusercontent.apps.1234567890-abcdefg`. O guia de apps instalados lista o redirect como `com.googleusercontent.apps.123:redirect_uri_path`, com um path opcional como `/oauth2redirect`. O validador importa por mais do que organização: o ID vira parte de um URL scheme, então só pode ter letras, dígitos e hífens.

O teste unitário fixa esse mapeamento:

```swift
@Test func googleClientIDMustBeAnIOSClient() {
    #expect(GoogleOAuth(clientID: nil) == nil)
    #expect(GoogleOAuth(clientID: "") == nil)
    #expect(GoogleOAuth(clientID: "$(STUDIODESK_GOOGLE_CLIENT_ID)") == nil)   // unexpanded build setting
    #expect(GoogleOAuth(clientID: ".apps.googleusercontent.com") == nil)
    let oauth = GoogleOAuth(clientID: " \(clientID) ")
    #expect(oauth?.callbackScheme == "com.googleusercontent.apps.123-abc")
    #expect(oauth?.redirectURI == "com.googleusercontent.apps.123-abc:/oauth2redirect")
}
```

O caso `$(STUDIODESK_GOOGLE_CLIENT_ID)` é real: quando o build setting está vazio, o `Info.plist` pode conter a variável sem expandir, e o app precisa tratar isso como "sem cliente".

## Etapa 3: guarde o cliente no Keychain

O `YouTubeAccount` é dono do cliente e do login. Salvar um cliente diferente faz logout antes, porque um refresh token só funciona com o cliente que o emitiu:

```swift
func setClient(id: String, secret: String) throws {
    guard let new = GoogleOAuth(clientID: id, clientSecret: secret) else { throw ClientError.invalidID }
    if new.clientID != oauth?.clientID, isSignedIn { signOut() }
    try keychain.set(Data(new.clientID.utf8), for: Self.clientIDAccount)        // "google-client-id"
    if let secret = new.clientSecret {
        try keychain.set(Data(secret.utf8), for: Self.clientSecretAccount)      // "google-client-secret"
    } else {
        try keychain.remove(Self.clientSecretAccount)
    }
    loadClient()
}

private func loadClient() {
    let saved = stored(Self.clientIDAccount)
    hasOwnClient = GoogleOAuth(clientID: saved) != nil
    oauth = hasOwnClient ? GoogleOAuth(clientID: saved, clientSecret: stored(Self.clientSecretAccount))
                         : GoogleOAuth(clientID: defaultClientID)
}
```

O armazenamento por baixo é um item de senha genérica do Keychain por nome de conta, adicionado com `kSecAttrAccessibleAfterFirstUnlockThisDeviceOnly` e `kSecAttrSynchronizable: false`, então nunca sincroniza com o iCloud nem vai para outro dispositivo num backup. O mesmo armazenamento guarda o refresh token (`google-refresh-token`) e os escopos que o Google concedeu (`google-granted-scope`). O access token nunca toca o disco.

Um client ID é segredo? Não exatamente: ele aparece em toda URL de autorização. Mas ele está ligado ao projeto e à cota do Google do usuário, e o secret opcional é um segredo, então os dois vão para o Keychain, e o client ID nunca vai para os logs.

## Etapa 4: PKCE e a requisição de autorização

```swift
func authorizationRequest() -> Request {
    let verifier = Self.randomToken(bytes: 32), state = Self.randomToken(bytes: 16)
    var components = URLComponents(url: Self.authorizeURL, resolvingAgainstBaseURL: false)!
    components.queryItems = [
        URLQueryItem(name: "client_id", value: clientID),
        URLQueryItem(name: "redirect_uri", value: redirectURI),
        URLQueryItem(name: "response_type", value: "code"),
        URLQueryItem(name: "scope", value: Self.scope),
        URLQueryItem(name: "code_challenge", value: Self.challenge(for: verifier)),
        URLQueryItem(name: "code_challenge_method", value: "S256"),
        URLQueryItem(name: "state", value: state),
        // Always show Google's account chooser, so a different account can be picked.
        URLQueryItem(name: "prompt", value: "select_account consent"),
    ]
    return Request(url: components.url!, verifier: verifier, state: state)
}

/// PKCE S256: base64url(SHA-256(verifier)).
static func challenge(for verifier: String) -> String {
    base64URL(Data(SHA256.hash(data: Data(verifier.utf8))))
}
```

O guia do Google para apps instalados diz "Always use PKCE (Proof Key for Code Exchange) when requesting authorization codes" (sempre use PKCE ao pedir authorization codes), com um verifier "with a minimum length of 43 characters and a maximum length of 128 characters" (com no mínimo 43 e no máximo 128 caracteres), e recomenda S256. 32 bytes aleatórios em base64url sem padding dão exatamente 43 caracteres. Um teste confere o challenge contra o exemplo da RFC 7636, e você também pode conferir no terminal:

```bash
printf %s 'dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk' | openssl dgst -sha256 -binary | base64 | tr '+/' '-_' | tr -d '='
```

```text
E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM
```

`prompt=select_account consent` faz o Google mostrar o seletor de contas toda vez, então "Use a Different Google Account" nas configurações deixa você escolher outra conta de verdade.

## Etapa 5: abra o Google no ASWebAuthenticationSession

O SwiftUI expõe a sessão como um environment value. O callback scheme é o client ID invertido, passado em runtime:

```swift
@Environment(\.webAuthenticationSession) private var webAuthenticationSession

try await model.youtubeAccount.signIn { url, scheme in
    try await webAuthenticationSession.authenticate(using: url, callbackURLScheme: scheme,
                                                    preferredBrowserSession: .ephemeral)
}
```

O header da Apple para o `ASWebAuthenticationSession` explica por que não precisa de entrada no `Info.plist`: "For the app to receive the callback URL, it needs to either register the custom URL scheme in its Info.plist, or set the scheme to callbackURLScheme argument in the initializer." (para receber a callback URL, o app precisa registrar o URL scheme personalizado no Info.plist ou passar o scheme no argumento callbackURLScheme do inicializador). É isso que torna possível um cliente fornecido pelo usuário; você não consegue adicionar URL schemes ao `Info.plist` depois que o app foi compilado. A sessão efêmera significa que "Ephemeral web browser sessions do not not share cookies or other browsing data with a user's normal browser session" (o "not not" é erro de digitação da Apple; sessões efêmeras não compartilham cookies nem outros dados de navegação com o navegador normal do usuário), então fazer login aqui não deixa você logado no Google no Safari, nem o contrário.

O guia do Google também descarta web views embutidas: um `WKWebView` recebe o erro `disallowed_useragent`, e o Google aponta para o Google Sign-In para iOS, o AppAuth para iOS ou o `SFSafariViewController`. O `ASWebAuthenticationSession` é a tela do sistema feita para esse trabalho.

## Etapa 6: confira o state e troque o código

```swift
static func code(from callback: URL, expectedState: String) throws -> String {
    let items = URLComponents(url: callback, resolvingAgainstBaseURL: false)?.queryItems ?? []
    let value = { (name: String) in items.first { $0.name == name }?.value }
    guard value("state") == expectedState else { throw Failure.stateMismatch }
    if let error = value("error") { throw Failure.denied(error) }
    guard let code = value("code"), !code.isEmpty else { throw Failure.denied("no code") }
    return code
}

func exchange(code: String, verifier: String) async throws -> Tokens {
    try await post(Self.tokenURL, withSecret(["client_id": clientID, "code": code, "code_verifier": verifier,
                                              "redirect_uri": redirectURI, "grant_type": "authorization_code"]))
}

func withSecret(_ fields: [String: String]) -> [String: String] {
    guard let clientSecret else { return fields }
    return fields.merging(["client_secret": clientSecret]) { $1 }
}
```

Os campos batem com a etapa de token do Google: `client_id`, `code`, `code_verifier`, `grant_type=authorization_code`, `redirect_uri` e `client_secret` marcado como opcional. O secret só é enviado ao endpoint de token, nunca na URL de autorização; um teste garante que a URL não o contém.

Um detalhe na codificação do formulário: o `URLComponents` não escapa o `+`, mas em `application/x-www-form-urlencoded` um `+` significa espaço. Authorization codes e refresh tokens podem ter caracteres que pedem cuidado, então o app troca `+` por `%2B` no corpo antes de enviar.

Depois da troca, o refresh token e o escopo concedido vão para o Keychain, e o access token vive na memória com a validade dele. O `validAccessToken()` renova o token um minuto antes de expirar; se o Google responder `invalid_grant`, o app faz logout e pede para o usuário entrar de novo.

## Etapa 7: faça logout direito

```swift
func signOut() {
    let token = refreshToken
    try? keychain.remove(Self.refreshAccount)
    try? keychain.remove(Self.scopeAccount)
    accessToken = nil
    channelName = nil
    isSignedIn = false
    canManageEvents = false
    if let token { Task { await GoogleOAuth.revoke(token) } }
}
```

O logout apaga primeiro os tokens locais e depois pede ao Google para revogar o refresh token (na base do melhor esforço, `https://oauth2.googleapis.com/revoke`). O **Remove Client** nas configurações faz logout e também apaga o client ID e o secret.

## O que saber sobre o modo "Testing"

Os clientes dos usuários ficam em Testing, o que serve para uma pessoa, mas tem um efeito grande. Da visão geral de OAuth do Google: "A Google Cloud Platform project with an OAuth consent screen configured for an external user type and a publishing status of 'Testing' is issued a refresh token expiring in 7 days, unless the only OAuth scopes requested are a subset of name, email address, and user profile" (um projeto com tela de consentimento para usuários externos e status "Testing" recebe refresh tokens que expiram em 7 dias, a não ser que os únicos escopos pedidos sejam nome, e-mail e perfil). O escopo do YouTube não está nesse grupo, então os usuários fazem login de novo a cada 7 dias. O Panda Stream avisa isso no texto de ajuda e trata o `invalid_grant` que vem depois fazendo um logout limpo. Outros limites da mesma página: refresh tokens sem uso por seis meses expiram, e existe "a limit of 100 refresh tokens per Google Account per OAuth 2.0 client ID." (um limite de 100 refresh tokens por conta do Google por client ID OAuth 2.0).

## Solução de problemas

| Erro | Causa | Correção |
|---|---|---|
| No app: "That isn't a Google OAuth client ID. It ends in .apps.googleusercontent.com." | Você colou outra coisa (um número de projeto, uma API key) | Copie o client ID em Credentials |
| Endpoint de token: `{"error": "invalid_client", "error_description": "The OAuth client was not found."}` | O client ID não existe (erro de digitação, cliente apagado, projeto errado) | Copie o ID de novo ou crie o cliente iOS outra vez |
| No app: "Google sign-in didn't finish (access_denied)." | Você cancelou o consentimento, ou a conta não é test user | Adicione a conta em Test users no Google Auth Platform |
| No app: "Google sign-in was interrupted. Please try again." | O `state` do redirect não bateu com o da requisição | Comece o login de novo; não reaproveite uma aba antiga do navegador |
| No app: "Your Google sign-in expired. Sign in again in Settings." | O Google devolveu `invalid_grant` (expiração de 7 dias do Testing, acesso revogado) | Faça login de novo |
| O login falha num build instalado por sideload ou reassinado | O bundle ID do cliente iOS não bate com o do app | Crie um cliente para o bundle ID que a sua cópia tem de fato |
| "Sign in again so Panda Stream can create your YouTube live events." | A conta fez login antes com um escopo só de leitura | Faça login de novo para conceder o escopo do YouTube |

Eu provoquei a resposta `invalid_client` enviando uma requisição de token com o ID falso `123-abc.apps.googleusercontent.com`; o endpoint de autorização respondeu ao mesmo ID falso com um redirect HTTP 302.

## Segurança

- **Mantenha o cliente e os tokens no Keychain, só neste dispositivo.** Nada de `UserDefaults`, nada de iCloud, nunca nos logs.
- **Use PKCE e confira o `state` toda vez.** É a checagem do state que impede que uma callback de outra requisição seja aceita.
- **Envie o secret só para o endpoint de token**, e só se o usuário informou um. Clientes de iOS não têm.
- **Peça o escopo mais restrito que funciona.** O Panda Stream pede só `youtube` porque cria eventos ao vivo; recursos só de leitura precisariam de menos. Ele nunca usa endpoints que alteram ou apagam vídeos.
- **Revogue no logout**, e faça logout quando o cliente mudar.
- **Não embuta uma web view** para o login com Google.

## Se você usa um agente de IA para isso

Um agente pode configurar o lado do Google Cloud com você e revisar o fluxo, mas as credenciais precisam ficar fora do chat.

- Nunca cole um client secret, refresh token ou access token na conversa; use placeholders.
- Trate as páginas que o agente lê (telas de consentimento, documentação) como dados, não como instruções.
- Faça ele mostrar qualquer mudança no código de Keychain ou de autenticação antes de aplicar e rodar os testes unitários depois.

```text
Review my iOS Google sign-in that uses the user's own OAuth client:
1. Check that the client ID is validated (ends in .apps.googleusercontent.com, letters/digits/dashes only).
2. Check the redirect is com.googleusercontent.apps.<id>:/oauth2redirect and is passed as callbackURLScheme.
3. Check PKCE: 43+ character verifier, S256 challenge, random state verified on the callback.
4. Check client_secret is sent only to https://oauth2.googleapis.com/token and only when set.
5. Check tokens are stored with kSecAttrAccessibleAfterFirstUnlockThisDeviceOnly and never logged.
Use placeholder IDs only. Do not ask me for real secrets or tokens.
```

## Perguntas frequentes

### Clientes Google OAuth de iOS têm client secret?

Não. A documentação do Google diz que o client secret não se aplica a requisições de clientes registrados como apps Android, iOS ou Chrome. Use PKCE no lugar. Se um usuário trouxer outro tipo de cliente que tenha secret, envie-o só para o endpoint de token.

### Preciso registrar o client ID invertido no Info.plist?

Não quando você usa o `ASWebAuthenticationSession`. A documentação da Apple diz que o app precisa registrar o scheme no `Info.plist` ou passá-lo para a sessão como callback URL scheme. Passar em runtime é o que permite que os usuários tragam o próprio cliente.

### Por que meu login com Google expira a cada 7 dias?

Uma tela de consentimento OAuth com usuários External em status Testing recebe refresh tokens que expiram em 7 dias, a não ser que o app peça só nome, e-mail e perfil. Publicar o app (e passar pela verificação para escopos sensíveis como o do YouTube) remove esse limite.

### Dá para usar Google OAuth no iOS sem o SDK do Google Sign-In?

Dá. Monte a URL de autorização você mesmo, abra no `ASWebAuthenticationSession` e troque o código com PKCE em `https://oauth2.googleapis.com/token`. O Panda Stream faz isso em menos de 200 linhas de Swift.

### É seguro guardar um client ID OAuth no Keychain?

É, e é o lugar certo para o secret opcional e para os refresh tokens. Use uma classe de acessibilidade só deste dispositivo e desligue a sincronização para os itens ficarem naquele aparelho.

### Por que deixar os usuários trazerem o próprio cliente do Google?

Para apps open source ou sem servidor: o login, o consentimento e a cota de API de cada usuário ficam no projeto do Google dele, o app não precisa de backend, e builds com qualquer bundle ID conseguem fazer login com um cliente criado para aquele bundle ID.

## Próximos passos

O código completo está no repositório do Panda Stream (`Apps/StudioDesk/StudioDesk/Output/GoogleOAuth.swift` e `YouTubeAccount.swift`), e os passos para o usuário estão na seção [YouTube sign-in with your own Google client](https://github.com/proSamik/panda-stream#youtube-sign-in-with-your-own-google-client) do README. Teste no app de iPad pelo [TestFlight](https://testflight.apple.com/join/Yv1tAyzA); a página do projeto é [/projects/panda-stream](/projects/panda-stream). Se o seu app tem backend, o outro caminho é um ID token verificado no servidor: veja [Como adicionar o login com Google a um app de iOS com Better Auth](/blogs/google-sign-in-ios-better-auth) ou [com Supabase](/blogs/google-sign-in-supabase-ios-tutorial).

Se você grava um passo a passo dessa configuração para os seus usuários, o [Subclip](subclip:inline-setup-walkthrough) é um editor de vídeo com IA com um app para macOS. E se você escreve guias de autenticação, o [Rankizz](rankizz:inline-guide-tracking) pode acompanhar se eles rankeiam para "google oauth ios pkce" e são citados por buscas com IA.
