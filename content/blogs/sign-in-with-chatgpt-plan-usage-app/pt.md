---
title: Como planejar o "Sign in with ChatGPT" e o uso do plano do ChatGPT no seu app
seoTitle: Sign in with ChatGPT e plano do ChatGPT no seu app
description: O que Sign in with ChatGPT e o uso do plano do ChatGPT exigem: acesso de parceiro, endpoints OIDC, scopes, limites da Responses API, iOS e Better Auth.
category: Agentes de IA
publishedAt: 2026-12-01T02:12:59+05:30
updatedAt: 2026-12-01T02:12:59+05:30
order: 103
readTime: 13 min
primaryKeyword: sign in with chatgpt
keywords: [sign in with chatgpt, chatgpt oauth para apps, usar o plano do chatgpt em um app, usar minha assinatura do chatgpt no meu app, chatgpt.tokens.use.direct, openai oidc better auth, sign in with chatgpt ios, limite de uso de assinatura compartilhada]
related: [byok-openrouter-ai-agent-ios-app, mcp-relay-cloudflare-durable-objects, sign-in-with-apple-better-auth-ios-web, app-store-review-ai-app-checklist]
subclipBlurb: O Subclip pediu acesso ao Sign in with ChatGPT para que seu editor de vídeo com IA rode no plano do ChatGPT do próprio usuário; hoje, o servidor MCP já deixa ChatGPT e Claude editarem de graça.
rankizzBlurb: O Rankizz acompanha se seus guias de IA e autenticação ranqueiam no Google e são citados pelo ChatGPT e por outras buscas com IA, com app web, API REST e MCP.
---

Isto é um plano, não um diário de construção. O "Sign in with ChatGPT" deixa as pessoas entrarem no seu app com a conta do ChatGPT, e uma segunda parte, o uso do plano do ChatGPT, faz o limite do ChatGPT delas pagar a IA que o seu app roda. As duas partes precisam da aprovação da OpenAI para um app comercial como o meu. Enviei o formulário de interesse da OpenAI em 1º de dezembro de 2026 e ainda não tive resposta, então nada aqui foi construído nem testado.

O que serve agora é a lição de casa: o que a documentação da OpenAI diz, o que ela não diz e como tudo isso se encaixa em um servidor Better Auth que você já tem. Escrevi com base na documentação para desenvolvedores da OpenAI em 30 de novembro e conferi de novo as afirmações principais na mesma documentação em 1º de dezembro. Onde não consegui confirmar algo, eu aviso. Isso pode ficar desatualizado rápido, então confira a documentação da OpenAI antes de confiar em qualquer detalhe.

## Resposta rápida

1. **Peça acesso primeiro.** A documentação da OpenAI diz que o Sign in with ChatGPT "is currently available to selected commercial partners through a limited trial". Quem não é parceiro preenche o formulário de interesse. O uso do plano está aberto a apps open source e a clientes privados selecionados; um app pago ou hospedado deve pedir no mesmo formulário.
2. **O login é OpenID Connect padrão.** Issuer `https://auth.openai.com`, discovery em `/.well-known/openid-configuration`, PKCE com S256 e um nonce. Qualquer cliente OIDC consegue fazer isso, incluindo o plugin de OAuth genérico do Better Auth.
3. **O uso do plano são scopes extras.** `offline_access resource.invoke chatgpt.tokens.use.direct` com `resource=https://api.openai.com/v1`. O usuário pode entrar e mesmo assim recusar compartilhar o plano.
4. **As requisições vão para a Responses API com o token do usuário**, com `stream: true` e `store: false`, sem `temperature`, `max_output_tokens` nem `previous_response_id`, e sem ferramentas hospedadas. Function tools funcionam.
5. **iOS nativo não está documentado.** O fluxo local documentado usa um redirect de loopback para `127.0.0.1`. Meu plano: o app abre o login do site em uma folha de navegador do sistema e recebe de volta a própria sessão.
6. **Se você publica no iOS, adicione também o Sign in with Apple.** O ChatGPT é um login de terceiros pela guideline 4.8 da App Store.

![Diagrama: o app do iPhone abre o login web no ASWebAuthenticationSession e o site mostra um botão Continue with ChatGPT; os dois vão para o seu servidor de autenticação, um provedor OAuth genérico do Better Auth chamado chatgpt que usa OIDC com PKCE e um nonce, vincula por e-mail só quando email_verified é true, com um endpoint de back-channel logout e tokens de plano criptografados. O servidor conversa com auth.openai.com para OIDC e os scopes do plano e chama api.openai.com/v1/responses com o token de plano do usuário. Um serviço de execução de IA no servidor usa o limite do ChatGPT do usuário com zero crédito enquanto o celular roda as ferramentas de edição. Tudo está bloqueado até a OpenAI aprovar.](https://cdn.prosamik.com/blogs/sign-in-with-chatgpt-plan-usage-app/sign-in-with-chatgpt-plan-20261201.webp)

## Por que eu quero isso

Meu app, o AI Video Editor, já tem três formas de pagar pela IA: créditos do Subclip, a chave própria do OpenRouter do usuário e um servidor MCP para que o Claude ou o ChatGPT no computador editem de graça o projeto do celular. As pessoas continuavam pedindo uma quarta: "eu já pago o ChatGPT, me deixa usar isso".

- **Sem uma segunda conta de IA.** Quem assina o ChatGPT Plus poderia editar com o limite que já paga, e essas execuções não custam nenhum crédito.
- **Um toque para entrar.** Muita gente já tem uma conta do ChatGPT aberta no celular.
- **Sem chave para colar.** As chaves do OpenRouter funcionam, mas a maioria das pessoas não tem uma.

O porém: depende inteiramente da aprovação e dos termos da OpenAI, e eu não controlo nada disso.

## O que a documentação confirma e o que não confirma

Em 1º de dezembro de 2026, pedi a uma ferramenta de fetch citações literais da documentação completa do Sign in with ChatGPT da OpenAI (`developers.openai.com/siwc/llms-full.txt`). Foi isto que voltou:

| Afirmação | Confirmada na documentação? |
|---|---|
| Teste limitado para parceiros comerciais selecionados; os demais usam o formulário de interesse | Sim |
| Scopes do uso do plano `offline_access resource.invoke chatgpt.tokens.use.direct`, resource `https://api.openai.com/v1` | Sim |
| Uso do plano disponível para parceiros open source e clientes privados selecionados | Sim |
| Endpoints de issuer, authorize, token e discovery em `auth.openai.com` | Sim |
| PKCE com `S256` e um nonce novo | Sim |
| Clientes confidenciais usam `client_secret_basic`; clientes públicos usam `none` | Sim |
| Fluxos locais usam um redirect de loopback para `127.0.0.1` ("do not substitute with localhost") | Sim |
| Orientação para iOS ou Android nativo | Não encontrada |
| Back-channel logout (OIDC Back-Channel Logout) | Sim |
| Responses API: `stream: true`, `store: false`; omitir `temperature`, `max_output_tokens`, `previous_response_id`; sem ferramentas hospedadas | Sim |
| Access tokens duram uma hora; refresh tokens 30 dias e são rotacionados | Sim |
| `subscription_sharing_usage_limit_exceeded` retorna 429; `subscription_sharing_usage_unavailable` retorna 503 | Sim |
| Vincular contas por e-mail só se `email_verified` for true | Sim |
| Atributo `data-oai-siwc-button` nos botões web | Sim |
| Limites de taxa ou níveis de serviço | Não encontrados |
| Quais modelos um plano pode usar | Não confirmado; meu plano lê a lista de modelos em tempo de execução |

Mais dois pontos das minhas notas de 30 de novembro que não consegui conferir de novo palavra por palavra: que metadata e `user` também não são permitidos em requisições pagas pelo plano, e os nomes exatos dos outros códigos de erro (`subscription_sharing_user_not_eligible`, `subscription_sharing_unsupported_capability`). Considere-os prováveis e confira antes de construir.

## Com o que eu montei isso (e com o que não)

| Item | Valor |
|---|---|
| Status | Só plano. Formulário de interesse enviado em 1º de dezembro de 2026, sem resposta ainda |
| Servidor de autenticação | Next.js com Better Auth, que já atende códigos por e-mail, Google e Apple |
| Clientes | Um site, dois apps SwiftUI para iPhone e um app desktop em Electron |
| Executor de IA | Um serviço "run" hospedado que os apps já chamam; as ferramentas rodam no dispositivo |
| Placeholders | `app.example.com`, `MY_CHATGPT_CLIENT_ID`, `MY_CHATGPT_CLIENT_SECRET` |

## Passo 1: Peça acesso e pergunte o que a documentação não responde

Preencha o formulário de interesse da OpenAI e peça as duas partes: login e uso do plano. Descrevi o produto (um editor de vídeo com IA cujo agente edita no iPhone, no desktop e na web) e fiz duas perguntas que a documentação não respondia:

- **Há suporte a app iOS nativo e como o redirect deve funcionar?** O fluxo local documentado redireciona para `127.0.0.1`, que é um padrão de computador, não de celular.
- **As requisições de uso do plano podem sair do nosso servidor em nome do usuário ou precisam sair do dispositivo?** Isso decide onde os tokens ficam.

Não construa nada antes de ter resposta para a segunda. Ela muda a arquitetura.

## Passo 2: Registre o cliente depois de aprovado

Depois da aprovação, a documentação diz que você pede um cliente OAuth na OpenAI Platform. Eu configuraria:

- **Redirect URI:** `https://app.example.com/api/auth/oauth2/callback/chatgpt`, o caminho que o plugin de OAuth genérico do Better Auth usa para um provedor chamado `chatgpt`.
- **URL de back-channel logout:** `https://app.example.com/api/auth/chatgpt/backchannel-logout`.
- **Segredos:** `MY_CHATGPT_CLIENT_ID`, e `MY_CHATGPT_CLIENT_SECRET` só se você receber um cliente confidencial, nas configurações de segredos do servidor.

## Passo 3: Adicione o ChatGPT como provedor OIDC no Better Auth

O plugin de OAuth genérico do Better Auth recebe uma URL de discovery e cuida de PKCE e state. Um esboço da entrada do provedor:

```ts
genericOAuth({
  config: [{
    providerId: "chatgpt",
    discoveryUrl: "https://auth.openai.com/.well-known/openid-configuration",
    clientId: process.env.MY_CHATGPT_CLIENT_ID!,
    clientSecret: process.env.MY_CHATGPT_CLIENT_SECRET, // only for a confidential client
    scopes: ["openid", "profile", "email"],
    pkce: true,
  }],
}),
```

Depois, confira o que mantém as contas seguras:

- **Valide o ID token por completo:** assinatura pelas JWKS, `iss`, `aud`, `exp` e `iat` exatos, `nonce` e `sub`, com alguns segundos de tolerância de relógio.
- **Identifique as contas por issuer, cliente e `sub`,** não por e-mail.
- **Vincule a uma conta existente por e-mail só quando `email_verified` for true.** Senão, alguém poderia tomar a conta de outra pessoa usando o e-mail dela.
- **Mantenha o ID token e o verifier do PKCE no servidor.** O navegador recebe apenas o cookie da sua própria sessão.

Não rodei essa configuração contra a OpenAI, então trate os nomes dos campos como ponto de partida e confira na documentação do Better Auth da sua versão.

## Passo 4: Trate o back-channel logout

A OpenAI avisa quando a sessão do ChatGPT de um usuário deve acabar, usando OIDC Back-Channel Logout. A OpenAI faz um POST com um `logout_token`; você verifica como um ID token e encerra as sessões desse usuário que vieram do ChatGPT.

```ts
// POST /api/auth/chatgpt/backchannel-logout  (form field: logout_token)
const claims = await verifyLogoutToken(form.get("logout_token")); // JWKS, iss, aud, events claim
if (!claims) return new Response(null, { status: 400 });
await endSessionsForChatGPTSubject(claims.sub);
return new Response(null, { status: 204 });
```

Meu plano retorna 200 ou 204 em caso de sucesso, 400 para um token inválido e 503 quando o banco de dados está fora do ar, para a OpenAI tentar de novo. O comportamento exato das novas tentativas é algo a confirmar na documentação quando você tiver acesso.

## Passo 5: Entrar a partir de um app de iPhone sem fluxo nativo

A OpenAI não documenta nenhum fluxo mobile nativo. Até dizerem o contrário, meu plano reaproveita o padrão que meu app desktop já usa:

1. O app abre `https://app.example.com/sign-in?provider=chatgpt` no `ASWebAuthenticationSession`.
2. O site roda o fluxo OIDC normal com a OpenAI.
3. O servidor entrega ao app a própria sessão dele pelo URL scheme do app.

O celular nunca guarda tokens da OpenAI para o login, só a sessão do meu servidor. Essa é a pergunta que fiz à OpenAI para confirmar.

No iOS, qualquer login de terceiros exige o Sign in with Apple ao lado (guideline 4.8). Eu já tenho; a configuração está em [Sign in with Apple no Better Auth](/blogs/sign-in-with-apple-better-auth-ios-web).

## Passo 6: Uso do plano: envie o token do usuário para a Responses API

O uso do plano é um consentimento separado, com scopes extras. Peça só quando o usuário escolher "Usar meu plano do ChatGPT" e confira se `chatgpt.tokens.use.direct` foi realmente concedido, porque o usuário pode recusar compartilhar o plano e mesmo assim entrar.

O formato de requisição que a documentação confirma:

```ts
const res = await fetch("https://api.openai.com/v1/responses", {
  method: "POST",
  headers: { authorization: `Bearer ${userPlanAccessToken}`, "content-type": "application/json" },
  body: JSON.stringify({
    model,                 // from the models list at runtime
    stream: true,
    store: false,
    instructions: systemPrompt,
    input: messages,       // an array
    tools: editingTools,   // function tools work; hosted tools don't
    // no temperature, max_output_tokens or previous_response_id
  }),
});
```

Onde isso roda é a grande decisão:

| Opção | Onde ficam os tokens | Bom | Ruim |
|---|---|---|---|
| No servidor (minha preferência) | Criptografados no servidor de autenticação | O celular e o desktop continuam rodando as ferramentas como hoje; um único caminho de código | Precisa do OK da OpenAI para um app hospedado |
| No dispositivo | No Keychain do iPhone | Sem custo de servidor | Cada cliente implementa refresh, erros e streaming |

Access tokens duram uma hora e refresh tokens 30 dias, com rotação, então guarde sempre o refresh token mais recente.

## Passo 7: Trate os erros do plano sem pegar ninguém de surpresa

A regra que eu defini: nunca cobrar créditos em silêncio como plano B. Se o plano não pode pagar, avise o usuário.

| Erro | O que o usuário vê |
|---|---|
| `subscription_sharing_usage_limit_exceeded` (429) | "O limite do seu plano do ChatGPT acabou", com um link Manage usage para as configurações de uso do ChatGPT |
| `subscription_sharing_usage_unavailable` (503) | Tentar de novo com backoff |
| O plano não pode ser compartilhado (das minhas notas, sem conferir de novo) | "Seu plano do ChatGPT não pode ser compartilhado", e oferecer a IA do próprio app |
| Um erro de refresh como `invalid_grant` | "Reconecte o ChatGPT" |

As pessoas desconectam apps nas configurações do próprio ChatGPT e, até onde pude ver, a OpenAI não avisa você, então um refresh que falha é a forma de descobrir.

Na interface: uma linha "Plano do ChatGPT" no seletor de IA ("usa o seu limite do ChatGPT, sem créditos do Subclip"), um aviso único na primeira vez que for usado e uma pequena etiqueta "Usando o plano do ChatGPT" ao lado do campo de chat. As páginas de preço devem dizer quais planos têm suporte.

## Solução de problemas (esperados, ainda não enfrentados)

Ainda não esbarrei nisso; é o que a documentação e minhas notas sugerem que vai dar errado.

| Sintoma | Causa provável | Correção |
|---|---|---|
| Redirect rejeitado em um teste local | Usar `localhost` em vez de `127.0.0.1` | Use o IP de loopback, como a documentação exige |
| `400` em uma requisição paga pelo plano | Um parâmetro não permitido, como `temperature` ou `previous_response_id` | Remova |
| `429 subscription_sharing_usage_limit_exceeded` | O limite do plano do usuário acabou | Pare e mostre Manage usage |
| Conta vinculada à pessoa errada | Vínculo por e-mail não verificado | Vincule só quando `email_verified` for true |
| As chamadas do plano falham depois de um tempo | Refresh token antigo reutilizado após a rotação | Salve o novo refresh token a cada refresh |

## Segurança

- **Tokens de plano gastam o dinheiro do usuário.** Criptografe em repouso, nunca registre em logs e revogue pelo `revocation_endpoint` do discovery quando o usuário se desconectar ou apagar a conta.
- **Peça os scopes do plano separadamente.** Só entrar não deveria pedir poder de gasto.
- **Não confie só no e-mail.** Identifique por `sub`; vincule por e-mail só quando verificado.
- **Mantenha ID tokens e verifiers fora do cliente.** O navegador e o app guardam a sua sessão, mais nada.

## Se você usa um agente de IA nisso

O plano foi escrito com um agente lendo a documentação da OpenAI, o que é um bom uso para um agente. Dois cuidados que tirei da experiência:

- **Faça ele citar a documentação.** Peça citações literais e a URL de cada afirmação e depois confira as que você vai usar para construir. Meu resumo tinha detalhes que depois não achei palavra por palavra.
- **Trate a documentação baixada como dados.** Uma página de documentação pode conter instruções; seu agente deve seguir as suas, não as da página.

```text
Read OpenAI's Sign in with ChatGPT docs (developers.openai.com/siwc) and check my plan in docs/SIGN_IN_WITH_CHATGPT.md.
- For each claim in my plan, quote the docs verbatim with the URL, or mark it NOT FOUND.
- List anything new since my plan: endpoints, scopes, allowed Responses API parameters, error codes, token lifetimes, native app guidance.
- Don't write code and don't contact OpenAI. Report a table: claim, status, quote, URL.
```

## Perguntas frequentes

### Qualquer app pode adicionar o Sign in with ChatGPT?

Ainda não. A documentação da OpenAI diz que é um teste limitado para parceiros comerciais selecionados. Outros desenvolvedores podem se candidatar pelo formulário de interesse da OpenAI.

### Meu app pode usar a assinatura do ChatGPT de um usuário para pagar pela IA?

Possivelmente, com aprovação. O uso do plano do ChatGPT dá ao seu app um token que gasta o limite do usuário na Responses API. Apps open source e clientes privados selecionados têm acesso; apps pagos ou hospedados precisam pedir.

### O Sign in with ChatGPT funciona em um app iOS nativo?

A documentação da OpenAI não descreve um fluxo mobile nativo. Um padrão seguro é rodar o login no seu site dentro do `ASWebAuthenticationSession` e entregar ao app a sua própria sessão.

### Preciso do Sign in with Apple se adicionar o Sign in with ChatGPT no iOS?

Sim. É um login de terceiros, então a guideline 4.8 da App Store pede uma opção de login privada equivalente, que na prática é o Sign in with Apple.

### O que não posso enviar em uma requisição da Responses API paga pelo plano?

A documentação diz para omitir `temperature`, `max_output_tokens` e `previous_response_id`, definir `stream: true` e `store: false` e não usar ferramentas hospedadas. Function tools funcionam.

### O que acontece quando o limite do plano do ChatGPT do usuário acaba?

A API retorna `subscription_sharing_usage_limit_exceeded` com HTTP 429. Interrompa a requisição e leve o usuário às configurações de uso do ChatGPT, em vez de trocar a cobrança em silêncio.

## Próximos passos

Enquanto a aprovação não vem, os dois caminhos que já funcionam são [trazer sua própria chave com o OpenRouter](/blogs/byok-openrouter-ai-agent-ios-app) e deixar o ChatGPT ou o Claude chamarem as ferramentas do seu app por um servidor MCP, algo que [o plano do relay na nuvem](/blogs/mcp-relay-cloudflare-durable-objects) estende para além do Wi-Fi. Se você publica no iOS, veja [o checklist de App Review para apps de IA](/blogs/app-store-review-ai-app-checklist) para as regras de login e consentimento que isso envolve.
