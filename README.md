# Opera over WARP · MASQUE 订阅生成器

把 Opera 免费 VPN 落地与 Cloudflare WARP（MASQUE）组合成可直接导入 mihomo 的订阅。单文件 `_worker.js`，零依赖，Cloudflare 免费版 Workers / Pages 可部署。

- 部署步骤：[`DEPLOY.md`](./DEPLOY.md)
- 免责声明：[`DISCLAIMER.md`](./DISCLAIMER.md) · 许可：[`LICENSE`](./LICENSE) · 第三方声明：[`THIRD_PARTY_NOTICES.md`](./THIRD_PARTY_NOTICES.md)

![概览](docs/screenshots/overview.webp)

## 特性

- **单文件**：`_worker.js` 即全部，无需安装任何依赖。
- **两种模式**：`MoM 全家桶`（Opera 落地 + 双层 WARP + VPNGate）与 `基础 MASQUE`（仅 Cloudflare WARP）。
- **多格式订阅**：Clash YAML、Shadowrocket（`&target=shadowrocket`，附带 SNI / MTU）、usque JSON（`&target=usque`）。
- **按需生成**：订阅只在首次使用、手动「刷新订阅」、修改设置或站点域名变更时生成，长期有效；无定时任务。平时拉取订阅只读缓存（附加 Token 的「最近使用时间」最多每 10 分钟更新一次）。
- **安全的失败处理**：修改设置或换域名优先复用 Opera 落地缓存（仅手动刷新才重新注册 Opera 账号）；重建失败不丢旧配置；重注册 WARP 失败时旧设备保持可用。
- **安全**：管理密码（PBKDF2）+ 随机订阅 Token；可选 `ACCESS_PASSWORD` 全站访问密码与 `SETUP_TOKEN` 初始化码；CSRF 校验、登录限速、多 Token 管理、接口密钥只写不读（不回传明文）、POST 登出、`__Host-` 前缀 Cookie、HSTS。
- **面板**：概览 / 订阅 / 路由 / 设置 / 日志 5 页，浅色 / 深色壁纸、移动端适配；支持订阅信息（流量/到期）、Token 备注、Clash 一键复制导入命令。

## 快速部署

1. Cloudflare 控制台创建 **KV 命名空间**。
2. 部署 `_worker.js`（Pages 直接上传 / Worker 粘贴 / `wrangler deploy` 三选一，详见 [`DEPLOY.md`](./DEPLOY.md)）。
3. 绑定 KV，变量名必须是 **`KV`**，重新部署。
4. 打开面板 → 设置管理密码 → 「注册 WARP」→ 「刷新订阅」→ 到「订阅」页复制链接。
5. 导入 mihomo Alpha（支持 `masque` 出站；MoM 模式需支持 `dialer-proxy`）。

> 公开部署建议同时设置 `SETUP_TOKEN`（防止面板被他人抢先初始化）与 `ACCESS_PASSWORD`（全站 + 订阅访问密码）。

## 环境变量（可选）

| 变量 | 作用 |
| --- | --- |
| `ACCESS_PASSWORD` | 全站访问密码。设置后打开面板先过「访问验证」（30 天免输），订阅链接自动带 `&pw=密码`，也支持请求头 `x-access-password`。不设置则只靠管理密码 + 订阅 Token。 |
| `SETUP_TOKEN` | 初始化码。设置后首次初始化管理面板必须填写，防止部署后被扫描者抢先认领。 |
| `UPDATE_REPO` | `用户名/仓库名`，用于面板「检查更新」比对 GitHub Release。 |

## 面板域名 ECH（可选）

MASQUE 节点本身不支持 ECH，只有自定义域名下的面板可以开：

1. 给 Worker/Pages 绑定自定义域（如 `panel.example.com`）。
2. Cloudflare → 该域名 → SSL/TLS → 边缘证书 → 打开 **Encrypted Client Hello (ECH)**。
3. 面板「设置 → 运行诊断」查看「面板域名 ECH」是否为已启用。

`*.workers.dev` 不支持自定义 ECH，诊断显示未查询到属正常。

## 常见问题

- **订阅 404**：路径或 `token` 不对；开了 `ACCESS_PASSWORD` 时链接必须带 `&pw=`（从面板重新复制）；改密码后旧 Token 全部失效；关闭「主令牌永不过期」后旧的 `0.` 永久链接立即失效。
- **订阅 503**：还没注册 WARP，或首次生成失败。看面板诊断 / 日志。
- **面板提示 KV 未绑定**：绑定变量名必须是 `KV`，改完重新部署。
- **初始化时提示「初始化码不正确」**：部署时设置了 `SETUP_TOKEN`，填写部署者预置的初始化码。
- **注册报 1015 / 冷却中**：WARP 注册有 35 秒冷却，等 30 秒再试，别连点。重注册失败不会删除旧设备。
- **节点失效**：面板点一次「刷新订阅」即可，不会自动重建；Opera 落地缓存超过 7 天时概览会提示刷新。
- **换域名后订阅里的 VPNGate 节点失效**：下次拉取订阅（或打开面板）会自动重建一次，无需手动操作。
- **订阅 Token 等同于密码**，不要公开分享。开启 `ACCESS_PASSWORD` 时密码会出现在订阅 URL 的 `?pw=` 中，可能进入浏览器历史/剪贴板分享，请使用独立且不与其他账号复用的密码。

## 项目结构

```
_worker.js          构建产物（部署这个文件）
src/
  index.js          路由、鉴权、安全头、API
  keys.js           KV 键名统一常量
  store.js          KV 读写、重建、日志
  config.js         订阅 YAML 生成
  opera.js / warp.js / vpngate.js   外部接口
  auth.js / diagnose.js / notify.js / ui.js
  client/           前端（app.css / app.js / qr.js / 壁纸）
build.mjs           打包成单文件（校验 package.json 与 VERSION 一致）
tests/              测试（38 项）
tools/              本地预览、截图脚本（开发用）
.github/            CI 与 Dependabot
```

## 开发

```bash
npm run build      # 打包 _worker.js
npm test           # 自动先构建，再跑 38 项测试
npm run check      # 语法检查（服务端产物 + 前端脚本）
npm run dry-run    # wrangler 部署预演（需先把 wrangler.toml 的 KV id 改成真实 id）
node tools/preview-server.mjs 4599   # 本地假数据预览 UI
```

规则集依赖 `MetaCubeX/meta-rules-dat`、`cmliu/ACL4SSR`、`juewuy/ShellClash`、`Anti-AD` 等第三方仓库（详见 [`THIRD_PARTY_NOTICES.md`](./THIRD_PARTY_NOTICES.md)）；可在「路由 → 规则源」切换 `github / jsdelivr / 自定义镜像`，某来源不可用时换一个即可。

## 安全与合规

- 本项目只生成配置文件，**不转发任何流量**：订阅实际连接 Cloudflare WARP 与 Opera 落地。
- 不要在同一个 Cloudflare 账号里再整合 Worker 内转发流量的代理项目，可能触发账号风控。
- 登录限速为「内存 + KV」双层，多机房并发下 KV 计数非原子、可能被部分绕过；公开部署如需更强防护可配合 Cloudflare Rate Limiting。
- 仅限个人学习自用，请遵守当地法律与 Cloudflare 服务条款。

## 致谢

灵感与协议流程来自 [**byJoey/warp-masque-actions**](https://github.com/byJoey/warp-masque-actions)（原作者 **byJoey**）。本工程是在其理念上的独立重构，合并脚本、重写界面并补齐安全与运维能力。

同时感谢：[MetaCubeX/meta-rules-dat](https://github.com/MetaCubeX/meta-rules-dat)、[Koolson/Qure](https://github.com/Koolson/Qure)、[cmliu/ACL4SSR](https://github.com/cmliu/ACL4SSR)、[juewuy/ShellClash](https://github.com/juewuy/ShellClash)、mihomo 社区。