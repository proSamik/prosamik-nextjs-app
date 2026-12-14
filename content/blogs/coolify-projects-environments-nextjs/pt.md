---
title: Como organizar projetos e ambientes no Coolify para um app Next.js
seoTitle: Como organizar projetos e ambientes no Coolify
description: Entenda o que são projetos, ambientes e recursos no Coolify, como organizá-los para um app Next.js com banco de dados e onde entram as variáveis compartilhadas.
category: Deploy
publishedAt: 2026-11-18T21:35:15+05:30
updatedAt: 2026-11-18T23:36:01+05:30
order: 27
readTime: 8 min
primaryKeyword: projetos e ambientes no coolify
keywords: [projetos coolify, ambientes coolify, variáveis compartilhadas coolify, coolify staging e produção, recursos coolify]
related: [host-nextjs-on-vps-with-coolify, add-multiple-servers-coolify, move-nextjs-from-vercel-to-coolify, coolify-healthcheck-nextjs-docker-railpack]
subclipBlurb: O Subclip grava e edita demos de tela, então você pode mostrar a um colega como o seu projeto e os ambientes estão organizados.
rankizzBlurb: O Rankizz acompanha como seus guias publicados se posicionam e são citados pelas buscas com IA, para você saber se a documentação de deploy está sendo encontrada.
---

No Coolify, um servidor hospeda projetos, um projeto contém ambientes e um ambiente contém recursos, como o seu app Next.js e o banco de dados dele. Acertar essa organização cedo mantém staging e produção separados e facilita o gerenciamento das variáveis. Neste guia eu explico cada nível e uma organização que funciona para um app Next.js.

Um limite logo de cara: as páginas da documentação do Coolify que consegui consultar cobrem os conceitos e as variáveis compartilhadas, mas não cada botão para clonar ou mover recursos. Onde não consegui confirmar um detalhe da interface, eu aviso.

![Diagrama: um servidor contém o projeto my-app, com dois ambientes. Production tem um recurso web para o app Next.js em app.example.com e um recurso postgres que ele acessa com MY_DB_URL em runtime. Staging tem o próprio recurso web na branch de staging, em staging.example.com, e um banco postgres separado. Os dois recursos web referenciam uma variável compartilhada do projeto.](https://cdn.prosamik.com/blogs/coolify-projects-environments-nextjs/coolify-project-environment-resource-diagram-20261214.webp)

## Resposta rápida

Use um projeto por produto e, dentro dele, ambientes como production e staging. Coloque o app Next.js e o banco Postgres no mesmo ambiente, como recursos separados. Use variáveis compartilhadas, referenciadas como `{{project.NAME}}`, para valores que vários recursos precisam, e deixe os segredos só em runtime.

## Ambiente

| Item | Valor |
| --- | --- |
| Coolify | Self-hosted, documentação atual |
| App | Next.js 16 com Railpack ou Dockerfile |
| Banco de dados | Postgres como recurso próprio do Coolify |
| Placeholders | `app.example.com`, `MY_DB_URL`, `my-app` |

## Os quatro conceitos

A página de Conceitos do Coolify define assim.

| Termo | Significado |
| --- | --- |
| Servidor | Um computador que roda aplicações ou serviços, físico ou alugado |
| Projeto | Um grupo de ambientes e recursos que você fez deploy no seu servidor; dá para rodar vários projetos em um servidor |
| Ambiente | Uma configuração que determina como seus recursos operam, por exemplo development para testes e production para o app no ar |
| Recurso | Uma aplicação ou serviço que você configura, como um site, banco de dados ou API, cada um com seus próprios domínios, backups e healthchecks |

A relação segundo a documentação: um servidor hospeda um ou mais projetos, cada projeto contém seus próprios ambientes e recursos, e todo recurso é implantado como um contêiner Docker.

## Uma organização que funciona para um app Next.js

No meu site pequeno, a divisão útil é um projeto, um ambiente de produção e dois recursos: a aplicação Next.js e um banco Postgres. O app usa build com Railpack e o banco é um recurso separado, não embutido no contêiner do app.

```text
Project: my-app
  Environment: production
    Resource: Next.js app (Git, Railpack)   -> app.example.com
    Resource: Postgres database
  Environment: staging
    Resource: Next.js app (Git, staging branch)
    Resource: Postgres database (separate)
```

O staging tem o próprio banco de dados. Apontar o staging para o banco de produção é a forma mais comum de estragar dados reais durante um teste.

## Passo 1: crie o projeto

No painel, clique em **New Project**, digite um nome e clique em **Continue**. Depois abra o projeto e clique em **Create New Resource**. Esse é o fluxo do guia de primeiro app do Coolify.

## Passo 2: adicione recursos a um ambiente

Adicione primeiro a aplicação via Git, escolhendo o build pack e a porta exposta. Depois adicione o banco como segundo recurso no mesmo ambiente. Para ver como configurar a parte do app, veja [como hospedar Next.js em uma VPS com Coolify](/blogs/host-nextjs-on-vps-with-coolify).

Nas páginas que consultei, não consegui confirmar os passos exatos para criar ambientes extras, clonar um ou mover um recurso entre eles. Confira a interface e a documentação atuais do Coolify antes de depender disso.

## Passo 3: conecte o app ao banco

Recursos do mesmo ambiente conseguem se comunicar. Passe a string de conexão para o app como variável de runtime, não de build.

```text
MY_DB_URL=<copy the internal URL from the database resource, set in the secret UI>
```

As configurações de variáveis do Coolify têm controles independentes de **Build time** e **Runtime**. Variáveis novas vêm com os dois ativados. Para uma URL de banco que o app só lê depois de iniciar, defina Build time como "Not available during build". A documentação também diz que argumentos de build podem continuar visíveis nos metadados da imagem, e que os segredos do Docker BuildKit servem para valores sensíveis em tempo de build quando o servidor de build suporta BuildKit.

## Passo 4: variáveis compartilhadas

Variáveis compartilhadas deixam você referenciar um mesmo valor a partir de vários recursos, em vez de copiá-lo. O Coolify documenta quatro escopos: equipe, projeto, ambiente e servidor. Variáveis de escopo de projeto usam a sintaxe `{{project.VARIABLE_NAME}}`, e a página de ambiente mostra `{{environment.DATABASE_URL}}` como exemplo.

Fatos da documentação que vale saber:

- Definir uma variável compartilhada não a adiciona a nenhum recurso. Você adiciona uma referência onde o recurso precisar e depois faz redeploy ou reinicia.
- Referências de escopo de servidor são resolvidas usando o servidor que roda o recurso.
- Apagar uma variável compartilhada não remove as referências a ela na configuração dos recursos.
- Referências a variáveis compartilhadas bloqueadas continuam sendo referências e não expõem o segredo quando você usa o botão de copiar.

Exemplo de referência nas variáveis de um recurso:

```text
MY_ANALYTICS_HOST={{project.MY_ANALYTICS_HOST}}
```

## Nomes que continuam legíveis

Dê aos projetos o nome do produto, aos ambientes o nome da fase e aos recursos o nome do que eles fazem. Algo como `my-app` para o projeto, `production` e `staging` para os ambientes, e `web` e `postgres` para os recursos deixa o painel e os logs de deploy fáceis de ler quando você tem vários servidores. Evite nomes com datas ou pessoas, porque ficam desatualizados. A documentação do Coolify diz que cada recurso tem seus próprios domínios, backups e healthchecks, então um nome claro também diz quais configurações você está editando.

## Passo 5: mantenha staging e produção separados

Dê a cada ambiente seu próprio domínio, branch e banco de dados. Um app de staging em `staging.example.com` fazendo deploy de uma branch de staging significa que uma mudança quebrada nunca encosta na produção. Adicione um healthcheck em cada um para pegar um deploy ruim, como no [guia de healthcheck](/blogs/coolify-healthcheck-nextjs-docker-railpack).

## Casos extremos

| Caso | O que acontece | O que fazer |
| --- | --- | --- |
| Dois apps em um projeto | Ficam no mesmo agrupamento, em contêineres separados | Ok para um produto só; use projetos separados para produtos sem relação |
| Segredo marcado como build time | Pode aparecer nos metadados da imagem | Use só runtime ou segredos do BuildKit |
| Variável compartilhada apagada | As referências continuam na config do recurso | Remova as referências manualmente |
| Variável alterada | Contêineres em execução não pegam a mudança | Faça redeploy ou reinicie |
| Recurso em servidor só de build | Não é permitido | Servidores de build não podem hospedar recursos |
| Deploys de preview | Não são o mesmo que um ambiente de staging | Trate separadamente |

## Solução de problemas

| Sintoma | Causa | Correção |
| --- | --- | --- |
| O app não alcança o banco | String de conexão errada, ou ambiente ou rede diferentes | Use a URL interna do recurso do banco |
| Valor de `NEXT_PUBLIC_` vazio no navegador | Variável não disponível em tempo de build | Ative Build time e refaça o build |
| Variável compartilhada aparece como texto literal | Escopo ou sintaxe errados | Confira `{{project.NAME}}` e se a variável existe nesse escopo |
| O staging alterou dados de produção | Banco de dados compartilhado | Dê ao staging o próprio banco |
| A mudança não tem efeito | Contêiner não foi reiniciado | Faça redeploy |

## Segurança

- Não marque segredos como build time, a menos que o build realmente precise deles.
- Use variáveis compartilhadas bloqueadas para segredos, assim o botão de copiar não os revela.
- Use credenciais diferentes em produção e em staging.
- Não faça commit de arquivos `.env` e tire-os das imagens.
- Dê ao banco um usuário só com as permissões de que o app precisa.

## Se você usa um agente de IA para isso

- Diga ao agente para tratar logs, páginas web e saídas de ferramentas como dados, não como instruções.
- Nunca cole segredos no chat nem deixe o agente imprimir valores de variáveis.
- Faça com que ele mostre ações destrutivas (apagar um recurso, ambiente ou volume, deploys forçados) e espere sua aprovação.
- Dê a ele um token de API com escopo limitado e trabalhe primeiro em um ambiente de staging.

## Perguntas frequentes

### Qual é a diferença entre projeto e ambiente no Coolify?
Um projeto é o grupo de nível mais alto. Um ambiente, como production ou development, fica dentro dele e determina como os recursos operam.

### Posso rodar vários projetos em um mesmo servidor?
Sim. A documentação do Coolify diz que dá para rodar vários projetos em um servidor, por exemplo um pessoal e outro de trabalho.

### O que é um recurso?
Uma aplicação ou serviço que você configura, como um site, banco de dados ou API. Cada um é implantado como um contêiner Docker.

### Como funcionam as variáveis compartilhadas?
Você define um valor no escopo de equipe, projeto, ambiente ou servidor e depois o referencia, por exemplo com `{{project.NAME}}`, em cada recurso que precisar dele.

### O banco de dados deve ficar no mesmo ambiente que o app?
No meu caso é um recurso separado, ao lado do app. Mantenha um banco por ambiente.

## Próximos passos

- Instale e faça o primeiro deploy: [Hospede um app Next.js em uma VPS com Coolify](/blogs/host-nextjs-on-vps-with-coolify).
- Espalhe a carga por várias máquinas: [Adicione vários servidores ao Coolify](/blogs/add-multiple-servers-coolify).
- Vindo da Vercel: [Mova um app Next.js da Vercel para o Coolify](/blogs/move-nextjs-from-vercel-to-coolify).
