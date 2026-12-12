import type { ProjectTranslation } from '../types';

export const projectsZh: Record<string, ProjectTranslation> = {
    rankizz: {
        type: "网页应用、Chrome 和 Safari 扩展",
        description: "把实惠的 SEO、AI 搜索、社交发现和数据分析放进同一个工作台",
        problem: [
            "做 Subclip 的时候，我试过好几种营销方式，SEO 最突出，因为它的效果会随着时间不断累积。问题是 Ahrefs、Semrush 这类 SEO 工具对新手来说太贵了，刚起步的人很难说服自己这笔投入值得。",
            "而且搜索早就不只是网页排名了。大家需要了解自己在 AI 引用里的情况，以及在榜单文章、Reddit、YouTube 和 LinkedIn 上的可见度，同时还要看 Google Search Console、Bing Webmaster 和 Google Analytics。这些工具和平台通常分散在各自独立的后台里。",
        ],
        motivation: [
            "我想为独立开发者、单人创始人和个体创业者填上这个缺口。他们在有能力承担一笔大额软件订阅的风险之前，就需要有用的调研数据。Rankizz 把多家 AI 服务商和搜索平台的数据汇总到一个地方，让用户知道自己在哪里能被看到、在哪里还需要改进。",
            "我也希望 Rankizz 适应现在大家做东西的方式。与其让所有人都待在又一个后台里，产品提供了 REST API 和 MCP 接入，用户可以搭建自己的工作流，把 SEO 和 AI 搜索数据接到自己的智能体上。",
        ],
        mistakes: [
            "它的范围比传统的关键词调研工具大得多。把网页搜索、AI 引用、社交发现、数据分析、API、MCP 接入和浏览器扩展放在一起，意味着每一部分都需要清晰的边界和真正有用的工作流，否则就会变成又一堆互不相连的报告。",
        ],
        learnings: [
            "Rankizz 让我更确定，现在的可见度是分散的。在 Google 上有排名只是被发现的一部分；被 AI 系统提到、出现在这些系统学习的平台上，可能同样重要。",
            "这个产品也让我更认真地思考收集数据和让数据可执行之间的区别。一个统一的后台只有在能帮人决定下一步该调研、发布、监控或自动化什么的时候，才真正有用。",
        ],
        achievements: [
            "Rankizz 把网页排名、AI 引用、榜单文章调研、Reddit、YouTube、LinkedIn、Search Console、Bing Webmaster 和 Google Analytics 汇总到一个统一的工作台，给那些想要一个比昂贵企业级 SEO 工具更容易上手的替代品的人。",
            "免费的 Chrome 扩展可以让用户保存竞争对手和灵感网站，方便之后做 SEO 调研。保存的内容可以按用户的喜好同步到 Rankizz 数据库，或者只留在本地设备上。",
            "Rankizz 是一个带 REST API 和 MCP 接入的网页应用，用户可以在自定义工作流和智能体驱动的自动化里使用同样的调研数据。",
        ],
        storyLinkLabels: ["Chrome 扩展"],
    },
    subclip: {
        type: "网页、macOS、iOS 和 Windows 应用",
        description: "用于字幕、配音、转录和翻译的 AI 视频编辑器",
        problem: [
            "那时我每天都为我的 YouTube 频道录一个视频，剪辑成了最让我头疼的部分。加字幕很费时间，而我又找不到一个能无限制生成字幕的工具。当时我已经会做应用了，所以觉得这是个值得解决的问题。Subclip.app 就这样开始了，它是我第一次真正尝试做 Electron 桌面应用。",
        ],
        motivation: [
            "我想做一个大家买一次就能一直用下去的桌面产品。本地应用也意味着创作者可以把视频和剪辑保留在自己的电脑上，而不用把所有东西都上传到另一个服务。",
        ],
        mistakes: [
            "Subclip.app 是我做得最久的项目，所以犯过的错也很多。在做足市场调研之前，我对它期望太高了。我一开始也没有清晰的分发策略，结果即使在产品上投入了大量工作，转化率依然很差。",
            "最大的错误是指望一个项目就能赚到改变人生的钱。这种期望让每段低迷期都显得更难熬，也让我在搞清楚产品或营销到底哪部分需要关注之前，就做了太多实验。",
        ],
        learnings: [
            "这个项目让我学到的分发知识，比之前做过的任何东西都多。我知道了公开构建对我来说是什么感觉，学会了怎么在 Reddit 上发帖而不是把每个帖子都当成推广，也明白了 SEO 和技术 SEO 在实际中是怎么运作的。",
            "我一直在调整产品方向，而不是停留在最初的桌面版本。每一次转向都带来了技术和商业上的教训。还有很多东西我想记录下来，但最主要的教训是：把产品做出来，和找到一种可重复的方式把它卖出去，是两份不同的工作。",
        ],
        achievements: [
            "Subclip.app 成了我第一个真正意义上的创业项目，也是我坚持最久的项目。到目前为止它总共带来了超过 $1,100 的收入。对我来说这是个不小的数字，虽然因为我在实验和学习上花了很多钱，这门生意还没有盈利。",
            "这个产品也带来了经常性收入。我现在的目标是让它能自给自足，最终实现盈利。我不知道这需要几个月还是再一年，但这就是我正在努力的方向。",
        ],
        storyLinkLabels: ["YouTube 频道"],
    },
    "vm-mcp-test-lab": {
        type: "指南与配置",
        description: "让我 Mac 上的 AI 智能体操控 Windows、Linux 和 macOS 虚拟机来测试桌面应用",
        problem: [
            "我在 Mac 上开发，但我发布的应用也要能在 Windows 和 Linux 上运行。手动测试意味着要启动虚拟机，把同样的流程再点一遍，还得祈祷自己没漏掉哪一步。我希望 Mac 上的 AI 智能体能在虚拟机里替我完成这些点击。",
        ],
        motivation: [
            "MCP 服务器可以给智能体一块屏幕、一个鼠标和一个键盘。如果在 UTM 虚拟机里跑一个 MCP 服务器，再让智能体通过网络连上它，智能体就能启动应用、按测试脚本操作，并汇报它看到了什么。我先从 Windows 开始，因为那是我自己测试中的空缺，然后又研究了 Linux 和 macOS 上对应的方案。",
            "我也把整个过程写成了一系列指南，附上确切的命令和我遇到的报错，因为我找到的大部分资料都散落在各种 issue 讨论里。Windows MCP 服务器指南是起点，而且每篇指南都有一个 Markdown 版本，方便其他智能体阅读。",
        ],
        mistakes: [
            "我以为安装只需要一条命令。结果默认的 Python 版本在 Windows ARM 上尝试从源码构建包并失败了，接着第二个包又因为缺少 C++ 链接器而失败。固定使用 Python 3.12、跳过其中一个依赖的源码构建就解决了，但我花了大约一个小时、经历了好几次构建失败才弄明白。",
            "我还试过用 SSH 连进 Windows 虚拟机，结果发现 OpenSSH Server 功能没装，下载进度条又卡了很久。我本该先确认 Windows 能不能连上 Windows Update，而不是去怪那条命令。",
        ],
        learnings: [
            "把 MCP 服务器设成登录时启动的计划任务，才让它从一个演示变成我真正能依赖的东西。在那之前，整个配置都依赖于一个一直开着的 PowerShell 窗口。",
            "一个能控制桌面的智能体，威力确实和听起来一样大。我跑的那个服务器没有任何身份验证，所以网络是唯一的防护。指南里会提醒读者把虚拟机放在 UTM 的共享网络里、测试前先拍快照、使用一次性账户，并且永远不要做端口转发。",
        ],
        achievements: [
            "Windows 的配置已经端到端跑通了：我 Mac 上的一台 Windows 11 虚拟机在登录时启动 Windows MCP 服务器，Mac 可以通过局域网访问它的 MCP 端点。",
            "Linux 和 macOS 的指南是根据上游文档研究整理的，我在每篇里都说明了这一点；那些配置我还没有亲自跑过。这些指南涵盖 Windows MCP 服务器、Linux MCP 服务器、macOS MCP 服务器、UTM 与虚拟机测试自动化、SSH、RDP，以及 VNC 与 RDP 的对比。",
        ],
        storyLinkLabels: ["Windows MCP 服务器指南", "Linux MCP 服务器", "macOS MCP 服务器"],
    },
    "track-bad-habits": {
        type: "iOS 应用",
        description: "记录每次破戒，了解自己的触发因素，用连续记录和小组件督促自己",
        problem: [
            "Consistent Tracker 帮我看到了自己一直在坚持做的事。对于那些我想戒掉的习惯，我想要一个正好相反的工具。我的想法是诚实地记录坏习惯，用问责的方式让这些模式更难被忽视。",
        ],
        motivation: [
            "我已经有办法记录积极的坚持了，所以做 Track Bad Habits 感觉是顺理成章的下一步。这次我不想再做一个网页应用。我想用 Swift 写一个原生 iOS 应用，借这个项目学习一款 Apple 应用从开发到发布是怎么走完的。",
        ],
        mistakes: [
            "FreeScreenshot 是我的第一个 macOS 应用，我不想在 iOS 上重复同样的错误。所以在让 AI 帮我开发之前，我先花时间学了 SwiftUI，弄懂了应用的结构。",
            "但我还是把后端做得比需要的更复杂。我加了付费墙，还用了 Supabase 和 PostgreSQL，而第一个版本也许用一个更简单的本地优先方案就够了。",
        ],
        learnings: [
            "最大的收获是发布流程。我学会了 App Store Connect 怎么用、怎么准备一个提交审核的构建版本，以及让一个 iOS 应用通过审核需要做些什么。步骤很多，但我全都走完了。",
        ],
        achievements: [
            "Track Bad Habits 是我第一个正式在应用商店上架的应用，不管哪种类型都算。我以前做过 Android 应用，但从没在 Play Store 上发布过。看到一个从我自己手机上诞生的应用，通过 App Store 让别人也能用上，真的很有成就感。",
        ],
    },
    mapyourideas: {
        type: "网页应用",
        description: "AI 驱动的头脑风暴和思维导图应用",
        problem: [
            "做了几个相互关联的工具之后，我想要一个地方，能把我想做的、不想做的，以及不同想法之间的关系都画出来。我找不到一个符合我思维在各种想法之间跳跃方式的工作流。",
        ],
        motivation: [
            "我想做一个类似 Miro 的东西，但让 AI 承担更多工作。AI 会帮忙生成图谱、梳理流程，把一个粗糙的想法变成有结构的东西。mapyourideas.com 是我第一个把 AI 直接放进核心体验的产品。",
        ],
        mistakes: [
            "因为这是我的第一个 AI 产品，我犯了好几个新手错误。我围绕 WebSocket 来搭建，尽管根本不需要它，后来才发现这种做法不适合 Vercel 的 serverless 部署。我也不知道 AI 服务商早就支持流式输出了，所以把响应流程做得比需要的复杂得多。",
            "在了解现有方案之前，我几乎自己写了一个 AI SDK。我也是第一次用 React Flow，结果写出了一些很乱的变通方案。把产品挂出来卖的时候，我也是边做边学付款和上架流程，包括怎么用 Creem 作为支付服务商。",
        ],
        learnings: [
            "技术实现很难，但更重要的教训来自分发。发布这个产品时我更有勇气了。我在 Threads 上发了帖子，我以前从没把它当成销售渠道，结果那条帖子给我带来了一个客户。",
            "定位起到的作用比一句普通的思维导图介绍要大得多。我没有说自己又做了一个流程图工具，而是把它描述成 Google Docs、ChatGPT 和 Miro 的结合体。一张导图可以变成一份文档，AI 可以帮忙塑造这两者。这个说法至少打动了一个人，我相信如果我继续做下去，它本可以成为一门正经生意。",
        ],
        achievements: [
            "mapyourideas.com 给我带来了第一笔软件销售。那位客户用了四个月。我总共赚了大约 $36，扣掉手续费后到手大约 $28。一个付费用户并不能让它成为一门赚钱的生意，但它证明了有人愿意为我做出来的想法付钱。",
            "即使在我关掉后端和前端之后，仍然有人访问这个网站并给我发邮件。当时我不懂 SEO 的潜力，所以从没在这上面加倍投入。回头看，那个定位和持续的关注说明，这个想法的潜力比我当时以为的要大。",
        ],
    },
    freescreenshot: {
        type: "macOS 应用",
        description: "给你的 Mac 截图加上好看的彩色背景",
        problem: [
            "做 Consistent Tracker 的时候，我想分享产品截图。我注意到很多人会用单独的工具给截图加彩色背景，让截图更适合分享。我决定自己做一个这样的工具，而不是在工作流里再加一个服务。",
        ],
        motivation: [
            "FreeScreenshot 主要是一个学习项目。我想看看自己能不能在 AI 的帮助下做出一个 macOS 应用。这是我的第一个 macOS 应用，摸索的过程中我失败了很多次。",
        ],
        mistakes: [
            "我有 Android 和网页开发的经验，但几乎没碰过原生 macOS 开发。我在不懂 Swift、应用签名、打包，也不知道 Mac 应用该怎么组织结构的情况下就开始了这个项目。这让即使是很小的决定也变得比需要的更难。",
        ],
        learnings: [
            "产品本身很简单，所以我花了更多时间学习分发。我在 Reddit 上发了帖，用了一个直白的标题，把它定位成某个现有截图工具的替代品。大家本来就了解那个旧产品，所以立刻明白了我的产品是做什么的，也想试试这个开源替代品。",
            "那次发布让我明白，分发可能比技术复杂度更重要。只要大家能很快理解问题和定位，一个很小的 MVP 也能获得关注。",
        ],
        achievements: [
            "我做出了一个能用的 macOS 应用，学会了公证、代码签名，以及为 Intel 和 Apple Silicon Mac 构建版本的区别。",
            "那条 Reddit 帖子获得了超过 20,000 次访问，YouTube 视频大约有 200 到 300 次观看。我也看到了转化。如果我把应用做成付费的，可能会有人买，但我当时的目标是把想法发布出去、测试反响、从中学习。这部分的效果比我预期的还要好。",
        ],
        storyLinkLabels: ["在 Reddit 上发了帖"],
    },
    githubme: {
        type: "网页应用",
        description: "把任意 GitHub README 转换成易读的文章格式",
        problem: [
            "prosamik.com 快做完的时候，我遇到了一个问题：博客要怎么发布？我之前在一家做 WordPress 的公司工作过，所以知道 CMS 是干什么的，但我不知道像 Payload CMS 这样的工具已经能很好地配合 Next.js 使用。当时自己做一个 CMS 看起来是理所当然的解决办法。",
            "我不想为了存文章就搭建并维护一整套后端。我还希望每篇文章都有版本控制。GitHub 本来就通过 README 和 Markdown 文件处理了存储和版本历史，所以我把 GitHub 当成 CMS，在 prosamik.com 的界面里渲染这些文件。",
        ],
        motivation: [
            "这个想法在我的作品集网站上跑通之后，我想让它对任何有公开 GitHub README、但没有个人网站的人都有用。规则很简单：在仓库或 Markdown 链接里把 github.com 换成 githubme.com，同样的内容就会以更干净的阅读页面打开。",
        ],
        mistakes: [
            "我的第一个错误是没有调研 Next.js 已有的 CMS 方案。Payload CMS 和其他有人维护的工具早就解决了发布问题。因为这个想法让我很兴奋，我直接就开始动手做了。",
            "我还在没有验证需求的情况下，就认定很多人想美化 README 页面。这是一个冲动的产品决定，我在确认有足够多的用户在乎这个问题之前，就把解决方案做出来了。",
        ],
        learnings: [
            "githubme.com 教会了我怎么做一个比以前好看得多的落地页。技术方面，我学会了 GitHub 的内容和 API 是怎么运作的、怎么让前端和后端直接对接，以及在浏览器无法按预期调用某个来源时怎么代理请求。",
            "这个项目背后的解析和渲染逻辑，比那个简单的换链接技巧看起来要多。我在开发上变得更熟练了，但我的注意力仍然更多放在实现上，而不是分发或理解用户想要什么。",
        ],
        achievements: [
            "最终的产品可以从链接里识别出仓库和 Markdown 文件，再通过我自己的域名渲染 README。它还支持 YouTube 嵌入，而 GitHub 的 README 页面不会直接渲染这些。",
            "开发者可以把 githubme.com 当作项目的公开落地页，而不用另外做一个网站。这是这次实验最有用的部分，虽然我没有把它做成更大的生意。",
        ],
    },
    "consistency-tracker": {
        type: "网页应用",
        description: "记录你在 GitHub、Twitter、Instagram 和 YouTube 上的坚持",
        problem: [
            "当我一直在稳定地努力却看不到立竿见影的结果时，很容易觉得这些付出都白费了。写代码有 GitHub 的贡献图，但发 YouTube 视频、在 Twitter 和其他平台上坚持更新，我都没有类似的东西。",
            "我想要一个公开展示这些付出的视图。我觉得如果能看到天数一点点累积起来，即使结果还没到来，也会更容易保持动力。",
        ],
        motivation: [
            "我找不到想要的那种记录工具，所以做了 Consistent Tracker。我相信同样的想法也能帮到那些想要把每天的努力清楚记录下来的独立开发者和视频创作者。",
        ],
        mistakes: [
            "我主要是为自己做的这个工具，在把它做到可以给其他用户正式使用之前就停下了。我发布了一个落地页，Google 也开始在 consistency tracker 这类搜索词上给它排名，但这些需求背后并没有一个完整的产品。",
            "因为我一直没有完成正式版的体验，所以也无从得知这些搜索流量会不会变成用户或销售。",
        ],
        learnings: [
            "跨平台记录公开活动比我预想的难。有些平台在没有账户授权的情况下不提供足够的数据。当时我还不了解可以用来抓取公开账户的工具，而私人账户的数据则需要正规的连接和用户后台。",
            "YouTube 让我在日期和时区上学到了特别有用的一课。我住在 IST 时区，服务器在美国，而记录工具的一部分又按 UTC 计算活动。除非我按用户的本地时间存储和显示日期，否则接近午夜发布的内容可能会被算到错误的那一天。",
        ],
        achievements: [
            "我用 Consistent Tracker 记录了连续 180 天发布 YouTube 视频。有些平台本来就有自己类似贡献图的视图，但 YouTube 的记录工具是我自己做的，我每天检查，保持住了连续记录。",
            "看到最终的记录，让这些付出变得真实起来。这个项目完成了我最初需要它做的事，虽然我没有把它做成一个给所有人用的产品。",
        ],
    },
    "tweet-copier": {
        type: "Chrome 扩展",
        description: "一键把推文和推文串保存为文本，方便分析和获取灵感",
        problem: [
            "我经常从 Twitter 上收集灵感，但用鼠标选中并复制一整条推文很烦人。那时推文串很流行，复制整个推文串就更麻烦了。",
        ],
        motivation: [
            "我从没做过 Chrome 扩展。AI 工具已经好用到能帮上忙了，我当时也在用 Cursor，所以决定做一个小扩展，直接在 Twitter 上加一个复制按钮。它可以复制单条推文，或者把整个推文串整理成可复用的文本格式。",
        ],
        mistakes: [
            "我是用纯 HTML、CSS 和 JavaScript 写的这个扩展。能用，但我真希望当时用了 Plasmo 这样的框架。那样这个项目能教会我一套更好维护的扩展开发流程，而不只是最底层的那些东西。",
        ],
        learnings: [
            "我学会了 Chrome 扩展是怎么组织的、它们怎么和现有网站交互，以及怎么调试运行在别人产品界面里的代码。到最后，我知道自己可以在 AI 的帮助下做出一个有用的浏览器扩展。",
        ],
        achievements: [
            "我完成了这个项目，并通过 GitHub 发布了代码。我没有把 Tweet Copier 上架到 Chrome 应用商店，因为需要交开发者费用。回头看，付这笔钱也许是值得的，尤其是我打算做更多扩展。",
            "这个项目也让我多了一个需要好好维护的仓库，以及一个以后做浏览器扩展时可以复用的基础。",
        ],
    },
    onlinedb: {
        type: "网页应用",
        description: "连接本地或 serverless 数据库，轻松查看和编辑数据",
        problem: [
            "做 githubme.com 的时候，我查看本地 PostgreSQL 数据库里的记录很费劲。我想把数据库链接粘贴到一个公开的界面里，就能看到里面的表，不管数据库是在本地，还是托管在 Supabase 或 Neon 这样的服务商上。",
        ],
        motivation: [
            "说实话，我做这个项目的动机就是想赚钱。我也想要一种更简单的方式查看本地 PostgreSQL 数据，而不用每次都写一条自定义查询。那时我还不知道 Drizzle Studio，所以觉得一个基于浏览器的数据库查看器是个有用的产品。",
            "我对付款和大部分商业方面的事也一无所知。我决定先把工具做出来，再看看有没有人愿意为它付钱。",
        ],
        mistakes: [
            "第一个错误很眼熟：我没有好好调研已有的方案。Drizzle Studio 早就能轻松查看本地数据库了。",
            "我还误解了一个部署好的网页应用能访问到什么。跑在 Vercel 或其他地方的服务器，没法直接连到用户 localhost 上的数据库。要暴露出去就需要 ngrok 这样的隧道，而 HTTPS 隧道对 PostgreSQL 来说不够用。我需要 TCP 转发，而这在 ngrok 免费版里是受限的。让别人先付钱给 ngrok、再付钱给我，只为了看一个本地数据库，这个产品就很难站得住脚了。",
        ],
        learnings: [
            "这次失败让我搞懂了 HTTP、HTTPS 和 TCP 连接的区别，以及把本地端口暴露到网上意味着什么。我也了解到，当数据库在 VPS 上而不是本地机器上时，同样的问题会怎么变化。",
            "我对数据库了解得更多了，学会了怎么做一个好用的表格界面，以及命令是怎么在界面背后执行的。也是这个项目让我认识了 Drizzle。",
        ],
        achievements: [
            "我从头到尾完成了一个技术上很复杂的项目。我成功通过 TCP 连接暴露了本地数据库，并能在网页界面里查看它。",
            "它没有变成一门可行的生意，但让那个连接跑通仍然是一项成就。这个完成了的实验教会我的东西，远比最初的想法多。",
        ],
    },
    prosamik: {
        type: "网页应用",
        description: "个人网站和产品作品集",
        problem: [
            "我是做 Android 开发出身的，编程基础扎实，但不会网页开发。Next.js 很火，所以学它看起来是理解现代网页应用如何运作的一个实际途径。",
            "新手常见的问题是不知道做什么。我不想跟着教程照搬别人的项目，所以选了一个我真正需要的东西：这个作品集网站。",
        ],
        motivation: [
            "每个开发者都需要一个作品集。开始独立开发之路时，我也想把背后的工作记录下来。就算这段旅程在商业上没能成功，我也还有一个地方能展示我做过什么、付出了多少努力。",
            "我希望未来的雇主、合作者或客户看到 prosamik.com 时，能明白我说到做到。那时候，把作品集做成一个 Next.js 应用感觉是正确的第一步。",
        ],
        mistakes: [
            "我的第一个错误是为了让项目显得有技术挑战而选择了复杂度。我听说了很多关于 Go 并发的东西，于是决定搭一个微服务架构，前端用 Next.js，后端用 Go。一个作品集根本不需要这种架构。",
            "那时我还不知道怎么把前端和后端正确地连起来。我的学习方式是问 ChatGPT 问题，把答案写进代码，看报错，再重试。我当时没有用 Codex 或 Claude。ChatGPT 的能力不如现在的工具，但这个更慢的过程逼着我看到了很多开发者通常要处理的 bug 和决策。",
        ],
        learnings: [
            "做 prosamik.com 让我学会了前端和后端是怎么通信的。我学会了把前端部署到 Vercel、后端部署到 Railway，包括怎么把后端 Docker 化，并理解容器在做什么。",
            "我也第一次搞定了 OAuth 和 SMTP 发邮件。这些单独拿出来都不算什么，但通过和 ChatGPT 对话从零做起，让我对一个完整的网页应用是怎么拼起来的有了清楚的认识。",
        ],
        achievements: [
            "最主要的成就是学会了怎么用 AI 写代码，同时不放弃技术思考。我以前的编程经验帮助我理解生成的代码背后发生了什么，这让我的提示词更精准。",
            "随着我把应用做得越来越完整，我的知识增长了，提出的问题也更好了。prosamik.com 既是我的作品集，也是让我明白一件事的项目：当写提示词的人仍然理解整个系统时，AI 辅助开发的效果会好得多。",
        ],
    },
    "mirror-howl": {
        type: "Mac、iPhone、iPad 和 Android 应用",
        description: "在 Mac 上共享并控制 iPhone、iPad 或 Android 屏幕，可手动操作，也可交给 AI 智能体 (MCP)，像 iPhone 镜像一样，但摄像头照常可用",
        problem: [
            "大多数屏幕镜像工具都把每一帧发给 Wi-Fi 路由器，所以每一帧要在空中传两次，还要在路由器的队列里排在其他流量后面。我在自己的设备上测量了这条路径，典型延迟大约是直连的 1.5 倍，最慢的 5% 的帧晚到大约 4 倍。滚动时这就表现为卡顿。",
            "能看到屏幕只是一半。我还想用点击代替轻点、拖动代替滑动，并用 Mac 键盘打字，而在 iPhone 和 iPad 上，这意味着要通过 iOS 27 私有且没有文档的开发者服务，Apple 随时都可能改动它们。",
        ],
        motivation: [
            "我想要一个同时支持 iPhone、iPad 和 Android 的 Mac 应用：每台设备一个窗口，形状和设备一样，可以在里面点击和打字；同一个应用里还内置 MCP 服务器，让 AI 智能体能在真机上截图、读取屏幕上的文字、轻点、滑动、打字和打开应用。VM MCP Test Lab 给智能体的是虚拟机里的屏幕、鼠标和键盘，Mirror Howl 给它的是真正的手机和平板。",
            "我还希望它保持本地和开放。没有云服务、没有账户、没有数据分析，MCP 服务器只在 Mac 本机上监听。代码以 AGPL-3.0 开源，放在 GitHub 仓库里，每个最新版本都有现成的文件，iPhone 和 iPad 应用正在 TestFlight 上公开测试。",
        ],
        mistakes: [
            "Mac 应用只是没打开时，Mirror Howl 却提示用户打开本地网络权限，把人引到了错误的设置。现在只有当系统报告真正的策略错误时，它才会归咎于本地网络；否则它会说没找到 Mac，并建议在 Mac 上打开 Mirror Howl、唤醒 Mac 或连接同一个 Wi-Fi。",
            "在 0.4.0 版本中，我必须把所有应用迁移到新的 com.prosamik bundle ID，而新的 ID 会被当作一个新应用安装。现在 Mac 应用首次启动时会复制旧应用的已配对设备、MCP 令牌和设置。侧载工具会用不同的 App Group 给 iPhone 和 iPad 应用重新签名，所以应用现在会在运行时查找自己的 App Group，侧载的副本也能继续共享屏幕。",
            "在 Android 上，针对侧载应用的受限设置会悄悄拦截从 Play Store 之外安装的 APK 的无障碍服务，而 Mac 正是通过无障碍服务控制手机的。没有任何明显的报错，控制就是不起作用。现在 Mac 应用里关于 Android 控制的提示也涵盖了这种情况。",
            "快速触控用的是 Apple 的私有接口，用了它们的 Mac 应用不能上架 Mac App Store，甚至连 Mac 版 TestFlight 都不行。所以 Mac 应用以 Developer ID 签名、经 Apple 公证的 DMG 形式发布，而 iPhone 和 iPad 应用通过 TestFlight 发布。",
            "macOS 14 及更高版本可能会忽略 NSApp.activate，所以当一台设备在等待 Allow 时，配对窗口可能被挡在其他应用后面。现在设备等待期间，配对窗口会浮在其他窗口之上。",
        ],
        learnings: [
            "测量胜过猜测。端到端（glass-to-glass）的数据表明，直接的点对点 Wi-Fi 连接（AWDL，也就是 AirDrop 用的连接）值得多花这些功夫，也准确显示了没有 AWDL 的 Android 因为要经过路由器而付出的代价。",
            "错误信息里一个错误的提示，比一句平实的提示让人付出更多。现在只有当系统告诉应用到底出了什么问题时，我才显示具体的解决办法。",
            "在 App Store 之外发布有它自己的规则：Mac 要公证，TestFlight 要过测试版审核，侧载要面对用不同 ID 重新签名的副本，Android 对侧载应用也有限制。每一项都需要改应用本身，而不只是在 README 里加一行。",
        ],
        achievements: [
            "iPhone 和 iPad 通过直连传输画面，在 iPad Pro 11-inch (M4) 上，端到端延迟典型约为 18 ms，最慢的 5% 的帧为 24 ms；在 iPhone 16 上约为 21 ms 和 29 ms。这是在连续滑动 40 秒的情况下测得的。经过路由器时，同样的设备分别测得 24 ms 和 98 ms，以及 34 ms 和 110 ms。",
            "Android 没有 AWDL，所以 Android 手机或平板总是经过 Wi-Fi 路由器传输画面。一台运行 Android 15 的 realme narzo N53 通过 UDP 测得典型约 16 ms，最慢的 5% 约 60 ms（以 5 秒为一个区间：11 到 18 ms，以及 51 到 98 ms）。",
            "使用快速触控时，从 Mac 发出的一次轻点在 30 到 32 ms 内到达 iPhone 或 iPad，而且 Mac 应用启动后大约 1 秒快速触控就能用了。在 Android 上，智能体工具执行主屏幕操作用了 56 ms，应用切换器用了 121 ms。",
            "重新连接不需要人插手。Mac 应用被强制退出后，iPhone 或 iPad 大约 9 到 10 秒就会重新连上，屏幕广播也会继续；Android 在 Mac 应用重启约 5 秒后恢复共享。",
            "这个项目有 210 个 Swift 测试。每个最新版本都附带经过公证的 Mac DMG、Android APK，以及可侧载的 iPhone 和 iPad 应用。",
        ],
        storyLinkLabels: [
            "GitHub 仓库",
            "TestFlight",
            "最新版本",
        ],
        product: {
            tagline: "在 Mac 上共享并控制手机或平板的屏幕，可以手动操作，也可以交给 AI 智能体。用法像 iPhone 镜像，同时支持 iPad 和 Android，摄像头也照常可用。",
            buttonLabels: [
                "下载 Mac 版",
                "TestFlight",
                "Android APK",
                "GitHub",
            ],
            iconAlt: "Mirror Howl 应用图标：深色背景上一只正在嚎叫的银色狼",
            screenshots: [
                {
                    alt: "在 Mac 上镜像的 iPad，打开了计算器并显示工具栏：Home、App Switcher、Spotlight、Rotate、Screenshot、Screen or Camera 等",
                    caption: "镜像 iPad，显示工具栏",
                },
                {
                    alt: "在 Mac 上以 iPhone 形状的窗口镜像的 iPhone，带有灵动岛和纤薄的黑色边框",
                    caption: "镜像 iPhone",
                },
                {
                    alt: "Mac 上的设备列表：已配对的 iPhone、iPad 和两台 Android 手机，以及它们的状态、Webcam、Start Sharing 或 Stop Sharing，以及 Open",
                    caption: "Mac：设备列表",
                },
                {
                    alt: "使用演示数据的 Mac 上的 Pair New Device：步骤、二维码和 6 位数字代码",
                    caption: "Mac：Pair New Device",
                },
                {
                    alt: "iPhone 上的 Mirror Howl 应用：已配对的 Mac、Start Sharing、摄像头和文件",
                    caption: "iPhone 应用",
                },
                {
                    alt: "已与 Mac 配对的 Android 应用：Start Sharing 以及开启 Mac 控制的步骤",
                    caption: "Android 应用",
                },
            ],
            features: [
                {
                    title: "实时镜像",
                    text: "每台设备都有自己的窗口，形状和设备一样，按真实尺寸显示。设备旋转时，窗口也跟着旋转。",
                },
                {
                    title: "从 Mac 控制",
                    text: "点击即轻点，拖动即滑动，按住即长按，还能用 Mac 键盘打字。使用快速触控时，一次轻点大约 30 ms 就能到达。",
                },
                {
                    title: "AI 智能体",
                    text: "内置的 MCP 服务器让智能体可以截图、读取屏幕上的文字、轻点、滑动、打字、打开应用和发送文件。一键连接 Claude Code、Codex、Claude Desktop、Cursor 或 VS Code。",
                },
                {
                    title: "摄像头和网络摄像头",
                    text: "与 iPhone 镜像不同，镜像时摄像头照常可用，并可在 Mac 上控制。前置、广角、超广角和长焦，支持手动控制。在 FaceTime、Zoom、OBS 或浏览器中选择 Mirror Howl Camera，可用 720p 或 1080p。",
                },
                {
                    title: "文件和剪贴板",
                    text: "把文件拖到设备窗口上即可发送，也能把文件和照片发回来，剪贴板双向共享。截图会存到 Mac 的截图文件夹里。",
                },
                {
                    title: "轻松配对",
                    text: "扫描 Mac 上显示的二维码，或像蓝牙那样确认两块屏幕显示同一个数字。6 位数字代码作为备用。",
                },
                {
                    title: "Android",
                    text: "Android 10 或更高版本：镜像、通过应用的无障碍服务控制、摄像头和文件。同一个 Mac 应用，同一套协议。无需开发者模式、USB 调试或 adb。",
                },
                {
                    title: "仅限本地",
                    text: "没有云服务、没有账户、没有数据分析。只接受你配对过的设备。",
                },
            ],
            diagram: {
                alt: "架构图。iPhone 或 iPad 上运行 Mirror Howl 应用、广播扩展、共享扩展和 iOS 27 的 CoreDevice 服务。Android 手机或平板上运行 Android 版 Mirror Howl 及其无障碍服务，经过 Wi-Fi 路由器连接。Mac 上运行连接服务器、UDP 视频接收器、硬件解码、每台设备一个窗口、输入路由、快速触控、屏幕读取、MCP 服务器和摄像头扩展。FaceTime、Zoom、OBS 和浏览器使用摄像头，AI 智能体使用 MCP 服务器。",
                caption: "iPhone 或 iPad、Android、Mac 上的各个部分，以及使用它们的其他 Mac 应用。",
            },
            install: [
                "Mac：下载 DMG，打开后把 Mirror Howl 拖到“应用程序”文件夹。",
                "iPhone 或 iPad：从 App Store 安装 TestFlight，在设备上打开 TestFlight 链接，轻点“接受”，然后轻点“安装”。",
                "Android：在手机上打开 APK 并允许安装，然后在“设置”的“无障碍”中开启 Mirror Howl 一次，以便从 Mac 控制它。",
                "配对：扫描 Mac 上显示的二维码，或确认两块屏幕显示同一个数字，然后开始共享。",
            ],
            requirements: [
                "运行 macOS 26 或更高版本的 Mac。",
                "运行 iOS 或 iPadOS 26 或更高版本的 iPhone 或 iPad。镜像、摄像头、网络摄像头和文件无需开发者模式；从 Mac 控制和智能体工具需要开启开发者模式的 iOS 或 iPadOS 27。",
                "运行 Android 10 或更高版本的 Android 手机和平板。",
                "两台设备都打开 Wi-Fi，并连接同一网络。",
            ],
            guideLabels: [
                "安装指南",
                "自己运行",
                "Android 设置",
                "面向智能体的 MCP 工具",
                "项目网站",
            ],
        },
    },
    "panda-stream": {
        type: "iPad 和 Mac 应用",
        description: "把 iPad Pro 变成直播工作室，Mac 只负责发送屏幕",
        problem: [
            "OBS 在 MacBook Air 上很吃力。当编程智能体在同一台机器上工作、渲染和构建时，CPU 核心少、内存小，留给直播的资源所剩无几，OBS 直播就会崩溃或卡顿。",
            "桌面直播应用在同一台 Mac 上完成采集、合成、编码和上传，所以直播会和我想展示的那些工作抢资源。",
        ],
        motivation: [
            "Panda Stream 把混流和编码挪到 iPad 上，Mac 只需发送屏幕。iPad 成为指挥中心：它解码 Mac 的画面，加入 USB 网络摄像头和麦克风，在 Metal 合成器里搭建场景，然后在 Twitch、YouTube 或任意 RTMPS 服务器上开播。",
            "我还希望 Mac 不接触任何机密。推流密钥保存在 iPad 的钥匙串里；在两块屏幕显示相同的 6 位数字代码、完成 iPad 配对之前，Mac 什么都不发送；两者之间的所有数据都经过端到端加密，每次会话都使用新的密钥。",
        ],
        mistakes: [
            "在 1.2.0 定下 iPad 用 com.prosamik.pandastream、Mac 用 com.prosamik.pandastream.sender 之前，我改过不止一次 bundle ID。每次改动都会被当作新应用安装，所以升级的人都得重新允许屏幕录制、重新配对、重新输入推流密钥。",
            "当摄像头是 OBS 的虚拟摄像头时，Mac 发送端会崩溃，因为它在一个不支持限制帧率的格式上限制了帧率。现在只有在格式允许时才会限制帧率。",
            "iPad 快速重连时可能会丢失 Mac 屏幕，因为采集的启动和停止互相重叠了。现在它们一次只运行一个。",
            "第一个 iPad 版本不是原生的全屏 iPad 应用，监视画面还会闪烁。改为构建原生 iPad 应用，并且每一帧都渲染到一个新的 Metal drawable 上之后，两个问题都解决了。",
        ],
        learnings: [
            "拆分工作才是真正的收获。直播时，Mac 发送端占用单个 CPU 核心的 10 到 28%，内存约 157 MB。我估计在同一台 M2 上包揽所有工作，大约要占单个核心的 35 到 60% 和约 300 MB。这是估算而不是测量，但它大致让 Mac 的直播负载减半。",
            "Apple 的媒体引擎改变了这笔账。两台设备上的视频编码和解码都在媒体引擎上运行，所以几乎不体现在 CPU 上，两个应用都让各自设备 95% 以上的 CPU 保持空闲。",
            "把传输协议放在一个共享的 Swift 包 StudioKit 里，意味着 Mac 和 iPad 应用不会各走各的。它的回环测试在一个进程里运行硬件编码、加密 UDP 和解码，并检查延迟中位数保持在 80 ms 以下。",
        ],
        achievements: [
            "我做了一场 4.5 分钟的不公开 YouTube 测试直播，用到了点击缩放、点击脉冲、重绘的光标、跟随缩放、放大镜和场景切换，结束时丢帧数为 0。",
            "在测量过的测试直播中，Mac 以 31 到 50 fps 发送屏幕，Mac 到 iPad 的往返时间为 9 到 33 ms，iPad 以 30 fps 合成，并通过 RTMPS 推送 5.5 到 6.5 Mbps。",
            "整个 Metal 合成器就是一个 80 行的着色器。iPad 应用有 66 个测试，共享的 StudioKit 包还有 82 个，覆盖协议、加密、传输、编解码器和回环。",
            "两个应用都免费，以 AGPL-3.0 开源，放在 GitHub 仓库里。每个最新版本都有经过公证的 Mac DMG 和可侧载的 iPad 应用，iPad 应用正在 TestFlight 上公开测试。",
        ],
        storyLinkLabels: [
            "GitHub 仓库",
            "TestFlight",
            "最新版本",
        ],
        product: {
            tagline: "两个应用。Mac 负责采集和发送。iPad 是指挥中心，所有输入在这里混合，直播也从这里推出。",
            buttonLabels: [
                "下载 Mac 版",
                "TestFlight",
                "GitHub",
            ],
            iconAlt: "Panda Stream 应用图标：一只拿着麦克风、从 iPad 上方探出头的熊猫",
            screenshots: [
                {
                    alt: "iPad 上的 Panda Stream：左边是 Mac 屏幕和摄像头，右边是带摄像头气泡的 Stream Preview，下方是场景按钮",
                    caption: "iPad 工作室：左边是输入，右边是 Stream Preview",
                },
                {
                    alt: "Side by Side 场景：Stream Preview 中 Mac 屏幕和摄像头并排显示",
                    caption: "场景：Screen、Screen + Cam、Camera、Side by Side、Be Right Back",
                },
                {
                    alt: "直播中：End 按钮旁边是计时器、码率和丢帧数，Stream Preview 显示为红色",
                    caption: "直播中，显示计时器、码率和丢帧数",
                },
                {
                    alt: "浅色模式下 Mac 上的 Panda Stream Sender：正在向 iPad 推流，已允许屏幕录制，有一台受信任的 iPad",
                    caption: "Panda Stream Sender 在 Mac 上运行",
                },
                {
                    alt: "Mac 询问是否允许 iPad 查看屏幕，并显示一个 6 位配对代码，用来和 iPad 上的代码比对",
                    caption: "只需配对一次：两边显示相同代码时允许 iPad",
                },
                {
                    alt: "iPad 上的设置：保存在钥匙串里的推流密钥、目标服务器和已连接的 Mac",
                    caption: "设置：推流目标和 Mac 选项",
                },
            ],
            features: [
                {
                    title: "Mac 屏幕到 iPad",
                    text: "Panda Stream Sender 可以采集一个显示器、一个窗口，或隐藏了所选应用的显示器，外加 Mac 的系统音频。",
                },
                {
                    title: "摄像头和麦克风",
                    text: "使用 Mac 的摄像头和麦克风，包括 USB 网络摄像头或通过 Continuity Camera 使用的 iPhone。iPad 也可以接入 USB 网络摄像头，比如 DJI Osmo Pocket。",
                },
                {
                    title: "场景",
                    text: "Screen、Screen + Cam、Camera、Side by Side 和 Be Right Back，带交叉淡化。轻点场景按钮即可切换。",
                },
                {
                    title: "自动缩放和光标",
                    text: "点击缩放、跟随缩放和放大镜。光标在 iPad 上重绘，点击时会有脉冲效果。",
                },
                {
                    title: "音频混音器",
                    text: "混合 iPad 麦克风、Mac 麦克风和 Mac 音频，并可调整音画同步偏移。",
                },
                {
                    title: "开播",
                    text: "推流到 Twitch、YouTube 或任意 RTMPS 服务器。你的推流密钥一直保存在 iPad 的钥匙串里。",
                },
                {
                    title: "直播聊天",
                    text: "在一个只有你能看到的面板里查看 Twitch 聊天，或用你自己的 API 密钥查看 YouTube 聊天。",
                },
                {
                    title: "Mac 负担轻",
                    text: "Mac 从不做合成。测试中，发送端在直播时占用单个 CPU 核心的 10 到 28%。",
                },
            ],
            diagram: {
                alt: "架构图。MacBook 上运行 Panda Stream Sender：屏幕采集、系统音频、Mac 的摄像头和麦克风，以及点击和光标，送入硬件编码器，并按会话加密。加密的 UDP 媒体和一条 TCP 控制通道传到 iPad。iPad Pro 上运行 Panda Stream：解密和硬件解码、USB 摄像头和麦克风、音频混音器、Metal 合成器、H.264 和 AAC 编码以及 RTMPS 推流器。输出送往 Twitch、YouTube 或任意 RTMPS 服务器，直播聊天再传回来。",
                caption: "从 Mac 出发，经过 iPad，到达直播平台。",
            },
            install: [
                "Mac：下载 DMG，把 Panda Stream Sender 拖到“应用程序”文件夹并打开。它常驻在菜单栏里。",
                "macOS 询问时允许屏幕录制，然后退出并重新打开应用。",
                "iPad：从 App Store 安装 TestFlight，在 iPad 上打开 TestFlight 链接，轻点“接受”，然后轻点“安装”。",
                "配对：在 iPad 上轻点 Mac 并选择你的 Mac，确认代码一致，然后在设置中粘贴推流密钥，轻点 Go Live。",
            ],
            requirements: [
                "搭载 Apple 芯片并运行 macOS 14 或更高版本的 Mac。",
                "运行 iPadOS 17 或更高版本的 iPad。推荐使用带 USB-C 的 iPad Pro，方便接入网络摄像头。",
                "两台设备连接同一个 Wi-Fi。",
                "Twitch 或 YouTube 的推流密钥，或任意 RTMPS 服务器的推流密钥。",
            ],
            guideLabels: [
                "下载和安装",
                "自己运行",
                "用你自己的 Google 客户端登录 YouTube",
                "安全",
                "项目网站",
            ],
        },
    },
};
