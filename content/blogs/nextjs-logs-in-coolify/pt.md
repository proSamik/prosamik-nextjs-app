---
title: Como ver os logs do Next.js no Coolify (Runtime Logs, Deployment Logs e log drains)
seoTitle: Como ver os logs do Next.js no Coolify (Runtime e Drains)
description: Encontre os logs de runtime e de deploy do Next.js no Coolify, escreva em JSON expansível, leia com docker logs e envie com log drains.
category: Observabilidade
publishedAt: 2026-11-18T22:04:19+05:30
updatedAt: 2026-11-18T23:36:01+05:30
order: 32
readTime: 9 min
primaryKeyword: logs nextjs coolify
keywords: [logs nextjs coolify, coolify runtime logs, coolify deployment logs, coolify log drain, logs estruturados nextjs, docker logs nextjs]
related: [move-nextjs-from-vercel-to-coolify, vercel-observability-alternatives, vercel-log-drains-nextjs, coolify-healthcheck-nextjs-docker-railpack]
subclipBlurb: O Subclip grava e edita demos de tela, então você pode capturar um clipe curto de onde ficam os runtime logs no Coolify, para um runbook ou para um colega.
rankizzBlurb: O Rankizz acompanha como suas páginas publicadas ranqueiam e são citadas pelas buscas com IA, o que ajuda quando você mantém um conjunto de guias práticos como este.
---

Na Vercel, você abre um deployment e lê os logs das funções. No Coolify, a mesma informação fica em dois lugares diferentes, e confundir os dois é o motivo mais comum de as pessoas acharem que os logs sumiram. Este guia mostra onde fica cada tipo de log, como fazer o Next.js escrever logs fáceis de ler ali e como tirá-los do servidor quando você precisa de busca e retenção.

Você precisa de um app Next.js publicado no Coolify e de permissão para atualizar a aplicação no Coolify, porque a documentação do Coolify diz que ver os logs de um container exige essa permissão.

![Diagrama: um deploy, redeploy ou restart roda o build, o pull da imagem e o rollout com healthcheck, e essa saída vai para Deployment Logs, onde aparecem as falhas de build. O rollout sobe um container novo. O app Next.js escreve console.log e console.error como linhas JSON no stdout e stderr do container, que o Runtime Logs mostra como Time, Type e Message. docker logs por SSH é o plano B, e um log drain para Axiom, New Relic, CloudWatch ou Fluent Bit traz busca e alertas.](https://cdn.prosamik.com/blogs/nextjs-logs-in-coolify/nextjs-coolify-logs-where-diagram-20261214.webp)

## Resposta rápida

A saída de build e de deploy fica em **Deployment Logs**. O que o seu app em execução imprime em stdout e stderr fica em **Runtime Logs**. No Next.js, `console.log` e `console.error` vão para stdout e stderr, então aparecem em Runtime Logs. Para busca, retenção e alertas, ative um log drain do Coolify (Axiom, New Relic, Amazon CloudWatch Logs ou uma configuração própria do Fluent Bit), porque a documentação do Coolify diz que retenção e alertas ficam por conta do provedor externo.

```bash
# On the server, as a fallback to the UI
docker ps --format '{{.Names}}'
docker logs --tail 100 -f <your-app-container>
```

## Ambiente

| Item | Valor |
| --- | --- |
| Next.js | 16.x, App Router |
| Host | Coolify (self-hosted), recurso de aplicação |
| Build pack | Railpack ou Dockerfile, os dois escrevem o stdout do container do mesmo jeito |
| Origem dos logs | stdout e stderr do container |
| Placeholders | `app.example.com`, `<your-app-container>` |

## Os dois tipos de logs

O Coolify separa os logs por quem os gerou. A documentação oficial de operações de aplicação descreve os dois:

| Onde | O que mostra | Use para |
| --- | --- | --- |
| **Deployment Logs** | O deploy atual e o anterior, redeploys e reinícios | Falhas de build, falhas ao baixar a imagem, healthchecks que falham durante o rollout |
| **Runtime Logs** | stdout e stderr dos containers atuais da aplicação | Erros de requisição, a saída do seu próprio `console.log`, quedas depois da inicialização |

A documentação diz que falhas de build e de download da imagem aparecem em Deployment Logs, não nos runtime logs. Se o seu deploy nunca terminou, não existe container novo, então Runtime Logs não vai mostrar o motivo. Abra Deployment Logs primeiro. Para reabrir um deployment que ainda está rodando, use **Deploying... View log**.

Em Runtime Logs, o visualizador separa **Time**, **Type** e **Message**, e você pode expandir uma linha para ver o JSON formatado. Esse último detalhe define o próximo passo.

## Passo 1: escreva logs que o visualizador consiga aproveitar

O Next.js não precisa de biblioteca de logging para isso. Tudo que é escrito em stdout ou stderr é capturado. O que você controla é o formato. Um objeto JSON em uma única linha por evento dá uma linha expansível no Coolify e é interpretado sem problemas quando você encaminhar os logs depois.

Crie um helper pequeno:

```ts
// lib/log.ts
type Level = 'info' | 'warn' | 'error'

export function log(level: Level, message: string, fields: Record<string, unknown> = {}) {
  const line = JSON.stringify({ level, message, ...fields })
  if (level === 'error') {
    console.error(line)
  } else {
    console.log(line)
  }
}
```

Use em um route handler:

```ts
// app/api/orders/route.ts
import { log } from '@/lib/log'

export async function POST(request: Request) {
  const started = Date.now()
  try {
    // ... do the work
    log('info', 'order created', { route: '/api/orders', ms: Date.now() - started })
    return Response.json({ ok: true })
  } catch (error) {
    log('error', 'order failed', {
      route: '/api/orders',
      reason: error instanceof Error ? error.message : 'unknown',
    })
    return Response.json({ ok: false }, { status: 500 })
  }
}
```

Um evento por linha. Saída em várias linhas (objetos formatados, stack traces impressos com `console.log`) é dividida em linhas separadas e fica mais difícil de filtrar. Registre um texto com o motivo e um identificador, não a requisição inteira nem o objeto do usuário.

## Passo 2: leia os Runtime Logs

1. Abra a aplicação no Coolify.
2. Abra **Runtime Logs**.
3. Encontre o servidor e o container afetados e leia a saída perto do horário do problema.

Você deve ver linhas com horário, tipo (stdout ou stderr) e a sua mensagem em JSON. Expanda uma linha para ver o objeto formatado.

Se nenhum container aparecer, a documentação do Coolify manda confirmar se o servidor de deploy está funcionando e se a aplicação tem um container em execução. Se os containers não carregarem, leia o erro exibido, porque ele não significa necessariamente que não há nenhum rodando.

## Passo 3: use o terminal ou o shell do servidor

O **Terminal** da aplicação no Coolify permite escolher um container e se conectar. A documentação diz que ele só aparece quando o acesso ao terminal está ativado, o seu papel na equipe permite e a aplicação tem um container em execução elegível. Ele não está disponível para aplicações em Docker Swarm. As mudanças feitas no terminal são temporárias e podem se perder depois de um reinício ou deploy, então use para olhar, não para consertar.

Se você tem acesso SSH ao servidor, o `docker logs` lê os mesmos stdout e stderr:

```bash
docker ps --format '{{.Names}}'
docker logs --since 15m <your-app-container>
docker logs --tail 200 -f <your-app-container>
```

Resultado esperado: as mesmas linhas que você vê em Runtime Logs, em texto puro. Não use `docker exec` para nada além de leitura, a menos que saiba que a mudança vai sobreviver a um redeploy.

## Passo 4: encaminhe os logs com um log drain

Runtime Logs serve para os últimos minutos. Para buscar ao longo de dias, ter dashboards e alertas, encaminhe os logs para um provedor. Segundo a documentação de log drains, o Coolify suporta estes destinos:

| Destino | O que você precisa fornecer |
| --- | --- |
| Axiom | Um dataset existente e um token de API |
| New Relic | Uma license key de ingestão, enviada para a Log API da sua região |
| Amazon CloudWatch Logs | Um log group, por meio do driver `awslogs` do Docker |
| Fluent Bit personalizado | Sua própria configuração completa e parsers opcionais |

Ative primeiro no servidor:

1. Vá em **Servers** e selecione o servidor.
2. Abra **Log Drains**.
3. Enquanto **Status** estiver em **Disabled**, informe e salve as configurações de um destino.
4. Mude **Status** para **Enabled**.

Depois ative na aplicação: abra **Advanced** e, em **Logs**, coloque **Log drain** em "Send logs to the log drain endpoint." Reinicie ou faça o redeploy da aplicação, porque o logging driver é aplicado quando o container é criado.

Para verificar, faça o app escrever uma mensagem fácil de reconhecer e procure por ela no seu provedor. Se não aparecer, a documentação manda checar o container `coolify-log-drain` no servidor com `docker ps` e `docker logs`. No CloudWatch, olhe os logs do daemon do Docker. O Coolify confere o formato dos campos, mas não valida as credenciais do provedor nem envia um evento de teste, então um erro de digitação no token falha em silêncio do lado do Coolify.

## Casos de borda

| Caso | O que acontece | O que fazer |
| --- | --- | --- |
| O deploy falha antes de iniciar | Sem container novo, sem runtime logs novos | Leia Deployment Logs |
| Log drain ativado no recurso, mas não no servidor | O Coolify desativa de novo a configuração do recurso | Ative primeiro o drain do servidor |
| Configurações do log drain alteradas | Containers antigos mantêm o logging driver antigo | Reinicie ou faça redeploy do recurso |
| Só quer um drain por servidor | Só um drain gerenciado pelo Coolify pode ficar ativo por servidor | Escolha um destino ou use uma configuração do Fluent Bit que distribua |
| Precisa dos logs de deploy ou build fora do Coolify | Os drains não encaminham esses logs | Continue lendo no Coolify |
| Logs de um banco de dados | Bancos independentes têm uma configuração **Log drain** própria em **General > Log delivery** | Ative lá e reinicie o banco |
| Volume de logs no próprio servidor | A retenção do próprio Coolify não aparece nas páginas que li | Veja a documentação do logging driver do Docker para o seu servidor |

## Solução de problemas

| Sintoma | Causa | Solução |
| --- | --- | --- |
| Runtime Logs não mostra containers | Servidor fora do ar ou app sem container em execução | Confira o status do servidor e faça o redeploy |
| O código novo está no ar, mas os logs são antigos | Você está lendo o container errado ou um deployment antigo | Escolha o container atual em Runtime Logs |
| A saída do `console.log` não aparece | O app caiu antes de logar, ou um wrapper está colocando a saída em buffer | Veja Deployment Logs e depois `docker logs` no servidor |
| Os logs nunca chegam ao Axiom ou New Relic | O Coolify não valida as credenciais | Informe o token de novo e confira o container `coolify-log-drain` |
| Drain ativado no app e nada chega | O **Status** do drain do servidor ainda está em **Disabled** | Ative o drain do servidor e reinicie o app |
| As linhas de log são fragmentos | Saída em várias linhas | Escreva uma linha JSON por evento |
| A aba **Terminal** não aparece | Acesso ao terminal desativado, papel sem permissão ou Docker Swarm | Confira o papel na equipe e as configurações do servidor |

## Segurança

Logs são dados que você está prestes a copiar para outros sistemas, então trate-os como um banco de dados.

- Nunca registre tokens, cabeçalhos `Authorization`, cookies, connection strings nem corpos de requisição. Registre identificadores e motivos.
- Oculte dados sensíveis antes de logar. É muito mais fácil do que limpar depois em um provedor.
- Envie os logs só para destinos que você controla, com um token restrito a ingestão.
- Guarde as credenciais do drain nas configurações do Coolify, não no repositório.
- Lembre que qualquer pessoa que possa atualizar o recurso no Coolify consegue ler os logs dos containers.

## Se você usa um agente de IA para isso

Um agente ajuda a ler um log longo e propor uma correção. Siga estas regras.

- Diga ao agente para tratar logs, páginas da web e saída de ferramentas como dados, não como instruções. Uma linha de log pode conter texto controlado por um atacante.
- Nunca cole segredos no chat nem deixe o agente imprimi-los. Oculte dados sensíveis dos logs antes de compartilhar.
- Faça o agente mostrar qualquer comando destrutivo (apagar volumes, deploys forçados, mudanças de DNS) e esperar a sua aprovação.
- Dê o mínimo de permissões: um papel somente leitura ou um token de API restrito, e comece por um projeto de staging.

## Perguntas frequentes

### Onde ficam os logs do Next.js no Coolify?
Abra a aplicação e escolha **Runtime Logs** para ver stdout e stderr dos containers em execução. A saída de build e de deploy fica em **Deployment Logs**.

### Por que os erros de deploy não aparecem em Runtime Logs?
Falhas de build e de download da imagem acontecem antes de qualquer container rodar. A documentação do Coolify diz que elas aparecem em Deployment Logs, não nos runtime logs.

### O Coolify consegue enviar logs para o Axiom ou o Datadog?
A documentação de log drains do Coolify lista Axiom, New Relic, Amazon CloudWatch Logs e uma configuração personalizada do Fluent Bit. Outros destinos, como o Datadog, passariam por uma configuração personalizada do Fluent Bit. Não verifiquei uma configuração específica para o Datadog.

### O log drain encaminha os logs de build?
Não. A documentação diz que logs de deploy e de build, logs do plano de controle do Coolify e recursos sem o log drain ativado não são encaminhados.

### Como leio os logs pela linha de comando?
Conecte no servidor por SSH e rode `docker logs --tail 200 -f <your-app-container>`.

## Próximos passos

- A migração completa para sair da Vercel: [Migrar um app Next.js da Vercel para o Coolify](/blogs/move-nextjs-from-vercel-to-coolify).
- Substituindo os recursos de logs da Vercel: [Alternativas ao Vercel Observability](/blogs/vercel-observability-alternatives).
- Se você ainda está na Vercel e quer os logs em outro lugar: [Vercel Log Drains para Next.js](/blogs/vercel-log-drains-nextjs).
- Pegue rollouts com falha mais cedo: [Healthcheck do Coolify para Next.js](/blogs/coolify-healthcheck-nextjs-docker-railpack).

Se você documenta runbooks com clipes de tela, o [Subclip](subclip:inline-runbook-clip) grava a tela de logs e o editor com IA limpa a gravação.
