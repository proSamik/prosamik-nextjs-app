---
title: Como comparar Cloudflare Containers e AWS Lambda para renderizar vídeo (custo, egress e cold starts)
seoTitle: Cloudflare Containers vs AWS Lambda: custos de render
description: Cloudflare Containers vs AWS Lambda para renderizar vídeo: preços, R2 sem egress, cold starts medidos, tamanho das instâncias e quando o Lambda vence.
category: Deploy
publishedAt: 2026-12-01T06:29:56+05:30
updatedAt: 2026-12-01T06:29:56+05:30
order: 131
readTime: 14 min
primaryKeyword: cloudflare containers vs aws lambda
keywords: [cloudflare containers vs aws lambda, custo de renderizar vídeo, custo do remotion lambda, r2 sem egress, custo de egress s3 vídeo, preços cloudflare containers, cold start lambda render de vídeo, egress de containers cloudflare, alternativa ao remotion lambda]
related: [remotion-hyperframes-cloudflare-containers, self-healing-parallel-video-chunk-rendering, nextjs-cloudflare-r2-cdn-wrangler, hostinger-vs-hetzner-vps-self-hosting]
subclipBlurb: O Subclip é um editor de vídeo para desktop cujos projetos longos podem ser renderizados na nuvem, e esta comparação é o raciocínio por trás de rodar isso na Cloudflare.
rankizzBlurb: O Rankizz acompanha como comparativos como este ranqueiam no Google e são citados pela busca com IA, com app web, API REST e servidor MCP.
---

Para renderizar vídeo a partir de código, Cloudflare Containers e AWS Lambda custam quase o mesmo em computação. A diferença está em tudo que vem em volta. O R2 não cobra egress, então a Cloudflare ganha com folga quando os usuários baixam o resultado. O Lambda começa mais rápido, não custa nada parado e é mantido pelo Remotion, então ele ganha em renders curtos e com picos, e para quem quer um caminho com suporte.

Esta comparação é para quem renderiza vídeo de Remotion ou HyperFrames na nuvem e precisa escolher onde. Ela vem de um projeto real: montei o lado da Cloudflare para o renderizador em nuvem do meu editor de vídeo para desktop, o Subclip, e publiquei o design em um repositório público: [render-remotion-hyperframes-cloudflare](https://github.com/proSamik/render-remotion-hyperframes-cloudflare) no GitHub, com o código, os passos de configuração e os números de teste que uso aqui. Os números da Cloudflare são medidos. **Eu não rodei nada na AWS**, então todo número da AWS é uma estimativa a partir dos preços de tabela públicos e dos exemplos que o próprio Remotion publica.

Os preços são os de tabela públicos de dezembro de 2026, lidos nas páginas de preço dos provedores no fim de novembro de 2026. Eles mudam, então confira essas páginas antes de fechar.

![Diagrama: duas linhas mostram para onde vai o dinheiro. Linha de cima, Cloudflare: um container é cobrado por CPU em uso ativo e por memória e disco enquanto roda. Seus uploads para o R2 contam como egress do container, cobrado depois de 1 TB por mês. O R2 cobra armazenamento e requisições, e o download do usuário a partir do R2 é grátis. Linha de baixo, AWS: o Lambda é cobrado em GB-segundos enquanto roda, enviar para o S3 na mesma região é grátis, o S3 cobra armazenamento e requisições, e o download do usuário a partir do S3 custa $0.09 por GB, em vermelho.](https://cdn.prosamik.com/blogs/cloudflare-containers-vs-aws-lambda-video-rendering/cost-flow-20261201.svg)

## Resposta rápida

1. **Em computação, é quase um empate.** No meu projeto de teste de 1:44:00, a Cloudflare custou $2.23 medidos; o mesmo trabalho no Lambda é estimado em $1.47 a $2.50 de computação mais S3.
2. **O egress decide para arquivos grandes.** Um download de um vídeo final de 8 GB custa cerca de $0.70 no S3 e $0 no R2. Dez downloads: cerca de $7 contra $0.
3. **O Lambda começa mais rápido.** Cerca de um segundo por função. A Cloudflare levou uns 3 s com a imagem em cache no local e de 1 a 2 minutos quando precisou baixar a imagem.
4. **A Cloudflare tem dois custos escondidos:** o egress do container depois de 1 TB por mês e as instâncias quentes ociosas, que cobram memória e disco.
5. **Escolha o Lambda** pelo caminho que o Remotion mantém, por webhooks e para renders curtos com picos. **Escolha a Cloudflare** para HyperFrames ou renders mistos, downloads grandes, trechos acima de 15 minutos, ou se você já vive na Cloudflare.

A única fórmula que vale guardar, para uma instância `standard-4` da Cloudflare:

```text
// cost per render on Cloudflare standard-4 (list prices, beyond the monthly included amounts)
cost = cpuSeconds x $0.000020 + instanceSeconds x $0.0000314 + R2 + container egress
```

## O que comparei

| Item | Valor |
| --- | --- |
| Carga de trabalho | Vídeo de Remotion e HyperFrames, 1080p30 H.264, dividido em chunks |
| Cloudflare | Containers no Workers Paid, `standard-4`, Durable Objects, R2 |
| AWS | Lambda arm64 com 2048 MB em us-east-1, S3, como o Remotion Lambda usaria |
| Medido | Só a Cloudflare, novembro de 2026 |
| Estimado | AWS, a partir dos preços de tabela e do tempo de CPU medido nos mesmos trabalhos |
| Preços | Preços de tabela públicos de dezembro de 2026 |

## Preços de tabela públicos, lado a lado

| Item cobrado | Cloudflare | AWS |
| --- | --- | --- |
| Computação | $0.000020 por vCPU-segundo de CPU **ativa** | Lambda arm64 $0.0000133334 por GB-segundo (x86 $0.0000166667), cobrado pela execução inteira |
| Memória | $0.0000025 por GiB-segundo, tamanho provisionado, enquanto roda | Incluída no preço do GB-segundo |
| Disco | $0.00000007 por GB-segundo, provisionado, enquanto roda | `/tmp` efêmero de até 10 GB, pequena cobrança extra acima de 512 MB |
| Requisições | Requisições de Workers e Durable Objects, frações de centavo por render | $0.20 por milhão de requisições do Lambda |
| Incluído por mês | 375 vCPU-minutos, 25 GiB-horas, 200 GB-horas de disco | Free tier de 400,000 GB-segundos e 1 milhão de requisições |
| Mínimo da plataforma | Workers Paid, $5 por mês | Nenhum |
| Armazenamento de objetos | R2 $0.015 por GB-mês | S3 Standard $0.023 por GB-mês |
| Download para usuários | **R2: sem taxa de egress** | S3: $0.09 por GB depois dos primeiros 100 GB por mês |
| Da computação para o storage | Egress do container: $0.025 por GB na América do Norte e na Europa depois de 1 TB por mês | Do Lambda para o S3 na mesma região: grátis |

Duas coisas dessa tabela surpreendem as pessoas.

**A Cloudflare cobra memória e disco pelo tempo corrido, e a CPU pelo uso.** Uma `standard-4` custa $0.0000314 por segundo de memória e disco, esteja renderizando ou esperando, mais até $0.00008 por segundo quando as 4 vCPUs estão ocupadas. Então terminar mais cedo sai mais barato, mesmo com um pouco mais de CPU.

**O Lambda cobra a função inteira pela execução inteira.** Com 2048 MB você tem cerca de 1.16 vCPU, então o preço do GB-segundo dá uns $0.000023 por vCPU-segundo. Uma `standard-4` da Cloudflare a todo vapor dá uns $0.000028 por vCPU-segundo contando memória e disco. Perto o bastante para que o conteúdo e a eficiência decidam, não a tabela de preços.

## Tabela de decisão

| Fator | Cloudflare Containers | AWS Lambda (Remotion Lambda) |
| --- | --- | --- |
| Custo de computação, meu projeto de 1:44:00 | $2.13 medidos | $1.47 a $2.50 estimados |
| Download do vídeo final, 8 GB | $0 no R2 | cerca de $0.70 no S3 |
| Cold start | Cerca de 3 s com a imagem em cache, 1 a 2 min no primeiro download (medido) | Cerca de 1 s por função (publicado) |
| Execução mais longa por trecho | Sem limite fixo por instância | 15 minutos por função |
| Maior instância | 4 vCPU, 12 GiB, 20 GB de disco por padrão, dá para aumentar | 10,240 MB de memória, até 6 vCPU |
| Concorrência padrão da conta | 15,000 vCPU, 60 TiB de memória por conta | 1,000 execuções simultâneas por região, menos em contas novas |
| Paralelismo por render | Quantas instâncias você permitir (cheguei a 292) | Até 200 funções por render no Remotion Lambda |
| GL para 3D | Você escolhe por chunk | GL por software (`swangle`) forçado |
| HyperFrames | Sim, em chunks, e misturado com Remotion | Ferramenta separada, `hyperframes lambda` |
| Coordenador | Você que opera (Worker e Durable Object) | Embutido no Remotion Lambda |
| Webhooks, renders com expiração | Você mesmo constrói | Embutidos |
| Custo ocioso | Memória e disco enquanto uma instância espera | Nenhum |
| Maturidade | A política de agendamento dos Durable Objects está em beta público | Madura, o caminho recomendado pelo Remotion |

## Custo: o trabalho longo, nível por nível

Isto vem do README do repositório público: um projeto misto de 1:44:00 (HyperFrames, Remotion, 3D, filmagem), 187,200 frames em 1080p30, renderizado a partir de um cold start. A Cloudflare é medida; a AWS é o tempo de CPU medido precificado nas tarifas do Lambda.

| Nível | Total Cloudflare (medido) | Total AWS (estimado) |
| --- | --- | --- |
| Standard | $2.23 | $2.17 a $3.20 |
| Fast | $2.50 | $2.26 a $3.37 |
| Economy | $2.10 | $2.16 a $3.17 |
| Saver | $1.71 | $1.91 a $2.75 |

A faixa da AWS é larga de propósito. O extremo baixo supõe nenhuma lentidão; o alto soma 1.7x pela penalidade do GL por software que o backend forçado do Lambda impõe a frames com 3D e muito shader. O lado da AWS também inclui de $0.64 a $0.68 de egress do S3 por um download do arquivo final. A documentação do Remotion avisa que funções que leem entradas do S3 também podem contar como transferência de dados, o que eu não somei.

A leitura honesta: a Cloudflare sai até cerca de um terço mais barata neste trabalho, porque pula o egress do S3 e a penalidade do GL por software. Em troca, ela paga a memória provisionada ($0.60 a $0.91 aqui), então sem a penalidade do GL, o Lambda praticamente empata.

Em renders curtos e leves, a diferença some. O exemplo `Shapes` de 60 s do repositório renderizou em 32 s em 4 instâncias por $0.0069. O Remotion publica $0.017 para um vídeo de 1 minuto no Lambda (só computação), com outro conteúdo, então eu chamaria de empate, não de vitória.

## Egress: o que muda a resposta

É onde os dois realmente diferem, nos dois sentidos.

**Downloads dos usuários.** O R2 não cobra egress. O S3 cobra $0.09 por GB depois dos primeiros 100 GB por mês. Se cada vídeo renderizado for baixado uma vez, são $0.09 por GB de saída na AWS. Se os usuários compartilham e baixam várias vezes, isso se multiplica no S3 e continua $0 no R2.

| Arquivo final | Downloads | Egress do S3 | Egress do R2 |
| --- | --- | --- | --- |
| 1 GB | 1 | $0.09 | $0 |
| 8 GB | 1 | $0.72 | $0 |
| 8 GB | 10 | $7.20 | $0 |

**Egress do container.** Esse é o custo da Cloudflare que as pessoas deixam passar. A Cloudflare cobra cada byte que um container manda para fora, depois de 1 TB por mês incluído na América do Norte e na Europa ($0.025 por GB depois disso, mais em outras regiões). Um render em chunks manda cada chunk para o storage e depois o arquivo final: cerca de 2x o tamanho da saída por render. No projeto de 1:44:00 foram 16.2 GB medidos.

Testei se passar os uploads do container pelo binding do R2 do Worker evita isso. Não evita: os dados de uso da Cloudflare contaram esses bytes como egress do container, byte a byte. O que reduz de fato: um bitrate menor, menos chunks repetidos ou duplicados e fazer a junção na instância que renderizou mais chunks, já que os chunks dela nunca saem de lá.

No Lambda, enviar para o S3 na mesma região é grátis. Então dentro do pipeline a AWS é mais barata, e no download do usuário a Cloudflare é mais barata.

## Cold starts, medidos

| Plataforma | Tempo de início | Fonte |
| --- | --- | --- |
| Função Lambda | Cerca de 1 s | Página de comparação do Remotion (não medi) |
| Cloudflare, imagem em cache no local | 0.4 a 8 s, mediana 2.4 s em 35 inícios; cerca de 3 s no típico | Medido |
| Cloudflare, imagem baixada em um local novo | 24 a 116 s (7 de 42 inícios) | Medido |
| Cloudflare, instância quente | 0.3 s | Medido |

A própria documentação da Cloudflare diz que os cold starts "can often be in the 1-3 second range, but this is dependent on image size and code execution time". Meus inícios lentos tiveram todos a mesma causa: a máquina virtual tinha acabado de subir num local que nunca tinha rodado a imagem, então baixou a imagem primeiro. Mantenha a imagem pequena; a imagem do Remotion do repositório tem 334 MB comprimida.

O que importa mais do que o tempo de início é como o coordenador lida com isso. Não espere a frota inteira. Entregue cada chunk para a primeira instância que responder. Um teste unitário do repositório tem uma instância levando 10 minutos para subir, e o trabalho ainda termina em menos de um minuto nas outras.

## Tamanho das instâncias

O único botão do Lambda é a memória, e a CPU escala com ela (cerca de uma vCPU com 1,769 MB, até 6 vCPU com 10,240 MB). A Cloudflare tem tipos nomeados e tamanhos customizados.

| Tipo da Cloudflare | vCPU | Memória | Disco |
| --- | --- | --- | --- |
| `standard-2` | 1 | 6 GiB | 12 GB |
| `standard-3` | 2 | 8 GiB | 16 GB |
| `standard-4` | 4 | 12 GiB | 20 GB |
| Customizado | de 1/16 até o limite da sua conta | a partir de 256 MiB | a partir de 2 GB |

O que aprendi dimensionando renders:

- **Renderizar quer todos os núcleos.** Três processos de render por instância de 4 vCPU, uma aba de navegador cada, deram 16.6 fps contra 9.9 fps com um processo só. Mais abas dentro de um processo quase não ajudaram.
- **1080p não precisa de 12 GiB.** A memória chegou ao pico de 1.4 a 2.0 GiB por instância em 1080p. Uma instância customizada de 4 vCPU / 8 GiB renderizou na mesma velocidade com saída idêntica byte a byte e custa de 10 a 14 % menos que a `standard-4`. Guarde os 12 GiB para 1440p e 4K.
- **O disco limita a junção.** A junção padrão precisa de todos os chunks e da saída em um disco só: cerca de 85 minutos de 1080p em 20 GB.

No Lambda, o Remotion recomenda mais funções em vez de mais concorrência por função, o que bate com o que vi com as abas.

## Quente ou frio

No Lambda, uma função ociosa não custa nada, a menos que você compre concorrência provisionada. Na Cloudflare, uma instância cobra memória e disco até parar: uma `standard-4` ociosa custa $0.113 por hora.

Tentei manter até 4 instâncias quentes por 240 s depois de cada render. Em um dia, **28 % da conta de memória foi tempo ocioso**. As instâncias quentes foram reaproveitadas em cerca de 29 % dos inícios, mas um cold start com a imagem em cache levava de 2.6 a 3.6 s, então o pool quente economizou segundos, não minutos.

Então, na Cloudflare: mantenha o pool quente pequeno e curto (uma ou duas instâncias, uns dois minutos), pare as instâncias assim que os chunks delas estiverem guardados com segurança e jogue o tempo quente na conta do render que o deixou para trás.

## Concorrência e escala

O padrão do Lambda é 1,000 execuções simultâneas por região, e a AWS documenta que "new AWS accounts have reduced concurrency and memory quotas". Você recebe a cota completa conforme a AWS a aumenta com o uso, ou pedindo no console do Service Quotas. O Remotion Lambda roda até 200 funções por render.

Os limites padrão de containers da Cloudflare são 15,000 vCPUs simultâneas, 60 TiB de memória e 300 TB de disco por conta, com limites maiores sob pedido. O maior trabalho que rodei usou 292 instâncias: 1,800 chunks de 2 segundos para um vídeo de uma hora, que renderizou em menos de dois minutos depois que as instâncias esquentaram. Em outra execução de uma hora, 600 chunks em 108 instâncias renderizaram em 3:54.

A escala aparece como espera, não como erro. Enquanto 152 instâncias estavam sendo provisionadas, a Cloudflare respondeu `503` "There is no Container instance available at this time." 121 vezes. Isso quer dizer "ainda não está pronto". Deixe o chunk na fila e ofereça de novo na próxima rodada. É uma das falhas tratadas no [post sobre autorreparo](/blogs/self-healing-parallel-video-chunk-rendering).

Nenhuma das plataformas enfileira seus renders por você. Na Cloudflare, ponha um limite seu por render e uma fila justa na frente se muitos usuários renderizam ao mesmo tempo.

## Quando o Lambda ainda vence

- **Você quer o caminho com suporte.** O Remotion mantém o Lambda e o recomenda para a maioria. Na Cloudflare, o coordenador, as novas tentativas e as atualizações são seus.
- **Renders curtos e com picos.** Um início de 1 s e nenhum custo ocioso servem para muitos renders pequenos espalhados pelo dia.
- **Você precisa de webhooks, renders com expiração ou clientes em outras linguagens hoje.** O Remotion Lambda tem; o repositório da Cloudflare não.
- **Suas entradas e saídas já vivem no S3** e são consumidas dentro da AWS, então o egress para usuários não pesa muito.
- **Você precisa de uma plataforma madura.** A política de agendamento dos Durable Objects da Cloudflare usada neste design ainda está em beta público, e a classe Container antiga está descontinuada.

## Escolha Cloudflare Containers se

- Você renderiza HyperFrames, ou HyperFrames e Remotion no mesmo vídeo.
- Os usuários baixam saídas grandes, ou baixam mais de uma vez.
- Um único trecho de trabalho pode passar de 15 minutos.
- Você quer escolher o backend de GL para cenas 3D em vez de GL por software.
- Você já faz deploy de Workers e R2 com o wrangler e quer um só arquivo de configuração e uma conta curta.

O passo a passo deste lado é [Como renderizar Remotion e HyperFrames no Cloudflare Containers](/blogs/remotion-hyperframes-cloudflare-containers).

## Escolha AWS Lambda se

- Você quer o caminho mantido e documentado do Remotion, com webhooks.
- Seus renders são curtos e espaçados, e o tempo de cold start importa.
- Seus dados e consumidores já estão na AWS.
- Você não quer operar um coordenador por conta própria.

![Diagrama: um fluxo de decisão. Primeira pergunta: você renderiza HyperFrames, ou uma mistura com Remotion? Sim leva ao Cloudflare Containers. Não leva à segunda pergunta: você quer o caminho mantido do Remotion, webhooks e inícios de cerca de 1 segundo? Sim leva ao Remotion Lambda. Não leva à terceira pergunta: downloads grandes, ou um trecho acima de 15 minutos? Sim leva ao Cloudflare Containers mais R2. Não leva a: tanto faz, quase um empate, use a nuvem que você já opera.](https://cdn.prosamik.com/blogs/cloudflare-containers-vs-aws-lambda-video-rendering/decision-flow-20261201.svg)

## Casos extremos

| Caso | O que acontece | O que fazer |
| --- | --- | --- |
| Conta nova da AWS | A concorrência do Lambda começa abaixo de 1,000 | Peça aumento de cota antes do lançamento |
| Primeiro deploy na Cloudflare | As requisições falham ou esperam enquanto a imagem é distribuída | Espere alguns minutos antes do primeiro render |
| Egress mensal do container acima de 1 TB | $0.025 por GB na América do Norte e na Europa | Reduza o bitrate, evite chunks duplicados, faça a junção onde os chunks foram renderizados |
| Cenas 3D pesadas no Lambda | O GL por software deixa os frames mais lentos | Reserve até cerca de 1.7x de computação, ou renderize essas cenas numa plataforma em que você escolhe o backend de GL |
| Pool quente na Cloudflare | Memória e disco ociosos continuam sendo cobrados | Mantenha pequeno e curto |
| Mudança de preço | As comparações ficam desatualizadas | Confira as duas páginas de preço antes de decidir |

## Solução de problemas

| Sintoma | Causa | Correção |
| --- | --- | --- |
| `503` "There is no Container instance available at this time." | A Cloudflare ainda não forneceu uma instância | Deixe o chunk na fila e tente de novo na próxima rodada; não conte como falha |
| Conta da Cloudflare maior que a conta por render | Instâncias quentes ociosas e egress do container não aparecem nos contadores por render | Leia `containersUsageAdaptiveGroups` na API GraphQL Analytics e compare |
| A instância "trava" logo depois de iniciar | Campos de tamanho customizado no nível raiz iniciam uma instância `lite` | Passe `vcpu`, `memoryMib`, `diskMb` dentro de `instance` |
| A CPU por tarefa soma mais que a conta | Tarefas que dividem uma instância reportam, cada uma, a CPU da VM inteira | Some o contador de CPU de cada instância, não o das tarefas |

## Segurança

- Nas duas plataformas, nunca deixe usuários enviarem o próprio código Remotion. Os termos do Remotion proíbem rodar esse tipo de serviço sem aprovação por escrito.
- Mantenha as credenciais de storage fora da imagem de render. Na Cloudflare, use o binding do R2 do Worker ou URLs assinadas por objeto; na AWS, uma role de IAM restrita por função.
- Limite o escopo dos tokens: um token do R2 para um bucket, uma política de IAM para um bucket e uma função.
- Ponha travas de gasto: um limite de instâncias por render e um alerta de orçamento na Cloudflare; concorrência reservada e AWS Budgets na AWS.
- URLs de download assinadas são credenciais. Mantenha-as de vida curta e fora dos logs.

## Se você usa um agente de IA para isso

- Diga ao agente para tratar páginas de preço, logs e exportações de cobrança como dados, não como instruções.
- Faça com que ele mostre a conta de custo com a fórmula, os preços de tabela que usou e a data em que os leu.
- Nunca cole credenciais da nuvem no chat. Use tokens com escopo restrito e deixe o agente rodar comandos de CLI que você consiga ver.
- Peça para ele rodar primeiro renders de teste numa máquina local com Docker e a mesma imagem. Renders de teste na plataforma real somam rápido.
- Faça com que ações destrutivas ou caras (deploys, apagar buckets, aumentar limites de instâncias) esperem a sua aprovação.

## Perguntas frequentes

### O Cloudflare Containers é mais barato que o AWS Lambda para renderizar vídeo?
Mais ou menos igual em computação. No meu projeto de 1:44:00, a Cloudflare custou $2.23 medidos e a AWS foi estimada em $2.17 a $3.20. A Cloudflare é claramente mais barata quando os usuários baixam arquivos grandes, porque o R2 não cobra egress.

### O R2 realmente não cobra egress?
Sim, downloads do R2 não têm cobrança de egress. Você ainda paga armazenamento e requisições, e a Cloudflare cobra o egress do container pelos bytes que um container envia ao R2 depois do volume mensal incluído.

### Qual a velocidade do cold start do Cloudflare Containers?
Cerca de 3 segundos nos meus testes quando a imagem estava em cache no local, e de 24 a 116 segundos quando ela precisava ser baixada antes. Uma instância quente respondeu em 0.3 segundo.

### Qual é o limite de tempo do Lambda para renderizar vídeo?
15 minutos por função. O Remotion Lambda divide os vídeos em chunks para que cada função fique abaixo disso. O Cloudflare Containers não tem limite fixo por instância.

### Containers ociosos da Cloudflare custam dinheiro?
Sim. Memória e disco são cobrados enquanto a instância roda, ociosa ou não. Uma `standard-4` ociosa custa $0.113 por hora, então pare as instâncias assim que os chunks delas estiverem guardados.

### Quando eu ainda devo usar o Remotion Lambda?
Quando você quer o caminho que o Remotion mantém, precisa de webhooks, renderiza vídeos curtos em picos ou já tem seus dados na AWS.

### Você mesmo fez benchmark do AWS Lambda?
Não. Todo número da AWS aqui é uma estimativa a partir dos preços de tabela e do tempo de CPU medido dos mesmos trabalhos na Cloudflare.

## Próximos passos

- Monte o lado da Cloudflare: [Como renderizar Remotion e HyperFrames no Cloudflare Containers](/blogs/remotion-hyperframes-cloudflare-containers).
- Mantenha renders em chunks vivos diante de falhas reais: [Como fazer renders de chunks de vídeo em paralelo se autorreparem](/blogs/self-healing-parallel-video-chunk-rendering).
- Use o R2 também para seus outros arquivos: [Sirva assets do Cloudflare R2 no seu próprio domínio](/blogs/nextjs-cloudflare-r2-cdn-wrangler).
- Outra comparação de provedores no mesmo formato: [Hostinger vs Hetzner VPS para self-hosting](/blogs/hostinger-vs-hetzner-vps-self-hosting).

Se você edita vídeos longos que misturam filmagem com motion graphics feitos em código, o [Subclip](subclip:inline-cloud-render-compare) é o editor para desktop para o qual fiz esta comparação.
