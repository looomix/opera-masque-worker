import test from "node:test";
import assert from "node:assert/strict";
import { normalizeSni, resolveSni, SNI_PRESETS, DEFAULT_SNI } from "../src/sni.js";
import {
  buildConfig, buildRules, mirrorUrl, sanitizeCustomRules, buildShadowrocketLinks, buildUsqueConfig, entryName, G
} from "../src/config.js";
import { parseVpngateCsv, buildVpngateClashYaml, parseVpngateQuery, isLikelyDatacenter } from "../src/vpngate.js";
import { normalizeSettings, resolveTransport, DEFAULT_SETTINGS } from "../src/store.js";
import { validatePassword, normalizePath } from "../src/auth.js";
import { SAMPLE_WARP, SAMPLE_OPERA, SAMPLE_SETTINGS, SAMPLE_TRANSPORT } from "./helpers.mjs";

test("SNI 归一化与解析", () => {
  assert.equal(normalizeSni("https://Example.COM/path?x=1"), "example.com");
  assert.equal(normalizeSni("bad domain"), null);
  assert.equal(normalizeSni("a..b.com"), null);
  assert.equal(normalizeSni(""), null);
  assert.equal(resolveSni({ sniPreset: "custom", sniCustom: "my.example.com" }), "my.example.com");
  assert.equal(resolveSni({ sniPreset: "custom", sniCustom: "###" }), DEFAULT_SNI);
  assert.equal(resolveSni({ sniPreset: "www.apple.com" }), "www.apple.com");
  assert.equal(resolveSni({ sniPreset: "evil.example.net" }), DEFAULT_SNI);
  assert.ok(SNI_PRESETS.length >= 25);
  assert.ok(SNI_PRESETS.some((p) => p.value === "custom"));
});

test("entryName 与原项目命名一致", () => {
  assert.equal(entryName("162.159.198.1", 443), "198.1-443");
  assert.equal(entryName("2606:4700:103::1", 500), "v6-103-1-500");
});

test("mirrorUrl：github / jsdelivr / custom", () => {
  const u = "https://raw.githubusercontent.com/ACL4SSR/ACL4SSR/master/Clash/Apple.list";
  assert.equal(mirrorUrl(u, "github"), u);
  assert.equal(mirrorUrl(u, "jsdelivr"), "https://cdn.jsdelivr.net/gh/ACL4SSR/ACL4SSR@master/Clash/Apple.list");
  const u2 = "https://raw.githubusercontent.com/cmliu/ACL4SSR/refs/heads/main/Clash/CFnat.list";
  assert.equal(mirrorUrl(u2, "jsdelivr"), "https://cdn.jsdelivr.net/gh/cmliu/ACL4SSR@main/Clash/CFnat.list");
  assert.equal(mirrorUrl(u, "custom", "https://mirror.example.com/"), "https://mirror.example.com/https://raw.githubusercontent.com/ACL4SSR/ACL4SSR/master/Clash/Apple.list");
  assert.equal(mirrorUrl(u, "custom", ""), u);
});

test("自定义规则校验：合法保留、非法丢弃、禁止 MATCH", () => {
  const r = sanitizeCustomRules([
    "DOMAIN-SUFFIX,example.com,🚀 节点选择",
    "IP-CIDR,1.2.3.0/24,DIRECT,no-resolve",
    "DOMAIN,foo.com,NOPE",
    "MATCH,DIRECT",
    "# comment",
    "PROCESS-NAME,curl.exe,🎯 全球直连"
  ].join("\n"));
  assert.equal(r.lines.length, 3);
  assert.equal(r.dropped.length, 2);
  assert.ok(r.lines[1].includes("no-resolve"));
});

test("规则集三档：full / lite / mrs，且广告开关生效", () => {
  const full = buildRules({ rulesetMode: "full", adblock: true });
  const lite = buildRules({ rulesetMode: "lite", adblock: true });
  const noAd = buildRules({ rulesetMode: "full", adblock: false });
  const mrs = buildRules({ rulesetMode: "mrs", adblock: true });
  const count = (s) => (s.prov.match(/^ {2}\S+:$/gm) || []).length;
  assert.ok(count(full) >= 25, `full providers ${count(full)}`);
  assert.ok(count(lite) > 5 && count(lite) < count(full), `lite providers ${count(lite)}`);
  assert.ok(!noAd.prov.includes("Anti-AD"));
  assert.ok(mrs.prov.includes("format: mrs"));
  assert.ok(mrs.prov.includes("geo/geosite/cn.mrs"));
  assert.ok(mrs.prov.includes("format: yaml") && mrs.prov.includes("Anti-AD"));
  // rule 与 provider 一一对应
  const names = [...mrs.prov.matchAll(/^ {2}(\S+):$/gm)].map((m) => m[1]);
  for (const n of names) assert.ok(mrs.rules.includes(`RULE-SET,${n},`), `rule missing for ${n}`);
});

test("buildConfig：MoM 全家桶完整结构", () => {
  const { yaml, stats, warnings } = buildConfig({
    warp: SAMPLE_WARP,
    warpInner: SAMPLE_WARP,
    opera: SAMPLE_OPERA,
    sni: "speed.cloudflare.com",
    transport: SAMPLE_TRANSPORT,
    opts: SAMPLE_SETTINGS
  });
  assert.equal(stats.entries, 57);
  assert.equal(stats.landings, 3);
  assert.equal(stats.combos, 171);
  assert.equal(stats.momEntries, 13);
  assert.equal(stats.vgEnabled, true);
  assert.equal(warnings.length, 0);
  assert.ok(yaml.includes('sni: "speed.cloudflare.com"'));
  assert.ok(yaml.includes("dialer-proxy:"));
  assert.ok(yaml.includes("MoM-198.1-443"));
  assert.ok(yaml.includes("proxy-providers:"));
  assert.ok(yaml.includes("https://panel.example.workers.dev/api/vpngate?countries=JP%2CUS&residential=1&limit=2&token=deadbeefdeadbeefdeadbeef"));
  assert.ok(yaml.includes("🌏 亚洲1@198.1-443"));
  assert.ok(yaml.includes("icon: https://cdn.jsdelivr.net/gh/Koolson/Qure@master/IconSet/Color/Proxy.png"));
  assert.ok(yaml.includes("ipv6: true"));
  assert.ok(yaml.includes("congestion-controller: bbr3"));
  assert.ok(yaml.includes("bbr-profile: aggressive"));
  assert.ok(yaml.includes("mtu: 1280"));
  assert.ok(yaml.includes("GEOIP,CN," + G.DIRECT));
  assert.ok(yaml.includes("MATCH," + G.FINAL));
  // 每个规则里引用的策略组都存在于 proxy-groups
  const groupNames = new Set([...yaml.matchAll(/^ {2}- name: "(.*)"$/gm)].map((m) => m[1]));
  const ruleLines = yaml.split("rules:")[1].split("\n").filter((l) => l.trim().startsWith("- "));
  for (const line of ruleLines) {
    const parts = line.replace(/^\s*-\s*/, "").split(",");
    const policy = parts[parts.length - 1] === "no-resolve" ? parts[parts.length - 2] : parts[parts.length - 1];
    if (["DIRECT", "REJECT", "REJECT-DROP"].includes(policy)) continue;
    assert.ok(groupNames.has(policy), `规则引用了不存在的策略组: ${policy} (${line})`);
  }
});

test("buildConfig：基础模式不含 MoM / VPNGate / ipv6 可关", () => {
  const { yaml, stats, warnings } = buildConfig({
    warp: SAMPLE_WARP,
    warpInner: null,
    opera: SAMPLE_OPERA,
    sni: "www.microsoft.com",
    transport: { ...SAMPLE_TRANSPORT, cc: "cubic", outerCc: "" },
    opts: { ...SAMPLE_SETTINGS, mode: "warp", ipv6: false, prettyNames: false, groupIcons: false, rulesetMode: "lite" }
  });
  assert.equal(stats.momEntries, 0);
  assert.equal(stats.vgEnabled, false);
  assert.ok(!yaml.includes("proxy-providers:"));
  assert.ok(!yaml.includes("MasqueOverMasque"));
  assert.ok(yaml.includes("ipv6: false"));
  assert.ok(yaml.includes("亚洲1@198.1-443")); // 无 Emoji 前缀
  assert.ok(!yaml.includes("icon: https://cdn.jsdelivr.net"));
  assert.ok(!yaml.includes("    bbr-profile:"));
  assert.deepEqual(warnings, []);
});

test("Shadowrocket 链接与 usque 配置", () => {
  const links = buildShadowrocketLinks(SAMPLE_WARP).trim().split("\n");
  assert.equal(links.length, 56);
  const first = decodeURIComponent(links[0]);
  assert.ok(first.startsWith("masque://162.159.198.1:443?publicKey=cGVlci1wdWJsaWMta2V5&privateKey=cHJpdmF0ZS1rZXktc2VjMQ==&ip=172.16.0.2"));
  assert.ok(links.some((l) => l.startsWith("masque://[2606:4700:103::1]:500?")));
  const u = buildUsqueConfig(SAMPLE_WARP, { sni: "www.cloudflare.com" });
  assert.equal(u.private_key, SAMPLE_WARP.privateKey);
  assert.equal(u.endpoint_pub_key, SAMPLE_WARP.peerPublicKey);
  assert.equal(u.sni, "www.cloudflare.com");
  // 附带 SNI / MTU 参数（Shadowrocket 配置增强）
  const withOpts = buildShadowrocketLinks(SAMPLE_WARP, { sni: "www.microsoft.com", transport: { mtu: 1280 } }).trim().split("\n");
  assert.ok(withOpts[0].includes("sni=www.microsoft.com"));
  assert.ok(withOpts[0].includes("mtu=1280"));
});

test("VPNGate CSV 解析、筛选与国家上限", () => {
  const ovpn = (host, port) =>
    Buffer.from(`client\nproto udp\nremote ${host} ${port}\n<ca>\n-----BEGIN CERTIFICATE-----\nABC\n-----END CERTIFICATE-----\n</ca>\n`).toString("base64");
  const csv = [
    "*vpn_servers",
    "#HostName,IP,CountryLong,CountryShort,OpenVPN_ConfigData_Base64",
    `vpn1.opengw.net,1.2.3.4,Japan,JP,${ovpn("1.2.3.4", 1194)}`,
    `home.example.com,5.6.7.8,Japan,JP,${ovpn("5.6.7.8", 1195)}`,
    `vpn2.opengw.net,9.9.9.9,Japan,JP,${ovpn("9.9.9.9", 1194)}`,
    `us.example.com,8.8.4.4,United States,US,${ovpn("8.8.4.4", 1194)}`,
    `de.example.com,7.7.7.7,Germany,DE,${ovpn("7.7.7.7", 443)}`
  ].join("\n");
  const nodes = parseVpngateCsv(csv);
  assert.equal(nodes.length, 5);
  assert.ok(isLikelyDatacenter("vpn1.opengw.net", "1.2.3.4"));
  assert.ok(!isLikelyDatacenter("home.example.com", "5.6.7.8"));
  const yaml = buildVpngateClashYaml(nodes, { countries: new Set(["JP", "US"]), residentialOnly: true, limit: 1 });
  assert.ok(yaml.includes("VG-JP-5.6.7.8"));
  assert.ok(!yaml.includes("VG-JP-1.2.3.4"));
  assert.ok(!yaml.includes("DE"));
  const yaml2 = buildVpngateClashYaml(nodes, { countries: new Set(["JP"]), residentialOnly: false, limit: 2 });
  assert.equal((yaml2.match(/type: openvpn/g) || []).length, 2);
  assert.ok(yaml2.includes("IP-CIDR") === false);
  assert.ok(yaml2.includes("server: \"1.2.3.4\""));
  const q = parseVpngateQuery(new URL("https://x/api/vpngate?countries=jp,us&residential=0&limit=999"));
  assert.deepEqual([...q.countries], ["JP", "US"]);
  assert.equal(q.residentialOnly, false);
  assert.equal(q.limit, 30);
  // 未知国家码被过滤，避免任意字符串制造无限缓存键
  const q2 = parseVpngateQuery(new URL("https://x/api/vpngate?countries=jp,zz,CN,US,../../x&limit=3"));
  assert.deepEqual([...q2.countries], ["JP", "US"]);
  const q3 = parseVpngateQuery(new URL("https://x/api/vpngate?countries=XX,YY"));
  assert.equal(q3.countries.size, 0);
  // 未带 countries = 不过滤（null）；显式 countries= 或全部非法 = 空集合（0 节点）
  assert.equal(parseVpngateQuery(new URL("https://x/api/vpngate")).countries, null);
  const q4 = parseVpngateQuery(new URL("https://x/api/vpngate?countries="));
  assert.equal(q4.countries.size, 0);
  const emptyYaml = buildVpngateClashYaml(nodes, { countries: new Set(), residentialOnly: false, limit: 2 });
  assert.equal((emptyYaml.match(/type: openvpn/g) || []).length, 0);
  const allYaml = buildVpngateClashYaml(nodes, { countries: null, residentialOnly: false, limit: 1 });
  assert.equal((allYaml.match(/type: openvpn/g) || []).length, 3); // JP / US / DE 各 1 个
});

test("buildConfig：全部取消 VPNGate 国家时节点源显式为空并给出提示", () => {
  const { yaml, warnings } = buildConfig({
    warp: SAMPLE_WARP,
    warpInner: SAMPLE_WARP,
    opera: SAMPLE_OPERA,
    sni: "www.microsoft.com",
    transport: SAMPLE_TRANSPORT,
    opts: { ...SAMPLE_SETTINGS, vgCountries: [] }
  });
  assert.ok(yaml.includes("api/vpngate?countries=&residential=1"));
  assert.ok(warnings.some((w) => w.includes("未选择任何 VPNGate")));
});

test("设置归一化与传输解析", () => {
  const s = normalizeSettings({ mode: "evil", mtu: 9999, vgLimit: 999, rulesetMode: "x", ruleSource: "custom", rulePrefix: "http://insecure", sniPreset: "nonsense", subPath: "api", bbrProfile: "x", quotaGB: -5 });
  assert.equal(s.mode, "mom");
  assert.equal(s.mtu, 1500);
  assert.equal(s.vgLimit, 30);
  assert.equal(s.rulesetMode, "full");
  assert.equal(s.ruleSource, "custom");
  assert.equal(s.rulePrefix, "");
  assert.equal(s.sniPreset, DEFAULT_SNI);
  assert.equal(s.subPath, "sub");
  assert.equal(s.bbrProfile, "aggressive");
  assert.equal(s.quotaGB, 0);
  assert.equal(s.cfAccountId, "");
  const t = resolveTransport({ ccMode: "reno", outerCc: "bbr", bbrProfile: "standard", mtu: 1300 });
  assert.deepEqual(t, { network: "quic", cc: "reno", outerCc: "bbr", bbrProfile: "standard", udp: true, mtu: 1300 });
  assert.equal(resolveTransport({}).cc, DEFAULT_SETTINGS.ccMode);
  assert.equal(normalizeSettings({}).mode, "mom");
  // 响应头字段控制字符清理（防止 CR/LF 让订阅响应头非法抛 500）
  assert.equal(normalizeSettings({ profileName: "A\r\nB\u0000C" }).profileName, "A B C");
  assert.equal(normalizeSettings({ profileName: "\n\n" }).profileName, DEFAULT_SETTINGS.profileName);
  assert.equal(normalizeSettings({ expireDate: "2026-13-99" }).expireDate, ""); // 非法日期被丢弃
  assert.equal(normalizeSettings({ expireDate: "2026-02-31" }).expireDate, ""); // 自动进位的假日期被拒绝
  assert.equal(normalizeSettings({ expireDate: "2027-01-01" }).expireDate, "2027-01-01");
  assert.equal(normalizeSettings({ expireDate: "bad" }).expireDate, "");
  assert.equal(normalizeSettings({ webhookUrl: "http://x" }).webhookUrl, "");
});

test("密码与路径校验", () => {
  assert.equal(validatePassword("short").ok, false);
  assert.equal(validatePassword("password123").ok, false);
  assert.equal(validatePassword("aaaaaaaa").ok, false);
  assert.equal(validatePassword("Str0ng-Pass!").ok, true);
  assert.equal(normalizePath("ok-path_1"), "ok-path_1");
  assert.equal(normalizePath("api"), null);
  assert.equal(normalizePath("bad/path"), null);
  assert.equal(normalizePath("with space"), null);
});
test("按需生成：已有订阅直接复用，不因过期自动重建", async () => {
  const { ensureConfig, K_CFG, K_STATE } = await import("../src/store.js");
  const { FakeKV } = await import("./helpers.mjs");
  const kv = new FakeKV();
  kv.map.set(K_CFG, { value: "cached-yaml" });
  kv.map.set(K_STATE, { value: JSON.stringify({ expiresAt: "2000-01-01T00:00:00.000Z" }) });
  const yaml = await ensureConfig({ KV: kv }, {});
  assert.ok(yaml === "cached-yaml" || (yaml && yaml.value === "cached-yaml"));
});

test("审查修复回归：gate 为保留路径 / MASQUE 密钥加引号", async () => {
  const { normalizePath } = await import("../src/auth.js");
  const { buildConfig, G } = await import("../src/config.js");
  const { SAMPLE_WARP, SAMPLE_OPERA } = await import("./helpers.mjs");
  assert.equal(normalizePath("gate"), null);
  assert.equal(normalizePath("Gate"), null);
  const { yaml } = buildConfig({ warp: SAMPLE_WARP, opera: SAMPLE_OPERA, sni: "www.microsoft.com", transport: {}, opts: { mode: "warp", vgEnabled: false } });
  assert.ok(yaml.includes('private-key: "cHJpdmF0ZS1rZXktc2VjMQ=="'));
  assert.ok(yaml.includes('public-key: "cGVlci1wdWJsaWMta2V5"'));
  assert.ok(yaml.includes(G.WARP));
});

test("工具函数加固：safeEqual 空值、readJson 字节上限、版本比较、落地 IP 校验", async () => {
  const { safeEqual, readJson, VERSION } = await import("../src/util.js");
  const { cmpVersion } = await import("../src/index.js");
  const { isValidLandingIp } = await import("../src/opera.js");
  assert.equal(safeEqual("", ""), false);
  assert.equal(safeEqual("", "x"), false);
  assert.equal(safeEqual("x", "x"), true);
  // 超 64KB 请求体返回空对象
  const big = JSON.stringify({ password: "x".repeat(70000) });
  const req = new Request("https://x.test/login", { method: "POST", body: big, headers: { "content-type": "application/json" } });
  assert.deepEqual(await readJson(req), {});
  const okReq = new Request("https://x.test/login", { method: "POST", body: JSON.stringify({ a: 1 }), headers: { "content-type": "application/json" } });
  assert.deepEqual(await readJson(okReq), { a: 1 });
  // 预发布后缀不会产生 NaN 误判
  assert.equal(cmpVersion("2.10.0", "2.9.9"), 1);
  assert.equal(cmpVersion("v2.3.0", "2.3.0"), 0);
  assert.equal(cmpVersion("2.3.0-beta.1", "2.3.0"), -1);
  assert.equal(cmpVersion("2.3.0-beta.1", "2.3.0-beta.2"), 0);
  assert.equal(cmpVersion("2.2.2", "2.3.0"), -1);
  assert.ok(/^\d+\.\d+\.\d+$/.test(VERSION));
  assert.equal(isValidLandingIp("1.2.3.4"), true);
  assert.equal(isValidLandingIp("2606:4700::1"), true);
  assert.equal(isValidLandingIp("999.1.1.1"), false);
  assert.equal(isValidLandingIp("evil\"}, {x: 1"), false);
});
