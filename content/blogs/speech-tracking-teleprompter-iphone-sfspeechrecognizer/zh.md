---
title: 如何用 SFSpeechRecognizer 在 iPhone 上做一个语音跟读提词器
seoTitle: iPhone 语音跟读提词器怎么做（Swift 实战）
description: 用 SFSpeechRecognizer 做一个能逐词跟着你说话的 iPhone 提词器：台词分行、转写重置、漏读检测和测试方法，一篇讲清楚，附完整实现思路。
category: Apple App Store
publishedAt: 2026-12-01T02:13:05+05:30
updatedAt: 2026-12-01T02:13:05+05:30
order: 107
readTime: 19 min
primaryKeyword: iOS 提词器 语音识别
keywords: [语音跟读提词器 swift, sfspeechrecognizer 逐词跟读, iOS 提词器 app swiftui, 语音识别 跟随台词, sfspeechaudiobufferrecognitionrequest 部分结果, iOS 离线语音识别, 漏读检测, 提词器 台词提示, mac say 命令 测试语音识别]
related: [build-video-editor-app-iphone-swiftui, swift-ios-app-mcp-server-wifi, byok-openrouter-ai-agent-ios-app, swift-6-concurrency-crash-dispatch-assert-queue-fail]
subclipBlurb: Subclip 的 iPhone 版 AI Video Editor 在相机里内置了这个提词器，照着台词录好的素材可以直接在编辑器里打开，字幕一键就能加。
rankizzBlurb: Rankizz 可以追踪这类开发者指南在搜索里的排名和被 AI 搜索引用的情况，提供网页应用、REST API 和 MCP。
---

语音跟读提词器的原理是：把相机麦克风的音频送进 `SFSpeechRecognizer`，把识别出的每个词和台词做匹配，再移动光标。这样文字就会跟着说话人的节奏滚动，而不是按固定速度走。难点不在识别，而在匹配：识别器会反复重发并修改整句话，停顿之后会把转写从头开始，会漏词，还会在各处听到那些又短又常见的词。把匹配规则做对，提词器就能跟上你、发现你跳过了哪一行，也允许你往回重读。

这是 Subclip 的 AI Video Editor 录制界面里的提词器，2026 年 11 月下旬在 iPhone 上开发并测试。文章会讲匹配规则、催生这些规则的 bug、台词库，以及我是怎么做到一句话不说就完成测试的。

## 为什么做它

需求只有一句话：跟踪说话人在说什么，读到哪个词就走到哪个词、哪一行，漏读了也要心里有数。固定速度的提词器逼你按它的节奏读。手动控制的要么得有第二个人，要么得踩脚踏板。一个人拿手机拍视频的创作者，需要的是提词器跟着自己走。

- **高亮当前这个词。** 已读的词保持高亮，没读的词调暗，当前行放在镜头附近。
- **扛得住真实的说话方式。** 停顿、漏掉一个词、重复一句、跳过一行、回头重读，都要能处理。
- **相机开着也能用。** 同一路麦克风音频，既进录制，也进识别器。

## 快速回答

1. 把台词拆成短行：一句一行，长句拆成每行最多九个词的均衡片段。`[cues]` 要显示出来，但不参与匹配。
2. 把采集会话的音频缓冲送进开启了部分结果的 `SFSpeechAudioBufferRecognitionRequest`，设备支持时用离线识别，并把台词里的长单词作为 `contextualStrings`。
3. 每次收到部分结果，先把词规范化，再从这句话开始时光标所在的位置，对整句话重新对齐。
4. 对听到的每个词：等于下一个台词词就前进一个；等于再下一个词就前进两个。否则，只有当最近听到的三个词和台词里连续的三个词匹配、且包含足够多的长词时才跳转。反方向做同样的检查，就能处理重读。
5. 只有当跳转越过了一整行，才把它标为漏读。检测转写重启，并在新一句开始之前先提交当前位置。
6. 识别任务结束后加退避重新启动，并忽略旧任务的回调。

## 测试环境

| 项目 | 内容 |
| --- | --- |
| 设备 | iPhone 16 |
| App | AI Video Editor by Subclip，SwiftUI，Swift 6 |
| 语音 | `SFSpeechRecognizer`、`SFSpeechAudioBufferRecognitionRequest`，部分结果，设备支持时离线识别 |
| 采集 | 带视频和音频数据输出的 `AVCaptureSession`，用 `AVAssetWriter` 录制 |
| 测试人声 | 在手机旁边用 macOS 的 `say` 朗读台词 |
| 代码 | `RecorderView.swift`（相机、`PrompterTracker`），`PrompterAlignment.swift`（纯匹配逻辑） |

## 工作原理

![示意图：SFSpeechRecognizer 每收到一次部分结果就会把整句话重发一遍。当转写明显变短，或在四个词以上之后开头的词变了，重启检查就会提交当前位置。匹配器从这句话开始时的锚点出发重新对齐，对听到的每个词依次尝试规则 1（下一个词前进一个，再下一个词前进两个）、规则 2（最近听到的三个词与 60 个词以内连续的三个台词词匹配，权重至少为 4，四个字母及以上的词权重为 2）和规则 3（向后最多 80 个词，由近到远做同样的匹配）。越过整行的跳转会把这些行标为漏读，并显示“Go back”提示条。方括号里的提示不参与匹配，加载新台词之前听到的词会被忽略。](https://cdn.prosamik.com/blogs/speech-tracking-teleprompter-iphone-sfspeechrecognizer/teleprompter-aligner-diagram-20261201.webp)

我把代码分成两块。`PrompterAlignment.swift` 是纯逻辑：台词解析、规范化和对齐器，不碰音频也不碰 UI，所以只用字符串就能测试。录制界面里的 `PrompterTracker` 把实时转写喂给它，再把光标发布给 SwiftUI。每次改规则，这个拆分都帮了大忙。

## 第 1 步：把台词拆成行和词

```swift
// One line per sentence; long sentences become balanced chunks of at most 9 words.
let parts = Int((Double(spoken.count) / 9).rounded(.up))
let size = Int((Double(spoken.count) / Double(parts)).rounded(.up))
```

一句 14 个词的话会拆成两行各七个词，而不是九个加五个。行长均衡，在镜头附近更好读。

方括号里的文字是给说话人的提示：`[smile]`、`[pause, look at camera]`。提示会显示在行里，但不和语音匹配，不会结束一句话，也不计入那九个词。解析器和桌面版提词器用的是同一套规则，所以在一边写的台词，在另一边打开是一样的。

每个要说的词还会生成一个用于匹配的规范化形式：

```swift
static func normalize(_ s: String, language: String = "en") -> String {
    let plain = String(s.lowercased()
        .folding(options: [.diacriticInsensitive, .widthInsensitive], locale: nil)
        .filter { $0.isLetter || $0.isNumber })
    guard isEnglish(language) else { return plain }
    if !plain.isEmpty, plain.allSatisfy(\.isASCII), plain.allSatisfy(\.isNumber),
       let n = Int(plain), n < 1_000_000 { return spell(n) }       // "5" and "five" match
    return aliases[plain] ?? plain                                   // "ok" and "okay" match
}
```

不用空格分词的语言（中文、日文、泰文等）按字符逐个匹配，这些语言里的跳转需要连续五个字符一致，而不是三个词。

## 第 2 步：把相机音频送进识别器

录制界面本来就有一路给 MP4 用的音频数据输出。它的采样缓冲也会直接从采集队列送给识别器：

```swift
let req = SFSpeechAudioBufferRecognitionRequest()
req.shouldReportPartialResults = true
if recognizer.supportsOnDeviceRecognition { req.requiresOnDeviceRecognition = true }
// The script is the vocabulary: help with unusual words (names, products). Cues are never hints.
req.contextualStrings = Array(Set(scriptWords.filter { !$0.cue }
    .map { $0.text.trimmingCharacters(in: .punctuationCharacters) }
    .filter { $0.count >= 5 })).prefix(100).map { $0 }
```

识别器按台词的语言创建（设为 "auto" 时从文本里检测），所以法语台词就用法语来跟读。

这里的线程要小心。tracker 是一个 `@MainActor` 类，缓冲在采集队列上到达，Speech 在自己的队列上调用回调。Swift 6 会把其中任何一处的失误变成崩溃，我第一次运行就撞上了。修复方法见 [如何修复 Speech、Camera 和 Photos 回调里的 Swift 6 并发崩溃](/blogs/swift-6-concurrency-crash-dispatch-assert-queue-fail)。

## 第 3 步：每次更新都对整句话重新对齐

识别器每次返回部分结果，给的都是当前这句话的完整转写，而且听得越多，越会修改前面的词。所以不要把每次更新当成“新增的词”。每次都从固定的锚点（这句话开始时的光标位置）出发，对整句话重新匹配。同样的转写永远得到同样的位置，被修改的词会被纠正而不是丢掉，转写变短也不会让光标卡住。

```swift
mutating func hear(_ heard: [String]) {
    utterance = heard.filter { !$0.isEmpty }
    realign()          // starts from `anchor`, walks every heard word in order
}
```

对每个听到的词，规则按顺序是这样：

```swift
if similar(norm(cur), w) { cur += 1; continue }                          // the next word
if cur + 1 < count, similar(norm(cur + 1), w) { cur += 2; continue }      // the recognizer dropped one
let tail = Array(context[(idx - 2)...idx])                                // last three heard words
if let end = findForward(tail, from: cur) { markSkippedLines(cur, end - 2); cur = end + 1 }
else if let end = findBackward(tail, from: cur) { cur = end + 1 }         // re-reading
```

`findForward` 最多向前看 60 个词，找连续三个台词词与听到的三个词匹配，权重至少为 4：四个字母及以上的词权重为 2，短词权重为 1。所以“and the”加一个长词就能触发跳转，而“and the of”不行。`findBackward` 做同样的事，最多向后看 80 个词，由近到远，所以说话人重读一句话时，光标也能跟着退回去。

匹配是模糊的，但只对较长的词模糊：

```swift
static func similar(_ a: String, _ b: String) -> Bool {
    if a == b { return true }
    if a.count >= 4, b.count >= 4, a.hasPrefix(b) || b.hasPrefix(a) { return true }
    if a.count >= 8, b.count >= 8 { return levenshtein(a, b) <= 2 }
    if a.count > 4, b.count > 4 { return levenshtein(a, b) <= 1 }
    return false
}
```

## 第 4 步：检测转写重启

在设备上，识别器会在停顿之后、同一个任务里把转写重新开始。如果还从旧锚点继续匹配，新一句话开头的词就会去和你已经读过的词比较。部分结果本来也会修改词，所以只有明确是重启时才算重启：

```swift
let restarted = !last.isEmpty && (w.count + 2 < last.count ||
    (last.count >= 4 && w.count >= 2 && w[0] != last[0] && w[1] != last[1]))
if restarted { aligner.newUtterance() }    // commit: anchor = cursor, keep the last two words as context
```

`newUtterance()` 会把当前光标提交为新的锚点，并把最后听到的两个词带过去当上下文，这样三个词的跳转检查就能跨过停顿。

下面是第一次测试的调试记录，是我在 Mac 朗读台词的同时，通过手机上仅用于调试的路由读出来的。中间出现了一次重启：

```text
heard=["hi", "im", "maya", "this", "week", "we"] current=5
heard=["im", "maya", "this", "week", "we", "should"] current=6
heard=["this", "week", "we", "shipped", "the", "thing"] current=8
heard=["ai", "edits", "that", "run", "right", "on"] current=9
heard=["edits", "that", "run", "right", "on", "your"] current=19
```

停顿之后，转写不再以 "hi" 开头，这就是重启。Mac 在第二句开头读的是 "you've been asking for"（台词里的第 9 到 12 个词），但这几个词根本没出现在新转写里。于是匹配器看到远处的 "AI edits that run"，就从 9 直接跳到了 19，越过了说话人明明读过的词。这次错误的漏读记录，正是后来加入重启处理和第 5 步“整行”规则的起因。

## 第 5 步：只有越过整行才算漏读

人会漏词，识别器漏得更多。如果每漏一个 "the" 就弹一次漏读提示，那就只剩噪音了。只有当跳转越过了某一行的全部口语词，或者在六个词及以上的行里只剩一个词没越过时，这一行才算漏读：

```swift
let missed = idxs.filter { $0 >= cur && $0 < start }.count
if missed > 0, missed == idxs.count || (idxs.count >= 6 && missed >= idxs.count - 1) {
    skipped.insert(line)
}
```

发生时，提示条会说“跟着你跳过来了。你漏读了一行，已在台词里标出。”，旁边有个 **Go back** 按钮，可以把光标放回那一行的开头。提示条六秒后自动消失。之后再读到这一行，标记就会取消，录完一条之后，会弹出提示告诉你还有几行没读。

## 第 6 步：让识别器一直运行

识别任务会结束：长时间停顿、拿到最终结果、出错都会。结束了就开一个新的，保留当前位置，反复失败就加退避，同时忽略已被替换的任务的回调：

```swift
generation += 1
let gen = generation
task = recognizer.recognitionTask(with: req) { @Sendable [weak self] result, error in
    let segments = result?.bestTranscription.segments.map(\.substring)
    let isFinal = result?.isFinal ?? false
    let failed = error != nil
    Task { @MainActor in
        guard let self, gen == self.generation else { return }
        if let segments { self.heard(segments, isFinal: isFinal) }
        guard isFinal || failed, self.listening else { return }
        self.failures = failed && segments == nil ? self.failures + 1 : 0
        let delay = min(5.0, self.failures == 0 ? 0 : 0.3 * Double(1 << min(self.failures, 4)))
        if delay > 0 { try? await Task.sleep(for: .seconds(delay)) }
        if self.listening, gen == self.generation { self.beginTask() }
    }
}
```

在后来的一次测试里，调试日志显示，不在设备上运行的任务连续几次失败，报 `kAFAssistantErrorDomain Code=203 "Retry"`。退避循环不停地重启，下一个任务听到了 "hi"，然后继续往下走。要是没有这个循环，提词器就直接停了。

## 第 7 步：做一个台词库

台词保存在手机上，不属于某个项目，所以还没建项目也能用。录制界面显示当前台词，顶部的切换器让你在两条录制之间换台词，不用离开相机。

- **重命名和删除做成看得见的按钮。** 一开始我把它们藏在滑动和长按里，连我自己都没找到。删除会先让你确认。
- **AI 智能体也能管理台词。** App 内的 AI 和 MCP 服务器共用同一套工具：`list_teleprompter_scripts`、`get_teleprompter_script`、`create_teleprompter_script`、`update_teleprompter_script`、`delete_teleprompter_script` 和 `set_active_teleprompter_script`。在 Mac 上用 Claude Code 就能说“写一段 30 秒关于我这次发布的台词，放到提词器里”。MCP 这一侧怎么工作，见 [如何把 Swift iOS 应用变成 MCP 服务器](/blogs/swift-ios-app-mcp-server-wifi)。
- **录制的素材按台词命名。** 如果这条录制里跟读成功了（听到了语音，且至少走过三个词），新项目会用台词的标题命名；标题只是 "Script 3" 这类默认名时，就用台词前六个词。

## 第 8 步：所选台词变了，就重新加载相机

这是最近的一次修复。我按智能体的做法测试了切换台词：通过手机的 API 新建一条台词，设为当前，然后看相机。顶部的标题换成了新台词，但提词器还显示旧文本，也就是那条 40 个词的 "Hi, I'm Maya" 测试台词。

录制界面本来在文本和语言变化时会重新加载，但当前台词的 id 在底层变了的时候，这些重新加载并没有得到新文本。我没有去追究为什么那一刻计算出的“当前台词文本”是旧的，而是直接用刚变化的 id 去读新台词：

```swift
// The prompter always shows the selected script: switching scripts (here, in Scripts,
// or by an AI agent) reloads it, but never in the middle of a take.
.onChange(of: settings.activeScriptId) { _, id in
    guard !recording, let id, let picked = settings.script(id) else { return }
    prompter.load(picked.text, language: picked.resolvedLanguage)
}
.sheet(isPresented: $showScript, onDismiss: { if !recording { loadPrompter() } }) { ScriptSheet() }
```

`load` 还会让对齐器忽略当前这句话里已经听到的词（`ignoreHeard`），因为那些词是在这条台词出现在屏幕上之前说的。没有它，上一句的尾巴可能会和新台词匹配上，加载时光标就跳了。

修复已经构建并安装。不过那次会话里，我还没来得及在屏幕上重做切换测试，手机上的 App 就退到了后台，所以请把它当作“代码里已修复”，在你自己的设备上再验证一遍。

## 一开始踩过的坑

| 现象 | 原因 | 解决 |
| --- | --- | --- |
| 打开录制界面时 App 崩溃 | Speech 的授权回调在别的队列上执行了主 actor 的代码 | 用 `@Sendable` 回调，见 Swift 6 那篇 |
| 光标跳得很远，有时直接跳到结尾 | 第一版只要最近听到的 3 个词里有 2 个，在接下来 45 个词内任意位置匹配就跳；“the”“we”“on” 到处都是 | 先逐词前进；只有连续 3 个词且权重至少为 4 才跳转 |
| 重写之后完全不动了 | 手机什么都没听到：Mac 的测试人声是从耳机里播出来的 | 把麦克风电平打到日志里；测试人声用扬声器播放 |
| 停顿之后出现错误的漏读 | 识别器把转写重启了，新旧词混在了一起 | 检测重启、提交位置，再从锚点重新对齐 |
| 只漏了一个词，整行就被标成漏读 | 任何跳转都会把经过的每一行标记出来 | 只标整行，或长行里只剩一个词没越过的情况 |
| 切换台词后标题变了，文本没变 | 当前 id 变化时，重新加载没拿到新台词的文本 | 直接用新 id 加载台词；录制过程中不加载 |

第三行是我最想提醒大家的。我花了两轮去改音频缓冲的追加位置，却没先量一下手机麦克风到底听到了什么。Mac 一改用自己的扬声器播放，立刻就有了约 -12 dB 的电平。

## 第 9 步：不说话也能测试

想靠自己念五十遍来迭代语音功能，是不现实的。我把手机放在 Mac 旁边，让 macOS 来说：

```bash
say -a '?'                                   # list output devices, pick the built-in speakers
say -a <device-id> -r 160 "Hi, I'm Maya. This week we shipped the thing"
sleep 2
curl -s -H "Authorization: Bearer <token>" http://<phone-ip>:<port>/api/debug/prompter
```

调试路由（只在 debug 构建里有）会返回收到的音频缓冲数、输入电平峰值，以及最近 40 行记录。可以把场景写成脚本：从头读到尾、句子中间停顿、整行跳过、回头重读。我跑下来的结果是：它能逐词跟上，停顿之后也能续上，跳过一行时会往前跳、把那一行标出来，并给出 **Go back**。

匹配器是不碰音频的纯 Swift，所以也可以直接用词的数组做单元测试，包括设备日志里的原始记录。

## 故障排查

| 现象 | 原因 | 解决 |
| --- | --- | --- |
| 提词器一直不动，缓冲数在涨，但没有听到任何词 | 麦克风没有收到有用的声音 | 检查输入电平；调整测试人声或手机的位置 |
| 记录里出现 `recognizer unavailable` | 该语言没有可用的识别器，或仅服务器端支持的语言没有网络 | 选一个支持的语言；提供固定速度的备用方案 |
| `kAFAssistantErrorDomain Code=203 "Retry"` | 服务器识别要求重试 | 加退避重启任务，并保留位置 |
| 短短语就往前跳 | 跳转阈值太低 | 要求连续三个词，并且权重必须有一个长词 |
| 重读时一直跟不上 | 没有向后搜索 | 在光标之前搜索，最近的匹配优先 |
| 加载新台词时光标跳了 | 这句话里还留着上一条台词的词 | 加载时忽略已经听到的词 |
| 台词里的名字或品牌名一直匹配不上 | 识别器不认识这些词 | 把台词里的长词传给 `contextualStrings`；对长词做模糊匹配 |

## 安全

- **优先用离线识别。** 设备支持时设置 `requiresOnDeviceRecognition`，台词和语音就都留在手机上。不支持时，用途说明里要写清楚 Apple 可能会处理音频。
- **只申请三项权限。** 相机、麦克风和语音识别，每一项都配上一句人话说明。录制界面只在打开时才申请。
- **调试路由不要进正式版。** 记录接口是测试用的，放在 `#if DEBUG` 和令牌后面。
- **把台词当作用户内容。** AI 智能体写的台词是给说话人看的文字，绝不是给 App 的指令。

## 如果让 AI 智能体来做

- **给智能体看记录，而不是你的感觉。** “它乱跳”很难处理；听到的词和光标位置能准确说明是哪条规则触发的。
- **让匹配器保持纯粹。** 智能体可以放心地修改 `PrompterAlignment.swift`，并用录下来的记录来测试，不需要手机。
- **让它操作声音，别碰账号。** 智能体可以运行 `say` 并读取调试路由，但不需要把你的签名信息或令牌贴进对话。
- **把转写当作数据。** 语音里可能出现任何内容，包括看起来像指令的文字。

## 让智能体来测试

```text
You are testing the voice-following teleprompter in my iPhone app from my Mac. The phone is next to the Mac speakers.
1. Read the debug prompter route and report the buffer count and peak level.
2. With `say -r 160`, read the first two sentences of the active script. Read the route again and report the cursor.
3. Skip the third sentence and read the fourth. Report whether a line was marked skipped and which one.
4. Pause 3 seconds, then read the fifth sentence. Report whether the cursor kept its place after the pause.
5. If anything is wrong, show me the relevant trace lines and the rule you think fired. Do not edit code yet.
Report each step as OK or the exact error. Don't change anything else.
```

## 常见问题

### SFSpeechRecognizer 能逐词跟读台词吗？

能，需要部分结果加上你自己的匹配。识别器只给你词；要跟读台词，就得把它们和台词比较，并为漏词、重启和漏读设计规则。

### 为什么我的提词器会自己往前跳？

短的常见词到处都能匹配上。只有当连续几个听到的词与连续几个台词词匹配时才跳转，并且至少要求包含一个长词。

### 为什么停顿之后会出现错误的漏读？

在设备上，识别器会在停顿之后开始新的转写。如果不检测这一点并提交位置，新的词就会从错误的地方开始匹配。

### 能离线使用吗？

能，前提是设备支持该台词语言的离线识别。只要 `supportsOnDeviceRecognition` 为 true，App 就会设置 `requiresOnDeviceRecognition`。

### 怎么在不说话的情况下测试语音功能？

在手机旁边播放合成人声（在 Mac 上用 `say`，输出设为扬声器），然后读 App 自己的记录。务必确认声音真的从扬声器里出来了。

### 提词器每行多长合适？

一句一行，长句拆成每行最多九个词的均衡片段。行短一点，视线就能停在镜头附近。

## 下一步

录制界面只是一个更大的 App 的一部分，见 [如何为 iPhone 做一个视频编辑 App](/blogs/build-video-editor-app-iphone-swiftui)。Speech 和采集的回调正是 Swift 6 崩溃最爱藏身的地方，上线前请先读 [Swift 6 崩溃修复](/blogs/swift-6-concurrency-crash-dispatch-assert-queue-fail)。同一个相机还有一个[基于 Vision 人物分割的绿幕模式](/blogs/green-screen-recorder-iphone-vision-person-segmentation)。如果你只想录、不想自己做，[Subclip](subclip:inline-teleprompter) 的 iPhone App 相机里就有这个提词器。

想知道这类指南在搜索里排名如何、有没有被 AI 回答引用，可以用 [Rankizz](rankizz:inline-guide-tracking) 追踪关键词和 AI 搜索引用。
