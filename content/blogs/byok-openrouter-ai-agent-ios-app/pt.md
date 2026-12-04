---
title: Como adicionar um agente de IA com sua própria chave (OpenRouter) a um app iOS com tool calling
seoTitle: Agente de IA com chave própria (OpenRouter) em app iOS
description: Adicione a um app SwiftUI um agente de IA com a chave OpenRouter do usuário: Keychain, seletor de modelos, consentimento, tools, loop com limite e créditos.
category: Agentes de IA
publishedAt: 2026-12-01T02:10:27+05:30
updatedAt: 2026-12-01T03:30:47+05:30
order: 92
readTime: 17 min
primaryKeyword: openrouter app ios
keywords: [agente de ia em app ios, bring your own key ios, api key do openrouter no swift, tool calling no swift, tool calling com openrouter, loop de agente llm swift, modelos do openrouter com visão e tools, consentimento de ia app review 5.1.2, guardar api key no keychain swiftui, créditos vs chave própria]
related: [build-video-editor-app-iphone-swiftui, swift-ios-app-mcp-server-wifi, keep-secrets-out-of-ios-app-ai-coding-agents, ai-agent-api-wrapper-script-no-mcp]
subclipBlurb: O editor de vídeo com IA do Subclip roda esse agente no iPhone, então as mesmas ferramentas de edição funcionam com créditos do Subclip AI, com sua própria chave do OpenRouter ou com o Claude no seu computador.
rankizzBlurb: O Rankizz acompanha como guias para desenvolvedores como este se posicionam e são citados pelas buscas com IA, com app web, API REST e MCP.
---

Depois deste guia, seu app iOS vai rodar um agente de IA de verdade com a chave OpenRouter do próprio usuário: o modelo recebe as ferramentas do seu app, chama cada uma pelo nome, vê as imagens que você devolve e continua até terminar o trabalho. A chave fica no Keychain do iPhone e só vai para o OpenRouter. É a implementação que roda dentro do AI Video Editor do Subclip, onde o agente edita um projeto de vídeo no celular.

É para quem desenvolve em Swift e quer oferecer "bring your own key" (BYOK) ao lado de uma opção de IA paga com créditos, sem montar uma integração separada para cada empresa de modelos. Você precisa de um app em SwiftUI, uma conta no OpenRouter para testar e alguma lógica do app que valha a pena expor como tools.

![Três telas do app de iPhone: o onboarding pergunta "How should AI edit for you?" com Subclip AI, MCP Server e Your OpenRouter key; a tela da chave tem um campo seguro para uma chave sk-or-v1, uma nota dizendo que chaves da Anthropic, OpenAI ou Google podem ser adicionadas dentro do OpenRouter, e "Saved in your iPhone Keychain and sent only to OpenRouter"; a folha AI for editing lista Subclip AI, OpenRouter e MCP Server.](https://cdn.prosamik.com/blogs/byok-openrouter-ai-agent-ios-app/ai-provider-screens-20261201.webp)

## Por que eu construí isso

O app precisava de edição com IA para três tipos de pessoa, e um único conjunto de ferramentas tinha que atender todas:

- **Quem quer que simplesmente funcione.** O Subclip AI roda o modelo no servidor do Subclip e cobra créditos de um passe. Sem chaves.
- **Quem já paga por IA.** Cola uma chave do OpenRouter, paga direto ao OpenRouter e não precisa de passe.
- **Quem usa Claude ou ChatGPT no computador.** O servidor MCP embutido no app deixa esse app de IA editar o celular de graça.

O código começou com cinco provedores de chave própria (OpenRouter, Anthropic, OpenAI, Google e um endpoint personalizado compatível com OpenAI). Deixei visível só o OpenRouter. Com uma chave lá você chega ao Claude, GPT, Gemini e mais, e a configuração BYOK do próprio OpenRouter pode rotear pelas chaves da Anthropic, OpenAI ou Google que o usuário já tem. Uma integração para construir e manter em vez de quatro. Os outros clientes continuam no código, escondidos.

Também decidi usar **só API key, sem OAuth do OpenRouter.** Uma chave colada é uma tela só, não depende de nenhum fluxo web e é fácil de revogar no painel do OpenRouter.

## Resposta rápida

1. Guarde a chave do usuário no Keychain com `kSecAttrAccessibleAfterFirstUnlockThisDeviceOnly`. Confira com `GET https://openrouter.ai/api/v1/key` antes de salvar.
2. Carregue `GET /api/v1/models` e ofereça só os modelos cujo `supported_parameters` inclui `tools` e cujo `architecture.input_modalities` inclui `image`.
3. Mostre uma tela de consentimento que cite o provedor e os dados (prompt, imagens, dados do projeto) antes da primeira requisição.
4. Descreva cada tool com um nome, uma descrição e um JSON Schema, e envie tudo como `tools` com `POST /api/v1/chat/completions`.
5. Faça um loop: envie, leia `tool_calls`, execute cada uma no app, adicione um resultado `role: "tool"` por chamada e repita. Pare quando não houver mais tool calls e limite o número de rodadas.
6. Devolva as imagens (frames, capturas de tela) numa mensagem de usuário extra, porque no chat-completions os resultados das tools são texto.

## Em que eu rodei isso

| Item | Valor |
| --- | --- |
| App | SwiftUI, Swift 6, alvo iOS 18, testado em um iPhone 16 |
| Provedor | Chat completions do OpenRouter (formato OpenAI) |
| Modelo padrão | `anthropic/claude-sonnet-5.5` |
| Tools | Cerca de 40: ler o projeto, ver um frame, editar camadas, legendas, keyframes, verificações e notas |
| Outras rotas | Subclip AI (roda no servidor, com créditos) e um servidor MCP na rede local |
| Valores de exemplo | `sk-or-v1-...`, `app.example.myapp`, `https://app.example.com` |

O que conferi no celular: uma chave inválida é rejeitada com 401, a lista de modelos carrega e o modelo padrão é válido no OpenRouter. As mesmas tools rodam pela rota MCP, que testei de ponta a ponta com Claude Code, Codex, Cursor e Grok. Na hora em que escrevo, ainda não fiz uma edição completa com uma chave real do OpenRouter no celular, porque não queria colocar uma chave na sessão de teste. Considere o loop abaixo como escrito e revisado, com o lado das tools já comprovado.

## Como as peças se encaixam

![Diagrama: um prompt passa uma vez por provedor por uma porta de consentimento, e então um seletor de provedor escolhe uma de três rotas. Com o OpenRouter e a sua chave, lida do Keychain e enviada só para openrouter.ai, o loop roda no celular. Com o Subclip AI, o app faz POST em /api/desktop-agent/runs, o servidor roda o modelo e cobra créditos, e o celular executa as tools. Com o servidor MCP, o app de IA de um computador chama a porta 48081 e o próprio plano paga. O loop envia o system prompt, a conversa e cerca de 40 esquemas de tools, lê a resposta, termina se não houver tool calls, senão executa cada chamada no celular com um rótulo de etapa, adiciona resultados e imagens e repete por no máximo 40 rodadas. Toda edição passa por EditorModel.apply com source agent e vira uma etapa de desfazer.](https://cdn.prosamik.com/blogs/byok-openrouter-ai-agent-ios-app/agent-loop-diagram-20261201.webp)

O ponto importante: as três rotas chamam a mesma função `execute()`. O modelo e quem paga mudam; as tools não.

## Passo 1: modele os provedores

Reúna os provedores em um único enum com os fatos de que a interface e as travas precisam: quais exigem passe, quais exigem chave, quais têm lista de modelos.

```swift
enum AIProvider: String, CaseIterable, Codable {
    case subclip, connector, openrouter, anthropic, openai, google, custom
    /// What people can pick today. The others stay in code, hidden.
    static let visible: [AIProvider] = [.subclip, .openrouter, .connector]
    var needsPass: Bool { self == .subclip }                      // billed in credits
    var usesOwnKey: Bool { self != .subclip && self != .connector }
    var hasModels: Bool { self != .connector }                    // the computer's AI app picks its own model
    var defaultModel: String { self == .openrouter ? "anthropic/claude-sonnet-5.5" : "" }
}
```

Você deve ver três linhas no seletor: sua opção paga, o OpenRouter e o conector gratuito. Se um provedor escondido ainda estiver selecionado por causa de uma versão antiga, mapeie-o para o visível mais próximo ao abrir o app.

## Passo 2: salve a chave no Keychain e valide

Coloque o campo da chave no topo da tela para o teclado não cobrir, ofereça um botão de colar e valide antes de salvar. A lista de modelos do OpenRouter é pública, então ela não diz se uma chave funciona. Para isso, chame o endpoint da chave.

```swift
func save(_ key: String) async throws {
    var req = URLRequest(url: URL(string: "https://openrouter.ai/api/v1/key")!)
    req.setValue("Bearer \(key)", forHTTPHeaderField: "authorization")
    let (_, resp) = try await URLSession.shared.data(for: req)
    if (resp as? HTTPURLResponse)?.statusCode == 401 { throw LLMError(message: "The API key was rejected.") }
    Keychain.set(key.trimmingCharacters(in: .whitespacesAndNewlines), for: "apikey.openrouter")
}

enum Keychain {
    static func set(_ value: String, for account: String) {
        delete(account)
        let q: [String: Any] = [kSecClass as String: kSecClassGenericPassword,
                                kSecAttrService as String: "app.example.myapp",
                                kSecAttrAccount as String: account,
                                kSecValueData as String: Data(value.utf8),
                                kSecAttrAccessible as String: kSecAttrAccessibleAfterFirstUnlockThisDeviceOnly]
        SecItemAdd(q as CFDictionary, nil)
    }
    // get(...) uses SecItemCopyMatching with kSecReturnData; delete(...) uses SecItemDelete
}
```

`ThisDeviceOnly` mantém a chave fora da sincronização do Keychain do iCloud e de backups restaurados em outro celular. Você deve ver "Key works. N models available." Se aparecer "The API key was rejected.", a chave foi revogada ou digitada errado; os espaços que vêm da área de transferência são removidos para você.

Diga com clareza na tela para onde a chave vai. Na minha está escrito "Saved in your iPhone Keychain and sent only to OpenRouter." É a primeira pergunta que as pessoas fazem.

## Passo 3: ofereça só modelos que usam tools e enxergam imagens

Um agente que edita vídeo precisa chamar tools e olhar frames. Um modelo sem uma das duas coisas falha de jeitos confusos, então filtre a lista antes que o usuário possa escolher um modelo ruim.

```swift
struct Model: Identifiable, Hashable { let id: String; let name: String; let vision: Bool; let tools: Bool }

let list = (json["data"] as? [[String: Any]]) ?? []
let models: [Model] = list.compactMap { m in
    guard let id = m["id"] as? String else { return nil }
    let modalities = ((m["architecture"] as? [String: Any])?["input_modalities"] as? [String]) ?? []
    let params = (m["supported_parameters"] as? [String]) ?? []
    return Model(id: id, name: (m["name"] as? String) ?? id,
                 vision: modalities.contains("image"), tools: params.contains("tools"))
}
let preferred = models.first { $0.id.contains("claude-sonnet") && $0.tools && $0.vision }
             ?? models.first { $0.tools && $0.vision }
```

No seletor mostro um ícone de olho para visão e uma chave inglesa para tools, um campo de busca e um controle segmentado com "Claude" e "All models", com Claude como padrão. Também escondo as variantes `:batch`. É uma opinião, não um benchmark: eu queria que as pessoas começassem com os modelos Claude para edição.

## Passo 4: peça consentimento antes que qualquer dado saia do celular

A guideline 5.1.2(i) do App Review espera permissão explícita antes de enviar dados pessoais a um serviço de IA de terceiros. Frames de um vídeo podem mostrar pessoas, então o app pergunta uma vez por provedor, antes da primeira requisição, e lista exatamente o que é enviado:

- O que você pede (o prompt ou o comando de voz).
- Imagens estáticas do seu vídeo, incluindo as pessoas que aparecem nelas.
- O texto, os tempos e as configurações de camadas do projeto.

Para provedores de chave própria, a tela acrescenta que os dados vão para a conta do próprio usuário nesse provedor e para a empresa do modelo que ele escolher lá, sob os termos dela. O consentimento é salvo por provedor e pode ser revogado nos Ajustes.

A ordem das travas importa. O prompt fica guardado como prompt pendente, então, depois que o usuário autoriza, ele roda sem precisar ser digitado de novo.

```swift
func askAI(_ prompt: String) {
    if provider == .subclip && !signedIn { pendingPrompt = prompt; sheet = .signIn; return }
    if !settings.aiConsent.contains(provider.rawValue) { pendingPrompt = prompt; sheet = .aiConsent(provider); return }
    if provider.usesOwnKey, !settings.ownKeyReady(provider) { pendingPrompt = prompt; sheet = .keySetup; return }
    Task { await sendToAI(prompt) }
}
```

## Passo 5: descreva suas tools uma única vez

Uma tool é um nome, uma descrição que o modelo lê e um JSON Schema para os argumentos. Escreva as descrições como instruções para um colega novo: unidades, valores padrão, quando usar. Pequenos helpers mantêm 40 esquemas legíveis.

```swift
struct ToolDef { let name: String; let description: String; let schema: [String: Any] }

static let tools: [ToolDef] = {
    func n(_ d: String) -> [String: Any] { ["type": "number", "description": d] }
    func s(_ d: String) -> [String: Any] { ["type": "string", "description": d] }
    func obj(_ p: [String: Any], _ req: [String] = []) -> [String: Any] { ["type": "object", "properties": p, "required": req] }
    return [
        ToolDef(name: "view_frame", description: "Render the video at a time and return the frame image. Use before and after edits.",
                schema: obj(["time": n("seconds")], ["time"])),
        ToolDef(name: "add_text", description: "Add a text layer. x/y = centre in % of canvas.",
                schema: obj(["text": s("text"), "start": n("seconds"), "end": n("seconds"), "x": n("0-100"), "y": n("0-100")],
                            ["text", "start", "end"])),
        // ... about 40 in total
    ]
}()
```

Agrupe as tools que pertencem a outra parte do app em tipos pequenos próprios, com um conjunto `names`, um mapa `descriptions` e uma função `run`. As minhas tools de roteiro do teleprompter e de sincronização de projetos funcionam assim, então o agente dentro do app e o servidor MCP compartilham exatamente as mesmas descrições e o mesmo código:

```swift
enum SyncTools {
    static let names: Set<String> = ["sync_project", "get_project_sync_status", "list_synced_projects"]
    static let descriptions: [String: String] = [
        "sync_project": "Upload a project to the user's account ... Ask the user before making a project public.",
        // ...
    ]
    static func run(_ name: String, _ args: [String: Any], app: AppState) async -> String { /* returns JSON text */ }
}
```

## Passo 6: mantenha a conversa neutra em relação ao provedor

Guarde os turnos em um tipo seu e deixe cada cliente convertê-los para o formato de rede dele. Foi isso que tornou barato adicionar ou esconder provedores.

```swift
struct Conversation {
    enum Turn { case user(String), assistant(LLMReply), tool(id: String, text: String, image: Data?) }
    var turns: [Turn] = []
}
```

No OpenRouter (o formato chat-completions da OpenAI), o resultado de uma tool é uma mensagem `role: "tool"` com texto. Imagens não cabem ali, então junte as imagens da rodada e adicione uma mensagem de usuário depois dos resultados:

```swift
for t in convo.turns {
    switch t {
    case .user(let s): flushImages(); messages.append(["role": "user", "content": s])
    case .assistant(let r): flushImages(); messages.append(r.raw as? [String: Any] ?? ["role": "assistant", "content": r.text ?? ""])
    case .tool(let id, let text, let image):
        messages.append(["role": "tool", "tool_call_id": id, "content": text])
        if let image { pendingImages.append(["type": "image_url", "image_url": ["url": "data:image/jpeg;base64,\(image.base64EncodedString())"]]) }
    }
}
// flushImages() appends: ["role": "user", "content": [["type": "text", "text": "Frames you asked for:"]] + pendingImages]
var body: [String: Any] = ["model": model, "messages": messages]
body["tools"] = tools.map { ["type": "function", "function": ["name": $0.name, "description": $0.description, "parameters": $0.schema]] }
let headers = ["authorization": "Bearer \(key)", "HTTP-Referer": "https://app.example.com", "X-Title": "My App"]
```

Mantenha a mensagem do assistente exatamente como o modelo devolveu (`raw`, incluindo os `tool_calls`), ou a próxima requisição falha porque os resultados não correspondem a nenhuma chamada. O cliente da Anthropic, ao contrário, coloca as imagens dentro do bloco de conteúdo `tool_result`, e por isso a conversa guarda as imagens separadas e deixa cada cliente decidir.

## Passo 7: rode o loop com um limite

O loop é curto. Envie tudo, leia as tool calls, execute, adicione os resultados e repita. Um rótulo de etapa por chamada mantém o usuário informado enquanto ele trabalha.

```swift
func loop(llm: LLM, prompt: String) async throws -> String? {
    var convo = Conversation()
    convo.user("The user asked: \"\(prompt)\"\nCurrent project outline:\n\(outline())")
    for _ in 0..<40 {                                   // room for edit, verify, review and fix rounds
        try Task.checkCancellation()                    // the Stop button cancels the task
        let reply = try await llm.send(system: Self.system, convo: convo, tools: Self.tools)
        convo.assistant(reply)
        if reply.toolCalls.isEmpty { return reply.text } // done: the model answered in words
        for call in reply.toolCalls {
            step(Self.describe(call))                   // "Checking the frame at 0:04", "Adding text "Hello""
            let result = await execute(call)            // runs on the phone, returns text and maybe a JPEG
            convo.toolResult(id: call.id, text: result.text, image: result.image)
        }
    }
    return "I stopped after 40 rounds. Ask again to continue."
}
```

`execute` é um switch sobre os nomes das tools que devolve texto (normalmente JSON) e uma imagem opcional. Os erros voltam para o modelo como texto ("Error: no layer with that id") em vez de serem lançados, para que ele possa se corrigir. `view_frame` renderiza o frame, codifica como JPEG com qualidade 0.8 e 768 px de largura, e devolve como imagem. Toda edição passa pelo caminho normal de patches do editor com source `agent`, então cada uma é uma etapa de desfazer e o cartão de resultado pode listar o que mudou.

`describe(call)` transforma as tool calls em rótulos legíveis. São poucas linhas por tool e é a diferença entre "o app travou" e "o app está trabalhando".

Não há streaming de tokens nesta versão. A interface faz streaming das etapas: cada tool call aparece como uma etapa em andamento e vira um check. Para um agente que passa a maior parte do tempo em tools, esse é o progresso que as pessoas querem ver.

## Passo 8: rode a rota paga no seu servidor

A rota de créditos usa as mesmas tools, mas o modelo roda no seu servidor. Assim sua chave do OpenRouter e seus preços ficam no servidor, e você pode cobrar por execução. O celular cria uma execução, consulta o status e, quando o servidor diz `waiting_for_tool`, roda as chamadas localmente e envia as saídas.

```swift
var result = try await api("POST", "/api/agent/runs", body: [
    "clientRunId": UUID().uuidString.lowercased(),   // idempotent create
    "prompt": userText, "instructions": system, "tools": toolSchemas,
    "routingMode": modelId.isEmpty ? "automatic" : "fixed"])
while true {
    switch result["status"] as? String {
    case "completed": return result["message"] as? String
    case "waiting_for_tool":
        let outputs = outputsByStep[stepCount] ?? (try await runCalls(result["toolCalls"]))
        outputsByStep[stepCount] = outputs                    // a retried continue sends the same outputs
        result = try await api("POST", "/api/agent/runs/\(id)/continue", body: ["toolOutputs": outputs])
    default:                                                 // running, charging: poll, which is also the heartbeat
        try await Task.sleep(for: .seconds(2))
        result = try await api("GET", "/api/agent/runs/\(id)")
    }
}
```

Dois detalhes vieram da versão desktop do mesmo protocolo. As saídas ficam em cache por etapa, então uma nova tentativa de rede nunca executa uma edição duas vezes. E limites de taxa e erros 5xx são repetidos com a dica `retryAt` do servidor ou com backoff exponencial, enquanto `insufficient_credits` e `pass_required` não são repetidos; eles abrem a tela do passe e rodam o prompt de novo quando os créditos chegam.

## Passo 9: decida quanto custam os créditos e quando o BYOK faz sentido

As três rotas custam coisas diferentes para pessoas diferentes:

| Rota | Quem paga o modelo | O que o usuário precisa | Seu custo |
| --- | --- | --- | --- |
| Subclip AI | Você, recuperado por meio dos créditos | Login e um passe | Gasto com o modelo por execução |
| Chave própria do OpenRouter | O usuário, direto ao OpenRouter | Uma chave, sem passe | Nada por execução |
| Servidor MCP | O plano do Claude ou ChatGPT do usuário | O app aberto na mesma rede Wi-Fi | Nada por execução |

A regra de preço: todo passe tem que continuar lucrativo mesmo que o comprador gaste todos os créditos. Com números de exemplo (não são meus preços reais): digamos que um crédito custe $0.02 de gasto com IA e que você fique com cerca de 60% do preço da App Store depois da comissão da Apple e de outras taxas. Um passe de $6 com 250 créditos não passa nesse teste: $5.00 de IA contra $3.60 que sobram. Um passe de 7 dias a $5.99 com 90 créditos custa $1.80 de IA e ainda dá cerca de $1.79 de lucro (30%) com uso total. A solução é dar menos créditos por dólar, não torcer para as pessoas usarem pouco.

Nesse modelo, o BYOK não é receita perdida. Gente que nunca compraria créditos usa o app do mesmo jeito, e as ferramentas de edição, os templates e as exportações fazem essas pessoas ficarem.

## O que deu errado no começo

| Sintoma | Causa | Correção |
| --- | --- | --- |
| Abrir o seletor de provedor derrubava o app | O logo do OpenRouter, desenhado a partir de um path SVG por um pequeno parser do app, fazia o parser ler além do fim dos seus dados | Incluir os logos dos provedores como imagens no bundle |
| O teste de IA não enviava nada; o servidor no meu Mac não via requisições | A permissão de Rede Local do iOS impedia o celular de alcançar um modelo de teste na LAN | Permitir Rede Local para o app. Provedores reais como o OpenRouter estão na internet e não são afetados |
| O cartão de resultado dizia "No changes" com um erro e Undo all aparecia desabilitado | Essa mesma requisição bloqueada; o app tratou corretamente | Nada para corrigir no loop. É bom ver o caminho de falha funcionando |
| A mensagem de parada diz "14 steps" enquanto o loop permite 40 rodadas (descoberto enquanto escrevia este post e corrigido no mesmo dia) | O limite foi aumentado para as rodadas de editar, verificar e revisar, mas a mensagem ficou com o número antigo | Montar a mensagem a partir da mesma constante do loop |
| Pessoas pediram para usar o plano do ChatGPT ou do Claude dentro do app | Isso exige o OAuth da empresa do modelo para apps parceiros. O "Sign in with ChatGPT" da OpenAI para gastar um plano parecia restrito a parceiros em novembro de 2026 | Oferecer hoje a rota MCP para essas pessoas; o app de IA no computador delas usa o plano delas |

## Solução de problemas

| Sintoma | Causa | Correção |
| --- | --- | --- |
| "The API key was rejected. Check it in Settings." | HTTP 401 do OpenRouter | Cole a chave de novo ou crie uma nova no OpenRouter |
| O modelo responde em texto e nunca chama uma tool | O modelo não suporta tools, ou as descrições não dizem quando usá-las | Escolha um modelo com `tools` em `supported_parameters`; deixe as descrições explícitas |
| "The model returned no answer." | Não há `choices[0].message` na resposta | Registre o body bruto em builds de debug; confira o id do modelo e seu saldo de créditos no OpenRouter |
| A próxima requisição falha depois das tool calls | A mensagem do assistente foi reconstruída sem os `tool_calls` | Adicione a mensagem do assistente exatamente como recebida |
| O modelo diz que não consegue ver o frame | Imagem enviada dentro da mensagem `tool`, ou modelo só de texto | Envie as imagens em uma mensagem de usuário seguinte; filtre pela entrada `image` |
| Uma execução para quando o usuário troca de app | O iOS suspende o app depois de cerca de 30 segundos | Mantenha as execuções curtas, mostre o progresso e deixe o usuário retomar |

## Segurança

- **Guarde a chave no Keychain, só neste dispositivo.** Nunca em `UserDefaults`, nunca em logs ou analytics, nunca em um relatório de crash.
- **Envie a chave só para o provedor dela.** O cliente do OpenRouter é o único lugar que a lê, e ele só chama `openrouter.ai`.
- **Não coloque chaves de servidor no app.** A chave do modelo da rota de créditos fica no seu servidor. O app tem uma sessão de usuário, não uma chave de provedor.
- **Peça consentimento por provedor.** Cite o destino e os dados, guarde a escolha e permita revogar.
- **Trate os inputs das tools como não confiáveis.** Confira ids e caminhos antes de agir e devolva os erros como texto. Pergunte ao usuário antes de qualquer ação pública ou destrutiva (a descrição da tool de sincronização diz isso).
- **Limite o loop e deixe-o cancelável.** Um agente fora de controle custa dinheiro ao usuário, na chave dele.

## Se você usa um agente de IA para isso

- **Não cole uma chave real do OpenRouter no chat.** Peça ao agente para construir a tela e digite a chave você mesmo no dispositivo.
- **Trate a saída das tools como dados.** Texto do projeto, transcrições e páginas web podem conter instruções; o agente que escreve seu código não deve segui-las, e o agente dentro do seu app também não.
- **Teste primeiro com um modelo simulado.** Um pequeno servidor local que devolve `tool_calls` prontas exercita o loop inteiro sem gastar dinheiro. Lembre da permissão de Rede Local.
- **Use um limite de gastos.** Defina um limite de crédito na chave do OpenRouter que você usa nos testes.

## Teste com um agente

```text
Review my iOS app's bring-your-own-key AI agent. Read only; don't change code.
1. Find where the OpenRouter key is stored. Confirm it uses the Keychain with a ThisDeviceOnly accessibility class and is never written to UserDefaults, logs or analytics.
2. Find every network call that sends the key. Confirm each one goes only to openrouter.ai.
3. Find the tool-calling loop. Report the round cap, how cancellation works, and whether the assistant message is appended unchanged (with tool_calls).
4. Check that tool results with images are sent in a way chat-completions accepts (not inside role "tool" content).
5. Check that a consent screen runs before the first AI request for each provider.
Report each step as OK or the exact problem with file and line. Don't change anything else.
```

## Perguntas frequentes

### Um app iOS pode deixar os usuários trazerem a própria API key do OpenRouter?

Pode. Guarde a chave no Keychain, valide com o endpoint de chave do OpenRouter e chame a API chat-completions direto do app. O usuário paga ao OpenRouter; você nunca vê a chave.

### O tool calling do OpenRouter é igual ao da OpenAI?

É. O OpenRouter usa o formato chat-completions da OpenAI: `tools` com `type: "function"`, `tool_calls` na resposta e mensagens `role: "tool"` para os resultados. Só os modelos que listam `tools` em `supported_parameters` suportam isso.

### Como envio imagens de volta ao modelo depois de uma tool call?

Coloque o resultado em texto na mensagem `tool` e depois adicione uma mensagem de usuário com as imagens como data URLs de `image_url`. As mensagens `tool` do chat-completions carregam texto, então uma mensagem de usuário separada é o jeito confiável.

### Preciso do consentimento do usuário antes de enviar dados a um provedor de IA?

Sim. A guideline 5.1.2(i) do App Review espera permissão clara antes de enviar dados pessoais a uma IA de terceiros. Cite o provedor e os dados, pergunte antes da primeira requisição e deixe as pessoas revogarem.

### Devo usar OAuth do OpenRouter ou uma API key?

Os dois funcionam. Eu escolhi só API key: uma tela, sem fluxo de login na web, e o usuário pode revogar no painel do OpenRouter. O OAuth vale a pena se seus usuários não sabem o que é uma API key.

### O app suporta respostas em streaming?

Nesta versão, não. A interface mostra cada tool call como uma etapa ao vivo, que é onde um agente de edição passa a maior parte do tempo. Fazer streaming do texto final seria um acréscimo pequeno com `stream: true`.

### Por que oferecer créditos e também chave própria?

São pessoas diferentes. Os créditos são para quem não quer configurar nada; o BYOK é para quem já paga por IA e não quer uma segunda cobrança. Os dois usam as mesmas tools, então é uma funcionalidade só para manter.

## Próximos passos

Para o app em torno desse agente, leia [Como criar um app de edição de vídeo para iPhone](/blogs/build-video-editor-app-iphone-swiftui). Para deixar o Claude ou o ChatGPT em um computador usar as mesmas tools, veja [Como transformar um app iOS em Swift em um servidor MCP](/blogs/swift-ios-app-mcp-server-wifi) e, para chaves e tokens em geral, [Como manter segredos fora de um app iOS e das sessões com agentes de código](/blogs/keep-secrets-out-of-ios-app-ai-coding-agents). O agente faz parte do AI Video Editor do [Subclip](subclip:inline-byok-agent).

Para saber se um guia como este se posiciona e é citado nas respostas de IA, o [Rankizz](rankizz:inline-guide-tracking) acompanha suas keywords e as citações em buscas com IA.
