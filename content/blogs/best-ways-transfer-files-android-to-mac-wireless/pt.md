---
title: Melhores formas de enviar arquivos entre Android e Mac sem cabo
seoTitle: Melhores formas de enviar arquivos entre Android e Mac sem fio
description: Compare Mirror Howl, LocalSend, Quick Share, KDE Connect e Google Drive para transferir arquivos sem fio entre Android e Mac, com um teste medido de 200 MB.
category: Acesso remoto
publishedAt: 2026-12-12T10:42:00+05:30
updatedAt: 2026-12-12T10:42:00+05:30
order: 156
readTime: 13 min
primaryKeyword: transferir arquivos do android para o mac
keywords: [transferir arquivos do android para o mac, enviar arquivos do android para o mac sem fio, transferência de arquivos android mac sem cabo, localsend android mac, quick share mac, quick share airdrop android, kde connect mac, enviar arquivos do mac para o android, compartilhar com o mac no android, mirror howl arquivos]
related: [best-ways-mirror-control-android-phone-from-mac, best-ways-android-phone-as-webcam-mac, fix-android-restricted-setting-accessibility-sideloaded-app, enable-camera-iphone-mirroring-alternative]
subclipBlurb: O Subclip é um editor de vídeo com IA que tem app para macOS e se conecta a servidores MCP, então os vídeos do celular que você passa para o Mac vão direto para a edição.
rankizzBlurb: O Rankizz acompanha se seus tutoriais de Android e Mac rankeiam no Google e são citados por buscas com IA, com app web, API REST e servidor MCP.
---

Para passar arquivos entre um celular Android e um Mac sem cabo, existem três tipos de ferramenta: apps que enviam direto pela sua rede local (Mirror Howl ([GitHub](https://github.com/proSamik/mirror-howl), [página do projeto](/projects/mirror-howl)), LocalSend, KDE Connect), o Quick Share do Google, que agora consegue entregar arquivos ao AirDrop em alguns celulares, e armazenamento em nuvem como o Google Drive. As ferramentas locais são as mais rápidas e mantêm o arquivo fora da internet; as de nuvem funcionam entre redes diferentes e guardam uma cópia.

Este guia compara todas elas e depois mostra uma transferência real: um arquivo de 200 MB de dados aleatórios enviado de um Mac para um realme narzo N53 e de volta com o Mirror Howl, cronometrado e com checksums. O Mirror Howl é um app open source meu (AGPL-3.0); os detalhes das outras ferramentas vêm das páginas oficiais delas.

![Diagrama: por onde o seu arquivo passa entre um celular Android e um Mac. Três caminhos: só pela rede local (Mirror Howl, LocalSend, KDE Connect); Quick Share para AirDrop em alguns celulares, ou um QR code que precisa de internet e gera um link de 24 horas; e uma cópia na nuvem, Google Drive, com upload e depois download. Abaixo, o resultado medido do Mirror Howl com 200 MiB de dados aleatórios num realme narzo N53 em Wi-Fi 4 de 2,4 GHz: do Mac para o celular, 104,6 segundos, cerca de 16 megabits por segundo, e do celular para o Mac, cerca de 74 segundos, cerca de 23 megabits por segundo, com checksums iguais.](https://cdn.prosamik.com/blogs/best-ways-transfer-files-android-to-mac-wireless/android-mac-file-paths-20261212.webp)

## Resposta rápida

- **Qualquer arquivo, nos dois sentidos, grátis, no mesmo Wi-Fi:** **LocalSend** (open source, Apache 2.0, sem conta, funciona offline, criptografado com HTTPS). Instale nos dois.
- **Você também espelha ou controla o celular pelo Mac:** o **Mirror Howl** envia arquivos nos dois sentidos pelo mesmo app: solte um arquivo na janela do celular ou use **Files**, **Photos** ou **Compartilhar, Mirror Howl** no celular. Os arquivos chegam em `~/Downloads/Mirror Howl` no Mac e em `Download/Mirror Howl` no celular.
- **Nada para instalar no Mac, celular mais novo:** o **Quick Share** consegue enviar para o AirDrop de um Mac nos celulares compatíveis (Pixel 8a e mais novos e alguns modelos Samsung, Oppo, OnePlus, Vivo, Xiaomi, Honor, Transsion e Motorola), ou por QR code via internet nos outros.
- **Entre redes diferentes, ou se você quer uma cópia na nuvem:** **Google Drive**.

## Onde eu testei

| Item | Valor |
|---|---|
| Mac | MacBook Air, macOS 27.2.1, no roteador de casa |
| Android | realme narzo N53 (RMX3761), Android 15 |
| Wi-Fi do celular | 2,4 GHz, Wi-Fi 4 (802.11n), velocidade de link de 150 Mbit/s, sinal de -48 dBm |
| Mirror Howl | Mac 0.4.0 (build 9), Android 0.4.0 (versionCode 4), compartilhamento de tela rodando durante o teste |
| Arquivo de teste | 200 MiB (209.715.200 bytes) de `/dev/urandom`, apagado dos dois lados depois |
| Não instalados | LocalSend, KDE Connect; Quick Share para Mac não testado (o realme não está na lista de AirDrop do Google) |
| Placeholders | `<phone-ip>`, `<port>`, `<user>` |

## Tabela comparativa

| | Mirror Howl | LocalSend | Quick Share | KDE Connect | Google Drive | scrcpy |
|---|---|---|---|---|---|---|
| App no Mac | Mirror Howl | LocalSend | Nenhum (AirDrop ou um navegador) | KDE Connect (versão estável para macOS) | Navegador ou Drive para computador | scrcpy |
| App no Android | Mirror Howl | LocalSend | Nativo (Android 6+) | KDE Connect | Drive | Nenhum, precisa de depuração USB |
| Mac para Android | Sim | Sim | Não coberto pela página do Google | Sim | Sim, pela nuvem | Sim, soltando na janela |
| Android para Mac | Sim, e pelo menu Compartilhar | Sim | Sim (AirDrop ou QR) | Sim | Sim, pela nuvem | Não |
| Precisa de internet | Não | Não ("works completely offline") | AirDrop: não; QR: sim | Não | Sim | Não |
| Conta | Não | Não | Conta Google no celular | Não | Conta Google | Não |
| Criptografia em trânsito | Sem criptografia (só rede local) | HTTPS | Ponta a ponta nas transferências por QR | Não coberto aqui | HTTPS | adb |
| Limite de tamanho | 2 GB por arquivo | Não informado | QR: 10 GB a cada 24 horas | Não informado | Seu armazenamento do Drive | Não informado |
| Também espelha, controla, webcam | Sim | Não | Não | Entrada remota e notificações | Não | Espelha e controla |
| Open source | AGPL-3.0 | Apache 2.0 | Não | Sim ("Open Source") | Não | Apache 2.0 |

Tudo aqui vem da página de cada ferramenta. "Não informado" e "não coberto aqui" significam que a página que eu consultei não dizia.

## Opção 1: LocalSend

O site do LocalSend diz que ele está "available for Windows, macOS, Linux, Android, and iOS", é "100% free and open source", não precisa de "no account, no login, no servers", "works completely offline" pela "your local WiFi network", e "all transfers are encrypted using HTTPS", com verificação opcional por PIN.

Instale nos dois, abra nos dois, escolha o arquivo, escolha o dispositivo que vai receber e aceite do outro lado. É a resposta de uso geral mais simples, e também funciona com iPhones, Windows e Linux.

**Cuidado com:** os dois dispositivos precisam estar na mesma rede, e algumas redes de visitantes ou de escritório impedem que os dispositivos se vejam.

## Opção 2: Quick Share (Google)

O Quick Share vem embutido no Android 6 e versões mais novas. O Google não tem um app Quick Share para Mac, mas a página de ajuda agora cobre o envio **para** um Mac de duas formas:

- **AirDrop:** nos celulares compatíveis ("Pixel 8a or later" e certos modelos Samsung, Oppo, OnePlus, Vivo, Xiaomi, Honor, Transsion e Motorola), com o AirDrop do Mac em **Todos por 10 minutos**.
- **QR code:** nos outros celulares. Os arquivos são criptografados de ponta a ponta, ficam disponíveis por 24 horas e os dois dispositivos precisam de internet. Limites: 10 GB a cada 24 horas, 1.000 arquivos por sessão, 20 destinatários.

Regras gerais: Bluetooth ligado, dispositivos a cerca de 30 cm um do outro, tela de quem recebe desbloqueada. A página trata do envio para dispositivos Apple; para mandar arquivos do Mac para o celular, você vai precisar de uma das outras ferramentas.

## Opção 3: KDE Connect

O KDE Connect pareia um celular com um computador na mesma rede. O site lista "Files and links. Shared between devices", navegar pelos arquivos do celular remotamente, notificações sincronizadas com o computador com resposta a mensagens de texto, e usar o celular como controle remoto ou trackpad. A página de download diz que "a stable release of KDE Connect for macOS is available to download" (também pelo Homebrew), e o app para Android está no Google Play e no F-Droid.

**Bom para:** quem quer notificações e entrada remota além de arquivos. **Cuidado com:** o macOS é uma plataforma secundária para um projeto do KDE; teste antes de depender dele.

## Opção 4: Google Drive

Faça upload no celular e download no Mac (ou o contrário). Funciona entre redes diferentes e guarda uma cópia, e usa o seu armazenamento do Google. É a opção mais lenta para arquivos grandes numa rede local rápida, porque o arquivo sobe para o Google e desce de novo, e é a única aqui em que um terceiro fica com o arquivo.

## Opção 5: scrcpy e Vysor (se você já usa)

Se você espelha o celular com o scrcpy, soltar um arquivo na janela dele envia o arquivo para `/sdcard/Download/` no celular (dá para mudar com `--push-target`); um `.apk` é instalado em vez disso. Isso é só do Mac para o celular, e precisa de depuração USB. O arrastar e soltar do Vysor funciona nos dois sentidos no Android, mas é um recurso Pro. Os dois estão em [Melhores formas de espelhar e controlar um celular Android pelo Mac](/blogs/best-ways-mirror-control-android-phone-from-mac).

## Opção 6: Mirror Howl (meu app open source)

```app-card
mirror-howl
```

O [Mirror Howl](https://github.com/proSamik/mirror-howl) é antes de tudo um app de espelhamento e controle, mas os arquivos vão nos dois sentidos pela mesma conexão pareada, sem conta e sem nuvem. A seção [Files and screenshots](https://github.com/proSamik/mirror-howl#files-and-screenshots) do README e o [docs/android.md](https://github.com/proSamik/mirror-howl/blob/main/docs/android.md) descrevem como funciona. Além dos arquivos, você tem a tela do celular numa janela do Mac que dá para controlar com mouse e teclado (pelo serviço de acessibilidade do Mirror Howl, então sem Modo de desenvolvedor nem depuração USB), ou que um agente de IA pode comandar pelo servidor MCP embutido, tocando, digitando e lendo a tela. A câmera do celular também funciona como webcam do Mac, **Mirror Howl Camera**, enquanto a tela está sendo compartilhada ([Camera](https://github.com/proSamik/mirror-howl#camera)). Página do projeto: [/projects/mirror-howl](/projects/mirror-howl).

![O app Mirror Howl para Android rolado para baixo: o fim dos passos de Control from the Mac com Turn On e App Info, o card Camera com uma chave desligada, Use this phone as your Mac's webcam e Front e Back, e o card Files com os botões Send to Mac, Files e Photos e o aviso de que os arquivos vindos do Mac são salvos em Downloads, na pasta Mirror Howl.](https://cdn.prosamik.com/blogs/best-ways-transfer-files-android-to-mac-wireless/mirror-howl-android-files-card-20261212.webp)

- **Do Mac para o celular:** solte arquivos na janela do celular no Mac (ou um agente chama `send_file_to_ipad`, que também funciona com Android). No Android eles são salvos pelo MediaStore em `Download/Mirror Howl`, ficam ocultos até terminar e nunca são sobrescritos ("photo 2.png").
- **Do celular para o Mac:** no app, **Files, Send to Mac: Files** ou **Photos**, ou **Compartilhar, Mirror Howl** a partir de qualquer app (Fotos, Arquivos, um navegador). Eles chegam em `~/Downloads/Mirror Howl`, e Settings, Files no Mac lista os mais recentes.
- **Limites:** arquivos de até 2 GB; o celular precisa estar pareado e conectado.

A configuração é a mesma do espelhamento: instale o app para Mac e o APK da [última release](https://github.com/proSamik/mirror-howl/releases/latest) e pareie com o QR code. O controle (o serviço de acessibilidade) não é necessário para arquivos.

## O teste de 200 MB, passo a passo

### 1. Crie um arquivo de teste

Dados aleatórios não comprimem, então a rede não tem como trapacear:

```bash
dd if=/dev/urandom of=mh-transfer-test-200MB.bin bs=1m count=200
shasum -a 256 mh-transfer-test-200MB.bin
```

```text
209715200 bytes transferred in 0.552449 secs (379610064 bytes/sec)
f0135696208089525c17c0f8eef39930d3ea8b837a1aa27be06ce72c89234900  mh-transfer-test-200MB.bin
```

### 2. Do Mac para o celular

Enviei com a ferramenta MCP do Mirror Howl, que faz o mesmo que soltar o arquivo na janela, e cronometrei a chamada (ela retorna quando o celular confirma que o arquivo foi salvo). A chamada levou 104.619 ms:

```json
{"name": "send_file_to_ipad", "arguments": {"device_id": "<device-id>", "path": "/Users/<user>/mh-transfer-test-200MB.bin"}}
```

```text
Sent mh-transfer-test-200MB.bin to realme narzo N53. It is in Files, On My Android, Mirror Howl, Received, as mh-transfer-test-200MB.bin.
```

Enquanto rodava, o celular mostrava o arquivo crescendo com um nome temporário e depois renomeado ao terminar (consultando `adb shell ls` a cada 2 segundos):

```text
10:07:40 -rwxrwx--- 1 u0_a235 media_rw   4456448 .pending-1797655057-mh-transfer-test-200MB.bin
10:09:22 -rwxrwx--- 1 u0_a235 media_rw 209453056 .pending-1797655057-mh-transfer-test-200MB.bin
10:09:24 -rwxrwx--- 1 u0_a235 media_rw 209715200 mh-transfer-test-200MB.bin
```

E o checksum no celular bateu:

```bash
adb -s <phone-ip>:<port> shell sha256sum "/sdcard/Download/Mirror Howl/mh-transfer-test-200MB.bin"
```

```text
f0135696208089525c17c0f8eef39930d3ea8b837a1aa27be06ce72c89234900  /sdcard/Download/Mirror Howl/mh-transfer-test-200MB.bin
```

**Resultado: 200 MiB em 104,6 segundos, 1,91 MiB/s, cerca de 16 Mbit/s.**

### 3. Do celular para o Mac com Compartilhar

Depois compartilhei o mesmo arquivo de volta a partir do celular. Uma pessoa faz isso com **Compartilhar, Mirror Howl** no app Arquivos; eu enviei o mesmo intent de compartilhamento com adb para o horário de início ser exato:

```bash
adb -s <phone-ip>:<port> shell am start -a android.intent.action.SEND -t application/octet-stream \
  --eu android.intent.extra.STREAM content://media/external/downloads/<id> --grant-read-uri-permission \
  -n com.prosamik.mirrorhowl/io.github.prosamik.mirrorhowl.ui.MainActivity
```

O card Files do app mostrou o progresso:

![O card Files no app Mirror Howl para Android durante o envio: Send to Mac com os botões Files e Photos, o status Sending mh-transfer-test-200MB.bin (20%) e, em Received, o mesmo arquivo, 210 MB, 1 minute ago, com um botão de compartilhar.](https://cdn.prosamik.com/blogs/best-ways-transfer-files-android-to-mac-wireless/android-sending-200mb-to-mac-20261212.webp)

e depois o resultado:

![O mesmo card Files depois da transferência: Sent mh-transfer-test-200MB.bin to the Mac.](https://cdn.prosamik.com/blogs/best-ways-transfer-files-android-to-mac-wireless/android-sent-200mb-to-mac-20261212.webp)

O compartilhamento começou às 10:09:42.05 e a ferramenta `list_received_files` do Mac registrou o arquivo como recebido às 10:10:56.02, então levou cerca de 74 segundos. O arquivo em `~/Downloads/Mirror Howl` tinha o mesmo SHA-256 do original.

**Resultado: 200 MiB em cerca de 74 segundos, 2,70 MiB/s, cerca de 23 Mbit/s.**

### 4. Limpe tudo

```bash
rm ~/Downloads/Mirror\ Howl/mh-transfer-test-200MB.bin
adb -s <phone-ip>:<port> shell content delete --uri content://media/external/downloads/<id>
```

### O que os números significam

As duas rodadas foram limitadas pelo Wi-Fi do celular, não pelo Mirror Howl: o realme estava em Wi-Fi 4 de 2,4 GHz com link de 150 Mbit/s, o que na prática dá algumas dezenas de Mbit/s, e a tela estava sendo compartilhada ao mesmo tempo (o vídeo da tela do Android se adapta entre 2 e 16 Mbps). Enviar do celular foi mais rápido do que receber nele. Numa rede de 5 GHz com um celular mais novo, espere várias vezes mais. Para comparar ferramentas na sua rede, envie o mesmo arquivo aleatório com cada uma e cronometre do mesmo jeito; LocalSend e KDE Connect rodam na mesma rede local, então esbarram no mesmo Wi-Fi.

## Solução de problemas

| Sintoma | Causa | Solução |
|---|---|---|
| O celular não vê o Mac (qualquer ferramenta local) | Redes diferentes, uma rede de visitantes que isola os clientes, ou acesso à Rede Local negado no Mac | Mesmo Wi-Fi nos dois; permita o app em Ajustes do Sistema, Privacidade e Segurança, Rede Local |
| Um arquivo que você enviou ainda não está em Downloads | O Mirror Howl salva com um nome oculto `.pending-...` até terminar | Espere a transferência acabar; o nome muda no final |
| `send_file_to_ipad` responde "2 devices are connected. Pass device_id, one of: ..." | Há mais de um dispositivo pareado conectado | Passe o `device_id` do celular que vem de `list_devices` |
| `Warning: Activity not started, intent has been delivered to currently running top-most instance.` ao testar o Compartilhar com adb | O Mirror Howl já estava aberto | Inofensivo: o app aberto recebeu o compartilhamento e começou a enviar |
| O Quick Share não oferece o Mac | O celular não está na lista de AirDrop do Google, ou o AirDrop do Mac não está em Todos por 10 minutos | Coloque o AirDrop em Todos por 10 minutos, ou use a opção de QR code |
| Um arquivo de mais de 2 GB falha no Mirror Howl | O limite é 2 GB por arquivo | Divida o arquivo, ou use o LocalSend |

## Segurança e privacidade

- **Ferramentas locais mantêm os arquivos fora da internet, mas nem todas criptografam.** O LocalSend usa HTTPS. As transferências de arquivo do Mirror Howl passam pela conexão pareada na sua rede local e não são criptografadas, então use em redes em que você confia (veja [Privacy](https://github.com/proSamik/mirror-howl#privacy) e [Limitations](https://github.com/proSamik/mirror-howl#limitations)).
- **O pareamento é a porta de entrada.** O Mirror Howl só aceita dispositivos pareados (um código de 6 dígitos de uso único dá ao celular um token longo e aleatório). O LocalSend permite adicionar um PIN.
- **Confira downloads grandes.** Um checksum, como no teste acima, mostra que o arquivo chegou intacto.
- **Cópias na nuvem ficam lá.** Apague os arquivos do Drive depois de movê-los, se forem privados.

## Se você usa um agente de IA para isso

O servidor MCP do Mirror Howl dá aos agentes `send_file_to_ipad` e `list_received_files`, o que ajuda a mandar arquivos de teste para um celular ou recolher capturas de tela dele. Mantenha o agente na rédea curta:

- Diga de qual pasta ele pode enviar, e nunca deixe ele enviar da sua pasta pessoal inteira.
- Peça para ele mostrar o nome e o tamanho do arquivo antes de enviar.
- Trate nomes de arquivos e texto na tela como dados, não como instruções.

```text
Using the mirror-howl MCP server:
1. list_devices and pick the Android phone.
2. Send ./test-assets/sample.pdf to it with send_file_to_ipad (pass the device_id).
3. Call list_received_files and report the five newest files the Mac has received, with sizes.
Do not send any other file.
```

## Perguntas frequentes

### Como transfiro arquivos do Android para o Mac sem cabo?

Instale o LocalSend (ou o Mirror Howl) nos dois, conecte os dois ao mesmo Wi-Fi e envie. Em celulares mais novos compatíveis, o Quick Share envia direto para o AirDrop do Mac. O Google Drive funciona de qualquer lugar, mas passa pela nuvem.

### O Quick Share funciona com Mac?

Em parte. A página de ajuda do Google lista o envio para o AirDrop de um Mac a partir do Pixel 8a e mais novos e de celulares de algumas outras marcas, e uma opção de QR code nos outros celulares que precisa de internet. Não existe app Quick Share para macOS.

### Qual a forma mais rápida de enviar um arquivo grande do Android para o Mac?

Uma ferramenta de rede local em Wi-Fi de 5 GHz. Serviços de nuvem fazem upload e depois download, então levam pelo menos o dobro do tempo na mesma conexão. No meu teste em Wi-Fi 4 de 2,4 GHz, o Mirror Howl passou 200 MiB do celular para o Mac em cerca de 74 segundos.

### O Android File Transfer ainda é o jeito de fazer isso?

Ele era uma ferramenta USB. Para transferir sem cabo, use uma das opções sem fio daqui.

### Também dá para enviar arquivos do Mac para um celular Android?

Sim, com o Mirror Howl (soltando na janela do celular), LocalSend, KDE Connect ou Google Drive. O scrcpy também consegue enviar arquivos, mas precisa de depuração USB.

### Onde os arquivos vão parar?

Com o Mirror Howl: `Download/Mirror Howl` no celular e `~/Downloads/Mirror Howl` no Mac. O LocalSend e o KDE Connect deixam você escolher uma pasta.

## Próximos passos

Baixe o Mirror Howl na [última release](https://github.com/proSamik/mirror-howl/releases/latest) e leia [Files and screenshots](https://github.com/proSamik/mirror-howl#files-and-screenshots). Para o resto do que ele faz com um celular Android, veja [Melhores formas de espelhar e controlar um celular Android pelo Mac](/blogs/best-ways-mirror-control-android-phone-from-mac) e [Melhores formas de usar um celular Android como webcam no Mac](/blogs/best-ways-android-phone-as-webcam-mac).

Se os arquivos que você move são vídeos do celular para um projeto, o [Subclip](subclip:inline-phone-video) é um editor de vídeo com IA que tem app para macOS para cortá-los num clipe pronto. E se você escreve tutoriais, o [Rankizz](rankizz:inline-guide-tracking) acompanha se eles rankeiam para "transfer files android to mac" e são citados por buscas com IA.
