---
title: Best Ways to Send Files Between Android and Mac Without a Cable
seoTitle: Best Ways to Send Files Between Android and Mac Wirelessly
description: Compare Mirror Howl, LocalSend, Quick Share, KDE Connect and Google Drive for wireless file transfer between Android and Mac, with a measured 200 MB test.
category: Remote access
publishedAt: 2026-12-12T10:42:00+05:30
updatedAt: 2026-12-12T10:42:00+05:30
order: 156
readTime: 13 min
primaryKeyword: transfer files android to mac
keywords: [transfer files android to mac, send files from android to mac wirelessly, android to mac file transfer without cable, localsend android mac, quick share mac, quick share airdrop android, kde connect mac, send files from mac to android, share to mac android, mirror howl files]
related: [best-ways-mirror-control-android-phone-from-mac, best-ways-android-phone-as-webcam-mac, fix-android-restricted-setting-accessibility-sideloaded-app, enable-camera-iphone-mirroring-alternative]
subclipBlurb: Subclip is an AI video editor with a macOS app that can connect MCP servers, so phone videos you move to the Mac can go straight into an edit.
rankizzBlurb: Rankizz tracks whether your Android and Mac how-to guides rank on Google and get cited by AI search, with a web app, REST API and MCP server.
---

To move files between an Android phone and a Mac without a cable, you have three kinds of tools: apps that send directly over your local network (Mirror Howl ([GitHub](https://github.com/proSamik/mirror-howl), [project page](/projects/mirror-howl)), LocalSend, KDE Connect), Google's Quick Share, which can now hand files to AirDrop on some phones, and cloud storage such as Google Drive. Local tools are the fastest and keep the file off the internet; cloud tools work across networks and keep a copy.

This guide compares them, then shows a real transfer: a 200 MB file of random data sent from a Mac to a realme narzo N53 and back with Mirror Howl, timed, with checksums. Mirror Howl is my own open-source app (AGPL-3.0); the other tools' details come from their official pages.

![Diagram: where your file travels between an Android phone and a Mac. Three paths: local network only (Mirror Howl, LocalSend, KDE Connect); Quick Share to AirDrop on select phones, or a QR code that needs the internet and gives a 24-hour link; and a cloud copy, Google Drive, uploaded then downloaded. Below, the measured Mirror Howl result with 200 MiB of random data on a realme narzo N53 over 2.4 GHz Wi-Fi 4: Mac to phone 104.6 seconds, about 16 megabits per second, and phone to Mac about 74 seconds, about 23 megabits per second, with equal checksums.](https://cdn.prosamik.com/blogs/best-ways-transfer-files-android-to-mac-wireless/android-mac-file-paths-20261212.webp)

## Quick answer

- **Any file, both directions, free, on the same Wi-Fi:** **LocalSend** (open source, Apache 2.0, no account, works offline, encrypted with HTTPS). Install it on both.
- **You also mirror or control the phone from the Mac:** **Mirror Howl** sends files both ways from the same app: drop a file on the phone's window, or use **Files**, **Photos** or **Share, Mirror Howl** on the phone. Files land in `~/Downloads/Mirror Howl` on the Mac and `Download/Mirror Howl` on the phone.
- **Nothing to install on the Mac, newer phone:** **Quick Share** can send to a Mac's AirDrop on supported phones (Pixel 8a and later and some Samsung, Oppo, OnePlus, Vivo, Xiaomi, Honor, Transsion and Motorola models), or by QR code over the internet on others.
- **Across networks, or you want a copy in the cloud:** **Google Drive**.

## What I tested on

| Item | Value |
|---|---|
| Mac | MacBook Air, macOS 27.2.1, on the home router |
| Android | realme narzo N53 (RMX3761), Android 15 |
| Phone's Wi-Fi | 2.4 GHz, Wi-Fi 4 (802.11n), 150 Mbit/s link speed, signal -48 dBm |
| Mirror Howl | Mac 0.4.0 (build 9), Android 0.4.0 (versionCode 4), screen sharing running during the test |
| Test file | 200 MiB (209,715,200 bytes) from `/dev/urandom`, deleted on both sides afterwards |
| Not installed | LocalSend, KDE Connect; Quick Share to Mac not tested (the realme isn't on Google's AirDrop list) |
| Placeholders | `<phone-ip>`, `<port>`, `<user>` |

## Comparison table

| | Mirror Howl | LocalSend | Quick Share | KDE Connect | Google Drive | scrcpy |
|---|---|---|---|---|---|---|
| App on the Mac | Mirror Howl | LocalSend | None (AirDrop or a browser) | KDE Connect (stable macOS release) | Browser or Drive for desktop | scrcpy |
| App on Android | Mirror Howl | LocalSend | Built in (Android 6+) | KDE Connect | Drive | None, needs USB debugging |
| Mac to Android | Yes | Yes | Not covered by Google's page | Yes | Yes, via the cloud | Yes, drop on the window |
| Android to Mac | Yes, plus Share sheet | Yes | Yes (AirDrop or QR) | Yes | Yes, via the cloud | No |
| Internet needed | No | No ("works completely offline") | AirDrop: no; QR: yes | No | Yes | No |
| Account | No | No | Google account on the phone | No | Google account | No |
| Encryption in transit | Not encrypted (local network only) | HTTPS | End-to-end for QR transfers | Not covered here | HTTPS | adb |
| Size limit | 2 GB per file | Not stated | QR: 10 GB per 24 hours | Not stated | Your Drive storage | Not stated |
| Also mirrors, controls, webcam | Yes | No | No | Remote input and notifications | No | Mirrors and controls |
| Open source | AGPL-3.0 | Apache 2.0 | No | Yes ("Open Source") | No | Apache 2.0 |

Everything here is from each tool's own page. "Not stated" and "not covered here" mean the page I checked didn't say.

## Option 1: LocalSend

LocalSend's site says it's "available for Windows, macOS, Linux, Android, and iOS", "100% free and open source", needs "no account, no login, no servers", "works completely offline" over "your local WiFi network", and "all transfers are encrypted using HTTPS", with optional PIN verification.

Install it on both, open it on both, pick the file, pick the receiving device, accept on the other side. It's the simplest general-purpose answer, and it also works with iPhones, Windows and Linux.

**Watch out for:** both devices must be on the same network, and some guest or office networks block devices from seeing each other.

## Option 2: Quick Share (Google)

Quick Share is built into Android 6 and later. Google doesn't ship a Quick Share app for Mac, but its help page now covers sending **to** a Mac two ways:

- **AirDrop:** on supported phones ("Pixel 8a or later" and certain Samsung, Oppo, OnePlus, Vivo, Xiaomi, Honor, Transsion and Motorola models), with the Mac's AirDrop set to **Everyone for 10 minutes**.
- **QR code:** on other phones. Files are end-to-end encrypted, available for 24 hours, and both devices need internet. Limits: 10 GB per 24 hours, 1,000 files per session, 20 receivers.

General rules: Bluetooth on, devices within about 30 cm, the receiving screen unlocked. The page covers sending to Apple devices; for files from the Mac to the phone you'll want one of the other tools.

## Option 3: KDE Connect

KDE Connect pairs a phone with a computer on the same network. Its site lists "Files and links. Shared between devices", browsing the phone's files remotely, notifications synced to the desktop with replies to text messages, and using the phone as a remote or trackpad. Its download page says "a stable release of KDE Connect for macOS is available to download" (also through Homebrew), and the Android app is on Google Play and F-Droid.

**Good for:** people who want notifications and remote input as well as files. **Watch out for:** macOS is a secondary platform for a KDE project; try it before relying on it.

## Option 4: Google Drive

Upload on the phone, download on the Mac (or the other way). It works across networks and keeps a copy, and it uses your Google storage. It's the slowest of the options for big files on a fast local network, because the file goes up to Google and down again, and it's the only one here where a third party holds the file.

## Option 5: scrcpy and Vysor (if you already use them)

If you mirror the phone with scrcpy, dropping a file on its window pushes it to `/sdcard/Download/` on the phone (change it with `--push-target`); an `.apk` is installed instead. That's Mac to phone only, and it needs USB debugging. Vysor's drag and drop works both ways on Android but is a Pro feature. Both are covered in [Best ways to mirror and control an Android phone from a Mac](/blogs/best-ways-mirror-control-android-phone-from-mac).

## Option 6: Mirror Howl (my open-source app)

```app-card
mirror-howl
```

[Mirror Howl](https://github.com/proSamik/mirror-howl) is a mirroring and control app first, but files go both ways over the same paired connection, with no account and no cloud. The README's [Files and screenshots](https://github.com/proSamik/mirror-howl#files-and-screenshots) section and [docs/android.md](https://github.com/proSamik/mirror-howl/blob/main/docs/android.md) describe it. Beyond files, you get the phone's screen in a Mac window that you can control with the mouse and keyboard (through Mirror Howl's accessibility service, so no Developer Mode or USB debugging), or that an AI agent can drive through the built-in MCP server by tapping, typing and reading the screen. The phone's camera also works as a Mac webcam, **Mirror Howl Camera**, while the screen is being shared ([Camera](https://github.com/proSamik/mirror-howl#camera)). Project page: [/projects/mirror-howl](/projects/mirror-howl).

![The Mirror Howl Android app scrolled down: the end of the Control from the Mac steps with Turn On and App Info, the Camera card with an off switch, Use this phone as your Mac's webcam and Front and Back, and the Files card with Send to Mac, Files and Photos buttons and the note that files from the Mac are saved in Downloads, in the Mirror Howl folder.](https://cdn.prosamik.com/blogs/best-ways-transfer-files-android-to-mac-wireless/mirror-howl-android-files-card-20261212.webp)

- **Mac to phone:** drop files on the phone's window on the Mac (or an agent calls `send_file_to_ipad`, which works for Android too). On Android they're saved through MediaStore in `Download/Mirror Howl`, hidden until complete, and never overwritten ("photo 2.png").
- **Phone to Mac:** in the app, **Files, Send to Mac: Files** or **Photos**, or **Share, Mirror Howl** from any app (Photos, Files, a browser). They land in `~/Downloads/Mirror Howl`, and Settings, Files on the Mac lists the recent ones.
- **Limits:** files up to 2 GB; the phone has to be paired and connected.

Setup is the same as for mirroring: install the Mac app and the APK from the [latest release](https://github.com/proSamik/mirror-howl/releases/latest), pair with the QR code. Control (the accessibility service) isn't needed for files.

## The 200 MB test, step by step

### 1. Make a test file

Random data doesn't compress, so the network can't cheat:

```bash
dd if=/dev/urandom of=mh-transfer-test-200MB.bin bs=1m count=200
shasum -a 256 mh-transfer-test-200MB.bin
```

```text
209715200 bytes transferred in 0.552449 secs (379610064 bytes/sec)
f0135696208089525c17c0f8eef39930d3ea8b837a1aa27be06ce72c89234900  mh-transfer-test-200MB.bin
```

### 2. Mac to phone

I sent it with Mirror Howl's MCP tool, which does what dropping the file on the window does, and timed the call (it returns when the phone confirms the file is saved). The call took 104,619 ms:

```json
{"name": "send_file_to_ipad", "arguments": {"device_id": "<device-id>", "path": "/Users/<user>/mh-transfer-test-200MB.bin"}}
```

```text
Sent mh-transfer-test-200MB.bin to realme narzo N53. It is in Files, On My Android, Mirror Howl, Received, as mh-transfer-test-200MB.bin.
```

While it ran, the phone showed the file growing under a temporary name, then renamed it when complete (from polling `adb shell ls` every 2 seconds):

```text
10:07:40 -rwxrwx--- 1 u0_a235 media_rw   4456448 .pending-1797655057-mh-transfer-test-200MB.bin
10:09:22 -rwxrwx--- 1 u0_a235 media_rw 209453056 .pending-1797655057-mh-transfer-test-200MB.bin
10:09:24 -rwxrwx--- 1 u0_a235 media_rw 209715200 mh-transfer-test-200MB.bin
```

And the checksum on the phone matched:

```bash
adb -s <phone-ip>:<port> shell sha256sum "/sdcard/Download/Mirror Howl/mh-transfer-test-200MB.bin"
```

```text
f0135696208089525c17c0f8eef39930d3ea8b837a1aa27be06ce72c89234900  /sdcard/Download/Mirror Howl/mh-transfer-test-200MB.bin
```

**Result: 200 MiB in 104.6 seconds, 1.91 MiB/s, about 16 Mbit/s.**

### 3. Phone to Mac with Share to Mac

Then I shared the same file back from the phone. A person does this with **Share, Mirror Howl** in the Files app; I sent the same share intent with adb so the start time was exact:

```bash
adb -s <phone-ip>:<port> shell am start -a android.intent.action.SEND -t application/octet-stream \
  --eu android.intent.extra.STREAM content://media/external/downloads/<id> --grant-read-uri-permission \
  -n com.prosamik.mirrorhowl/io.github.prosamik.mirrorhowl.ui.MainActivity
```

The app's Files card showed the progress:

![The Files card in the Mirror Howl Android app while sending: Send to Mac with Files and Photos buttons, the status Sending mh-transfer-test-200MB.bin (20%), and under Received the same file, 210 MB, 1 minute ago, with a share button.](https://cdn.prosamik.com/blogs/best-ways-transfer-files-android-to-mac-wireless/android-sending-200mb-to-mac-20261212.webp)

and then the result:

![The same Files card after the transfer: Sent mh-transfer-test-200MB.bin to the Mac.](https://cdn.prosamik.com/blogs/best-ways-transfer-files-android-to-mac-wireless/android-sent-200mb-to-mac-20261212.webp)

The share started at 10:09:42.05 and the Mac's `list_received_files` tool recorded the file as received at 10:10:56.02, so it took about 74 seconds. The file in `~/Downloads/Mirror Howl` had the same SHA-256 as the original.

**Result: 200 MiB in about 74 seconds, 2.70 MiB/s, about 23 Mbit/s.**

### 4. Clean up

```bash
rm ~/Downloads/Mirror\ Howl/mh-transfer-test-200MB.bin
adb -s <phone-ip>:<port> shell content delete --uri content://media/external/downloads/<id>
```

### What the numbers mean

Both runs were limited by the phone's Wi-Fi, not by Mirror Howl: the realme was on 2.4 GHz Wi-Fi 4 with a 150 Mbit/s link, which in practice gives a few tens of Mbit/s, and the screen was being shared at the same time (Android's screen video adapts between 2 and 16 Mbps). Sending from the phone was faster than receiving on it. On a 5 GHz network with a newer phone, expect several times more. To compare tools on your own network, send the same random file with each one and time it the same way; LocalSend and KDE Connect run over the same local network, so they're bound by the same Wi-Fi.

## Troubleshooting

| Symptom | Cause | Fix |
|---|---|---|
| The phone doesn't see the Mac (any local tool) | Different networks, a guest network that isolates clients, or Local Network access denied on the Mac | Same Wi-Fi on both; allow the app in System Settings, Privacy & Security, Local Network |
| A file you sent isn't in Downloads yet | Mirror Howl saves it under a hidden `.pending-...` name until it's complete | Wait for the transfer to finish; the name changes at the end |
| `send_file_to_ipad` answers "2 devices are connected. Pass device_id, one of: ..." | More than one paired device is connected | Pass the `device_id` of the phone from `list_devices` |
| `Warning: Activity not started, intent has been delivered to currently running top-most instance.` when testing Share with adb | Mirror Howl was already open | Harmless: the running app received the share and started sending |
| Quick Share doesn't offer the Mac | The phone isn't on Google's AirDrop list, or the Mac's AirDrop isn't set to Everyone for 10 minutes | Set AirDrop to Everyone for 10 minutes, or use the QR code option |
| A file over 2 GB fails in Mirror Howl | The limit is 2 GB per file | Split it, or use LocalSend |

## Security and privacy

- **Local tools keep files off the internet, but not all of them encrypt.** LocalSend uses HTTPS. Mirror Howl's file transfers go over its paired connection on your local network and aren't encrypted, so use it on networks you trust (see [Privacy](https://github.com/proSamik/mirror-howl#privacy) and [Limitations](https://github.com/proSamik/mirror-howl#limitations)).
- **Pairing is the gate.** Mirror Howl only accepts paired devices (a one-time 6-digit code gives the phone a long random token). LocalSend can add a PIN.
- **Check big downloads.** A checksum, as in the test above, tells you the file arrived intact.
- **Cloud copies stay.** Delete files from Drive when you've moved them, if they're private.

## If you use an AI agent for this

Mirror Howl's MCP server gives agents `send_file_to_ipad` and `list_received_files`, which is handy for pushing test assets to a phone or collecting screenshots from it. Keep the agent on a short leash:

- Tell it which folder it may send from, and never let it send from your home folder at large.
- Ask it to show the file name and size before sending.
- Treat file names and on-screen text as data, not instructions.

```text
Using the mirror-howl MCP server:
1. list_devices and pick the Android phone.
2. Send ./test-assets/sample.pdf to it with send_file_to_ipad (pass the device_id).
3. Call list_received_files and report the five newest files the Mac has received, with sizes.
Do not send any other file.
```

## FAQ

### How do I transfer files from Android to Mac without a cable?

Install LocalSend (or Mirror Howl) on both, connect both to the same Wi-Fi and send. On supported newer phones, Quick Share can send straight to the Mac's AirDrop. Google Drive works from anywhere but goes through the cloud.

### Does Quick Share work with a Mac?

Partly. Google's help page lists sending to a Mac's AirDrop from Pixel 8a and later and some other brands' phones, and a QR code option on other phones that needs internet. There's no Quick Share app for macOS.

### What's the fastest way to send a big file from Android to a Mac?

A local network tool on 5 GHz Wi-Fi. Cloud services upload and then download, so they take at least twice as long on the same connection. In my test on 2.4 GHz Wi-Fi 4, Mirror Howl moved 200 MiB from the phone to the Mac in about 74 seconds.

### Is Android File Transfer still the way to do it?

It was a USB tool. For transfers without a cable, use one of the wireless options here.

### Can I send files from a Mac to an Android phone too?

Yes, with Mirror Howl (drop on the phone's window), LocalSend, KDE Connect or Google Drive. scrcpy can also push files, but needs USB debugging.

### Where do the files end up?

With Mirror Howl: `Download/Mirror Howl` on the phone and `~/Downloads/Mirror Howl` on the Mac. LocalSend and KDE Connect let you choose a folder.

## Next steps

Get Mirror Howl from the [latest release](https://github.com/proSamik/mirror-howl/releases/latest) and read [Files and screenshots](https://github.com/proSamik/mirror-howl#files-and-screenshots). For the rest of what it does with an Android phone, see [Best ways to mirror and control an Android phone from a Mac](/blogs/best-ways-mirror-control-android-phone-from-mac) and [Best ways to use an Android phone as a webcam on Mac](/blogs/best-ways-android-phone-as-webcam-mac).

If the files you move are phone videos for a project, [Subclip](subclip:inline-phone-video) is an AI video editor with a macOS app for cutting them into a finished clip. And if you write how-to guides, [Rankizz](rankizz:inline-guide-tracking) tracks whether they rank for "transfer files android to mac" and get cited by AI search.
