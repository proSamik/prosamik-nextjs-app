---
title: Como parar de fazer scraping do seu próprio site no app (mova os dados para um feed JSON com fallback)
seoTitle: Pare de fazer scraping do seu site no app iOS
description: Troque o scraping de HTML do seu app iOS por um feed JSON da sua API Next.js, publique com fallback e deixe a lista em cache para funcionar offline.
category: Apple App Store
publishedAt: 2026-12-01T02:13:14+05:30
updatedAt: 2026-12-01T02:13:14+05:30
order: 112
readTime: 12 min
primaryKeyword: api vs web scraping app mobile
keywords: [api vs web scraping app mobile, parar de fazer scraping do próprio site, feed json para app ios, cache e depois rede swift, route handler nextjs feed json, parsear html no app ios é frágil, api retrocompatível ios, cache json urlsession swift, desacoplar o app do html do site]
related: [build-video-editor-app-iphone-swiftui, host-nextjs-on-vps-with-coolify, llms-txt-and-markdown-twins-for-ai-agents, render-video-wkwebview-iphone-avassetwriter]
subclipBlurb: O AI Video Editor do Subclip para iPhone carrega seus 281 templates de motion graphics do feed do subclip.app descrito aqui, com pôsteres e prévias numa única resposta JSON.
rankizzBlurb: O Rankizz acompanha se seus guias para desenvolvedores aparecem no Google e são citados pelas buscas com IA, com app web, API REST e servidor MCP.
---

Se o seu app lê dados do HTML do seu próprio site, ele vai quebrar no dia em que alguém redesenhar essa página. A correção é pequena: adicione os campos que o app precisa a um endpoint JSON, faça o app ler isso primeiro e deixe o parsing do HTML antigo só como fallback até a mudança no servidor entrar no ar. Depois deste guia, você vai saber fazer essa troca sem coordenar lançamentos e como deixar a lista em cache para ela aparecer até offline.

Isso aconteceu no meu app de iPhone. O AI Video Editor do Subclip mostra os 281 templates de motion graphics do subclip.app. Os nomes e as categorias vinham de uma API de verdade, mas a imagem de pôster e o vídeo de prévia de cada template eram extraídos da página pública da galeria com uma expressão regular. O código abaixo é uma versão simplificada dos arquivos reais em Swift e Next.js.

![Diagrama: antes, o app do iPhone chamava a API de busca para nomes e categorias, depois baixava o HTML da galeria pública e usava uma regex para extrair os links do pôster e da prévia, o que quebra se o layout da página mudar. Depois, o app mostra sua lista em cache e recebe name, category, posterUrl, previewUrl e portrait da API de busca numa única resposta. Ele só busca a página da galeria se alguma entrada não tiver posterUrl, salva a lista em web-templates.json na pasta Caches e baixa o código de um template apenas quando alguém o usa.](https://cdn.prosamik.com/blogs/stop-scraping-own-website-json-feed/templates-feed-before-after-20261201.webp)

## Por que fazer scraping do próprio site é um problema

Parece inofensivo porque você controla os dois lados. Não é:

- **A página é feita para pessoas.** Quem redesenha a galeria pensa nos visitantes, não num app que vasculha o HTML dela. Um layout novo, um campo renomeado ou outra versão do framework muda em silêncio o que a regex enxerga.
- **O app não se conserta rápido.** Uma página web muda num deploy. Um app quebrado espera um build novo, a App Review e os usuários atualizarem.
- **Falha em silêncio.** No meu caso, nada travaria. Os templates continuariam aparecendo, com nome, mas como cards cinzas sem miniatura nem prévia. Ninguém recebe um erro para reportar.
- **É pesado.** O app baixava a página inteira da galeria a cada atualização só para ler algumas centenas de links.

Minha reação quando o Claude apontou o risco pela primeira vez foi "desculpa, não entendi". A versão simples: o app pega os detalhes de uma lista feita para apps, mas as imagens de uma página feita para pessoas, e páginas feitas para pessoas mudam.

## Resposta rápida

1. Descubra o que o app extrai (aqui: `posterUrl`, `previewUrl` e a orientação) e confira se o servidor já tem esses valores.
2. Adicione-os ao endpoint JSON que o app já chama. Adicionar campos não quebra os clientes existentes.
3. No app, use os campos do JSON quando existirem e só baixe e parseie o HTML quando faltarem.
4. Publique o app quando ele estiver pronto; faça o deploy do servidor quando ele estiver pronto. Funciona em qualquer ordem.
5. Guarde a última lista boa em cache no dispositivo, mostre-a primeiro e troque depois da chamada de rede.
6. Apague o fallback de HTML quando todos os servidores devolverem os campos novos.

## Onde testei

| Item | Valor |
|---|---|
| Web | Route handler do App Router do Next.js em `/api/motion-templates/search` |
| App | App de iPhone em SwiftUI, `URLSession`, `JSONSerialization` |
| Dados | 281 templates (HyperFrames, Remotion e HTML/CSS), cada um com uma imagem de pôster e um vídeo de prévia |
| Cache | Um arquivo JSON no diretório Caches do app |
| Valores fictícios aqui | `app.example.com`, `/api/templates/search`, `/templates` |

## Passo 1: descubra o que o app extrai

Procure parsing de HTML no app. No meu, uma função aplicava uma expressão regular aos dados da página embutidos na galeria:

```swift
static func media(fromGallery html: String) -> [String: (poster: String, preview: String, portrait: Bool)] {
    let s = html.replacingOccurrences(of: "\\\"", with: "\"")
    let re = try! NSRegularExpression(pattern:
        #"\{"key":"([a-z0-9-]+/[a-z0-9-]+)","name":"[^"]*","href":"[^"]*","engineName":"[^"]*","posterUrl":"([^"]+)","previewUrl":"([^"]+)","portrait":(true|false)\}"#)
    // ... collect key -> (poster, preview, portrait)
}
```

Esse padrão depende da ordem exata dos campos e do escape de dados que um framework web serializa dentro da página. Qualquer mudança no componente da galeria o quebraria. Anote cada valor que o scraper extrai. Esses são os campos que o seu feed precisa ter.

## Passo 2: adicione os campos ao feed JSON

Veja de onde a página tira esses valores. No meu caso, todo registro de template no servidor já tinha `posterUrl`, `previewUrl`, `width` e `height`; o feed de busca só não os incluía. A mudança foram três linhas no route handler:

```ts
export const revalidate = 3600;

export async function GET(request: Request) {
  const entries = templatesIn({ kind: 'hub' }).map((t) => ({
    key: t.key,
    name: t.name,
    href: templatePath(t),
    engineName: engineName(t.engine),
    categoryName: categoryName(t.category),
    summary: t.summary ?? '',
    // Card media for the apps, so they never parse the gallery page.
    posterUrl: t.posterUrl,
    previewUrl: t.previewUrl,
    portrait: t.height > t.width,
  }));
  return NextResponse.json({ entries }, {
    headers: { 'Cache-Control': 'public, s-maxage=3600, stale-while-revalidate=86400' },
  });
}
```

Adicionar campos é retrocompatível. A caixa de busca do site, que também usa esse feed, ignora os campos que não lê. Deixe um comentário dizendo que um app depende desse formato, para a próxima pessoa não enxugar o código.

Depois do deploy, você deve ver os campos novos com curl:

```bash
curl -s "https://app.example.com/api/templates/search?locale=en" | head -c 400
```

## Passo 3: leia o feed primeiro e use a página como fallback

O app não deveria esperar o deploy do servidor, e servidores antigos (ou uma resposta em cache da CDN) podem continuar devolvendo o formato antigo por um tempo. Então o app usa os campos novos quando existem e só busca a página quando alguma entrada não os tem:

```swift
let list = try await fetch("https://app.example.com/api/templates/search?locale=en")
let entries = (try JSONSerialization.jsonObject(with: list) as? [String: Any])?["entries"] as? [[String: Any]] ?? []

// Older servers don't send media. Only then read it from the public page.
var media: [String: (poster: String, preview: String, portrait: Bool)] = [:]
if entries.contains(where: { $0["posterUrl"] == nil }),
   let page = try? await fetch("https://app.example.com/templates") {
    media = Self.media(fromGallery: String(decoding: page, as: UTF8.self))
}

let templates = entries.compactMap { e -> WebTemplate? in
    guard let key = e["key"] as? String, let name = e["name"] as? String else { return nil }
    let m = media[key]
    return WebTemplate(key: key, name: name,
                       poster: (e["posterUrl"] as? String) ?? m?.poster,
                       preview: (e["previewUrl"] as? String) ?? m?.preview,
                       portrait: (e["portrait"] as? Bool) ?? m?.portrait ?? false)
}
```

Três detalhes importam:

- **O fallback é um `try?`.** Se o download da página ou a regex falhar, os templates aparecem do mesmo jeito, só que sem imagens. É o feed que decide se a lista carrega ou não.
- **Fallback campo a campo.** Cada campo prefere o feed e só usa o valor extraído se o feed não o enviou.
- **Um comentário com prazo.** O meu diz que o fallback "pode sair quando todos os servidores devolverem os campos". Sem essa nota, código morto fica para sempre.

Testei no celular antes do deploy do servidor: os 281 templates mostraram miniaturas, pelo fallback. Depois do deploy, o mesmo build usa o feed e nunca baixa a página.

## Passo 4: deixe a lista em cache e atualize em segundo plano

Os templates aparecem na tela inicial, na aba Templates e na folha Motion do editor, então a lista precisa surgir na hora e funcionar offline. O app mostra primeiro a última lista salva e a substitui quando a rede responde:

```swift
private var cacheURL: URL {
    FileManager.default.urls(for: .cachesDirectory, in: .userDomainMask)[0]
        .appendingPathComponent("templates.json")
}

func load(force: Bool = false) async {
    if templates.isEmpty, let data = try? Data(contentsOf: cacheURL),
       let cached = try? JSONDecoder().decode([WebTemplate].self, from: data) {
        templates = cached                              // instant, also offline
    }
    guard force || !loading else { return }
    loading = true; defer { loading = false }
    do {
        let next = try await fetchTemplates()           // Step 3
        guard !next.isEmpty else { throw URLError(.zeroByteResource) }
        templates = next
        if let data = try? JSONEncoder().encode(next) { try? data.write(to: cacheURL) }
    } catch {
        if templates.isEmpty { self.error = "Couldn't load templates. Check your connection." }
    }
}
```

- **Nunca troque uma lista boa por uma vazia.** Uma resposta vazia é tratada como erro, então um deploy ruim não consegue apagar o cache.
- **Só mostre erro quando não houver nada para mostrar.** Com uma lista em cache, uma atualização que falha passa em silêncio.
- **Caches, não Documents.** O iOS pode limpar o diretório Caches quando falta armazenamento, o que não tem problema para dados que dá para baixar de novo.
- **Busque os dados pesados só quando usar.** A lista é pequena. O código-fonte de um template vem de outro endpoint apenas quando alguém toca em "Use template", e esse endpoint exige uma conta logada.

Templates novos publicados no site aparecem na próxima vez que alguém abrir uma dessas telas, sem atualizar o app. O pull to refresh na aba Templates chama `load(force: true)`.

## Passo 5: publique em qualquer ordem e depois apague o fallback

Como o app lida com os dois formatos, não precisa coordenar lançamento:

| Situação | O que o app faz |
|---|---|
| Servidor antigo, app novo | O feed não tem `posterUrl`, o app baixa a página e a parseia (como antes) |
| Servidor novo, app antigo | O app antigo ignora os campos novos e continua parseando a página |
| Servidor novo, app novo | O app usa só o feed; a página nunca é baixada |
| Offline | O app mostra a lista em cache; imagens e prévias carregam das URLs quando a conexão volta |

Quando o servidor estiver no ar e as versões antigas do app tiverem saído de uso, apague o fallback e a regex. Até lá eles não custam nada com o feed completo, porque a página nunca é buscada.

## Solução de problemas

| Sintoma | Causa | Solução |
|---|---|---|
| Os templates mostram o nome, mas cards cinzas | O scraper parou de casar depois de uma mudança na página | Adicione os campos de mídia ao feed; é exatamente a falha que essa troca evita |
| Os campos novos não aparecem depois do deploy | A CDN ainda serve a resposta antiga em cache (`s-maxage=3600`) | Espere o cache expirar ou limpe-o; nesse meio-tempo o app usa o fallback |
| O app ainda baixa a página depois do deploy | Pelo menos uma entrada não tem `posterUrl` | Ache no servidor os templates sem mídia; a checagem é "qualquer entrada", de propósito |
| A lista fica vazia offline no primeiro uso | Ainda não há cache | Esperado; o primeiro uso precisa de rede uma vez |
| O feed devolve um array `entries` vazio | Um deploy ruim ou um bug de filtro no servidor | O app mantém a lista em cache porque respostas vazias contam como erro; corrija o servidor |

## Segurança

- **Devolva só dados públicos em feeds públicos.** As URLs de pôster e prévia já eram públicas na página. O código-fonte dos templates continua atrás de um endpoint com login.
- **Não confie cegamente em URLs.** O app carrega imagens e vídeos de onde o feed mandar. Sirva-os do seu próprio domínio de CDN e mantenha o feed em HTTPS.
- **Identifique seu cliente.** Meu app envia um header `X-Subclip-Client`. Não é segurança, mas permite ver o tráfego do app nos logs e aplicar um rate limit separado.
- **Headers de cache num feed público tudo bem; em dados personalizados, não.** `public, s-maxage` é o certo aqui porque todo usuário recebe a mesma lista.

## Se você usa um agente de IA para isso

- Peça ao agente para listar todos os lugares em que o app parseia HTML dos seus domínios. É uma auditoria rápida e de muito valor.
- Faça-o adicionar campos à API sem remover nem renomear nenhum, e rodar o type-check do web antes do deploy.
- Faça-o testar o app contra o servidor de produção atual antes do deploy, para provar que o caminho do fallback funciona.
- Peça também a explicação do risco em linguagem simples. Eu precisei dela, e foi o que tornou a mudança um sim fácil.

## Teste com um agente

```text
Audit my iOS app for scraping of my own website. 1) Search the Swift sources for
NSRegularExpression, "html", and fetches of non-/api/ URLs on my domain, and list each
with file and line. 2) For each one, name the API endpoint that should provide that data
instead, and the fields to add. 3) Don't change any code. Report each step as OK or the
exact error.
```

## Perguntas frequentes

### É ruim um app fazer scraping do próprio site?

Sim, para qualquer coisa de que o app dependa. A página é pensada para pessoas e muda com os redesigns, e o app não dá para consertar sem uma versão nova. Um endpoint JSON é um contrato estável.

### Preciso lançar o app e o servidor ao mesmo tempo?

Não. Se o app prefere os campos JSON novos e recorre à fonte antiga quando eles faltam, você pode publicar qualquer um dos dois primeiro.

### Adicionar campos à minha API quebra os clientes existentes?

Normalmente não. Clientes JSON ignoram os campos que não leem. O que quebra clientes é remover ou renomear campos.

### Como faço uma lista carregar na hora num app SwiftUI?

Salve a última resposta boa num arquivo no diretório Caches, mostre-a primeiro, depois atualize pela rede e troque só se a lista nova não estiver vazia.

### Preciso atualizar o app para mostrar itens novos do meu site?

Não, se o app lê a lista de uma API em tempo de execução. Os itens novos aparecem na próxima vez que o app atualizar a lista.

### Quando posso remover o fallback de HTML?

Quando todos os servidores devolverem os campos novos e as versões antigas do app que precisam da página não estiverem mais em uso. Deixe um comentário no código com essa condição.

## Próximos passos

Para ver como o resto do app é montado, leia [a arquitetura do AI Video Editor do Subclip](/blogs/build-video-editor-app-iphone-swiftui). Para o lado do servidor, veja [como hospedar um app Next.js no seu próprio VPS com o Coolify](/blogs/host-nextjs-on-vps-with-coolify). A mesma ideia, uma cópia limpa e legível por máquina em vez de fazer scraping de páginas, está por trás de [llms.txt e gêmeos em Markdown para agentes de IA](/blogs/llms-txt-and-markdown-twins-for-ai-agents). Os templates deste post são os do app de iPhone do [Subclip](subclip:inline-templates-feed).
