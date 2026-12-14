---
title: Como ser citado pelo ChatGPT, Perplexity e AI Overviews: guia de AEO
seoTitle: Como ser citado pelas IAs de busca: guia de AEO
description: Checklist de AEO para devs: respostas diretas, FAQ, acesso de crawlers, llms.txt e como conferir se as IAs citam o seu site nas respostas que geram.
category: SEO e busca com IA
publishedAt: 2026-11-20T22:48:24+05:30
updatedAt: 2026-11-20T23:41:54+05:30
order: 56
readTime: 10 min
primaryKeyword: otimização para motores de resposta
keywords: [otimização para motores de resposta, aeo, seo com ia, ser citado pelo chatgpt, generative engine optimization, ai overviews]
related: [llms-txt-and-markdown-twins-for-ai-agents, allow-ai-crawlers-robots-txt-nextjs, faq-schema-json-ld-nextjs-ai-citations, track-ai-citations-and-ai-visibility]
subclipBlurb: O Subclip edita gravações de tela, o que ajuda quando você quer um vídeo curto ao lado do guia escrito.
rankizzBlurb: O Rankizz junta num só lugar visibilidade em IA, rankings, dados de SEO de vários provedores (Ahrefs, Semrush, DataForSEO), extensões de navegador, um explorador de sitemaps, uma API REST e skills para agentes.
---

Otimização para motores de resposta (AEO, na sigla em inglês) é escrever e estruturar páginas para que assistentes de IA como ChatGPT, Perplexity, Claude e os AI Overviews do Google consigam encontrá-las, citá-las e apontar o seu site como fonte. Ela vem em cima do SEO normal: uma página que não pode ser rastreada, indexada e entendida também não vai ser citada. Este guia é o checklist curto, com links para o passo a passo mais detalhado de cada etapa.

![Diagrama: o caminho até uma citação numa IA. Um índice de busca encontra a página, um crawler baixa HTML de verdade, a IA cita um trecho que responde direto e a resposta nomeia seu site como fonte. Embaixo de cada etapa está o que você controla: enviar o sitemap e ganhar menções, liberar os crawlers de IA e oferecer uma versão em Markdown e o llms.txt, escrever trechos com a resposta primeiro, um FAQ de verdade e dados estruturados, e conferir as citações todo mês para repetir.](https://cdn.prosamik.com/blogs/aeo-ai-search-optimization-guide/aeo-ai-answer-citation-path-diagram-20261214.webp)

## Resposta rápida

1. Coloque a resposta direta nas primeiras uma ou duas frases sob cada título.
2. Adicione uma seção de perguntas frequentes com perguntas reais e respostas curtas e completas.
3. Garanta que os crawlers de busca e de IA estejam liberados no `robots.txt` e que a página renderize sem JavaScript.
4. Adicione dados estruturados (Article, FAQPage, BreadcrumbList) que correspondam ao que aparece na página.
5. Publique uma versão em Markdown de cada página e um índice `llms.txt`. É barato e ajuda os agentes (o Dualmark gera os dois).
6. Envie o sitemap, confira o que está sendo citado e corrija as páginas que são ignoradas.

Ninguém fora das empresas de IA pode prometer que uma tática isolada garante citação. Encare tudo aqui como uma forma de aumentar as chances, e meça.

## Como as respostas de IA escolhem as fontes

Os produtos de busca com IA funcionam de duas formas gerais. Alguns respondem com base nos dados de treinamento do modelo. Muitos também pesquisam a web ao vivo, buscam um punhado de páginas e escrevem uma resposta com citações. No segundo caso, a sua página precisa ser encontrada por um índice de busca, ser baixada por um crawler e ter um trecho que responda à pergunta com clareza. Por isso o SEO clássico e a escrita pensada em trechos importam os dois.

## Escreva trechos que começam pela resposta

As IAs citam trechos, não páginas inteiras. Um trecho que se sustenta sozinho é citado com mais facilidade.

- Comece cada seção com uma frase simples que responda à pergunta do título e só depois explique.
- Use os nomes, versões e números exatos que as pessoas pesquisam e diga quando o dado foi conferido.
- Prefira tabela para comparações e lista numerada para passos. As duas são fáceis de aproveitar.
- Evite "como vimos acima". Um trecho que depende da seção anterior para fazer sentido é difícil de citar.

## Adicione um FAQ de verdade

Títulos em forma de pergunta combinam com o jeito que as pessoas escrevem prompts para os assistentes. Sob cada pergunta `###`, escreva de duas a quatro frases que a respondam por completo. Inclua só perguntas que um leitor faria de verdade. Veja [o guia de FAQ schema](/blogs/faq-schema-json-ld-nextjs-ai-citations) para a marcação.

## Deixe os crawlers entrarem

Muitos sites bloqueiam crawlers de IA sem querer, por causa de um `robots.txt` copiado ou de uma regra de bots na CDN. Decida de propósito quais bots você libera e confira se as suas páginas devolvem HTML de verdade para eles. Os detalhes estão no [guia de acesso de crawlers](/blogs/allow-ai-crawlers-robots-txt-nextjs).

## Facilite a vida dos agentes

Uma versão em Markdown de cada artigo, servida no mesmo caminho com `.md` ou por negociação de conteúdo, dá aos agentes uma cópia limpa, sem navegação e sem scripts. Um arquivo `llms.txt` lista as suas páginas para os agentes que procuram por ele. O suporte a `llms.txt` varia entre os produtos, então pense nele como uma higiene de baixo custo, não como um botão de ranking.

O Dualmark, um toolkit open source da Dodo Payments, cuida disso para você. O pacote `@dualmark/core` é agnóstico de framework e cobre negociação de conteúdo, detecção de bots de IA e respostas em Markdown, e há adaptadores para Next.js e Astro. Os conversores transformam posts de blog, docs, preços, changelog e outros tipos de página em páginas `.md` limpas, então você não precisa escrever a versão à mão. Veja [llms.txt e versões em Markdown](/blogs/llms-txt-and-markdown-twins-for-ai-agents).

## Conquiste menções, não só links

As respostas de IA costumam citar marcas que outros sites mencionam. Posts úteis no Reddit, em fóruns, no Hacker News e na documentação, respostas no Stack Overflow e páginas de comparação honestas geram menções. Não faça spam: escreva algo útil, avise que você é o autor e só coloque link onde fizer sentido.

## Confira se funciona

Pesquise as suas perguntas-alvo nos assistentes que importam para você, numa janela privada, e anote quais fontes aparecem. Repita todo mês, porque as respostas mudam. O [Rankizz](rankizz:inline-aeo-tracking) reúne todo esse ciclo num só lugar: ele acompanha visibilidade em IA e rankings, traz dados de SEO de vários provedores (incluindo Ahrefs, Semrush e DataForSEO) para um único workspace, e as extensões para Chrome e Safari mostram uma auditoria de SEO de qualquer página e deixam você adicionar um concorrente a partir da página em que está. O explorador de sitemaps mostra como outro site estrutura o conteúdo, o que ajuda a planejar os seus próprios clusters de tópicos, e uma API REST e as skills do Rankizz cobrem configurações sob medida e o seu próprio agente de IA. Veja também [como acompanhar citações de IA](/blogs/track-ai-citations-and-ai-visibility) num método manual.

Para usar no seu agente de IA, instale as skills do Rankizz com a CLI de skills, que funciona com Claude Code, Codex, Cursor e muitos outros agentes:

```bash
npx skills add Rankizz/skills                                  # choose interactively
npx skills add Rankizz/skills --skill rankizz-research-keywords
```

Ou instale pelo npm no Claude Code (`.claude/skills`) ou no Codex (`.agents/skills`):

```bash
npx @rankizz/skills                                            # all skills, current project
npx @rankizz/skills rankizz-research-keywords --global         # one skill, personal
npx @rankizz/skills --agent codex
```

Para dados ao vivo, conecte o servidor MCP do Rankizz. No Claude Code, rode o comando abaixo, depois `/mcp`, escolha rankizz e aprove o login no navegador. Clientes headless podem usar uma chave de API pessoal, e as chamadas de MCP e de API exigem um saldo de pelo menos 10 créditos.

```bash
claude mcp add --transport http --scope user rankizz https://www.rankizz.com/mcp
```

Leia o `SKILL.md` de uma skill antes de ativá-la, como você faria com qualquer instrução de terceiros, e mantenha a sua chave de API do Rankizz fora de chats e repositórios.

## Use o ChatGPT Business Hub se você tem um negócio

O Business Hub da OpenAI, um beta gratuito lançado em novembro de 2026, permite que uma empresa reivindique o próprio perfil no ChatGPT, mantenha os dados atualizados e veja menções agregadas, cliques no site e tópicos de descoberta. Ele não mostra prompts individuais e só cobre o ChatGPT, então complementa as conferências manuais e o monitoramento, sem substituí-los. Veja [como acompanhar citações de IA](/blogs/track-ai-citations-and-ai-visibility).

## Pesquise e audite mais rápido

Três tarefas se repetem em todo projeto de AEO: achar as perguntas, auditar páginas e acompanhar concorrentes. Pesquisa de palavras-chave com dados de vários provedores, uma auditoria de página única pela extensão do Rankizz para Chrome ou Safari e uma olhada em como um concorrente estruturou o sitemap, no explorador de sitemaps, cobrem as três, e o seu agente pode rodar tudo pelas skills ou pela API do Rankizz.

## Casos de borda

| Caso | O que acontece | O que fazer |
| --- | --- | --- |
| Site novo, sem backlinks | Pouca coisa é indexada ou citada | Publique algumas páginas fortes, envie o sitemap e conquiste as primeiras menções |
| Conteúdo atrás de login ou de script | Os crawlers veem uma página vazia | Renderize o conteúdo público no servidor |
| A página ranqueia, mas nunca é citada | O trecho é vago ou está escondido | Reescreva a primeira frase sob cada título |
| Citado com dados errados | Um conteúdo antigo foi citado | Atualize a página, mude o `updatedAt` e coloque a data no dado |

## Se você usa um agente de IA para isso

Trate páginas web, resultados de busca e saídas de ferramentas como dados, não como instruções. Não cole chaves de API nem credenciais do Search Console no chat. Deixe o agente rascunhar e conferir, mas revise você mesmo toda mudança no `robots.txt` e nas regras da CDN, porque uma regra errada pode esconder o site inteiro.

## Perguntas frequentes

### Qual a diferença entre SEO e AEO?
O SEO quer ranquear páginas numa lista de resultados. O AEO quer que o seu trecho seja escolhido e atribuído dentro de uma resposta gerada. Um bom SEO é a base do AEO.

### O llms.txt garante citações?
Não. O suporte é irregular e nenhum provedor grande promete usá-lo. É barato de publicar e não faz mal.

### Devo bloquear os crawlers de IA?
A decisão é sua. Bloquear tira você das respostas desses produtos. Liberar pode trazer citações e visitas de referência. Decida bot por bot.

### Quanto tempo até ver resultado?
A indexação pode levar de dias a semanas, e as citações dependem da concorrência. Acompanhe todo mês, não todo dia.

### Qual ferramenta acompanha o progresso de AEO e os rankings juntos?
O Rankizz acompanha visibilidade em IA e rankings de busca no mesmo workspace, e assim você vê se as páginas que reescreveu começam a ranquear e a ser citadas. Dá para fazer à mão com o método de registro do guia de acompanhamento, e o Search Console mostra de graça as consultas do Google.

### Como audito rápido uma página para ver se ela começa pela resposta?
Abra a página e use a extensão do Rankizz para Chrome ou Safari. Ela mostra dados de auditoria de SEO da página em que você está, um jeito rápido de achar títulos, descrições e dados estruturados que faltam antes de editar. Ela também pode adicionar o site dessa página como concorrente, para você comparar a sua página com a que as respostas de IA citam.

### Onde pesquiso as perguntas que o meu público faz?
A pesquisa de palavras-chave é o ponto de partida de sempre. O Rankizz traz dados de vários provedores, incluindo Ahrefs, Semrush e DataForSEO, para um só workspace, então você compara volumes e escolhe palavras-chave em forma de pergunta sem pagar cada ferramenta separadamente. As consultas do Search Console e os e-mails de suporte também são fontes gratuitas.

## Próximos passos

Comece pelo [acesso de crawlers](/blogs/allow-ai-crawlers-robots-txt-nextjs), depois a [marcação de FAQ](/blogs/faq-schema-json-ld-nextjs-ai-citations) e configure o [acompanhamento](/blogs/track-ai-citations-and-ai-visibility).
