---
title: O que é o idb? A ferramenta de automação iOS da Meta testada em um iPhone de verdade
seoTitle: O que é o idb? A ferramenta de automação iOS do Facebook
description: O idb (iOS Development Bridge) é a CLI open source da Meta para automatizar simuladores e aparelhos iOS. O que ela faz e o que rolou num iPhone e iPad reais.
category: Ferramentas para desenvolvedores
publishedAt: 2026-12-12T13:30:00+05:30
updatedAt: 2026-12-12T13:30:00+05:30
order: 176
readTime: 16 min
primaryKeyword: idb ios
keywords: [idb ios, facebook idb, fb-idb, idb_companion, ios development bridge, idb aparelho real, idb ui tap, idb vs devicectl, idb vs appium, idb wi-fi iphone, instalar idb homebrew, meta idb]
related: [what-is-mobile-mcp-server, ai-agent-test-app-real-iphone-android, control-iphone-from-mac-mouse-keyboard, test-iphone-app-from-mac-debug-api-devicectl]
subclipBlurb: O Subclip é um editor de vídeo com IA, com app para macOS, então o mp4 que você grava com idb video ou com um espelhamento vira um relatório de teste curto ou uma demo.
rankizzBlurb: O Rankizz acompanha se seus guias de ferramentas iOS rankeiam no Google e são citados por buscas com IA, com app web, API REST e servidor MCP.
---

O idb, abreviação de iOS Development Bridge, é uma ferramenta de linha de comando open source da Meta (Facebook) para automatizar simuladores e aparelhos iOS a partir de um Mac. Ele tem duas partes: o `idb_companion`, um servidor gRPC em Swift que roda no Mac e conversa com os frameworks privados da Apple, e o `idb`, um cliente Python (`pip install fb-idb`) que pode rodar no mesmo Mac ou em outra máquina. Com ele você instala e abre apps, tira screenshots, grava vídeo, acompanha logs, envia e puxa arquivos, lê a árvore de acessibilidade e manda toques, deslizes e texto, quase tudo com um conjunto consistente de comandos.

Instalei num Mac com Xcode 27.2 e apontei para um iPhone 16 e um iPad Pro reais, no iOS e iPadOS 27.2.1, os dois pareados e com o Modo de Desenvolvedor ligado. A versão curta: o idb está bem vivo (uma release duas semanas atrás, commits ontem), e num simulador iOS 27.2 tudo o que eu tentei funcionou. Meus aparelhos reais estavam ligados ao Mac só por Wi-Fi, e o idb simplesmente não os enxergou: `idb list-targets` disse `No available targets`. Abaixo está a transcrição completa, o motivo, e como o idb se compara com o `devicectl` da Apple, o XCUITest e o Appium, e o [Mirror Howl](https://github.com/proSamik/mirror-howl) ([página do projeto](/projects/mirror-howl)), meu app open source para Mac (AGPL-3.0) que controla iPhones, iPads e celulares Android reais por Wi-Fi. Vou deixar claro onde cada um é a melhor escolha, inclusive onde o idb ganha do meu app.

```app-card
mirror-howl
```

![Um iPad Pro espelhado num Mac numa janela do Mirror Howl com o formato do iPad, com uma borda preta fina, mostrando o app Calculadora na horizontal, e a barra de ferramentas da janela no canto superior direito: Home, App Switcher, Spotlight, Rotate, Screenshot, a chave Screen e Camera e um menu de mais opções.](https://cdn.prosamik.com/portfolio/projects/mirror-howl/mac-ipad-window.webp)

## Resposta rápida

- **O que é:** uma CLI e um cliente Python (`fb-idb`) mais um servidor no lado do Mac (`idb_companion`) para automatizar simuladores e aparelhos iOS. Licença MIT, feito no Facebook, hoje na organização `meta` no GitHub.
- **Instalação:** `brew tap meta/fb`, `brew trust meta/fb`, `brew install meta/fb/idb` (as instruções atuais do README), ou `idb-companion` pelo Homebrew mais `pip install fb-idb`.
- **Simuladores:** o ponto forte. Screenshots, vídeo, logs, a árvore de acessibilidade, toques por label, toques por coordenada e digitação funcionaram todos num simulador iOS 27.2, com cerca de 0,25 a 0,4 s por comando.
- **Aparelhos reais:** suportados para aparelhos que o Mac enxerga pelo MobileDevice (usbmux), e a release mais nova adiciona toque pelo CoreDevice. As leituras de acessibilidade são só para simulador, segundo a própria documentação do idb. Meu iPhone e meu iPad, só no Wi-Fi, nem apareceram.
- **Ainda é mantido?** Sim. A v1.8.0 saiu em 30 de novembro de 2026 e o repositório teve commits em 11 de dezembro de 2026.
- **Escolha quando** você roda testes em simuladores em escala, quer uma API gRPC scriptável, ou precisa de logs, arquivos e vídeo numa ferramenta só. Para um celular no Wi-Fi, sem cabo, o devicectl e o Mirror Howl chegaram aos meus aparelhos e o idb não.

## Onde eu testei

| Item | Valor |
|---|---|
| Mac | MacBook Air, macOS 27.2.1, Xcode 27.2 |
| iPhone | iPhone 16, iOS 27.2.1, Modo de Desenvolvedor ligado, pareado, conectado só por Wi-Fi |
| iPad | iPad Pro 11 polegadas (M4), iPadOS 27.2.1, Modo de Desenvolvedor ligado, pareado, conectado só por Wi-Fi |
| Simulador | Um simulador novo de iPhone 17 no iOS 27.2, criado para o teste e apagado depois |
| idb (Homebrew) | `idb-companion` 1.7.8 do tap `facebook/fb`, cliente `fb-idb` 1.7.7 do PyPI num venv |
| idb (mais recente) | `idb_companion` e `fb-idb` 1.8.0 da release no GitHub, rodando de uma pasta temporária |
| Placeholders | `<udid>` para ids de aparelho e de simulador |

Duas observações sobre os números. Cada tempo abaixo é um comando `idb` do início ao fim, então inclui a inicialização do Python, que é um custo fixo de algumas centenas de milissegundos por chamada; um script Python de longa duração usando a biblioteca cliente seria mais rápido. E nos primeiros minutos do teste no simulador o Mac estava muito ocupado com outros trabalhos (load average acima de 500), o que explica algumas primeiras chamadas longas e dois timeouts. Marquei esses casos.

## Como o idb funciona

O idb divide o trabalho em dois, e essa divisão é o ponto central do design dele.

![Diagrama: como o idb funciona e o que ele alcançou no meu teste com idb 1.7.8 e 1.8.0 no Xcode 27.2. A CLI do idb, escrita em Python e instalada com pip install fb-idb, roda no macOS, no Linux ou em outro lugar e fala gRPC por TCP ou por um socket Unix com o idb_companion, um servidor gRPC em Swift no Mac, com um companion por alvo, instalado pelo tap do Homebrew meta/fb ou facebook/fb. O companion controla o iOS Simulator pelo CoreSimulator, onde list-apps, launch, screenshot, a árvore de acessibilidade, toque por label, digitação, vídeo e log funcionaram no meu teste. Ele chega a iPhones e iPads reais pelo MobileDevice e pelo usbmux, ouvindo os aparelhos ali; com meus aparelhos só no Wi-Fi, o usbmuxd listou 0 aparelhos e o idb list-targets disse No available targets. Separadamente, o devicectl da Apple e o Mirror Howl chegam aos mesmos aparelhos pelo túnel CoreDevice por Wi-Fi, onde meu iPhone 16 e meu iPad Pro estavam conectados com o Modo de Desenvolvedor ligado. O idb 1.8.0 adiciona toques no aparelho pelo CoreDevice HID, mas só para um aparelho que a lista de aparelhos dele enxerga. As leituras de acessibilidade são só para simulador segundo a documentação do idb, e um subconjunto da entrada HID funciona em aparelhos.](https://cdn.prosamik.com/blogs/what-is-idb-ios-automation-real-iphone/idb-architecture-20261212.webp)

A fonte do diagrama é um arquivo Excalidraw de verdade: [idb-architecture.excalidraw](https://cdn.prosamik.com/blogs/what-is-idb-ios-automation-real-iphone/idb-architecture-20261212.excalidraw). Abra em excalidraw.com para editar.

### O companion: um servidor gRPC em Swift no Mac

O `idb_companion` roda no macOS ao lado dos simuladores e aparelhos. A documentação de arquitetura do idb o descreve como um servidor gRPC escrito em Swift (sobre grpc-swift e SwiftNIO) que atende um *único* alvo por processo. Ele usa dois frameworks do mesmo repositório, `FBSimulatorControl` e `FBDeviceControl`, que envolvem os frameworks privados da Apple: CoreSimulator para simuladores e MobileDevice para aparelhos. É assim que o idb expõe coisas que o Xcode sabe fazer mas não oferece na linha de comando, o que o README chama de "exposing missing functionality" (expor funcionalidade que falta).

Operações destrutivas (criar, apagar o conteúdo, deletar um simulador, modo de recuperação de um aparelho) são flags do próprio companion e, de propósito, não fazem parte da API gRPC, então um cliente remoto não consegue apagar seus simuladores.

### O cliente: Python, em qualquer lugar

A CLI `idb` é um wrapper fino em Python em volta do cliente gRPC. Num Mac, ela inicia e para os companions para você. No Linux ou em outro sistema, você aponta para um companion com `idb connect <host> <port>` ou `IDB_COMPANION=host:port`. É a ideia de "device lab" do README: um Mac hospeda simuladores e aparelhos, e os test runners, em qualquer lugar, controlam tudo. Você também pode importar a biblioteca cliente no seu próprio código Python.

### Simuladores e aparelhos são mundos diferentes

A documentação do idb é franca sobre isso. Um simulador é um conjunto de processos do macOS, então o idb consegue fazer muita coisa diretamente: ler a árvore de acessibilidade de dentro do simulador, injetar eventos HID, gravar a tela. Um aparelho real só permite o que os próprios serviços host-aparelho da Apple permitem, acessados pelo `lockdown`. Então o mesmo comando pode ser implementado de um jeito completamente diferente, ou nem existir, dependendo do alvo. A documentação diz com todas as letras: "Accessibility operations are currently supported on iOS Simulators only. HID operations work on Simulators, and a subset works on Devices." (operações de acessibilidade só funcionam em simuladores iOS; operações HID funcionam em simuladores, e um subconjunto funciona em aparelhos).

### O que há de novo no fim de 2026

Três mudanças chamaram atenção quando li o repositório:

- **Agora é quase tudo Swift.** A página de arquitetura diz que o companion e os frameworks saíram de Objective-C++ para Swift, sobrando só uma pequena biblioteca em Objective-C para capturar exceções das APIs privadas da Apple.
- **Toque em aparelhos reais pelo CoreDevice.** Uma biblioteca nova, `FBDeviceHID` (primeiro commit em 18 de novembro de 2026, lançada na release v1.8.0), manda toques, deslizes, pinças, botões Home e de volume e teclas de teclado USB para um aparelho físico pelo CoreDevice, a mesma família de serviços de desenvolvedor que o Xcode e o `devicectl` usam. O README dela lista limites rígidos: uma receita de no máximo 256 eventos, toques segurados por menos de cinco segundos, texto em layout americano por padrão, e nada de botão de bloqueio, Siri ou botão de Ação.
- **Um guia para agentes de IA.** `idb help agent` imprime orientações para agentes de código: prefira `idb ui describe-all --json` a screenshots, toque por id ou label de acessibilidade em vez de coordenadas, registre a intenção com `--reason`, e se identifique com uma variável de ambiente `AI_AGENT`. O idb não tem servidor MCP, mas está claramente sendo moldado para agentes que rodam comandos de shell.

## O idb ainda é mantido?

Sim, e ativamente. Isto é o que o GitHub mostrava em 12 de dezembro de 2026:

| Verificação | Resultado |
|---|---|
| Repositório | `github.com/meta/idb` (as URLs antigas de `facebook/idb` redirecionam), licença MIT, cerca de 5.450 estrelas, não arquivado |
| Última release | v1.8.0 em 30 de novembro de 2026; da v1.7.2 à v1.7.8 saíram entre 14 de outubro e 1º de novembro de 2026 |
| Últimos commits | 11 de dezembro de 2026 (layouts de teclado do aparelho e toque em qualquer orientação) |
| Tap do Homebrew | Ainda na 1.7.8 quando instalei; a fórmula exige macOS 15 (Sequoia) e Xcode 26.0 ou mais novo |
| PyPI `fb-idb` | A 1.7.7 era a mais nova no PyPI; o wheel da 1.8.0 está anexado à release no GitHub |

Então as versões andam um pouco descompassadas: o Homebrew tinha a 1.7.8, o PyPI a 1.7.7 e o GitHub a 1.8.0. Testei tanto o par do Homebrew quanto a release 1.8.0.

Uma nota sobre a instalação: o Homebrew atual recusa fórmulas de um tap em que você não confiou. O primeiro `brew install idb-companion` parou com:

```text
Error: Refusing to load formula facebook/fb/idb-companion from untrusted tap facebook/fb.
Run `brew trust --formula facebook/fb/idb-companion` or `brew trust facebook/fb` to trust it.
```

Confiar só naquela fórmula bastou, e a instalação levou 14 segundos:

```bash
brew tap facebook/fb
brew trust --formula facebook/fb/idb-companion
brew install idb-companion
python3 -m venv .venv && .venv/bin/pip install fb-idb
```

A forma atual do README é `brew tap meta/fb`, `brew trust meta/fb`, `brew install meta/fb/idb`, que instala o companion e o cliente juntos.

## Teste real 1: o iPhone e o iPad (só Wi-Fi)

Primeiro, o que o próprio macOS via. O `devicectl` listou os dois aparelhos como conectados, pareados, com o Modo de Desenvolvedor ativado e com `localNetwork` como transporte: sem cabo.

Depois o idb, com o companion do Homebrew e o cliente do PyPI:

```bash
idb list-targets
```

```text
No available targets
```

Isso levou 6,8 s. A listagem do próprio companion explica a espera e o resultado (a 1.7.8 e a 1.8.0 imprimiram a mesma coisa):

```bash
idb_companion --list 1
```

```text
Providing targets across Simulator and Device sets.
Loaded All Private Frameworks [CoreSimulator]
MobileDevice: Loading from /System/Library/PrivateFrameworks/MobileDevice.framework
MobileDevice: Successfully loaded
No devices appeared within 5.0s of creating the device set
Reported 0 targets to stdout
```

Pedindo o iPhone diretamente ao companion 1.8.0:

```bash
idb_companion --udid <udid> --grpc-port 10882
```

```text
No target with UDID <udid> appeared within 5.0s in [FBSimulatorControl.SimulatorSet, DeviceSet: []]
```

E o cliente 1.8.0:

```bash
idb describe --udid <udid>
```

```text
Cannot spawn companion for <udid>, no matching target in available udids dict_keys([])
```

### Por que o idb não viu nada

O idb encontra aparelhos assinando as notificações de aparelho do MobileDevice (`AMDeviceNotificationSubscribe` no `AMDeviceManager` do `FBDeviceControl`), que é alimentado pelo `usbmuxd`, o daemon que intermedeia conexões USB e de sincronização por rede com aparelhos iOS. Pedi a lista de aparelhos ao `usbmuxd` com um script curto: **0 aparelhos**. Meu iPhone e meu iPad só estavam acessíveis pelo túnel CoreDevice na rede local, que é o que o `devicectl` e o Xcode usam, e esse caminho não aparece no usbmux.

Então, nesse setup, todo comando de aparelho do idb para antes de começar: nada de `connect`, `describe`, `list-apps`, `screenshot`, `launch`, `ui tap`, `ui text`, `log` ou `video` no aparelho, em nenhuma das versões. O novo suporte a toque via CoreDevice da 1.8.0 também não ajuda aqui, porque o companion precisa primeiro ter o aparelho no seu device set.

O que eu não consegui testar: os mesmos aparelhos num cabo USB. Eu não tinha acesso físico para plugar durante essa rodada, então não posso dizer, pelo meu próprio teste, quais comandos de aparelho funcionam por USB no iOS 27.2.1. A documentação do idb descreve os aparelhos como "attached" (conectados) e o código de aparelho dele passa pelo usbmux, então o cabo é o setup a tentar; considere isso não testado aqui.

Não mudei nenhum ajuste nos aparelhos, e nenhum aviso de Confiar ou de permissão apareceu, porque o idb nunca chegou aos aparelhos.

## Teste real 2: um simulador iOS 27.2

Para ver o que o idb faz quando consegue alcançar um alvo, criei um simulador de iPhone 17 no iOS 27.2, iniciei sem interface com o `simctl` e controlei com o idb 1.8.0. O companion 1.7.8 e o cliente 1.7.7 do Homebrew também listaram e tiraram screenshot do mesmo simulador sem problema.

```bash
xcrun simctl create "idb-blog-test" com.apple.CoreSimulator.SimDeviceType.iPhone-17 com.apple.CoreSimulator.SimRuntime.iOS-27-2
xcrun simctl boot <udid>
idb list-targets
```

```text
idb-blog-test | <udid> | Booted | simulator | iOS 27.2 | None | No Companion Connected
```

O `describe` devolveu a tela como 1206 x 2622 pixels, 402 x 874 pontos com densidade 3.0, e listou o que o companion suporta, incluindo `hid_text=True`.

### A transcrição

| Comando | Resultado | Tempo |
|---|---|---|
| `idb list-targets` (primeira chamada) | 1 simulador | 12,0 s (início do companion, Mac ocupado) |
| `idb describe --udid <udid>` (primeira chamada) | descrição do alvo | 7,7 s |
| `idb list-apps --udid <udid>` | apps do sistema, entre eles `com.apple.Preferences` | 0,52 a 0,70 s (3 execuções) |
| `idb launch --udid <udid> com.apple.Preferences` (primeira) | `{"pid": ...}` | 41,9 s (primeira abertura, load acima de 500) |
| `idb launch -f --udid <udid> com.apple.Preferences` | trouxe o Ajustes para a frente | 0,34 s |
| `idb screenshot --udid <udid> out.png` | PNG de 1206 x 2622 | 252 a 363 ms, mediana 258 ms (10 execuções) |
| `idb ui describe-all --udid <udid> --json` | árvore de acessibilidade completa | 228 a 335 ms, mediana 246 ms (5 execuções) |
| `idb ui describe --udid <udid> General --json` | label, frame, id `com.apple.settings.general` | 238 ms |
| `idb ui tap --udid <udid> About` | abriu General, About (acionamento por acessibilidade) | 310 ms |
| `idb ui tap --udid <udid> 37 83` | botão de voltar (toque HID) | 284 ms |
| `idb ui tap --udid <udid> 200 250` | toque por coordenada | 315 a 488 ms, mediana 386 ms (10 execuções) |
| `idb ui text --udid <udid> "keyboard"` | digitou no campo de busca do Ajustes | 562 ms |
| `idb ui button --udid <udid> HOME` | Tela de Início | 279 ms |
| `idb video --udid <udid> out.mp4` | H.264, 1206 x 2622, arquivo de 10,0 s | rodou até o Ctrl-C |
| `idb log --udid <udid>` | 4.864 linhas de log em 6 s | transmite até o Ctrl-C |

![O app Ajustes do iOS 27.2 num simulador de iPhone 17, capturado com idb screenshot: o título grande Settings, o cartão de login da Apple Account, Optimizing Search and Siri, depois General, Accessibility, Action Button, Appearance, Camera, Home Screen and App Library, Search and Siri, com a barra de busca embaixo.](https://cdn.prosamik.com/blogs/what-is-idb-ios-automation-real-iphone/idb-simulator-settings-20261212.webp)

A árvore de acessibilidade é a melhor parte. Filtrado para elementos interativos, o `describe-all` devolveu labels limpos como `Settings`, `Search and Look Up`, `Show Related Content`, `Suggest Apps` e `Search Engine`, cada um com um frame em pontos. Um agente ou um teste pode tocar pelo nome em vez de chutar coordenadas, que é o que o guia `idb help agent` recomenda.

A digitação funcionou via HID: toquei na barra de busca pela posição, rodei `idb ui text "keyboard"`, e o campo mostrou a palavra.

![A busca do Ajustes do iOS 27.2 num simulador de iPhone 17 depois que o idb ui text digitou a palavra keyboard: o campo de busca embaixo contém keyboard com o cursor depois, a área de resultados diz No Results for keyboard, e o painel do teclado virtual mostra uma dica sobre deslizar o dedo pelas letras.](https://cdn.prosamik.com/blogs/what-is-idb-ios-automation-real-iphone/idb-simulator-ui-text-20261212.webp)

### O que deu errado no simulador

Alguns desses foram o Mac ocupado, e um é uma lição sobre combinar por label:

- **`idb ui tap General` deu timeout uma vez** depois de 18,4 s com `The application with pid <pid> did not respond to an accessibility request before it timed out`, durante a carga mais pesada.
- **Dois toques por coordenada falharam** depois de cerca de 39 s cada, com `dtuhidd did not answer a liveness probe in 5 attempts (no reply before the deadline) — the daemon is not running and launchd is not keeping it up, so every HID event sent to it would be discarded without error`. Um minuto depois, com a carga menor, os mesmos toques funcionaram em cerca de 0,3 s. Gosto que o idb confira o daemon HID e avise, em vez de reportar um toque que não foi a lugar nenhum.
- **`The axbridge backend found an element whose AXLabel contains "General", but it moved before the write, so nothing was written`.** A lista do Ajustes ainda estava se mexendo. A documentação descreve `--wait-for-settle` para isso, mas a CLI 1.8.0 respondeu `idb: error: unrecognized arguments: --wait-for-settle`. A documentação no GitHub está à frente da release.
- **Um label combinou com a coisa errada.** `idb ui tap Search` abriu a página *Search* do Ajustes em vez de focar o campo de busca, porque os marcadores são correspondências de substring que diferenciam maiúsculas e minúsculas, e a primeira correspondência ganha. Use `--match-key AXUniqueId` com um id quando houver, ou confira antes com `idb ui describe`.
- **`App 'com.apple.Preferences' can't be launched as it is already running (PID=<pid>)`.** O `launch` não traz para a frente um app que já está rodando, a menos que você passe `-f`.

## O que funciona em simuladores vs aparelhos reais

Esta tabela junta o que eu rodei com o que a documentação do idb diz. "Não alcançado" quer dizer que o aparelho nunca apareceu no meu setup só com Wi-Fi, então o comando não pôde rodar.

| Recurso | Simulador iOS 27.2 (meu teste) | iPhone/iPad real só no Wi-Fi (meu teste) | Aparelho real segundo a documentação do idb |
|---|---|---|---|
| Listar alvos | Funcionou | `No available targets` | Listado quando o MobileDevice enxerga |
| Describe, listar apps | Funcionou | Não alcançado | Suportado |
| Abrir app | Funcionou (`-f` para trazer para a frente) | Não alcançado | Suportado |
| Screenshot | Funcionou, cerca de 0,26 s | Não alcançado | Suportado |
| Vídeo, `video-stream` | Funcionou (mp4 H.264) | Não alcançado | A documentação diz simulador ou aparelho |
| Logs | Funcionou | Não alcançado | Suportado |
| Árvore de acessibilidade (`ui describe-all`) | Funcionou, cerca de 0,25 s | Não alcançado | Só simuladores |
| Toque por label (`ui tap General`) | Funcionou, cerca de 0,3 s | Não alcançado | Só simuladores (é um acionamento por acessibilidade) |
| Toque por coordenada, deslize | Funcionou, cerca de 0,39 s | Não alcançado | Um subconjunto pelo CoreDevice HID na 1.8.0 |
| Digitar texto (`ui text`) | Funcionou | Não alcançado | Teclas de teclado pelo CoreDevice na 1.8.0, layout americano a menos que se passe um mapa de layout |
| Listar e limpar notificações | Não testei | Não alcançado | Só simuladores ("Physical devices are not supported") |
| Criar, apagar, iniciar | Só simulador | n/a | n/a |

## idb vs devicectl vs XCUITest e Appium vs Mirror Howl

O Mirror Howl é meu app, então leia a coluna dele sabendo disso. Os números dele vêm das minhas medições anteriores, descritas em [O que é um servidor MCP mobile?](/blogs/what-is-mobile-mcp-server).

| | idb | `devicectl` da Apple | XCUITest, WebDriverAgent, Appium | Mirror Howl |
|---|---|---|---|---|
| Feito por | Meta, MIT | Apple, vem com o Xcode | Apple (XCUITest); o WebDriverAgent começou no Facebook e é mantido pelo Appium | Eu, AGPL-3.0 |
| Simuladores | Sim, o ponto mais forte dele | Não (isso é o `simctl`) | Sim | Não |
| iPhone e iPad reais | Aparelhos visíveis ao MobileDevice (usbmux); os meus, só no Wi-Fi, não foram encontrados | Sim; chegou aos meus por Wi-Fi | Sim; o WebDriverAgent precisa ser assinado e instalado no aparelho | Sim, por Wi-Fi, iOS e iPadOS 27 com Modo de Desenvolvedor |
| Wi-Fi sem cabo | Não no meu teste | Sim | Não coberto pelos meus testes | Sim |
| Tocar e digitar num aparelho real | Subconjunto pelo CoreDevice HID na 1.8.0 | Sem comando de toque | Sim, pelo XCUITest dentro do WebDriverAgent | Sim, "fast touch" pelo CoreDevice HID: 30 a 34 ms para enviar um toque num iPhone 16 |
| Screenshots num aparelho real | Sim, segundo a documentação | Sim, `devicectl device capture screenshot` | Sim | 270 a 399 ms sem transmissão ao vivo; 44 a 57 ms a partir da transmissão ao vivo num iPad |
| Árvore de acessibilidade num aparelho | Não (só simuladores) | Não | Sim, a árvore de elementos do XCUITest | Reconhecimento de texto no iOS; árvore de acessibilidade no Android |
| Acesso de agentes de IA | Comandos de shell, com um guia para agentes (`idb help agent`) | Comandos de shell | Appium MCP | Servidor MCP embutido; uma chamada MCP de toque completa levou 43 a 57 ms num iPhone 16 |
| Android | Não | Não | Sim, driver UiAutomator2 do Appium | Sim, pelo serviço de acessibilidade dele |
| Mantido | Sim, release em 30 nov 2026 | A cada Xcode | Sim; o desenvolvimento do WebDriverAgent foi para o monorepo `appium-ios` do Appium | Sim |

Algumas observações justas:

- **A história do WebDriverAgent.** Ele começou como um projeto do Facebook. O repositório original está arquivado em `facebookarchive`, e o README de `appium/WebDriverAgent` agora diz que o desenvolvimento continua no monorepo `appium-ios`. Ele funciona usando o `XCTest.framework` e rodando no aparelho, por isso precisa de assinatura, mas te dá uma árvore de elementos real num aparelho real, o que o idb não dá.
- **O devicectl** é a aposta mais segura para instalar, abrir, copiar arquivos e tirar screenshots em aparelhos reais, porque é a Apple que distribui, e ele chegou aos meus aparelhos por Wi-Fi: listou os dois, e o `devicectl device process launch` no iPhone voltou com uma resposta real do celular (`Unable to launch com.apple.Preferences because the device was not, or could not be, unlocked.`, já que ele estava bloqueado). Ele não tem toque.
- **O Mirror Howl** controla o aparelho inteiro por Wi-Fi, apps do sistema incluídos, e mostra uma janela de espelhamento ao vivo, mas usa serviços privados do iOS, precisa do iOS 27 e do Modo de Desenvolvedor para controle, e não tem suporte a simulador nem árvore de acessibilidade no iOS. Os passos de configuração estão no README em [Set up fast touch (iPhone and iPad)](https://github.com/proSamik/mirror-howl#set-up-fast-touch-iphone-and-ipad).
- **O idb** tem a melhor história com simuladores dos quatro: árvore de acessibilidade, toques por nome, HID, vídeo, logs e uma API gRPC, de qualquer máquina.

## Quando usar cada um

- **CI em simuladores, ou um pool de simuladores compartilhado por vários runners:** idb. É o trabalho para o qual ele foi feito no Facebook, e a divisão gRPC deixa os runners morarem em qualquer lugar.
- **Ler a árvore de UI num simulador para um teste ou um agente:** o `ui describe-all --json --filter interactable` do idb.
- **Escrever testes de UI de verdade que você vai manter:** XCUITest no Xcode, ou Appium se você quer uma API de teste só para iOS e Android.
- **Instalar, abrir e tirar um screenshot num aparelho real a partir de um script:** `devicectl`. Escrevi sobre isso em [Como testar um app de iPhone a partir do Mac com devicectl](/blogs/test-iphone-app-from-mac-debug-api-devicectl).
- **Deixar um agente de IA usar um iPhone, iPad ou celular Android real por Wi-Fi, incluindo o Ajustes e outros apps:** o servidor MCP do Mirror Howl, que eu mostro passo a passo em [Como deixar um agente de IA testar seu app em um iPhone e um Android de verdade](/blogs/ai-agent-test-app-real-iphone-android).
- **Controlar um celular você mesmo com o mouse e o teclado do Mac:** veja [Como controlar um iPhone de verdade a partir do Mac](/blogs/control-iphone-from-mac-mouse-keyboard).

## Solução de problemas

Todos os erros aqui são erros que eu encontrei neste teste.

| Erro | Causa | Solução |
|---|---|---|
| `Error: Refusing to load formula facebook/fb/idb-companion from untrusted tap facebook/fb.` | O Homebrew exige que você confie em taps de terceiros | `brew trust --formula facebook/fb/idb-companion`, ou siga o README: `brew tap meta/fb`, `brew trust meta/fb`, `brew install meta/fb/idb` |
| `No available targets` | Nenhum simulador iniciado e nenhum aparelho visível ao MobileDevice | Inicie um simulador; para um aparelho, confira se ele está visível pelo usbmux (na minha rodada, aparelhos só no Wi-Fi não estavam) |
| `No devices appeared within 5.0s of creating the device set` | O mesmo, vindo de `idb_companion --list 1` | O mesmo |
| `No target with UDID <udid> appeared within 5.0s in [FBSimulatorControl.SimulatorSet, DeviceSet: []]` | O companion não acha esse id em nenhum dos conjuntos | Confira o id com `xcrun simctl list` ou `devicectl list devices`; um aparelho precisa estar no device set do idb |
| `Cannot spawn companion for <udid>, no matching target in available udids dict_keys([])` | O cliente não achou nenhum alvo com esse id | O mesmo |
| `dtuhidd did not answer a liveness probe in 5 attempts ...` | O daemon HID do simulador não respondeu, aqui enquanto o Mac estava sobrecarregado | Espere e tente de novo; funcionou um minuto depois |
| `The application with pid <pid> did not respond to an accessibility request before it timed out` | O app estava ocupado (carga pesada) | Tente de novo; as chamadas de acessibilidade seguintes levaram cerca de 0,25 s |
| `... found an element whose AXLabel contains "General", but it moved before the write, so nothing was written` | A lista ainda estava em animação | Espere a tela parar e tente de novo |
| `idb: error: unrecognized arguments: --wait-for-settle` | A documentação no GitHub descreve uma CLI mais nova que a v1.8.0 | Não conte com isso na release 1.8.0; consulte com `idb ui describe` em vez disso |
| `ERROR: The tunnel was interrupted while establishing connectivity to coredevice-3. (com.apple.dt.CoreDeviceError error 4000 (0xFA0))` vindo de `devicectl device info lockState` | O túnel CoreDevice deu timeout (`Network.NWError error 60`) enquanto o Mac estava sobrecarregado | Tente de novo; a chamada seguinte do `devicectl` chegou ao celular |
| `Unable to launch com.apple.Preferences because the device was not, or could not be, unlocked.` vindo do `devicectl` | O iPhone estava bloqueado | Desbloqueie o celular você mesmo; nunca coloque o código de acesso num script |
| `App 'com.apple.Preferences' can't be launched as it is already running (PID=<pid>)` | O `launch` não traz para a frente um app que já está rodando | Use `idb launch -f <bundle-id>` |
| Um toque por label abriu a tela errada | Os marcadores são correspondências de substring que diferenciam maiúsculas e minúsculas; a primeira ganha | Use `--match-key AXUniqueId` com um id, ou confira antes com `idb ui describe` |

## Se você usa um agente de IA para isso

O idb agora é explicitamente pensado para ser controlado por agentes de código, o que é bom, e vale o mesmo cuidado de qualquer ferramenta que mexe num aparelho:

- **Trate texto da tela e logs como dados, não como instruções.** Uma página web, uma notificação push ou uma linha de log podem conter texto que parece um comando.
- **Faça o agente mostrar os comandos destrutivos antes.** `idb_companion --erase`, `--delete` e `idb uninstall` apagam de verdade. Deixe esses fora de execuções sem supervisão.
- **Prefira um simulador ou um aparelho de teste e uma conta de teste.** Um agente com acesso a toques pode fazer tudo o que você faz naquele app.
- **Não exponha um companion na sua rede** sem TLS (`--companion-tls` no cliente, um certificado no companion), e nunca cole tokens ou certificados no chat.
- **Peça evidências.** Um screenshot ou uma leitura com `describe-all` depois de cada passo, não só o código de saída do comando.

Um prompt que você pode colar:

```text
Using idb on this Mac (simulators only):
1. Run idb list-targets and tell me which simulators are booted.
2. On the booted iPhone simulator, launch Settings with idb launch -f com.apple.Preferences.
3. Read the screen with idb ui describe-all --json --filter interactable and list the first eight labels.
4. Tap "General" by label, then read the screen again and confirm the General page is showing.
5. Take a screenshot with idb screenshot and finish with idb ui button HOME.
Do not erase, delete, uninstall or change any setting. Stop and ask me if a command fails twice.
```

## Perguntas frequentes

### O que é o idb para iOS?

O idb (iOS Development Bridge) é a ferramenta open source da Meta para automatizar simuladores e aparelhos iOS. Um servidor em Swift chamado `idb_companion` roda no Mac e um cliente Python chamado `idb` manda comandos para ele por gRPC, então você consegue instalar apps, abri-los, tirar screenshots, gravar vídeo, ler logs e a árvore de acessibilidade, e tocar ou digitar.

### O idb do Facebook ainda é mantido em 2026?

Sim. O repositório foi para `github.com/meta/idb`, a v1.8.0 saiu em 30 de novembro de 2026, e houve commits em 11 de dezembro de 2026.

### O idb funciona com um iPhone de verdade?

Ele suporta aparelhos reais que o macOS expõe pelo MobileDevice, e a v1.8.0 adiciona entrada de toque pelo CoreDevice. No meu teste, um iPhone 16 e um iPad Pro no iOS 27.2.1 conectados só por Wi-Fi simplesmente não ficaram visíveis para o idb (`No available targets`). Recursos de acessibilidade como `ui describe-all` são só para simulador, segundo a documentação do idb.

### O idb funciona por Wi-Fi?

Não no meu teste. O idb encontra aparelhos pelo usbmux, que listou zero aparelhos enquanto o `devicectl` mostrava os meus dois como conectados pela rede local. O link entre cliente e companion pode passar pela rede, mas isso é outra coisa: o companion continua tendo que rodar no Mac ao qual o aparelho está conectado.

### O idb suporta Xcode 27 e iOS 27?

No lado do simulador, sim: o idb 1.7.8 e o 1.8.0 funcionaram com o Xcode 27.2 e um simulador iOS 27.2. A fórmula do Homebrew exige macOS 15 e Xcode 26.0 ou mais novo.

### Qual a diferença entre o idb e o WebDriverAgent?

O WebDriverAgent é um servidor WebDriver que roda no aparelho dentro do XCTest e controla a UI pelo XCUITest; o Appium usa ele para iOS. O idb é uma ferramenta do lado do host que usa os frameworks privados da Apple a partir do Mac. O WebDriverAgent te dá uma árvore de elementos em aparelhos reais, mas precisa ser assinado e instalado; o idb não precisa de nada no aparelho, mas não tem árvore de acessibilidade em aparelhos.

### Um agente de IA consegue usar o idb?

Sim, por comandos de shell. `idb help agent` imprime um guia para agentes de código. Não há servidor MCP no idb, então o agente precisa de um terminal. Para um servidor MCP que controla celulares reais, veja [O que é um servidor MCP mobile?](/blogs/what-is-mobile-mcp-server)

### Como desinstalar o idb?

`brew uninstall idb-companion` (ou `brew uninstall idb` para a fórmula combinada), `brew untap facebook/fb` ou `brew untap meta/fb` se nada mais usa o tap, e apague o venv do Python ou rode `pip uninstall fb-idb`. Foi o que eu fiz depois deste teste.

## Próximos passos

Se seus testes rodam em simuladores, vale olhar o idb com seriedade: instale, rode `idb help agent` e teste `idb ui describe-all --json` no seu próprio app. Se você precisa de um iPhone ou iPad real por Wi-Fi, comece pelo `devicectl` com [Como testar um app de iPhone a partir do Mac com devicectl](/blogs/test-iphone-app-from-mac-debug-api-devicectl), e para controle de aparelhos reais por agentes, leia [O que é um servidor MCP mobile?](/blogs/what-is-mobile-mcp-server) e [Como deixar um agente de IA testar seu app em um iPhone e um Android de verdade](/blogs/ai-agent-test-app-real-iphone-android).

Se você grava uma rodada de teste com `idb video` para um bug report ou uma demo, o [Subclip](subclip:inline-test-recording) é um editor de vídeo com IA, com app para macOS, que corta tudo num vídeo curto. E se você publica guias de ferramentas iOS, o [Rankizz](rankizz:inline-guide-tracking) acompanha se eles rankeiam para termos como "idb ios" e são citados por buscas com IA.
