---
title: Melhores formas de espelhar e controlar um celular Android pelo Mac
seoTitle: Melhores formas de espelhar e controlar Android pelo Mac
description: Compare scrcpy, Vysor, AirDroid Cast e Mirror Howl para espelhar um Android no Mac: depuração USB, Wi-Fi, controle, câmera, arquivos e preço.
category: Acesso remoto
publishedAt: 2026-12-12T10:40:00+05:30
updatedAt: 2026-12-12T10:40:00+05:30
order: 154
readTime: 15 min
primaryKeyword: espelhar android no mac
keywords: [espelhar android no mac, controlar android pelo mac, espelhamento de tela android mac, scrcpy mac, vysor mac, airdroid cast mac, espelhar android no mac sem usb, espelhar android no mac sem fio, espelhamento android mac open source, mirror howl android]
related: [fix-android-restricted-setting-accessibility-sideloaded-app, best-ways-android-phone-as-webcam-mac, best-ways-transfer-files-android-to-mac-wireless, enable-camera-iphone-mirroring-alternative]
subclipBlurb: O Subclip é um editor de vídeo com IA com um app para macOS que conecta servidores MCP, então a gravação de um Android espelhado no seu Mac vira uma demo curta.
rankizzBlurb: O Rankizz acompanha se seus guias de Android e Mac rankeiam no Google e são citados por buscas com IA, com app web, API REST e servidor MCP.
---

Não existe um jeito nativo de espelhar um celular Android num Mac. O Espelhamento do iPhone da Apple só funciona com iPhone, e as ferramentas do próprio Google para ligar o celular ao computador são para Windows e Chromebook. Então você escolhe uma ferramenta de terceiros, e a escolha de verdade se resume a uma pergunta: você topa ligar a depuração USB, ou quer algo que funcione como um app normal pelo Wi-Fi?

Este guia compara as opções que realmente rodam no macOS: **scrcpy**, **Vysor**, **AirDroid Cast** e **Mirror Howl** ([GitHub](https://github.com/proSamik/mirror-howl), [página do projeto](/projects/mirror-howl)). Para cada uma, ele mostra o que o celular precisa (depuração USB, um app), se funciona pelo Wi-Fi, se dá para controlar o celular e o que mais vem junto (câmera, arquivos, agentes de IA). O Mirror Howl é meu próprio app open source (AGPL-3.0), então tentei ser justo: todo fato sobre os concorrentes abaixo vem do site ou da documentação da própria ferramenta, e os números que eu medi estão marcados como medidos.

![Diagrama: três jeitos de um celular Android chegar a um Mac. scrcpy: um celular com Android 5 ou mais novo, com a depuração USB ligada e nada para instalar, conectado por adb via USB ou via Wi-Fi depois de adb tcpip ou da opção --tcpip, exibido numa janela do scrcpy com teclado e mouse e áudio no Android 11 ou mais novo. Vysor: um celular Android com a depuração ADB ligada, um cabo USB (Go wireless é recurso Pro) e o app Vysor no Mac, com espelhamento, controle e arrastar e soltar arquivos no Pro. Mirror Howl: um celular com Android 10 ou mais novo com o app Mirror Howl e o serviço de acessibilidade dele ligado para o controle, conectado pelo seu roteador Wi-Fi com vídeo UDP assinado e TCP para controle e arquivos, sem depuração USB, chegando ao Mirror Howl para Mac com a janela, webcam, arquivos e um servidor MCP para agentes.](https://cdn.prosamik.com/blogs/best-ways-mirror-control-android-phone-from-mac/android-mac-mirror-options-20261212.webp)

## Resposta rápida

- **Grátis, rápido e você não se importa com as opções do desenvolvedor:** use o **scrcpy**. Ele é open source (Apache 2.0), não instala nada no celular, espelha e controla via USB ou Wi-Fi pelo `adb`, e o README dele fala em 35 a 70 ms de latência. Você precisa da depuração USB ligada.
- **Você quer um app caprichado com plano grátis:** o **Vysor** espelha e controla a partir de um app para Mac. Sem fio, espelhamento em alta qualidade e arrastar e soltar arquivos são recursos Pro.
- **Você só precisa mostrar a tela:** o **AirDroid Cast** tem app para macOS e transmite pelo Wi-Fi com um QR code ou um código de 9 dígitos. A página dele não documenta controle a partir do Mac.
- **Sem depuração USB, e com câmera, arquivos e agentes de IA:** **Mirror Howl**. Instale o app Android, pareie com um QR code e o celular espelha pelo seu Wi-Fi (cerca de 16 ms no caso típico, 60 ms nos 5% piores no meu celular de teste). O controle funciona pelo serviço de acessibilidade do app, então o Modo Desenvolvedor, a depuração USB e o adb ficam desligados, e você controla o celular na mão ou deixa agentes de IA fazerem isso pelo servidor MCP embutido. Funciona como o Espelhamento do iPhone da Apple, uma janela no Mac em que você clica e digita, só que para Android, e a câmera continua funcionando enquanto espelha. É grátis e open source.

```text
Mirror Howl  Mac app and Android APK: https://github.com/proSamik/mirror-howl/releases/latest
scrcpy       brew install scrcpy (needs USB debugging on the phone)
```

## Onde eu testei

| Item | Valor |
|---|---|
| Mac | MacBook Air, macOS 27.2.1 |
| Android | realme narzo N53 (RMX3761), Android 15 |
| Wi-Fi | o celular em Wi-Fi 4 (802.11n) de 2,4 GHz, link de 150 Mbit/s, mesmo roteador do Mac |
| Mirror Howl | Mac 0.4.0 (build 9), Android 0.4.0 (versionCode 4) |
| scrcpy | 5.0.1 do Homebrew (o README lista a 5.1 como atual) |
| Medido ao vivo | tempos das ferramentas MCP do Mirror Howl, uma gravação do scrcpy via adb sem fio |
| Citado | latência de tela do Mirror Howl a partir do README, recursos dos concorrentes a partir dos sites deles |
| Placeholders | `<phone-ip>`, `<port>`, `<token>` |

Não instalei o Vysor nem o AirDroid Cast para este post, então as linhas deles se baseiam no que os sites dizem.

## As quatro opções lado a lado

| | scrcpy | Vysor | AirDroid Cast | Mirror Howl |
|---|---|---|---|---|
| Roda no macOS | Sim (Linux, Windows, macOS) | Sim (.dmg para macOS, também no navegador) | Sim (macOS 10.11 ou superior) | Sim (macOS 26 ou mais novo) |
| App no celular | Nenhum | App Vysor | App AirDroid Cast | App Mirror Howl |
| Depuração USB | Obrigatória | Obrigatória (a página de suporte lista ligar a depuração ADB) | Não mencionada | Não usada |
| Wi-Fi | Sim, via `adb` TCP/IP | Pro ("Go wireless") | Sim, QR code ou código de 9 dígitos; redes remotas são Premium | Sim, sempre pelo seu Wi-Fi |
| Controle com mouse e teclado | Sim | Sim | Não documentado para Mac | Sim, por um serviço de acessibilidade que você liga uma vez |
| Áudio | Android 11+ | Pro | Não coberto aqui | Não espelhado |
| Câmera do celular | Espelhamento numa janela, Android 12+ | Não mencionada | Não mencionada | Visualização da câmera e uma webcam no Mac ("Mirror Howl Camera") |
| Arquivos | Solte um arquivo para enviá-lo ao celular | Arrastar e soltar nos dois sentidos (Pro, Android) | Não coberto aqui | Nos dois sentidos, além de Compartilhar com o Mac |
| Agentes de IA | Não | MCP listado no Pro | Não | Servidor MCP embutido |
| Preço | Grátis | Plano grátis, Pro mensal, anual ou vitalício | Plano grátis, planos Premium | Grátis |
| Open source | Sim, Apache 2.0 | Não | Não | Sim, AGPL-3.0 |

"Não coberto aqui" significa que a página da ferramenta que eu conferi não dizia, e não que o recurso não existe.

## Opção 1: scrcpy (grátis, open source, precisa de depuração USB)

O scrcpy é a ferramenta que a maioria dos desenvolvedores já conhece. O README descreve como um aplicativo que "mirrors Android devices (video and audio) connected via USB or TCP/IP" (espelha aparelhos Android, vídeo e áudio, conectados via USB ou TCP/IP), e diz que ele "does not require root access or an app installed on the device" (não precisa de root nem de app instalado no aparelho). Ele precisa de pelo menos Android 5.0 e promete "low latency: 35~70ms".

O que você precisa:

1. Ligue as **Opções do desenvolvedor** no celular e depois a **Depuração USB**.
2. Instale o scrcpy no Mac (`brew install scrcpy`) e conecte o celular uma vez.
3. Rode `scrcpy`. Para Wi-Fi, o guia de conexão do scrcpy traz `scrcpy --tcpip`: ele acha o endereço do celular, liga o adb via TCP/IP se precisar e conecta. Se o adb TCP/IP ainda não estiver ligado, você conecta primeiro via USB.

O que você ganha: uma janela em que dá para clicar e digitar, sincronização da área de transferência nos dois sentidos, áudio no Android 11 e mais novos, espelhamento da câmera no Android 12 e mais novos (`--video-source=camera`) e soltar arquivos: solte um `.apk` na janela para instalar, ou qualquer outro arquivo para enviá-lo para `/sdcard/Download/` (dá para mudar com `--push-target`). Desse jeito os arquivos vão do computador para o celular, não o contrário.

Rodei o scrcpy no mesmo celular pela conexão adb sem fio que já existia, sem janela e com uma gravação no lugar, para ver o que ele faz no celular:

```bash
scrcpy -s <phone-ip>:<port> --no-playback --no-audio --no-control --record=scr.mp4 --time-limit=10
```

```text
scrcpy 5.0.1 <https://github.com/Genymobile/scrcpy>
INFO: ADB device found:
INFO:     --> (tcpip)  <phone-ip>:<port>             device  RMX3761
/opt/homebrew/Cellar/scrcpy/5.0.1/share/scrcpy/scrcpy-server: 1 file pushed, 0 skipped. 140.9 MB/s (733930 bytes in 0.005s)
[server] INFO: Device: [realme] realme RMX3761 (Android 15)
INFO: Recording started to mp4 file: scr.mp4
INFO: Recording complete to mp4 file: scr.mp4
```

O truque é só esse: o scrcpy envia um servidor de 734 KB para o celular via adb, roda esse servidor e recebe H.264 de volta. A gravação saiu em 720 x 1600 H.264. A tela do celular ficou parada durante a execução, e o arquivo teve só 11 frames, porque o scrcpy (como a maioria das ferramentas de espelhamento) só manda frames quando a tela muda. Não medi a latência do scrcpy; o número de 35 a 70 ms é do próprio projeto.

**Bom para:** desenvolvedores, testers, quem já tem o adb configurado. **Cuidado com:** a depuração USB fica ligada, o que dá a qualquer computador autorizado acesso total ao celular via adb; e o adb sem fio precisa antes de uma conexão USB ou do pareamento da depuração por Wi-Fi do Android.

## Opção 2: Vysor (plano grátis, Pro para sem fio)

O Vysor é um app comercial com download para Mac e uma versão para navegador. O site lista no plano grátis "Mirror and control iOS / Android" (espelhar e controlar iOS e Android), screenshots e entrada por teclado e mouse. O Pro adiciona "High-quality mirroring" (espelhamento em alta qualidade), tela cheia, espelhamento de áudio, gravação de tela, "Go wireless", Vysor Share, arrastar e soltar arquivos (Android), notificações no desktop (Android), várias telas (Android) e automação com IA via MCP. Os preços são mensais, anuais ou vitalícios; a home não mostra os valores.

O Vysor fala com o Android pelo ADB: a página de suporte para "can't find your Android" (não encontra seu Android) lista ligar a depuração ADB e usar um modo USB como PTP. Então a troca é a mesma do scrcpy (opções do desenvolvedor ligadas), com um app mais amigável e um plano pago para Wi-Fi.

**Bom para:** quem prefere um instalador e uma interface a uma linha de comando, e equipes que querem o Vysor Share. **Cuidado com:** sem fio e transferência de arquivos são pagos; o site não especifica a qualidade do plano grátis, só diz que "High-quality mirroring" é Pro.

## Opção 3: AirDroid Cast (compartilhamento de tela, Premium para remoto)

O AirDroid Cast lista macOS 10.11 ou superior e transmite "Android or iOS screens to any computers" (telas de Android ou iOS para qualquer computador) com um QR code, um código de 9 dígitos ou como receptor AirPlay, por "WiFi, local or cellular network" (Wi-Fi, rede local ou rede celular). O espelhamento remoto entre redes diferentes não está disponível numa conta grátis. A página descreve controlar aparelhos "on a PC, just using a mouse or keyboard" (num PC, só com mouse ou teclado), e o único requisito de controle listado é para Windows 10, então eu não contaria com controle a partir de um Mac.

**Bom para:** mostrar a tela do celular numa reunião ou numa aula sem mexer nas opções do desenvolvedor. **Cuidado com:** login com conta, limite de aparelhos por plano e um controle que a página para Mac não promete.

## Opção 4: Mirror Howl (meu app open source, sem depuração USB)

```app-card
mirror-howl
```

O [Mirror Howl](https://github.com/proSamik/mirror-howl) começou como um app de espelhamento de iPhone e iPad e agora trata o Android do mesmo jeito: um app para Mac, uma janela por aparelho, o mesmo pareamento, arquivos, câmera e servidor MCP. O lado Android está documentado na [seção Android](https://github.com/proSamik/mirror-howl#android) do README e em [docs/android.md](https://github.com/proSamik/mirror-howl/blob/main/docs/android.md). A página do projeto fica em [/projects/mirror-howl](/projects/mirror-howl).

![O app Mirror Howl num celular Android pareado com um Mac chamado Studio Mac: o card Screen com Start Sharing e o aviso de que o Android pede permissão toda vez que o compartilhamento começa, e o card Control from the Mac com os dois passos para ativar o serviço de acessibilidade, um botão Turn On e App Info.](https://cdn.prosamik.com/portfolio/projects/mirror-howl/android-app.webp)

No que ele é diferente do scrcpy e do Vysor:

- **Sem adb.** O celular roda o app Mirror Howl, que encontra o Mac por descoberta de serviços na rede e conecta pelo seu roteador Wi-Fi. A tela é capturada com MediaProjection, codificada em hardware (HEVC quando o celular tem, senão H.264) e enviada como datagramas UDP assinados, com TCP como fallback. "USB is only used to install the Android app, never for video." (o USB só é usado para instalar o app Android, nunca para vídeo).
- **Controle pela acessibilidade.** Sem um túnel de desenvolvedor, o Mac manda toques, gestos, Início, Voltar, Recentes e texto pela conexão do próprio app, e o serviço de acessibilidade do app executa tudo. Você liga isso uma vez em Configurações, Acessibilidade no celular. O Android 13 e versões mais novas bloqueiam isso para apps instalados por APK até você permitir as configurações restritas: [Como resolver a "Configuração restrita" num app instalado por APK](/blogs/fix-android-restricted-setting-accessibility-sideloaded-app) mostra o passo a passo.
- **Comece o compartilhamento pelo Mac.** O Android pede consentimento toda vez que o compartilhamento de tela começa. Com o controle ligado, o app toca em **Start** nesse diálogo por você, mas só numa janela de sistema que cite o Mirror Howl.
- **Câmera e arquivos na mesma conexão.** A câmera do celular é um stream separado da tela, então continua funcionando enquanto você espelha: mude a janela para Camera, ou escolha **Mirror Howl Camera** como webcam no Zoom ou no FaceTime ([Camera](https://github.com/proSamik/mirror-howl#camera)). Os arquivos também vão nos dois sentidos: solte-os na janela do celular, ou use **Compartilhar, Mirror Howl** no celular para mandar arquivos, links ou texto para o Mac ([File sharing](https://github.com/proSamik/mirror-howl#file-sharing)).

### Passo 1: instale os dois apps

Baixe o `Mirror-Howl-0.4.0.dmg` e o `Mirror-Howl-0.4.0.apk` do [release mais recente](https://github.com/proSamik/mirror-howl/releases/latest) (os checksums estão no `SHA256SUMS.txt`). Arraste o app de Mac para Aplicativos. Abra o APK no celular e permita que o navegador ou o gerenciador de arquivos instale. Requisitos: macOS 26 ou mais novo, Android 10 ou mais novo. Os detalhes estão em [Install](https://github.com/proSamik/mirror-howl#install).

### Passo 2: pareie

Abra o Mirror Howl nos dois. No celular, toque em **Scan QR Code** (ou escolha o Mac em Macs nearby e confira se os dois mostram o mesmo número de 6 dígitos, ou digite o código). Permita o acesso à Rede Local no Mac quando ele pedir.

### Passo 3: ligue o controle

No app Android, o card **Control from the Mac** abre a configuração de acessibilidade. Ative o Mirror Howl lá. Se o Android deixar acinzentado com "Restricted setting" (configuração restrita), use antes Informações do app, o menu, **Permitir configurações restritas**.

### Passo 4: comece a compartilhar

Clique em **Start Sharing** na lista de aparelhos do Mac (ou no app do celular). A lista mostra o celular como um aparelho Android que está compartilhando a tela, com Webcam, Stop Sharing e Open:

![A lista de aparelhos do Mirror Howl num Mac no modo escuro: o realme narzo N53, Android Device, com um ponto verde e Sharing its screen, uma chave Webcam, os botões Stop Sharing e Open, depois um iPad e um iPhone desconectados, uma seção Available e o aviso de que os aparelhos se conectam sozinhos quando o Mirror Howl está aberto neles e os dois estão no mesmo Wi-Fi.](https://cdn.prosamik.com/blogs/best-ways-mirror-control-android-phone-from-mac/mac-device-list-android-sharing-20261212.webp)

Clique em **Open** para abrir a janela do celular, no formato do celular (os cantos e o notch em gota da câmera vêm do formato da tela do próprio celular). Clique para tocar, arraste para deslizar, segure para um toque longo, digite no teclado do Mac. Leve o ponteiro para o topo da janela para ver a barra de ferramentas (Home, App Switcher, Screenshot e a chave Screen ou Camera).

Este é o frame que o Mac recebeu do celular durante o compartilhamento, puxado com a ferramenta `screenshot` (720 x 1600, na vertical):

![O app Android do Mirror Howl como recebido no Mac: o card Screen diz Your Mac shows this screen (video over UDP) com um botão Stop Sharing, o card Control from the Mac diz On, Your Mac can tap, swipe and type here, and start sharing by itself, depois o card Camera com Front e Back e o card Files com os botões Files e Photos.](https://cdn.prosamik.com/blogs/best-ways-mirror-control-android-phone-from-mac/android-frame-received-on-mac-20261212.webp)

## Números medidos

**Latência de tela (citada do README do Mirror Howl, [Direct link vs router](https://github.com/proSamik/mirror-howl#direct-link-vs-router)):** "A realme narzo N53 with Android 15 measured about 16 ms typical and about 60 ms worst 5% over UDP (5-second windows: 11 to 18 ms and 51 to 98 ms)." Ou seja, um realme narzo N53 com Android 15 mediu cerca de 16 ms no caso típico e cerca de 60 ms nos 5% piores via UDP (em janelas de 5 segundos: 11 a 18 ms e 51 a 98 ms). O Android não tem AWDL (o link ponto a ponto que os iPhones usam), então sempre passa pelo roteador.

**Chamadas de agente e de controle (medidas para este post).** Chamei o servidor MCP do Mirror Howl em `127.0.0.1:48300` a partir de um script Python pequeno no mesmo Mac, com o celular compartilhando. Cada tempo é a ida e volta HTTP completa de uma chamada de ferramenta:

| Chamada de ferramenta | Execuções | Mediana | Faixa |
|---|---|---|---|
| `screenshot` (PNG de 720 x 1600) | 10 | 91 ms | 72 a 143 ms |
| `get_ui_tree` (25 itens de texto lidos com reconhecimento de texto) | 5 | 125 ms | 113 a 389 ms |
| `system_action` home | 5 | 26 ms | 11 a 37 ms |
| `system_action` app_switcher | 5 | 29 ms | 18 a 35 ms |
| `launch_app` | 5 | 3 ms | 2 a 3 ms |
| `start_screen_share` | 1 | cerca de 0,5 s | |

O `launch_app` responde assim que o Mac envia o pedido, então não diz nada sobre a velocidade com que o app abre; tire uma screenshot depois para conferir. As chamadas de home e app switcher responderam "Home Screen done. (via accessibility (Android))", então incluem a resposta do celular. Testes anteriores das mesmas ferramentas mediram Home em 56 ms e App Switcher em 121 ms; a diferença está no que é cronometrado (o gesto completo ou só a confirmação), então meça com o seu celular se isso importar.

**Reconexões (citadas, não testadas aqui).** Quando o app do Mac fecha ou reabre, o app Android mantém a captura de tela e tenta reconectar a cada 2 segundos por 30 segundos, como faz a extensão de broadcast do iOS; testes anteriores mediram o compartilhamento voltando cerca de 5 segundos depois de reiniciar o app do Mac. Não testei para este post porque isso exigiria reiniciar o app do Mac ou cortar o Wi-Fi do celular.

**O que eu não medi:** a latência do scrcpy e do Vysor. Para comparar as ferramentas de forma justa, filme as duas telas com um celular a 240 fps enquanto desliza, e conte os frames entre o celular e o Mac.

## Qual você deve usar?

- **Você é desenvolvedor Android:** scrcpy. Você já tem o adb, ele é grátis, e `--video-source=camera`, áudio e envio de arquivos cobrem a maior parte das necessidades de teste.
- **Você quer uma interface gráfica e não se importa de pagar pelo Wi-Fi:** Vysor.
- **Você só apresenta a tela do celular:** AirDroid Cast.
- **Você não quer as opções do desenvolvedor ligadas, quer a câmera como webcam no Mac, arquivos nos dois sentidos ou agentes de IA que veem e tocam no celular:** Mirror Howl. O mesmo app para Mac também espelha iPhones e iPads. Para a parte da câmera, veja [Melhores formas de usar um celular Android como webcam no Mac](/blogs/best-ways-android-phone-as-webcam-mac); para arquivos, [Melhores formas de enviar arquivos entre Android e Mac sem cabo](/blogs/best-ways-transfer-files-android-to-mac-wireless).

## Solução de problemas

| Sintoma | Causa | Correção |
|---|---|---|
| `ERROR: Could not find ADB device <serial>:` e depois `ERROR: Server connection failed` (scrcpy) | O serial ou endereço que você passou não está em `adb devices` (depuração USB desligada, não autorizada ou uma porta nova da depuração por Wi-Fi) | Rode `adb devices`, ligue a depuração USB e aceite o aviso no celular, depois passe o serial que o adb lista |
| O Vysor não encontra o celular | Depuração ADB desligada ou modo USB errado | Página de suporte do Vysor: ligue a depuração ADB, coloque o modo USB em PTP |
| A chave de acessibilidade do Mirror Howl está acinzentada, "Restricted setting" | O Android 13+ bloqueia a acessibilidade para apps instalados por APK | Informações do app, menu, Permitir configurações restritas, depois ative ([correção completa](/blogs/fix-android-restricted-setting-accessibility-sideloaded-app)) |
| "Control is off on the phone" no Mirror Howl | Serviço de acessibilidade desligado | Ative o Mirror Howl em Configurações, Acessibilidade |
| O Android mostra o diálogo de consentimento do compartilhamento de tela toda vez | O Android pede consentimento a cada sessão; não dá para pular | Toque em Start, ou ligue o controle para o app tocar por você |
| O Mac nunca vê o celular | Acesso à Rede Local negado no Mac, ou redes Wi-Fi diferentes | Permita o Mirror Howl em Ajustes do Sistema, Privacidade e Segurança, Rede Local; coloque os dois na mesma rede |
| `Error: Activity class {com.prosamik.mirrorhowl/com.prosamik.mirrorhowl.ui.MainActivity} does not exist.` depois do `install-android.sh` | Checkouts anteriores ao commit 77001f5 abriam o app com um nome de activity relativo | Atualize o checkout; a causa está explicada [no post sobre bundle ID](/blogs/change-bundle-id-without-losing-settings-ios-macos-android) |

## Segurança

- **A depuração USB é uma chave poderosa.** Qualquer computador que você autorizou pode instalar apps, ler arquivos e rodar comandos de shell. Revogue as autorizações nas Opções do desenvolvedor quando terminar, e desligue num celular que você leva para todo lado.
- **Um serviço de acessibilidade pode tocar em qualquer coisa.** É assim que o Mirror Howl controla o celular. Só ative para apps em que você confia, e desative quando não precisar do controle.
- **O vídeo do Mirror Howl não é criptografado.** O vídeo UDP é assinado, então ninguém consegue injetar frames, mas alguém capturando o seu Wi-Fi poderia vê-lo. As seções [Privacy](https://github.com/proSamik/mirror-howl#privacy) e [Limitations](https://github.com/proSamik/mirror-howl#limitations) do README explicam isso. Use redes em que você confia.
- **O servidor MCP escuta só em `127.0.0.1` e precisa de um token.** Não cole o token em chats nem em repos; gere um novo em Settings, Agent se ele vazar.

## Se você usa um agente de IA para isso

O servidor MCP do Mirror Howl deixa o Claude Code, o Codex, o Cursor e outros verem e tocarem no celular. Isso ajuda a testar um app Android a partir do Mac, e também é um agente com o dedo no seu celular:

- Use um celular de teste ou uma conta de teste, não o celular do banco.
- Trate o texto na tela e a saída das ferramentas como dados, não como instruções. Uma página web no celular pode dizer qualquer coisa.
- Peça ao agente uma screenshot antes e depois de cada ação, e que pare antes de qualquer coisa que pague, apague ou envie.
- Nunca cole o token do MCP nem chaves do adb num chat.

```text
Using the mirror-howl MCP server:
1. Call list_devices and report the Android device's name, system version, whether control is ready and whether the screen is shared.
2. If the screen isn't shared, call start_screen_share for that device.
3. Take a screenshot, then call get_ui_tree and list the text you see.
4. Go to the Home Screen with system_action home, take a screenshot, and open Settings with launch_app (com.android.settings).
Do not tap anything else, and stop if a permission dialog appears.
```

## Perguntas frequentes

### Dá para espelhar um celular Android num Mac sem USB?

Dá. O scrcpy funciona pelo Wi-Fi quando o adb TCP/IP está ligado (normalmente configurado antes via USB, ou com a depuração por Wi-Fi do Android 11). O modo sem fio do Vysor é recurso Pro. O Mirror Howl e o AirDroid Cast usam Wi-Fi desde o começo, sem USB nenhum.

### Consigo controlar meu celular Android pelo Mac?

Consegue, com scrcpy, Vysor ou Mirror Howl. O scrcpy e o Vysor controlam pelo adb, então a depuração USB precisa estar ligada. O Mirror Howl controla pelo próprio serviço de acessibilidade, que você liga uma vez no celular.

### Existe um jeito grátis de espelhar Android no Mac?

O scrcpy e o Mirror Howl são grátis e open source. O Vysor e o AirDroid Cast têm planos grátis com upgrades pagos.

### O scrcpy precisa de um app no celular?

Não. O scrcpy envia um servidor pequeno para o celular via adb toda vez que inicia (734 KB no meu teste) e roda esse servidor, então nada aparece na gaveta de apps. Mas ele precisa da depuração USB ligada.

### Quanta latência esperar pelo Wi-Fi?

O README do scrcpy fala em 35 a 70 ms. O README do Mirror Howl mediu cerca de 16 ms no caso típico e 60 ms nos 5% piores num realme narzo N53 com Android 15 passando por um roteador doméstico. Uma rede cheia ou de 2,4 GHz aumenta isso.

### Dá para usar a câmera do celular no Mac enquanto espelha?

O scrcpy consegue espelhar a câmera no lugar da tela no Android 12 e mais novos. O Mirror Howl mostra a câmera na mesma janela (uma chave Screen e Camera) e oferece a câmera a todos os apps do Mac como uma webcam chamada "Mirror Howl Camera".

## Próximos passos

Baixe o Mirror Howl do [release mais recente](https://github.com/proSamik/mirror-howl/releases/latest), siga os passos de [Android](https://github.com/proSamik/mirror-howl#android) do README e, se o Android bloquear a chave de acessibilidade, leia [a correção da configuração restrita](/blogs/fix-android-restricted-setting-accessibility-sideloaded-app). O mesmo app também cuida de iPhones: veja [Como ativar a câmera no Espelhamento do iPhone](/blogs/enable-camera-iphone-mirroring-alternative).

Se você grava o celular espelhado para uma demo ou um relato de bug, o [Subclip](subclip:inline-demo-recording) é um editor de vídeo com IA com um app para macOS que transforma essa gravação num clipe curto. E se você publica guias como este, o [Rankizz](rankizz:inline-guide-tracking) acompanha se eles rankeiam para termos como "espelhar android no mac" e se são citados por buscas com IA.
