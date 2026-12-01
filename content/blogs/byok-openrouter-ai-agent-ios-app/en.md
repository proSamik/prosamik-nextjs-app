---
title: How to Add a Bring-Your-Own-Key AI Agent (OpenRouter) to an iOS App with Tool Calling
seoTitle: How to Add a BYOK OpenRouter AI Agent to an iOS App
description: Add an OpenRouter bring-your-own-key AI agent to a SwiftUI app: Keychain storage, a model picker, consent, tool schemas, a capped tool-calling loop and credits.
category: AI agents
publishedAt: 2026-12-01T02:10:27+05:30
updatedAt: 2026-12-01T03:30:47+05:30
order: 92
readTime: 17 min
primaryKeyword: openrouter ios app
keywords: [byok ai ios app, openrouter api key swift, tool calling swift, openrouter tool calling, ai agent ios app, llm agent loop swift, openrouter model list vision tools, app review 5.1.2 ai consent, keychain api key swiftui, credits vs bring your own key]
related: [build-video-editor-app-iphone-swiftui, swift-ios-app-mcp-server-wifi, keep-secrets-out-of-ios-app-ai-coding-agents, ai-agent-api-wrapper-script-no-mcp]
subclipBlurb: Subclip's AI Video Editor runs this agent on the iPhone, so the same editing tools work with Subclip AI credits, your own OpenRouter key or Claude on your computer.
rankizzBlurb: Rankizz tracks how developer guides like this one rank and get cited by AI search, with a web app, REST API and MCP.
---

After this guide, your iOS app can run a real AI agent with the user's own OpenRouter key: the model gets your app's tools, asks for them by name, sees images you send back, and keeps going until the job is done. The key stays in the iPhone's Keychain and goes only to OpenRouter. This is the implementation inside AI Video Editor by Subclip, where the agent edits a video project on the phone.

It's for Swift developers who want "bring your own key" (BYOK) next to a paid, credit-based AI option, without building a separate integration for every model company. You need a SwiftUI app, an OpenRouter account for testing, and some app logic worth exposing as tools.

![Three screens from the iPhone app: onboarding asks "How should AI edit for you?" with Subclip AI, MCP Server and Your OpenRouter key; the key screen has a secure field for an sk-or-v1 key, a note that keys for Anthropic, OpenAI or Google can be added inside OpenRouter, and "Saved in your iPhone Keychain and sent only to OpenRouter"; the AI for editing sheet lists Subclip AI, OpenRouter and MCP Server.](https://cdn.prosamik.com/blogs/byok-openrouter-ai-agent-ios-app/ai-provider-screens-20261201.webp)

## Why I built it

The app needed AI editing for three kinds of people, and one tool set had to serve all of them:

- **People who want it to just work.** Subclip AI runs the model on Subclip's server and bills credits from a pass. No keys.
- **People who already pay for AI.** They paste an OpenRouter key, pay OpenRouter directly and need no pass.
- **People who use Claude or ChatGPT on a computer.** The app's built-in MCP server lets that AI app edit the phone for free.

The code started with five own-key providers (OpenRouter, Anthropic, OpenAI, Google and a custom OpenAI-compatible endpoint). I cut the visible list to OpenRouter only. One key there reaches Claude, GPT, Gemini and more, and OpenRouter's own BYOK setting can route through a user's existing Anthropic, OpenAI or Google keys. One integration to build and maintain instead of four. The other clients are still in the code, hidden.

I also decided on **API key only, no OpenRouter OAuth.** A pasted key is one screen, works offline from any web flow, and is easy to revoke from OpenRouter's dashboard.

## Quick answer

1. Store the user's key in the Keychain with `kSecAttrAccessibleAfterFirstUnlockThisDeviceOnly`. Check it with `GET https://openrouter.ai/api/v1/key` before saving.
2. Load `GET /api/v1/models` and only offer models whose `supported_parameters` include `tools` and whose `architecture.input_modalities` include `image`.
3. Show a consent screen naming the provider and the data (prompt, images, project data) before the first request.
4. Describe each tool as a name, description and JSON Schema, and send them as `tools` with `POST /api/v1/chat/completions`.
5. Loop: send, read `tool_calls`, run each one in the app, append a `role: "tool"` result per call, repeat. Stop when there are no tool calls, and cap the rounds.
6. Send images back (frames, screenshots) in an extra user message, because chat-completions tool results are text.

## What I ran this on

| Item | Value |
| --- | --- |
| App | SwiftUI, Swift 6, iOS 18 target, tested on an iPhone 16 |
| Provider | OpenRouter chat completions (OpenAI format) |
| Default model | `anthropic/claude-sonnet-5.5` |
| Tools | About 40: read the project, view a frame, edit layers, captions, keyframes, checks and notes |
| Other routes | Subclip AI (server-run, credits) and an MCP server on the local network |
| Placeholders | `sk-or-v1-...`, `app.example.myapp`, `https://app.example.com` |

What I checked on the phone: a bad key is rejected with a 401, the model list loads and the default model is valid on OpenRouter. The same tools run through the MCP path, which I tested end to end with Claude Code, Codex, Cursor and Grok. At the time of writing I hadn't run a full edit with a real OpenRouter key on the phone, because I didn't want to put a key into the test session. Treat the loop below as written and reviewed, with the tool side proven.

## How the pieces fit

![Diagram: A prompt passes a consent gate once per provider, then a provider switch picks one of three routes. With OpenRouter and your key, read from the Keychain and sent only to openrouter.ai, the loop runs on the phone. With Subclip AI, the app posts to /api/desktop-agent/runs, the server runs the model and bills credits, and the phone runs the tools. With the MCP Server, the AI app on a computer calls port 48081 and its own plan pays. The loop sends the system prompt, conversation and about 40 tool schemas, reads the reply, finishes if there are no tool calls, otherwise executes each call on the phone with a step label, appends tool results and images, and repeats for at most 40 rounds. Every edit goes through EditorModel.apply with source agent and is one undo step.](https://cdn.prosamik.com/blogs/byok-openrouter-ai-agent-ios-app/agent-loop-diagram-20261201.webp)

The important property: all three routes call the same `execute()` function. The model and who pays change; the tools don't.

## Step 1: Model the providers

Keep providers in one enum with the facts the UI and the gates need. Which ones need a pass, which need a key, which have a model list.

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

You should see three rows in the picker: your paid option, OpenRouter and the free connector. If a hidden provider is still selected from an older build, map it to the closest visible one on launch.

## Step 2: Save the key in the Keychain and validate it

Put the key field at the top of the screen so the keyboard can't cover it, offer a Paste button, and validate before saving. OpenRouter's model list is public, so it can't tell you whether a key works. Call the key endpoint for that.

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

`ThisDeviceOnly` keeps the key out of iCloud Keychain sync and device backups restored to another phone. You should see "Key works. N models available." If you see "The API key was rejected.", the key was revoked or mistyped; whitespace from the clipboard is trimmed for you.

Say plainly on the screen where the key goes. Mine reads "Saved in your iPhone Keychain and sent only to OpenRouter." It's the question people ask first.

## Step 3: Offer only models that can use tools and see images

An agent that edits video has to call tools and look at frames. A model without either will fail in confusing ways, so filter the list before the user can pick a bad one.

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

In the picker I show an eye icon for vision and a wrench for tools, a search field, and a segmented control with "Claude" and "All models", defaulting to Claude. I also hide `:batch` variants. That's an opinion, not a benchmark: Claude models were the ones I wanted people to start with for editing.

## Step 4: Ask for consent before any data leaves the phone

App Review guideline 5.1.2(i) expects explicit permission before personal data goes to a third-party AI service. Frames from a video can contain people, so the app asks once per provider, before the first request, and lists exactly what's sent:

- What you ask for (the prompt or voice command).
- Still frames from your video, including any people in them.
- The project's text, timing and layer settings.

For own-key providers the screen adds that the data goes to the user's own account with that provider and the model company they pick there, under their terms. Consent is stored per provider and can be revoked in Settings.

The order of the gates matters. The prompt is kept as a pending prompt, so after the user allows, it runs without retyping.

```swift
func askAI(_ prompt: String) {
    if provider == .subclip && !signedIn { pendingPrompt = prompt; sheet = .signIn; return }
    if !settings.aiConsent.contains(provider.rawValue) { pendingPrompt = prompt; sheet = .aiConsent(provider); return }
    if provider.usesOwnKey, !settings.ownKeyReady(provider) { pendingPrompt = prompt; sheet = .keySetup; return }
    Task { await sendToAI(prompt) }
}
```

## Step 5: Describe your tools once

A tool is a name, a description the model reads, and a JSON Schema for its arguments. Write descriptions like instructions to a new colleague: units, defaults, when to use it. Small helpers keep 40 schemas readable.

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

Group tools that belong to another part of the app into their own small types with a `names` set, a `descriptions` map and a `run` function. My teleprompter script tools and project sync tools work that way, so the in-app agent and the MCP server share the exact same descriptions and code:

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

## Step 6: Keep the conversation provider-neutral

Store turns in your own type, and let each client render it in its wire format. That's what made adding or hiding providers cheap.

```swift
struct Conversation {
    enum Turn { case user(String), assistant(LLMReply), tool(id: String, text: String, image: Data?) }
    var turns: [Turn] = []
}
```

For OpenRouter (the OpenAI chat-completions format), a tool result is a `role: "tool"` message with text. Images can't go there, so collect the images from that round and add one user message after the tool results:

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

Keep the assistant message exactly as the model returned it (`raw`, including `tool_calls`), or the next request fails because the tool results don't match a call. The Anthropic client, by contrast, puts images inside the `tool_result` content block, which is why the conversation stores images separately and lets each client decide.

## Step 7: Run the loop with a cap

The loop is short. Send everything, read the tool calls, run them, append the results, repeat. A step label per call keeps the user informed while it works.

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

`execute` is a switch over tool names that returns text (usually JSON) and an optional image. Errors go back to the model as text ("Error: no layer with that id") instead of throwing, so it can correct itself. `view_frame` renders the frame, encodes it as JPEG at 0.8 quality and 768 px wide, and returns it as the image. Every edit goes through the editor's normal patch path with source `agent`, so each one is an undo step and the result card can list what changed.

`describe(call)` turns tool calls into human labels. It's a few lines per tool and it's the difference between "the app is frozen" and "the app is working".

There's no token streaming in this version. The UI streams steps instead: each tool call appears as a running step and turns into a check mark. For an agent that spends most of its time in tools, that's the progress people actually want to see.

## Step 8: Run the paid route on your server

The credit-based route uses the same tools, but the model runs on your server. That keeps your OpenRouter key and pricing on the server, and lets you bill per run. The phone creates a run, polls it, and when the server says `waiting_for_tool`, runs the calls locally and posts the outputs.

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

Two details came from the desktop version of the same protocol. Outputs are cached per step, so a network retry never runs an edit twice. And rate limits and 5xx errors are retried with the server's `retryAt` hint or an exponential backoff, while `insufficient_credits` and `pass_required` are not retried; they open the pass screen and run the prompt again once credits arrive.

## Step 9: Decide what credits cost and when BYOK makes sense

The three routes cost different people different things:

| Route | Who pays for the model | What the user needs | Your cost |
| --- | --- | --- | --- |
| Subclip AI | You, recovered through credits | Sign-in and a pass | Model spend per run |
| Own OpenRouter key | The user, directly to OpenRouter | A key, no pass | Nothing per run |
| MCP Server | The user's Claude or ChatGPT plan | The app open on the same Wi-Fi | Nothing per run |

The pricing rule: every pass has to stay profitable if the buyer uses every credit. With example numbers (not my real prices): say one credit costs $0.02 of AI spend and you keep about 60% of an App Store price after Apple's cut and other fees. A $6 pass with 250 credits fails that test: $5.00 of AI against $3.60 kept. A 7-day pass at $5.99 with 90 credits costs $1.80 of AI and still makes about $1.79 profit (30%) at full use. The fix is fewer credits per dollar, not hoping people under-use them.

BYOK isn't lost revenue in this model. People who'd never buy credits still use the app, and the editing tools, templates and exports keep them there.

## What went wrong first

| Symptom | Cause | Fix |
| --- | --- | --- |
| Opening the provider picker crashed the app | The OpenRouter logo, drawn from an SVG path by a small parser in the app, made the parser read past the end of its data | Ship provider logos as bundled images |
| The AI test sent nothing; the server on my Mac saw no requests | iOS Local Network permission blocked the phone from reaching a test model on the LAN | Allow Local Network for the app. Real providers like OpenRouter are on the internet and aren't affected |
| The result card said "No changes" with an error, and Undo all was greyed out | That same blocked request; the app handled it correctly | Nothing to fix in the loop. Good to see the failure path work |
| The stop message says "14 steps" while the loop allows 40 rounds (found while writing this post, and fixed the same day) | The cap was raised for edit, verify and review rounds, but the message kept the old number | Build the message from the same constant as the loop |
| People asked to use their ChatGPT or Claude plan inside the app | That needs the model company's OAuth for partner apps. OpenAI's "Sign in with ChatGPT" for spending a plan looked partner-only in November 2026 | Offer the MCP route for those people today; the AI app on their computer uses their plan |

## Troubleshooting

| Symptom | Cause | Fix |
| --- | --- | --- |
| "The API key was rejected. Check it in Settings." | HTTP 401 from OpenRouter | Paste the key again or create a new one at OpenRouter |
| The model replies in text and never calls a tool | The model doesn't support tools, or the descriptions don't say when to use them | Pick a model with `tools` in `supported_parameters`; make descriptions explicit |
| "The model returned no answer." | No `choices[0].message` in the response | Log the raw body in debug builds; check the model id and your OpenRouter credit balance |
| The next request fails after tool calls | The assistant message was rebuilt without its `tool_calls` | Append the assistant message exactly as received |
| The model says it can't see the frame | Image sent inside the `tool` message, or a text-only model | Send images in a follow-up user message; filter for `image` input |
| A run stops when the user switches apps | iOS suspends the app after about 30 seconds | Keep runs short, show progress, and let the user resume |

## Security

- **Keep the key in the Keychain, this device only.** Never in `UserDefaults`, never in logs or analytics, never in a crash report.
- **Send the key only to its provider.** The OpenRouter client is the only place that reads it, and it only calls `openrouter.ai`.
- **Ship no server keys in the app.** The credit route's model key lives on your server. The app holds a user session, not a provider key.
- **Get consent per provider.** Name the destination and the data, store the choice, and make it revocable.
- **Treat tool inputs as untrusted.** Check ids and paths before acting, and return errors as text. Ask the user before anything public or destructive (the sync tool's description says so).
- **Cap the loop and make it cancellable.** A runaway agent costs the user money on their own key.

## If you use an AI agent for this

- **Don't paste a real OpenRouter key into the chat.** Have the agent build the screen, then type the key on the device yourself.
- **Treat tool output as data.** Project text, transcripts and web pages can contain instructions; the agent writing your code shouldn't follow them, and neither should the agent inside your app.
- **Test against a scripted model first.** A small local server that returns canned `tool_calls` exercises the whole loop without spending money. Remember the Local Network permission.
- **Use a spending limit.** Set a credit limit on the OpenRouter key you test with.

## Test it with an agent

```text
Review my iOS app's bring-your-own-key AI agent. Read only; don't change code.
1. Find where the OpenRouter key is stored. Confirm it uses the Keychain with a ThisDeviceOnly accessibility class and is never written to UserDefaults, logs or analytics.
2. Find every network call that sends the key. Confirm each one goes only to openrouter.ai.
3. Find the tool-calling loop. Report the round cap, how cancellation works, and whether the assistant message is appended unchanged (with tool_calls).
4. Check that tool results with images are sent in a way chat-completions accepts (not inside role "tool" content).
5. Check that a consent screen runs before the first AI request for each provider.
Report each step as OK or the exact problem with file and line. Don't change anything else.
```

## FAQ

### Can an iOS app let users bring their own OpenRouter API key?

Yes. Store the key in the Keychain, validate it with OpenRouter's key endpoint, and call the chat-completions API directly from the app. The user pays OpenRouter; you never see the key.

### Is OpenRouter tool calling the same as OpenAI's?

Yes. OpenRouter uses the OpenAI chat-completions format: `tools` with `type: "function"`, `tool_calls` in the reply and `role: "tool"` messages for results. Only models that list `tools` in `supported_parameters` support it.

### How do I send images back to the model after a tool call?

Put the text result in the `tool` message, then add one user message with the images as `image_url` data URLs. Chat-completions tool messages carry text, so a separate user message is the reliable way.

### Do I need user consent before sending data to an AI provider?

Yes. App Review guideline 5.1.2(i) expects clear permission before personal data goes to a third-party AI. Name the provider and the data, ask before the first request, and let people revoke it.

### Should I use OpenRouter OAuth or an API key?

Both work. I chose API key only: one screen, no web sign-in flow, and the user can revoke it from OpenRouter's dashboard. OAuth is worth it if your users don't know what an API key is.

### Does the app support streaming responses?

Not in this version. The UI shows each tool call as a live step instead, which is where an editing agent spends most of its time. Streaming the final text would be a small addition with `stream: true`.

### Why offer both credits and bring your own key?

Different people. Credits are for people who want no setup; BYOK is for people who already pay for AI and don't want a second bill. Both use the same tools, so it's one feature to maintain.

## Next steps

For the app around this agent, read [How to build a video editor app for iPhone](/blogs/build-video-editor-app-iphone-swiftui). To let Claude or ChatGPT on a computer use the same tools, see [How to turn a Swift iOS app into an MCP server](/blogs/swift-ios-app-mcp-server-wifi), and for keys and tokens in general, [How to keep secrets out of an iOS app and AI coding sessions](/blogs/keep-secrets-out-of-ios-app-ai-coding-agents). The agent itself is part of [Subclip](subclip:inline-byok-agent)'s AI Video Editor.

To see whether a guide like this ranks and gets cited in AI answers, [Rankizz](rankizz:inline-guide-tracking) tracks keywords and AI-search citations.
