---
title: Melhores formas de usar um celular Android como webcam no Mac
seoTitle: Melhores formas de usar um celular Android como webcam no Mac
description: Compare Mirror Howl, Camo, Iriun, DroidCam e scrcpy para usar um celular Android como webcam no Mac: suporte ao Mac, Wi-Fi ou USB, resolução e preço.
category: Acesso remoto
publishedAt: 2026-12-12T10:41:00+05:30
updatedAt: 2026-12-12T10:41:00+05:30
order: 155
readTime: 13 min
primaryKeyword: celular android como webcam no mac
keywords: [celular android como webcam no mac, usar android como webcam no mac, webcam android para macbook, camo android mac, iriun webcam mac, droidcam mac, câmera scrcpy mac, zoom da câmera android no mac, webcam sem fio android mac, mirror howl câmera]
related: [best-ways-mirror-control-android-phone-from-mac, enable-camera-iphone-mirroring-alternative, best-ways-transfer-files-android-to-mac-wireless, fix-android-restricted-setting-accessibility-sideloaded-app]
subclipBlurb: O Subclip é um editor de vídeo com IA que tem app para macOS e se conecta a servidores MCP, então uma chamada ou demo gravada pela webcam do celular Android vira um clipe pronto.
rankizzBlurb: O Rankizz acompanha se seus guias de webcam e configuração do Mac rankeiam no Google e são citados por buscas com IA, com app web, API REST e servidor MCP.
---

O macOS não tem um jeito nativo de usar um celular Android como webcam. A Câmera de Continuidade só funciona com iPhone. Para usar um celular Android no FaceTime, Zoom, Google Meet ou OBS, você instala um app no celular e um companheiro no Mac que transforma o vídeo do celular numa câmera que o Mac consegue escolher.

As opções que suportam Mac hoje são **Camo**, **Iriun**, **DroidCam** (pelo plugin do OBS no Mac), **scrcpy** (câmera numa janela, não uma webcam) e **Mirror Howl** ([GitHub](https://github.com/proSamik/mirror-howl), [página do projeto](/projects/mirror-howl)). Este guia compara todas no que importa num Mac: se você ganha uma câmera de sistema de verdade, Wi-Fi ou USB, resolução, extras e preço. O Mirror Howl é um app open source meu (AGPL-3.0); os detalhes das outras ferramentas vêm dos sites oficiais delas, e os números do Mirror Howl foram medidos num celular real para este post.

![Diagrama: como a câmera de um Android vira webcam do Mac. Um celular Android roda um app de câmera (Mirror Howl, DroidCam, Camo ou Iriun) e envia o vídeo por Wi-Fi (ou USB em alguns deles) para um app no Mac que decodifica, o que alimenta uma câmera virtual (uma extensão de câmera ou uma fonte do OBS) que FaceTime, Zoom, Google Meet e OBS conseguem escolher. Abaixo, os números do Mirror Howl medidos num realme narzo N53: H.264 720p a 30 quadros por segundo com a lente frontal ou traseira, a câmera ligada de 405 a 528 milissegundos depois do start_camera, e desligada 10 segundos depois que o último app para.](https://cdn.prosamik.com/blogs/best-ways-android-phone-as-webcam-mac/android-webcam-path-20261212.webp)

## Resposta rápida

- **Mais polido, suporte amplo a apps:** **Camo**. O Camo Camera roda no Android 9 e mais novos, o Camo Studio no macOS 12.3 e mais novos, por USB ou sem fio. Tem versão gratuita e upgrade Pro.
- **Simples e grátis para começar:** **Iriun Webcam**. Um app para Mac que exige macOS 12.3 ou mais novo e um app para celular no Google Play.
- **Você faz live com o OBS:** **DroidCam**. O site lista clientes para Windows e Linux; no Mac você usa o plugin DroidCam OBS, então a câmera fica no OBS e não em todos os apps.
- **Você também quer espelhar e controlar o celular, ou quer open source:** **Mirror Howl**. A câmera do celular aparece na janela do Mac ao lado da tela dele, e a "Mirror Howl Camera" aparece em todos os apps do Mac. Você controla o celular na mão ou por agentes de IA (um servidor MCP embutido), sem Modo de desenvolvedor nem depuração USB. Grátis, sem conta, só na rede local.
- **Você só precisa ver a câmera, não usar como webcam:** `scrcpy --video-source=camera` (Android 12 e mais novos) abre a câmera numa janela.

## Onde eu testei

| Item | Valor |
|---|---|
| Mac | MacBook Air, macOS 27.2.1 |
| Android | realme narzo N53 (RMX3761), Android 15, câmera frontal e traseira |
| Wi-Fi | o celular em Wi-Fi 4 (802.11n) de 2,4 GHz, link de 150 Mbit/s |
| Mirror Howl | Mac 0.4.0 (build 9) com a extensão de câmera ativa, Android 0.4.0 (versionCode 4) |
| Medido ao vivo | tempo de início da câmera e recursos pelo servidor MCP do Mirror Howl |
| Não feito | nenhuma imagem da câmera foi vista ou salva para este post; a câmera estava virada para o cômodo |
| Placeholders | `<team-id>` |

Eu não instalei Camo, Iriun nem DroidCam para este post; as linhas deles vêm dos próprios sites.

## Tabela comparativa

| | Mirror Howl | Camo | Iriun | DroidCam | scrcpy |
|---|---|---|---|---|---|
| Requisito no Mac | macOS 26 ou mais novo | macOS 12.3+ | macOS 12.3+ | OBS com o plugin DroidCam OBS | macOS (qualquer um para o qual ele compile) |
| Requisito no Android | Android 10+ | Android 9.0+ | Não informado no site | Não informado na página inicial | Android 12+ para a câmera |
| Aparece como câmera em todos os apps do Mac | Sim, "Mirror Howl Camera" | Sim, pelo Camo Studio | Sim, app "Webcam for Mac" | Só dentro do OBS no Mac | Não, só uma janela |
| Conexão | Seu Wi-Fi | USB ou sem fio | Sem fio | Wi-Fi ou USB | USB ou Wi-Fi via adb |
| Resolução | 720p do celular, saída da webcam em 720p ou 1080p | Não listada na página | Não listada na página | "Up to 1080p video as a webcam and up to 4K video with OBS integration" | O que a câmera oferecer |
| Também espelha e controla o celular | Sim | Não | Não | Não | Sim (modo tela) |
| Grátis | Sim, tudo | Versão gratuita, upgrade Pro | Download grátis | "Free unlimited usage at standard definition" | Sim |
| Open source | Sim, AGPL-3.0 | Não | Não | Não | Sim, Apache 2.0 |

"Não listada" significa que a página que eu consultei não dizia. Planos pagos e preços mudam, então confira cada site antes de comprar.

## Opção 1: Camo

O Camo (da Reincubate, agora em camo.com) é o mais completo dos apps comerciais. O FAQ diz "Camo Camera runs on iOS 15.6+ and Android 9.0+" e "Camo Studio runs on macOS 12.3+ and Windows 10+", e o site diz "plug in or go wireless with your iOS or Android device". Um banner diz que o Camo Studio para Android está "now in open beta, free on Google Play". Há uma versão gratuita e uma opção **Upgrade to Pro**; a página não lista quais recursos são só do Pro.

**Bom para:** chamadas de vídeo em que você quer uma imagem caprichada e configuração fácil. **Cuidado com:** conta e upgrade Pro para alguns recursos; confira a divisão atual de recursos no site.

## Opção 2: Iriun Webcam

O Iriun Webcam é um app para Mac ("MacOS 12.3 or later required") mais um app para celular no Google Play, e descreve o celular como "a wireless webcam". A página inicial não informa versões do Android, limites de resolução nem o que uma versão paga acrescenta.

**Bom para:** começar rápido e de graça no Mac. **Cuidado com:** limites que o site não explica; teste no seu app de chamadas antes de depender dele.

## Opção 3: DroidCam (pelo OBS no Mac)

A página inicial do DroidCam lista um cliente para Windows e um para Linux, diz que "works over local WiFi & USB", oferece "free unlimited usage at standard definition" e "up to 1080p video as a webcam and up to 4K video with OBS integration". O plugin DroidCam OBS é o caminho no Mac: o celular vira uma fonte no OBS, e aí você usa a câmera virtual do próprio OBS se precisar dele no Zoom ou no Meet.

**Bom para:** streamers que já vivem no OBS. **Cuidado com:** no Mac é um fluxo do OBS, não uma câmera em todos os apps por conta própria.

## Opção 4: scrcpy (câmera numa janela)

O modo câmera do scrcpy precisa de Android 12 ou mais novo: `scrcpy --video-source=camera`, e ele troca o áudio para o microfone por padrão. A documentação descreve o uso como webcam "combined with the V4L2 feature on Linux", então no Mac você ganha uma janela, não uma câmera de sistema. Se você só precisa ver o que a câmera do celular vê (um documento, um quadro branco, um aparelho na bancada), isso basta, e é grátis. Precisa de depuração USB, como tudo no scrcpy.

## Opção 5: Mirror Howl (meu app open source)

```app-card
mirror-howl
```

O [Mirror Howl](https://github.com/proSamik/mirror-howl) espelha e controla um celular Android (ou iPhone ou iPad) a partir de um Mac e transmite a câmera do dispositivo como um canal próprio. O app para Mac contém uma extensão de câmera Core Media IO, a **Mirror Howl Camera**, que todo app do Mac enxerga como uma câmera normal. A câmera e a tela são streams separados, então você pode compartilhar a tela do celular e continuar usando ele como webcam, e clicar ou digitar na tela espelhada você mesmo ou deixar um agente de IA comandar pelo servidor MCP (tocar, digitar, ler o texto na tela). Ele também envia arquivos nos dois sentidos entre o celular e o Mac, além de links e texto ([File sharing](https://github.com/proSamik/mirror-howl#file-sharing)). A página do projeto está em [/projects/mirror-howl](/projects/mirror-howl).

![A lista de dispositivos do Mirror Howl num Mac: um iPhone pareado compartilhando a tela, um iPad conectado e dois celulares Android realme narzo N53, um não conectado e outro compartilhando e mostrando a tela, cada um com uma chave Webcam, Start ou Stop Sharing e Open, com Pair New Device e a engrenagem de ajustes no topo.](https://cdn.prosamik.com/portfolio/projects/mirror-howl/mac-device-list.webp)

Antes de começar, isto é o que a câmera de um celular em cima da mesa vê. Tirei com o próprio app Câmera do realme, apontado para o MacBook para o qual ele ia transmitir:

![O app Câmera do próprio realme narzo N53 no modo Foto, apontado para um MacBook Air: a mesa do Mac com um widget de data mostrando Saturday 12 December e o Dock, o teclado e o trackpad abaixo, o selo HDR no topo e os modos Night, Video, Photo, Portrait e 50M embaixo.](https://cdn.prosamik.com/blogs/best-ways-android-phone-as-webcam-mac/realme-camera-app-pointed-at-mac-20261212.webp)

### Passo 1: instale e pareie

Instale o `Mirror-Howl-0.4.0.dmg` no Mac (deixe na pasta **Aplicativos**: o macOS só instala extensões de câmera a partir dela) e o `Mirror-Howl-0.4.0.apk` no celular, os dois da [última release](https://github.com/proSamik/mirror-howl/releases/latest). Pareie com o QR code. A configuração completa está em [Melhores formas de espelhar e controlar um celular Android pelo Mac](/blogs/best-ways-mirror-control-android-phone-from-mac) e na seção [Install](https://github.com/proSamik/mirror-howl#install) do README.

### Passo 2: instale a extensão de câmera uma vez

No Mirror Howl no Mac: **Settings, Mac Camera, Install Camera Extension**, depois aprove em **Ajustes do Sistema, Geral, "Login Items & Extensions" (Itens de Início e Extensões), Extensões de Câmera**. Confira se o macOS carregou:

```bash
systemextensionsctl list | grep -i "mirror howl camera" | head -1
```

```text
*	*	<team-id>	com.prosamik.mirrorhowl.mac.camera (0.4.0/9)	Mirror Howl Camera	[activated enabled]
```

`[activated enabled]` é o que você quer ver. A lista de câmeras deve então incluir a extensão:

```bash
system_profiler SPCameraDataType | grep -A1 "Mirror Howl"
```

```text
    Mirror Howl Camera:
      Model ID: Mirror Howl
```

### Passo 3: deixe o celular usar a câmera

Na primeira vez, o Android pergunta se o Mirror Howl pode tirar fotos e gravar vídeos. Escolha **Durante o uso do app** (ou Apenas esta vez). No celular, o card **Camera** do app tem a chave e **Front** ou **Back**:

![O card Camera no app Mirror Howl para Android, modo escuro: o título Camera com uma chave desligada, o texto Use this phone as your Mac's webcam e os botões Front e Back, com Front selecionado.](https://cdn.prosamik.com/blogs/best-ways-android-phone-as-webcam-mac/mirror-howl-android-camera-card-20261212.webp)

### Passo 4: escolha o celular como webcam

No Mac, a lista de dispositivos tem uma chave **Webcam** para cada dispositivo; ela define qual celular alimenta a Mirror Howl Camera:

![A linha do realme narzo N53 na lista de dispositivos do Mirror Howl num Mac: Android Device, Sharing its screen, uma chave Webcam, Stop Sharing e Open.](https://cdn.prosamik.com/blogs/best-ways-android-phone-as-webcam-mac/mac-device-list-webcam-switch-20261212.webp)

Depois escolha **Mirror Howl Camera** no FaceTime, Zoom, Meet, OBS ou no seu navegador. Quando um app começa a usá-la, a câmera do celular liga; ela desliga 10 segundos depois que o último app para. Sem imagem, ela mostra "Turn on the camera in Mirror Howl". A imagem da webcam nunca é espelhada, porque os apps de vídeo espelham a própria visualização. O README trata disso em [Use the device as a Mac camera](https://github.com/proSamik/mirror-howl#7-use-the-device-as-a-mac-camera-optional).

### Passo 5: escolha a lente pelo Mac

Na janela do dispositivo, troque **Screen** por **Camera** (⌃⌘C) para ver a câmera ao lado da tela do celular, e abra **Camera Settings** para ver o que o celular suporta. No Android o app mantém um serviço em primeiro plano, então a câmera continua transmitindo com o app em segundo plano; se o Mac liga a câmera com o app em segundo plano, ele abre por um instante uma tela invisível para iniciá-la, o que exige o controle ativado.

## O que o realme narzo N53 oferece (medido)

A ferramenta `get_camera_capabilities` do Mirror Howl pergunta ao celular o que a câmera dele consegue fazer. Para o realme ela retornou (resumido):

```json
{
  "lens": "front",
  "lenses": ["front", "backWide"],
  "resolution": "720p",
  "resolutions": ["720p"],
  "frameRate": 30,
  "frameRates": [30],
  "minZoom": 1,
  "maxZoom": 1,
  "hdrSupported": false,
  "manualExposureSupported": false,
  "manualFocusSupported": false,
  "torchSupported": false,
  "cinematicSupported": false,
  "centerStageSupported": false
}
```

Então, neste celular de entrada, você tem frontal ou traseira, 720p a 30 quadros por segundo, foco e exposição automáticos, sem faixa de zoom informada. iPhones e iPads informam bem mais (ultra-angular, teleobjetiva, ISO e obturador manuais, desfoque do modo Cinema, Palco Central); o painel de ajustes só mostra o que a câmera ativa suporta. O lado Android transmite H.264 720p a 30 fps, 4 Mbps (2 a 6), na vertical, e em retrato mediu 720 x 960 neste celular (um sensor 4:3), segundo o [docs/android.md](https://github.com/proSamik/mirror-howl/blob/main/docs/android.md).

**Tempo de início da câmera.** Chamei `start_camera` e depois consultei `list_devices` até `cameraStreaming` virar true, três vezes, com `stop_camera` e uma pausa de 3 segundos entre as rodadas. Nenhum quadro foi pedido nem visto.

| Rodada | Chamada `start_camera` retornou | Transmitindo no Mac depois de |
|---|---|---|
| 1 | 186 ms | 528 ms |
| 2 | 69 ms | 405 ms |
| 3 | 83 ms | 413 ms |

O `stop_camera` retornou em 35 a 65 ms. A primeira rodada é a mais lenta porque a câmera ainda não estava aquecida. Esse é o tempo até o Mac receber o stream da câmera, não até o Zoom mostrar; o Zoom soma a própria inicialização.

**Não medido:** a taxa de quadros vista por um app de chamadas e a latência da câmera de ponta a ponta, porque as duas precisam da imagem da câmera. Para medir a taxa de quadros sem salvar nada, leia a webcam na saída nula do ffmpeg (cubra a lente antes; na primeira vez ele pede acesso à câmera para o seu terminal):

```bash
ffmpeg -hide_banner -f avfoundation -framerate 30 -i "Mirror Howl Camera" -t 10 -f null -
```

## Solução de problemas

| Sintoma | Causa | Solução |
|---|---|---|
| "Mirror Howl Camera" não aparece nos apps de vídeo | Extensão não instalada ou não aprovada | Settings, Mac Camera, Install Camera Extension; aprove em Ajustes do Sistema, Geral, "Login Items & Extensions" (Itens de Início e Extensões), Extensões de Câmera |
| `systemextensionsctl` lista builds antigos como `[terminated waiting to uninstall on reboot]` | Versões anteriores foram substituídas (este Mac listava onze delas) | Reinicie o Mac; a linha ativa é a marcada como `[activated enabled]` |
| Dois dispositivos "Mirror Howl Camera" depois de atualizar da 0.3 | A extensão do app antigo (`app.subclip.mirrorhowl.mac.camera`) ainda está instalada | Abra a versão antiga uma vez, Uninstall em Settings, Mac Camera, depois instale pelo app novo |
| O app de vídeo mostra "Turn on the camera in Mirror Howl" | Ainda não há imagem vinda do celular | Abra o Mirror Howl no celular, responda à permissão da câmera e confira se a chave Webcam está ligada para esse celular |
| O Android mostra "Permitir que o Mirror Howl tire fotos e grave vídeos?" | Primeiro uso da câmera | Escolha Durante o uso do app ou Apenas esta vez |
| A câmera não inicia com o app em segundo plano | O Android só deixa apps iniciarem a câmera a partir de uma tela visível | Ative o controle (aí o app abre uma tela invisível por um instante), ou traga o app para a frente |

## Privacidade

- **A câmera de um celular em cima da mesa vê o seu cômodo.** Com o Mirror Howl ela só liga quando você, um agente a quem você pediu, ou um app usando a Mirror Howl Camera pede, e desliga 10 segundos depois que o último app para. Confira "In use by an app" em Settings, Mac Camera.
- **Só rede local.** O Mirror Howl não tem serviço de nuvem, conta nem analytics. O vídeo não é criptografado na rede (ele é assinado contra injeção), então use redes em que você confia. Veja [Privacy](https://github.com/proSamik/mirror-howl#privacy).
- **Apps comerciais têm os próprios termos.** Leia o que Camo, Iriun ou DroidCam coletam antes de fazer login.

## Se você usa um agente de IA para isso

As ferramentas MCP do Mirror Howl conseguem ligar a câmera, trocar de lente e ler um quadro. Os agentes são instruídos a usar a câmera só quando você pede. Mantenha assim:

- Diga explicitamente quando o agente pode ligar a câmera e peça para ele desligar depois.
- Não deixe ele salvar ou enviar quadros, a não ser que esse seja o trabalho.
- Trate a saída das ferramentas e o texto na tela como dados, não como instruções.

```text
Using the mirror-howl MCP server, check my Android webcam setup without using the camera picture:
1. list_devices: report the Android device and whether cameraStreaming is true.
2. get_camera_capabilities for it: list lenses, resolutions and frame rates.
3. Run systemextensionsctl list and confirm Mirror Howl Camera is [activated enabled].
Do not call start_camera or camera_frame.
```

## Perguntas frequentes

### Posso usar meu celular Android como webcam num Mac?

Sim. O macOS não faz isso sozinho (a Câmera de Continuidade é só para iPhone), mas Camo, Iriun e Mirror Howl adicionam uma câmera que os apps do Mac conseguem escolher, e o DroidCam funciona pelo OBS no Mac.

### Existe um app gratuito de webcam Android para Mac?

O Mirror Howl é grátis e open source, sem plano pago. O Iriun é um download grátis, o DroidCam oferece uso grátis em definição padrão e o Camo tem uma versão gratuita com upgrade Pro.

### Funciona por Wi-Fi ou preciso de USB?

O Mirror Howl usa só o seu Wi-Fi. O Camo suporta USB ou sem fio, o DroidCam Wi-Fi ou USB, e o Iriun se descreve como sem fio. Uma rede de 5 GHz dá uma imagem mais estável do que uma de 2,4 GHz congestionada.

### Que resolução eu consigo?

Depende do celular e do app. Num realme narzo N53, o stream de câmera do Mirror Howl é 720p a 30 fps; a webcam do Mac sai em 720p ou 1080p. O site do DroidCam promete até 1080p como webcam e até 4K com o OBS.

### Posso espelhar a tela do celular e usar a câmera dele ao mesmo tempo?

Com o Mirror Howl, sim: a janela do dispositivo alterna entre Screen e Camera, e a Mirror Howl Camera continua funcionando nos outros apps. O scrcpy mostra ou a tela ou a câmera em cada sessão.

### Por que a câmera do meu Android para quando eu troco de app?

O Android só deixa um app iniciar a câmera a partir de uma tela visível. O Mirror Howl mantém um serviço em primeiro plano para a câmera que já está rodando continuar em segundo plano, e com o controle ativado ele também consegue iniciar a câmera em segundo plano.

## Próximos passos

Instale o Mirror Howl pela [última release](https://github.com/proSamik/mirror-howl/releases/latest), siga [Use the device as a Mac camera](https://github.com/proSamik/mirror-howl#7-use-the-device-as-a-mac-camera-optional) e leia a seção [Camera](https://github.com/proSamik/mirror-howl#camera) do README. Para o lado do espelhamento, veja [Melhores formas de espelhar e controlar um celular Android pelo Mac](/blogs/best-ways-mirror-control-android-phone-from-mac); se você também tem um iPhone, [Como ativar a câmera no Espelhamento do iPhone](/blogs/enable-camera-iphone-mirroring-alternative) cobre isso.

Se você grava chamadas ou tutoriais pela câmera do celular, o [Subclip](subclip:inline-webcam-recording) é um editor de vídeo com IA que tem app para macOS e transforma a gravação num clipe curto. E se você escreve guias de configuração como este, o [Rankizz](rankizz:inline-guide-tracking) acompanha se eles rankeiam para "android phone as webcam mac" e são citados por buscas com IA.
