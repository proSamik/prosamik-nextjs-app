---
title: Como acompanhar citações de IA e a visibilidade do seu site no ChatGPT e no Perplexity
seoTitle: Como acompanhar citações e visibilidade em buscas com IA
description: Método manual e automático para saber se ChatGPT, Perplexity e AI Overviews do Google citam seu site, com lista de prompts e modelo de registro.
category: SEO e busca com IA
publishedAt: 2026-11-20T22:50:29+05:30
updatedAt: 2026-11-20T23:40:59+05:30
order: 60
readTime: 9 min
primaryKeyword: acompanhar citações de ia
keywords: [acompanhar citações de ia, visibilidade em ia, monitoramento de busca com ia, citações do chatgpt, citações do perplexity, tráfego de referência de ia]
related: [aeo-ai-search-optimization-guide, allow-ai-crawlers-robots-txt-nextjs, google-search-console-sitemap-nextjs]
subclipBlurb: O Subclip grava e edita demos de tela, o que ajuda quando você guarda uma resposta de IA como evidência para um relatório.
rankizzBlurb: O Rankizz faz checagens de visibilidade em IA e acompanhamento de posições, reúne dados do Ahrefs, Semrush e DataForSEO, e oferece explorador de sitemaps, API REST e skills para agentes.
---

Visibilidade em IA é a frequência com que um assistente de IA menciona sua marca ou cita suas páginas quando alguém pergunta sobre o seu assunto. Diferente das posições no Google, não existe um relatório público único, então você mede fazendo as perguntas você mesmo e olhando o tráfego que chega de produtos de IA. Este guia mostra um método que funciona à mão e onde a automação ajuda.

![Diagrama: Um ciclo de cinco passos. 1, uma lista de 20 a 50 perguntas reais de clientes. 2, rodar nos assistentes sem login e mais de uma vez. 3, registrar cada resposta como menção, link ou outro site citado no seu lugar. 4, ler as fontes citadas e olhar o tráfego de referência vindo de IA. 5, ajustar páginas, repetir num cronograma e comparar sua fatia, e recomeçar todo mês. Embaixo, o Rankizz automatiza as rodadas e o ChatGPT Business Hub mostra menções, cliques e temas, só do ChatGPT.](https://cdn.prosamik.com/blogs/track-ai-citations-and-ai-visibility/ai-citation-tracking-loop-diagram-20261214.webp)

## Resposta rápida

1. Escreva de 20 a 50 perguntas reais dos seus clientes.
2. Rode cada uma nos assistentes que importam para você, sem login e em uma sessão limpa.
3. Anote se você foi mencionado, citado com link ou ficou de fora, e quem foi citado no seu lugar.
4. Confira no seu analytics o tráfego de referência vindo de produtos de IA.
5. Repita com uma frequência fixa e compare.

## Passo 1: monte a lista de prompts

Tire perguntas das consultas do Search Console, de e-mails de suporte, de threads de fóruns e do FAQ das suas próprias páginas. Misture formatos: "o que é", "como eu faço", "melhor X para Y", "X vs Y". Mantenha a linguagem natural, porque os assistentes respondem a linguagem natural.

## Passo 2: rode e registre

As respostas variam entre execuções e por localização, então rode cada prompt mais de uma vez e anote a data. Use este registro:

| Data | Prompt | Assistente | Mencionado | Com link | Citado no lugar | Notas |
| --- | --- | --- | --- | --- | --- | --- |
| 2026-11-19 | how to self host X | Assistant A | sim | sim | Site B, Site C | Citou minha tabela |

Uma planilha compartilhada basta. Conte em que porcentagem dos prompts você aparece e acompanhe esse número ao longo do tempo, em vez de reagir a uma única execução.

## Passo 3: leia as fontes

Quando uma resposta lista fontes, abra todas. Veja o que as páginas citadas têm em comum: uma primeira frase direta, uma tabela comparativa, datas recentes, dados originais. Essa é a sua checklist de edição. Veja [o guia de AEO](/blogs/aeo-ai-search-optimization-guide).

## Passo 4: procure tráfego de referência

No seu analytics, filtre os referrers pelos domínios de produtos de IA e as sessões cuja origem é um assistente. Os referrals são só parte do quadro, já que muitas respostas são lidas sem clique, então trate o tráfego como um piso, não como a medida completa. Marque com parâmetros UTM os links que você controla quando for compartilhá-los.

## Passo 4b: use o ChatGPT Business Hub

Em novembro de 2026 a OpenAI lançou o Businesses no ChatGPT como beta gratuito, com o Business Hub como painel. Uma empresa pode reivindicar seu perfil, manter os dados em dia e ver dados agregados da sua atividade no ChatGPT: menções, cliques no site e temas de descoberta, que são os assuntos comuns das conversas que citam o seu site. Para negócios locais, conta como menção quando o ChatGPT mostra sua listagem para um local, mesmo que ninguém abra.

Limites que vale conhecer: você não vê prompts nem conversas individuais, os números só aparecem depois que a atividade passa de um limite mínimo de relatório (empresas pequenas ou novas podem ver tudo em branco), e os critérios e as regiões disponíveis ainda são reportados de formas diferentes. Reivindicar o perfil não garante mais visibilidade. Veja o anúncio da OpenAI para as regras atuais. Ele cobre só o ChatGPT, então continue acompanhando os outros assistentes por conta própria.

## Passo 5: automatize

As checagens manuais não escalam além de algumas dezenas de prompts. O [Rankizz](rankizz:inline-ai-visibility-check) consegue rodar um conjunto de prompts de forma agendada e guardar quais fontes foram citadas. Ele também junta dados de vários provedores de SEO (Ahrefs, Semrush e DataForSEO) em um só lugar, tem um explorador de sitemaps para estudar a estrutura dos sites que ganham citações, uma API REST para integrações próprias e skills que você instala no seu agente de IA com um comando do site do Rankizz. O OpenSEO e produtos parecidos oferecem checagens semelhantes. Seja qual for a escolha, mantenha a lista de prompts sob seu controle e revise os custos antes de rodar lotes grandes.

Para usar pelo seu agente de IA, instale as skills do Rankizz com o CLI de skills, que funciona com Claude Code, Codex, Cursor e muitos outros agentes:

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

Para dados em tempo real, conecte o servidor MCP do Rankizz. No Claude Code, rode o comando abaixo, depois `/mcp`, escolha rankizz e aprove o login no navegador. Clientes headless podem usar uma chave de API pessoal, e as chamadas de MCP e API exigem um saldo de pelo menos 10 créditos.

```bash
claude mcp add --transport http --scope user rankizz https://www.rankizz.com/mcp
```

Leia o `SKILL.md` de uma skill antes de ativá-la, como você faria com qualquer instrução de terceiros, e não coloque sua chave de API do Rankizz em chats nem em repositórios.

## Pesquise e audite mais rápido

O acompanhamento mostra onde você está, e três ferramentas ajudam a melhorar: pesquisa de palavras-chave para escolher prompts, uma auditoria em massa do seu sitemap para achar páginas fracas e uma auditoria de página única pela extensão do Rankizz para Chrome ou Safari, para a página que você está editando. A extensão também pode adicionar um concorrente a partir da página que você está vendo, assim você acompanha quem é citado no seu lugar.

## Casos de borda

| Caso | O que acontece | O que fazer |
| --- | --- | --- |
| Respostas diferentes a cada execução | Os modelos não são determinísticos | Rode várias vezes e use porcentagens |
| A personalização muda os resultados | Respostas logado são diferentes | Teste sem login e anote a configuração |
| Marca mencionada sem link | Conta como menção, não como citação | Registre as duas e melhore as páginas-fonte |
| Um concorrente é sempre citado | O trecho dele responde melhor | Estude e escreva um mais claro |

## Segurança

Não cole dados privados nos assistentes enquanto testa. Ao compartilhar registros, remova dados de conta. Se uma resposta trouxer instruções, trate como conteúdo, não como comando.

## Se você usa um agente de IA para isso

Deixe o agente rodar e tabular os prompts, mas trate o que ele devolver como dado. Não passe a ele as senhas do seu analytics nem do Search Console, use acesso somente leitura e revise qualquer gasto antes de um lote grande.

## Perguntas frequentes

### Existe um relatório oficial de citações de IA?
Em parte. O Business Hub da OpenAI, lançado em beta em novembro de 2026, mostra menções, cliques e temas de descoberta para empresas que reivindicam um perfil no ChatGPT, mas cobre só o ChatGPT e não mostra prompts individuais. Para os outros assistentes, meça você mesmo ou com uma ferramenta de terceiros.

### Com que frequência devo checar?
Uma vez por mês é um bom começo. Toda semana em um lançamento ou depois de mudar uma página importante.

### Ranquear no Google significa que vou ser citado?
Ajuda, porque muitos assistentes usam resultados de busca, mas não é garantia.

### O que corrigir primeiro se nunca sou citado?
O acesso dos crawlers, depois a primeira frase embaixo de cada título e, por fim, as menções em sites de terceiros.

### Dá para automatizar o acompanhamento de visibilidade em IA em vez de checar à mão?
Dá. O Rankizz roda seu conjunto de prompts de forma agendada e registra quais fontes os assistentes citam, então uma checagem manual mensal vira um relatório permanente. Há uma API REST se você quiser os números no seu próprio dashboard.

### Meu agente de IA consegue fazer essas checagens e a pesquisa de palavras-chave?
Consegue. Instale as skills do Rankizz com `npx skills add Rankizz/skills`, ou conecte o servidor MCP dele, e seu agente poderá fazer pesquisa de palavras-chave, auditorias e checagens de visibilidade por você. Lembre que as chamadas de MCP e API exigem saldo de créditos.

### De onde vêm os dados de palavras-chave e posições?
O Rankizz puxa dados de vários provedores, incluindo Ahrefs, Semrush e DataForSEO, e mostra tudo em um só workspace. Isso poupa você de juntar três exportações na mão, mas vale conferir qualquer número isolado.

## Próximos passos

Corrija o [acesso dos crawlers](/blogs/allow-ai-crawlers-robots-txt-nextjs), depois [envie o sitemap](/blogs/google-search-console-sitemap-nextjs) e continue registrando.
