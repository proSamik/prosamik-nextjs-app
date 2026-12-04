---
title: Como usar o XcodeGen com um agente de IA (project.yml, flag DEBUG, argumentos de lançamento e assinatura)
seoTitle: Como usar o XcodeGen com um agente de IA de código
description: Deixe o Claude Code ou o Codex editar um app iOS com XcodeGen: project.yml, a flag DEBUG que falta, entitlements, argumentos de lançamento e assinatura.
category: Apple App Store
publishedAt: 2026-12-01T02:13:54+05:30
updatedAt: 2026-12-01T02:13:54+05:30
order: 100
readTime: 13 min
primaryKeyword: tutorial xcodegen
keywords: [xcodegen flag debug, xcodegen project.yml exemplo, swift_active_compilation_conditions xcodegen, xcodegen entitlements, xcodegen swift package, xcodebuild allowprovisioningupdates api key, claude code app ios, codex projeto xcode ios, xcodegen cannot find in scope, xcodebuild generic platform ios]
related: [test-iphone-app-from-mac-debug-api-devicectl, sign-in-with-apple-better-auth-ios-web, launch-ios-app-app-store-connect-api-agent, build-video-editor-app-iphone-swiftui]
subclipBlurb: O editor de vídeo com IA da Subclip para iPhone é gerado a partir de um único project.yml, então o Claude Code conseguiu adicionar arquivos, pacotes e capacidades sem mexer no projeto do Xcode na mão.
rankizzBlurb: O Rankizz acompanha se seus guias de iOS e Xcode aparecem no Google e são citados pelas buscas com IA, com app web, API REST e servidor MCP.
---

Um agente de IA edita texto bem e edita o `project.pbxproj` mal. O XcodeGen resolve isso: o projeto inteiro do Xcode é gerado a partir de um `project.yml` curto, então o agente muda YAML e arquivos Swift, roda `xcodegen generate` e compila pelo terminal. Depois deste guia você tem um `project.yml` funcionando para um app SwiftUI com pacotes Swift, recursos em pasta, entitlements e chaves do Info.plist, o único ajuste de Debug que o XcodeGen não adiciona sozinho, e um build que se assina sozinho com uma API key do App Store Connect quando ninguém está logado no Xcode.

Essa é a configuração por trás do AI Video Editor da Subclip, que o Claude Code construiu em três dias. Todos os erros abaixo aconteceram nesse build. IDs e nomes de bundle são placeholders.

![Diagrama: project.yml (targets, pacotes, entitlements, Info.plist e o ajuste SWIFT_ACTIVE_COMPILATION_CONDITIONS do Debug) entra no xcodegen generate, rodado depois de cada arquivo novo ou mudança no YAML, que escreve o .xcodeproj, uma saída gerada que nunca se edita na mão. O xcodebuild compila para generic/platform=iOS com o próprio caminho de derived data, -allowProvisioningUpdates e uma API key do App Store Connect, e o devicectl instala e abre o app com argumentos depois de um hífen duplo. O agente edita só os fontes Swift e o project.yml; arquivo novo exige gerar de novo, senão o build diz "cannot find X in scope".](https://cdn.prosamik.com/blogs/xcodegen-ai-coding-agent-project-yml/xcodegen-loop-diagram-20261201.webp)

## Por que o XcodeGen combina com um agente

- **O projeto é legível.** O `project.yml` do app real tem 84 linhas. O agente consegue ler tudo, e você também, quando for revisar a mudança dele.
- **As mudanças são diffs revisáveis.** Adicionar uma capacidade são três linhas de YAML, não um bloco de IDs gerados num `.pbxproj`.
- **Sem ruído de merge no arquivo de projeto.** Dois agentes adicionando arquivos ao mesmo tempo não brigam pelo arquivo de projeto; os dois só geram de novo.
- **Um comando recupera tudo.** Se o projeto do Xcode ficar num estado estranho, é só gerar de novo.

A contrapartida: a interface do Xcode deixa de ser a fonte da verdade. Um ajuste feito no editor do Xcode se perde no próximo `xcodegen generate`. Diga ao agente, e a você mesmo, para mudar só o `project.yml`.

## Resposta rápida

1. `brew install xcodegen`, escreva o `project.yml` (exemplo no passo 1) e rode `xcodegen generate`.
2. Confira se o `xcodegen generate` não imprime `No "debug config" settings found`; se imprimir, adicione você mesmo `SWIFT_ACTIVE_COMPILATION_CONDITIONS: DEBUG` na config Debug, senão o código com `#if DEBUG` não entra na compilação.
3. Ponha entitlements e chaves do Info.plist no `project.yml` (`entitlements.properties`, `info.properties`).
4. Gere de novo depois de cada arquivo Swift novo e compile com `xcodebuild -destination 'generic/platform=iOS' -derivedDataPath <dir> -allowProvisioningUpdates`, adicionando `-authenticationKeyPath`, `-authenticationKeyID` e `-authenticationKeyIssuerID` se o Mac não tiver nenhuma conta Apple no Xcode.
5. Leia os hooks de teste pelos argumentos de lançamento dentro de `#if DEBUG` e passe-os com `devicectl ... -- -flag 1`.

## Em que eu rodei isso

| Item | Valor |
|---|---|
| XcodeGen | 2.44.1, um binário avulso em `/usr/local/bin` (isso importa, veja o passo 2) |
| Xcode | 27.2, só builds por linha de comando na maior parte do trabalho |
| App | SwiftUI, Swift 6, iOS 18 ou superior, iPhone e iPad |
| Pacotes | Um pacote Swift local e quatro remotos (auth, analytics, ZIP, compras) |
| Agente | Claude Code no terminal |
| Placeholders | `app.example`, `MyApp`, `<team-id>`, `<asc-key-id>`, `<issuer-id>`, `<device-id>` |

## Passo 1: escreva o project.yml

Esta é uma versão enxuta do arquivo real. Ela cobre o que um app costuma precisar:

```yaml
name: MyApp
options:
  bundleIdPrefix: app.example
  deploymentTarget:
    iOS: "18.0"
settings:
  base:
    DEVELOPMENT_TEAM: <team-id>
    CODE_SIGN_STYLE: Automatic
    SWIFT_VERSION: "6.0"
    TARGETED_DEVICE_FAMILY: "1,2"        # iPhone and iPad
packages:
  MyCore:
    path: MyCore                          # local Swift package
  RevenueCat:
    url: https://github.com/RevenueCat/purchases-ios-spm.git
    from: 5.43.0
targets:
  MyApp:
    type: application
    platform: iOS
    sources:
      - path: Sources
      - path: Resources/web               # copied as a folder, not as loose files
        type: folder
        buildPhase: resources
    dependencies:
      - package: MyCore
      - package: RevenueCat
        product: RevenueCat
    entitlements:
      path: MyApp.entitlements
      properties:
        com.apple.developer.applesignin: [Default]
    info:
      path: Info.plist
      properties:
        CFBundleDisplayName: My App
        UILaunchScreen: {}
        ITSAppUsesNonExemptEncryption: false
        UISupportedInterfaceOrientations: [UIInterfaceOrientationPortrait]
        UISupportedInterfaceOrientations~ipad: [UIInterfaceOrientationPortrait, UIInterfaceOrientationPortraitUpsideDown, UIInterfaceOrientationLandscapeLeft, UIInterfaceOrientationLandscapeRight]
        NSAppTransportSecurity:
          NSAllowsLocalNetworking: true
        NSCameraUsageDescription: Record yourself with the teleprompter.
    settings:
      base:
        PRODUCT_BUNDLE_IDENTIFIER: app.example.myapp
        GENERATE_INFOPLIST_FILE: NO
        SWIFT_STRICT_CONCURRENCY: minimal
      configs:
        Debug:
          SWIFT_ACTIVE_COMPILATION_CONDITIONS: DEBUG
```

Depois:

```bash
xcodegen generate
```

Você deve ver `Created project at .../MyApp.xcodeproj` em poucos segundos, e nenhuma linha `No "... config" settings found` depois dela (passo 2). O XcodeGen escreve o `.xcodeproj`, o `Info.plist` e o arquivo `.entitlements` a partir do YAML, então trate os três como gerados. Eu ainda guardo o projeto gerado no git por comodidade (o `.gitignore` explica num comentário), mas ninguém edita na mão.

Algumas escolhas que merecem explicação:

- **`type: folder` para os assets web.** O app inclui um renderizador web com pastas aninhadas. Como referência de pasta, ele mantém os caminhos; como fontes soltas, cada arquivo seria achatado dentro do bundle.
- **Orientações do iPad.** Com `TARGETED_DEVICE_FAMILY: "1,2"`, o build para iPad precisa das quatro orientações, senão a App Store rejeita o envio. O iPhone pode ficar só em retrato.
- **Os textos de permissão ficam aqui.** Câmera, microfone, fotos, fala e rede local estão todos em `info.properties`, então quem revisa lê todas as strings de permissão num lugar só.

## Passo 2: faça o DEBUG significar alguma coisa

Esse foi o bug mais confuso do build. Meu build Debug devia pular a tela de login nas exportações, com um código assim:

```swift
#if DEBUG
if ProcessInfo.processInfo.arguments.contains("-testSignedIn") { return true }
#endif
```

Nunca funcionou. A rota de exportação continuava respondendo "Exporting needs the user to sign in on the phone". O motivo: a configuração Debug gerada não definia a condição de compilação `DEBUG`, então todo bloco `#if DEBUG` ficava de fora do build, sem aviso.

O XcodeGen normalmente adiciona `DEBUG` (e os outros padrões de Debug) a partir dos presets de ajustes embutidos, que ficam numa pasta `share/xcodegen` ao lado do binário. O meu `xcodegen` era um binário avulso copiado para `/usr/local/bin` sem essa pasta, então não achava os presets. Ele até avisa, numa saída que é fácil passar batido:

```text
Created project at .../MyApp.xcodeproj
No "base" settings found
No "debug config" settings found
No "release config" settings found
No "iOS" settings found
```

Confirmei isso enquanto escrevia: um `project.yml` mínimo gerado com esse binário tem zero entradas de `SWIFT_ACTIVE_COMPILATION_CONDITIONS`. Reinstalar o XcodeGen com o Homebrew, que instala os presets, é a correção limpa. Definir a condição explicitamente funciona com qualquer instalação, e é o que o app faz:

```yaml
    settings:
      configs:
        Debug:
          SWIFT_ACTIVE_COMPILATION_CONDITIONS: DEBUG
```

Para conferir, compile em Debug e chame algo que só existe dentro de `#if DEBUG`. No meu app é uma rota de screenshot; se ela devolver `not found`, a flag não está definida. A bancada de testes em dispositivo construída sobre essas rotas está em [testar um app de iPhone a partir do Mac com uma API de debug e o devicectl](/blogs/test-iphone-app-from-mac-debug-api-devicectl).

## Passo 3: gere de novo depois de cada arquivo novo

O XcodeGen varre `Sources/` na hora de gerar. Um arquivo criado depois fica invisível para o build:

```text
/.../Sources/UI/EditorView.swift:125:25: error: cannot find 'CanvasOverlay' in scope
** BUILD FAILED **
```

O `CanvasOverlay.swift` existia no disco. Só não estava no projeto ainda. Rode `xcodegen generate` e compile de novo. Coloque isso nas instruções do agente como regra, porque o erro parece bug de código e o agente vai começar a "consertar" a chamada:

```text
After creating, renaming or deleting any Swift file, or editing project.yml,
run `xcodegen generate` before building. Never edit the .xcodeproj directly.
```

## Passo 4: compile pelo terminal num lugar previsível

Compile para qualquer dispositivo iOS, com sua própria pasta de derived data, e fique só com as linhas que importam:

```bash
xcodegen generate
xcodebuild -project MyApp.xcodeproj -scheme MyApp -configuration Debug \
  -destination 'generic/platform=iOS' -derivedDataPath build/dd \
  -allowProvisioningUpdates build 2>&1 | grep -E "error:|BUILD (SUCCEEDED|FAILED)" | sort -u
```

- **`generic/platform=iOS`** compila para dispositivos sem precisar de um iPhone específico conectado, o que serve bem como checagem só de compilação.
- **`-derivedDataPath`** coloca o `.app` num caminho que você conhece (`build/dd/Build/Products/Debug-iphoneos/MyApp.app`), então os comandos de instalação não dependem das pastas com hash do Xcode. Depois que o projeto mudou de pasta, os builds foram para uma pasta de derived data nova, e produtos de builds antigos não se misturaram.
- **O grep** mantém centenas de linhas de log fora do contexto do agente. O agente só precisa dos erros e do veredito.

Se o editor mostrar erros como `No such module` enquanto o build pelo terminal passa, é o índice do Xcode, não o build. Isso some quando os pacotes são resolvidos. Confie no `BUILD SUCCEEDED`.

## Passo 5: cuidado com conflitos de nome com o SwiftUI

Projetos gerados não mudam as regras do Swift, mas agentes adicionam muitos tipos rápido. Meu app tinha seu próprio `TimelineView` (a timeline do editor). Quando o agente usou depois o `TimelineView(.animation)` do SwiftUI para uma animação, o compilador escolheu o tipo do app:

```text
error: missing argument label 'model:' in call
error: missing arguments for parameters 'pps', 'onSelect', 'onAnnotation' in call
```

A correção foi qualificar o nome:

```swift
SwiftUI.TimelineView(.animation) { context in
    // ...
}
```

Melhor ainda é não dar aos seus tipos o nome de views do SwiftUI (`TimelineView`, `Canvas`, `Layout`), porque toda tela nova que um agente escrever pode bater no mesmo conflito.

## Passo 6: adicione capacidades no YAML e assine com uma API key

Adicionar o Sign in with Apple levou três linhas em `entitlements.properties`. O build seguinte falhou:

```text
error: No Accounts: Add a new account in Accounts settings.
error: Provisioning profile "iOS Team Provisioning Profile: *" doesn't include the com.apple.developer.applesignin entitlement.
```

O Mac não tinha nenhuma conta Apple em **Xcode, Settings, Accounts**, então o Xcode caiu no perfil curinga do time, e perfis curinga não suportam o Sign in with Apple. Em vez de entrar com a conta no Xcode, deixei o `xcodebuild` se autenticar com a API key do App Store Connect que eu já uso nos envios:

```bash
xcodebuild -project MyApp.xcodeproj -scheme MyApp -configuration Debug \
  -destination 'generic/platform=iOS' -derivedDataPath build/dd -allowProvisioningUpdates \
  -authenticationKeyPath ~/.appstoreconnect/private_keys/AuthKey_<asc-key-id>.p8 \
  -authenticationKeyID <asc-key-id> -authenticationKeyIssuerID <issuer-id> build
```

Você deve ver `BUILD SUCCEEDED`, e o Xcode cria um perfil específico do app com a capacidade. Depois disso, todos os builds da sessão usaram as mesmas três flags, guardadas numa variável de shell para o agente não precisar digitar de novo. A parte do Sign in with Apple (App IDs, a chave, o servidor) está em [configurar o Sign in with Apple num único servidor Better Auth](/blogs/sign-in-with-apple-better-auth-ios-web), e a criação da API key, em [automatizar o App Store Connect com a API](/blogs/launch-ios-app-app-store-connect-api-agent).

Guarde o arquivo `.p8` fora do repositório (o meu fica em `~/.appstoreconnect/private_keys/`) e ignore `*.p8`, `*.p12` e `*.mobileprovision` no `.gitignore`. Passe ao agente o caminho da chave; nunca cole o conteúdo da chave no chat.

## Passo 7: use argumentos de lançamento para os hooks de teste

Estados de teste ficam em argumentos de lançamento, que existem só durante um lançamento e nunca vão para a versão final. Leia-os dentro de `#if DEBUG`:

```swift
#if DEBUG
// "-skipOnboarding 1" also appears in UserDefaults' argument domain for this launch only.
if UserDefaults.standard.bool(forKey: "skipOnboarding") { onboarded = true }
#endif
```

Passe-os pelo terminal, depois do `--`:

```bash
xcrun devicectl device install app --device <device-id> build/dd/Build/Products/Debug-iphoneos/MyApp.app
xcrun devicectl device process launch --device <device-id> --terminate-existing \
  app.example.myapp -- -skipOnboarding 1 -testSignedIn 1
```

Sem o `--`, o devicectl lê `-skipOnboarding` como uma opção dele e dá erro. Quem usa Xcode coloca os mesmos argumentos no scheme. O XcodeGen também gera argumentos de scheme, mas eu deixei na linha de comando, onde o agente define em cada teste.

## Passo 8: ponha o ciclo num script

O agente rodou os mesmos quatro comandos dezenas de vezes. Um script deixa o ciclo numa linha só e torna as falhas óbvias:

```bash
#!/bin/zsh
# dev.sh [launch args...]   regenerate, build, install and launch on the test phone
set -e
xcodegen generate >/dev/null
xcodebuild -project MyApp.xcodeproj -scheme MyApp -configuration Debug \
  -destination 'generic/platform=iOS' -derivedDataPath build/dd -allowProvisioningUpdates \
  $ASC_KEY_FLAGS build 2>&1 | grep -E "error:|BUILD (SUCCEEDED|FAILED)" | sort -u
xcrun devicectl device install app --device $TEST_DEVICE build/dd/Build/Products/Debug-iphoneos/MyApp.app >/dev/null
xcrun devicectl device process launch --device $TEST_DEVICE --terminate-existing app.example.myapp -- "$@"
```

Defina `ASC_KEY_FLAGS` e `TEST_DEVICE` no perfil do seu shell, não no repositório.

## O que deu errado no começo

| Sintoma | Causa | Correção |
|---|---|---|
| Os hooks `#if DEBUG` não faziam nada; a exportação Debug ainda exigia login | O XcodeGen não achou os presets de ajustes, então a config Debug ficou sem a condição `DEBUG` | `SWIFT_ACTIVE_COMPILATION_CONDITIONS: DEBUG` em `configs: Debug`, ou reinstale o XcodeGen com os presets |
| `cannot find 'CanvasOverlay' in scope` para um arquivo que existe | Arquivo novo, projeto não gerado de novo | `xcodegen generate` depois de cada arquivo novo |
| `missing argument label 'model:' in call` em `TimelineView(.animation)` | O `TimelineView` do próprio app escondia o do SwiftUI | `SwiftUI.TimelineView`, ou renomeie seu tipo |
| `No Accounts` e `Provisioning profile "iOS Team Provisioning Profile: *" doesn't include the com.apple.developer.applesignin entitlement` | Sem conta Apple no Xcode, não há perfil específico do app | `-allowProvisioningUpdates` com uma API key do App Store Connect |
| O envio seria rejeitado para iPad | App universal com orientações do iPad só em retrato | Os quatro valores de `UISupportedInterfaceOrientations~ipad` |
| O editor mostra `No such module`, o build pelo terminal passa | O índice do Xcode ainda não tinha resolvido os pacotes | Ignore; confie no resultado do build |

## Solução de problemas

| Sintoma | Causa | Correção |
|---|---|---|
| `xcodegen generate` imprime `No "debug config" settings found` | Os presets de ajustes não estão instalados ao lado do binário | Reinstale com o Homebrew, ou defina você mesmo valores de Debug como `SWIFT_ACTIVE_COMPILATION_CONDITIONS` |
| Um ajuste que você mudou no Xcode sumiu | Foi sobrescrito pelo `xcodegen generate` | Coloque no `project.yml` |
| As chaves de `Info.plist` que você adicionou na mão sumiram | O XcodeGen escreve o `Info.plist` a partir de `info.properties` | Adicione as chaves no YAML |
| Pacote não encontrado depois de adicioná-lo ao YAML | O target não o lista em `dependencies` | Adicione `- package: Name` (e `product:` se houver vários) |
| Recursos carregam do caminho errado em execução | Foram adicionados como fontes, então a pasta foi achatada | `type: folder` com `buildPhase: resources` |
| O build é lento e os logs inundam o agente | O log completo é impresso | Filtre com grep por `error:` e `BUILD` |

## Segurança

- **Mantenha as chaves de assinatura fora do repositório e do chat.** O caminho do `.p8` vai na linha de comando; o arquivo fica na sua pasta pessoal; o `.gitignore` cobre `*.p8`, `*.p12` e `*.mobileprovision`.
- **Tire os hooks de teste da compilação.** Todo hook e rota de debug dentro de `#if DEBUG`, e confirme que `DEBUG` só está definido no Debug. Compile em Release uma vez antes de publicar e confira se os hooks sumiram.
- **Revise os diffs do YAML.** Uma capacidade ou uma string de permissão muda o que o app pode fazer. Em YAML elas são curtas, então leia.
- **Não ponha segredos em `info.properties`.** Tudo que está ali vai parar no bundle do app, legível por quem baixar. Mais em [como manter segredos fora de um app iOS e de sessões com agentes de IA](/blogs/keep-secrets-out-of-ios-app-ai-coding-agents).

## Se você usa um agente de IA nisso

- Diga a ele: mude só o `project.yml` e os arquivos Swift, gere de novo depois de mexer em arquivos e nunca edite o `.xcodeproj`.
- Dê a ele o script de build, para o contexto dele ver duas linhas de saída por build em vez de centenas.
- Deixe-o ler o caminho da chave, nunca a chave. As flags de assinatura podem ficar numa variável de ambiente que ele usa sem imprimir.
- Quando um erro de build citar um símbolo que existe, peça que ele gere de novo antes de mexer no código.
- Peça o diff do YAML no relatório dele sempre que ele adicionar uma capacidade, um pacote ou uma string de permissão.

## Teste com um agente

```text
In this repo: 1) Show me the Debug settings in project.yml and confirm that
SWIFT_ACTIVE_COMPILATION_CONDITIONS includes DEBUG. 2) Run xcodegen generate. 3) Build
with xcodebuild for generic/platform=iOS into build/dd and print only error lines and the
BUILD result. 4) Tell me the path of the built .app. Report each step as OK or the exact
error. Don't change anything else.
```

## Perguntas frequentes

### O XcodeGen define a flag DEBUG automaticamente?

Normalmente sim, pelos presets de ajustes dele. Se o XcodeGen não os encontra (o meu era um binário avulso sem a pasta `share/xcodegen`), ele imprime `No "debug config" settings found` e a configuração Debug fica sem a condição `DEBUG`. Reinstale com o Homebrew, ou adicione você mesmo `SWIFT_ACTIVE_COMPILATION_CONDITIONS: DEBUG` em `configs: Debug`.

### Por que meu build diz "cannot find X in scope" se o arquivo existe?

O arquivo foi criado depois que o projeto foi gerado. Rode `xcodegen generate` para o arquivo novo entrar no target e compile de novo.

### Devo commitar o .xcodeproj gerado?

Os dois jeitos funcionam. Eu guardo no git por comodidade, mas trato como saída gerada; o `project.yml` é a fonte da verdade e ninguém edita o projeto na mão.

### Como adiciono entitlements com o XcodeGen?

No target, defina `entitlements.path` e liste as chaves em `entitlements.properties`, por exemplo `com.apple.developer.applesignin: [Default]`. O XcodeGen escreve o arquivo `.entitlements`.

### Como o xcodebuild cria perfis de provisionamento sem uma conta Apple no Xcode?

Passe `-allowProvisioningUpdates` com uma API key do App Store Connect: `-authenticationKeyPath`, `-authenticationKeyID` e `-authenticationKeyIssuerID`. Aí o Xcode cria o perfil específico do app de que precisa.

### O XcodeGen é bom para agentes de IA de código?

É. O agente edita um YAML curto em vez de um arquivo de projeto gerado, as mudanças são fáceis de revisar e um único comando reconstrói o projeto do zero.

## Próximos passos

Para rodar e conferir o build num celular de verdade pelo terminal, leia [testar um app de iPhone a partir do Mac com uma API de debug e o devicectl](/blogs/test-iphone-app-from-mac-debug-api-devicectl). Para o app completo a que este `project.yml` pertence, veja [a arquitetura do AI Video Editor da Subclip](/blogs/build-video-editor-app-iphone-swiftui) e, para envios e TestFlight por script, [automatizar o App Store Connect com a API](/blogs/launch-ios-app-app-store-connect-api-agent). O app é o editor de vídeo com IA para iPhone da [Subclip](subclip:inline-xcodegen).
