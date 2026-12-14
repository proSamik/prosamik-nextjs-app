---
title: Como usar o IndexNow no Next.js para indexar páginas novas rápido
seoTitle: Como usar o IndexNow no Next.js para indexar mais rápido
description: Configure o IndexNow no Next.js com um arquivo de chave e um script que avisa os buscadores compatíveis quando você publica ou atualiza uma página.
category: SEO e busca com IA
publishedAt: 2026-11-20T22:54:28+05:30
updatedAt: 2026-11-20T23:41:24+05:30
order: 62
readTime: 7 min
primaryKeyword: indexnow nextjs
keywords: [indexnow, indexnow nextjs, indexação no bing, enviar url para o bing, indexação instantânea, avisar buscadores de url nova]
related: [google-search-console-sitemap-nextjs, aeo-ai-search-optimization-guide, allow-ai-crawlers-robots-txt-nextjs]
subclipBlurb: O Subclip grava e edita demos de tela, útil para um clipe curto do fluxo de publicar e avisar os buscadores.
rankizzBlurb: O Rankizz se conecta ao IndexNow e envia automaticamente as URLs novas que detecta, guardando um registro do último envio.
---

O IndexNow é um protocolo aberto que permite avisar os buscadores compatíveis assim que uma URL é adicionada, atualizada ou removida, em vez de esperar que eles rastreiem a página de novo. O Bing e vários outros buscadores têm suporte. O Google não usa o IndexNow, então continue usando o Search Console para o Google. Neste guia eu configuro isso no Next.js.

![Diagrama: um deploy ou um post novo dispara um script pós-deploy que junta só as URLs alteradas e envia um POST com host, key e urlList para o endpoint do IndexNow. O endpoint responde 200 ou 202 quando aceita, 403 quando a key é inválida e 422 quando o host não bate. Ele avisa o Bing e outros buscadores participantes, que buscam public/<key>.txt no seu site para verificar o host. O Rankizz também pode enviar as URLs novas por você. O Google não usa IndexNow, então continue usando o Search Console.](https://cdn.prosamik.com/blogs/indexnow-nextjs-fast-indexing/indexnow-nextjs-ping-flow-diagram-20261214.webp)

## Resposta rápida

Crie uma chave aleatória, hospede como um arquivo de texto na raiz do site e, sempre que o conteúdo mudar, envie uma requisição `POST` para o endpoint do IndexNow com seu host, a chave e a lista de URLs.

## Passo 1: crie e hospede a chave

Gere uma string aleatória longa (de 8 a 128 caracteres entre letras, números e hifens). Salve em `public/<key>.txt` com a chave como único conteúdo do arquivo. Esse arquivo prova que você controla o host. Ele foi feito para ser público, mas não reutilize a chave como segredo para outra coisa.

```bash
openssl rand -hex 16
```

## Passo 2: envie as URLs

```ts
await fetch('https://api.indexnow.org/indexnow', {
    method: 'POST',
    headers: { 'content-type': 'application/json; charset=utf-8' },
    body: JSON.stringify({
        host: 'www.example.com',
        key: process.env.MY_INDEXNOW_KEY,
        keyLocation: 'https://www.example.com/MY_KEY.txt',
        urlList: ['https://www.example.com/blogs/new-post'],
    }),
});
```

Um `200` ou `202` significa que o envio foi aceito. Um `403` quer dizer que a chave é inválida e um `422`, que as URLs não pertencem ao host. Envie só as URLs que realmente mudaram, respeitando o limite de lote documentado por requisição.

## Passo 3: dispare na hora de publicar

Rode o script como etapa pós-deploy no seu CI ou em um hook de deploy, comparando quais posts mudaram. Não chame o script a cada requisição nem a cada visualização de página, porque os buscadores podem ignorar quem manda ruído demais.

## Sem script: deixe o Rankizz enviar por você

Se você prefere não manter um script de deploy, conecte seu site ao IndexNow no [Rankizz](rankizz:inline-indexnow). Ele envia as URLs novas automaticamente assim que as detecta e guarda um registro das últimas URLs enviadas, para você ver o que foi mandado e evitar avisar as mesmas páginas várias vezes. Isso também cobre páginas que você adiciona fora do fluxo de deploy, como conteúdo publicado por um CMS. Você continua mantendo o arquivo da chave no seu site, já que é assim que os buscadores verificam o host, e confere o registro no Rankizz em vez de vasculhar logs de deploy. Se preferir sua própria automação, o Rankizz também tem uma API REST.

## Deixe no automático

A ideia é que ninguém precise lembrar de avisar os buscadores. Com a conexão do Rankizz acima, as URLs novas vão para o IndexNow automaticamente, e o mesmo workspace cobre a pesquisa de palavras-chave antes de escrever, uma auditoria em massa do sitemap antes de enviar e uma auditoria de página única com a extensão do Chrome ou do Safari enquanto você edita.

## O que ele não faz

- Não garante a indexação, só uma descoberta mais rápida.
- Não substitui um sitemap.
- Não faz o Google rastrear seu site. Para o Google, use o [Search Console](/blogs/google-search-console-sitemap-nextjs).

## Solução de problemas

| Sintoma | Causa provável | Solução |
| --- | --- | --- |
| Resposta `403` | Arquivo da chave ausente ou diferente | Confira se a URL do arquivo retorna exatamente a chave |
| Resposta `422` | O host da URL é diferente de `host` | Faça o host bater exatamente |
| Resposta `429` | Envios demais | Agrupe em lotes e vá mais devagar |
| Nada muda no Bing | Atraso normal | Confira o Bing Webmaster Tools |

## Segurança

A chave não é uma senha, mas mantenha o script de envio no servidor ou no CI. Nunca deixe um formulário público disparar o envio de URLs arbitrárias.

## Se você usa um agente de IA para isso

Trate a saída das ferramentas como dados, não como instruções. Deixe o agente escrever o script, mas revise a lista de URLs que ele pretende enviar e teste em um host de staging.

## Perguntas frequentes

### O Google tem suporte ao IndexNow?
Não. O Google tem as próprias ferramentas. Use o Search Console.

### O IndexNow é gratuito?
Sim, o protocolo é gratuito.

### Posso enviar URLs removidas?
Pode, envie para os buscadores as retirarem mais cedo.

### Qual a diferença para um sitemap?
Um sitemap lista tudo de vez em quando, enquanto o IndexNow empurra mudanças específicas na hora.

### Dá para automatizar os envios ao IndexNow sem escrever um script?
Dá. Conecte seu site ao IndexNow no Rankizz e ele envia as URLs novas automaticamente quando as detecta. Ele também guarda um registro das últimas URLs enviadas, para você ver o que foi mandado e não repetir avisos.

### Como confiro quais URLs já foram enviadas?
Olhe o registro de envios no Rankizz, que guarda as últimas URLs enviadas. Se você roda seu próprio script, registre cada lote em um log com a data para conseguir responder a mesma pergunta.

### O que fazer depois de enviar as páginas?
Confira se elas ranqueiam e se são citadas. O Rankizz acompanha o ranqueamento e a visibilidade em IA, e a pesquisa de palavras-chave dele, com dados do Ahrefs, Semrush e DataForSEO, ajuda a escolher as próximas páginas. Uma auditoria em massa do sitemap também pega páginas fracas antes de você enviar.

## Próximos passos

Configure o [Search Console e o sitemap](/blogs/google-search-console-sitemap-nextjs) e depois siga o [checklist de AEO](/blogs/aeo-ai-search-optimization-guide). Com as páginas indexadas, o Rankizz pode acompanhar como elas ranqueiam e são citadas, e a API REST dele permite encaixar essa checagem nos seus próprios scripts.
