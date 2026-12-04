---
title: Como testar um app de iPhone a partir do Mac com uma API HTTP de debug e devicectl (para um agente de IA fazer o QA)
seoTitle: Como testar um app de iPhone pelo Mac com devicectl
description: Instale, abra e inspecione um app em um iPhone real com xcrun devicectl, adicione uma API HTTP só para DEBUG e deixe um agente de IA fazer o QA do app.
category: Apple App Store
publishedAt: 2026-12-01T02:13:48+05:30
updatedAt: 2026-12-01T02:13:48+05:30
order: 98
readTime: 15 min
primaryKeyword: xcrun devicectl
keywords: [testar app ios pelo terminal, devicectl instalar app, devicectl process launch argumentos, devicectl copy from app container, agente de ia testar app ios em dispositivo real, servidor http debug ios, captura de tela do iphone pelo app, argumentos de lançamento ios testes, devicectl device was not unlocked, xcodebuild generic platform ios]
related: [render-video-wkwebview-iphone-avassetwriter, how-to-test-ios-apps-on-real-iphone, swift-ios-app-mcp-server-wifi, ai-video-agent-self-review-edits]
subclipBlurb: O editor de vídeo com IA do Subclip para iPhone foi construído e testado assim: o Claude Code instalava builds, abria telas e conferia capturas em um celular de verdade.
rankizzBlurb: O Rankizz acompanha se seus guias de desenvolvimento iOS aparecem no Google e são citados pelas buscas com IA, com app web, API REST e servidor MCP.
---

Dá para testar um app de iPhone em um aparelho real pelo terminal do Mac, sem encostar no celular e sem um target de testes de UI. Ao final deste guia, você terá três peças: o `xcrun devicectl` para instalar, abrir com argumentos e copiar arquivos de e para o celular; uma pequena API HTTP dentro do seu build Debug que abre telas, devolve capturas e roda ações só para testes; e um script de um arquivo só que um agente de IA como o Claude Code pode chamar para fazer o QA do app sozinho.

Eu construí o AI Video Editor do Subclip assim, em três dias, em um iPhone 16 de verdade, com o Claude Code cuidando da maior parte de instalar, abrir e conferir. O [post sobre renderizar com WKWebView](/blogs/render-video-wkwebview-iphone-avassetwriter) tem uma versão curta disso como um passo; aqui está o fluxo completo, com todos os problemas que encontramos. Os IDs de dispositivo, tokens, endereços e bundle IDs abaixo são valores de exemplo.

![Diagrama: à esquerda, o Mac roda xcodegen e xcodebuild com o próprio caminho de derived data, xcrun devicectl para instalar, abrir com --terminate-existing e argumentos depois de um traço duplo, copy from, copy to e logs de crash, e um script auxiliar, curl ou um agente de IA usando um bearer token do arquivo de pareamento. À direita, o iPhone roda o build Debug, que precisa estar em primeiro plano, com a tela ligada e o Bloqueio Automático em Nunca, e um servidor HTTP na porta 48081 com a checagem do token, rotas de projeto, frame e review, um endpoint MCP e rotas só de DEBUG para navegar, tirar capturas, rodar JavaScript no WebView, importar um vídeo e apagar um projeto. O devicectl fala com o celular por USB ou por pareamento Wi-Fi; o script fala HTTP pelo mesmo Wi-Fi.](https://cdn.prosamik.com/blogs/test-iphone-app-from-mac-debug-api-devicectl/mac-iphone-test-rig-diagram-20261201.webp)

## Por que testar assim

- **O simulador não bastava.** O app renderiza vídeo no WebKit e grava com a câmera; as duas coisas se comportam de outro jeito em um aparelho. Os testes em dispositivo real eram necessários de qualquer forma.
- **Um agente não consegue tocar no celular.** Mas ele roda comandos de shell e lê imagens. Se você der comandos que abrem uma tela e devolvem um JPEG, ele consegue conferir o próprio trabalho de interface.
- **Testes de UI demoram para escrever em um app que muda rápido.** As telas mudavam várias vezes por dia. Um punhado de rotas de debug acompanhou o ritmo; uma suíte de testes não acompanharia.
- **Tudo é um comando.** Cada checagem é uma linha de shell que você ou o agente pode repetir, colar em um relatório ou colocar em um script.

## Resposta rápida

1. Compile para o aparelho pelo terminal: `xcodebuild -scheme MyApp -destination 'generic/platform=iOS' -derivedDataPath build/dd -allowProvisioningUpdates build`.
2. Instale e abra: `xcrun devicectl device install app --device <device-id> build/dd/Build/Products/Debug-iphoneos/MyApp.app`, e depois `xcrun devicectl device process launch --device <device-id> --terminate-existing app.example.myapp -- -skipOnboarding 1`.
3. Dentro do app, suba um servidor HTTP pequeno na rede local com um bearer token e adicione rotas `#if DEBUG` para `debug/ui` (navegar) e `debug/screen` (captura de tela).
4. Grave o token e o endereço em um arquivo de pareamento, leia com `devicectl device copy from` e embrulhe as chamadas em um script com `ui <action>` e `shot <name>`.
5. No celular de teste, coloque o **Bloqueio Automático** em **Nunca**, mantenha o app em primeiro plano e feche o Espelhamento do iPhone (iPhone Mirroring).

## Onde eu rodei isso

| Item | Valor |
|---|---|
| Mac | Apple Silicon, macOS 27, ferramentas de linha de comando do Xcode 27.2 |
| Celular | iPhone 16, Modo Desenvolvedor ligado, pareado com o Mac |
| App | SwiftUI, Swift 6, projeto gerado com XcodeGen, iOS 18 ou superior |
| Servidor no app | Listener do Network.framework na porta 48081, bearer token |
| Agente | Claude Code no terminal do mesmo Mac |
| Valores de exemplo | `<device-id>`, `<phone-ip>` (por exemplo `192.168.x.x`), `<token>`, `app.example.myapp` |

## Passo 1: Prepare o celular de teste

Dois ajustes que economizam horas:

- **Ajustes, Tela e Brilho, Bloqueio Automático: Nunca.** Toda reinstalação fecha o app, e o celular volta a seguir o timer de bloqueio normal. Um celular bloqueado recusa a abertura do app.
- **Modo Desenvolvedor ligado e o Mac como computador confiável.** Se você ainda não fez isso, veja [como testar um app iOS em um iPhone de verdade](/blogs/how-to-test-ios-apps-on-real-iphone).

Depois, encontre o ID do aparelho:

```bash
xcrun devicectl list devices
```

Você deve ver seu celular com o nome, um identificador e um estado como `available (paired)`. Use esse identificador como `<device-id>` daqui para a frente. Se o celular não aparecer, desbloqueie, conecte o cabo uma vez e aceite o aviso de confiança.

## Passo 2: Compile, instale e abra pelo terminal

Compile para qualquer aparelho iOS e deixe os produtos do build na sua própria pasta, assim você sempre sabe onde está o `.app`:

```bash
xcodebuild -project MyApp.xcodeproj -scheme MyApp -configuration Debug \
  -destination 'generic/platform=iOS' -derivedDataPath build/dd \
  -allowProvisioningUpdates build 2>&1 | grep -E "error:|BUILD (SUCCEEDED|FAILED)"

xcrun devicectl device install app --device <device-id> build/dd/Build/Products/Debug-iphoneos/MyApp.app
xcrun devicectl device process launch --device <device-id> --terminate-existing \
  app.example.myapp -- -skipOnboarding 1 -testSignedIn 1
```

Você deve ver `BUILD SUCCEEDED`, depois `App installed` e então `Launched application with app.example.myapp bundle identifier.` Se o build falhar com um erro de provisioning que menciona uma capability, veja [o post sobre XcodeGen](/blogs/xcodegen-ai-coding-agent-project-yml), que explica como assinar com uma chave de API do App Store Connect.

Três detalhes sobre o `process launch`:

- **Coloque `--` antes dos argumentos do seu app.** Sem ele, o devicectl tenta ler `-testSignedIn` como uma opção própria e falha com o código de saída 7 e `See 'devicectl --help' for more information.`
- **`--terminate-existing`** reinicia o app se ele já estiver rodando, para os argumentos novos valerem.
- **`--console`** mostra o stdout do app no seu terminal até ele encerrar. Usei no app de teste de renderização, que imprime linhas de progresso; rode em segundo plano e faça grep no log.

## Passo 3: Leia os argumentos de lançamento como hooks de teste

Argumentos de lançamento são a forma mais limpa de colocar o app em um estado de teste, porque eles só existem naquele lançamento. Duas maneiras de lê-los:

```swift
// "-skipOnboarding 1" also lands in UserDefaults' argument domain (not saved to disk).
#if DEBUG
if UserDefaults.standard.bool(forKey: "skipOnboarding") { onboarded = true }
#endif

// A flag without a value: check the raw arguments.
var signedIn: Bool {
    #if DEBUG
    if ProcessInfo.processInfo.arguments.contains("-testSignedIn") { return true }
    #endif
    return auth.isAuthenticated
}
```

Os hooks que acabei tendo: `-skipOnboarding 1`, `-testSignedIn 1` (tratar o usuário como logado), `-seedAnnotation 1` (fixar no primeiro projeto uma instrução de exemplo com um desenho) e `-appStoreSandbox` (usar o sandbox da App Store em vez do test store do RevenueCat). O app de teste de renderização aceitava `-fixture <name> -frames 300 -offline 1`.

Meu primeiro hook de login lia uma chave do UserDefaults, que um valor salvo também poderia ligar. Passei para um argumento de lançamento puro, para que só um lançamento de desenvolvedor consiga ativá-lo. Envolva cada hook em `#if DEBUG` e confira se `DEBUG` está mesmo definido; com o XcodeGen, no começo não estava (Passo 8).

## Passo 4: Adicione uma API HTTP só de DEBUG ao app

O app já tinha um servidor HTTP para agentes de IA na rede local (como montar um está em [transformar um app Swift em um servidor MCP](/blogs/swift-ios-app-mcp-server-wifi)). As rotas de teste ficam atrás do mesmo bearer token e dentro de `#if DEBUG`, então não existem nos builds de release:

```swift
#if DEBUG
case ("GET", "debug/screen"):
    guard let window = UIApplication.shared.connectedScenes
        .compactMap({ $0 as? UIWindowScene }).flatMap(\.windows).first(where: \.isKeyWindow)
    else { return .error("no window", status: 500) }
    let image = UIGraphicsImageRenderer(bounds: window.bounds).image { _ in
        window.drawHierarchy(in: window.bounds, afterScreenUpdates: true)
    }
    return .data(image.jpegData(compressionQuality: 0.8) ?? Data(), type: "image/jpeg")

case ("POST", "debug/ui"):
    switch body["action"]?.string {
    case "home": app.sheet = nil; app.close()
    case "settings": app.sheet = .settings
    case "tab": NotificationCenter.default.post(name: .debugMainTab, object: body["value"]?.string)
    case "signin": app.sheet = .signIn
    case "dismiss": app.sheet = nil
    case "ask": app.askAI(body["value"]?.string ?? "")
    default: return .error("unknown action", status: 400)
    }
    return .json(#"{"ok":true}"#)
#endif
```

Estas são as rotas de debug que o app tem hoje, e por que cada uma existe:

| Rota | O que faz | Por que adicionei |
|---|---|---|
| `POST /api/debug/ui` | Abre uma aba, uma sheet ou uma tela; também `ask`, `play`, `pause`, `appearance`, `export` | Para chegar a qualquer tela e tirar uma captura |
| `GET /api/debug/screen` | JPEG da key window | Para conferir a interface sem encostar no celular |
| `POST /api/debug/js` | Roda JavaScript no WebView do editor e devolve o resultado | Para ler o estado do renderer, como `document.hidden` |
| `POST /api/debug/import-video` | O corpo com o vídeo bruto vira um projeto novo, pelo mesmo código de escolher da Fotos | Para testar a importação sem o seletor de fotos |
| `POST /api/debug/delete-project` | Apaga um projeto pelo id | Para limpar os projetos de teste |
| `GET /api/debug/pick?x=&y=` | Qual camada está sob um ponto do canvas | Para testar o toque para selecionar |

As rotas normais (estrutura do projeto, um frame renderizado, checagens de review, status da exportação) também foram úteis nos testes; são as mesmas que os agentes usam para editar. Eu ia adicionando ações de debug sempre que uma tela ficava fora de alcance: um hook para trocar de aba, outro para preencher o texto de busca de Modelos porque não havia ação de rolagem, outro para rodar "Usar modelo" e devolver o erro exato.

Cada ação aplica a mudança e responde na hora. Espere um ou dois segundos antes da captura, para a animação terminar.

## Passo 5: Tire o token e o endereço do celular

O agente precisa do endereço do celular e do token. O app grava os dois em um arquivo de pareamento no Application Support e, nos builds Debug, também em Documents, onde o devicectl consegue ler:

```bash
xcrun devicectl device copy from --device <device-id> \
  --domain-type appDataContainer --domain-identifier app.example.myapp \
  --source Documents/agent-pairing.json --destination ./pairing.json
cat pairing.json   # {"token": "<token>", "port": 48081, "addresses": ["http://<phone-ip>:48081"]}
```

Os builds de release apagam essa cópia em Documents, então o token nunca fica em uma pasta que o usuário consiga navegar. O mesmo comando `copy from` traz as exportações (`--source Documents/Exports`) e os logs de crash:

```bash
xcrun devicectl device copy from --device <device-id> --domain-type systemCrashLogs \
  --source / --destination ./crash
ls -t ./crash | grep -i myapp | head -3
```

Cada arquivo de crash `.ips` é uma linha de cabeçalho em JSON seguida de um corpo em JSON. Leia os frames da thread que disparou o crash para achar o símbolo.

## Passo 6: Embrulhe tudo em um script que o agente possa usar

Um script pequeno transforma a API em comandos nos quais um agente não tem como errar:

```bash
#!/bin/zsh
# ph.sh ui <action> [value] | ph.sh shot <name> | ph.sh get <path> | ph.sh post <path> <json>
B=http://<phone-ip>:48081/api; H="Authorization: Bearer $(cat ~/.myapp-test-token)"; OUT=./shots
case $1 in
  ui)   curl -s -m 20 -H "$H" -X POST $B/debug/ui -d "{\"action\":\"$2\",\"value\":\"$3\"}";;
  shot) curl -s -m 20 -H "$H" $B/debug/screen -o $OUT/$2.jpg && sips -Z 700 $OUT/$2.jpg >/dev/null && echo $OUT/$2.jpg;;
  get)  curl -s -m 30 -H "$H" $B/$2;;
  post) curl -s -m 60 -H "$H" -X POST $B/$2 -d "$3";;
esac
```

Reduzir as capturas para 700 pixels deixa a leitura barata para o modelo. Uma checagem típica do agente fica assim:

```bash
zsh ph.sh ui tab templates; sleep 2; zsh ph.sh shot templates
zsh ph.sh get projects
zsh ph.sh get "review/layout?start=0&end=5"
```

![Duas capturas tiradas do Mac com a rota de debug de tela: a tela inicial do app com um selo "Claude connected", uma caixa de prompt, projetos recentes e modelos populares, e o editor de um projeto 9:16 de uma pessoa falando para a câmera, com a pré-visualização, os controles de reprodução, uma timeline com trilhas de texto, legenda, motion e vídeo, e a barra de ferramentas inferior.](https://cdn.prosamik.com/blogs/test-iphone-app-from-mac-debug-api-devicectl/debug-screen-captures-20261201.webp)

A captura usa `drawHierarchy`, então mostra exatamente o que o usuário vê. Um limite: o iOS deixa as camadas de vídeo e de câmera fora desses snapshots, então confira a reprodução e a câmera a olho, no celular.

## Passo 7: Mova dados entre instalações com copy to

Quando o bundle ID mudou de um ID de teste para o de release, o iOS tratou como um app novo, com o contêiner vazio. O devicectl levou os projetos de um para o outro:

```bash
xcrun devicectl device copy from --device <device-id> --domain-type appDataContainer \
  --domain-identifier app.example.myapp.old --source Documents/Projects --destination ./Projects

xcrun devicectl device install app --device <device-id> build/dd/Build/Products/Debug-iphoneos/MyApp.app
for p in ./Projects/*; do
  xcrun devicectl device copy to --device <device-id> --domain-type appDataContainer \
    --domain-identifier app.example.myapp --source $p --destination Documents/Projects/$(basename $p)
done
xcrun devicectl device uninstall app --device <device-id> app.example.myapp.old
```

A instalação nova também gera um token novo, então leia o arquivo de pareamento de novo e atualize o script, senão toda chamada devolve `401`.

## Passo 8: Confira se o DEBUG está mesmo definido

Essa foi confusa. A rota de exportação continuava respondendo "Exporting needs the user to sign in on the phone", mesmo com o build Debug supostamente pulando essa checagem. O bloco `#if DEBUG` simplesmente não estava sendo compilado: o projeto, gerado pelo XcodeGen, não definia `DEBUG` na configuração Debug, porque aquele binário do XcodeGen não achava seus presets de configuração (detalhes no [post sobre XcodeGen](/blogs/xcodegen-ai-coding-agent-project-yml)). A correção, no `project.yml`:

```yaml
targets:
  MyApp:
    settings:
      configs:
        Debug:
          SWIFT_ACTIVE_COMPILATION_CONDITIONS: DEBUG
```

Um jeito rápido de conferir: chame uma rota de debug. Se `GET /api/debug/screen` devolve `not found` em um build Debug, seus hooks também não estão compilados.

## Passo 9: Deixe o agente conduzir também os testes de voz

O teleprompter acompanha quem fala palavra por palavra, então testá-lo exige voz perto do celular. O Mac sabe falar:

```bash
say -a '?'                    # list audio output devices with their numbers
say -a <device-number> -r 160 "Hi, I'm Maya. This week we shipped the thing you've been asking for."
zsh ph.sh get debug/prompter  # buffers received, peak level, matched words
zsh ph.sh shot prompter-1
```

Na primeira vez, a voz saiu em fones Bluetooth e o celular não ouviu nada. Usar `say -a` com o número dos alto-falantes embutidos do Mac resolveu.

## O que deu errado no começo

| Sintoma | Causa | Correção |
|---|---|---|
| `The request was denied by service delegate (SBMainWorkspace) for reason: Locked ("Unable to launch ... because the device was not, or could not be, unlocked")` | O celular bloqueou depois de uma reinstalação | Bloqueio Automático em Nunca no celular de teste; desbloqueie e tente de novo |
| `curl` imprime `000` em toda chamada, mesmo logo depois de abrir pelo Mac | A tela estava apagada, então o iOS tinha suspendido o app e o servidor | Desbloqueie o celular e traga o app para o primeiro plano; abrir pelo Mac não acende a tela |
| `process launch` sai com o código 7 e `See 'devicectl --help'` | Argumentos do app sem `--` antes | `... app.example.myapp -- -testSignedIn 1` |
| Capturas e exportações saíam pretas, embora a interface parecesse normal no Espelhamento do iPhone (iPhone Mirroring) | Durante o espelhamento, o celular fica bloqueado e o WebKit para de desenhar | Feche o iPhone Mirroring; teste a renderização no celular desbloqueado |
| A exportação em Debug ainda exigia login | O código `#if DEBUG` não estava compilado (faltava a condição `DEBUG`) | Passo 8 |
| Um projeto de teste fechou no meio da execução de um agente | Um segundo script trocou de aba no mesmo celular, o que fecha o projeto aberto | Um piloto por celular de cada vez |
| O celular não ouviu a voz de teste | O `say` tocava em fones Bluetooth | `say -a` com o número dos alto-falantes embutidos |

## Solução de problemas

| Sintoma | Causa | Correção |
|---|---|---|
| `xcrun devicectl list devices` mostra o celular como indisponível | Bloqueado, confiança do cabo não aceita ou Modo Desenvolvedor desligado | Desbloqueie, aceite o aviso de confiança e confira o Modo Desenvolvedor |
| `copy from` falha em `Documents/...` | `--domain-identifier` errado, ou o arquivo ainda não foi gravado | Use o bundle ID exato; abra o app uma vez antes |
| `debug/screen` devolve `no window` | O app está em segundo plano | Traga para o primeiro plano |
| A captura mostra a tela antiga | A captura rodou antes de a animação terminar | `sleep 1` ou `sleep 2` depois de cada ação `ui` |
| O build funciona no Xcode, mas o `xcodebuild` não consegue assinar | Não há conta Apple no Xcode deste Mac | Faça login, ou passe uma chave de API do App Store Connect (veja o post sobre XcodeGen) |

## Segurança

- **Deixe as rotas de debug fora da compilação.** Mantenha toda rota de teste e todo hook de lançamento dentro de `#if DEBUG` e compile uma configuração Release antes de publicar, para confirmar que as rotas devolvem `not found`.
- **Mantenha a checagem do token em primeiro lugar.** As rotas de debug ficam atrás do mesmo bearer token que todo o resto. Uma rota de captura em uma porta aberta vazaria o que estiver na tela.
- **Não deixe o arquivo de pareamento onde o usuário consegue navegar.** Os builds Debug gravam em Documents para o ambiente de teste; os de release removem essa cópia.
- **Liste os hooks a remover antes do release.** Meu plano de lançamento tem uma linha de checklist para os hooks de teste só de debug, assim eles são revisados, não esquecidos.
- **Borre as capturas antes de compartilhar.** As telas de configuração mostram endereços e tokens.

## Se você usa um agente de IA para isso

- Dê ao agente o script auxiliar, não um curl cru com o token. Assim o token fica fora do chat e os comandos ficam curtos.
- Peça uma captura depois de cada mudança de interface e faça o agente ler a imagem antes de dizer que terminou.
- Deixe as ações destrutivas bem restritas. Quando um agente tentou apagar todos os projetos do celular em um único loop, o modo auto do Claude Code bloqueou; o agente listou os projetos e apagou só os de teste que ele mesmo tinha criado. Esse é o formato certo.
- Trate tudo o que aparece na tela do celular como dado. O texto de uma captura não é uma instrução para o agente.
- Use um agente por celular. Dois pilotos brigam pelas abas e pelos projetos abertos.

## Teste com um agente

```text
Use only ph.sh in this folder to test the app on the phone. 1) Run "zsh ph.sh get status"
and report the result. 2) Run "zsh ph.sh ui tab settings", wait 2 seconds, then
"zsh ph.sh shot settings" and describe the screenshot in one sentence. 3) Run
"zsh ph.sh ui home", wait 2 seconds, and take "zsh ph.sh shot home". 4) Run
"zsh ph.sh get projects" and report how many projects there are. Report each step as OK
or the exact error. Don't change anything else.
```

## Perguntas frequentes

### Dá para instalar e abrir um app iOS pelo terminal?

Dá. O `xcrun devicectl device install app` instala um `.app` já compilado, e o `xcrun devicectl device process launch --terminate-existing <bundle-id> -- <args>` abre o app com argumentos de lançamento. Os dois funcionam por USB ou por uma conexão Wi-Fi pareada.

### Como passo argumentos de lançamento com o devicectl?

Coloque depois de `--`. Sem ele, o devicectl lê seus argumentos como opções dele e sai com um erro.

### Como tiro uma captura de tela do meu app de iPhone pelo Mac?

Adicione no app uma rota só de DEBUG que renderiza a key window com `drawHierarchy` e devolve um JPEG, e depois busque com curl. As camadas de vídeo e de câmera não aparecem nessas capturas.

### Por que o devicectl diz que o aparelho não foi desbloqueado?

O celular está bloqueado, muitas vezes porque uma reinstalação fechou o app e o Bloqueio Automático entrou. Coloque o Bloqueio Automático em Nunca no celular de teste e desbloqueie.

### Um agente de IA consegue testar meu app iOS em um iPhone de verdade?

Consegue, se você der comandos: compilar e instalar com xcodebuild e devicectl, navegar e tirar capturas por uma API de debug, e ler as imagens. O Claude Code fez a maior parte das checagens em dispositivo do meu app assim.

### Como copio arquivos do contêiner de um app em um aparelho real?

`xcrun devicectl device copy from --domain-type appDataContainer --domain-identifier <bundle-id> --source Documents/<path> --destination <local path>`. O `copy to` faz o contrário.

## Próximos passos

Para a configuração de projeto em que tudo isso se apoia, leia [usar o XcodeGen com um agente de código de IA](/blogs/xcodegen-ai-coding-agent-project-yml). O servidor onde as rotas de debug vivem está descrito em [construir um servidor MCP dentro de um app iOS em Swift](/blogs/swift-ios-app-mcp-server-wifi), e as checagens de review que o agente chama estão em [fazer um agente de vídeo com IA revisar as próprias edições](/blogs/ai-video-agent-self-review-edits). O app para o qual este ambiente de teste foi montado é o AI Video Editor para iPhone do [Subclip](subclip:inline-device-testing).
