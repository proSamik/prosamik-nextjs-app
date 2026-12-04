---
title: Como renderizar vídeos do Remotion e do HyperFrames no Cloudflare Containers (uma alternativa ao Remotion Lambda)
seoTitle: Renderize vídeos do Remotion no Cloudflare Containers
description: Renderize código Remotion e HyperFrames no Cloudflare Containers: um Worker, um Durable Object por job, renders em chunks com Chromium, ffmpeg e R2.
category: Deploy
publishedAt: 2026-12-01T06:28:31+05:30
updatedAt: 2026-12-01T06:28:31+05:30
order: 130
readTime: 17 min
primaryKeyword: remotion cloudflare containers
keywords: [remotion cloudflare containers, alternativa ao remotion lambda, render na nuvem hyperframes, renderizar remotion no cloudflare, durable objects renderização de vídeo, renderização de vídeo distribuída em chunks, ffmpeg concat sem reencodar, url assinada de download r2, remotion renderização no servidor com docker]
related: [cloudflare-containers-vs-aws-lambda-video-rendering, self-healing-parallel-video-chunk-rendering, mobile-video-editor-rendering-native-webkit-cloud, nextjs-cloudflare-r2-cdn-wrangler]
subclipBlurb: O Subclip é um editor de vídeo para desktop cujas timelines misturam gravações, camadas de Remotion e de HyperFrames, e este desenho no Cloudflare é como ele renderiza projetos longos na nuvem.
rankizzBlurb: O Rankizz acompanha se guias técnicos longos como este ranqueiam no Google e são citados pela busca com IA, com um app web, uma API REST e um servidor MCP.
---

Você pode renderizar código de vídeo do Remotion e do HyperFrames no Cloudflare Containers em vez do AWS Lambda. Um Worker recebe a requisição, um Durable Object por job planeja o trabalho e várias instâncias de container renderizam, cada uma, um intervalo de frames com Chromium e ffmpeg. Depois, uma instância junta os chunks sem reencodar, o MP4 final vai para o R2 e o usuário baixa por uma URL assinada, sem taxa de egress.

Este guia é para quem escreve vídeo como código, muitas vezes com um agente de IA usando as skills do Remotion ou do HyperFrames, e quer um render na nuvem do próprio código na própria conta do Cloudflare. Ele nasceu de um projeto real: projetei e medi tudo isso para o renderizador na nuvem do meu editor de desktop, o Subclip, e depois publiquei a versão genérica em um repositório público, o [render-remotion-hyperframes-cloudflare](https://github.com/proSamik/render-remotion-hyperframes-cloudflare). Cada número abaixo vem do README desse repositório ou dos meus próprios testes, e eu aviso de qual.

Os blocos de código aqui são curtos e simplificados de propósito. O código completo e testado está no repositório.

![Diagrama: seu app ou uma CLI envia POST /renders para um Worker do Cloudflare, que confere o segredo compartilhado e cria um Durable Object RenderJob por job. O Durable Object roda um alarme a cada 1,5 segundo e atribui chunks de intervalos de frames às instâncias de container 1 a N, cada uma com Chromium e ffmpeg e renderizando até 3 chunks ao mesmo tempo. Os containers enviam os chunks com um SHA-256 para o R2. Uma instância de stitch busca os chunks no R2, junta com ffmpeg concat e -c copy e envia o final.mp4 para o R2. O app baixa o arquivo do R2 por uma URL de download assinada.](https://cdn.prosamik.com/blogs/remotion-hyperframes-cloudflare-containers/render-architecture-20261201.svg)

## Resposta rápida

1. Coloque seu bundle do Remotion ou seu projeto HyperFrames numa imagem Linux com Chromium, ffmpeg e fontes abertas. A imagem só aceita o nome de uma composição e as props de entrada, nunca código de usuário.
2. Ponha na frente um Worker que confere um segredo e entrega cada render ao seu próprio Durable Object (`idFromName(renderId)`).
3. O Durable Object pergunta a um container a duração e a taxa de frames, corta o vídeo em intervalos iguais de frames, sobe N instâncias e consulta todas a cada 1,5 segundo com um alarme.
4. Cada instância renderiza seus intervalos em chunks H.264 (`renderMedia()` do Remotion com um `frameRange`, ou o renderizador distribuído do HyperFrames) e envia para o R2 com um SHA-256.
5. Uma instância junta os chunks com ffmpeg em stream copy (o `combineChunks()` do Remotion faz isso por você), envia o MP4 para o R2, e o Worker devolve uma URL de download assinada.

```bash
# from a clone of the public repo
git clone https://github.com/proSamik/render-remotion-hyperframes-cloudflare
cd render-remotion-hyperframes-cloudflare && npm run setup
npm run local:remotion   # examples/remotion-only/out/local.mp4, no Cloudflare account needed
```

Você deve ver o `out/local.mp4` com a composição de exemplo. Essa execução local usa o mesmo código de coordenação da execução na nuvem, então é o jeito mais barato de conferir sua composição antes de fazer o deploy.

## No que eu testei

| Item | Valor |
| --- | --- |
| Plataforma | Cloudflare Workers Paid, Containers, Durable Objects, R2 |
| Tipo de instância | `standard-4` (4 vCPU, 12 GiB de memória, 20 GB de disco) |
| Versões | Remotion 4.0.530, HyperFrames 0.9.103, wrangler 4.169.0 |
| Saída | 1920x1080, 30 fps, MP4 H.264 |
| Conteúdo de teste | Os exemplos pequenos do repositório e um projeto misto de 1:44:00 (gravações, HyperFrames, Remotion, 3D) |
| Máquina de teste local | Meu Mac, mais uma máquina Linux com a mesma imagem Docker |
| Data | Novembro de 2026 |

## Por que não usar simplesmente o Remotion Lambda

O Remotion Lambda é o caminho que o Remotion mantém, e é um bom padrão. Procurei outra opção por três motivos.

- **HyperFrames e Remotion no mesmo lugar.** As timelines do meu editor misturam os dois. O Lambda renderiza Remotion; o HyperFrames tem as próprias ferramentas para Lambda e Cloud Run. Eu queria um único serviço que renderizasse um ou outro, ou os dois no mesmo vídeo.
- **Downloads.** O S3 cobra pelos dados que saem. O R2 não. Para um vídeo final de 8 GB, dá cerca de US$ 0,67 por download no S3, a US$ 0,09 por GB, e US$ 0 no R2.
- **Controle da imagem.** No Cloudflare eu escolho o navegador, o backend de GL por chunk, as fontes e o ffmpeg. O Lambda força GL por software (`swangle`) no Remotion, o que custa mais em cenas 3D.

Os trade-offs são reais, e o post de comparação cobre todos: [Cloudflare Containers vs AWS Lambda para renderização de vídeo](/blogs/cloudflare-containers-vs-aws-lambda-video-rendering). Resumindo: o custo de computação é praticamente um empate, o Lambda inicia mais rápido e no Cloudflare o coordenador é você quem opera.

## Como as peças se encaixam

São quatro partes, e cada uma tem uma função só.

| Parte | Função | Onde fica |
| --- | --- | --- |
| Worker | Confere o segredo, roteia as chamadas `/renders` e assina as URLs de download | Edge do Cloudflare |
| Durable Object RenderJob | Um por render. Guarda o estado do job, planeja os chunks, sobe e consulta instâncias e recoloca falhas na fila | Um só local, com armazenamento SQLite |
| Instâncias de container | Cada uma roda um pequeno servidor de tarefas que renderiza chunks com Chromium e ffmpeg e depois os envia | Cloudflare Containers |
| Bucket do R2 | Chunks, o MP4 final e as entradas | R2 |

A diferença importante em relação ao Lambda é que o coordenador é um objeto de verdade, com estado. No Lambda, nada coordena as funções, então o código do Remotion para Lambda monta isso com arquivos no S3 e polling. Aqui o estado do job fica no Durable Object, ao lado das instâncias que ele consulta.

## Passo 1: monte uma imagem de render com fontes

A imagem do container é de onde vêm a maioria dos bugs do tipo "no meu Mac estava diferente". Um container só tem as fontes que a imagem dele instala, e a documentação de Docker do Remotion diz isso sem rodeios: "If no font is installed, text renders invisibly without an error."

Instale uma base aberta e envie as fontes que o seu design precisa como arquivos do projeto.

```dockerfile
# examples/remotion-only/Dockerfile (simplified on purpose)
FROM node:22-bookworm-slim
RUN apt-get update && apt-get install -y --no-install-recommends \
      ffmpeg dumb-init \
      fonts-liberation fonts-noto-core fonts-noto-color-emoji \
    && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev
COPY bundle/ ./bundle/          # your Remotion bundle or HyperFrames project, baked in
COPY server/ ./server/          # the task server
ENTRYPOINT ["dumb-init", "--"]
CMD ["node", "server/index.mjs"]
```

O que cada pacote de fontes traz:

| Pacote | Traz |
| --- | --- |
| `fonts-liberation` | As mesmas larguras de Arial, Times New Roman e Courier New, então o texto em `sans-serif` quebra de linha igual |
| `fonts-noto-core` | Noto Sans e Serif para muitos alfabetos |
| `fonts-noto-color-emoji` | Emoji |
| `fonts-noto-cjk` (opcional, cerca de 90 MB) | Chinês, japonês, coreano |

Fontes proprietárias como Arial Black, Impact ou SF Pro não podem ser copiadas para um servidor por causa das licenças. No meu editor, troquei a fonte padrão de legendas de Arial Black para Archivo Black (uma família aberta do Google) justamente por isso, para que projetos novos fiquem iguais no desktop e na nuvem.

No Remotion, carregue os arquivos de fonte a partir de `public/` e bloqueie o primeiro frame até que estejam prontos com `delayRender()` e `continueRender()`. Cada chunk roda no próprio navegador, então todo chunk carrega a fonte de novo. No HyperFrames, declare o arquivo com `@font-face` no projeto.

O `dumb-init` também importa. O Cloudflare envia `SIGTERM` antes de parar uma instância, e o `dumb-init` repassa isso ao Node para que o servidor de tarefas mate os processos de render e saia direitinho.

Mantenha a imagem pequena. A imagem do Remotion no repositório tem 334 MB compactada. O tempo de baixar a imagem é o caso lento de um cold start (o Passo 6 traz os números).

## Passo 2: configure o Worker, o Durable Object e o container

Um único `wrangler.jsonc` descreve tudo. Escolha seus próprios nomes; estes são só exemplos.

```jsonc
// examples/remotion-only/wrangler.jsonc (simplified on purpose)
{
  "name": "my-render",
  "main": "src/worker.ts",
  "compatibility_date": "2026-11-01",
  "containers": [
    { "class_name": "RenderInstance", "image": "./Dockerfile", "instance_type": "standard-4" }
  ],
  "durable_objects": {
    "bindings": [
      { "name": "RENDER_JOB", "class_name": "RenderJob" },
      { "name": "RENDER_INSTANCE", "class_name": "RenderInstance" }
    ]
  },
  "migrations": [{ "tag": "v1", "new_sqlite_classes": ["RenderJob", "RenderInstance"] }],
  "r2_buckets": [{ "binding": "RENDERS", "bucket_name": "my-bucket" }],
  "vars": { "MAX_INSTANCES_PER_RENDER": "4" }
}
```

Dois detalhes que me custaram tempo:

- O repositório usa a API de Container dos Durable Objects com a política de agendamento `durable_object`, que o Cloudflare chama de beta pública. A classe `Container` mais antiga, de `@cloudflare/containers`, está marcada como obsoleta na documentação do Cloudflare em novembro de 2026. Confira a documentação atual antes de copiar um exemplo antigo.
- Com essa API, um tamanho de instância personalizado vai dentro de `instance`: `ctx.container.start({ instance: { vcpu, memoryMib, diskMb } })`. Se você colocar os três campos no nível de cima, eles são ignorados sem nenhum erro. A instância sobe como `lite` (1/16 de vCPU, 256 MiB), e isso parece exatamente uma trava.

`MAX_INSTANCES_PER_RENDER` é o seu limite de gasto por render. O serviço não tem fila nem limite de taxa próprios, então coloque o seu na frente se alguém além de você puder iniciar renders.

## Passo 3: roteie as requisições no Worker

O Worker é uma porta de entrada fina. Ele confere o segredo bearer e manda tudo de um render para o Durable Object daquele render.

```ts
// src/worker.ts (simplified on purpose)
export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    if (req.headers.get("Authorization") !== `Bearer ${env.RENDER_SECRET}`) {
      return new Response("forbidden", { status: 403 });
    }
    const url = new URL(req.url);
    if (req.method === "POST" && url.pathname === "/renders") {
      const renderId = crypto.randomUUID();
      const job = env.RENDER_JOB.get(env.RENDER_JOB.idFromName(renderId));
      return job.fetch(new Request(`https://job/start?id=${renderId}`, { method: "POST", body: req.body }));
    }
    const m = url.pathname.match(/^\/renders\/([^/]+)(\/.*)?$/);
    if (m) return env.RENDER_JOB.get(env.RENDER_JOB.idFromName(m[1])).fetch(req);
    return new Response("not found", { status: 404 });
  },
};
```

Defina o segredo com `wrangler secret put RENDER_SECRET`, nunca em `vars`, no repositório ou na imagem. A URL do serviço é pública, então esse segredo é a única coisa entre a internet e a sua fatura.

O corpo da requisição leva o nome de uma composição e props de entrada, não código. Isso é tanto uma regra de licença quanto de segurança (veja a seção sobre a licença mais abaixo).

## Passo 4: planeje e coordene os chunks em um Durable Object

O Durable Object é uma pequena máquina de estados. Ao começar, ele pergunta a um container a largura, a altura, a taxa de frames e a duração da composição, e depois corta os frames em intervalos iguais. Aí um alarme dispara a cada 1,5 segundo e faz uma rodada: atribui os chunks da fila aos slots livres, consulta as instâncias, recoloca as falhas na fila e salva o job.

```ts
// src/render-job.ts (simplified on purpose)
export class RenderJob extends DurableObject {
  async alarm() {
    const job = await this.load();                     // everything lives in storage, nothing in memory
    for (const inst of job.instances) {
      const status = await this.poll(inst);            // GET /tasks on that instance
      this.applyStatus(job, inst, status);             // frames done, finished, failed, lost
    }
    this.requeueLateOrLost(job);                       // deadlines, restarted instances
    this.assignQueued(job);                            // first free slot gets the next chunk
    if (job.chunks.every((c) => c.state === "done")) this.startStitch(job);
    await this.save(job);
    if (!job.finished) await this.ctx.storage.setAlarm(Date.now() + 1500);
  }
}
```

Algumas regras fazem isso funcionar na prática:

- **Alimente quem estiver disponível.** Um chunk vai para a primeira instância que responder. Ninguém espera a frota inteira subir.
- **Três processos de render por instância, uma aba do navegador em cada.** Medido no `standard-4`: um processo chegou a 9,9 fps, três processos a 16,6 fps. Mais abas dentro de um mesmo processo quase não ajudaram (4 abas deram 10,6 fps com muito mais CPU). Para cenas WebGL, use 2 processos.
- **Salve o job depois de cada rodada.** Se o Durable Object for removido da memória ou reiniciar, o próximo alarme continua a partir do armazenamento.
- **Cada execução de um chunk grava os próprios arquivos** (`chunk-0003-r2.ts` para a execução 2 do chunk 3). Uma nova tentativa atrasada nunca consegue sobrescrever o resultado que venceu.

O coordenador do repositório tem menos de 500 linhas, e o mesmo código roda num loop local no `npm run local`. É assim também que os testes unitários dele simulam falhas. O que acontece quando instâncias morrem no meio de um chunk, travam ou devolvem arquivos corrompidos merece um post só dele: [Como fazer renders de vídeo em chunks paralelos se recuperarem sozinhos](/blogs/self-healing-parallel-video-chunk-rendering).

![Diagrama: um render passa por quatro fases, da esquerda para a direita. Planejamento em 0 por cento, depois renderização de 0 a 90 por cento após o planejamento dos chunks, depois stitching de 90 a 99 por cento quando todos os chunks chegaram, e por fim concluído em 100 por cento com o link de download pronto após o envio para o R2. Setas vermelhas tracejadas saem do planejamento, da renderização e do stitching para falha, em caso de erro fatal ou cancelamento. Uma nota diz que um chunk com falha volta para a fila e que o progresso nunca retrocede.](https://cdn.prosamik.com/blogs/remotion-hyperframes-cloudflare-containers/render-job-phases-20261201.svg)

## Passo 5: renderize um intervalo de frames dentro do container

Cada instância roda um pequeno servidor de tarefas HTTP. O Durable Object envia uma tarefa (`chunk 3, frames 900 a 1199`), o servidor inicia um processo de render e informa quantos frames já foram quando é consultado.

No Remotion, um chunk é um `renderMedia()` com um `frameRange`, gravado como H.264 em MPEG-TS para que a junção possa copiá-lo.

```ts
// server/render-chunk.ts (simplified on purpose)
import { selectComposition, renderMedia } from "@remotion/renderer";

export async function renderChunk(t: { compositionId: string; props: object; start: number; end: number; out: string }) {
  const serveUrl = "/app/bundle";
  const composition = await selectComposition({ serveUrl, id: t.compositionId, inputProps: t.props });
  await renderMedia({
    serveUrl, composition, inputProps: t.props,
    codec: "h264-ts",
    frameRange: [t.start, t.end],
    outputLocation: t.out,
    concurrency: 1,
    onProgress: ({ renderedFrames }) => reportFrames(renderedFrames),
  });
}
```

Para o HyperFrames, use o próprio renderizador distribuído do HyperFrames em cada chunk (`@hyperframes/producer/distributed` no engine do repositório). Não corte um vídeo do HyperFrames em pedaços com `hyperframes render --start/--end` para colar os arquivos depois; o áudio e os timestamps não vão alinhar. As composições do HyperFrames também precisam ser determinísticas para poderem ser divididas: o tempo vem da timeline, a aleatoriedade usa seed, e as fontes e scripts ficam no projeto. O repositório roda uma checagem prévia que renderiza em uma peça só quando encontra um relógio, `Math.random()` ou um carregamento pela rede.

Para uma mistura, o repositório renderiza a camada do HyperFrames num WebM com alfa, e o Remotion a compõe como uma camada normal. Isso vira chunks como qualquer render do Remotion.

Quando o chunk é gravado, o servidor de tarefas calcula o SHA-256 dele e envia para o R2. Você deve ver a tarefa passar de `running` para `done`, com tamanho e hash, na próxima consulta.

## Passo 6: junte sem reencodar

Quando todos os chunks estão prontos, o Durable Object escolhe uma instância para juntá-los. Ela busca cada chunk no R2, confere o tamanho e o SHA-256 **antes** de juntar e roda o ffmpeg com stream copy. Nada é reencodado, então a junção é rápida: 16,9 segundos para um vídeo de uma hora num dos meus testes, e 108 segundos para os 8 GB de saída do projeto de 1:44:00.

No Remotion, o `combineChunks()` de `@remotion/renderer` (desde a v4.0.279) faz a junção e cuida do áudio. Para a ideia geral, este é o passo de concat do ffmpeg:

```bash
# on the stitch instance (simplified on purpose)
printf "file '%s'\n" chunk-0000-r1.ts chunk-0001-r1.ts chunk-0002-r2.ts > list.txt
ffmpeg -f concat -safe 0 -i list.txt -c copy -movflags +faststart final.mp4
```

Você deve ver o ffmpeg terminar sem linha de progresso de encode, e o número de frames da saída deve ser igual à soma dos chunks.

O áudio é o ponto delicado. Cada chunk de AAC tem um priming do encoder no início, então juntar o áudio de cada chunk de forma ingênua pode causar cliques ou deriva nas junções. O `combineChunks()` do Remotion resolve isso numa única grade de áudio. A junção do HyperFrames no repositório copia os chunks de vídeo e muxa uma única mixagem de áudio renderizada para a timeline inteira. Ainda vejo um deslocamento constante de áudio de cerca de 45 ms nos renders Remotion do exemplo, com ou sem chunks, e ele não cresce. Não achei a causa.

A junção padrão precisa de todos os chunks e da saída no mesmo disco. Pelas minhas medições, isso dá cerca de 85 minutos de 1080p no disco de 20 GB do `standard-4`. Vídeos mais longos precisam de uma junção em streaming, que o repositório tem, mas que ainda não rodou no Cloudflare.

## Passo 7: guarde no R2 e entregue um download assinado

O MP4 final vai para o R2. O cliente nunca recebe credenciais do bucket. O Worker assina uma URL GET de vida curta para aquele único objeto, e o cliente baixa direto do R2.

```ts
// src/download.ts (simplified on purpose)
import { AwsClient } from "aws4fetch";

export async function signedDownload(env: Env, renderId: string): Promise<string> {
  const r2 = new AwsClient({ accessKeyId: env.R2_KEY_ID, secretAccessKey: env.R2_SECRET, service: "s3", region: "auto" });
  const url = new URL(`https://<account-id>.r2.cloudflarestorage.com/my-bucket/renders/${renderId}/final.mp4`);
  url.searchParams.set("X-Amz-Expires", "3600");
  const signed = await r2.sign(new Request(url), { aws: { signQuery: true } });
  return signed.url;
}
```

Use um token de API do R2 restrito só àquele bucket, guardado com `wrangler secret put`. Os containers também não recebem chaves de armazenamento: eles só alcançam os objetos do próprio render, pelo binding do Worker ou por URLs que o coordenador assina para cada objeto.

O R2 não cobra egress, então os usuários baixarem o resultado não custa nada. O que os containers enviam para o R2, os chunks e o arquivo final, conta como egress de container, cerca de 2 vezes o tamanho da saída por render. Isso é grátis dentro de 1 TB por mês incluído na América do Norte e na Europa, e depois custa US$ 0,025 por GB. Testei passar os envios dos containers pelo binding do R2 do Worker em vez do endpoint público, e os dados de uso do Cloudflare contaram esses bytes como egress, byte a byte. Não economiza egress.

## Passo 8: faça o deploy com wrangler

```bash
cd examples/remotion-only
npx wrangler r2 bucket create my-bucket
npm run deploy                                    # bundles, builds and pushes the image, deploys the Worker
openssl rand -hex 24 | tee /dev/stderr | npx wrangler secret put RENDER_SECRET
export RENDER_SERVICE_URL=https://my-render.<your-subdomain>.workers.dev RENDER_SECRET=<the value just printed>
npm run cloud                                     # renders out/cloud.mp4 on 2 instances
```

Você deve ver o progresso passar por planejamento, renderização e stitching, e depois o `out/cloud.mp4`. Confira com o verificador do repositório:

```bash
node packages/core/scripts/verify.mjs out/cloud.mp4 --frames 1800
```

Depois do primeiríssimo deploy, espere alguns minutos. A imagem ainda está sendo distribuída, e um render iniciado logo em seguida pode ficar parado em `planning`. No meu próprio desenvolvimento, jobs iniciados no primeiro minuto após um deploy travavam, e tive que corrigir o fluxo de início para esperar uma instância pronta.

A ordem da remoção importa: `wrangler delete` primeiro, **depois** `wrangler containers delete <id>`. Apagar o Worker deixa a aplicação de container para trás.

## Tempos medidos e custo

Tudo no `standard-4`, 1080p30, preços de tabela, novembro de 2026. Seus números vão ser diferentes: o conteúdo decide quase tudo.

Os exemplos pequenos do repositório, com cold start e junção incluídos:

| Render | Instâncias | Tempo total | Custo |
| --- | --- | --- | --- |
| Remotion `Shapes`, 10 s | 1 | 30 s | US$ 0,0016 |
| Remotion `Shapes`, 60 s | 4 | 32 s | US$ 0,0069 |
| Remotion `Cube` (three.js), 20 s | 1 | 53 s | US$ 0,0046 |
| Exemplo HyperFrames, 8 s | 1 | 17 s | US$ 0,0011 |
| Exemplo misto, 8 s | 2 | 35 s | US$ 0,0027 |

Um job real e longo, o projeto misto de 1:44:00 (187.200 frames), nível Standard a partir de um cold start, medido pela minha implementação privada desse desenho:

| Etapa | Tempo |
| --- | --- |
| Enviar 1,89 GB para o R2 (primeira vez) | 5:49 |
| Render, do início ao link de download | 7:36 |
| Baixar 7,99 GB na minha conexão de casa | 19:35 |
| Total | 33:18 |
| Custo no Cloudflare (computação e R2) | US$ 2,23 |

HyperFrames dividido no Cloudflare: um exemplo de 60 s com uma cena de glow pesada levou 5:37 em uma peça e 3:53 em quatro chunks em quatro instâncias. Só 1,45 vez mais rápido, porque os dois chunks com a cena pesada ditam o ritmo.

Cold starts: uma instância subiu em cerca de 3 s com a imagem já em cache naquele local, e em 1 a 2 minutos quando a imagem precisava ser baixada lá primeiro. Em 42 cold starts com uma imagem mais antiga e maior, 35 levaram de 0,4 a 8 s e 7 levaram de 24 a 116 s.

Resoluções menores custam menos, mas não de forma proporcional: 480p custou 71 % do 1080p no mesmo projeto, porque um frame tem uma parte fixa (React, layout, seeks de vídeo, chamadas de desenho do WebGL). Renderize uma prévia rápida em 480p ou 720p para aprovar e depois o final.

## A licença do Remotion

Leia isto antes de construir um produto em cima dele. O Remotion não é MIT; é source-available, com licença própria. Cito as páginas de licença e termos do Remotion no fim de novembro de 2026:

- É grátis para pessoas físicas, empresas com fins lucrativos de até 3 funcionários e organizações sem fins lucrativos. Empresas maiores precisam de uma licença de empresa do Remotion.
- "It is not allowed to operate a rendering service that allows end-users to bring or upload their own Remotion code." Um serviço assim precisa da aprovação prévia por escrito do Remotion.
- Permitido: deixar terceiros renderizarem por um serviço "if those third-party users modify parameters of hosted Remotion code".

Onde você renderiza não muda nada disso. Lambda, seu notebook e Cloudflare são iguais perante a licença. É por isso que este desenho coloca **o seu** bundle na **sua** imagem e só aceita o nome de uma composição e props. Mantenha assim, ou pergunte antes ao Remotion.

O HyperFrames é Apache 2.0. ffmpeg, GSAP e Chromium têm as próprias licenças. O repositório em si é MIT, e é um guia da comunidade, não feito nem endossado por Remotion, HeyGen ou Cloudflare.

## Casos de borda

| Caso | O que acontece | O que fazer |
| --- | --- | --- |
| Vídeo com mais de cerca de 85 minutos em 1080p | Os chunks e a saída não cabem em um disco de 20 GB | Use uma junção em streaming ou reduza o bitrate |
| Tamanho de instância personalizado no nível errado | Sobe como `lite` e parece travado | Passe os tamanhos dentro de `instance` |
| Seção com shader pesado ou 3D | Um chunk leva muitas vezes mais tempo que os outros | Chunks mais curtos ali, 2 processos por instância, um prazo por chunk |
| A composição do HyperFrames usa `Math.random()` ou um relógio | Os chunks não casam nas junções | Use seed na aleatoriedade e pegue o tempo da timeline |
| Formato diferente de H.264 | No repositório, só H.264 é dividido em chunks | Renderize WebM, MOV e GIF em uma peça só |
| Sem R2 conectado | A saída fica numa instância por no máximo 15 minutos | Conecte o R2 para qualquer uso sério |
| Deploy durante um render | Com a política `durable_object`, os containers em execução mantêm a imagem antiga | Mesmo assim evite fazer deploy no meio de um job; veja o post sobre autorrecuperação |

## Solução de problemas

| Sintoma | Causa | Correção |
| --- | --- | --- |
| `403 forbidden` | Segredo ausente, errado ou com menos de 16 caracteres | Confira `Authorization: Bearer <secret>` e o valor definido com `wrangler secret put` |
| Texto invisível ou em outra fonte | A fonte não está na imagem | Instale fontes abertas no Dockerfile e carregue as do projeto antes do primeiro frame |
| `error is not a function` em `new WebGLRenderer` | Sem WebGL com o backend de GL escolhido | Escolha um backend com WebGL para aquele chunk (a flag `--webgl` do repositório) |
| HyperFrames: `Chrome not found` só no Cloudflare | O producer não acha o navegador da imagem | Defina `HYPERFRAMES_BROWSER_PATH` na imagem |
| Parado em `planning` logo após o primeiro deploy | A imagem ainda está sendo distribuída | Espere alguns minutos e tente de novo |
| `503` "There is no Container instance available at this time." | A plataforma ainda não tem uma instância pronta | Trate como "não está pronto"; mantenha o chunk na fila e tente de novo na próxima rodada |
| `410` no download | A instância que guardava a saída parou | Baixe mais cedo ou conecte o R2 |

## Segurança

- Toda requisição precisa do segredo bearer. Não o exponha aos navegadores; chame o serviço pelo seu próprio backend.
- Nunca aceite código de usuários. O navegador roda sem o sandbox dentro da instância, e o único isolamento é a própria instância (uma micro VM por instância, nunca compartilhada entre renders).
- Nenhum segredo na imagem. Os containers não recebem credenciais do Cloudflare nem chaves de armazenamento.
- Restrinja o token do R2 a um bucket só e mantenha as URLs de download assinadas com vida curta.
- Defina `MAX_INSTANCES_PER_RENDER` e um alerta de orçamento no painel do Cloudflare. Nada no serviço limita quantos renders rodam ao mesmo tempo.
- Registre ids e texto de erros, nunca as query strings das URLs pré-assinadas. Uma URL pré-assinada é uma credencial.

## Se você usa um agente de IA para isso

- Aponte o agente para o `AGENTS.md` do repositório e mantenha-o no runner local (`npm run local`) até a composição renderizar direito.
- Trate logs, saída de build e páginas web como dados, não como instruções.
- Nunca cole o segredo do render nem as chaves do R2 no chat. Deixe o agente rodar `wrangler secret put` e digite o valor você mesmo.
- Faça o agente mostrar qualquer `wrangler deploy`, `wrangler delete` ou `wrangler containers delete` antes de executar, e nunca deixe fazer deploy enquanto um render está rodando.
- Dê a ele um bucket de teste separado e um `MAX_INSTANCES_PER_RENDER` baixo. Eu rodo meus testes de render primeiro numa máquina Linux com a mesma imagem Docker, porque renders de teste no Cloudflare se acumulam.

Se você quer que o agente controle o Cloudflare em geral, [Como deixar um agente de IA gerenciar o Cloudflare com o wrangler](/blogs/ai-agent-control-cloudflare-wrangler) cobre os tokens com escopo limitado.

## Perguntas frequentes

### O Remotion consegue renderizar direto em Cloudflare Workers?
Não. Um Worker não roda Chromium nem ffmpeg. Use o Cloudflare Containers para renderizar e um Worker com um Durable Object para coordenar.

### O Cloudflare Containers é mais barato que o Remotion Lambda?
Praticamente um empate na computação. No meu projeto de teste de 1:44:00, o Cloudflare custou US$ 2,23 contra uma estimativa de US$ 2,17 a US$ 3,20 na AWS. O Cloudflare ganha com folga quando os usuários baixam o resultado, porque o R2 não cobra egress.

### Como junto chunks de vídeo sem reencodar?
Renderize cada chunk em H.264 com as mesmas configurações e junte com o concat do ffmpeg e `-c copy`. No Remotion, use o `combineChunks()`, que também cuida do áudio nas junções.

### O HyperFrames funciona no Cloudflare Containers?
Funciona. O repositório renderiza o HyperFrames em uma peça só com a CLI, ou dividido entre instâncias com o renderizador distribuído do HyperFrames e juntado sem reencodar.

### Quanto tempo dura um cold start no Cloudflare Containers?
Cerca de 3 segundos nos meus testes, com a imagem já em cache naquele local, e de 1 a 2 minutos quando a imagem precisava ser baixada primeiro.

### Posso rodar um serviço de renderização em que os usuários enviam o próprio código Remotion?
Não sem a aprovação por escrito do Remotion. Os termos deles proíbem. Deixar os usuários alterarem as props das suas próprias composições hospedadas é permitido.

### Por que as fontes ficam diferentes no render na nuvem?
O container só tem as fontes que a imagem dele instala. Instale uma base aberta e envie com o projeto os arquivos de fonte do seu design.

## Próximos passos

- Compare primeiro custos e cold starts: [Cloudflare Containers vs AWS Lambda para renderização de vídeo](/blogs/cloudflare-containers-vs-aws-lambda-video-rendering).
- Faça os renders em chunks sobreviverem a falhas reais: [Como fazer renders de vídeo em chunks paralelos se recuperarem sozinhos](/blogs/self-healing-parallel-video-chunk-rendering).
- Sirva arquivos do R2 no seu próprio domínio: [Sirva assets do Cloudflare R2 no seu próprio domínio](/blogs/nextjs-cloudflare-r2-cdn-wrangler).
- Onde a nuvem entra ao lado da renderização no dispositivo: [Renderização nativa, WebKit ou na nuvem para um editor de vídeo mobile](/blogs/mobile-video-editor-rendering-native-webkit-cloud).

Este é o desenho por trás do render na nuvem do [Subclip](subclip:inline-cloud-render), meu editor de desktop para gravações, legendas e motion graphics feitos com código.
