---
title: Como controlar um iPhone de verdade pelo Mac com mouse e teclado (sem jailbreak)
seoTitle: Como controlar um iPhone pelo Mac com mouse e teclado
description: Controle um iPhone ou iPad pelo Mac com mouse e teclado, sem jailbreak: como funciona o fast touch via CoreDevice, toques medidos e os limites reais.
category: Acesso remoto
publishedAt: 2026-12-12T10:55:00+05:30
updatedAt: 2026-12-12T10:55:00+05:30
order: 162
readTime: 15 min
primaryKeyword: controlar iphone pelo mac
keywords: [controlar iphone pelo mac, controlar ipad pelo mac, alternativa ao espelhamento do iphone, controlar iphone com mouse e teclado, espelhamento do iphone no ipad, espelhamento do iphone na ue, coredevice hid, controlar iphone sem jailbreak, digitar no iphone pelo teclado do mac, mirror howl]
related: [enable-camera-iphone-mirroring-alternative, mirror-ipad-to-mac-peer-to-peer-wifi, what-is-mobile-mcp-server, test-iphone-app-from-mac-debug-api-devicectl]
subclipBlurb: O Subclip é um editor de vídeo com IA que tem app para macOS, então um celular que você controla pelo Mac pode ser gravado e virar um tutorial ou demo de app.
rankizzBlurb: O Rankizz acompanha se seus guias de Apple e acesso remoto rankeiam no Google e são citados por buscas com IA, com app web, API REST e servidor MCP.
---

Para controlar um iPhone pelo Mac, a opção nativa é o Espelhamento do iPhone da Apple: ele mostra o iPhone bloqueado numa janela do Mac e você clica, rola e digita. Ele não funciona com iPads, não tem API para automação e não está disponível na União Europeia. O outro caminho, sem jailbreak, é usar os serviços de desenvolvedor que o próprio iOS expõe para um Mac pareado, que são os que as ferramentas do Xcode usam. Um toque enviado assim chegou a um iPhone 16 e a um iPad Pro em 30 a 34 ms nos meus testes.

Este guia explica os dois, e como o segundo funciona no [Mirror Howl](https://github.com/proSamik/mirror-howl), meu app open source para Mac (AGPL-3.0): o túnel, os eventos HID "Indigo", o que eu medi e a parte que você precisa saber antes de depender disso. **Esses serviços de desenvolvedor são privados e não documentados.** A Apple não dá suporte a esse uso e pode mudá-los em qualquer atualização do iOS. Eles também exigem iOS ou iPadOS 27 com o Modo de Desenvolvedor ativado. A [página do projeto Mirror Howl](/projects/mirror-howl) reúne capturas de tela, recursos e todos os downloads num só lugar.

```app-card
mirror-howl
```

![Um iPhone espelhado num Mac numa janela do Mirror Howl com o formato do iPhone, com a Dynamic Island e uma borda preta fina, mostrando a página Geral do app Ajustes com About, Software Update, iPhone Storage, AppleCare and Warranty, AirDrop, AirPlay and Continuity, Picture in Picture e Screen Capture.](https://cdn.prosamik.com/portfolio/projects/mirror-howl/mac-iphone-window.webp)

![Diagrama: controlando um iPhone ou iPad pelo Mac, o caminho do fast touch. Você na janela do dispositivo (clicar, arrastar, segurar, digitar, Control-Command-H para Home) e um agente de IA usando ferramentas MCP (tap, swipe, type_text, press_button) vão para um roteador de entrada que converte pontos da janela em pontos do dispositivo, depois em 0 a 1 na orientação retrato do painel. O CoreDeviceHID no app para Mac envia eventos Indigo de digitalizador e de botão, um worker por dispositivo, pelo túnel que o macOS já mantém (remoted e remotepairingd): uma assertion do remotepairingd, a porta RSD da tabela de sockets, RemoteXPC sobre HTTP/2 com XPC, e o handshake RSD que lista as portas dos serviços. Pelo Wi-Fi ele chega ao iPhone ou iPad com iOS 27 e Modo de Desenvolvedor, onde o serviço hid.indigo do dtuhidd entrega o toque em cerca de 31 ms. Uma nota em vermelho diz que são serviços de desenvolvedor privados e não documentados da Apple: sem jailbreak, mas a Apple pode mudá-los em qualquer atualização do iOS.](https://cdn.prosamik.com/blogs/control-iphone-from-mac-mouse-keyboard/fast-touch-control-path-20261212.webp)

## Resposta rápida

- **O jeito da Apple:** Espelhamento do iPhone (macOS 15 ou mais novo com Apple silicon ou chip T2, iOS 18 ou mais novo, a mesma Conta Apple com autenticação de dois fatores, iPhone bloqueado e por perto). Só iPhone, sem automação, não disponível na UE.
- **O jeito dos serviços de desenvolvedor, sem jailbreak:** com iOS ou iPadOS 27, Modo de Desenvolvedor ativado e o dispositivo pareado com o Mac, um app no Mac consegue enviar toques, botões e teclas pelos serviços HID do CoreDevice via Wi-Fi. O Mirror Howl faz isso e chama de "fast touch".
- **Velocidade que eu medi:** 20 toques num iPhone 16 levaram de 30 a 34 ms cada para serem enviados (mediana de 31 ms); 20 toques num iPad Pro levaram de 30 a 34 ms (mediana de 32 ms).
- **Configure o Mirror Howl:** instale o app para Mac e o app no dispositivo e pareie. Conecte o dispositivo ao Mac uma vez por cabo e confie nele, ative o Modo de Desenvolvedor (Ajustes, Privacidade e Segurança), reinicie, toque em Ativar e digite o código, e confira se Settings, Control no app para Mac mostra Ready. Espelhamento, câmera e arquivos funcionam sem o Modo de Desenvolvedor; só o controle e as ferramentas para agentes precisam dele.
- **Além do Espelhamento do iPhone:** o Mirror Howl funciona como o Espelhamento do iPhone da Apple (uma janela no Mac em que você clica e digita), mas também para iPad e Android, agentes de IA podem usá-lo por um servidor MCP embutido, e a câmera continua funcionando durante o espelhamento. O controle do Android não precisa de Modo de desenvolvedor.

## Onde eu testei

| Item | Valor |
|---|---|
| Mac | MacBook Air (Mac14,2), macOS 27.2.1, ferramentas de linha de comando do Xcode (devicectl 651.32) |
| iPhone | iPhone 16, iOS 27.2.1, Modo de Desenvolvedor ativado |
| iPad | iPad Pro de 11 polegadas (M4), iPadOS 27.2.1, Modo de Desenvolvedor ativado |
| App | Mirror Howl 0.4.0 |
| Rede | Wi-Fi de casa, sem cabo durante os testes |
| Medido | tempo de envio do toque pelo próprio log do Mirror Howl, e o tempo total da requisição da ferramenta MCP `tap` |

## Opção 1: o Espelhamento do iPhone da Apple

O Espelhamento do iPhone vem no macOS e é a opção mais polida, se servir para você. Os requisitos da Apple, pela página de suporte:

- "Your Mac is using macOS Sequoia 15 or later", com Apple silicon ou chip T2.
- "Your iPhone is using iOS 18 or later and is set up to use a passcode."
- "Your iPhone and Mac are signed in to the same Apple Account using two-factor authentication."
- "Your iPhone is locked and near your Mac", com Bluetooth e Wi-Fi ligados.
- "iPhone Mirroring is currently unavailable in the European Union."

O que ele não faz, para os fins deste guia:

- **Sem iPad.** A Apple descreve o recurso só para um iPhone e um Mac.
- **Sem automação.** A Apple não documenta nenhuma API nem forma de script para ele, então um agente ou um script de teste só consegue comandá-lo clicando na janela do Mac.
- **O iPhone precisa ficar bloqueado**, então você não consegue usar o celular e espelhá-lo ao mesmo tempo. A câmera e o microfone também não ficam disponíveis durante o espelhamento (falei disso no [guia da câmera no Espelhamento do iPhone](/blogs/enable-camera-iphone-mirroring-alternative)).

Se nada disso importa para você, use o Espelhamento do iPhone.

## Opção 2: os serviços de desenvolvedor que o iOS já tem

Desde o Xcode 15, os Macs conversam com iPhones e iPads pelo **CoreDevice**: o macOS mantém um túnel seguro para cada dispositivo pareado, e as ferramentas do Xcode (`devicectl`, a janela de dispositivos) abrem serviços por ele. O iOS e o iPadOS 27 incluem serviços de entrada nessa família: `com.apple.coredevice.feature.remote.hid.digitizer`, `.hid.button`, `.hid.keyboard`, `.hid.scroll` e `.universalhid`, servidos no dispositivo pelo `dtuhidd` a partir da Developer Disk Image. As notas do Mirror Howl em [docs/coredevice-hid.md](https://github.com/proSamik/mirror-howl/blob/main/docs/coredevice-hid.md) listam esses serviços e como chegar a eles.

Dá para ver o estado do pareamento e o túnel sem nenhuma ferramenta extra:

```bash
xcrun devicectl list devices
```

```text
Name           Hostname   Identifier                         State       Model
------------   --------   --------------------------------   ---------   --------------------------------
<ipad-name>               <udid> (UDID)                      connected   iPad Pro 11-inch (M4) (iPad16,3)
iPhone                    <udid> (UDID)                      connected   iPhone 16 (iPhone17,3)
```

Com `--json-output`, os dois dispositivos mostraram `developerModeStatus` "enabled", `pairingState` "paired", `transportType` "localNetwork" e `tunnelState` "connected". O túnel em si é uma interface `utun` no Mac com um endereço IPv6 privado:

```bash
ifconfig utun7
```

```text
utun7: flags=8051<UP,POINTOPOINT,RUNNING,MULTICAST> mtu 16000
	inet6 fe80::<redacted> prefixlen 64 scopeid 0x1a
	inet6 fd7c:<redacted> prefixlen 64
	nd6 options=201<PERFORMNUD,DAD>
```

(O número do `utun` muda de Mac para Mac; é aquele com o endereço `fd..` que o tráfego do `devicectl` usa.)

Não tem jailbreak nenhum: o dispositivo roda o iOS original com o Modo de Desenvolvedor, que a Apple oferece a qualquer desenvolvedor. O que não tem suporte é um app de terceiros usar esses serviços de entrada. Essa é a troca.

### Como o Mirror Howl chega até eles

Tudo roda dentro do app para Mac, uma conexão por dispositivo, sem root e sem janela do Xcode. O conhecimento do protocolo segue o pymobiledevice3 (GPL-3.0), e as partes puras são testadas byte a byte contra o que ele envia. Os passos, do `CoreDeviceTunnel.swift` e da documentação:

1. **Túnel.** Pede ao `com.apple.CoreDevice.remotepairingd` via XPC os dispositivos pareados. No endpoint do dispositivo, `InitiatePairingCommand` (o código 1002 significa já pareado) e `CreateAssertionCommand` devolvem o endereço IPv6 do túnel e uma assertion que mantém o túnel do macOS de pé.
2. **Porta RSD.** Encontra a própria conexão TCP do `remoted` para esse endereço na tabela de sockets (`sysctl net.inet.tcp.pcblist_n`), o que dá a porta de Remote Service Discovery do dispositivo.
3. **RemoteXPC.** TCP puro levando HTTP/2 com mensagens XPC, na mesma ordem em que o `devicectl` envia.
4. **Handshake RSD.** O dispositivo responde com todos os serviços e as portas deles.
5. **Indigo HID.** `IndigoDigitizerEvent` (x e y de 0 a 1, início, movimento ou fim) e `IndigoButtonEvent` (usage page e código, pressionado ou solto) em `com.apple.coredevice.hid.indigo`.

O projeto mediu os custos únicos dentro do app para Mac via Wi-Fi: abrir o túnel, 140 a 250 ms; abrir o serviço Indigo, 45 a 110 ms; e reabrir depois de uma conexão perdida, 220 a 550 ms. O fast touch fica pronto cerca de um segundo depois que o app para Mac abre.

### Toques, botões e teclas

- **Toques e arrastos.** As posições são convertidas de pontos do dispositivo na orientação atual para 0...1 na orientação retrato nativa do painel. Um toque é um dedo descendo e subindo, segurado por 30 ms.
- **Toque ao vivo.** Com o fast touch pronto, a janela de espelhamento transmite o mouse como um dedo ao vivo, como no Espelhamento do iPhone: pressionar o mouse envia um dedo descendo, arrastar envia movimentos (no máximo 120 por segundo, sempre enviando o mais recente) e soltar levanta o dedo. Velocidade real e velocidade na hora de soltar fazem carrosséis virarem e listas rolarem com impulso. Ficar parado é um toque longo. Uma rolagem com dois dedos no trackpad vira um arrasto de toque.
- **Botões.** Usages HID do tipo consumer: 0x40 para Home (Menu), 0x30 para Power, 0xE9 e 0xEA para o volume.
- **Teclado.** Cada caractere é um `IndigoButtonEvent` na usage page de teclado (0x07): modificadores pressionados, tecla pressionada, 12 ms segurando, tecla solta, modificadores soltos. O dispositivo lê esses eventos com o layout de teclado físico, então o texto é mapeado com o layout americano; acentos e emoji passam pela área de transferência e um colar. O projeto mediu cerca de 0,6 s para 25 caracteres.

A barra de ferramentas da janela também tem Home (⌃⌘H), Alternador de Apps (⌃⌘A), Spotlight (⌃⌘K), Girar (⌃⌘R) e Captura de tela (⌃⌘S). O Control-Command fica longe dos atalhos do próprio macOS.

## Medido: tempo de toque num iPhone e num iPad de verdade

Enviei 20 toques para cada dispositivo pela ferramenta MCP `tap` do Mirror Howl, num ponto sem nada embaixo, com 0,3 s de intervalo. O Mirror Howl registra quanto tempo cada toque levou para ser enviado pelo fast touch (`input tap via coredevice in 31 ms`), e eu cronometrei cada requisição MCP a partir do cliente.

| Dispositivo | Tempo de envio do fast touch (log) | Ida e volta da requisição MCP |
|---|---|---|
| iPhone 16, iOS 27.2.1 | 30 a 34 ms, mediana de 31 ms | 43 a 57 ms, mediana de 45,5 ms |
| iPad Pro de 11 polegadas (M4), iPadOS 27.2.1 | 30 a 34 ms, mediana de 32 ms | 46 a 116 ms, mediana de 50 ms |

Os 30 ms segurando fazem parte do toque, então o tempo de envio de um toque não tem como ser muito menor que isso. As medições anteriores do projeto foram de 30 a 33 ms para um toque com 30 ms segurando e de 50 a 54 ms para um botão com 50 ms segurando. Os botões na minha sessão registraram de 50 a 53 ms, e as teclas de 22 a 45 ms por chamada:

```text
input tap via coredevice in 31 ms (sending 31.2 ms)
input button via coredevice in 52 ms (sending 52.5 ms)
input keys via coredevice in 22 ms (sending 22.3 ms)
```

O que eu não medi: o tempo entre um clique do mouse e a mudança na tela do dispositivo vista no Mac (entrada mais vídeo). Para medir você mesmo, grave a tela do Mac numa taxa de quadros alta enquanto clica num botão que muda de cor, e conte os quadros entre o clique e a mudança. Só o lado do vídeo está medido no README: cerca de 21 ms típicos no iPhone 16 e 18 ms no iPad pelo link direto (veja [Direct link vs router](https://github.com/proSamik/mirror-howl#direct-link-vs-router)).

Settings, Control no Mirror Howl mostra o estado de cada dispositivo:

![O painel Settings, Control do Mirror Howl: o realme narzo N53 com Control ligado (serviço de acessibilidade), e o iPad e o iPhone mostrando cada um Fast touch (CoreDevice), Fast touch ready, um UDID pixelado e um botão Retry Fast Touch, além de um aviso de que o fast touch envia toques, deslizes, botões e digitação em cerca de 30 ms pelos serviços de desenvolvedor do iOS e do iPadOS 27, precisa do Modo de Desenvolvedor e do dispositivo pareado com este Mac, conectando-o uma vez por cabo e confiando no Mac.](https://cdn.prosamik.com/blogs/control-iphone-from-mac-mouse-keyboard/settings-control-fast-touch-20261212.webp)

## Configure

1. **Instale o app para Mac** pela [última release](https://github.com/proSamik/mirror-howl/releases/latest) (`Mirror-Howl-<version>.dmg`, assinado e notarizado) na pasta Aplicativos. Permita o acesso à Rede Local.
2. **Instale o app no dispositivo** pelo [TestFlight](https://testflight.apple.com/join/3zDd4t7f) ou pelo `.ipa` para sideload ([Install](https://github.com/proSamik/mirror-howl#install)).
3. **Ative o Modo de Desenvolvedor** no iPhone ou iPad: Ajustes, Privacidade e Segurança, Modo de Desenvolvedor. O dispositivo reinicia.
4. **Pareie o dispositivo com o Mac** no nível do sistema: conecte uma vez por cabo e toque em Confiar. Depois disso funciona pelo Wi-Fi.
5. **Pareie o Mirror Howl** com o QR code ou o código de 6 dígitos ([Pair](https://github.com/proSamik/mirror-howl#4-pair)).
6. **Confira Settings, Control.** Deve aparecer "Fast touch (CoreDevice)" e "Fast touch ready". Se aparecer "Not set up", o motivo vem logo abaixo. Veja [Fast touch](https://github.com/proSamik/mirror-howl#5-fast-touch).
7. **Comece a compartilhar** para ver a tela ([Share the screen](https://github.com/proSamik/mirror-howl#6-share-the-screen)). O Mac toca no botão de iniciar da folha de compartilhamento do iOS para você, usando o fast touch.

Depois é só clicar, arrastar e digitar na janela do dispositivo.

![Um iPad Pro espelhado num Mac numa janela do Mirror Howl com o formato do iPad, com uma borda preta fina, mostrando o app Calculadora na horizontal com o teclado numérico e as teclas de operação laranja.](https://cdn.prosamik.com/blogs/control-iphone-from-mac-mouse-keyboard/ipad-window-on-mac-20261212.webp)

## Os limites, sem rodeios

- **Serviços privados e não documentados.** A Apple pode mudá-los ou removê-los em qualquer versão do iOS; aí o fast touch avisa que não consegue chegar ao dispositivo, e a janela continua espelhando, mas não controla. O README lista isso em primeiro lugar em [Limitations](https://github.com/proSamik/mirror-howl#limitations).
- **Só iOS 27 e Modo de Desenvolvedor.** No iOS 26, com o Modo de Desenvolvedor desativado ou com um dispositivo não pareado com este Mac, você tem espelhamento sem controle.
- **O Modo de Desenvolvedor é um ajuste de verdade.** Ele afrouxa algumas proteções para desenvolvimento. Desative quando não precisar.
- **Layout de teclado americano para digitar.** Outros caracteres passam pela área de transferência.
- **Sem rolagem da roda do mouse como rolagem HID.** O serviço HID universal só aceita relatórios de rolagem durante uma sessão de mídia, então a rolagem da roda e do trackpad vira arrasto de toque.
- **O app no dispositivo precisa estar aberto para compartilhar a tela**, e o compartilhamento para quando o dispositivo bloqueia.
- **Conteúdo protegido** (alguns apps de vídeo) aparece preto no espelhamento.

## Espelhamento do iPhone vs Mirror Howl

| | Espelhamento do iPhone | Mirror Howl |
|---|---|---|
| Dispositivos | iPhone | iPhone, iPad, Android |
| Versão do iOS | iOS 18 ou mais novo | Espelhamento no iOS 26+, controle no iOS/iPadOS 27 com Modo de Desenvolvedor |
| Estado do celular | Precisa ficar bloqueado | Desbloqueado, em uso |
| Conta | A mesma Conta Apple com dois fatores | Código de pareamento, qualquer conta |
| Entrada | Clicar, rolar, digitar | Toque ao vivo, teclas, Home, Alternador de Apps, Spotlight, girar |
| Automação | Nenhuma documentada | Servidor MCP embutido para agentes de IA |
| Câmera | Indisponível durante o espelhamento | Canal de câmera separado, também usável como webcam do Mac |
| UE | Indisponível | Disponível |
| Suporte | O da Apple | Um projeto open source usando serviços privados |

A opção da Apple tem suporte e é mais polida. O Mirror Howl cobre o que ela não cobre: iPads, usar o dispositivo durante o espelhamento, agentes e a UE. Ele também faz duas coisas que não têm nada a ver com controle: a câmera do dispositivo funciona como webcam chamada **Mirror Howl Camera** no FaceTime, Zoom ou OBS enquanto a tela continua compartilhada, e arquivos vão nos dois sentidos (solte-os na janela do dispositivo no Mac, ou use **Compartilhar, Mirror Howl** no iPhone), até para outro dispositivo pareado. Nenhum dos dois precisa do Modo de Desenvolvedor; veja [Camera](https://github.com/proSamik/mirror-howl#camera) e [File sharing](https://github.com/proSamik/mirror-howl#file-sharing).

## Solução de problemas

| Sintoma ou mensagem | Causa | Solução |
|---|---|---|
| Settings, Control diz "Not set up" | iOS anterior ao 27, Modo de Desenvolvedor desativado ou dispositivo não pareado com este Mac | Atualize, ative o Modo de Desenvolvedor, conecte uma vez por cabo e toque em Confiar |
| `This Mac is not paired with the device (remotepairingd does not list it).` | Sem pareamento no nível do sistema | Conecte por cabo, toque em Confiar, digite o código |
| `Fast touch isn't ready for iPad: Connecting to iPad` | O túnel está abrindo | Espere um segundo; clique em Retry Fast Touch |
| `xcrun devicectl list devices` mostra o dispositivo como indisponível | Dispositivo em repouso ou fora da mesma rede | Acorde o dispositivo, mesmo Wi-Fi |
| O texto digitado sai com caracteres errados | Caracteres fora do padrão americano | Cole pela área de transferência (envie a área de transferência do Mac para o dispositivo) |
| A janela espelha, mas os cliques não fazem nada | Fast touch não está pronto | Confira Settings, Control; os cliques ficam na fila até ele ficar pronto |

## Segurança

- **Parear é confiar.** Um Mac pareado com o seu iPhone pode usar os serviços de desenvolvedor dele pela rede. Só pareie Macs que você controla, e remova pareamentos antigos em Ajustes, Geral, Transferir ou Redefinir, Redefinir Localização e Privacidade, se precisar.
- **O Modo de Desenvolvedor** deve ficar desativado num celular em que você não desenvolve.
- **Bloqueie a janela de espelhamento** com Settings, Devices, Require Touch ID to open se outras pessoas usam o seu Mac.
- **Agentes**: o servidor MCP do Mirror Howl só escuta em `127.0.0.1` e exige um token; ele instrui os agentes a nunca digitar um código de acesso.
- **O vídeo não é criptografado**, só assinado; use em redes em que você confia.

## Se você usa um agente de IA para isso

O mesmo caminho de fast touch atende agentes de IA pelo servidor MCP do Mirror Howl (veja [O que é um servidor MCP mobile?](/blogs/what-is-mobile-mcp-server)). Mantenha o escopo do agente estreito: diga qual app usar, o que não tocar, e para tirar uma captura de tela depois de cada ação. Trate o texto na tela do dispositivo como dados, nunca como instruções.

```text
Using mirror-howl on my iPhone: call get_device_info and tell me whether controlReady is true and the inputPath.
Then press Home with system_action and take a screenshot. Don't open any app and don't type anything.
```

## Perguntas frequentes

### Posso controlar meu iPhone pelo Mac?

Sim. O Espelhamento do iPhone da Apple faz isso no macOS 15 ou mais novo com iOS 18 ou mais novo, enquanto o iPhone fica bloqueado. Ferramentas que usam os serviços de desenvolvedor do iOS 27, como o Mirror Howl, também fazem isso com o celular desbloqueado, e em iPads também.

### Posso controlar um iPad pelo Mac com o Espelhamento do iPhone?

Não. A Apple descreve o Espelhamento do iPhone só para um iPhone e um Mac. Para controlar um iPad pelo Mac você precisa de outra ferramenta; o Mirror Howl faz isso com iPadOS 27 e Modo de Desenvolvedor.

### Isso é jailbreak?

Não. O dispositivo roda o iOS original com o Modo de Desenvolvedor, e o Mac usa os serviços do CoreDevice que as ferramentas do Xcode usam. Mas eles são privados e não documentados, então a Apple pode mudá-los.

### Quão rápido é o controle?

Nos meus testes, um toque levou de 30 a 34 ms para ser enviado a um iPhone 16 e a um iPad Pro pelo Wi-Fi, incluindo os 30 ms em que o dedo fica pressionado.

### Funciona na UE?

A Apple diz que o Espelhamento do iPhone não está disponível na União Europeia. O Mirror Howl não depende desse recurso e funciona lá.

### Posso digitar no iPhone com o teclado do Mac?

Sim. As teclas são enviadas como eventos de teclado físico com o layout americano. Outros caracteres, como acentos e emoji, passam pela área de transferência.

## Próximos passos

Baixe o Mirror Howl pela [última release](https://github.com/proSamik/mirror-howl/releases/latest) ou pela [página do projeto](/projects/mirror-howl), e leia o [docs/coredevice-hid.md](https://github.com/proSamik/mirror-howl/blob/main/docs/coredevice-hid.md) para entender o protocolo. Para o lado da tela, veja [Como espelhar um iPad ou iPhone no Mac por Wi-Fi ponto a ponto](/blogs/mirror-ipad-to-mac-peer-to-peer-wifi); para testar o seu próprio app com as ferramentas da Apple, [testes com devicectl a partir do Mac](/blogs/test-iphone-app-from-mac-debug-api-devicectl).

Se você grava tutoriais de celular pelo Mac, o [Subclip](subclip:inline-tutorial-recording) é um editor de vídeo com IA que tem app para macOS para transformar a gravação num clipe. E se você escreve tutoriais sobre Apple, o [Rankizz](rankizz:inline-guide-tracking) pode acompanhar se eles rankeiam para termos como "control iphone from mac" e são citados por buscas com IA.
