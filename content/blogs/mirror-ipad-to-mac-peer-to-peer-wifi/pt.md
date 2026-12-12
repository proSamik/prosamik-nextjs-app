---
title: Como espelhar um iPad ou iPhone no Mac por Wi-Fi peer-to-peer, como o Espelhamento do iPhone e o AirDrop
seoTitle: Como espelhar iPad ou iPhone no Mac por Wi-Fi peer-to-peer
description: Espelhe um iPad ou iPhone no Mac por AWDL, o Wi-Fi peer-to-peer do AirDrop: o caminho do vídeo com ReplayKit, a saída real do awdl0 e a latência medida.
category: Acesso remoto
publishedAt: 2026-12-12T11:00:00+05:30
updatedAt: 2026-12-12T11:00:00+05:30
order: 163
readTime: 15 min
primaryKeyword: espelhar ipad no mac
keywords: [espelhar ipad no mac, espelhar iphone no mac, awdl wi-fi peer-to-peer, espelhar ipad no mac sem roteador wi-fi, app para espelhar tela do ipad no mac, replaykit broadcast extension mac, espelhamento de tela ipad baixa latência, alternativa ao airplay do ipad para mac, sidecar vs espelhamento, mirror howl]
related: [control-iphone-from-mac-mouse-keyboard, enable-camera-iphone-mirroring-alternative, best-ways-mirror-control-android-phone-from-mac, what-is-mobile-mcp-server]
subclipBlurb: O Subclip é um editor de vídeo com IA com um app para macOS, então a tela de um iPad ou iPhone espelhada no Mac pode ser gravada e editada como demo de app.
rankizzBlurb: O Rankizz acompanha se seus tutoriais sobre Apple rankeiam no Google e são citados por buscas com IA, com app web, API REST e servidor MCP.
---

Para espelhar um iPad no Mac, você pode usar o AirPlay para o Mac (Central de Controle, Espelhamento de Tela, escolha o Mac) ou um app que envia a tela como vídeo. O caminho mais rápido para um app desses é o mesmo que o AirDrop e a Continuidade usam: AWDL, o link Wi-Fi peer-to-peer da Apple, direto do iPad para o Mac, sem passar pelo roteador. Nos mesmos aparelhos, isso reduziu em cerca de 4 vezes o atraso no pior caso de um quadro espelhado em comparação com o roteador.

Este guia mostra como isso funciona no [Mirror Howl](https://github.com/proSamik/mirror-howl), meu app open source para Mac (AGPL-3.0), que funciona como o Espelhamento do iPhone da Apple (uma janela no Mac onde você clica e digita), mas também para iPad e Android, deixa agentes de IA usarem o aparelho por um servidor MCP embutido e mantém a câmera funcionando durante o espelhamento. Ele cobre a broadcast extension do ReplayKit no iPad, o link AWDL e como vê-lo no seu Mac com `ifconfig`, a latência medida no README do projeto e o que eu vi num iPad Pro de verdade, incluindo a vez em que ele ficou no roteador sem avisar. A [página do projeto Mirror Howl](/projects/mirror-howl) tem capturas de tela, recursos e todos os downloads num lugar só.

```app-card
mirror-howl
```

![Um iPhone espelhado num Mac numa janela do Mirror Howl com o formato do iPhone, com a Dynamic Island e uma borda preta fina, mostrando a página General do app Settings (Ajustes) com About, Software Update, iPhone Storage, AppleCare and Warranty, AirDrop, AirPlay and Continuity, Picture in Picture e Screen Capture.](https://cdn.prosamik.com/portfolio/projects/mirror-howl/mac-iphone-window.webp)

![Diagrama: três caminhos de rede. Direct, o padrão: um salto por Wi-Fi peer-to-peer, da broadcast extension do iPhone ou iPad por AWDL, o link do AirDrop, direto para o Mirror Howl no Mac; iPad 18 ms típico, 24 ms nos piores 5%; iPhone 21 ms típico, 29 ms nos piores 5%. Router: dois saltos, pelo ar até o roteador Wi-Fi, que enfileira, reenvia e é compartilhado com todos os outros aparelhos, e de novo pelo ar até o Mac; iPad 24 ms típico, 98 ms nos piores 5%; iPhone 34 ms típico, 110 ms nos piores 5%. Android: sempre dois saltos pelo roteador, porque o Android não tem AWDL; realme narzo N53, Android 15, UDP: cerca de 16 ms típico, cerca de 60 ms nos piores 5%. Uma nota diz que, pelo roteador, cada quadro atravessa o ar duas vezes e espera na fila dele, então os piores quadros chegam cerca de 4 vezes mais tarde; o roteador é o plano B quando o link direto não fica pronto em 3 segundos, e o link direto é tentado de novo a cada minuto.](https://cdn.prosamik.com/blogs/mirror-ipad-to-mac-peer-to-peer-wifi/network-paths-20261212.webp)

## Resposta rápida

1. **Sem instalar nada:** no iPad, abra a Central de Controle, toque em Espelhamento de Tela e escolha o seu Mac (AirPlay para o Mac). Bom para mostrar; sem controle pelo Mac.
2. **Com controle, só iPhone:** o Espelhamento do iPhone da Apple (macOS 15 ou mais recente, iOS 18 ou mais recente, iPhone bloqueado). Não funciona com iPad.
3. **iPad ou iPhone, peer-to-peer, com controle:** Mirror Howl. Instale o app do Mac pelo [release mais recente](https://github.com/proSamik/mirror-howl/releases/latest) e o app do aparelho pelo [TestFlight](https://testflight.apple.com/join/3zDd4t7f), pareie e toque em **Start Sharing**. Deixe Settings, Connection em **Direct** (o padrão) e mantenha o Wi-Fi ligado nos dois; eles não precisam estar na mesma rede para o vídeo, mas o pareamento e o controle usam a rede.

Medido num iPad Pro 11 polegadas (M4) pelo link direto: 18 ms típico, 24 ms nos piores 5%, de tela a tela, deslizando o dedo.

## Onde eu testei

| Item | Valor |
|---|---|
| Mac | MacBook Air (Mac14,2), macOS 27.2.1 |
| iPad | iPad Pro 11 polegadas (M4), iPadOS 27.2.1 |
| iPhone | iPhone 16, iOS 27.2.1 (só o caminho de conexão) |
| App | Mirror Howl 0.4.0 |
| Rede | roteador Wi-Fi de casa, 2.4/5 GHz, com outros aparelhos conectados |
| Números de latência | do README do Mirror Howl ([Direct link vs router](https://github.com/proSamik/mirror-howl#direct-link-vs-router)); linhas de log e saída do `ifconfig` da minha sessão |

## O que é AWDL, sem enrolação

AWDL (Apple Wireless Direct Link) é o Wi-Fi peer-to-peer da própria Apple. Dois aparelhos Apple conversam direto pelos rádios Wi-Fi, sem ponto de acesso, enquanto cada um continua na sua rede Wi-Fi normal. O guia de segurança das plataformas da Apple descreve o AirDrop como usando Bluetooth Low Energy e "Apple-created peer-to-peer Wi-Fi technology" (tecnologia Wi-Fi peer-to-peer criada pela Apple); o AirPlay peer-to-peer e os recursos de Continuidade usam o mesmo tipo de link.

Algumas coisas que são verdade e muita gente entende errado:

- **Não é documentado como protocolo.** A Apple não publica a especificação do AWDL. Pesquisadores fizeram engenharia reversa (o projeto Open Wireless Link), mas os apps nunca falam AWDL diretamente.
- **Os apps chegam a ele pelo Network framework.** Um app define `includePeerToPeer = true` no browser, listener ou conexão Bonjour, e o sistema pode usar AWDL. O listener do Mirror Howl no Mac faz exatamente isso ("Advertise and accept over peer-to-peer Wi-Fi (AWDL) too, like Continuity"), e no iPad a opção Direct proíbe qualquer interface que não seja peer-to-peer para a conexão de vídeo, para que o iOS não escolha o roteador no lugar.
- **O rádio é compartilhado.** O mesmo rádio Wi-Fi carrega o AWDL e a sua conexão Wi-Fi normal, então os dois dividem o tempo de ar enquanto o AWDL está ativo (os pesquisadores que o estudaram descrevem a troca de canais seguindo um cronograma). É também por isso que os dois aparelhos precisam estar com o Wi-Fi ligado, mesmo sem estar em nenhuma rede.
- **É só da Apple.** O Android não tem nada parecido, e é por isso que o Android sempre passa pelo roteador.

### Veja o AWDL no seu Mac

No Mac, o AWDL é a interface de rede `awdl0`. A minha, com o MAC e o endereço escondidos:

```bash
ifconfig awdl0
```

```text
awdl0: flags=8863<UP,BROADCAST,SMART,RUNNING,SIMPLEX,MULTICAST> mtu 1500
	options=6460<TSO4,TSO6,CHANNEL_IO,PARTIAL_CSUM,ZEROINVERT_CSUM>
	ether <redacted>
	inet6 fe80::<redacted>%awdl0 prefixlen 64 scopeid 0xd
	nd6 options=201<PERFORMNUD,DAD>
	media: autoselect
	status: active
```

`status: active` significa que o link está de pé. Ele só tem um endereço IPv6 link-local (`fe80::`), e é por isso que os aparelhos se encontram pelo Bonjour, e não por IP. Versões recentes do macOS também mostram uma interface `llw0` ao lado.

Os contadores de bytes da interface mostram se alguma coisa a usou:

```bash
netstat -I awdl0 -b
```

```text
Name       Mtu   Network       Address            Ipkts Ierrs     Ibytes    Opkts Oerrs     Obytes  Coll
awdl0      1500  <Link#13>   <redacted>         6477047     0 7529875974   921139     0  739904123     0
```

Cerca de 7.5 GB tinham entrado pelo `awdl0` no meu Mac desde o último boot, quase tudo vídeo espelhado.

E o log do Mirror Howl diz o nome da interface de cada conexão. Quando abri o app no iPad e comecei a compartilhar:

```bash
/usr/bin/log show --last 10m --info --predicate 'subsystem == "MirrorHowl" AND category == "network"' --style compact
```

```text
accepted connection from fe80::<device>%awdl0
peer connected over peer-to-peer (awdl0)
iPad app connected over peer-to-peer (awdl0)
UDP video from fe80::<device>%awdl0 gets through; using it
iPad broadcast connected over peer-to-peer (awdl0)
video latency p50 12 ms p95 18 ms (UDP p50 12 p95 18), now UDP, peer-to-peer (awdl0), HEVC, 1918x1322, 0.5 Mbps
```

(Use `/usr/bin/log` no zsh: `log` sozinho é um builtin do shell.)

## Como o vídeo vai do iPad para o Mac

![Diagrama: o caminho do vídeo. No iPhone ou iPad, a broadcast extension pega um quadro da tela pelo ReplayKit, codifica com o encoder de hardware (HEVC com H.264 de reserva, em tempo real, sem B-frames), divide em datagramas e assina cada um com HMAC-SHA256, e envia UDP por AWDL. No Mac, o receptor UDP confere cada assinatura e remonta o quadro, o VideoToolbox decodifica em hardware, e o quadro mais novo aparece na hora enquanto os atrasados são descartados. Dados perdidos disparam um pedido de keyframe, e a cada segundo o Mac informa a perda para o bit rate se adaptar, por uma conexão de controle TCP sempre aberta para pareamento, informações do aparelho e sincronização de relógio. O Android faz o mesmo trajeto a partir do MediaProjection, de um renderizador OpenGL que redesenha o último quadro 4 vezes por segundo quando a tela está parada e do MediaCodec, passando pelo roteador Wi-Fi. Planos B: sem UDP, o vídeo vai por TCP; sem link direto em 3 segundos, vai pelo roteador, com o link direto tentado de novo a cada minuto; mais de 3 MB esperando descarta quadros até o próximo keyframe.](https://cdn.prosamik.com/blogs/mirror-ipad-to-mac-peer-to-peer-wifi/video-path-20261212.webp)

A seção [video path](https://github.com/proSamik/mirror-howl#the-video-path) do README, resumida:

1. **Broadcast extension do ReplayKit.** Tocar em Start Sharing abre a tela de compartilhamento do iOS ("Everything on your screen, including notifications, will be recorded", ou seja, tudo na tela, inclusive notificações, será gravado) e inicia a broadcast extension do Mirror Howl, um processo pequeno que o iOS roda enquanto a tela é compartilhada, mesmo quando você troca de app. Ela recebe cada quadro da tela no tamanho que o iOS escolhe. No iPad de teste são 1918 x 1322, não os 2420 x 1668 da tela, e os quadros só chegam quando a tela muda.
2. **Encoder de hardware.** HEVC em tempo real sem B-frames (H.264 quando o HEVC não consegue iniciar), baixa latência, bit rate adaptativo. Quando a tela para de mudar, ele envia o último quadro mais uma vez como um keyframe nítido, para que uma tela parada nunca fique borrada.
3. **Datagramas UDP assinados.** Cada quadro é dividido em datagramas e cada um é assinado (HMAC-SHA256), então ninguém mais na rede consegue injetar quadros. O vídeo não é criptografado.
4. **Mac.** Confere as assinaturas, remonta, decodifica em hardware com o VideoToolbox, mostra o quadro mais novo na hora e descarta os atrasados. Dados perdidos são respondidos com um keyframe novo, e o bit rate acompanha a perda que o Mac informa a cada segundo.
5. **TCP ao lado.** Uma conexão TCP fica aberta para pareamento, informações do aparelho e mensagens de controle, e carrega o vídeo quando o UDP não passa.

A broadcast extension é leve: o log do Mirror Howl registrou "broadcast extension memory 10 MB, peak 10 MB" logo depois que ela iniciou no iPad, e 11 MB com pico de 15 MB mais tarde.

![O painel de compartilhamento de tela do iPad enquanto o Mirror Howl compartilha a tela: o aviso de que tudo na tela, inclusive notificações, será gravado, um ícone vermelho de gravação, Screen Sharing, Mirror Howl com um cronômetro em 00:39 e Stop Sharing.](https://cdn.prosamik.com/blogs/mirror-ipad-to-mac-peer-to-peer-wifi/ipad-screen-sharing-panel-20261212.webp)

## Latência medida: link direto vs roteador

Do README, medido nos mesmos aparelhos e na mesma rede, 40 segundos deslizando sem parar, de tela a tela (o direto medido de novo para a versão 0.4; o roteador da medição anterior):

| Aparelho | Direto, típico (p50) | Direto, piores 5% (p95) | Roteador, típico (p50) | Roteador, piores 5% (p95) |
|---|---|---|---|---|
| iPad Pro 11 polegadas (M4) | 18 ms | 24 ms | 24 ms | 98 ms |
| iPhone 16 | 21 ms | 29 ms | 34 ms | 110 ms |

Nas palavras do README: "Through the router the typical delay is about 1.5 times higher and the worst frames are about 4 times later, which shows as stutter while scrolling. The router is still the fallback when the direct link is not ready." (pelo roteador, o atraso típico é cerca de 1.5 vez maior e os piores quadros chegam cerca de 4 vezes mais tarde, o que aparece como engasgos ao rolar a tela; o roteador continua sendo o plano B quando o link direto não está pronto).

Para comparar: "A realme narzo N53 with Android 15 measured about 16 ms typical and about 60 ms worst 5% over UDP (5-second windows: 11 to 18 ms and 51 to 98 ms)." (um realme narzo N53 com Android 15 mediu cerca de 16 ms típico e cerca de 60 ms nos piores 5% por UDP; janelas de 5 segundos: 11 a 18 ms e 51 a 98 ms). Esse celular sempre usa o roteador, porque o Android não tem AWDL.

Os piores 5% são o número para olhar. Um quadro típico é rápido nos dois caminhos; são os quadros presos na fila do roteador atrás de outro tráfego que fazem a rolagem engasgar.

### O que eu vi na minha sessão

Isto não é um benchmark (a tela ficou quase sempre parada, não foi o teste de 40 segundos deslizando), mas mostra os dois caminhos numa rede real:

- **Direto (awdl0), iPad, pouca atividade:** as janelas de log de 5 segundos marcavam p50 de 11 a 13 ms e p95 de 13 a 18 ms, com picos ocasionais de p95 de 155 a 179 ms.
- **Roteador (en0), iPad, depois que o app do Mac reiniciou:** p50 de 13 a 15 ms e p95 de 22 a 34 ms durante vários minutos.

A segunda linha é a parte que vale saber. Quando o app do Mac foi atualizado e reaberto durante a minha sessão, a transmissão do iPad reconectou pelo roteador e ainda estava lá uns 15 minutos depois, enquanto o iPhone se conectou pelo link direto. Settings, Devices mostrava isso claramente:

![O painel Settings, Devices do Mirror Howl: realme narzo N53 Connected Wi-Fi router, iPad Connected Wi-Fi router, iPhone Connected Direct (peer-to-peer), um botão Pair New Device, Appearance System, Connection Direct (recommended) com uma nota dizendo que Direct conecta o aparelho a este Mac por Wi-Fi peer-to-peer, como o AirDrop, e Router passa pela sua rede Wi-Fi, e Start sharing when a device first connects ligado.](https://cdn.prosamik.com/blogs/mirror-ipad-to-mac-peer-to-peer-wifi/settings-devices-connection-20261212.webp)

O README diz que o aparelho volta para o roteador quando o link direto não fica pronto em 3 segundos e tenta o link direto de novo a cada minuto. Se o seu aparelho mostrar "Wi-Fi router" por muito tempo, pare e comece o compartilhamento de novo, o que cria uma conexão nova que tenta primeiro o link direto.

## Passo a passo: espelhe um iPad no Mac com o Mirror Howl

### 1. Instale

- **Mac:** `Mirror-Howl-<version>.dmg` do [release mais recente](https://github.com/proSamik/mirror-howl/releases/latest), na pasta Aplicativos. Ele é assinado com Developer ID e notarizado. Permita o acesso à Rede Local.
- **iPad ou iPhone:** entre no [beta do TestFlight](https://testflight.apple.com/join/3zDd4t7f) ou instale por sideload o `Mirror-Howl-<version>-sideload.ipa` ([Install](https://github.com/proSamik/mirror-howl#install)). Permita o acesso à Rede Local quando pedir.

Requisitos: macOS 26 ou mais recente, iOS ou iPadOS 26 ou mais recente para espelhar, Wi-Fi ligado nos dois.

### 2. Pareie

O Mac mostra **Pair New Device** com um QR code. Escaneie com a câmera do iPad, ou escolha o Mac no app e confira se os dois mostram o mesmo número de 6 dígitos, ou digite o código. Detalhes em [Pair](https://github.com/proSamik/mirror-howl#4-pair). Não precisa ser a mesma Conta Apple.

### 3. Comece a compartilhar

Toque em **Start Sharing** no app do iPad ou clique nele na lista de aparelhos do Mac. O iOS sempre mostra a tela de compartilhamento dele; com fast touch (iPadOS 27 com o Modo de Desenvolvedor) o Mac toca no botão Iniciar dessa tela para você. O Mac também começa a compartilhar sozinho uma vez, quando um aparelho se conecta pela primeira vez, a não ser que você tenha desligado isso ([Share the screen](https://github.com/proSamik/mirror-howl#6-share-the-screen)).

### 4. Use a janela

O iPad ganha uma janela com o formato dele, com os cantos reais e uma borda preta fina, em tamanho real (1 ponto do Mac por ponto do aparelho) ou no maior tamanho que couber. Ela gira junto com o aparelho.

![Um iPad Pro espelhado num Mac numa janela do Mirror Howl com o formato do iPad, mostrando o app Calculadora na horizontal.](https://cdn.prosamik.com/blogs/mirror-ipad-to-mac-peer-to-peer-wifi/ipad-mirrored-on-mac-20261212.webp)

Leve o ponteiro até o topo para ver a barra de ferramentas: Home (⌃⌘H), App Switcher (⌃⌘A), Spotlight (⌃⌘K), Rotate (⌃⌘R), Screenshot (⌃⌘S) e a chave Screen ou Camera (⌃⌘C). Controlar o iPad pelo Mac é outro assunto: [Como controlar um iPhone de verdade pelo Mac](/blogs/control-iphone-from-mac-mouse-keyboard).

### 5. Confira o caminho

Settings, Devices mostra "Direct (peer-to-peer)" ou "Wi-Fi router" para cada aparelho. Os builds de debug também têm uma sobreposição (⌥⌘D) com codec, tamanho, frame rate, bit rate, tempo de decodificação, latência p50 e p95, o caminho e o transporte. Nos builds de release, as linhas de log acima dão os mesmos números a cada 5 segundos.

## Outras formas de colocar um iPad no Mac

| | AirPlay para o Mac | Sidecar | Espelhamento do iPhone | Mirror Howl |
|---|---|---|---|---|
| Direção | iPad ou iPhone para o Mac | Mac para o iPad (iPad como segunda tela) | iPhone para o Mac | iPad, iPhone ou Android para o Mac |
| iPad | Sim | É o destino, não a origem | Não | Sim |
| Controle pelo Mac | Não | Não se aplica | Sim | Sim (iOS/iPadOS 27, Modo de Desenvolvedor) |
| Instalação | Nenhuma | Nenhuma | Nenhuma | App do Mac e app do aparelho |
| Rede | AirPlay, peer-to-peer ou rede | Sem fio ou USB | Sem fio | AWDL direto, roteador como plano B |
| Automação | Não | Não | Não | Servidor MCP embutido |

O Sidecar aparece muito nos resultados de busca para isso, mas ele faz o contrário: estende a tela do Mac para o iPad. Se você quer a tela do próprio iPad no Mac, é AirPlay para o Mac, um app como o Mirror Howl ou um cabo com a gravação de filme do QuickTime (que mostra a tela de um iPhone ou iPad como fonte de câmera).

O Mirror Howl também vai além da tela. A câmera do iPad é enviada como um stream próprio ao lado da tela, então enquanto espelha você pode trocar a janela para Camera ou escolher a **Mirror Howl Camera** como webcam no FaceTime ou no Zoom ([Camera](https://github.com/proSamik/mirror-howl#camera)). Arquivos, links e texto vão e voltam pelo mesmo pareamento, e um iPhone e um iPad podem até enviar coisas um para o outro por Wi-Fi peer-to-peer quando o Mac não está por perto ([File sharing](https://github.com/proSamik/mirror-howl#file-sharing)); com o Modo de Desenvolvedor ligado, você ou um agente de IA podem tocar, digitar e ler a tela do iPad pelo Mac.

## Solução de problemas

| Sintoma | Causa | Correção |
|---|---|---|
| Settings, Devices diz "Wi-Fi router" em vez de "Direct (peer-to-peer)" | O link direto não ficou pronto em 3 s, ou o aparelho reconectou pelo roteador | Espere um minuto pela nova tentativa, ou pare e comece o compartilhamento de novo |
| `ifconfig awdl0` mostra `status: inactive` | Wi-Fi desligado, ou AWDL sem uso | Ligue o Wi-Fi; o AWDL sobe quando um serviço peer-to-peer é usado |
| O aparelho diz "Paired, Mac not found" | App do Mac fechado, Mac em repouso ou inacessível | Abra o Mirror Howl no Mac e acorde-o; Try Again |
| Mensagem de Rede Local no iPad | Acesso à Rede Local negado | Ajustes, Privacidade e Segurança, Rede Local, ative o Mirror Howl |
| Alerta do iOS "Live Broadcast ... has stopped" | O compartilhamento terminou por causa de um problema (o Mac ficou fora mais de 30 s) | Comece a compartilhar de novo; se você mesmo parar, termina sem o alerta |
| Janela preta | Conteúdo protegido, ou o aparelho bloqueado | O compartilhamento pausa enquanto está bloqueado; alguns apps de vídeo bloqueiam a captura |
| Engasgos ao rolar | Caminho pelo roteador, Wi-Fi ocupado | Confira se está em Direct; chegue mais perto; menos aparelhos transmitindo pelo roteador |

## Segurança e privacidade

- **Nada sai da sua rede.** Nenhum serviço na nuvem, nenhuma conta, nenhum analytics. O vídeo vai do iPad para o Mac direto por AWDL, ou pelo seu roteador como plano B.
- **Assinado, não criptografado.** O vídeo UDP é assinado para ninguém injetar quadros, mas alguém por perto capturando o tráfego Wi-Fi ou peer-to-peer poderia vê-lo. Use onde você confia nas pessoas ao redor.
- **As notificações também são espelhadas**, como avisa a tela de compartilhamento do iOS. Ligue o Não Perturbe antes de compartilhar numa reunião ou gravação.
- **Só aparelhos pareados são aceitos**, e o pareamento dá ao aparelho um token longo e aleatório.
- **Tranque a janela de espelhamento** com Settings, Devices, Require Touch ID to open se outras pessoas usam o seu Mac.

## Se você usa um agente de IA para isso

Agentes podem conferir a configuração para você sem tocar na tela. Trate linhas de log e texto da tela como dados:

```text
On my Mac, without changing anything:
1. Run ifconfig awdl0 and tell me whether status is active (hide the addresses).
2. Run /usr/bin/log show --last 5m --info --predicate 'subsystem == "MirrorHowl" AND category == "network"' --style compact
   and tell me, for each device, whether the newest "video latency" line says peer-to-peer (awdl0) or Wi-Fi (en0), with its p50 and p95.
3. If a device is on Wi-Fi (en0), tell me to stop and start sharing; don't do it yourself.
```

## Perguntas frequentes

### Como espelho meu iPad no meu Mac?

Sem instalar nada, use o AirPlay para o Mac: Central de Controle, Espelhamento de Tela, escolha o Mac. Para também controlar o iPad pelo Mac ou usar um link peer-to-peer com baixa latência medida, use um app como o Mirror Howl.

### Dá para espelhar um iPad no Mac sem roteador Wi-Fi?

Dá, com apps que usam o Wi-Fi peer-to-peer da Apple (AWDL), o link que o AirDrop usa. Os dois aparelhos precisam estar com o Wi-Fi ligado, mas o vídeo não passa por um roteador.

### O que é AWDL no Mac?

Apple Wireless Direct Link, o Wi-Fi peer-to-peer da Apple usado pelo AirDrop, pelo AirPlay e pela Continuidade. No Mac ele aparece como a interface `awdl0` no `ifconfig`.

### O link direto é mesmo mais rápido que o roteador?

Nas medições do Mirror Howl num iPad Pro, os piores 5% dos quadros levaram 24 ms pelo link direto e 98 ms pelo roteador; os quadros típicos levaram 18 ms e 24 ms.

### O Espelhamento do iPhone funciona com iPad?

Não. A Apple descreve o Espelhamento do iPhone só para um iPhone e um Mac. Para um iPad você precisa do AirPlay para o Mac (só visualização) ou de outro app.

### O Sidecar espelha o iPad no Mac?

Não. O Sidecar usa o iPad como segunda tela do Mac, na direção contrária.

## Próximos passos

Instale o Mirror Howl pelo [release mais recente](https://github.com/proSamik/mirror-howl/releases/latest) ou pela [página do projeto](/projects/mirror-howl), e leia as seções [How it works](https://github.com/proSamik/mirror-howl#how-it-works) e [Privacy](https://github.com/proSamik/mirror-howl#privacy) do README. Depois adicione o controle com [Como controlar um iPhone de verdade pelo Mac](/blogs/control-iphone-from-mac-mouse-keyboard), ou a câmera com [o guia da câmera no Espelhamento do iPhone](/blogs/enable-camera-iphone-mirroring-alternative). Para Android, veja [as melhores formas de espelhar e controlar um celular Android pelo Mac](/blogs/best-ways-mirror-control-android-phone-from-mac). Se você quer transmitir ao vivo de um iPad Pro com a tela do Mac, meu outro app, o [Panda Stream](/projects/panda-stream) ([GitHub](https://github.com/proSamik/panda-stream)), faz isso.

Se você grava demos de app a partir de um iPad espelhado, o [Subclip](subclip:inline-demo-recording) é um editor de vídeo com IA com um app para macOS que transforma a gravação num vídeo curto. E se você escreve tutoriais sobre Apple, o [Rankizz](rankizz:inline-guide-tracking) pode acompanhar se eles rankeiam para termos como "mirror ipad to mac" e são citados por buscas com IA.
