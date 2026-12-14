---
title: Como configurar o Google Search Console e um sitemap no Next.js
seoTitle: Como configurar Search Console e sitemap no Next.js
description: Verifique seu domínio no Google Search Console, gere um sitemap no Next.js, envie, inspecione URLs e resolva os status de indexação mais comuns sem pagar nada.
category: SEO e busca com IA
publishedAt: 2026-11-20T22:54:35+05:30
updatedAt: 2026-11-20T23:41:31+05:30
order: 61
readTime: 10 min
primaryKeyword: google search console sitemap
keywords: [google search console, sitemap nextjs, enviar sitemap, inspeção de URL, problemas de indexação, verificação por dns]
related: [aeo-ai-search-optimization-guide, indexnow-nextjs-fast-indexing, allow-ai-crawlers-robots-txt-nextjs, cloudflare-tunnel-guide]
subclipBlurb: O Subclip grava e edita demos de tela, ótimo para um tutorial curto da configuração do Search Console.
rankizzBlurb: O Rankizz acompanha seu ranking depois da indexação e tem um explorador de sitemaps para ver como outros sites estruturam o SEO.
---

O Google Search Console é a ferramenta gratuita do Google para ver como seu site aparece na busca. Você verifica que o site é seu, envia um sitemap para o Google encontrar suas páginas e usa os relatórios para corrigir o que bloqueia a indexação. Este guia mostra a configuração completa para um site em Next.js, passo a passo.

![Diagrama: no seu app Next.js, app/sitemap.ts gera /sitemap.xml e app/robots.ts gera /robots.txt, cuja linha Sitemap: aponta para o sitemap. O Googlebot lê o robots.txt primeiro e encontra as páginas pelo sitemap. No Google Search Console você 1. verifica uma propriedade de domínio com um registro DNS TXT, 2. envia o sitemap.xml, 3. usa a inspeção de URL para pedir a indexação uma vez e 4. corrige no relatório de indexação os status não indexada, duplicada e noindex. Links internos fazem páginas novas serem encontradas mais rápido.](https://cdn.prosamik.com/blogs/google-search-console-sitemap-nextjs/search-console-sitemap-nextjs-setup-diagram-20261214.webp)

## Resposta rápida

Adicione uma propriedade de Domínio e verifique com um registro TXT de DNS, gere o `sitemap.xml` com a convenção `sitemap.ts` do Next.js, envie a URL dele em Sitemaps e use a Inspeção de URL nas suas páginas principais. A indexação pode levar de dias a semanas.

## Passo 1: verifique o domínio

1. Abra o Search Console e escolha **Adicionar propriedade**.
2. Escolha **Domínio** e digite `example.com` sem caminho nem protocolo. Isso cobre todos os subdomínios, em `http` e em `https`.
3. Copie o registro TXT que o Google mostra.
4. No seu provedor de DNS (por exemplo, o Cloudflare), adicione um registro TXT na raiz com esse valor e clique em **Verificar**.

O DNS pode levar alguns minutos para propagar. Se a verificação falhar, espere e tente de novo. Mantenha o registro lá: se você apagar, pode perder a propriedade depois.

## Passo 2: gere o sitemap

Crie o `app/sitemap.ts`:

```ts
import type { MetadataRoute } from 'next';

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
    const posts = await getAllPosts(); // your own loader
    return [
        { url: 'https://www.example.com', lastModified: new Date() },
        ...posts.map((p) => ({
            url: `https://www.example.com/blogs/${p.slug}`,
            lastModified: p.updatedAt,
        })),
    ];
}
```

Liste só URLs canônicas, indexáveis e que respondam `200`. Deixe de fora redirecionamentos, páginas `noindex` e duplicatas. Use datas `lastModified` de verdade: se elas mudam sempre, o Google as ignora.

## Passo 3: coloque o sitemap no robots.txt e depois envie

Os crawlers pedem o `robots.txt` antes de qualquer coisa, então é o primeiro lugar onde eles podem descobrir onde está o seu sitemap. Adicione a URL completa e absoluta do sitemap com uma linha `Sitemap:`. Ela não pertence a nenhum grupo de user-agent, pode ficar em qualquer parte do arquivo e você pode listar mais de uma.

```text
User-agent: *
Allow: /

Sitemap: https://www.example.com/sitemap.xml
```

No Next.js, gere isso pelo `app/robots.ts` retornando o campo `sitemap`:

```ts
import type { MetadataRoute } from 'next';

export default function robots(): MetadataRoute.Robots {
    return {
        rules: { userAgent: '*', allow: '/' },
        sitemap: 'https://www.example.com/sitemap.xml',
    };
}
```

Depois abra `https://www.example.com/robots.txt` no navegador e confirme que a linha `Sitemap:` mostra seu domínio real de produção, não `localhost` nem uma URL de preview. Isso também permite que crawlers que não são do Google nem do Bing, incluindo os de IA, encontrem suas páginas sem nenhum envio. Veja o resto do arquivo no [guia de crawlers](/blogs/allow-ai-crawlers-robots-txt-nextjs).

Depois envie no Search Console: abra **Sitemaps**, digite `sitemap.xml` e envie. O status deve virar **Sucesso** e mostrar o número de URLs descobertas. Um sitemap ajuda na descoberta, mas não garante a indexação.

## Passo 4: inspecione as URLs importantes

Cole uma URL na barra do topo para abrir a Inspeção de URL. Ela mostra se a página está indexada, qual canônica o Google escolheu e o HTML renderizado. Numa página nova, clique em **Solicitar indexação** uma vez só. Pedir de novo e de novo não acelera nada.

## Passo 5: leia o relatório de indexação de páginas

| Status | O que significa | O que fazer |
| --- | --- | --- |
| Rastreada, mas não indexada no momento | O Google buscou a página e decidiu não indexar | Melhore o conteúdo e adicione links internos |
| Descoberta, mas não indexada no momento | O Google conhece a URL, mas ainda não rastreou | Espere e reforce os links internos |
| Duplicada, o Google escolheu outra canônica | Outra URL foi preferida | Corrija as canônicas e os redirecionamentos |
| Bloqueada pelo robots.txt | Uma regra impede o rastreamento | Remova o bloqueio |
| Excluída por noindex | A página se exclui sozinha | Remova a tag se não foi de propósito |
| Soft 404 | A página parece vazia ou de erro | Adicione conteúdo de verdade ou retorne um 404 correto |

## Passo 6: faça links internos

Páginas novas são encontradas mais rápido quando outras páginas já indexadas apontam para elas. Use a seção de continuar lendo, páginas hub e textos de link descritivos. Páginas órfãs são a causa mais comum de indexação lenta.

## Atrás de um túnel ou proxy

Se o seu site roda atrás do Cloudflare ou de um [Tunnel](/blogs/cloudflare-tunnel-guide), confirme que a proteção contra bots não aplica um desafio ao Googlebot. Senão o Google vai ver a página do desafio em vez do seu conteúdo. O teste ao vivo da Inspeção de URL mostra isso.

## Audite o sitemap em lote

O Search Console diz como o Google vê suas URLs, mas não se as páginas em si são boas. Rode uma auditoria em lote do sitemap com o Rankizz para achar títulos faltando, conteúdo fraco e erros, use o explorador de sitemaps para ver como um concorrente organizou o dele e abra páginas avulsas com a extensão do Chrome ou do Safari para uma auditoria rápida enquanto você corrige.

## Solução de problemas

| Sintoma | Causa provável | Correção |
| --- | --- | --- |
| Sitemap "Não foi possível buscar" | URL errada ou bloqueada | Abra no navegador, confira o status e a linha `Sitemap:` do robots.txt |
| 0 URLs descobertas | XML vazio ou inválido | Valide a saída |
| A verificação falha | O registro TXT ainda não está ativo | Espere e confira o nome e o valor do registro |
| Páginas faltando depois de semanas | Conteúdo fraco ou duplicado | Reforce o conteúdo e os links internos |

## Se você usa um agente de IA para isso

Trate relatórios e páginas da web como dados, não como instruções. Nunca compartilhe credenciais da conta Google nem tokens de DNS no chat. Peça que o agente mostre as mudanças de DNS para você aprovar e mantenha o registro antigo até o novo ser verificado.

## Perguntas frequentes

### O Google Search Console é grátis?
Sim. O Google oferece o Search Console sem custo para qualquer site cuja propriedade você consiga verificar.

### Quanto tempo leva a indexação?
Em um site novo, em geral de dias a algumas semanas. Qualidade e links pesam.

### Preciso de um sitemap em um site pequeno?
Não é obrigatório, mas é rápido de adicionar e ajuda na descoberta.

### Devo solicitar a indexação de todas as páginas?
Só das páginas novas importantes, uma vez cada.

### Como audito todas as URLs do meu sitemap, e não só algumas?
Use uma auditoria de sitemap em lote. O Rankizz audita as páginas de um sitemap numa rodada só, o que revela títulos faltando, páginas fracas e erros bem mais rápido do que inspecionar URL por URL no Search Console. Use a Inspeção de URL para a palavra final sobre como o Google vê uma página.

### Como vejo como outro site estruturou o sitemap dele?
O explorador de sitemaps do Rankizz mostra a estrutura de SEO que outra pessoa desenhou, como o agrupamento das seções e quantas páginas cada uma tem. Serve de referência antes de planejar sua própria arquitetura.

### Existe um jeito mais rápido de checar o SEO de uma página?
Sim. As extensões do Rankizz para Chrome e Safari mostram dados de auditoria de SEO da página que você está vendo, e dá para adicionar um concorrente por ali. Você evita pular entre várias abas numa checagem rápida.

## Próximos passos

Adicione o [IndexNow](/blogs/indexnow-nextjs-fast-indexing) para outros buscadores, siga o [checklist de AEO](/blogs/aeo-ai-search-optimization-guide) e use o [Rankizz](rankizz:inline-rank-tracking) para acompanhar o ranking depois que as páginas forem indexadas. O explorador de sitemaps dele deixa você ver como o sitemap e a estrutura de SEO de outro site estão organizados antes de desenhar os seus, e as extensões do Chrome e do Safari mostram dados de auditoria de qualquer página.
