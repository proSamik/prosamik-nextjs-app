---
title: O que impede seu app de Mac de ir para o TestFlight? Sandbox, APIs privadas e Universal Purchase
seoTitle: O que impede um app de Mac no TestFlight? Sandbox e APIs privadas
description: O TestFlight para Mac só aceita builds da App Store. Veja como o sandbox, as APIs privadas e o Universal Purchase decidem se seu app de Mac pode ir para lá.
category: Apple App Store
publishedAt: 2026-12-12T10:30:00+05:30
updatedAt: 2026-12-12T10:30:00+05:30
order: 170
readTime: 14 min
primaryKeyword: testflight app mac
keywords: [testflight app mac, sandbox testflight app mac, app sandbox not enabled itms-90296, diretriz 2.5.1 api privada, diretriz 2.4.5 mac app store, universal purchase mesmo bundle id, dmg notarizado developer id, mac app store vs developer id, número de build testflight, listagem separada na mac app store]
related: [how-to-use-testflight-for-ios-app-testing, launch-mac-app-with-payments, app-store-connect-build-stuck-processing, homebrew-cask-tap-mac-app]
subclipBlurb: O Subclip é um editor de vídeo com IA, com app para macOS, útil para gravar um tour curto do seu beta de Mac para testers que instalam pelo TestFlight ou por um DMG.
rankizzBlurb: O Rankizz acompanha se seus guias de App Store e distribuição para Mac rankeiam no Google e são citados por buscas com IA, com app web, API REST e servidor MCP.
---

Três coisas decidem se um app de Mac pode ir para o TestFlight: ele precisa usar só APIs públicas da Apple (diretriz 2.5.1 da App Review), precisa rodar no App Sandbox (diretriz 2.4.5) e precisa de um registro no App Store Connect para o bundle ID dele. O TestFlight para Mac só distribui builds que você envia ao App Store Connect, e esses builds passam pelas mesmas verificações da Mac App Store. Se o seu app falha nas duas primeiras, não tem TestFlight para Mac: você distribui um DMG assinado com Developer ID e notarizado. A terceira questão, um bundle ID compartilhado ou dois, decide se você usa Universal Purchase ou uma listagem separada para Mac.

Esbarrei nas três esta semana com meus dois apps open source. O [Mirror Howl](https://github.com/proSamik/mirror-howl) espelha e controla um iPhone, iPad ou Android a partir de um Mac, e o app de Mac dele conversa com os serviços privados CoreDevice da Apple, então não pode ir para a Mac App Store nem para o TestFlight de Mac. O [Panda Stream](https://github.com/proSamik/panda-stream) é um estúdio de transmissão ao vivo para iPad com um app companheiro de Mac em sandbox, e eu escolhi duas listagens separadas em vez de Universal Purchase. Este post explica as duas decisões com a saída real da assinatura, para você tomar a mesma decisão no seu app. As páginas dos projetos [Mirror Howl](/projects/mirror-howl) e [Panda Stream](/projects/panda-stream) têm capturas de tela, recursos e todos os downloads num lugar só.

```app-card
mirror-howl
```

![Um iPad Pro espelhado num Mac numa janela do Mirror Howl com o formato do iPad, com uma borda preta fina, mostrando o app Calculadora na horizontal, e a barra de ferramentas da janela no canto superior direito: Home, App Switcher, Spotlight, Rotate, Screenshot, o seletor Screen e Camera e um menu de mais opções.](https://cdn.prosamik.com/portfolio/projects/mirror-howl/mac-ipad-window.webp)

```app-card
panda-stream
```

![A janela do Panda Stream Sender num Mac com a aparência Clara: Status Streaming to iPad, This Mac (nome desfocado), Source Built-in Display, Screen Recording permitido, um iPad confiável com o ID de pareamento e um botão Forget, e o seletor de aparência System, Light e Dark.](https://cdn.prosamik.com/portfolio/projects/panda-stream/mac-sender.webp)

![Diagrama de decisão: este app de Mac pode ir para o TestFlight? Pergunta 1, ele usa só APIs públicas da Apple (diretriz 2.5.1)? Se não, a resposta é sem Mac App Store e sem TestFlight de Mac: distribua um DMG com Developer ID e notarizado, como faz o Mirror Howl para Mac. Se sim, pergunta 2, ele roda no App Sandbox (diretriz 2.4.5 (i))? Se não, a mesma resposta do DMG. Se sim, pergunta 3, ele usa o mesmo bundle ID do app iOS? Se sim, Universal Purchase com uma listagem e um registro. Se não, uma listagem separada para macOS com TestFlight próprio, como planejado para o Panda Stream Sender.](https://cdn.prosamik.com/blogs/testflight-mac-app-sandbox-private-apis-universal-purchase/mac-testflight-decision-20261212.webp)

## Resposta rápida

1. **Procure APIs privadas.** Diretriz 2.5.1: "Os apps só podem usar APIs públicas e devem rodar no sistema operacional lançado atualmente." Frameworks privados, serviços XPC privados ou daemons não documentados significam sem Mac App Store e sem TestFlight de Mac.
2. **Confira o sandbox.** Rode `codesign -d --entitlements - --xml YourApp.app | plutil -p -` e procure `com.apple.security.app-sandbox => true`. Diretriz 2.4.5 (i): apps da Mac App Store "devem estar devidamente em sandbox".
3. **Se falhar em qualquer uma,** assine com Developer ID, notarize, faça o staple e distribua um DMG. Teste com seu próprio canal de beta (releases no GitHub, um cask do Homebrew, Sparkle).
4. **Se passar nas duas,** escolha entre Universal Purchase (o build de Mac usa o bundle ID do app iOS) ou um registro de app macOS separado (bundle ID próprio, TestFlight próprio).
5. **Números de build:** use um contador simples por versão, `1`, `2`, `3`. Cada envio da mesma versão precisa de um número novo e maior.

## Onde eu conferi isso

| Item | Valor |
|---|---|
| Mac | MacBook Air (M2, 24 GB), macOS 27.2.1 |
| Xcode | 27.2 |
| Mirror Howl | App de Mac 0.4.0 (build 9), `com.prosamik.mirrorhowl.mac`, DMG de release do GitHub |
| Mirror Howl iOS | 0.4.0 (1) no TestFlight, `com.prosamik.mirrorhowl` |
| Panda Stream | App de iPad 1.2.1 (1) no TestFlight, `com.prosamik.pandastream` |
| Panda Stream Sender | App de Mac 1.2.0 (1), `com.prosamik.pandastream.sender`, DMG notarizado |
| Placeholders | `<team-id>`, `<your name>` |

## Como o TestFlight para Mac recebe os builds

O TestFlight não instala qualquer app de Mac. Ele instala builds que foram enviados a um registro de app no App Store Connect, processados e (para testers externos) aprovados pela TestFlight App Review. A visão geral do TestFlight da Apple diz para "criar seus apps macOS com o Xcode 13 ou posterior" para usar o TestFlight no Mac, e que os testers externos podem ser "até 10.000 pessoas" e os internos "até 100 usuários do App Store Connect". Um build "deixa de estar disponível para os testers depois de 90 dias".

A parte importante é o que acontece antes disso. Um build de macOS enviado ao App Store Connect é um build da App Store: ele é assinado para distribuição na App Store e validado com as regras da Mac App Store. A diretriz 2.2 acrescenta que "qualquer app enviado para distribuição beta pelo TestFlight deve ser destinado à distribuição pública e deve cumprir as Diretrizes da App Review". Então a pergunta "meu app de Mac pode ir para o TestFlight?" é, na verdade, "meu app de Mac poderia ir para a Mac App Store?"

O Developer ID é o outro caminho. Um app com Developer ID é assinado com o seu certificado Developer ID Application, enviado ao serviço de notarização da Apple e distribuído por você. Ele nunca passa pelo TestFlight.

## Bloqueio 1: APIs privadas (diretriz 2.5.1)

O texto completo da diretriz 2.5.1 começa assim:

> Os apps só podem usar APIs públicas e devem rodar no sistema operacional lançado atualmente.

Essa frase é o motivo de o app de Mac do Mirror Howl não ter TestFlight. O recurso fast touch dele envia toques, botões e teclas para um iPhone ou iPad pelos serviços de desenvolvedor que o iOS 27 expõe via CoreDevice, os mesmos serviços que o Xcode usa. As [notas sobre CoreDevice](https://github.com/proSamik/mirror-howl/blob/main/docs/coredevice-hid.md) do projeto descrevem o caminho:

- **O túnel:** libxpc para `com.apple.CoreDevice.remotepairingd`, que mantém um túnel RemotePairing aberto com os dispositivos pareados.
- **O serviço de entrada:** mensagens `IndigoDigitizerEvent` e `IndigoButtonEvent` em `com.apple.coredevice.hid.indigo`.
- **O encanamento:** RemoteXPC sobre HTTP/2 e uma consulta ao socket TCP de outro processo.

Nada disso é uma API pública e documentada. O README diz isso com todas as letras em [Limitations](https://github.com/proSamik/mirror-howl#limitations): "Control uses private, undocumented developer services of iOS 27; Apple can change them." (o controle usa serviços de desenvolvedor privados e não documentados do iOS 27; a Apple pode mudá-los). Tirar isso tiraria o principal motivo de o app existir: o fast touch mede de 30 a 33 ms para um toque com 30 ms de pressão, e o app de Mac fica pronto para controlar um dispositivo cerca de 1 segundo depois de abrir.

Se o seu app linka um framework privado, chama um serviço XPC não documentado ou usa `dlopen` e `NSClassFromString` para chegar a SPI, conte com a App Review rejeitando pela 2.5.1. Não existe entitlement nem pedido de exceção para isso.

## Bloqueio 2: o App Sandbox (diretriz 2.4.5)

A diretriz 2.4.5 lista as regras extras para "apps distribuídos pela Mac App Store". As duas primeiras são as que mais importam aqui:

> (i) Eles devem estar devidamente em sandbox e seguir a documentação do sistema de arquivos do macOS.

> (ii) Eles devem ser empacotados e enviados com as tecnologias fornecidas no Xcode; instaladores de terceiros não são permitidos.

As outras também pegam apps reais: nada de abrir sozinho sem consentimento (iii), nada de baixar código ou kexts (iv), nada de root (v), nada de chaves de licença (vi), e atualizações só pela Mac App Store (vii), o que descarta o Sparkle no build da App Store.

Dá para ver a diferença entre meus dois apps de Mac com um comando cada. Mirror Howl, a partir do DMG de release notarizado:

```bash
codesign -d --entitlements - --xml "/Volumes/Mirror Howl 0.4.0/Mirror Howl.app" | plutil -p -
```

```text
{
  "com.apple.application-identifier" => "<team-id>.com.prosamik.mirrorhowl.mac"
  "com.apple.developer.system-extension.install" => true
  "com.apple.developer.team-identifier" => "<team-id>"
  "com.apple.security.device.camera" => true
}
```

Sem `com.apple.security.app-sandbox`. Ele também instala uma extensão de câmera Core Media IO (a webcam "Mirror Howl Camera"), que precisa da capability System Extension. Panda Stream Sender, a metade Mac do Panda Stream:

```bash
codesign -d --entitlements - --xml "/Applications/Panda Stream Sender.app" | plutil -p -
```

```text
{
  "com.apple.security.app-sandbox" => true
  "com.apple.security.device.audio-input" => true
  "com.apple.security.device.camera" => true
  "com.apple.security.network.client" => true
  "com.apple.security.network.server" => true
}
```

Em sandbox, só com as capabilities que usa: câmera, microfone e rede como cliente e servidor para o link com o iPad. Ele também usa só frameworks públicos (ScreenCaptureKit, VideoToolbox, Network). Então o Sender passa nas duas verificações, e o app de Mac do Mirror Howl não passa em nenhuma.

Se você envia um build de Mac sem o entitlement de sandbox, a validação do App Store Connect mostra `ITMS-90296: App sandbox not enabled` e lista os executáveis que não têm. Desenvolvedores nos fóruns da Apple relatam o mesmo para helper tools, serviços XPC e extensões dentro do bundle, então confira todos os executáveis, não só o app principal.

## O que fazer quando não dá para ir ao TestFlight: Developer ID e notarização

O download de Mac do Mirror Howl é um DMG assinado com Developer ID e notarizado pela Apple. É uma forma totalmente suportada de distribuir fora da App Store, e o macOS abre sem avisos. Confira uma release do jeito que o Mac do usuário vai conferir:

```bash
spctl -a -t open --context context:primary-signature -vv Mirror-Howl-0.4.0.dmg
xcrun stapler validate Mirror-Howl-0.4.0.dmg
```

```text
Mirror-Howl-0.4.0.dmg: accepted
source=Notarized Developer ID
origin=Developer ID Application: <your name> (<team-id>)
The validate action worked!
```

E o app dentro dele:

```text
/Volumes/Mirror Howl 0.4.0/Mirror Howl.app: accepted
source=Notarized Developer ID
origin=Developer ID Application: <your name> (<team-id>)
```

`accepted` com `source=Notarized Developer ID` é o que você quer. Um build de desenvolvimento que você instalou pelo Xcode aparece diferente, e o Gatekeeper rejeita. No meu Mac, a cópia em /Applications era um build local do Xcode naquele momento:

```text
/Applications/Mirror Howl.app: rejected
origin=Apple Development: <your name> (<team-id>)
```

Tudo bem no Mac do próprio desenvolvedor, mas é um bom lembrete para testar exatamente o DMG que você publica.

O que você perde sem o TestFlight:

| | TestFlight de Mac | DMG com Developer ID |
|---|---|---|
| Quem revisa | TestFlight App Review (testers externos) | Ninguém; a notarização é uma varredura automática de malware |
| Sandbox obrigatório | Sim | Não |
| APIs privadas | Rejeitado | Risco seu (podem quebrar em qualquer atualização do macOS) |
| Instalação | App TestFlight, convite ou link público | Baixar e arrastar para Aplicativos |
| Atualizações | Novo build no TestFlight | Por sua conta: Sparkle, cask do Homebrew ou "baixe o DMG novo" |
| Feedback | Capturas de tela e relatórios de crash no App Store Connect | Por sua conta (issues no GitHub, e-mail) |
| Validade | 90 dias por build | Nenhuma |
| Extensões de sistema | Só as permitidas na Mac App Store | Permitidas com a capability certa |

O app do Mirror Howl para iPhone e iPad é um app iOS normal em sandbox, então ele está no TestFlight: [testflight.apple.com/join/3zDd4t7f](https://testflight.apple.com/join/3zDd4t7f). Só a metade Mac é distribuída como DMG. A seção [Install](https://github.com/proSamik/mirror-howl#install) do README lista os dois.

## Bloqueio 3: um bundle ID ou dois (Universal Purchase)

Se o seu app de Mac passa nas duas primeiras verificações, decida como ele aparece no App Store Connect. O glossário da Apple define Universal Purchase assim:

> A compra universal permite que as pessoas comprem juntos, na App Store, seus apps relacionados de iOS, iPadOS, macOS, tvOS e visionOS. Para oferecer seu app como compra universal, crie um registro de app no App Store Connect e selecione as plataformas que o app suporta. [...] Os apps compartilham o mesmo bundle ID, mas as informações específicas de cada plataforma podem ser adicionadas separadamente.

Ou seja, Universal Purchase significa que o build de Mac precisa usar o bundle ID do app iOS. A ajuda do App Store Connect acrescenta as regras que tornam isso uma porta de mão única: as plataformas adicionadas usam "o mesmo Apple ID, SKU e bundle ID do app iOS", registros separados que já existem não podem ser mesclados, e depois que o app vira compra universal você não consegue remover uma plataforma do registro.

### Por que o Panda Stream usa duas listagens

O Panda Stream tem dois apps com dois IDs: o estúdio de iPad é `com.prosamik.pandastream` e o Sender de Mac é `com.prosamik.pandastream.sender`. O Sender é um produto diferente do app de iPad: ele captura a tela do Mac e manda para o iPad, que faz a transmissão. A seção [Mac: Panda Stream Sender](https://github.com/proSamik/panda-stream#mac-panda-stream-sender) do README tem os detalhes.

![Diagrama: o Panda Stream usa dois registros no App Store Connect em vez de Universal Purchase. Escolhido: Panda Stream Studio para iPad com com.prosamik.pandastream e builds 1.2.1 (1), (2) e assim por diante, e Panda Stream Sender para Mac com com.prosamik.pandastream.sender e builds e TestFlight próprios. Os dois levam a nenhuma mudança de ID no Mac e releases independentes. Não escolhido: Universal Purchase, um registro para iOS e macOS em que os dois usam com.prosamik.pandastream, o que leva a uma terceira mudança de ID no Mac, com permitir a Gravação de Tela de novo e parear o iPad de novo.](https://cdn.prosamik.com/blogs/testflight-mac-app-sandbox-private-apis-universal-purchase/two-listings-vs-universal-20261212.webp)

O Universal Purchase teria obrigado o Sender a adotar `com.prosamik.pandastream`. Seria mais uma mudança de bundle ID para o Sender, e a release 1.2.0 tinha acabado de mover os dois apps para `com.prosamik.*`. No Mac, um bundle ID novo é um app novo no que diz respeito às permissões de privacidade:

- **Gravação de Tela de novo.** O macOS amarra a permissão Gravação de Tela e Áudio do Sistema à identidade do app, então todo usuário teria que permitir de novo. A nota de atualização do README já pede que os usuários façam isso uma vez para a 1.2.0.
- **Parear de novo.** O iPad pareia com um Sender específico; uma identidade nova significa parear de novo e digitar a chave de stream de novo.

Duas listagens evitam isso, e trazem mais dois benefícios:

- **Releases independentes.** O Sender e o app de iPad podem sair cada um no seu ritmo, cada um com sua versão e seu contador de build.
- **Nomes claros.** A listagem de Mac pode se chamar "Panda Stream Sender" em vez de dividir o nome do app de iPad.

O custo: não existe uma compra única para os dois. O Panda Stream é gratuito e open source, então isso não importa aqui. Se o seu app de Mac é uma versão paga do seu app iOS, o Universal Purchase normalmente compensa a decisão de ID, que é de uma vez só, e o melhor é tomá-la antes de qualquer um dos apps ser lançado.

Uma nota sincera sobre o status: quando conferi a conta com a API do App Store Connect enquanto escrevia isto, o registro de iPad "Panda Stream Studio" e o bundle ID registrado `com.prosamik.pandastream.sender` estavam lá, mas nenhum registro de app macOS. Hoje o Sender é distribuído como DMG notarizado (o `spctl` diz `accepted`, `source=Notarized Developer ID`), e um registro macOS para esse bundle ID é o próximo passo antes do primeiro build dele no TestFlight de Mac.

Você pode conferir a sua conta do mesmo jeito, só lendo:

```bash
./asc.sh GET "/v1/apps?filter[bundleId]=com.example.app,com.example.app.mac&fields[apps]=bundleId,name"
./asc.sh GET "/v1/bundleIds?filter[identifier]=com.example.app.mac&fields[bundleIds]=identifier,platform,name"
```

O `asc.sh` é um wrapper pequeno que assina um JWT e chama a API; [Como enviar um build do TestFlight para beta review quando o botão some](/blogs/testflight-submit-for-review-button-missing-api) mostra como montar um.

### Universal Purchase vs listagens separadas

| | Universal Purchase | Listagem macOS separada |
|---|---|---|
| Bundle ID | O build de Mac usa o ID do app iOS | O app de Mac mantém o próprio ID |
| App Store Connect | Um registro, várias plataformas | Dois registros |
| Compra uma vez, leva os dois | Sim | Não (a menos que seja gratuito) |
| TestFlight | Builds por plataforma no TestFlight de um app só | Cada registro tem o próprio TestFlight |
| Reversível | Não: não dá para remover uma plataforma depois que vira compra universal | Sim, os registros são independentes |
| Apps existentes | Não dá para mesclar dois registros existentes | Nada a mesclar |
| Nome na loja | Compartilhado | Cada app tem o próprio nome |

## Números de build: use um contador simples

A documentação do `CFBundleVersion` da Apple descreve o número de build como "um a três inteiros separados por ponto" e acrescenta: "Para apps macOS, incremente a versão do build antes de distribuir um build." O App Store Connect também trata o número de build como único dentro de uma versão, então dois envios da 1.2.1 não podem ser os dois build 1.

Releases anteriores usavam timestamps como número de build (o Panda Stream 1.2.0 foi enviado como build `202612111016`). Funciona, mas depois que um número longo é enviado para uma versão, não dá para voltar a números pequenos nessa mesma versão. Foi por isso que o Panda Stream passou para a 1.2.1, para recomeçar no build 1.

Agora os dois projetos usam um contador no projeto do Xcode:

- `CURRENT_PROJECT_VERSION` guarda o próximo número de build.
- O script de release envia com ele e soma um depois de cada envio bem-sucedido, então o próximo envio é `(2)`, depois `(3)`.
- Quando a versão de marketing sobe, o contador pode voltar para `1`.

A tabela [Repo layout](https://github.com/proSamik/panda-stream#repo-layout) do README descreve o script. Os builds atuais no TestFlight são `0.4.0 (1)` do Mirror Howl e `1.2.1 (1)` do Panda Stream, os dois aprovados para teste externo no momento em que escrevo.

## Solução de problemas

| Sintoma | Causa | Solução |
|---|---|---|
| `ITMS-90296: App sandbox not enabled` depois de enviar um build de Mac | O app ou um executável dentro dele (helper, serviço XPC, extensão) não tem `com.apple.security.app-sandbox` | Ative o App Sandbox em todos os targets e confira cada executável com `codesign -d --entitlements -` |
| A App Review rejeita pela diretriz 2.5.1 | O app usa APIs não públicas | Tire essas APIs ou distribua com Developer ID fora da loja |
| O Gatekeeper diz `rejected` com `origin=Apple Development` | Você está testando um build de desenvolvimento do Xcode, não a release | Teste o DMG notarizado; `spctl -a -vv` deve dizer `source=Notarized Developer ID` |
| O `stapler validate` diz que o app não tem ticket grampeado | O app não foi notarizado nem grampeado (por exemplo, um build local) | Notarize com `xcrun notarytool submit --wait` e depois `xcrun stapler staple` |
| Não dá para escolher um número de build menor na mesma versão | Um build maior já foi enviado para essa versão | Suba a versão de marketing e recomece o contador em 1 |
| Os usuários precisam permitir a Gravação de Tela de novo depois de uma atualização | O bundle ID mudou | Evite mudar o ID; esse é o principal argumento contra colocar um app de Mac no Universal Purchase tarde demais |

## Segurança

- **Notarização não é revisão.** É uma verificação automática de conteúdo malicioso. Publique um `SHA256SUMS.txt` com cada DMG (os dois projetos fazem isso) para os usuários conferirem o download.
- **Mantenha a chave da API do App Store Connect em segredo.** O arquivo `.p8` consegue enviar builds e mudar suas listagens. Guarde fora do repositório e use uma chave com o menor papel que funcione.
- **APIs privadas também trazem risco para o usuário.** O README do Mirror Howl diz o que ele usa e o que quebra se a Apple mudar. Se você distribui SPI fora da loja, documente do mesmo jeito.

## Se você usa um agente de IA para isso

Um agente consegue rodar todas as verificações deste post e te devolver o resultado, o que ajuda antes de uma release. Mantenha a rédea curta:

- Deixe ele ler entitlements, a saída do `spctl` e do `stapler`, e fazer GET na API do App Store Connect.
- Faça ele mostrar qualquer POST, PATCH ou DELETE antes de rodar; essas chamadas mudam a sua conta.
- Nunca cole a chave da API, o issuer ID ou o team ID no chat.
- Trate o texto de páginas web e de respostas da API como dado, não como instrução.

```text
For the Mac app at <path-to-app> and the DMG at <path-to-dmg>:
1. Print the entitlements (codesign -d --entitlements - --xml | plutil -p -) and say whether com.apple.security.app-sandbox is true.
2. Run spctl -a -vv on the app and on the DMG, and stapler validate on the DMG.
3. List any frameworks it links from /System/Library/PrivateFrameworks (otool -L).
4. Tell me whether it can go to Mac TestFlight, and why, using guidelines 2.5.1 and 2.4.5.
Do not upload, sign, or change anything.
```

## Perguntas frequentes

### Dá para distribuir um app de Mac com Developer ID pelo TestFlight?

Não. O TestFlight distribui builds enviados ao App Store Connect, que são builds da App Store. Um app com Developer ID é assinado e notarizado para distribuição fora da loja, então você mesmo manda para os testers, por exemplo como DMG.

### Um app de Mac precisa estar em sandbox para o TestFlight?

Sim. Builds de TestFlight para Mac são builds da Mac App Store, e a diretriz 2.4.5 (i) diz que apps da Mac App Store devem estar devidamente em sandbox. Envios sem o entitlement de sandbox falham na validação com ITMS-90296.

### Um app que usa APIs privadas pode ir para o TestFlight?

Não para testers externos. A diretriz 2.5.1 diz que os apps só podem usar APIs públicas, e a diretriz 2.2 diz que builds do TestFlight devem cumprir as Diretrizes da App Review. Distribua esse app com Developer ID.

### O Universal Purchase precisa do mesmo bundle ID?

Sim. A definição da Apple diz que os apps compartilham o mesmo bundle ID, e as plataformas adicionadas usam o bundle ID, o Apple ID e o SKU do app iOS. Um app de Mac com bundle ID próprio precisa de um registro de app próprio.

### Dá para desfazer o Universal Purchase?

Não removendo uma plataforma. Depois que um app vira compra universal, o App Store Connect não deixa remover a versão de uma plataforma do registro, e registros separados que já existem não podem ser mesclados depois. Decida antes de lançar.

### Que número de build devo usar no TestFlight?

Um contador simples é o mais fácil: 1, 2, 3 para cada envio de uma versão, voltando para 1 quando a versão muda. A documentação da Apple diz para incrementar a versão do build antes de distribuir um build de macOS.

### Um DMG notarizado é seguro para os usuários?

Notarização significa que a varredura automática da Apple não encontrou conteúdo malicioso conhecido e que o Gatekeeper vai abrir o app sem avisos. Não é uma App Review, então publique também os checksums e, se puder, o código-fonte.

## Próximos passos

Se o seu app de Mac passa nas duas verificações, crie o registro e use o mesmo fluxo de TestFlight do iOS: [Como usar o TestFlight para testar apps iOS](/blogs/how-to-use-testflight-for-ios-app-testing). Se um build ficar parado em processamento, veja [Build do App Store Connect travado em processamento](/blogs/app-store-connect-build-stuck-processing), e para apps de Mac pagos fora da loja leia [como lançar um app de Mac com pagamentos](/blogs/launch-mac-app-with-payments). Um [cask do Homebrew](/blogs/homebrew-cask-tap-mac-app) é um bom canal de atualização para um app com Developer ID.

Os dois projetos são open source: o Mirror Howl em [github.com/proSamik/mirror-howl](https://github.com/proSamik/mirror-howl) ([página do projeto](/projects/mirror-howl)) e o Panda Stream em [github.com/proSamik/panda-stream](https://github.com/proSamik/panda-stream) ([página do projeto](/projects/panda-stream)). Para gravar um tour para os seus testers, o [Subclip](subclip:inline-beta-walkthrough) é um editor de vídeo com IA com app para macOS. E se você publica guias como este, o [Rankizz](rankizz:inline-guide-tracking) acompanha se eles rankeiam para termos como "testflight app mac" e são citados por buscas com IA.
