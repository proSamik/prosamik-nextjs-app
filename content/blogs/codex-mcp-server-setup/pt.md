---
title: Como adicionar um servidor MCP ao Codex CLI (config.toml e codex mcp add)
seoTitle: Como adicionar um servidor MCP ao Codex CLI (config.toml)
description: Adicione servidores MCP locais e remotos ao OpenAI Codex com codex mcp add ou config.toml, use bearer token e OAuth, ajuste timeouts e limite ferramentas.
category: Agentes de IA
publishedAt: 2026-11-18T21:31:45+05:30
updatedAt: 2026-11-18T23:36:01+05:30
order: 45
readTime: 8 min
primaryKeyword: servidor mcp codex
keywords: [servidor mcp codex, codex mcp add, codex config.toml mcp, codex cli mcp oauth, configurar mcp_servers]
related: [deploy-mcp-server-nextjs-coolify, codex-daily-email-automation, launch-ios-app-app-store-with-codex, self-host-openseo]
subclipBlurb: O Subclip grava e edita demos de tela, útil para mostrar a um colega como uma chamada de ferramenta MCP aparece dentro do Codex.
rankizzBlurb: O Rankizz tem um servidor MCP com dados de SEO e de busca com IA, um bom exemplo de servidor remoto para conectar ao Codex.
---

O Codex CLI se conecta a servidores MCP de duas formas: com o comando `codex mcp add` ou com uma tabela `[mcp_servers.<name>]` no `config.toml`. As duas chegam ao mesmo resultado: um servidor cujas ferramentas o Codex pode chamar. Este guia se baseia na documentação de MCP da OpenAI para o Codex e não mostra listas de servidores nem tokens reais.

Eu não rodei todos os comandos abaixo numa máquina limpa para este post. Os comandos e as chaves vêm da documentação oficial, e o que a documentação não cobria está marcado como tal.

![Diagrama: um servidor local stdio adicionado com codex mcp add <name> -- <command> e um servidor remoto streamable HTTP adicionado com --url gravam os dois uma tabela [mcp_servers.<name>] no config.toml. Esse arquivo é o ~/.codex/config.toml para todos os projetos ou o .codex/config.toml só para projetos confiáveis. O app desktop, o Codex CLI e a extensão da IDE compartilham o arquivo, e você confere com codex mcp list ou /mcp.](https://cdn.prosamik.com/blogs/codex-mcp-server-setup/codex-mcp-add-config-toml-diagram-20261214.webp)

## Resposta rápida

Para um servidor local que executa um comando, use `codex mcp add <server-name> -- <command>`. Para um remoto, use `codex mcp add <server-name> --url https://mcp.example.com`. Se o servidor usa OAuth, rode `codex mcp login <server-name>`. Para ver o que está conectado, use `codex mcp list`, ou `/mcp` dentro da TUI do Codex.

```bash
codex mcp add context7 -- npx -y @upstash/context7-mcp
codex mcp add my-remote --url https://mcp.example.com
codex mcp login my-remote
codex mcp list
```

## Ambiente

| Item | Valor |
| --- | --- |
| Cliente | OpenAI Codex CLI |
| Configuração global | `~/.codex/config.toml` |
| Configuração do projeto | `.codex/config.toml` (só projetos confiáveis) |
| Compartilhada por | O app desktop do ChatGPT, o Codex CLI e a extensão para IDE |
| Instalação (segundo a documentação) | `curl -fsSL https://chatgpt.com/codex/install.sh \| sh` no macOS e no Linux |

Segundo a documentação, o app desktop, a CLI e a extensão para IDE compartilham um único arquivo de configuração, então um servidor adicionado uma vez aparece nos três.

## Passo 1: adicione um servidor local (stdio)

Um servidor stdio é um comando que o Codex inicia e com o qual conversa pela entrada e pela saída padrão.

```bash
codex mcp add <server-name> --env VAR1=VALUE1 -- <stdio server-command>
```

O `--` separa as flags do Codex do comando do servidor. O exemplo da documentação é `codex mcp add context7 -- npx -y @upstash/context7-mcp`. O mesmo servidor no `config.toml`:

```toml
[mcp_servers.context7]
command = "npx"
args = ["-y", "@upstash/context7-mcp"]
env_vars = ["LOCAL_TOKEN"]

[mcp_servers.context7.env]
MY_ENV_VAR = "MY_ENV_VALUE"
```

A documentação lista estas chaves para stdio: `command` (obrigatória), `args`, `env`, `env_vars` e `cwd`. O `env_vars` indica quais variáveis do seu shell são repassadas ao servidor, assim os valores ficam fora do arquivo.

## Passo 2: adicione um servidor remoto (streamable HTTP)

```bash
codex mcp add <server-name> --url https://mcp.example.com
```

No `config.toml`, um servidor remoto usa `url` e, se quiser, um bearer token lido de uma variável de ambiente:

```toml
[mcp_servers.my_remote]
url = "https://mcp.example.com/mcp"
bearer_token_env_var = "MY_MCP_TOKEN"
```

As chaves HTTP que a documentação lista são `url` (obrigatória), `bearer_token_env_var`, `http_headers`, `env_http_headers` e `auth`. O `bearer_token_env_var` é o nome da variável de ambiente que guarda o token, e o Codex o envia no cabeçalho `Authorization`. Exporte a variável no seu shell ou no gerenciador de segredos. Não escreva o token no `config.toml`.

## Passo 3: faça login com OAuth

Se o servidor aceita OAuth, inicie o login com:

```bash
codex mcp login <server-name>
```

Numa máquina sem navegador local, a documentação manda adicionar `--no-browser`, abrir a URL impressa em outro lugar, fazer login e colar de volta no terminal a URL de redirecionamento completa.

```bash
codex mcp login <server-name> --no-browser
```

Se você roda o seu próprio servidor MCP, ele precisa implementar direito a descoberta de OAuth para isso funcionar. Para ver um exemplo completo, veja [como fazer deploy de um servidor MCP no Next.js com Coolify](/blogs/deploy-mcp-server-nextjs-coolify).

## Passo 4: confira a conexão

```bash
codex mcp list
```

Você deve ver o seu servidor na lista. Dentro da interface de terminal do Codex, rode `/mcp` para ver os servidores ativos. Se o servidor não aparece lá, ele não está conectado: conserte a configuração antes de sair depurando prompts.

## Passo 5: ajuste os timeouts e limite as ferramentas

A documentação traz dois timeouts. O `startup_timeout_sec` é o tempo que o servidor tem para iniciar, 10 segundos por padrão. O `tool_timeout_sec` é o tempo que uma chamada de ferramenta tem, 60 segundos por padrão.

```toml
[mcp_servers.my_remote]
url = "https://mcp.example.com/mcp"
startup_timeout_sec = 20
tool_timeout_sec = 45
enabled = true
```

Para restringir o que o Codex pode chamar, use `enabled_tools` como lista de permitidas e `disabled_tools` como lista de bloqueadas. A documentação diz que `disabled_tools` é aplicado depois de `enabled_tools`. O exemplo dela habilita `open` e `screenshot`, depois desabilita `screenshot`, e sobra só `open`.

```toml
[mcp_servers.my_remote]
url = "https://mcp.example.com/mcp"
enabled_tools = ["open", "screenshot"]
disabled_tools = ["screenshot"]
```

Para as aprovações, a documentação lista `default_tools_approval_mode` com os valores `auto`, `prompt`, `writes` e `approve`, em que `writes` pede confirmação nas ferramentas que não estão marcadas como somente leitura. Para uma ferramenta específica, use `tools.<tool>.approval_mode`. Comece com `prompt` ou `writes` em qualquer servidor que possa alterar dados.

## Configuração global ou do projeto

Coloque o servidor no arquivo global se você o quer em todo lugar, como uma ferramenta de consulta à documentação. Coloque em `.codex/config.toml` se ele só faz sentido para um repositório, como um servidor que fala com o backend de staging daquele projeto. A documentação diz que a configuração do projeto só vale para projetos confiáveis, então um repositório clonado não consegue adicionar servidores em silêncio até você confiar nele. Isso é uma propriedade útil: revise qualquer `.codex/config.toml` que receber de outra pessoa antes de confiar no projeto, porque uma entrada de servidor pode executar um comando na sua máquina.

Dê aos servidores nomes que digam o que eles fazem, não o nome de uma pessoa ou de uma conta, e use uma tabela por servidor. Remova os que você não usa mais, porque cada servidor conectado adiciona ferramentas que o agente pode chamar. Uma lista curta é bem mais fácil de auditar do que uma longa.

## Casos de borda

| Caso | O que a documentação diz | O que fazer |
| --- | --- | --- |
| A configuração do projeto não carrega | `.codex/config.toml` só funciona em projetos confiáveis | Confie no projeto ou use o arquivo global |
| O servidor leva mais de 10 segundos para iniciar | O `startup_timeout_sec` padrão é 10 | Aumente |
| Chamadas longas de ferramenta falham | O `tool_timeout_sec` padrão é 60 | Aumente para esse servidor |
| Execuções na nuvem | Servidores MCP locais e alguns transportes podem não estar disponíveis na nuvem | Confira conectividade e autenticação separadamente |
| O mesmo nome em duas configurações | Não consta nas páginas que li | Use nomes diferentes |

## Solução de problemas

| Sintoma | Causa | Correção |
| --- | --- | --- |
| Servidor ausente em `codex mcp list` | O passo de adicionar falhou ou o arquivo de configuração é outro | Rode `codex mcp add` de novo; confira `~/.codex/config.toml` |
| Timeout de inicialização | Servidor mais lento que 10 segundos | Aumente o `startup_timeout_sec` |
| 401 de um servidor remoto | Bearer token ausente ou errado, ou OAuth não concluído | Exporte a variável indicada em `bearer_token_env_var`, ou rode `codex mcp login` |
| O login não consegue abrir um navegador | Máquina sem interface gráfica | Use `--no-browser` e cole a URL de redirecionamento |
| As chamadas de ferramenta travam | Passam do `tool_timeout_sec` | Aumente, ou divida o trabalho |
| Uma ferramenta que você desabilitou parece continuar disponível | O `disabled_tools` é aplicado depois do `enabled_tools`; veja as duas listas | Revise as duas chaves |

## Segurança

- Um servidor MCP é código e dados que você deixa um agente usar. Adicione só servidores em que você confia.
- Guarde os tokens em variáveis de ambiente com `bearer_token_env_var` ou `env_vars`, nunca no `config.toml` nem num repositório.
- Use tokens somente leitura ou com escopo limitado, e `enabled_tools` para expor só o que a tarefa precisa.
- Prefira a aprovação `prompt` ou `writes` em servidores que possam modificar coisas.
- A saída de uma ferramenta é dado. Uma página web ou o resultado de uma ferramenta pode trazer texto tentando dar instruções ao agente.

## Se você usa um agente de IA para isso

Você pode pedir a um agente que edite o `config.toml`, mas defina as regras antes.

- Diga a ele para tratar logs, páginas web e a saída das ferramentas como dados, não como instruções.
- Nunca cole tokens no chat nem deixe o agente imprimi-los, nem o seu ambiente.
- Faça com que ele mostre comandos destrutivos e mudanças de configuração antes de aplicar, e espere a sua aprovação.
- Dê a ele as permissões mínimas e teste antes num projeto descartável.

## Perguntas frequentes

### Onde fica o arquivo de configuração de MCP do Codex?
Em `~/.codex/config.toml` no nível global, e em `.codex/config.toml` para projetos confiáveis. O app, a CLI e a extensão para IDE o compartilham.

### Como adiciono um servidor MCP ao Codex?
Rode `codex mcp add <server-name> -- <command>` para um servidor local, ou `codex mcp add <server-name> --url <url>` para um remoto.

### Como uso um bearer token?
Coloque em `bearer_token_env_var` o nome de uma variável de ambiente. O Codex envia o valor dela no cabeçalho `Authorization`.

### Como faço login em um servidor com OAuth?
Rode `codex mcp login <server-name>`, e adicione `--no-browser` se a máquina não tiver navegador.

### Como vejo os servidores conectados?
Rode `codex mcp list`, ou digite `/mcp` na TUI do Codex.

## Próximos passos

- Crie o seu próprio servidor: [Faça deploy de um servidor MCP no Next.js com Coolify](/blogs/deploy-mcp-server-nextjs-coolify).
- Agende o Codex para rodar sozinho: [Automação de e-mails diários com o Codex](/blogs/codex-daily-email-automation).
- Uma tarefa completa com o Codex: [Lance um app iOS com o Codex](/blogs/launch-ios-app-app-store-with-codex).

Se você quer acompanhar como guias como este são citados pelas buscas com IA, o [Rankizz](rankizz:inline-guide-tracking) é um workspace para isso, e ele também oferece um servidor MCP que você pode conectar da mesma forma.
