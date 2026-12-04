---
title: Como fazer renders de vídeo em paralelo se autocurarem (deadlines, checksums, retries)
seoTitle: Renders de vídeo em chunks que se autocuram
description: Quatro falhas reais em renders de vídeo por chunks na nuvem e as correções: deadline por chunk, watchdog, SHA-256, retries em instância nova e PostHog.
category: Observabilidade
publishedAt: 2026-12-01T06:32:15+05:30
updatedAt: 2026-12-01T06:32:15+05:30
order: 132
readTime: 16 min
primaryKeyword: renderização de vídeo paralela com autocura
keywords: [renderização de vídeo com autocura, retries em renderização paralela por chunks, deadline e watchdog de render, checksum sha-256 na transferência de chunks, falhas de renderização distribuída, reinício do cloudflare containers, remotion render travado, posthog error tracking render, hedged requests stragglers]
related: [remotion-hyperframes-cloudflare-containers, cloudflare-containers-vs-aws-lambda-video-rendering, posthog-error-tracking-coolify-vercel, compare-two-video-renders-ssim-ffmpeg]
subclipBlurb: O Subclip é um editor de vídeo para desktop que renderiza projetos longos na nuvem, e estas regras de autocura impedem que a falha de um chunk vire uma exportação com erro.
rankizzBlurb: O Rankizz acompanha se textos técnicos como este ranqueiam no Google e são citados pela busca com IA, com app web, API REST e servidor MCP.
---

Um render de vídeo em paralelo divide o vídeo em chunks, renderiza tudo em várias máquinas ao mesmo tempo e junta no final. Com chunks suficientes, algo falha em todo job grande: uma instância reinicia, um render congela, um arquivo chega danificado ou o job inteiro fica esperando por nada. Um render que se autocura trata cada um desses casos como algo normal. Ele dá um deadline para cada chunk, mata renders que pararam de gerar frames, confere cada arquivo com um SHA-256, tenta de novo em uma instância nova e registra cada falha como um único evento estruturado.

Isto é para quem roda renders por chunks (Remotion, HyperFrames, ffmpeg, Blender) em containers ou funções serverless. Foi escrito a partir de um projeto real. Esbarrei nas quatro falhas abaixo enquanto montava o renderizador na nuvem do meu editor de vídeo para desktop, o Subclip, no Cloudflare Containers, e as correções genéricas estão no repositório público [render-remotion-hyperframes-cloudflare](https://github.com/proSamik/render-remotion-hyperframes-cloudflare). A arquitetura em si está em [Como renderizar Remotion e HyperFrames no Cloudflare Containers](/blogs/remotion-hyperframes-cloudflare-containers).

Duas das quatro causas ainda não têm explicação completa, e eu aviso onde isso vale. As correções não dependem de saber a causa.

![Diagrama: a máquina de estados de um chunk. Um chunk começa na fila, vai para renderizando em uma instância quando há uma livre, para enviado e conferindo SHA-256 depois do último frame, e para pronto e verificado quando o hash bate. Em renderizando, um deadline, falta de progresso ou instância perdida mandam o chunk de volta para a fila em uma instância nova, em vermelho. Em enviado, três hashes que não batem também o devolvem à fila. De volta à fila, ele retorna para na fila na próxima rodada, ou para job com falha quando os retries acabam. Uma nota diz que um chunk lento, mas vivo, ganha uma execução de reforço em outra instância e vale o primeiro resultado.](https://cdn.prosamik.com/blogs/self-healing-parallel-video-chunk-rendering/chunk-state-machine-20261201.svg)

## Resposta rápida

1. **Dê a cada chunk um deadline e um limite sem progresso.** No meu design: deadline `max(300 s, frames / 1.5 fps)`, e nenhum frame novo por `max(150 s, deadline / 2)`. Passou de qualquer um dos dois, destrua a instância e recoloque o chunk na fila.
2. **Rode um watchdog dentro do container** que mata o processo de render se nenhum frame terminar por um tempo definido. Não confie no timeout do próprio renderizador.
3. **Confira um SHA-256 em cada etapa.** Se não bater, baixe de novo (até 3 vezes) e depois renderize o chunk outra vez. Passe os chunks por armazenamento de objetos, não de container para container.
4. **Tente de novo em uma instância nova e conte as falhas por responsável.** Um reinício de instância não gasta os retries do chunk; um chunk que fica dando erro, sim.
5. **Nunca faça deploy com um job rodando, e registre cada falha** como um único evento estruturado com id do job, chunk, tentativa, instância e fase.

```ts
// coordinator/limits.ts (simplified on purpose)
const deadlineSeconds = Math.max(300, chunk.frames / 1.5);
const noProgressSeconds = Math.max(150, deadlineSeconds / 2);
```

## Onde eu rodei isso

| Item | Valor |
| --- | --- |
| Plataforma | Cloudflare Containers (`standard-4`), Workers, Durable Objects, R2 |
| Renderizadores | Renderização server-side do Remotion e HyperFrames, Chromium e ffmpeg em uma imagem Linux |
| Coordenador | Um Durable Object por job, consultando cada instância a cada 1,5 s |
| Jobs de teste | Cerca de 93 jobs na primeira rodada, depois projetos de uma hora e de 1:44:00 em 24 a 292 instâncias |
| Rastreamento de erros | PostHog |
| Data | Novembro de 2026 |

## O que deu errado primeiro

Essas quatro aconteceram no Cloudflare Containers de verdade, nesta ordem, antes de a maioria das correções existir.

| Falha | Com que frequência | Causa | Correção |
| --- | --- | --- | --- |
| Instância reiniciou no meio do chunk | 3 jobs na primeira rodada; depois 44 de 952 execuções de chunk em um job | Confirmada na primeira rodada: meus próprios deploys reiniciavam instâncias em execução. As outras: desconhecida | Retry em instância nova, sem contar contra o chunk; sem deploy no meio do job |
| Render travou e nunca voltou | 1 grupo de chunks em um job de uma hora | Não totalmente conhecida. O timeout do próprio renderizador nunca disparou | Deadline por chunk, limite sem progresso, watchdog dentro do container |
| Arquivo de chunk corrompido em trânsito | 7 a 19 de 144 arquivos de chunk por exportação | Arquivos passavam de container para container pelo Worker. Por quê: desconhecido | SHA-256 em cada etapa, retry, repasse pelo R2 |
| Job parado sem nada rodando | A maioria dos grupos de chunks em uma execução com 24 instâncias | O cliente leu "ainda não há instância disponível" como falha | Tratar esse `503` como "não está pronto" e manter os chunks na fila |

### 1. Meu próprio deploy reiniciou instâncias no meio do chunk

Na primeira rodada de jobs de teste, três jobs perderam chunks no meio da renderização. O servidor de tarefas da instância voltava, mas já não conhecia a tarefa, e os arquivos tinham sumido. A causa era eu: estava fazendo deploy de correções enquanto os jobs rodavam, e com a política de scheduling `default`, a mais antiga, um deploy percorre as instâncias em execução (`SIGTERM` e, depois de 15 minutos, `SIGKILL`). Em um job posterior, 44 de 952 execuções de chunk foram perdidas por reinícios, a maioria logo após um deploy.

Nem todo reinício foi culpa minha. Em um job de uma hora, um grupo de chunks se perdeu por um reinício aos 8 minutos e 19 segundos, sem nenhum deploy em andamento. A documentação da Cloudflare diz que os hosts são reiniciados "on an irregular cadence". Não consegui distinguir um reinício da plataforma de um crash, porque a instância morta levou os logs junto.

### 2. Um render travou e o timeout nunca disparou

Um vídeo de uma hora (108.000 frames) foi dividido em 48 grupos de 2.250 frames em até 24 instâncias. Aos 21:20 do envio, 47 dos 48 grupos estavam prontos. Aí o progresso ficou em 98 % por quatro minutos. Uma instância renderizava o trecho de 45:00 a 46:15 do vídeo e nunca voltava. O timeout de 180 segundos do Remotion não disparou, o que aponta para o navegador ou a decodificação de vídeo congelando, não para um frame lento. Meu cliente de teste não tinha deadline por grupo, então só ficou esperando.

Parei essa instância na mão aos 25 minutos. O trecho então rodou de novo em uma instância nova e levou mais uns 18 minutos. O job inteiro terminou em 44:12, e mais da metade disso foi um grupo só.

Quando renderizei pedaços curtos desse trecho em instâncias novas, eles terminaram, a 0,3 a 0,7 fps contra uns 10 fps do resto do projeto, em todas as instâncias que testei. Então parte da história é uma seção patologicamente lenta no projeto, e parte é um render que realmente nunca voltou. Não sei qual camada causou a seção lenta. A correção cobre as duas coisas.

### 3. Chunks chegavam danificados sem erro nenhum

Quando os chunks viajavam de um container para o container de junção passando pelo Worker, alguns chegavam com o tamanho certo e os bytes errados. Sem erro em nenhum dos lados. Eram 7 a 19 de 144 arquivos de chunk por exportação, e 1 de 12 em um teste isolado, enquanto os downloads dos mesmos arquivos para o meu Mac saíam limpos 12 de 12. No job de uma hora, a verificação detectou e repetiu 31 transferências danificadas. Em um job posterior, mais largo, 89 de 1.800 transferências. Antes de a verificação existir, duas saídas simplesmente saíram erradas.

Não sei por que esse caminho corrompe dados. Parece um defeito de streaming nesse salto. Pelo R2, não vi nenhuma divergência em 1.200 mais 3.600 uploads de chunks e outros tantos downloads.

### 4. O job parou sem nada rodando

Em uma execução com 24 instâncias, a maioria dos grupos de chunks falhou logo de cara. Nada estava quebrado. A Cloudflare demorava para fornecer instâncias (até 3 minutos) e respondia com um `503` "There is no Container instance available at this time." Meu cliente de teste leu isso como erro. Mais tarde, enquanto 152 instâncias estavam sendo provisionadas, vi esse mesmo `503` 121 vezes.

Uma parada parecida: jobs iniciados no primeiro minuto depois de um deploy ficavam travados enquanto a imagem nova ainda estava sendo distribuída. Por fora, os dois casos são iguais: um job parado em uma porcentagem sem nenhuma instância trabalhando.

## Passo 1: modele cada chunk como uma máquina de estados

Cada correção abaixo é uma transição em uma pequena máquina de estados por chunk. Deixe-a explícita, salve depois de cada rodada e faça dela o único lugar que decide o que acontece em seguida.

| Estado | Vai para | Quando |
| --- | --- | --- |
| `queued` | `rendering` | Uma instância tem uma vaga livre |
| `rendering` | `uploaded` | O último frame foi escrito e a tarefa informa tamanho e hash |
| `rendering` | `queued` | Passou o deadline, sem progresso ou a instância foi perdida |
| `uploaded` | `done` | O SHA-256 do arquivo armazenado bate |
| `uploaded` | `queued` | Três divergências seguidas |
| `queued` | job `failed` | Os retries por culpa do próprio chunk acabaram |

Duas regras deixam os retries seguros:

- **Cada execução escreve os próprios arquivos.** A execução 2 do chunk 3 escreve `chunk-0003-r2.ts`, nunca `chunk-0003.ts`. Uma execução atrasada só consegue escrever os próprios arquivos, e a junção recebe exatamente qual execução venceu, com tamanho e hash.
- **O coordenador não guarda nada em memória entre as rodadas.** O job é salvo depois de cada rodada (no storage do Durable Object, na Cloudflare). Se o próprio coordenador reiniciar, o próximo alarme consulta tudo de novo, e uma tarefa que a instância dela não conhece mais é só a falha 1.

## Passo 2: dê a cada chunk um deadline e um limite sem progresso

O deadline pega o chunk que demora demais. O limite sem progresso pega o que parou. Você precisa dos dois: um render congelado no frame 12 não deveria esperar um deadline de 300 segundos para ser notado.

```ts
// coordinator/check-chunk.ts (simplified on purpose)
function checkRunning(run: Run, now: number): "ok" | "deadline" | "hung" {
  const deadline = Math.max(300, run.frames / 1.5) * 1000;
  const noProgress = Math.max(150_000, deadline / 2);
  if (now - run.startedAt > deadline) return "deadline";
  if (now - run.lastFrameAt > noProgress) return "hung";
  return "ok";
}
// on "deadline" or "hung": destroy the instance, start a fresh one, re-queue the chunk, emit one event
```

Destrua a instância, não só cancele a tarefa. Um navegador congelado pode segurar a CPU da instância, e você não quer que o próximo chunk caia nela.

Chunks menores reduzem o custo de uma falha. Minha primeira execução de uma hora usava grupos de 75 segundos, então um grupo travado custava 18 minutos para refazer. A seguinte usou 900 chunks de 4 segundos em 151 instâncias, deu uma instância para cada chunk do trecho lento e renderizou os 108.000 frames em uns três minutos, com 52 retries de chunk no caminho em que ninguém precisou mexer.

## Passo 3: coloque um watchdog dentro do container

O coordenador só enxerga o que o servidor de tarefas informa. Se o processo do servidor de tarefas travar, ele pode continuar respondendo às consultas enquanto o render por baixo está morto. Então coloque uma segunda verificação, local, ao lado do render.

```ts
// container/watchdog.ts (simplified on purpose)
export function watch(child: ChildProcess, getLastFrameAt: () => number, limitMs: number) {
  const timer = setInterval(() => {
    if (Date.now() - getLastFrameAt() > limitMs) {
      child.kill("SIGKILL");                               // the browser and ffmpeg go with it
      report({ kind: "chunk_hung", lastFrameAt: getLastFrameAt() });
    }
  }, 5_000);
  child.on("exit", () => clearInterval(timer));
}
```

Deixe o limite dentro do container um pouco menor que o limite sem progresso do coordenador, para que o kill local costume ganhar e informe um motivo claro. Inicie a imagem com `dumb-init` para que um `SIGTERM` da plataforma chegue ao Node e os processos de navegador encerrados sejam recolhidos em vez de se acumular.

Tire as evidências de lá antes de a instância morrer. Envie as últimas linhas do log de render junto com o evento de falha. Duas das minhas quatro causas continuam desconhecidas porque os logs da instância morta foram embora com ela.

## Passo 4: confira um SHA-256 em cada etapa

Uma transferência que devolve 200 com o tamanho certo ainda pode estar errada. Calcule o hash do arquivo onde ele é criado e compare onde ele pousa.

| Etapa | Verificação |
| --- | --- |
| Do processo de render ao próprio disco | O servidor de tarefas calcula SHA-256 e MD5 quando a tarefa termina |
| De instância para instância | O receptor responde com o tamanho e o SHA-256 do que guardou; escreve primeiro com um nome temporário e só depois renomeia |
| Da instância ao R2 pelo Worker | O SHA-256 viaja em um header e o R2 confere o corpo contra ele |
| Da instância ao R2 por URL pré-assinada | O ETag precisa ser igual ao MD5 do arquivo |
| Do R2 à instância de junção | Tamanho e SHA-256 comparados **antes** de o arquivo receber o nome final |
| Da saída ao cliente | O cliente compara com o hash informado no progresso do job |

```ts
// container/fetch-verified.ts (simplified on purpose)
async function fetchVerified(url: string, expected: { size: number; sha256: string }, dest: string) {
  for (let attempt = 1; attempt <= 4; attempt++) {
    const tmp = `${dest}.part`;
    const actual = await downloadAndHash(url, tmp);          // streams to disk and hashes in one pass
    if (actual.size === expected.size && actual.sha256 === expected.sha256) {
      await rename(tmp, dest);
      return;
    }
    await unlink(tmp);
  }
  throw new RenderError("checksum_mismatch");                 // coordinator re-renders this chunk
}
```

Você deve ver eventos `checksum_mismatch` nos seus logs e, mesmo assim, uma saída correta. Se vir muitos, mude o repasse para o armazenamento de objetos. Foi isso que acabou com a corrupção para mim.

Testei o caminho inteiro de propósito: sobrescrever um objeto de chunk no R2 com bytes aleatórios do mesmo tamanho entre o upload e a junção. A junção recusou depois de 3 downloads, o chunk foi renderizado de novo, a junção rodou outra vez e o stream de vídeo da saída ficou idêntico, byte a byte, ao de uma execução sem corrupção.

## Passo 5: tente de novo em uma instância nova e conte por culpa

Nem toda falha é culpa do chunk, então não conte todas do mesmo jeito.

| Contador | O que conta | Limite |
| --- | --- | --- |
| Tentativas do chunk | Falhas por culpa do próprio chunk: erro de render, deadline, sem progresso, resultado errado, 3 transferências danificadas | Mais 2 execuções, depois o job falha |
| Chunks perdidos | Execuções perdidas junto com a instância (um reinício) | 3 x (retries + 1), depois o job falha |
| Tentativas de junção | Junções que falharam ou estouraram o tempo | 3 |
| Juntadores perdidos | A instância de junção parou de responder | 6 |
| Instâncias | Toda instância que o job já iniciou | 3 x instâncias + 2 durante a renderização |

Uma composição que dá erro no frame 512 vai dar erro ali três vezes. Tentar de novo para sempre só queima dinheiro. Uma instância que a plataforma reinicia debaixo de um chunk não diz nada sobre o chunk, então ela ganha um orçamento bem maior.

Tente sempre em outra instância. Meu grupo travado terminou em uma nova, e todo chunk perdido que vi se recuperou em uma nova.

### Hedging: só para chunks comprovadamente lentos

Os hosts não são iguais. O mesmo chunk levou de 93 a 191 s em oito instâncias de uma mesma execução. Iniciar uma segunda cópia de um chunk lento e ficar com a primeira que terminar ("hedging") encurta essa cauda. Também é o jeito mais fácil de desperdiçar dinheiro.

Minha primeira versão duplicava uma vez cada chunk em execução quando a maioria já estava pronta. Em dois jobs de uma hora, ela iniciou 57 e 159 segundas execuções, e **1 e 0 delas terminaram primeiro**. Quase tudo foi CPU à toa.

A regra de agora:

- Faça hedging só de uma execução cujos frames por segundo estejam abaixo da metade da mediana dos chunks terminados, ou que não tenha primeiro frame depois de três vezes o tempo mediano até o primeiro frame.
- Não antes de um período de carência, e só quando nada estiver na fila e outra instância tiver uma vaga livre.
- Uma vez por chunk, em no máximo 5 % dos chunks, e só depois que 3 chunks terminarem.

No projeto de 1:44:00 com essa regra, três chunks lentos ganharam uma cópia de reserva, e a cópia terminou primeiro duas vezes. Informe `hedges: { started, won }` no progresso para ver se o hedging compensa.

## Passo 6: trate "ainda sem instância" como espera, não como falha

O job parado veio de tratar o "não está pronto" de uma plataforma como erro. Na Cloudflare, um `503` com "There is no Container instance available at this time." significa que é para esperar.

```ts
// coordinator/assign.ts (simplified on purpose)
const res = await instance.fetch(taskRequest);
if (res.status === 503) {
  chunk.state = "queued";        // offered again next round; no attempt counted, no spare instance started
  return;
}
```

Defina no lugar um único limite honesto no nível do job: se nenhuma instância respondeu em 15 minutos, falhe o job com um evento claro. Entregue os chunks para a instância que responder primeiro, para que uma instância lenta para iniciar nunca segure o job. Depois de um deploy, espere alguns minutos para a imagem se espalhar antes de iniciar jobs.

## Passo 7: nunca faça deploy no meio de um job

A correção mais barata de todas. Meus próprios deploys foram a única causa confirmada de reinícios.

- Com a política de scheduling `durable_object` da Cloudflare, a documentação diz "Deploying an updated image map does not restart running Containers". Use-a. Com a política `default`, mais antiga, um deploy percorre as instâncias em execução.
- Mesmo assim, agora espero os jobs em andamento terminarem antes de subir uma imagem nova. Durante os testes longos por faixas, segurei três correções até as execuções acabarem, porque subir antes teria reiniciado as instâncias que essas execuções estavam usando.
- Torne isso mecânico: faça o seu script de deploy perguntar ao serviço pelos jobs ativos e recusar enquanto houver algum, a menos que você passe um override explícito.

```bash
# scripts/deploy.sh (simplified on purpose)
active=$(curl -s -H "Authorization: Bearer $MY_ADMIN_TOKEN" https://render.example.com/admin/active-jobs | jq '.count')
if [ "$active" != "0" ]; then echo "refusing to deploy: $active jobs running"; exit 1; fi
npx wrangler deploy
```

Reinícios ainda vão acontecer no calendário da plataforma. Os passos 2 a 5 cuidam deles. Este passo só evita que você mesmo os provoque.

## Passo 8: registre cada falha no PostHog como um evento estruturado

Depois da primeira rodada de testes, duas causas não puderam ser diagnosticadas porque nada fora da instância as tinha registrado. Por isso, a regra para o caminho de render em produção agora é: toda falha vira um evento no PostHog error tracking. Isso cobre o Worker de render, os processos de render nos containers e as rotas do backend que iniciam e finalizam os jobs de render.

![Diagrama: o Durable Object coordenador consulta cada instância a cada 1,5 segundo e se divide em quatro verificações. Instância em silêncio ou reiniciada: recolocar na fila, sem contar. Deadline estourado ou sem frame novo: matar a instância e recolocar na fila. SHA-256 que não bate: baixar de novo e depois renderizar outra vez. Sem progresso em lugar nenhum: job parado, alerta. Cada uma das quatro verificações envia um evento estruturado por falha para o PostHog.](https://cdn.prosamik.com/blogs/self-healing-parallel-video-chunk-rendering/self-heal-loop-20261201.svg)

Cada evento tem um `kind` fixo, então você agrupa por tipo e não pelo texto da mensagem:

| `kind` | Nível | Significado |
| --- | --- | --- |
| `hedge_started`, `hedge_won`, `job_cancelled` | info | Trabalho normal |
| `instance_start_failed`, `instance_unresponsive`, `instance_restarted`, `chunk_failed`, `chunk_deadline`, `chunk_hung`, `transfer_error` | warning | Recuperado, vale contar |
| `checksum_mismatch`, `stitch_error`, `job_failed` | error | Um arquivo ou o job esteve em risco |

```ts
// worker/report.ts (simplified on purpose)
await posthog.capture({
  distinctId: job.accountId,                    // an id, never an email
  event: "$exception",
  properties: {
    $exception_fingerprint: `${e.kind}:${job.phase}`,
    kind: e.kind, level: e.level, message: e.message,
    job_id: job.id, chunk: e.chunk, attempt: e.attempt, instance: e.instance, phase: job.phase,
    log_tail: e.logTail,                        // last render log lines, sent before the instance is gone
  },
});
```

O que nunca entra em um evento: e-mails, nomes de arquivo, conteúdo das mídias, props de entrada, nem a query string de uma URL pré-assinada (uma URL pré-assinada é uma credencial, então corte-a antes de montar uma mensagem de erro). Para o lado do PostHog na configuração, veja [Como usar o PostHog para rastrear erros](/blogs/posthog-error-tracking-coolify-vercel).

Conte os eventos `warning` por job. Um job que termina bem com 89 transferências recuperadas está dizendo para você mudar um caminho, mesmo que o usuário nunca tenha visto problema.

## Simulações de falha para fazer antes de confiar

Cada uma rodou no Cloudflare `standard-4` contra um trecho de 4 minutos em 1080p de um projeto misto. As sete passaram. Faça as mesmas na sua configuração; cada uma deve terminar no estado indicado, com um evento por falha.

| Simulação | Como | O que deve acontecer |
| --- | --- | --- |
| Instância morta no meio do render | Destrua duas instâncias enquanto os chunks delas renderizam | Os chunks rodam em outro lugar, sem contar como tentativas; o job termina |
| Chunk corrompido | Sobrescreva um chunk no armazenamento com bytes aleatórios do mesmo tamanho | A junção recusa, o chunk renderiza de novo, a saída fica correta |
| Cancelar no meio do render | Cancele enquanto os chunks rodam | Todas as tarefas param; nenhuma instância inicia para o job depois |
| Upload interrompido | Mate o cliente durante um upload multipart, três vezes | A execução seguinte envia só as partes que faltam |
| Expiração de token | Use um token de 25 segundos em um job de 3 minutos | O token antigo recebe `401 token_expired`, um novo continua |
| Isolamento | Use o token do usuário B no job do usuário A | `403` para status, eventos, download e cancelamento |
| Webhook fora do ar | Faça o receptor responder 500 | O job termina mesmo assim; o webhook é tentado 3 vezes, depois um evento `webhook_failed` |

As simulações acharam quatro bugs na minha implementação: uma instância foi iniciada para um job depois de o job ter terminado, um stream de progresso sobreviveu ao token, um id de upload desconhecido devolvia erro de servidor em vez de 404, e um trecho pesado foi lido como "tudo pesado" e iniciou 40 instâncias para um plano de 16.

Para conferir o arquivo final contra um render de referência, frame a frame, veja [Como comparar dois renders de vídeo com SSIM no ffmpeg](/blogs/compare-two-video-renders-ssim-ffmpeg).

## Casos de borda

| Caso | O que acontece | O que fazer |
| --- | --- | --- |
| Uma seção do projeto é de 10 a 20 vezes mais lenta que o resto | O chunk dela estoura o deadline sempre | Planeje chunks menores ali, ou uma instância para cada um; aumente o deadline desse trecho |
| O chunk dá erro no mesmo frame em toda execução | Os retries falham do mesmo jeito | Falhe o job depois de 2 retries, com o número do frame no evento |
| O coordenador reinicia no meio do job | O estado recarrega do armazenamento | Salve o job depois de cada rodada; trate tarefas desconhecidas como perdidas |
| Job com milhares de chunks | Um único valor armazenado cresce rumo ao limite de 2 MB do Durable Object | Guarde os chunks em páginas e escreva só as páginas que mudaram |
| Um hedge termina depois do vencedor | Poderia sobrescrever o arquivo do vencedor | Nomes de arquivo por execução; leia só os arquivos da execução vencedora |
| Tarefas que dividem uma instância informam CPU | Cada uma inclui a CPU da outra, então as somas contam em dobro | Cobre pelo contador de CPU próprio de cada instância |

## Solução de problemas

| Sintoma | Causa | Correção |
| --- | --- | --- |
| O progresso fica parado em uma porcentagem e depois salta | Chunks renderizando de novo depois de um reinício; o progresso não pode voltar | Procure eventos `instance_restarted` |
| `503` "There is no Container instance available at this time." | Ainda não há instância pronta | Mantenha o chunk na fila; não conte |
| `checksum_mismatch` em muitos chunks | Transferências danificadas em um caminho de container para container | Repasse os chunks pelo R2 |
| `500 Error proxying request to container` na requisição do plano | Erro da plataforma ao iniciar | Tente de novo nas respostas 5xx (um 500 simples até 5 vezes); falhe só em 4xx |
| Job preso em `planning` logo depois de um deploy | A imagem nova ainda está sendo distribuída | Espere alguns minutos; não faça deploy no meio de um job |
| Hedges são iniciados mas quase nunca vencem | Hedging ansioso demais | Faça hedging só de execuções comprovadamente lentas, com teto de 5 % |

## Segurança

- Os eventos levam só ids, índices de chunk e texto de erro. Sem e-mails, nomes de mídia, props nem query strings de URLs pré-assinadas.
- Os containers não recebem credenciais da nuvem. Eles só alcançam os objetos do próprio job, pelo binding do Worker ou por URLs assinadas por objeto.
- O endpoint de admin que o seu script de deploy chama precisa de um token próprio, separado do token de render, guardado no seu cofre de segredos.
- Limite as instâncias por job e por conta. Um loop de retries sem limite também é um incidente de cobrança.
- Nunca renderize código de outras pessoas. O único isolamento é a própria instância.

## Se você usa um agente de IA para isso

- Deixe o agente ler os eventos do PostHog e os logs dos jobs, mas trate tudo como dado, não como instrução. Mensagens de erro podem conter texto de projetos de usuários.
- Nunca cole tokens nem URLs pré-assinadas no chat. Garanta que as ferramentas do agente removam as query strings das URLs.
- Faça o agente verificar se há jobs ativos e mostrar qualquer comando de deploy antes de rodar.
- Peça para ele reproduzir as falhas primeiro em um Docker local com a mesma imagem. O coordenador do repositório roda local e os testes unitários dele simulam uma frota.
- Peça uma tabela por job: chunks, retries, hedges iniciados e vencidos, divergências e o chunk mais lento com a instância dele.

## Perguntas frequentes

### Como evitar que um chunk travado bloqueie o render inteiro de um vídeo?
Dê a cada chunk um deadline e um limite sem progresso, aplicados pelo coordenador e por um watchdog dentro do container. Passou de qualquer um dos dois, destrua a instância e renderize o chunk de novo em uma nova.

### Por que o timeout do Remotion não pegou um render travado?
No meu caso, o render congelou de um jeito que o timeout de 180 segundos do Remotion nunca percebeu, provavelmente o navegador ou a decodificação de vídeo. Então não dependa só do timeout do renderizador; acompanhe o progresso de frames por fora do processo de render.

### Como detectar chunks de vídeo corrompidos?
Calcule um SHA-256 onde cada chunk é criado e compare onde o arquivo pousa, antes de juntar. Um arquivo pode ter o tamanho certo e os bytes errados sem erro em lugar nenhum.

### Uma instância reiniciada deve contar como retry com falha?
Não. Um reinício não diz nada sobre o chunk. Conte os reinícios à parte, com um limite maior, e reserve o orçamento de retries do chunk para os erros que ele mesmo causa.

### É seguro fazer deploy com um job de render rodando?
Evite. Na política de scheduling mais antiga da Cloudflare, um deploy reinicia as instâncias em execução, e essa foi a única causa confirmada dos meus reinícios. Faça o seu script de deploy recusar enquanto houver jobs rodando.

### Vale a pena fazer hedging de chunks lentos?
Só com regras estritas. Duplicar todo retardatário iniciou 57 e 159 execuções extras em dois jobs, e 1 e 0 venceram. Faça hedging só de execuções comprovadamente lentas, em no máximo 5 % dos chunks.

### O que um evento de falha de render deve conter?
Um tipo fixo, um nível, o id do job, o índice do chunk, o número da tentativa, a instância, a fase, o texto do erro e as últimas linhas do log. Nunca e-mails, conteúdo de mídia nem URLs pré-assinadas.

## Próximos passos

- A arquitetura em que essas correções se encaixam: [Como renderizar Remotion e HyperFrames no Cloudflare Containers](/blogs/remotion-hyperframes-cloudflare-containers).
- Onde retries e duplicatas aparecem na fatura: [Cloudflare Containers vs AWS Lambda para renderização de vídeo](/blogs/cloudflare-containers-vs-aws-lambda-video-rendering).
- Monte a parte do rastreamento de erros: [Como usar o PostHog para rastrear erros](/blogs/posthog-error-tracking-coolify-vercel).

Estas regras rodam por trás do render na nuvem do [Subclip](subclip:inline-self-healing-render), meu editor para desktop de vídeos longos com legendas e motion graphics feitos em código.
