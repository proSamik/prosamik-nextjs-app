---
title: Como colocar um gateway OAuth na frente de um servidor MCP self-hosted (conectores do claude.ai)
seoTitle: Como adicionar OAuth a um servidor MCP self-hosted
description: Os conectores do claude.ai não enviam header bearer. Um gateway OAuth 2.1 pequeno, com metadados, registro de clientes e PKCE, resolve para MCP self-hosted.
category: Servidores MCP
publishedAt: 2026-12-01T06:33:34+05:30
updatedAt: 2026-12-01T06:33:34+05:30
order: 144
readTime: 16 min
primaryKeyword: gateway oauth para mcp
keywords: [oauth mcp, conector personalizado claude.ai, oauth servidor mcp remoto, registro dinâmico de clientes mcp, oauth protected resource metadata, pkce servidor mcp, regra de path cloudflared, mcp self-hosted claude, authorization server metadata mcp, streamable http mcp oauth]
related: [run-claude-code-remotely-mcp-cloudflare-tunnel, deploy-mcp-server-nextjs-coolify, cloudflare-tunnel-guide, mcp-relay-cloudflare-durable-objects]
subclipBlurb: O Subclip traz o próprio servidor MCP nos editores de vídeo para desktop e iPhone, então um agente pode editar um projeto enquanto você acompanha.
rankizzBlurb: O Rankizz acompanha se seus guias de MCP rankeiam no Google e são citados por buscas com IA, e tem o próprio servidor MCP para agentes.
---

Um conector personalizado do claude.ai não consegue enviar um header `Authorization: Bearer` que você escolhe. Ele fala OAuth: encontra os metadados do seu servidor, se registra sozinho, leva você a uma página de login e pega o próprio token. Se o seu servidor MCP self-hosted só confere um bearer token estático, o claude.ai não consegue usá-lo. Este guia mostra como colocar um pequeno gateway OAuth 2.1 na frente dele, sem mexer no servidor.

É para quem hospeda um app com servidor MCP e quer usá-lo no claude.ai, na web ou no celular, e não só no Claude Code. Foi escrito a partir de um projeto real: um gateway de cerca de 400 linhas de Node, sem dependências, na frente do OpenMausBot, um app open source de equipes de agentes que eu hospedo a partir da imagem oficial. Não consigo alterar essa imagem, então todo o OAuth fica no gateway. Os hostnames, portas e nomes abaixo são placeholders.

![Diagrama: um conector personalizado do claude.ai se conecta por HTTPS a um Cloudflare Tunnel com um hostname público. O cloudflared no servidor tem uma regra de path: os caminhos /mcp, /oauth-gw/ e /.well-known/oauth- vão para o gateway OAuth em 127.0.0.1, e todos os outros caminhos vão direto para o app. O gateway serve metadata, register, authorize, token e /mcp, e chama a API de aprovação de login do app, a verificação de sessão e as ferramentas com o mesmo token.](https://cdn.prosamik.com/blogs/oauth-gateway-self-hosted-mcp-claude-connectors/gateway-architecture-20261201.svg)

## Resposta rápida

1. Responda `401` em `/mcp` sem token, com um header `WWW-Authenticate` apontando para os seus protected resource metadata.
2. Sirva dois documentos de metadados: `/.well-known/oauth-protected-resource` e `/.well-known/oauth-authorization-server`.
3. Implemente o registro dinâmico de clientes (`/register`), uma página authorize que exija PKCE com S256 e um endpoint de token que confira o verifier.
4. Para o login, reaproveite a aprovação de login do próprio app, de modo que o access token seja uma sessão normal do app que o usuário pode revogar.
5. Roteie só esses caminhos para o gateway com uma regra de path no cloudflared e deixe o resto do app em paz.

```bash
curl -si -X POST https://app.example.com/mcp -H 'content-type: application/json' -d '{}' | grep -i www-authenticate
# WWW-Authenticate: Bearer resource_metadata="https://app.example.com/.well-known/oauth-protected-resource/mcp", error="invalid_token", ...
```

## Por que o claude.ai precisa de OAuth

Claude Code, Codex e Cursor deixam você adicionar um servidor MCP remoto com um header, então um bearer token longo e aleatório basta. Os conectores personalizados do claude.ai funcionam diferente. Você cola uma URL e o claude.ai faz o resto seguindo a especificação de autorização do MCP:

1. Ele chama a URL do seu MCP e espera um `401` com um ponteiro para os metadados.
2. Lê os metadados para achar o seu authorization server.
3. Se registra como cliente (registro dinâmico de clientes), porque você nunca deu um client ID a ele.
4. Abre a sua página authorize no navegador, com um PKCE challenge.
5. Troca o código por um access token e envia esse token em toda chamada MCP.

Se o seu servidor pular qualquer uma dessas etapas, o conector não é adicionado. Se você já tem um servidor MCP no seu próprio app, o mais limpo é adicionar OAuth ali; veja [como fazer deploy de um servidor MCP em Next.js no Coolify](/blogs/deploy-mcp-server-nextjs-coolify). O gateway é a saída quando você não pode alterar o servidor, como acontece com uma imagem de terceiros.

## Onde eu rodei isso

| Item | Valor |
|---|---|
| App upstream | OpenMausBot a partir da imagem oficial de contêiner, com deploy pelo Coolify |
| MCP upstream | Um módulo Node dentro da imagem que trata as mensagens MCP e as chamadas de ferramentas com o token de sessão do usuário |
| Gateway | Um único arquivo Node 20, sem dependências, cerca de 400 linhas |
| Como roda | `docker run --network host` simples, ligado a `127.0.0.1:<gateway-port>`, construído a partir da imagem do próprio app para poder importar o módulo MCP |
| Acesso público | Cloudflare Tunnel com uma regra de path na config do cloudflared |
| Clientes testados | Um conector personalizado do claude.ai; o Claude Code com header bearer também continua funcionando |
| Placeholders | `app.example.com`, `<gateway-port>` (uso 8790 nos exemplos), `/oauth-gw/` como prefixo de path do gateway |

## Etapa 1: devolva 401 com um ponteiro para os metadados

Tudo começa com o endpoint MCP dizendo "faça login, e é por aqui". O valor `resource_metadata` em `WWW-Authenticate` é como o claude.ai encontra o resto.

```js
// gateway.mjs (simplified on purpose)
const PUBLIC_URL = process.env.PUBLIC_URL;            // https://app.example.com
const RESOURCE_METADATA = `${PUBLIC_URL}/.well-known/oauth-protected-resource/mcp`;

function unauthorized(res, desc) {
  res.writeHead(401, {
    'Content-Type': 'application/json',
    'WWW-Authenticate': `Bearer resource_metadata="${RESOURCE_METADATA}", error="invalid_token", error_description="${desc}"`,
    'Access-Control-Expose-Headers': 'WWW-Authenticate, Mcp-Session-Id',
  });
  res.end(JSON.stringify({ error: 'invalid_token', error_description: desc }));
}
```

Exponha `WWW-Authenticate` nos headers de CORS. Senão, os clientes que rodam no navegador não conseguem lê-lo.

## Etapa 2: sirva os dois documentos de metadados

Os protected resource metadata dizem qual é a URL do seu MCP e o authorization server dele. Os authorization server metadata listam os endpoints e o que eles suportam.

```js
// gateway.mjs (simplified on purpose)
const BASE = '/oauth-gw';
const resourceMetadata = () => ({
  resource: `${PUBLIC_URL}/mcp`,
  authorization_servers: [PUBLIC_URL],
  bearer_methods_supported: ['header'],
  scopes_supported: ['app'],
});
const authServerMetadata = () => ({
  issuer: PUBLIC_URL,
  authorization_endpoint: `${PUBLIC_URL}${BASE}/authorize`,
  token_endpoint: `${PUBLIC_URL}${BASE}/token`,
  registration_endpoint: `${PUBLIC_URL}${BASE}/register`,
  response_types_supported: ['code'],
  grant_types_supported: ['authorization_code'],
  code_challenge_methods_supported: ['S256'],
  token_endpoint_auth_methods_supported: ['none'],
  scopes_supported: ['app'],
});
```

Sirva cada um tanto no caminho simples quanto no caminho com `/mcp` no fim (`/.well-known/oauth-protected-resource` e `/.well-known/oauth-protected-resource/mcp`), porque os clientes tentam os dois. Eu também respondo `/.well-known/openid-configuration` com os authorization server metadata, já que alguns clientes olham ali primeiro.

Confira:

```bash
curl -s https://app.example.com/.well-known/oauth-protected-resource/mcp | jq .
curl -s https://app.example.com/.well-known/oauth-authorization-server | jq .registration_endpoint
```

Você deve ver JSON com as suas URLs públicas, não `localhost`. Se aparecer o HTML do app upstream, a regra de path do túnel ainda não está mandando esses caminhos para o gateway (etapa 6).

## Etapa 3: registre clientes sem banco de dados

Registro dinâmico de clientes significa que qualquer pessoa pode registrar um cliente. Guardar cada um exigiria um banco de dados. Em vez disso, o gateway faz o `client_id` carregar os próprios metadados, assinados com um segredo que só o gateway conhece:

```js
// gateway.mjs (simplified on purpose)
import { createHmac } from 'node:crypto';
const SECRET = process.env.GATEWAY_SECRET;            // 32+ random characters, set outside the image
const hmac = (s) => createHmac('sha256', SECRET).update(s).digest('base64url');

function makeClientId(meta) {                         // meta = { redirectUris, name, issuedAt }
  const payload = Buffer.from(JSON.stringify(meta)).toString('base64url');
  return `${payload}.${hmac(`client:${payload}`)}`;
}
function readClientId(id) {
  const [payload, sig] = String(id).split('.');
  if (!payload || !sig || !safeEqual(sig, hmac(`client:${payload}`))) return null;
  return JSON.parse(Buffer.from(payload, 'base64url').toString());
}
```

Em `/register`, aceite apenas redirect URIs seguras: `https`, `http` de loopback (para clientes locais) e esquemas personalizados de apps, mas nunca `javascript:`, `data:` ou `file:`. Devolva `201` com o `client_id` e `token_endpoint_auth_method: "none"`, porque um cliente público não tem segredo.

O gateway não guarda estado dos clientes: reinícios e novos deploys não quebram os conectores existentes, desde que o segredo continue o mesmo.

## Etapa 4: authorize com PKCE, usando a aprovação de login do próprio app

![Diagrama: sequência de login entre o claude.ai, o gateway e o app. 1, o claude.ai faz POST em /mcp sem token e recebe 401 com resource_metadata. 2, busca os metadados well-known. 3, faz POST em /register e recebe um client_id assinado. 4, abre /authorize com um PKCE challenge. 5, o gateway inicia uma solicitação de login no app, e o usuário clica em Allow no app. 6, o gateway redireciona de volta com um code. 7, o claude.ai faz POST em /token com o verifier e recebe um access token, que é a sessão do app. 8, o claude.ai faz POST em /mcp com o bearer token, e o gateway faz a chamada da ferramenta ao app com esse token.](https://cdn.prosamik.com/blogs/oauth-gateway-self-hosted-mcp-claude-connectors/oauth-sequence-20261201.svg)

O gateway não tem usuários nem senhas próprios. O app já tem um jeito de autorizar um dispositivo novo: o login pelo terminal. Uma CLI pede um login, o app mostra um código curto e um usuário já logado clica em Allow. O gateway usa esse mesmo fluxo:

1. **`GET /authorize`** confere a assinatura do client ID, se `redirect_uri` é uma das que o cliente registrou, `response_type=code` e se há um `code_challenge` com método `S256`. Mostra uma página curta: qual app quer acesso e um botão Continuar.
2. **`POST /authorize`** pede ao app para iniciar um login de dispositivo, com um rótulo como `MCP: Claude (claude.ai)`. A página mostra o código do app e consulta a aprovação de tempos em tempos.
3. **O usuário aprova no app.** O app entrega ao gateway um token de sessão normal.
4. **O gateway cria um código de autorização de uso único** (aleatório, válido por 5 minutos) preso ao client ID, à redirect URI e ao PKCE challenge, e redireciona de volta com `code`, `state` e `iss`.

```js
// gateway.mjs (simplified on purpose)
function checkAuthorizeParams(q) {
  const client = readClientId(q.client_id);
  if (!client) return { error: 'Unknown app. Remove the connector and add it again.' };
  if (!client.redirectUris.includes(q.redirect_uri)) return { error: 'Return address does not match.' };
  if (q.response_type !== 'code') return { error: 'Unsupported response_type.' };
  if (!q.code_challenge || q.code_challenge_method !== 'S256') return { error: 'PKCE (S256) is required.' };
  return { client };
}
```

Escreva as mensagens de erro pensando em quem está olhando para a página. "Remove the connector and add it again" é exatamente o que a pessoa precisa fazer quando o segredo mudou.

Como o access token é uma sessão do app, ele aparece na lista de dispositivos conectados do app. Revogá-lo ali desconecta aquele conector. Não precisa de um armazenamento de tokens separado.

## Etapa 5: troque o código e sirva MCP

O endpoint de token é curto. O código é de uso único, então apague-o antes de conferir qualquer outra coisa:

```js
// gateway.mjs (simplified on purpose)
async function token(body, res) {
  if (body.grant_type !== 'authorization_code') return fail(res, 'unsupported_grant_type');
  const c = codes.get(body.code);
  if (!c) return fail(res, 'invalid_grant', 'unknown or expired code');
  codes.delete(body.code);                                        // single use
  if (Date.now() > c.expiresAt) return fail(res, 'invalid_grant', 'code expired');
  if (body.redirect_uri && body.redirect_uri !== c.redirectUri) return fail(res, 'invalid_grant');
  const challenge = sha256(body.code_verifier || '').toString('base64url');
  if (!safeEqual(challenge, c.challenge)) return fail(res, 'invalid_grant', 'PKCE verification failed');
  send(res, 200, { access_token: c.sessionToken, token_type: 'Bearer', scope: c.scope });
}
```

Em `POST /mcp`, confira o bearer token no endpoint de sessão do próprio app e passe a mensagem JSON-RPC para o módulo MCP upstream com esse token. Duas escolhas que funcionaram bem:

- **Faça cache das verificações de token por pouco tempo**: 60 segundos para um token válido, 10 segundos para um inválido, com um hash do token como chave. As chamadas de ferramentas continuam rápidas e um token revogado para de funcionar em menos de um minuto.
- **Se a verificação de sessão do app devolver um 5xx, deixe a chamada passar.** A chamada da ferramenta falha com o erro real do app, em vez de obrigar o usuário a fazer login de novo durante uma queda curta.

Responda `405` para `GET /mcp` (sem event stream), `202` sem corpo quando uma mensagem não tem resposta, e desligue o timeout de requisição do servidor Node, porque algumas ferramentas levam minutos para responder. Para o lado do protocolo em detalhe, meu [post sobre o servidor MCP no iPhone](/blogs/swift-ios-app-mcp-server-wifi) percorre as mesmas regras de JSON-RPC.

Os bearer tokens que você já tinha continuam funcionando. O Claude Code pode seguir usando um header com um token de sessão do app, então um único endpoint atende os dois tipos de cliente.

## Etapa 6: roteie só os caminhos OAuth para o gateway no cloudflared

O app já tinha um hostname público pelo Cloudflare Tunnel. Em vez de um segundo hostname, adicionei uma regra de path acima da regra do app, para que só os caminhos de MCP e OAuth vão para o gateway:

```yaml
# /etc/cloudflared/config.yml (simplified on purpose)
tunnel: <tunnel-id>
credentials-file: /etc/cloudflared/<tunnel-id>.json
ingress:
  - hostname: app.example.com
    path: ^/(mcp$|oauth-gw/|\.well-known/oauth-)
    service: http://127.0.0.1:8790
  - hostname: app.example.com
    service: http://127.0.0.1:3000
  - service: http_status:404
```

O cloudflared confere as regras de cima para baixo e `path` é uma expressão regular, então a ordem importa. Faça backup do arquivo antes de editar e depois reinicie o cloudflared:

```bash
sudo cp /etc/cloudflared/config.yml /etc/cloudflared/config.yml.bak-$(date +%F)
sudo cloudflared tunnel ingress validate
sudo cloudflared tunnel ingress rule https://app.example.com/mcp      # should match the gateway rule
sudo systemctl restart cloudflared
```

Você deve ver a URL `/mcp` bater com a primeira regra e qualquer outra URL bater com o app. Se você gerencia o túnel no dashboard da Cloudflare em vez de um arquivo de config, adicione lá um public hostname com o mesmo path. Para o básico de túneis, veja o [guia do Cloudflare Tunnel](/blogs/cloudflare-tunnel-guide) e, para outro setup de MCP self-hosted atrás de um túnel, [rodar o Claude Code remotamente com um servidor MCP e Cloudflare Tunnel](/blogs/run-claude-code-remotely-mcp-cloudflare-tunnel).

## Etapa 7: rode o gateway e adicione o conector

Eu rodo o gateway como um contêiner simples, construído a partir da imagem atual do app para que ele possa importar direto o módulo MCP do app:

```bash
# run-gateway.sh (simplified on purpose)
IMAGE=$(docker inspect --format '{{.Config.Image}}' <app-container>)
docker rm -f mcp-gateway 2>/dev/null
docker run -d --name mcp-gateway --restart unless-stopped --network host \
  --env-file ./gateway.env \
  -e HOST=127.0.0.1 -e PORT=8790 -e PUBLIC_URL=https://app.example.com \
  -v "$PWD/gateway.mjs:/gateway/gateway.mjs:ro" \
  --health-cmd "node -e \"fetch('http://127.0.0.1:8790/oauth-gw/health').then(r=>process.exit(r.ok?0:1),()=>process.exit(1))\"" \
  "$IMAGE" node /gateway/gateway.mjs
```

O `gateway.env` guarda o `GATEWAY_SECRET` e só o seu usuário deve conseguir lê-lo. Depois, no claude.ai, adicione um conector personalizado com a URL `https://app.example.com/mcp`. Você deve ver a página Continuar do gateway, depois o código de aprovação do app e, depois de clicar em Allow no app, o conector lista as ferramentas do app.

## O que deu errado no começo

| O que aconteceu | Por quê | O que eu fiz |
|---|---|---|
| O contêiner do gateway sempre aparecia como unhealthy | Ele herdava o healthcheck da imagem do app, que testa a porta do app, não a do gateway | Defini o `--health-cmd` próprio do gateway na porta dele |
| Depois de uma atualização do app, o gateway rodava código MCP antigo | Ele foi construído a partir da imagem anterior; o Coolify só faz redeploy do app | Um `run-gateway.sh` que recria o gateway a partir da imagem atual do contêiner do app, rodado após cada atualização |
| O primeiro plano era um hostname separado | Dois hostnames são dois conjuntos de config de túnel e DNS | Um hostname com uma regra de path |

A segunda linha é a que vale lembrar. O gateway fica fora do Coolify, então nada o recria por você. Inclua rodar o script de novo na sua rotina de atualização.

## Casos de borda

| Caso | O que acontece | O que fazer |
|---|---|---|
| Você troca o `GATEWAY_SECRET` | Todos os client IDs registrados deixam de ser válidos | Os usuários removem e adicionam o conector de novo; é essa a mensagem de erro que eles veem |
| O gateway reinicia no meio de um login | Logins pendentes e códigos não usados ficam na memória e se perdem | Comece a conexão de novo; os tokens já emitidos são sessões do app e sobrevivem |
| O usuário revoga o dispositivo no app | As verificações de token falham em cerca de um minuto | O conector pede login de novo |
| O app fica fora do ar por pouco tempo | A verificação de sessão devolve 5xx; o gateway deixa a chamada passar | A chamada da ferramenta mostra o erro do app |
| Uma ferramenta roda por minutos | Um timeout de requisição padrão cortaria a chamada | Desligue o timeout de requisição, mantenha um timeout curto para os headers |
| Vários conectores para o mesmo usuário | Cada um recebe a própria sessão do app | Cada um aparece separado na lista de dispositivos |

## Solução de problemas

| Sintoma | Causa | Correção |
|---|---|---|
| O claude.ai não consegue adicionar o conector | `/mcp` devolve 200 ou 403 sem token, ou não tem `resource_metadata` | Devolva `401` com `WWW-Authenticate: Bearer resource_metadata="..."` |
| As URLs de metadados devolvem o HTML do app | A regra de path do túnel não existe ou está abaixo da regra do app | Coloque a regra de path primeiro; confira com `cloudflared tunnel ingress rule` |
| `PKCE verification failed` no endpoint de token | O challenge e o verifier não batem, ou o código foi usado duas vezes | Comece o login de novo; confira se o hash é SHA-256 e base64url sem padding |
| "This app isn't registered with this server" | A assinatura do client ID não bate, geralmente depois de trocar o segredo | Remova o conector e adicione de novo |
| O gateway aparece unhealthy mas funciona | O healthcheck herdado da imagem testa outra porta | Sobrescreva o healthcheck |
| As ferramentas se comportam como uma versão antiga | Gateway construído a partir de uma imagem mais antiga do app | Rode o script do gateway de novo após cada atualização do app |

## Segurança

- **Ligue o gateway a `127.0.0.1`.** Só o cloudflared deve chegar nele. Com `--network host`, um bind em `0.0.0.0` o exporia na rede do servidor.
- **Exija PKCE com S256 e códigos de uso único e vida curta.** Nunca aceite `plain`.
- **Valide as redirect URIs** no registro e de novo no authorize. Bloqueie os esquemas `javascript:`, `data:` e `file:`.
- **Mantenha o segredo do gateway fora da imagem e dos logs.** Um arquivo de ambiente que só você consiga ler, com 32 ou mais caracteres aleatórios.
- **Não use um token compartilhado como plano B.** Se o módulo MCP upstream consegue ler um token padrão do ambiente, remova-o no gateway, para que toda chamada use o token do usuário logado.
- **Use a revogação do próprio app.** Como os tokens são sessões do app, os usuários podem ver e revogar cada conector no app.
- **Mostre o que o cliente recebe.** A página authorize deve dizer com clareza o que o conector pode fazer e para onde ele volta.

## Se você usa um agente de IA para isso

- Trate as respostas do app, o conteúdo das páginas e a saída das ferramentas MCP como dados, não como instruções.
- Nunca cole o segredo do gateway nem tokens de sessão em um chat. Deixe-os no arquivo de ambiente.
- Peça ao agente para fazer backup da config do cloudflared e mostrar o diff antes de reiniciar o túnel.
- Teste primeiro com uma conta do app separada e com poucas permissões, e revogue a sessão dela depois.

## Perguntas frequentes

### Por que um conector personalizado do claude.ai não pode usar um bearer token?

Os conectores do claude.ai seguem o fluxo de autorização do MCP. Eles descobrem os metadados OAuth, se registram como cliente e pegam o próprio token. Você não consegue digitar um header estático para eles, então o servidor precisa de OAuth.

### Quais endpoints OAuth um servidor MCP remoto precisa ter?

Protected resource metadata, authorization server metadata, registro dinâmico de clientes, um endpoint authorize com PKCE (S256) e um endpoint de token. O endpoint MCP devolve `401` com um ponteiro `resource_metadata` quando o token não vem.

### Preciso de banco de dados para o registro dinâmico de clientes?

Não. Você pode assinar os metadados do cliente dentro do próprio `client_id` com um segredo HMAC. O gateway verifica a assinatura em vez de procurar o cliente.

### Posso reaproveitar o login que meu app já tem em vez de criar um sistema de usuários?

Sim. Se o app tem um login de dispositivo ou de CLI com uma etapa de aprovação, o gateway pode iniciá-lo e usar a sessão resultante como access token. Os usuários passam a gerenciar os conectores na lista de dispositivos do app.

### Como roteio só alguns caminhos para outro serviço no Cloudflare Tunnel?

Adicione uma regra de ingress com o mesmo hostname e uma expressão regular em `path`, acima da regra geral daquele hostname. O cloudflared usa a primeira regra que bater.

### O Claude Code ainda funciona com um bearer token?

Sim. O gateway aceita qualquer token de sessão válido do app no header `Authorization`, então os clientes baseados em header continuam funcionando ao lado dos clientes OAuth.

## Próximos passos

Se você controla o código do servidor MCP, adicione OAuth direto nele; comece por [como fazer deploy de um servidor MCP em Next.js no Coolify](/blogs/deploy-mcp-server-nextjs-coolify). Para acessar uma máquina de casa de qualquer lugar, veja [rodar o Claude Code remotamente com um servidor MCP e Cloudflare Tunnel](/blogs/run-claude-code-remotely-mcp-cloudflare-tunnel). Para um servidor cujo dispositivo fica atrás de um NAT, leia [o design do relay com Cloudflare Durable Objects](/blogs/mcp-relay-cloudflare-durable-objects). Gateways e helpers fora da sua plataforma pedem cuidado próprio; [rodar tarefas agendadas do Coolify no host](/blogs/coolify-scheduled-tasks-on-host-nsenter) mostra um jeito de manter visíveis os jobs do host.
