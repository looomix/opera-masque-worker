# Opera over WARP · MASQUE 订阅生成器（单文件 Worker）

> 把「Opera 免费 VPN 落地 + Cloudflare WARP（MASQUE）」组合成一个可直接导入 mihomo（Clash Meta）的订阅。
> 单一 `_worker.js`，零依赖，免费版 Cloudflare Workers / Pages 即可部署，自带浅色极简管理面板。

**第一次部署？直接看 👉 [`DEPLOY.md` 保姆级部署教程](./DEPLOY.md)** —— 零基础照着点即可，含每一步操作、每个文件、每个变量的说明与故障排查。

本工程由 [byJoey/warp-masque-actions](https://github.com/byJoey/warp-masque-actions) 的理念演化而来：把原 `warp-masque-actions` 的两份重复脚本（基础 MASQUE 与 MaskOverMasque 全家桶）合并为一份代码，用一个「运行模式」开关切换，并重写了界面与全部运行逻辑。原项目的版权与贡献仍归其作者所有（见[致谢](#致谢)）。

> 许可协议：在 [byJoey/warp-masque-actions](https://github.com/byJoey/warp-masque-actions) 的 **MITNC-1.0** 基础上附加非商用条款，见 [`LICENSE`](./LICENSE) 与 [`THIRD_PARTY_NOTICES.md`](./THIRD_PARTY_NOTICES.md)。

---

## 特性

- **一个文件、两种模式**：`MoM 全家桶`（Opera 落地 + WARP → 内层 WARP → 目标的多跳，含 VPNGate 家宽节点源）与 `基础 MASQUE`（仅 57 个 Cloudflare 入口、不注册内层设备、不启用 VPNGate）。
- **多端订阅**：同一链接默认输出 Clash/mihomo YAML；`&target=shadowrocket` 输出 56 条 `masque://` 链接；`&target=usque` 输出 usque 客户端 JSON。
- **规则与分流**：三分档规则集（完整 / 精简 / MRS 二进制规则，MRS 体积小、加载快）、广告拦截开关、规则源镜像（GitHub / jsDelivr / 自定义前缀）、自定义规则（白名单校验，防止 YAML 注入）、节点 Emoji 与 Qure 策略组图标。
- **路由可调**：伪装 SNI 预设/自定义、内层拥塞控制（BBRv3 / BBR / Cubic / Reno）、外层 BBR 与 profile、IPv6、UDP、MTU。
- **安全**：管理面板 Cookie 会话与订阅 Token 分离、CSRF/Origin 校验、CSP 与安全响应头、登录失败双层限速（15 分钟 8 次）、订阅路径可改、主令牌永不过期开关、多 Token（独立吊销/有效期/最近使用）。
- **运维**：**完全按需生成**（订阅只在首次使用 / 手动刷新 / 修改设置时生成一次，之后长期有效；无 Cron 定时任务、无过期自动重建，平时拉取订阅只是只读缓存，不写 KV、不调外部接口）、审计日志、一键诊断（含面板域名 ECH 检测）、Telegram / Webhook 通知、Cloudflare 用量查询、备份导出（默认脱敏）与恢复/重置、版本检查（可选）。
- **防偷看**：可选环境变量 `ACCESS_PASSWORD` 给整个站点加访问门禁（面板访问验证页 + 订阅链接 `&pw=` 校验，验证后 30 天免输）；未设置时保持「管理密码 + 随机订阅 Token」两层保护。
- **界面**：Aurora Glass 毛玻璃风格面板（5 页：概览 / 订阅 / 路由 / 设置 / 日志），浅色 / 深色两套壁纸随主题切换并有跟随系统开关，桌面侧栏 + 移动端底部胶囊导航；二维码纯前端生成（不经过第三方服务）。

## 快速部署（约 5 分钟）

> 想要带截图的完整步骤（每个按钮点哪里、每一步校验什么、出错怎么办），请看 [`DEPLOY.md`](./DEPLOY.md)。下面是精简版。

### 方式 A：Cloudflare Pages（推荐，不用命令行）

1. Cloudflare 控制台 → **存储和数据库 → KV** → 创建命名空间（名字随意，如 `opera-masque`）。
2. **Workers 和 Pages → 创建 → Pages → 直接上传**，上传本目录的 `_worker.js` 即可（Pages 会自动识别该文件作为 Functions 入口）。
3. 项目 **设置 → 绑定 → 添加 → KV 命名空间**，变量名填 **`KV`**，选择第 1 步的命名空间，保存后重新部署一次。
4. 打开分配的 `*.pages.dev` 地址 → 设置管理密码 → 点「注册 WARP」→ 回到「订阅」页复制链接或扫码。

### 方式 B：Cloudflare Workers + wrangler

```bash
npm install
npm run build          # 生成 _worker.js
npx wrangler kv namespace create KV   # 把返回的 id 填进 wrangler.toml
npx wrangler deploy
```

默认**不配置 Cron 定时器**：订阅只在首次使用（注册 WARP 后第一次生成）、手动点「刷新订阅」、修改设置或恢复备份时才重建；生成后长期有效，之后客户端拉取订阅只是读取 KV 缓存（只读，不写入、不调用 Cloudflare/Opera 外部接口）。若之后节点失效，手动回面板点一次「刷新订阅」即可。

### 导入到客户端

- mihomo / Clash Meta（需支持 `masque` 出站；MoM 模式需支持 `dialer-proxy`；MRS 规则需较新的 mihomo）：直接导入订阅链接。
- Shadowrocket：订阅页切到「Shadowrocket」，复制带 `target=shadowrocket` 的链接。
- usque：切到「usque JSON」。
- 订阅路径可在「订阅」页改成任意 `^[A-Za-z0-9_-]{1,64}$` 字符串（保留字除外），旧路径立即 404。

### 可选进阶：给管理面板域名开启 ECH

先说边界，避免走弯路：

- **MASQUE 节点本身用不了 ECH**：mihomo 的 `masque` 出站没有 ECH 配置项，Cloudflare WARP 的 MASQUE 接入点也不使用 ECH，所以在订阅节点里折腾 ECH 没有任何入口。
- **有意义的是面板自己的域名**：ECH（Encrypted Client Hello）会把 TLS 握手里暴露的 SNI 也加密掉，让中间人看不到你在访问哪个域名。但它**只在自定义域名上可用**，`*.workers.dev` 不支持自定义 ECH。

开启步骤（约 3 分钟）：

1. **绑定自定义域**：Cloudflare 控制台 → Workers 和 Pages → 选中你的项目 → 设置 → 域和路由 → 添加自定义域（例如 `panel.example.com`），等待证书状态变为 Active。域名需已托管在同一个 Cloudflare 账号下。
2. **开启 ECH**：控制台 → 网站 → 选中该域名 → SSL/TLS → 边缘证书 → 找到 **Encrypted Client Hello (ECH)** → 打开开关。
3. **等待下发**：Cloudflare 会在该域名的 DNS 里自动发布一条含 `ech=` 的 HTTPS 记录，通常几分钟内生效。
4. **用面板自带的诊断验证**：打开面板 → 设置 → 运行诊断 → 看「面板域名 ECH」一项；命中会显示已启用。也可以在终端自查：
   ```bash
   curl -s 'https://cloudflare-dns.com/dns-query?name=panel.example.com&type=HTTPS' \
     -H 'accept: application/dns-json'
   ```
   返回的 Answer 里出现 `ech=` 即表示已发布。
5. **客户端侧**：访问面板的浏览器/系统需开启 ECH 并使用支持 ECH 的 DoH（如 Cloudflare 1.1.1.1）；否则只是域名侧发布成功，客户端不一定用得上。

说明与注意：

- 换成自定义域后无需手动改设置：订阅请求会自动把新域名记进 `siteOrigin`，下次重建把 VPNGate 节点源地址一并更新。
- 诊断显示「未查询到 HTTPS 记录」不代表出错：用 `*.workers.dev` 或还没开 ECH 时显示这条属于正常。
- ECH 保护的是"访问面板时 SNI 不被中间人看到"，不改变订阅本身的凭据模型——token 仍然是密码，不要因为开了 ECH 就公开分享链接。

## 环境变量（可选）

| 变量 | 作用 |
| --- | --- |
| `ACCESS_PASSWORD` | **可选 · 访问密码（全站门禁）**。设置后，打开面板任意页面、调用任意 `/api/*`、访问订阅链接前都必须先输入该密码：面板会停在「访问验证」页（验证一次 30 天免输）；订阅链接需带 `&pw=访问密码`（面板里复制的链接会自动带上）或请求头 `x-access-password`。不设置则保持现状：面板由初始化时设置的管理密码保护，订阅链接由随机 Token 保护。 |
| `UPDATE_REPO` | `用户名/仓库名`。设置后，设置页「检查更新」会请求 GitHub Release 并与当前版本比较；不设置则只显示提示。 |

> 要「打开链接就被拦在密码页」，请在 Cloudflare 环境变量里加上 `ACCESS_PASSWORD`（值自定，建议 10 位以上）。它和管理密码是两层：`ACCESS_PASSWORD` 管「能不能看到这个站」，管理密码管「能不能进后台改设置」。

## 订阅响应头

- `Content-Type`：`text/yaml; charset=utf-8`（clash）/ `text/plain`（shadowrocket）/ `application/json`（usque）
- `ETag` + `If-None-Match`：未变化返回 `304`
- `profile-title`、`profile-update-interval`（小时）
- 可选 `subscription-userinfo`（设置里填了流量/到期日才输出，供客户端显示进度条）
- `Cache-Control: no-store`

## 目录结构

```
_worker.js              构建产物（部署这一个文件）
src/
  index.js              入口：路由、鉴权、CSRF、安全头
  store.js              KV 读写、重建与缓存、审计日志
  config.js             mihomo YAML 配置生成（规则集/策略组/节点命名/VPNGate provider）
  opera.js              Opera 免费 VPN 接口（注册设备 + discover 落地）
  warp.js               Cloudflare WARP 设备注册 / 更新（含 35 秒冷却与 1015 处理）
  vpngate.js            VPNGate 节点抓取与缓存（5 分钟，需内部 Token）
  sni.js / domains.js   伪装 SNI 预设、入口与域名
  auth.js               密码会话、订阅 Token、登录限速
  diagnose.js           运行诊断（含面板域名 ECH 检测）
  notify.js             通知（Telegram / Webhook）
  ui.js + client/*      服务端外壳 + 零依赖前端（app.css / app.js / qr.js）
build.mjs               esbuild 打包成单文件
tests/                  node:test 测试（30 项：单元 + Worker 端到端）
tools/                  仅开发用：本地预览服务器、Edge 截图脚本
```

## 开发

```bash
npm run build      # 打包 _worker.js
npm test           # 30 项测试（无需网络）
npm run check      # 语法检查
node tools/preview-server.mjs 4599   # 假数据预览 UI → http://127.0.0.1:4599
```

## 界面预览

| 概览（浅色） | 概览（深色） | 订阅 |
| --- | --- | --- |
| ![概览](docs/screenshots/overview.png) | ![深色](docs/screenshots/dark.png) | ![订阅](docs/screenshots/subscription.png) |

| 路由 | 设置 | 移动端 |
| --- | --- | --- |
| ![路由](docs/screenshots/routing.png) | ![设置](docs/screenshots/settings.png) | ![移动端](docs/screenshots/mobile.png) |

界面为 Aurora Glass 风格：浅色 / 深色两套壁纸直接内联在 `_worker.js` 中（不额外请求图片、CSP 允许 `img-src data:`），卡片与侧栏使用毛玻璃效果；开启 `ACCESS_PASSWORD` 后多一张「访问验证」页（`docs/screenshots/gate.png`）。

## 常见问题

- **设置了 `ACCESS_PASSWORD` 后，客户端订阅突然 404**：订阅链接需要带 `&pw=访问密码`。回到面板重新复制一次订阅链接（会自动附带 `pw`），或把密码通过请求头 `x-access-password` 传给客户端/中转。
- **订阅返回 404**：确认路径与 `token` 正确；密码修改后所有订阅 Token（主令牌与附加 Token）都会失效，需从面板重新复制链接。
- **订阅返回 503**：尚未注册 WARP 设备，或首次重建失败。打开面板看诊断 / 日志。
- **面板提示「KV 未绑定」**：检查绑定变量名必须是大写 `KV`，且改完后重新部署。
- **重建报 1015 / 冷却中**：WARP 设备注册有 35 秒冷却，Cloudflare 对同出口的过度注册会返回 1015 限流。等待 30 秒以上再试，不要连续点击。只有你以为曾手动配置过 Cron 时才需要到控制台删掉（v2.2 的 `scheduled` 已是空实现，即使残留触发器也不会读写或调用外部接口）。
- **没有执行「注册内层」**：MoM 模式下若未注册内层设备，配置会自动跳过内层节点（仅少 13 个入口，不影响其他节点）。
- **升级后令牌失效**：v2 的 Token 算法有变化，升级后需要重新从面板复制链接。
- **诊断里 ECH 显示未查询到**：`*.workers.dev` 不支持自定义 ECH，或自定义域还没开 ECH。需要的话按上文「可选进阶：给管理面板域名开启 ECH」操作；MASQUE 节点本身不支持 ECH，不影响订阅使用。
- **隐私**：订阅链接里的 Token 等价于密码，请勿公开分享；也建议不要在 Cloudflare 日志中保留完整 URL。

## 安全与合规

- **架构边界：只生成配置，不中继流量。** 本项目的 Worker 只做一件事——生成订阅文本。订阅者实际连接的是 Cloudflare 官方 WARP（MASQUE）接入点与 Opera 免费 VPN 落地，**没有任何用户流量经过本项目部署的 Worker**。请保持这一边界：不要在同一个 Cloudflare 账号里再整合"在 Worker 内直接转发流量"的代理类项目（如 VLESS / Trojan / Shadowsocks over Workers 一类）。
  - 原因：Cloudflare 自助服务条款 §2.2.1(j) 明确禁止使用其服务提供 VPN 或类似代理服务（2024-12-03 起），§2.2.1(b) 禁止将流量导向非 Cloudflare 分配的 IP（即"优选 IP"）。社区已有多起因 Worker 被判定为代理用途而导致整个账号被暂停、登录受阻的案例。这类项目与本文的"配置生成器"性质不同，合并后会把你托管本项目的账号一起置于风险中。
  - 需要 VLESS / Trojan 节点时，请使用第三方服务商或自购服务器并在客户端直连，本面板最多做订阅合并/格式转换（纯文本），不要在 Worker 里转发。
- 本工具仅做协议配置生成，不托管任何代理服务，也不提供任何网络内容。
- 使用前请阅读 [`DISCLAIMER.md`](./DISCLAIMER.md)（中英双语免责声明），在所在地区法律法规允许的范围内使用。

## 致谢

本项目的源头是 [**byJoey/warp-masque-actions**](https://github.com/byJoey/warp-masque-actions) —— 最早是该项目把 Opera 免费 VPN 落地与 Cloudflare WARP（MASQUE）组合成订阅并在社区分享，才有了后续的一切；本项目的协议流程与思路均受其启发，在此向原作者 **byJoey** 致以诚挚谢意。

本工程是在其理念基础上的一次独立重构：合并重复脚本、模块化源码与构建、全新界面，并补齐安全、订阅多格式、规则集与运维能力。

同时感谢以下开源资源的公开接口：

- [MetaCubeX/meta-rules-dat](https://github.com/MetaCubeX/meta-rules-dat)（MRS 二进制规则集与 GeoSite 规则）
- [Koolson/Qure](https://github.com/Koolson/Qure)（策略组图标集）
- mihomo（Clash Meta）社区对 MASQUE 协议的支持与文档