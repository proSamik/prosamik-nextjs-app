export interface Project {
    slug: string;
    title: string;
    type: string;
    description: string;
    problem: string[];
    motivation: string[];
    mistakes: string[];
    learnings: string[];
    achievements: string[];
    projectUrl: string;
    storyLinks?: Array<{
        label: string;
        url: string;
    }>;
    /** Optional product block (downloads, screenshots, features, diagram, install) shown between the hero and the story. */
    product?: ProjectProduct;
}

export interface ProjectImage {
    /** Image URL on the CDN, e.g. https://cdn.prosamik.com/portfolio/projects/mirror-howl/mac-pair.webp */
    src: string;
    width: number;
    height: number;
    alt: string;
}

export interface ProjectProduct {
    tagline: string;
    /** Hero buttons; the first is the primary one. `kind` picks the icon. */
    buttons: Array<{ label: string; url: string; kind: "mac" | "testflight" | "android" | "github" }>;
    /** The product's own icon, used for the project card. */
    icon: ProjectImage;
    screenshots: Array<ProjectImage & { caption: string }>;
    features: Array<{ title: string; text: string }>;
    diagram?: ProjectImage & { caption: string };
    /** Short install steps; `installUrl` points at the full steps in the README. */
    install: string[];
    installUrl: string;
    requirements: string[];
    guides: Array<{ label: string; url: string }>;
    /** For SoftwareApplication structured data. */
    operatingSystem: string;
    downloadUrl: string;
}

// This is the single content source for /projects and /projects/[slug].
// Each array item renders as a separate paragraph on the project story page.
export const projects: Project[] = [
    {
        slug: "rankizz",
        title: "Rankizz",
        type: "Web App, Chrome & Safari Extension",
        description: "Affordable SEO, AI search, social discovery, and analytics in one workspace",
        problem: [
            "While building Subclip, I tried several marketing methods and SEO stood out because it brought compounding results over time. The problem was that SEO tools such as Ahrefs and Semrush are expensive for beginners, and the return on investment is difficult to justify when someone is only starting out.",
            "Search is also no longer limited to web rankings. People need to understand AI citations and visibility in listicles, Reddit, YouTube, and LinkedIn, while also checking Google Search Console, Bing Webmaster, and Google Analytics. These tools and platforms are usually scattered across separate dashboards.",
        ],
        motivation: [
            "I wanted to bridge that gap for indie hackers, solo founders, and solopreneurs who need useful research before they have the resources to take a large software subscription risk. Rankizz brings data from multiple AI providers and search platforms into one place so users can understand where they are visible and where they need to improve.",
            "I also wanted Rankizz to work with the way people build today. Instead of requiring everyone to live inside another dashboard, the product offers REST API and MCP access so users can build custom workflows and connect SEO and AI-search data to their own agents.",
        ],
        mistakes: [
            "The scope is much larger than a traditional keyword research tool. Combining web search, AI citations, social discovery, analytics, APIs, MCP access, and a browser extension means every part needs clear boundaries and a useful workflow instead of becoming another collection of disconnected reports.",
        ],
        learnings: [
            "Rankizz has reinforced that modern visibility is distributed. Ranking on Google is only one part of being discovered; being mentioned by AI systems and appearing in the platforms those systems learn from can matter just as much.",
            "The product has also made me think more deeply about the difference between collecting data and making it actionable. A common dashboard is useful when it helps someone decide what to research, publish, monitor, or automate next.",
        ],
        achievements: [
            "Rankizz brings web rankings, AI citations, listicle research, Reddit, YouTube, LinkedIn, Search Console, Bing Webmaster, and Google Analytics into a common workspace for people who want a more accessible alternative to expensive enterprise SEO tools.",
            "The free Chrome extension lets users save competitor and inspiration websites for later SEO research. Depending on their preference, those saves can sync to the Rankizz database or stay local on the device.",
            "Rankizz is available as a web app with REST API and MCP access, giving users a way to use the same research inside custom workflows and agent-powered automation.",
        ],
        projectUrl: "https://www.rankizz.com",
        storyLinks: [
            {
                label: "Chrome extension",
                url: "https://chromewebstore.google.com/detail/rankizz-seo-extension/gihmcajchokaobbcbpmdjoafbdlikcfe",
            },
        ],
    },
    {
        slug: "subclip",
        title: "Subclip.app",
        type: "Web, macOS, iOS & Windows App",
        description: "AI video editor for captions, dubbing, transcription, and translation",
        problem: [
            "I was recording a video every day for my YouTube channel, and editing became the part I struggled with most. Adding subtitles took time, yet I could not find a tool that let me generate them without limits. I knew how to build apps by then, so this felt like a problem worth solving. Subclip.app began as my first real attempt at an Electron desktop application.",
        ],
        motivation: [
            "I wanted to build a desktop product that people could buy once and keep using. A local app also meant creators could keep their videos and edits on their own machines instead of uploading everything to another service.",
        ],
        mistakes: [
            "Subclip.app is my longest-running project, so the list of mistakes is long. I expected too much from it before doing enough market research. I also started without a clear distribution strategy, which left me with a poor conversion rate even after putting a huge amount of work into the product.",
            "The biggest mistake was expecting life-changing money from one project. That expectation made every slow period feel worse and pushed me into too many experiments before I understood which part of the product or marketing actually needed attention.",
        ],
        learnings: [
            "This project taught me more about distribution than anything I built before it. I learned what building in public feels like for me, how to post on Reddit without treating every post as promotion, and how SEO and technical SEO work in practice.",
            "I kept pivoting the product instead of limiting it to the first desktop version. Each pivot came with technical and business lessons. There is still a lot I want to document, but the main lesson is that building the product and finding a repeatable way to sell it are two different jobs.",
        ],
        achievements: [
            "Subclip.app became my first full-fledged startup and the longest project I have stayed with. It has made more than $1,100 in total revenue so far. That is a big number for me, even though the business is not profitable yet because I spent a lot on experiments and learning.",
            "The product has also generated recurring revenue. My goal now is to make it self-sustaining and eventually profitable. I do not know whether that will take a few months or another year, but that is what I am working toward.",
        ],
        projectUrl: "https://www.subclip.app",
        storyLinks: [
            {
                label: "YouTube channel",
                url: "https://www.youtube.com/@prosamik",
            },
        ],
    },
    {
        slug: "mirror-howl",
        title: "Mirror Howl",
        type: "Mac, iPhone, iPad & Android app",
        description: "Share and control an iPhone, iPad or Android screen from your Mac, by hand or through AI agents (MCP), like iPhone Mirroring but with the camera still working",
        problem: [
            "Most screen mirroring tools send every frame through the Wi-Fi router, so each frame crosses the air twice and waits in the router's queue behind other traffic. When I measured that path on my own devices, the typical delay was about 1.5 times higher than a direct link and the worst 5% of frames arrived about 4 times later. That shows up as stutter while scrolling.",
            "Seeing the screen was only half of it. I also wanted to click to tap, drag to swipe and type on the Mac keyboard, and on iPhone and iPad that means going through private, undocumented developer services of iOS 27 that Apple can change at any time.",
        ],
        motivation: [
            "I wanted one Mac app for iPhone, iPad and Android: a window for each device, shaped like the device, that I can click and type into, with an MCP server built into the same app so AI agents can take screenshots, read the text on the screen, tap, swipe, type and open apps on a real device. VM MCP Test Lab gives an agent a screen, a mouse and a keyboard inside virtual machines; Mirror Howl gives it real phones and tablets.",
            "I also wanted it to stay local and open. There is no cloud service, no account and no analytics, and the MCP server only listens on the Mac itself. The code is open source under AGPL-3.0 in the GitHub repo, every latest release has ready-made files, and the iPhone and iPad app is in public beta on TestFlight.",
        ],
        mistakes: [
            "Mirror Howl told people to turn on Local Network when the Mac app was simply closed. That sent them to the wrong setting. Now it only blames Local Network when the system reports the real policy error; otherwise it says the Mac was not found and suggests opening Mirror Howl on the Mac, waking it or joining the same Wi-Fi.",
            "For version 0.4.0 I had to move every app to new com.prosamik bundle IDs, and a new ID installs as a new app. The Mac app now copies the old app's paired devices, MCP token and settings at first launch. Sideloading tools re-sign the iPhone and iPad app with a different App Group, so the app now finds its App Group at run time and screen sharing keeps working in sideloaded copies.",
            "On Android, the restricted setting for sideloaded apps silently blocks the accessibility service of an APK installed outside the Play Store, and the accessibility service is how the Mac controls the phone. Nothing failed loudly; control just did not work. The Mac app's message for Android control now covers that case.",
            "Fast touch uses private Apple interfaces, and a Mac app that uses them cannot go on the Mac App Store or even Mac TestFlight. So the Mac app ships as a DMG signed with Developer ID and notarized by Apple, while the iPhone and iPad app goes through TestFlight.",
            "macOS 14 and later may ignore NSApp.activate, so a device waiting for Allow could leave the pairing window hidden behind other apps. The pairing window now floats above other windows while a device waits.",
        ],
        learnings: [
            "Measuring beat guessing. Glass-to-glass numbers showed that the direct peer-to-peer Wi-Fi link (AWDL, the link AirDrop uses) was worth the extra work, and they showed exactly what Android, which has no AWDL, costs by going through the router.",
            "A wrong hint in an error message costs people more than a plain one. I now only show a specific fix when the system has told the app what went wrong.",
            "Shipping outside the App Store has its own rules: notarization for the Mac, beta review for TestFlight, re-signed copies with different IDs for sideloading, and Android's limits on sideloaded apps. Each one needed a change in the app, not just a line in the README.",
        ],
        achievements: [
            "iPhone and iPad stream over the direct link with a glass-to-glass delay of about 18 ms typical and 24 ms for the worst 5% of frames on an iPad Pro 11-inch (M4), and about 21 ms and 29 ms on an iPhone 16, measured over 40 seconds of non-stop swiping. Through the router the same devices measured 24 ms and 98 ms, and 34 ms and 110 ms.",
            "Android has no AWDL, so an Android phone or tablet always streams through the Wi-Fi router. A realme narzo N53 with Android 15 measured about 16 ms typical and about 60 ms worst 5% over UDP (5-second windows: 11 to 18 ms and 51 to 98 ms).",
            "With fast touch, a tap from the Mac reaches an iPhone or iPad in 30 to 32 ms, and fast touch is ready about 1 second after the Mac app starts. On Android, the agent tools for Home took 56 ms and App Switcher 121 ms.",
            "Reconnecting needs no help. After the Mac app is killed, an iPhone or iPad connects again in about 9 to 10 seconds and the screen broadcast keeps going; Android resumes sharing about 5 seconds after the Mac app restarts.",
            "The project has 210 Swift tests. Every latest release ships a notarized Mac DMG, an Android APK and an iPhone and iPad app to sideload.",
        ],
        projectUrl: "https://prosamik.github.io/mirror-howl/",
        storyLinks: [
            { label: "GitHub repo", url: "https://github.com/proSamik/mirror-howl" },
            { label: "TestFlight", url: "https://testflight.apple.com/join/3zDd4t7f" },
            { label: "latest release", url: "https://github.com/proSamik/mirror-howl/releases/latest" },
        ],
        product: {
            tagline: "Share and control your phone or tablet screen from your Mac, by hand or through AI agents. It works like iPhone Mirroring, also for iPad and Android, and the camera keeps working.",
            buttons: [
                { label: "Download for Mac", url: "https://github.com/proSamik/mirror-howl/releases/download/v0.4.0/Mirror-Howl-0.4.0.dmg", kind: "mac" },
                { label: "TestFlight", url: "https://testflight.apple.com/join/3zDd4t7f", kind: "testflight" },
                { label: "Android APK", url: "https://github.com/proSamik/mirror-howl/releases/download/v0.4.0/Mirror-Howl-0.4.0.apk", kind: "android" },
                { label: "GitHub", url: "https://github.com/proSamik/mirror-howl", kind: "github" },
            ],
            icon: { src: "https://cdn.prosamik.com/portfolio/projects/mirror-howl/icon.webp", width: 510, height: 512, alt: "Mirror Howl app icon: a silver wolf howling on a dark background" },
            screenshots: [
                { src: "https://cdn.prosamik.com/portfolio/projects/mirror-howl/mac-ipad-window.webp", width: 1239, height: 900, alt: "The iPad mirrored on the Mac with Calculator open and the toolbar shown: Home, App Switcher, Spotlight, Rotate, Screenshot, Screen or Camera, and more", caption: "iPad mirrored, toolbar shown" },
                { src: "https://cdn.prosamik.com/portfolio/projects/mirror-howl/mac-iphone-window.webp", width: 410, height: 900, alt: "The iPhone mirrored on the Mac in a window shaped like the iPhone, with the Dynamic Island and a slim black bezel", caption: "iPhone mirrored" },
                { src: "https://cdn.prosamik.com/portfolio/projects/mirror-howl/mac-device-list.webp", width: 726, height: 554, alt: "The Mac device list: a paired iPhone, iPad and two Android phones with their state, Webcam, Start or Stop Sharing, and Open", caption: "Mac: the device list" },
                { src: "https://cdn.prosamik.com/portfolio/projects/mirror-howl/mac-pair.webp", width: 920, height: 900, alt: "Pair New Device on the Mac with demo data: the steps, a QR code and a 6-digit code", caption: "Mac: Pair New Device" },
                { src: "https://cdn.prosamik.com/portfolio/projects/mirror-howl/iphone-app.webp", width: 415, height: 900, alt: "The Mirror Howl app on iPhone: the paired Mac, Start Sharing, camera and files", caption: "iPhone app" },
                { src: "https://cdn.prosamik.com/portfolio/projects/mirror-howl/android-app.webp", width: 415, height: 900, alt: "The Android app, paired with a Mac: Start Sharing and the steps to turn on control from the Mac", caption: "Android app" },
            ],
            features: [
                { title: "Live mirror", text: "Each device gets its own window, shaped like the device, at real size. The window turns when the device turns." },
                { title: "Control from the Mac", text: "Click to tap, drag to swipe, hold to long press, and type on the Mac keyboard. With fast touch a tap arrives in about 30 ms." },
                { title: "AI agents", text: "A built-in MCP server lets agents take screenshots, read the text on screen, tap, swipe, type, open apps and send files. Connect Claude Code, Codex, Claude Desktop, Cursor or VS Code with one click." },
                { title: "Camera and webcam", text: "The camera keeps working while you mirror, unlike iPhone Mirroring, and you control it from the Mac. Front, wide, ultra wide and telephoto with manual controls. Pick Mirror Howl Camera in FaceTime, Zoom, OBS or a browser, at 720p or 1080p." },
                { title: "Files and clipboard", text: "Drop files on a device window to send them, send files and photos back, and share the clipboard both ways. Screenshots land in your Mac's screenshot folder." },
                { title: "Easy pairing", text: "Scan the QR code the Mac shows, or check that both screens show the same number, like Bluetooth. A 6-digit code is the fallback." },
                { title: "Android", text: "Android 10 or later: mirroring, control through the app's accessibility service, camera and files. Same Mac app, same protocol. No Developer Mode, USB debugging or adb." },
                { title: "Local only", text: "No cloud service, no account and no analytics. Only devices you pair are accepted." },
            ],
            diagram: { src: "https://cdn.prosamik.com/portfolio/projects/mirror-howl/architecture.webp", width: 1600, height: 937, alt: "Architecture diagram. The iPhone or iPad runs the Mirror Howl app, a broadcast extension, a share extension and the CoreDevice services of iOS 27. The Android phone or tablet runs Mirror Howl for Android with its accessibility service, over the Wi-Fi router. The Mac runs the connection server, the UDP video receiver, hardware decode, one window per device, the input router, fast touch, screen reading, the MCP server and the camera extension. FaceTime, Zoom, OBS and browsers use the camera; AI agents use the MCP server.", caption: "The parts on the iPhone or iPad, on Android, on the Mac, and the other Mac apps that use them." },
            install: [
                "Mac: download the DMG, open it and drag Mirror Howl to Applications.",
                "iPhone or iPad: install TestFlight from the App Store, open the TestFlight link on the device, tap Accept, then Install.",
                "Android: open the APK on the phone and allow installing it, then turn on Mirror Howl in Settings, Accessibility once to control it from the Mac.",
                "Pair: scan the QR code the Mac shows, or check that both screens show the same number, then start sharing.",
            ],
            installUrl: "https://github.com/proSamik/mirror-howl#install",
            requirements: [
                "A Mac with macOS 26 or later.",
                "iPhone or iPad with iOS or iPadOS 26 or later. Mirroring, the camera, the webcam and files work without Developer Mode; control from the Mac and the agent tools need iOS or iPadOS 27 with Developer Mode.",
                "Android phones and tablets with Android 10 or later.",
                "Wi-Fi on for both, on the same network.",
            ],
            guides: [
                { label: "Install guide", url: "https://github.com/proSamik/mirror-howl#install" },
                { label: "Run it yourself", url: "https://github.com/proSamik/mirror-howl#run-it-yourself" },
                { label: "Android setup", url: "https://github.com/proSamik/mirror-howl/blob/main/Android/README.md" },
                { label: "MCP tools for agents", url: "https://github.com/proSamik/mirror-howl/blob/main/docs/mcp-tools.md" },
                { label: "Project website", url: "https://prosamik.github.io/mirror-howl/" },
            ],
            operatingSystem: "macOS 26, iOS 26, iPadOS 26, Android 10",
            downloadUrl: "https://github.com/proSamik/mirror-howl/releases/latest",
        },
    },
    {
        slug: "panda-stream",
        title: "Panda Stream",
        type: "iPad & Mac app",
        description: "Turn an iPad Pro into a live-streaming studio while the Mac only sends its screen",
        problem: [
            "OBS is heavy on a MacBook Air. When coding agents are working, rendering and building on the same machine, with few CPU cores and low RAM there is not much left for the stream, and an OBS stream crashes or lags.",
            "Desktop streaming apps capture, composite, encode and upload all on the same Mac, so the stream competes with the very work I am trying to show.",
        ],
        motivation: [
            "Panda Stream moves the mixing and encoding to the iPad, so the Mac only sends its screen. The iPad becomes the command center: it decodes the Mac feed, adds a USB webcam and mic, builds the scenes in a Metal compositor and goes live on Twitch, YouTube or any RTMPS server.",
            "I also wanted the Mac to stay out of the secrets. The stream key lives in the iPad's Keychain, the Mac sends nothing until an iPad is paired with the same 6-digit code on both screens, and everything between them is encrypted end to end with fresh keys for each session.",
        ],
        mistakes: [
            "I changed the bundle IDs more than once before settling on com.prosamik.pandastream for the iPad and com.prosamik.pandastream.sender for the Mac in 1.2.0. Each change installs as a new app, so anyone upgrading has to allow Screen Recording, pair and enter the stream key again.",
            "The Mac sender crashed when the camera was OBS's virtual camera, because it capped the frame rate on a format that does not support it. It now only caps the frame rate when the format allows it.",
            "A quick iPad reconnect could lose the Mac screen, because capture start and stop ran over each other. They now run one at a time.",
            "The first iPad build was not a native full-screen iPad app, and the monitors flickered. Building it as a native iPad app and rendering into a fresh Metal drawable every frame fixed both.",
        ],
        learnings: [
            "Splitting the work is the real win. The Mac sender used 10 to 28% of one CPU core and about 157 MB while streaming. My estimate for doing everything on the same M2 is about 35 to 60% of one core and about 300 MB. That is an estimate, not a measurement, but it roughly halves the Mac's streaming load.",
            "Apple's media engines change the math. Video encoding and decoding run on them on both devices, so they barely show up as CPU, and both apps leave more than 95% of their device's CPU free.",
            "Keeping the wire protocol in one shared Swift package, StudioKit, means the Mac and iPad apps cannot drift apart. Its loopback test runs hardware encode, encrypted UDP and decode in one process and checks that median latency stays under 80 ms.",
        ],
        achievements: [
            "I ran a 4.5 minute unlisted YouTube test stream with click zoom, the click pulse, the redrawn cursor, follow zoom, the magnifier and scene changes, and it finished with 0 dropped frames.",
            "In the measured test streams the Mac sent its screen at 31 to 50 fps, the Mac to iPad round trip was 9 to 33 ms, and the iPad composited at 30 fps and published 5.5 to 6.5 Mbps over RTMPS.",
            "The whole Metal compositor is one 80-line shader. The iPad app has 66 tests, and the shared StudioKit package has 82 more for the protocol, crypto, transport, codecs and the loopback.",
            "Both apps are free and open source under AGPL-3.0 in the GitHub repo. Every latest release has a notarized Mac DMG and an iPad app to sideload, and the iPad app is in public beta on TestFlight.",
        ],
        projectUrl: "https://prosamik.github.io/panda-stream/",
        storyLinks: [
            { label: "GitHub repo", url: "https://github.com/proSamik/panda-stream" },
            { label: "TestFlight", url: "https://testflight.apple.com/join/Yv1tAyzA" },
            { label: "latest release", url: "https://github.com/proSamik/panda-stream/releases/latest" },
        ],
        product: {
            tagline: "Two apps. The Mac captures and sends. The iPad is the command center where every input is mixed and the stream goes out.",
            buttons: [
                { label: "Download for Mac", url: "https://github.com/proSamik/panda-stream/releases/download/v1.2.0/Panda-Stream-Sender-1.2.0.dmg", kind: "mac" },
                { label: "TestFlight", url: "https://testflight.apple.com/join/Yv1tAyzA", kind: "testflight" },
                { label: "GitHub", url: "https://github.com/proSamik/panda-stream", kind: "github" },
            ],
            icon: { src: "https://cdn.prosamik.com/portfolio/projects/panda-stream/icon.webp", width: 512, height: 512, alt: "Panda Stream app icon: a panda peeking over an iPad, holding a microphone" },
            screenshots: [
                { src: "https://cdn.prosamik.com/portfolio/projects/panda-stream/ipad-studio.webp", width: 1306, height: 900, alt: "Panda Stream on iPad: the Mac screen and camera on the left, the Stream Preview with the camera bubble on the right, scene buttons below", caption: "The iPad studio: inputs on the left, the Stream Preview on the right" },
                { src: "https://cdn.prosamik.com/portfolio/projects/panda-stream/scenes.webp", width: 1306, height: 900, alt: "The Side by Side scene: the Mac screen and the camera next to each other in the Stream Preview", caption: "Scenes: Screen, Screen + Cam, Camera, Side by Side, Be Right Back" },
                { src: "https://cdn.prosamik.com/portfolio/projects/panda-stream/live.webp", width: 1306, height: 900, alt: "Live: the timer, bitrate and dropped frames next to the End button, and a red Stream Preview", caption: "Live, with the timer, bitrate and dropped frames" },
                { src: "https://cdn.prosamik.com/portfolio/projects/panda-stream/mac-sender.webp", width: 460, height: 598, alt: "Panda Stream Sender on the Mac in Light mode: streaming to the iPad, Screen Recording allowed, one trusted iPad", caption: "Panda Stream Sender runs on the Mac" },
                { src: "https://cdn.prosamik.com/portfolio/projects/panda-stream/pairing.webp", width: 460, height: 583, alt: "The Mac asks whether the iPad may see the screen and shows a six-digit pairing code to compare with the iPad", caption: "Pair once: allow the iPad if both show the same code" },
                { src: "https://cdn.prosamik.com/portfolio/projects/panda-stream/settings.webp", width: 1306, height: 900, alt: "Settings on the iPad: stream key kept in the Keychain, the destination server and the connected Mac", caption: "Settings: stream destination and Mac options" },
            ],
            features: [
                { title: "Mac screen to iPad", text: "Panda Stream Sender captures a display, one window, or a display with chosen apps hidden, plus the Mac's system audio." },
                { title: "Cameras and mics", text: "Use the Mac's camera and microphone, including a USB webcam or an iPhone with Continuity Camera. The iPad can also take a USB webcam such as a DJI Osmo Pocket." },
                { title: "Scenes", text: "Screen, Screen + Cam, Camera, Side by Side and Be Right Back, with crossfades. Tap a scene button to cut." },
                { title: "Auto zoom and cursor", text: "Click zoom, follow zoom and a magnifier. The cursor is redrawn on the iPad, with a pulse on clicks." },
                { title: "Audio mixer", text: "Mix the iPad mic, the Mac mic and Mac audio, with a lip-sync offset." },
                { title: "Go live", text: "Stream to Twitch, YouTube or any RTMPS server. Your stream key stays in the iPad's Keychain." },
                { title: "Live chat", text: "See your Twitch chat, or your YouTube chat with your own API key, in a panel only you see." },
                { title: "Light on the Mac", text: "The Mac never composites. In tests the sender used 10 to 28% of one CPU core while streaming." },
            ],
            diagram: { src: "https://cdn.prosamik.com/portfolio/projects/panda-stream/architecture.webp", width: 1600, height: 541, alt: "Architecture diagram. The MacBook runs Panda Stream Sender: screen capture, system audio, the Mac camera and microphone, and clicks and cursor go to a hardware encoder and are encrypted per session. Encrypted UDP media and a TCP control channel go to the iPad. The iPad Pro runs Panda Stream: decrypt and hardware decode, USB camera and mic, audio mixer, Metal compositor, H.264 and AAC encode and the RTMPS publisher. The output goes to Twitch, YouTube or any RTMPS server, and live chat comes back.", caption: "From the Mac, through the iPad, to the live platforms." },
            install: [
                "Mac: download the DMG, drag Panda Stream Sender to Applications and open it. It lives in the menu bar.",
                "Allow Screen Recording when macOS asks, then quit and reopen the app.",
                "iPad: install TestFlight from the App Store, open the TestFlight link on the iPad, tap Accept, then Install.",
                "Pair: on the iPad tap Mac and choose your Mac, check that the code matches, then paste your stream key in Settings and tap Go Live.",
            ],
            installUrl: "https://github.com/proSamik/panda-stream#download",
            requirements: [
                "A Mac with Apple silicon and macOS 14 or later.",
                "An iPad with iPadOS 17 or later. An iPad Pro with USB-C is recommended so you can plug in a webcam.",
                "Both on the same Wi-Fi.",
                "A stream key for Twitch or YouTube, or any RTMPS server.",
            ],
            guides: [
                { label: "Download and install", url: "https://github.com/proSamik/panda-stream#download" },
                { label: "Run it yourself", url: "https://github.com/proSamik/panda-stream#run-it-yourself" },
                { label: "YouTube sign-in with your own Google client", url: "https://github.com/proSamik/panda-stream#youtube-sign-in-with-your-own-google-client" },
                { label: "Security", url: "https://github.com/proSamik/panda-stream/blob/main/SECURITY.md" },
                { label: "Project website", url: "https://prosamik.github.io/panda-stream/" },
            ],
            operatingSystem: "macOS 14, iPadOS 17",
            downloadUrl: "https://github.com/proSamik/panda-stream/releases/latest",
        },
    },
    {
        slug: "vm-mcp-test-lab",
        title: "VM MCP Test Lab",
        type: "Guides & Setup",
        description: "Letting an AI agent on my Mac drive Windows, Linux, and macOS virtual machines to test desktop apps",
        problem: [
            "I build on a Mac, but the apps I ship also have to work on Windows and Linux. Testing by hand meant booting a VM, clicking through the same flow again, and hoping I remembered every step. I wanted an AI agent on my Mac to do that clicking for me inside a virtual machine.",
        ],
        motivation: [
            "MCP servers can give an agent a screen, a mouse, and a keyboard. If one runs inside a UTM virtual machine and the agent connects to it over the network, the agent can launch an app, follow a test script, and report what it saw. I started with Windows because that was the gap in my own testing, then researched the Linux and macOS equivalents.",
            "I am also writing the whole thing down as a series of guides, with the exact commands and the errors I hit, because most of what I found was scattered across issue threads. The Windows MCP server guide is the starting point, and every guide also has a Markdown version so other agents can read it.",
        ],
        mistakes: [
            "I assumed the install would be one command. The default Python version tried to build packages from source on Windows ARM and failed, then a second package failed for lack of the C++ linker. Pinning Python 3.12 and skipping the source build of one dependency fixed it, but it took about an hour of failed builds to find that out.",
            "I also tried to SSH into the Windows VM and found that the OpenSSH Server feature was not installed and its download sat on a progress bar for a long time. I should have checked that Windows could reach Windows Update before blaming the command.",
        ],
        learnings: [
            "Running the MCP server as a scheduled task that starts at login is what turns this from a demo into something I can rely on. Before that, the whole setup depended on a PowerShell window staying open.",
            "An agent with control of a desktop is as powerful as it sounds. The server I ran has no authentication, so the network is the only protection. The guides tell readers to keep the VM on UTM's shared network, take a snapshot before a test run, use a throwaway account, and never forward the port.",
        ],
        achievements: [
            "The Windows setup works end to end: a Windows 11 VM on my Mac runs a Windows MCP server at login, and the Mac can reach its MCP endpoint over the local network.",
            "The Linux and macOS guides are researched from upstream documentation and I say so in each one; I have not run those setups yet. The guides cover the Windows MCP server, the Linux MCP server, the macOS MCP server, UTM and virtual machine test automation, SSH, RDP, and VNC versus RDP.",
        ],
        projectUrl: "https://www.prosamik.com/blogs",
        storyLinks: [
            { label: "Windows MCP server guide", url: "/blogs/windows-mcp-server-for-mac-utm-vm" },
            { label: "Linux MCP server", url: "/blogs/linux-mcp-server-ubuntu-desktop-control" },
            { label: "macOS MCP server", url: "/blogs/macos-mcp-server-computer-use" },
        ],
    },
    {
        slug: "track-bad-habits",
        title: "Track Bad Habits",
        type: "iOS App",
        description: "Log slip-ups, understand your triggers, and stay accountable with streaks and widgets",
        problem: [
            "Consistent Tracker helped me see the work I was doing regularly. I wanted the opposite kind of tool for habits I was trying to stop. My idea was to record the bad habits honestly and use accountability to make those patterns harder to ignore.",
        ],
        motivation: [
            "I already had a way to track positive consistency, so building Track Bad Habits felt like the next step. This time I did not want another web app. I wanted to build a native iOS application in Swift and use the project to learn how an Apple app works from development to release.",
        ],
        mistakes: [
            "FreeScreenshot was my first macOS app, and I did not want to repeat the same mistakes on iOS. I spent time learning SwiftUI and understanding the structure of the app before asking AI to help me build it.",
            "I still made the backend more complicated than it needed to be. I added a paywall and used Supabase with PostgreSQL when a simpler local-first setup may have been enough for the first version.",
        ],
        learnings: [
            "The biggest learning was the release process. I learned how App Store Connect works, how to prepare a build for review, and what it takes to get an iOS app approved. The process has a lot of steps, but I was able to work through all of them.",
        ],
        achievements: [
            "Track Bad Habits was the first app of any kind that I officially launched on an app store. I had built Android apps before, but I never published one on the Play Store. Seeing an app from my own phone become available to other people through the App Store felt like a real achievement.",
        ],
        projectUrl: "https://apps.apple.com/in/app/track-bad-habits/id6756222875",
    },
    {
        slug: "mapyourideas",
        title: "mapyourideas.com",
        type: "Web App",
        description: "AI powered brainstorming and mind mapping app",
        problem: [
            "After building several connected tools, I wanted one place where I could map what I wanted to do, what I did not want to do, and how different ideas related to each other. I could not find a workflow that matched the way my mind moved between ideas.",
        ],
        motivation: [
            "I wanted to build something like Miro, but with AI doing more of the work. The AI would help create the graph, shape the flow, and turn a rough thought into something structured. mapyourideas.com was my first product with AI built directly into the core experience.",
        ],
        mistakes: [
            "Because this was my first AI product, I made several rookie mistakes. I built around WebSockets even though I did not need them, then discovered that the approach did not fit a serverless Vercel deployment. I also did not know that AI providers already supported streaming, so I made the response flow much harder than it needed to be.",
            "I built something close to my own AI SDK before I understood the existing options. I was also new to React Flow, which led to some messy workarounds. When I listed the product for sale, I was learning the payment and listing process at the same time, including how to use Creem as the payment provider.",
        ],
        learnings: [
            "The technical execution was difficult, but the more important lesson came from distribution. I had more courage when I launched this product. I posted about it on Threads, which I had never treated as a sales channel, and that post brought me a customer.",
            "The positioning did more work than a generic mind-map pitch would have done. Instead of saying that I had built another flowchart tool, I described it as a combination of Google Docs, ChatGPT, and Miro. A map could become a document, and the AI could help shape both. That explanation connected with at least one person, and I believe it could have become a proper business if I had continued.",
        ],
        achievements: [
            "mapyourideas.com gave me my first software sale. The customer stayed for four months. I made about $36 in total and received roughly $28 after fees. One paying user did not make it a profitable business, but it proved that someone was willing to pay for an idea I had built.",
            "Even after I shut down the backend and frontend, people still visited the site and emailed me. I did not understand the potential of SEO at the time, so I never doubled down on it. Looking back, the positioning and continued interest showed that the idea had more potential than I gave it credit for.",
        ],
        projectUrl: "https://github.com/proSamik/mapyourideas",
    },
    {
        slug: "freescreenshot",
        title: "FreeScreenshot",
        type: "macOS App",
        description: "Add beautiful colorful backgrounds to your Mac screenshots",
        problem: [
            "While building Consistent Tracker, I wanted to share screenshots of the product. I noticed that many people used separate tools to add colorful backgrounds and make screenshots easier to share. I decided to build that tool for myself instead of adding another service to my workflow.",
        ],
        motivation: [
            "FreeScreenshot was mainly a learning project. I wanted to find out whether I could build a macOS application with help from AI. It was my first macOS app, and I failed in plenty of ways while figuring it out.",
        ],
        mistakes: [
            "I had experience with Android and web development, but almost none with native macOS development. I went into the project without understanding Swift, app signing, packaging, or how a Mac app should be structured. That made even small decisions harder than they needed to be.",
        ],
        learnings: [
            "The product itself was simple, so I spent more time learning distribution. I posted it on Reddit with a direct title that positioned it as an alternative to an existing screenshot tool. People already understood the old product, so they immediately understood what mine did and wanted to try the open-source alternative.",
            "That launch taught me that distribution can matter more than technical complexity. A tiny MVP can still get attention if people understand the problem and the positioning quickly.",
        ],
        achievements: [
            "I built a working macOS application and learned notarization, code signing, and the differences between builds for Intel and Apple Silicon Macs.",
            "The Reddit post received more than 20,000 visits, and the YouTube video received roughly 200 to 300 views. I also saw conversions. If I had made the app paid, some people may have bought it, but my goal at the time was to release the idea, test the response, and learn. That part worked better than I expected.",
        ],
        projectUrl: "https://github.com/proSamik/freescreenshot",
        storyLinks: [
            {
                label: "posted it on Reddit",
                url: "https://www.reddit.com/r/macapps/comments/1jtpoow/i_have_made_an_opensource_alternative_to/",
            },
        ],
    },
    {
        slug: "githubme",
        title: "githubme.com",
        type: "Web App",
        description: "Convert any GitHub README into a readable article format",
        problem: [
            "I was nearly finished with prosamik.com when I ran into the question of how I would publish blogs. I had previously worked at a WordPress company, so I understood what a CMS did, but I did not know that tools such as Payload CMS already worked well with Next.js. Building my own CMS felt like the obvious solution at the time.",
            "I did not want to build and maintain a full backend just to store articles. I also wanted version control for every post. GitHub already handled storage and version history through README and Markdown files, so I used GitHub as the CMS and rendered those files inside the prosamik.com interface.",
        ],
        motivation: [
            "Once the idea worked for my portfolio, I wanted to make it useful for anyone with a public GitHub README but no personal website. The rule was simple: replace github.com with githubme.com in a repository or Markdown URL, and the same content would open as a cleaner reading page.",
        ],
        mistakes: [
            "My first mistake was not researching the CMS options that already existed for Next.js. Payload CMS and other maintained tools already solved the publishing problem. I jumped straight into building because the idea felt exciting.",
            "I also assumed that many people wanted to beautify README pages without validating that demand. It was an impulsive product decision, and I built the solution before checking whether enough users cared about the problem.",
        ],
        learnings: [
            "githubme.com taught me how to build a landing page that looked much better than my earlier work. On the technical side, I learned how GitHub content and APIs worked, how to connect the frontend and backend directly, and how to proxy requests when the browser could not call a source as expected.",
            "The project had more parsing and rendering logic behind it than the simple URL trick suggested. I became better at building, but I was still focused more on implementation than distribution or understanding what users wanted.",
        ],
        achievements: [
            "The final product could render a README through my own domain by identifying the repository and Markdown file from the URL. It also supported YouTube embeds, which GitHub README pages do not render directly.",
            "A developer could use githubme.com as the public landing page for a project without building a separate site. That was the most useful part of the experiment, even though I did not turn it into a larger business.",
        ],
        projectUrl: "https://github.com/proSamik/githubme",
    },
    {
        slug: "consistency-tracker",
        title: "Consistent Tracker",
        type: "Web App",
        description: "Track your consistency across GitHub, Twitter, Instagram, and YouTube",
        problem: [
            "When I work steadily but do not see immediate results, it is easy to feel as if the effort is going nowhere. GitHub already gave me a contribution graph for coding, but I had nothing similar for posting YouTube videos or staying consistent on Twitter and other platforms.",
            "I wanted a public view of that effort. If I could see the days adding up, I thought it would be easier to stay motivated even before the results arrived.",
        ],
        motivation: [
            "I could not find the exact tracker I wanted, so I built Consistent Tracker. I believed the same idea could help indie hackers and video creators who wanted a visible record of the work they were doing every day.",
        ],
        mistakes: [
            "I built the tool mainly for myself and stopped before making it production ready for other users. I published a landing page, and Google started ranking it for searches such as consistency tracker, but there was no complete product behind that demand.",
            "Because I never finished the production experience, I could not learn whether the search traffic would have turned into users or sales.",
        ],
        learnings: [
            "Tracking public activity across platforms was harder than I expected. Some platforms did not expose enough data without account authentication. I did not yet understand the scraping tools I could use for public accounts, while private account data required a proper connection and user dashboard.",
            "YouTube taught me a particularly useful lesson about dates and time zones. I lived in IST, the server ran in the United States, and parts of the tracker calculated activity in UTC. A post near midnight could appear on the wrong day unless I stored and displayed dates in the user's local time.",
        ],
        achievements: [
            "I used Consistent Tracker to record 180 days of posting YouTube videos. Some platforms already had their own contribution-style views, but I built the YouTube tracker myself, checked it daily, and maintained the streak.",
            "Seeing the final record made the effort feel real. The project did what I originally needed it to do, even though I did not finish turning it into a product for everyone else.",
        ],
        projectUrl: "https://github.com/proSamik/consistency-tracker-calendar",
    },
    {
        slug: "tweet-copier",
        title: "Tweet Copier",
        type: "Chrome Extension",
        description: "Save tweets and threads with one click in text format for analysis and inspiration",
        problem: [
            "I often saved inspiration from Twitter, but selecting and copying a full tweet with a mouse was annoying. Threads were popular at the time, and copying an entire thread made the process even more tedious.",
        ],
        motivation: [
            "I had never built a Chrome extension. AI tools had become good enough to help, and I was already using Cursor, so I decided to make a small extension that added a copy button directly to Twitter. It would copy one tweet or collect a complete thread in a reusable text format.",
        ],
        mistakes: [
            "I built the extension with plain HTML, CSS, and JavaScript. That worked, but I wish I had used a framework such as Plasmo. The project would have taught me a more maintainable extension workflow instead of only the lowest-level pieces.",
        ],
        learnings: [
            "I learned how Chrome extensions are structured, how they interact with an existing website, and how to debug code that runs inside another product's interface. By the end, I knew I could build a useful browser extension with help from AI.",
        ],
        achievements: [
            "I finished and released the code through GitHub. I did not publish Tweet Copier in the Chrome Web Store because it required a developer fee. Looking back, paying the fee may have been worthwhile, especially because I plan to build more extensions.",
            "The project also gave me another repository to maintain properly and a working base I could reuse for future browser-extension ideas.",
        ],
        projectUrl: "https://github.com/proSamik/a-tweet-copier",
    },
    {
        slug: "onlinedb",
        title: "OnlineDB",
        type: "Web App",
        description: "Connect localhost or serverless databases to view and edit data easily",
        problem: [
            "While building githubme.com, I struggled to inspect records in my local PostgreSQL database. I wanted to paste a database URL into a public-facing interface and view its tables, whether the database was local or hosted through a provider such as Supabase or Neon.",
        ],
        motivation: [
            "The honest motivation was that I wanted to make money from the project. I also wanted an easier way to inspect local PostgreSQL data without writing a custom query every time. I did not know about Drizzle Studio yet, so a browser-based database viewer seemed like a useful product.",
            "I also had no idea how payments or most of the business side worked. I decided to build the tool first and find out whether anyone would pay for it.",
        ],
        mistakes: [
            "The first mistake was familiar: I did not research the existing options well enough. Drizzle Studio already made it easy to inspect a local database.",
            "I also misunderstood what a deployed web app could reach. A server running on Vercel or elsewhere cannot connect directly to a database on a user's localhost. Exposing it required a tunnel such as ngrok, and an HTTPS tunnel was not enough for PostgreSQL. I needed TCP forwarding, which was limited on the free ngrok plan. Asking someone to pay ngrok and then pay me just to view a local database made the product difficult to justify.",
        ],
        learnings: [
            "The failure taught me the difference between HTTP, HTTPS, and TCP connections, and what it means to expose a local port to the web. I also learned how the same problem changes when the database is on a VPS instead of a local machine.",
            "I learned more about databases, how to build a usable table interface, and how commands could run behind the UI. This was also the project that introduced me to Drizzle.",
        ],
        achievements: [
            "I completed a technically complicated project from beginning to end. I was able to expose my local database through a TCP connection and inspect it from a web interface.",
            "It did not become a viable business, but making that connection work was still an achievement. The finished experiment taught me far more than the original idea suggested.",
        ],
        projectUrl: "https://github.com/proSamik/database-viewer-in-web",
    },
    {
        slug: "prosamik",
        title: "prosamik.com",
        type: "Web App",
        description: "Personal site and product portfolio",
        problem: [
            "I came from Android development and had a solid coding background, but I did not know web development. Next.js was popular, so learning it looked like a practical way to understand how modern web applications worked.",
            "The usual beginner problem was deciding what to build. I did not want to follow a tutorial and copy someone else's project, so I chose something I genuinely needed: this portfolio website.",
        ],
        motivation: [
            "Every developer needs a portfolio. When I started my indie-hacking journey, I also wanted a record of the work behind it. If the journey did not succeed as a business, I would still have a place that showed what I had built and how hard I had worked.",
            "I wanted a future employer, collaborator, or customer to look at prosamik.com and understand that I could follow through on what I said. At that point, building the portfolio as a Next.js application felt like the right first step.",
        ],
        mistakes: [
            "My first mistake was choosing complexity because I wanted the project to feel technically challenging. I had heard a lot about Go concurrency, so I decided to build a microservices architecture with a Next.js frontend and a Go backend. A portfolio did not need that architecture.",
            "I did not yet know how to connect a frontend and backend properly. I learned by asking ChatGPT questions, putting the answers into code, reading the errors, and trying again. I was not using Codex or Claude at the time. ChatGPT was less capable than today's tools, but the slower process forced me to see many of the bugs and decisions a developer normally handles.",
        ],
        learnings: [
            "Building prosamik.com taught me how a frontend and backend communicate. I learned how to deploy the frontend on Vercel and the backend on Railway, including how to Dockerize the backend and understand what the container was doing.",
            "I also worked through OAuth and SMTP email sending for the first time. None of those pieces were extraordinary on their own, but doing them from scratch through conversation with ChatGPT gave me a working picture of how a complete web application fits together.",
        ],
        achievements: [
            "The main achievement was learning how to code with AI without giving up the technical thinking. My previous coding experience helped me understand what was happening behind the generated code, which made my prompts more precise.",
            "As I built more of the application, my knowledge improved and so did the questions I asked. prosamik.com became both a portfolio and the project that taught me how much better AI-assisted development works when the person prompting still understands the system.",
        ],
        projectUrl: "https://www.prosamik.com",
    },
];

export function getProjectBySlug(slug: string) {
    return projects.find((project) => project.slug === slug);
}
