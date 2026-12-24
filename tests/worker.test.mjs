import test from "node:test";
import assert from "node:assert/strict";
import worker from "../_worker.js";
import { FakeKV, makeCtx, jsonResponse } from "./helpers.mjs";

const BASE = "https://panel.example.workers.dev";

function makeOvpnCsv() {
  const ovpn = (host, port) =>
    Buffer.from(`client\nproto udp\nremote ${host} ${port}\n<ca>\n-----BEGIN CERTIFICATE-----\nABC\n-----END CERTIFICATE-----\n</ca>\n`).toString("base64");
  return [
    "#HostName,IP,CountryLong,CountryShort,OpenVPN_ConfigData_Base64",
    `vpn1.opengw.net,1.2.3.4,Japan,JP,${ovpn("1.2.3.4", 1194)}`,
    `home.example.com,5.6.7.8,Japan,JP,${ovpn("5.6.7.8", 1195)}`,
    `us.example.com,8.8.4.4,United States,US,${ovpn("8.8.4.4", 1194)}`
  ].join("\n");
}

function installFetchMock() {
  const orig = globalThis.fetch;
  const csv = makeOvpnCsv();
  const publicKeyPem = "-----BEGIN PUBLIC KEY-----\nMFkwEwYHKoZIzj0CAQYIKoZIzj0DAQcDQgAEtest\n-----END PUBLIC KEY-----";
  const counts = { operaRegister: 0, vpngate: 0, warpReg: 0 };
  let failWarpReg = false;
  globalThis.fetch = async (input, init = {}) => {
    const url = typeof input === "string" ? input : input.url;
    const method = (init.method || "GET").toUpperCase();
    if (url.startsWith("https://api.cloudflareclient.com/v0a4471/reg") && method === "POST" && !/\/reg\//.test(url.slice(40))) {
      if (failWarpReg) return jsonResponse({ success: false, errors: [{ message: "boom" }] }, 500);
      counts.warpReg++;
      return jsonResponse({ id: "device-1", token: "tok-1", config: { interface: { addresses: { v4: "172.16.0.2", v6: "2606:4700:110:8a36::2" } } } });
    }
    if (url.startsWith("https://api.cloudflareclient.com/v0a4471/reg/device-1") && method === "PATCH") {
      return jsonResponse({ config: { peers: [{ public_key: publicKeyPem }], interface: { addresses: { v4: "172.16.0.2", v6: "2606:4700:110:8a36::2" } } } });
    }
    if (url.endsWith("/register_subscriber")) { counts.operaRegister++; return jsonResponse({ status: { code: 0 } }); }
    if (url.endsWith("/register_device")) return jsonResponse({ status: { code: 0 }, data: { device_id: "op-dev-1" } });
    if (url.endsWith("/device_generate_password")) return jsonResponse({ status: { code: 0 }, data: { device_password: "opera-pw" } });
    if (url.endsWith("/discover")) {
      const geo = (/requested_geo=(\w+)/.exec(String(init.body || "")) || [])[1] || "EU";
      const ip = geo === "AS" ? "1.1.1.1" : geo === "AM" ? "3.3.3.3" : "2.2.2.2";
      return jsonResponse({ status: { code: 0 }, data: { ips: [{ ip, port: [443] }] } });
    }
    if (url.startsWith("https://www.vpngate.net/api/iphone/")) { counts.vpngate++; return new Response(csv, { status: 200 }); }
    if (url.startsWith("https://cloudflare-dns.com/dns-query")) {
      return new Response(JSON.stringify({ Status: 0, Answer: [{ data: "1 . alpn=h3 ech=AEn+test" }] }), { status: 200 });
    }
    if (url.includes("api.telegram.org")) return jsonResponse({ ok: true });
    throw new Error("unexpected fetch: " + url);
  };
  return { restore: () => { globalThis.fetch = orig; }, counts, setFailWarpReg: (v) => { failWarpReg = !!v; } };
}

async function callAbs(env, fullUrl, { method = "GET", body, cookie, headers = {} } = {}) {
  const h = new Headers(headers);
  if (cookie) h.set("cookie", cookie);
  if (body !== undefined) h.set("content-type", "application/json");
  const req = new Request(fullUrl, { method, headers: h, body: body !== undefined ? JSON.stringify(body) : undefined });
  return worker.fetch(req, env, makeCtx());
}
async function call(env, path, opts = {}) {
  return callAbs(env, BASE + path, opts);
}
async function bootstrap(env) {
  let r = await call(env, "/api/setup", { method: "POST", body: { password: "Str0ng-Pass!" } });
  assert.equal(r.status, 200);
  const cookie = r.headers.get("set-cookie").split(";")[0];
  await call(env, "/api/actions/register-warp", { method: "POST", body: {}, cookie });
  await call(env, "/api/actions/register-inner", { method: "POST", body: {}, cookie });
  r = await call(env, "/api/actions/refresh", { method: "POST", body: {}, cookie });
  assert.equal(r.status, 200);
  const overview = await (await call(env, "/api/overview", { cookie })).json();
  return { cookie, overview };
}

test("worker 端到端流程", async (t) => {
  const mock = installFetchMock();
  const restore = mock.restore;
  const env = { KV: new FakeKV() };
  let cookie = "";
  let overview;

  t.after(() => restore());

  await t.test("未初始化：首页展示 setup 页", async () => {
    const r = await call(env, "/");
    assert.equal(r.status, 200);
    const html = await r.text();
    assert.ok(html.includes("初始化管理面板"));
    assert.ok(r.headers.get("content-security-policy").includes("default-src 'none'"));
    assert.equal(r.headers.get("x-frame-options"), "DENY");
  });

  await t.test("弱密码被拒绝，强密码完成初始化", async () => {
    let r = await call(env, "/api/setup", { method: "POST", body: { password: "password123" } });
    assert.equal(r.status, 400);
    r = await call(env, "/api/setup", { method: "POST", body: { password: "Str0ng-Pass!" } });
    assert.equal(r.status, 200);
    cookie = r.headers.get("set-cookie").split(";")[0];
    assert.ok(cookie.startsWith("__Host-om_session=0."));
    // 重复初始化被拒绝
    r = await call(env, "/api/setup", { method: "POST", body: { password: "Another-Pass-9" } });
    assert.equal(r.status, 409);
  });

  await t.test("登录态：首页返回 SPA 外壳与 boot 数据", async () => {
    let r = await call(env, "/");
    assert.ok((await r.text()).includes("登录管理面板"));
    r = await call(env, "/", { cookie });
    assert.equal(r.status, 200);
    const html = await r.text();
    assert.ok(html.includes("window.__BOOT__="));
    assert.ok(html.includes('id="side"'));
  });

  await t.test("未登录访问 API 返回 401", async () => {
    const r = await call(env, "/api/overview");
    assert.equal(r.status, 401);
  });

  await t.test("注册外层 WARP 并重建订阅", async () => {
    let r = await call(env, "/api/actions/register-warp", { method: "POST", body: {}, cookie });
    assert.equal(r.status, 200);
    const j = await r.json();
    assert.equal(j.ok, true);
    assert.equal(j.warp.ipv4, "172.16.0.2");
    // 注册内层 WARP（不应覆盖外层设备）
    r = await call(env, "/api/actions/register-inner", { method: "POST", body: {}, cookie });
    assert.equal(r.status, 200);
    assert.equal((await r.json()).ok, true);
    r = await call(env, "/api/actions/refresh", { method: "POST", body: {}, cookie });
    assert.equal(r.status, 200);
    const jr = await r.json();
    assert.equal(jr.ok, true);
    assert.equal(jr.state.stats.entries, 57);
    assert.equal(jr.state.stats.combos, 171);
    assert.equal(jr.state.stats.vgEnabled, true);
    r = await call(env, "/api/overview", { cookie });
    overview = await r.json();
    assert.equal(overview.warp.ipv4, "172.16.0.2");
    assert.equal(overview.warpInner.ipv4, "172.16.0.2");
    assert.deepEqual(overview.state.warnings, []);
    assert.ok(overview.links.clash.includes("/sub?token=0."));
    assert.equal(overview.lastError, null);
    // 密钥不回传前端：settings 脱敏，仅通过 secretsSet 告知已配置
    assert.equal(overview.settings.vgToken, "");
    assert.equal(overview.secretsSet.vgToken, true);
    assert.ok(JSON.parse(env.KV.map.get("settings")).vgToken.length >= 24);
    assert.equal(mock.counts.operaRegister, 1);
    assert.equal(overview.state.siteOrigin, BASE);
    assert.equal(overview.state.landingsFetchedAt, JSON.parse(env.KV.map.get("opera:landings")).fetchedAt);
  });

  await t.test("订阅：默认 token 可取 YAML，ETag 304，错误 token 404", async () => {
    const path = overview.links.clash.replace(BASE, "");
    let r = await call(env, path);
    assert.equal(r.status, 200);
    const yaml = await r.text();
    assert.ok(yaml.includes("type: masque"));
    assert.ok(yaml.includes("🌏 亚洲1@198.1-443"));
    assert.ok(yaml.includes("proxy-providers:"));
    assert.equal(r.headers.get("profile-title").startsWith("base64:"), true);
    assert.equal(r.headers.get("profile-update-interval"), "4");
    const etag = r.headers.get("etag");
    assert.ok(etag);
    r = await call(env, path, { headers: { "if-none-match": etag } });
    assert.equal(r.status, 304);
    r = await call(env, "/sub?token=0.bad");
    assert.equal(r.status, 404);
    r = await call(env, "/sub");
    assert.equal(r.status, 404);
  });

  await t.test("订阅多格式：shadowrocket / usque", async () => {
    let r = await call(env, "/sub?token=" + encodeURIComponent(overview.defaultToken) + "&target=shadowrocket");
    assert.equal(r.status, 200);
    const txt = await r.text();
    assert.equal(txt.trim().split("\n").length, 56);
    assert.ok(txt.startsWith("masque://162.159.198.1:443?"));
    r = await call(env, "/sub?token=" + encodeURIComponent(overview.defaultToken) + "&target=usque");
    assert.equal(r.status, 200);
    const cfg = await r.json();
    assert.equal(cfg.sni, "www.microsoft.com");
    assert.ok(cfg.private_key && cfg.endpoint_pub_key && cfg.ipv4 && cfg.ipv6);
  });

  await t.test("CSRF：跨站 POST 被拒绝，同源 POST 生效", async () => {
    let r = await call(env, "/api/settings/sni", { method: "POST", body: { sniPreset: "www.apple.com" }, cookie, headers: { "sec-fetch-site": "cross-site" } });
    assert.equal(r.status, 403);
    r = await call(env, "/api/settings/sni", { method: "POST", body: { sniPreset: "www.apple.com" }, cookie, headers: { "sec-fetch-site": "same-origin" } });
    assert.equal(r.status, 200);
    const j = await r.json();
    assert.equal(j.ok, true);
    assert.equal(j.warning, "");
    const yaml = await (await call(env, "/sub?token=" + encodeURIComponent(overview.defaultToken))).text();
    assert.ok(yaml.includes('sni: "www.apple.com"'));
    // 修改 SNI 只需轻量重建：复用 Opera 落地缓存，不重新注册 Opera 账号
    assert.equal(mock.counts.operaRegister, 1);
    // 自定义 SNI 非法被拒
    r = await call(env, "/api/settings/sni", { method: "POST", body: { sniPreset: "custom", sniCustom: "not a domain" }, cookie });
    assert.equal(r.status, 400);
  });

  await t.test("路由设置：MRS 档 + 自定义规则 + 精简 ipv6", async () => {
    let r = await call(env, "/api/settings/routing", {
      method: "POST",
      cookie,
      body: {
        rulesetMode: "mrs",
        adblock: true,
        ruleSource: "jsdelivr",
        rulePrefix: "",
        customRules: "DOMAIN-SUFFIX,mycorp.example,🎯 全球直连\nMATCH,DIRECT",
        prettyNames: true,
        groupIcons: true,
        updateInterval: 6,
        profileName: "My Sub"
      }
    });
    assert.equal(r.status, 200);
    const j = await r.json();
    assert.equal(j.ok, true);
    assert.ok(j.warning.includes("自定义规则"), "应提示丢弃了非法自定义规则");
    assert.equal(j.settings.rulesetMode, "mrs");
    assert.equal(j.settings.updateInterval, 6);
    const yaml = await (await call(env, "/sub?token=" + encodeURIComponent(overview.defaultToken))).text();
    assert.ok(yaml.includes("format: mrs"));
    assert.ok(yaml.includes("geo/geosite/cn.mrs"));
    assert.ok(yaml.includes("cdn.jsdelivr.net/gh/MetaCubeX/meta-rules-dat@meta/geo/geosite/cn.mrs"));
    assert.ok(yaml.includes("DOMAIN-SUFFIX,mycorp.example,🎯 全球直连"));
    assert.ok(!yaml.includes("MATCH,DIRECT"));
    assert.ok(yaml.includes("DOMAIN-SUFFIX,mycorp.example"));
    r = await call(env, "/api/settings/transport", { method: "POST", cookie, body: { ipv6: false, udp: true, mtu: 1300 } });
    assert.equal(r.status, 200);
    const yaml2 = await (await call(env, "/sub?token=" + encodeURIComponent(overview.defaultToken))).text();
    assert.ok(yaml2.includes("ipv6: false"));
    assert.ok(yaml2.includes("mtu: 1300"));
    // 规则源自定义但前缀非法
    r = await call(env, "/api/settings/routing", { method: "POST", cookie, body: { rulesetMode: "full", adblock: true, ruleSource: "custom", rulePrefix: "ftp://x", customRules: "", prettyNames: true, groupIcons: true, updateInterval: 4, profileName: "x" } });
    assert.equal(r.status, 400);
  });

  await t.test("VPNGate 节点源：无 token 404，内部 token 可取且有缓存头", async () => {
    const st = JSON.parse(env.KV.map.get("settings"));
    let r = await call(env, "/api/vpngate");
    assert.equal(r.status, 404);
    r = await call(env, "/api/vpngate?token=" + st.vgToken + "&countries=JP,US&residential=1&limit=1");
    assert.equal(r.status, 200);
    const yaml = await r.text();
    assert.ok(yaml.includes("type: openvpn"));
    assert.ok(yaml.includes("VG-JP-5.6.7.8"));
    assert.equal(r.headers.get("cache-control"), "public, max-age=300");
  });

  await t.test("附加 Token：创建 / 使用 / 吊销", async () => {
    let r = await call(env, "/api/tokens", { method: "POST", cookie, body: { name: "laptop", days: 30 } });
    assert.equal(r.status, 200);
    const j = await r.json();
    assert.ok(j.link.includes("?token=t"));
    const p = j.link.replace(BASE, "");
    r = await call(env, p);
    assert.equal(r.status, 200);
    r = await call(env, "/api/tokens/revoke", { method: "POST", cookie, body: { id: j.record.id } });
    assert.equal(r.status, 200);
    r = await call(env, p);
    assert.equal(r.status, 404);
  });

  await t.test("订阅路径修改后旧链接失效", async () => {
    let r = await call(env, "/api/settings/sub-path", { method: "POST", cookie, body: { subPath: "api" } });
    assert.equal(r.status, 400);
    r = await call(env, "/api/settings/sub-path", { method: "POST", cookie, body: { subPath: "feed-9" } });
    assert.equal(r.status, 200);
    const old = await call(env, "/sub?token=" + encodeURIComponent(overview.defaultToken));
    assert.equal(old.status, 404);
    const fresh = await call(env, "/feed-9?token=" + encodeURIComponent(overview.defaultToken));
    assert.equal(fresh.status, 200);
  });

  await t.test("诊断：全部通过且包含 ECH 检测", async () => {
    const r = await call(env, "/api/diagnose", { cookie });
    assert.equal(r.status, 200);
    const j = await r.json();
    const ech = j.items.find((x) => x.name === "面板域名 ECH");
    assert.ok(ech && ech.status === "ok");
    const fails = j.items.filter((x) => x.status === "fail");
    assert.deepEqual(fails, []);
  });

  await t.test("备份：默认脱敏，含密钥时带 warp 私钥", async () => {
    let r = await call(env, "/api/backup", { cookie });
    let j = await r.json();
    assert.equal(j.backup.warp, undefined);
    assert.equal(j.backup.settings.vgToken, "");
    r = await call(env, "/api/backup?secrets=1", { cookie });
    j = await r.json();
    assert.equal(j.backup.warp.deviceId, "device-1");
    assert.equal(j.backup.settings.vgToken.length >= 24, true);
  });

  await t.test("修改密码后所有 token 与会话失效；旧密码登录失败", async () => {
    let r = await call(env, "/api/password", { method: "POST", cookie, body: { current: "wrong", next: "New-Pass-456!" } });
    assert.equal(r.status, 401);
    r = await call(env, "/api/password", { method: "POST", cookie, body: { current: "Str0ng-Pass!", next: "New-Pass-456!" } });
    assert.equal(r.status, 200);
    r = await call(env, "/api/overview", { cookie });
    assert.equal(r.status, 401);
    r = await call(env, "/feed-9?token=" + encodeURIComponent(overview.defaultToken));
    assert.equal(r.status, 404);
    r = await call(env, "/login", { method: "POST", body: { password: "Str0ng-Pass!" } });
    assert.equal(r.status, 401);
    r = await call(env, "/login", { method: "POST", body: { password: "New-Pass-456!" } });
    assert.equal(r.status, 200);
    cookie = r.headers.get("set-cookie").split(";")[0];
    r = await call(env, "/api/overview", { cookie });
    assert.equal(r.status, 200);
  });

  await t.test("重置全部数据后回到初始化页", async () => {
    const r = await call(env, "/api/reset", { method: "POST", cookie, body: { scope: "all" } });
    assert.equal(r.status, 200);
    assert.equal(env.KV.map.has("auth:cred"), false);
    const home = await call(env, "/");
    assert.ok((await home.text()).includes("初始化管理面板"));
  });
});

test("访问密码 ACCESS_PASSWORD 全站门禁", async () => {
  const env = { KV: new FakeKV(), ACCESS_PASSWORD: "Gate-Pass-123" };

  let r = await call(env, "/");
  assert.equal(r.status, 200);
  assert.ok((await r.text()).includes("访问验证"));

  r = await call(env, "/api/overview");
  assert.equal(r.status, 401);
  r = await call(env, "/sub?token=whatever");
  assert.equal(r.status, 404);
  r = await call(env, "/login");
  let html = await r.text();
  assert.ok(html.includes("访问验证") && !html.includes("登录管理面板"));

  r = await call(env, "/gate", { method: "POST", body: { password: "wrong" } });
  assert.equal(r.status, 401);
  r = await call(env, "/gate", { method: "POST", body: { password: "Gate-Pass-123" } });
  assert.equal(r.status, 200);
  const gateCookie = r.headers.get("set-cookie").split(";")[0];
  assert.ok(gateCookie.startsWith("__Host-om_gate="));

  // 通过门禁后回到正常初始化流程
  r = await call(env, "/", { cookie: gateCookie });
  assert.ok((await r.text()).includes("初始化管理面板"));
  r = await call(env, "/api/setup", { method: "POST", cookie: gateCookie, body: { password: "Str0ng-Pass!" } });
  assert.equal(r.status, 200);
  r = await call(env, "/login", { method: "POST", cookie: gateCookie, body: { password: "Str0ng-Pass!" } });
  assert.equal(r.status, 200);
  const cookie = gateCookie + "; " + r.headers.get("set-cookie").split(";")[0];

  r = await call(env, "/api/overview", { cookie });
  assert.equal(r.status, 200);
  const ov = await r.json();
  assert.ok(ov.links.clash.includes("pw=Gate-Pass-123"));
  const token = ov.defaultToken;

  // 仅带 token：未过门禁 → 404；带 pw / 请求头 / Cookie → 放行
  r = await call(env, "/sub?token=" + encodeURIComponent(token));
  assert.equal(r.status, 404);
  r = await call(env, "/sub?token=" + encodeURIComponent(token) + "&pw=Gate-Pass-123");
  assert.equal(r.status, 503);
  r = await call(env, "/sub?token=" + encodeURIComponent(token), { headers: { "x-access-password": "Gate-Pass-123" } });
  assert.equal(r.status, 503);
  r = await call(env, "/sub?token=" + encodeURIComponent(token), { cookie: gateCookie });
  assert.equal(r.status, 503);

  // 未通过门禁时 /gate 也可作为入口 GET 到门禁页
  r = await call(env, "/gate");
  assert.equal(r.status, 200);
  assert.ok((await r.text()).includes("访问验证"));
});

test("SETUP_TOKEN 初始化保护与 CSRF 校验", async () => {
  const mock = installFetchMock();
  try {
    const env = { KV: new FakeKV(), SETUP_TOKEN: "setup-secret-9" };
    let r = await call(env, "/api/setup", { method: "POST", body: { password: "Str0ng-Pass!" } });
    assert.equal(r.status, 401);
    r = await call(env, "/api/setup", { method: "POST", body: { password: "Str0ng-Pass!", setupToken: "wrong" } });
    assert.equal(r.status, 401);
    r = await call(env, "/api/setup", { method: "POST", body: { password: "Str0ng-Pass!", setupToken: "setup-secret-9" }, headers: { "sec-fetch-site": "cross-site" } });
    assert.equal(r.status, 403);
    assert.equal(env.KV.map.has("auth:cred"), false);
    r = await call(env, "/api/setup", { method: "POST", body: { password: "Str0ng-Pass!", setupToken: "setup-secret-9" }, headers: { "sec-fetch-site": "same-origin" } });
    assert.equal(r.status, 200);
    assert.ok(r.headers.get("set-cookie").startsWith("__Host-om_session="));
  } finally {
    mock.restore();
  }
});

test("密钥脱敏：接口不回传明文、留空不覆盖、清除需显式勾选、脱敏备份不清空密钥", async () => {
  const mock = installFetchMock();
  try {
    const env = { KV: new FakeKV() };
    const { cookie } = await bootstrap(env);
    let r = await call(env, "/api/settings/notify", { method: "POST", cookie, body: { tgToken: "123:abc", tgChat: "111", webhookUrl: "", clearTgToken: false, clearWebhook: false } });
    assert.equal(r.status, 200);
    let ov = await (await call(env, "/api/overview", { cookie })).json();
    assert.equal(ov.settings.tgToken, "");
    assert.equal(ov.secretsSet.tgToken, true);
    assert.equal(ov.settings.tgChat, "111");
    // 再保存时留空 + 未勾选清除：保持原 Token
    r = await call(env, "/api/settings/notify", { method: "POST", cookie, body: { tgToken: "", tgChat: "222", webhookUrl: "", clearTgToken: false, clearWebhook: false } });
    assert.equal(r.status, 200);
    assert.equal(JSON.parse(env.KV.map.get("settings")).tgToken, "123:abc");
    // 导出的脱敏备份不含密钥；修改后恢复脱敏备份：tgChat 被恢复，但现有密钥不会被清空
    const backup = (await (await call(env, "/api/backup", { cookie })).json()).backup;
    assert.equal(backup.settings.tgToken, "");
    await call(env, "/api/settings/notify", { method: "POST", cookie, body: { tgToken: "", tgChat: "333", webhookUrl: "", clearTgToken: false, clearWebhook: false } });
    r = await call(env, "/api/restore", { method: "POST", cookie, body: { backup } });
    assert.equal(r.status, 200);
    const st = JSON.parse(env.KV.map.get("settings"));
    assert.equal(st.tgChat, "222");
    assert.equal(st.tgToken, "123:abc");
    // 恢复时非法 token 记录被丢弃
    const badBackup = { ...backup, tokens: [{ id: "bad", name: "x" }, { id: "ab12cd34ef56", name: "ok" }] };
    await call(env, "/api/restore", { method: "POST", cookie, body: { backup: badBackup } });
    assert.deepEqual(JSON.parse(env.KV.map.get("auth:tokens")).map((t) => t.id), ["ab12cd34ef56"]);
    // 显式勾选清除才会清空
    r = await call(env, "/api/settings/notify", { method: "POST", cookie, body: { tgToken: "", tgChat: "333", webhookUrl: "", clearTgToken: true, clearWebhook: false } });
    assert.equal(r.status, 200);
    assert.equal(JSON.parse(env.KV.map.get("settings")).tgToken, "");
  } finally {
    mock.restore();
  }
});

test("重注册 WARP 失败时保留旧设备", async () => {
  const mock = installFetchMock();
  try {
    const env = { KV: new FakeKV() };
    const { cookie } = await bootstrap(env);
    assert.equal(JSON.parse(env.KV.map.get("warp:device")).deviceId, "device-1");
    mock.setFailWarpReg(true);
    let r = await call(env, "/api/actions/reset-warp", { method: "POST", cookie, body: {} });
    assert.equal(r.status, 500);
    assert.equal(JSON.parse(env.KV.map.get("warp:device")).deviceId, "device-1");
    assert.equal(env.KV.map.has("warp:cooldown"), false);
    mock.setFailWarpReg(false);
    r = await call(env, "/api/actions/reset-warp", { method: "POST", cookie, body: {} });
    assert.equal(r.status, 200);
    assert.equal((await r.json()).ok, true);
  } finally {
    mock.restore();
  }
});

test("关闭主令牌永不过期：过期时间持久化、链接稳定、旧永久链接失效", async () => {
  const mock = installFetchMock();
  try {
    const env = { KV: new FakeKV() };
    const { cookie, overview } = await bootstrap(env);
    const oldToken = overview.defaultToken;
    assert.ok(oldToken.startsWith("0."));
    let r = await call(env, "/api/settings/security", { method: "POST", cookie, body: { tokenNeverExpire: false } });
    assert.equal(r.status, 200);
    const ov1 = await (await call(env, "/api/overview", { cookie })).json();
    const ov2 = await (await call(env, "/api/overview", { cookie })).json();
    assert.ok(!ov1.defaultToken.startsWith("0."));
    assert.equal(ov1.defaultToken, ov2.defaultToken);
    assert.ok(env.KV.map.has("auth:defaultExp"));
    // 旧永久链接（0.<sig>）在关闭永不过期后失效
    r = await call(env, "/sub?token=" + encodeURIComponent(oldToken));
    assert.equal(r.status, 404);
    r = await call(env, "/sub?token=" + encodeURIComponent(ov1.defaultToken));
    assert.equal(r.status, 200);
    // 重新开启：恢复 0. 令牌并清理持久化过期时间
    r = await call(env, "/api/settings/security", { method: "POST", cookie, body: { tokenNeverExpire: true } });
    assert.equal(r.status, 200);
    assert.equal(env.KV.map.has("auth:defaultExp"), false);
    const ov3 = await (await call(env, "/api/overview", { cookie })).json();
    assert.ok(ov3.defaultToken.startsWith("0."));
    r = await call(env, "/sub?token=" + encodeURIComponent(ov3.defaultToken));
    assert.equal(r.status, 200);
  } finally {
    mock.restore();
  }
});

test("退出登录必须 POST + 同源；已下线的冗余 GET 接口返回 404", async () => {
  const mock = installFetchMock();
  try {
    const env = { KV: new FakeKV() };
    const { cookie } = await bootstrap(env);
    let r = await call(env, "/logout");
    assert.equal(r.status, 405);
    r = await call(env, "/logout", { method: "POST", cookie, headers: { "sec-fetch-site": "cross-site" } });
    assert.equal(r.status, 403);
    r = await call(env, "/logout", { method: "POST", cookie, headers: { "sec-fetch-site": "same-origin" }, body: {} });
    assert.equal(r.status, 200);
    assert.ok(r.headers.get("set-cookie").startsWith("__Host-om_session=;"));
    for (const p of ["/api/state", "/api/logs", "/api/tokens"]) {
      r = await call(env, p, { cookie });
      assert.equal(r.status, 404, p);
    }
  } finally {
    mock.restore();
  }
});

test("域名变更自动重建一次（复用落地缓存）；设置无变化跳过重建；订阅信息与 Token 轮换", async () => {
  const mock = installFetchMock();
  try {
    const env = { KV: new FakeKV() };
    const { cookie, overview } = await bootstrap(env);
    assert.equal(mock.counts.operaRegister, 1);
    assert.equal(overview.state.siteOrigin, BASE);

    // 换域名拉取订阅：复用缓存落地重建，更新 VPNGate 节点源绝对地址
    const newOrigin = "https://new.example.workers.dev";
    let r = await callAbs(env, newOrigin + "/sub?token=" + encodeURIComponent(overview.defaultToken));
    assert.equal(r.status, 200);
    const yaml = await r.text();
    assert.ok(yaml.includes(newOrigin + "/api/vpngate"));
    assert.equal(mock.counts.operaRegister, 1);
    assert.equal(JSON.parse(env.KV.map.get("state:meta")).siteOrigin, newOrigin);
    assert.equal(JSON.parse(env.KV.map.get("settings")).siteOrigin, newOrigin);
    // 同一路径再拉取不再触发重建（读取 state 即可判断）
    r = await callAbs(env, newOrigin + "/sub?token=" + encodeURIComponent(overview.defaultToken));
    assert.equal(r.status, 200);

    // 相同设置再次提交 → unchanged，不重建、不新增 Opera 调用
    const routing = { rulesetMode: "full", adblock: true, ruleSource: "github", rulePrefix: "", customRules: "", prettyNames: true, groupIcons: true, updateInterval: 4, profileName: "Opera × MASQUE" };
    r = await callAbs(env, newOrigin + "/api/settings/routing", { method: "POST", cookie, body: routing });
    assert.equal(r.status, 200);
    assert.equal((await r.json()).unchanged, true);
    assert.equal(mock.counts.operaRegister, 1);

    // 订阅信息（subscription-userinfo）随设置生效，包含在 304 响应头里
    r = await callAbs(env, newOrigin + "/api/settings/sub-info", { method: "POST", cookie, body: { quotaGB: 100, expireDate: "2027-01-01" } });
    assert.equal(r.status, 200);
    r = await call(env, "/sub?token=" + encodeURIComponent(overview.defaultToken));
    assert.equal(r.status, 200);
    const info = r.headers.get("subscription-userinfo");
    assert.ok(info && info.includes("total=107374182400") && info.includes("expire="));
    const etag = r.headers.get("etag");
    r = await call(env, "/sub?token=" + encodeURIComponent(overview.defaultToken), { headers: { "if-none-match": etag } });
    assert.equal(r.status, 304);
    assert.equal(r.headers.get("subscription-userinfo"), info);

    // profileName 控制字符被清理，订阅响应头不出现换行导致 500
    r = await call(env, "/api/settings/routing", { method: "POST", cookie, body: { ...routing, profileName: "Bad\r\nName" } });
    assert.equal(r.status, 200);
    assert.equal((await r.json()).settings.profileName, "Bad Name");
    r = await call(env, "/sub?token=" + encodeURIComponent(overview.defaultToken));
    assert.equal(r.status, 200);

    // 轮换 VPNGate 内部 Token：旧 Token 失效、新 Token 可用
    const oldVg = JSON.parse(env.KV.map.get("settings")).vgToken;
    r = await call(env, "/api/actions/rotate-vg-token", { method: "POST", cookie, body: {} });
    assert.equal(r.status, 200);
    const newVg = JSON.parse(env.KV.map.get("settings")).vgToken;
    assert.notEqual(newVg, oldVg);
    assert.equal(newVg.length, 32);
    r = await call(env, "/api/vpngate?token=" + oldVg);
    assert.equal(r.status, 404);
    r = await call(env, "/api/vpngate?token=" + newVg);
    assert.equal(r.status, 200);
  } finally {
    mock.restore();
  }
});

test("最终审查回归：空备份校验、无效 WARP 备份提示、重置设置重建、VPNGate 全不选返回空节点", async () => {
  const mock = installFetchMock();
  try {
    const env = { KV: new FakeKV() };
    const { cookie, overview } = await bootstrap(env);
    // 缺少 settings 的 JSON 不是有效备份
    let r = await call(env, "/api/restore", { method: "POST", cookie, body: { backup: { foo: 1 } } });
    assert.equal(r.status, 400);
    // 备份中的 WARP 字段损坏：不覆盖现有设备，并在 warning 中提示
    const backup = (await (await call(env, "/api/backup?secrets=1", { cookie })).json()).backup;
    r = await call(env, "/api/restore", { method: "POST", cookie, body: { backup: { ...backup, warp: { privateKey: "bad" } } } });
    assert.equal(r.status, 200);
    const rj = await r.json();
    assert.ok(rj.warning.includes("外层 WARP 设备格式无效"));
    assert.equal(JSON.parse(env.KV.map.get("warp:device")).deviceId, "device-1");

    // VPNGate：全部国家取消勾选 → 订阅 provider 显式 countries= 且节点源为空
    const vgBody = { vgEnabled: true, vgUseWarp: true, vgResidential: true, vgLimit: 5, vgJP: false, vgKR: false, vgUS: false, vgTW: false, vgHK: false, vgSG: false, vgDE: false, vgGB: false };
    r = await call(env, "/api/settings/vpngate", { method: "POST", cookie, body: vgBody });
    assert.equal(r.status, 200);
    const vgj = await r.json();
    assert.ok(vgj.warning.includes("未选择任何 VPNGate"));
    r = await call(env, "/sub?token=" + encodeURIComponent(overview.defaultToken));
    assert.equal(r.status, 200);
    const yaml = await r.text();
    assert.ok(yaml.includes("api/vpngate?countries=&residential=1"));
    const vgToken = JSON.parse(env.KV.map.get("settings")).vgToken;
    r = await call(env, "/api/vpngate?token=" + vgToken + "&countries=&residential=1&limit=5");
    assert.equal(r.status, 200);
    const vgYaml = await r.text();
    assert.ok(vgYaml.includes("# (no nodes matched filters)"));

    // 重置设置：恢复默认设置并立即按默认值重建订阅
    r = await call(env, "/api/reset", { method: "POST", cookie, body: { scope: "settings" } });
    assert.equal(r.status, 200);
    const rj2 = await r.json();
    assert.equal(rj2.ok, true);
    const resetSettings = JSON.parse(env.KV.map.get("settings"));
    assert.equal(resetSettings.vgJP, true);
    assert.equal(resetSettings.subPath, "sub");
    r = await call(env, "/sub?token=" + encodeURIComponent(overview.defaultToken));
    assert.equal(r.status, 200);
    const resetYaml = await r.text();
    assert.ok(resetYaml.includes("countries=JP%2CKR%2CUS%2CTW%2CHK%2CSG%2CDE%2CGB"));
  } finally {
    mock.restore();
  }
});