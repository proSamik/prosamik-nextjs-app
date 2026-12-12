---
title: TestFlight 构建在 App Store Connect 一直“处理中”怎么办（按顺序排查）
seoTitle: TestFlight 构建一直“处理中”好几天？按顺序这样排查
description: 构建卡在“处理中”好几天？先怀疑自己的 App，再等 24 小时、联系 Apple，最后二分排查。我的原因是 App 里一个叫 payload 的文件夹。
category: Apple App Store
publishedAt: 2026-12-11T23:30:00+05:30
updatedAt: 2026-12-12T22:30:00+05:30
order: 151
readTime: 16 min
primaryKeyword: testflight 一直处理中
keywords: [app store connect 构建一直处理中, testflight 一直处理中, testflight 处理中 很久, testflight 处理时间, testflight 处理要多久, app store connect 看不到构建, testflight 构建不显示, app store connect 处理好几天, buildUploads PROCESSING, xcode 上传成功 没有构建, altool build status, ipa payload 文件夹, ios 构建 二分排查, STATE_ERROR.INVALID_STATE build upload]
related: [launch-ios-app-app-store-connect-api-agent, how-to-use-testflight-for-ios-app-testing, xcodegen-ai-coding-agent-project-yml, offline-web-renderer-ios-app-wkwebview, publish-ios-app-app-store-step-by-step]
subclipBlurb: 文中的两个 App 都是 Subclip 的 iPhone 应用，卡住处理的那个文件夹里，放的正是 Subclip 离线渲染器用的字幕预设和字体。
rankizzBlurb: Rankizz 帮你追踪 iOS 排错文章在 Google 的排名，以及是否被 AI 搜索引用，让遇到同样卡住构建的人能找到你的文章。
---

整整十天，我上传到 App Store Connect 的每个 TestFlight 构建都停在 "Processing"（中文界面显示为“处理中”），再也没出来。两个 App，一个账号，几十次上传。上传每次都显示成功，没有报错，没有警告，也没有邮件。Apple Developer Support、Developer Forums 和 Feedback Assistant 都说不出原因。

原因是 App 里一个叫 `payload` 的文件夹。把它改名为 `bundle-data` 之后，两个 App 都好了。

**12 月 12 日更新：Apple 确认了。** Apple 的 App Store 团队回信说，如果 App bundle 里和可执行文件同级的位置有一个名为 `payload` 的文件夹（大小写不限），处理就会因内部错误而失败，因为他们的处理流程会把这个文件夹误认为归档本身的结构。他们给的解决办法和我找到的一样：给文件夹改名（他们建议用 `web-assets` 之类的名字），更新 App 里所有引用旧名字的地方，然后上传新构建。详见 [Apple 的回复](#apple-的回复)。

这篇文章讲两件事。第一，下次构建再卡在 Processing，我会按什么顺序处理，免得你像我一样白白浪费十天。第二，排查过程：怎么用一个最小 App 加二分法，找出一个谁都没看出来的单词级问题。文中的 ID 和密钥都是占位符。

![TestFlight 构建卡在 Processing 时的处理顺序：检查 App、等 24 小时、联系 Apple Developer Support、在 Developer Forums 发帖、提交 Feedback Assistant，最后用最小 App 二分排查](https://cdn.prosamik.com/blogs/app-store-connect-build-stuck-processing/todo-order-20261211b.webp)

## 快速回答

1. **先假设问题可能在你的 App。** 看看从上一个处理成功的构建到现在改了什么：新资源、新依赖包、新的签名脚本。如果是包里的东西导致的，Apple 没法告诉你，只能你自己找。
2. **等 24 小时。** 处理通常几分钟，有时几小时。Apple 的 [Upload builds](https://developer.apple.com/help/app-store-connect/manage-builds/upload-builds) 页面说，构建处理完才会出现在 App Store Connect，处理完会发邮件通知。等满一天还没邮件，就说明有问题。
3. **联系 Apple Developer Support**，在 [Contact Us 页面](https://developer.apple.com/contact/)依次选 Distribution、TestFlight。模板见下文。
4. **在 Apple Developer Forums 发帖**，让遇到同样问题的人能搜到。
5. **针对 App Store Connect 提交 Feedback Assistant 报告。**
6. **自己二分排查。** 用同样的 bundle ID 和签名上传一个只有一个页面的最小 App。如果能处理完，就把真实 App 的一半加回去，上传，重复，直到某个构建卡住。

我的情况：`.app` 顶层有一个叫 `payload` 的文件夹引用。而每个 `.ipa` 本来就有一个顶层 `Payload/` 文件夹用来放 App。Apple 后来也确认了：App 可执行文件同级有名为 `payload` 的文件夹（大小写不限），处理就会失败。改个名，再把引用它的地方一起改掉。

## 我的运行环境

| 项目 | 内容 |
|---|---|
| App | 同一账号下的两个 iOS App：Viral Captions by Subclip，以及现在叫 Studio App 的 AI 视频编辑器 |
| Xcode | 27.2，用 `xcodebuild` 从终端构建 |
| 项目 | 用 XcodeGen 从 `project.yml` 生成 |
| 上传工具 | Xcode Organizer、`xcodebuild -exportArchive`、Transporter 和 `altool`（表现完全一样） |
| 检查方式 | 用 API 密钥（`.p8`）调用 App Store Connect API |
| 占位符 | `<app-id>`、`<key-id>`、`<issuer-id>`、`<delivery-uuid>`、`<upload-id>`、`app.example.myapp` |

## 每天发生了什么

2026 年 11 月 30 日到 12 月 1 日前后，我把两个 App 都改成基于同一个离线网页渲染器（做法见[如何让 iOS 应用里的网页渲染器离线运行](/blogs/offline-web-renderer-ios-app-wkwebview)）。这样多了两个文件夹引用，作为资源复制进 `.app`：

- `web`：构建好的渲染器，约 47 MB，大约 2,000 个 JS 文件。
- `payload`：约 1.6 MB，35 个文件。一个空白项目、字幕预设、GSAP、HyperFrames 运行时、一个字体样式表和字体文件。

Swift 代码是这样找它的：

```swift
let root = Bundle.main.url(forResource: "payload", withExtension: nil)
```

从 12 月 1 日起，两个 App 的每次上传都停在 Processing。一直停着。

| 日期 | 我做了什么 | 结果 |
|---|---|---|
| 12 月 1 日起 | 两个 App 都上传新构建，新版本号、新构建号 | "UPLOAD SUCCEEDED"，`altool` 验证通过，构建卡在 Processing |
| 12 月 2、4、6 日 | 就 Distribution / TestFlight 工单和 Apple Developer Support 来回三轮邮件 | 没解决 |
| 12 月 6 日 | 论坛发帖："Builds stuck in Processing since Dec 1, 2026 on all apps (Xcode, Transporter and altool)" | 25 次浏览，0 回复 |
| 12 月 7 日 | Feedback Assistant："All App Store Connect builds stuck in Processing for 6 days" | 被关闭："Unable to diagnose with current information" |
| 12 月 10 日 | 新的 bundle ID 和全新的 App Store Connect App 记录 | 还是卡住 |
| 12 月 11 日 | 用最小 App 二分排查 | 一个晚上就找到了 |

有几个细节让我觉得是 Apple 的问题，不是我的：

- App Store Connect API 显示上传记录在 `buildUploads` 下，状态是 `PROCESSING`，构建始终没出现在 `/v1/builds`。
- 删除卡住的上传会返回 `409 STATE_ERROR.INVALID_STATE`。
- 同一个 Viral Captions App 在 2026 年 7 月处理构建一切正常。
- 所有上传工具表现都一样，所以不是 Xcode 的问题。

这些都是真的，但没有一条能说明“不是你 App 的问题”。7 月的构建里没有新加的文件夹。这才是我第一天就该追的线索。

## 第 0 步：先假设问题可能在你的 App

这就是我跳过的一步。我看到“所有 App、所有工具都卡住”，就认定 App Store Connect 坏了。其实没坏。两个 App 在同一天加了同样的改动，两个都坏当然很正常。

联系任何人之前，先回答这几个问题：

- 上一个处理成功的构建是什么时候传的？之后项目里改了什么？
- 有没有加资源、文件夹引用、bundle、framework、Swift 包或 App 扩展？
- 有没有改签名、Build Phase 脚本或导出选项？
- 是所有 App 都失败，还是只有带这次改动的 App？同一账号下只要有一个正常的 App，就能排除账号层面的问题。

如果卡住的构建有共同的改动，接下来几步都记着它。你可能最后还是要走到第 5 步，但至少知道该往哪看。

## 第 1 步：等 24 小时

处理通常只要几分钟。我解决问题那天，小构建用了 3 到 15 分钟。Apple 也有慢的时候，所以报告前先等满一天。Apple 的 [Upload builds](https://developer.apple.com/help/app-store-connect/manage-builds/upload-builds) 页面没有承诺时间，只说构建处理完才会出现在 App Store Connect，处理完成后会发邮件。如果过了一天既没邮件也没构建，就别再等了。

等的同时，确认上传确实到了。较新的 `altool` 上传后会打印一个 delivery UUID，还能查询它的状态：

```bash
xcrun altool --upload-app -f App.ipa -t ios --apple-id <app-id> \
  --api-key <key-id> --api-issuer <issuer-id>

xcrun altool --build-status --delivery-id <delivery-uuid> \
  --api-key <key-id> --api-issuer <issuer-id>
```

这里的 `--apple-id` 是 App Store Connect 里 App 的数字 Apple ID，不是你的登录账号。API 密钥放在 `~/.appstoreconnect/private_keys/AuthKey_<key-id>.p8`，`altool` 会在那里找。

## 第 2 步：联系 Apple Developer Support

打开 Apple 的 [Contact Us 页面](https://developer.apple.com/contact/)（需要用开发者 Apple ID 登录），依次选 **Distribution**、**TestFlight**，然后选邮件。一开始就把信息给全，这样第一封回复才有用。Apple Support 用英文沟通，所以模板保持英文。下面和我当时发的差不多，用的是占位符：

```text
Subject: Builds stuck in Processing since <date> (<app name>, Apple ID <app-id>)

Hello,

Since <date>, every build I upload for <app name> (Apple ID <app-id>, bundle ID
<bundle-id>) stays in Processing in App Store Connect. The oldest has been there
<n> days.

- Upload succeeds every time ("UPLOAD SUCCEEDED"), with Xcode, Transporter and altool.
- No error, no warning and no email from App Store Connect.
- The App Store Connect API shows the buildUploads in state PROCESSING. The build
  never appears under /v1/builds.
- Deleting a stuck upload returns 409 STATE_ERROR.INVALID_STATE.
- Last build that processed normally: <version> (<build>) on <date>.
- What changed since then: <your list>.

Stuck uploads (version, build number, upload time, delivery UUID):
- <version> (<build>), <time>, <delivery-uuid>
- <version> (<build>), <time>, <delivery-uuid>

Could you check why processing doesn't finish, and whether anything in the
binary is blocking it?

Thanks,
<name>
<team ID>
```

![关于 TestFlight 构建卡在 Processing 的 Apple Developer Support 工单，2026 年 12 月 2 日、4 日、6 日三封支持邮件，问题没有解决](https://cdn.prosamik.com/blogs/app-store-connect-build-stuck-processing/support-case-20261211.webp)

来回三轮邮件，没解决。我也不太怪他们：从外面看，我的上传一切正常。

## 第 3 步：在 Developer Forums 发帖

在 [Apple Developer Forums](https://developer.apple.com/forums/) 的 [App Store Distribution & Marketing，App Store Connect](https://developer.apple.com/forums/topics/app-store-distribution-and-marketing/app-store-distribution-and-marketing-app-store-connect) 版块发帖。写清楚发生了什么、试过什么、API 显示什么。论坛是公开的，不想被搜索引擎收录的 App ID 就别写。

![Apple Developer Forums 上关于 App Store Connect 构建自 2026 年 12 月 1 日起卡在 Processing 的帖子，25 次浏览，没有回复](https://cdn.prosamik.com/blogs/app-store-connect-build-stuck-processing/forum-post-20261211.webp)

25 次浏览，0 回复。但还是值得发：要是当时已经有这篇文章，下一个人就能搜到了。

## 第 4 步：提交 Feedback Assistant 报告

打开 [Feedback Assistant](https://feedbackassistant.apple.com/)（Apple 在[错误报告页面](https://developer.apple.com/bug-reporting/)有说明），选择 **App Store Connect** 和 **Incorrect/Unexpected Behavior**。附上 App 名称、Apple ID、卡住的构建号和 delivery UUID。

![关于 App Store Connect 构建卡在 Processing 的 Feedback Assistant 报告，被 Apple 以 "Unable to diagnose with current information" 关闭](https://cdn.prosamik.com/blogs/app-store-connect-build-stuck-processing/feedback-report-20261211.webp)

"Recent Similar Reports: None" 说的是实话。没人遇到我这个 bug，因为 bug 就在我的 App 里。

## 走了弯路：换新的 bundle ID

第十天，我建了一个全新的 bundle ID 和全新的 App Store Connect App 记录，把同一个 App 传上去。还是卡住。

这个测试只能说明一件事：问题和旧的 App 记录无关。如果问题在二进制文件里，新的 bundle ID 只是把同样的二进制搬到新地方。除非你有理由怀疑 App 记录本身，否则这步可以跳过。

## 第 5 步：自己排查

12 月 11 日，就是这一步找到了原因。下次我还会按这个顺序来。

### 确认上传真的到了

先排除上传本身的问题。App Store Connect API 能列出每次上传的文件：

```text
GET /v1/apps/{app-id}/buildUploads                 # state: PROCESSING or COMPLETE
GET /v1/buildUploads/{upload-id}/buildUploadFiles  # assetDeliveryState per file
GET /v1/builds?filter[app]={app-id}                # the build only appears after processing
```

我那些卡住的上传，每个文件（`.ipa`、一个 `DTAppAnalyzerExtractorOutput` zip 和一个资源描述 XML）的 `assetDeliveryState` 都是 `COMPLETE`，文件组成和正常 App 一模一样。所以文件已经到了 Apple 那边，卡住发生在之后的处理环节。

下面这个小 Python 脚本会帮你轮询。需要先 `pip install pyjwt cryptography`：

```python
import time, jwt, requests

KEY_ID, ISSUER, APP_ID = "<key-id>", "<issuer-id>", "<app-id>"
KEY = open("<path-to>/AuthKey_<key-id>.p8").read()

def token():
    now = int(time.time())
    return jwt.encode({"iss": ISSUER, "iat": now, "exp": now + 1200, "aud": "appstoreconnect-v1"},
                      KEY, algorithm="ES256", headers={"kid": KEY_ID})

def get(path):
    r = requests.get("https://api.appstoreconnect.apple.com" + path,
                     headers={"Authorization": f"Bearer {token()}"})
    r.raise_for_status()
    return r.json()

while True:
    for u in get(f"/v1/apps/{APP_ID}/buildUploads?limit=5")["data"]:
        a = u["attributes"]
        print(a.get("cfBundleShortVersionString"), a.get("cfBundleVersion"), a.get("state"))
    time.sleep(60)
```

处理完成的构建会变成 `COMPLETE`，并以 `processingState` `VALID` 出现在 `/v1/builds`。API、密钥和 token 的更多内容见[用 API 自动化 App Store Connect](/blogs/launch-ios-app-app-store-connect-api-agent)。

### 用一个正常的 App 做对照

同一账号下的其他 App，没有 Swift 包也没有这些文件夹，当天大约 4 分钟就处理完了。这一下就排除了账号、协议、证书和 Apple 故障。如果你只有一个 App，下面的最小 App 也能起到同样的作用。

### 修了但不是原因的地方

**Swift 包 bundle 的签名。** 我发现 App Store 构建里，四个 Swift 包（RevenueCat、PostHog、ZIPFoundation 和 PLCrashReporter）的资源 bundle 是用 **Apple Development** 证书签的。一个构建后脚本在归档时用开发身份给它们签名，导出时也没有重新签。我把 Release 改成从一开始就用 Apple Distribution 签名：

```yaml
    settings:
      configs:
        Release:
          CODE_SIGN_STYLE: Manual
          CODE_SIGN_IDENTITY: Apple Distribution
          PROVISIONING_PROFILE_SPECIFIER: <profile-name>
```

值得修，但构建还是卡着。把脚本整个删掉，上传会立刻失败，报 `ITMS-90035`，"Code object is not signed at all"。所以这些 bundle 确实要签名，只是要用对身份。

**一个一个删。** 删掉 PostHog：还是卡。删掉 `web` 文件夹：还是卡。从 `payload` 里删掉四个商用字体：还是卡。每次测试都要上传再等，一个个去猜太慢了。该换个正经方法了。

### 用最小 App 二分排查

方法是：做一个只有一个页面的 SwiftUI 小 App，**bundle ID 和签名都和真实 App 一样**，上传。如果能处理完，说明账号和 App 记录都没问题。然后把真实 App 的一半加回去，上传，看是哪一半卡住。继续对半分。

用 XcodeGen 的话，最小 App 只要几行。在 `sources` 里换进换出文件夹，然后重新生成：

```yaml
name: MinimalProbe
options:
  bundleIdPrefix: app.example
  deploymentTarget:
    iOS: "18.0"
targets:
  MinimalProbe:
    type: application
    platform: iOS
    sources:
      - path: Sources                 # one ContentView with a Text
      - path: Resources/payload       # the folder under test
        type: folder
        buildPhase: resources
    info:
      path: Info.plist
      properties:
        CFBundleDisplayName: Probe
        UILaunchScreen: {}
        ITSAppUsesNonExemptEncryption: false
    settings:
      base:
        PRODUCT_BUNDLE_IDENTIFIER: app.example.myapp   # the real app's bundle ID
        DEVELOPMENT_TEAM: <team-id>
        CURRENT_PROJECT_VERSION: "1000"                 # a new, higher build number each upload
        MARKETING_VERSION: "1.0"
```

如果你没用过 XcodeGen，[如何让 AI 编程助手用 XcodeGen 管理 iOS 项目](/blogs/xcodegen-ai-coding-agent-project-yml)讲了 `project.yml`、文件夹引用和终端签名。

那天晚上的所有测试构建：

| 测试构建 | 结果 |
|---|---|
| 最小 App，一个页面 | 处理完成（当晚约 15 分钟，当天在 3 到 15 分钟之间） |
| 最小 App，去掉 Sign in with Apple | 处理完成 |
| 最小 App + 所有 Swift 包 + 签名脚本 | 处理完成（约 7 分钟） |
| 最小 App + Info.plist 键、隐私清单、资源目录 | 处理完成（约 11 分钟） |
| 最小 App + 所有真实资源（web、payload、plist、assets） | **卡住** |
| 最小 App + 只有 `web` 文件夹 | 处理完成 |
| 最小 App + 只有 `payload` 文件夹 | **卡住** |
| 最小 App + 只有 payload 里的字体 | **卡住** |
| 最小 App + 不含字体的 payload | **卡住** |
| 最小 App + 完整的 payload 内容，文件夹改名为 `bundle-data` | 约 4 分钟处理完成 |
| 最小 App + 一个只放了一个文本文件的 `payload` 文件夹 | **卡住** |

我还在 Viral Captions 这个 App 下传了一个最小构建，大约 3 分钟就处理完了，说明那个 App 记录也是好的。

![TestFlight 测试构建的二分排查树：依赖包、Info.plist 和 web 文件夹都处理完成，而所有包含名为 payload 的文件夹的构建都卡在 Processing](https://cdn.prosamik.com/blogs/app-store-connect-build-stuck-processing/bisect-tree-20261211.webp)

最有意思的是 "payload" 拆成两半的那两行。只放字体会卡，除了字体以外的全部也会卡。两半都失败时，问题通常出在两者共有的东西上，而不是各自的内容。这里它们共有的是文件夹名。最后两个测试从两个方向证实了这一点：同样的 35 个文件换个名字就能处理完，而一个文本文件放在 `payload` 名下就会卡住。

## 为什么是名为 payload 的文件夹

`.ipa` 其实是个 zip。里面有一个顶层文件夹叫 `Payload/`，放着你的 `.app`。我的文件夹引用在 App 里又放了一个同名（小写）的文件夹：

```text
App.ipa
  Payload/
    App.app/
      payload/        <- mine
      web/
      ...
```

![.ipa 里是 Payload/App.app，所以 App 里有名为 payload 的文件夹时会卡在 Processing，而同样的文件改名为 bundle-data 后几分钟就处理完](https://cdn.prosamik.com/blogs/app-store-connect-build-stuck-processing/ipa-payload-clash-20261211.webp)

起初这只是我从二分排查得出的推断。现在 Apple 已经确认了。

### Apple 的回复

修好几天后，Apple 的 App Store 团队就卡住的构建发来邮件。技术部分原文如下：

> Each app bundle contains a folder of web assets named "payload" next to the executable. Our processing fails on a folder with that name in any capitalization, because it mistakes the folder for an archive layout.
>
> Please rename the folder in both apps, e.g. to web-assets. You also need to update anything in the app that refers to the old name. You can then upload new builds.

实际意味着什么：

- **问题在名字，不在内容。** 这和二分排查的结果一致：一个文本文件放在名为 `payload` 的文件夹里就卡住，35 个文件换个名字就全部处理完。
- **大小写都一样。** 可执行文件同级的 `payload`、`Payload` 和 `PAYLOAD` 都会触发，所以只改大小写没用。
- **失败发生在 Apple 的流程内部。** 构建一直停在 Processing；上传工具显示成功，也收不到任何报错邮件。所以我这边看不出任何问题。
- **改名就是全部的修复。** 随便换个名字，再更新按名字查找这个文件夹的代码。

## 解决方法

给文件夹改名，再更新引用的地方。`project.yml` 里：

```yaml
    sources:
      - path: Resources/bundle-data     # was Resources/payload
        type: folder
        buildPhase: resources
```

Swift 里：

```swift
let root = Bundle.main.url(forResource: "bundle-data", withExtension: nil)
let presets = Bundle.main.url(forResource: "bundle-data/caption-presets", withExtension: "json")
```

然后照常 `xcodegen generate`、归档、导出、上传。我用改名后的版本重新构建了两个真实 App 并上传。视频编辑器是完整版，带所有依赖包、网页渲染器和全部字体，在十天毫无动静之后，从上传到变成可用的 TestFlight 构建只用了大约 2 分钟。

上传前想检查构建，就列出 App 顶层的内容：

```bash
unzip -l App.ipa | awk '{print $4}' | grep -E '^Payload/[^/]+\.app/[^/]+/?$' | sort -u
```

如果看到 `Payload/App.app/payload/`（或者任何看起来像打包用文件夹的名字），就改名。

## 其他可能卡住处理的原因

我的原因比较少见。下面这些是更常被提到的原因，也检查一下。把它们当作排查方向，而不是一定成立的结论：

- **待签署的协议。** 打开 App Store Connect 的“商务”，接受新的付费 App 协议或计划协议。必须由 Account Holder 操作。
- **构建号重复**，或者比同一版本已上传的构建号更小。
- **缺少出口合规信息。** 在 Info.plist 里设置 `ITSAppUsesNonExemptEncryption`，否则构建会在 App Store Connect 里等你回答（这种情况显示的是 "Missing Compliance"，不是 Processing）。
- **嵌套代码的签名身份不对**：framework、扩展或包 bundle 用开发证书签了名。
- **包里有奇怪的东西：** 符号链接、数量极多的文件、带特殊字符的文件名，或者像我这样和打包文件夹重名的文件夹。
- **App 扩展或 Watch App** 的 bundle ID 或版本和主 App 不匹配。
- **Apple 故障。** 在 Apple 的系统状态页面查看 App Store Connect 和 TestFlight。
- **其实什么问题都没有。** 繁忙的日子也会有。等 24 小时就是为了这个。

## 额外的教训：TestFlight 会覆盖开发版

二分排查时有个意外：有些测试构建通过 TestFlight 装到了我的手机上，把我从 Xcode 装的开发版替换掉了。同一个 bundle ID 下，构建号更高的 TestFlight 构建会覆盖本地安装。如果你用真实 bundle ID 跑探测构建，要么把本地开发构建的构建号设得不低于最新的测试构建，要么在 TestFlight 里关闭这个 App 的自动更新。测试员的设置见 [TestFlight 使用教程](/blogs/how-to-use-testflight-for-ios-app-testing)。

## 一开始走错的地方

| 我做了什么 | 为什么没用 |
|---|---|
| 两个 App 都失败，就认定 App Store Connect 坏了 | 两个 App 共用同一个新文件夹 |
| 等 Support、论坛和 Feedback Assistant 回复 | 从外面看上传一切正常，也没人遇到同样的 bug |
| 新建 bundle ID 和 App 记录 | 问题在二进制文件里，跟着一起过去了 |
| 一个一个删（PostHog、web 文件夹、字体） | 太慢，而且名字每次都没变 |
| 删掉包签名脚本 | 上传报 `ITMS-90035` 失败，这些 bundle 必须签名 |

## 故障排查

| 现象 | 可能原因 | 怎么做 |
|---|---|---|
| "UPLOAD SUCCEEDED"，但几小时后 TestFlight 里还没有构建 | 还在处理，或者卡住了 | 查看 `buildUploads` 状态，等满一天 |
| `buildUploads` 一直是 `PROCESSING`，文件是 `COMPLETE` | 已送达，但处理卡住 | 用同一 bundle ID 的最小 App 二分排查 |
| 删除返回 `409 STATE_ERROR.INVALID_STATE` | 处理中的上传无法取消 | 别管它，用新构建号重新上传 |
| 账号下所有 App 都卡住 | 协议、故障，或所有 App 共有的改动 | 依次查看商务、系统状态、改了什么 |
| 只有最近改过的 App 卡住 | 二进制文件里的某样东西 | 对那次改动二分排查 |
| `ITMS-90035` "Code object is not signed at all" | 嵌套 bundle 没签名 | 给它们签名，App Store 构建用 Apple Distribution |
| 新的 bundle ID 也卡住 | 问题跟着二进制走 | 别再换记录，开始二分排查 |
| TestFlight 构建替换了开发版 | TestFlight 的构建号更高 | 提高本地构建号 |

## 安全

- **`.p8` 密钥不要放进仓库，也不要贴进聊天。** 脚本里只指向路径，在 `.gitignore` 里加上 `*.p8`。
- **发帖前把 ID 打码。** 工单 ID、Feedback 编号和 App ID 没必要公开。上面的截图我都打了码。
- **探测构建也是真构建。** 用真实 bundle ID 上传的最小 App 可以被加到 TestFlight。别给它加测试员，也别提交审核。
- **别带着开发身份发布。** 检查 App Store 构建里每个嵌套 bundle 是用哪个证书签的：对每个 `.bundle` 和 `.framework` 运行 `codesign -dvv`。

## 如果你让 AI 助手来做

二分排查很适合交给 AI 助手，因为它枯燥又要求精确：

- 给它最小的 `project.yml`、要逐步加回去的东西清单，再加一条规则：每次上传只改一处，每次用新的构建号。
- 让它用 `altool` 和 API 密钥参数上传，再用上面的脚本轮询 `buildUploads`。
- 让它每个构建结束后更新结果表，格式和我的一样。
- 告诉它一旦两半都失败就立刻停下来汇报，因为这说明要看两者共有的东西。
- 把密钥路径放在环境变量里，这样它永远不会打印出密钥。

## 让助手来测试

```text
My App Store Connect builds are stuck in Processing. In this repo:
1) List what changed in the Xcode project, resources and signing since the git
   tag <last-good-tag>. 2) Archive and export the app, then list the top level of
   the .app inside the .ipa with unzip -l, and flag any folder whose name matches
   an .ipa packaging folder (Payload, payload, Symbols, SwiftSupport).
3) Run codesign -dvv on every .bundle and .framework inside the .app and report
   which certificate signed each one. 4) Don't upload anything. Report each step
   as OK or the exact problem.
```

## 常见问题

### App Store Connect 处理一般要多久？

通常几分钟。我的小测试构建同一天用了 3 到 15 分钟。Apple 没有公布上限，它的 [Upload builds](https://developer.apple.com/help/app-store-connect/manage-builds/upload-builds) 页面只说处理完成后会发邮件。等满一天还没邮件，就当它卡住了。

### 为什么显示上传成功，TestFlight 里却一直没有构建？

上传和处理是两个独立的步骤。"Upload succeeded" 只表示 Apple 收到了文件。查一下 `GET /v1/apps/{id}/buildUploads`：如果状态一直是 `PROCESSING`，说明文件到了，但处理还没完成。构建只有处理完才会出现在 `/v1/builds`。

### 卡在 Processing 的构建能取消或删除吗？

我没找到办法。通过 API 删除卡住的上传会返回 `409 STATE_ERROR.INVALID_STATE`。直接用更高的构建号上传新构建就行。

### 换新的 bundle ID 能解决构建卡在 Processing 吗？

只有问题出在 App 记录上时才行。如果问题在二进制文件里，新的 bundle ID 会得到同样卡住的构建。我就是这样。

### 一个文件夹名真的能让 App Store Connect 处理卡住吗？

能，Apple 也确认了。App 可执行文件同级有名为 `payload` 的文件夹（大小写不限），处理就会失败，因为 Apple 的处理流程会把它误认为归档的结构。在我这里，哪怕里面只有一个文本文件，每个构建也都卡住；同样的文件放在 `bundle-data` 下，约 4 分钟就处理完了。

### Apple Developer Support 会帮我找到原因吗？

最终也许会。那十天里，Support 没能指出原因，Feedback Assistant 也以无法诊断为由关闭了我的报告。在我自己修好几天之后，Apple 的 App Store 团队才发邮件告诉我确切原因。所以还是要联系他们，但同时自己开始二分排查；自己排查可能比等回复更快。

## 下一步

如果你的构建现在就卡着，今天就做第 0 步，别等到第十天。想用脚本上传和查状态，读[用 API 自动化 App Store Connect](/blogs/launch-ios-app-app-store-connect-api-agent)；做最小探测 App，看[如何让 AI 编程助手用 XcodeGen 管理 iOS 项目](/blogs/xcodegen-ai-coding-agent-project-yml)；构建恢复正常后，再看 [TestFlight 使用教程](/blogs/how-to-use-testflight-for-ios-app-testing)。引出这一切的那个文件夹，属于 [Subclip](subclip:inline-asc-processing) iPhone 应用背后的离线渲染器。
