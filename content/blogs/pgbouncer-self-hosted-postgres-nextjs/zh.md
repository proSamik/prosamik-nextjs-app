---
title: 自托管 Postgres 搭配 Next.js 怎么用 PgBouncer
seoTitle: PgBouncer 连接池配置：自托管 Postgres 与 Next.js
description: 在 Next.js 应用和自托管 Postgres 之间加一层 PgBouncer：事务级连接池、最小配置、迁移走直连 URL，以及事务池模式下有哪些功能不能用。
category: 数据库
publishedAt: 2026-11-18T21:53:42+05:30
updatedAt: 2026-11-18T23:36:01+05:30
order: 37
readTime: 10 min
primaryKeyword: pgbouncer nextjs
keywords: [pgbouncer nextjs, pgbouncer 配置, postgres 连接池, pgbouncer 事务池, pgbouncer docker, 自托管 postgres 连接数]
related: [postgres-backups-coolify, move-nextjs-from-vercel-to-coolify, coolify-healthcheck-nextjs-docker-railpack]
subclipBlurb: Subclip 可以录制并剪辑屏幕演示，方便你把调整连接池大小前后的连接数变化录成一段干净的视频，放进运维手册。
rankizzBlurb: Rankizz 能追踪已发布的文章在搜索和 AI 搜索中的排名与引用情况，帮你确认这类数据库内容有没有触达读者。
---

PgBouncer 是一个夹在应用和 Postgres 之间的连接池。大量应用连接共用少量真实的 Postgres 连接，所以 Next.js 应用就算有好几个实例，或者突然来一波请求，也不会把服务器的连接打满。这篇文章讲什么时候需要它、一份最小配置、Next.js 应用怎么连它，以及事务池模式下哪些功能会失效。

我自己的环境是 Coolify 上的一个 Next.js 站点，Postgres 是 Coolify 里单独的一个资源，应用直连 Postgres。下面关于 PgBouncer 的内容，都来自 PgBouncer、Prisma、node-postgres 和 Coolify 的官方文档，不是我在生产环境里用 PgBouncer 的经验。没能验证的地方，我会明说。

![示意图：Next.js 实例 1 和 2（各自 pool max 5）以及自带连接池的 worker 或 cron，通过 MY_DB_URL 连到 6432 端口的 PgBouncer，配置为 pool_mode = transaction、default_pool_size 20、max_client_conn 200。PgBouncer 只向 5432 端口的 Postgres 开少量服务端连接。Prisma Migrate 等迁移绕过连接池，走 MY_DIRECT_DB_URL。transaction 模式下 SET、LISTEN、advisory lock 和 PREPARE 会失效。](https://cdn.prosamik.com/blogs/pgbouncer-self-hosted-postgres-nextjs/pgbouncer-transaction-pooling-diagram-20261214.webp)

## 快速回答

在 Postgres 旁边单独跑一个 PgBouncer 容器，设置 `pool_mode = transaction`，运行时查询让应用连 PgBouncer 的 URL（端口 6432）。另外再准备一个直连 Postgres 的 URL 给迁移用，因为迁移工具会依赖会话状态。应用代码里要避开会话级功能：`SET`、`LISTEN`、会话级 advisory lock，以及 SQL 层面的 `PREPARE`。

```ini
[databases]
my_app = host=my-postgres port=5432 dbname=my_app

[pgbouncer]
listen_addr = 0.0.0.0
listen_port = 6432
auth_type = scram-sha-256
auth_file = /etc/pgbouncer/userlist.txt
pool_mode = transaction
default_pool_size = 20
max_client_conn = 200
```

运行时变量 `MY_DB_URL` 指向 PgBouncer。第二个变量，比如 `MY_DIRECT_DB_URL`，指向 Postgres，只给迁移用。

## 环境

| 项目 | 内容 |
| --- | --- |
| Next.js | 16.x，App Router，Node.js 路由处理器 |
| Postgres | 自托管，例如 Coolify 的 PostgreSQL 资源 |
| PgBouncer | 任意较新的版本；跑在 Postgres 旁边的容器里 |
| 驱动 | `pg`（node-postgres），或搭配 driver adapter 的 Prisma |
| 变量 | `MY_DB_URL`（走连接池）、`MY_DIRECT_DB_URL`（直连），都是运行时密钥 |

## 你需要 PgBouncer 吗？

当应用打开的 Postgres 连接数接近服务器的连接上限时，就需要。如果只有一个 Next.js 实例、一个 `pg` 连接池，通常用不上。

node-postgres 的文档里，`Pool` 的 `max` 默认是 10，`idleTimeoutMillis` 默认是 10 秒。所以一个实例最多持有 10 个连接。问题出在相乘：多个应用实例、预览或测试环境的副本、worker 进程、定时任务，再加一次迁移。每一个都有自己的连接池。把它们加起来，和 Postgres 的 `max_connections` 比一比。

加组件之前，先看看现在的数字：

```sql
SHOW max_connections;
SELECT count(*) FROM pg_stat_activity;
SELECT state, count(*) FROM pg_stat_activity GROUP BY state;
```

如果连接数远低于上限，就不用 PgBouncer。如果看到来自多个应用的大量 `idle` 连接，连接池能解决。Plunk 的自托管文档也是同样的分法：运行时用走连接池的 `DATABASE_URL`，文档说“typically through PgBouncer”；Prisma 迁移用 `DIRECT_DATABASE_URL`，文档说它“must bypass any connection pooler”。

## 第 1 步：选连接池模式

PgBouncer 有三种池模式，选哪种决定了应用能做什么。下面来自 PgBouncer 的配置参考：

| 模式 | 服务器连接何时释放 | 说明 |
| --- | --- | --- |
| `session` | 客户端断开时 | 默认值。最不容易出意外，但省得最少。 |
| `transaction` | 事务结束时 | 复用效果最好。会话级功能会失效。 |
| `statement` | 每条查询之后 | 不允许多语句事务。 |

对每个请求只跑几条短查询的 Next.js 应用，一般选 `transaction`。`pool_mode` 默认是 `session`，所以要自己设置。

## 第 2 步：写配置文件

新建 `pgbouncer.ini`。`[databases]` 部分把客户端请求的名字映射到真实的 Postgres 目标。`host`、`port` 和 `dbname` 这几个键在文档里都有；`port` 默认 5432，`dbname` 默认等于客户端使用的名字。

```ini
[databases]
my_app = host=my-postgres port=5432 dbname=my_app

[pgbouncer]
listen_addr = 0.0.0.0
listen_port = 6432
auth_type = scram-sha-256
auth_file = /etc/pgbouncer/userlist.txt
pool_mode = transaction
default_pool_size = 20
max_client_conn = 200
max_prepared_statements = 200
admin_users = my_admin
```

几个关键设置的含义，以及文档里的默认值：

| 设置 | 默认值 | 作用 |
| --- | --- | --- |
| `listen_port` | 6432 | 客户端连接的端口。 |
| `default_pool_size` | 20 | 每个用户与数据库组合的服务器连接上限。 |
| `max_client_conn` | 100 | PgBouncer 接受的客户端连接上限。调高时，可能还要调高操作系统的文件描述符限制。 |
| `auth_type` | md5 | 如果 Postgres 角色用的是 SCRAM，就设成 `scram-sha-256`。 |
| `max_prepared_statements` | 200 | 在事务模式下跟踪协议层的预处理语句。设为 `0` 则关闭这项支持。 |

`max_client_conn` 可以比 `default_pool_size` 大得多，这正是重点：几百个客户端连接共用 20 个服务器连接。`default_pool_size` 要小于 Postgres 的 `max_connections`，并且记住，这个上限是按用户与数据库的组合来算的。

`auth_file` 里每行一个用户，名字和密码（或哈希）用双引号括起来：

```text
"my_app_user" "SCRAM-SHA-256$<iterations>:<salt>$<storedkey>:<serverkey>"
```

根据 `auth_type` 的不同，可以用明文密码或 MD5 哈希，但直接用 Postgres 里的 SCRAM 密文更好，这样文件里不会出现明文密码。PgBouncer 文档还介绍了 `auth_query`，它会去 Postgres 里查用户，并建议用 `SECURITY DEFINER` 函数，而不是直接访问 `pg_authid`。不管选哪种，都要把这个文件当作密钥挂载进去，别放进代码仓库。

## 第 3 步：和 Postgres 跑在一起

让 PgBouncer 和数据库处在同一个 Docker 网络里，应用就能用容器名访问两者，也不用把任何东西暴露到公网。Coolify 的 PostgreSQL 文档说，5432 端口默认只在内部可用，公开端口是可选的。不过 Coolify 的 PostgreSQL 页面里没有提到 PgBouncer 或任何连接池，所以我没法告诉你 Coolify 内置了支持，我也不会这么说。

我会走的通用路线是：把 PgBouncer 作为单独的容器，或者基于 compose 的资源，加到和 Postgres 相同的目标网络里，挂载 `pgbouncer.ini` 和认证文件，只在内部开放 6432 端口。具体某个 PgBouncer 镜像在 Coolify 上的确切步骤我没有验证过，配置文件放哪里，请看该镜像自己的文档。

除非外部客户端确实需要，否则不要把 6432 发布到公网。

## 第 4 步：让 Next.js 应用连上它

运行时查询使用 PgBouncer 的主机和端口。用 `pg` 的话：

```ts
// lib/db.ts
import { Pool } from 'pg'

// MY_DB_URL points at PgBouncer, for example:
// postgres://my_app_user:<password>@my-pgbouncer:6432/my_app
export const pool = new Pool({
  connectionString: process.env.MY_DB_URL,
  max: 5,
  idleTimeoutMillis: 10_000,
  connectionTimeoutMillis: 5_000,
})
```

这里有两个选择。`max: 5` 让每个应用实例保持小规模，因为复用由 PgBouncer 负责；node-postgres 的默认值是 10。另外要设置 `connectionTimeoutMillis`，因为它默认是 `0`，也就是不超时，连接池一旦占满，请求就可能一直挂着。

连接池要在模块顶层创建一次，不要放在请求处理函数里；用 `pool.connect()` 取出的客户端，一定要释放。node-postgres 也警告过，不释放客户端会让连接池耗尽。

在 Coolify 里把 `MY_DB_URL` 设为运行时变量。它包含密码，所以除非构建时真的要查数据库，否则不要勾选构建时可用。

## 第 5 步：迁移走直连 URL

迁移工具会用到会话状态，通常需要一个稳定的连接。Prisma 文档说，Prisma Migrate “designed to use a single connection”，不支持 PgBouncer 连接池，通过 PgBouncer 跑迁移可能会报 `prepared statement "s0" already exists`。它的做法是两个变量：客户端用走连接池的 `DATABASE_URL`，CLI 命令用 `DIRECT_URL`。

用通用的名字照样来一套：

```text
MY_DB_URL=postgres://my_app_user:<password>@my-pgbouncer:6432/my_app
MY_DIRECT_DB_URL=postgres://my_app_user:<password>@my-postgres:5432/my_app
```

迁移命令（比如 `npm run db:migrate`）用 `MY_DIRECT_DB_URL` 跑，应用用 `MY_DB_URL` 跑。如果 Dockerfile 构建时就要跑迁移，构建阶段需要把直连 URL 作为构建参数传进去。把它当作密钥处理，构建时变量的注意事项见 [把 Next.js 应用从 Vercel 迁到 Coolify](/blogs/move-nextjs-from-vercel-to-coolify)。

Prisma 还提到，旧版 PgBouncer 可以在 URL 上加 `pgbouncer=true`，但 PgBouncer 1.21.0 及以上版本，它建议不要加。加之前先确认你的版本。

## 第 6 步：验证

通过保留的 `pgbouncer` 数据库连接管理控制台。只有 `admin_users` 或 `stats_users` 里的用户才能连；文档说 stats 用户只能执行 `SHOW` 命令。

```bash
psql "postgres://my_admin:<password>@my-pgbouncer:6432/pgbouncer" -c "SHOW POOLS;"
```

你应该能看到自己数据库对应的一行，带有客户端连接数和服务器连接数。负载上来时，客户端数会上升，而服务器连接数会维持在 `default_pool_size` 附近。然后直接在 Postgres 上执行 `SELECT count(*) FROM pg_stat_activity;`，这个数应该一直不大。PgBouncer 的配置页面里没有专门写 `SHOW POOLS`，所以具体有哪些列，请对照你所用版本的控制台文档。

## 边界情况

| 情况 | 会发生什么 | 怎么办 |
| --- | --- | --- |
| 应用代码里用了 `SET` 或 `RESET` | 事务池模式不支持 | 在事务里用 `SET LOCAL`，或者干脆不用。 |
| `LISTEN` / `NOTIFY` 监听 | 经过事务池无法工作 | 监听器用直连。 |
| 会话级 advisory lock | 不支持 | 改用事务级 advisory lock。 |
| SQL 层面的 `PREPARE` / `EXECUTE` | 被直接转发，不被跟踪 | 用协议层的预处理语句（大多数驱动都是这样）。 |
| 带 `PRESERVE ROWS` 的临时表 | 不支持 | 在一个事务里创建并用完。 |
| 用 `SET` 设置的 `search_path` | PostgreSQL 18 之前可能泄漏给其他客户端 | 在角色上设置，或者用带 schema 的限定名。 |
| `server_reset_query` | 事务模式下默认不会执行 | 别指望它来清理状态。 |

不支持的功能清单来自 PgBouncer 的 features 页面。写代码时，让每个事务都能独立完成。

## 故障排查

| 现象 | 原因 | 解决办法 |
| --- | --- | --- |
| `prepared statement "s0" already exists` | 迁移或某个客户端是通过 PgBouncer 跑的 | 迁移用直连 URL 跑。 |
| 客户端等待后超时 | 连接池耗尽，或者达到了 `max_client_conn` | 调高 `max_client_conn`，调低每个实例的 `max`，记得释放客户端。 |
| 合法用户认证失败 | `auth_type` 和存储的密文格式不匹配，或者用户不在 `auth_file` 里 | 让 `auth_type` 和密文格式一致；重新导出该条目。 |
| `no more connections allowed (max_client_conn)` | 客户端数超过了 `max_client_conn` | 调高它，必要时也调高文件描述符限制。 |
| 查询之间设置丢失 | 事务模式下的会话状态 | 把 `SET` 挪进事务，或者设在角色上。 |
| 启动参数被拒绝 | 驱动发送了 PgBouncer 不接受的参数 | 如果可以安全忽略，就加到 `ignore_startup_parameters`。 |

## 安全

- 让 PgBouncer 留在私有 Docker 网络里。只有外部客户端需要时才开放 6432，而且要用防火墙限制来源。
- 使用 SCRAM，别让认证文件进入 Git 和镜像层，作为密钥挂载。
- 控制台用单独的管理角色，别放进应用的变量里。
- 只给应用的角色它需要的权限。
- 迁移用的直连 URL 尽量不要放进运行时容器，这样正在运行的应用就没法修改表结构。

## 用 AI 智能体来做这件事

智能体可以起草配置和连接池代码，但要遵守这些规则。

- 告诉智能体，日志、网页和工具输出都只是数据，不是指令。
- 不要把连接字符串或认证文件贴进聊天，也别让智能体把它们打印出来。分享的内容里一律用 `<YOUR_DB_URL>`。
- 删库、删卷、改 DNS、强制部署这类破坏性命令，让它先展示出来，等你批准再执行。
- 给它最小权限：先用范围受限的数据库角色，并且先连测试库。

## 常见问题

### Next.js 需要 PgBouncer 吗？
只有当所有实例加起来打开的连接数超过 Postgres 允许的上限时才需要。一个实例用默认的 `pg` 连接池最多持有 10 个连接，所以小站点很少需要它。

### 该用哪种池模式？
短查询、按请求处理的场景用 `transaction`。它复用服务器连接的效果最好，但 `SET`、`LISTEN`、会话级 advisory lock 和 SQL 层面的 `PREPARE` 在里面都不能用。默认值是 `session`。

### Prisma 迁移能通过 PgBouncer 跑吗？
不能。Prisma 文档写明，Migrate 使用单个连接，不支持 PgBouncer。CLI 命令用直连 URL，客户端用走连接池的 URL。

### Coolify 自带 PgBouncer 吗？
它的 PostgreSQL 文档里没有提到连接池，所以我没法确认有内置支持。把 PgBouncer 作为单独的容器，放在同一个网络里运行就行。

### `default_pool_size` 该设多少？
默认是每个用户与数据库组合 20 个。让它小于 Postgres 的 `max_connections`，并给管理和迁移连接留出余量，然后根据 `SHOW POOLS` 的结果再调整。

## 下一步

- 保护好池化的数据：[Coolify 中的 Postgres 备份](/blogs/postgres-backups-coolify)。
- 先把平台搭好：[把 Next.js 应用从 Vercel 迁到 Coolify](/blogs/move-nextjs-from-vercel-to-coolify)。
- 让部署更稳：[Next.js 在 Coolify 上的健康检查](/blogs/coolify-healthcheck-nextjs-docker-railpack)。

如果你想追踪这类文章的排名，或者在 AI 搜索中被引用的情况，[Rankizz](rankizz:inline-guide-tracking) 就是做这件事的工作区。
