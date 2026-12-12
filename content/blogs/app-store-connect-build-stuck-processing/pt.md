---
title: Como resolver um build do TestFlight travado em Processing no App Store Connect (o que fazer, em ordem)
seoTitle: Como resolver build do TestFlight travado em Processing
description: Build travado em Processing há dias? Revise seu app, espere 24 horas, fale com a Apple e faça bisect. O meu era uma pasta chamada payload dentro do app.
category: Apple App Store
publishedAt: 2026-12-11T23:30:00+05:30
updatedAt: 2026-12-12T22:30:00+05:30
order: 151
readTime: 16 min
primaryKeyword: build testflight travado em processing
keywords: [app store connect build travado em processing, testflight travado em processing, testflight preso em processing, testflight processing demorando, quanto tempo demora o processing do testflight, build não aparece no app store connect, build não aparece no testflight, app store connect processing há dias, buildUploads PROCESSING, upload succeeded mas build não aparece, xcode upload concluído sem build, altool build status, processing do app store connect não termina, ipa pasta payload, bisect build ios, STATE_ERROR.INVALID_STATE build upload]
related: [launch-ios-app-app-store-connect-api-agent, how-to-use-testflight-for-ios-app-testing, xcodegen-ai-coding-agent-project-yml, offline-web-renderer-ios-app-wkwebview, publish-ios-app-app-store-step-by-step]
subclipBlurb: Os dois apps desta história são os apps de iPhone da Subclip, e a pasta que travou o processing guardava os presets de legenda e as fontes do renderizador offline da Subclip.
rankizzBlurb: O Rankizz acompanha se seus guias de solução de problemas de iOS aparecem no Google e são citados pelas buscas com IA, para quem tem o mesmo build travado achar você.
---

Durante dez dias, todo build do TestFlight que eu enviava ficava em "Processing" no App Store Connect e nunca saía de lá. Dois apps, uma conta, dezenas de uploads. O upload sempre dizia que tinha dado certo. Nenhum erro, nenhum aviso, nenhum e-mail. Nem o suporte da Apple, nem os Developer Forums, nem o Feedback Assistant souberam me dizer o porquê.

A causa era uma pasta dentro do meu app chamada `payload`. Renomear para `bundle-data` resolveu nos dois apps.

**Atualização de 12 de dezembro: a Apple confirmou.** A equipe da App Store da Apple respondeu que o processing falha com um erro interno quando o bundle do app tem uma pasta chamada `payload`, com qualquer combinação de maiúsculas e minúsculas, ao lado do executável, porque o processing deles confunde essa pasta com a estrutura do próprio arquivo `.ipa`. A solução deles é a mesma que eu encontrei: renomear a pasta (sugeriram algo como `web-assets`), atualizar tudo no app que usa o nome antigo e enviar um build novo. Detalhes em [A resposta da Apple](#a-resposta-da-apple).

Este post tem duas partes. Primeiro, a ordem que eu seguiria da próxima vez que um build travar em Processing, para você não perder dez dias como eu perdi. Depois, a história da depuração: como um app mínimo e um bisect acharam um problema de uma palavra que ninguém mais conseguia ver. IDs e chaves são placeholders.

![O que fazer quando um build do TestFlight trava em Processing, em ordem: revisar seu app, esperar 24 horas, falar com o Apple Developer Support, postar nos Developer Forums, abrir um Feedback Assistant e então fazer bisect com um app mínimo](https://cdn.prosamik.com/blogs/app-store-connect-build-stuck-processing/todo-order-20261211b.webp)

## Resposta rápida

1. **Considere que pode ser o seu app.** Veja o que mudou desde o último build que foi processado: recursos novos, pacotes novos, scripts de assinatura novos. Se o problema vem do seu bundle, a Apple não tem como te avisar, e achar é com você.
2. **Espere 24 horas.** O processing costuma levar minutos, às vezes horas. A página [Upload builds](https://developer.apple.com/help/app-store-connect/manage-builds/upload-builds) da Apple diz que o build precisa ser processado antes de aparecer no App Store Connect e que você recebe um e-mail quando termina. Um dia inteiro sem e-mail quer dizer que algo está errado.
3. **Fale com o Apple Developer Support** na [página Contact Us](https://developer.apple.com/contact/), em Distribution e depois TestFlight. Tem um modelo mais abaixo.
4. **Poste nos Apple Developer Forums**, para que outras pessoas com o mesmo problema achem.
5. **Abra um report no Feedback Assistant** para o App Store Connect.
6. **Faça o bisect você mesmo.** Envie um app mínimo de uma tela com o mesmo bundle ID e a mesma assinatura. Se ele processar, coloque metade do seu app de volta, envie e repita até um build travar.

O meu: uma folder reference chamada `payload` na raiz do `.app`. Todo `.ipa` já tem uma pasta `Payload/` no nível de cima, que guarda o app. A Apple já confirmou que uma pasta chamada `payload` (com qualquer combinação de maiúsculas e minúsculas) ao lado do executável do app faz o processing falhar. Renomeie e atualize as referências.

## Em que eu rodei isso

| Item | Valor |
|---|---|
| Apps | Dois apps iOS na mesma conta: Viral Captions by Subclip e o editor de vídeo com IA que hoje se chama Studio App |
| Xcode | 27.2, builds pelo terminal com `xcodebuild` |
| Projeto | Gerado com XcodeGen a partir de um `project.yml` |
| Ferramentas de upload | Xcode Organizer, `xcodebuild -exportArchive`, Transporter e `altool` (todas se comportaram igual) |
| Verificações | App Store Connect API com uma API key (`.p8`) |
| Placeholders | `<app-id>`, `<key-id>`, `<issuer-id>`, `<delivery-uuid>`, `<upload-id>`, `app.example.myapp` |

## O que aconteceu, dia a dia

Por volta de 30 de novembro e 1º de dezembro de 2026, eu refiz os dois apps em cima de um renderizador web offline compartilhado (a montagem está em [como criar um renderizador web offline para um app iOS com WKWebView](/blogs/offline-web-renderer-ios-app-wkwebview)). Isso adicionou duas folder references, copiadas para dentro do `.app` como recursos:

- `web`: o renderizador compilado, uns 47 MB e cerca de 2.000 arquivos JS.
- `payload`: uns 1,6 MB, 35 arquivos. Um projeto em branco, presets de legenda, GSAP, um runtime do HyperFrames, uma folha de estilos de fontes e os arquivos de fonte.

O código Swift achava a pasta assim:

```swift
let root = Bundle.main.url(forResource: "payload", withExtension: nil)
```

A partir de 1º de dezembro, todo upload dos dois apps ficou em Processing. Para sempre.

| Data | O que eu fiz | Resultado |
|---|---|---|
| De 1º de dez. em diante | Enviei builds novos dos dois apps, com versões e números de build novos | "UPLOAD SUCCEEDED", validação do `altool` passou, build travado em Processing |
| 2, 4 e 6 de dez. | Três rodadas de e-mail com o Apple Developer Support num caso de Distribution / TestFlight | Nada resolvido |
| 6 de dez. | Post no fórum: "Builds stuck in Processing since Dec 1, 2026 on all apps (Xcode, Transporter and altool)" | 25 visualizações, 0 respostas |
| 7 de dez. | Feedback Assistant: "All App Store Connect builds stuck in Processing for 6 days" | Fechado: "Unable to diagnose with current information" |
| 10 de dez. | Bundle ID novo e um registro de app novinho no App Store Connect | Continuou travado |
| 11 de dez. | Bisect com um app mínimo | Achei numa noite |

Alguns detalhes me fizeram achar que o problema era da Apple, não meu:

- A App Store Connect API mostrava o upload em `buildUploads` com estado `PROCESSING`, e o build nunca aparecia em `/v1/builds`.
- Apagar um upload travado retornava `409 STATE_ERROR.INVALID_STATE`.
- O mesmo app Viral Captions tinha processado builds normalmente em julho de 2026.
- Todas as ferramentas de upload se comportavam igual, então não era o Xcode.

Tudo isso é verdade, e nada disso queria dizer "não é o seu app". Os builds de julho não tinham as pastas novas. Era essa a pista que eu devia ter seguido no primeiro dia.

## Passo 0: considere que pode ser o seu app

Foi esse o passo que eu pulei. Vi "travado em todos os apps, em todas as ferramentas" e concluí que o App Store Connect estava quebrado. Não estava. Os dois apps tinham recebido a mesma mudança no mesmo dia, então claro que os dois quebraram.

Antes de escrever para alguém, responda:

- Quando subiu o último build que foi processado? O que mudou no projeto desde então?
- Você adicionou recursos, folder references, um bundle, um framework, um Swift package ou uma app extension?
- Mudou a assinatura, um script de build phase ou as opções de exportação?
- Todos os seus apps falham, ou só os que têm a mudança em comum? Um app saudável na mesma conta descarta problemas no nível da conta.

Se os builds travados têm uma mudança em comum, guarde isso na cabeça durante os próximos passos. Talvez você acabe no Passo 5 de qualquer jeito, mas vai saber onde procurar.

## Passo 1: espere 24 horas

O processing normalmente leva minutos. No dia em que resolvi isso, builds pequenos levaram entre 3 e 15 minutos. A Apple tem dias lentos, então dê um dia inteiro antes de reportar. A página [Upload builds](https://developer.apple.com/help/app-store-connect/manage-builds/upload-builds) da Apple não promete prazo: diz que o build precisa ser processado antes de aparecer no App Store Connect e que você recebe um e-mail quando o processing termina. Se passou um dia sem e-mail e sem build, pare de esperar.

Enquanto espera, confira se o upload chegou mesmo. Versões recentes do `altool` mostram um delivery UUID depois do upload e conseguem consultar o status dele:

```bash
xcrun altool --upload-app -f App.ipa -t ios --apple-id <app-id> \
  --api-key <key-id> --api-issuer <issuer-id>

xcrun altool --build-status --delivery-id <delivery-uuid> \
  --api-key <key-id> --api-issuer <issuer-id>
```

Aqui, `--apple-id` é o Apple ID numérico do app no App Store Connect, não o seu login. A API key fica em `~/.appstoreconnect/private_keys/AuthKey_<key-id>.p8`, onde o `altool` encontra.

## Passo 2: fale com o Apple Developer Support

Entre na [página Contact Us](https://developer.apple.com/contact/) da Apple (você faz login com o Apple ID de desenvolvedor), escolha **Distribution**, depois **TestFlight**, e selecione e-mail. Mande tudo logo de cara, para a primeira resposta já ser útil. O suporte da Apple responde em inglês, então deixei o modelo em inglês. É bem parecido com o que eu mandei, com placeholders:

```text
Subject: Builds stuck in Processing since <date> (<app name>, Apple ID <app-id>)

Hello,

Since <date>, every build I upload for <app name> (Apple ID <app-id>, bundle ID
<bundle-id>) stays in Processing in App Store Connect. The oldest has been there
<n> days.

- Upload succeeds every time ("UPLOAD SUCCEEDED"), with Xcode, Transporter and altool.
- No error, no warning and no email from App Store Connect.
- The App Store Connect API shows the buildUploads in state PROCESSING. The build
  never appears under /v1/builds.
- Deleting a stuck upload returns 409 STATE_ERROR.INVALID_STATE.
- Last build that processed normally: <version> (<build>) on <date>.
- What changed since then: <your list>.

Stuck uploads (version, build number, upload time, delivery UUID):
- <version> (<build>), <time>, <delivery-uuid>
- <version> (<build>), <time>, <delivery-uuid>

Could you check why processing doesn't finish, and whether anything in the
binary is blocking it?

Thanks,
<name>
<team ID>
```

![Caso no Apple Developer Support sobre um build do TestFlight travado em Processing, com três e-mails do suporte em 2, 4 e 6 de dezembro de 2026 e nenhuma solução](https://cdn.prosamik.com/blogs/app-store-connect-build-stuck-processing/support-case-20261211.webp)

Três rodadas de e-mail, nada resolvido. Não culpo muito: vendo de fora, meu upload parecia normal.

## Passo 3: poste nos Developer Forums

Poste em [App Store Distribution & Marketing, App Store Connect](https://developer.apple.com/forums/topics/app-store-distribution-and-marketing/app-store-distribution-and-marketing-app-store-connect) nos [Apple Developer Forums](https://developer.apple.com/forums/). Conte o que acontece, o que você já tentou e o que a API mostra. O fórum é público, então deixe de fora IDs de app que você não quer ver indexados.

![Post nos Apple Developer Forums sobre builds do App Store Connect travados em Processing desde 1º de dezembro de 2026, com 25 visualizações e nenhuma resposta](https://cdn.prosamik.com/blogs/app-store-connect-build-stuck-processing/forum-post-20261211.webp)

25 visualizações, 0 respostas. Mesmo assim vale a pena: se este post já existisse na época, a próxima pessoa teria achado.

## Passo 4: abra um report no Feedback Assistant

Abra o [Feedback Assistant](https://feedbackassistant.apple.com/) (a Apple explica na [página de bug reporting](https://developer.apple.com/bug-reporting/)), escolha **App Store Connect** e **Incorrect/Unexpected Behavior**. Coloque o nome do app, o Apple ID, os números dos builds travados e os delivery UUIDs.

![Report no Feedback Assistant sobre builds do App Store Connect travados em Processing, fechado pela Apple como "Unable to diagnose with current information"](https://cdn.prosamik.com/blogs/app-store-connect-build-stuck-processing/feedback-report-20261211.webp)

"Recent Similar Reports: None" era a resposta honesta. Ninguém mais tinha o meu bug, porque o meu bug estava no meu app.

## O desvio: um bundle ID novo

No décimo dia, criei um bundle ID novinho e um registro de app novinho no App Store Connect, e enviei o mesmo app para lá. Travado.

Esse teste só diz uma coisa: o problema não está preso ao registro antigo do app. Se o problema está dentro do seu binário, um bundle ID novo só leva o mesmo binário para outro lugar. Pule esse, a não ser que você tenha motivo para desconfiar do próprio registro.

## Passo 5: depure você mesmo

Foi isso que achou o problema, em 11 de dezembro. Esta é a ordem que eu repetiria.

### Confira se o upload chegou mesmo

Primeiro, descarte o upload. A App Store Connect API lista os arquivos de cada upload:

```text
GET /v1/apps/{app-id}/buildUploads                 # state: PROCESSING or COMPLETE
GET /v1/buildUploads/{upload-id}/buildUploadFiles  # assetDeliveryState per file
GET /v1/builds?filter[app]={app-id}                # the build only appears after processing
```

Todos os arquivos dos meus uploads travados (o `.ipa`, um zip `DTAppAnalyzerExtractorOutput` e um XML de descrição de assets) mostravam `assetDeliveryState` `COMPLETE`, o mesmo conjunto de arquivos de um app saudável. Ou seja, os arquivos chegaram na Apple. O travamento era depois, dentro do processing.

Um script Python pequeno faz essa consulta por você. Ele precisa de `pip install pyjwt cryptography`:

```python
import time, jwt, requests

KEY_ID, ISSUER, APP_ID = "<key-id>", "<issuer-id>", "<app-id>"
KEY = open("<path-to>/AuthKey_<key-id>.p8").read()

def token():
    now = int(time.time())
    return jwt.encode({"iss": ISSUER, "iat": now, "exp": now + 1200, "aud": "appstoreconnect-v1"},
                      KEY, algorithm="ES256", headers={"kid": KEY_ID})

def get(path):
    r = requests.get("https://api.appstoreconnect.apple.com" + path,
                     headers={"Authorization": f"Bearer {token()}"})
    r.raise_for_status()
    return r.json()

while True:
    for u in get(f"/v1/apps/{APP_ID}/buildUploads?limit=5")["data"]:
        a = u["attributes"]
        print(a.get("cfBundleShortVersionString"), a.get("cfBundleVersion"), a.get("state"))
    time.sleep(60)
```

Um build que termina passa para `COMPLETE` e aparece em `/v1/builds` com `processingState` `VALID`. Mais sobre a API, chaves e tokens em [automatizar o App Store Connect com a API](/blogs/launch-ios-app-app-store-connect-api-agent).

### Use um app saudável como controle

Outros apps da mesma conta, sem Swift packages e sem essas pastas, foram processados em uns 4 minutos naquele mesmo dia. Isso descarta de uma vez a conta, os contratos, os certificados e uma queda da Apple. Se você só tem um app, o app mínimo mais abaixo faz o mesmo papel.

### Coisas que eu corrigi e não eram a causa

**Assinatura dos bundles dos Swift packages.** Descobri que os resource bundles de quatro Swift packages (RevenueCat, PostHog, ZIPFoundation e PLCrashReporter) estavam assinados com o certificado **Apple Development** dentro do build da App Store. Um script pós-build assinava esses bundles no archive com a identidade de desenvolvimento, e a etapa de exportação nunca assinava de novo. Mudei o Release para assinar com Apple Distribution desde o início:

```yaml
    settings:
      configs:
        Release:
          CODE_SIGN_STYLE: Manual
          CODE_SIGN_IDENTITY: Apple Distribution
          PROVISIONING_PROFILE_SPECIFIER: <profile-name>
```

Valeu a pena corrigir. Os builds continuaram travados. Tirar o script de vez fez o upload falhar na hora com `ITMS-90035`, "Code object is not signed at all", então esses bundles precisam mesmo de assinatura; só precisam da identidade certa.

**Tirar coisas uma por uma.** Tirei o PostHog: continuou travado. Tirei a pasta `web`: continuou travado. Tirei quatro fontes comerciais da `payload`: continuou travado. Chutar uma peça por vez é lento quando cada teste custa um upload e uma espera. Hora de usar um método de verdade.

### Bisect com um app mínimo

O método: crie um app SwiftUI minúsculo de uma tela com **o mesmo bundle ID e a mesma assinatura**. Envie. Se ele processar, a conta e o registro do app estão bem. Aí coloque metade do seu app de volta, envie e veja qual metade trava. Continue dividindo.

Com o XcodeGen, o app mínimo cabe em poucas linhas. Troque as pastas em `sources` e gere o projeto de novo:

```yaml
name: MinimalProbe
options:
  bundleIdPrefix: app.example
  deploymentTarget:
    iOS: "18.0"
targets:
  MinimalProbe:
    type: application
    platform: iOS
    sources:
      - path: Sources                 # one ContentView with a Text
      - path: Resources/payload       # the folder under test
        type: folder
        buildPhase: resources
    info:
      path: Info.plist
      properties:
        CFBundleDisplayName: Probe
        UILaunchScreen: {}
        ITSAppUsesNonExemptEncryption: false
    settings:
      base:
        PRODUCT_BUNDLE_IDENTIFIER: app.example.myapp   # the real app's bundle ID
        DEVELOPMENT_TEAM: <team-id>
        CURRENT_PROJECT_VERSION: "1000"                 # a new, higher build number each upload
        MARKETING_VERSION: "1.0"
```

Se você nunca usou o XcodeGen, [como usar o XcodeGen com um agente de IA](/blogs/xcodegen-ai-coding-agent-project-yml) cobre o `project.yml`, folder references e assinatura pelo terminal.

Estes foram todos os builds de teste daquela noite:

| Build de teste | Resultado |
|---|---|
| App mínimo, uma tela | Processado (uns 15 min naquela noite; os tempos variaram de 3 a 15 min no dia) |
| Mínimo, sem Sign in with Apple | Processado |
| Mínimo + todos os Swift packages + o script de assinatura | Processado (uns 7 min) |
| Mínimo + chaves do Info.plist, privacy manifest, asset catalog | Processado (uns 11 min) |
| Mínimo + todos os recursos reais (web, payload, plist, assets) | **Travado** |
| Mínimo + só a pasta `web` | Processado |
| Mínimo + só a pasta `payload` | **Travado** |
| Mínimo + só as fontes da payload | **Travado** |
| Mínimo + payload sem as fontes | **Travado** |
| Mínimo + todo o conteúdo da payload, pasta renomeada para `bundle-data` | Processado em uns 4 min |
| Mínimo + uma pasta chamada `payload` com um arquivo de texto | **Travado** |

Também enviei um build mínimo no app Viral Captions. Ele foi processado em uns 3 minutos, então aquele registro de app também estava saudável.

![Árvore de bisect dos builds de teste do TestFlight: pacotes, Info.plist e a pasta web foram processados, enquanto todo build com uma pasta chamada payload ficou travado em Processing](https://cdn.prosamik.com/blogs/app-store-connect-build-stuck-processing/bisect-tree-20261211.webp)

As duas divisões da "payload" são a parte interessante. Só as fontes travaram, e tudo menos as fontes também travou. Quando as duas metades de alguma coisa falham, o problema costuma estar no que elas têm em comum, não no que tem dentro delas. Aqui, elas tinham em comum o nome da pasta. Os dois últimos testes confirmam pelos dois lados: os mesmos 35 arquivos com outro nome foram processados, e um único arquivo de texto com o nome `payload` travou.

## Por que uma pasta chamada payload

Um `.ipa` é um zip. Dentro dele tem uma pasta de nível superior chamada `Payload/` que guarda o seu `.app`. Minha folder reference colocava uma segunda pasta com o mesmo nome (em minúsculas) bem dentro do app:

```text
App.ipa
  Payload/
    App.app/
      payload/        <- mine
      web/
      ...
```

![Um .ipa contém Payload/App.app, então uma pasta chamada payload dentro do app trava em Processing, enquanto os mesmos arquivos renomeados para bundle-data são processados em minutos](https://cdn.prosamik.com/blogs/app-store-connect-build-stuck-processing/ipa-payload-clash-20261211.webp)

No começo isso era só uma dedução minha a partir do bisect. Agora a Apple confirmou.

### A resposta da Apple

Alguns dias depois da correção, a equipe da App Store da Apple me mandou um email sobre os builds travados. A parte técnica, como veio:

> Each app bundle contains a folder of web assets named "payload" next to the executable. Our processing fails on a folder with that name in any capitalization, because it mistakes the folder for an archive layout.
>
> Please rename the folder in both apps, e.g. to web-assets. You also need to update anything in the app that refers to the old name. You can then upload new builds.

O que isso significa na prática:

- **O problema é o nome, não o conteúdo.** Bate com o bisect: um único arquivo de texto numa pasta chamada `payload` travou, e os 35 arquivos com outro nome foram processados.
- **Maiúsculas e minúsculas não fazem diferença.** `payload`, `Payload` e `PAYLOAD` ao lado do seu executável causam o problema, então não adianta só mudar entre maiúsculas e minúsculas.
- **Falha dentro do pipeline da Apple.** O build fica em Processing; as ferramentas de upload dizem que deu certo e você não recebe nenhum email de erro. Por isso nada do meu lado mostrava problema.
- **Renomear é a correção inteira.** Escolha qualquer outro nome e atualize o código que procura a pasta pelo nome.

## A correção

Renomeie a pasta e atualize as buscas no código. No `project.yml`:

```yaml
    sources:
      - path: Resources/bundle-data     # was Resources/payload
        type: folder
        buildPhase: resources
```

No Swift:

```swift
let root = Bundle.main.url(forResource: "bundle-data", withExtension: nil)
let presets = Bundle.main.url(forResource: "bundle-data/caption-presets", withExtension: "json")
```

Depois, `xcodegen generate`, archive, export e upload como sempre. Refiz os dois apps reais com o nome novo e enviei. O editor de vídeo, o app completo com todos os pacotes, o renderizador web e todas as fontes, foi do upload a um build válido no TestFlight em uns 2 minutos, depois de dez dias de nada.

Para checar um build antes de enviar, liste o que está na raiz do seu app:

```bash
unzip -l App.ipa | awk '{print $4}' | grep -E '^Payload/[^/]+\.app/[^/]+/?$' | sort -u
```

Se aparecer `Payload/App.app/payload/` (ou qualquer nome que pareça uma pasta de empacotamento), renomeie.

## Outras coisas que podem travar o processing

A minha causa foi incomum. Estas são relatadas com mais frequência, então confira também. Trate como coisas para olhar, não como garantia:

- **Contratos pendentes.** Abra Business no App Store Connect e aceite qualquer contrato novo de Paid Apps ou do programa. Quem tem que fazer isso é o Account Holder.
- **Número de build repetido ou menor** que um já enviado para a mesma versão.
- **Export compliance faltando.** Defina `ITSAppUsesNonExemptEncryption` no Info.plist, ou o build fica esperando uma resposta no App Store Connect (esse aparece como "Missing Compliance", não como Processing).
- **Identidade de assinatura errada** em código aninhado: frameworks, extensions ou bundles de pacotes assinados para desenvolvimento.
- **Coisas estranhas no bundle:** symlinks, uma quantidade enorme de arquivos, nomes de arquivo com caracteres incomuns ou nomes de pasta que batem com nomes de empacotamento, como o meu.
- **App extensions ou apps de Watch** cujos bundle IDs ou versões não batem com o app principal.
- **Uma queda da Apple.** Confira a página System Status da Apple para App Store Connect e TestFlight.
- **Nada de errado.** Dias cheios acontecem. É para isso que serve a espera de 24 horas.

## Lição bônus: o TestFlight substitui a sua instalação de desenvolvimento

Uma surpresa do bisect: alguns builds de teste foram instalados pelo TestFlight no meu celular e substituíram o build de desenvolvimento que eu tinha instalado pelo Xcode. Um build do TestFlight com número de build maior ganha da sua instalação local com o mesmo bundle ID. Se você roda builds de teste com o bundle ID real, dê aos seus builds locais um número de build pelo menos igual ao do último build de teste, ou desligue as atualizações automáticas no TestFlight para esse app. Como configurar testadores está em [como usar o TestFlight para testar apps iOS](/blogs/how-to-use-testflight-for-ios-app-testing).

## O que deu errado no começo

| O que eu fiz | Por que não ajudou |
|---|---|
| Achei que o App Store Connect estava quebrado porque dois apps falharam | Os dois apps tinham a mesma pasta nova |
| Fiquei esperando o suporte, o fórum e o Feedback Assistant | Vendo de fora, o upload parecia normal; ninguém mais tinha o bug |
| Criei um bundle ID e um registro de app novos | O problema estava dentro do binário, que foi junto |
| Tirei partes uma de cada vez (PostHog, pasta web, fontes) | Lento, e o nome continuava o mesmo em toda tentativa |
| Tirei o script de assinatura dos pacotes | O upload falhou com `ITMS-90035`, esses bundles precisam ser assinados |

## Solução de problemas

| Sintoma | Causa provável | O que fazer |
|---|---|---|
| "UPLOAD SUCCEEDED", mas nenhum build no TestFlight depois de horas | Ainda processando, ou travado | Confira o estado em `buildUploads` e espere um dia inteiro |
| `buildUploads` fica em `PROCESSING`, arquivos em `COMPLETE` | Entregue, mas o processing trava | Bisect com um app mínimo no mesmo bundle ID |
| Apagar retorna `409 STATE_ERROR.INVALID_STATE` | Não dá para cancelar um upload no meio do processing | Deixe lá e envie um número de build novo |
| Todos os apps da conta estão travados | Contratos, queda ou uma mudança que todos os apps compartilham | Confira Business, System Status e depois o que mudou |
| Só os apps com uma mudança recente estão travados | Algo no binário | Faça bisect dessa mudança |
| `ITMS-90035` "Code object is not signed at all" | Bundles aninhados sem assinatura | Assine, com Apple Distribution nos builds da App Store |
| Um bundle ID novo também trava | O problema viaja junto com o binário | Pare de trocar registros e comece o bisect |
| Um build do TestFlight substituiu sua instalação de desenvolvimento | Número de build maior vindo do TestFlight | Aumente o número de build local |

## Segurança

- **Mantenha a chave `.p8` fora do repositório e fora do chat.** Aponte os scripts para o caminho; coloque `*.p8` no `.gitignore`.
- **Borre os IDs antes de postar.** IDs de caso, números de Feedback e IDs de app não precisam ser públicos. Borrei os meus nos prints acima.
- **Builds de teste são builds de verdade.** Um app mínimo enviado com o seu bundle ID real pode ser adicionado ao TestFlight. Não adicione testadores nele e não mande para revisão.
- **Não publique identidades de debug.** Confira qual certificado assinou cada bundle aninhado no seu build da App Store: `codesign -dvv` em cada `.bundle` e `.framework`.

## Se você usa um agente de IA nisso

O bisect é um ótimo trabalho para um agente, porque é chato e exato:

- Passe para ele o `project.yml` mínimo, a lista do que colocar de volta e uma regra: uma mudança por upload, um número de build novo a cada vez.
- Deixe ele enviar com o `altool` e as flags da API key, e depois consultar o `buildUploads` com o script acima.
- Peça para ele manter a tabela de resultados atualizada depois de cada build, no mesmo formato da minha.
- Diga para ele parar e avisar assim que as duas metades falharem, porque isso significa olhar o que elas têm em comum.
- Deixe o caminho da chave numa variável de ambiente, para ele nunca imprimir a chave.

## Teste com um agente

```text
My App Store Connect builds are stuck in Processing. In this repo:
1) List what changed in the Xcode project, resources and signing since the git
   tag <last-good-tag>. 2) Archive and export the app, then list the top level of
   the .app inside the .ipa with unzip -l, and flag any folder whose name matches
   an .ipa packaging folder (Payload, payload, Symbols, SwiftSupport).
3) Run codesign -dvv on every .bundle and .framework inside the .app and report
   which certificate signed each one. 4) Don't upload anything. Report each step
   as OK or the exact problem.
```

## Perguntas frequentes

### Quanto tempo o processing do App Store Connect deve levar?

Normalmente, minutos. Meus builds de teste pequenos levaram de 3 a 15 minutos no mesmo dia. A Apple não publica um limite; a página [Upload builds](https://developer.apple.com/help/app-store-connect/manage-builds/upload-builds) só diz que você recebe um e-mail quando o processing termina. Depois de um dia inteiro sem e-mail, considere travado.

### Por que o upload diz que deu certo, mas o build nunca aparece no TestFlight?

Upload e processing são etapas separadas. "Upload succeeded" só quer dizer que a Apple recebeu os arquivos. Confira `GET /v1/apps/{id}/buildUploads`: se o estado continua `PROCESSING`, os arquivos chegaram e o processing não terminou. O build só aparece em `/v1/builds` depois do processing.

### Dá para cancelar ou apagar um build travado em Processing?

Não que eu tenha achado. Apagar um upload travado pela API retornou `409 STATE_ERROR.INVALID_STATE`. Em vez disso, envie um build novo com número de build maior.

### Um bundle ID novo resolve um build travado em Processing?

Só se o problema for o registro do app. Se o problema está dentro do seu binário, o bundle ID novo recebe o mesmo build travado. O meu recebeu.

### Um nome de pasta consegue mesmo travar o processing do App Store Connect?

Sim, e a Apple confirmou. Uma pasta chamada `payload`, com qualquer combinação de maiúsculas e minúsculas, ao lado do executável do app faz o processing falhar, porque o processing da Apple a confunde com a estrutura do `.ipa`. No meu caso, ela travava todo build mesmo com um único arquivo de texto dentro, e os mesmos arquivos em `bundle-data` foram processados em uns 4 minutos.

### O Apple Developer Support vai achar a causa por mim?

Uma hora, talvez. Durante os dez dias, o Support não conseguiu apontar a causa e o Feedback Assistant fechou meu report como impossível de diagnosticar. Dias depois de eu mesmo ter resolvido, a equipe da App Store da Apple mandou um email com a causa exata. Então fale com eles, mas comece o bisect em paralelo; o seu próprio bisect pode chegar antes da resposta.

## Próximos passos

Se o seu build está travado agora, faça o Passo 0 hoje, não no décimo dia. Para automatizar uploads e checagens de status com script, leia [automatizar o App Store Connect com a API](/blogs/launch-ios-app-app-store-connect-api-agent); para o app mínimo de teste, [como usar o XcodeGen com um agente de IA](/blogs/xcodegen-ai-coding-agent-project-yml); e quando os builds voltarem a passar, [como usar o TestFlight para testar apps iOS](/blogs/how-to-use-testflight-for-ios-app-testing). A pasta que começou tudo isso pertence ao renderizador offline por trás dos apps de iPhone da [Subclip](subclip:inline-asc-processing).
