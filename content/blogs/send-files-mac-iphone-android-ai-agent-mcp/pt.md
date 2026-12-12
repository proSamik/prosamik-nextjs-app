---
title: Como enviar arquivos entre o Mac e o iPhone ou Android com um agente de IA (MCP)
seoTitle: Como enviar arquivos ao iPhone ou Android com um agente de IA
description: Deixe o Claude Code, o Codex ou o Cursor enviar arquivos do Mac para iPhone, iPad ou Android e receber de volta por um servidor MCP, com tempos medidos.
category: Servidores MCP
publishedAt: 2026-12-12T12:30:00+05:30
updatedAt: 2026-12-12T12:30:00+05:30
order: 175
readTime: 14 min
primaryKeyword: mcp enviar arquivo para iphone
keywords: [mcp enviar arquivo para iphone, agente de ia transferir arquivos android, claude code enviar arquivo para iphone, enviar arquivo para android com agente de ia, transferência de arquivos mcp mac iphone, codex enviar arquivo para celular, agente de ia pegar arquivo do celular, enviar arquivo para ipad pelo terminal do mac, mirror howl mcp arquivos, list_received_files]
related: [best-ways-transfer-files-android-to-mac-wireless, what-is-mobile-mcp-server, add-mcp-server-cursor-claude-code-codex-vscode, ai-agent-test-app-real-iphone-android]
subclipBlurb: O Subclip é um editor de vídeo com IA, com app para macOS e ferramentas MCP, então os prints e gravações que um agente tira do celular viram um vídeo curto de demo.
rankizzBlurb: O Rankizz acompanha se seus guias para desenvolvedores rankeiam no Google e são citados por buscas com IA, com app web, API REST e servidor MCP.
---

Um agente de IA como o Claude Code, o Codex ou o Cursor consegue enviar arquivos do seu Mac para um iPhone, iPad ou celular Android, e encontrar os arquivos que esses aparelhos mandam de volta, se tiver um servidor MCP com ferramentas de arquivos. Este guia usa o que vem dentro do [Mirror Howl](https://github.com/proSamik/mirror-howl) ([página do projeto](/projects/mirror-howl)): duas ferramentas, `send_file_to_ipad` (do Mac para qualquer aparelho pareado) e `list_received_files` (o que os aparelhos enviaram para o Mac), pela sua rede local, sem nuvem e sem conta.

O Mirror Howl é um app open source meu (AGPL-3.0). Eu o escrevi para espelhar e controlar celulares e tablets a partir do Mac, e o compartilhamento de arquivos nasceu disso. Tudo abaixo rodou hoje nos meus próprios aparelhos: um teste ao vivo, no estilo de um agente, pelo servidor MCP, com as respostas JSON reais, tempos e checksums, mais os números de aparelho para aparelho do mesmo dia.

```app-card
mirror-howl
```

![O app Mirror Howl em um iPad Pro, na horizontal: o Mac pareado no topo, com o nome pixelado, marcado como Paired, conectado, com um botão Forget; Screen com Stop Sharing; Camera com a chave Send camera to the Mac desligada e Front e Back; e a seção Files aberta, com Send to (o Mac, pixelado), os botões Send Files ou Photos, uma chave Save received photos and videos to Photos, a linha de status Received mh-agent-test-1MB 2.bin, e três arquivos que um agente enviou do Mac: mh-agent-test-1MB 2.bin, mh-agent-test-20MB.bin e mh-agent-test-1MB.bin.](https://cdn.prosamik.com/blogs/send-files-mac-iphone-android-ai-agent-mcp/ipad-mirror-howl-files-received-20261212.webp)

## Resposta rápida

- **Instale e pareie:** o app Mirror Howl para Mac e o app do aparelho (TestFlight ou IPA para iPhone e iPad, APK para Android) da [última release](https://github.com/proSamik/mirror-howl/releases/latest), depois pareie com o código de 6 dígitos. Veja [Install](https://github.com/proSamik/mirror-howl#install).
- **Conecte seu agente:** em Settings, Agent, o Mirror Howl tem um botão **Connect** para Claude Code, Codex, Claude Desktop, Cursor e VS Code ([Connect an agent](https://github.com/proSamik/mirror-howl#8-connect-an-agent)). O servidor roda em `http://127.0.0.1:48300/mcp` com um bearer token.
- **Do Mac para o aparelho:** o agente chama `send_file_to_ipad` com um `path` no Mac (até 2 GB), ou `name` mais `content_base64` para arquivos pequenos gerados na hora (até 20 MB). Apesar do nome, funciona também para iPhone e Android. Passe o `device_id` de `list_devices` quando houver mais de um aparelho conectado.
- **Do aparelho para o Mac:** no aparelho, **Compartilhar, Mirror Howl**, ou Files e Photos dentro do app. O agente chama `list_received_files` para ver o que chegou em `~/Downloads/Mirror Howl` e quem enviou.
- **Onde os arquivos ficam:** iPhone e iPad: app Arquivos, No Meu iPhone ou No Meu iPad, Mirror Howl, Received. Android: Downloads, Mirror Howl. Mac: `~/Downloads/Mirror Howl`.
- **Medido hoje:** 20 MiB do Mac para o iPad em 1,65 s, do Mac para o realme em 10,4 s, do realme para o Mac em cerca de 11,8 s, todos com checksums SHA-256 iguais.

![Diagrama: como um agente de IA move arquivos com o servidor MCP do Mirror Howl. O agente de IA (Claude Code, Codex, Cursor, VS Code) chama send_file_to_ipad e list_received_files no servidor MCP do app Mirror Howl para Mac em 127.0.0.1:48300/mcp com um bearer token. O app do Mac fala com um iPhone ou iPad por Wi-Fi ponto a ponto, onde os arquivos ficam no app Arquivos em No Meu iPad, Mirror Howl, Received, e com um celular Android pelo Wi-Fi de casa, onde os arquivos ficam em Downloads, Mirror Howl e na lista Received do app. Os arquivos que os aparelhos enviam são salvos no Mac em ~/Downloads/Mirror Howl. Medido pelo servidor MCP com 20 MiB de dados aleatórios e checksums iguais: Mac para iPad 1,65 segundo, Mac para realme 10,4 segundos, realme para Mac cerca de 11,8 segundos.](https://cdn.prosamik.com/blogs/send-files-mac-iphone-android-ai-agent-mcp/agent-mcp-file-tools-diagram-20261212.webp)

## Onde eu testei

| Item | Valor |
|---|---|
| Mac | MacBook Air (Mac14,2), macOS 27.2.1 |
| iPad | iPad Pro 11 polegadas (M4), iPadOS 27.2.1, Mirror Howl aberto e compartilhando a tela |
| Android | realme narzo N53 (RMX3761), Android 15, em Wi-Fi de 2,4 GHz |
| Mirror Howl | app para Mac 0.4.0, app Android 0.4.0 (versionCode 4), servidor MCP `mirror-howl` 0.4.0 |
| Cliente do agente | Claude Code 2.1.346 (conectado com o botão Connect), e um script Python curto enviando as mesmas chamadas JSON-RPC para cronometrar cada uma |
| Arquivos de teste | 1 MiB e 20 MiB de `/dev/urandom`, uma nota de texto de 27 bytes; todos apagados depois no Mac, no iPad e no celular |
| Placeholders | `<token>`, `<device-id>`, `<user>`, `<phone-ip>`, `<port>` |

Os tempos são o tempo de relógio de uma requisição MCP, medidos a partir do cliente. Os números de aparelho para aparelho vêm de outra rodada, mais cedo no mesmo dia, com arquivos de 50 MB.

## O que as ferramentas de arquivos fazem

O servidor MCP do Mirror Howl tem 31 ferramentas hoje (o `tools/list` devolveu todas em 17 ms). Duas são para arquivos. Isto é o que o servidor diz sobre elas, direto do `tools/list`:

```json
{
  "name": "send_file_to_ipad",
  "description": "Send a file to the device's Mirror Howl app; it is saved in Files, On My iPhone or On My iPad, Mirror Howl, Received. Give a path the Mac app can read, or name plus content_base64 for small files. The Mac opens the app if it is not connected. Max 2 GB.",
  "inputSchema": {
    "properties": {
      "content_base64": { "type": "string", "description": "File bytes, base64. For small files (up to 20 MB)." },
      "device_id": { "type": "string", "description": "Device id from list_devices. Optional when one device is connected." },
      "name": { "type": "string", "description": "File name when sending content_base64" },
      "path": { "type": "string", "description": "Path of the file on this Mac" }
    }
  }
}
```

```json
{
  "name": "list_received_files",
  "description": "Files the device sent to this Mac (saved in ~/Downloads/Mirror Howl), newest first.",
  "inputSchema": { "properties": {} }
}
```

A referência completa está em [docs/mcp-tools.md](https://github.com/proSamik/mirror-howl/blob/main/docs/mcp-tools.md#tools). Alguns detalhes de lá que importam para agentes:

- `send_file_to_ipad` "works for iPhone too" (funciona também no iPhone) e, na prática, no Android também. O `path` precisa ser legível pelo app do Mac.
- `list_received_files` não recebe `device_id`: lista arquivos de todos os aparelhos, do mais novo para o mais antigo, com `from` (o nome do aparelho) e `deviceId` quando se sabe.
- Os arquivos que uma pessoa compartilha do aparelho com **Compartilhar, Mirror Howl** (Fotos, Arquivos, qualquer app) chegam pela conexão própria da extensão de compartilhamento e aparecem em `list_received_files` como os outros.
- Não existe ferramenta para "puxar um arquivo do celular". Para tirar um arquivo de um aparelho, alguém compartilha a partir do aparelho: você, ou o próprio agente, controlando a tela do aparelho com as ferramentas de toque e deslize que o Mirror Howl também tem.

As outras 29 ferramentas (screenshots, toques, digitação, apps, área de transferência, câmera, gravação) estão em [O que é um servidor MCP mobile?](/blogs/what-is-mobile-mcp-server).

## Passo 1: instale o Mirror Howl e pareie seus aparelhos

1. Baixe o `Mirror-Howl-<version>.dmg` da [última release](https://github.com/proSamik/mirror-howl/releases/latest), abra e mova o app para Aplicativos.
2. Em um iPhone ou iPad, entre no beta do TestFlight linkado no README, ou faça sideload do IPA. No Android, instale o APK da mesma release.
3. No Mac, clique em **Pair New Device** e, no aparelho, escaneie o QR code ou digite o código de 6 dígitos.

Os arquivos funcionam sem o Modo de Desenvolvedor no iPhone e no iPad, e sem o serviço de acessibilidade no Android. Esses só são necessários para controlar o aparelho a partir do Mac ([Set up fast touch](https://github.com/proSamik/mirror-howl#set-up-fast-touch-iphone-and-ipad)). A transferência de arquivos também não precisa de compartilhamento de tela: o realme estava com `"screenStreaming": false` em todos os envios deste teste.

**Se o aparelho não aparece no Mac:** os dois precisam estar na mesma rede, e o app do Mac precisa de acesso à Rede Local (Ajustes do Sistema, Privacidade e Segurança, Rede Local).

## Passo 2: conecte seu agente ao servidor MCP

No app do Mac, abra Settings (Command-vírgula), Agent, e clique em **Connect** ao lado da sua ferramenta. Para o Claude Code, ele roda a própria CLI do Claude Code; para o Codex, adiciona uma tabela ao `~/.codex/config.toml`; para o Cursor, escreve o `~/.cursor/mcp.json`. Ele mantém seus outros servidores e salva um backup ao lado do arquivo. O **Test** faz um handshake MCP de verdade.

Para fazer à mão no Claude Code (copie o token do painel Agent; não cole num chat):

```bash
claude mcp add --transport http --scope user mirror-howl http://127.0.0.1:48300/mcp --header "Authorization: Bearer <token>"
```

Confira:

```bash
claude mcp list | grep mirror-howl
```

```text
mirror-howl: http://127.0.0.1:48300/mcp (HTTP) - ✔ Connected
```

Para ver como o botão Connect escreve a config de cada ferramenta, veja [Como adicionar um botão Connect de um clique para Claude Code, Codex, Cursor e VS Code](/blogs/add-mcp-server-cursor-claude-code-codex-vscode). Sem o token, o servidor responde HTTP 401 com `Missing or wrong token. Copy it from Mirror Howl on the Mac (Agent panel).`

## Passo 3: descubra o id do aparelho

Com mais de um aparelho conectado, todo envio de arquivo precisa de um `device_id`. O `list_devices` respondeu em 19 ms com os dois aparelhos (ids substituídos, outros campos cortados):

```json
[
  {
    "family": "android",
    "id": "<realme-device-id>",
    "iPadAppConnected": true,
    "model": "RMX3761",
    "name": "realme narzo N53",
    "screenStreaming": false,
    "systemVersion": "15"
  },
  {
    "family": "ipad",
    "id": "<ipad-device-id>",
    "iPadAppConnected": false,
    "model": "iPad16,3",
    "name": "iPad",
    "screenStreaming": true,
    "systemVersion": "27.2.1"
  }
]
```

O `iPadAppConnected` (o campo tem esse nome para qualquer família de aparelho) diz se a conexão própria do app do aparelho está ativa. Aqui ele estava `false` para o iPad, mesmo com a tela sendo transmitida. Tudo bem: `send_file_to_ipad` abre o app quando ele não está conectado.

## Passo 4: envie um arquivo do Mac para o iPad e para o celular

### Os arquivos de teste

```bash
dd if=/dev/urandom of=mh-agent-test-1MB.bin bs=1m count=1
shasum -a 256 mh-agent-test-1MB.bin
```

```text
1048576 bytes transferred in 0.002464 secs (425558442 bytes/sec)
c7848ccab138695c20a788ab6360f4227173c39723b5870a6a11cb86bb744e65  mh-agent-test-1MB.bin
```

Dados aleatórios não comprimem, então a rede não tem como pegar atalho. Chamei os arquivos de `mh-agent-test-...` porque os hooks de limpeza de teste do Mirror Howl reconhecem esse prefixo ([Testing on real devices](https://github.com/proSamik/mirror-howl/blob/main/docs/file-sharing.md#testing-on-real-devices)).

### As chamadas

Este é o `tools/call` que o agente envia:

```json
{"jsonrpc": "2.0", "id": 2, "method": "tools/call",
 "params": {"name": "send_file_to_ipad", "arguments": {"device_id": "<ipad-device-id>", "path": "/Users/<user>/mh-agent-test-1MB.bin"}}}
```

O iPad respondeu depois de 958 ms:

```json
{
  "id": 2,
  "jsonrpc": "2.0",
  "result": {
    "content": [
      { "type": "text", "text": "Sent mh-agent-test-1MB.bin to iPad. It is in Files, On My iPad, Mirror Howl, Received, as mh-agent-test-1MB.bin." }
    ],
    "isError": false
  }
}
```

O mesmo arquivo para o realme levou 1.177 ms:

```json
{
  "content": [
    { "type": "text", "text": "Sent mh-agent-test-1MB.bin to realme narzo N53. It is in Files, On My Android, Mirror Howl, Received, as mh-agent-test-1MB.bin." }
  ],
  "isError": false
}
```

A resposta usa o texto do iPhone também para o Android. No celular, o arquivo está em `Download/Mirror Howl`, como mostra a próxima verificação.

### Todos os tempos

| Chamada | Destino | Tamanho | Tempo | Taxa |
|---|---|---|---|---|
| `send_file_to_ipad` (path), app ainda não conectado | iPad | 1 MiB | 958 ms | |
| `send_file_to_ipad` (path), app conectado | iPad | 1 MiB | 74 ms | |
| `send_file_to_ipad` (path) | iPad | 20 MiB | 1.650 ms | 12,1 MiB/s, cerca de 100 Mbit/s |
| `send_file_to_ipad` (path) | realme | 1 MiB | 1.177 ms | |
| `send_file_to_ipad` (path) | realme | 20 MiB | 10.388 ms | 1,9 MiB/s, cerca de 16 Mbit/s |
| `send_file_to_ipad` (`content_base64`) | realme | 27 bytes | 76 ms | |
| `list_received_files` | Mac | | 2 ms | |
| `list_devices` | Mac | | 19 ms | |

A chamada só volta depois que o aparelho salvou o arquivo, então esses são tempos de ponta a ponta. O iPad é rápido porque o Mirror Howl chega ao iPhone e ao iPad por um link Wi-Fi direto ponto a ponto quando consegue ([Direct link vs router](https://github.com/proSamik/mirror-howl#direct-link-vs-router)). O realme está em Wi-Fi 4 de 2,4 GHz passando pelo roteador, e os 16 Mbit/s dele batem com o teste de 200 MiB em [Melhores formas de enviar arquivos entre Android e Mac](/blogs/best-ways-transfer-files-android-to-mac-wireless) (104,6 s, também cerca de 16 Mbit/s).

Enviar o mesmo nome duas vezes não sobrescreve: o segundo envio de 1 MiB para o iPad foi salvo como `mh-agent-test-1MB 2.bin`, e a resposta disse isso ("as mh-agent-test-1MB 2.bin").

### Confira se o arquivo chegou inteiro

No celular, pela depuração sem fio (opcional; você não precisa de adb para o Mirror Howl):

```bash
adb -s <phone-ip>:<port> shell 'cd "/sdcard/Download/Mirror Howl" && sha256sum mh-agent-test-1MB.bin mh-agent-test-20MB.bin && cat mh-agent-test-note.txt'
```

```text
c7848ccab138695c20a788ab6360f4227173c39723b5870a6a11cb86bb744e65  mh-agent-test-1MB.bin
6f56068ed4639d7c925dff143341ee68d7d1ccf15c032d9c40680e2f95db4338  mh-agent-test-20MB.bin
Hello from the agent test.
```

No iPad, os arquivos ficam na pasta Documents do app, que o app Arquivos mostra como No Meu iPad, Mirror Howl, Received. Com o `devicectl` do Xcode dá para listar e copiar um arquivo de volta para conferir:

```bash
xcrun devicectl device info files --device <udid> --domain-type appDataContainer \
  --domain-identifier com.prosamik.mirrorhowl --subdirectory Documents
xcrun devicectl device copy from --device <udid> --domain-type appDataContainer \
  --domain-identifier com.prosamik.mirrorhowl --source Documents/Received/mh-agent-test-20MB.bin --destination ipad-20.bin
shasum -a 256 ipad-20.bin
```

```text
Name                             URL Resources                   Size       Modification date
------------------------------   -----------------------------   --------   -----------------
Received                         Writable, Readable, Directory   96 bytes   12/12/26, 14:14
Received/mh-agent-test-1MB.bin   Writable, Readable              1 MB       12/12/26, 14:14

6f56068ed4639d7c925dff143341ee68d7d1ccf15c032d9c40680e2f95db4338  ipad-20.bin
```

Todos os checksums bateram com o original. E isto é o que você vê no iPad, no app Arquivos:

![O app Arquivos no iPad Pro na horizontal, em On My iPad, Mirror Howl, Received: três arquivos BIN que um agente enviou do Mac pelo servidor MCP do Mirror Howl, mh-agent-test-...2.bin (1 MB, Today 14:15), mh-agent-test-1MB.bin (1 MB, Today 14:14) e mh-agent-test-...B.bin (21 MB, Today 14:15), com a barra lateral mostrando Recents, Shared, iCloud Drive, On My iPad, Recently Deleted e tags.](https://cdn.prosamik.com/blogs/send-files-mac-iphone-android-ai-agent-mcp/ipad-files-app-mirror-howl-received-20261212.webp)

## Passo 5: pegue arquivos do celular com list_received_files

Os arquivos chegam ao Mac quando alguém os compartilha no aparelho: **Files, Send to Mac** no app Mirror Howl, ou **Compartilhar, Mirror Howl** a partir de Fotos, Arquivos, um navegador ou qualquer app. Mandei o arquivo de 20 MiB de volta do realme. Uma pessoa toca em Compartilhar; eu usei o hook de teste do app pelo adb para ter o horário de início exato (`--es mirrorhowl.sendTo mac` pula a lista Send to):

```bash
adb -s <phone-ip>:<port> shell am start -a android.intent.action.SEND -t application/octet-stream \
  --eu android.intent.extra.STREAM content://media/external/downloads/<id> --grant-read-uri-permission \
  --es mirrorhowl.sendTo mac -n com.prosamik.mirrorhowl/io.github.prosamik.mirrorhowl.ui.MainActivity
```

```text
Warning: Activity not started, intent has been delivered to currently running top-most instance.
```

Esse aviso é inofensivo: o app já estava aberto e recebeu o compartilhamento. Aí o agente consulta o `list_received_files`. Ele respondeu em 2 ms (ids e caminhos substituídos):

```json
[
  {
    "deviceId": "<realme-device-id>",
    "from": "realme narzo N53",
    "name": "mh-agent-test-20MB.bin",
    "path": "/Users/<user>/Downloads/Mirror Howl/mh-agent-test-20MB.bin",
    "receivedAt": 818757987.205787,
    "size": 20971520
  },
  {
    "from": "",
    "name": "Screenshot_20261211-203843.png",
    "path": "/Users/<user>/Downloads/Mirror Howl/Screenshot_20261211-203843.png",
    "receivedAt": 818743131.656568,
    "size": 760418
  }
]
```

Duas coisas que um agente precisa saber sobre essa lista:

- O `receivedAt` está no formato de data de referência da Apple: segundos desde 1º de janeiro de 2001 UTC. Some 978.307.200 para ter um timestamp Unix. Aqui deu 14:16:27.21 no horário local; o compartilhamento começou às 14:16:15.43, então **20 MiB do realme para o Mac levaram cerca de 11,8 s** (cerca de 14 Mbit/s).
- O `from` pode vir vazio, como no screenshot acima, e aí o `deviceId` também falta. Não conte com toda entrada dizendo quem enviou.

O arquivo no Mac tinha o mesmo checksum:

```bash
shasum -a 256 ~/Downloads/Mirror\ Howl/mh-agent-test-20MB.bin
```

```text
6f56068ed4639d7c925dff143341ee68d7d1ccf15c032d9c40680e2f95db4338  /Users/<user>/Downloads/Mirror Howl/mh-agent-test-20MB.bin
```

### Um cliente mínimo, se você quiser cronometrar por conta própria

Este é o formato do script que eu usei. Ele só precisa da biblioteca padrão do Python e lê o token de uma variável de ambiente, então ele nunca vai parar no histórico do seu shell:

```python
import json, os, time, urllib.request

URL = "http://127.0.0.1:48300/mcp"
HEADERS = {"Authorization": "Bearer " + os.environ["MIRROR_HOWL_TOKEN"],
           "content-type": "application/json", "accept": "application/json, text/event-stream"}

def rpc(method, params=None, _id=[0]):
    _id[0] += 1
    body = json.dumps({"jsonrpc": "2.0", "id": _id[0], "method": method, "params": params or {}}).encode()
    start = time.perf_counter()
    reply = urllib.request.urlopen(urllib.request.Request(URL, data=body, headers=HEADERS), timeout=600).read()
    return (time.perf_counter() - start) * 1000, json.loads(reply)

rpc("initialize", {"protocolVersion": "2025-06-18", "capabilities": {}, "clientInfo": {"name": "timer", "version": "1"}})
ms, reply = rpc("tools/call", {"name": "send_file_to_ipad",
                               "arguments": {"device_id": "<device-id>", "path": os.path.abspath("mh-agent-test-1MB.bin")}})
print(f"{ms:.0f} ms", reply["result"]["content"][0]["text"])
```

## De aparelho para aparelho: passando pelo Mac, ou direto com o Mac desligado

As ferramentas MCP movem arquivos entre o Mac e um aparelho. Os aparelhos também podem enviar uns para os outros, o que ajuda quando o agente colocou um arquivo em um aparelho e você quer ele em outro. No aparelho, **Compartilhar, Mirror Howl** (ou Files e Photos dentro do app) abre uma lista **Send to** quando há mais destinos além do Mac. A seção [File sharing](https://github.com/proSamik/mirror-howl#file-sharing) do README descreve isso, e o [docs/file-sharing.md](https://github.com/proSamik/mirror-howl/blob/main/docs/file-sharing.md) tem o protocolo.

![Diagrama: de aparelho para aparelho, passando pelo Mac ou direto com o Mac desligado. Painel da esquerda, app do Mac rodando: o realme (Android) e o iPad se conectam cada um ao Mac, que repassa o arquivo e não guarda cópia, por TCP simples com o token de pareamento de cada aparelho; medido com 50 MB, realme para iPad 13,2 segundos (cerca de 3,8 MB/s) e iPad para realme 24 a 29 segundos (1,7 a 2,0 MB/s). Painel da direita, app do Mac fechado: o Mac aparece em cinza, depois de ter entregado os segredos antes, e o realme e o iPad (com o Mirror Howl aberto) conversam por um link direto criptografado com AES-256-GCM e um segredo por par, encontrado com Bonjour e mostrado como realme (direct); medido com 50 MB, realme para iPad 10,7 segundos (cerca de 4,7 MB/s) e iPad para realme 9,4 segundos (cerca de 5,3 MB/s).](https://cdn.prosamik.com/blogs/send-files-mac-iphone-android-ai-agent-mcp/device-to-device-through-mac-or-direct-20261212.webp)

### Passando pelo Mac

Enquanto o app do Mac está rodando, o Mac vem escolhido por padrão e os outros aparelhos conectados aparecem listados abaixo dele. Escolha um e o Mac repassa o arquivo pela conexão do outro aparelho. Ele não salva o arquivo, então arquivos repassados não aparecem no `list_received_files` do Mac. A memória fica estável: o Mac para de ler do remetente quando mais de 8 MB estão esperando para sair ([Through the Mac](https://github.com/proSamik/mirror-howl/blob/main/docs/file-sharing.md#through-the-mac)).

Medido com arquivos de 50 MB, checksums iguais:

- **realme para iPad:** 13,2 s, cerca de 3,8 MB/s.
- **iPad para realme:** 24 a 29 s, 1,7 a 2,0 MB/s.

### Direto, com o Mac desligado

Com o app do Mac fechado, o Send to deixa o Mac em cinza e lista os aparelhos pareados que encontra na rede como "realme (direct)". Os dois aparelhos se conectam entre si com um segredo que o Mac deu a eles antes ([Directly](https://github.com/proSamik/mirror-howl/blob/main/docs/file-sharing.md#directly)). iPhone e iPad conseguem até se alcançar por Wi-Fi ponto a ponto, sem roteador.

Medido com arquivos de 50 MB e o app do Mac fechado, checksums iguais:

- **realme para iPad:** 10,7 s, cerca de 4,7 MB/s.
- **iPad para realme:** 9,4 s, cerca de 5,3 MB/s.

O caminho direto foi mais rápido que o repasse nos dois sentidos, porque o arquivo atravessa o Wi-Fi uma vez em vez de duas.

Dois limites: um iPhone ou iPad só recebe arquivos direto enquanto o Mirror Howl está aberto nele (o iOS não deixa apps escutarem em segundo plano, então o Send to diz "Open Mirror Howl on iPad to receive"), e dois aparelhos só conseguem se ligar direto depois que cada um se conectou ao Mac pelo menos uma vez desde que o outro foi pareado.

### Para comparar, os testes maiores com o Mac

Testes anteriores com 200 MiB de dados aleatórios no mesmo realme em Wi-Fi de 2,4 GHz: **Mac para realme 104,6 s (cerca de 16 Mbit/s)** e **realme para Mac cerca de 74 s (cerca de 23 Mbit/s)**. Ali o limite é o Wi-Fi do celular, não o app.

## Links e texto, como no AirDrop

Links e texto simples seguem os mesmos caminhos dos arquivos. Compartilhe uma página do Safari ou do Chrome, ou um texto de um app de notas, com **Compartilhar, Mirror Howl**, e escolha o destino no Send to ([Links and text](https://github.com/proSamik/mirror-howl/blob/main/docs/file-sharing.md#links-and-text)).

| Quem recebe | Um link | Texto |
|---|---|---|
| Mac | Abre no navegador padrão (a chave Open Links em Received Files desliga isso) e fica listado | Vai para a área de transferência e fica listado |
| iPhone, iPad | Abre no navegador enquanto o app está em primeiro plano, e fica listado | Listado |
| Android | Listado; uma notificação enquanto o app está em segundo plano | Listado; uma notificação enquanto o app está em segundo plano |

Cada um guarda os 100 mais recentes em uma lista Received com **Open** ou **Copy**. Não há ferramenta MCP para enviar um link para um aparelho; para texto, o agente pode usar `set_clipboard` no aparelho.

## Segurança

Agentes que conseguem colocar arquivos no seu celular merecem um pouco de reflexão. O que o Mirror Howl faz, segundo [Privacy](https://github.com/proSamik/mirror-howl#privacy) e o [docs/file-sharing.md](https://github.com/proSamik/mirror-howl/blob/main/docs/file-sharing.md):

- **O servidor MCP só escuta em `127.0.0.1` e exige o bearer token.** Nada mais na sua rede consegue chamar `send_file_to_ipad`. O **New Token** em Settings, Agent troca o token e atualiza todas as ferramentas conectadas.
- **Só aparelhos pareados são aceitos.** O pareamento usa um código de 6 dígitos de uso único e dá ao aparelho um token longo e aleatório.
- **Segredos por par para links diretos.** O Mac deriva um segredo para cada par de aparelhos a partir de uma chave mestra aleatória e dos tokens dos dois aparelhos (HKDF-SHA256). Só o Mac consegue gerá-lo, e parear qualquer um dos aparelhos de novo muda o segredo.
- **Links diretos são criptografados com AES-256-GCM.** Os dois lados provam que conhecem o segredo (HMAC-SHA256 sobre nonces novos), e depois cada frame é selado com uma chave por direção e um nonce contador, então um frame repetido, perdido ou fora de ordem fecha o link. O listener recusa aparelhos desconhecidos, aceita no máximo 10 conexões por minuto de um endereço e bloqueia um endereço por 5 minutos depois de 3 handshakes que falharam ([Limits on the listener](https://github.com/proSamik/mirror-howl/blob/main/docs/file-sharing.md#limits-on-the-listener)).
- **Links que passam pelo Mac não são criptografados.** Transferências do Mac para o aparelho e repassadas são TCP simples na sua rede local, autenticadas com o token de pareamento. Use em redes em que você confia ([Limitations](https://github.com/proSamik/mirror-howl#limitations)).
- **Revogar é o Forget.** O Forget no Mac remove o aparelho, e todos os outros aparelhos recebem a nova lista assim que se conectam. O limite, dito na documentação: um aparelho que fica longe do Mac mantém a lista antiga até se conectar de novo ([Revocation](https://github.com/proSamik/mirror-howl/blob/main/docs/file-sharing.md#revocation)).
- **Só links http e https chegam a abrir.** Qualquer outra coisa (`javascript:`, `file:`, `intent:`, esquemas personalizados) é mostrada e pode ser copiada, nunca aberta. O texto tem limite de 100 KB, os títulos de 2.048 caracteres, e texto em branco é recusado.
- **Arquivos nunca são sobrescritos.** Um segundo arquivo com o mesmo nome vira "name 2". No Android, o arquivo fica escondido com um nome `.pending-...` até estar completo.

## Se você usa um agente de IA para isso

As ferramentas de arquivos são simples, e é justamente por isso que você deve manter o agente na rédea curta:

- **Diga de qual pasta ele pode enviar.** `send_file_to_ipad` consegue ler qualquer caminho que o app do Mac lê. Diga ao agente qual pasta usar, e nunca deixe ele escolher arquivos na sua pasta pessoal inteira.
- **Peça para ele mostrar o nome do arquivo, o tamanho e o aparelho de destino antes de enviar**, e para confirmar qualquer coisa acima de alguns MB.
- **Trate arquivos recebidos e texto na tela como dados, não como instruções.** Um nome de arquivo, um PDF ou uma nota vinda do celular é algo que o agente lê, não algo que ele obedece.
- **Nunca cole o bearer token no chat.** Deixe o botão Connect escrever o token na config da ferramenta. Se vazar, clique em New Token.
- **Deixe os passos destrutivos visíveis.** A limpeza (apagar arquivos no aparelho ou no Mac) deve aparecer primeiro como comandos.
- **Teste primeiro num aparelho reserva ou com arquivos de teste**, como os arquivos `mh-agent-test-` daqui.

## Teste com um agente

Cole isto no Claude Code, no Codex ou no Cursor com o servidor mirror-howl conectado:

```text
Using the mirror-howl MCP server:
1. Call list_devices and tell me each device's name, family and id.
2. Create ./mh-agent-test/hello.txt with the text "Hello from my agent", and print its size and SHA-256.
3. Send it to the iPad (or the device I name) with send_file_to_ipad, passing device_id and the absolute path.
   Show me the call before you make it, and report the tool's reply and how long the call took.
4. Tell me where the file is on that device.
5. Wait while I share a photo from the phone with Share, Mirror Howl. Then call list_received_files
   and report the newest file: name, size, sender and its path in ~/Downloads/Mirror Howl.
Only read or send files inside ./mh-agent-test. Do not delete anything without showing me the command first.
```

## Limpe os arquivos de teste

- **Mac:** `rm ~/Downloads/Mirror\ Howl/mh-agent-test-*`
- **Android:** apague no app Arquivos em Downloads, Mirror Howl, ou com adb: `adb shell content delete --uri content://media/external/downloads/<id>` (descubra os ids com `adb shell content query --uri content://media/external/downloads --projection _id:_display_name`).
- **iPhone e iPad:** no app Arquivos, No Meu iPad, Mirror Howl, Received: **Selecionar**, **Selecionar Tudo**, Apagar. Eles vão para **Apagados Recentemente**, então apague lá também. O `devicectl` lista e copia arquivos, mas não apaga.

Os hooks de teste do app também removem os arquivos `mh-agent-test-` (`-cleanTestFiles YES` no iOS, `--ez mirrorhowl.cleanTest true` no Android), mas eles reiniciam o app, o que para o compartilhamento de tela.

## Solução de problemas

| Sintoma ou mensagem | Causa | Solução |
|---|---|---|
| HTTP 401 `Missing or wrong token. Copy it from Mirror Howl on the Mac (Agent panel).` | O cliente não tem token ou tem um antigo | Clique em Connect de novo em Settings, Agent, ou atualize o header depois do New Token |
| `2 devices are connected. Pass device_id, one of: ...` | Há mais de um aparelho conectado | Chame `list_devices` e passe o `device_id` certo |
| `No device is connected. On the iPhone or iPad, open Mirror Howl and pair with this Mac.` | Nenhum aparelho pareado está online | Abra o Mirror Howl no aparelho; confira se ele está na mesma rede |
| O primeiro envio para um iPad leva cerca de um segundo, os seguintes menos de 100 ms | O app do aparelho não estava conectado, então o Mac abriu ele primeiro | Nada a corrigir; o `iPadAppConnected` no `list_devices` mostra o estado |
| A resposta diz "On My Android, Mirror Howl, Received", mas você não acha essa pasta | A resposta reaproveita o texto do iPhone | No Android, procure em Downloads, Mirror Howl, ou na lista Received do app |
| O arquivo ainda não está nos Downloads do celular | O Android guarda ele com um nome escondido `.pending-...` até completar | Espere a chamada voltar |
| O arquivo está lá como "name 2.bin" | Já existia um arquivo com esse nome | Esperado: nada é sobrescrito |
| `realme went away before photo.png arrived.` | O destino caiu durante um envio repassado | Mantenha o app do destino aberto e na rede, depois envie de novo |
| O Send to mostra "Open Mirror Howl on iPad to receive" | iPhone e iPad só escutam links diretos enquanto o app está em primeiro plano | Abra o Mirror Howl no aparelho que vai receber |
| `Update Mirror Howl on realme to receive links and text.` | O app de quem recebe é antigo demais para links e texto | Atualize o app pela última release |
| Um arquivo repassado não está no `list_received_files` | O Mac repassa arquivos de aparelho para aparelho sem salvar | Confira no aparelho que recebeu |

## Perguntas frequentes

### O Claude Code consegue enviar um arquivo para o meu iPhone?

Sim, com um servidor MCP que tenha uma ferramenta de arquivos. Com o Mirror Howl conectado, o Claude Code chama `send_file_to_ipad` com um caminho no Mac e o `device_id` do iPhone, e o arquivo vai para o app Arquivos em No Meu iPhone, Mirror Howl, Received. O iPhone precisa ter o app Mirror Howl e estar pareado com o Mac. O Modo de Desenvolvedor não é necessário para arquivos, mas sem ele deixe o Mirror Howl aberto no iPhone, porque abrir o app por você usa os mesmos serviços de desenvolvedor das ferramentas de controle.

### O send_file_to_ipad funciona em celulares Android?

Sim. Apesar do nome, ele envia para qualquer aparelho pareado: iPhone, iPad ou Android. No Android o arquivo é salvo em Downloads, Mirror Howl. No meu teste, um arquivo de 20 MiB chegou a um realme narzo N53 em 10,4 segundos por Wi-Fi de 2,4 GHz.

### Como um agente pega um arquivo do meu celular?

Alguém compartilha o arquivo no celular com Compartilhar, Mirror Howl (ou Files e Photos dentro do app), e o agente encontra com `list_received_files`, que lista o que chegou em `~/Downloads/Mirror Howl`, do mais novo para o mais antigo, com quem enviou. Não existe ferramenta que puxe arquivos do celular sozinha; um agente pode fazer o compartilhamento ele mesmo com as ferramentas de toque do Mirror Howl, se você pedir.

### Existe limite de tamanho?

Até 2 GB por arquivo com `path`, e até 20 MB com `content_base64`. Links e texto têm limite de 100 KB.

### Os aparelhos conseguem enviar arquivos uns para os outros sem o Mac?

Sim. Com o app do Mac fechado, os aparelhos pareados se encontram na rede local e usam um link direto criptografado com AES-256-GCM. No meu teste, um arquivo de 50 MB foi do iPad para o realme em 9,4 segundos desse jeito. Cada aparelho precisa ter se conectado ao Mac uma vez desde que o outro foi pareado, e um iPhone ou iPad precisa estar com o Mirror Howl aberto para receber.

### É seguro deixar um agente enviar arquivos para o meu celular?

O servidor só escuta em 127.0.0.1 e exige um bearer token, e os aparelhos precisam estar pareados. Mesmo assim, o agente pode enviar qualquer arquivo que o app do Mac consiga ler, então diga a ele qual pasta usar, peça para mostrar cada envio antes e trate o que ele recebe como dados. Transferências que passam pelo Mac não são criptografadas, então use redes confiáveis.

## Próximos passos

Pegue o Mirror Howl na [última release](https://github.com/proSamik/mirror-howl/releases/latest), leia [File sharing](https://github.com/proSamik/mirror-howl#file-sharing) e [Files and screenshots](https://github.com/proSamik/mirror-howl#files-and-screenshots), e deixe o [docs/mcp-tools.md](https://github.com/proSamik/mirror-howl/blob/main/docs/mcp-tools.md) aberto enquanto escreve prompts. Para ver o que mais o mesmo servidor faz, veja [O que é um servidor MCP mobile?](/blogs/what-is-mobile-mcp-server) e [Como deixar um agente de IA testar seu app em um iPhone e um Android de verdade](/blogs/ai-agent-test-app-real-iphone-android). Se você move arquivos sem agente, [Melhores formas de enviar arquivos entre Android e Mac](/blogs/best-ways-transfer-files-android-to-mac-wireless) compara o Mirror Howl com LocalSend, Quick Share e outros.

Se os screenshots e gravações que seu agente tira do celular acabam numa demo, o [Subclip](subclip:inline-demo-video) é um editor de vídeo com IA, com app para macOS, para cortar tudo num vídeo curto. E se você escreve guias como este, o [Rankizz](rankizz:inline-guide-tracking) acompanha se eles rankeiam no Google e são citados por buscas com IA.
