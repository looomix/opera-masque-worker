// 仅开发用：本地预览 UI（假数据 + 假 API），不参与 Worker 构建
// 用法：node tools/preview-server.mjs [port]
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { renderShell } from "../src/ui.js";
import { VERSION } from "../src/util.js";
import { SNI_PRESETS } from "../src/sni.js";
import { VG_COUNTRY_KEYS } from "../src/config.js";
import { VPNGATE_COUNTRY_META } from "../src/vpngate.js";

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const port = Number(process.argv[2] || 4599);
const iso = (ms) => new Date(Date.now() + ms).toISOString();

const origin = `http://127.0.0.1:${port}`;
const settings = {
  subPath: "sub", sniPreset: "www.microsoft.com", sniCustom: "", tokenNeverExpire: true,
  ccMode: "bbr3", outerCc: "bbr", bbrProfile: "aggressive", mode: "mom",
  ipv6: true, udp: true, mtu: 1280,
  vgEnabled: true, vgUseWarp: true, vgResidential: true, vgLimit: 15,
  vgJP: true, vgKR: true, vgUS: true, vgTW: true, vgHK: true, vgSG: true, vgDE: true, vgGB: true,
  vgToken: "", siteOrigin: origin,
  rulesetMode: "mrs", adblock: true, ruleSource: "github", rulePrefix: "",
  customRules: "DOMAIN-SUFFIX,mycorp.example,🎯 全球直连", prettyNames: true, groupIcons: true,
  profileName: "Opera × MASQUE", updateInterval: 4, quotaGB: 0, expireDate: "",
  tgToken: "", tgChat: "", webhookUrl: "", cfAccountId: "", cfApiToken: ""
};
const token = "0.demo-token-for-preview-only";
const base = `${origin}/sub?token=${token}`;
const boot = {
  mode: "app", version: VERSION, origin, host: `127.0.0.1:${port}`, subPath: "sub", defaultToken: token,
  links: { clash: base, shadowrocket: base + "&target=shadowrocket", usque: base + "&target=usque" },
  tokens: [
    { id: "ab12cd34ef56", name: "书房电脑", note: "放在书房路由器", createdAt: iso(-86400000), expiresAt: iso(29 * 86400000), lastUsedAt: iso(-300000) },
    { id: "ff00aa11bb22", name: "手机", note: "", createdAt: iso(-2 * 86400000), expiresAt: null, lastUsedAt: null }
  ],
  settings,
  secretsSet: { tgToken: false, cfApiToken: false, webhookUrl: false, vgToken: true },
  state: {
    version: VERSION, mode: "mom", updatedAt: iso(-600000), expiresAt: null, siteOrigin: origin, configSize: 186000, landingsFetchedAt: iso(-600000),
    stats: { entries: 57, landings: 7, combos: 399, momEntries: 13, vgEnabled: true, mode: "mom" },
    sni: "www.microsoft.com", transport: { network: "quic", ccMode: "bbr3", outerCc: "bbr", bbrProfile: "aggressive", udp: true, mtu: 1280 },
    warp: { deviceId: "demo", ipv4: "172.16.0.2", ipv6: "2606:4700:110:8a36::2", registeredAt: iso(-2 * 86400000) },
    hasInner: true, operaCached: false, rulesetMode: "mrs", warnings: [], trigger: "manual"
  },
  warp: { deviceId: "demo", ipv4: "172.16.0.2", ipv6: "2606:4700:110:8a36::2", registeredAt: iso(-2 * 86400000), hasKey: true },
  warpInner: { deviceId: "demo-inner", ipv4: "172.16.0.3", ipv6: "2606:4700:110:8a36::3", registeredAt: iso(-2 * 86400000), hasKey: true },
  logs: [
    { t: iso(-300000), type: "refresh", level: "info", msg: "手动重建：399 个组合节点 · 落地 7" },
    { t: iso(-3600000), type: "routing", level: "info", msg: "分流设置更新（档位 mrs，广告拦截 开）" },
    { t: iso(-5 * 3600000), type: "cron", level: "info", msg: "定时重建：399 个组合节点" },
    { t: iso(-86400000), type: "login", level: "warn", msg: "登录失败（第 2 次）" },
    { t: iso(-2 * 86400000), type: "warp", level: "info", msg: "注册外层 WARP 成功：172.16.0.2" }
  ],
  lastError: null,
  sniPresets: SNI_PRESETS,
  vgCountries: VG_COUNTRY_KEYS.map((c) => [c, VPNGATE_COUNTRY_META[c] || c])
};

function buildHtml(mode) {
  const dataUri = (f) => "data:image/jpeg;base64," + fs.readFileSync(path.join(root, "src/client", f)).toString("base64");
  const css = fs.readFileSync(path.join(root, "src/client/app.css"), "utf8")
    .replace("__WALL_LIGHT__", () => dataUri("wall-light.jpg"))
    .replace("__WALL_DARK__", () => dataUri("wall-dark.jpg"));
  const js = fs.readFileSync(path.join(root, "src/client/qr.js"), "utf8") + "\n" + fs.readFileSync(path.join(root, "src/client/app.js"), "utf8");
  let html = renderShell({ mode, boot: mode === "app" ? boot : null });
  html = html.replace("/*__APP_CSS__*/", () => css).replace("/*__APP_JS__*/", () => js);
  return html;
}

const sampleDiag = [
  { name: "KV 绑定", status: "ok", detail: "KV 命名空间可访问" },
  { name: "外层 WARP 设备", status: "ok", detail: "172.16.0.2 · 注册于 2026-12-21 10:22" },
  { name: "内层 WARP（MoM）", status: "ok", detail: "172.16.0.3 · 已就绪" },
  { name: "订阅配置缓存", status: "ok", detail: "186 KB · 有效" },
  { name: "最近重建", status: "ok", detail: "成功于 2026-12-23 09:10 · 399 组合节点" },
  { name: "面板域名 ECH", status: "info", detail: "未查询到 HTTPS 记录：*.workers.dev 或未开 ECH 的自定义域属正常；ECH 不影响 MASQUE 隧道" }
];

const server = http.createServer((req, res) => {
  const url = new URL(req.url, origin);
  const send = (obj, code = 200) => {
    res.writeHead(code, { "content-type": "application/json; charset=utf-8" });
    res.end(JSON.stringify(obj));
  };
  if (url.pathname === "/gate" && req.method === "POST") return send({ ok: true });
  if (url.pathname === "/logout" && req.method === "POST") return send({ ok: true });
  if (url.pathname === "/" || url.pathname === "/login" || url.pathname === "/setup" || url.pathname === "/gate") {
    const mode = url.pathname === "/setup" ? "setup" : url.pathname === "/login" ? "login" : url.pathname === "/gate" ? "gate" : "app";
    res.writeHead(200, { "content-type": "text/html; charset=utf-8" });
    res.end(buildHtml(mode));
    return;
  }
  if (url.pathname === "/api/overview") return send(boot);
  if (url.pathname === "/api/diagnose") return send({ ok: true, items: sampleDiag });
  if (url.pathname === "/api/usage") {
    return send({
      ok: true,
      items: [
        { label: "Workers 请求（近 24h，免费版 100,000/天）", value: 1842, limit: 100000 },
        { label: "Workers 错误（近 24h）", value: 0, limit: 1842 },
        { label: "KV 读取（近 24h · UTC 日粒度，免费版 100,000/天）", value: 612, limit: 100000 },
        { label: "KV 写入（近 24h · UTC 日粒度，免费版 1,000/天）", value: 84, limit: 1000 }
      ]
    });
  }
  if (url.pathname === "/api/logs") return send({ ok: true, logs: boot.logs });
  if (url.pathname.startsWith("/api/")) return send({ ok: true });
  res.writeHead(200, { "content-type": "text/plain" });
  res.end("preview");
});
server.listen(port, "127.0.0.1", () => console.log(`preview: ${origin}`));