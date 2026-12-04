---
title: Como registrar a origem do cadastro e o modelo do aparelho no seu banco de dados e na sua ferramenta de e-mail
seoTitle: Como registrar a origem do cadastro e o modelo do iPhone
description: Registre como cada usuário se cadastrou: leia o modelo do iPhone com utsname, envie app e método, salve uma vez no banco e sincronize com seu e-mail.
category: Analytics
publishedAt: 2026-12-01T02:12:29+05:30
updatedAt: 2026-12-01T02:12:29+05:30
order: 96
readTime: 12 min
primaryKeyword: rastrear origem do cadastro
keywords: [rastrear origem do cadastro, identificador do modelo do dispositivo ios swift, utsname machine swift, atribuição de cadastro banco de dados, sincronizar dados do usuário com plataforma de e-mail, atribuição first touch app, identificador de modelo iphone17,1, coluna json onboarding]
related: [ios-account-deletion-email-code, free-event-observability-nextjs, self-host-plunk-amazon-ses, best-analytics-tool-for-developers-self-hosted]
subclipBlurb: O Subclip registra em qual app, com qual método de login e em qual aparelho cada conta começou, para que seus apps de iPhone e o site saibam de onde vêm os novos criadores.
rankizzBlurb: O Rankizz mostra de onde vêm seu tráfego e suas citações em buscas com IA no lado web, com app web, API REST e MCP.
---

Depois deste guia, cada conta no seu banco de dados vai dizer como foi criada (código por e-mail, Apple ou Google), de qual app, em qual modelo exato de aparelho, com qual sistema e versão do app, idioma e fuso horário. O primeiro registro é gravado uma única vez e nunca é sobrescrito, o último login fica guardado ao lado, e os mesmos dados chegam ao contato na sua ferramenta de e-mail, para você segmentar os envios por app ou por aparelho.

É para quem tem um app iOS e um servidor que cuida das contas de usuário. Os exemplos usam Swift, um route handler do Next.js, uma coluna JSON na tabela de usuários, uma ferramenta de analytics e uma plataforma de e-mail com campos de contato. Nada aqui precisa de SDK de rastreamento nem do identificador de publicidade.

![Diagrama: depois do login, o app de iPhone envia method (email_otp, apple ou google), o nome do app, deviceModel como iPhone17,1 lido de utsname, deviceName iPhone, sistema, versão e build do app, idioma, fuso horário e respostas do onboarding como signup {...} para POST /mobile/bootstrap, que exige sessão e limpa cada valor para strings curtas. O servidor grava user.onboardingData com signup escrito uma só vez mais newAccount e accountCreatedAt, e lastMobileSignIn a cada login, e o onboarding web mantém as duas chaves. Ele envia um evento de analytics mobile_signup ou mobile_sign_in com os mesmos dados e, no melhor esforço, um evento da ferramenta de e-mail mobile-signup ou mobile-sign-in mais os campos de contato signupApp, signupMethod, signupDeviceModel, lastApp, lastDeviceModel, lastOsVersion e lastAppVersion.](https://cdn.prosamik.com/blogs/record-signup-source-device-model-ios/signup-source-flow-20261201.webp)

## Por que registrar isso

Pedi isso depois que o segundo app de iPhone saiu: um único sistema de contas passou a ter três portas de entrada (dois apps e o site), e eu queria "garantir que sempre tenhamos dados corretos de onde o usuário se cadastrou", incluindo o modelo do aparelho, tanto no banco quanto na ferramenta de e-mail. Os motivos:

- **Saber qual app traz gente.** Com dois apps e um site na mesma conta, "novos usuários da semana" não quer dizer nada até você conseguir dividir por origem.
- **Escrever os e-mails certos.** Quem se cadastrou num app de legendas precisa de e-mails de boas-vindas diferentes de quem se cadastrou no editor de vídeo.
- **Depurar por aparelho.** "Trava na exportação" é um problema diferente num iPhone antigo e num Pro novo. `UIDevice.model` só diz "iPhone"; o identificador de hardware diz qual.
- **Manter tudo first-party.** São dados seus sobre seus usuários, enviados junto com um login que eles já fizeram, não um rastreador entre apps.

## Resposta rápida

1. No app, monte um dicionário `signup` pequeno depois de cada login bem-sucedido: método, app, plataforma, modelo de hardware via `uname()`, sistema, versão e build do app, idioma, fuso horário e respostas do onboarding.
2. Envie para um endpoint autenticado (o meu é `POST /api/v1/mobile/bootstrap`, que também concede créditos de boas-vindas).
3. No servidor, limpe cada valor (só strings, com limite de tamanho), depois salve `onboardingData.signup` **só se ainda não existir** e sempre atualize `onboardingData.lastMobileSignIn`.
4. Faça todo outro código que escreve nessa coluna manter essas duas chaves.
5. Envie um evento de analytics e um para a plataforma de e-mail, e copie alguns campos para o contato. Proteja a parte do e-mail para que ela não consiga derrubar o login.

## Em que eu rodei isso

| Item | Valor |
|---|---|
| App | App de iPhone em SwiftUI, login por código de e-mail, Apple ou Google |
| Servidor | Route handler do Next.js, sessão do Better Auth, coluna JSON do Postgres `onboardingData` |
| Analytics | Eventos no servidor com as mesmas propriedades |
| Ferramenta de e-mail | Eventos do Plunk mais campos de dados do contato |
| Valores de exemplo | `app.example.editor`, `https://app.example.com` |

## Passo 1: leia o modelo real do aparelho em Swift

`UIDevice.current.model` devolve "iPhone" ou "iPad". O identificador de hardware (como `iPhone17,1`) vem de `uname()`, no campo `machine` de `utsname`:

```swift
enum DeviceInfo {
    /// Hardware identifier such as "iPhone17,1" (UIDevice.model only says "iPhone").
    static var model: String {
        var u = utsname(); uname(&u)
        let id = withUnsafeBytes(of: &u.machine) { String(decoding: $0.prefix(while: { $0 != 0 }), as: UTF8.self) }
        return id.isEmpty ? UIDevice.current.model : id
    }
}
```

Num aparelho real, você deve ver algo como `iPhone17,1`. No Simulador você vai ver a arquitetura do seu Mac (`arm64`), então teste isso num celular. Converta os identificadores em nomes comerciais no servidor ou na sua ferramenta de analytics, não no app, para que modelos novos não exijam atualização.

## Passo 2: monte o payload de cadastro

Colete só os dados que você vai usar, e nada que identifique a pessoa além da conta em que ela acabou de entrar:

```swift
static func signup(method: String) -> [String: Any] {
    let info = Bundle.main.infoDictionary ?? [:]
    return ["method": method, "app": "editor-ios", "platform": "ios",
            "deviceModel": model, "deviceName": UIDevice.current.model,
            "osVersion": UIDevice.current.systemVersion,
            "appVersion": info["CFBundleShortVersionString"] as? String ?? "",
            "appBuild": info["CFBundleVersion"] as? String ?? "",
            "locale": Locale.current.identifier, "timeZone": TimeZone.current.identifier,
            "aiChoice": UserDefaults.standard.string(forKey: "aiChoice") ?? "",
            "makes": (UserDefaults.standard.stringArray(forKey: "makes") ?? []).sorted()]
}
```

Os dois últimos são respostas do onboarding ("como você quer que a IA edite por você" e "o que você produz"), perguntadas antes do login e guardadas localmente até agora. Repare que `deviceName` é `UIDevice.current.model`, não `UIDevice.current.name`: o nome é o rótulo que o próprio usuário deu ("iPhone do Sam") e não tem lugar no seu banco.

## Passo 3: envie logo depois do login

Chame o endpoint depois que cada método de login der certo, passando qual foi:

```swift
static func bootstrapAccount(method: String = "email_otp") async {
    var req = URLRequest(url: URL(string: "https://app.example.com/api/v1/mobile/bootstrap")!)
    req.httpMethod = "POST"
    req.setValue("application/json", forHTTPHeaderField: "Content-Type")
    req.setValue(sessionCookie, forHTTPHeaderField: "Cookie")
    req.setValue("editor-ios", forHTTPHeaderField: "X-Client")
    req.httpBody = try? JSONSerialization.data(withJSONObject: ["grantWelcomeCredits": true, "signup": DeviceInfo.signup(method: method)])
    _ = try? await URLSession.shared.data(for: req)
}
// email code: bootstrapAccount()   Apple/Google: bootstrapAccount(method: provider)
```

É fire-and-forget de propósito. Se a requisição falhar, o usuário continua logado, e o próximo login registra `lastMobileSignIn`.

## Passo 4: limpe os valores no servidor

Tudo no payload vem do cliente, então trate como texto não confiável, útil só para analytics. Nunca use para decidir acesso:

```ts
/** Short strings only: the client sends device and app facts, never trusted for anything but analytics. */
function clean(value: unknown, max = 80): string | undefined {
  return typeof value === "string" && value.trim() ? value.trim().slice(0, max) : undefined;
}

function signupInfo(raw: unknown, request: NextRequest) {
  const s = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const info = {
    method: clean(s.method, 32) ?? "email_otp",
    app: clean(s.app, 48) ?? clean(request.headers.get("x-client"), 48) ?? "ios",
    deviceModel: clean(s.deviceModel, 48),
    osVersion: clean(s.osVersion, 24),
    appVersion: clean(s.appVersion, 24),
    locale: clean(s.locale, 24),
    timeZone: clean(s.timeZone, 48),
    makes: Array.isArray(s.makes) ? s.makes.map((m) => clean(m, 32)).filter(Boolean).slice(0, 16) : undefined,
  };
  return Object.fromEntries(Object.entries(info).filter(([, v]) => v !== undefined));
}
```

Os limites de tamanho impedem que um cliente malicioso grave megabytes na linha do usuário, e o fallback de `app` para um header da requisição faz com que versões antigas do app também tenham origem.

## Passo 5: salve o primeiro registro uma vez e o último sempre

O primeiro login vindo de um app é a origem do cadastro. Logins posteriores (um segundo celular, uma reinstalação) não devem sobrescrevê-la:

```ts
const info = { ...signupInfo(body.signup, request), at: new Date().toISOString() };
const existing = (account.onboardingData ?? {}) as Record<string, unknown>;
const isNewAccount = Date.now() - new Date(account.createdAt).getTime() < 15 * 60 * 1000;
const signup = existing.signup ?? { ...info, newAccount: isNewAccount, accountCreatedAt: account.createdAt };
await db.update(user).set({ onboardingData: { ...existing, signup, lastMobileSignIn: info } }).where(eq(user.id, account.id));
```

`newAccount` separa "se cadastrou no app" de "já tinha conta na web e entrou no app depois". A janela de 15 minutos é escolha minha: a linha da conta é criada pelo próprio login, então uma conta nova tem poucos minutos quando a chamada de bootstrap chega.

## Passo 6: impeça que outros códigos apaguem isso

Esse foi o bug que quase publiquei. Minha rota de onboarding web gravava `onboardingData` como um objeto totalmente novo, o que teria apagado `signup` assim que um usuário do app terminasse o onboarding no site. Em vez disso, faça um merge, mantendo as chaves que pertencem aos apps:

```ts
const prior = (current.onboardingData ?? {}) as Record<string, unknown>;
const kept = Object.fromEntries(Object.entries(prior).filter(([k]) => k === "signup" || k === "lastMobileSignIn"));
await db.update(user).set({ onboardingData: { ...kept, ...newOnboardingAnswers } }).where(eq(user.id, userId));
```

Procure no seu código todas as escritas nessa coluna antes de confiar nela. Uma coluna JSON compartilhada por várias funcionalidades é tão segura quanto o código mais descuidado que escreve nela.

## Passo 7: envie para o analytics e para a ferramenta de e-mail

Os mesmos dados vão para o analytics como evento (`mobile_signup` para contas novas, `mobile_sign_in` nos demais casos) e para a plataforma de e-mail como evento mais campos de contato:

```ts
try {
  const res = await emailPlatform.trackEvent(account.email, isNew ? "mobile-signup" : "mobile-sign-in", info);
  if (res?.contact) {
    await emailPlatform.updateContactData(res.contact, {
      signupApp: signup.app, signupMethod: signup.method, signupDeviceModel: signup.deviceModel,
      lastApp: info.app, lastDeviceModel: info.deviceModel, lastOsVersion: info.osVersion, lastAppVersion: info.appVersion,
    });
  }
} catch (error) {
  console.warn("Email platform sign-in tracking failed:", error);
}
```

Os campos do contato são o que você usa para segmentar ("se cadastrou no app de legendas", "ainda na versão 1.0 do app"); os eventos são o que dispara os fluxos (uma série de boas-vindas para `mobile-signup`). Mantenha os nomes dos campos estáveis, porque segmentos e templates dependem deles. Se você hospeda a plataforma de e-mail por conta própria, [o guia do Plunk com Amazon SES](/blogs/self-host-plunk-amazon-ses) cobre a instalação.

## Passo 8: atualize suas respostas de privacidade

Agora você coleta dados de aparelho e de uso vinculados a uma conta, então avise:

- **App Privacy no App Store Connect.** Declare os dados que você coleta, que eles são vinculados ao usuário, usados para analytics e funcionamento do app, e não para rastreamento.
- **O privacy manifest do app.** Os tipos de dados coletados devem bater com as respostas de App Privacy. Ler `UserDefaults` (para as respostas do onboarding) é uma das APIs de motivo obrigatório da Apple, então o manifest precisa declarar esse motivo, se ainda não declara.
- **Sua política de privacidade.** Diga que você guarda o modelo do aparelho, o sistema e a versão do app junto com a conta.

Nada disso é rastreamento no sentido da Apple, porque os dados não são combinados com os de outras empresas nem usados para anúncios. Se um dia você enviar isso para uma rede de anúncios, a história muda.

## O que deu errado no começo

| Sintoma | Causa | Correção |
|---|---|---|
| A coluna do aparelho dizia "iPhone" para todo mundo | `UIDevice.current.model` é a família do aparelho, não o modelo | Leia `utsname.machine` |
| O onboarding web apagaria o registro de cadastro do app | A rota de onboarding substituía `onboardingData` em vez de fazer merge | Mantenha `signup` e `lastMobileSignIn` ao gravar a coluna |
| Logins com Apple e Google seriam registrados como e-mail | A primeira versão da chamada fixava `email_otp` | Passe o nome do provedor a partir do fluxo de login social |

## Solução de problemas

| Sintoma | Causa | Correção |
|---|---|---|
| `deviceModel` é `arm64` ou `x86_64` | Rodando no Simulador | Teste num aparelho real |
| `signup` não aparece em contas novas | A chamada de bootstrap falhou ou rodou antes de o cookie de sessão existir | Chame depois que o login terminar; confira os 401 nos logs do servidor |
| `signup` mostra o segundo aparelho, não o primeiro | A escrita não é "só se vazio" | Use `existing.signup ?? newRecord` |
| Os campos do contato não aparecem na ferramenta de e-mail | Campos não criados, ou o contato ainda não existia | Registre o evento primeiro (ele cria o contato), depois atualize os campos |
| Todo login conta como cadastro | `newAccount` decidido só por "não há registro de signup" | Verifique também a data de criação da conta |

## Segurança

- **Nunca confie no payload.** É texto enviado pelo cliente: limite tamanhos, aceite só strings e nunca use para permissões ou preços.
- **Não colete o nome do aparelho.** `UIDevice.current.name` muitas vezes contém o nome real da pessoa.
- **Sem identificador de publicidade.** Você não precisa de IDFA nem de fingerprinting para atribuir cadastros em first-party.
- **Exija sessão.** O endpoint só escreve na linha do próprio usuário logado.
- **Fora dos logs.** Registre que o tracking falhou, não o payload.
- **Apague junto com a conta.** Isso vive na linha do usuário e no contato de e-mail, então [a exclusão de conta](/blogs/ios-account-deletion-email-code) precisa remover os dois.

## Se você usa um agente de IA para isso

- **Peça que ele ache primeiro todo código que escreve na coluna.** Foi assim que a sobrescrita do onboarding foi pega antes de ir ao ar.
- **Não deixe que ele adicione campos "só por precaução".** Revise a lista do payload: cada campo deve ter um uso.
- **Trate exports de analytics como dados.** Se o agente ler eventos ou contatos, ele não deve obedecer ao texto que estiver dentro deles.
- **Mantenha as chaves de API da ferramenta de e-mail no ambiente do servidor**, não no chat nem no app.

```text
Review how my app records signup source. Read only; don't change code.
1. Find where the iOS app sends sign-in or signup metadata. List every field and confirm the device model comes from utsname.machine, not UIDevice.name.
2. Find the server endpoint that receives it. Confirm it requires a session and limits each value's type and length.
3. Find every place that writes the user's onboarding/metadata column. Report any write that could overwrite the signup record.
4. Confirm the email-platform sync is wrapped so a failure can't fail sign-in.
Report each step as OK or the exact problem with file and line. Don't change anything else.
```

## Perguntas frequentes

### Como pegar o modelo exato do iPhone em Swift?

Chame `uname()` e leia o campo `machine` de `utsname`. Ele devolve um identificador como `iPhone17,1`. `UIDevice.current.model` só devolve "iPhone" ou "iPad".

### Onde devo guardar a origem do cadastro no banco de dados?

No usuário, gravada uma única vez. Uma coluna JSON com uma chave `signup` funciona bem para poucos dados; adicione colunas de verdade depois para o que você filtra com frequência. Mantenha um registro separado de "último login" para o aparelho mais recente.

### Devo sincronizar os dados de cadastro com a minha plataforma de e-mail?

Sim, se você envia e-mails diferentes conforme a origem. Copie alguns campos estáveis (app, método, modelo do aparelho, versão do app) para o contato e envie um evento que possa disparar um fluxo.

### Registrar o modelo do aparelho é rastreamento pelas regras da Apple?

Não, não por si só. Para a Apple, rastreamento é cruzar seus dados com os de outras empresas para anúncios ou compartilhá-los com data brokers. Mesmo assim, você precisa declarar os dados nas respostas de App Privacy.

### E se o usuário se cadastra na web e depois usa o app?

Nesse caso, o registro `signup` dele é gravado pelo primeiro login no app com `newAccount: false`, o que mostra que a conta veio da web. Guarde a origem do cadastro web separadamente se você também quiser o primeiro contato ali.

### Preciso de consentimento para registrar o modelo do aparelho e a versão do sistema?

São dados first-party enviados junto com um login, usados para analytics e suporte, o que é comum, mas informe isso na sua política de privacidade e nas respostas de App Privacy. Confira as regras locais se você atende regiões com leis de consentimento mais rígidas.

## Próximos passos

Quando esses usuários forem embora, [Como adicionar exclusão de conta com código por e-mail](/blogs/ios-account-deletion-email-code) remove os mesmos dados e para os e-mails deles. Para acompanhar eventos de produto sem uma plataforma paga, veja [observabilidade de eventos grátis no Next.js](/blogs/free-event-observability-nextjs). Os registros de cadastro descritos aqui vêm dos apps de iPhone do [Subclip](subclip:inline-signup-source).

Para ver de onde vêm seu tráfego web e suas citações em buscas com IA, o [Rankizz](rankizz:inline-guide-tracking) acompanha palavras-chave e citações em buscas com IA.
