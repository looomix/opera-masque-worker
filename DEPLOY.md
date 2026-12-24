# 部署教程

只做三件事：创建 KV → 上传 `_worker.js` → 绑定 KV。全程约 5 分钟，不需要命令行。

## 1. 准备

- 一个 Cloudflare 账号（免费版即可）。
- 本项目里的 `_worker.js`（仓库根目录，已构建好）。

## 2. 部署（三选一）

### 路线 A：Cloudflare Pages 上传（推荐）

1. 控制台 → **存储和数据库 → KV** → 创建命名空间（名字随意）。
2. **Workers 和 Pages → 创建 → Pages → 直接上传**，上传 `_worker.js`（可单独放一个文件夹只装它）。
3. 项目 → **设置 → 绑定 → 添加 → KV 命名空间**，变量名填 **`KV`**，选择第 1 步的命名空间。
4. **重新部署一次**让绑定生效，打开分配的 `*.pages.dev` 地址。

### 路线 B：Workers 粘贴代码

1. 控制台 → **存储和数据库 → KV** → 创建命名空间。
2. **Workers 和 Pages → 创建 → Worker**，把 `_worker.js` 全文粘贴进编辑器并部署。
3. Worker → **设置 → 绑定 → 添加 → KV 命名空间**，变量名 **`KV`**，保存后重新部署。
4. 打开 `https://<名字>.<子域>.workers.dev`。

### 路线 C：wrangler 命令行

```bash
npm install
npx wrangler login
npx wrangler kv namespace create KV   # 把返回的 id 填进 wrangler.toml
npx wrangler deploy
```

## 3. 添加可选变量

位置：Worker/Pages → **设置 → 变量和密钥**（`wrangler.toml` 的 `[vars]` 或 `npx wrangler secret put ACCESS_PASSWORD`）。改完要**重新部署**。

| 变量 | 必填 | 说明 |
| --- | --- | --- |
| `KV`（绑定，不是变量） | 是 | 变量名必须大写 `KV`，否则显示「缺少 KV 绑定」。 |
| `ACCESS_PASSWORD` | 否 | 全站访问密码。设置后打开面板先输它（30 天免输），订阅链接自动带 `&pw=密码`（也可用请求头 `x-access-password`）。密码会出现在订阅 URL 中，建议使用独立密码。 |
| `SETUP_TOKEN` | 否 | 初始化码。设置后首次初始化管理面板必须填写，防止公开部署后被他人抢先认领；建议用 `npx wrangler secret put SETUP_TOKEN` 写入。 |
| `UPDATE_REPO` | 否 | `用户名/仓库名`，用于面板「检查更新」。 |

> 带密钥性质的变量（`ACCESS_PASSWORD`、`SETUP_TOKEN`）建议用 `wrangler secret put` 或控制台的加密变量写入，不要明文提交进仓库。

## 4. 初始化

1. 打开面板 → 设置管理密码（至少 8 位；如设置了 `SETUP_TOKEN` 需同时填写初始化码）→ 完成初始化。
2. 概览 → 点 **注册 WARP**（35 秒冷却，点一次即可）。
3. 点 **刷新订阅**（约 3–6 秒）→ 概览出现订阅链接。
4. 「订阅」页：复制链接 / 下载 / 二维码 / 切换格式（Clash YAML、Shadowrocket、usque JSON）；Clash 格式可一键复制 `clash://install-config?url=...` 导入命令；可填写订阅信息（流量/到期）与 Token 备注。
5. 导入 mihomo Alpha（支持 `masque`，MoM 模式需 `dialer-proxy`）。

> 订阅只在首次生成、手动「刷新订阅」、修改设置或站点域名变更时重建，之后长期有效，没有定时任务；修改设置时优先复用 Opera 落地缓存，只有手动刷新才重新注册 Opera 账号。节点失效时手动刷新一次即可。
> 脱敏备份导出不包含任何密钥；用脱敏备份恢复时会**保留**当前已配置的通知/用量密钥。

## 5. 面板页面速查

| 页面 | 用途 |
| --- | --- |
| 概览 | 状态、订阅节点数、订阅链接、注册/刷新 WARP |
| 订阅 | 多格式链接、二维码、导入命令、附加 Token、订阅路径、订阅信息（流量/到期） |
| 路由 | SNI、运行模式、拥塞控制、MTU、规则集、VPNGate（可轮换内部 Token） |
| 设置 | 改密码、主令牌策略、诊断、通知、用量、备份恢复、检查更新 |
| 日志 | 重建与安全事件（规则源不可用时到「路由 → 规则源」切换 github / jsdelivr / 自定义镜像） |

## 6. 设置项默认值

| 字段 | 默认 | 说明 |
| --- | --- | --- |
| `subPath` | `sub` | 订阅路径 `/sub`，可改 |
| `mode` | `mom` | `mom` 全家桶 / `warp` 基础 MASQUE |
| `sniPreset` | `www.microsoft.com` | 伪装 SNI，可自定义 |
| `ccMode` / `outerCc` / `bbrProfile` | `bbr3` / `bbr` / `aggressive` | 拥塞控制 |
| `ipv6` / `udp` / `mtu` | `true` / `true` / `1280` | 传输 |
| `rulesetMode` | `full` | `full` / `lite` / `mrs` |
| `adblock` / `ruleSource` | `true` / `github` | 规则集 |
| `vgEnabled` / `vgUseWarp` / `vgResidential` / `vgLimit` | `true` / `true` / `true` / `15` | VPNGate |
| `tokenNeverExpire` | `true` | 主令牌永不过期 |
| `updateInterval` | `4` | 客户端拉取间隔（小时），只读缓存 |
| `profileName` | `Opera × MASQUE` | 订阅名称（自动去除控制字符） |
| `quotaGB` / `expireDate` | `0` / 空 | 写入 `subscription-userinfo` 响应头（可选） |

## 7. 订阅 URL 与接口

| 地址 | 说明 |
| --- | --- |
| `/sub?token=...` | 默认 Clash YAML |
| `...&target=shadowrocket` | Shadowrocket 链接列表 |
| `...&target=usque` | usque JSON |
| `...&pw=访问密码` | 开启 `ACCESS_PASSWORD` 后必带（或请求头 `x-access-password`） |
| `/gate` | 访问密码验证页 |
| `/login`、`/api/setup` | 登录、初始化（`/api/setup` 支持 `SETUP_TOKEN` 初始化码与 CSRF 校验） |
| `/logout` | 仅接受 POST + 同源 CSRF 校验 |
| `/api/vpngate?token=...` | 订阅内部 VPNGate 节点源（内部 Token 鉴权，可在路由页轮换；原始 CSV 与结果均缓存 5 分钟） |

## 8. KV 键名

| 键 | 内容 |
| --- | --- |
| `auth:cred` | 管理密码哈希（删掉 = 重置密码） |
| `auth:tokens` | 附加 Token |
| `auth:defaultExp` | 关闭「主令牌永不过期」时持久化的默认令牌过期时间 |
| `settings` | 面板设置 |
| `warp:device` / `warp:device:inner` | 外层 / 内层 WARP 设备 |
| `config:yaml` / `state:meta` | 订阅配置与元信息（长期有效；meta 含站点地址、配置大小、落地抓取时间、提示） |
| `opera:landings` | Opera 落地缓存（抓取时间超过 7 天会在概览与诊断提示） |
| `logs:audit` | 审计日志 |
| `rl:<IP>` | 登录 / 访问密码 / 初始化限速计数（15 分钟过期） |

## 9. 项目文件

部署只需 `_worker.js`，其余不用上传。

| 文件 | 作用 |
| --- | --- |
| `_worker.js` | 构建产物（约 300 KB），唯一需要部署的文件 |
| `src/*` | 源码：`index.js` 入口、`keys.js` KV 键名、`store.js` 存储、`config.js` 配置生成、`auth.js` 鉴权、`client/` 前端 |
| `build.mjs` | `npm run build` 打包（同时校验 package.json 与 src/util.js 版本号一致） |
| `tests/` | `npm test`（38 项） |
| `tools/` | 本地预览、截图（开发用） |
| `.github/` | CI（构建一致性 + 测试 + wrangler dry-run）与 Dependabot |
| `README.md` / `DEPLOY.md` / `DISCLAIMER.md` / `LICENSE` / `THIRD_PARTY_NOTICES.md` | 文档与协议 |

## 10. 自定义域 + ECH（可选）

1. Worker/Pages → 设置 → 域和路由 → 添加自定义域（域名需在同一 Cloudflare 账号）。
2. Cloudflare → 该域名 → SSL/TLS → 边缘证书 → 打开 **Encrypted Client Hello (ECH)**。
3. 面板「设置 → 运行诊断」确认「面板域名 ECH」。`*.workers.dev` 不支持 ECH。

## 11. 常见问题

| 现象 | 原因 / 处理 |
| --- | --- |
| 缺少 KV 绑定 | 绑定变量名不是 `KV`，或改完没重新部署 |
| 订阅 404 | 路径或 token 错；开了 `ACCESS_PASSWORD` 要带 `&pw=`；改密码后旧链接失效；关闭「主令牌永不过期」后旧的 `0.` 永久链接失效 |
| 订阅 503 | 未注册 WARP 或首次生成失败，看诊断 / 日志 |
| 初始化提示「初始化码不正确」 | 部署时设置了 `SETUP_TOKEN`，填写预置初始化码 |
| 注册 1015 / 冷却中 | 等 30 秒再点，别连点；重注册失败不会删除旧设备 |
| 访问验证一直错误 | 输成了管理密码；改变量后要重新部署 |
| 节点失效 | 面板点一次「刷新订阅」；换域名后拉取一次订阅会自动重建 |
| 登录/访问验证提示尝试次数过多 | 15 分钟限速（内存 + KV）；等提示秒数后再试，或删除 KV 中 `rl:` 开头的键 |

> 登录限速在免费版为「内存 + KV」双层实现，多机房并发下 KV 计数非原子、可能被部分绕过；公开部署如需更强防护可配合 Cloudflare Rate Limiting 规则。
> 开启 `ACCESS_PASSWORD` 时，订阅链接里的 `?pw=` 会出现在浏览器历史和剪贴板分享中，请使用独立密码；不要将带 `pw` 的链接公开分享。

**忘记管理密码**：KV 控制台删除 `auth:cred`（及 `auth:claim`、`auth:tokens`、`auth:defaultExp`）→ 刷新面板重新初始化，其他数据不丢。

**关闭访问密码**：删除 `ACCESS_PASSWORD` 变量并重新部署。

**升级**：替换/粘贴新版 `_worker.js` 重新部署即可，KV 数据保留（v2.3.0 会自动为旧数据补 `siteOrigin` 与缓存元信息）；升级后建议到「设置 → 运行诊断」确认一遍。v2.3.0 起登录与访问验证 Cookie 改为 `__Host-` 前缀（仅 HTTPS 有效），升级后需重新登录一次；如发现 VPNGate 节点源地址仍指向旧域名，拉取一次订阅即可自动重建。

**注意**：`wrangler.toml` 里的 `id = "<your-kv-namespace-id>"` 必须在 `wrangler deploy` 前替换为真实 KV ID，否则部署会报错。

> 使用前请阅读 [`DISCLAIMER.md`](./DISCLAIMER.md) 与 [`LICENSE`](./LICENSE)。原始思路来自 [byJoey/warp-masque-actions](https://github.com/byJoey/warp-masque-actions)。