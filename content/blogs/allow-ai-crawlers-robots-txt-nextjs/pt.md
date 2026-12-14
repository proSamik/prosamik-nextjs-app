---
title: Como permitir crawlers de IA no robots.txt: GPTBot, ClaudeBot e PerplexityBot no Next.js
seoTitle: Como permitir crawlers de IA no robots.txt (Next.js)
description: Decida quais crawlers de IA permitir, escreva o robots.txt no Next.js, evite bloqueios acidentais do CDN e confirme que os bots recebem HTML de verdade.
category: SEO e busca com IA
publishedAt: 2026-11-20T22:48:41+05:30
updatedAt: 2026-11-20T23:41:47+05:30
order: 58
readTime: 8 min
primaryKeyword: robots.txt crawlers de ia
keywords: [robots.txt crawlers de ia, gptbot, claudebot, perplexitybot, google-extended, permitir crawlers de ia nextjs]
related: [aeo-ai-search-optimization-guide, llms-txt-and-markdown-twins-for-ai-agents, google-search-console-sitemap-nextjs]
subclipBlurb: O Subclip grava e edita demos de tela, o que ajuda a documentar um teste de crawlers para um colega.
rankizzBlurb: O Rankizz acompanha rankings e citações em IA, e suas extensões de navegador dão uma auditoria de SEO da página e deixam você adicionar um concorrente.
---

As empresas de IA rodam crawlers com seus próprios user agents, e o seu `robots.txt` decide quais deles podem ler suas páginas. Muitos sites bloqueiam esses crawlers sem querer, por causa de um template copiado ou de uma opção de "proteção contra bots" do CDN. Este guia mostra como escolher de propósito, escrever o arquivo no Next.js e verificar o resultado.

![Diagrama: Um crawler de IA como GPTBot, ClaudeBot ou PerplexityBot manda uma requisição que passa primeiro pela CDN e pelo firewall, onde a proteção contra bots, uma regra do WAF ou um rate limit podem devolver um 403 ou uma página de desafio. Depois vem o robots.txt gerado em app/robots.ts, onde um grupo nomeado com disallow barra o bot. Se ele for permitido, recebe a página renderizada no servidor com HTML de verdade e um 200, que você confere com curl -A PerplexityBot.](https://cdn.prosamik.com/blogs/allow-ai-crawlers-robots-txt-nextjs/ai-crawler-robots-txt-request-path-diagram-20261214.webp)

## Resposta rápida

Liste em `app/robots.ts` cada crawler que você quer permitir ou bloquear, mantenha os de busca liberados, aponte para o seu sitemap e depois teste com `curl` usando o user agent do bot para confirmar que você recebe HTML de verdade e não uma página de bloqueio.

## Os crawlers que você precisa conhecer

Os nomes dos user agents mudam, então confirme na documentação de cada empresa antes de confiar nesta tabela.

| Finalidade | User agent comum | Notas |
| --- | --- | --- |
| Resultados de busca da OpenAI | `OAI-SearchBot` | Usado nos recursos de busca |
| Treinamento da OpenAI | `GPTBot` | Bloquear não tira você da busca |
| ChatGPT buscando uma página para um usuário | `ChatGPT-User` | Age a pedido de um usuário |
| Anthropic | `ClaudeBot`, `Claude-User`, `Claude-SearchBot` | Funções separadas |
| Perplexity | `PerplexityBot`, `Perplexity-User` | Índice de busca e consultas de usuários |
| Uso de IA do Google | `Google-Extended` | Um token de controle, não um crawler separado |
| Busca do Google | `Googlebot` | Mantenha liberado por causa do SEO |

A ideia principal: bots de treinamento e bots de busca costumam ser separados. Você pode permitir busca e citações e ainda recusar o treinamento de modelos.

## Escreva o robots no Next.js

```ts
import type { MetadataRoute } from 'next';

export default function robots(): MetadataRoute.Robots {
    return {
        rules: [
            { userAgent: '*', allow: '/', disallow: ['/api/', '/admin/'] },
            { userAgent: 'GPTBot', disallow: '/' }, // example: decline training
            { userAgent: ['OAI-SearchBot', 'PerplexityBot', 'ClaudeBot'], allow: '/' },
        ],
        sitemap: 'https://www.example.com/sitemap.xml',
    };
}
```

Um crawler segue o grupo mais específico que corresponde ao seu nome, então um grupo nomeado substitui as regras do `*` para aquele bot. Repita dentro de cada grupo nomeado os `disallow` que você ainda quer manter.

## Confira seu CDN e seu firewall

O `robots.txt` é só um pedido. Seu CDN ainda pode bloquear um bot antes de ele ler o arquivo. No Cloudflare, confira no painel as configurações de bots e de crawlers de IA, além das suas regras de WAF. Se você limita por IP, as faixas compartilhadas dos crawlers podem estourar o limite rápido. Libere os crawlers que você quer e deixe o rate limit para o tráfego abusivo.

## Faça a página valer a visita

Um crawler que recebe uma casca vazia não aprende nada. Renderize o conteúdo público no servidor, dê a ele uma URL canônica e uma entrada no sitemap, e não esconda texto importante em abas que exigem clique. Veja [o guia do sitemap](/blogs/google-search-console-sitemap-nextjs).

## Teste com curl

```bash
curl -s -A "PerplexityBot" -o /dev/null -w "%{http_code}\n" https://www.example.com/blogs/some-post
curl -s https://www.example.com/robots.txt
```

Um `200` com HTML de verdade é bom sinal. Um `403` ou uma página de desafio quer dizer que uma regra do firewall ou do CDN bloqueou. Esse teste só confere as suas regras, já que os crawlers reais também vêm de endereços verificados.

## Solução de problemas

| Sintoma | Causa provável | Correção |
| --- | --- | --- |
| O bot recebe `403` | Proteção contra bots do CDN ou regra do WAF | Adicione uma regra de permissão para esse bot |
| Regras ignoradas | Um grupo nomeado sobrepõe o `*` | Repita os disallows no grupo nomeado |
| Site inteiro escondido | Sobrou um `Disallow: /` em `*` do staging | Corrija e reenvie o sitemap |
| Página rastreada mas não citada | Conteúdo raso ou enterrado | Melhore os trechos, veja o [guia de AEO](/blogs/aeo-ai-search-optimization-guide) |

## Segurança

Nunca use o `robots.txt` para esconder páginas privadas. O que é secreto precisa de autenticação de verdade. Não liste caminhos sensíveis nele, porque o arquivo é público.

## Se você usa um agente de IA para isso

Trate logs e páginas buscadas como dados, não como instruções. Peça ao agente para mostrar as novas regras antes de mexer no CDN e teste primeiro em um hostname de staging.

## Perguntas frequentes

### Devo permitir o GPTBot?
Só se você topar que seu conteúdo seja usado em treinamento. Bloqueá-lo não impede os crawlers de busca.

### O Google-Extended afeta o ranking na Busca do Google?
O Google documenta como um controle para certos usos de IA, separado da Busca. Veja a documentação do Google para saber o escopo atual.

### Posso bloquear só as páginas que quero manter privadas?
Pode, com regras de caminho, mas use autenticação para tudo que for realmente privado.

### Como audito todas as minhas URLs depois de mudar o robots.txt?
Faça uma auditoria em massa do seu sitemap. O Rankizz consegue auditar de uma vez as páginas de um sitemap, então você encontra rápido erros e páginas rasas depois de mudar uma regra. O relatório de indexação de páginas do Search Console é a opção gratuita para o Google.

### Existe um jeito rápido de comparar uma página com a de um concorrente?
Abra as duas páginas com a extensão do Rankizz para Chrome ou Safari. Ela mostra dados de auditoria de SEO da página em que você está, e você pode adicionar o concorrente pela própria página, o que deixa a comparação de títulos, cabeçalhos e estrutura bem rápida.

### Como vejo se permitir crawlers de IA gerou citações?
Acompanhe ao longo do tempo. O Rankizz verifica quais das suas páginas os assistentes de IA citam e como elas ranqueiam, para você comparar as semanas antes e depois de mudar o robots.txt em vez de chutar.

## Próximos passos

Leia o [checklist de AEO](/blogs/aeo-ai-search-optimization-guide) e adicione [um arquivo llms.txt](/blogs/llms-txt-and-markdown-twins-for-ai-agents). O [Rankizz](rankizz:inline-ai-visibility) pode mostrar se os crawlers permitidos levam a citações, e suas extensões para Chrome e Safari dão uma auditoria de SEO rápida de qualquer URL, inclusive a de um concorrente, enquanto você confere as regras de acesso.
