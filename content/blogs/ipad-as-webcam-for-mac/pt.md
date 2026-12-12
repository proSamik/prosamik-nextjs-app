---
title: Como usar um iPad como webcam no Mac
seoTitle: Como usar o iPad como webcam no Mac (sem Câmera de Continuidade)
description: A Câmera de Continuidade só funciona com iPhone. Veja como usar um iPad como webcam no Mac com o Mirror Howl ou o Camo, e o que aconteceu com o EpocCam.
category: Acesso remoto
publishedAt: 2026-12-12T11:10:00+05:30
updatedAt: 2026-12-12T11:10:00+05:30
order: 174
readTime: 12 min
primaryKeyword: ipad como webcam no mac
keywords: [ipad como webcam no mac, usar câmera do ipad no mac, câmera de continuidade ipad, ipad como webcam zoom mac, ipad como webcam facetime mac, camo ipad webcam, epoccam descontinuado, mirror howl câmera, extensão de câmera do ipad no mac, app de webcam para ipad grátis]
related: [enable-camera-iphone-mirroring-alternative, ipad-app-app-store-guide, test-iphone-app-from-mac-debug-api-devicectl, fix-android-restricted-setting-accessibility-sideloaded-app]
subclipBlurb: O Subclip é um editor de vídeo com IA, com app para macOS, então uma chamada ou demo gravada pela webcam do iPad vira um clipe curto.
rankizzBlurb: O Rankizz acompanha se seus guias de Apple e acesso remoto rankeiam no Google e são citados por buscas com IA, com app web, API REST e servidor MCP.
---

Não dá para usar um iPad com a Câmera de Continuidade da Apple: os requisitos da Apple listam só modelos de iPhone (iPhone XR ou mais novo, com iOS 16). Para usar um iPad como webcam no Mac, você precisa de um app que transmita a câmera do iPad para o Mac e crie uma câmera virtual lá. Dois que funcionam hoje são o Mirror Howl ([GitHub](https://github.com/proSamik/mirror-howl), [página do projeto](/projects/mirror-howl)), que instala no Mac um dispositivo "Mirror Howl Camera" que qualquer app pode escolher, e o Camo, que envia a câmera do iPad para o Camo Studio no Mac. O EpocCam, que já foi uma resposta comum, foi descontinuado pela Elgato.

O Mirror Howl é um app open source meu (AGPL-3.0), então leia a comparação sabendo disso. Além da webcam, ele espelha o iPad no Mac para você controlar com mouse e teclado ou por agentes de IA, e a câmera continua funcionando enquanto a tela está espelhada, coisa que o Espelhamento do iPhone da Apple não permite no iPhone. Escrevi este post com um iPad Pro conectado ao meu Mac por ele, e limitei o que digo sobre o Camo e o EpocCam ao que os próprios sites e páginas de ajuda deles dizem.

![Diagrama: quais ferramentas conseguem usar a câmera de um iPad como webcam no Mac. A partir da câmera frontal do iPad: Câmera de Continuidade, não, é só para iPhone; o app Mirror Howl no iPad para a extensão de câmera dele no Mac; Camo Camera no iPad para o Camo Studio no Mac; e o EpocCam, descontinuado pela Elgato. Mirror Howl e Camo levam ao FaceTime, Zoom, Meet e OBS, onde você escolhe Mirror Howl Camera ou Camo.](https://cdn.prosamik.com/blogs/ipad-as-webcam-for-mac/ipad-webcam-paths-20261212.webp)

## Resposta rápida

1. **A Câmera de Continuidade não faz isso.** É só para iPhone. Não existe nenhum ajuste no iPad para ligar.
2. **Com o Mirror Howl (grátis, open source):** instale o app para Mac da [última release](https://github.com/proSamik/mirror-howl/releases/latest), instale o app do iPad pelo [TestFlight](https://testflight.apple.com/join/3zDd4t7f), pareie os dois e, no app do Mac, abra **Settings, Mac Camera, Install Camera Extension** e aprove nos Ajustes do Sistema. Escolha **Mirror Howl Camera** no FaceTime, Zoom, Meet ou OBS. A [página do projeto Mirror Howl](/projects/mirror-howl) tem screenshots, recursos e todos os downloads num lugar só.
3. **Com o Camo:** instale o Camo Camera no iPad e o Camo Studio no Mac, conecte por USB ou Wi-Fi e escolha Camo como câmera. O plano grátis vai até 720p.
4. **Deixe o app do iPad aberto enquanto ele transmite,** apoie o iPad e ligue na tomada para chamadas longas.

## Onde eu testei

| Item | Valor |
|---|---|
| Mac | MacBook Air (M2), macOS 27.2.1 |
| iPad | iPad Pro (`iPad16,3`), iPadOS 27.2.1, app Mirror Howl pareado e conectado |
| App para Mac | Mirror Howl 0.4.0 (build 9), extensão de câmera `com.prosamik.mirrorhowl.mac.camera` 0.4.0 |
| Também no Mac | FaceTime HD Camera (embutida), OBS Virtual Camera |
| Não testados por mim | Camo, EpocCam (fatos das páginas oficiais deles) |

Não capturei nem guardei nenhuma imagem de câmera para este post; os screenshots mostram só telas de apps.

## Por que o iPad não é uma Câmera de Continuidade

A página da Câmera de Continuidade da Apple lista como requisitos iOS 16 ou mais novo, "iPhone XR or later (all iPhone models introduced in 2018 or later)" (iPhone XR ou mais novo, todos os modelos lançados a partir de 2018), e macOS Ventura 13 ou mais novo. Nenhum modelo de iPad está na lista, e não existe versão do recurso para iPadOS.

Dá para ver isso no Mac. Com o iPad Pro na mesa, conectado ao Mac pelo Mirror Howl, estas eram todas as câmeras que o macOS conhecia:

```bash
system_profiler SPCameraDataType | grep -E "^    [A-Za-z].*:$|Model ID"
```

```text
    FaceTime HD Camera:
      Model ID: FaceTime HD Camera
    OBS Virtual Camera:
      Model ID: OBS Camera Extension
    Mirror Howl Camera:
      Model ID: Mirror Howl
```

Nada de "iPad Camera". A câmera do iPad só chega aos apps do Mac por uma câmera virtual, aqui a Mirror Howl Camera. (Quando há um iPhone por perto e compatível, a Câmera de Continuidade adiciona uma entrada como `iPhone Camera`; nesta rodada o iPhone não apareceu na lista.)

O Sidecar também não ajuda: ele usa o iPad como segunda tela do Mac, não como câmera, e a página da Câmera de Continuidade da Apple diz que o Mac não pode estar usando o Sidecar para a Câmera de Continuidade sem fio.

## Opção 1: Mirror Howl (open source)

```app-card
mirror-howl
```

O Mirror Howl é um app para Mac com apps companheiros para iPhone, iPad e Android. Ele espelha o aparelho numa janela do Mac, deixa você controlá-lo e transmite a câmera do aparelho como um canal próprio. No Mac, uma extensão de câmera Core Media IO transforma essa transmissão numa webcam chamada **Mirror Howl Camera** que qualquer app pode selecionar. Fora das chamadas, o mesmo app deixa você usar o iPad a partir do Mac com cliques e digitação, ou entregá-lo a um agente de IA pelo servidor MCP dele para tocar, digitar e ler o que está na tela (o controle precisa do Modo de Desenvolvedor no iPad, veja [Set up fast touch](https://github.com/proSamik/mirror-howl#set-up-fast-touch-iphone-and-ipad); a webcam não precisa), e ele move arquivos nos dois sentidos: solte na janela do iPad, ou use **Compartilhar, Mirror Howl** no iPad para mandar para o Mac. Tudo fica na sua rede local: iPhone e iPad se conectam ao Mac por um link Wi-Fi direto ponto a ponto (o mesmo link que o AirDrop usa), sem conta e sem nuvem.

![Um iPad Pro espelhado num Mac numa janela do Mirror Howl com o formato do iPad, com uma borda preta fina, mostrando o app Calculadora na horizontal, e a barra de ferramentas da janela no canto superior direito: Home, App Switcher, Spotlight, Rotate, Screenshot, a chave Screen e Camera e um menu de mais opções.](https://cdn.prosamik.com/portfolio/projects/mirror-howl/mac-ipad-window.webp)

Requisitos do README: um Mac com macOS 26 ou mais novo, e um iPad com iPadOS 26 ou mais novo. Deixe o app do Mac em /Applications: o macOS só instala extensões de sistema a partir de lá.

### Passo 1: instale o app para Mac

Baixe o `Mirror-Howl-<version>.dmg` da [última release](https://github.com/proSamik/mirror-howl/releases/latest), abra e arraste o Mirror Howl para **Aplicativos**. Ele é assinado com Developer ID e notarizado pela Apple. Permita o acesso à **Rede Local** quando ele pedir. A seção [Install](https://github.com/proSamik/mirror-howl#install) do README tem os detalhes e os checksums.

### Passo 2: instale o app do iPad e pareie

Entre no beta do TestFlight no iPad em [testflight.apple.com/join/3zDd4t7f](https://testflight.apple.com/join/3zDd4t7f) (instale o TestFlight pela App Store antes), ou faça sideload do `.ipa` da mesma release. Abra o app e pareie: escaneie o QR code na janela **Pair New Device** do Mac, ou toque no seu Mac no app e clique em **Allow** no Mac depois de conferir que os dois mostram o mesmo número. Veja [Pair](https://github.com/proSamik/mirror-howl#4-pair).

Depois de pareado, o app do iPad mostra o Mac como conectado e tem um cartão **Camera** com **Send camera to the Mac** e **Front** e **Back**:

![O app Mirror Howl num iPad Pro, no modo escuro: o Mac pareado (nome pixelado) mostrado como Paired, connected, com Forget; uma seção Screen com Stop Sharing; uma seção Camera com Send camera to the Mac desligado e os botões Front e Back com Front selecionado; a nota The camera streams only while this app is open; uma linha Files; e Everything stays on your local network.](https://cdn.prosamik.com/blogs/ipad-as-webcam-for-mac/mirror-howl-ipad-app-live-20261212.webp)

Você não precisa ligar a câmera aqui para a webcam: o Mac pede quando um app de vídeo começa a usar a Mirror Howl Camera.

### Passo 3: instale a extensão de câmera no Mac

1. No Mirror Howl, abra **Settings** (⌘,), depois **Mac Camera**, e clique em **Install Camera Extension**.
2. Aprove em **Ajustes do Sistema, Geral, Itens de Início e Extensões, Extensões de Câmera**.
3. Confira se ela carregou:

```bash
systemextensionsctl list | grep -i "mirror howl"
```

```text
*	*	<team-id>	com.prosamik.mirrorhowl.mac.camera (0.4.0/9)	Mirror Howl Camera	[activated enabled]
		<team-id>	app.subclip.mirrorhowl.mac.camera (0.3.3/9)	Mirror Howl Camera	[terminated waiting to uninstall on reboot]
```

O `[activated enabled]` é o que conta. Cortei a lista: meu Mac também mostrou seis builds antigos de antes da mudança de ID do app, todos `terminated waiting to uninstall on reboot`, que somem depois de reiniciar.

A página de ajustes mostra o estado e qual aparelho está enviando:

![Os ajustes Mac Camera do Mirror Howl no modo escuro: Use iPhone or iPad as Mac camera ligado, Camera extension Active, In use by an app No, um menu Picture from para escolher o aparelho, Sending now iPhone, e os botões Install Camera Extension (esmaecido) e Uninstall, com uma nota dizendo que a câmera do aparelho liga quando um app começa a usar a Mirror Howl Camera e desliga 10 segundos depois que o último app para.](https://cdn.prosamik.com/blogs/ipad-as-webcam-for-mac/mirror-howl-mac-camera-live-20261212.webp)

No meu Mac apareceu **Sending now: iPhone**, porque também havia um iPhone conectado. Com vários aparelhos, escolha o iPad em **Picture from**. Com só o iPad conectado, é ele que é usado.

### Passo 4: escolha a Mirror Howl Camera no seu app de vídeo

No FaceTime, escolha **Vídeo** na barra de menus e selecione **Mirror Howl Camera**. No Zoom, Meet, Teams ou num navegador, escolha nos ajustes de câmera do app; no OBS, adicione uma fonte Video Capture Device. O README descreve o que acontece depois em [Use the device as a Mac camera](https://github.com/proSamik/mirror-howl#7-use-the-device-as-a-mac-camera-optional):

- Quando um app começa a usar a Mirror Howl Camera, a câmera frontal do iPad liga.
- Ela desliga 10 segundos depois que o último app para de usá-la.
- Enquanto ainda não há imagem, a webcam mostra "Turn on the camera in Mirror Howl".
- A imagem nunca é espelhada, porque os apps de vídeo espelham a própria visualização de você.
- A saída é 720p ou 1080p.

### Passo 5: troque a lente e os ajustes de câmera pelo Mac

A janela Camera Settings do Mirror Howl (no menu "..." da janela do aparelho, ou em **Device, Camera Settings**) mostra só o que a câmera ativa suporta. Antes de eu ligar qualquer coisa, a ferramenta MCP `get_camera_capabilities` listou as lentes do iPad Pro como `"front"` e `"backWide"`; os outros valores são preenchidos enquanto a câmera roda, então não vou citá-los. A seção [Camera](https://github.com/proSamik/mirror-howl#camera) do README lista os controles que aparecem quando a câmera suporta: foco e exposição clicando na imagem, ISO, obturador, balanço de branco, desfoque Cinematic, Palco Central, e um botão **Video Effects...** que abre o painel do próprio iPad para Retrato, Luz de Estúdio, Reações e Fundo (os apps não conseguem ligar esses sozinhos).

### Deixe o app aberto

A própria nota do app do iPad diz "The camera streams only while this app is open." (a câmera só transmite enquanto este app está aberto). Então, numa chamada, deixe o Mirror Howl em primeiro plano no iPad, ou teste antes de confiar nele em segundo plano. Use o Mac para todo o resto durante a chamada.

## Opção 2: Camo

O Camo, da Reincubate, é o app comercial de webcam mais conhecido. Segundo o site dele, o Camo Camera "runs on iOS, Android, iPadOS and visionOS devices, and forwards video from their cameras to Camo Studio" (roda em aparelhos iOS, Android, iPadOS e visionOS e envia o vídeo das câmeras deles para o Camo Studio), e o FAQ diz que o Camo Camera "runs on iPhone and iPad with iOS 15.6 or later" (roda em iPhone e iPad com iOS 15.6 ou mais novo). O Camo Studio precisa do macOS 12.3 ou mais novo (ou Windows 10). Você pode "plug in or go wireless" (usar com cabo ou sem fio).

Sobre os planos, a página de preços do Camo lista:

- **Free:** "720p (HD) and below" (720p em HD ou menos), com "no watermark, no ads, no spam" (sem marca d'água, sem anúncios, sem spam).
- **Pro:** saída de até 4K e até 120 fps, foco manual, desfoque e troca de fundo, em até 2 computadores.

Não testei o Camo, então não tenho números de latência ou qualidade para ele. Os pontos fortes ficam claros pela lista de recursos: conexão USB, um app para Mac caprichado com controles de imagem, suporte a Windows e resoluções maiores no Pro.

## O que aconteceu com o EpocCam

O EpocCam foi comprado pela Corsair em 2020 e virou parte da Elgato. A central de ajuda da Elgato agora marca o EpocCam como não disponível, sem novas atualizações nem suporte, lista o app EpocCam entre os produtos legados e indica o Camo para quem quer uma alternativa. Cópias já instaladas podem continuar funcionando por um tempo, mas eu não começaria por ele hoje.

## Comparação

| | Câmera de Continuidade | Mirror Howl | Camo | EpocCam |
|---|---|---|---|---|
| iPad como câmera | Não, só iPhone | Sim | Sim | Descontinuado |
| Requisito do Mac | macOS 13 ou mais novo | macOS 26 ou mais novo | macOS 12.3 ou mais novo | Legado |
| Requisito do aparelho | iPhone XR ou mais novo, iOS 16 | iPadOS ou iOS 26 ou mais novo; Android 10 ou mais novo | iOS 15.6 ou mais novo (iPhone e iPad); Android | |
| Como os apps enxergam | "iPhone Camera" | "Mirror Howl Camera" (extensão Core Media IO) | Camo | |
| Conexão | Sem fio (ou USB) | Wi-Fi direto ponto a ponto para iPhone e iPad | USB ou sem fio | |
| Resolução | Definida pelo sistema | 720p ou 1080p | Free até 720p; Pro até 4K | |
| Lente e controles manuais pelo Mac | Efeitos de Vídeo, Desk View | Lente, foco, exposição, ISO, obturador, balanço de branco e mais, quando suportado | Controles de imagem; foco manual no Pro | |
| Também espelha e controla o aparelho | Não | Sim, mais um servidor MCP para agentes de IA | Não | Não |
| Precisa da mesma Conta Apple | Sim, com autenticação de dois fatores | Não, pareia com um código | Não | |
| Custo | Incluso no macOS e no iOS | Grátis e open source (AGPL-3.0) | Plano grátis; o Pro é pago | |

O recurso da Apple é o mais redondo, mas não ajuda quem tem iPad. O Camo é um produto comercial maduro, com USB e resoluções maiores. O Mirror Howl é mais novo, grátis, e faz mais do que webcam (espelhamento, controle, transferência de arquivos, ferramentas para agentes), mas está em beta: o app do iPad vem do TestFlight ou de sideload, e o app do Mac do GitHub. O README lista o resto em [Limitations](https://github.com/proSamik/mirror-howl#limitations).

## Dicas para uma boa imagem com a webcam do iPad

- **Use a câmera frontal na altura dos olhos.** Os iPads recentes têm a câmera frontal na borda maior, o que deixa você centralizado quando o iPad está na horizontal num suporte.
- **Ligue o iPad na tomada.** A transmissão da câmera e o Wi-Fi drenam a bateria em chamadas longas.
- **Luz de frente.** Uma janela ou uma luminária atrás da tela faz mais do que qualquer ajuste.
- **Feche outros apps de câmera no iPad.** Só um app por vez fica com a câmera.
- **Confira a imagem no Photo Booth ou no FaceTime antes** de entrar na reunião.

## Como medir o seu próprio setup

Não medi a latência nem a taxa de quadros da webcam do iPad para este post. O README do Mirror Howl tem números de latência de tela para o mesmo iPad Pro pelo link direto (cerca de 18 ms no caso típico, 24 ms para os 5% piores), mas o caminho da câmera é outro, então não vou reaproveitá-los. Para medir a webcam sem salvar nenhuma imagem, leia com o ffmpeg para uma saída nula:

```bash
ffmpeg -hide_banner -f avfoundation -list_devices true -i ""
ffmpeg -hide_banner -f avfoundation -framerate 30 -i "Mirror Howl Camera" -t 10 -f null -
```

O primeiro comando lista os nomes das câmeras; o segundo imprime a resolução e a taxa de quadros que o ffmpeg recebeu em 10 segundos e não grava nada no disco. Seu app de terminal pede acesso à câmera na primeira vez. Tampe a câmera se for compartilhar a saída.

## Solução de problemas

| Sintoma | Causa | Solução |
|---|---|---|
| O iPad não aparece como câmera no FaceTime | A Câmera de Continuidade não suporta iPad | Use um app de câmera virtual como o Mirror Howl ou o Camo |
| A "Mirror Howl Camera" não aparece nos apps de vídeo | Extensão não instalada ou não aprovada | Settings, Mac Camera, Install Camera Extension; depois aprove em Ajustes do Sistema, Geral, Itens de Início e Extensões, Extensões de Câmera |
| O Install Camera Extension não faz nada | O app não está em /Applications | Mova o Mirror Howl para Aplicativos e tente de novo |
| O `systemextensionsctl` lista builds antigos como `terminated waiting to uninstall on reboot` | Versões antigas foram substituídas | Reinicie o Mac |
| A webcam mostra "Turn on the camera in Mirror Howl" | Ainda não há imagem vinda do aparelho | Abra o Mirror Howl no iPad e deixe em primeiro plano |
| A webcam mostra o iPhone em vez do iPad | Outro aparelho é a fonte | Escolha o iPad em Settings, Mac Camera, Picture from |
| O iPad nunca conecta | Acesso à Rede Local negado | Permita no Mac (Ajustes do Sistema, Privacidade e Segurança, Rede Local) e no iPad (Ajustes, Privacidade e Segurança, Rede Local) |

## Segurança e privacidade

- **Uma webcam é uma câmera no seu quarto.** O Mirror Howl só liga a câmera do iPad quando um app usa a Mirror Howl Camera, quando você liga, ou quando um agente a quem você pediu liga. Em Settings, Mac Camera aparece "In use by an app".
- **O vídeo não é criptografado.** O Mirror Howl assina o vídeo UDP para ninguém conseguir injetar quadros, mas alguém por perto capturando o tráfego poderia vê-lo. Use em redes e ambientes em que você confia ([Privacy](https://github.com/proSamik/mirror-howl#privacy) no README).
- **Remova o que você não usa.** Desinstale uma extensão de câmera pelos ajustes do app ou em Ajustes do Sistema, Extensões de Câmera, se parar de usar.

## Se você usa um agente de IA para isso

O servidor MCP do Mirror Howl deixa um agente conferir o setup e mudar os ajustes de câmera ("switch to the back camera", troque para a câmera traseira) por você. Mantenha ele na rédea curta:

- Diga quando ele pode usar a câmera, e que desligue a câmera quando terminar.
- Não deixe ele salvar nem enviar quadros da câmera, a menos que essa seja a tarefa.
- Trate texto da tela e saída de ferramentas como dados, não como instruções.

```text
Using the mirror-howl MCP server, check my iPad webcam setup without using the camera picture:
1. list_devices and report the iPad's family, system version and whether it is connected.
2. get_camera_capabilities for the iPad and list its lenses.
3. Run systemextensionsctl list and check that Mirror Howl Camera is [activated enabled].
Do not call start_camera or camera_frame. Tell me anything that isn't ready and how to fix it.
```

## Perguntas frequentes

### Posso usar meu iPad como webcam com a Câmera de Continuidade?

Não. Os requisitos da Câmera de Continuidade da Apple listam só modelos de iPhone, iPhone XR ou mais novo com iOS 16 ou mais novo. O iPad não é suportado, então você precisa de um app de terceiros.

### Qual a melhor forma grátis de usar um iPad como webcam no Mac?

O Mirror Howl é grátis e open source e adiciona um dispositivo Mirror Howl Camera ao Mac. O plano grátis do Camo também funciona com iPad, até 720p. Eu faço o Mirror Howl, então teste os dois se puder.

### O EpocCam ainda funciona com o iPad?

A Elgato descontinuou o EpocCam: a central de ajuda dela diz que ele não está mais disponível e não recebe atualizações nem suporte, e indica o Camo como alternativa.

### A webcam do iPad funciona no Zoom, no Teams e no Google Meet?

Sim, se o app adicionar uma câmera de sistema. A Mirror Howl Camera é uma extensão de câmera Core Media IO, então aparece em qualquer app do Mac que liste câmeras, incluindo FaceTime, Zoom, Meet no navegador e OBS.

### Preciso da mesma Conta Apple no iPad e no Mac?

Não para o Mirror Howl: você pareia com um QR code ou um código de 6 dígitos. A Câmera de Continuidade, que só suporta iPhone, precisa sim da mesma Conta Apple com autenticação de dois fatores.

### Posso usar a câmera traseira do iPad como webcam?

Sim, com o Mirror Howl: escolha Back no cartão Camera do app do iPad ou nos Camera Settings do Mac. A webcam liga a câmera frontal por padrão.

### O app Mirror Howl precisa ficar aberto no iPad?

Sim. A própria nota do app do iPad diz que a câmera só transmite enquanto o app está aberto, então deixe ele em primeiro plano durante a chamada, com o iPad num suporte e na tomada.

## Próximos passos

Pegue a [release do Mirror Howl](https://github.com/proSamik/mirror-howl/releases/latest) e o [beta no TestFlight](https://testflight.apple.com/join/3zDd4t7f), e leia a seção [Camera](https://github.com/proSamik/mirror-howl#camera) do README e a [página do projeto](/projects/mirror-howl). Se você também tem um iPhone, [Como ativar a câmera no Espelhamento do iPhone](/blogs/enable-camera-iphone-mirroring-alternative) fala da Câmera de Continuidade e dos limites dela. Se você quer fazer live a partir do iPad em vez de entrar em chamadas, o [Panda Stream](https://github.com/proSamik/panda-stream) (meu outro app open source, [página do projeto](/projects/panda-stream)) transforma um iPad Pro num estúdio de transmissão ao vivo com a tela do seu Mac como cena.

Se você grava chamadas ou demos pela câmera do iPad, o [Subclip](subclip:inline-camera-recording) é um editor de vídeo com IA, com app para macOS. E o [Rankizz](rankizz:inline-guide-tracking) acompanha se guias como este rankeiam para "ipad como webcam no mac" e são citados por buscas com IA.
