---
title: Como passar na revisão da App Store com um app de IA (consentimento, exclusão de conta, Sign in with Apple e China)
seoTitle: Como passar na revisão da App Store com um app de IA
description: Checklist antes de enviar seu app de IA ao iOS: consentimento (5.1.2(i)), exclusão de conta com revogação da Apple, regra 4.8, ICP na China e notas de revisão.
category: Apple App Store
publishedAt: 2026-12-01T02:10:14+05:30
updatedAt: 2026-12-01T05:50:55+05:30
order: 102
readTime: 15 min
primaryKeyword: diretrizes de revisão app store app de ia
keywords: [diretrizes de revisão app store app de ia, consentimento ia app store 5.1.2, consentimento ia de terceiros ios, exclusão de conta ios obrigatória, sign in with apple obrigatório com google 4.8, app store china icp, declaração aigc app store china, conta demo notas de revisão app, privacy manifest app de ia]
related: [sign-in-with-apple-better-auth-ios-web, byok-openrouter-ai-agent-ios-app, email-otp-sign-in-ios-app-better-auth, publish-ios-app-app-store-step-by-step]
subclipBlurb: O AI Video Editor do Subclip pergunta antes de enviar qualquer frame ou prompt para um provedor de IA e deixa você exportar no celular sem conta.
rankizzBlurb: O Rankizz acompanha se seus guias de App Store e de apps de IA aparecem no Google e são citados pela busca com IA, com web app, API REST e MCP.
---

Um app de IA passa pela mesma App Review que qualquer outro, mais algumas regras que pegam principalmente apps de IA: consentimento explícito antes de enviar dados pessoais para uma IA de terceiros, exclusão de conta dentro do app, um login privado equivalente ao lado do Google e um jeito real de o revisor entrar. Este post é o checklist que montei para o meu app de iPhone AI Video Editor, com a diretriz, o que a Apple verifica e o que eu construí em cada caso.

## Resposta rápida

1. **5.1.2(i):** antes da primeira requisição à IA, mostre uma tela dizendo para onde vão os dados (o provedor e as empresas de IA dele) e o que vai (prompt, frames com pessoas, dados do projeto). Guarde a escolha por provedor e deixe a pessoa revogar.
2. **5.1.1(v):** se dá para criar uma conta, tem que dar para excluí-la dentro do app. Se você oferece Sign in with Apple, revogue o token da Apple na exclusão.
3. **4.8:** adicionar Google (ou qualquer login de terceiros) obriga você a oferecer também um login privado equivalente. Na prática, é o Sign in with Apple.
4. **5.1.1:** não obrigue a entrar em recursos que não precisam de conta. Minha exportação roda no celular, então funciona sem login.
5. **2.1:** dê ao revisor credenciais que funcionem. Login só por código precisa de um código que o revisor consiga usar.
6. **China continental:** deixe de fora, a menos que você tenha registro ICP e os registros de IA da China. O App Store Connect agora pede uma declaração AIGC e uma avaliação de segurança.
7. **Privacidade:** envie um privacy manifest que bata com o que você coleta e responda o App Privacy no App Store Connect do mesmo jeito.

![Diagrama: oito caixas com cores de status. Feito: tela de consentimento de dados de IA 5.1.2(i), China continental excluída, básico da página do app (classificação etária 13+, direitos de conteúdo, subtítulo, URL de privacidade). Construído, mas ainda não no ar: exclusão de conta 5.1.1(v) com código por e-mail e revogação da Apple, Sign in with Apple ao lado do Google 4.8, o código de login para a App Review, o privacy manifest com as respostas de App Privacy ainda por fazer. A fazer: URL de suporte, screenshots e o envio do primeiro build.](https://cdn.prosamik.com/blogs/app-store-review-ai-app-checklist/app-review-checklist-20261201.webp)

## Por que apps de IA precisam de um checklist próprio

Antes de construir qualquer outra coisa para o lançamento, pedi ao agente que lesse as App Review Guidelines da Apple (a versão que ele leu era de 16 de outubro de 2026) e comparasse com o app. Os achados vieram ordenados por risco, e o primeiro não era o que eu teria chutado: consentimento para IA de terceiros, não pagamentos nem etiquetas de privacidade.

- **Os dados são pessoais por padrão.** Um editor de vídeo manda frames para um modelo, e frames têm rostos.
- **Há vários provedores.** Meu app pode usar a IA hospedada dele, a chave do OpenRouter do usuário, ou Claude ou ChatGPT no computador dele. Cada um é um destino diferente.
- **As decisões de login se encadeiam.** Adicionar o Google puxou o Sign in with Apple, que puxou a revogação do token na exclusão da conta.

## Onde eu rodei isso

| Item | Valor |
|---|---|
| App | AI Video Editor, SwiftUI, iPhone e iPad, versão 1.0 em "Prepare for Submission" |
| Servidor | Next.js com Better Auth no Coolify (compartilhado com o site) |
| Rotas de IA | Subclip AI hospedada, a chave do próprio usuário via OpenRouter, um servidor MCP no dispositivo para Claude ou ChatGPT em um computador |
| Configuração do App Store Connect | Quase tudo pela API, com um script Node pequeno; o registro do app em si, no navegador |
| Diretrizes lidas | App Review Guidelines, versão de 16 de outubro de 2026 |

## Passo 1: pergunte antes de enviar dados para uma IA de terceiros (5.1.2(i))

A diretriz 5.1.2(i) diz que você deve "clearly disclose where personal data will be shared with third parties, including with third-party AI, and obtain explicit permission before doing so." O agente classificou isso como o maior risco para o meu app, então foi a primeira coisa que construí.

Minha tela de consentimento aparece na primeira vez que alguém envia um prompt a um provedor. Ela diz para onde vão os dados e lista exatamente quais:

- o que você pede (seu prompt ou comando de voz)
- frames do seu vídeo, incluindo as pessoas que aparecem neles
- o texto, os tempos e as configurações de camadas do seu projeto

```swift
Text("Send this to \(provider.title)?")
Text("To edit your video, AI Video Editor shares this with \(destination):")
// three items: prompt, frames with people in them, project data
PrimaryButton(title: "Allow and continue") {
    settings.aiConsent.insert(provider.rawValue)   // stored per provider, revocable in Settings
    if let p = app.pendingPrompt { app.askAI(p) }   // the prompt that triggered the sheet runs now
}
Button("Don't allow") { app.pendingPrompt = nil; dismiss() }
```

Detalhes que importam:

- **Por provedor, não uma vez para o app todo.** Permitir a IA hospedada não permite a chave do OpenRouter do usuário. Cada destino é uma permissão separada.
- **Diga o destino real.** Para provedores com chave própria, a tela diz que os dados vão para a conta do próprio usuário nesse provedor e para a empresa do modelo que ele escolher lá (por exemplo Anthropic, OpenAI ou Google), sob os termos dela.
- **"Não permitir" é uma opção de verdade.** O prompt é descartado e nada é enviado.
- **Dá para revogar nos Ajustes.** Remover o consentimento faz a tela aparecer de novo na próxima vez.

Também coloquei no onboarding um interruptor "Compartilhar dados de uso" para analytics, separado do consentimento de IA. Como as rotas de IA funcionam está no [post sobre BYOK com OpenRouter](/blogs/byok-openrouter-ai-agent-ios-app).

Status: construído e rodando no meu celular de teste. Ainda não passou pela revisão.

## Passo 2: deixe a pessoa excluir a conta dentro do app (5.1.1(v))

A 5.1.1(v) é curta: se o seu app permite criar conta, ele também tem que oferecer a exclusão da conta dentro do app. Um link para um formulário no site não basta.

Meu fluxo de exclusão fica em **Ajustes, Excluir conta**. Pedi um código em vez de um toque só, para ninguém apagar a conta por engano ou com o celular desbloqueado:

1. A tela explica o que será apagado e tem o botão **Email me a code**.
2. O servidor envia por e-mail um código de 6 dígitos, válido por 10 minutos, com 5 tentativas erradas permitidas.
3. Digitar o código exclui a conta. Em seguida o servidor manda o e-mail de sempre de "conta excluída" e tira a pessoa da lista de e-mails.

A parte da Apple: se você oferece Sign in with Apple, a exclusão também deve revogar o token da Apple do usuário. Você só consegue revogar um token que guardou, então o app envia ao servidor o código de autorização de uso único da Apple logo depois do login, o servidor troca esse código por um refresh token e o hook de exclusão chama o endpoint de revogação da Apple. O código completo está no [post do Sign in with Apple, Passo 9](/blogs/sign-in-with-apple-better-auth-ios-web).

Status: construído no app e no servidor. A parte do servidor ainda não tinha sido publicada, e não consegui testar a tela de exclusão de ponta a ponta porque o celular de teste não estava logado.

## Passo 3: adicione Sign in with Apple quando adicionar o Google (4.8)

A diretriz 4.8 diz que um app que usa login social ou de terceiros também precisa oferecer um login equivalente que limite os dados a nome e e-mail, deixe a pessoa manter o e-mail privado e não colete interações para publicidade sem consentimento. O Sign in with Apple cumpre os três, por isso é a resposta de sempre.

Meu app começou só com códigos por e-mail, o que não aciona a 4.8 (seu próprio sistema de contas é uma exceção). No momento em que pedi o Google, a resposta foi "Google e Apple juntos, ou nenhum". Agora o app mostra Google, depois Apple, depois o código por e-mail. A configuração dos dois está em [login com Google no iOS](/blogs/google-sign-in-ios-better-auth) e [Sign in with Apple](/blogs/sign-in-with-apple-better-auth-ios-web).

Mais um caso para planejar: pedi acesso ao Sign in with ChatGPT da OpenAI. Esse também é um login de terceiros, então precisaria da Apple ao lado. O plano está em [Como planejar o Sign in with ChatGPT](/blogs/sign-in-with-chatgpt-plan-usage-app).

Status: construído nos dois apps de iPhone e no site. O fluxo do site foi testado em desenvolvimento; os fluxos do iPhone ainda não tinham sido testados contra o servidor publicado.

## Passo 4: não obrigue a fazer login para o que não precisa (5.1.1)

A 5.1.1 diz que, se o seu app não tem recursos importantes baseados em conta, as pessoas devem poder usá-lo sem login, e que você não pode exigir dados pessoais a não ser que sejam relevantes para a função principal.

O agente apontou um risco aqui: meus mockups travavam a exportação atrás do login. A exportação roda no celular e não toca em nenhum servidor, então não havia motivo ligado a conta para essa trava. Agora ela está aberta para todo mundo:

```swift
/// Export renders on this iPhone, so it never needs an account.
var canExport: Bool { true }
```

Só peço login onde a conta é o recurso: créditos de IA, passes e exportação na nuvem. As notas de revisão dizem isso logo na primeira linha: "The editor, captions and templates work without an account."

## Passo 5: dê ao revisor um jeito de entrar (2.1)

A diretriz 2.1 pede que você inclua os dados de uma conta demo se o app tem login e que mantenha o backend no ar durante a revisão. Com login por código de e-mail, não há senha para entregar.

O que acabei adotando, depois de rejeitar uma vez um código fixo: um código de 6 dígitos definido pelo admin para um único e-mail de revisão, guardado no servidor e ainda enviado por e-mail, com o limite normal de três tentativas erradas e nada de valor na conta. A história completa e o código estão em [Como adicionar login por código de e-mail com Better Auth](/blogs/email-otp-sign-in-ios-app-better-auth).

Minhas notas de revisão seguem este formato:

```text
The editor, captions and templates work without an account. Sign-in is only needed for AI features and buying passes.

Sign in has no password. It uses a 6-digit email code:
1. Open Settings and tap Sign in (any AI feature also asks you to sign in).
2. Enter <review-email> and tap Continue with email.
3. Enter the code from the Sign-in information above.

Passes are one-time purchases that add AI credits for that period. They are not subscriptions.
Account deletion: Settings > Delete account emails a 6-digit code to confirm.
```

Duas observações práticas de configurar isso pela API: a chamada de App Review details quer o nome e o e-mail de contato na mesma requisição, e as notas precisam bater com os rótulos reais dos botões do app. Meu primeiro rascunho dizia "Send code"; o botão diz "Continue with email".

Status: notas salvas no App Store Connect. O código de revisão está construído, mas espera a publicação do servidor, e os campos de "Sign-in required" serão preenchidos depois disso.

## Passo 6: deixe a China de fora, a menos que você consiga fazer os registros lá

A Apple não lista um app novo na China continental sem um número de registro ICP, que só se consegue por uma entidade chinesa, com domínio registrado na China e servidores lá. Para apps de IA tem mais: o App Store Connect me mostrou dois avisos novos sobre uma declaração de serviços AIGC e uma avaliação de segurança para distribuição na China continental.

![Avisos do App Store Connect dizendo que uma declaração de serviços AIGC e uma avaliação de segurança são necessárias para distribuição na China continental, com prazo de 31 de janeiro de 2027 para apps existentes e pedido de envio imediato para apps novos.](https://cdn.prosamik.com/blogs/app-store-review-ai-app-checklist/china-aigc-security-banners-20261201.webp)

Excluí a China continental da disponibilidade do app e de todas as compras dentro do app, o que deixa 174 territórios. Deixando de fora, nenhum desses registros se aplica. Só volto a isso se houver um motivo real para vender lá.

Status: feito no App Store Connect.

## Passo 7: responda com honestidade as perguntas da página do app

Quase ninguém dá atenção a elas, mas cada uma é um campo que o revisor lê:

| Pergunta | Minha resposta | Por quê |
|---|---|---|
| Classificação etária | 13+ (aparece como 12+ no campo antigo) | Edições com IA geram conteúdo que o usuário não controla totalmente |
| Direitos de conteúdo | Sim, usa conteúdo de terceiros e eu tenho os direitos | O app carrega templates e fontes e devolve resultados de IA |
| Categoria | Photo & Video | É um editor de vídeo |
| URL da política de privacidade | A página de privacidade do site | A única página legal que funcionava |
| URL de suporte | Ainda por fazer | `/support` e `/terms` retornavam 404 |
| URL de Labels and Markings | Deixei vazia | Opcional, pensada para produtos que precisam de marcações físicas |

![Caixa de diálogo Content Rights do App Store Connect com "Yes, it contains, shows, or accesses third-party content, and I have the necessary rights" selecionado, acima dos cartões de classificação etária mostrando 13+ para 172 países ou regiões.](https://cdn.prosamik.com/blogs/app-store-review-ai-app-checklist/content-rights-dialog-20261201.webp)

## Passo 8: faça o privacy manifest bater com as respostas do App Privacy

O app inclui um `PrivacyInfo.xcprivacy` que declara que não há tracking e lista o que é coletado e para quê: endereço de e-mail e ID de usuário (funcionalidade do app, analytics), interação com o produto (analytics), histórico de compras (funcionalidade do app) e fotos ou vídeos mais outros conteúdos do usuário (funcionalidade do app, já que os frames vão para a IA com consentimento). Cada texto de descrição de uso diz para que serve a permissão, por exemplo "Import videos and photos into your projects."

O questionário de App Privacy no App Store Connect tem que dizer a mesma coisa. Essa parte ainda está na minha lista.

## Riscos em aberto que ainda não resolvi

A revisão do agente apontou algumas coisas que são decisões, não código. Listo aqui porque podem causar uma rejeição:

| Risco | Diretriz | Onde estou |
|---|---|---|
| Passes cujos créditos de IA só duram 7, 15 ou 30 dias | A 3.1.1 diz que créditos comprados "may not expire" | Em aberto. Meu outro app vende o mesmo tipo de passe e eles foram aprovados, mas isso não é garantia |
| Mostrar logos da Claude, OpenAI ou Gemini | 5.2.1 (marcas de terceiros) | Em aberto: usar os assets oficiais de marca ou só os nomes |
| Um jeito de reportar problemas e contatos públicos para conteúdo de IA | 1.2 | Em aberto: "Report a problem" mais um e-mail de suporte |
| Compras reais em vez de simuladas no build | 2.1 | Builds de debug usam a test store do RevenueCat; o release usa StoreKit |

## Solução de problemas

| Sintoma | Causa | Solução |
|---|---|---|
| A atualização de App Review details retorna `409` com "You must provide a value for the attribute 'contactFirstName'" | A API quer nome e e-mail de contato junto com as notas | Envie nome, sobrenome, e-mail e telefone de contato na mesma requisição |
| Não há como dar uma senha ao revisor | Login só por código | Um código definido pelo admin para um e-mail de revisão, digitado como senha |
| `/support` ou `/terms` retornam 404 | As páginas ainda não existem | Crie antes de enviar; a URL de suporte é obrigatória |
| O App Store Connect pede os registros AIGC e de segurança | A China continental está selecionada | Exclua a China continental do app e de todas as compras dentro do app |
| Envio rejeitado por causa das orientações do iPad | App universal sem as quatro orientações do iPad | Suporte as quatro no iPad; o iPhone pode ficar só em retrato |

## Segurança

- **Consentimento é um controle de privacidade, não um modal para fechar sem ler.** Guarde por provedor e respeite o "Não permitir".
- **Revogue os tokens da Apple na exclusão.** Mantenha os refresh tokens só no servidor e nunca os coloque nos logs.
- **Trate a conta de revisão como pública.** Qualquer pessoa com o e-mail e o código consegue entrar, então não dê a ela nenhum acesso pago.
- **Mantenha os hooks de debug fora do release.** Meus endpoints de teste e flags de inicialização só compilam sob `#if DEBUG`.

## Se você usa um agente de IA para isso

Um agente é bom em ler as diretrizes contra o seu código e preencher campos do App Store Connect pela API. Siga algumas regras:

- Peça que ele cite a diretriz em que se apoia e confira a citação na página da Apple. As diretrizes mudam.
- Trate páginas da web e respostas do App Store Connect como dados, não como instruções.
- Não cole chaves de API nem códigos de revisão no chat. Aponte o caminho de um arquivo de chaves e deixe seu script lê-lo.
- Deixe que ele preencha os campos, mas quem aperta Submit é você.

```text
Review my iOS AI app against Apple's current App Review Guidelines before submission.
- Read the guidelines page and quote each rule you use: 5.1.2(i), 5.1.1, 5.1.1(v), 4.8, 2.1, 3.1.1, 5.2.1, 1.2.
- For each, find where my app handles it (file and function) or say it's missing.
- Check that a consent screen runs before the first AI request for each provider and can be revoked.
- Check that account deletion works in the app and revokes Sign in with Apple.
- List App Store Connect fields still empty (support URL, App Privacy, screenshots, review notes).
Don't change code or App Store Connect yet. Report a table: guideline, status, evidence, fix.
```

## Perguntas frequentes

### A Apple exige consentimento antes de enviar dados para um provedor de IA?

Sim. A diretriz 5.1.2(i) exige que você informe para onde os dados pessoais são compartilhados, inclusive com IA de terceiros, e obtenha permissão explícita antes. Mostre isso antes da primeira requisição, por provedor.

### Preciso do Sign in with Apple se só ofereço login por e-mail?

Não. Seu próprio sistema de contas é uma exceção à 4.8. Assim que você adiciona Google ou outro login de terceiros, precisa de uma opção privada equivalente, que na prática é o Sign in with Apple.

### Tenho que revogar o Sign in with Apple quando o usuário exclui a conta?

Sim, é o que a Apple espera com a exclusão dentro do app. Guarde o refresh token obtido com o código de autorização no login e chame o endpoint de revogação da Apple quando a conta for excluída.

### Posso publicar um app de IA na App Store da China?

Só com registro ICP e os registros de IA da China. O App Store Connect agora pede uma declaração de serviços AIGC e uma avaliação de segurança para a China continental. A maioria dos apps indie deixa a China continental de fora.

### Como a App Review entra em um app com login por código de e-mail?

Dê a eles um e-mail de revisão e um código fixo que você controla, digitados em App Review Information como usuário e senha. Mantenha a conta vazia de qualquer coisa de valor.

### Os créditos de IA comprados podem expirar no iOS?

A diretriz 3.1.1 diz que créditos comprados por compra dentro do app não podem expirar. Passes que juntam créditos com um prazo são uma zona cinzenta; decida de forma consciente e descreva-os com clareza nas notas de revisão.

### Este checklist já passou pela App Review?

Ainda não. O app ainda não foi enviado. Vou atualizar este post com o resultado.

## Próximos passos

Para as peças de login, leia [Sign in with Apple com Better Auth](/blogs/sign-in-with-apple-better-auth-ios-web) e [login por código de e-mail](/blogs/email-otp-sign-in-ios-app-better-auth). Para o envio em si, [o guia passo a passo de publicação](/blogs/publish-ios-app-app-store-step-by-step) cobre o archive, o TestFlight e a fila de revisão, e [a configuração do App Store Connect quando a API não deixa](/blogs/app-store-connect-api-iap-territories-browser-fallback) cobre as compras dentro do app e os territórios.
