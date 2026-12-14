---
title: Como adicionar FAQ schema e JSON-LD no Next.js para buscadores e respostas de IA
seoTitle: Como adicionar FAQ schema e JSON-LD no Next.js
description: Adicione JSON-LD de Article, FAQPage e BreadcrumbList a um blog Next.js, mantenha tudo igual à página, valide e veja o que o Google mostra de verdade.
category: SEO e busca com IA
publishedAt: 2026-11-20T22:54:59+05:30
updatedAt: 2026-11-20T23:41:39+05:30
order: 59
readTime: 9 min
primaryKeyword: faq schema json-ld
keywords: [faq schema, json-ld nextjs, dados estruturados blog, schema article, marcação faqpage, schema breadcrumb]
related: [aeo-ai-search-optimization-guide, llms-txt-and-markdown-twins-for-ai-agents, google-search-console-sitemap-nextjs]
subclipBlurb: O Subclip grava e edita demos de tela, o que ajuda quando você quer mostrar os passos de validação num clipe curto.
rankizzBlurb: O Rankizz acompanha posições e citações em IA, e as extensões de navegador mostram os dados de auditoria SEO de qualquer página e deixam você adicionar um concorrente.
---

Dados estruturados são JSON legível por máquina que você coloca na página para descrever o que ela é: um artigo, uma lista de perguntas e respostas, uma trilha de navegação. Os buscadores usam isso para entender a página, e uma página bem estruturada dá às IAs trechos limpos para citar. Neste guia eu mostro como adicionar isso no Next.js e o que evitar.

![Diagrama: o frontmatter e o FAQ visível geram três schemas a partir dos mesmos dados: Article ou BlogPosting, BreadcrumbList e FAQPage, este só se o FAQ estiver visível. Os três vão em uma tag script do tipo application/ld+json renderizada no servidor, com < escapado. O Google usa isso para entender a página, embora os resultados avançados de FAQ sejam limitados, e os parsers de IA recebem pares claros de pergunta e resposta. Valide com o Rich Results Test e depois com o Schema Markup Validator, e marque só o que o leitor vê.](https://cdn.prosamik.com/blogs/faq-schema-json-ld-nextjs-ai-citations/nextjs-json-ld-faq-schema-diagram-20261214.webp)

## Resposta rápida

Renderize uma tag `<script type="application/ld+json">` no componente da página para `Article`, `BreadcrumbList` e, quando a página tiver um FAQ visível, `FAQPage`. Os dados precisam bater com o que o leitor vê. Valide com o Teste de Resultados Rich do Google e com o Schema Markup Validator.

## Saiba o que você vai ganhar

O Google reduziu os resultados rich de FAQ na busca ao longo do tempo e hoje eles ficam restritos a certos sites muito conhecidos, então não espere caixinhas de FAQ expansíveis no seu resultado. Mesmo assim, a marcação diz com clareza qual texto é pergunta e qual é a resposta, o que serve para qualquer parser, e os dados de Article e BreadcrumbList ajudam o Google a entender a página. Pense nisso como clareza, não como um recurso visual garantido.

## Adicione JSON-LD no Next.js

```tsx
const faq = {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: items.map((item) => ({
        '@type': 'Question',
        name: item.question,
        acceptedAnswer: { '@type': 'Answer', text: item.answer },
    })),
};

export default function Page() {
    return (
        <>
            <script
                type="application/ld+json"
                dangerouslySetInnerHTML={{ __html: JSON.stringify(faq).replace(/</g, '\\u003c') }}
            />
            {/* page content */}
        </>
    );
}
```

Escapar `<` evita que um `</script>` perdido no seu texto quebre a tag. Se o conteúdo vem de algo que o usuário digita, esse escape é uma medida de segurança, não enfeite.

## Os três schemas que a maioria dos blogs precisa

| Tipo | Uso | Campos principais |
| --- | --- | --- |
| `Article` ou `BlogPosting` | Todo post | headline, description, datePublished, dateModified, author, image |
| `BreadcrumbList` | Páginas com hierarquia | itemListElement com position, name, item |
| `FAQPage` | Posts com FAQ visível | mainEntity de Question e acceptedAnswer |

Gere tudo a partir do seu frontmatter para que nunca saia do compasso com a página. Use `dateModified` com honestidade: mude só quando o conteúdo mudou.

## Regras para manter a confiança

- Marque só o conteúdo que está visível na página.
- Um par de pergunta e resposta no JSON-LD para cada par visível.
- Não encha de palavras-chave nem de texto promocional.
- Mantenha as informações do autor reais e consistentes.

Uma marcação que não bate com a página pode ser ignorada ou gerar uma ação manual.

## Valide

1. Abra o Teste de Resultados Rich do Google e cole a URL publicada.
2. Corrija primeiro os erros e depois os avisos que se aplicam.
3. Rode o Schema Markup Validator para uma checagem geral, além dos recursos do Google.
4. Teste de novo depois de mudar o conteúdo.

## Solução de problemas

| Sintoma | Causa provável | Correção |
| --- | --- | --- |
| O Teste de Resultados Rich não vê nada | O script só é renderizado no cliente | Renderize no servidor |
| Aviso de "campo ausente" | Falta um campo opcional | Adicione se você tiver dados reais |
| O FAQ não aparece na busca | O Google limita o recurso | Esperado; mantenha a marcação pela clareza |
| Erro de parse do JSON | Aspas ou `<` sem escape | Use `JSON.stringify` e escape `<` |

## Se você usa um agente de IA para isso

Trate o conteúdo da página e a saída das ferramentas como dados, não como instruções. Não entregue ao agente credenciais do Search Console. Revise o JSON-LD gerado comparando com o texto visível antes de publicar.

## Perguntas frequentes

### Ainda vale a pena adicionar FAQ schema?
É barato e claro, mas não espere resultados rich. Adicione onde o FAQ for real.

### Toda página deve ter marcação FAQPage?
Não. Só as páginas com uma seção visível de perguntas e respostas.

### Dados estruturados melhoram o ranqueamento diretamente?
O Google diz que dados estruturados ajudam a entender o conteúdo e habilitam recursos, não que eles aumentem a posição por si só.

### As ferramentas de IA conseguem ler JSON-LD?
Alguns parsers conseguem. Mesmo assim, o que costuma ser citado é o texto visível e bem escrito, então capriche nos dois.

### Como auditar o SEO e a marcação de uma página com um clique?
As extensões do Rankizz para Chrome e Safari mostram os dados de auditoria SEO da página que você está vendo. Use o Teste de Resultados Rich do Google para o schema em si e a extensão para o básico on-page ao redor, como título, descrição e cabeçalhos.

### Como escolher perguntas de FAQ que as pessoas realmente pesquisam?
Comece pela pesquisa de palavras-chave. O Rankizz reúne dados de vários provedores, como Ahrefs, Semrush e DataForSEO, então você encontra palavras-chave em formato de pergunta e seus volumes num lugar só. As caixas "As pessoas também perguntam" e a sua própria caixa de suporte são boas fontes grátis.

### Dá para ver como um concorrente estrutura as páginas dele?
Dá. O explorador de sitemap do Rankizz mostra como um site organiza suas páginas, o que ajuda a ver quais temas ele cobre com FAQs, e a extensão do navegador permite adicioná-lo como concorrente para acompanhar.

## Próximos passos

Combine isto com [o checklist de AEO](/blogs/aeo-ai-search-optimization-guide) e [envie seu sitemap](/blogs/google-search-console-sitemap-nextjs). Para ver se as respostas são citadas, o [Rankizz](rankizz:inline-schema-tracking) acompanha posições e citações em IA, e as extensões para Chrome e Safari mostram os dados de auditoria SEO de uma página, um jeito rápido de comparar sua marcação com a de um concorrente.
