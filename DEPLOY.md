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
| `ACCESS_PASSWORD` | 否 | 全站访问密码。设置后打开面板先输它（30 天免输），订阅链接自动带 `&pw=密码`。 |
| `UPDATE_REPO` | 否 | `用户名/仓库名`，用于面板「检查更新」。 |

## 4. 初始化

1. 打开面板 → 设置管理密码（至少 8 位）→ 完成初始化。
2. 概览 → 点 **注册 WARP**（35 秒冷却，点一次即可）。
3. 点 **刷新订阅**（约 3–6 秒）→ 概览出现订阅链接。
4. 「订阅」页：复制链接 / 下载 / 二维码 / 切换格式（Clash YAML、Shadowrocket、usque JSON）。
5. 导入 mihomo Alpha（支持 `masque`，MoM 模式需 `dialer-proxy`）。

> 订阅只在首次生成、手动「刷新订阅」或改设置时重建，之后长期有效，没有定时任务；节点失效时再手动刷新一次即可。

## 5. 面板页面速查

| 页面 | 用途 |
| --- | --- |
| 概览 | 状态、订阅节点数、订阅链接、注册/刷新 WARP |
| 订阅 | 多格式链接、二维码、附加 Token、订阅路径 |
| 路由 | SNI、运行模式、拥塞控制、MTU、规则集、VPNGate |
| 设置 | 改密码、诊断、通知、用量、备份恢复、检查更新 |
| 日志 | 重建与安全事件 |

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
| `profileName` | `Opera × MASQUE` | 订阅名称 |

## 7. 订阅 URL 与接口

| 地址 | 说明 |
| --- | --- |
| `/sub?token=...` | 默认 Clash YAML |
| `...&target=shadowrocket` | Shadowrocket 链接列表 |
| `...&target=usque` | usque JSON |
| `...&pw=访问密码` | 开启 `ACCESS_PASSWORD` 后必带（或请求头 `x-access-password`） |
| `/gate` | 访问密码验证页 |
| `/login`、`/api/setup` | 登录、初始化 |
| `/api/vpngate?token=...` | 订阅内部 VPNGate 节点源（内部 Token 鉴权） |

## 8. KV 键名

| 键 | 内容 |
| --- | --- |
| `auth:cred` | 管理密码哈希（删掉 = 重置密码） |
| `auth:tokens` | 附加 Token |
| `settings` | 面板设置 |
| `warp:device` / `warp:device:inner` | 外层 / 内层 WARP 设备 |
| `config:yaml` / `state:meta` | 订阅配置与元信息（长期有效） |
| `opera:landings` | Opera 落地缓存 |
| `logs:audit` | 审计日志 |

## 9. 项目文件

部署只需 `_worker.js`，其余不用上传。

| 文件 | 作用 |
| --- | --- |
| `_worker.js` | 构建产物（约 470 KB），唯一需要部署的文件 |
| `src/*` | 源码：`index.js` 入口、`store.js` 存储、`config.js` 配置生成、`auth.js` 鉴权、`client/` 前端 |
| `build.mjs` | `npm run build` 打包 |
| `tests/` | `npm test`（31 项） |
| `tools/` | 本地预览、截图（开发用） |
| `README.md` / `DEPLOY.md` / `DISCLAIMER.md` / `LICENSE` | 文档与协议 |

## 10. 自定义域 + ECH（可选）

1. Worker/Pages → 设置 → 域和路由 → 添加自定义域（域名需在同一 Cloudflare 账号）。
2. Cloudflare → 该域名 → SSL/TLS → 边缘证书 → 打开 **Encrypted Client Hello (ECH)**。
3. 面板「设置 → 运行诊断」确认「面板域名 ECH」。`*.workers.dev` 不支持 ECH。

## 11. 常见问题

| 现象 | 原因 / 处理 |
| --- | --- |
| 缺少 KV 绑定 | 绑定变量名不是 `KV`，或改完没重新部署 |
| 订阅 404 | 路径或 token 错；开了 `ACCESS_PASSWORD` 要带 `&pw=`；改密码后旧链接失效 |
| 订阅 503 | 未注册 WARP 或首次生成失败，看诊断 / 日志 |
| 注册 1015 / 冷却中 | 等 30 秒再点，别连点 |
| 访问验证一直错误 | 输成了管理密码；改变量后要重新部署 |
| 节点失效 | 面板点一次「刷新订阅」 |

**忘记管理密码**：KV 控制台删除 `auth:cred`（及 `auth:claim`、`auth:tokens`）→ 刷新面板重新初始化，其他数据不丢。

**关闭访问密码**：删除 `ACCESS_PASSWORD` 变量并重新部署。

**升级**：替换/粘贴新版 `_worker.js` 重新部署即可，KV 数据保留。

> 使用前请阅读 [`DISCLAIMER.md`](./DISCLAIMER.md) 与 [`LICENSE`](./LICENSE)。原始思路来自 [byJoey/warp-masque-actions](https://github.com/byJoey/warp-masque-actions)。