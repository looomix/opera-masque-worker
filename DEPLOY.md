# 保姆级部署教程（零基础 / 电脑小白也能照着点完）

> 这份文档把「部署本项目的每一步」和「仓库里每个文件、每个变量是干什么的」全部写清楚。
> 全程只需要：一个浏览器 + 一个 Cloudflare 账号（免费注册，不需要信用卡），约 5–10 分钟。
> 只需要部署 **`_worker.js` 这一个文件**，其他文件都是源码、文档和测试，部署时用不到。

---

## 目录

1. [先看懂 5 个词（30 秒）](#1-先看懂-5-个词30-秒)
2. [开始前需要准备什么](#2-开始前需要准备什么)
3. [选一条路线：A / B / C](#3-选一条路线a--b--c)
4. [路线 A：Cloudflare Pages 上传（图形界面，最推荐）](#4-路线-acloudflare-pages-上传图形界面最推荐)
5. [路线 B：Cloudflare Workers 粘贴代码（图形界面，不用压缩文件）](#5-路线-bcloudflare-workers-粘贴代码图形界面不用压缩文件)
6. [路线 C：wrangler 命令行（推荐长期用）](#6-路线-cwrangler-命令行推荐长期用)
7. [第一次打开面板：初始化 + 生成订阅](#7-第一次打开面板初始化--生成订阅)
8. [把订阅导入客户端](#8-把订阅导入客户端)
9. [面板每个页面、每个开关说明](#9-面板每个页面每个开关说明)
10. [所有「变量」总表（Cloudflare 变量 / 面板设置 / KV / URL 参数）](#10-所有变量总表)
11. [仓库里每一个文件是干什么的](#11-仓库里每一个文件是干什么的)
12. [可选进阶：绑定自己的域名 + 开启 ECH](#12-可选进阶绑定自己的域名--开启-ech)
13. [风控自查与红线](#13-风控自查与红线)
14. [常见问题排查](#14-常见问题排查)
15. [升级 / 重置 / 忘记密码](#15-升级--重置--忘记密码)

---

## 1. 先看懂 5 个词（30 秒）

| 词 | 用大白话解释 |
| --- | --- |
| **Cloudflare 账号** | 免费注册的网站服务商账号，本项目免费版就够用。 |
| **Worker / Pages** | Cloudflare 提供的"把一段代码放到它的服务器上运行"的服务。Pages 是本项目推荐的方式（上传一个文件即可）；Worker 效果一样。 |
| **KV 命名空间** | Cloudflare 提供的"小数据库"，用来存你的密码、WARP 密钥、生成的订阅配置。**必须绑定，名字固定叫 `KV`**。 |
| **绑定（Bindings）** | 告诉 Cloudflare："把那个 KV 小数据库交给这个代码用，代码里叫 `KV`"。 |
| **订阅链接** | 生成出来的一串网址（`https://你的域名/sub?token=...`），把它粘到客户端里就能用。**它等于密码，不要发给别人。** |

---

## 2. 开始前需要准备什么

- [ ] 一个 **Cloudflare 账号**（<https://dash.cloudflare.com/sign-up>，邮箱注册即可，免费，不用绑卡）。
- [ ] 本项目的 `_worker.js` 文件（在仓库首页点进 `_worker.js` → 右上角 Download raw file / 下载；或者解压 Release 里的 zip，里面也有）。
- [ ] 一个客户端：能导入 mihomo 订阅的软件（如 Clash Verge Rev、FlClash、mihomo 内核客户端）、Shadowrocket（小火箭）、usque 任选其一。
- [ ] （可选）一个自己的域名，并已托管到 Cloudflare —— 只影响"能不能给面板开 ECH"，不影响部署和使用。

---

## 3. 选一条路线：A / B / C

三条路线**任选其一**，效果一样，只是操作方式不同：

| | 路线 A：Pages 上传 | 路线 B：Workers 粘贴 | 路线 C：wrangler |
| --- | --- | --- | --- |
| 适合谁 | 小白，不想装任何软件 | 小白，不想压缩文件 | 会用命令行 / 长期用 |
| 要装东西吗 | 不用 | 不用 | 要装 Node.js |
| 更新方式 | 按需生成（首次使用 / 手动刷新才重建，无定时任务） | 同左 | 同左（默认不配 Cron） |
| 之后换新版本 | 重新上传一次 `_worker.js` | 粘贴覆盖一次 | `npx wrangler deploy` |
| 免费额度 | 一样 | 一样 | 一样 |

> 第一次部署建议直接选 **路线 A** 或 **路线 B**。三条路线行为完全一致：订阅只在首次使用、手动点「刷新订阅」或修改设置时生成一次，之后长期有效，不会每天/每 4 小时自动重建。

---

## 4. 路线 A：Cloudflare Pages 上传（图形界面，最推荐）

### 第 1 步：创建 KV 命名空间

1. 登录 <https://dash.cloudflare.com>。
2. 左侧菜单找到 **存储和数据库（Storage & Databases）→ KV**。
3. 点 **创建命名空间 / Create a namespace**。
4. 名字填 `opera-masque`（随便起），点 **添加 / Add**。
5. 创建好后不用做别的，记住它就在列表里。

### 第 2 步：准备一个只装着 `_worker.js` 的文件夹

1. 在电脑桌面新建一个文件夹，命名 `opera-masque`。
2. 把下载好的 **`_worker.js`** 放进去（文件夹里只有这一个文件）。
3. 右键这个文件夹 → **压缩为 ZIP 文件**（Windows 选「发送到 → 压缩(zipped)文件夹」；Mac 选「压缩 opera-masque」）。得到一个 `.zip`。

> 注意：是压缩**文件夹**（zip 里第一层是 `opera-masque` 文件夹），不要只压缩单个文件，也不要带 `node_modules` 之类的东西。

### 第 3 步：创建 Pages 项目并上传

1. Cloudflare 左侧菜单 **Workers 和 Pages**（部分新版界面叫 **计算 (Workers)**）→ 点 **创建 / Create**。
2. 选 **Pages** 标签（不是 Workers），选 **直接上传 / Upload assets**（有的界面写「拖放资产」）。
3. 项目名字填 `opera-masque`（会变成 `opera-masque.pages.dev`，可以换成你喜欢的名字），点 **创建项目 / Create project**。
4. 把刚才的 zip（或那个文件夹）拖进上传框，点 **部署站点 / Deploy site**。
5. 等几秒，页面给出一个 `https://xxx.pages.dev` 的链接。**先别急着打开**，下一步绑定 KV 才能用。

### 第 4 步：绑定 KV（关键一步，变量名必须是 `KV`）

1. 进入刚创建的项目 → 顶部 **设置 / Settings**。
2. 找到 **绑定 / Bindings** → **添加 / Add** → 选择 **KV 命名空间 / KV namespace**。
3. **变量名称 / Variable name** 填：`KV`（大写，前后不能有空格，必须一字不差）。
4. **KV 命名空间** 下拉选择第 1 步建的 `opera-masque`。
5. 点 **保存 / Save**。
6. 回到项目 → **部署 / Deployments** → 点 **创建新部署 / Create new deployment** → 再上传一次那个 zip。绑定是"部署时打包进去"的，**不重新部署不生效**。

### 第 5 步：打开面板

浏览器打开 `https://xxx.pages.dev`，看到「初始化管理面板」就成功了 → 直接跳去 [第 7 节](#7-第一次打开面板初始化--生成订阅)。

> 如果看到「缺少 KV 绑定」页面：说明第 4 步没生效（变量名不是 `KV`，或者绑定后没重新部署），回到第 4 步检查。

---

## 5. 路线 B：Cloudflare Workers 粘贴代码（图形界面，不用压缩文件）

### 第 1 步：创建 KV 命名空间

和路线 A 的第 1 步完全一样：**存储和数据库 → KV → 创建命名空间**，名字 `opera-masque`。

### 第 2 步：创建 Worker 并粘贴 `_worker.js`

1. 左侧 **Workers 和 Pages / 计算 (Workers)** → **创建 / Create** → 选 **Workers** 标签 → **创建 Worker / Create Worker**。
2. 名字填 `opera-masque`（**不要**带 vless、proxy、vpn 之类关键词），点 **部署 / Deploy**（先用默认代码）。
3. 部署成功后点 **编辑代码 / Edit code**。
4. 在编辑器里 `Ctrl+A` 全选默认代码 → 删除 → 打开本地的 `_worker.js`（记事本 / VS Code 打开都行）→ `Ctrl+A` 全选 → `Ctrl+C` 复制 → 粘到编辑器里。
5. 点右上角 **部署 / Deploy**，等提示成功。

### 第 3 步：绑定 KV

1. 回到这个 Worker 的页面 → **设置 / Settings** → **绑定 / Bindings** → **添加 / Add** → **KV 命名空间**。
2. **变量名称** 填 `KV`，**KV 命名空间** 选 `opera-masque` → **保存 / Save**。
3. 回到 **部署 / Deployments** → 点 **编辑代码** 再点一次 **部署**（让绑定生效）。

### 第 4 步：（可选）添加环境变量

1. Worker → **设置 → 变量和密钥 / Variables and Secrets** → **添加**。
2. 变量名 `UPDATE_REPO`，类型选「文本 / Plaintext」，值填你的 `用户名/仓库名`（例如 `looomix/opera-masque-worker`）。
3. **（推荐）再加一个访问密码**：再点一次「添加」→ 变量名 `ACCESS_PASSWORD`，类型选「密钥 / Secret」（或 Plaintext 也行），值填你自定的访问密码（建议 10 位以上，别和管理密码一样）。
   - 加上后，任何人打开你的面板域名都会先看到「访问验证」页，输对密码才能继续；订阅链接会自动带上 `&pw=访问密码`。**不加也能用**（此时面板只由初始化时的管理密码保护）。
   - 路线 A（Pages）同样在 Pages 项目 → **设置 → 变量和密钥** 里添加这两个变量，改完要重新部署一次才生效。
4. 保存并部署。作用：`UPDATE_REPO` 让面板「设置 → 关于 → 检查更新」能去 GitHub 比对新版本；不填也能正常用。

### 第 5 步：打开面板

浏览器打开 `https://opera-masque.你的子域.workers.dev` → 看到「初始化管理面板」就成功 → [第 7 节](#7-第一次打开面板初始化--生成订阅)。

---

## 6. 路线 C：wrangler 命令行（推荐长期用）

适合愿意装 Node.js 的人；用法与路线 A/B 一致（按需生成、无定时任务），只是改用命令部署。

1. 安装 **Node.js 22 LTS**（<https://nodejs.org> 下载安装包，一路下一步）。装完后打开终端（PowerShell / CMD）输入 `node -v` 能看到版本号即可。
2. 进入本项目文件夹（解压后的工程根目录，里面能看到 `package.json`、`wrangler.toml`）：
   ``bash
   npm install
   npx wrangler login          # 弹出浏览器，点 Allow 授权
   npx wrangler kv namespace create KV
   ``
   最后一条命令会输出一段包含 `id = "xxxxxxxx"` 的文字，**复制那个 id**。
3. 用记事本打开 `wrangler.toml`，把 `id = "<your-kv-namespace-id>"` 双引号里的内容换成刚复制的 id，保存。
4. （可选）要开「检查更新」和「访问密码」，在 `wrangler.toml` 末尾加：
   ``toml
   [vars]
   UPDATE_REPO = "looomix/opera-masque-worker"
   ACCESS_PASSWORD = "换成一个你自己的访问密码"
   ``
   不需要访问密码就删掉 `ACCESS_PASSWORD` 那一行；不想在文件里写明文密码，可以改用 `npx wrangler secret put ACCESS_PASSWORD`（按提示输入值）。
5. 部署：
   ``bash
   npx wrangler deploy
   ``
   输出里会出现 `https://opera-masque.<你的子域>.workers.dev`，打开它 → [第 7 节](#7-第一次打开面板初始化--生成订阅)。
6. 以后升级：把新代码覆盖到本地（或 `git pull`），再 `npm install`（如有依赖变化）→ `npx wrangler deploy`。

---

## 7. 第一次打开面板：初始化 + 生成订阅

### 7.1 设置管理密码

> 如果你在第 4 步加了 `ACCESS_PASSWORD`，第一次打开会先看到 **「访问验证」** 页：输入访问密码 → 点「进入」，本设备 30 天内不用再输（想换设备或退出，清浏览器 Cookie 即可）。验证通过后才进入下面的初始化流程。

1. 第一次打开会显示 **「初始化管理面板」**。
2. 输入密码（**至少 8 位**，两次一致）→ 点 **完成初始化**。成功后自动登录。
3. **这个密码无法通过网页找回**，请记在密码管理器里。登录态保持 30 天。
4. 两层密码别搞混：`ACCESS_PASSWORD`（环境变量，管「谁能看到这个站」）与管理密码（存在 KV 里，管「谁能进后台改设置」）。

### 7.2 两步向导（概览页）

初始化后进入「概览」，会看到一个两步向导：

1. **第一步：点「注册 WARP」** → 调 Cloudflare 客户端接口注册一个 WARP（MASQUE）设备并生成密钥，成功后会看到 WARP 的 IPv4 地址。
   - ⚠️ WARP 注册有 **35 秒冷却**，点一次就够，**不要连点**（连点会触发 Cloudflare 1015 限流，等 30 秒再试即可）。
2. **第二步：点「刷新订阅」**（或右上角「刷新订阅」）→ 去注册 Opera 临时账号、抓亚洲/欧洲/美洲落地并生成配置，约 3–6 秒。
3. 完成后概览卡片会显示：订阅节点数（如 `399` = `57 接入点 × 7 落地`）、MasqueOverMasque（`13`）、距下次重建倒计时、运行模式；下方出现 **订阅链接**。

> MoM 全家桶会额外多 13 个「MasqueOverMasque」入口，它们需要内层 WARP：**不注册内层也能用**，只是这几个入口不可用（面板里想用再点「注册内层」）。

### 7.3 拿到订阅链接

打开 **「订阅」** 页：

- 顶部是订阅链接，右边三个按钮：**复制 / 下载 / 二维码**（二维码是浏览器本地画的，不经过任何第三方）。
- 右上角切换格式：**Clash YAML / Shadowrocket / usque JSON**，复制对应格式的链接即可。
- 链接长这样：`https://你的域名/sub?token=0.xxxxxxxx`。**这就是你的订阅凭据，别公开。**
- 如果开启了 `ACCESS_PASSWORD`，链接会自动变成 `...?token=0.xxxxxxxx&pw=访问密码`，**整条链接原样复制**给客户端即可；手动拼链接漏掉 `&pw=` 会返回 404。

---

## 8. 把订阅导入客户端

| 客户端 | 用哪个链接 | 说明 |
| --- | --- | --- |
| Clash Verge Rev / FlClash / 其它 mihomo 客户端 | **Clash YAML** | 内核必须支持 `masque` 出站；MoM 模式还需要 `dialer-proxy`；MRS 规则要较新的 mihomo。导入时若报「unknown type masque」= 内核太旧，升级客户端内核到含 MASQUE 支持的版本。 |
| Shadowrocket（小火箭） | **Shadowrocket** | 链接带 `&target=shadowrocket`，输出 56 条 `masque://` 节点，导入后添加订阅即可。 |
| usque 客户端 | **usque JSON** | 链接带 `&target=usque`。 |

- 客户端会按「路由 → 客户端自动更新间隔」的间隔（默认 4 小时）来拉一次订阅；服务端只返回已生成的缓存（只读 KV），不会重新注册 WARP、不会调 Opera 接口、也不会写入 KV。
- 二维码：安卓/小火箭可在客户端里扫码导入；用手机扫「订阅」页的二维码即可。

---

## 9. 面板每个页面、每个开关说明

### 9.1 概览

| 位置 | 作用 |
| --- | --- |
| 右上角「刷新订阅」 | 重新注册 Opera 账号并重建订阅（约 3–6 秒），节点太旧/落地失效时点它。 |
| 卡片「订阅节点」 | 组合节点总数 = 接入点数 × 落地数。 |
| 卡片「MasqueOverMasque」 | 内层多跳入口数；未注册内层时该组不可用。 |
| 卡片「订阅有效期」 | 显示「长期有效」：订阅生成一次后一直复用，不再过期、不自动重建；需要更新时点「刷新订阅」。 |
| 卡片「运行模式」 | 当前是 MoM 全家桶还是基础 MASQUE。 |
| 快捷操作：刷新 | 等同顶部「刷新订阅」。 |
| 快捷操作：注册 / 更换外层 WARP | 首次注册或更换 WARP 设备（35 秒冷却，勿连点）。 |
| 快捷操作：注册内层 / 更换内层 | MoM 的第二层 WARP 设备，可选。 |
| 快捷操作：重注册外层 WARP（危险） | 清空旧设备重新注册，旧节点全部失效，仅在节点全挂时用。 |
| 最近记录 | 最近 5 条日志，点「全部」去日志页。 |

### 9.2 订阅

| 位置 | 作用 |
| --- | --- |
| 格式切换 | Clash YAML（默认）/ Shadowrocket / usque JSON。 |
| 复制 / 下载 / 二维码 | 复制链接、下载配置文件、本地生成二维码。 |
| 附加 Token | 给不同设备单独发链接：填名称 + 有效期（天，留空永久）→「创建 Token」，**链接只显示一次**，之后可单独「吊销」。用附加 Token 的链接格式：`.../sub?token=t<id>....` |
| 订阅路径 | 把 `/sub` 改成任意 `字母数字_-`，1–64 位（不能用 `login`/`api`/`setup` 等保留字）。改完旧链接立刻 404。 |

### 9.3 路由

| 设置 | 默认 | 说明 |
| --- | --- | --- |
| MASQUE SNI | 微软官网 `www.microsoft.com` | 伪装 TLS 握手的 SNI；可选预设或「自定义」，保存后立即重建。 |
| 运行模式 | MoM 全家桶 | 「MoM 全家桶」= 基础 MASQUE + MasqueOverMasque + VPNGate 家宽；「基础 MASQUE」= 只有 57 个 Cloudflare 入口，不注册内层、不启用 VPNGate。 |
| 内层拥塞控制 | BBRv3 | 内层 QUIC/H3 的拥塞控制：BBRv3 / BBR / Cubic / Reno。默认即可。 |
| 外层拥塞控制 | BBR 开 | 外层 MASQUE 是否 BBR（内核支持才生效）；可关。 |
| BBR Profile | Aggressive | 外层 BBR 档位：Standard / Conservative / Aggressive。 |
| IPv6 传输 | 开 | 关掉后订阅里只保留 IPv4 接入点（纯 IPv4 网络能少一半无效节点）。 |
| UDP 转发 | 开 | 为 masque 节点写入 `udp` 字段。 |
| MTU | 1280 | 1200–1500，链路异常时优先 1280。 |
| 规则集档位 | 完整 | 完整 = 27 个规则集；精简 = 保留常用 21 个；MRS = MetaCubeX 官方二进制规则集，体积小加载快（仅 domain 规则集走 MRS）。 |
| 广告拦截 | 开 | 关掉后移除 Anti-AD、BanProgramAD、adobe、IDM 等净化规则集。 |
| 规则源 | GitHub | 可选 jsDelivr 或自定义反代前缀（填 `https://你的镜像/`）。 |
| 自定义规则 | 空 | 每行一条，如 `DOMAIN-SUFFIX,example.com,🚀 节点选择`；策略名只接受已有策略组 / `DIRECT` / `REJECT`，非法行会被忽略并提示。 |
| 节点友好命名 | 开 | 组合节点加地区 Emoji，方便区分。 |
| 策略组图标 | 开 | 用 Qure 图标库（客户端需联网加载）。 |
| 客户端自动更新间隔 | 4 | 1–168 小时，写进 `profile-update-interval` 响应头。 |
| 订阅名称 | Opera × MASQUE | 显示在客户端配置列表里。 |
| VPNGate 家宽节点源（仅 MoM 显示） | 开 | 开关：是否包含 `🏠 VPNGate家宽` 分组；「通过 WARP 直连拉取/拨号」避免暴露本机 IP；「仅住宅/家宽节点」过滤机房 IP；「每国家节点上限」1–30；国家/地区勾选。内部 Token 自动生成并写进订阅，无需手填。 |

### 9.4 设置

| 位置 | 作用 |
| --- | --- |
| 主令牌永不过期 | 开（默认）：主令牌一直有效。关：主令牌 7 天过期自动换新，客户端需重新导入；附加 Token 不受影响。 |
| 修改密码 | 至少 8 位；改完所有订阅 Token（含主令牌与附加 Token）立即失效，需要重新登录并重新复制链接。 |
| 运行诊断 | 逐项检查：KV 绑定、外层 WARP、内层 WARP、订阅缓存、最近重建、Token、VPNGate、面板域名 ECH 等。 |
| 通知 | 重建失败/注册失败/登录被限速时推送。填 Telegram Bot Token + Chat ID，或 Webhook URL（HTTPS），保存后「发送测试」验证。留空即关闭。 |
| 用量统计 | 可选。填 Cloudflare **Account ID** 和只读 **API Token**（权限至少含 `Account Analytics: Read` / Workers Analytics 只读），点「查询用量」看近 24h Workers 请求、错误、KV 读写占免费额度百分比。 |
| 导出设置 | 下载 JSON 备份（默认不含 WARP 私钥）；「导出（含密钥）」会包含 WARP 私钥，务必妥善保管。 |
| 从备份恢复 | 把备份 JSON 粘进文本框 →「从备份恢复」，恢复后自动重建订阅。 |
| 重置设置 / 清空全部数据 | 危险操作：重置只恢复默认设置；清空会删除全部 KV 数据（密码、WARP、订阅…），需要重新初始化。 |
| 关于 / 检查更新 | 显示版本；配置了 `UPDATE_REPO` 才能比对 GitHub Release 新版本。 |

### 9.5 日志

- 记录重建、注册、登录、设置修改等操作，最近 100 条；可「刷新」「清空」。重建失败的具体原因也会出现在这里。

---

## 10. 所有「变量」总表

### 10.1 Cloudflare 侧必须/可选的东西

| 名称 | 位置 | 必填 | 值 / 说明 |
| --- | --- | --- | --- |
| `KV`（KV 绑定） | Pages/Worker → 设置 → 绑定 → KV 命名空间 | **必须** | 变量名必须叫 `KV`（大写）；值选你创建的 KV 命名空间。名字不对会显示「缺少 KV 绑定」。 |
| `ACCESS_PASSWORD`（环境变量） | Worker/Pages → 设置 → 变量和密钥（或 `wrangler.toml` 的 `[vars]`） | 可选（推荐） | 全站访问密码。设置后：面板所有页面先过「访问验证」（Cookie `om_gate` 30 天），除 `/api/vpngate` 外所有 `/api/*` 未验证返回 401，订阅链接必须带 `&pw=访问密码`。不设置则只由管理密码 + 订阅 Token 保护。 |
| `UPDATE_REPO`（环境变量） | Worker/Pages → 设置 → 变量和密钥（或 `wrangler.toml` 的 `[vars]`） | 可选 | 格式 `用户名/仓库名`，例如 `looomix/opera-masque-worker`。不填则「检查更新」只提示未配置。 |
| Cron 定时器 | Worker → 设置 → 触发器 → Cron | 不需要 | 默认不配置。订阅按需生成（首次使用 / 手动刷新），长期有效；即使之前在控制台配过残留 Cron，v2.2 的 `scheduled` 也是空实现，不会读写 KV 或调用外部接口，建议顺手删掉。 |

### 10.2 `wrangler.toml` 逐行说明

| 字段 | 当前值 | 含义 |
| --- | --- | --- |
| `name` | `opera-masque-worker` | Worker 名称（决定默认域名前缀）。 |
| `main` | `_worker.js` | 入口文件，构建产物。**不要改**。 |
| `compatibility_date` | `2026-11-01` | Workers 运行时兼容日期。建议 ≥ 2026-11-01；改新日期后请跑一次 `npm test`。 |
| `workers_dev` | `true` | 是否启用 `*.workers.dev` 免费二级域名；想只走自定义域可改 `false`。 |
| `[[kv_namespaces]] binding` | `KV` | 代码里读取的变量名，**必须是 `KV`**。 |
| `[[kv_namespaces]] id` | `<your-kv-namespace-id>` | 你创建 KV 后的那个 id，路线 C 必须替换。 |
| `[triggers] crons` | 无（默认不配置） | v2.2 起不再使用定时重建：订阅只在首次使用 / 手动刷新 / 修改设置时生成，避免定时调用外部接口与 KV 写入。自己需要定时重建才加回。 |

> 项目默认不开启 `[observability]` Workers Logs，避免日志里记录带订阅 token 的 URL。自己需要排查时可以临时开，用完关掉。

### 10.3 面板设置（存在 KV 的 `settings` 里，默认值）

| 字段 | 界面位置 | 默认值 | 说明 |
| --- | --- | --- | --- |
| `subPath` | 订阅页·订阅路径 | `sub` | 订阅路径，`/sub` |
| `sniPreset` | 路由·MASQUE SNI | `www.microsoft.com` | 预设 SNI |
| `sniCustom` | 路由·MASQUE SNI | 空 | 自定义 SNI（下拉选「自定义」时生效） |
| `mode` | 路由·运行模式 | `mom` | `mom`=MoM 全家桶，`warp`=基础 MASQUE |
| `ccMode` | 路由·传输 | `bbr3` | 内层拥塞控制：`bbr3`/`bbr`/`cubic`/`reno` |
| `outerCc` | 路由·传输 | `bbr` | 外层拥塞控制：`bbr` 或空（关闭） |
| `bbrProfile` | 路由·传输 | `aggressive` | `standard`/`conservative`/`aggressive` |
| `ipv6` | 路由·传输 | `true` | 是否包含 IPv6 接入点 |
| `udp` | 路由·传输 | `true` | 是否写 `udp: true` |
| `mtu` | 路由·传输 | `1280` | 1200–1500 |
| `rulesetMode` | 路由·分流 | `full` | `full`/`lite`/`mrs` |
| `adblock` | 路由·分流 | `true` | 广告拦截 |
| `ruleSource` | 路由·分流 | `github` | `github`/`jsdelivr`/`custom` |
| `rulePrefix` | 路由·分流 | 空 | 自定义规则源前缀（仅 `custom` 生效） |
| `customRules` | 路由·分流 | 空 | 自定义规则，每行一条 |
| `prettyNames` | 路由·分流 | `true` | 节点 Emoji 命名 |
| `groupIcons` | 路由·分流 | `true` | 策略组图标 |
| `updateInterval` | 路由·分流 | `4` | 客户端更新间隔（小时，1–168） |
| `profileName` | 路由·分流 | `Opera × MASQUE` | 订阅名称 |
| `vgEnabled` | 路由·VPNGate | `true` | 启用 VPNGate 家宽分组（仅 mom） |
| `vgUseWarp` | 路由·VPNGate | `true` | 通过 WARP 直连拉取/拨号 |
| `vgResidential` | 路由·VPNGate | `true` | 仅住宅/家宽节点 |
| `vgLimit` | 路由·VPNGate | `15` | 每国家节点上限（1–30） |
| `vgJP` … `vgUA`（26 个国家/地区） | 路由·VPNGate | JP/KR/US/TW/HK/SG/DE/GB 为 `true`，其余 `false` | 国家开关，字段名 `vg`+两位国家码，如 `vgJP`。全部可选：JP KR US TW HK SG DE GB FR CA AU RU IN TH VN ID MY PH IT ES NL PL BR AR UA |
| `vgToken` | 自动生成 | 空 | `/api/vpngate` 的内部鉴权 Token（重建时自动写入，不需要手填） |
| `tokenNeverExpire` | 设置·安全 | `true` | 主令牌永不过期 |
| `tgToken` | 设置·通知 | 空 | Telegram Bot Token |
| `tgChat` | 设置·通知 | 空 | Telegram Chat ID |
| `webhookUrl` | 设置·通知 | 空 | Webhook 地址（HTTPS） |
| `cfAccountId` | 设置·用量 | 空 | Cloudflare Account ID（32 位十六进制） |
| `cfApiToken` | 设置·用量 | 空 | Cloudflare 只读 API Token（Workers Analytics: Read） |
| `quotaGB` | 可选（`subscription-userinfo`） | `0` | 流量总额（GB），>0 才输出该响应头 |
| `expireDate` | 可选（`subscription-userinfo`） | 空 | 到期日 `YYYY-MM-DD`，填了才输出 |
| `siteOrigin` | 自动 | 空 | 当前站点地址（换域名后自动更新，用于订阅里的 VPNGate 节点源） |

### 10.4 KV 里都存了什么（键名 → 内容）

> 一般不需要手动改；「忘记密码」「彻底重置」时会用到键名。

| KV 键名 | 内容 |
| --- | --- |
| `auth:cred` | 管理密码的哈希与盐（删掉它 = 回到初始化，可重设密码） |
| `auth:claim` | 初始化防抢注标记（60 秒） |
| `auth:tokens` | 附加 Token 列表（哈希、名称、有效期、最近使用时间） |
| `settings` | 上表所有面板设置 |
| `warp:device` | 外层 WARP 设备（deviceId、私钥、公钥、IPv4/IPv6、注册时间） |
| `warp:device:inner` | 内层 WARP 设备（MoM 用） |
| `warp:cooldown` | 35 秒注册冷却标记（TTL 60 秒） |
| `opera:landings` | 上次抓到的 Opera 落地缓存（刷新失败时兜底） |
| `config:yaml` | 生成的 Clash 订阅配置（约几百 KB，长期有效，不自动过期；手动刷新或改设置才会覆盖） |
| `state:meta` | 订阅元信息：生成时间、统计、SNI、传输参数、warnings（`expiresAt` 固定为 `null`，表示长期有效） |
| `config:lastError` | 最近一次重建失败的原因 |
| `rebuild:lock` | 重建互斥锁（防止并发重复重建，TTL 120 秒） |
| `logs:audit` | 审计日志（最近 100 条） |
| `stat:usage:cache` | 用量查询结果缓存 |
| `rl:<IP>` | 登录失败计数（15 分钟窗口，TTL 900 秒） |

### 10.5 订阅 URL 参数与常用接口

| 地址 / 参数 | 说明 |
| --- | --- |
| `/sub?token=...` | 默认 Clash YAML 订阅（路径由 `subPath` 决定） |
| `...&target=shadowrocket` | Shadowrocket 链接列表（也可写 `sr`） |
| `...&target=usque` | usque JSON |
| `...&pw=访问密码` | 开启 `ACCESS_PASSWORD` 后必须带上；也可用请求头 `x-access-password: 访问密码`，或先通过门禁拿到 `om_gate` Cookie |
| `/gate` | 访问密码验证页（POST `{"password":"..."}` 成功后写入 `om_gate` Cookie，8 次/15 分钟限速） |
| `token=0.xxx` | 主令牌（随密码生成） |
| `token=t<id>.<exp>.<sig>` | 附加 Token |
| `/api/vpngate?token=...` | 订阅内 VPNGate provider 使用的内部接口（鉴权用 `vgToken`，不是你的主令牌） |
| `/login`、`/api/setup` | 登录、初始化 |
| `/api/overview`、`/api/state`、`/api/logs`、`/api/tokens`、`/api/diagnose`、`/api/usage`、`/api/check-update`、`/api/backup?secrets=1` | 面板读取类接口（需登录 Cookie） |
| `/api/password`、`/api/tokens`、`/api/tokens/revoke`、`/api/logs/clear`、`/api/restore`、`/api/reset`、`/api/actions/{register-warp,register-inner,reset-warp,refresh,notify-test}`、`/api/settings/{sni,congestion,transport,general,routing,vpngate,sub-path,security,notify,usage}` | 面板写入类接口（需登录 + CSRF 校验） |

---

## 11. 仓库里每一个文件是干什么的

**部署时只上传 `_worker.js`；其余文件都不需要放到 Cloudflare 上。**

| 路径 | 作用 | 部署需要吗 |
| --- | --- | --- |
| `_worker.js` | **构建产物**：把所有源码 + 界面样式 + 前端脚本打包成的一个单文件，Cloudflare 实际运行的就是它（约 470 KB） | ✅ **唯一必须** |
| `README.md` | 项目简介、特性、快速开始、FAQ、致谢 | 否（给 GitHub 展示） |
| `DEPLOY.md` | 本文件：保姆级部署教程 | 否 |
| `DISCLAIMER.md` | 中英双语免责声明（含非商用、架构边界条款） | 否 |
| `LICENSE` | 许可协议（上游 MITNC-1.0 + 非商用附加条款） | 否 |
| `THIRD_PARTY_NOTICES.md` | 第三方致谢与许可（byJoey/warp-masque-actions、MetaCubeX、Qure 等） | 否 |
| `build.mjs` | 构建脚本：用 esbuild 把 `src/` 和前端文件合成 `_worker.js`（`npm run build`） | 否（改源码才用） |
| `package.json` | npm 配置：脚本 `build`/`test`/`check`，开发依赖 esbuild | 否 |
| `package-lock.json` | 依赖版本锁定文件 | 否 |
| `wrangler.toml` | wrangler 部署配置（名称、KV 绑定、可选变量说明；默认无 Cron） | 仅路线 C |
| `.gitignore` | git 忽略规则（node_modules、.wrangler 等） | 否 |
| `.github/workflows/ci.yml` | GitHub Actions：自动构建、校验产物一致、语法检查、跑 30 项测试 | 否 |
| `src/index.js` | Worker 入口：路由分发、登录态与 CSRF 校验、安全头、订阅响应、所有 `/api/*`（`scheduled` 为空实现，不做定时重建） | 否（已打进 `_worker.js`） |
| `src/store.js` | KV 读写、默认设置、重建（rebuild/ensureConfig：已有订阅直接复用，不按时间过期）、审计日志 | 否 |
| `src/config.js` | 核心：生成 mihomo YAML（节点组合、策略组、规则集三档、VPNGate provider、响应统计） | 否 |
| `src/opera.js` | Opera 免费 VPN 接口：注册订阅者/设备/密码、discover 三区域落地 | 否 |
| `src/warp.js` | Cloudflare WARP 客户端接口注册/更新设备，含 35 秒冷却与 1015/429 识别 | 否 |
| `src/vpngate.js` | 抓取 VPNGate 节点、住宅筛选、生成 provider YAML、Cache API 缓存 5 分钟 | 否 |
| `src/sni.js` | SNI 预设列表与校验、默认/官方 SNI | 否 |
| `src/domains.js` | 内置域名清单（AI 站点、GitHub 等分流用） | 否 |
| `src/auth.js` | 密码哈希（PBKDF2）、会话 Cookie、主令牌/附加 Token 签发与校验、登录限速、订阅路径校验 | 否 |
| `src/diagnose.js` | 运行诊断各项检查（含面板域名 ECH 查询） | 否 |
| `src/notify.js` | Telegram / Webhook 通知发送 | 否 |
| `src/md5.js` | 纯 JS MD5 实现（Opera 接口的 Digest 认证需要） | 否 |
| `src/util.js` | 版本号、通用响应/编码/转义工具 | 否 |
| `src/ui.js` | 服务端 HTML 外壳（登录/初始化/缺 KV/主界面）与占位符 `/*__APP_CSS__*/` `/*__APP_JS__*/` | 否 |
| `src/client/app.css` | 管理面板样式：Aurora Glass 毛玻璃主题、浅色/深色两套壁纸占位、响应式（含移动端底部胶囊导航） | 否 |
| `src/client/app.js` | 管理面板全部前端逻辑（5 个页面渲染、表单、交互、调 API，零依赖） | 否 |
| `src/client/wall-light.jpg` / `wall-dark.jpg` | 浅色 / 深色壁纸原图，构建时由 build.mjs 内联进 `_worker.js`（以 data URI 写入 CSS） | 否 |
| `src/client/qr.js` | 纯前端二维码编码器（Byte 模式，ECC-M，v1–v20），本地画二维码 | 否 |
| `tests/helpers.mjs` | 测试工具：内存 KV、假 fetch 路由、请求构造 | 否 |
| `tests/unit.test.mjs` | 单元测试：SNI、镜像、规则档位、配置结构、Shadowrocket/usque、VPNGate、设置归一化 | 否 |
| `tests/worker.test.mjs` | 端到端测试：初始化→登录→WARP→订阅→304→多格式→CSRF→MRS→VPNGate→Token→诊断→备份→改密→重置 | 否 |
| `tools/preview-server.mjs` | 仅开发：用假数据本地预览界面（`node tools/preview-server.mjs 4599`） | 否 |
| `tools/shot.mjs` | 仅开发：用本机 Edge 批量截图各页面并收集控制台错误 | 否 |
| `docs/screenshots/*.png` | 界面截图（README 展示用） | 否 |

---

## 12. 可选进阶：绑定自己的域名 + 开启 ECH

先说边界，省得白折腾：

- **MASQUE 节点本身不支持 ECH**：mihomo 的 `masque` 出站没有 `ech-opts` 类配置，Cloudflare WARP 的 MASQUE 接入点也不用 ECH，订阅节点里没有可加 ECH 的入口。
- **有意义的是面板域名**：`*.workers.dev` 不支持自定义 ECH；绑定自己的域名（已托管在同一 Cloudflare 账号）后，可以给面板域名开 ECH，访问面板时 TLS 握手里的域名（SNI）也会被加密。

步骤：

1. **绑定自定义域**：Workers 和 Pages → 选中你的项目 → 设置 → 域和路由 → 添加自定义域（例如 `panel.example.com`），按提示点激活，等证书状态变成 Active。
2. **开启 ECH**：Cloudflare 控制台 → 网站 → 点进这个域名 → SSL/TLS → 边缘证书 → 找到 **Encrypted Client Hello (ECH)** → 打开。
3. **等待下发**：几分钟内 Cloudflare 会在该域名的 DNS 自动发布含 `ech=` 的 HTTPS 记录。
4. **验证**：打开 `https://panel.example.com` → 设置 → 运行诊断 →「面板域名 ECH」一项应当命中。或者终端自查：
   ``bash
   curl -s 'https://cloudflare-dns.com/dns-query?name=panel.example.com&type=HTTPS' \
     -H 'accept: application/dns-json'
   ``
   Answer 里出现 `ech=` 即已发布。
5. **客户端侧**：访问面板的浏览器/系统需要启用 ECH 并使用支持 ECH 的 DoH（如 Cloudflare 1.1.1.1）才会用上。

注意：

- 换自定义域后**不用改任何设置**：下次访问订阅时会把新域名记进 `siteOrigin`，重建时 VPNGate 节点源地址一起更新。
- 诊断显示「未查询到 HTTPS 记录」不是报错：用 `workers.dev` 或没开 ECH 时就是这样。
- 开了 ECH 也别公开分享订阅链接——token 仍然是密码。

---

## 13. 风控自查与红线

### 13.1 你的额度消耗（免费版）

| 项目 | 免费额度 | 本项目消耗 |
| --- | --- | --- |
| Workers 请求 | 100,000 次/天 | 面板 + 客户端拉订阅，每天约几十到几百次（拉订阅只读缓存） |
| KV 读取 | 100,000 次/天 | 每次订阅命中缓存 1–2 次 |
| KV 写入 | 1,000 次/天 | 无定时任务：只在首次生成 / 手动刷新 / 改设置 / 登录等操作时写入，平时拉订阅是 0 写入 |

正常个人自用基本不会碰到额度上限。

### 13.2 不要做的事

- ❌ **不要连点「注册 WARP / 更换」**：WARP 注册有 35 秒冷却，高频会触发 Cloudflare 1015 限流（面板会提示等待 N 秒）。
- ❌ **不要公开分享订阅链接 / 二维码 / 面板截图里的链接**：token 等于密码，被刷会吃额度。
- ❌ **不要在这个 Cloudflare 账号里部署"在 Worker 里直接转发流量"的项目**（VLESS / Trojan / Shadowsocks over Workers、反代、优选 IP 等）。Cloudflare 自助服务条款 §2.2.1(j) 禁止用其服务提供 VPN 或类似代理服务，§2.2.1(b) 禁止流量导向非 Cloudflare 分配的 IP；不管它，轻则限流，重则整个账号被暂停（连域名解析、Pages、KV 一起受影响）。本项目只生成配置文本，不中继流量，请保持这个边界。
- ❌ **不要把 Workers Logs 长期开着**：日志可能记录带 token 的订阅 URL；`wrangler.toml` 默认没开 `[observability]`，别手动加回来。
- ⚠️ 本项目已默认关闭定时重建：订阅只在首次生成、手动刷新或修改设置时才调用外部接口，平时不会自动更新；没坏就不用管，只在节点失效时手动点一次「刷新订阅」。

---

## 14. 常见问题排查

| 现象 | 原因 | 解决 |
| --- | --- | --- |
| 打开域名显示「缺少 KV 绑定」 | 没绑定 KV / 变量名不是 `KV` / 绑定后没重新部署 | 绑定里变量名改成 `KV`，然后重新部署一次 |
| 面板打不开、529 / 1101 等 | Worker 代码报错或没部署成功 | 检查是否完整粘贴了 `_worker.js`（别漏开头/结尾）；路线 C 看 `npx wrangler deploy` 输出 |
| 订阅链接返回 404 | 路径或 token 错；改过密码后旧链接失效；改过订阅路径 | 回面板「订阅」页重新复制链接；改过订阅路径用新路径 |
| 订阅链接返回 503 | 还没注册 WARP，或首次重建失败 | 回概览点「注册 WARP」→「刷新订阅」；看「日志」里的报错 |
| 点注册 WARP 提示 1015 / 冷却中 | 点太快触发 Cloudflare 限流 | 等 30–60 秒再点一次，别连点 |
| 重建提示「Opera 落地刷新失败，已沿用缓存」 | Opera 接口临时抽风 | 不影响使用（用上次缓存的落地）；过一会再点「刷新订阅」 |
| 提示「修复：尝试次数过多，请 N 秒后再试」 | 登录密码输错 8 次被限速（15 分钟） | 等 15 分钟再试，或去 KV 删掉 `rl:<你的IP>` |
| 导入配置报 `unknown type masque` 或导入后没节点 | 客户端内核太旧（不支持 masque 出站） | 升级到含 MASQUE 支持的 mihomo 内核 / 客户端版本；MoM 模式还需支持 `dialer-proxy` |
| MoM 那组节点全不可用 | 没注册内层 WARP，或客户端不支持多跳 | 概览点「注册内层」；或把运行模式切到「基础 MASQUE」 |
| VPNGate 家宽分组没节点 | MoM 模式没开/每个国家没筛出住宅节点 | 路由页确认「启用 VPNGate 家宽分组」；等 5 分钟缓存过期或减少国家 |
| 想用手机扫码但扫不出来 | 屏幕分辨率/缩放问题 | 点「下载」把二维码图片存下来再扫；或直接复制链接发到手机 |
| 诊断里 ECH 显示未查询到 | 用的是 `*.workers.dev` 或自定义域没开 ECH | 正常；要开见第 12 节 |
| 加了 `ACCESS_PASSWORD` 后订阅 404 | 订阅链接没带 `&pw=访问密码` | 回面板「订阅」页重新复制整条链接（会自动带 `pw`），或给客户端加请求头 `x-access-password` |
| 访问验证一直提示密码错误 | 输成了管理密码，或环境变量刚改没重新部署 | 输 `ACCESS_PASSWORD` 的值；改完变量后必须重新部署一次 |
| 「检查更新」提示未配置更新源 | 没设 `UPDATE_REPO` | 设置环境变量 `UPDATE_REPO=用户名/仓库名` 后重新部署 |

---

## 15. 升级 / 重置 / 忘记密码

**升级到新版本（数据不丢，KV 里的设置/设备都保留）**

- 路线 A：下载新的 `_worker.js` → 替换文件夹里的旧文件 → 重新压缩 → Pages 项目 → 部署 → 创建新部署 → 上传 zip。（KV 绑定已在项目设置里，不用重配。）
- 路线 B：Worker → 编辑代码 → 全选粘贴新 `_worker.js` → 部署。
- 路线 C：更新本地代码 → `npm install`（如依赖变了）→ `npx wrangler deploy`。
- 升级后如果订阅 404：v2 的 Token 算法和旧版不同，去面板「订阅」页重新复制一次链接（附加 Token 也需重建）。

**忘记管理密码**

1. 打开 Cloudflare 控制台 → **存储和数据库 → KV → 点进你的命名空间 → KV 对 / 键值对**。
2. 找到键名 `auth:cred`（以及 `auth:claim`、`auth:tokens`），删除。
3. 刷新面板域名 → 会回到「初始化管理面板」，重新设置密码即可。WARP 设备、订阅配置、设置都还在。

**想关闭访问密码**

`ACCESS_PASSWORD` 是环境变量、不在 KV 里：到 Cloudflare 控制台删掉这个变量（或 `wrangler.toml` 删掉对应行后重新部署）即可。删掉后之前带 `pw` 的订阅链接依旧可用（多余的 `pw` 参数会被忽略），浏览器里的 `om_gate` Cookie 也自动失效。

**想彻底重来**

- 方法 1：面板「设置 → 备份与恢复 → 清空全部数据」。
- 方法 2：在 KV 控制台删掉该命名空间里所有键，或删掉命名空间后重新创建一个并重新绑定（变量名仍叫 `KV`）、重新部署。

---

> 最后提醒：请阅读仓库里的 [`DISCLAIMER.md`](./DISCLAIMER.md) 与 [`LICENSE`](./LICENSE)。本项目只生成配置文本、不托管任何代理服务，请遵守你所在地区的法律法规以及 Cloudflare 的服务条款。原始思路来自 [byJoey/warp-masque-actions](https://github.com/byJoey/warp-masque-actions)。