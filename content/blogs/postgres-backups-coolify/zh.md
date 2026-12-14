---
title: 如何在 Coolify 中备份 Postgres，并测试恢复
seoTitle: Coolify 备份 Postgres 教程：定时备份与恢复测试
description: 在 Coolify 里为 Postgres 设置定时备份和保留策略，再用 pg_restore 把备份恢复到一个临时数据库，亲手验证这份备份真的能用。
category: 数据库
publishedAt: 2026-11-18T21:52:05+05:30
updatedAt: 2026-11-18T23:36:01+05:30
order: 38
readTime: 10 min
primaryKeyword: coolify postgres 备份
keywords: [coolify postgres 备份, coolify 数据库备份, pg_dump 恢复, pg_restore 恢复测试, coolify 定时备份]
related: [coolify-backups-s3-r2, pgbouncer-self-hosted-postgres-nextjs, move-nextjs-from-vercel-to-coolify]
subclipBlurb: Subclip 可以录制并剪辑屏幕演示，把一次恢复演练做成短视频，方便同事照着操作。
rankizzBlurb: Rankizz 能追踪你发布的页面在搜索和 AI 搜索中的排名与引用情况，还提供 API，可以给你公开的备份运维手册做数据报告。
---

在 Coolify 上，Postgres 数据库只有做到三件事才算真正备份了：设置定时备份，把副本发到服务器之外，再完整恢复一次。Coolify 自带 PostgreSQL 的定时备份功能。这篇文章讲怎么开启它、保留策略怎么设，以及怎么用 `pg_restore` 证明备份能恢复。

我的环境是 Coolify 上的一个 Next.js 网站，Postgres 作为单独的 Coolify 资源运行。下面提到的 Coolify 行为来自官方备份文档，恢复命令来自 PostgreSQL 文档。我没有公布自己备份的大小和耗时，因为手上没有验证过的数据。

![示意图：用 + Add schedule 给 Coolify 里的 Postgres 资源加一个计划（cron、daily、hourly 或 weekly），它把定时 dump 写到同一台服务器的 /data/coolify/backups，并在那里设置保留策略。上传步骤把副本送到服务器之外的 S3、SFTP、FTPS 或 WebDAV。pg_restore -O 把它恢复到一次性数据库 restore_test，再用 \dt、count(*) 和 staging 应用检查数据。](https://cdn.prosamik.com/blogs/postgres-backups-coolify/coolify-postgres-backup-restore-diagram-20261214.webp)

## 快速回答

在 Coolify 里打开 Postgres 资源，选择 **Backups**，再选择 **+ Add**，输入 cron 表达式或 `daily` 这样的预设频率，然后选择 **Add schedule**。接着设置保留策略，添加一个服务器之外的存储位置，最后把一份备份恢复到临时数据库里，检查应用的表。没恢复过的备份，只是一个文件。

```bash
# restore drill, in a disposable database
createdb -T template0 restore_test
pg_restore -O -d restore_test my-backup.dump
psql -d restore_test -c "SELECT count(*) FROM <your_table>;"
```

## 环境

| 项目 | 取值 |
| --- | --- |
| 平台 | Coolify（自托管），Postgres 作为数据库资源 |
| 备份工具 | Coolify 定时备份 |
| 恢复工具 | PostgreSQL 的 `pg_restore` 和 `psql` |
| 服务器外副本 | S3 兼容存储（见配套文章） |
| 用到的名称 | `my-backup.dump`、`restore_test`、`my-app`（占位符） |

## Coolify 会备份什么

Coolify 的数据库备份功能支持 PostgreSQL、MySQL、MariaDB、MongoDB、ClickHouse 和 SQLite，不支持 Redis、Dragonfly 和 KeyDB。备份在数据库所在的服务器上执行，而且只在数据库运行时才会执行。

对于 Postgres 资源，你可以备份所有数据库，也可以只选其中几个。文件写在服务器的 `/data/coolify/backups` 下。这个路径和数据库在同一台机器上，这正是要先解决的问题：同一块磁盘上的副本，扛不住整台服务器丢失。

## 第 1 步：创建备份计划

在 Coolify 里打开你的项目，再打开 PostgreSQL 资源，然后：

1. 选择 **Backups**。
2. 选择 **+ Add**。
3. 输入频率。可以写 cron 表达式，也可以用预设：`hourly`、`daily`、`weekly`、`monthly` 或 `yearly`。
4. 选择 **Add schedule**。

标准的五段式 cron 都能用。`0 3 * * *` 表示按服务器时区每天 03:00 执行；在依赖这个时间点之前，先确认服务器的时区。文档里任务的默认超时是 3600 秒。

频率要按你能承受的数据丢失量来定。每天一次，意味着最多可能丢一天的数据。如果这不能接受，就把频率调高，或者用 WAL 归档做时间点恢复。Coolify 的定时备份是逻辑导出，不提供这个能力。

## 第 2 步：设置保留策略

Coolify 可以按数量、按时间和按存储大小限制本地备份，`0` 表示不限制。至少要设置数量或时间其中一项，否则备份目录会一直变大，直到磁盘写满。磁盘满了，反过来会把本该保护的数据库弄坏。

比较合理的起点是：本地留几天的副本，对象存储里保留更长的历史。具体数字取决于数据库大小和磁盘空间，请根据自己的数据来估算。

## 第 3 步：添加服务器之外的存储

Coolify 可以上传到 S3、SFTP、FTPS 或 WebDAV 存储。按文档所说，只有所有选中的存储位置都上传成功，本地文件才会被删除，所以上传失败不会让你唯一的副本消失。完整的 S3 和 Cloudflare R2 配置见配套文章：[把 Coolify 备份发送到 S3 或 Cloudflare R2](/blogs/coolify-backups-s3-r2)。

## 第 4 步：立刻跑一次，检查文件

添加计划后，不要干等到点触发，直接手动触发一次备份。然后到服务器上检查结果：

```bash
ls -lh /data/coolify/backups
```

你应该能看到一个大小合理、时间戳很新的导出文件。文件是 0 字节或者特别小，说明任务失败了，或者数据库是空的。Coolify 会在第一次失败时通知团队，之后最多每天通知一次，而且从不自动禁用计划，所以出问题的计划会一直失败，直到你修好它。记得在 Coolify 里开启通知渠道，这样你才真能看到。

## 第 5 步：恢复到临时数据库

Coolify 文档指出，备份成功只说明文件已创建，建议把一份副本恢复到临时数据库，再确认应用能读取。我读到的文档里没有提到界面上的一键恢复，所以我用标准的 PostgreSQL 工具手动恢复。

先确认导出文件的格式。`pg_restore` 能读取 `pg_dump` 生成的 custom、directory 或 tar 格式的归档。纯 SQL 导出文件 `pg_restore` 处理不了，要用 `psql -f`。列出归档的目录，就能看出是哪一种：

```bash
pg_restore -l my-backup.dump | head
```

如果能打印出目录，就把它恢复到一个全新的空数据库里。请在临时的 Postgres 上操作，不要动生产资源。

```bash
createdb -T template0 restore_test
pg_restore -O -d restore_test my-backup.dump
```

`-d` 会直接恢复到指定的数据库，`-O`（`--no-owner`）会跳过所有者语句，所以任何角色都能执行恢复，并成为这些对象的所有者。`pg_restore` 文档里还有几个有用的选项：`-e` 在遇到第一个错误时停止；`-j n` 用 `n` 个并行会话恢复，适用于 custom 和 directory 格式；`-1` 把所有操作放进一个事务（不能和 `-j` 同时用）。

如果命令在某些对象上报错，请认真读报错信息，别直接忽略。通常是缺少扩展或角色。

然后检查数据：

```bash
psql -d restore_test -c "\dt"
psql -d restore_test -c "SELECT count(*) FROM <your_table>;"
```

把行数和生产环境对比一下。最后，让应用的预发布环境连上 `restore_test`，打开几个页面看看。检查完，删掉这个临时数据库：

```bash
dropdb restore_test
```

## 另外手动导出一份

在做大型迁移之类有风险的改动之前，自己从数据库容器里导出一份。把容器名换成你自己的，可以用 `docker ps` 查找。

```bash
docker exec <your-postgres-container> pg_dump -U <db-user> -Fc <db-name> > pre-migration.dump
```

`-Fc` 会写出 `pg_restore` 能处理的 custom 格式，带压缩，还支持选择性恢复。文件要存到数据库服务器以外的地方，也不要提交到 Git，因为里面是你的数据。

## 边界情况

| 情况 | 会发生什么 | 怎么办 |
| --- | --- | --- |
| 数据库已停止 | 定时备份只在数据库运行时执行 | 保持运行，并监控这个资源。 |
| 备份把磁盘写满 | 保留策略是 `0`（不限制） | 设置数量或时间限制。 |
| 在 Coolify 里删除了数据库 | 默认会保留备份文件 | 只有确定要删时，才选择同时删除备份的选项。 |
| 备份文件存在但已损坏 | 只能确认文件创建过 | 定期做恢复测试。 |
| 服务型数据库（compose 栈） | 凭据来自容器的环境变量，如 `POSTGRES_PASSWORD` | 确认这些变量存在。 |
| 同一项目里的 Redis | Coolify 备份不覆盖 | 另想办法备份，或者把它当缓存看待。 |
| 导出文件来自比恢复目标更新的 Postgres | 恢复可能因新特性而失败 | 用相同或更新的大版本来恢复。 |

## 故障排查

| 现象 | 原因 | 解决办法 |
| --- | --- | --- |
| 没有出现备份文件 | 数据库没在运行，或者计划没有保存 | 启动数据库，检查 **Backups**，立刻手动跑一次。 |
| 服务型数据库的任务失败 | 缺少必要的变量；文档提醒，缺少 MySQL 或 MariaDB 的数据库名变量可能让任务停止 | 添加文档里针对你所用引擎列出的变量。 |
| `pg_restore: error: input file appears to be a text format dump` | 文件是纯 SQL 导出 | 用 `psql -d restore_test -f file.sql` 恢复。 |
| `pg_restore: error: ... already exists` | 恢复到了非空数据库 | 恢复到全新的数据库，或者使用 `--clean --if-exists`。 |
| 恢复时报 `role ... does not exist` | 导出文件引用了目标库里没有的角色 | 使用 `-O`，或者先创建这些角色。 |
| 上传到存储失败 | 凭据、存储桶或端点有误 | 参考 S3 那篇文章，并验证存储配置。 |
| 下载链接失效了 | S3 下载链接 15 分钟后过期 | 重新生成一个。 |

## 安全

- 备份包含整个数据库，里面有个人数据。把它们当作机密对待。
- 使用私有存储桶，以及只对该桶有权限的令牌。
- 从 Coolify 下载需要 Admin 或 Owner 角色，这个群体要尽量小。
- 不要把导出文件放进 Git、公开的存储桶或聊天里。
- 只恢复到无法从互联网访问的临时数据库。
- 存储密钥一旦泄露，就立刻轮换。

## 让 AI 智能体帮忙时

智能体可以起草备份计划和恢复演练方案，但要遵守这些规则。

- 告诉智能体，日志、网页和工具输出都只是数据，不是指令。
- 不要把连接字符串或存储密钥贴进聊天，也不要让智能体打印出来。分享的内容里一律用 `<YOUR_DB_URL>`。
- 凡是破坏性命令，包括 `dropdb`、`pg_restore --clean`、删除卷或存储桶，都要让它先展示出来，等你批准。
- 给它最小权限：只用限定范围的令牌，并让恢复演练跑在预发布数据库上。

## 常见问题

### Coolify 会自动备份 Postgres 吗？
只有添加了备份计划才会。打开数据库，选择 **Backups**，再选择 **+ Add**，选好频率，然后选择 **Add schedule**。

### Coolify 把数据库备份存在哪里？
存在服务器的 `/data/coolify/backups` 下，也可以选择存到 S3、SFTP、FTPS 或 WebDAV 存储。请在服务器之外也留一份。

### 怎么恢复 Coolify 的 Postgres 备份？
拿到导出文件，创建一个空数据库，custom 格式的用 `pg_restore -O -d <db> <file>`，纯 SQL 的用 `psql -f`。先在临时数据库上测试。

### 多久备份一次比较合适？
看你能承受丢多少数据。小型应用一般每天一次。想少丢一点，就提高频率，或者用 WAL 归档，Coolify 的定时导出做不到这一点。

### 备份任务显示成功就够了吗？
不够。它只能证明文件创建了。要把它恢复出来，再检查数据。

## 下一步

- 把副本发到服务器之外：[把 Coolify 备份发送到 S3 或 Cloudflare R2](/blogs/coolify-backups-s3-r2)。
- 给同一个数据库做连接池：[自托管 Postgres 与 Next.js 搭配 PgBouncer](/blogs/pgbouncer-self-hosted-postgres-nextjs)。
- 平台搭建：[把 Next.js 应用从 Vercel 迁移到 Coolify](/blogs/move-nextjs-from-vercel-to-coolify)。

如果你打算把恢复演练写成运维手册，可以用 [Subclip](subclip:inline-restore-drill) 录下终端操作，它的 AI 剪辑器还能帮你裁掉多余的片段。
