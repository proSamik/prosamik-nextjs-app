---
title: 如何同步大型视频项目而不重新上传(内容哈希去重)
seoTitle: 如何同步视频项目而不重复上传
description: 每个媒体文件按 SHA-256 只存一份,推送前先问服务器缺哪些,只上传缺的;拉取时复用本地副本,渲染时只重渲染有变化的帧范围。
category: 开发者工具
publishedAt: 2026-12-01T06:29:44+05:30
updatedAt: 2026-12-01T06:29:44+05:30
order: 139
readTime: 15 min
primaryKeyword: 内容哈希去重同步
keywords: [内容寻址存储, sha256 文件去重, 大文件同步 不重复上传, 视频项目同步, 哈希缓存 修改时间 大小, 只上传缺失文件, 下载校验 sha256, 渲染缓存失效, 帧范围指纹, 类 git 媒体同步]
related: [mobile-video-editor-rendering-native-webkit-cloud, nextjs-cloudflare-r2-cdn-wrangler, compare-two-video-renders-ssim-ffmpeg]
subclipBlurb: Subclip 桌面端 AI 视频编辑器就是用这套方法同步项目并在云端渲染的:改一点内容,只需重新上传很小的项目文件,不用把视频再传一遍。
rankizzBlurb: Rankizz 追踪这类工程指南在 Google 的排名,以及是否被 AI 搜索引用,提供 Web 应用、REST API 和 MCP 服务器。
---

想同步大型视频项目又不重复上传,做法是把项目拆成一个小的项目文件和一堆大的媒体文件,每个媒体文件在每个账号下只按 SHA-256 哈希存一份。推送前,先把哈希列表发给服务器,让它告诉你缺哪些,然后只上传这些。拉取时,已有的文件直接跳过,以别的名字存在本地的文件直接复制,每个下载下来的文件都要用哈希校验。

这篇指南写给在做桌面端或移动端应用的开发者,他们的项目会引用几 GB 的媒体文件:视频编辑器、设计工具、游戏编辑器、音频工作站都算。内容来自一次真实的开发:我自己的桌面视频编辑器 Subclip 里的项目同步和云端渲染。下面的项目格式是通用的,代码片段也特意做了简化。

![示意图:一个包含 project.json 和两个片段的项目文件夹进入“哈希媒体”步骤,这一步使用以路径、大小和修改时间为键的缓存。哈希器把 SHA-256 哈希列表发给同步服务器,服务器返回缺失的文件,例如 clip-b。哈希器同时生成一个精简包,里面有项目文件、小文件和 blob 清单。推送时只把缺失的 blob 上传到 blob 存储,存储里每个账号每个文件只保留一份,路径为 blobs/<sha256>。](https://cdn.prosamik.com/blogs/dedupe-sync-large-video-projects-content-hash/content-hash-sync-architecture-20261201.svg)

## 简短回答

1. 小文件(项目 JSON、字体、缩略图)留在项目包里。超过阈值(我用 1 MB)的文件全部拆出来,以 SHA-256 作为键。
2. 按路径、文件大小和修改时间缓存哈希,这样一个 2 GB 的视频只读一次,而不是每次同步都读。
3. 推送时发送哈希清单;服务器返回缺失的部分;只上传这些,大文件用可续传的分片上传。
4. 拉取时,跳过项目里已有的 blob,复制本地其他路径下找到的 blob,下载其余的,并在流式下载时校验大小和哈希。
5. 在服务器上给 blob 做引用计数,这样存储里每个文件只算一次,只有没有任何引用时才删除。

```json
// project/blob-manifest.json
{
  "files": [
    { "path": "media/interview.mp4", "sha256": "<64 hex chars>", "bytes": 1268000000 },
    { "path": "media/broll-01.mov", "sha256": "<64 hex chars>", "bytes": 84000000 }
  ]
}
```

## 我的测试环境

| 项目 | 内容 |
|---|---|
| 客户端 | Electron 桌面应用(主进程里用 Node 的 `crypto` 和流) |
| 服务器 | Web 应用 API 加对象存储(我用的是 Cloudflare R2) |
| 项目结构 | 一个项目文件夹,里面有 JSON 时间线、小素材和大媒体文件 |
| 最大的测试项目 | 时长 1:44:00,媒体共 1.89 GB,其中一个视频 1.26 GB |
| 哈希 | 对整个文件做 SHA-256 |
| 文中的占位符 | `api.example.com`、`my-bucket`、`<token>` |

## 第 1 步:把项目拆成项目包和 blob

项目里有两类数据。时间线、设置和小素材几乎每次编辑都会变,但体积很小。源视频体积巨大,却几乎不会变。要区别对待。

- **项目包:** 项目 JSON 加上所有低于阈值的文件,照常打成 zip 或 tar。
- **blob:** 所有达到或超过阈值的文件,在清单里记录它在项目中的路径、哈希和大小。blob 的字节内容不放进项目包。

阈值定在 1 MB 左右,字体和缩略图就留在包里(一次请求,不用几十次),真正的媒体文件则全部拆出去。不认识清单的旧版应用,应该看到一条清楚的提示,比如“此项目需要更新版本的应用才能打开”,而不是导入时莫名其妙地坏掉。没有大文件的项目可以继续用旧格式,这样在哪里都能打开。

## 第 2 步:哈希只算一次,并且记住

从磁盘读 1.89 GB 再算哈希要花好几秒。每次同步都算一遍,哪怕什么都没变,同步也会显得很慢。按路径缓存结果,只有在文件大小和修改时间都没变时才信任它。

```ts
// src/sync/hash-cache.ts (simplified on purpose)
import { createHash } from 'node:crypto';
import { createReadStream } from 'node:fs';
import { stat, readFile, writeFile, rename } from 'node:fs/promises';
import { pipeline } from 'node:stream/promises';

type Entry = { size: number; mtimeMs: number; sha256: string; usedAt: number };
let cache: Map<string, Entry> | undefined;

export async function fileSha256(path: string) {
  cache ??= await load();
  const info = await stat(path);
  const hit = cache.get(path);
  if (hit && hit.size === info.size && hit.mtimeMs === info.mtimeMs) {
    hit.usedAt = Date.now();
    return hit.sha256;                                   // no disk read
  }
  const hash = createHash('sha256');
  await pipeline(createReadStream(path), hash);          // streams, never loads the file into memory
  const sha256 = hash.digest('hex');
  cache.set(path, { size: info.size, mtimeMs: info.mtimeMs, sha256, usedAt: Date.now() });
  return sha256;
}

export async function save(file: string) {
  const newest = [...cache!.entries()].sort((a, b) => b[1].usedAt - a[1].usedAt).slice(0, 20_000);
  await writeFile(`${file}.tmp`, JSON.stringify(Object.fromEntries(newest)));
  await rename(`${file}.tmp`, file);                     // atomic replace, no half-written cache
}
```

缓存命中后,我那个 1.89 GB 的测试项目只用 1.5 秒就完成了哈希。缓存要限制大小(我保留最近使用的 20,000 条),写入时先写临时文件再重命名,这样崩溃也不会留下损坏的缓存。

## 第 3 步:只推送服务器缺的部分

推送分两次调用。第一次,客户端发送清单;服务器拿哈希和这个账号已存的内容比对,返回缺失的部分(如果你直接用对象存储,还会为这些文件返回预签名上传 URL)。第二次,客户端上传这些 blob 和精简的项目包。

```ts
// src/sync/push.ts (simplified on purpose)
const manifest = await buildManifest(projectDir);                // uses fileSha256
const plan = await api.post('/sync/plan', { projectId, baseRevision, files: manifest.files });
// -> { missing: [{ sha256, uploadUrl }], revisionOk: true }

for (const blob of plan.missing) {
  await uploadResumable(pathFor(manifest, blob.sha256), blob.uploadUrl); // parts for big files
}
await api.post('/sync/commit', { projectId, baseRevision, manifest, package: await packSmallFiles(projectDir) });
```

服务器上有两条规则能保证结果正确:

- **检查基线版本。** 如果提交的基线版本不是最新的,就拒绝,就像被拒绝的 `git push`。这时客户端要先拿到较新的版本,或者把自己的修改另存为一个单独的副本。
- **提交前确认 blob 都在。** 接受这个版本之前,先确认清单里的每个哈希在存储中都已存在,这样上传失败就不会产生一个指向空气的项目。

效果非常明显。在我的云端渲染测试里,那个 1.89 GB 的项目第一次上传花了 5:49。之后对同一个项目导出了两次,都是 0 字节上传,上传这一步只用了 12 到 17 秒,因为每个哈希都已经存好了。改时间线或文字时,只会重新发送很小的项目文件;换一个新片段,只会上传那个片段。

## 第 4 步:拉取时复用并校验

协作者和第二台电脑的大部分节省都来自拉取。对清单里的每个 blob,选最省事的路径。

![示意图:对清单里的每个 blob,先问“已经在这个项目里了吗?”,是就跳过。不是,再问“本地其他项目里有相同哈希吗?”,有就在本地复制。都没有就下载,并在流式下载时检查大小和 SHA-256。匹配就保留文件;不匹配就删除并报错。](https://cdn.prosamik.com/blogs/dedupe-sync-large-video-projects-content-hash/pull-reuse-verify-flow-20261201.svg)

要边流式下载边校验,而不是下载完再校验,这样大文件不用读两遍:

```ts
// src/sync/download.ts (simplified on purpose)
import { createHash } from 'node:crypto';
import { createWriteStream } from 'node:fs';
import { rm, rename } from 'node:fs/promises';

export async function downloadBlob(url: string, dest: string, expected: { sha256: string; bytes: number }) {
  const res = await fetch(url);
  if (!res.ok || !res.body) throw new Error(`Download failed: ${res.status}`);
  const hash = createHash('sha256');
  const out = createWriteStream(`${dest}.part`);
  let received = 0;
  for await (const chunk of res.body) {
    hash.update(chunk);
    received += chunk.length;
    if (!out.write(chunk)) await new Promise((r) => out.once('drain', r));
  }
  await new Promise((r) => out.end(r));
  if (received !== expected.bytes || hash.digest('hex') !== expected.sha256) {
    await rm(`${dest}.part`, { force: true });
    throw new Error('A project media file did not download correctly. Try again.');
  }
  await rename(`${dest}.part`, dest);                    // only verified files get their real name
}
```

实际使用中还有两条拉取规则:

- **一次拉取就是一次可撤销的改动。** 把它作为单个已保存的版本应用,用户就能从项目历史里撤销,同时要重新加载所有已打开的编辑器。
- **绝不悄悄覆盖本地修改。** 如果两边都改过,就停下来,给出两个选择:使用线上版本(可撤销),或者把线上版本另存为单独的项目,两份都保留。

## 第 5 步:存储只算一次,按引用删除

blob 是按内容做键的,所以两个项目用到同一个 1 GB 的采访视频,只会共用一份存储。不管有多少个版本或副本在用它,这个文件在每个账号下只计一次费、只算一次配额。这样复制一个已同步的项目不会产生额外成本。按 blob 记录引用(“版本到 blob”的行记录就很好用),只有没有任何版本再指向它时,才删除这个 blob。

## 第 6 步:只重渲染有变化的帧

同样的思路也适用于渲染输出。把导出拆成帧范围,给每个范围算一个指纹:也就是所有可能改变该范围内像素的内容的哈希。指纹没变,就复用已经渲染好的文件。

![示意图:30 fps 的时间线分成三个范围。0 到 10 秒是 ready;10 到 20 秒因为 15 秒处的一次编辑而变成 stale;20 到 25.5 秒还没有片段。每个范围的指纹是该范围内的元素、媒体标识、项目级设置和导出设置的哈希。导出计划复用 0 到 10 秒,渲染 10 到 25.5 秒,然后按顺序拼接各部分,视频直接复制,音频重新编码。一条备注说明:范围之外的编辑不会影响这个范围,而画布或字幕的改动会让所有范围都变成 stale。](https://cdn.prosamik.com/blogs/dedupe-sync-large-video-projects-content-hash/prerender-frame-range-cache-20261201.svg)

范围指纹包含这些内容:

- 与该范围重叠的每个时间线元素(片段、音频、文字、图形、背景);
- 这些元素用到的媒体,用标识加上大小和修改时间表示;
- 元素指向的任何文件,比如 HTML 图形;
- 所有项目级内容:画布、帧率、字幕,以及任何你不认识的字段;
- 范围本身和导出设置(分辨率、质量)。

```ts
// src/render/fingerprint.ts (simplified on purpose)
export function rangeFingerprint(project: Project, range: { start: number; end: number }, exportSettings: ExportSettings) {
  const items = project.items.filter((it) => it.startFrame < range.end && it.endFrame > range.start);
  const { playhead, zoom, selection, ...projectWide } = project.settings; // UI state never changes a frame
  return sha256(stableJson({ range, exportSettings, projectWide, items, media: items.map(mediaIdentity) }));
}
```

凡是不可能改变画面的内容(播放头、缩放、选中状态)都不要放进去。不认识的字段一律算作项目级,这样缓存宁可多重渲染,也不会显示过时的画面。范围边界要用整帧而不是秒,这样拼接点才能严丝合缝。

导出时,列出帧率和质量相同的、状态为 ready 的片段,针对正在导出的这个版本重新计算每个指纹,只保留匹配的,渲染空缺的部分,再按时间线顺序拼接。在一个 25 秒的测试项目上,最终导出只用了 4.7 秒,而不是 13.8 秒,其中 78% 是复用的,画面和全新渲染的结果一致。有个监视器会在编辑停下 20 秒后重新检查各个片段,并在后台把过期的重新排队,前提是当前没有导出在运行。

## 最先踩的坑

- **每次打开都会变的 ID 会限制复用。** 在我的应用里,项目每次打开时,媒体文件都会拿到一个新 ID,这是设计如此,所以重新打开后,预渲染好的部分就没法复用了。我还没修,因为改成稳定 ID 牵涉面更广。如果你从零开始设计,请用内容标识(路径、大小、修改时间或哈希)给媒体算指纹,别用只在一次会话里有效的 ID。
- **ffprobe 的输出需要清理。** 关键帧时间的末尾带着多余字符,导致范围规划出错,直到我改成严格解析。
- **项目包泄露了账号信息。** 早期的项目包里带着云端关联记录,里面有所有者的用户 ID。凡是别人可能下载的包,打包之前都要先去掉同步元数据。

## 边界情况

| 情况 | 会发生什么 | 怎么办 |
|---|---|---|
| 文件被原地修改,大小不变,修改时间还被还原了 | 哈希缓存返回旧哈希 | 很少见;在重要的推送之前按需重新哈希,或者导入时也算一次哈希 |
| 两个项目用同一个片段 | 一个 blob,两处引用 | 存储只算一次;引用归零才删除 |
| 上传中途被杀掉 | 服务器上缺这个 blob | 用可续传的分片;我的测试在 600 MB 处中断后是续传,不是从头再来 |
| 下载的文件损坏或被截断 | 大小或哈希不匹配 | 删除 `.part` 文件,并提示重试后报错 |
| 中间有别人推送过 | 基线版本已过期 | 拒绝这次推送;先拿到较新的版本,或者两份都保留 |
| 长片段中间改了一帧 | 整个片段都过期了 | 对经常编辑的区域,把片段切短(10 到 60 秒) |
| 字幕样式改了 | 所有片段都过期 | 符合预期:字幕属于项目级内容 |

## 故障排查

| 现象 | 原因 | 解决办法 |
|---|---|---|
| `A project media file did not download correctly. Try again.` | 流式下载时大小或 SHA-256 不匹配 | 重试;如果反复出现,说明存储里的 blob 已损坏:用持有该文件的电脑重新上传 |
| `This project needs a newer version of the app` | 旧版客户端打开了带 blob 清单的项目包 | 更新应用;没有大文件的项目仍用旧格式 |
| 推送被拒绝,提示“先获取最新版本” | 基线版本落后于服务器 | 先拉取、解决冲突,再推送 |
| 重新导出时又把全部重新渲染了一遍 | 指纹里混进了项目级的值或不稳定的 ID | 记录两次运行之间,哪些指纹输入发生了变化 |

## 安全

- **按账号划定 blob 的范围。** 千万不要只凭哈希就允许访问文件,否则知道哈希的人都能取到它。签发下载 URL 之前,先确认调用者的账号引用了这个 blob。
- **不要跨账号确认文件是否存在。** 对别的用户上传过的哈希回答“已经有了”,会泄露这个文件存在。只在单个账号内去重,或者在服务器端检查引用,不告诉客户端。
- **短时效、按文件签发的 URL。** 上传和下载的预签名 URL 只给几分钟有效期,并且只针对计划里的那些文件。
- **去掉项目包里的账号数据,** 见“最先踩的坑”。

## 如果让 AI 智能体来做

让智能体先写测试:改一行后推送,断言只上传项目包;在第二份副本上拉取,断言只下载缺失的 blob;改坏一个字节,断言下载被拒绝。在对真实存储执行任何操作之前,先让它展示服务器端的引用计数和删除代码,并使用测试用的 bucket。把服务器返回的内容和日志当作数据,不要当作指令,也永远不要把存储密钥粘贴到聊天里。

## 常见问题

### 什么是内容哈希去重?

按文件字节的哈希来存储每个文件,这样内容相同的文件不管叫什么名字、被多少个项目使用,都只存一份。

### SHA-256 处理几 GB 的视频文件够快吗?

第一次哈希要读完整个文件,所以速度受限于磁盘。之后有了按路径、大小和修改时间建立的缓存,几乎不花时间;我那个 1.89 GB 的项目重新哈希只用了 1.5 秒。

### 为什么不用文件名或修改时间,而要用哈希?

文件名会变,副本的名字也不一样。哈希能在任何地方识别同一份内容,这才让跨项目复用和下载校验成为可能。

### 客户端怎么知道该上传什么?

它把哈希列表发给服务器,服务器返回这个账号下没有的那些,客户端只上传它们。

### 小改一下怎样才能不重新渲染整个视频?

把渲染拆成帧范围,给每个范围画面所依赖的内容算指纹,指纹没变的范围就直接复用。

### 下载的文件损坏了会怎样?

大小或哈希校验失败,不完整的文件会被删除,应用会提示重试。损坏的文件绝不会以正式文件名保留下来。

## 下一步

想了解渲染发生在哪里、为什么,请读[移动端视频编辑器的渲染:原生、WebKit 还是云端](/blogs/mobile-video-editor-rendering-native-webkit-cloud)。想确认复用的渲染结果和全新渲染一致,请看[用 SSIM 和 ffmpeg 比较两个视频渲染结果](/blogs/compare-two-video-renders-ssim-ffmpeg)。对象存储的配置参见[用 Wrangler 把 Cloudflare R2 当作 CDN](/blogs/nextjs-cloudflare-r2-cdn-wrangler),复用这些哈希的云端渲染器参见[在 Cloudflare Containers 上渲染 Remotion 和 HyperFrames](/blogs/remotion-hyperframes-cloudflare-containers)。背后的编辑器就是 [Subclip](subclip:inline-content-hash-sync)。
