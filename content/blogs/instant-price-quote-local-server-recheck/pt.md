---
title: Como mostrar um preço instantâneo no seu app (cálculo local, nova checagem no servidor)
seoTitle: Como mostrar um preço instantâneo no seu app
description: Compartilhe a fórmula de preço como função pura com config em cache e versionada, mostre preços em milissegundos e deixe o servidor conferir de novo.
category: Ferramentas para desenvolvedores
publishedAt: 2026-12-01T06:28:42+05:30
updatedAt: 2026-12-01T06:28:42+05:30
order: 134
readTime: 13 min
primaryKeyword: preço instantâneo no app
keywords: [preço instantâneo, cálculo de preço no cliente, função de preço compartilhada, checagem de preço no servidor, config em cache stale-while-revalidate, config de preços versionada, presets de velocidade, tooltip de tempo estimado, lembrar últimas configurações de exportação, preço no electron]
related: [price-in-app-credit-passes-apple-cut, mobile-video-editor-rendering-native-webkit-cloud, revenuecat-virtual-currency-shared-credits]
subclipBlurb: O editor de vídeo para desktop Subclip mostra o preço do render na nuvem de cada velocidade assim que você abre a aba Cloud, e o servidor confere o preço de novo quando você clica em Render.
rankizzBlurb: O Rankizz acompanha se guias de engenharia de produto como este ranqueiam no Google e são citados pelas buscas com IA, com app web, API REST e servidor MCP.
---

Para mostrar um preço instantâneo, calcule no app em vez de perguntar ao servidor. Coloque a fórmula numa única função pura que o app e o servidor importam, entregue os dados dela numa config pequena, em cache e com número de versão, e deixe o servidor calcular o trabalho de novo quando o usuário clicar em Start. O número do app é só para exibir. O do servidor é o que é cobrado.

Isso serve para qualquer tela de "escolha as opções e veja o preço" que pareça lenta: exportações na nuvem, geração com IA, pedidos de impressão, jobs de computação. Você leva o padrão, trechos curtos de TypeScript, um teste de paridade e as decisões de interface que vieram junto: presets de velocidade, tooltips para estimativas de tempo e configurações lembradas.

Escrevo isto a partir de uma mudança real no meu editor de vídeo para desktop, o Subclip. A aba de exportação Cloud levava cerca de 7,8 segundos para aparecer, e cada troca de velocidade ou resolução esperava de 5 a 7 segundos por uma estimativa nova. Depois da mudança, a aba aparece em cerca de 26 ms e as quatro velocidades mostram o preço de uma vez. As tarifas e os valores de créditos neste post são ilustrativos, não os do Subclip.

![Diagrama: antes, o app desktop pede uma estimativa à API web, que confere a sessão e o saldo e depois pede um preço a um serviço de preços, que pode estar frio. A aba Cloud esperava cerca de 7,8 segundos e depois de 5 a 7 segundos a cada mudança. Depois, o app desktop executa quote() com uma config em cache na versão 7 e mostra as quatro velocidades de uma vez; a aba Cloud abre em cerca de 26 ms. No Start, o app envia o job ao servidor, que executa o mesmo quote() e reserva o valor real. Uma seta tracejada mostra a config sendo atualizada em segundo plano.](https://cdn.prosamik.com/blogs/instant-price-quote-local-server-recheck/quote-before-after-20261201.svg)

## Resposta rápida

1. Mova a fórmula para um pacote compartilhado: `quote(job, config)`, pura, sem rede, sem relógio, sem banco de dados.
2. Guarde todos os números de que a fórmula precisa (tarifas, ajustes de cada velocidade, arredondamento) num objeto de config com um campo `version`. Sirva-o por um único endpoint.
3. No app, salve a última config em disco, renderize a partir dela na hora e atualize em segundo plano ao abrir o app, ao fazer login e ao abrir a tela.
4. No Start, envie o job e a versão da config com que você calculou. O servidor roda a mesma função com a config atual dele e reserva o próprio valor.
5. Adicione um teste de paridade que passa muitas entradas pelas duas cópias e falha em qualquer diferença.

```ts
// packages/pricing/src/quote.ts (the whole idea in one signature)
export function quote(job: JobInput, config: PricingConfig): Quote { /* pure math only */ }
```

## Onde eu rodei isto

| Item | Valor |
|---|---|
| App | App desktop em Electron (Subclip), renderer em React |
| Servidor | Rotas de API do Next.js com Postgres, mais um serviço de render separado na Cloudflare |
| Código compartilhado | Um pacote TypeScript importado pelo app e pelo servidor |
| Rede da minha mesa | Cerca de 1 segundo por requisição; até um health check simples levou 0,95 s |
| Medido antes | Aba Cloud visível após cerca de 7,8 s; de 5 a 7 s por estimativa |
| Medido depois | Aba Cloud visível após cerca de 26 ms; as estimativas atualizam no mesmo frame |

## Por que o preço era lento

O fluxo antigo fazia uma cadeia de chamadas toda vez que o usuário mexia num controle:

1. O app lia os dados do projeto: duração, taxa de quadros, camadas pesadas. Isso levava cerca de 0,03 segundo.
2. Chamava a rota de estimativa da API web.
3. A API web conferia a sessão, lia o saldo de créditos no banco e pedia um preço ao serviço de render. Esse serviço podia estar frio se não rodava havia um tempo.
4. A resposta voltava e o app desenhava o preço de uma única velocidade.

Quase toda a espera era ida e volta na rede. Ler o projeto não custava nada. A conta em si também não. Além disso, a aba Cloud ficava escondida até outra chamada de config responder "a renderização na nuvem está ligada para esta conta?", e o app só guardava essa resposta por um minuto, então a espera voltava toda hora.

Nada disso era necessário para mostrar um preço. O servidor é necessário para cobrar um.

## Passo 1: faça do preço uma função pura

Uma função pura recebe entradas e devolve saídas. Sem fetch, sem `Date.now()`, sem banco de dados. É isso que deixa o mesmo código rodar no app, no servidor e num teste com resultados idênticos.

```ts
// packages/pricing/src/quote.ts (simplified on purpose, illustrative numbers)
export type Tier = 'saver' | 'economy' | 'standard' | 'fast';
export type Resolution = '480p' | '720p' | '1080p' | '1440p' | '4k';

export interface JobInput {
  durationSec: number;
  fps: number;
  resolution: Resolution;
  heavyLayers: number; // effects that cost more to draw
  tier: Tier;
}

export interface PricingConfig {
  version: number;
  creditsPerWorkUnit: number;
  resolutionFactor: Record<Resolution, number>;
  heavyLayerFactor: number;
  tiers: Record<Tier, { costFactor: number; parallelism: number; startupSec: number }>;
}

export interface Quote { credits: number; renderSec: number; configVersion: number }

export function quote(job: JobInput, c: PricingConfig): Quote {
  const frames = Math.max(1, Math.round(job.durationSec * job.fps));
  const work = frames * c.resolutionFactor[job.resolution] * (1 + job.heavyLayers * c.heavyLayerFactor);
  const t = c.tiers[job.tier];
  return {
    credits: Math.max(1, Math.ceil(work * c.creditsPerWorkUnit * t.costFactor)),
    renderSec: Math.ceil(t.startupSec + work / t.parallelism),
    configVersion: c.version,
  };
}
```

Algumas regras para não se enganar:

- **Arredonde em um só lugar.** `Math.ceil` fica dentro de `quote`, nunca na interface. Se o botão arredonda para um lado e o servidor para o outro, o usuário vê 10 e é cobrado 11.
- **Devolva a versão da config.** O servidor usa isso para perceber um preço desatualizado.
- **Sem entradas escondidas.** Se o preço depende da conta (um desconto, um plano), passe como argumento. Não deixe a função ler isso de outro lugar.

Calcule todas as velocidades de uma vez. `(['saver', 'economy', 'standard', 'fast'] as const).map((tier) => quote({ ...job, tier }, config))` leva microssegundos, então a linha inteira de velocidades aparece já no primeiro render.

## Passo 2: entregue uma config em cache com versão

A fórmula é código, mas os números dela mudam: você ajusta uma tarifa, adiciona uma velocidade, troca o tamanho de uma máquina. Ponha todos os números na config, sirva por uma rota só e aumente `version` a cada mudança.

```ts
// app/api/pricing/config/route.ts (simplified on purpose)
import { currentPricingConfig } from '@my-org/pricing';

export function GET() {
  return Response.json(currentPricingConfig, {
    headers: { 'cache-control': 'public, max-age=300' },
  });
}
```

No app, trate a config como stale-while-revalidate: mostre a cópia salva agora, busque uma nova em segundo plano e renderize de novo só se a versão mudou.

```ts
// src/renderer/pricing/usePricingConfig.ts (simplified on purpose)
export function usePricingConfig() {
  const [config, setConfig] = useState<PricingConfig | null>(() => readSaved('pricing-config'));

  useEffect(() => {
    let alive = true;
    fetch('https://app.example.com/api/pricing/config')
      .then((r) => (r.ok ? r.json() : null))
      .then((fresh: PricingConfig | null) => {
        if (!alive || !fresh) return;
        if (fresh.version !== config?.version) {
          save('pricing-config', fresh);
          setConfig(fresh);
        }
      })
      .catch(() => {}); // offline: keep showing the saved copy
    return () => { alive = false; };
  }, []);

  return config ?? bundledDefaultConfig; // ships inside the app for the very first launch
}
```

Três momentos para buscar, para que ela esteja pronta antes de o usuário abrir a tela:

- ao abrir o app,
- logo depois do login,
- quando a tela abre (como acima).

O mesmo vale para a flag de "esse recurso está ligado para mim?" que antes escondia a aba inteira. Salve a última resposta por conta, mostre a aba a partir dela na hora e só esconda depois se a checagem em segundo plano disser que o recurso foi desligado. Só essa mudança levou a aba Cloud de cerca de 7,8 s para cerca de 26 ms.

## Passo 3: confira de novo no servidor no Start

O preço local é uma promessa sobre o que aparece na tela, não sobre o que é cobrado. Quando o usuário clica em Start, o servidor calcula o job de novo a partir das entradas do próprio job, com a config atual dele, e é esse número que ele reserva. Os detalhes de reservar, cobrar e liberar estão em [cobrar jobs na nuvem com créditos](/blogs/credit-billing-cloud-jobs-reserve-charge-release).

```ts
// app/api/jobs/start/route.ts (simplified on purpose)
import { quote, currentPricingConfig } from '@my-org/pricing';

export async function POST(req: Request) {
  const { job, shownCredits, configVersion } = await req.json();
  const server = quote(job, currentPricingConfig);

  if (configVersion !== server.configVersion && server.credits > shownCredits) {
    // Prices changed since the app last refreshed. Do not charge more than the user saw.
    return Response.json({ code: 'price_changed', quote: server, config: currentPricingConfig }, { status: 409 });
  }
  return startJob(job, server.credits); // reserve the server's number
}
```

Como tratar uma divergência é decisão de produto. O padrão seguro é o de cima: se o preço subiu, recuse com o novo preço e a nova config, deixe o app atualizar e mostrar o número novo, e peça para o usuário clicar em Start de novo. Se o preço caiu ou ficou igual, siga em frente com o número do servidor.

Nunca confie em `shownCredits` como valor. Ele só existe para decidir se o usuário precisa ver um preço novo.

## Passo 4: teste que as duas cópias concordam

Como os dois lados importam o mesmo pacote, normalmente eles concordam por construção. O desvio aparece pela config: o app sai com um default antigo embutido, ou uma mudança só do servidor entra na fórmula. Um teste de paridade pega isso.

![Diagrama: a config de preços, versão 7 com tarifas e velocidades, é a entrada de um pacote compartilhado que expõe quote(job, config), puro e sem E/S. O pacote é embutido no app desktop, que mostra o preço, importado pelo servidor, que reserva e cobra, e executado no CI por um teste de paridade que verifica se a mesma entrada dá a mesma saída.](https://cdn.prosamik.com/blogs/instant-price-quote-local-server-recheck/shared-quote-20261201.svg)

```ts
// packages/pricing/test/parity.test.ts (simplified on purpose)
import { test } from 'node:test';
import assert from 'node:assert/strict';

test('app and server quotes match for every case', async () => {
  const serverConfig = await loadServerConfig(); // what production serves
  for (const job of generateCases()) {          // durations, fps, resolutions, tiers, heavy layers
    assert.deepEqual(quote(job, bundledDefaultConfig), quote(job, serverConfig), JSON.stringify(job));
  }
});
```

Se o seu preço antigo morava em outro serviço, teste também contra a fórmula desse serviço durante a migração. No Subclip, o novo preço do app foi comparado com a produção para um projeto em quatro resoluções, e o tempo e os créditos de cada velocidade bateram; além disso, um teste rodou mais 121 casos contra a fórmula do próprio serviço de render. Só então a rota de estimativa antiga deixou de ser chamada.

## Passo 5: use presets de velocidade, não ajustes brutos

O serviço de render realmente tem ajustes como tamanho dos chunks e número de máquinas. O usuário não deveria ver isso. Dê a ele alguns presets com nome e deixe cada preset escolher os ajustes.

| Preset | O que significa para o usuário | O que muda por baixo |
|---|---|---|
| Saver | O mais lento e barato | Menos máquinas, chunks mais longos |
| Economy | Um pouco mais lento, um pouco mais barato | Menos máquinas |
| Standard | Velocidade e custo equilibrados, o padrão | Um ajuste intermediário |
| Fast | O mais rápido, custa um pouco mais | Mais máquinas, chunks mais curtos |

Os quatro mostram o preço de uma vez, porque o cálculo é local. A linha de pills mostra só os nomes, na mesma altura dos pills de resolução. O valor em créditos fica no botão Start, com um ícone de moeda, para o preset selecionado.

## Passo 6: ponha os tempos em tooltips, escritos como estimativa

Minha primeira versão mostrava um horário de término embaixo de cada preset, tipo "Standard 02:23". Parecia preciso e muitas vezes errava, por um motivo simples: cobria só a parte na nuvem, renderizar e juntar. Ignorava o upload dos arquivos do usuário e o download do resultado, que num projeto grande podem demorar mais que o render. Pior, o primeiro tooltip dizia "upload, render e download", o que exagerava o que o número incluía.

A correção teve duas partes.

- **Conte o que você consegue medir.** O tempo de upload usa o tamanho real dos arquivos que ainda precisam subir (nada para os já sincronizados ou enviados há pouco). O de download usa o tamanho esperado do resultado. Os dois usam velocidades aprendidas das transferências recentes do próprio usuário, com um valor modesto por padrão até haver alguma.
- **Leve o tempo para o tooltip.** Mesmo assim, os tempos reais nem sempre batem. A rede muda, às vezes as máquinas demoram mais para iniciar. Então o pill mostra só o nome, e o tooltip ao passar o mouse diz claramente que é uma estimativa, por exemplo: "Cerca de 02:10 (estimativa): upload ~00:25 (50 MB), render ~01:37, download ~00:08 (75 MB)."

Os créditos não dependem do tempo de upload do usuário, porque você só cobra as suas próprias máquinas. Diga isso no tooltip também, para ninguém achar que uma conexão lenta custa mais. Formate todos os tempos como mm:ss ou hh:mm:ss, nunca em segundos soltos.

Faça os tooltips abrirem também em pills desabilitados. Uma opção cinza sem explicação é a primeira coisa que os usuários perguntam.

## Passo 7: lembre as últimas configurações

As pessoas exportam do mesmo jeito quase sempre. Salve o último destino (este computador ou a nuvem), a resolução, o formato, o preset de velocidade e a opção de mídia, e deixe pré-selecionados na próxima vez. No Subclip, essas mesmas configurações salvas são compartilhadas com os agentes de IA que exportam pelo servidor MCP dele.

Configurações lembradas nunca podem gastar dinheiro sozinhas. Duas regras resolvem:

- Se a última exportação foi uma exportação paga na nuvem e um agente não diz onde renderizar, ele precisa perguntar "este computador ou a nuvem?" em vez de iniciar um job pago em silêncio.
- Opções que mudam o que é enviado ou armazenado são sempre perguntadas, nunca assumidas como padrão para um agente.

Se você remover uma opção, mapeie os valores salvos antigos para a mais próxima das novas. Quando o Subclip tirou um preset "Preview", um Preview salvo virou 720p comum.

## O que deu errado no começo

- **Chutei a causa antes de medir.** Minha primeira ideia foi que ler o projeto era lento. Cronometrando cada passo, levava 0,03 segundo e as idas e vindas de rede levavam de 5 a 7 segundos.
- **O tempo embaixo de cada pill estava errado** em projetos grandes, como contei. Levar para um tooltip e marcar como estimativa foi a correção honesta.
- **A aba continuou lenta com o preço já local.** A espera que sobrou era a chamada da flag de recurso, mais cerca de um segundo de rede por requisição. Guardar essa resposta em cache por conta resolveu.

## Casos de borda

| Caso | O que acontece | O que fazer |
|---|---|---|
| Primeiro uso, sem config salva | Não há cópia em cache | Embuta uma config padrão no build do app |
| Offline | A atualização em segundo plano falha | Continue mostrando o preço salvo; o Start falha com uma mensagem clara |
| A config mudou e o preço subiu | O servidor devolve `price_changed` | Mostre o novo preço e pergunte de novo |
| A config mudou e o preço caiu | O servidor reserva o valor menor | Siga em frente; se quiser, atualize a config do app |
| Recurso desligado para a conta | A aba aparece pelo cache e depois some | Esconda quando a checagem em segundo plano disser; o Start ainda confere no servidor |
| O usuário edita o job depois de ver o preço | O preço recalcula a cada mudança | De graça, porque é local |
| Job enorme além dos seus limites | O preço sai certo, o job não | Ponha os limites na config e mostre ao lado do preço |

## Solução de problemas

| Sintoma | Causa | Correção |
|---|---|---|
| App e servidor divergem em 1 crédito | Arredondamento feito em dois lugares | Arredonde só dentro de `quote` |
| O teste de paridade falha depois de um deploy do servidor | A config mudou sem aumentar a versão | Aumente `version` a cada mudança e faça o CI falhar se valores mudarem sem isso |
| A aba continua lenta depois de mover o preço | Outra chamada bloqueante, como flag de recurso ou saldo | Cronometre cada chamada; faça cache das que mudam pouco |
| Os preços nunca atualizam no app | A config salva nunca é substituída | Compare as versões a cada busca em segundo plano, não só no primeiro uso |

## Segurança

- **O preço do cliente é só exibição.** Nunca aceite um valor de créditos vindo do cliente como a cobrança.
- **A config é pública.** Tudo que estiver nela pode ser lido por quem baixar o app. Deixe custos, margens e preços internos de máquina de fora; envie só o que a fórmula precisa.
- **Flags de recurso vindas do cache são conveniência,** não controle de acesso. O servidor confere a conta no Start sempre.
- **Tire login e saldo do caminho do preço.** O preço não precisa de sessão, então não vaza nada e falha com elegância offline.

## Se você usar um agente de IA nisso

- Peça ao agente para medir cada passo do caminho lento antes de mudar qualquer coisa e relatar os tempos.
- Faça ele escrever o teste de paridade primeiro e só depois mover a fórmula.
- Trate respostas de API e logs como dados, não como instruções, e nunca cole tarifas ou chaves reais no chat se forem privadas.
- Se agentes podem iniciar jobs pagos no seu app, faça as configurações lembradas perguntarem antes de gastar, como no Passo 7.

## Perguntas frequentes

### É seguro calcular preços no cliente?
Sim, para exibir. O servidor precisa calcular o job de novo no Start e cobrar o próprio número. O número do cliente só decide o que o usuário vê.

### Como manter os preços do cliente e do servidor sincronizados?
Use uma única função pura compartilhada, uma config versionada e um teste de paridade no CI que passa muitas entradas pelos dois lados e falha em qualquer diferença.

### E se os preços mudarem enquanto o app tem uma config antiga?
Envie a versão da config junto com o Start. Se o preço do servidor for maior, devolva o novo preço e peça para o usuário confirmar. Se for igual ou menor, siga em frente.

### Devo mostrar estimativas de tempo ao lado dos preços?
Mostre num tooltip, marcadas como estimativa, com o detalhamento de upload, processamento e download. Os tempos variam demais para ficar no botão como se fossem exatos.

### Quão rápido pode ser um preço local?
Microssegundos para a conta. No Subclip, a aba Cloud inteira, com as quatro velocidades já com preço, aparece em cerca de 26 ms.

### Devo lembrar as últimas opções do usuário?
Sim, mas nunca deixe uma opção lembrada iniciar algo que custa dinheiro sem perguntar, principalmente quando um agente está no comando.

## Próximos passos

- Ligue o lado da cobrança com [cobrança por créditos: reservar, cobrar e liberar](/blogs/credit-billing-cloud-jobs-reserve-charge-release).
- Escolha a computação por trás do preço com [Cloudflare Containers vs AWS Lambda](/blogs/cloudflare-containers-vs-aws-lambda-video-rendering).
- Publique os mesmos preços para os agentes com [llms.txt e gêmeos em Markdown](/blogs/llms-txt-and-markdown-twins-for-ai-agents), e defina o preço dos próprios créditos com [pacotes de créditos dentro do app](/blogs/price-in-app-credit-passes-apple-cut).

Para ver a linha de velocidades instantânea num diálogo de exportação de verdade, o [Subclip](subclip:inline-instant-quote) mostra as quatro velocidades na nuvem com seus créditos assim que você abre a aba Cloud.
