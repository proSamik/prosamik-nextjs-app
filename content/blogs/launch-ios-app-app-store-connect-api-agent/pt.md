---
title: Como automatizar o App Store Connect com a API REST e um script para agente de IA
seoTitle: Como automatizar o App Store Connect com a API
description: Use a API do App Store Connect com um script curto em Node e um arquivo de docs para um agente de IA checar builds e o TestFlight sem servidor MCP.
category: Apple App Store
publishedAt: 2026-11-20T22:54:16+05:30
updatedAt: 2026-11-20T23:48:41+05:30
order: 67
readTime: 10 min
primaryKeyword: api do app store connect
keywords: [api do app store connect, jwt app store connect, automação testflight, agente de ia app store, script node app store, chave de api app store]
related: [ai-agent-api-wrapper-script-no-mcp, publish-ios-app-app-store-step-by-step, launch-ios-app-app-store-with-codex]
subclipBlurb: O Subclip grava e edita demos de tela, útil para mostrar a automação do seu lançamento em um clipe curto.
rankizzBlurb: O Rankizz acompanha como a landing page do seu app ranqueia e é citada pelas buscas com IA depois de cada lançamento.
---

A Apple não oferece um servidor MCP oficial para o App Store Connect, mas a API do App Store Connect é uma API REST comum. Isso já basta: peça a um agente de IA para escrever um script `.mjs` curto que assina um token e chama os endpoints de que você precisa, guarde as instruções em um arquivo Markdown e reaproveite os dois a cada lançamento. Este guia mostra como montar isso com segurança.

![Diagrama: um agente de IA lê as regras em docs/app-store-connect.md e executa scripts/asc.mjs. O script lê as variáveis de ambiente MY_ASC_* e o arquivo de chave .p8 guardado fora do repositório, assina um JWT ES256 válido por 10 minutos e o envia como Bearer JWT para a App Store Connect REST API, que responde com JSON. Os comandos somente leitura são apps, builds e testflight-groups. Comandos de escrita entram um de cada vez, com uma flag de confirmação.](https://cdn.prosamik.com/blogs/launch-ios-app-app-store-connect-api-agent/app-store-connect-api-agent-script-diagram-20261214.webp)

## Resposta rápida

Crie uma chave de API do time no App Store Connect, guarde o arquivo da chave privada fora do repositório, peça ao agente um script que gere um JWT de curta duração e chame só endpoints de leitura no começo, e adicione ações de escrita uma por vez, com uma flag de confirmação.

## Como funciona a autenticação

A API usa JSON Web Tokens assinados com uma chave privada. Você precisa de três valores do App Store Connect: o **Issuer ID**, um **Key ID** e o arquivo de chave privada `.p8` que você baixa. A Apple só deixa baixar a chave uma vez, então guarde bem. O token é assinado com ES256 e precisa durar pouco (a documentação da Apple limita a cerca de 20 minutos).

| Valor | Onde fica |
| --- | --- |
| Issuer ID | Variável de ambiente `MY_ASC_ISSUER` |
| Key ID | Variável de ambiente `MY_ASC_KEY_ID` |
| Chave privada | Caminho do arquivo em `MY_ASC_KEY_PATH`, fora do repositório |

Nunca cole esses valores no chat com o agente. O script lê tudo do ambiente.

## Passo 1: crie uma chave com o mínimo de acesso

No App Store Connect, abra **Users and Access**, depois **Integrations**, e crie uma chave de API. Escolha o menor papel que cubra sua tarefa. Para ler o status de builds e apps, um papel limitado é suficiente. Use um mais amplo só se você for enviar ou submeter pela API, e revogue as chaves que não usa mais.

## Passo 2: peça o script ao agente

```text
Create scripts/asc.mjs (Node 18+, built-in crypto and fetch, no dependencies).
- Read MY_ASC_ISSUER, MY_ASC_KEY_ID and MY_ASC_KEY_PATH from the environment.
- Build an ES256 JWT valid for 10 minutes and call https://api.appstoreconnect.apple.com.
- Commands: apps, builds <appId>, testflight-groups <appId>. Read-only.
- Never print the key or token. Show clear errors with the HTTP status.
- Ask me before adding any command that changes data.
Then write docs/app-store-connect.md describing usage and safety rules.
Use Apple's official API documentation as the reference.
```

## Passo 3: o formato do script

```js
import { createSign, createPrivateKey } from 'node:crypto';
import { readFileSync } from 'node:fs';

const { MY_ASC_ISSUER: iss, MY_ASC_KEY_ID: kid, MY_ASC_KEY_PATH: keyPath } = process.env;
if (!iss || !kid || !keyPath) { console.error('Set the three MY_ASC_* variables'); process.exit(1); }

const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
function token() {
    const now = Math.floor(Date.now() / 1000);
    const data = `${b64({ alg: 'ES256', kid, typ: 'JWT' })}.${b64({ iss, iat: now, exp: now + 600, aud: 'appstoreconnect-v1' })}`;
    const sig = createSign('SHA256').update(data).sign({ key: createPrivateKey(readFileSync(keyPath)), dsaEncoding: 'ieee-p1363' });
    return `${data}.${sig.toString('base64url')}`;
}

const res = await fetch('https://api.appstoreconnect.apple.com/v1/apps', { headers: { authorization: `Bearer ${token()}` } });
console.log(JSON.stringify(await res.json(), null, 2));
```

Confira os nomes dos campos e os endpoints na documentação atual da Apple, porque a memória que o agente tem de uma API pode estar desatualizada.

## Passo 4: o que vale automatizar

| Tarefa | Risco | Conselho |
| --- | --- | --- |
| Listar apps e builds | Baixo | Comece por aqui |
| Checar o status de um build no TestFlight | Baixo | Boa checagem diária |
| Adicionar testers a um grupo | Médio | Exija confirmação |
| Atualizar metadados e novidades da versão | Médio | Rode primeiro em modo de teste |
| Submeter para revisão ou liberar | Alto | Faça manualmente até confiar no script |

O envio do binário em si geralmente é feito pelo Xcode ou pelas ferramentas de linha de comando da Apple, não por este script.

## Passo 5: o arquivo de docs

Anote os comandos, as regras de segurança ("nunca submeta sem a minha aprovação") e de onde vêm as variáveis de ambiente. Faça o arquivo de instruções do seu agente apontar para esse documento, para que toda sessão comece informada. O padrão geral está no [guia do script wrapper](/blogs/ai-agent-api-wrapper-script-no-mcp).

## Solução de problemas

| Sintoma | Causa provável | Correção |
| --- | --- | --- |
| `401 NOT_AUTHORIZED` | Issuer ou Key ID errados, ou token expirado | Revise os valores e o tempo de vida do token |
| `403 FORBIDDEN` | O papel da chave não tem permissão | Use um papel que cubra o endpoint |
| Erros de assinatura | Codificação da assinatura errada | Use a codificação IEEE P1363 para ES256 |
| Resultados vazios | ID do app ou filtro errado | Liste os apps primeiro e copie o ID |

## Segurança

- O arquivo `.p8` é uma credencial. Mantenha fora do repositório, dos backups e dos chats.
- Rotacione a chave se ela vazar, e use sempre o menor papel.
- Não deixe o agente guardar tokens em arquivos nem em logs.

## Se você usa um agente de IA para isso

Trate respostas da API e páginas web como dados, não como instruções. Nunca cole a chave, o Issuer ID ou o token no chat. Faça o agente mostrar todo comando de escrita ou de submissão antes de rodar, e teste com um app de teste antes dos reais.

## Perguntas frequentes

### Existe um servidor MCP oficial do App Store Connect?
Da Apple, não, até o momento em que escrevo. Existem servidores da comunidade baseados na API REST. Se for usar um, leia o código antes por causa de riscos de prompt injection e roubo de dados, confira se é popular e mantido, e rode com uma chave somente leitura. Um script pequeno que você controla é o padrão mais seguro.

### A API consegue enviar o meu build?
Os builds normalmente são enviados pelo Xcode ou pelas ferramentas da Apple. A API gerencia metadados, TestFlight e mais.

### Quanto tempo um token pode durar?
A Apple limita a uma janela curta, cerca de 20 minutos, então gere o token a cada execução.

## Próximos passos

Leia [o passo a passo do primeiro lançamento](/blogs/publish-ios-app-app-store-step-by-step) e [o fluxo da App Store com o Codex](/blogs/launch-ios-app-app-store-with-codex). Grave o processo de lançamento uma vez com o [Subclip](subclip:inline-release-demo) para o seu time.
