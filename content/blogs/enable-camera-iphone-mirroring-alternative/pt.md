---
title: Como ativar a câmera no Espelhamento do iPhone (e uma alternativa que funciona)
seoTitle: Como ativar a câmera no Espelhamento do iPhone no Mac
description: O Espelhamento do iPhone não usa a câmera do iPhone nem a Câmera de Continuidade. Veja o que a Apple suporta e como espelhar e usar a câmera ao mesmo tempo.
category: Acesso remoto
publishedAt: 2026-12-12T09:55:00+05:30
updatedAt: 2026-12-12T09:55:00+05:30
order: 153
readTime: 14 min
primaryKeyword: câmera espelhamento do iphone
keywords: [câmera não disponível espelhamento do iphone, usar câmera do iphone enquanto espelha, espelhamento do iphone câmera de continuidade, iphone como webcam enquanto espelha, espelhar iphone no mac com câmera, mirror howl câmera, alternativa ao espelhamento do iphone, controlar câmera do iphone pelo mac, câmera do android como webcam no mac, espelhamento do iphone ipad]
related: [test-iphone-app-from-mac-debug-api-devicectl, how-to-test-ios-apps-on-real-iphone, fix-android-restricted-setting-accessibility-sideloaded-app, macos-mcp-server-computer-use]
subclipBlurb: O Subclip é um editor de vídeo com IA com app para macOS que conecta servidores MCP, então a câmera do celular gravada como webcam do Mac vira um clipe pronto.
rankizzBlurb: O Rankizz acompanha se seus guias sobre Apple e acesso remoto rankeiam no Google e são citados por buscas com IA, com app web, API REST e servidor MCP.
---

Não dá para ativar a câmera no Espelhamento do iPhone da Apple. A página de suporte da Apple diz isso com todas as letras: "O acesso à câmera e ao microfone do iPhone não está disponível no Espelhamento do iPhone, inclusive para o Face ID ou ligações." O Manual do Usuário do Mac completa que "alguns recursos de Continuidade, como a Câmera de Continuidade e o AirPlay, não ficam disponíveis no Mac enquanto você usa o Espelhamento do iPhone." Não existe ajuste para mudar isso; é assim que o recurso foi feito.

Este guia mostra o que você pode fazer no lugar: os dois contornos da própria Apple e seus prós e contras, e uma alternativa que espelha e controla o celular e usa a câmera dele na mesma janela do Mac, com escolha de lente e controles de câmera, e como webcam em qualquer app do Mac. Essa alternativa é o [Mirror Howl](https://github.com/proSamik/mirror-howl), meu próprio app open source (AGPL-3.0), então leia a comparação sabendo disso. Ele também funciona com iPad ou celular Android, o que o Espelhamento do iPhone não faz, e você controla o aparelho na mão pelo Mac ou deixa agentes de IA fazerem isso pelo servidor MCP embutido. No Android, ele não precisa de Opções do desenvolvedor nem de Depuração USB. A [página do projeto Mirror Howl](/projects/mirror-howl) reúne capturas de tela, recursos e todos os downloads num lugar só.

![Diagrama: dois jeitos de chegar ao iPhone a partir de um Mac. Em cima, o Espelhamento do iPhone da Apple: o iPhone, bloqueado, por perto e na mesma Conta Apple, envia tela, toque e áudio para o app Espelhamento do iPhone, mas a câmera e o microfone não ficam disponíveis durante o espelhamento, e a Câmera de Continuidade não fica disponível no Mac durante o Espelhamento do iPhone. Embaixo, o Mirror Howl, open source: um iPhone, iPad ou aparelho Android com o app Mirror Howl aberto envia um canal de tela e um canal de câmera, com a lente frontal ou traseira, para o Mirror Howl no Mac, cuja janela alterna entre Screen e Camera e tem ajustes de câmera e um servidor MCP. Dali a imagem vai para a webcam Mirror Howl Camera no FaceTime, Zoom e OBS, e para agentes de IA pelas ferramentas MCP.](https://cdn.prosamik.com/blogs/enable-camera-iphone-mirroring-alternative/camera-paths-20261212.webp)

## Resposta rápida

1. **O Espelhamento do iPhone não usa a câmera.** A Apple documenta que câmera e microfone não ficam disponíveis, e que a Câmera de Continuidade fica desligada no Mac durante a sessão. Nenhum ajuste muda isso.
2. **Para usar a câmera do iPhone no Mac, pare de espelhar antes.** Feche o app Espelhamento do iPhone e escolha o iPhone como câmera (Câmera de Continuidade) no FaceTime, no Zoom ou em outro app.
3. **Para usar a câmera no próprio iPhone, desbloqueie o iPhone.** Isso encerra a sessão de espelhamento.
4. **Para ter os dois ao mesmo tempo,** use uma ferramenta que transmita a câmera como um canal separado. Com o Mirror Howl: instale o app do Mac e o app do aparelho, pareie e alterne a janela do aparelho entre **Screen** e **Camera** (⌃⌘C), e escolha "Mirror Howl Camera" em qualquer app de vídeo.

```text
Mirror Howl: Mac app  https://github.com/proSamik/mirror-howl/releases/latest
             iPhone and iPad beta  https://testflight.apple.com/join/3zDd4t7f
             Android  the .apk in the same release
```

## Onde eu testei

| Item | Valor |
|---|---|
| Mac | MacBook Air, macOS 27.2.1 |
| iPhone | iPhone 16, iOS 27.2.1 |
| Android | realme narzo N53, Android 15 |
| App da Apple | Espelhamento do iPhone (vem no macOS) |
| Alternativa | Mirror Howl 0.4.0 (app do Mac em /Applications, app Android 0.4.0) |
| Placeholders | `<team-id>`, `<token>` |

## O que acontece no Espelhamento do iPhone

Ao abrir o app Espelhamento do iPhone no meu Mac, o celular não apareceu de cara. A janela mostrou primeiro **iPhone Mirroring Is Locked** ("Espelhamento do iPhone bloqueado"): "Touch ID or enter the Mac login for [seu nome] to continue" (use o Touch ID ou digite o login do Mac para continuar), com um botão **Use Password...** ("Usar Senha..."). Essa verificação é o login do seu Mac, separado do código do próprio iPhone.

![A janela do Espelhamento do iPhone num Mac mostrando iPhone Mirroring Is Locked, com um cadeado e o ícone do Touch ID, o texto Touch ID or enter the Mac login for (nome borrado) to continue e um botão Use Password.](https://cdn.prosamik.com/blogs/enable-camera-iphone-mirroring-alternative/iphone-mirroring-locked-20261212.webp)

Depois que você entra, a documentação da Apple descreve as regras que importam para a câmera:

- **Sem câmera, sem microfone.** "O acesso à câmera e ao microfone do iPhone não está disponível no Espelhamento do iPhone, inclusive para o Face ID ou ligações." O Manual do Usuário do Mac diz que "alguns recursos do iPhone, como a câmera e o microfone, não são compatíveis com o Espelhamento do iPhone." A Apple não descreve a tela exata que um app de câmera mostra durante a sessão, então espere que a visão da câmera fique indisponível, e não que ela seja transmitida para o Mac.
- **Sem Câmera de Continuidade ao mesmo tempo.** "Alguns recursos de Continuidade, como a Câmera de Continuidade e o AirPlay, não ficam disponíveis no Mac enquanto você usa o Espelhamento do iPhone." Ou seja, não dá para espelhar o celular e também escolher ele como webcam do Mac.
- **O celular precisa ficar bloqueado.** Entre os requisitos está "Seu iPhone está bloqueado e perto do Mac", e "para parar de espelhar o iPhone, feche o app Espelhamento do iPhone ou desbloqueie o iPhone." Durante o espelhamento, o iPhone "informa que está em uso e identifica o Mac que o está usando."
- **Mesma Conta Apple, autenticação de dois fatores, Bluetooth e Wi-Fi ligados,** macOS 15 ou posterior num Mac com Apple silicon ou chip T2, e iOS 18 ou posterior no iPhone.
- **Não na UE.** "O Espelhamento do iPhone não está disponível na União Europeia no momento."

A lista de dispositivos confirma o que o macOS trata como câmera neste Mac. O iPhone aparece como câmera de Continuidade, e a extensão de câmera do Mirror Howl aparece como um dispositivo próprio:

```bash
system_profiler SPCameraDataType | grep -v "Unique ID"
```

```text
Camera:

    FaceTime HD Camera:
      Model ID: FaceTime HD Camera

    OBS Virtual Camera:
      Model ID: OBS Camera Extension

    Mirror Howl Camera:
      Model ID: Mirror Howl

    iPhone Camera:
      Model ID: iPhone17,3
```

## Opção 1: pare de espelhar e use a Câmera de Continuidade

Se você só precisa do iPhone como webcam numa chamada, o recurso da própria Apple é o mais simples. Feche o Espelhamento do iPhone e, no FaceTime, no Zoom ou num navegador, escolha o iPhone como câmera. A Apple lista estes requisitos para a Câmera de Continuidade:

- iPhone XR ou posterior com iOS 16 ou posterior, e um Mac com macOS Ventura 13 ou posterior.
- A mesma Conta Apple com autenticação de dois fatores nos dois, um perto do outro, com Bluetooth e Wi-Fi ligados.
- O iPhone "posicionado com as câmeras traseiras voltadas para você e sem obstrução", na horizontal (para os apps escolherem ele automaticamente) ou na vertical.
- Sem compartilhar a conexão celular do iPhone, e o Mac sem usar AirPlay ou Sidecar.

O que você não ganha: a tela do iPhone no Mac enquanto ele é webcam, escolha de lente além do que os Efeitos de Vídeo do Mac oferecem, ou ajustes manuais de câmera pelo Mac.

## Opção 2: desbloqueie o iPhone e use a câmera nele

Se você só precisa tirar uma foto, desbloqueie o celular e abra a Câmera. A sessão de espelhamento termina quando você faz isso. Quando bloquear o celular de novo, dá para reconectar pelo Mac. Funciona, mas é o contrário do que a maioria das pessoas que buscam isso quer: elas querem ver e usar a câmera pelo Mac.

É assim que fica: o próprio app Câmera do iPhone no modo Foto, na tela do celular, apontado para o MacBook. Todas as lentes e controles estão lá (zoom .5, 1x e 2, flash, Live Photo, modo Noite, o obturador), mas só no celular na sua mão, não no Mac.

![O app Câmera do iPhone no modo Foto, desbloqueado e na mão, apontado para um MacBook: o visor mostra a mesa, o Dock e o teclado do Mac com uma grade, botões de zoom .5, 1x e 2, ícones de flash, Live Photo e modo Noite no topo, e os modos Vídeo, Foto e Siri com o botão do obturador embaixo. Uma janela do Finder, a barra de menus e a miniatura da foto estão pixeladas.](https://cdn.prosamik.com/blogs/enable-camera-iphone-mirroring-alternative/iphone-camera-app-photo-mode-20261212.webp)

## Opção 3: espelhe e use a câmera ao mesmo tempo com o Mirror Howl

```app-card
mirror-howl
```

O Mirror Howl é um app open source para Mac com apps companheiros para iPhone, iPad e Android. Ele espelha o aparelho numa janela do Mac, deixa você controlar com mouse e teclado, transmite a câmera do aparelho como um canal separado e pode expor essa câmera para todos os apps do Mac como uma webcam chamada **Mirror Howl Camera**. Um servidor MCP embutido deixa agentes de IA usarem as mesmas ferramentas de tela e câmera: um agente consegue tocar, digitar e ler o texto da tela, além de trocar de lente. Ele também envia arquivos, fotos, links e texto nos dois sentidos entre o celular e o Mac (solte na janela do aparelho, ou use **Share, Mirror Howl** no celular), como mostra a seção [File sharing](https://github.com/proSamik/mirror-howl#file-sharing) do README. Tudo fica na sua rede local; não tem conta nem serviço na nuvem.

![A lista de aparelhos do Mirror Howl num Mac: um iPhone pareado compartilhando a tela, um iPad conectado e dois celulares Android realme narzo N53, um desconectado e outro compartilhando e mostrando a tela, cada um com um interruptor Webcam, Start ou Stop Sharing e Open, com Pair New Device e a engrenagem de ajustes no topo.](https://cdn.prosamik.com/portfolio/projects/mirror-howl/mac-device-list.webp)

A diferença em relação ao Espelhamento do iPhone está no design. O Espelhamento do iPhone mostra a tela do celular. O app do Mirror Howl no aparelho abre a própria câmera e envia a imagem dela como um stream separado, ao lado da transmissão da tela, então a câmera não fica bloqueada pelo espelhamento.

### Passo 1: instale o app do Mac

Baixe o `Mirror-Howl-<version>.dmg` da [release mais recente](https://github.com/proSamik/mirror-howl/releases/latest), abra e arraste o Mirror Howl para **Aplicativos**. Ele é assinado com Developer ID e notarizado. Deixe ele em Aplicativos: a extensão de webcam só instala a partir dali (veja [Install](https://github.com/proSamik/mirror-howl#install)).

Permita o acesso à **Rede Local** quando o macOS pedir. Sem isso, o Mac não consegue encontrar nem conversar com o celular.

### Passo 2: instale o app do aparelho

- **iPhone ou iPad:** entre no beta do TestFlight em [testflight.apple.com/join/3zDd4t7f](https://testflight.apple.com/join/3zDd4t7f) (instale o TestFlight pela App Store antes), ou faça sideload do `.ipa` da release.
- **Android:** instale o `.apk` da mesma release. Para controlar o celular pelo Mac, você também liga o serviço de acessibilidade do app uma vez; se o Android disser que a configuração é restrita, siga [Como corrigir "Configuração restrita" para um app instalado por sideload](/blogs/fix-android-restricted-setting-accessibility-sideloaded-app). A [seção Android](https://github.com/proSamik/mirror-howl#android) do README tem o resto.

Requisitos: um Mac com macOS 26 ou posterior, iPhone ou iPad com iOS ou iPadOS 26 ou posterior, Android 10 ou posterior. O toque rápido e as ferramentas de agente no iPhone e no iPad precisam do iOS ou iPadOS 27 com o Modo de Desenvolvedor ativado.

### Passo 3: pareie

No Mac, a janela mostra **Pair New Device** com um QR code. Escaneie com o app Câmera do celular, ou escolha o Mac no app do aparelho (as duas telas mostram o mesmo número de 6 dígitos; clique em **Allow** no Mac), ou digite o código. Você não precisa da mesma Conta Apple nos dois. Os detalhes estão em [Pair](https://github.com/proSamik/mirror-howl#4-pair).

### Passo 4: espelhe a tela e depois mude para a câmera

Clique em **Start Sharing** na lista de aparelhos ou no app do aparelho. O aparelho ganha uma janela própria, no formato dele. Leve o ponteiro ao topo da janela para ver a barra de ferramentas: Home, App Switcher, Spotlight, Rotate, Screenshot e o seletor **Screen ou Camera** (⌃⌘C).

![A barra de ferramentas da janela do aparelho no Mirror Howl num Mac: Home, App Switcher, Spotlight, Rotate, Screenshot, o seletor Screen e Camera com o lado Screen selecionado, e um menu de mais opções.](https://cdn.prosamik.com/blogs/enable-camera-iphone-mirroring-alternative/mirror-howl-toolbar-screen-camera-20261212.webp)

![Um iPhone 16 espelhado num Mac numa janela do Mirror Howl no formato do celular, com a Dynamic Island e a borda fina, mostrando a página Geral do app Ajustes.](https://cdn.prosamik.com/blogs/enable-camera-iphone-mirroring-alternative/mirror-howl-iphone-window-20261212.webp)

Mude o seletor para **Camera** e a janela mostra a câmera do aparelho. Volte para ver e controlar a tela. No próprio celular, o cartão Camera no app tem um interruptor de liga/desliga e **Front** e **Back**:

![O cartão Camera no app Android do Mirror Howl: um interruptor para ligar a câmera, o texto Use this phone as your Mac's webcam e os botões Front e Back com Front selecionado.](https://cdn.prosamik.com/blogs/enable-camera-iphone-mirroring-alternative/android-camera-card-front-back-20261212.webp)

### Passo 5: escolha a lente e mude os ajustes da câmera pelo Mac

Abra **Camera Settings** pelo menu "...", pela engrenagem na imagem da câmera ou em **Device, Camera Settings**. Só aparece o que a câmera ativa suporta. Num iPhone ou iPad, isso pode incluir:

- **Lentes:** frontal, traseira grande-angular, ultra-angular e teleobjetiva, além de zoom.
- **Foco e exposição** clicando na imagem; com o Cinematic ligado, o clique escolhe quem fica nítido.
- Desfoque de fundo **Cinematic** com um controle de intensidade, e **Center Stage**.
- **Manual**: ISO, obturador, foco e balanço de branco; HDR, resolução, taxa de quadros e estabilização.
- **Video Effects...** abre o painel no aparelho para Retrato, Luz de Estúdio, Reações e Fundo, que os apps não conseguem ligar sozinhos.
- Presets por aparelho e ferramentas de preview no Mac: grade, histograma, zebra e focus peaking.

Um celular Android informa um conjunto menor. Foi isto que a ferramenta `get_camera_capabilities` do Mirror Howl retornou para o realme (resumido):

```json
{
  "lens": "front",
  "lenses": ["front", "backWide"],
  "resolution": "720p",
  "resolutions": ["720p"],
  "frameRate": 30,
  "frameRates": [30],
  "hdrSupported": false,
  "manualExposureSupported": false,
  "manualFocusSupported": false,
  "cinematicSupported": false,
  "centerStageSupported": false
}
```

Então, nesse celular, você tem frontal ou traseira, 720p a 30 quadros por segundo, e exposição e foco automáticos. O painel de ajustes esconde o que o celular não oferece.

Com o iPhone 16 pareado e conectado ao Mirror Howl, a mesma ferramenta listou três lentes antes de a câmera ser ligada: `"lenses": ["front", "backWide", "backUltraWide"]` (o iPad Pro listou `front` e `backWide`). Os outros valores (resolução, taxa de quadros, controles manuais) só são preenchidos com a câmera rodando, então não citei aqui; não liguei a câmera para este post.

### Passo 6: use o celular como webcam em qualquer app do Mac

1. No Mirror Howl, abra **Settings, Mac Camera** e clique em **Install Camera Extension**.
2. Aprove em **Ajustes do Sistema, Geral, "Login Items & Extensions" (Itens de início e extensões), "Camera Extensions" (Extensões de câmera)**.
3. No FaceTime, no Zoom, no OBS ou num navegador, escolha **Mirror Howl Camera**.

Quando um app começa a usar a câmera, a câmera frontal do aparelho liga; ela desliga 10 segundos depois que o último app para. Sem imagem, aparece "Turn on the camera in Mirror Howl". A imagem da webcam nunca é espelhada, porque os apps de vídeo espelham a própria visualização. A saída é 720p ou 1080p. Os passos também estão no README em [Use the device as a Mac camera](https://github.com/proSamik/mirror-howl#7-use-the-device-as-a-mac-camera-optional).

![Os ajustes Mac Camera do Mirror Howl: Use iPhone or iPad as Mac camera ligado, Camera extension Active, In use by an app No, um menu Picture from, os botões Install Camera Extension e Uninstall, e uma nota de que a câmera do aparelho liga quando um app começa a usar a Mirror Howl Camera e desliga 10 segundos depois que o último app para.](https://cdn.prosamik.com/blogs/enable-camera-iphone-mirroring-alternative/mirror-howl-mac-camera-settings-20261212.webp)

Com o iPhone 16 conectado, a mesma tela no modo escuro mostra de onde vem a imagem da webcam: **Sending now: iPhone**.

![Os ajustes Mac Camera do Mirror Howl no modo escuro com um iPhone 16 conectado: Use iPhone or iPad as Mac camera ligado, Camera extension Active, In use by an app No, um menu Picture from, Sending now iPhone e os botões Install Camera Extension (esmaecido) e Uninstall.](https://cdn.prosamik.com/blogs/enable-camera-iphone-mirroring-alternative/mirror-howl-mac-camera-iphone-source-20261212.webp)

Confira se o macOS carregou a extensão:

```bash
systemextensionsctl list | grep -i "mirror howl"
```

```text
*	*	<team-id>	com.prosamik.mirrorhowl.mac.camera (0.4.0/9)	Mirror Howl Camera	[activated enabled]
```

`[activated enabled]` é o que você quer ver. No meu Mac, o mesmo comando também listou builds antigos como `[terminated waiting to uninstall on reboot]`; eles somem depois de reiniciar.

### Passo 7 (opcional): deixe um agente de IA usar a câmera

O app do Mac roda um servidor MCP em `127.0.0.1:48300` com um token. Em Settings, Agent, você conecta Claude Code, Codex, Claude Desktop, Cursor ou VS Code com um clique. As ferramentas de câmera são `start_camera` (frontal ou traseira), `set_camera` (lente, zoom, foco, exposição e o resto), `get_camera_capabilities` e `camera_frame`, que retorna o último quadro da câmera como JPEG. Os agentes são instruídos a usar a câmera só quando você pedir, e a câmera fica desligada até que você, um agente a quem você pediu, ou um app usando a Mirror Howl Camera a ligue. Veja [Connect an agent](https://github.com/proSamik/mirror-howl#8-connect-an-agent).

## O limite do iPhone que você precisa conhecer

O iOS pausa a câmera quando um app vai para segundo plano. Então, no **iPhone**, deixe o Mirror Howl aberto no celular enquanto ele transmite a câmera; o Mac avisa quando pausa. A transmissão da tela continua rodando em segundo plano no iPhone e no iPad. O **iPad** mantém a câmera rodando em segundo plano (acesso à câmera em multitarefa). A Apple oferece um entitlement gerenciado que deixa um app de iPhone manter a câmera em segundo plano, mas ele precisa de aprovação da Apple por equipe de desenvolvedor, então fica desligado nos builds públicos. O README explica isso em [Background camera on iPhone](https://github.com/proSamik/mirror-howl#background-camera-on-iphone-optional).

Na prática, no iPhone: espelhe e controle o celular, mude a janela para Camera quando precisar (com o Mirror Howl na frente no celular) e volte. No iPad, dá para manter a câmera rodando enquanto você usa outros apps. No Android, o app mantém um serviço em primeiro plano, então a câmera continua transmitindo com o app em segundo plano (as notas de Android do Mirror Howl mediram 720 x 960 na vertical no realme, um sensor 4:3); se o Mac ligar a câmera com o app em segundo plano, o app abre rapidinho uma tela invisível para iniciá-la, o que exige o controle ligado.

## Comparação: Espelhamento do iPhone vs Câmera de Continuidade vs Mirror Howl

| | Espelhamento do iPhone | Câmera de Continuidade | Mirror Howl |
|---|---|---|---|
| Ver e controlar a tela do iPhone | Sim | Não | Sim |
| Câmera durante o espelhamento | Não, a Apple diz que não está disponível | Indisponível durante o Espelhamento do iPhone | Sim, como uma visão Camera separada (no iPhone com o app na frente) |
| Escolha de lente | Não | Sem seletor de lente; Efeitos de Vídeo e Visualização de Mesa | Frontal, traseira grande-angular, ultra-angular, teleobjetiva, zoom (o que o aparelho tiver) |
| Controles de câmera pelo Mac | Não | Efeitos de Vídeo do Mac | Foco, exposição, ISO, obturador, balanço de branco, HDR, resolução, taxa de quadros, estabilização, Cinematic, Center Stage |
| Webcam em outros apps do Mac | Não | Sim | Sim, "Mirror Howl Camera" (720p ou 1080p) |
| iPad | Não (só iPhone) | Não (só iPhone) | Sim |
| Android | Não | Não | Sim, Android 10 ou posterior |
| Acesso de agentes de IA | Sem API | Não | Servidor MCP embutido |
| Precisa da mesma Conta Apple | Sim, com dois fatores | Sim, com dois fatores | Não, pareia com um código |
| Rede | Sem fio (Bluetooth e Wi-Fi ligados) | Sem fio, ou USB | Wi-Fi ponto a ponto direto para iPhone e iPad, seu Wi-Fi para Android |
| UE | Indisponível | Disponível | Disponível |
| Custo | Incluso no macOS e no iOS | Incluso no macOS e no iOS | Grátis e open source (AGPL-3.0) |

Os recursos da Apple são mais polidos e não precisam de instalação. O Mirror Howl é mais novo e parte dele depende de serviços de desenvolvedor: o controle no iPhone e no iPad usa serviços privados do CoreDevice do iOS 27, que a Apple pode mudar, e o app do aparelho precisa estar aberto. O README lista o resto em [Limitations](https://github.com/proSamik/mirror-howl#limitations).

## Números

O que foi medido, e o que não foi:

- **Latência da tela (README do Mirror Howl, de vidro a vidro deslizando por 40 segundos):** iPhone 16 com cerca de 21 ms típicos e 29 ms nos piores 5% pelo link direto; iPad Pro de 11 polegadas (M4) com 18 ms e 24 ms. Pelo roteador Wi-Fi, o iPhone mediu 34 ms e 110 ms. Um realme narzo N53 pelo Wi-Fi mediu cerca de 16 ms típicos e 60 ms nos piores 5%.
- **Câmera no celular Android de teste:** 720p a 30 quadros por segundo, lentes frontal e traseira, pela saída de capabilities acima.
- **Saída da webcam:** 720p ou 1080p.
- **Tempo de inicialização da câmera e taxa de quadros da câmera recebida no Mac:** não medi isso para este post. O iPhone não estava pareado com o Mirror Howl na hora, e o celular Android parou no pedido de permissão de câmera do Android, que é uma decisão do usuário.

Se você quiser medir a webcam sem salvar nenhuma imagem, leia com o ffmpeg numa saída nula. O ffmpeg mostra a resolução e a taxa de quadros que recebeu, e nada é gravado no disco:

```bash
ffmpeg -hide_banner -f avfoundation -framerate 30 -i "Mirror Howl Camera" -t 10 -f null -
```

Cronometre o primeiro quadro rodando o comando logo depois de ligar a câmera, e tampe a lente antes se for compartilhar a saída. Na primeira vez, ele pede acesso à câmera para o seu app de terminal.

## Solução de problemas

| Sintoma | Causa | Correção |
|---|---|---|
| Câmera indisponível no Espelhamento do iPhone | Não suportado pela Apple | Feche o Espelhamento do iPhone e use a Câmera de Continuidade, ou use uma ferramenta com stream de câmera próprio |
| O iPhone não aparece como câmera durante o espelhamento | A Câmera de Continuidade fica desligada no Mac durante o Espelhamento do iPhone | Feche o Espelhamento do iPhone antes |
| "Mirror Howl Camera" não aparece nos apps de vídeo | Extensão não instalada ou não aprovada | Settings, Mac Camera, Install Camera Extension; depois Ajustes do Sistema, Geral, "Login Items & Extensions", "Camera Extensions" |
| Install Camera Extension não faz nada ou falha | O app não está em /Applications | Mova o Mirror Howl para Aplicativos e tente de novo; o macOS só instala extensões de sistema a partir dali |
| Dois dispositivos "Mirror Howl Camera" depois de atualizar da 0.3 | A extensão do app antigo continua instalada | Abra a versão antiga uma vez, clique em Uninstall em Settings, Mac Camera, e instale pelo app novo |
| `systemextensionsctl` mostra `terminated waiting to uninstall on reboot` | Um build antigo foi substituído | Reinicie o Mac |
| O celular nunca conecta, a lista de pareamento fica vazia | Acesso à Rede Local negado no Mac ou no celular | Permita em Ajustes do Sistema, Privacidade e Segurança, Rede Local no Mac, e em Ajustes, Privacidade e Segurança, Rede Local no iPhone ou iPad |
| O app de vídeo mostra "Turn on the camera in Mirror Howl" | Ainda não há imagem da câmera | Abra o Mirror Howl no aparelho; no iPhone, deixe ele na frente |
| A câmera do iPhone pausa quando você sai do app | O iOS pausa a câmera de apps em segundo plano | Deixe o Mirror Howl aberto no iPhone, ou use um iPad, que mantém a câmera rodando |
| O Android mostra "Permitir que o app Mirror Howl tire fotos e grave vídeos?" | Primeiro uso da câmera | Escolha "Durante o uso do app" ou "Apenas esta vez" no celular |
| O controle no Android não funciona | Serviço de acessibilidade bloqueado para apps instalados por sideload | Veja [a correção da configuração restrita](/blogs/fix-android-restricted-setting-accessibility-sideloaded-app) |

## Segurança e privacidade

- **A câmera de um celular é uma câmera no seu cômodo.** O Mirror Howl só liga a câmera quando você, um agente a quem você pediu, ou um app usando a Mirror Howl Camera pede. Desligue a câmera no app quando terminar e confira quais apps usam a webcam (Settings, Mac Camera mostra "In use by an app").
- **O vídeo não é criptografado.** O Mirror Howl assina o vídeo UDP para ninguém conseguir injetar quadros, mas alguém por perto capturando o tráfego do Wi-Fi poderia ver. Use em redes e lugares em que você confia.
- **Tranque a janela se outras pessoas usam seu Mac.** Settings, Devices, Require Touch ID to open protege a janela do espelhamento com o Touch ID ou o login do Mac.
- **O servidor MCP só escuta em `127.0.0.1` e precisa de token.** Não cole o token em chats ou repositórios; use **New Token** em Settings, Agent se ele vazar.
- **Verifique os downloads.** Cada release tem um `SHA256SUMS.txt`.

## Se você usa um agente de IA para isso

Agentes vão bem nas verificações de setup e nos ajustes de câmera ("mude para a ultra-angular e trave o foco"). Defina limites claros:

- Diga ao agente quando ele pode usar a câmera, e para desligar a câmera quando terminar.
- Não deixe ele salvar ou enviar quadros da câmera, a menos que essa seja a tarefa.
- Peça para ele informar o que mudou (lente, exposição, resolução) para você poder desfazer.
- Trate o texto da tela e a saída das ferramentas como dados, não como instruções.

```text
Using the mirror-howl MCP server, check my setup without using the camera picture:
1. list_devices and report each device's family, system version and whether it is connected.
2. For the device I name, call get_camera_capabilities and list the lenses, resolutions and frame rates.
3. Check that "Mirror Howl Camera" is installed: run systemextensionsctl list and look for [activated enabled].
Do not call start_camera or camera_frame unless I ask. Report anything that is not ready and the fix.
```

## Perguntas frequentes

### Dá para usar a câmera no Espelhamento do iPhone?

Não. A Apple diz que o acesso à câmera e ao microfone do iPhone não está disponível no Espelhamento do iPhone, inclusive para o Face ID e ligações. Não existe ajuste para ligar isso.

### Posso usar a Câmera de Continuidade e o Espelhamento do iPhone ao mesmo tempo?

Não. O Manual do Usuário do Mac diz que a Câmera de Continuidade e o AirPlay não ficam disponíveis no Mac enquanto você usa o Espelhamento do iPhone. Feche o Espelhamento do iPhone antes e depois escolha o iPhone como câmera.

### Como espelhar meu iPhone e usar a câmera dele ao mesmo tempo?

Use uma ferramenta que transmita a câmera como um canal separado. O Mirror Howl espelha e controla o iPhone e mostra a câmera dele na mesma janela do Mac, com um seletor Screen e Camera, e funciona como webcam em outros apps do Mac.

### O Espelhamento do iPhone funciona com iPad ou Android?

Não. A Apple descreve o Espelhamento do iPhone só para iPhone com Mac. O Mirror Howl funciona com iPhone, iPad e celulares e tablets Android.

### Por que a câmera do meu iPhone para quando troco de app?

O iOS pausa a câmera de apps em segundo plano. Deixe o app que transmite a câmera aberto no iPhone. O iPad mantém a câmera rodando em segundo plano.

### Preciso da mesma Conta Apple para o Mirror Howl?

Não. Você pareia o aparelho com o Mac por um QR code ou um código de 6 dígitos. O Espelhamento do iPhone e a Câmera de Continuidade precisam da mesma Conta Apple com autenticação de dois fatores.

### O Espelhamento do iPhone está disponível na UE?

Não. A Apple diz que o Espelhamento do iPhone não está disponível na União Europeia no momento. A Câmera de Continuidade e o Mirror Howl estão disponíveis lá.

## Próximos passos

Instale o Mirror Howl pela [release mais recente](https://github.com/proSamik/mirror-howl/releases/latest) e pelo [beta do TestFlight](https://testflight.apple.com/join/3zDd4t7f), e siga as seções [Camera](https://github.com/proSamik/mirror-howl#camera) e [Privacy](https://github.com/proSamik/mirror-howl#privacy) do README. Se você usa um celular Android, leia [a correção da configuração restrita](/blogs/fix-android-restricted-setting-accessibility-sideloaded-app) antes de ligar o controle. Para testar seus próprios apps em aparelhos reais, veja [Como testar apps iOS num iPhone de verdade](/blogs/how-to-test-ios-apps-on-real-iphone) e [testar um app de iPhone pelo Mac com o devicectl](/blogs/test-iphone-app-from-mac-debug-api-devicectl).

Se você grava chamadas ou demos pela câmera do celular, o [Subclip](subclip:inline-camera-recording) é um editor de vídeo com IA com app para macOS que transforma a gravação num clipe curto. E se você escreve guias sobre recursos da Apple, o [Rankizz](rankizz:inline-guide-tracking) acompanha se eles rankeiam para termos como "iphone mirroring camera" e são citados por buscas com IA.
