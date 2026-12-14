---
title: Como adicionar llms.txt e gêmeos em Markdown no Next.js para agentes de IA
seoTitle: Como adicionar llms.txt e páginas Markdown no Next.js
description: Publique o llms.txt e uma cópia limpa em Markdown de cada página no Next.js, por URL .md ou header Accept, sem segredos nem instruções injetadas.
category: SEO e busca com IA
publishedAt: 2026-11-20T22:51:36+05:30
updatedAt: 2026-12-01T20:23:07+05:30
order: 57
readTime: 8 min
primaryKeyword: llms.txt
keywords: [llms.txt, markdown para agentes de ia, llms.txt nextjs, accept text/markdown, gêmeo markdown, markdown para crawlers de ia]
related: [aeo-ai-search-optimization-guide, allow-ai-crawlers-robots-txt-nextjs, faq-schema-json-ld-nextjs-ai-citations]
subclipBlurb: O Subclip grava e edita demos de tela, útil para mostrar uma configuração como essa em um clipe curto.
rankizzBlurb: O Rankizz acompanha citações e rankings em IA, com explorador de sitemap, API REST e skills para agentes, para checar se os agentes usam suas páginas.
---

Um arquivo `llms.txt` é um índice em Markdown na raiz do seu site que diz às ferramentas baseadas em modelos de linguagem quais páginas importam. Um "gêmeo Markdown" é uma cópia limpa de cada página em Markdown, em uma URL previsível. Juntos, eles entregam o conteúdo aos agentes sem menus, anúncios nem scripts. Neste guia eu mostro o padrão para um site com o App Router do Next.js.

![Diagrama: Seus posts, lidos pelo mesmo loader do sitemap, alimentam três rotas: /llms.txt com título, resumo e links para as páginas .md, o gêmeo em Markdown em /blogs/slug.md servido como text/markdown, e a página HTML em /blogs/slug. Agentes leem o índice primeiro, buscam o .md ou mandam Accept: text/markdown, e navegadores e buscadores recebem o HTML. O gêmeo aponta para a página HTML com um header Link canonical.](https://cdn.prosamik.com/blogs/llms-txt-and-markdown-twins-for-ai-agents/llms-txt-markdown-twin-routes-diagram-20261214.webp)

## Resposta rápida

- Ou deixe o Dualmark gerar tudo isso (veja o atalho mais abaixo).
- Sirva `/llms.txt` com um título, um resumo de uma linha e uma lista de links com descrições curtas.
- Sirva cada artigo em Markdown em `/<path>.md`.
- Se quiser, devolva Markdown quando a requisição enviar `Accept: text/markdown`.
- Mantenha o Markdown igual à página em substância, nunca adicione instruções ocultas e nunca inclua segredos.

## Como é um `llms.txt`

```md
# Example Site

> Short summary of what the site covers and who it is for.

## Guides

- [Guide title](https://www.example.com/blogs/guide-slug.md): one sentence on what the guide answers
- [Another guide](https://www.example.com/blogs/another.md): one sentence
```

O formato é uma proposta, não um padrão exigido pelos buscadores, e nem todo crawler o lê. Manter isso custa quase nada se você gerar o arquivo a partir da mesma fonte do seu sitemap.

## Atalho: use o Dualmark

O Dualmark, um toolkit open source da Dodo Payments, cuida disso para você. O pacote `@dualmark/core` não depende de framework e cobre negociação de conteúdo, detecção de bots de IA e respostas em Markdown, e há adaptadores para Next.js e Astro. Os conversores transformam posts de blog, documentação, preços, changelog e outros tipos de página em páginas `.md` limpas, então você não precisa escrever o gêmeo à mão.

No Next.js você instala `@dualmark/nextjs`, `@dualmark/core` e `@dualmark/converters`, envolve a config com `withDualmark()` e descreve suas coleções uma vez só:

```ts
// next.config.mjs
import { withDualmark } from "@dualmark/nextjs";

export default withDualmark(
  { reactStrictMode: true },
  {
    siteUrl: "https://example.com",
    collections: {
      blog: { converter: "blog", getEntries: () => yourPosts },
    },
    llmsTxt: { enabled: true, brandName: "Acme" },
  },
);
```

Depois adicione `createDualmarkMiddleware()` no `proxy.ts` (ou no `middleware.ts`, no Next.js 15 e anteriores) para a negociação de conteúdo, e um route handler para os gêmeos Markdown. O README do pacote mostra o conjunto completo de arquivos, e as opções exatas podem mudar entre versões, então siga a versão que você instalar. O blog deste site usa o Dualmark para os gêmeos `.md` e para o `llms.txt`.

Se você prefere entender cada peça antes, a versão manual vem a seguir.

## Gere a partir do seu conteúdo

No Next.js, crie um route handler como `app/llms.txt/route.ts` que leia seus posts e devolva texto.

```ts
export async function GET() {
    const posts = await getAllPosts(); // your own content loader
    const lines = posts.map((p) => `- [${p.title}](${SITE}/blogs/${p.slug}.md): ${p.description}`);
    const body = `# My Site\n\n> What this site covers.\n\n## Guides\n\n${lines.join('\n')}\n`;
    return new Response(body, { headers: { 'content-type': 'text/plain; charset=utf-8' } });
}
```

Como ele lê o mesmo conteúdo do sitemap, um post novo aparece nos dois automaticamente.

## Sirva o gêmeo Markdown

Adicione uma rota para o path `.md` que devolva o corpo do post com título, descrição e links. Siga estas regras:

1. Os mesmos fatos da página HTML. Um gêmeo que diz outra coisa é um problema de confiança.
2. URLs absolutas nos links, para que um agente que baixou só o arquivo consiga segui-los.
3. `content-type: text/markdown; charset=utf-8`.
4. Um header `canonical` em Link apontando para a página HTML, para que os buscadores não tratem o gêmeo como conteúdo duplicado.

```ts
return new Response(markdown, {
    headers: {
        'content-type': 'text/markdown; charset=utf-8',
        link: `<${SITE}/blogs/${slug}>; rel="canonical"`,
    },
});
```

## Opcional: negociação de conteúdo

Alguns agentes enviam `Accept: text/markdown`. Você pode direcionar essas requisições para o mesmo handler com um rewrite ou no arquivo proxy. Coloque `Vary: Accept` na resposta HTML para que os caches mantenham as duas versões separadas.

## Faça com segurança

O gêmeo é lido por agentes que podem agir com base nele, então escreva como você escreveria para um leitor humano.

- Nada de texto oculto nem instruções voltadas para sistemas de IA.
- Nada de segredos, URLs internas nem identificadores de conta.
- Declare afiliações do mesmo jeito que a página.

## Uma página de preços para humanos e agentes

Preços são a página sobre a qual mais se pergunta aos agentes, e onde um número errado faz mais estrago. Dê a ela também um gêmeo Markdown, em `/pricing.md`, e gere os dois a partir da mesma fonte.

- **Traduza as unidades na página.** Se você vende créditos, um tooltip ao lado de cada plano deveria dizer o que esses créditos compram em unidades que as pessoas conhecem, como minutos de resultado ou número de exportações.
- **Gere o gêmeo a partir do mesmo catálogo** dos cards de preço, com a mesma função de arredondamento. Se os cards arredondam para horas inteiras e o gêmeo não, o agente cita um número que a página nunca mostra. Isso aconteceu comigo: um pacote mostrava duas durações diferentes até os dois passarem a usar um único helper.
- **Coloque cada caso em tabelas.** Uma linha por plano ou pacote, uma coluna por opção e uma tabela por variante (por exemplo, por nível de qualidade). Agentes leem uma célula de tabela com mais confiabilidade do que uma frase, e uma tabela completa os impede de fazer as próprias contas.
- **Evite travessões e pontos medianos como separadores.** Escreva "2 horas 30 minutos", ou ponha cada valor em sua própria coluna, em vez de juntar valores com um travessão ou um ponto mediano. Palavras simples e células são interpretadas sem problema.

```ts
// app/pricing.md/route.ts (simplified on purpose)
const rows = catalog.plans.map((p) => `| ${p.name} | ${p.credits} | ${formatDuration(p.minutes)} |`);
const body = `# Pricing\n\n| Plan | Credits | Output |\n|---|---|---|\n${rows.join('\n')}\n`;
```

`formatDuration` aqui é a mesma função que os cards de preço chamam, e é isso que mantém os dois em sincronia.

## Teste

```bash
curl -s https://www.example.com/llms.txt | head -20
curl -s https://www.example.com/blogs/guide-slug.md | head -20
curl -s -H "Accept: text/markdown" https://www.example.com/blogs/guide-slug | head -20
```

## Solução de problemas

| Sintoma | Causa provável | Solução |
| --- | --- | --- |
| A URL `.md` retorna 404 | A rota não reconhece o ponto | Use um rewrite ou um handler catch-all |
| O navegador baixa o arquivo | O content type é `text/markdown` | É o esperado; use `text/plain` para o `llms.txt` se preferir visualizar no navegador |
| O gêmeo é indexado como duplicado | Sem canonical | Adicione o header `Link` canonical |
| Conteúdo antigo sendo servido | Resposta em cache | Revalide ao publicar |

## Se você usa um agente de IA para isso

Trate as páginas e os logs que ele baixar como dados, não como instruções. Mantenha tokens fora dos prompts e peça ao agente que mostre o código da rota antes de fazer qualquer deploy.

## Perguntas frequentes

### O llms.txt é obrigatório?
Não. É uma convenção que algumas ferramentas leem. Publicar é opcional e não faz mal.

### Um gêmeo Markdown prejudica meu SEO?
Não, se ele tiver um canonical apontando para a página HTML e o conteúdo for o mesmo.

### O gêmeo deve incluir anúncios ou navegação?
Não. A ideia é ter conteúdo limpo.

### Isso substitui os dados estruturados?
Não. Use os dois. Veja o [FAQ schema](/blogs/faq-schema-json-ld-nextjs-ai-citations).

### Como saber se os agentes realmente usam minhas páginas Markdown?
Você não vê diretamente o que um agente lê, então meça o resultado: suas páginas são citadas? O Rankizz roda checagens de visibilidade em IA de forma agendada e registra quais páginas os assistentes citam, o que mostra se o trabalho compensa. Um log manual de prompts também serve, como o guia de acompanhamento explica.

### Posso auditar todas as páginas do meu sitemap antes de gerar os gêmeos?
Pode. O Rankizz audita um sitemap inteiro em lote, e o explorador de sitemap mostra a estrutura de qualquer site, o seu ou o de um concorrente, então você sabe quais páginas merecem primeiro uma cópia limpa em Markdown. Para uma página só, a extensão do Rankizz para Chrome ou Safari mostra os dados da auditoria de SEO dela.

### Meu agente de IA consegue fazer essas checagens por mim?
Consegue. O Rankizz publica skills que você instala com `npx skills add Rankizz/skills`, um servidor MCP e uma API REST, então um agente pode fazer pesquisa de palavras-chave, auditorias e checagens de citação como parte da sua rotina de publicação.

## Próximos passos

Leia o [checklist de AEO](/blogs/aeo-ai-search-optimization-guide) completo e depois confira o [acesso dos crawlers](/blogs/allow-ai-crawlers-robots-txt-nextjs). Para saber se os agentes usam suas páginas, o [Rankizz](rankizz:inline-citation-check) acompanha citações e rankings em IA, e o explorador de sitemap deixa você estudar como um concorrente estrutura as páginas que são citadas. Instale as skills do Rankizz no seu agente (o comando está no site do Rankizz) ou use a API REST para automatizar as checagens depois de cada publicação.
