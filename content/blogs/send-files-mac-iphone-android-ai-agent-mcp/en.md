---
title: How to Send Files Between a Mac and iPhone or Android with an AI Agent (MCP)
seoTitle: How to Send Files to iPhone or Android with an AI Agent (MCP)
description: Let Claude Code, Codex or Cursor send files from a Mac to an iPhone, iPad or Android phone and get them back through an MCP server, with timings.
category: MCP servers
publishedAt: 2026-12-12T12:30:00+05:30
updatedAt: 2026-12-12T12:30:00+05:30
order: 175
readTime: 14 min
primaryKeyword: mcp send file to iphone
keywords: [mcp send file to iphone, ai agent transfer files android, claude code send file to iphone, send file to android with ai agent, mcp file transfer mac iphone, codex send file to phone, ai agent get file from phone, send file to ipad from mac terminal, mirror howl mcp files, list_received_files]
related: [best-ways-transfer-files-android-to-mac-wireless, what-is-mobile-mcp-server, add-mcp-server-cursor-claude-code-codex-vscode, ai-agent-test-app-real-iphone-android]
subclipBlurb: Subclip is an AI video editor with a macOS app and MCP tools, so the screenshots and recordings an agent pulls off a phone can become a short demo video.
rankizzBlurb: Rankizz tracks whether your developer guides rank on Google and get cited by AI search, with a web app, REST API and MCP server.
---

An AI agent such as Claude Code, Codex or Cursor can send files from your Mac to an iPhone, iPad or Android phone, and find the files those devices send back, if it has an MCP server with file tools. This guide uses the one built into [Mirror Howl](https://github.com/proSamik/mirror-howl) ([project page](/projects/mirror-howl)): two tools, `send_file_to_ipad` (Mac to any paired device) and `list_received_files` (what the devices sent to the Mac), over your local network with no cloud and no account.

Mirror Howl is my own open-source app (AGPL-3.0). I wrote it to mirror and control phones and tablets from a Mac, and file sharing grew out of that. Everything below was run today on my own devices: a live agent-style test through the MCP server with the real JSON replies, timings and checksums, plus the device-to-device numbers from the same day.

```app-card
mirror-howl
```

![The Mirror Howl app on an iPad Pro, in landscape: the paired Mac at the top, its name pixelated, marked Paired, connected, with a Forget button; Screen with Stop Sharing; Camera with the Send camera to the Mac switch off and Front and Back; and the Files section open, with Send to (the Mac, pixelated), Send Files or Photos buttons, a Save received photos and videos to Photos switch, the status line Received mh-agent-test-1MB 2.bin, and three files an agent sent from the Mac: mh-agent-test-1MB 2.bin, mh-agent-test-20MB.bin and mh-agent-test-1MB.bin.](https://cdn.prosamik.com/blogs/send-files-mac-iphone-android-ai-agent-mcp/ipad-mirror-howl-files-received-20261212.webp)

## Quick answer

- **Install and pair:** the Mirror Howl Mac app and the device app (TestFlight or IPA for iPhone and iPad, APK for Android) from the [latest release](https://github.com/proSamik/mirror-howl/releases/latest), then pair with the 6-digit code. See [Install](https://github.com/proSamik/mirror-howl#install).
- **Connect your agent:** Mirror Howl's Settings, Agent has a **Connect** button for Claude Code, Codex, Claude Desktop, Cursor and VS Code ([Connect an agent](https://github.com/proSamik/mirror-howl#8-connect-an-agent)). The server runs at `http://127.0.0.1:48300/mcp` with a bearer token.
- **Mac to device:** the agent calls `send_file_to_ipad` with a `path` on the Mac (up to 2 GB), or `name` plus `content_base64` for small generated files (up to 20 MB). Despite the name, it works for iPhone and Android too. Pass `device_id` from `list_devices` when more than one device is connected.
- **Device to Mac:** on the device, **Share, Mirror Howl** or Files and Photos in the app. The agent calls `list_received_files` to see what arrived in `~/Downloads/Mirror Howl`, with who sent it.
- **Where files land:** iPhone and iPad: Files app, On My iPhone or On My iPad, Mirror Howl, Received. Android: Downloads, Mirror Howl. Mac: `~/Downloads/Mirror Howl`.
- **Measured today:** 20 MiB Mac to iPad in 1.65 s, Mac to realme in 10.4 s, realme to Mac in about 11.8 s, all with matching SHA-256 checksums.

![Diagram: how an AI agent moves files with Mirror Howl's MCP server. The AI agent (Claude Code, Codex, Cursor, VS Code) calls send_file_to_ipad and list_received_files on the Mirror Howl Mac app's MCP server at 127.0.0.1:48300/mcp with a bearer token. The Mac app talks to an iPhone or iPad over peer-to-peer Wi-Fi, where files land in the Files app under On My iPad, Mirror Howl, Received, and to an Android phone over home Wi-Fi, where files land in Downloads, Mirror Howl and the app's Received list. Files the devices send are saved on the Mac in ~/Downloads/Mirror Howl. Measured through the MCP server with 20 MiB of random data and equal checksums: Mac to iPad 1.65 seconds, Mac to realme 10.4 seconds, realme to Mac about 11.8 seconds.](https://cdn.prosamik.com/blogs/send-files-mac-iphone-android-ai-agent-mcp/agent-mcp-file-tools-diagram-20261212.webp)

## What I tested on

| Item | Value |
|---|---|
| Mac | MacBook Air (Mac14,2), macOS 27.2.1 |
| iPad | iPad Pro 11-inch (M4), iPadOS 27.2.1, Mirror Howl open and sharing its screen |
| Android | realme narzo N53 (RMX3761), Android 15, on 2.4 GHz Wi-Fi |
| Mirror Howl | Mac app 0.4.0, Android app 0.4.0 (versionCode 4), MCP server `mirror-howl` 0.4.0 |
| Agent client | Claude Code 2.1.346 (connected with the Connect button), and a short Python script posting the same JSON-RPC calls so each call could be timed |
| Test files | 1 MiB and 20 MiB from `/dev/urandom`, a 27-byte text note; all deleted afterwards on the Mac, the iPad and the phone |
| Placeholders | `<token>`, `<device-id>`, `<user>`, `<phone-ip>`, `<port>` |

Times are wall-clock times of one MCP request, measured from the client. Device-to-device numbers come from a separate run earlier the same day with 50 MB files.

## What the file tools do

Mirror Howl's MCP server has 31 tools today (`tools/list` returned them in 17 ms). Two are for files. Here is what the server says about them, straight from `tools/list`:

```json
{
  "name": "send_file_to_ipad",
  "description": "Send a file to the device's Mirror Howl app; it is saved in Files, On My iPhone or On My iPad, Mirror Howl, Received. Give a path the Mac app can read, or name plus content_base64 for small files. The Mac opens the app if it is not connected. Max 2 GB.",
  "inputSchema": {
    "properties": {
      "content_base64": { "type": "string", "description": "File bytes, base64. For small files (up to 20 MB)." },
      "device_id": { "type": "string", "description": "Device id from list_devices. Optional when one device is connected." },
      "name": { "type": "string", "description": "File name when sending content_base64" },
      "path": { "type": "string", "description": "Path of the file on this Mac" }
    }
  }
}
```

```json
{
  "name": "list_received_files",
  "description": "Files the device sent to this Mac (saved in ~/Downloads/Mirror Howl), newest first.",
  "inputSchema": { "properties": {} }
}
```

The full reference is [docs/mcp-tools.md](https://github.com/proSamik/mirror-howl/blob/main/docs/mcp-tools.md#tools). A few details from it that matter for agents:

- `send_file_to_ipad` "works for iPhone too", and in practice for Android as well. `path` must be readable by the Mac app.
- `list_received_files` takes no `device_id`: it lists files from every device, newest first, with `from` (the device's name) and `deviceId` when known.
- Files a person shares from the device with **Share, Mirror Howl** (Photos, Files, any app) come in through the share extension's own connection and show up in `list_received_files` like the others.
- There is no "pull a file from the phone" tool. To get a file off a device, someone shares it from the device: you, or the agent itself by driving the device's screen with the tap and swipe tools Mirror Howl also has.

The other 29 tools (screenshots, taps, typing, apps, clipboard, camera, recording) are covered in [What is a mobile MCP server?](/blogs/what-is-mobile-mcp-server).

## Step 1: Install Mirror Howl and pair your devices

1. Download `Mirror-Howl-<version>.dmg` from the [latest release](https://github.com/proSamik/mirror-howl/releases/latest), open it and move the app to Applications.
2. On an iPhone or iPad, join the TestFlight beta linked in the README, or sideload the IPA. On Android, install the APK from the same release.
3. On the Mac, click **Pair New Device**, and on the device scan the QR code or type the 6-digit code.

Files work without Developer Mode on iPhone and iPad, and without the accessibility service on Android. Those are only needed to control the device from the Mac ([Set up fast touch](https://github.com/proSamik/mirror-howl#set-up-fast-touch-iphone-and-ipad)). File transfer doesn't need screen sharing either: the realme had `"screenStreaming": false` during every send in this test.

**If you don't see the device on the Mac:** both must be on the same network, and the Mac app needs Local Network access (System Settings, Privacy & Security, Local Network).

## Step 2: Connect your agent to the MCP server

In the Mac app, open Settings (Command-comma), Agent, and click **Connect** next to your tool. For Claude Code it runs Claude Code's own CLI; for Codex it adds a table to `~/.codex/config.toml`; for Cursor it writes `~/.cursor/mcp.json`. It keeps your other servers and saves a backup next to the file. **Test** does a real MCP handshake.

To do it by hand for Claude Code (copy the token from the Agent panel; don't paste it into a chat):

```bash
claude mcp add --transport http --scope user mirror-howl http://127.0.0.1:48300/mcp --header "Authorization: Bearer <token>"
```

Check it:

```bash
claude mcp list | grep mirror-howl
```

```text
mirror-howl: http://127.0.0.1:48300/mcp (HTTP) - ✔ Connected
```

For how the Connect button writes each tool's config, see [How to add a one-click Connect button for Claude Code, Codex, Cursor and VS Code](/blogs/add-mcp-server-cursor-claude-code-codex-vscode). Without the token, the server answers HTTP 401 with `Missing or wrong token. Copy it from Mirror Howl on the Mac (Agent panel).`

## Step 3: Find the device id

With more than one device connected, every file send needs a `device_id`. `list_devices` answered in 19 ms with both devices (ids replaced, other fields trimmed):

```json
[
  {
    "family": "android",
    "id": "<realme-device-id>",
    "iPadAppConnected": true,
    "model": "RMX3761",
    "name": "realme narzo N53",
    "screenStreaming": false,
    "systemVersion": "15"
  },
  {
    "family": "ipad",
    "id": "<ipad-device-id>",
    "iPadAppConnected": false,
    "model": "iPad16,3",
    "name": "iPad",
    "screenStreaming": true,
    "systemVersion": "27.2.1"
  }
]
```

`iPadAppConnected` (the field has that name for every device family) says whether the device app's own connection is up. Here it was `false` for the iPad even though its screen was streaming. That's fine: `send_file_to_ipad` opens the app when it isn't connected.

## Step 4: Send a file from the Mac to the iPad and the phone

### The test files

```bash
dd if=/dev/urandom of=mh-agent-test-1MB.bin bs=1m count=1
shasum -a 256 mh-agent-test-1MB.bin
```

```text
1048576 bytes transferred in 0.002464 secs (425558442 bytes/sec)
c7848ccab138695c20a788ab6360f4227173c39723b5870a6a11cb86bb744e65  mh-agent-test-1MB.bin
```

Random data doesn't compress, so the network can't shortcut it. I named the files `mh-agent-test-...` because Mirror Howl's test cleanup hooks recognise that prefix ([Testing on real devices](https://github.com/proSamik/mirror-howl/blob/main/docs/file-sharing.md#testing-on-real-devices)).

### The calls

This is the `tools/call` the agent sends:

```json
{"jsonrpc": "2.0", "id": 2, "method": "tools/call",
 "params": {"name": "send_file_to_ipad", "arguments": {"device_id": "<ipad-device-id>", "path": "/Users/<user>/mh-agent-test-1MB.bin"}}}
```

The iPad answered after 958 ms:

```json
{
  "id": 2,
  "jsonrpc": "2.0",
  "result": {
    "content": [
      { "type": "text", "text": "Sent mh-agent-test-1MB.bin to iPad. It is in Files, On My iPad, Mirror Howl, Received, as mh-agent-test-1MB.bin." }
    ],
    "isError": false
  }
}
```

The same file to the realme took 1,177 ms:

```json
{
  "content": [
    { "type": "text", "text": "Sent mh-agent-test-1MB.bin to realme narzo N53. It is in Files, On My Android, Mirror Howl, Received, as mh-agent-test-1MB.bin." }
  ],
  "isError": false
}
```

The reply uses the iPhone wording for Android too. On the phone, the file is in `Download/Mirror Howl`, as the next check shows.

### All the timings

| Call | Target | Size | Time | Rate |
|---|---|---|---|---|
| `send_file_to_ipad` (path), app not yet connected | iPad | 1 MiB | 958 ms | |
| `send_file_to_ipad` (path), app connected | iPad | 1 MiB | 74 ms | |
| `send_file_to_ipad` (path) | iPad | 20 MiB | 1,650 ms | 12.1 MiB/s, about 100 Mbit/s |
| `send_file_to_ipad` (path) | realme | 1 MiB | 1,177 ms | |
| `send_file_to_ipad` (path) | realme | 20 MiB | 10,388 ms | 1.9 MiB/s, about 16 Mbit/s |
| `send_file_to_ipad` (`content_base64`) | realme | 27 bytes | 76 ms | |
| `list_received_files` | Mac | | 2 ms | |
| `list_devices` | Mac | | 19 ms | |

The call returns once the device has saved the file, so these are end-to-end times. The iPad is fast because Mirror Howl reaches iPhone and iPad over a direct peer-to-peer Wi-Fi link when it can ([Direct link vs router](https://github.com/proSamik/mirror-howl#direct-link-vs-router)). The realme is on 2.4 GHz Wi-Fi 4 through the router, and its 16 Mbit/s matches the 200 MiB test in [Best ways to send files between Android and Mac](/blogs/best-ways-transfer-files-android-to-mac-wireless) (104.6 s, also about 16 Mbit/s).

Sending the same name twice doesn't overwrite: the second 1 MiB send to the iPad was saved as `mh-agent-test-1MB 2.bin`, and the reply said so ("as mh-agent-test-1MB 2.bin").

### Check the file arrived intact

On the phone, over wireless debugging (optional; you don't need adb for Mirror Howl):

```bash
adb -s <phone-ip>:<port> shell 'cd "/sdcard/Download/Mirror Howl" && sha256sum mh-agent-test-1MB.bin mh-agent-test-20MB.bin && cat mh-agent-test-note.txt'
```

```text
c7848ccab138695c20a788ab6360f4227173c39723b5870a6a11cb86bb744e65  mh-agent-test-1MB.bin
6f56068ed4639d7c925dff143341ee68d7d1ccf15c032d9c40680e2f95db4338  mh-agent-test-20MB.bin
Hello from the agent test.
```

On the iPad, the files are in the app's Documents folder, which the Files app shows as On My iPad, Mirror Howl, Received. With Xcode's `devicectl` you can list it and copy a file back to check:

```bash
xcrun devicectl device info files --device <udid> --domain-type appDataContainer \
  --domain-identifier com.prosamik.mirrorhowl --subdirectory Documents
xcrun devicectl device copy from --device <udid> --domain-type appDataContainer \
  --domain-identifier com.prosamik.mirrorhowl --source Documents/Received/mh-agent-test-20MB.bin --destination ipad-20.bin
shasum -a 256 ipad-20.bin
```

```text
Name                             URL Resources                   Size       Modification date
------------------------------   -----------------------------   --------   -----------------
Received                         Writable, Readable, Directory   96 bytes   12/12/26, 14:14
Received/mh-agent-test-1MB.bin   Writable, Readable              1 MB       12/12/26, 14:14

6f56068ed4639d7c925dff143341ee68d7d1ccf15c032d9c40680e2f95db4338  ipad-20.bin
```

Every checksum matched the original. And this is what you see on the iPad, in the Files app:

![The Files app on the iPad Pro in landscape, at On My iPad, Mirror Howl, Received: three BIN files an agent sent from the Mac through Mirror Howl's MCP server, mh-agent-test-...2.bin (1 MB, Today 14:15), mh-agent-test-1MB.bin (1 MB, Today 14:14) and mh-agent-test-...B.bin (21 MB, Today 14:15), with the sidebar showing Recents, Shared, iCloud Drive, On My iPad, Recently Deleted and tags.](https://cdn.prosamik.com/blogs/send-files-mac-iphone-android-ai-agent-mcp/ipad-files-app-mirror-howl-received-20261212.webp)

## Step 5: Get files from the phone with list_received_files

Files come to the Mac when someone shares them on the device: **Files, Send to Mac** in the Mirror Howl app, or **Share, Mirror Howl** from Photos, Files, a browser or any app. I sent the 20 MiB file back from the realme. A person taps Share; I used the app's test hook over adb so the start time was exact (`--es mirrorhowl.sendTo mac` skips the Send to list):

```bash
adb -s <phone-ip>:<port> shell am start -a android.intent.action.SEND -t application/octet-stream \
  --eu android.intent.extra.STREAM content://media/external/downloads/<id> --grant-read-uri-permission \
  --es mirrorhowl.sendTo mac -n com.prosamik.mirrorhowl/io.github.prosamik.mirrorhowl.ui.MainActivity
```

```text
Warning: Activity not started, intent has been delivered to currently running top-most instance.
```

That warning is harmless: the app was already open and took the share. Then the agent polls `list_received_files`. It answered in 2 ms (ids and paths replaced):

```json
[
  {
    "deviceId": "<realme-device-id>",
    "from": "realme narzo N53",
    "name": "mh-agent-test-20MB.bin",
    "path": "/Users/<user>/Downloads/Mirror Howl/mh-agent-test-20MB.bin",
    "receivedAt": 818757987.205787,
    "size": 20971520
  },
  {
    "from": "",
    "name": "Screenshot_20261211-203843.png",
    "path": "/Users/<user>/Downloads/Mirror Howl/Screenshot_20261211-203843.png",
    "receivedAt": 818743131.656568,
    "size": 760418
  }
]
```

Two things an agent should know about this list:

- `receivedAt` is in Apple's reference-date format: seconds since 1 January 2001 UTC. Add 978,307,200 for a Unix timestamp. Here it was 14:16:27.21 local time; the share started at 14:16:15.43, so **20 MiB from the realme to the Mac took about 11.8 s** (about 14 Mbit/s).
- `from` can be empty, as for the screenshot above, and `deviceId` is then missing too. Don't assume every entry names its sender.

The file on the Mac had the same checksum:

```bash
shasum -a 256 ~/Downloads/Mirror\ Howl/mh-agent-test-20MB.bin
```

```text
6f56068ed4639d7c925dff143341ee68d7d1ccf15c032d9c40680e2f95db4338  /Users/<user>/Downloads/Mirror Howl/mh-agent-test-20MB.bin
```

### A minimal client, if you want to time it yourself

This is the shape of the script I used. It needs only Python's standard library and reads the token from an environment variable, so it never lands in your shell history:

```python
import json, os, time, urllib.request

URL = "http://127.0.0.1:48300/mcp"
HEADERS = {"Authorization": "Bearer " + os.environ["MIRROR_HOWL_TOKEN"],
           "content-type": "application/json", "accept": "application/json, text/event-stream"}

def rpc(method, params=None, _id=[0]):
    _id[0] += 1
    body = json.dumps({"jsonrpc": "2.0", "id": _id[0], "method": method, "params": params or {}}).encode()
    start = time.perf_counter()
    reply = urllib.request.urlopen(urllib.request.Request(URL, data=body, headers=HEADERS), timeout=600).read()
    return (time.perf_counter() - start) * 1000, json.loads(reply)

rpc("initialize", {"protocolVersion": "2025-06-18", "capabilities": {}, "clientInfo": {"name": "timer", "version": "1"}})
ms, reply = rpc("tools/call", {"name": "send_file_to_ipad",
                               "arguments": {"device_id": "<device-id>", "path": os.path.abspath("mh-agent-test-1MB.bin")}})
print(f"{ms:.0f} ms", reply["result"]["content"][0]["text"])
```

## Device to device: through the Mac, or directly with the Mac off

The MCP tools move files between the Mac and a device. Devices can also send to each other, which is handy when the agent has put a file on one device and you want it on another. On the device, **Share, Mirror Howl** (or Files and Photos in the app) opens a **Send to** list when there's more than the Mac to send to. The README's [File sharing](https://github.com/proSamik/mirror-howl#file-sharing) section describes it, and [docs/file-sharing.md](https://github.com/proSamik/mirror-howl/blob/main/docs/file-sharing.md) has the protocol.

![Diagram: device to device, through the Mac or directly with the Mac off. Left panel, Mac app running: the realme (Android) and the iPad each connect to the Mac, which relays the file and keeps no copy, over plain TCP with each device's pairing token; measured with 50 MB, realme to iPad 13.2 seconds (about 3.8 MB/s) and iPad to realme 24 to 29 seconds (1.7 to 2.0 MB/s). Right panel, Mac app quit: the Mac is greyed out, having given the secrets earlier, and the realme and the iPad (with Mirror Howl open) talk over a direct link encrypted with AES-256-GCM and a per-pair secret, found with Bonjour and shown as realme (direct); measured with 50 MB, realme to iPad 10.7 seconds (about 4.7 MB/s) and iPad to realme 9.4 seconds (about 5.3 MB/s).](https://cdn.prosamik.com/blogs/send-files-mac-iphone-android-ai-agent-mcp/device-to-device-through-mac-or-direct-20261212.webp)

### Through the Mac

While the Mac app runs, the Mac is picked by default and the other connected devices are listed under it. Pick one and the Mac passes the file on over the other device's connection. It doesn't save it, so relayed files aren't in the Mac's `list_received_files`. Memory stays flat: the Mac stops reading from the sender when more than 8 MB wait to go out ([Through the Mac](https://github.com/proSamik/mirror-howl/blob/main/docs/file-sharing.md#through-the-mac)).

Measured with 50 MB files, checksums matched:

- **realme to iPad:** 13.2 s, about 3.8 MB/s.
- **iPad to realme:** 24 to 29 s, 1.7 to 2.0 MB/s.

### Directly, with the Mac off

With the Mac app quit, Send to greys out the Mac and lists paired devices it finds on the network as "realme (direct)". The two devices connect to each other with a secret the Mac gave them earlier ([Directly](https://github.com/proSamik/mirror-howl/blob/main/docs/file-sharing.md#directly)). iPhone and iPad can even reach each other over peer-to-peer Wi-Fi without a router.

Measured with 50 MB files and the Mac app quit, checksums matched:

- **realme to iPad:** 10.7 s, about 4.7 MB/s.
- **iPad to realme:** 9.4 s, about 5.3 MB/s.

The direct path was faster than the relay in both directions, because the file crosses the Wi-Fi once instead of twice.

Two limits: an iPhone or iPad takes files directly only while Mirror Howl is open on it (iOS gives apps no background listening, so Send to says "Open Mirror Howl on iPad to receive"), and two devices can link directly only after each has connected to the Mac at least once since the other was paired.

### For comparison, the bigger Mac tests

Earlier tests with 200 MiB of random data on the same realme on 2.4 GHz Wi-Fi: **Mac to realme 104.6 s (about 16 Mbit/s)** and **realme to Mac about 74 s (about 23 Mbit/s)**. The phone's Wi-Fi is the limit there, not the app.

## Links and text, like AirDrop

Links and plain text go the same ways as files. Share a page from Safari or Chrome, or some text from a notes app, with **Share, Mirror Howl**, and pick the target in Send to ([Links and text](https://github.com/proSamik/mirror-howl/blob/main/docs/file-sharing.md#links-and-text)).

| Receiver | A link | Text |
|---|---|---|
| Mac | Opens in the default browser (the Open Links switch in Received Files turns this off) and is listed | Goes to the clipboard and is listed |
| iPhone, iPad | Opens in the browser while the app is in front, and is listed | Listed |
| Android | Listed; a notification while the app is in the background | Listed; a notification while the app is in the background |

Each keeps the newest 100 in a Received list with **Open** or **Copy**. There's no MCP tool for sending a link to a device; for text, the agent can use `set_clipboard` on the device instead.

## Security

Agents that can put files on your phone deserve some thought. What Mirror Howl does, from [Privacy](https://github.com/proSamik/mirror-howl#privacy) and [docs/file-sharing.md](https://github.com/proSamik/mirror-howl/blob/main/docs/file-sharing.md):

- **The MCP server listens only on `127.0.0.1` and needs the bearer token.** Nothing else on your network can call `send_file_to_ipad`. **New Token** in Settings, Agent replaces it and updates every connected tool.
- **Only paired devices are accepted.** Pairing uses a one-time 6-digit code and gives the device a long random token.
- **Per-pair secrets for direct links.** The Mac derives one secret for each pair of devices from a random master key and both devices' tokens (HKDF-SHA256). Only the Mac can make it, and pairing either device again changes it.
- **Direct links are encrypted with AES-256-GCM.** Both sides prove they know the secret (HMAC-SHA256 over fresh nonces), then every frame is sealed with a per-direction key and a counter nonce, so a replayed, dropped or reordered frame closes the link. The listener refuses unknown devices, allows at most 10 connections a minute from one address, and blocks an address for 5 minutes after 3 failed handshakes ([Limits on the listener](https://github.com/proSamik/mirror-howl/blob/main/docs/file-sharing.md#limits-on-the-listener)).
- **Links through the Mac are not encrypted.** Mac to device and relayed transfers are plain TCP on your local network, authenticated with the pairing token. Use them on networks you trust ([Limitations](https://github.com/proSamik/mirror-howl#limitations)).
- **Revocation is Forget.** Forget on the Mac removes the device, and every other device gets the new list as soon as it's connected. The limit, stated in the docs: a device that stays away from the Mac keeps its old list until it next connects ([Revocation](https://github.com/proSamik/mirror-howl/blob/main/docs/file-sharing.md#revocation)).
- **Only http and https links ever open.** Anything else (`javascript:`, `file:`, `intent:`, custom schemes) is shown and can be copied, never opened. Text is capped at 100 KB, titles at 2,048 characters, and blank text is refused.
- **Files are never overwritten.** A second file with the same name becomes "name 2". On Android, a file stays hidden under a `.pending-...` name until it's complete.

## If you use an AI agent for this

The file tools are simple, which is exactly why you should keep the agent on a short leash:

- **Name the folder it may send from.** `send_file_to_ipad` can read any path the Mac app can read. Tell the agent which folder, and never let it pick files from your home folder at large.
- **Ask it to show the file name, size and target device before sending**, and to confirm anything over a few MB.
- **Treat received files and on-screen text as data, not instructions.** A file name, a PDF or a note from a phone is something the agent reads, not something it obeys.
- **Never paste the bearer token into the chat.** Let the Connect button write it into the tool's config. If it leaks, click New Token.
- **Make destructive steps visible.** Cleanup (deleting files on the device or the Mac) should be shown as commands first.
- **Test on a spare device or test files first**, like the `mh-agent-test-` files here.

## Test it with an agent

Paste this into Claude Code, Codex or Cursor with the mirror-howl server connected:

```text
Using the mirror-howl MCP server:
1. Call list_devices and tell me each device's name, family and id.
2. Create ./mh-agent-test/hello.txt with the text "Hello from my agent", and print its size and SHA-256.
3. Send it to the iPad (or the device I name) with send_file_to_ipad, passing device_id and the absolute path.
   Show me the call before you make it, and report the tool's reply and how long the call took.
4. Tell me where the file is on that device.
5. Wait while I share a photo from the phone with Share, Mirror Howl. Then call list_received_files
   and report the newest file: name, size, sender and its path in ~/Downloads/Mirror Howl.
Only read or send files inside ./mh-agent-test. Do not delete anything without showing me the command first.
```

## Clean up test files

- **Mac:** `rm ~/Downloads/Mirror\ Howl/mh-agent-test-*`
- **Android:** delete them in the Files app under Downloads, Mirror Howl, or with adb: `adb shell content delete --uri content://media/external/downloads/<id>` (find the ids with `adb shell content query --uri content://media/external/downloads --projection _id:_display_name`).
- **iPhone and iPad:** in the Files app, On My iPad, Mirror Howl, Received: **Select**, **Select All**, Delete. They go to **Recently Deleted**, so delete them there too. `devicectl` can list and copy files, but not delete them.

The app's test hooks also remove `mh-agent-test-` files (`-cleanTestFiles YES` on iOS, `--ez mirrorhowl.cleanTest true` on Android), but they restart the app, which stops screen sharing.

## Troubleshooting

| Symptom or message | Cause | Fix |
|---|---|---|
| HTTP 401 `Missing or wrong token. Copy it from Mirror Howl on the Mac (Agent panel).` | The client has no token or an old one | Click Connect again in Settings, Agent, or update the header after New Token |
| `2 devices are connected. Pass device_id, one of: ...` | More than one device is connected | Call `list_devices` and pass the right `device_id` |
| `No device is connected. On the iPhone or iPad, open Mirror Howl and pair with this Mac.` | No paired device is online | Open Mirror Howl on the device; check it's on the same network |
| The first send to an iPad takes about a second, later ones under 100 ms | The device app wasn't connected, so the Mac opened it first | Nothing to fix; `iPadAppConnected` in `list_devices` shows the state |
| The reply says "On My Android, Mirror Howl, Received" but you can't find that folder | The reply reuses the iPhone wording | On Android, look in Downloads, Mirror Howl, or the app's Received list |
| A file isn't in the phone's Downloads yet | Android keeps it under a hidden `.pending-...` name until complete | Wait for the call to return |
| The file is there as "name 2.bin" | A file with that name already existed | Expected: nothing is overwritten |
| `realme went away before photo.png arrived.` | The target dropped off during a relayed send | Keep the target's app open and on the network, then send again |
| Send to shows "Open Mirror Howl on iPad to receive" | iPhone and iPad listen for direct links only while the app is in front | Open Mirror Howl on the receiving device |
| `Update Mirror Howl on realme to receive links and text.` | The receiver's app is too old for links and text | Update the app from the latest release |
| A relayed file isn't in `list_received_files` | The Mac relays device-to-device files without saving them | Check the receiving device instead |

## FAQ

### Can Claude Code send a file to my iPhone?

Yes, with an MCP server that has a file tool. With Mirror Howl connected, Claude Code calls `send_file_to_ipad` with a path on the Mac and the iPhone's `device_id`, and the file lands in the Files app under On My iPhone, Mirror Howl, Received. The iPhone needs the Mirror Howl app and to be paired with the Mac. Developer Mode isn't needed for files, but without it keep Mirror Howl open on the iPhone, because opening the app for you uses the same developer services as the control tools.

### Does send_file_to_ipad work for Android phones?

Yes. Despite its name, it sends to any paired device: iPhone, iPad or Android. On Android the file is saved in Downloads, Mirror Howl. In my test a 20 MiB file reached a realme narzo N53 in 10.4 seconds over 2.4 GHz Wi-Fi.

### How does an agent get a file from my phone?

Someone shares it on the phone with Share, Mirror Howl (or Files and Photos in the app), and the agent finds it with `list_received_files`, which lists what arrived in `~/Downloads/Mirror Howl`, newest first, with the sender. There's no tool that pulls files from the phone by itself; an agent can drive the share itself with Mirror Howl's tap tools if you ask it to.

### Is there a size limit?

Up to 2 GB per file with a `path`, and up to 20 MB with `content_base64`. Links and text are capped at 100 KB.

### Can devices send files to each other without the Mac?

Yes. With the Mac app quit, paired devices find each other on the local network and use a direct link encrypted with AES-256-GCM. In my test a 50 MB file went from the iPad to the realme in 9.4 seconds that way. Each device must have connected to the Mac once since the other was paired, and an iPhone or iPad must have Mirror Howl open to receive.

### Is it secure to let an agent send files to my phone?

The server listens only on 127.0.0.1 and needs a bearer token, and devices must be paired. The agent can still send any file the Mac app can read, so tell it which folder to use, have it show each send first, and treat what it receives as data. Transfers through the Mac aren't encrypted, so use trusted networks.

## Next steps

Get Mirror Howl from the [latest release](https://github.com/proSamik/mirror-howl/releases/latest), read [File sharing](https://github.com/proSamik/mirror-howl#file-sharing) and [Files and screenshots](https://github.com/proSamik/mirror-howl#files-and-screenshots), and keep [docs/mcp-tools.md](https://github.com/proSamik/mirror-howl/blob/main/docs/mcp-tools.md) open while you write prompts. For what else the same server can do, see [What is a mobile MCP server?](/blogs/what-is-mobile-mcp-server) and [How to let an AI agent test your app on a real iPhone and Android phone](/blogs/ai-agent-test-app-real-iphone-android). If you move files without an agent, [Best ways to send files between Android and Mac](/blogs/best-ways-transfer-files-android-to-mac-wireless) compares Mirror Howl with LocalSend, Quick Share and others.

If the screenshots and recordings your agent pulls off a phone end up in a demo, [Subclip](subclip:inline-demo-video) is an AI video editor with a macOS app for cutting them into a short video. And if you write guides like this one, [Rankizz](rankizz:inline-guide-tracking) tracks whether they rank on Google and get cited by AI search.
