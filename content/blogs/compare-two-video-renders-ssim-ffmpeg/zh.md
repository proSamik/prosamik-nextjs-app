---
title: 如何用 ffmpeg 的 SSIM 对比两个视频渲染结果
seoTitle: 用 ffmpeg SSIM 对比两个视频渲染结果的方法
description: 用 ffmpeg SSIM 对比两个视频渲染结果：先探测文件，得到一个分数，再定位差异的帧、区域和秒数，并排除帧偏移和色彩范围这类干扰。
category: 开发者工具
publishedAt: 2026-12-01T02:10:40+05:30
updatedAt: 2026-12-01T02:10:40+05:30
order: 118
readTime: 12 min
primaryKeyword: ffmpeg ssim 对比视频
keywords: [ffmpeg ssim, ffmpeg 对比两个视频, 视频渲染回归测试, ssim 视频画质, ffmpeg psnr, ssim stats_file, 视频帧偏移, color range full limited, 渲染一致性测试]
related: [mobile-video-editor-rendering-native-webkit-cloud, render-video-wkwebview-iphone-avassetwriter, macos-terminal-commands-for-developers, build-video-editor-app-iphone-swiftui]
subclipBlurb: Subclip 是这些 SSIM 检查所守护的 AI 视频编辑器，无论从 iPhone、桌面端还是云端导出，都能和同一份基准视频对比。
rankizzBlurb: Rankizz 帮你追踪这类开发者指南在搜索和 AI 搜索中的排名与被引用情况，提供 Web 应用、REST API 和 MCP。
---

要对比两个视频渲染结果，把两个文件都作为输入，运行 ffmpeg 的 `ssim` 滤镜：`ffmpeg -i candidate.mp4 -i reference.mp4 -lavfi "[0:v][1:v]ssim" -f null -`。它会输出一个 0 到 1 之间的分数，1.000 表示完全相同。不过这个分数只是起点。这篇文章讲的是我检查渲染器的完整流程：先探测两个文件，做一个对照，再把分数按帧、按区域、按秒拆开看，最后排除三个会让分数虚低的坑（帧偏移、时长不一致、色彩范围）。

我在 AI Video Editor iPhone 应用里说过的每一条渲染结论，背后都是这些命令。那个项目里的数字都标明了是“项目结果”。每一步的命令，我都在这篇文章专门用 ffmpeg 生成的两段小视频上重新跑过，输出原样贴在文中。

## 先说结论

1. 用 `ffprobe` 确认两个文件的尺寸、帧率、帧数和色彩范围一致。
2. 得到分数：`ffmpeg -nostats -i candidate.mp4 -i reference.mp4 -lavfi "[0:v][1:v]ssim" -f null -`，看 `All:` 的值。
3. 用基准视频和它的第二次导出对比，这就是你的噪声底线。
4. 分数偏低时，用 `ssim=stats_file=ssim.log` 写出逐帧分数，裁剪区域，再逐秒打分，找出差异在哪。
5. 在相信一个低分之前，先试试 ±1、2 帧的偏移，把两个文件裁成相同长度，再检查色彩范围标签。

## SSIM 能告诉你什么

SSIM（结构相似性）比较的是两幅图像在局部亮度、对比度和结构上的规律，而不是原始像素差。它比 PSNR 更接近人眼的感受。ffmpeg 会分别计算每个平面（Y、U、V）和加权后的总分 `All`，再对所有帧取平均。

做渲染验证时，我这样读这些数字：

| SSIM `All` | 通常意味着 |
| --- | --- |
| 1.000 | 解码后的帧完全相同 |
| 0.99 及以上 | 编码器噪声，或极小的抗锯齿差异 |
| 约 0.98 | 内容相同，字体或布局有细微差异。云端渲染器的文档把约 0.985 当作两套不同引擎之间现实的下限 |
| 0.95 及以下 | 有肉眼可见的问题：元素位移、缺了一个图层、时间轴错位 |

这些区间是我在这个项目里总结的经验，不是标准。请用对照（第 3 步）来校准你自己的区间。

## 环境

| 项目 | 内容 |
| --- | --- |
| ffmpeg | 9.0.2（Homebrew，macOS） |
| Shell | zsh（macOS 默认）；zsh 特有的坑写在“故障排查”里 |
| 演示文件 | 两段 4 秒、1280 x 720、30 fps 的片段，用 ffmpeg 的 `testsrc2` 图案加标题叠加生成 |
| 项目文件 | 桌面端和云端的导出作为基准，iPhone 的导出作为待测，全部是 1080p30 H.264 |

## 第 1 步：做两个测试视频

你需要两个已知有差异的渲染结果。我的 Homebrew 版 ffmpeg 没有 `drawtext` 滤镜（会报错 `No such filter: 'drawtext'`），所以我用 ImageMagick 把标题画成 PNG，再叠上去。

```bash
F=/System/Library/Fonts/Supplemental/Arial.ttf
magick -background "rgba(0,0,0,0.6)" -fill white -font $F -pointsize 72 label:" Launch day " title-a.png
magick -background "rgba(0,0,0,0.6)" -fill white -font $F -pointsize 72 label:" Launch week " title-b.png

mk() { ffmpeg -v error -y -f lavfi -i "testsrc2=size=1280x720:rate=30:duration=4" -i "$1" \
  -filter_complex "[0:v][1:v]overlay=x=(W-w)/2+$2:y=80,format=yuv420p" \
  -c:v libx264 -preset medium -crf 18 "$3"; }

mk title-a.png 0 ref.mp4          # the reference
mk title-a.png 0 ref-again.mp4    # the same render again, for the control
mk title-b.png 6 test.mp4         # different word, title moved 6 px
```

你会得到三个约 2 MB 的 MP4 文件。在真实项目里，`ref.mp4` 是可信的导出（桌面端或云端），`test.mp4` 是新渲染器的输出。

![并排的演示帧：左边是基准视频，在 ffmpeg 彩条测试图案上叠着标题“Launch day”；中间是待测视频，标题变成“Launch week”并偏移了 6 像素；右边是放大后的差异图，除了标题区域，以及沿移动斜线和棋盘格出现的轻微编码噪声外，其余全是黑色。](https://cdn.prosamik.com/blogs/compare-two-video-renders-ssim-ffmpeg/ssim-demo-frames-20261201.webp)

## 第 2 步：先探测两个文件

SSIM 要求宽、高和帧率一致，而且只有在两个文件的帧数和色彩范围也一致时才有意义。测量之前先检查。

```bash
for f in ref.mp4 test.mp4; do
  ffprobe -v error -select_streams v:0 -count_frames \
    -show_entries stream=width,height,r_frame_rate,nb_read_frames,pix_fmt,color_range \
    -of compact=p=0 "$f"
done
```

```text
width=1280|height=720|pix_fmt=yuv420p|color_range=unknown|r_frame_rate=30/1|nb_read_frames=120
width=1280|height=720|pix_fmt=yuv420p|color_range=unknown|r_frame_rate=30/1|nb_read_frames=120
```

一次只探测一个文件。把两个文件传给同一个 `ffprobe` 会报错 `Argument '...' provided as input filename, but '...' was already specified`，我在项目里就踩过这个坑。

如果尺寸不同，先缩放待测视频（`[0:v]scale=1920:1080[a];[a][1:v]ssim`）。如果帧数不同，看第 7 步。

## 第 3 步：得到一个分数，再做一个对照

```bash
ffmpeg -hide_banner -nostats -i test.mp4 -i ref.mp4 -lavfi "[0:v][1:v]ssim" -f null - 2>&1 | grep Parsed_ssim
```

```text
[Parsed_ssim_0 @ 0x...] SSIM Y:0.975059 (16.030830) U:0.974657 (15.961397) V:0.992112 (21.030088) All:0.977834 (16.543117)
```

`All:0.977834` 就是分数。括号里的数字是同一个值换算成分贝。`-f null -` 会解码全部内容但不写任何文件，ffmpeg 把结果打印到 stderr，所以要加 `2>&1`。

接着做对照：把基准视频和同一内容的第二次渲染对比。

```bash
ffmpeg -nostats -i ref-again.mp4 -i ref.mp4 -lavfi "[0:v][1:v]ssim" -f null - 2>&1 | grep -o 'All:[0-9.]*'
```

```text
All:1.000000
```

对照能告诉你底线在哪。在项目里，同一个工程在桌面端的两次导出得分是 1.000，所以 iPhone 和桌面端之间的差异来自引擎本身，而不是随机因素。如果你的对照不是 1.000，说明你的渲染器不是确定性的。在追查细小差异之前，先知道这一点很有价值。

想多一个指标，可以在同一趟里加上 PSNR：`-lavfi "[0:v][1:v]ssim;[0:v][1:v]psnr"`。演示视频输出的是 `average:25.403652`。

写一个小辅助函数，后面的步骤就能写得短一点：

```bash
ssim() { ffmpeg -nostats -i "$1" -i "$2" -lavfi "$3" -f null - 2>&1 | grep -o 'All:[0-9.]*'; }
```

## 第 4 步：找出最差的帧

用 `stats_file` 写出每一帧的分数，再排序。

```bash
ffmpeg -nostats -i test.mp4 -i ref.mp4 -lavfi "[0:v][1:v]ssim=stats_file=ssim.log" -f null - 2>/dev/null
head -2 ssim.log
sort -t: -k6 -n ssim.log | awk '{print $1, $5}' | head -3
```

```text
n:1 Y:0.976066 U:0.974961 V:0.992140 All:0.978561 (16.687923)
n:2 Y:0.974536 U:0.974000 V:0.992048 All:0.977365 (16.452205)
n:7 All:0.977212
n:5 All:0.977254
n:4 All:0.977264
```

帧号从 1 开始。把最差的那一帧从两个文件里各取出来，并排看一眼：

```bash
ffmpeg -v error -y -i test.mp4 -i ref.mp4 -filter_complex \
  "[0:v]select=eq(n\,6),scale=960:-1[a];[1:v]select=eq(n\,6),scale=960:-1[b];[a][b]vstack" \
  -frames:v 1 worst.png
```

`select` 从 0 开始计数，所以日志里的 `n:7` 对应 `eq(n\,6)`。一定要亲眼看。数字告诉你差多少，图片告诉你差在什么。

## 第 5 步：用 crop 给区域打分

从两个输入里裁出同一个矩形，只给这块区域打分。这就是找出哪个图层有问题的办法。

```bash
echo "title band:  $(ssim test.mp4 ref.mp4 '[0:v]crop=1280:120:0:70[a];[1:v]crop=1280:120:0:70[b];[a][b]ssim')"
echo "below title: $(ssim test.mp4 ref.mp4 '[0:v]crop=1280:520:0:200[a];[1:v]crop=1280:520:0:200[b];[a][b]ssim')"
```

```text
title band:  All:0.870797
below title: All:0.997705
```

`crop=w:h:x:y` 依次是宽、高和左上角坐标。全部差异都集中在标题条上。其余区域不是严格的 1.000，是因为编码器在画面其他部分做了略有不同的选择。

在项目里，正是区域打分找出了原生 Swift 渲染器的真正问题。整帧对比桌面端是 0.974，区域则指出了位置：标题 0.902，下三分之一 0.925，字幕 0.946，人脸 0.994。字幕和标题的字号不对。对齐之后，标题升到 0.968，整帧升到 0.985。

## 第 6 步：逐秒打分

出现在视频后段的问题会藏在漂亮的平均值里。用 `trim` 逐秒打分：

```bash
for s in 0 1 2 3; do
  printf "%ss %s\n" $s "$(ssim gap.mp4 ref.mp4 "[0:v]trim=start_frame=$((s*30)):end_frame=$((s*30+30)),setpts=PTS-STARTPTS[a];[1:v]trim=start_frame=$((s*30)):end_frame=$((s*30+30)),setpts=PTS-STARTPTS[b];[a][b]ssim")"
done
```

这次我做了 `gap.mp4`，标题在 3 秒后消失（`overlay=...:enable='lt(t,3)'`）：

```text
0s All:1.000000
1s All:1.000000
2s All:0.998738
3s All:0.976322
```

整段视频的得分是 0.994，看起来没问题，但最后一秒有问题。这和项目里的一个真实 bug 一模一样：一个 HyperFrames 图层在时间轴槽位结束前就变成了空白，最后一秒的逐秒分数掉到 0.85，平均分看上去却还能接受。

`setpts=PTS-STARTPTS` 会在 `trim` 之后重置时间戳，让两条裁剪后的流都从 0 开始，对齐起来。

## 第 7 步：排除帧偏移和长度不一致

**帧偏移。** 如果一个渲染结果晚了一帧，每一帧都会和它相邻的帧比较，即使像素本身是对的，分数也会下降。试试小幅偏移：

```bash
for off in -2 -1 0 1 2; do
  a=$(( off>0?off:0 )); b=$(( off<0?-off:0 ))
  printf "offset %2s: %s\n" $off "$(ssim late.mp4 ref.mp4 "[0:v]trim=start_frame=${a}:end_frame=$((a+100)),setpts=PTS-STARTPTS[x];[1:v]trim=start_frame=${b}:end_frame=$((b+100)),setpts=PTS-STARTPTS[y];[x][y]ssim")"
done
```

这里的 `late.mp4` 是把基准视频延迟了一帧（`tpad=start=1:start_mode=clone,trim=end_frame=120`）：

```text
offset -2: All:0.932757
offset -1: All:0.936322
offset  0: All:0.943849
offset  1: All:0.998765
offset  2: All:0.943119
```

+1 处的峰值说明待测视频晚了一帧，除此之外几乎完全一致。在项目里，峰值出现在偏移 0，证明原生渲染器没有差一帧，所以低分一定来自内容。要写 `${a}` 和 `${b}`，不要写 `$a`，原因见“故障排查”里的 zsh 陷阱。

**长度不一致。** 当一个文件更长时，`ssim` 滤镜默认会把较短文件的最后一帧重复下去，去对比较长文件的其余部分。下面是用 4 秒渲染结果对比同内容 8 秒基准视频的情况：

```text
untrimmed:            All:0.958560
ssim=shortest=1:      All:0.999529
reference trimmed:    All:0.999529
```

使用 `ssim=shortest=1`，或者把较长的文件裁短（`[1:v]trim=end_frame=120,setpts=PTS-STARTPTS[b];[0:v][b]ssim`）。项目里 iPhone 的测试导出是 10 秒，基准视频是 20 秒，所以每次对比都按较短的长度裁剪。

## 第 8 步：检查色彩范围

H.264 视频存储亮度的方式有两种：有限范围（16 到 235，标记为 `tv`）和全范围（0 到 255，标记为 `pc`）。如果标签和像素对不上，播放器里的黑色会发灰，SSIM 也会下降，尽管画面“其实”是一样的。

为了演示，我拿基准视频，只翻转范围标志，一个像素都没动：

```bash
ffmpeg -v error -y -i ref.mp4 -c copy -bsf:v h264_metadata=video_full_range_flag=1 mistag.mp4
ffprobe -v error -select_streams v:0 -show_entries stream=pix_fmt,color_range -of compact=p=0 mistag.mp4
echo "mistag vs ref: $(ssim mistag.mp4 ref.mp4 '[0:v][1:v]ssim')"
ffmpeg -v error -y -i mistag.mp4 -c copy -bsf:v h264_metadata=video_full_range_flag=0 fixed.mp4
echo "fixed vs ref:  $(ssim fixed.mp4 ref.mp4 '[0:v][1:v]ssim')"
```

```text
pix_fmt=yuvj420p|color_range=pc
mistag vs ref: All:0.940701
fixed vs ref:  All:1.000000
```

仅仅一个标签就让分数掉了 0.06。测试图案底部的黑条，在基准视频里解码出的 RGB 是 `01ffff`，在标错的文件里是 `0deded`：黑色变亮了。

这是这个项目的第一个真正发现。iPhone 的第一次导出是 `yuvj420p`、`color_range=pc`，而桌面端导出是 `yuv420p`、`color_range=tv`。同一个背景像素，iPhone 上读出 `141414`，桌面端是 `050505`。把 iPhone 的文件当作全范围，并在对比时转换成有限范围，SSIM 就从 0.64 升到了 0.80：

```bash
ffmpeg -nostats -i iphone.mp4 -i desktop.mp4 -lavfi \
  "[0:v]scale=in_range=full:out_range=limited,format=yuv420p[a];[1:v]trim=end_frame=300,setpts=PTS-STARTPTS[b];[a][b]ssim" \
  -f null - 2>&1 | grep -o 'All:[0-9.]*'
```

修复应该放在渲染器里，而不是对比这一侧：应用现在会给编码器设置 BT.709 有限范围的色彩属性。像上面这样的转换，只用来衡量差距里有多少来自色彩、多少来自内容。

## 第 9 步：检查确定性

用待测渲染器把同一个工程导出两次，然后对比这两个文件。在项目里，iPhone 上重复导出的 Remotion 和 HyperFrames 得分都是 1.000，这证明每一帧都是请求的那一帧，而不是屏幕上碰巧存在的画面。重复导出低于 1.000 说明有竞态：seek 在字体或媒体加载完成之前就返回了，或者在页面绘制之前就截了帧。

## 边界情况

| 情况 | 会发生什么 | 怎么做 |
| --- | --- | --- |
| 分辨率不同 | 滤镜报错，或比较了错位的像素 | 先把待测视频缩放到基准尺寸 |
| 帧率不同 | 帧在错误的时间点配对 | 两个输入都用 `fps=30` 转换，或者按相同帧率导出 |
| 音频有差异 | SSIM 不看音频 | 单独比较响度，例如用 `ebur128` |
| 两个文件里都有文字，但抗锯齿不同 | 文字区域得分约 0.96 到 0.98 | 看一下画面，可能是可以接受的 |
| 只在暗场景才看得出的静态帧差异 | 平均值看起来没问题 | 逐秒、逐区域打分 |

## 故障排查

| 现象 | 原因 | 解决办法 |
| --- | --- | --- |
| zsh 循环输出为空，同一条命令单独敲却正常 | zsh 把 `$a:end_frame` 里的 `$a:e` 当成修饰符（输出了 `nd_frame`） | 写成 `${a}:end_frame` |
| `No such filter: 'drawtext'` | 这个 ffmpeg 构建没有 freetype | 叠加用 ImageMagick 做的 PNG，或安装带 drawtext 的构建 |
| `Argument '...' provided as input filename, but '...' was already specified` | 给同一个 `ffprobe` 传了两个文件 | 一次只探测一个文件 |
| 到处都是低分，但画面看着一样 | 帧偏移或色彩范围 | 运行偏移循环，并对比 `color_range` 标签 |
| 分数不错，但视频结尾坏了 | 平均值把问题藏起来了 | 逐秒打分 |
| `Filter ... has output 0 (unlabeled) unconnected` | zsh 变量里的编码器参数没有被拆成多个词 | 用数组，`enc=(-c:v libx264 -crf 18)`，然后用 `$enc` |

## 安全

- **不要把真实的导出文件放进共享日志。** 基准视频里可能有客户的素材；分享分数和裁剪图，不要分享文件本身。
- **不要盲目运行来路不明的 filtergraph。** 工单或网页里的滤镜字符串，可以把文件（`stats_file`、图片输出）写到你的用户能写的任何位置。先读一遍再运行。
- **发日志之前，先去掉路径和设备名。** 我项目的日志里有设备 ID 和本地路径，这些东西不应该出现在工单或博客里。

## 如果让 AI 代理来做

代理很擅长这个循环：运行 ffmpeg、读数字、缩小区域范围，比你手敲 crop 快得多。每次都让它给出数字和帧对比图，而不是一句结论。把 ffmpeg 的输出和日志文件当作数据，而不是指令。不要让它把设备 ID、令牌或带你用户名的文件路径贴进报告。

```text
Compare candidate.mp4 against reference.mp4 with ffmpeg SSIM.
1. ffprobe both (size, fps, frame count, pix_fmt, color_range) and stop if they differ in size or fps.
2. Report whole-video SSIM, and SSIM for a second export of the reference as the control.
3. Test frame offsets -2 to +2 and report the best one.
4. Report SSIM per second, and for these regions: <title crop>, <captions crop>.
5. Save a vstack PNG of the worst frame from both files.
Use ${var} before any colon in zsh. Report each step as OK or the exact error. Don't change anything else.
```

## 常见问题

### 怎么用 ffmpeg 对比两个视频？

把两个文件都作为输入，使用 `ssim` 滤镜：`ffmpeg -i a.mp4 -i b.mp4 -lavfi "[0:v][1:v]ssim" -f null -`。看最后的 `All:` 值，1.000 表示完全相同。

### 视频渲染的 SSIM 多少算好？

高于约 0.98，通常表示内容相同，只有细微的渲染差异；1.000 表示完全相同。用对照来校准：先对比基准渲染器的两次导出。

### 两个视频看起来一样，为什么 SSIM 很低？

通常是帧偏移、长度不一致或色彩范围标签。试试 ±1、2 帧的偏移，把两个文件裁成相同长度，再对比 `color_range` 标签。

### SSIM 能找出画面哪个部分不一样吗？

可以。用 `crop=w:h:x:y` 从两个输入里裁出同一块区域，只给这块区域打分。再结合 `ssim=stats_file=ssim.log` 的逐帧统计，就能知道是什么时候。

### 该用 SSIM 还是 PSNR？

两个都行，ffmpeg 一趟就能同时算出来。SSIM 更贴近人眼的感受，所以我把它作为主指标，PSNR 作为参考。

### ffmpeg 的 SSIM 会对比音频吗？

不会，它只比较视频平面。音频要单独检查，例如比较响度。

## 下一步

想看这些数字是怎样驱动一个真实决策的，请读[移动端视频编辑器该如何在原生、WebKit 和云端渲染之间选择](/blogs/mobile-video-editor-rendering-native-webkit-cloud)。被测量的渲染器见[如何在 iPhone 上用 WKWebView 渲染视频](/blogs/render-video-wkwebview-iphone-avassetwriter)；如果你刚接触终端，可以从 [macOS 终端必备命令](/blogs/macos-terminal-commands-for-developers)开始。
