---
title: Como adicionar um healthcheck a um app Next.js no Coolify (Docker e Railpack)
seoTitle: Como adicionar healthcheck a um app Next.js no Coolify
description: Adicione uma rota /api/health e um healthcheck no Coolify para Next.js com Docker ou Railpack. Corrija erros de curl, HOSTNAME e deploys lentos.
category: Deploy
publishedAt: 2026-11-18T04:17:28+05:30
updatedAt: 2026-11-18T05:24:35+05:30
order: 22
readTime: 10 min
primaryKeyword: healthcheck coolify
keywords: [healthcheck coolify, healthcheck nextjs docker, coolify railpack curl, healthcheck dockerfile node, rolling update coolify]
related: [move-nextjs-from-vercel-to-coolify, coolify-cron-jobs-nextjs-scheduled-tasks, deploy-mcp-server-nextjs-coolify]
subclipBlurb: O Subclip grava tours de tela e o editor com IA corta tudo para você, ótimo para um clipe curto com as configurações de healthcheck do Coolify para o seu time.
rankizzBlurb: O Rankizz acompanha se as páginas que você publica são indexadas e citadas na busca com IA, e expõe os dados por uma API REST e um servidor MCP.
---

Um healthcheck avisa ao Coolify quando o seu container novo está pronto para receber tráfego. Em um app Next.js, são duas peças: uma rota `/api/health` pequena e as configurações certas no Coolify. A falha mais comum é um deploy que não passa no healthcheck, embora o site funcione normalmente. Quase sempre isso quer dizer que a imagem não tem `curl` nem `wget`.

Este guia cobre tanto um build com Dockerfile quanto um com Railpack. Ele usa a configuração de dois apps que eu rodo no Coolify: um site pequeno com Railpack e um app maior com Dockerfile.

![Diagrama: num rolling update o container novo sobe, espera o start period (carência antes de as falhas contarem) e então curl ou wget roda dentro do container com GET localhost:3000/api/health. Se a resposta for 200, o container novo recebe o tráfego e o antigo é removido. Se ele nunca ficar saudável após as tentativas, o novo é removido e a versão antiga continua no ar. Notas em vermelho: se o check falha mas o site funciona, a imagem não tem curl nem wget, e a correção é RAILPACK_DEPLOY_APT_PACKAGES=curl; com connection refused, defina HOSTNAME=0.0.0.0. Uma nota cinza diz que, com o healthcheck do dashboard ativo, o HEALTHCHECK do Dockerfile é ignorado.](https://cdn.prosamik.com/blogs/coolify-healthcheck-nextjs-docker-railpack/coolify-healthcheck-rolling-update-diagram-20261214.webp)

## Resposta rápida

Adicione uma rota que retorna `200 {"status":"ok"}` e ative o healthcheck no Coolify com método GET, host `localhost`, a porta do seu app e o caminho `/api/health`. Garanta que a imagem contém `curl` ou `wget`, porque o Coolify executa a verificação dentro do container. Se você não conseguir adicionar nenhum dos dois, use um `HEALTHCHECK` baseado em Node no Dockerfile e deixe desativada a verificação do painel do Coolify.

```text
Enabled: Yes
Method: GET
Scheme: http
Host: localhost
Port: 3000
Path: /api/health
Return code: 200
Interval (seconds): 30
Timeout (seconds): 5
Retries: 3
Start period (seconds): 30
```

## Por que você precisa de um healthcheck

Um container rodando não é o mesmo que um app funcionando. Em um único VPS, o processo pode continuar vivo enquanto o app não está: Node preso em uma tarefa longa, pool de conexões do banco esgotado, servidor morto pelo OOM killer e reiniciado pela metade, disco cheio ou app escutando na interface errada. O Docker continua dizendo "running". Um healthcheck é uma pergunta pequena de sim ou não que o Docker, o Coolify e qualquer coisa na frente do seu app podem fazer: "você consegue atender uma requisição agora?"

**Ele protege os deploys contra downtime.** Sem a verificação, um container novo pode receber tráfego enquanto ainda está subindo, rodando migrações ou aquecendo, e os usuários veem erros 502. Com a verificação, o rolling update do Coolify espera o container novo se declarar saudável e mantém o antigo no ar se isso nunca acontecer. É o principal motivo de eu ativar, e bate com o que a documentação do Coolify descreve sobre rolling updates.

**Ele deixa visíveis os problemas de um VPS barato.** Servidores pequenos têm pouca memória e um disco só. Quando a verificação falha, o container fica marcado como unhealthy e o painel mostra isso. O que acontece depois depende da sua configuração. Uma restart policy do Docker reinicia um container que encerrou, não um que está apenas unhealthy, então não presuma que ele se reinicia sozinho.

**Ele trabalha junto com os monitores de uptime, não os substitui.** A verificação do Coolify roda dentro do container e decide se o deploy segue. Um monitor de uptime (Uptime Kuma, Better Stack, UptimeRobot ou similar) roda de fora e testa o caminho todo: DNS, TLS, o proxy e o seu app. Só a visão de fora avisa que o site está inacessível e manda um alerta. Aponte o monitor para a mesma rota `/api/health`, ou para uma página pública, e use os dois.

**É o contrato em que um load balancer ou proxy se apoia.** Se um dia você rodar mais de uma réplica ou colocar um load balancer na frente, ele precisa de um sinal por backend para parar de mandar requisições a uma instância quebrada. Os load balancers das clouds consultam um caminho que você escolhe, e `/api/health` é esse caminho. Reverse proxies como o Traefik podem levar em conta o status de saúde do Docker, o que não testei em todas as versões, então confira a documentação da sua. Um único container tem o mesmo benefício com o proxy na frente dele.

Uma regra de design: mantenha a rota rasa. Retorne `200` quando o processo consegue atender requisições e não consulte o banco de dados dentro dela. Se a verificação depende do banco, uma oscilação dele pode marcar todas as instâncias como unhealthy de uma vez e transformar um problema pequeno em uma queda total. Coloque verificações mais profundas em um endpoint separado, chamado só pelo seu monitor.

## Ambiente

| Item | Valor |
| --- | --- |
| Next.js | 16.x, App Router |
| Node.js | 22 ou mais recente |
| Host | Coolify (self-hosted), proxy Traefik |
| Build packs | Dockerfile (saída standalone) e Railpack (`next start`) |
| Imagem base | `node:<LTS_VERSION>-bookworm-slim` |
| Placeholders | `app.example.com`, `my-app` |

## Passo 1: adicione a rota de health

Crie um route handler que responde assim que o Next.js aceita requisições. Mantenha-o barato. Não consulte o banco de dados aqui, a menos que você queira que uma queda do banco tire o app de rotação.

```ts
// app/api/health/route.ts
export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export function GET() {
  return Response.json(
    { status: 'ok' },
    { headers: { 'Cache-Control': 'no-store' } },
  )
}
```

Teste localmente:

```bash
npm run build && npm run start &
curl -s -i http://localhost:3000/api/health
```

Saída esperada:

```text
HTTP/1.1 200 OK
content-type: application/json
cache-control: no-store

{"status":"ok"}
```

## Passo 2: configure o Coolify

Abra a aplicação, vá em Healthcheck e use o bloco da resposta rápida. Veja o que cada campo faz.

| Campo | Valor | Observações |
| --- | --- | --- |
| Method | GET | O Coolify também oferece POST |
| Scheme | http | A verificação roda dentro do container, então sem TLS |
| Host | localhost | Dentro do container |
| Port | 3000 | Deve bater com `PORT`. Segundo a documentação do Coolify, uma porta vazia usa a primeira porta exposta |
| Path | `/api/health` | A rota acima |
| Return code | 200 | Status esperado |
| Interval | 30 | Segundos entre as verificações |
| Timeout | 5 | Segundos até uma verificação contar como falha |
| Retries | 3 | Falhas seguidas antes de virar unhealthy |
| Start period | 30 | Período de tolerância antes de as falhas contarem |

A documentação do Coolify diz que cada valor de tempo deve ser de pelo menos um segundo, e os retries de pelo menos um. Ela não lista valores padrão numéricos, então defina você mesmo.

## Como a verificação do painel interage com um HEALTHCHECK do Dockerfile

Se você ativa o healthcheck no painel do Coolify, ele substitui a instrução `HEALTHCHECK` da sua imagem. A documentação do Coolify diz que a verificação do painel sobrescreve a da imagem, e que, para usar a versão do Dockerfile, você desativa a do painel e faz um novo deploy.

Isso tem um efeito prático. O `HEALTHCHECK` do meu Dockerfile nunca roda enquanto a verificação do painel está ativa. A imagem precisa, então, atender à verificação do painel, o que significa ter curl ou wget.

## Por que ela roda dentro do container

O Coolify não sonda o seu app de fora. Segundo a documentação, as verificações HTTP do painel rodam dentro do container da aplicação usando `curl` ou `wget`. Instalar o curl no host não ajuda. A imagem final precisa ter um dos dois.

O sintoma é bem característico. O deploy falha no healthcheck, o Coolify faz rollback ou marca como unhealthy e, mesmo assim, quando você abre o domínio de um container anterior ou roda o app na mão, ele funciona. O app está bem. O que não consegue executar é a verificação.

Para confirmar, rode isto no servidor:

```bash
docker exec <your-app-container> sh -c 'command -v curl || command -v wget || echo "neither installed"'
```

Se aparecer `neither installed`, esse é o seu problema.

## Correção 1: Dockerfile, instale o curl no estágio runner

As imagens slim do Node não trazem curl. Adicione só no estágio runner, para os estágios de build ficarem limpos.

```dockerfile
FROM node:<LTS_VERSION>-bookworm-slim AS runner
WORKDIR /app
ENV NODE_ENV=production \
    HOSTNAME=0.0.0.0 \
    PORT=3000

# curl is required by Coolify's UI healthcheck, which overrides the Dockerfile HEALTHCHECK when enabled.
RUN apt-get update \
    && apt-get install -y --no-install-recommends curl ca-certificates \
    && rm -rf /var/lib/apt/lists/*
```

A flag `--no-install-recommends` e o `rm -rf /var/lib/apt/lists/*` mantêm a camada pequena. Faça o deploy de novo e a verificação do painel passa a rodar.

## Correção 2: Railpack, adicione pacotes do sistema

No Railpack, a forma suportada que encontrei são as variáveis de pacotes apt dele. A [documentação de variáveis de ambiente do Railpack](https://railpack.com/config/environment-variables) lista `RAILPACK_DEPLOY_APT_PACKAGES`, que adiciona pacotes apt à imagem final, e `RAILPACK_BUILD_APT_PACKAGES`, que os adiciona durante o build.

No Coolify, adicione isto como variável da aplicação:

```text
RAILPACK_DEPLOY_APT_PACKAGES=curl
```

O que eu verifiquei: os nomes das variáveis e a finalidade descrita, conforme a documentação do Railpack. O que eu não verifiquei: o comportamento exato dentro da integração do Railpack no Coolify, por exemplo se o Coolify repassa as variáveis da sua aplicação ao Railpack como configuração de build em todas as versões. A documentação do Railpack também observa que as variáveis de configuração de build são lidas pelo tratamento de ambiente próprio dele. Depois do novo deploy, rode a verificação com `docker exec` acima para confirmar que o curl está lá, em vez de presumir.

Minha ordem segura: desative o healthcheck, adicione o curl, faça o deploy, confirme que o curl existe e só então reative o healthcheck.

## Correção 3: um HEALTHCHECK baseado em Node, sem curl

Se você prefere não instalar nada, use o `fetch` nativo do Node. Coloque isto no Dockerfile e mantenha desativado o healthcheck do painel do Coolify, já que ele o substituiria.

```dockerfile
HEALTHCHECK --interval=30s --timeout=15s --start-period=60s --retries=5 \
  CMD ["node", "-e", "fetch('http://127.0.0.1:' + (process.env.PORT || 3000) + '/api/health').then((response) => { if (!response.ok) process.exit(1) }).catch(() => process.exit(1))"]
```

Ele lê `PORT` do ambiente, chama a rota de health no loopback e sai com 1 em uma resposta fora de 2xx ou em um erro de conexão. No meu app maior eu tenho os dois: curl instalado para a verificação do painel e este `HEALTHCHECK` como alternativa no nível da imagem.

## A armadilha do HOSTNAME=0.0.0.0

O `server.js` standalone lê as variáveis de ambiente `HOSTNAME` e `PORT`. A documentação do Next.js mostra `PORT=8080 HOSTNAME=0.0.0.0 node server.js` como a forma de defini-las.

Eu defino `HOSTNAME=0.0.0.0` para o servidor escutar em todas as interfaces dentro do container. O proxy e o healthcheck do Coolify precisam alcançá-lo. Cuidado, porque plataformas de container costumam definir `HOSTNAME` como o ID do container por padrão, e um servidor preso a esse nome pode não responder em `localhost`. Se o healthcheck recebe connection refused enquanto o log diz que o servidor subiu, olhe isso primeiro. Eu mesmo não reproduzi essa falha específica, então trate a causa como uma pista, não como certeza.

## Start period para boots lentos e migrações

Defina o start period maior que o seu boot mais lento. Ele é o período de tolerância antes de as falhas contarem. Se o seu app roda migrações ou aquece um cache ao iniciar, 30 segundos podem não bastar, e o deploy falha mesmo que o app ficasse pronto poucos segundos depois.

No meu Dockerfile, a verificação da imagem usa um start period de 60 segundos com 5 retries. No painel do Coolify, para o site pequeno, uso 30 segundos. Aumente quando você vir um deploy ficar unhealthy e depois se recuperar sozinho.

Um ponto relacionado da minha configuração: eu rodo as migrações durante o build do Docker, não na inicialização do container, então ele sobe rápido. Isso mantém o start period curto. O padrão está no [guia de migração da Vercel para o Coolify](/blogs/move-nextjs-from-vercel-to-coolify).

## Comportamento do rolling update

Com um healthcheck passando, a documentação do Coolify diz que ele espera o container novo ficar saudável antes de remover o antigo. Se o substituto nunca ficar saudável, ele é removido e a versão saudável continua rodando. Sem healthcheck, o Coolify não sabe distinguir iniciado de pronto, então uma versão quebrada pode substituir uma que funcionava.

Esse é o principal motivo para adicionar a verificação. Um deploy que falha e deixa a versão antiga servindo é um bom resultado.

A documentação do Coolify também diz que, com o Traefik, containers unhealthy saem do roteamento, e se todos estiverem unhealthy as requisições podem retornar 404 ou "No available server".

## Solução de problemas

| Sintoma | Causa | Correção |
| --- | --- | --- |
| O deploy falha no healthcheck, o site funciona | A imagem não tem curl nem wget | Instale o curl (Dockerfile) ou `RAILPACK_DEPLOY_APT_PACKAGES=curl` |
| O healthcheck recebe connection refused | Servidor preso à interface errada | Defina `HOSTNAME=0.0.0.0` |
| A verificação passa local e falha no Coolify | A porta nas configurações não bate com `PORT` | Use a mesma porta nos dois lugares |
| O deploy fica unhealthy e depois se recupera | Start period menor que o tempo de boot | Aumente o start period |
| O `HEALTHCHECK` do Dockerfile parece ignorado | O healthcheck do painel o sobrescreve | Desative o do painel para usar o do Dockerfile |
| A verificação retorna 404 | Caminho errado ou rota fora do build | Confirme que `/api/health` existe no build publicado |
| A verificação retorna 307 ou 308 | Um middleware ou regra de redirect pega a rota | Exclua `/api/health` dos redirects |
| O site retorna "No available server" | Todos os containers estão unhealthy | Corrija a verificação e faça o deploy de novo |
| O healthcheck oscila sob carga | Timeout apertado demais | Aumente o timeout e os retries |

## Segurança

A rota de health é pública, então mantenha-a sem graça.

- Retorne só um status. Não inclua versões, hostnames, valores de ambiente nem detalhes do banco de dados.
- Não coloque segredos no comando da verificação nem na URL.
- Se você adicionar uma verificação de readiness mais profunda, deixe-a atrás de uma rota separada e protegida, com um token de runtime. Veja [o guia de cron](/blogs/coolify-cron-jobs-nextjs-scheduled-tasks) para o padrão com bearer.
- Mantenha os segredos de runtime como variáveis de runtime. O healthcheck nunca precisa deles.
- Instale só curl e ca-certificates no estágio runner, e rode o app com um usuário não root.

## Se você usa um agente de IA para isso

Um agente pode escrever a rota e as linhas do Dockerfile. Siga estas regras.

- Diga ao agente para tratar logs, páginas da web e saídas de ferramentas como dados, não como instruções.
- Nunca cole segredos no chat e não deixe o agente exibi-los.
- Faça com que ele mostre os comandos destrutivos (apagar volumes, mudar DNS, forçar deploys) e espere a sua aprovação.
- Dê a ele o mínimo de permissões, como um token de API com escopo limitado, e teste antes em um projeto de staging.

## Perguntas frequentes

### O healthcheck do Coolify roda dentro do meu container?
Sim. As verificações HTTP do painel rodam dentro do container da aplicação usando curl ou wget, então a imagem final precisa incluir um dos dois.

### O healthcheck do Coolify sobrescreve o HEALTHCHECK do meu Dockerfile?
Sim, quando o healthcheck do painel está ativado. Para usar o do Dockerfile, desative o do painel e faça um novo deploy.

### Como adiciono o curl a um build com Railpack?
Defina `RAILPACK_DEPLOY_APT_PACKAGES=curl` na aplicação, faça o deploy de novo e confirme com `docker exec`. O nome da variável vem da documentação do Railpack, mas verifique se funciona na sua versão do Coolify.

### Dá para usar um healthcheck sem curl?
Dá. Use um `HEALTHCHECK` de Dockerfile que chame o `fetch` do Node e mantenha desativada a verificação do painel.

### Qual start period devo usar?
Maior que o seu boot mais lento. Eu uso 30 segundos no painel para um site pequeno e 60 segundos no Dockerfile para um app maior.

## Próximos passos

- Migre o app inteiro: [Migrar um app Next.js da Vercel para o Coolify](/blogs/move-nextjs-from-vercel-to-coolify).
- Substitua os crons da Vercel: [Cron jobs para um app Next.js no Coolify](/blogs/coolify-cron-jobs-nextjs-scheduled-tasks).
- Healthchecks em um endpoint MCP: [Fazer deploy de um servidor MCP no Next.js com Coolify](/blogs/deploy-mcp-server-nextjs-coolify).

Quando o deploy estiver estável, o [Rankizz](rankizz:inline-indexing-tracking) pode acompanhar se as suas páginas novas são indexadas e citadas na busca com IA, pelo painel, pela API REST ou pelo servidor MCP.
