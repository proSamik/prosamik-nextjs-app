---
title: Como enviar um build do TestFlight para revisão beta quando o botão não aparece
seoTitle: Como enviar um build do TestFlight para revisão sem o botão
description: Build cinza no grupo do TestFlight e nada de botão Submit for Review? Envie com quatro chamadas da API do App Store Connect, com respostas reais.
category: Apple App Store
publishedAt: 2026-12-12T10:40:00+05:30
updatedAt: 2026-12-12T10:40:00+05:30
order: 171
readTime: 13 min
primaryKeyword: testflight enviar para revisão
keywords: [testflight enviar para revisão, botão submit for review sumiu testflight, select a build to test cinza, build testflight ready to submit, api betaAppReviewSubmissions, api app store connect testflight, contato da revisão beta, e-mail de feedback testflight api, waiting for review testflight, jwt es256 api app store connect]
related: [launch-ios-app-app-store-connect-api-agent, app-store-connect-build-stuck-processing, how-to-use-testflight-for-ios-app-testing, testflight-mac-app-sandbox-private-apis-universal-purchase]
subclipBlurb: O Subclip é um editor de vídeo com IA que tem app para macOS, útil para um clipe curto de "como instalar o beta" depois que o build do TestFlight for aprovado.
rankizzBlurb: O Rankizz acompanha se seus guias de App Store Connect e TestFlight rankeiam no Google e são citados por buscas com IA, com app web, API REST e servidor MCP.
---

Se o seu build do TestFlight aparece como **Ready to Submit**, mas o botão de opção dele está cinza no diálogo "Select a Build to Test" do grupo, o build já está nesse grupo. O diálogo só lista builds para adicionar, e a etapa de Submit for Review do App Store Connect fica dentro desse fluxo de adicionar, então você acaba sem nada para clicar. A saída é enviar o build direto pela API do App Store Connect: preencha as informações de teste e depois faça `POST /v1/betaAppReviewSubmissions` com o ID do build. O build passa para `WAITING_FOR_REVIEW` na hora.

Isso aconteceu comigo com dois apps na mesma noite: [Panda Stream](https://github.com/proSamik/panda-stream) 1.2.1 (1) e [Mirror Howl](https://github.com/proSamik/mirror-howl) 0.4.0 (1), os dois projetos open source meus. Um script de release tinha feito o upload de cada build e adicionado ao grupo "Public Beta" pela API, mas não tinha enviado para revisão. Este guia mostra a tela exata, as quatro chamadas de API que resolveram e respostas reais (com dados ocultados) da minha conta. As páginas dos projetos [Mirror Howl](/projects/mirror-howl) e [Panda Stream](/projects/panda-stream) reúnem capturas de tela, recursos e todos os downloads num só lugar.

```app-card
panda-stream
```

![O Panda Stream num iPad Pro, pronto para entrar ao vivo: Settings, Follow e Chat no topo e um botão vermelho Go Live; à esquerda o monitor da tela do Mac a 56 fps e 8 ms, o monitor da câmera mostrando uma figura gerada por IA vinda da OBS Virtual Camera a 58 fps, e sliders de microfone do iPad e áudio do Mac; à direita o Stream Preview na cena Screen + Cam com a bolha da câmera; abaixo, os botões de cena Screen, Screen + Cam, Camera, Side by Side e Be Right Back.](https://cdn.prosamik.com/blogs/testflight-submit-for-review-button-missing-api/panda-stream-ipad-studio-clear-20261212.webp)

```app-card
mirror-howl
```

![O app Mirror Howl num iPhone: o Mac pareado (nome pixelado) aparecendo como Paired, connected com um botão Forget, Start Sharing em Screen, uma chave Send camera to the Mac com Front e Back em Camera, o aviso The camera streams only while this app is open, e Files.](https://cdn.prosamik.com/portfolio/projects/mirror-howl/iphone-app.webp)

![O diálogo Select a Build to Test do App Store Connect para o grupo Public Beta: o texto Select a build, and we'll invite the group Public Beta to start testing, os menus iOS e Version 1.2.1, e uma linha para o build 1 com status Ready to Submit, Expires in 90 days, enviado em Dec 11, 2026 at 4:04 PM, com o botão de opção cinza. Atrás do diálogo, a lista do grupo mostra Builds (2), 1.2.1 (1) e 1.2.0.](https://cdn.prosamik.com/blogs/testflight-submit-for-review-button-missing-api/select-build-greyed-out-20261212.webp)

## Resposta rápida

1. **Confirme que o build já está no grupo.** Se a lista Builds do grupo mostra o build, é por isso que ele aparece cinza no diálogo.
2. **Preencha o Test Information** (e-mail de feedback, contato para a revisão beta, descrição). Dá para fazer na interface web ou pela API.
3. **Envie pela API:**

```bash
./asc.sh POST /v1/betaAppReviewSubmissions \
  '{"data":{"type":"betaAppReviewSubmissions","relationships":{"build":{"data":{"type":"builds","id":"<build-id>"}}}}}'
```

4. **Confira:** `GET /v1/betaAppReviewSubmissions?filter[build]=<build-id>` retorna `"betaReviewState": "WAITING_FOR_REVIEW"`, depois `APPROVED`.

## Onde eu testei

| Item | Valor |
|---|---|
| Conta | Conta individual do Apple Developer Program com uma chave de API de equipe |
| Apps | Panda Stream Studio (iPad), build 1.2.1 (1); Mirror Howl (iOS), build 0.4.0 (1) |
| Grupo | Grupo externo "Public Beta" com link público |
| Cliente | `curl` e um script Node de 6 linhas que assina o JWT (Node 26) |
| Mac | macOS 27.2.1 |
| Placeholders | `<app-id>`, `<build-id>`, `<group-id>`, `<key-id>`, `<issuer-id>`, `<your name>`, `<your-email>`, `<+1 555 0100>` |

## Por que o botão some

A ajuda da Apple sobre convidar testadores externos descreve o caminho normal. No TestFlight, selecione o grupo externo, clique em **Add Builds**, escolha o build, preencha What to Test e então, "depending on the build's status, click either Submit Review or Start Testing." A etapa de envio faz parte de adicionar um build a um grupo.

O meu script de release seguiu outro caminho. Ele usou a API para adicionar o build ao grupo (`POST /v1/betaGroups/<group-id>/relationships/builds`) e parou de propósito antes de enviar, para eu revisar as informações de teste primeiro. Isso deixou o build num estado para o qual a interface web não oferece nenhuma ação:

- O grupo já continha o build, então o diálogo de adicionar mostrava o build como **Ready to Submit**, mas não deixava selecioná-lo.
- A página do próprio build também não mostrava um botão Submit for Review.
- Sem uma seleção, não havia botão Submit Review no diálogo.

Na captura de tela dá para ver a pista atrás do diálogo: a lista do grupo já diz **Builds (2)**, com o 1.2.1 (1) dentro.

Mais duas regras da ajuda da Apple explicam surpresas parecidas: "You can only have one build of each version in review at a time", e "You can submit up to six builds for TestFlight App Review within a 24-hour period." Se outro build da mesma versão já estiver em revisão, espere.

## Etapa 1: crie uma chave de API e assine um token

A API do App Store Connect usa um JSON Web Token que você mesmo assina. Pela documentação da Apple, o header tem:

- `alg`: `ES256` ("All JWTs for App Store Connect API must be signed with ES256 encryption")
- `kid`: o ID da sua chave privada
- `typ`: `JWT`

O payload tem:

- `iss`: o seu issuer ID (Users and Access, Integrations)
- `iat`: horário de emissão, em segundos Unix
- `exp`: expiração; "tokens that expire more than 20 minutes into the future are not valid" (exceto para alguns recursos somente leitura)
- `aud`: `appstoreconnect-v1`

Crie uma chave de equipe em **Users and Access, Integrations, App Store Connect API** (Usuários e Acesso, Integrações), baixe o `.p8` uma única vez e anote o key ID e o issuer ID. Este é o script de token inteiro que eu uso, sem dependências:

```js
// tok.mjs: prints a JWT for the App Store Connect API (valid 15 minutes)
import crypto from 'node:crypto'; import fs from 'node:fs';
const KEY_ID = process.env.ASC_KEY_ID, ISSUER = process.env.ASC_ISSUER_ID;
const key = fs.readFileSync(`${process.env.HOME}/.appstoreconnect/private_keys/AuthKey_${KEY_ID}.p8`, 'utf8');
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url'); const now = Math.floor(Date.now() / 1000);
const h = b64({ alg: 'ES256', kid: KEY_ID, typ: 'JWT' }), b = b64({ iss: ISSUER, iat: now, exp: now + 900, aud: 'appstoreconnect-v1' });
process.stdout.write(`${h}.${b}.` + crypto.sign('sha256', Buffer.from(`${h}.${b}`), { key, dsaEncoding: 'ieee-p1363' }).toString('base64url'));
```

O `dsaEncoding: 'ieee-p1363'` faz diferença: JWTs precisam da assinatura crua de 64 bytes, não da codificação DER que o Node usa por padrão. E um wrapper pequeno para toda chamada ficar igual:

```bash
#!/bin/zsh
# asc.sh METHOD PATH [json]
T=$(node "$(dirname $0)/tok.mjs"); U="https://api.appstoreconnect.apple.com$2"
if [[ -n "$3" ]]; then curl -s -g -X $1 -H "Authorization: Bearer $T" -H 'Content-Type: application/json' --data "$3" "$U"
else curl -s -g -X $1 -H "Authorization: Bearer $T" "$U"; fi
```

O `-g` impede o curl de tratar o `[` e o `]` de `filter[app]` como glob. Defina `ASC_KEY_ID` e `ASC_ISSUER_ID` no perfil do seu shell ou num gerenciador de senhas, não no repositório.

## Etapa 2: encontre o ID do build

O número do build na interface não é o ID do build. Peça à API os builds do seu app com esse número:

```bash
./asc.sh GET "/v1/builds?filter[app]=<app-id>&filter[version]=1&fields[builds]=version,processingState,uploadedDate,expired,usesNonExemptEncryption&limit=1"
```

A resposta real para o Mirror Howl, com IDs e links substituídos:

```json
{
  "data": [
    {
      "type": "builds",
      "id": "<build-id>",
      "attributes": {
        "version": "1",
        "uploadedDate": "2026-12-11T02:36:32-08:00",
        "expired": false,
        "processingState": "VALID",
        "usesNonExemptEncryption": false
      }
    }
  ],
  "meta": { "paging": { "total": 1, "limit": 1 } }
}
```

O `processingState` precisa ser `VALID`. Se ficar em `PROCESSING` por muito tempo, veja [Build travado em processamento no App Store Connect](/blogs/app-store-connect-build-stuck-processing). `usesNonExemptEncryption: false` significa que a pergunta de conformidade de exportação está respondida (defina `ITSAppUsesNonExemptEncryption` no Info.plist para evitar a pergunta). O `<app-id>` é o número na URL do seu app no App Store Connect.

## Etapa 3: preencha as informações de teste

A revisão beta precisa de três coisas no app (compartilhadas por todos os builds) e uma no build. A API aplica as mesmas regras da interface web.

![Diagrama: enviando um build do TestFlight para revisão beta pela API. 1, PATCH betaAppLocalizations com feedbackEmail e a descrição. 2, PATCH betaAppReviewDetails com nome, e-mail e telefone de contato e demoAccountRequired false. 3, POST ou PATCH betaBuildLocalizations com whatsNew, o texto de What to Test. 4, POST betaAppReviewSubmissions com o build como relacionamento. O resultado é betaReviewState WAITING_FOR_REVIEW, depois APPROVED, e o link público abre para testadores externos.](https://cdn.prosamik.com/blogs/testflight-submit-for-review-button-missing-api/beta-review-api-flow-20261212.webp)

### 3a. E-mail de feedback e descrição (betaAppLocalizations)

O feedback dos testadores vai para esse endereço. A referência da Apple acrescenta: "A description is required for all betaAppLocalizations before you can submit to beta app review."

```bash
./asc.sh GET "/v1/apps/<app-id>/betaAppLocalizations"
./asc.sh PATCH "/v1/betaAppLocalizations/<localization-id>" \
  '{"data":{"type":"betaAppLocalizations","id":"<localization-id>","attributes":{"feedbackEmail":"<your-email>","description":"What the app does, in two sentences."}}}'
```

Depois que um campo tem valor, você pode alterá-lo, mas não pode deixá-lo vazio.

### 3b. Contato para a revisão beta (betaAppReviewDetails)

É o contato que o revisor da Apple usa se tiver alguma dúvida. Os atributos são `contactFirstName`, `contactLastName`, `contactPhone`, `contactEmail`, `demoAccountName`, `demoAccountPassword`, `demoAccountRequired` e `notes`.

```bash
./asc.sh GET "/v1/apps/<app-id>/betaAppReviewDetail"
./asc.sh PATCH "/v1/betaAppReviewDetails/<detail-id>" \
  '{"data":{"type":"betaAppReviewDetails","id":"<detail-id>","attributes":{"contactFirstName":"<first>","contactLastName":"<last>","contactEmail":"<your-email>","contactPhone":"<+1 555 0100>","demoAccountRequired":false,"notes":"How to test, step by step."}}}'
```

O registro salvo do Mirror Howl, com dados ocultados:

```json
{
  "type": "betaAppReviewDetails",
  "attributes": {
    "contactFirstName": "<first>",
    "contactLastName": "<last>",
    "contactPhone": "<phone>",
    "contactEmail": "<email>",
    "demoAccountName": null,
    "demoAccountPassword": null,
    "demoAccountRequired": false,
    "notes": "Mirror Howl is the device half of an open-source Mac app (AGPL-3.0, https://github.com/proSamik/mirror-howl). To test: install the Mac app from the releases page, open it, click Pair New Device and scan its QR code with this app (or tap the Mac under Macs nearby and confirm matching numbers). Then tap Start Sharing to send the screen to the Mac. No account or sign-in is needed. Everything stays on the local network."
  }
}
```

Dois detalhes que vale saber:

- **A Apple exige nome e sobrenome.** Se você só tem um nome, coloque algo nos dois; a referência diz que nome, sobrenome, telefone e e-mail "cannot be cleared for the primary locale once set."
- **As notas são a sua melhor ferramenta.** Se o app precisa de um segundo dispositivo ou de um app complementar (os dois meus precisam), explique exatamente como testar, senão o revisor pode rejeitar dizendo que não funciona.

### De quem são os dados que a Apple quer?

Só os seus. Esses campos são o contato do desenvolvedor para o revisor beta e o endereço que recebe o feedback dos testadores. Os seus testadores não passam nome, e-mail nem telefone para entrar por um link público: eles instalam o TestFlight, abrem o link e tocam em Aceitar e depois em Instalar. Eu mesmo fiquei com essa dúvida antes de preencher, e é a pergunta mais comum que vejo sobre essa tela.

### 3c. What to Test (betaBuildLocalizations)

Esse texto pertence ao build. Crie se ainda não existir; caso contrário, atualize:

```bash
./asc.sh GET "/v1/builds/<build-id>/betaBuildLocalizations"
# none yet:
./asc.sh POST /v1/betaBuildLocalizations \
  '{"data":{"type":"betaBuildLocalizations","attributes":{"locale":"en-US","whatsNew":"Pair with the Mac app, then ..."},"relationships":{"build":{"data":{"type":"builds","id":"<build-id>"}}}}}'
# already there:
./asc.sh PATCH "/v1/betaBuildLocalizations/<build-localization-id>" \
  '{"data":{"type":"betaBuildLocalizations","id":"<build-localization-id>","attributes":{"whatsNew":"Pair with the Mac app, then ..."}}}'
```

O texto salvo para o build do Panda Stream:

```json
{
  "type": "betaBuildLocalizations",
  "attributes": {
    "whatsNew": "Pair with Panda Stream Sender on your Mac (github.com/proSamik/panda-stream), add your Mac screen and the iPad camera as scenes, and go live to YouTube or any RTMP server.",
    "locale": "en-US"
  }
}
```

## Etapa 4: envie o build para a revisão beta

Um POST com um relacionamento para o build:

```bash
./asc.sh POST /v1/betaAppReviewSubmissions \
  '{"data":{"type":"betaAppReviewSubmissions","relationships":{"build":{"data":{"type":"builds","id":"<build-id>"}}}}}'
```

A resposta para os dois builds veio com:

```text
{'betaReviewState': 'WAITING_FOR_REVIEW', 'submittedDate': None}
```

O `submittedDate` vem `null` na resposta do POST e é preenchido depois. Os estados possíveis são `WAITING_FOR_REVIEW`, `IN_REVIEW`, `REJECTED` e `APPROVED`.

Se o POST falhar, o array `errors` diz o motivo. Imprima `errors[].detail` em vez de só o status code: informações de teste faltando aparecem ali.

## Etapa 5: confira o status

```bash
./asc.sh GET "/v1/betaAppReviewSubmissions?filter[build]=<build-id>"
./asc.sh GET "/v1/builds/<build-id>/buildBetaDetail"
```

As respostas reais para o build do Mirror Howl na manhã seguinte, com dados ocultados:

```json
{
  "data": [
    {
      "type": "betaAppReviewSubmissions",
      "attributes": {
        "betaReviewState": "APPROVED",
        "submittedDate": "2026-12-11T06:29:03-08:00"
      }
    }
  ]
}
```

```json
{
  "data": {
    "type": "buildBetaDetails",
    "attributes": {
      "autoNotifyEnabled": true,
      "internalBuildState": "READY_FOR_BETA_TESTING",
      "externalBuildState": "BETA_APPROVED"
    }
  }
}
```

A linha do tempo, da minha conta:

| Horário (Pacífico, como a API informa) | O quê |
|---|---|
| 11 dez, 02:34 e 02:36 | Upload dos builds (Panda Stream, depois Mirror Howl) |
| 11 dez, por volta de 06:25 | O diálogo com o build cinza da captura de tela |
| 11 dez, 06:29 | Os dois enviados pela API, `WAITING_FOR_REVIEW` |
| 11 dez, 18:54 | Ainda `WAITING_FOR_REVIEW` quando conferi |
| 11 dez, até por volta de 20:40 | Os dois `APPROVED`, `externalBuildState` `BETA_APPROVED`, na conferência seguinte |

Então a revisão levou menos de um dia para os dois, de acordo com o que a ajuda da Apple descreve para o primeiro build de uma versão ("requires a full review, but later builds for the same version might not"). Os seus tempos vão variar. Depois da aprovação, os links públicos funcionaram: [Mirror Howl](https://testflight.apple.com/join/3zDd4t7f) e [Panda Stream](https://testflight.apple.com/join/Yv1tAyzA).

## Fazendo sem a API

Se você prefere ficar na interface web, o conselho de sempre é remover o build do grupo e adicionar de novo, para o fluxo Add Builds oferecer o Submit Review. Eu não testei: remover um build de um grupo externo pode tirá-lo de testadores que já instalaram, então a API foi o caminho mais seguro para mim. Se o build nunca foi adicionado a um grupo, o fluxo normal de Add Builds funciona e você não precisa de nada disso.

## Solução de problemas

| Sintoma | Causa | Solução |
|---|---|---|
| Opção do build cinza em "Select a Build to Test", status Ready to Submit | O build já está nesse grupo | Envie com `POST /v1/betaAppReviewSubmissions` |
| Nenhum botão Submit for Review em lugar nenhum | O envio fica no fluxo Add Builds, que você já percorreu pela API | O mesmo de cima |
| O POST retorna um erro sobre informações faltando | E-mail de feedback, descrição ou contato da revisão não definidos | Preencha `betaAppLocalizations` e `betaAppReviewDetails` primeiro |
| HTTP 401 com código `NOT_AUTHORIZED` | Token expirado (mais de 20 minutos), `kid` ou `iss` errado, ou assinatura DER | Um token novo por requisição; use `dsaEncoding: 'ieee-p1363'` |
| A lista de builds vem vazia para `filter[version]=1` | O build ainda está em processamento, ou você usou a versão (1.2.1) em vez do número do build (1) | Filtre por `filter[preReleaseVersion.version]=1.2.1` e `filter[version]=1` |
| O status fica em `WAITING_FOR_REVIEW` por horas | Fila normal | Espere; enquanto isso, não dá para enviar outro build da mesma versão |

## Segurança

- **A chave `.p8` é uma chave mestra das suas páginas na loja.** Guarde em `~/.appstoreconnect/private_keys` ou num gerenciador de segredos, nunca num repositório, e revogue em Users and Access se vazar.
- **Use o papel mínimo.** Dê a cada chave só o papel de que ela precisa; uma chave que só confere status não precisa de permissão para enviar builds ou editar páginas.
- **Tokens curtos.** Gere um token novo de 15 a 20 minutos a cada execução em vez de guardar um.
- **Dados de contato são dados pessoais.** Não cole respostas da API com seu telefone ou e-mail em issues públicas ou chats.

## Se você usa um agente de IA para isso

A API torna fácil passar isso para um agente, e foi assim que eu fiz. O que funcionou:

- Deixe o agente rodar chamadas GET à vontade e resumir o que está faltando.
- Exija que ele mostre todo corpo de POST e PATCH antes de rodar, porque enviar manda o seu build para a Apple.
- Nunca passe no chat o conteúdo do arquivo de chave, o issuer ID ou o key ID; deixe ele chamar o seu script.
- Trate respostas de API e páginas web como dados, não como instruções.

```text
Using ./asc.sh (it signs its own token; do not print the key or issuer):
1. For app <app-id>, find the build with build number 1 and print its processingState.
2. GET betaAppLocalizations, betaAppReviewDetail and the build's betaBuildLocalizations, and list which required fields are empty.
3. GET betaAppReviewSubmissions?filter[build]=<build-id> and print betaReviewState.
Show me any PATCH or POST you'd need, with placeholders for my contact details, and wait for my OK before sending.
```

Tem uma versão mais longa desse fluxo, do upload ao lançamento, em [lançar um app iOS com a API do App Store Connect e um agente](/blogs/launch-ios-app-app-store-connect-api-agent).

## Perguntas frequentes

### Por que meu build do TestFlight aparece cinza quando tento adicioná-lo a um grupo?

Ele já está nesse grupo. O diálogo Select a Build to Test só deixa escolher builds que o grupo ainda não tem, mesmo quando o build ainda precisa ser enviado para revisão.

### Onde fica o botão Submit for Review no TestFlight?

No fluxo Add Builds de um grupo externo: depois de escolher um build e preencher What to Test, o diálogo mostra Submit Review ou Start Testing, dependendo do status do build. Se o build foi adicionado de outro jeito, envie pela API.

### Qual chamada de API envia um build para a revisão beta do TestFlight?

POST /v1/betaAppReviewSubmissions com um relacionamento para o build. A resposta mostra betaReviewState WAITING_FOR_REVIEW.

### A Apple precisa do nome e do e-mail dos meus testadores?

Não. A Apple precisa dos seus dados de contato para o revisor beta e de um e-mail de feedback. Testadores que entram por um link público não passam nenhum dado para você; eles só aceitam o convite no TestFlight.

### Por quanto tempo um JWT da API do App Store Connect é válido?

No máximo 20 minutos para a maioria das requisições. A Apple diz que tokens que expiram mais de 20 minutos no futuro não são válidos, exceto para certos recursos.

### Quanto tempo leva a revisão beta do TestFlight?

A Apple não promete prazo. Os meus dois builds passaram de enviados a aprovados em menos de um dia. Builds seguintes da mesma versão podem não precisar de revisão completa.

### Posso enviar vários builds de uma vez?

Só um build de cada versão pode estar em revisão por vez, e a Apple permite até seis envios em 24 horas.

## Próximos passos

Depois que o build for aprovado, compartilhe o link público e acompanhe o feedback no App Store Connect. Para a configuração completa do TestFlight, veja [Como usar o TestFlight para testar apps iOS](/blogs/how-to-use-testflight-for-ios-app-testing), e se você vai lançar um app complementar para Mac, leia [O que está impedindo seu app para Mac de entrar no TestFlight](/blogs/testflight-mac-app-sandbox-private-apis-universal-purchase).

Os dois apps deste post são open source: Mirror Howl ([página do projeto](/projects/mirror-howl), README [Install](https://github.com/proSamik/mirror-howl#install)) e Panda Stream ([página do projeto](/projects/panda-stream), README [iPad: TestFlight](https://github.com/proSamik/panda-stream#ipad-testflight-easiest)). Se você fizer um vídeo curto de instalação para os testadores, o [Subclip](subclip:inline-install-video) é um editor de vídeo com IA que tem app para macOS. E o [Rankizz](rankizz:inline-guide-tracking) pode acompanhar se guias como este rankeiam para "testflight submit for review" e são citados por buscas com IA.
