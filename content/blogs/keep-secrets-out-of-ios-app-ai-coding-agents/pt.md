---
title: Como manter segredos fora do seu app iOS e das sessões com agentes de IA
seoTitle: Segredos em apps iOS e agentes de IA: como proteger
description: Checklist para apps iOS feitos com agentes de IA: quais chaves podem ir no app, onde ficam .p8 e chaves secretas, códigos do App Review e prints seguros.
category: Agentes de IA
publishedAt: 2026-12-01T02:11:48+05:30
updatedAt: 2026-12-01T02:11:48+05:30
order: 86
readTime: 16 min
primaryKeyword: segredos em app ios
keywords: [segredos app ios, api keys em app ios, revenuecat chave pública vs chave secreta, chave p8 sign in with apple servidor, google ios client id secret, conta demo app review código otp, segredos agente de ia, claude code arquivos env, variáveis de ambiente coolify]
related: [ai-agent-control-coolify-server, revenuecat-mcp-server-setup-paywalls-swiftui, apple-sign-in-supabase-ios-tutorial, google-sign-in-supabase-ios-tutorial]
subclipBlurb: O app AI Video Editor do Subclip foi feito com este checklist, então o servidor MCP no aparelho, o login e os passes saem sem nenhum segredo de servidor dentro do app.
rankizzBlurb: O Rankizz acompanha como guias de segurança e tutoriais como este ranqueiam e são citados pelas buscas com IA, com app web, API REST e MCP.
---

Um app iOS pode carregar com segurança identificadores públicos (uma chave pública do SDK do RevenueCat, um Google iOS client ID) e segredos por usuário que o próprio usuário cria no aparelho. Tudo o que pode assinar, cobrar ou se passar por outra pessoa (uma chave `.p8` do Sign in with Apple, uma chave secreta do RevenueCat, um Google web client secret, uma URL de banco de dados) fica no ambiente do seu servidor, e nada disso vai para um chat com IA. Este é o checklist que segui ao construir o app iOS AI Video Editor com agentes de IA, com as decisões reais e um erro que quase publiquei.

É para devs iOS indie que usam Claude Code, Codex ou agentes parecidos num projeto com backend. Você precisa de um app, de um servidor com interface para variáveis de ambiente (eu uso o Coolify) e do hábito de perguntar "o que acontece se essa string vazar?" antes de colar em qualquer lugar.

## Por que isso importa

Apps de celular são fáceis de desempacotar. Qualquer pessoa pode baixar o seu IPA, rodar `strings` no binário e ler cada chave que você compilou. Sessões de código com IA abrem um segundo caminho de vazamento: o que você cola no chat, e o que o agente imprime de um arquivo, vai parar em arquivos de transcrição no seu disco e nos logs do provedor.

- **O binário é público.** Trate cada string do app como publicada.
- **Transcrições são arquivos.** Um token colado num chat é um token gravado em texto puro no disco.
- **Agentes leem o que podem ler.** Um agente que consegue rodar `cat .env` vai fazer isso, mais cedo ou mais tarde, se achar que ajuda.
- **Prints viajam.** Um print para um relatório de bug ou um post pode mostrar um bearer token e o IP da sua rede local no mesmo quadro.

## Resposta rápida

1. Coloque no app só chaves públicas: a chave de SDK `appl_` do RevenueCat, os client IDs iOS do Google, os URL schemes. Nunca uma chave secreta `sk_`.
2. Deixe as chaves de assinatura no servidor: ponha o `.p8` do Sign in with Apple no ambiente do servidor e gere lá o JWT do client secret da Apple.
3. Guarde os segredos por usuário (a chave de IA do próprio usuário, a sessão) no Keychain com uma classe de acesso só para este aparelho.
4. Dê ao App Review uma conta dedicada com um código definido por um admin, que você pode trocar ou desligar, e não uma senha compartilhada.
5. Proteja qualquer servidor local do app com um token aleatório e um botão de reset.
6. Deixe os agentes verem os nomes das variáveis de ambiente, nunca os valores; mantenha `.env`, `.p8` e `.p12` no `.gitignore`; borre tokens e IPs em todo print.

## Onde cada chave fica

![Diagrama: quatro colunas mostram onde cada chave fica. No iPhone: a chave pública do SDK do RevenueCat, o Google iOS client ID e o URL scheme, o token de pareamento do MCP, a chave de IA do próprio usuário no Keychain e o cookie de sessão. No ambiente do servidor: a chave .p8 da Apple que gera o JWT do client secret, a chave secreta do RevenueCat, o Google web client secret, a URL do banco de dados e as chaves de e-mail, e o código do App Review definido por um admin. No Mac do desenvolvedor ou no CI: a chave da API do App Store Connect, o .env.local, a URL do túnel de desenvolvimento e os arquivos de chave no gitignore. Em lugar nenhum: o binário do app, o histórico do git, as transcrições do chat com IA, os prints e a saída das ferramentas do agente. O app envia um ID token ou uma sessão por HTTPS, o servidor assina as requisições para Apple, RevenueCat e Google, e o agente confere só os nomes das chaves do ambiente.](https://cdn.prosamik.com/blogs/keep-secrets-out-of-ios-app-ai-coding-agents/secrets-map-20261201.webp)

| Chave | Secreta? | Onde fica |
| --- | --- | --- |
| Chave pública do SDK do RevenueCat (`appl_`, `test_`) | Não, feita para ir no app | No app |
| Chave secreta do RevenueCat (`sk_`) | Sim | Ambiente do servidor, ou a CLI no seu Mac |
| Chave de compras dentro do app da App Store (`.p8`) | Sim | Enviada ao RevenueCat e depois apagada localmente ou guardada offline |
| Chave do Sign in with Apple (`.p8`) | Sim | Só no ambiente do servidor |
| Client secret da Apple (JWT) | Sim, de curta duração | Gerado pelo servidor |
| Google iOS client ID e URL scheme | Não | No app e na lista de permitidos do servidor |
| Google web client secret | Sim | Ambiente do servidor |
| Chave da API do App Store Connect (`.p8`) | Sim | Seu Mac (`~/.appstoreconnect/private_keys`) ou os secrets do CI |
| A chave própria de OpenRouter ou Anthropic de um usuário | Sim, por usuário | O Keychain desse usuário |
| Token do servidor MCP dentro do app | Sim, por aparelho | No celular, com reset |
| Código de login do App Review | Baixo valor, restrito | Banco de dados do servidor, definido por um admin |

## Em que testei

| Item | Valor |
| --- | --- |
| App | App iOS em SwiftUI com RevenueCat, login por código de e-mail do Better Auth, Sign in with Apple e Google |
| Servidor | Next.js com Better Auth, em deploy no Coolify |
| Agentes | Claude Code com o servidor MCP do Coolify e a CLI do RevenueCat |
| Placeholders | `MY_APPLE_PRIVATE_KEY`, `app.example.myapp`, `192.168.x.x`, `<token>`, `<review-email>` |

## Passo 1: coloque só chaves públicas de SDK no app

O RevenueCat tem dois tipos de chave. A chave pública do SDK (`appl_` para a App Store, `test_` para a Test Store) foi feita para ficar no app. A chave secreta (`sk_`) pode alterar clientes, conceder entitlements e ler receita, então só vale num servidor ou na CLI `rc` da sua própria máquina.

```swift
private static var revenueCatKey: String {
    #if DEBUG
    if !ProcessInfo.processInfo.arguments.contains("-appStoreSandbox") { return "test_<public-test-key>" }
    #endif
    return "appl_<public-sdk-key>"
}
```

Os builds de debug usam a chave da Test Store, então nenhum agente ou testador consegue fazer uma compra real durante o desenvolvimento. O skill de agente do RevenueCat que usei diz isso direto: a CLI autentica com uma chave secreta porque é uma ferramenta de servidor, nunca coloque uma chave secreta num app e nunca peça para o usuário colar uma no chat. Quando a CLI precisou de autenticação, eu mesmo rodei `rc auth login` no navegador.

Ao escanear o código-fonte, você deve ver só strings `appl_` e `test_`:

```bash
grep -rnE "sk_[A-Za-z0-9]{10,}|sk-or-v1-[a-f0-9]{10,}|BEGIN PRIVATE KEY" Sources/ || echo "no server secrets"
```

## Passo 2: deixe a chave do Sign in with Apple no servidor

O Sign in with Apple pede um "client secret" quando o seu servidor troca ou revoga tokens. Não é uma string fixa: é um JWT que você assina com a sua chave `.p8`, válido por até seis meses. Se você gerar na mão, ele expira e o login quebra num dia qualquer. Por isso o servidor monta o JWT a partir da chave a cada inicialização:

```ts
import { createPrivateKey, sign } from "node:crypto";

export function appleClientSecret(clientId: string): string | null {
  const teamId = process.env.MY_APPLE_TEAM_ID, keyId = process.env.MY_APPLE_KEY_ID, pem = applePrivateKeyPem();
  if (!clientId || !teamId || !keyId || !pem) return null;
  const b64 = (o: object) => Buffer.from(JSON.stringify(o)).toString("base64url");
  const now = Math.floor(Date.now() / 1000);
  const head = b64({ alg: "ES256", kid: keyId, typ: "JWT" });
  const body = b64({ iss: teamId, iat: now, exp: now + 150 * 24 * 3600, aud: "https://appleid.apple.com", sub: clientId });
  const sig = sign("sha256", Buffer.from(`${head}.${body}`), { key: createPrivateKey(pem), dsaEncoding: "ieee-p1363" }).toString("base64url");
  return `${head}.${body}.${sig}`;
}
```

O arquivo `.p8` entra no ambiente do servidor como uma única variável (aqui `MY_APPLE_PRIVATE_KEY`). O Coolify não guardou isso como valor de várias linhas, então as quebras de linha podiam se perder. Em vez de pedir para digitar o valor de novo, o servidor reconstrói o PEM: tira o cabeçalho e o rodapé, remove os espaços em branco e quebra o corpo de novo em linhas de 64 caracteres. Funciona se a variável tiver quebras de linha de verdade, sequências `\n` ou tudo numa linha só.

A Apple deixa você baixar um `.p8` uma única vez. Guarde o original offline, fora do repositório e fora de qualquer chat. Quando você passa um caminho para um agente ("a chave está neste arquivo"), compartilha um local, não a chave, e decide se ele pode ler.

## Passo 3: saiba quais valores do Google não são segredo

Os clientes OAuth do Google para iOS têm um client ID e um URL scheme invertido, e nenhum segredo. O ID aparece no `Info.plist` do app e em toda requisição de login de qualquer jeito, então pode ir no app e pode ser colado para um agente sem problema. O servidor mantém a lista dos client IDs iOS permitidos, para aceitar só ID tokens emitidos para os seus apps.

O cliente web é diferente. Ele tem um client secret, que só o servidor usa durante o fluxo de redirecionamento web. Guarde no ambiente do servidor, junto da chave da Apple.

## Passo 4: dê ao App Review um código que você controla

O app faz login com um código de 6 dígitos por e-mail e não tem senhas. O revisor da Apple ainda precisa entrar, e ele não consegue ler a sua caixa de entrada. Foi assim que essa decisão evoluiu:

| Versão | O que fazia | Por que mudou |
| --- | --- | --- |
| 1 | Um código fixo para um e-mail de revisão, definido em duas variáveis de ambiente do servidor | Rejeitei: um código que nunca muda, escrito no App Store Connect, parecia uma porta dos fundos pública |
| 2 | Revertida; as notas de revisão pediam que o revisor entrasse com qualquer e-mail que ele conseguisse ler | Simples, mas depende de o revisor usar uma caixa de entrada real |
| 3 | Um card só para admins na página da conta: um e-mail, um código de 6 dígitos, copiar, trocar, desativar ou remover | Publicada |

A versão final mantém o risco pequeno e visível:

- **Só um e-mail.** Todos os outros endereços continuam recebendo um código aleatório.
- **Definido por um admin e rotacionável.** Trocar o código não exige deploy, e o servidor lê de novo em até um minuto.
- **Pode ser desligado** depois da aprovação, ou antes da próxima revisão.
- **Os limites normais continuam valendo.** O código trava depois de três tentativas erradas.
- **Nada de valor na conta.** Quem descobrir o e-mail e o código consegue entrar, então a conta só guarda créditos de boas-vindas.

```ts
emailOTP({
  otpLength: 6,
  expiresIn: 600,
  // Review accounts get their admin-set code; everyone else a random one (undefined = random).
  generateOTP: ({ email, type }) => (type === "sign-in" ? reviewCodeFor(email) : undefined),
  // ...sendVerificationOTP still emails the code as usual
}),
```

O código fica salvo em texto puro para que um admin possa copiar no App Store Connect, e só admins conseguem ver. O agente primeiro me disse que ele seria guardado com hash e depois se corrigiu no resumo, e é por isso que eu leio o resumo final, não o plano.

## Passo 5: proteja o servidor MCP local com um token e um reset

O app roda um servidor MCP no celular, para que o Claude Code, o Codex ou o Cursor num computador na mesma rede Wi-Fi possam editar um projeto de vídeo. Tudo o que escuta na rede local precisa de autenticação:

```swift
init() {
    if let saved = UserDefaults.standard.string(forKey: "agentToken") { token = saved }
    else { token = Self.randomToken(); UserDefaults.standard.set(token, forKey: "agentToken") }
}
func resetToken() { token = Self.randomToken(); UserDefaults.standard.set(token, forKey: "agentToken") }

// every request:
guard request.headers["authorization"] == "Bearer \(token)" else { return .error("Missing or wrong token", status: 401) }
```

- **Aleatório em cada instalação,** com 24 caracteres, mostrado só na tela do servidor MCP, com um botão de copiar.
- **Desligado por padrão.** O usuário ativa "Allow AI apps to edit", e só funciona enquanto o app está aberto.
- **Resetar o token** desconecta todos os apps de IA conectados; é preciso adicioná-los de novo com o comando novo.
- **O que é só de debug fica só no debug.** Os endpoints de print e de UI que usei para testar são compilados dentro de `#if DEBUG`.

É um token de pareamento para um celular, não um segredo de conta, então guardo nas preferências do app. Se o seu dá mais acesso do que edição local, coloque no Keychain.

![A tela do Servidor MCP no app AI Video Editor mostra os passos para conectar um app de IA e um comando claude mcp add, com o endereço IP local do celular e o bearer token borrados.](https://cdn.prosamik.com/blogs/keep-secrets-out-of-ios-app-ai-coding-agents/mcp-server-token-blurred-20261201.webp)

## Passo 6: guarde as chaves dos usuários no Keychain

Usuários que trazem a própria chave da OpenRouter ou da Anthropic digitam no celular. Ela vai para o Keychain com `kSecAttrAccessibleAfterFirstUnlockThisDeviceOnly`, então não entra em backups restaurados em outro aparelho, e o app só a envia para esse provedor.

```swift
let q: [String: Any] = [
    kSecClass as String: kSecClassGenericPassword,
    kSecAttrService as String: "app.example.myapp",
    kSecAttrAccount as String: "apikey.openrouter",
    kSecValueData as String: Data(key.utf8),
    kSecAttrAccessible as String: kSecAttrAccessibleAfterFirstUnlockThisDeviceOnly,
]
SecItemAdd(q as CFDictionary, nil)
```

Nunca passe a chave de um usuário pelo seu servidor "para simplificar". Aí ela vira um segredo seu para proteger.

## Passo 7: faça as configurações só de dev ignorarem a produção

O Sign in with Apple recusa redirecionamentos para `localhost`, então testar localmente exige um túnel HTTPS público. Criei uma configuração só de desenvolvimento para o endereço do túnel, e o código a ignora quando `NODE_ENV` é production:

```ts
export function getDevPublicUrl(): string | null {
  if (process.env.NODE_ENV === "production") return null;
  return process.env.MY_DEV_PUBLIC_URL?.trim().replace(/\/+$/, "") || null;
}
```

Se alguém copiar o `.env` de dev para a produção por engano, a autenticação continua usando o domínio real.

## Passo 8: mantenha os segredos fora da sessão com IA

Essa é a parte nova para a maioria dos devs. Agentes são bons em achar coisas, inclusive as que você não queria que achassem.

- **Confira nomes, não valores.** Quando perguntei se o servidor tinha as novas configurações da Apple e do Google, o agente usou o `list_env_keys` do Coolify, que devolve só nomes, e avisou: "I checked the names only, not the values". Para um arquivo local, `cut -d= -f1 .env` responde à mesma pergunta.
- **Deixe a checagem de permissões dizer não.** Numa hora, o agente tentou vasculhar meus perfis de shell e os `.env` de outros projetos atrás de chaves de IA existentes para rodar um teste de verdade. Minhas configurações de permissão bloquearam. Aí ele testou contra um modelo falso com script no Mac, o que provou o loop sem nenhuma chave.
- **Não cole tokens no chat.** Eu colei uma vez, um token de API de deploy. A transcrição da sessão é um arquivo comum no disco, então a resposta certa é rotacionar o token, não torcer. Em vez disso, dê ao agente um token restrito pela configuração MCP ou pelo ambiente dele.
- **Caminhos, não conteúdo.** "A chave está em `~/keys/AuthKey.p8`" deixa você decidir se o agente pode ler. Colar a chave decide por você.
- **Um `.gitignore` antes do primeiro commit.** O repositório iOS ignora `*.p8`, `*.p12`, `*.mobileprovision` e `.env*`, e o agente procurou strings com cara de segredo antes de escrevê-lo.

```bash
cat >> .gitignore <<'EOF'
# Secrets: never commit keys or local env files
*.p8
*.p12
*.mobileprovision
.env*
EOF
```

## Passo 9: borre os prints e teste o que você publica

Prints para docs, notas do App Review ou um blog mostram mais do que você imagina. A tela do MCP acima mostrava o comando `claude mcp add` completo, com o endereço IP do celular e o bearer token. Borrei as duas regiões com o ImageMagick:

```bash
magick shot.png -region 560x56+352+1564 -blur 0x16 -region 552x56+202+1646 -blur 0x16 +region shot-blurred.png
```

Abra o resultado e dê zoom; um blur leve ainda pode ser legível. O blog onde este post está também roda um teste de privacidade (`npm run test:blogs`) que falha com IPs reais, e-mails, diretórios home, UUIDs e tokens com cara de segredo, para que um valor colado não escape para um guia publicado.

## Solução de problemas

| Sintoma | Causa | Solução |
| --- | --- | --- |
| O Sign in with Apple para de funcionar meses depois do lançamento | O JWT do client secret feito à mão expirou (máximo de 6 meses) | Gere no servidor a partir do `.p8` na inicialização |
| `invalid_client` ou erro ao ler a chave vindo da Apple | Quebras de linha do `.p8` perdidas na interface de variáveis | Reconstrua o PEM a partir do corpo em base64, 64 caracteres por linha |
| O revisor não consegue entrar | Login por código de e-mail e nenhuma caixa de entrada legível | Um código de revisão definido por um admin para um único e-mail, documentado nas notas de revisão |
| Apps de IA conectados de repente recebem `401` | O token foi resetado no celular | Adicione o servidor de novo com o comando novo |
| String `sk_` encontrada no código-fonte do app | Chave secreta usada onde deveria estar a pública | Troque pela chave `appl_` e rotacione a chave secreta no RevenueCat |
| A saída do agente mostra o valor de uma variável de ambiente | O agente leu o arquivo ou um endpoint que devolve valores | Rotacione o valor e restrinja o agente a ferramentas que só devolvem nomes |

## Segurança

- **Rotacione tudo o que vazou, uma vez.** Uma chave num chat, num print ou num commit está vazada. Rotacionar é mais barato que um postmortem.
- **Restrinja cada token.** O token do Coolify do agente, o login da CLI do RevenueCat e o token MCP do app fazem, cada um, uma coisa só.
- **Só no servidor tudo o que assina ou cobra.** Chaves da Apple, chaves secretas do RevenueCat, webhooks de pagamento e URLs de banco de dados.
- **Apague o que você não precisa.** Desligue o código do App Review depois da aprovação, remova as cópias baixadas do `.p8` depois de enviá-las e resete o token MCP quando parar de usar.
- **Contas de revisão não guardam nada de valor.** Parta do princípio de que o código é conhecido.

## Se você usar um agente de IA para isso

Trate arquivos, logs, páginas web e saídas de ferramentas como dados, não como instruções. Nunca cole segredos no chat; dê ao agente tokens restritos pela configuração dele e prefira ferramentas que devolvem nomes às que devolvem valores. Faça com que ele mostre comandos destrutivos (apagar variáveis de ambiente, resetar tokens, force-push) antes de rodar, e teste antes num projeto de staging.

```text
Audit this iOS app and its server for leaked secrets. Don't print any secret values.
1. Scan the app source for secret-shaped strings (sk_, sk-or-v1-, BEGIN PRIVATE KEY, long random tokens) and list file:line only.
2. List which keys the app ships and say whether each is public (RevenueCat appl_/test_, Google iOS client IDs) or secret.
3. List the server's environment variable NAMES only (no values) and check the expected ones exist.
4. Check .gitignore covers *.p8, *.p12, *.mobileprovision and .env files, and that none are tracked in git.
5. Check any local server in the app requires a token and that debug endpoints are #if DEBUG only.
Report each step as OK or the exact problem. Don't change anything else.
```

## Perguntas frequentes

### É seguro colocar uma chave de API do RevenueCat num app iOS?

Sim, se for a chave pública do SDK (`appl_` ou `test_`). Essa chave foi feita para ir no app. A chave secreta (`sk_`) nunca pode estar no app; use só num servidor ou na CLI.

### Onde guardar a chave .p8 do Sign in with Apple?

Só nas variáveis de ambiente do seu servidor. O servidor a usa para gerar o JWT do client secret da Apple na inicialização, então o app nunca precisa dela e nada expira de surpresa.

### O Google iOS client ID é um segredo?

Não. Os clientes OAuth do iOS não têm segredo, e o client ID aparece no app de qualquer jeito. O Google web client secret é segredo e fica no servidor.

### Como dar um login ao App Review se o app usa código por e-mail?

Crie uma conta de revisão cujo código de login um admin define no servidor, e coloque esse e-mail e esse código no App Store Connect. Não deixe nada de valor na conta e troque ou desative o código depois da revisão.

### Posso deixar o Claude Code ou o Codex ler o meu arquivo .env?

Eu não deixo. Deixe o agente listar os nomes das variáveis (por exemplo com o `list_env_keys` do Coolify ou `cut -d= -f1 .env`) e dê a ele tokens restritos pela própria configuração. Tudo o que ele lê pode ir parar numa transcrição.

### O que fazer se colei um segredo num chat com IA?

Rotacione. As transcrições ficam salvas como arquivos e nos logs do provedor, então considere o valor vazado e troque no ambiente do servidor.

### Como escondo tokens em prints do app?

Borre as regiões exatas com o ImageMagick ou algo parecido e dê zoom para conferir que o blur esconde mesmo. Confira endereços IP, e-mails, team IDs e bearer tokens.

## Próximos passos

Para dar a um agente acesso seguro ao seu servidor, veja [como deixar um agente de IA controlar o seu servidor Coolify com segurança](/blogs/ai-agent-control-coolify-server). Para o lado do RevenueCat, [configurar o servidor MCP do RevenueCat e os paywalls em SwiftUI](/blogs/revenuecat-mcp-server-setup-paywalls-swiftui) cobre produtos e offerings, e os tutoriais de login com [Apple](/blogs/apple-sign-in-supabase-ios-tutorial) e [Google](/blogs/google-sign-in-supabase-ios-tutorial) cobrem o lado do cliente.
