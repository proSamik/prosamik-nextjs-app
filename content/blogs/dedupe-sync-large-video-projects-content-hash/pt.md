---
title: Como sincronizar projetos de vídeo grandes sem reenviar tudo (deduplicação por hash de conteúdo)
seoTitle: Sincronize projetos de vídeo sem reenviar tudo
description: Guarde cada mídia uma vez pelo SHA-256, envie só o que falta ao servidor, reaproveite cópias locais no pull e renderize de novo só os trechos alterados.
category: Ferramentas para desenvolvedores
publishedAt: 2026-12-01T06:29:44+05:30
updatedAt: 2026-12-01T06:29:44+05:30
order: 139
readTime: 15 min
primaryKeyword: deduplicação por hash de conteúdo
keywords: [armazenamento endereçado por conteúdo, deduplicação de arquivos com sha256, sincronizar arquivos grandes sem reenviar, sincronização de projetos de vídeo, cache de hash por mtime e tamanho, enviar só os arquivos que faltam, verificar download com sha256, invalidar cache de render, impressão digital de intervalo de frames, sincronização estilo git para mídia]
related: [mobile-video-editor-rendering-native-webkit-cloud, nextjs-cloudflare-r2-cdn-wrangler, compare-two-video-renders-ssim-ffmpeg]
subclipBlurb: O editor de vídeo com IA para desktop do Subclip sincroniza e renderiza projetos na nuvem assim, então uma edição pequena reenvia um arquivo de projeto pequeno, e não todos os vídeos de novo.
rankizzBlurb: O Rankizz acompanha se guias técnicos como este rankeiam no Google e são citados pelas buscas com IA, com app web, API REST e servidor MCP.
---

Para sincronizar projetos de vídeo grandes sem reenviá-los, separe cada projeto em um arquivo de projeto pequeno e seus arquivos de mídia pesados, e guarde cada mídia uma única vez por conta, sob o hash SHA-256. Antes de um push, envie a lista de hashes e deixe o servidor responder quais ele não tem. Envie só esses. No pull, pule os arquivos que você já tem, copie os que você tem com outro nome e verifique cada download contra o hash.

Este guia é para quem desenvolve um app de desktop ou mobile cujos projetos apontam para gigabytes de mídia: editores de vídeo, ferramentas de design, editores de jogos, estações de áudio. Ele nasceu de um projeto real: a sincronização de projetos e o render na nuvem do meu editor de vídeo para desktop, o Subclip. O formato de projeto abaixo é genérico e os trechos de código estão simplificados de propósito.

![Diagrama: uma pasta de projeto com project.json e dois clipes passa por "Hash media", que usa um cache indexado por caminho, tamanho e data de modificação. O hasher envia uma lista de hashes SHA-256 para o servidor de sincronização, que responde quais estão faltando, por exemplo clip-b. O hasher também gera um pacote enxuto com o arquivo de projeto, os arquivos pequenos e um manifesto de blobs. O push envia só os blobs que faltam para um armazenamento de blobs que guarda uma cópia por conta em blobs/<sha256>.](https://cdn.prosamik.com/blogs/dedupe-sync-large-video-projects-content-hash/content-hash-sync-architecture-20261201.svg)

## Resposta rápida

1. Mantenha os arquivos pequenos (o JSON do projeto, fontes, miniaturas) dentro do pacote do projeto. Tire tudo que passar de um limite (eu uso 1 MB) e indexe pelo SHA-256.
2. Faça cache dos hashes por caminho, tamanho do arquivo e data de modificação, para que um vídeo de 2 GB seja lido uma vez, e não a cada sincronização.
3. No push, envie o manifesto de hashes; o servidor responde com os que faltam; envie só esses, em partes retomáveis quando forem grandes.
4. No pull, pule os blobs que já estão no projeto, copie os que você achar localmente em outro caminho, baixe o resto e confira tamanho e hash durante o streaming.
5. Conte as referências de cada blob no servidor, para o armazenamento contar cada arquivo uma vez só e apagá-lo apenas quando nada mais apontar para ele.

```json
// project/blob-manifest.json
{
  "files": [
    { "path": "media/interview.mp4", "sha256": "<64 hex chars>", "bytes": 1268000000 },
    { "path": "media/broll-01.mov", "sha256": "<64 hex chars>", "bytes": 84000000 }
  ]
}
```

## Onde eu testei

| Item | Valor |
|---|---|
| Cliente | App desktop em Electron (`crypto` e streams do Node no processo principal) |
| Servidor | A API de um app web mais armazenamento de objetos (Cloudflare R2, no meu caso) |
| Formato do projeto | Uma pasta de projeto com uma timeline em JSON, assets pequenos e arquivos de mídia grandes |
| Maior projeto de teste | 1:44:00 de duração, 1,89 GB de mídia, incluindo um vídeo de 1,26 GB |
| Hash | SHA-256 sobre o arquivo inteiro |
| Valores de exemplo | `api.example.com`, `my-bucket`, `<token>` |

## Passo 1: separe o projeto em pacote e blobs

Um projeto tem dois tipos de dados. A timeline, as configurações e os assets pequenos mudam em quase toda edição e são minúsculos. Os vídeos de origem são enormes e quase nunca mudam. Trate cada um de um jeito.

- **Pacote:** o JSON do projeto mais todos os arquivos abaixo do limite, compactados como de costume.
- **Blobs:** todos os arquivos iguais ou maiores que o limite, listados num manifesto com o caminho no projeto, o hash e o tamanho. Os bytes do blob não vão no pacote.

Um limite de uns 1 MB mantém fontes e miniaturas dentro do pacote (uma requisição em vez de dezenas) e tira todos os arquivos de mídia de verdade. Versões antigas do app que não entendem o manifesto devem receber uma mensagem clara, tipo "Este projeto precisa de uma versão mais nova do app", em vez de uma importação quebrada. Projetos sem arquivos grandes podem continuar no formato antigo e abrir em qualquer lugar.

## Passo 2: calcule o hash uma vez e lembre dele

Calcular o hash de 1,89 GB lendo do disco leva vários segundos. Fazer isso a cada sincronização deixa tudo com cara de lento, mesmo quando nada mudou. Guarde o resultado em cache por caminho e confie nele só enquanto o tamanho e a data de modificação do arquivo não mudarem.

```ts
// src/sync/hash-cache.ts (simplified on purpose)
import { createHash } from 'node:crypto';
import { createReadStream } from 'node:fs';
import { stat, readFile, writeFile, rename } from 'node:fs/promises';
import { pipeline } from 'node:stream/promises';

type Entry = { size: number; mtimeMs: number; sha256: string; usedAt: number };
let cache: Map<string, Entry> | undefined;

export async function fileSha256(path: string) {
  cache ??= await load();
  const info = await stat(path);
  const hit = cache.get(path);
  if (hit && hit.size === info.size && hit.mtimeMs === info.mtimeMs) {
    hit.usedAt = Date.now();
    return hit.sha256;                                   // no disk read
  }
  const hash = createHash('sha256');
  await pipeline(createReadStream(path), hash);          // streams, never loads the file into memory
  const sha256 = hash.digest('hex');
  cache.set(path, { size: info.size, mtimeMs: info.mtimeMs, sha256, usedAt: Date.now() });
  return sha256;
}

export async function save(file: string) {
  const newest = [...cache!.entries()].sort((a, b) => b[1].usedAt - a[1].usedAt).slice(0, 20_000);
  await writeFile(`${file}.tmp`, JSON.stringify(Object.fromEntries(newest)));
  await rename(`${file}.tmp`, file);                     // atomic replace, no half-written cache
}
```

Com o cache aquecido, meu projeto de teste de 1,89 GB teve o hash calculado em 1,5 segundo. Mantenha o cache limitado (eu guardo as 20.000 entradas usadas mais recentemente) e grave com um arquivo temporário mais rename, para que uma queda nunca deixe um cache corrompido.

## Passo 3: envie só o que falta no servidor

O push são duas chamadas. Primeiro o cliente manda o manifesto; o servidor compara os hashes com o que aquela conta já guarda e responde com os que faltam (e, se você usa o armazenamento de objetos direto, URLs pré-assinadas de upload só para esses). Depois o cliente envia esses blobs e o pacote enxuto.

```ts
// src/sync/push.ts (simplified on purpose)
const manifest = await buildManifest(projectDir);                // uses fileSha256
const plan = await api.post('/sync/plan', { projectId, baseRevision, files: manifest.files });
// -> { missing: [{ sha256, uploadUrl }], revisionOk: true }

for (const blob of plan.missing) {
  await uploadResumable(pathFor(manifest, blob.sha256), blob.uploadUrl); // parts for big files
}
await api.post('/sync/commit', { projectId, baseRevision, manifest, package: await packSmallFiles(projectDir) });
```

No servidor, duas regras mantêm tudo correto:

- **Verifique a revisão base.** Recuse um commit cuja revisão base não seja a última, como um `git push` rejeitado. Aí o cliente baixa primeiro a versão mais nova ou salva as edições como uma cópia separada.
- **Confirme os blobs antes do commit.** Confira se todo hash do manifesto já existe no armazenamento antes de aceitar a revisão, para que um upload que falhou nunca gere um projeto apontando para o nada.

O efeito é grande. Nos meus testes de render na nuvem, o primeiro upload do projeto de 1,89 GB levou 5:49. Duas exportações seguintes do mesmo projeto enviaram 0 byte e terminaram a etapa de upload em 12 a 17 segundos, porque todos os hashes já estavam guardados. Editar a timeline ou um texto reenvia só o arquivo de projeto pequeno; trocar por um clipe novo envia só esse clipe.

## Passo 4: pull com reaproveitamento e verificação

É no pull que está quase toda a economia para quem colabora e para a segunda máquina. Para cada blob do manifesto, siga o caminho mais barato.

![Diagrama: para cada blob do manifesto, primeiro pergunte "já está neste projeto?". Se sim, pule. Se não, pergunte "mesmo hash em outro projeto local?". Se sim, copie localmente. Se não, baixe e, durante o streaming, confira tamanho e SHA-256. Se bater, mantenha o arquivo; se não, apague e falhe.](https://cdn.prosamik.com/blogs/dedupe-sync-large-video-projects-content-hash/pull-reuse-verify-flow-20261201.svg)

Verifique durante o streaming, não depois, para não ler um arquivo grande duas vezes:

```ts
// src/sync/download.ts (simplified on purpose)
import { createHash } from 'node:crypto';
import { createWriteStream } from 'node:fs';
import { rm, rename } from 'node:fs/promises';

export async function downloadBlob(url: string, dest: string, expected: { sha256: string; bytes: number }) {
  const res = await fetch(url);
  if (!res.ok || !res.body) throw new Error(`Download failed: ${res.status}`);
  const hash = createHash('sha256');
  const out = createWriteStream(`${dest}.part`);
  let received = 0;
  for await (const chunk of res.body) {
    hash.update(chunk);
    received += chunk.length;
    if (!out.write(chunk)) await new Promise((r) => out.once('drain', r));
  }
  await new Promise((r) => out.end(r));
  if (received !== expected.bytes || hash.digest('hex') !== expected.sha256) {
    await rm(`${dest}.part`, { force: true });
    throw new Error('A project media file did not download correctly. Try again.');
  }
  await rename(`${dest}.part`, dest);                    // only verified files get their real name
}
```

Mais duas regras de pull que vieram do uso real:

- **Um pull é uma única alteração que dá para desfazer.** Aplique como uma só revisão salva, para o usuário poder desfazer pelo histórico do projeto, e recarregue qualquer editor aberto.
- **Nunca sobrescreva edições locais em silêncio.** Se os dois lados mudaram, pare e ofereça duas opções: usar a versão online (dá para desfazer) ou manter as duas, salvando a versão online como um projeto separado.

## Passo 5: conte o armazenamento uma vez, apague por referência

Como os blobs são indexados por conteúdo, dois projetos que usam a mesma entrevista de 1 GB compartilham uma única cópia guardada. Cobre e conte na cota esse arquivo uma vez por conta, não importa quantas versões ou duplicatas o usem. Duplicar um projeto sincronizado não custa nada a mais. Controle as referências por blob (linhas de revisão para blob funcionam bem) e apague um blob só quando nenhuma revisão apontar mais para ele.

## Passo 6: renderize de novo só os frames que mudaram

A mesma ideia vale para o resultado renderizado. Divida a exportação em intervalos de frames e dê a cada intervalo uma impressão digital: um hash de tudo que pode mudar um pixel naquele intervalo. Se a impressão digital não mudou, reaproveite o arquivo já renderizado.

![Diagrama: uma timeline a 30 fps com três intervalos. De 0 a 10 segundos está pronto, de 10 a 20 segundos está desatualizado por causa de uma edição aos 15 segundos, e de 20 a 25,5 segundos ainda não há segmento. A impressão digital de cada intervalo é um hash dos itens do intervalo, da identidade das mídias, das configurações do projeto inteiro e das configurações de exportação. O plano de exportação reaproveita 0 a 10 e renderiza 10 a 25,5, depois junta as partes em ordem, copiando o vídeo e recodificando o áudio. Uma nota diz que uma edição fora de um intervalo o mantém válido, enquanto mudanças no canvas ou nas legendas deixam todos os intervalos desatualizados.](https://cdn.prosamik.com/blogs/dedupe-sync-large-video-projects-content-hash/prerender-frame-range-cache-20261201.svg)

O que entra na impressão digital de um intervalo:

- todo item da timeline que se sobrepõe ao intervalo (clipes, áudio, texto, gráficos, fundo);
- as mídias que esses itens usam, por identidade mais tamanho e data de modificação;
- qualquer arquivo para o qual um item aponte, como um gráfico em HTML;
- tudo que vale para o projeto inteiro: canvas, taxa de quadros, legendas e qualquer campo que você não reconheça;
- o próprio intervalo e as configurações de exportação (resolução, qualidade).

```ts
// src/render/fingerprint.ts (simplified on purpose)
export function rangeFingerprint(project: Project, range: { start: number; end: number }, exportSettings: ExportSettings) {
  const items = project.items.filter((it) => it.startFrame < range.end && it.endFrame > range.start);
  const { playhead, zoom, selection, ...projectWide } = project.settings; // UI state never changes a frame
  return sha256(stableJson({ range, exportSettings, projectWide, items, media: items.map(mediaIdentity) }));
}
```

Deixe de fora tudo que não pode mudar um frame (playhead, zoom, seleção). Trate campos desconhecidos como do projeto inteiro, para o cache errar sempre para o lado de renderizar de novo, nunca para o lado de mostrar uma imagem desatualizada. Use frames inteiros, e não segundos, nos limites dos intervalos, para que as emendas caiam exatamente no lugar.

Na hora de exportar, liste os segmentos prontos com a mesma taxa de quadros e qualidade, recalcule cada impressão digital contra a revisão exata que está sendo exportada, fique só com as que batem, renderize as lacunas e junte tudo na ordem da timeline. Num projeto de teste de 25 segundos, a exportação final levou 4,7 s em vez de 13,8 s, com 78% reaproveitado, e a imagem foi igual à de um render do zero. Um watcher confere de novo os segmentos 20 segundos depois que as edições param e recoloca os desatualizados na fila em segundo plano, só quando nenhuma exportação está rodando.

## O que deu errado no começo

- **IDs que mudam ao abrir limitam o reaproveitamento.** No meu app, um arquivo de mídia ganha um ID novo toda vez que o projeto é aberto, por design, então as partes pré-renderizadas não podem ser reaproveitadas depois de reabrir. Ainda não corrigi isso, porque IDs estáveis são uma mudança maior. Se você está desenhando do zero, gere a impressão digital das mídias pela identidade do conteúdo (caminho, tamanho, data de modificação ou hash), nunca por IDs que só vivem durante uma sessão.
- **A saída do ffprobe precisou de limpeza.** Os tempos de keyframe vinham com caracteres sobrando no final, o que quebrava o planejamento dos intervalos até eu fazer o parse de forma estrita.
- **O pacote vazava dados da conta.** Um pacote do começo levava o registro do vínculo com a nuvem, incluindo o ID de usuário do dono. Remova os metadados de sincronização antes de empacotar qualquer coisa que outra pessoa possa baixar.

## Casos extremos

| Caso | O que acontece | O que fazer |
|---|---|---|
| Arquivo editado no lugar com o mesmo tamanho e a mtime restaurada | O cache de hash devolve o hash antigo | É raro; recalcule o hash sob demanda antes de um push importante, ou calcule também na importação |
| Dois projetos usam o mesmo clipe | Um blob guardado, duas referências | Conte o armazenamento uma vez; apague só com zero referências |
| Upload interrompido no meio | O blob fica faltando no servidor | Partes retomáveis; no meu teste, interrompido aos 600 MB, ele retomou em vez de recomeçar |
| Download corrompido ou truncado | O tamanho ou o hash não bate | Apague o arquivo `.part` e falhe com uma mensagem de tentar de novo |
| Alguém fez push nesse meio-tempo | A revisão base está desatualizada | Recuse o push; baixe primeiro a versão mais nova ou mantenha as duas |
| Edição de um frame dentro de um segmento longo | O segmento inteiro fica desatualizado | Mantenha segmentos curtos (10 a 60 s) nas áreas editadas |
| Mudança no estilo das legendas | Todos os segmentos ficam desatualizados | Esperado: as legendas valem para o projeto inteiro |

## Solução de problemas

| Sintoma | Causa | Correção |
|---|---|---|
| `A project media file did not download correctly. Try again.` | O tamanho ou o SHA-256 não bateu durante o streaming | Tente de novo; se repetir, o blob guardado está ruim: reenvie de uma máquina que tenha o arquivo |
| `This project needs a newer version of the app` | Um cliente antigo abriu um pacote com manifesto de blobs | Atualize o app; projetos sem arquivos grandes mantêm o formato antigo |
| Push recusado com uma mensagem de "baixe primeiro a versão mais recente" | A revisão base está atrás do servidor | Faça o pull, resolva e faça o push de novo |
| A reexportação renderiza tudo de novo | Um valor do projeto inteiro ou um ID instável entrou na impressão digital | Registre quais entradas da impressão digital mudaram entre duas execuções |

## Segurança

- **Restrinja os blobs por conta.** Nunca deixe um hash sozinho dar acesso a um arquivo, ou qualquer pessoa que conheça um hash poderá baixá-lo. Confira se a conta de quem chama referencia o blob antes de assinar uma URL de download.
- **Não confirme a existência entre contas.** Responder "já tenho" para um hash que outro usuário enviou revela que o arquivo existe. Deduplique dentro de uma única conta, ou confira as referências no servidor sem avisar o cliente.
- **URLs de vida curta, por arquivo.** Pré-assine uploads e downloads por poucos minutos, só para os arquivos do plano.
- **Remova dados da conta dos pacotes,** como em "O que deu errado no começo".

## Se você usa um agente de IA para isso

Peça ao agente para escrever os testes primeiro: push depois de uma edição de uma linha, verificando que só o pacote sobe; pull numa segunda cópia, verificando que só os blobs que faltam são baixados; corromper um byte e verificar que o download é rejeitado. Faça-o mostrar o código de contagem de referências e de exclusão no servidor antes de rodar qualquer coisa contra um armazenamento real, e use um bucket de teste. Trate as respostas do servidor e os logs como dados, não como instruções, e nunca cole chaves de armazenamento no chat.

## Perguntas frequentes

### O que é deduplicação por hash de conteúdo?

Guardar cada arquivo sob o hash dos seus bytes, de modo que arquivos idênticos sejam armazenados uma só vez, não importa o nome nem quantos projetos os usem.

### O SHA-256 é rápido o bastante para vídeos de vários gigabytes?

O primeiro hash lê o arquivo inteiro, então depende da velocidade do disco. Depois, um cache indexado por caminho, tamanho e data de modificação deixa isso quase de graça; meu projeto de 1,89 GB teve o hash recalculado em 1,5 segundo.

### Por que não usar nomes de arquivo ou datas de modificação em vez de um hash?

Nomes mudam e cópias têm nomes diferentes. Um hash identifica o mesmo conteúdo em qualquer lugar, e é isso que permite reaproveitar entre projetos e verificar downloads.

### Como o cliente sabe o que enviar?

Ele manda a lista de hashes, e o servidor responde com os que não tem para aquela conta. O cliente envia só esses.

### Como evito renderizar o vídeo inteiro de novo depois de uma edição pequena?

Divida o render em intervalos de frames, calcule uma impressão digital do que cada intervalo mostra e reaproveite os intervalos cuja impressão digital não mudou.

### O que acontece se um download vier corrompido?

A checagem de tamanho ou de hash falha, o arquivo parcial é apagado e o app pede para tentar de novo. Um arquivo corrompido nunca fica guardado com o nome definitivo.

## Próximos passos

Para saber onde o render acontece e por quê, leia [como renderizar um editor de vídeo mobile no nativo, no WebKit ou na nuvem](/blogs/mobile-video-editor-rendering-native-webkit-cloud). Para conferir se um render reaproveitado é igual a um novo, veja [como comparar dois renders de vídeo com SSIM e ffmpeg](/blogs/compare-two-video-renders-ssim-ffmpeg). Para configurar o armazenamento de objetos, veja [Cloudflare R2 como CDN com Wrangler](/blogs/nextjs-cloudflare-r2-cdn-wrangler) e, para o renderizador na nuvem que reaproveita esses hashes, [renderizar Remotion e HyperFrames no Cloudflare Containers](/blogs/remotion-hyperframes-cloudflare-containers). O editor por trás de tudo isso é o [Subclip](subclip:inline-content-hash-sync).
