---
title: Como configurar o Sign in with Apple para apps iOS e um site em um único servidor Better Auth
seoTitle: Sign in with Apple em iOS e web com Better Auth
description: Sign in with Apple para dois apps iOS e um site em um servidor Better Auth: App IDs agrupados, Services ID, client secret JWT, email relay e testes com ngrok.
category: Apple App Store
publishedAt: 2026-12-01T02:12:52+05:30
updatedAt: 2026-12-01T02:12:52+05:30
order: 88
readTime: 24 min
primaryKeyword: sign in with apple better auth
keywords: [better auth login com apple, sign in with apple ios e web, agrupar app ids sign in with apple, services id apple return url, client secret jwt apple, sign in with apple localhost ngrok, e-mail privado apple relay spf, revogar sign in with apple exclusão de conta]
related: [google-sign-in-ios-better-auth, apple-sign-in-supabase-ios-tutorial, launch-ios-app-app-store-connect-api-agent, cloudflare-tunnel-guide]
subclipBlurb: Os dois apps de iPhone do Subclip e o site dividem uma única configuração de Sign in with Apple em um servidor Better Auth: um Apple ID, uma conta do Subclip em todo lugar.
rankizzBlurb: O Rankizz acompanha se seus guias de Apple e autenticação ranqueiam no Google e são citados pela busca com IA, com app web, API REST e MCP.
---

Ao final deste guia, dois apps de iPhone e um site vão oferecer "Continuar com Apple", e o mesmo Apple ID vai cair na mesma conta nos três. Os apps usam a tela nativa da Apple e mandam um ID token para o seu servidor. O site usa o redirecionamento de sempre. Um único servidor Better Auth valida os dois, gera sozinho o client secret da Apple e revoga o login com Apple quando alguém exclui a conta, coisa que o App Review exige.

## Resposta rápida

1. **App IDs:** ative o Sign In with Apple nos dois apps. Deixe um como **primary App ID** e **agrupe** o outro com ele. Os apps agrupados e o site recebem o mesmo ID de usuário da Apple.
2. **Services ID** para o site, configurado com o primary App ID, seus domínios e a return URL `https://app.example.com/api/auth/callback/apple`.
3. **Key** com Sign in with Apple ativado. Baixe o `.p8` uma única vez e anote o Key ID.
4. **Email relay:** cadastre seu domínio de envio e cada endereço remetente em Sign in with Apple for Email Communication, senão os usuários de "Hide My Email" nunca recebem seus e-mails.
5. **Servidor:** gere o client secret JWT (ES256, `sub` = client ID) a partir da key na inicialização, e configure o provider `apple` do Better Auth com `clientId: servicesId` e `audience: [servicesId, ...bundleIds]`.
6. **App:** `ASAuthorizationAppleIDProvider` com um nonce em hash SHA-256, e depois mande o ID token e o nonce original para `POST /api/auth/sign-in/social`. Mande também o authorization code para o servidor, para ele poder revogar na exclusão da conta.
7. **Testes locais:** a Apple recusa `localhost`. Use um túnel https, adicione-o ao Services ID e aponte a base URL do Better Auth para ele em desenvolvimento.

## Por que um servidor só para tudo

Eu já tinha login com código por e-mail e com Google no site. Colocar o Google nos apps de iPhone significava colocar a Apple também (a guideline 4.8 da App Store pede um login equivalente e focado em privacidade ao lado dos de terceiros). Eu não queria uma configuração de auth separada para cada app:

- **Uma conta por pessoa.** Passes, créditos e projetos sincronizados ficam no servidor. Se o login com Apple do segundo app criasse uma conta nova, as pessoas perderiam o que compraram no primeiro.
- **Um endpoint só.** Os dois apps e o site chamam a mesma instância do Better Auth. Adicionar um terceiro app é incluir um bundle ID em uma variável de ambiente.
- **Um lugar só para revogar.** A exclusão de conta roda no servidor, então é o servidor quem deve guardar o refresh token da Apple.

![Diagrama: o app de iPhone A e o app de iPhone B enviam ID tokens nativos, e o site usa um redirecionamento OAuth para /callback/provider, tudo indo para um único servidor Better Auth cuja audience do apple é o Services ID mais os dois bundle IDs e cujo clientId do google lista o cliente web e os dois clientes iOS. O account linking com trusted providers associa o mesmo e-mail à mesma conta. O servidor verifica os tokens com a Apple e o Google e revoga os tokens da Apple na exclusão da conta.](https://cdn.prosamik.com/blogs/sign-in-with-apple-better-auth-ios-web/identity-architecture-diagram-20261201.webp)

A parte do Google no diagrama está em [Como adicionar login com Google a um app iOS com Better Auth](/blogs/google-sign-in-ios-better-auth).

## Em que eu rodei isso

| Item | Valor |
|---|---|
| Servidor | Next.js com Better Auth 1.6.23, Postgres via Drizzle, no Coolify |
| Apps | Dois apps SwiftUI, `app.example.editor` (primary) e `app.example.captions` (agrupado) |
| Site | `app.example.com` e `www.app.example.com` |
| Túnel local | ngrok com um domínio gratuito reservado, `<your-subdomain>.ngrok-free.app` |
| Remetente de e-mail | Um serviço de e-mail transacional no domínio raiz, com SPF já configurado |
| Placeholders | `<team-id>`, `<key-id>`, nomes de variável `MY_APPLE_*` |

## Antes de começar: os valores usados neste guia

Junte tudo primeiro. Todos os passos abaixo usam esses valores, e o servidor precisa deles no final. Troque os valores de exemplo pelos seus.

| O quê | Valor de exemplo | Onde pegar o real |
|---|---|---|
| Team ID | `<team-id>` (10 caracteres) | developer.apple.com, Membership details |
| Bundle ID do primeiro app (será o primary) | `app.example.editor` | Xcode, target, General, Bundle Identifier |
| Bundle ID do segundo app (será o agrupado) | `app.example.captions` | No mesmo lugar, no segundo app |
| Domínio do site | `app.example.com` (e `www.app.example.com`) | Seu DNS |
| Services ID (o client ID do site) | `app.example.web` | Você escolhe no passo 3 |
| Return URL | `https://www.app.example.com/api/auth/callback/apple` | O caminho de callback do Better Auth no seu site |
| Key ID | `<key-id>` (10 caracteres) | Aparece quando você cria a key no passo 4 |
| Endereços remetentes | `noreply`, `hello`, `support` em `app.example.com` | Seu código e seus templates de e-mail |

Você precisa do papel de **Account Holder** ou **Admin** na conta Apple Developer. O App Manager não consegue editar identificadores nem keys.

## Passo 1: Ative o Sign in with Apple no primeiro app (o primary App ID)

A Apple dá a cada pessoa um ID de usuário por time, mas só os apps do mesmo grupo enxergam o mesmo ID. O primeiro app vira o "primary" do grupo.

1. Abra **developer.apple.com**, faça login, clique em **Account** e depois em **Certificates, IDs & Profiles**. (Link direto: developer.apple.com/account/resources/identifiers.)
2. No menu da esquerda, clique em **Identifiers**. A lista mostra os **App IDs**.
3. Clique em **app.example.editor**.
4. Role a lista **Capabilities** até **Sign In with Apple** e marque a caixa.
5. Clique em **Edit** ao lado. Abre uma caixa de diálogo com duas opções.
6. Escolha **Enable as a primary App ID** e clique em **Save** na caixa de diálogo.
7. Clique em **Save** no canto superior direito da página e depois em **Confirm** no aviso sobre provisioning profiles.

Você deve ver **Sign In with Apple** marcado, com "Primary App ID" embaixo. Se o **Edit** estiver cinza, é porque a caixa ainda não foi marcada.

## Passo 2: Agrupe o segundo app com o primeiro

1. De volta a **Identifiers**, clique em **app.example.captions**.
2. Marque **Sign In with Apple** e clique em **Edit**.
3. Escolha **Group with an existing primary App ID** e selecione **app.example.editor** no menu. Clique em **Save**.
4. Clique em **Save** no canto superior direito e depois em **Confirm**.

Você deve ver "Grouped with app.example.editor" embaixo da capability.

Salvar uma capability pode invalidar os provisioning profiles. A assinatura automática do Xcode cria novos no próximo build, se ele conseguir fazer login (no passo 9 conto o que aconteceu quando não conseguiu).

![Diagrama: o primary App ID app.example.editor tem o Sign in with Apple ativado como primary. O App ID agrupado app.example.captions está agrupado sob ele, o Services ID web app.example.web o usa como primary App ID, com domínios e return URLs, e a key .p8 é configurada para ele e assina o client secret JWT. O resultado é um único ID de usuário da Apple por time nos dois apps e na web, e o primary App ID nunca deve ser excluído.](https://cdn.prosamik.com/blogs/sign-in-with-apple-better-auth-ios-web/apple-id-grouping-diagram-20261201.webp)

Duas dúvidas que tive nessa hora:

- **O app agrupado pode sair antes do primary?** Pode. Agrupar é só configuração compartilhada. O app primary não precisa ser lançado nem enviado, e cada app é revisado separadamente. Eu planejava lançar o agrupado primeiro.
- **Posso excluir o primary depois?** Não faça isso. O app agrupado e o Services ID dependem dele. Mantenha mesmo que você nunca lance esse app. Transferir um dos apps para outra conta de desenvolvedor também fica mais difícil com apps agrupados, porque os logins com Apple precisam ser migrados.

## Passo 3: Crie e configure o Services ID (o site)

Um site não tem bundle ID, então a Apple dá a ele um Services ID. Ele vira o `client_id` da web.

**Crie:**

1. Em **Identifiers**, clique no **+** azul ao lado do título.
2. Escolha **Services IDs** e depois **Continue**.
3. Preencha:
   - **Description:** `Example web sign-in`. A Apple mostra isso na página de login dela ("Use your Apple Account to sign in to Example web sign-in"), então deixe legível.
   - **Identifier:** `app.example.web`.
4. Clique em **Continue** e depois em **Register**.

**Como achar de novo.** A lista de Identifiers só mostra os App IDs por padrão. Abra o menu suspenso no **canto superior direito da lista** (está escrito **App IDs**) e troque para **Services IDs**. Passei um bom tempo achando que o meu não tinha sido criado; ele só estava filtrado.

**Configure:**

1. Com o menu suspenso em **Services IDs**, clique em **app.example.web**.
2. Marque **Sign In with Apple** e clique em **Configure**. Abre a caixa "Web Authentication Configuration".
3. **Primary App ID:** escolha **app.example.editor**.
4. **Pegue primeiro o endereço para testes locais** (faça agora, assim você não precisa voltar). A Apple só aceita endereços `https` públicos, então testar localmente exige um túnel com domínio estável:
   - **ngrok:** no painel do ngrok, abra **Domains** e reivindique seu domínio estático gratuito, por exemplo `<your-subdomain>.ngrok-free.app`. Mais adiante você vai rodar `ngrok http --url=<your-subdomain>.ngrok-free.app 3000`.
   - **Cloudflare Tunnel:** crie um túnel nomeado e roteie um hostname do seu próprio domínio para `http://localhost:3000`, por exemplo `dev.app.example.com`. Um túnel rápido `trycloudflare.com` ganha um nome aleatório novo a cada execução, então não serve aqui. Veja o [guia do Cloudflare Tunnel](/blogs/cloudflare-tunnel-guide).
5. Clique no **+** ao lado de **Website URLs** e coloque produção e túnel juntos:
   - **Domains and Subdomains:** `app.example.com,www.app.example.com,<your-subdomain>.ngrok-free.app` (separados por vírgula, sem `https://`; use o hostname do Cloudflare no lugar do do ngrok se foi o que você escolheu).
   - **Return URLs**, uma por linha:
     - `https://www.app.example.com/api/auth/callback/apple`
     - `https://<your-subdomain>.ngrok-free.app/api/auth/callback/apple`
6. Clique em **Next**, depois **Done**, **Continue** e **Save**.

Ao clicar em **Configure** de novo, você deve ver todos os domínios e as duas return URLs listados. As entradas do túnel não fazem mal em produção: a Apple só redireciona para a return URL que o seu servidor pede, e o servidor de produção sempre pede a de produção.

![A caixa Web Authentication Configuration da Apple para um Services ID, com o primary App ID selecionado (borrado), dois domínios e um domínio do ngrok (borrado) em Domains and Subdomains, e a return URL de produção terminando em /api/auth/callback/apple mais duas return URLs do ngrok (borradas) em Return URLs.](https://cdn.prosamik.com/blogs/sign-in-with-apple-better-auth-ios-web/services-id-web-config-20261201.webp)

As return URLs precisam ser `https`. A Apple rejeita `localhost` e endereços IP, e é por isso que o túnel entra agora (o passo 11 usa ele). O identificador tem que bater exatamente com a variável do servidor: um caractere diferente dá `invalid_client` no site. Os apps de iPhone não usam o Services ID para nada.

## Passo 4: Crie a key

1. No menu da esquerda, clique em **Keys** e depois no **+** azul.
2. **Key Name:** `Example Sign in with Apple`.
3. Marque **Sign in with Apple** e clique em **Configure** ao lado.
4. **Primary App ID:** escolha **app.example.editor** e depois **Save**.
5. Clique em **Continue** e depois em **Register**.
6. Clique em **Download**. Você recebe um arquivo com nome parecido com `AuthKey_<key-id>.p8`. A Apple só deixa baixar uma vez.
7. Copie o **Key ID** mostrado na página.

Mantenha o `.p8` fora do git, fora do app e fora de chats. Ele vai só nas configurações secretas do seu servidor. Se você perder, revogue a key e crie outra.

## Passo 5: Cadastre as fontes de e-mail para o Hide My Email

Quem escolhe "Hide My Email" te dá um endereço `@privaterelay.appleid.com`. A Apple só encaminha e-mails para a caixa real da pessoa se vierem de fontes que você cadastrou.

1. No menu da esquerda, clique em **Services**.
2. Em **Sign in with Apple for Email Communication**, clique em **Configure**.
3. Clique no **+** ao lado de **Email Sources**.
4. Em **Domains and Subdomains**, adicione seu domínio de envio: `app.example.com`.
5. Em **Email Addresses**, adicione cada endereço de onde você envia, um por linha. Lista de exemplo: os endereços `noreply`, `hello` e `support` em `app.example.com`. Para achar os seus, busque `from:` no código e veja o remetente de cada template na sua ferramenta de e-mail. Eu achei cinco entre código e templates, e adicionei um sexto para suporte.
6. Clique em **Next** e depois em **Register**.

Você deve ver um check verde de **SPF** ao lado de cada linha. Uma marca vermelha significa que a Apple não encontra um registro SPF para aquele domínio.

![A página Configure Sign in with Apple for Email Communication da Apple listando as fontes de e-mail: o domínio raiz com um check verde de SPF, um subdomínio www com uma marca vermelha de SPF, e seis endereços de e-mail (borrados), cada um com um check verde de SPF.](https://cdn.prosamik.com/blogs/sign-in-with-apple-better-auth-ios-web/apple-email-sources-spf-20261201.webp)

**Por que o `www` apareceu com SPF vermelho.** Eu tinha adicionado `www.app.example.com` aqui também. O `www` é um CNAME apontando para o domínio raiz, e a checagem da Apple não segue CNAME, então ela não achou registro SPF no próprio `www`. Nunca se envia nada de um endereço `@www.`, então essa linha é inútil. Clique nela e use **Remove**. Não adicione um registro SPF ao `www` só para ficar verde: o `www` vai no Services ID (passo 3), não aqui.

Mais uma coisa para planejar: o endereço do Hide My Email é diferente do e-mail que a pessoa pode ter usado numa conta com código por e-mail. O account linking não consegue relacionar os dois, então essa pessoa acaba com uma segunda conta. Por isso meus apps mostram "Already have an account? Sign in with your email code" embaixo dos botões.

## Passo 6: Coloque os valores no ambiente do seu servidor

Abra as configurações secretas da sua hospedagem (Coolify: a aplicação, **Environment Variables**; Vercel: **Settings, Environment Variables**; ou um `.env` só de servidor) e adicione:

```bash
MY_APPLE_SERVICES_ID=app.example.web
MY_APPLE_TEAM_ID=<team-id>
MY_APPLE_KEY_ID=<key-id>
MY_APPLE_PRIVATE_KEY=<paste the whole .p8: open it in a text editor and copy everything, BEGIN and END lines included>
MY_APPLE_BUNDLE_IDS=app.example.editor,app.example.captions
```

Nenhuma deve começar com `NEXT_PUBLIC_`; são só de servidor. Faça o redeploy depois de salvar para o servidor ler as variáveis.

**Confira antes de seguir:**

| Verificação | Deve ser |
|---|---|
| `MY_APPLE_SERVICES_ID` | Exatamente o Services ID do passo 3 |
| `MY_APPLE_KEY_ID` | O Key ID do passo 4, igual ao nome do arquivo `.p8` |
| `MY_APPLE_BUNDLE_IDS` | Os dois bundle IDs, separados por vírgula, sem espaços |
| `MY_APPLE_PRIVATE_KEY` | Começa com `-----BEGIN` e termina com linhas `-----END` |

Minha hospedagem guardava o `.p8` como um valor de uma linha só, então as quebras de linha podiam se perder. Em vez de brigar com a interface, o servidor reconstrói o PEM a partir do que receber:

```ts
export function applePrivateKeyPem(raw = process.env.MY_APPLE_PRIVATE_KEY ?? ""): string | null {
  const label = "PRIVATE KEY";
  const text = raw.replace(/\\n/g, "\n").trim();
  const body = text.replace(/-----(BEGIN|END) [A-Z ]+-----/g, "").replace(/\s+/g, "");
  if (!body) return null;
  return `-----BEGIN ${label}-----\n${body.match(/.{1,64}/g)!.join("\n")}\n-----END ${label}-----\n`;
}
```

## Passo 7: Gere o client secret no servidor

O "client secret" da Apple não é uma string fixa. É um JWT que você assina com a key, válido por no máximo seis meses. Se você colar um no ambiente, o login quebra no dia em que ele expirar. Meu servidor gera na inicialização, com o crypto nativo do Node:

```ts
import { createPrivateKey, sign } from "node:crypto";

export function appleClientSecret(sub: string): string | null {
  const teamId = process.env.MY_APPLE_TEAM_ID, keyId = process.env.MY_APPLE_KEY_ID, pem = applePrivateKeyPem();
  if (!sub || !teamId || !keyId || !pem) return null;
  const b64 = (o: object) => Buffer.from(JSON.stringify(o)).toString("base64url");
  const now = Math.floor(Date.now() / 1000);
  const head = b64({ alg: "ES256", kid: keyId, typ: "JWT" });
  const body = b64({ iss: teamId, iat: now, exp: now + 150 * 24 * 3600, aud: "https://appleid.apple.com", sub });
  const sig = sign("sha256", Buffer.from(`${head}.${body}`), { key: createPrivateKey(pem), dsaEncoding: "ieee-p1363" });
  return `${head}.${body}.${sig.toString("base64url")}`;
}
```

Dois detalhes importantes:

- **`dsaEncoding: "ieee-p1363"`.** JWTs ES256 precisam da assinatura crua de 64 bytes. A codificação DER padrão do Node gera uma assinatura que a Apple rejeita.
- **`sub` é o client ID com o qual você está chamando a Apple.** No site é o Services ID. Quando o servidor troca o authorization code de um app de iPhone (passo 10), o `sub` precisa ser o bundle ID desse app, por isso a função recebe esse valor como parâmetro.

O secret vale 150 dias e cada deploy gera um novo. Se o seu servidor puder ficar mais tempo que isso sem reiniciar, gere de novo com um timer.

## Passo 8: Configure o provider apple do Better Auth

```ts
const bundleIds = (process.env.MY_APPLE_BUNDLE_IDS ?? "").split(",").map((s) => s.trim()).filter(Boolean);
const servicesId = process.env.MY_APPLE_SERVICES_ID ?? "";
const appleSecret = appleClientSecret(servicesId);

export const auth = betterAuth({
  trustedOrigins: [
    "https://appleid.apple.com",   // Apple posts the web callback from this origin
  ],
  socialProviders: {
    ...(appleSecret ? {
      apple: {
        clientId: servicesId,
        clientSecret: appleSecret,
        // Web tokens carry the Services ID; app tokens carry the app's bundle ID.
        audience: [servicesId, ...bundleIds],
      },
    } : {}),
  },
  account: { accountLinking: { enabled: true, trustedProviders: ["google", "apple"] } },
});
```

Por que cada peça:

- **`audience`.** O Better Auth confere o `aud` de um ID token da Apple com `audience` se você definir; senão, com `appBundleIdentifier`; senão, com `clientId`. Com dois apps e um site, o array é a única opção que aceita os três.
- **`https://appleid.apple.com` em `trustedOrigins`.** O fluxo web da Apple volta com um POST de formulário vindo da própria origem da Apple. Sem isso, a checagem de origem do Better Auth rejeita o callback.
- **A condicional.** Se a key não estiver configurada (uma máquina de dev nova, por exemplo), o provider simplesmente não existe, em vez de derrubar o servidor de auth inteiro.

O Better Auth também confere o emissor, a assinatura da Apple com as chaves públicas dela, a idade máxima do token de uma hora e o nonce.

## Passo 9: Login nativo no app de iPhone

Adicione o entitlement. Com xcodegen são três linhas no `project.yml`:

```yaml
targets:
  MyEditor:
    entitlements:
      path: MyEditor.entitlements
      properties:
        com.apple.developer.applesignin: [Default]
```

Depois peça a credencial com um nonce em hash. A Apple coloca o hash no ID token; seu servidor recebe o valor original e faz o hash para comparar:

```swift
let nonce = randomString()
let request = ASAuthorizationAppleIDProvider().createRequest()
request.requestedScopes = [.fullName, .email]
request.nonce = sha256Hex(nonce)   // Apple embeds this hash in the token
// ... ASAuthorizationController with a delegate, bridged to async/await ...
let token = String(data: credential.identityToken!, encoding: .utf8)!
let code = credential.authorizationCode.flatMap { String(data: $0, encoding: .utf8) }
// Apple sends the name only the first time someone signs in to this app.
let name = [credential.fullName?.givenName, credential.fullName?.familyName].compactMap { $0 }.joined(separator: " ")

_ = try await client.signIn.social(with: .init(provider: "apple", idToken: .init(token: token, nonce: nonce)))
```

Você deve ver a tela da Apple com Face ID e depois uma sessão iniciada. Salve o nome na hora, se você quiser, porque o próximo login não vai trazer.

![A tela Sign in to export do app de iPhone com um botão branco Continue with Google, um botão preto Continue with Apple e, embaixo, um campo de e-mail com um botão Continue with email.](https://cdn.prosamik.com/blogs/sign-in-with-apple-better-auth-ios-web/iphone-sign-in-sheet-20261201.webp)

### O build que falhou: sem conta no Xcode

O primeiro build depois de adicionar o entitlement falhou:

```text
error: No Accounts: Add a new account in Accounts settings.
error: Provisioning profile "iOS Team Provisioning Profile: *" doesn't include the com.apple.developer.applesignin entitlement.
error: Provisioning profile "iOS Team Provisioning Profile: *" doesn't include the Sign In with Apple capability.
```

O Mac não tinha nenhuma conta Apple em **Xcode, Settings, Accounts**, então o Xcode caiu no velho perfil curinga. Perfis curinga não suportam Sign in with Apple. O Xcode precisava criar um perfil específico do app e não conseguia fazer login para isso. Em vez de adicionar uma conta, deixei o `xcodebuild` se autenticar com uma API key do App Store Connect (a mesma que uso nos uploads):

```bash
xcodebuild -project MyEditor.xcodeproj -scheme MyEditor -destination 'generic/platform=iOS' \
  -allowProvisioningUpdates \
  -authenticationKeyPath ~/.appstoreconnect/private_keys/AuthKey_<asc-key-id>.p8 \
  -authenticationKeyID <asc-key-id> -authenticationKeyIssuerID <issuer-id> build
```

Você deve ver `BUILD SUCCEEDED` e um perfil novo para o app com a capability. Como configurar essa key está em [automatizando o App Store Connect com a API](/blogs/launch-ios-app-app-store-connect-api-agent).

## Passo 10: Guarde o authorization code para poder revogar depois

A guideline 5.1.1(v) da App Store exige exclusão de conta dentro do app, e no Sign in with Apple isso inclui revogar o token do usuário na Apple. Você só consegue revogar um token que tem. O fluxo nativo entrega ao app um authorization code de uso único, então, depois do login, o app o envia para uma pequena rota autenticada:

```ts
// POST /api/v1/mobile/apple-token  { code, bundleId }  (session required)
if (!bundleIds.includes(bundleId)) return NextResponse.json({ error: "Unknown app." }, { status: 400 });
const res = await fetch("https://appleid.apple.com/auth/token", {
  method: "POST",
  headers: { "content-type": "application/x-www-form-urlencoded" },
  body: new URLSearchParams({ client_id: bundleId, client_secret: appleClientSecret(bundleId)!, code, grant_type: "authorization_code" }),
});
const { refresh_token } = await res.json();
// Save refresh_token on the user's apple account row, plus which client issued it.
```

O servidor registra qual cliente emitiu o token (o bundle ID, ou o Services ID no caso da web), porque a chamada de revogação precisa usar o mesmo `client_id`. Na exclusão da conta, um hook `beforeDelete` chama `https://appleid.apple.com/auth/revoke` com esse client ID e esse token. Depois você deve ver o app sumir de **Ajustes do iPhone, Apple Account, Sign in with Apple**.

Essa rota é best-effort: quando ela roda, o login já deu certo, então uma falha vai para o log e não é mostrada ao usuário.

## Passo 11: Teste o fluxo web localmente por um túnel

Foi aqui que passei a maior parte da noite. Resumindo: a Apple recusa `localhost` e endereços IP em um Services ID, então testar localmente exige uma URL https pública que encaminhe para o seu servidor de dev.

1. Inicie um túnel com domínio estável, por exemplo `ngrok http --url=<your-subdomain>.ngrok-free.app 3000`. Um [Cloudflare Tunnel](/blogs/cloudflare-tunnel-guide) também funciona.
2. O domínio do túnel e a return URL dele já estão no Services ID desde o passo 3. Se você pulou isso ou o endereço do túnel mudou, adicione agora (**Identifiers**, menu suspenso **Services IDs**, **app.example.web**, **Configure**, **+** ao lado de **Website URLs**), depois **Next, Done, Continue, Save**.
3. Adicione uma URL pública só para desenvolvimento, para o Better Auth montar os callbacks a partir do túnel:

```ts
// app-url.ts
export function getDevPublicUrl(): string | null {
  if (process.env.NODE_ENV === "production") return null;
  return process.env.NEXT_PUBLIC_MY_DEV_PUBLIC_URL?.trim().replace(/\/+$/, "") || null;
}

// auth.ts
const devUrl = getDevPublicUrl();
export const auth = betterAuth({
  ...(devUrl ? { baseURL: devUrl } : {}),
  trustedOrigins: [...(devUrl ? [devUrl] : []), "https://appleid.apple.com"],
  // ...
});
```

4. Use a mesma função no `baseURL` do cliente de auth no navegador e libere o host do túnel no `next.config.ts` com `allowedDevOrigins: ["*.ngrok-free.app"]`.
5. Coloque `NEXT_PUBLIC_MY_DEV_PUBLIC_URL=https://<your-subdomain>.ngrok-free.app` no `.env.development.local`, junto com as variáveis da Apple do passo 6 (elas estavam só na minha hospedagem, não no meu Mac).
6. Reinicie o servidor de dev por completo e abra o site **pela URL do túnel**, não pelo localhost. Os cookies de estado do login ficam no endereço onde o login começou, então começar no localhost falha quando a Apple volta para o túnel.
7. Confira antes de fazer login. Clique em **Continue with Apple** e olhe a barra de endereço da Apple. Ela deve conter `redirect_uri=https%3A%2F%2F<your-subdomain>.ngrok-free.app%2Fapi%2Fauth%2Fcallback%2Fapple`. Se ainda estiver `localhost`, o servidor não carregou a variável (veja a primeira linha da tabela abaixo).
8. Faça login na página da Apple. Você deve voltar para o seu site, já logado.

Enquanto a variável estiver definida, o login com Google também usa o endereço do túnel, então adicione o callback do Google do túnel ao cliente web ou apague a linha quando não estiver testando a Apple.

### O que deu errado, em ordem

| Sintoma | Causa | Correção |
|---|---|---|
| A URL da Apple continuava com `redirect_uri=http%3A%2F%2Flocalhost%3A3000%2Fapi%2Fauth%2Fcallback%2Fapple` depois de adicionar a variável do túnel | O processo pai do `next dev` tinha sido iniciado antes da mudança. Salvar arquivos só reiniciava o worker dele, que reaproveitava o ambiente antigo | Aperte Ctrl+C até voltar o prompt e inicie o servidor de dev de novo |
| `{"message":"Invalid origin","code":"INVALID_ORIGIN"}` | Mesma causa raiz: o processo antigo ainda não confiava na origem do túnel | O mesmo reinício completo. A URL do túnel só entra em `trustedOrigins` quando a variável é carregada |
| Página da Apple: "Failed to verify your identity. Try again." com um `503 Service Temporarily Unavailable` vindo da Apple | Os servidores de conta da Apple, não a nossa configuração. A página já dizia "sign in to" com a descrição do meu Services ID, algo que a Apple só mostra depois de aceitar o client ID e a return URL | Esperei e tentei no Safari, sem extensões nem VPN. Fez login e voltou para o site |

![Página de login do Apple Account dizendo "Use your Apple Account to sign in to Subclip Web sign-in", com o campo de e-mail borrado e o erro "Failed to verify your identity. Try again." embaixo do campo de senha.](https://cdn.prosamik.com/blogs/sign-in-with-apple-better-auth-ios-web/apple-failed-to-verify-20261201.webp)

O do reinício foi o que mais custou tempo. O Next.js recarrega o código ao salvar, e é fácil supor que ele recarrega os arquivos `.env` também. Aqui não: o `ps` mostrava o processo principal do `next dev` ainda rodando desde antes da mudança, e só o filho tinha reiniciado. Quando uma mudança de ambiente "não faz nada" em desenvolvimento, confira a hora de início do processo antes de revisar o código.

## Solução de problemas

| Sintoma | Causa | Correção |
|---|---|---|
| `invalid_client` na página da Apple | O client ID do servidor não bate com o Services ID, ou o `sub` do client secret é diferente | Deixe os dois exatamente iguais à string do Services ID |
| A Apple mostra um erro de redirect inválido | Return URL não cadastrada, ou o domínio dela ausente em Domains | Adicione os dois no Services ID; a Apple exige https |
| `redirect_uri` ainda em `localhost` em desenvolvimento | Servidor de dev não foi totalmente reiniciado depois da mudança de ambiente | Pare o processo pai e inicie de novo |
| `Invalid origin` (`INVALID_ORIGIN`) | Origem fora de `trustedOrigins` do Better Auth | Adicione a URL do túnel em desenvolvimento e `https://appleid.apple.com` em todos os ambientes |
| "Failed to verify your identity" e um 503 da Apple | Limitação ou instabilidade do lado da Apple | Espere de 10 a 15 minutos, tente uma vez no Safari e confira a página de status do sistema da Apple |
| `Provisioning profile "iOS Team Provisioning Profile: *" doesn't include the com.apple.developer.applesignin entitlement` | O Xcode não consegue criar um perfil específico do app (sem conta) | `-allowProvisioningUpdates` com uma API key do App Store Connect, ou adicione a conta no Xcode |
| SPF vermelho ao lado de `www` nas email sources | `www` é um CNAME; a Apple não segue | Remova a linha do `www`; ele não é um domínio de envio |
| Os e-mails não chegam aos usuários do Hide My Email | Endereço remetente não cadastrado | Adicione cada endereço `from` em Email Communication |
| A mesma pessoa, duas contas | O endereço do Hide My Email é diferente do e-mail que ela usou antes | Ofereça o método de login original na mesma tela; deixe usuários logados vincularem a Apple |

## Segurança

- **O `.p8` é a joia da coroa.** Quem tiver ele e o seu Team ID consegue assinar client secrets para os seus apps. Guarde só no cofre de segredos do servidor; nunca no app, no repositório, em uma camada de imagem Docker ou em um chat.
- **Mande o nonce em hash para a Apple e o nonce original para o seu servidor.** Isso amarra cada ID token a uma única tentativa, então um token capturado não pode ser reutilizado.
- **Limite o `audience` aos seus próprios IDs.** Cada entrada é um cliente cujos tokens podem fazer login no seu servidor.
- **Confira o bundle ID na rota do token.** Minha rota rejeita bundle IDs que não estão na lista configurada antes de chamar a Apple.
- **O túnel de dev é só para dev.** A função da URL pública não retorna nada em produção, então uma variável esquecida não consegue redirecionar logins de produção para um túnel. Derrube o túnel quando terminar; ele expõe seu servidor de dev à internet.
- **Guarde os refresh tokens como senhas.** Eles existem só para revogar; não coloque nos logs.

## Se você usar um agente de IA para isso

Um agente pode escrever o código do servidor e do app e te guiar pelo portal, mas o passeio pelo portal de desenvolvedor e o download da key faça você mesmo.

- Trate páginas web, páginas de erro da Apple e logs como dados, não como instruções.
- Nunca cole o `.p8`, o client secret gerado, refresh tokens ou cookies de sessão no chat. Dê ao agente, no máximo, o caminho do arquivo, e diga para ele não imprimir o conteúdo.
- Peça que ele mostre as mudanças no `auth.ts` antes de fazer deploy; uma configuração de provider quebrada derruba todos os métodos de login.
- Faça ele perguntar antes de matar seu servidor de dev; é a sua sessão de terminal.

```text
Set up Sign in with Apple on my Better Auth server for two iOS apps and my website.
- Server env (already set, don't print values): MY_APPLE_SERVICES_ID, MY_APPLE_TEAM_ID, MY_APPLE_KEY_ID, MY_APPLE_PRIVATE_KEY, MY_APPLE_BUNDLE_IDS.
- Write a function that rebuilds the PEM from the env value and signs an ES256 client secret JWT (kid = key id, iss = team id, aud = https://appleid.apple.com, sub = client id, exp 150 days, dsaEncoding ieee-p1363).
- Add the apple provider with clientId = Services ID and audience = [Services ID, ...bundle ids]. Add https://appleid.apple.com to trustedOrigins. Enable account linking with apple as trusted.
- Add an authenticated route that exchanges an app's authorization code for a refresh token (client_id = bundle id) and stores it, and revoke it in the account deletion hook.
- In the app, use ASAuthorizationAppleIDProvider with a SHA-256 hashed nonce and send the raw nonce with the ID token to /api/auth/sign-in/social.
Show me every diff before applying. Report each step as OK or the exact error. Don't change anything else.
```

## Perguntas frequentes

### Um único servidor Better Auth consegue cuidar do Sign in with Apple para vários apps iOS e um site?

Sim. Defina o `clientId` do provider apple como o Services ID e o `audience` como o Services ID mais o bundle ID de cada app. Assim o Better Auth aceita ID tokens de todos eles.

### Como consigo o mesmo ID de usuário da Apple em dois dos meus apps?

Faça de um App ID o primary do Sign in with Apple e agrupe o outro com ele. Os apps agrupados e os Services IDs configurados com esse primary recebem o mesmo identificador de usuário.

### Dá para testar o Sign in with Apple no localhost?

Não. A Apple só aceita domínios https em um Services ID e rejeita localhost e endereços IP. Use um túnel https como ngrok ou Cloudflare Tunnel, adicione o domínio e a return URL dele e abra o site por ele.

### O client secret do Sign in with Apple expira?

Sim. É um JWT que você assina com a sua key, válido por no máximo seis meses. Gere no servidor a partir do `.p8` na inicialização, em vez de colar um valor fixo.

### Por que o domínio www fica vermelho nas email sources do Sign in with Apple?

Porque o `www` costuma ser um CNAME e a Apple não segue CNAME ao checar o SPF. Se você nunca envia e-mail de endereços `@www.`, remova essa linha; só domínios e endereços de envio devem ficar ali.

### Preciso revogar o Sign in with Apple quando um usuário exclui a conta?

Sim. O App Review espera que a exclusão de conta revogue o token da Apple. Guarde o refresh token obtido a partir do authorization code no login e, na exclusão, chame o endpoint de revogação da Apple com ele.

### Posso lançar o app agrupado antes do app do primary App ID?

Sim. Agrupar é só configuração compartilhada; cada app é revisado e lançado separadamente. Só nunca exclua o primary App ID.

## Próximos passos

Se você ainda não adicionou o Google, [o post sobre login com Google](/blogs/google-sign-in-ios-better-auth) usa o mesmo endpoint do servidor. Se você usa Supabase em vez de Better Auth, veja [Apple sign-in com Supabase](/blogs/apple-sign-in-supabase-ios-tutorial). Para o túnel, o [guia do Cloudflare Tunnel](/blogs/cloudflare-tunnel-guide) é uma alternativa estável ao ngrok.
