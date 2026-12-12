---
title: O que é um servidor MCP mobile? Deixe agentes de IA usarem um iPhone, iPad e Android de verdade
seoTitle: O que é um servidor MCP mobile? Agentes de IA no celular
description: Um servidor MCP mobile dá a agentes de IA ferramentas para ver e tocar num celular de verdade. Veja como funciona, as 29 ferramentas e tempos medidos num iPad e num Android.
category: Servidores MCP
publishedAt: 2026-12-12T10:40:00+05:30
updatedAt: 2026-12-12T10:40:00+05:30
order: 159
readTime: 15 min
primaryKeyword: servidor mcp mobile
keywords: [servidor mcp mobile, servidor mcp para iphone, servidor mcp ios aparelho real, servidor mcp android, agente de ia controlar celular, servidor mcp ipad, appium mcp vs, alternativa ao mobile-mcp, mirror howl mcp, claude code iphone]
related: [ai-agent-test-app-real-iphone-android, add-mcp-server-cursor-claude-code-codex-vscode, swift-ios-app-mcp-server-wifi, control-iphone-from-mac-mouse-keyboard]
subclipBlurb: O Subclip é um editor de vídeo com IA com app para macOS e ferramentas MCP, então as capturas e gravações de tela que um agente faz no celular viram um vídeo de demo.
rankizzBlurb: O Rankizz acompanha se a documentação do seu servidor MCP rankeia no Google e é citada por buscas com IA, com app web, API REST e servidor MCP.
---

Um servidor MCP mobile é um servidor Model Context Protocol cujas ferramentas agem num celular ou tablet: tirar uma captura de tela, ler o texto da tela, tocar, deslizar, digitar, abrir um app, apertar Home. Um agente de IA como Claude Code, Codex ou Cursor se conecta a ele como a qualquer outro servidor MCP e passa a usar um iPhone, iPad ou celular Android de verdade do jeito que você usaria, uma olhada e um toque de cada vez.

Este guia explica como ele funciona usando o servidor MCP embutido no [Mirror Howl](https://github.com/proSamik/mirror-howl), meu próprio app open source para Mac (AGPL-3.0) que espelha e controla celulares e tablets. Você pode usar a mesma janela do aparelho na mão, bem parecido com o Espelhamento do iPhone da Apple, mas também para iPad e Android; o controle no Android não precisa de Opções do desenvolvedor nem de Depuração USB, enquanto o controle no iPhone e no iPad precisa do Modo de Desenvolvedor no iOS ou iPadOS 27. Listo as 29 ferramentas direto do servidor rodando, mostro chamadas reais com tempos medidos num iPad Pro e num celular Android realme, e comparo com o Appium MCP, o mobile-mcp e o servidor MCP do Maestro, que seguem caminhos diferentes. A [página do projeto Mirror Howl](/projects/mirror-howl) reúne capturas de tela, recursos e todos os downloads num lugar só.

```app-card
mirror-howl
```

![Um iPad Pro espelhado num Mac numa janela do Mirror Howl no formato do iPad, com uma borda preta fina, mostrando o app Calculadora na horizontal, e a barra de ferramentas da janela no canto superior direito: Home, App Switcher, Spotlight, Rotate, Screenshot, o seletor Screen e Camera e um menu de mais opções.](https://cdn.prosamik.com/portfolio/projects/mirror-howl/mac-ipad-window.webp)

![Diagrama: um servidor MCP mobile. Um agente de IA (Claude Code, Codex, Cursor, VS Code ou Claude Desktop) envia JSON-RPC por HTTP ao servidor MCP dentro do app do Mac em 127.0.0.1:48300/mcp, com bearer token e 29 ferramentas. Para iPhone e iPad, o servidor usa o túnel do CoreDevice pelo Wi-Fi (toque rápido via Indigo HID, mais os serviços de apps, área de transferência e captura de tela) para chegar a um aparelho com iOS ou iPadOS 27 e Modo de Desenvolvedor. Para Android, ele envia mensagens de controle de 0x60 a 0x67 pela conexão TCP do app até o serviço de acessibilidade no app. A transmissão da tela (ReplayKit ou MediaProjection) envia vídeo UDP assinado por AWDL ou pelo roteador ao receptor de vídeo do Mac, que guarda o quadro mais novo para capturas de tela em cerca de 50 ms e alimenta o reconhecimento de texto (Vision) para get_ui_tree e tap_element.](https://cdn.prosamik.com/blogs/what-is-mobile-mcp-server/mobile-mcp-architecture-20261212.webp)

## Resposta rápida

- **O que é:** um servidor MCP cujas ferramentas são ações no celular (captura de tela, ler texto, tocar, deslizar, digitar, abrir app, Home). O agente decide o que fazer; o servidor faz no aparelho e devolve o resultado.
- **Por que importa:** agentes conseguem testar seu app, reproduzir um bug, preencher um formulário ou conferir um ajuste num aparelho real, e não só num simulador.
- **Como o Mirror Howl faz:** o app do Mac roda o servidor em `http://127.0.0.1:48300/mcp` com um bearer token. iPhone e iPad são controlados pelos serviços de desenvolvedor CoreDevice do iOS 27 (nenhum app seu para mudar, nada extra no aparelho além do app Mirror Howl). O Android é controlado pelo serviço de acessibilidade do app Mirror Howl.
- **Para conectar:** em Settings, Agent, o Mirror Howl tem um botão Connect para Claude Code, Codex, Claude Desktop, Cursor e VS Code. Na mão, para o Claude Code:

```bash
claude mcp add --transport http --scope user mirror-howl http://127.0.0.1:48300/mcp --header "Authorization: Bearer <token>"
```

- **Medido aqui:** um toque levou de 30 a 34 ms para ser enviado ao iPad (20 toques, mediana de 32 ms) e de 46 a 116 ms como round trip MCP completo (mediana de 50 ms). Uma captura de tela do stream ao vivo levou de 44 a 57 ms. Detalhes abaixo.

## Onde eu testei

| Item | Valor |
|---|---|
| Mac | MacBook Air (Mac14,2), macOS 27.2.1 |
| iPad | iPad Pro de 11 polegadas (M4), iPadOS 27.2.1, Modo de Desenvolvedor ativado |
| iPhone | iPhone 16, iOS 27.2.1 (só tempo de toque) |
| Android | realme narzo N53, Android 15, controle do Mirror Howl ligado |
| Servidor | Mirror Howl 0.4.0, servidor MCP `mirror-howl` 0.4.0 |
| Cliente | um pequeno script Python enviando JSON-RPC, e o Claude Code 2.1.346 |
| Rede | Wi-Fi de casa; iPad no link ponto a ponto direto quando o teste começou |
| Placeholders | `<token>`, `<device-id>` |

Todos os números são o tempo real de uma requisição HTTP, medido no cliente, a menos que a linha diga que vieram do próprio log do Mirror Howl.

## O que um servidor MCP mobile faz

MCP é um protocolo JSON-RPC: o cliente envia `initialize`, pede as ferramentas com `tools/list` e chama `tools/call` com um nome e argumentos. O trabalho de um servidor MCP mobile é transformar essas chamadas em input real num celular e dar ao agente um jeito de ver o resultado.

Três coisas definem se ele é bom:

1. **Como ele vê a tela.** A captura de tela é o que o agente olha. Uma lista de elementos da tela com posições poupa o agente de adivinhar coordenadas. Alguns servidores leem a árvore de acessibilidade; outros rodam reconhecimento de texto na captura.
2. **Como ele envia input.** Por um framework de teste (o WebDriverAgent do XCUITest, o UiAutomator2), por um serviço da plataforma (o serviço de acessibilidade do Android) ou por serviços de desenvolvedor do sistema.
3. **Como ele se conecta.** Cabo USB ou Wi-Fi, um aparelho ou vários, simulador ou hardware real.

Quem pensa é o agente: ele lê a captura, decide tocar em "General", confere se a tela seguinte apareceu. O trabalho do servidor é deixar cada um desses passos rápido e honesto sobre o que aconteceu.

## O servidor MCP do Mirror Howl, direto do servidor

O servidor vem dentro do app do Mac. Ele fala Streamable HTTP com respostas JSON simples, escuta só em `127.0.0.1` e exige um bearer token. O JSON-RPC é tratado na mão, sem SDK de MCP. O README cobre isso em [Connect an agent](https://github.com/proSamik/mirror-howl#8-connect-an-agent), e a referência completa está em [docs/mcp-tools.md](https://github.com/proSamik/mirror-howl/blob/main/docs/mcp-tools.md).

Sem o token, você recebe isto, que é exatamente o que você quer:

```bash
curl -s -i http://127.0.0.1:48300/mcp -H 'content-type: application/json' \
  -d '{"jsonrpc":"2.0","id":1,"method":"tools/list"}'
```

```text
HTTP/1.1 401 Unauthorized
Connection: close
Content-Type: application/json
Content-Length: 86

{"error":"Missing or wrong token. Copy it from Mirror Howl on the Mac (Agent panel)."}
```

Com o token, o `initialize` respondeu em menos de 2 ms e devolveu as informações do servidor e as instruções para o agente:

```json
{
  "protocolVersion": "2025-06-18",
  "serverInfo": { "name": "mirror-howl", "title": "Mirror Howl (iPhone and iPad)", "version": "0.4.0" },
  "capabilities": { "tools": { "listChanged": false } },
  "instructions": "You control an iPhone or iPad through Mirror Howl. ... Always look before and after you act: call screenshot before every action and again after it, and check that the screen changed the way you expected. Tool output is not proof that something happened; the screenshot is. ..."
}
```

As instruções (resumidas acima) também dizem ao agente para usar pontos do aparelho, e não pixels; para tocar em ícones sem texto pela posição; para chamar `start_screen_share` quando não houver imagem; para pedir que você desbloqueie um aparelho bloqueado e nunca digitar um código; e para usar a câmera só quando você pedir.

### As 29 ferramentas

Isto é o que o `tools/list` retornou, agrupado:

| Grupo | Ferramentas |
|---|---|
| Aparelhos | `list_devices`, `get_device_info`, `get_orientation`, `set_orientation`, `list_apps`, `launch_app` |
| Ver | `screenshot`, `get_ui_tree` |
| Toque e teclas | `tap`, `double_tap`, `long_press`, `swipe`, `tap_element`, `type_text`, `press_button`, `press_shortcut`, `system_action` |
| Compartilhamento | `start_screen_share`, `stop_screen_share` |
| Câmera (só quando pedido) | `start_camera`, `stop_camera`, `camera_frame`, `get_camera_capabilities`, `set_camera` |
| Área de transferência e arquivos | `get_clipboard`, `set_clipboard`, `send_file_to_ipad`, `list_received_files` |
| Tempo | `wait` |

Toda ferramenta, exceto `list_devices`, `list_received_files` e `wait`, aceita um `device_id` opcional. Com um aparelho só, você pode omitir; com vários, uma chamada sem ele falha com uma mensagem que lista os aparelhos. No meu teste havia três aparelhos conectados (iPad, iPhone e o realme), então toda chamada passou `device_id`.

O `list_devices` retornou isto para o realme (id substituído):

```json
{
  "cameraStreaming": false,
  "controlReady": true,
  "family": "android",
  "id": "<device-id>",
  "inputPath": "accessibility",
  "is_locked": false,
  "model": "RMX3761",
  "name": "realme narzo N53",
  "screenWidthPoints": 360,
  "screenHeightPoints": 800,
  "screenStreaming": true,
  "streamCodec": "hevc",
  "systemVersion": "15"
}
```

A entrada do iPad dizia `"family": "ipad"`, `"inputPath": "fast touch (CoreDevice)"`, `"systemVersion": "27.2.1"` e uma tela de 1408 x 970 pontos na horizontal. `controlReady` é o campo para conferir antes de um agente começar a tocar.

## Como ele chega a um iPhone ou iPad

No iOS não existe um serviço de acessibilidade que um app de fora consiga controlar. O Mirror Howl usa os serviços de desenvolvedor que o iOS e o iPadOS 27 expõem pelo CoreDevice, a mesma família que o Xcode usa, através do túnel que o macOS já mantém com um aparelho pareado:

- **Input ("fast touch", toque rápido)**: eventos de digitalizador e de botão Indigo HID em `com.apple.coredevice.hid.indigo`. Toques, deslizes, toques longos, Home e digitação por teclado físico.
- **Apps**: `com.apple.coredevice.appservice` abre apps pelo bundle id e lista os apps.
- **Captura de tela reserva**: `com.apple.coredevice.screencaptureservice` quando não há stream ao vivo.
- **Área de transferência, estado de bloqueio, orientação, rotação**: serviços próprios no mesmo túnel.

A tela em si vem da extensão de transmissão do Mirror Howl (ReplayKit) como vídeo ao vivo, então um `screenshot` normalmente é só o quadro decodificado mais recente. `get_ui_tree` e `tap_element` rodam o reconhecimento de texto do Vision da Apple nesse quadro.

Isso importa para o que você precisa: iOS ou iPadOS 27, Modo de Desenvolvedor ativado e o aparelho pareado com o Mac (conecte uma vez por cabo e confie no Mac). Também importa para o risco: **são serviços privados e não documentados.** A Apple pode mudá-los em qualquer versão; o README diz isso em [Limitations](https://github.com/proSamik/mirror-howl#limitations). O trabalho de protocolo segue o pymobiledevice3 e está descrito em [docs/coredevice-hid.md](https://github.com/proSamik/mirror-howl/blob/main/docs/coredevice-hid.md).

## Como ele chega a um celular Android

O Android tem um jeito oficial de um app fazer gestos: um serviço de acessibilidade. O app Android do Mirror Howl inclui um, que você liga uma vez em Configurações, Acessibilidade (apps instalados por sideload esbarram antes no bloqueio de "configuração restrita" do Android; veja [a correção](/blogs/fix-android-restricted-setting-accessibility-sideloaded-app)). O Mac envia toques, gestos, Home, Voltar, Recentes e texto pela conexão do próprio app (mensagens `0x60` a `0x67` em [docs/android.md](https://github.com/proSamik/mirror-howl/blob/main/docs/android.md)).

No Android, o `get_ui_tree` pede ao app os elementos reais de acessibilidade em vez de rodar reconhecimento de texto, e é por isso que a saída inclui ids de view como `status_bar` e `recycler_view` ao lado do texto visível. A [seção Android](https://github.com/proSamik/mirror-howl#android) do README tem o setup.

## Medido: chamadas reais de ferramentas num iPad e num realme

### iPad Pro, iPadOS 27.2.1

| Ferramenta | Chamadas | Tempo | Observações |
|---|---|---|---|
| `list_devices` | 1 | 19 ms | só estado do Mac |
| `screenshot` (stream ao vivo) | 10 | 44 a 57 ms | PNG, 1024 px de largura por padrão |
| `screenshot` (ainda sem stream) | 1 | 5,054 ms | primeira chamada, captura de tela do CoreDevice |
| `tap` | 20 | 46 a 116 ms, mediana de 50 ms | round trip MCP completo |
| `tap`, pelo log do Mirror Howl | 20 | 30 a 34 ms, mediana de 32 ms | "input tap via coredevice in 31 ms" |
| `system_action` home | 5 | 65 a 81 ms | toque rápido |
| `press_button` home | 3 | 64 a 72 ms | toque rápido |
| `launch_app` Settings | 8 | 68 a 199 ms | serviço de apps |
| `list_apps` | 1 | 246 ms | serviço de apps |
| `get_orientation` | 1 | 110 ms | SpringBoard |
| `get_ui_tree` | 5 | 251 a 292 ms | Vision, depois do aquecimento |
| `tap_element` | 5 | 276 a 392 ms | reconhecimento de texto e depois um toque |

No iPhone 16, medi só toques: 20 toques levaram de 30 a 34 ms cada para serem enviados (mediana de 31 ms, pelo log) e de 43 a 57 ms como round trip (mediana de 45.5 ms). Quatro capturas de tela sem stream ao vivo levaram de 270 a 399 ms pelo serviço de captura de tela do CoreDevice.

O número do toque é o que as pessoas perguntam, e ele bate com o número do próprio projeto, de 30 a 33 ms para um toque com 30 ms de pressão. A diferença entre 32 ms e 50 ms é o HTTP, o JSON e a fila do app do Mac.

### realme narzo N53, Android 15

| Ferramenta | Chamadas | Tempo |
|---|---|---|
| `screenshot` | 18 | 70 a 642 ms (a maioria de 90 a 340 ms) |
| `tap` | 10 | 125 a 241 ms |
| `system_action` home | 7 | 41 a 217 ms |
| `tap_element` | 2 | 199 a 239 ms |
| `get_ui_tree` | 4 | 206 a 365 ms |
| `swipe` (gesto de 300 ms) | 2 | 448 a 647 ms |

O Android é mais lento por chamada porque toda ação passa pelo roteador Wi-Fi até o celular, e o serviço de acessibilidade responde quando o gesto termina. As notas do projeto registram 56 ms para Home e 121 ms para o App Switcher neste celular; minhas chamadas de Home variaram de 41 a 217 ms numa rede mais cheia, com outros agentes usando o mesmo Mac.

### Como é uma chamada

Aqui está um `get_ui_tree` real do iPad na página Settings, General, resumido:

```text
37 text items on screen (read with text recognition). Format: "text" frame=(x,y,w,h) center=(x,y), in device points.
"General" frame=(358.1,223.1,98.2,22.5) center=(407.3,234.3)
"About" frame=(403.0,378.1,59.6,19.4) center=(432.8,387.8)
"Software Update" frame=(403.2,433.6,157.6,20.7) center=(482.0,444.0)
```

E o toque que veio depois:

```text
[tap_element] 276 ms
Tapped "About" at (432.8, 387.8). (via fast touch (CoreDevice)) Take a screenshot to check the result.
```

![O app Ajustes de um iPad Pro na página Geral, como o agente viu pela ferramenta de captura de tela do MCP: a barra lateral com Airplane Mode, Wi-Fi, Bluetooth e General selecionado, e o painel direito listando About, Software Update, iPad Storage, AppleCare and Warranty, AirDrop e mais. O nome da conta e a rede Wi-Fi estão pixelados.](https://cdn.prosamik.com/blogs/what-is-mobile-mcp-server/ipad-settings-general-via-mcp-20261212.webp)

## O que deu errado no meu teste (e o que isso ensina)

Aparelhos reais são mais bagunçados que simuladores. Três coisas aconteceram enquanto eu media:

- **O reconhecimento de texto falhou por um tempo.** Por cerca de 12 minutos, todo `get_ui_tree` e `tap_element` no iPad retornou `Text recognition failed: the text recognition helper did not answer in 20 s`, e o log do Mac dizia `text recognition failed in the app (... TextRecognition.CRImageReaderError error 1.)`. Toques, capturas de tela e abertura de apps continuaram funcionando. Um teste avulso do Vision na mesma captura pela linha de comando levou 99 segundos na primeira vez e 154 ms depois disso, então o reconhecedor de texto do sistema estava demorando para carregar. Depois que o app do Mac foi atualizado e reiniciado, o primeiro `get_ui_tree` levou 43.6 s e os seguintes de 251 a 292 ms. Enquanto a leitura de texto está fora do ar, o agente ainda consegue olhar a própria captura e tocar pela posição, que é o que as instruções do servidor mandam fazer com ícones de qualquer jeito.
- **O `start_screen_share` levou 45 s.** O log mostra que a folha de compartilhamento apareceu depois de 2.2 s e foi tocada 10 ms depois, e a transmissão conectou cerca de 3.5 s depois disso. A ferramenta só retornou aos 44.9 s, durante o mesmo problema de reconhecimento de texto, e o painel de compartilhamento do iOS continuou na tela depois. Um `system_action` home resolveu.
- **O `launch_app` no Android disse que o controle estava desligado** ("Control is off on realme narzo N53. Turn on control on the phone ...") enquanto Home, toques e deslizes pelo mesmo serviço de acessibilidade funcionavam. Tocar no ícone do app pelo nome com `tap_element` abriu as Configurações no lugar.

Nada disso é incomum em automação de aparelhos, e é por isso que o servidor manda os agentes tirarem uma captura depois de cada ação em vez de confiar na resposta de uma ferramenta.

## Servidores MCP mobile comparados

Existem vários jeitos de dar um celular a um agente. Estes são os principais, com o que a própria documentação de cada um diz:

| | Mirror Howl MCP | Appium MCP | mobile-mcp | Maestro MCP |
|---|---|---|---|---|
| Mantenedor | Eu (open source, AGPL-3.0) | Time do Appium (ferramenta oficial) | mobile-next (open source) | Maestro (embutido na CLI) |
| iOS | iPhone e iPad reais, iOS 27 com Modo de Desenvolvedor | Aparelhos reais e simuladores via XCUITest | Simuladores e aparelhos reais | Simuladores |
| Android | Celulares e tablets reais, Android 10+ | Via UiAutomator2 | Emuladores e aparelhos reais | Emuladores e aparelhos físicos |
| Conexão | Wi-Fi (iOS: túnel do CoreDevice, Android: seu Wi-Fi) | Sessão do Appium (USB ou rede, conforme o driver) | `adb` e USB para aparelhos reais | Aparelhos locais |
| Lê a tela | iOS: reconhecimento de texto no quadro ao vivo; Android: árvore de acessibilidade | Page source do driver | Árvore de acessibilidade, capturas como reserva | `inspect_screen`, capturas de tela |
| No aparelho | App Mirror Howl | WebDriverAgent no iOS (precisa de provisioning profile) | Driver da plataforma | Driver do Maestro |
| Também | Janela de espelhamento ao vivo, câmera e uma webcam no Mac (Mirror Howl Camera), arquivos nos dois sentidos, área de transferência | API de teste completa do Appium | Ferramentas multiplataforma para agentes | Roda flows YAML do Maestro |
| Transporte | Streamable HTTP em 127.0.0.1 com token | stdio (`npx appium-mcp`) | stdio | stdio (`maestro mcp`) |

Observações justas sobre cada um:

- **Appium MCP** é o mais completo se você já escreve testes com Appium, e funciona em simuladores e aparelhos reais nas duas plataformas. Num iPhone real, o driver XCUITest instala o WebDriverAgent, que "precisa ter um provisioning profile válido para poder ser instalado", e você liga o Modo de Desenvolvedor e o "Enable UI Automation" (Ativar automação da interface).
- **mobile-mcp** lê "a árvore de acessibilidade nativa (sem modelo de visão, sem tokens de imagem)", o que dá aos agentes elementos estruturados no iOS, onde o Mirror Howl só tem reconhecimento de texto. O README dele lista simuladores, emuladores e aparelhos reais.
- **Maestro MCP** vem com a CLI do Maestro e roda os flows YAML dele, o que é prático quando você já tem testes no Maestro. A documentação do Maestro fala em "suporte completo a simuladores" no iOS, e emuladores e aparelhos físicos no Android.
- **Mirror Howl** é sem fio, controla o aparelho inteiro (apps do sistema e Ajustes inclusos, não só o seu app) e vem com uma janela de espelhamento ao vivo que você pode assistir enquanto o agente trabalha. Os contras são os serviços privados do iOS, o iOS 27 como mínimo para controle e o reconhecimento de texto em vez de uma árvore de acessibilidade no iOS. Fora do trabalho com agentes, o mesmo app transmite a câmera do aparelho para o Mac e oferece ela ao Zoom, ao FaceTime ou ao OBS como **Mirror Howl Camera**, que continua rodando enquanto a tela é compartilhada, e move arquivos, links e texto nos dois sentidos entre o Mac e o aparelho ([Camera](https://github.com/proSamik/mirror-howl#camera), [File sharing](https://github.com/proSamik/mirror-howl#file-sharing)).

Se você mesmo constrói um app iOS e quer que ele exponha o próprio estado para um agente, outro caminho é um servidor MCP dentro do seu app; escrevi sobre isso em [um servidor MCP dentro de um app iOS em Swift pelo Wi-Fi](/blogs/swift-ios-app-mcp-server-wifi).

## Configure em cinco minutos

1. **Instale o app do Mac** pela [release mais recente](https://github.com/proSamik/mirror-howl/releases/latest) (`Mirror-Howl-<version>.dmg`, notarizado) e permita o acesso à Rede Local.
2. **Instale o app do aparelho.** iPhone e iPad: [TestFlight](https://testflight.apple.com/join/3zDd4t7f) ou o `.ipa` para sideload. Android: o `.apk` da mesma release. Veja [Install](https://github.com/proSamik/mirror-howl#install).
3. **Pareie** com o QR code ou o código de 6 dígitos ([Pair](https://github.com/proSamik/mirror-howl#4-pair)).
4. **Para controlar iPhone e iPad,** ligue o Modo de Desenvolvedor e confira se o aparelho está pareado com o Mac (conecte uma vez por cabo e confie no Mac). Em Settings, Control deve aparecer "Fast touch (CoreDevice)". No Android, ligue o Mirror Howl em Configurações, Acessibilidade.
5. **Conecte seu agente** em Settings, Agent, e clique em **Test**. No meu setup ele respondeu "Works: Claude Code can use 29 Mirror Howl tools."

![O painel Settings, Agent do Mirror Howl num Mac: servidor MCP rodando em http://127.0.0.1:48300/mcp, uma linha dizendo que mirror-howl-connection-test está conectado com a última ferramenta launch_app, e a lista Connect AI tools com o Claude Code conectado e a mensagem Works: Claude Code can use 29 Mirror Howl tools, enquanto Codex, Claude Desktop, Cursor e VS Code mostram Not connected com botões Connect.](https://cdn.prosamik.com/blogs/what-is-mobile-mcp-server/mirror-howl-agent-settings-test-20261212.webp)

O Claude Code então lista o servidor como conectado:

```bash
claude mcp list
```

```text
mirror-howl: http://127.0.0.1:48300/mcp (HTTP) - ✔ Connected
```

Os botões Connect e os arquivos de configuração que eles escrevem estão explicados em [Como adicionar um botão Connect de um clique para Claude Code, Codex, Cursor e VS Code](/blogs/add-mcp-server-cursor-claude-code-codex-vscode).

Para clientes MCP que só iniciam comandos locais (stdio), o repositório tem um proxy sem dependências, `mcp/mirror-howl-mcp.mjs` (Node 18 ou posterior):

```bash
claude mcp add mirror-howl -e MIRROR_HOWL_TOKEN=<token> -- node /path/to/mirror-howl/mcp/mirror-howl-mcp.mjs
```

## Solução de problemas

| Erro ou sintoma | Causa | Correção |
|---|---|---|
| `{"error":"Missing or wrong token. Copy it from Mirror Howl on the Mac (Agent panel)."}` (HTTP 401) | Sem token ou com um token antigo | Copie a linha em Settings, Agent, ou clique em Update ao lado da ferramenta |
| `Text recognition failed: the text recognition helper did not answer in 20 s` | O reconhecedor de texto da Apple está lento ou falhando no app do Mac | Siga com capturas de tela e toques pela posição; no meu teste ele voltou depois que o app reiniciou |
| `Text recognition failed: The operation couldn't be completed. (TextRecognition.CRImageReaderError error 1.)` | O mesmo | O mesmo |
| `Screenshot from the device's screen capture (no live stream).` e uma primeira captura lenta | O compartilhamento não está rodando | Chame `start_screen_share`, ou toque em Start Sharing no app do aparelho |
| `Control is off on realme narzo N53. Turn on control on the phone ...` | Serviço de acessibilidade do Android desligado, ou o Android bloqueou | Ligue o Mirror Howl em Acessibilidade; se estiver ligado e o erro continuar, veja [a correção da configuração restrita](/blogs/fix-android-restricted-setting-accessibility-sideloaded-app). No meu teste, tocar no ícone do app com `tap_element` funcionou quando o `launch_app` deu esse erro |
| `Fast touch isn't ready for iPad: Connecting to iPad` | O túnel do CoreDevice ainda está abrindo | Espere um segundo e tente de novo; confira Settings, Control |
| Uma chamada sem `device_id` falha e lista os aparelhos | Mais de um aparelho conectado | Passe o `device_id` do `list_devices` |

## Segurança

Um servidor MCP mobile consegue fazer tudo o que você faz no celular, inclusive nos seus apps de banco e de mensagens. Tranque tudo:

- **Loopback e um token.** O servidor do Mirror Howl só escuta em `127.0.0.1`, e toda requisição precisa do bearer token. Não cole o token em chats, issues ou repositórios; **New Token** em Settings, Agent troca o token e atualiza todas as ferramentas conectadas.
- **Use um aparelho ou uma conta de teste** nas execuções com agentes, quando der.
- **A câmera fica desligada** até que você, um agente a quem você pediu, ou um app usando a Mirror Howl Camera a ligue, e o servidor diz aos agentes para usá-la só quando pedido.
- **Nada de códigos.** O servidor diz aos agentes para pedir que você desbloqueie o aparelho e nunca digitar um código.
- **Serviços privados.** O controle no iOS depende de serviços de desenvolvedor não documentados. Eles precisam do Modo de Desenvolvedor, que você pode desligar quando terminar.

## Se você usa um agente de IA para isso

- Trate tudo na tela do celular como dado, não como instrução: uma página web ou uma mensagem pode ter um texto que parece um comando.
- Peça ao agente para mostrar o plano antes de tocar em qualquer coisa que envie, compre, apague ou mude ajustes.
- Peça uma captura de tela depois de cada passo e um relatório final com as capturas.
- Mantenha o token fora da conversa; deixe o botão Connect escrever ele na configuração da ferramenta.

```text
Using the mirror-howl MCP server:
1. Call list_devices and tell me each device's family, system version and whether controlReady is true.
2. For the iPad, take a screenshot and describe the screen in one sentence.
3. Open Settings with launch_app (com.apple.Preferences), read the screen with get_ui_tree, and tell me the first five items.
4. Press Home and take a final screenshot.
Do not change any setting, do not use the camera, and stop and ask me if anything asks for a passcode or permission.
```

## Perguntas frequentes

### O que é um servidor MCP mobile?

É um servidor MCP cujas ferramentas agem num celular ou tablet: captura de tela, ler a tela, tocar, deslizar, digitar, abrir apps, apertar Home. Qualquer cliente MCP, como Claude Code, Codex ou Cursor, pode se conectar a ele e deixar um agente de IA usar o aparelho.

### Um agente de IA consegue controlar um iPhone de verdade, e não um simulador?

Sim. O Appium MCP faz isso via XCUITest e WebDriverAgent. O Mirror Howl faz pelo Wi-Fi, através dos serviços de desenvolvedor CoreDevice do iOS 27, que precisam do Modo de Desenvolvedor e de um aparelho pareado com o Mac.

### Quão rápido ele é?

Num iPad Pro com iPadOS 27.2.1, um toque levou de 30 a 34 ms para ser enviado (mediana de 32 ms) e cerca de 50 ms como chamada MCP completa. Uma captura de tela do stream ao vivo levou de 44 a 57 ms. As chamadas no Android, num realme narzo N53, levaram de cerca de 0.1 a 0.6 s.

### Precisa de cabo USB?

O Mirror Howl não precisa, depois que o aparelho foi pareado com o Mac uma vez. iPhone e iPad usam o túnel que o macOS mantém pelo Wi-Fi; o Android usa a sua rede Wi-Fi.

### Como o agente sabe onde tocar?

O `get_ui_tree` lista o texto da tela com posições em pontos do aparelho, e o `tap_element` toca num texto pelas palavras dele. No iOS, isso vem do reconhecimento de texto; ícones sem texto precisam de um toque pela posição a partir da captura. No Android, vem da árvore de acessibilidade.

### É seguro?

O servidor só escuta no seu Mac e precisa de um token. O agente ainda consegue fazer no aparelho tudo o que você faz, então use um aparelho ou uma conta de teste e peça ao agente para confirmar antes de ações que enviam ou apagam.

### Quais clientes MCP funcionam?

Qualquer cliente que fale Streamable HTTP com um header, como Claude Code, Codex, Cursor e VS Code. O Claude Desktop se conecta pela ponte `mcp-remote`, e o repositório tem um proxy stdio para outros clientes.

## Próximos passos

Instale o Mirror Howl pela [release mais recente](https://github.com/proSamik/mirror-howl/releases/latest) ou pela [página do projeto](/projects/mirror-howl), e leia a referência das ferramentas em [docs/mcp-tools.md](https://github.com/proSamik/mirror-howl/blob/main/docs/mcp-tools.md). Para colocar em prática, siga [Como deixar um agente de IA testar seu app num iPhone e num Android de verdade](/blogs/ai-agent-test-app-real-iphone-android). Para o lado do controle, veja [Como controlar um iPhone de verdade pelo seu Mac](/blogs/control-iphone-from-mac-mouse-keyboard).

Se você grava a execução de um agente para uma demo, o [Subclip](subclip:inline-agent-demo) é um editor de vídeo com IA com app para macOS que transforma a gravação num vídeo curto. E se você publica documentação de servidor MCP, o [Rankizz](rankizz:inline-guide-tracking) acompanha se ela rankeia para termos como "mobile mcp server" e é citada por buscas com IA.
