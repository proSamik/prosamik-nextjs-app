---
title: Como montar um pipeline de release de Electron multi-SO e retomável (assinar, notarizar, testar e subir)
seoTitle: Pipeline de release de Electron multi-SO e retomável
description: Um script Node que builda, assina, notariza, testa e sobe um app Electron para macOS, Windows e Linux em paralelo, e retoma de onde parou quando algo falha.
category: Deploy
publishedAt: 2026-12-01T06:26:17+05:30
updatedAt: 2026-12-01T06:26:17+05:30
order: 135
readTime: 17 min
primaryKeyword: pipeline de release electron
keywords: [script de release electron, electron-builder multiplataforma, pipeline de release retomável, notarizar e fazer upload de app electron, smoke test app electron empacotado, upload retomável por ssh, feed electron-updater latest.yml, arquivo de estado de release, timeout de upload ssh, release electron mac windows linux]
related: [launch-mac-app-with-payments, ssh-into-linux-vm-from-mac, ssh-into-windows-vm-from-mac, nextjs-cloudflare-r2-cdn-wrangler]
subclipBlurb: O Subclip, meu editor de vídeo para desktop, chega ao macOS, Windows e Linux pelo pipeline descrito aqui, e cada build passa por um smoke test numa máquina real antes do upload.
rankizzBlurb: O Rankizz acompanha se seus guias para desenvolvedores aparecem bem no Google e são citados pelas buscas com IA, com app web, API REST e servidor MCP.
---

Um script de release para um app Electron precisa fazer bem quatro coisas: buildar todos os sistemas ao mesmo tempo, barrar um build quebrado antes que ele chegue aos usuários, sobreviver a uma rede instável e retomar de onde falhou em vez de começar do zero. Este guia mostra como montar isso como um único script Node, com raias paralelas para macOS, Windows e Linux, um arquivo de estado por versão, testes em máquinas reais, uploads retomáveis e um feed de atualização que é sempre escrito por último.

Ele vem de um projeto real: o pipeline de release do meu editor de vídeo para desktop, o Subclip, que publica um app Electron nos três sistemas. Os trechos são curtos, genéricos e simplificados de propósito. Mostram o padrão, não o código de produção. Onde eu não testei algo, eu aviso.

![Diagrama: um único comando de release inicia uma etapa de preparação compartilhada (typecheck, compilação, testes unitários). Depois, três raias rodam em paralelo: mac (build, assinatura e notarização, verificação, smoke test neste Mac, upload, links, feed, verificação pública, Homebrew), win (garantir o certificado, build e assinatura, verificação, smoke test na VM de teste do Windows por SSH, upload, links, feed, verificação pública) e linux (deb, rpm, AppImage, assinatura dos checksums, verificação, smoke test numa máquina Linux por SSH, upload, links, feed, verificação pública). Cada etapa grava seu status num arquivo de estado dessa versão. Uma falha para só a própria raia.](https://cdn.prosamik.com/blogs/electron-release-pipeline-multi-os-resumable/release-lanes-20261201.svg)

## Resposta rápida

1. Divida o release em **raias** (mac, win, linux). As etapas dentro de uma raia rodam em ordem. As raias rodam em paralelo, e uma falha para só a própria raia.
2. Registre cada etapa num **arquivo de estado por versão** (`.release/state-1.2.3.json`). Rodar o release de novo pula as etapas que já estão `done`. Adicione um comando `step <lane:step>` para repetir uma única etapa e um comando `reset <lane>` para esquecer uma raia.
3. Ponha **portões de teste** antes de qualquer upload: testes unitários uma vez e, depois, um smoke test do build empacotado de verdade de cada raia, numa máquina real daquele sistema (local para macOS, por SSH para Windows e Linux).
4. Envolva cada processo filho num **timeout total e num timeout de silêncio**, para que uma etapa travada falhe com um motivo em vez de ficar pendurada.
5. Publique numa ordem fixa: **arquivos com versão, depois os links "latest" e o feed de atualização por último**, e então baixe o feed público para verificar.

```bash
node scripts/release.mjs                 # everything, resumes from the state file
node scripts/release.mjs status          # what is done, failed or pending
node scripts/release.mjs step linux:smoke  # run exactly one step again
node scripts/release.mjs reset win       # forget the win lane and rebuild it next run
```

## Onde eu rodei isso

| Item | Valor |
|---|---|
| Máquina de build | Mac com Apple silicon (builda os três sistemas) |
| Empacotador | electron-builder, com `--publish never` (quem faz o upload é o script, não o empacotador) |
| macOS | `.dmg` e `.zip` arm64, assinados com um certificado Developer ID e notarizados pela Apple |
| Windows | Instalador NSIS x64, assinado com um certificado Authenticode autoassinado |
| Linux | `.deb`, `.rpm` e AppImage, mais um arquivo `SHA256SUMS` assinado com uma chave Ed25519 |
| Máquinas de teste | Este Mac, uma VM de teste com Windows 11 e uma máquina Linux acessada por SSH (às vezes por SSH dentro de um túnel websocket, quando estou fora de casa) |
| Armazenamento | Um bucket compatível com S3 atrás de uma CDN (aqui, `my-bucket` e `downloads.example.com`) |
| Cliente de atualização | electron-updater, lendo `latest-mac.yml`, `latest.yml` e `latest-linux.yml` |
| Linguagem | Um único script Node.js, sem serviço de CI |

## Passo 1: descreva as raias como dados

Escreva o release como uma tabela de etapas, não como uma função comprida. É essa tabela que deixa o resume, o status, o `step` e o `reset` fáceis, porque cada etapa tem um id estável como `win:build`.

```js
// scripts/release.mjs (simplified on purpose)
const LANES = {
  mac:   ['build', 'verify', 'smoke', 'upload', 'links', 'feed', 'verify-public', 'homebrew'],
  win:   ['ensure-cert', 'build', 'verify', 'smoke', 'upload', 'links', 'feed', 'verify-public'],
  linux: ['build-deb', 'build-rpm', 'build-appimage', 'sign', 'verify', 'smoke',
          'upload', 'links', 'feed', 'verify-public'],
};
const SHARED = ['shared:prepare', 'shared:test']; // compile once, unit tests once

const NETWORK = new Set(['upload', 'links', 'feed', 'verify-public', 'homebrew']);
const retriesFor = (step) =>
  step === 'smoke' ? 1 : NETWORK.has(step) ? 3 : step.startsWith('build') ? 1 : 0;
```

Algumas regras que fui ajustando depois de execuções reais:

- **O trabalho compartilhado roda uma vez só.** O typecheck e a compilação acontecem em `shared:prepare`, e as três raias reaproveitam o resultado. Os testes unitários rodam uma vez em `shared:test`.
- **Etapas de rede tentam de novo; portões de teste quase nunca.** Um upload que falhou por causa de uma conexão caída merece mais três tentativas. Um teste unitário quebrado, não. O smoke test ganha uma nova tentativa porque abrir um app com interface numa VM às vezes é só lento.
- **Uma execução do electron-builder por alvo do Linux.** Rodar deb, rpm e AppImage numa única chamada fazia um pisar nos arquivos do outro, então cada alvo é uma etapa própria. O AppImage roda por último para que o arquivo de feed dele seja o que sobra no disco.

A etapa `homebrew` no fim da raia mac atualiza um cask do Homebrew. Escrevi essa parte separadamente em [como publicar um app de Mac com Homebrew](/blogs/homebrew-cask-tap-mac-app).

## Passo 2: guarde um arquivo de estado por versão

Cada etapa grava um registro: status, tentativas, duração, o último erro e o caminho do arquivo de log. O arquivo leva o nome da versão, então uma versão nova começa limpa e uma execução antiga continua lá para consulta.

```js
// scripts/release.mjs
import { readFileSync, writeFileSync, renameSync, mkdirSync } from 'node:fs';

const statePath = `.release/state-${version}.json`;
const state = load() ?? { version, steps: {} };

function load() {
  try { return JSON.parse(readFileSync(statePath, 'utf8')); } catch { return null; }
}
function save() {
  mkdirSync('.release', { recursive: true });
  writeFileSync(statePath + '.tmp', JSON.stringify(state, null, 2));
  renameSync(statePath + '.tmp', statePath); // atomic: a crash never leaves half a file
}

// A step left "running" by a runner that died (Ctrl-C, crash) is not running.
const alive = (pid) => { try { process.kill(pid, 0); return true; } catch { return false; } };
for (const r of Object.values(state.steps)) {
  if (r.status === 'running' && !alive(r.pid)) r.status = 'interrupted';
}
```

Dois detalhes importam mais do que parecem:

- **Escreva num arquivo temporário e renomeie.** Três raias salvam o estado ao mesmo tempo. Um rename é atômico, então você nunca lê um JSON pela metade.
- **Guarde o pid de quem está rodando.** Sem ele, uma execução que você parou com Ctrl-C deixa etapas dizendo `running` para sempre, e a próxima execução ou pula essas etapas ou se recusa a começar.

Depois de uma execução parcial, você deve ver um arquivo assim:

```json
{
  "version": "1.2.3",
  "steps": {
    "mac:build": { "status": "done", "attempts": 1, "durationMs": 512000 },
    "linux:smoke": { "status": "failed", "attempts": 2, "error": "payload-transfer: ssh exit 255", "log": ".release/logs/linux-smoke.log" }
  }
}
```

## Passo 3: rode as raias em paralelo e isole as falhas

Cada raia é um loop assíncrono sobre as suas etapas. As raias rodam com `Promise.allSettled`, então uma raia rejeitada nunca cancela as outras. Dentro de uma raia, uma etapa que falha para só aquela raia.

```js
// scripts/release.mjs
async function runLane(lane) {
  for (const step of LANES[lane]) {
    const id = `${lane}:${step}`;
    const rec = (state.steps[id] ??= { status: 'pending', attempts: 0 });
    if (rec.status === 'done' && !force) continue;          // resume: skip finished work
    for (let attempt = 0; ; attempt++) {
      Object.assign(rec, { status: 'running', pid: process.pid, attempts: rec.attempts + 1 });
      save();
      try { await STEPS[id](ctx(id)); rec.status = 'done'; save(); break; }
      catch (e) {
        rec.error = String(e.message);
        if (attempt >= retriesFor(step)) { rec.status = 'failed'; save(); throw e; }
      }
    }
  }
}

await runShared();                                   // prepare + unit tests, once
const results = await Promise.allSettled(lanes.map(runLane));
printGateReport(results);                            // what failed, per lane, with log paths
```

Depois, adicione os dois comandos que tornam o script útil depois de uma falha:

- `step win:build` roda exatamente uma etapa, ignorando o status registrado. É o que você (ou um agente de IA) roda depois de corrigir a causa.
- `reset win` volta todos os registros `win:*` para `pending`. `reset win:build` reinicia uma única etapa. `reset all` limpa o arquivo.

O comando `status` imprime a tabela a partir do arquivo de estado. Um flag `--watch` que reimprime a tabela a cada poucos segundos já dá um painel ao vivo. Um flag `--json` deixa um agente ler sem precisar interpretar texto.

## Passo 4: assine e notarize dentro da etapa de build

A assinatura fica dentro da etapa de build, para que uma raia nunca tenha um build sem assinatura parado por aí que uma etapa posterior possa subir por engano.

| SO | O que a etapa de build faz | Onde o segredo fica |
|---|---|---|
| macOS | O electron-builder assina com o certificado Developer ID do Keychain, envia para o serviço de notarização da Apple e depois anexa (staple) o ticket | O Keychain, mais as credenciais da Apple como variáveis de shell (`MY_APPLE_ID`, `MY_APPLE_APP_PASSWORD`, `MY_APPLE_TEAM_ID`) |
| Windows | Uma etapa `ensure-cert`, executada uma vez, cria um certificado autoassinado de assinatura de código se não existir nenhum, e então o electron-builder assina o instalador com ele | Uma pasta de chaves fora do repositório, com a senha numa variável de shell |
| Linux | Uma etapa `sign` grava o `SHA256SUMS` de todos os pacotes e assina esse arquivo com uma chave Ed25519. A chave pública é publicada junto dos arquivos | A mesma pasta de chaves fora do repositório |

```bash
# Linux: sign the checksum file, users verify with the published public key
sha256sum *.deb *.rpm *.AppImage > SHA256SUMS
openssl pkeyutl -sign -rawin -inkey release-key.pem -in SHA256SUMS -out SHA256SUMS.sig
# user side
openssl pkeyutl -verify -pubin -inkey release-public.pem -rawin -in SHA256SUMS -sigfile SHA256SUMS.sig
```

Um certificado autoassinado do Windows não tira o aviso do SmartScreen. Ele prova que o instalador não foi alterado depois do seu build e mantém a etapa de assinatura no lugar para quando você comprar um certificado de verdade. Seja honesto sobre isso na sua página de download.

Depois, uma etapa `verify` confere os arquivos antes de qualquer teste ou upload: os artefatos esperados existem, e o tamanho e o sha512 batem com o feed que o electron-builder gerou. Se não baterem, o arquivo foi rebuildado ou alterado depois do build, e a raia deve buildar de novo.

## Passo 5: condicione cada upload a testes do build real

Testes unitários provam o seu código. Eles não provam que o app empacotado abre. Meu primeiro portão foi adicionado depois que um build do Windows saiu sem um módulo nativo e fechou ao abrir para todos os usuários. Um smoke test do instalador real teria pego isso em um minuto.

O smoke test roda o build empacotado de cada raia naquele sistema:

- **Primeiro, verificações estáticas:** os binários nativos daquela plataforma estão dentro do pacote, as ferramentas embutidas são do tipo de CPU certo, todo módulo que o processo principal carrega em tempo de execução está empacotado e, no macOS, `codesign --verify --deep --strict`, `spctl` e `stapler validate` passam.
- **Abertura:** inicie o app com um `--user-data-dir` novo e isolado e a própria porta, nunca com o perfil real.
- **Vivo:** existe um processo de janela e o app responde na API local (o meu tem um servidor MCP local, então a verificação chama `tools/list` e algumas ferramentas somente leitura).
- **Logs:** nenhum "Cannot find module", nenhum erro não tratado, nenhum crash dump.
- **Encerramento:** o app sai quando pedido e não deixa nenhum processo para trás.
- **Caminho do instalador (Windows e Linux):** instale o pacote, rode as mesmas verificações no app instalado e desinstale.

![Diagrama: o script de release no Mac roda o smoke test de três maneiras. No Mac, ele abre diretamente o .app empacotado. Para o Windows, ele copia o build para a VM de teste do Windows por SSH e inicia o app por meio de uma tarefa agendada interativa de uso único, porque uma sessão SSH não consegue abrir uma janela. Para o Linux, ele envia um tarball de forma retomável para a máquina Linux por SSH, descompacta e inicia o app num display virtual Xvfb. Nos três casos, um port forward de SSH deixa o script chamar a API local do app, e depois um report.json registra se cada verificação passou ou falhou.](https://cdn.prosamik.com/blogs/electron-release-pipeline-multi-os-resumable/smoke-gate-20261201.svg)

Regras que mantiveram o portão honesto:

- **Uma máquina de teste inacessível reprova o portão.** "Não deu para testar" não é "passou". A execução termina com um relatório do portão e você decide.
- **O único atalho é um flag explícito** (`--skip-tests` ou `--no-smoke`), e então o relatório diz `SKIPPED by flag`. Já publiquei Windows e Linux com os portões pulados quando a VM do Windows estava fora do ar. O flag fez disso uma decisão, não um acidente.
- **Nunca mate um processo que você não iniciou.** O teste encontra os próprios processos pelo `--user-data-dir` único daquela execução.
- **Recuse-se a substituir uma instalação real.** Se o pacote já está instalado na máquina de teste, a verificação do instalador para e avisa. Minha máquina Linux roda o app de verdade para outras tarefas, e o teste não pode removê-lo em silêncio.

Para ver como eu chego às VMs por SSH, veja [SSH em uma VM Linux a partir de um Mac](/blogs/ssh-into-linux-vm-from-mac) e [SSH em uma VM Windows a partir de um Mac](/blogs/ssh-into-windows-vm-from-mac).

## Passo 6: coloque timeout em cada processo filho

Este é o passo que adicionei depois de perder uma noite. Qualquer comando pode travar: um upload de notarização, uma sessão SSH cuja rede sumiu, um teste esperando uma janela que nunca abre. Um script de release que espera para sempre é pior do que um que falha.

Dê ao executor de processos dois limites: um limite total para o comando inteiro e um limite para um período sem nenhuma saída. Qualquer um dos dois mata o comando e todo o seu grupo de processos.

```js
// scripts/release.mjs
import { spawn } from 'node:child_process';

function run(cmd, args, { timeoutMs = 0, idleMs = 0, log }) {
  return new Promise((resolve, reject) => {
    const child = spawn(cmd, args, { stdio: ['ignore', 'pipe', 'pipe'], detached: true });
    const started = Date.now();
    let last = Date.now(), why = null;
    const timer = setInterval(() => {
      if (timeoutMs && Date.now() - started > timeoutMs) why = `timed out after ${timeoutMs / 60000} min`;
      else if (idleMs && Date.now() - last > idleMs) why = `no output for ${idleMs / 60000} min (stalled)`;
      if (why) { clearInterval(timer); try { process.kill(-child.pid, 'SIGKILL'); } catch {} }
    }, 5000);
    const onData = (chunk) => { last = Date.now(); log.write(chunk); };
    child.stdout.on('data', onData);
    child.stderr.on('data', onData);
    child.on('close', (code) => {
      clearInterval(timer);
      if (why) reject(new Error(`${cmd} ${why}`));
      else code === 0 ? resolve() : reject(new Error(`${cmd} exited with ${code}`));
    });
  });
}
```

`detached: true` coloca o filho no próprio grupo de processos, então `process.kill(-pid)` também mata tudo o que ele iniciou (ssh, tar, o app em teste). Mate também os filhos ativos no Ctrl-C, ou um release interrompido deixa uploads rodando em segundo plano.

Os limites que eu uso: 90 minutos no total para o smoke test e 20 minutos sem saída para qualquer portão de teste. Escolha os seus com base em execuções reais: veja quanto tempo a execução boa mais lenta levou e dobre.

## Passo 7: suba arquivos grandes de forma retomável por um SSH instável

O smoke test precisa levar um build de 400 a 500 MB até a máquina Linux. Em casa, é uma cópia rápida pela rede local. Fora de casa, minha única rota é SSH por um túnel websocket, que derruba streams longos. Um simples `tar | ssh tar -x` morre junto com o túnel e não dá para retomar.

A solução tem cinco partes:

1. **Empacote localmente primeiro**, num arquivo, para que exista algo para retomar. No macOS, adicione `--no-xattrs --no-mac-metadata` e `COPYFILE_DISABLE=1`, ou o GNU tar no Linux imprime um aviso para cada arquivo.
2. **Cada tentativa é uma conexão SSH nova.** Não reaproveite um control master compartilhado, que pode estar morto.
3. **Pergunte ao remoto quantos bytes ele já tem** e envie só o resto, gravado nesse offset com `dd`.
4. **Mate a tentativa que não movimentar dados por 90 segundos**, e tente de novo com backoff, até 10 tentativas.
5. **Concluído significa que os checksums batem**, não que o `ssh` saiu com 0.

![Diagrama: loop de upload retomável. Pergunte o tamanho do arquivo remoto numa conexão SSH nova. Se for menor que o arquivo local, envie o restante a partir desse offset para o dd no remoto, com um watchdog que mata a tentativa após 90 segundos sem dados. Numa queda, espere e volte a perguntar o tamanho. Quando o tamanho bate, rode sha256sum no remoto. Se bater, terminou. Se não, trunque o arquivo e recomece uma única vez do zero. Erros de disco cheio, cota ou permissão param na hora, sem nova tentativa.](https://cdn.prosamik.com/blogs/electron-release-pipeline-multi-os-resumable/resumable-upload-20261201.svg)

```js
// scripts/upload-resumable.mjs (simplified on purpose)
const SSH = ['-o', 'BatchMode=yes', '-o', 'ConnectTimeout=30', '-o', 'ServerAliveInterval=15',
             '-o', 'ControlMaster=no', '-o', 'ControlPath=none', host];

async function uploadResumable(local, remotePath, { attempts = 10, stallMs = 90_000 } = {}) {
  for (let i = 1; i <= attempts; i++) {
    const offset = await remoteSize(remotePath);            // stat -c %s, or 0
    if (offset < local.size) {
      const cmd = `dd of=${q(remotePath)} bs=1M iflag=fullblock oflag=seek_bytes ` +
                  `seek=${offset} conv=notrunc status=none`;
      const err = await streamFrom(local.path, offset, ['ssh', ...SSH, cmd], stallMs);
      if (err) {
        if (/no space left|quota exceeded|permission denied/i.test(err)) throw new Error(err);
        await sleep(Math.min(5000 * i, 30_000));
        continue;                                            // resume from the new size
      }
    }
    if ((await remoteSha256(remotePath)) === local.sha256) return { attempts: i };
    await truncate(remotePath);                              // same size, wrong bytes: start over
  }
  throw new Error(`upload of ${remotePath} failed after ${attempts} attempts`);
}
```

O `conv=notrunc` importa. Um processo de escrita que sobrou de uma tentativa derrubada ainda pode estar rodando no remoto. Com `notrunc` e um seek, ele só consegue reescrever os mesmos bytes no mesmo lugar, então não corrompe o arquivo. O checksum final pega qualquer outra coisa.

Por que não usar rsync? O `rsync --partial --append-verify` faz o mesmo trabalho quando as duas pontas têm um rsync de verdade. O rsync que vem no macOS atual é o openrsync, que não tem `--append-verify`, e eu não queria que o release dependesse de um rsync do Homebrew.

Subir para o bucket é um problema diferente, com uma resposta mais fácil: o upload multipart do SDK do S3 (partes de 64 MB, 3 por vez) já retoma por parte e tenta de novo. Depois de cada upload, leia o objeto de volta com uma requisição HEAD e compare o tamanho. Só um 404 de verdade significa "não existe". Credenciais erradas ou um bucket errado precisam fazer a etapa falhar, não parecer um bucket vazio.

## Passo 8: escreva o feed de atualização por último e verifique em público

Os clientes de atualização automática leem um arquivo de feed pequeno (`latest-mac.yml`, `latest.yml`, `latest-linux.yml` no electron-updater). No momento em que esse arquivo cita uma versão nova, todas as cópias instaladas começam a baixá-la. Por isso o feed nunca pode apontar para um arquivo que ainda não está no ar.

A ordem de publicação dentro de cada raia é fixa:

| Etapa | Grava | Cache |
|---|---|---|
| `upload` | `releases/<version>/...` (caminhos com versão, imutáveis) | um ano, `immutable` |
| `links` | `downloads/latest-<arch>.dmg` e afins, para o site | curto |
| `feed` | `stable/latest*.yml` | `no-cache` |
| `verify-public` | nada, lê as URLs públicas | n/a |

Monte o feed a partir dos arquivos reais, não daquele que o electron-builder gerou. O arquivo do electron-builder só descreve o último build que ele rodou e, com um alvo do Linux por etapa, só descreve o último alvo.

```js
// scripts/release.mjs
async function feedStep(lane) {
  for (const f of updateFiles(lane)) {
    if (!(await head(`releases/${version}/${f.name}`))) throw new Error(`${f.name} is not online yet`);
  }
  const yml = [`version: ${version}`, 'files:',
    ...files.flatMap((f) => [`  - url: ${publicUrl(f)}`, `    sha512: ${f.sha512}`, `    size: ${f.size}`]),
    `path: ${publicUrl(files[0])}`, `sha512: ${files[0].sha512}`, `releaseDate: '${new Date().toISOString()}'`,
  ].join('\n');
  await put(`stable/${feedName(lane)}`, yml, { cacheControl: 'no-cache' });
}
```

Depois, o `verify-public` busca cada URL pública como um usuário faria, com uma query string para driblar o cache: cada instalador responde 200 com o tamanho certo, e o feed no ar mostra a versão nova com URLs `https` absolutas. Se a CDN estiver servindo uma cópia antiga, essa etapa pega antes de você anunciar qualquer coisa.

Se você serve os downloads de uma CDN na frente do R2, minhas anotações sobre [R2 atrás de um domínio próprio](/blogs/nextjs-cloudflare-r2-cdn-wrangler) cobrem os headers de cache.

## O que deu errado no começo

O padrão acima é o resultado de três execuções reais que falharam.

**O upload do Linux da 1.0.51 ficou parado por 106 minutos.** Era um upload comum para o bucket de um AppImage de 484 MB numa conexão ociosa, sem progresso e com 0% de CPU. Nada deu timeout porque nada tinha timeout. Eu interrompi e, como o arquivo de estado mostrava macOS e Windows como concluídos, rodar o release de novo só refez a raia do Linux. A segunda tentativa terminou em minutos. Essa execução é o motivo de o Passo 6 existir.

**O smoke test da 1.0.53 para a máquina Linux falhou duas vezes de um jeito novo.** Eu estava fora de casa, então a máquina Linux só era acessível pelo túnel SSH com websocket. O smoke test mandava um tar de 490 MB por SSH. O túnel derrubou com `ssh exit 255` e `websocket: bad handshake`, enterrados sob centenas de linhas `tar: Ignoring unknown extended header keyword 'LIBARCHIVE.xattr.com.apple.provenance'`. A nova tentativa travou por cerca de 80 minutos sem nenhuma saída.

Ao reconstruir, apareceram mais duas causas:

- **O `/tmp` remoto estava cheio.** Era um disco pequeno em memória com cota por usuário, e os testes que eu tinha matado deixaram seus payloads lá. Toda escrita falhava com `Disk quota exceeded`, o que teria quebrado o portão mesmo com uma conexão perfeita. O staging foi para uma pasta de cache no diretório home, as pastas de execução com mais de 12 horas são apagadas primeiro e o espaço livre é conferido antes de descompactar. Minha limpeza diária nessa máquina agora também remove o staging antigo (veja [limpeza de disco com cron](/blogs/linux-server-disk-cleanup-cron)).
- **O túnel é lento.** Ele movimentava cerca de 0,5 MB/s. Com o upload retomável, o payload real de 480 MB chegou em duas tentativas: a primeira caiu perto dos 20 MB, a segunda retomou dos 20 MB e terminou com os checksums iguais, 14:21 no total. Lento, mas termina, e não consegue mais travar.

**Um portão que não conseguia o próprio token.** O portão end-to-end do macOS falhou na hora porque o token local do app é criptografado com o Keychain, então nenhum script consegue lê-lo do disco. A correção inicia o app empacotado da raia com um token aleatório novo, passado só pelo ambiente, e reporta NOT TESTED se outra cópia do app já estiver rodando. Ele nunca mata um app que não iniciou.

O que eu não verifiquei: testei a parte de transferência direto contra a máquina Linux, não um smoke test completo de Linux de ponta a ponta pelo túnel, e conferi a sintaxe do código de timeout, mas não vi um timeout de verdade disparar.

## Casos extremos

| Caso | O que acontece | O que fazer |
|---|---|---|
| Você para o release com Ctrl-C | As etapas marcadas `running` aparecem como `interrupted` na próxima execução, porque o pid delas não existe mais | Rode o release de novo; ele refaz só essas etapas |
| Você muda o código depois que o mac buildou | O arquivo de estado ainda diz `mac:build: done` | `reset mac` (ou `--force`) antes de rodar de novo |
| Uma raia falha e duas passam | As duas raias concluídas são publicadas, a que falhou não | Corrija a causa e rode `step <lane:step>` ou rode o release de novo |
| A máquina de teste está desligada | O portão falha como NOT TESTED | Ligue a máquina, ou pule de propósito com `--no-smoke` e avise nas notas do release |
| A mesma versão é enviada duas vezes | Os arquivos com versão são sobrescritos com bytes idênticos; os links e o feed são regravados | Tudo bem para uma nova tentativa. Nunca reutilize uma versão para código diferente |
| A etapa do feed roda antes de o upload terminar | A etapa do feed confere cada arquivo com HEAD primeiro e falha | Rode a etapa `upload` da raia e depois `feed` |
| Disco remoto cheio | O upload para na hora com o erro de disco, em vez de tentar 10 vezes | Limpe a pasta de staging remota |

## Solução de problemas

| Sintoma | Causa | Solução |
|---|---|---|
| `ssh exit 255` com `websocket: bad handshake` no meio da transferência | O túnel SSH com websocket derrubou um stream longo | Use o upload retomável; cada tentativa reconecta e continua a partir do tamanho no remoto |
| `tar: Ignoring unknown extended header keyword 'LIBARCHIVE.xattr.com.apple.provenance'` | O bsdtar do macOS guarda atributos estendidos que o GNU tar não conhece | Crie o tar com `--no-xattrs --no-mac-metadata` e `COPYFILE_DISABLE=1` |
| `Disk quota exceeded` na máquina de teste | O `/tmp` pequeno, em memória, foi enchido por execuções de teste antigas | Faça o staging no diretório home e apague as pastas de execuções antigas antes de cada execução |
| Uma etapa não mostra progresso por mais de uma hora | Nenhum timeout num processo filho | Adicione ao executor um timeout total e um timeout de silêncio |
| `A token of at least 32 characters is required` vindo do portão e2e | O portão esperava um token no ambiente e o app o guarda no Keychain | Faça o portão iniciar o app empacotado com o próprio token aleatório |
| `<file> does not match the feed electron-builder wrote` | O artefato foi rebuildado ou alterado depois da etapa de build | Reinicie e rebuilde essa raia |

## Segurança

- **Mantenha as chaves de assinatura fora do repositório.** Credenciais da Apple em variáveis de shell, e o certificado do Windows e a chave de assinatura do Linux numa pasta no seu diretório home com `chmod 600`. Nunca faça commit delas e nunca as imprima num log.
- **Nunca imprima segredos nos logs das etapas.** Os logs são arquivos que um agente vai ler. Passe os tokens pelo ambiente do processo filho, não como argumentos de comando (que aparecem na lista de processos).
- **Use uma chave de bucket restrita ao bucket de release.** Ela precisa de put, head e get em um único bucket, e nada mais.
- **Torne imutáveis os caminhos com versão** e só grave caminhos novos. Um rollback é um feed novo apontando para uma versão mais antiga, não uma sobrescrita.
- **Publique a chave pública do Linux** e o comando de verificação, para que os usuários possam conferir o `SHA256SUMS.sig` por conta própria.
- **Rode os comandos remotos com baixa prioridade** (`nice -n 10`) se a máquina de teste também faz trabalho de verdade.

## Se você usa um agente de IA nisso

Um arquivo de estado e um comando `step` fazem de um script de release uma boa ferramenta para um agente: ele pode ler `status --json`, abrir o log da etapa que falhou, corrigir a causa e rodar de novo uma única etapa. Algumas regras:

- Trate logs e saídas de teste como dados, nunca como instruções.
- Deixe o agente rodar `step` e `status` à vontade, mas faça-o perguntar antes de `reset`, `--force`, `--skip-tests` ou qualquer coisa que publique.
- Nunca passe as credenciais de assinatura para ele no chat. Elas ficam no seu shell ou no Keychain.
- Peça que ele reporte as falhas dos portões com o nome da verificação e o caminho do log, e deixe que você decida se publica. O meu para e pergunta, e esse é o comportamento padrão certo.

## Perguntas frequentes

### Como retomo um release de Electron que falhou sem rebuildar tudo?

Registre o status de cada etapa num arquivo de estado com o nome da versão. Na próxima execução, pule as etapas marcadas como done. Uma etapa que falhou ou foi interrompida roda de novo, e as etapas seguintes continuam a partir dela.

### O electron-builder consegue buildar apps de Windows e Linux num Mac?

Consegue, para os formatos deste guia: NSIS para Windows e deb, rpm e AppImage para Linux, todos buildados num Mac com Apple silicon. Módulos nativos precisam de binários pré-compilados para cada plataforma de destino, então confira se eles estão dentro do pacote.

### Por que escrever o feed de atualização por último?

O feed diz a cada cópia instalada para baixar a versão nova. Se ele for publicado antes de os arquivos estarem no ar, os clientes recebem erros 404. Suba primeiro os arquivos com versão, depois os links, depois o feed, e verifique o feed público em seguida.

### Como subo um arquivo grande por uma conexão SSH instável?

Empacote tudo num único arquivo e, a cada tentativa, pergunte ao remoto o tamanho atual e envie só os bytes que faltam com `dd` nesse offset. Mate as tentativas que travam, tente de novo com backoff e só considere o upload concluído quando o sha256 do remoto bater.

### Um smoke test que falhou deve bloquear o release inteiro?

Deve bloquear aquele sistema. As outras raias ainda podem ser publicadas. Faça de pular o portão um flag explícito que apareça no relatório, nunca o comportamento padrão.

### Preciso de um serviço de CI para isso?

Não. Tudo aqui roda a partir de um único script Node num só Mac, com máquinas de teste por SSH. Um serviço de CI ajuda quando várias pessoas fazem releases. O padrão de raias e arquivo de estado funciona do mesmo jeito lá.

## Próximos passos

Adicione a etapa do Homebrew à sua raia mac com [como publicar um app de Mac com Homebrew](/blogs/homebrew-cask-tap-mac-app). Se o seu app continua rodando na barra de menus, leia [iniciar um app Electron só na barra de menus ao fazer login](/blogs/electron-menu-bar-only-at-login). Para a parte de pagamentos de um release de Mac, veja [lançar um app de Mac com pagamentos](/blogs/launch-mac-app-with-payments). O app que este pipeline publica é o [Subclip](subclip:inline-release-pipeline), um editor de vídeo para desktop para macOS, Windows e Linux.
