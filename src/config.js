// 订阅生成核心：MASQUE 节点 × Opera 落地组合 + Masque Over Masque + 分规则集 + 策略组
import { AI_DOMAINS, GH_DOMAINS } from "./domains.js";
import { DEFAULT_SNI, normalizeSni } from "./sni.js";
import { VG_ALLOWED_COUNTRIES } from "./vpngate.js";

export const V4 = ["162.159.198.1", "162.159.198.2", "162.159.199.1", "162.159.199.2"];
export const V6 = ["2606:4700:103::1", "2606:4700:103::2", "2606:4700:104::1", "2606:4700:104::2"];
export const PORTS = [443, 500, 1701, 4500, 4443, 8443, 8095];
export const SNI_NODE = ["162.159.198.1", 443];

const RS = "https://raw.githubusercontent.com";
const MRS_BASE = "https://raw.githubusercontent.com/MetaCubeX/meta-rules-dat/meta/geo";
const ICON_BASE = "https://cdn.jsdelivr.net/gh/Koolson/Qure@master/IconSet/Color/";

// 策略组名唯一来源：规则、策略组、customRules 校验都以此为准
export const G = {
  SELECT: "🚀 节点选择",
  AUTO: "♻️ 自动选择",
  FALLBACK: "♻️ 故障转移",
  DIRECT: "🎯 全球直连",
  BLOCK: "🛑 全球拦截",
  PURGE: "🍃 应用净化",
  FCM: "📢 谷歌FCM",
  MS: "Ⓜ️ 微软服务",
  APPLE: "🍎 苹果服务",
  TG: "📲 电报信息",
  AI: "🤖 AI服务",
  GH: "🐙 GitHub",
  YT: "📹 油管视频",
  NF: "🎬 奈飞视频",
  MEDIA: "🌍 国外媒体",
  CFCN: "☁️ Cloudflare中国",
  WARP: "WARP直连",
  MOM: "🧅 MasqueOverMasque",
  VG: "🏠 VPNGate家宽",
  FINAL: "🐟 漏网之鱼"
};

const GROUP_ICONS = {
  [G.SELECT]: "Proxy.png",
  [G.AUTO]: "Auto.png",
  [G.FALLBACK]: "Round_Robin.png",
  [G.WARP]: "Global.png",
  [G.MOM]: "Proxy.png",
  [G.VG]: "Proxy.png",
  [G.GH]: "GitHub.png",
  [G.YT]: "YouTube.png",
  [G.NF]: "Netflix.png",
  [G.MEDIA]: "Streaming.png",
  [G.TG]: "Telegram.png",
  [G.AI]: "AI.png",
  [G.MS]: "Microsoft.png",
  [G.APPLE]: "Apple.png",
  [G.FCM]: "Google.png",
  [G.CFCN]: "Domestic.png",
  [G.DIRECT]: "Direct.png",
  [G.BLOCK]: "Reject.png",
  [G.PURGE]: "Reject.png",
  [G.FINAL]: "Final.png"
};

const ANTI_AD_URL = RS + "/privacy-protection-tools/anti-AD/master/anti-ad-clash.yaml";

// lite：精简档保留的规则集；ad：受「广告拦截」开关控制
const RULESETS = [
  { g: G.DIRECT, u: RS + "/cmliu/ACL4SSR/refs/heads/main/Clash/CFnat.list", lite: true },
  { g: G.DIRECT, u: RS + "/ACL4SSR/ACL4SSR/master/Clash/LocalAreaNetwork.list", lite: true },
  { g: G.BLOCK, u: ANTI_AD_URL, name: "Anti-AD", behavior: "domain", format: "yaml", ext: "yaml", ad: true, lite: true },
  { g: G.PURGE, u: RS + "/ACL4SSR/ACL4SSR/master/Clash/BanProgramAD.list", ad: true, lite: true },
  { g: G.PURGE, u: RS + "/cmliu/ACL4SSR/main/Clash/adobe.list", ad: true },
  { g: G.PURGE, u: RS + "/cmliu/ACL4SSR/main/Clash/IDM.list", ad: true },
  { g: G.DIRECT, u: RS + "/ACL4SSR/ACL4SSR/master/Clash/UnBan.list", lite: true },
  { g: G.FCM, u: RS + "/ACL4SSR/ACL4SSR/master/Clash/Ruleset/GoogleFCM.list", lite: true },
  { g: G.DIRECT, u: RS + "/ACL4SSR/ACL4SSR/master/Clash/GoogleCN.list", lite: true },
  { g: G.DIRECT, u: RS + "/ACL4SSR/ACL4SSR/master/Clash/Ruleset/SteamCN.list", lite: true },
  { g: G.MS, u: RS + "/ACL4SSR/ACL4SSR/master/Clash/Microsoft.list", lite: true },
  { g: G.APPLE, u: RS + "/ACL4SSR/ACL4SSR/master/Clash/Apple.list", lite: true },
  { g: G.TG, u: RS + "/ACL4SSR/ACL4SSR/master/Clash/Telegram.list", lite: true },
  { g: G.AI, u: RS + "/ACL4SSR/ACL4SSR/master/Clash/Ruleset/OpenAi.list", lite: true },
  { g: G.AI, u: RS + "/juewuy/ShellClash/master/rules/ai.list", lite: true },
  { g: G.AI, u: RS + "/cmliu/ACL4SSR/main/Clash/Copilot.list" },
  { g: G.AI, u: RS + "/cmliu/ACL4SSR/main/Clash/GithubCopilot.list" },
  { g: G.AI, u: RS + "/cmliu/ACL4SSR/main/Clash/Claude.list" },
  { g: G.AI, u: RS + "/cmliu/ACL4SSR/main/Clash/Gemini.list" },
  { g: G.YT, u: RS + "/ACL4SSR/ACL4SSR/master/Clash/Ruleset/YouTube.list", lite: true },
  { g: G.NF, u: RS + "/ACL4SSR/ACL4SSR/master/Clash/Ruleset/Netflix.list", lite: true },
  { g: G.MEDIA, u: RS + "/ACL4SSR/ACL4SSR/master/Clash/ProxyMedia.list" },
  { g: G.MEDIA, u: RS + "/cmliu/ACL4SSR/main/Clash/Emby.list" },
  { g: G.SELECT, u: RS + "/ACL4SSR/ACL4SSR/master/Clash/ProxyLite.list", lite: true },
  { g: G.SELECT, u: RS + "/cmliu/ACL4SSR/main/Clash/CMBlog.list" },
  { g: G.DIRECT, u: RS + "/ACL4SSR/ACL4SSR/master/Clash/ChinaDomain.list", lite: true },
  { g: G.DIRECT, u: RS + "/ACL4SSR/ACL4SSR/master/Clash/ChinaCompanyIp.list", lite: true }
];

// MRS 档：MetaCubeX 官方 MRS（domain 规则集，已逐条验证 URL 可达）
const MRS_ITEMS = [
  { name: "geosite-cn", g: G.DIRECT, path: "geosite/cn.mrs" },
  { name: "geosite-google-cn", g: G.DIRECT, path: "geosite/google-cn.mrs" },
  { name: "geosite-github", g: G.GH, path: "geosite/github.mrs" },
  { name: "geosite-openai", g: G.AI, path: "geosite/openai.mrs" },
  { name: "geosite-anthropic", g: G.AI, path: "geosite/anthropic.mrs" },
  { name: "geosite-google-gemini", g: G.AI, path: "geosite/google-gemini.mrs" },
  { name: "geosite-ai-chat", g: G.AI, path: "geosite/category-ai-chat-!cn.mrs" },
  { name: "geosite-youtube", g: G.YT, path: "geosite/youtube.mrs" },
  { name: "geosite-netflix", g: G.NF, path: "geosite/netflix.mrs" },
  { name: "geosite-disney", g: G.MEDIA, path: "geosite/disney.mrs" },
  { name: "geosite-telegram", g: G.TG, path: "geosite/telegram.mrs" },
  { name: "geosite-microsoft", g: G.MS, path: "geosite/microsoft.mrs" },
  { name: "geosite-apple", g: G.APPLE, path: "geosite/apple.mrs" },
  { name: "geosite-google", g: G.SELECT, path: "geosite/google.mrs" }
];

const LOC_EMOJI = { 亚洲: "🌏", 欧洲: "🌍", 美洲: "🌎" };
const VALID_POLICIES = new Set([...Object.values(G), "DIRECT", "REJECT", "REJECT-DROP", "PASS"]);
const RULE_TYPES = new Set([
  "DOMAIN", "DOMAIN-SUFFIX", "DOMAIN-KEYWORD", "DOMAIN-REGEX", "DOMAIN-WILDCARD",
  "IP-CIDR", "IP-CIDR6", "IP-SUFFIX", "IP-ASN", "SRC-IP-CIDR", "SRC-PORT", "DST-PORT",
  "PROCESS-NAME", "PROCESS-PATH", "GEOIP", "GEOSITE", "RULE-SET", "AND", "OR", "NOT",
  "NETWORK", "IN-TYPE", "IN-USER", "IN-NAME", "DSCP", "UID"
]);

const yq = (s) => JSON.stringify(String(s));
const p = (a, n = 6) => a.map((x) => " ".repeat(n) + `- ${yq(x)}`).join("\n");

export function entryName(ip, port) {
  if (ip.includes(":")) {
    const parts = ip.split(":");
    return `v6-${parts[2]}-${parts[parts.length - 1]}-${port}`;
  }
  return `${ip.split(".").slice(2).join(".")}-${port}`;
}

/** 规则源镜像：github=原始 raw；jsdelivr=转 cdn.jsdelivr.net；custom=自建前缀 */
export function mirrorUrl(url, source = "github", prefix = "") {
  if (source === "jsdelivr") {
    const m = String(url).match(/^https:\/\/raw\.githubusercontent\.com\/([^/]+)\/([^/]+)\/(.+)$/);
    if (!m) return url;
    let rest = m[3];
    if (rest.startsWith("refs/heads/")) rest = rest.slice("refs/heads/".length);
    else if (rest.startsWith("refs/tags/")) rest = rest.slice("refs/tags/".length);
    return `https://cdn.jsdelivr.net/gh/${m[1]}/${m[2]}@${rest}`;
  }
  if (source === "custom" && prefix) return `${String(prefix).trim().replace(/\/+$/, "")}/${url}`;
  return url;
}

/** 校验用户自定义规则：只接受已知规则类型 + 已存在的策略组/DIRECT/REJECT */
export function sanitizeCustomRules(text) {
  const lines = [];
  const dropped = [];
  for (const raw of String(text || "").split(/\r?\n/)) {
    const line = raw.trim().replace(/^-+\s*/, "");
    if (!line || line.startsWith("#")) continue;
    const parts = line.split(",").map((s) => s.trim()).filter(Boolean);
    const type = (parts[0] || "").toUpperCase();
    let policy = parts[parts.length - 1] || "";
    if (policy.toLowerCase() === "no-resolve" && parts.length >= 3) policy = parts[parts.length - 2];
    if (!RULE_TYPES.has(type) || !VALID_POLICIES.has(policy)) {
      dropped.push(line);
      continue;
    }
    lines.push(`  - ${parts.join(",")}`);
  }
  return { lines, dropped };
}

export function buildRules(opts = {}) {
  const mode = opts.rulesetMode === "lite" || opts.rulesetMode === "mrs" ? opts.rulesetMode : "full";
  const adblock = opts.adblock !== false;
  const source = opts.ruleSource || "github";
  const prefix = opts.rulePrefix || "";
  const prov = [];
  const rules = [];
  const warnings = [];

  if (mode === "mrs") {
    if (adblock) {
      prov.push(`  Anti-AD:
    type: http
    behavior: domain
    format: yaml
    interval: 86400
    url: ${mirrorUrl(ANTI_AD_URL, source, prefix)}
    path: ./ruleset/Anti-AD.yaml`);
      rules.push(`  - RULE-SET,Anti-AD,${G.BLOCK}`);
    }
    for (const m of MRS_ITEMS) {
      prov.push(`  ${m.name}:
    type: http
    behavior: domain
    format: mrs
    interval: 86400
    url: ${mirrorUrl(`${MRS_BASE}/${m.path}`, source, prefix)}
    path: ./ruleset/${m.name}.mrs`);
      rules.push(`  - RULE-SET,${m.name},${m.g}`);
    }
  } else {
    let idx = 0;
    for (const r of RULESETS) {
      if (!adblock && r.ad) continue;
      if (mode === "lite" && !r.lite) continue;
      const pn = r.name === "Anti-AD" ? "Anti-AD" : `rule${String(idx).padStart(2, "0")}`;
      idx++;
      prov.push(`  ${pn}:
    type: http
    behavior: ${r.behavior || "classical"}
    format: ${r.format || "text"}
    interval: 86400
    url: ${mirrorUrl(r.u, source, prefix)}
    path: ./ruleset/${pn}.${r.ext || "list"}`);
      rules.push(`  - RULE-SET,${pn},${r.g}`);
    }
  }

  const custom = sanitizeCustomRules(opts.customRules);
  if (custom.dropped.length) warnings.push(`自定义规则有 ${custom.dropped.length} 行被忽略（类型或策略名不合法）`);

  const ai = AI_DOMAINS.map((d) => `  - DOMAIN-SUFFIX,${d},${G.AI}`);
  const gh = GH_DOMAINS.map((d) => `  - DOMAIN-SUFFIX,${d},${G.GH}`);
  const cfcn = [`  - DOMAIN,www.cloudflare-cn.com,${G.CFCN}`, `  - DOMAIN-SUFFIX,cloudflare-cn.com,${G.CFCN}`];
  return {
    prov: prov.join("\n"),
    rules: [...cfcn, ...gh, ...ai, ...rules, ...custom.lines].join("\n"),
    warnings
  };
}

function dnsBlock(ipv6) {
  return `dns:
  enable: true
  listen: 0.0.0.0:1053
  ipv6: ${ipv6}
  enhanced-mode: fake-ip
  fake-ip-range: 198.18.0.1/16
  fake-ip-filter:
    - '+.lan'
    - '+.local'
    - '*.msftconnecttest.com'
    - '*.msftncsi.com'
    - '+.ntp.org'
    - 'time.*.com'
    - 'stun.*.*'
    - 'localhost.ptlogin2.qq.com'
  default-nameserver:
    - 223.5.5.5
    - 119.29.29.29
  nameserver:
    - https://223.5.5.5/dns-query
    - https://1.12.12.12/dns-query
  proxy-server-nameserver:
    - https://223.5.5.5/dns-query
  nameserver-policy:
    'geosite:cn,private':
      - https://223.5.5.5/dns-query
      - https://1.12.12.12/dns-query
    'geosite:geolocation-!cn':
      - https://1.1.1.1/dns-query
      - https://8.8.8.8/dns-query
  fallback:
    - https://1.1.1.1/dns-query
    - https://8.8.8.8/dns-query`;
}

function head(ipv6) {
  return `mixed-port: 7890
allow-lan: false
mode: rule
log-level: info
ipv6: ${ipv6}
unified-delay: true
tcp-concurrent: true
find-process-mode: 'off'
external-controller: 127.0.0.1:9090

profile:
  store-selected: true
  store-fake-ip: true

sniffer:
  enable: true
  sniff:
    HTTP:
      ports: [80, 8080-8880]
      override-destination: true
    TLS:
      ports: [443, 8443]
    QUIC:
      ports: [443, 8443]
  skip-domain:
    - '+.push.apple.com'
    - '+.apple.com'

${dnsBlock(ipv6)}`;
}

export function masqueNode(name, ip, port, priv, pub, v4, v6, sni, transport = {}, dialerProxy = null) {
  const srv = ip.includes(":") ? yq(ip) : ip;
  const extra = sni ? `\n    sni: ${yq(sni)}` : "";
  const cc = transport.cc || "bbr3";
  const outerCc = transport.outerCc || "";
  const bbrProfile = transport.bbrProfile || "aggressive";
  const udp = transport.udp !== false;
  const mtu = Number(transport.mtu) || 1280;
  let outer = "";
  if (outerCc) {
    outer = `\n    congestion-controller: ${outerCc}`;
    if (outerCc === "bbr") outer += `\n    bbr-profile: ${bbrProfile}`;
  }
  const dialer = dialerProxy ? `\n    dialer-proxy: ${yq(dialerProxy)}` : "";
  return `  - name: ${yq(name)}
    type: masque
    server: ${srv}
    port: ${port}${extra}
    private-key: ${yq(priv)}
    public-key: ${yq(pub)}
    ip: ${yq(String(v4 ?? ""))}
    ipv6: ${yq(String(v6 ?? ""))}
    mtu: ${mtu}
    udp: ${udp}
    ip-stack:
      mode: auto
      congestion-controller: ${cc}${outer}${dialer}
    remote-dns-resolve: true
    dns: [1.1.1.1, 2606:4700:4700::1111]`;
}

export function buildEntries(warp, sni, transport = {}, warpInner = null) {
  const useSni = normalizeSni(sni) || DEFAULT_SNI;
  const entries = [];
  const proxies = [];
  const momEntries = [];
  const pushEntry = (name, ip, port, w, dialer = null) => {
    proxies.push(masqueNode(name, ip, port, w.privateKey, w.peerPublicKey, w.ipv4, w.ipv6, useSni, transport, dialer));
  };
  for (const ip of [...V4, ...V6]) {
    for (const port of PORTS) {
      const n = entryName(ip, port);
      entries.push(n);
      pushEntry(n, ip, port, warp);
    }
  }
  entries.push("官方域名");
  pushEntry("官方域名", SNI_NODE[0], SNI_NODE[1], warp);

  if (warpInner && warpInner.privateKey && warpInner.peerPublicKey) {
    const momPorts = [443, 8443, 500];
    for (const ip of V4) {
      for (const port of momPorts) {
        const n = `MoM-${entryName(ip, port)}`;
        momEntries.push(n);
        pushEntry(n, ip, port, warpInner, G.WARP);
      }
    }
    momEntries.push("MoM-官方域名");
    pushEntry("MoM-官方域名", SNI_NODE[0], SNI_NODE[1], warpInner, G.WARP);
  }
  return { entries, proxies, momEntries, sni: useSni };
}

function buildVgProviderBlock(vg) {
  if (!vg.enabled) return "";
  const params = new URLSearchParams();
  // 传入 countries 数组时总是写入参数（哪怕为空数组）：空数组表示「未选任何国家」，节点源应为空，
  // 而不是退化为不带 countries 参数、返回全部国家。
  if (vg.countries && Array.isArray(vg.countries)) params.set("countries", vg.countries.join(","));
  params.set("residential", vg.residential ? "1" : "0");
  params.set("limit", String(vg.limit || 15));
  if (vg.token) params.set("token", vg.token);
  const base = vg.origin ? `${vg.origin}/api/vpngate` : "/api/vpngate";
  const direct = `${base}?${params.toString()}`;
  const url = yq(direct);
  const proxyLine = vg.useWarp ? `\n    proxy: ${yq(G.WARP)}` : "";
  const dialerLine = vg.useWarp ? `\n      dialer-proxy: ${yq(G.WARP)}` : "";
  return `
proxy-providers:
  VPNGATE-HOME:
    type: http
    url: ${url}
    path: "./providers/vpngate-home.yaml"
    interval: 1800
    size-limit: 16777216${proxyLine}
    health-check:
      enable: true
      url: "https://www.gstatic.com/generate_204"
      expected-status: "204"
      interval: 300
      timeout: 8000
      lazy: false
    override:
      additional-prefix: "🏠 VG | "${dialerLine}
`;
}

function gm(name, type, members, opts) {
  const icon = opts.groupIcons && GROUP_ICONS[name] ? `\n    icon: ${ICON_BASE}${GROUP_ICONS[name]}` : "";
  const common = type === "select" ? "" : `\n    url: http://www.gstatic.com/generate_204\n    interval: ${opts.interval || 300}\n    tolerance: ${opts.tolerance ?? 50}\n    lazy: true`;
  return `  - name: ${yq(name)}
    type: ${type}${icon}${common}
    proxies:
${p(members)}`;
}

/**
 * 生成完整 mihomo 配置
 * @param {{warp:object, warpInner?:object|null, opera:object, sni:string, transport:object, opts:object}} args
 */
export function buildConfig({ warp, warpInner = null, opera, sni, transport = {}, opts = {} }) {
  const pretty = opts.prettyNames !== false;
  const groupIcons = opts.groupIcons !== false;
  const ipv6 = opts.ipv6 !== false;
  const mode = opts.mode === "warp" ? "warp" : "mom";
  const { entries, proxies, momEntries, sni: useSni } = buildEntries(warp, sni, transport, mode === "mom" ? warpInner : null);

  // 落地字段来自外部接口：先校验/归一化再写入 YAML，避免异常字符串破坏配置
  const isIp = (v) => /^(25[0-5]|2[0-4]\d|1?\d?\d)(\.(25[0-5]|2[0-4]\d|1?\d?\d)){3}$/.test(v) || (/^[0-9a-fA-F:]{2,45}$/.test(v) && v.includes(":"));
  const landings = (Array.isArray(opera?.landings) ? opera.landings : [])
    .map((l) => {
      if (!l || typeof l !== "object") return null;
      const ip = String(l.ip || "").trim();
      const host = normalizeSni(l.host);
      const port = Number(l.port);
      if (!isIp(ip) || !host) return null;
      return {
        ip,
        host,
        port: Number.isInteger(port) && port > 0 && port < 65536 ? port : 443,
        loc: Object.prototype.hasOwnProperty.call(LOC_EMOJI, l.loc) ? l.loc : "其他",
        tag: String(l.tag || "落地").replace(/[\u0000-\u001f\u007f]/g, "").trim().slice(0, 20) || "落地"
      };
    })
    .filter(Boolean);
  const byLoc = {};
  const comboNodes = [];
  for (const land of landings) {
    for (const ent of entries) {
      const name = pretty ? `${LOC_EMOJI[land.loc] || "🌐"} ${land.tag}@${ent}` : `${land.tag}@${ent}`;
      (byLoc[land.loc] ||= []).push(name);
      comboNodes.push(
        `  - {name: ${yq(name)}, type: http, server: ${yq(land.ip)}, port: ${land.port}, username: ${yq(opera.username)}, password: ${yq(opera.password)}, tls: true, sni: ${yq(land.host)}, skip-cert-verify: false, dialer-proxy: ${yq(ent)}}`
      );
    }
  }
  const combos = Object.values(byLoc).reduce((a, b) => a + b.length, 0);
  const locNames = Object.keys(byLoc).map((l) => `${l}线路`);

  const hasMom = mode === "mom" && momEntries.length > 0;
  const vgOn = mode === "mom" && !!opts.vgEnabled;
  const picks = [...locNames, G.WARP];
  if (hasMom) picks.push(G.MOM);
  if (vgOn) picks.push(G.VG);

  const gi = { groupIcons };
  const locDefs = Object.entries(byLoc)
    .map(([loc, tags]) => gm(`${loc}线路`, "url-test", tags, { ...gi, tolerance: 80 }))
    .join("\n\n");

  const { prov, rules, warnings } = buildRules(opts);
  if (vgOn && !opts.origin) warnings.push("未记录站点地址，VPNGate 节点源使用相对路径，请在管理页点一次刷新");
  if (vgOn && Array.isArray(opts.vgCountries) && opts.vgCountries.length === 0) warnings.push("未选择任何 VPNGate 国家/地区，VPNGate 节点源将为空");

  const groups = [];
  groups.push(gm(G.SELECT, "select", [G.AUTO, ...picks, G.FALLBACK], gi));
  groups.push(gm(G.AUTO, "url-test", picks, gi));
  groups.push(gm(G.FALLBACK, "fallback", picks, { ...gi, interval: 180 }));
  if (locDefs) groups.push(locDefs);
  groups.push(gm(G.WARP, "url-test", entries, gi));
  if (hasMom) groups.push(gm(G.MOM, "url-test", momEntries, { ...gi, tolerance: 80 }));
  if (vgOn) {
    groups.push(`  - name: "🏠 VPNGate测速"
    type: url-test
    hidden: true
    url: "https://www.gstatic.com/generate_204"
    expected-status: "204"
    interval: 180
    tolerance: 50
    timeout: 8000
    lazy: false
    max-failed-times: 2
    use:
      - VPNGATE-HOME`);
    groups.push(`  - name: ${yq(G.VG)}
    type: select
    proxies:
      - "🏠 VPNGate测速"
    use:
      - VPNGATE-HOME`);
  }

  const lead = [...(hasMom ? [G.MOM] : []), ...(vgOn ? [G.VG] : [])];
  groups.push(gm(G.GH, "select", [...lead, G.WARP, G.SELECT, G.AUTO, G.FALLBACK, ...locNames], gi));
  groups.push(gm(G.YT, "select", [...lead, G.WARP, G.SELECT, G.AUTO, G.FALLBACK, ...locNames], gi));
  groups.push(gm(G.NF, "select", [G.SELECT, G.AUTO, G.FALLBACK, ...picks], gi));
  groups.push(gm(G.MEDIA, "select", [G.WARP, ...(vgOn ? [G.VG] : []), G.SELECT, G.AUTO, G.FALLBACK, G.DIRECT], gi));
  groups.push(gm(G.TG, "select", [G.WARP, G.SELECT, G.AUTO, G.DIRECT], gi));
  groups.push(gm(G.AI, "select", [...lead, G.SELECT, G.AUTO, G.FALLBACK, ...locNames, G.WARP], gi));
  groups.push(gm(G.MS, "select", [G.DIRECT, G.SELECT, G.AUTO], gi));
  groups.push(gm(G.APPLE, "select", [G.DIRECT, G.SELECT, G.AUTO], gi));
  groups.push(gm(G.FCM, "select", [G.SELECT, G.WARP, G.DIRECT], gi));
  groups.push(gm(G.CFCN, "select", [G.WARP, G.DIRECT, G.SELECT, G.AUTO], gi));
  groups.push(gm(G.DIRECT, "select", ["DIRECT", G.SELECT, G.AUTO], gi));
  groups.push(gm(G.BLOCK, "select", ["REJECT", "DIRECT"], gi));
  groups.push(gm(G.PURGE, "select", ["REJECT", "DIRECT"], gi));
  groups.push(gm(G.FINAL, "select", [...lead, G.WARP, G.AUTO, G.SELECT, "DIRECT"], gi));

  // VPNGate provider 依赖的组必须先存在：mihomo 对顺序不敏感，但 YAML 里不允许同名键重复
  // SELECT/AUTO 等组引用了 G.VG 时，VG 组已在本段之前生成
  const yaml = `# Opera over Cloudflare WARP (MASQUE)${hasMom ? " + Masque Over Masque" : ""}
# 由 opera-masque-worker 生成于 ${new Date().toISOString()}
# 模式: ${mode === "mom" ? "MoM 全家桶" : "基础 MASQUE"} · MASQUE SNI: ${useSni}
# Transport: QUIC/H3 · ip-stack.cc=${transport.cc || "bbr3"} · outer=${transport.outerCc || "off"} · bbr-profile=${transport.bbrProfile || "aggressive"} · udp=${transport.udp !== false} · mtu=${transport.mtu || 1280}
#
#   ${locNames.join(" / ") || "亚洲/欧洲/美洲线路"}   本机 -> 外层 MASQUE -> Opera 落地 -> 目标
#   WARP直连                         本机 -> 外层 MASQUE -> 目标
${hasMom ? "#   MasqueOverMasque                 本机 -> WARP直连 -> 内层 MASQUE -> 目标（尝试境外 IP）\n" : ""}${vgOn ? "#   VPNGate家宽                      由 proxy-providers 拉取 /api/vpngate（家宽 OpenVPN）\n" : ""}#
# 接入点 ${entries.length} x 落地 ${landings.length} = 组合 ${combos}
# MoM 节点 ${momEntries.length} · VPNGate ${vgOn ? "已启用" : "未启用"}
# 需要 mihomo Alpha（masque + dialer-proxy）；VPNGate 需 mihomo ≥ 1.19.25（openvpn）

${head(ipv6)}

proxies:
${[...proxies, ...comboNodes].join("\n")}
${vgOn ? buildVgProviderBlock({ enabled: true, useWarp: opts.vgUseWarp !== false, residential: opts.vgResidential !== false, limit: opts.vgLimit, countries: opts.vgCountries, token: opts.vgToken, origin: opts.origin }) : ""}
proxy-groups:
${groups.join("\n\n")}

rule-providers:
${prov}

rules:
${rules}
  - GEOIP,LAN,${G.DIRECT},no-resolve
  - GEOIP,CN,${G.DIRECT}
  - MATCH,${G.FINAL}
`;
  return {
    yaml,
    warnings,
    stats: {
      entries: entries.length,
      landings: landings.length,
      combos,
      momEntries: momEntries.length,
      vgEnabled: vgOn,
      mode
    }
  };
}

/** Shadowrocket 的 masque:// 链接（不支持 dialer-proxy，只给外层 WARP 直连；附带 SNI / MTU 设置） */
export function buildShadowrocketLinks(warp, { sni = "", transport = {} } = {}) {
  const encUri = (v) => encodeURIComponent(String(v ?? "")).replace(/%2C/g, ",");
  const cfgSni = normalizeSni(sni) || "";
  const cfgMtu = Number(transport && transport.mtu) || 0;
  const lines = [];
  for (const ip of [...V4, ...V6]) {
    for (const port of PORTS) {
      const host = ip.includes(":") ? `[${ip}]` : ip;
      const name = ip.includes(":")
        ? `WARP6-${ip.split(":")[2]}-${ip.split(":").pop()}-${port}`
        : `WARP-${ip.split(".").slice(2).join(".")}-${port}`;
      const params = [
        `publicKey=${encUri(warp.peerPublicKey)}`,
        `privateKey=${encUri(warp.privateKey)}`,
        `ip=${encUri(warp.ipv4 || "")}`,
        `dns=${encUri("1.1.1.1, 8.8.8.8")}`,
        "udp=1",
        "cc=",
        "flag=CDN"
      ];
      if (cfgSni) params.push(`sni=${encUri(cfgSni)}`);
      if (cfgMtu) params.push(`mtu=${cfgMtu}`);
      lines.push(`masque://${host}:${port}?${params.join("&")}#${encUri(name)}`);
    }
  }
  return lines.join("\n") + "\n";
}

/** usque 客户端配置（字段与上游 gen_masque.py 读取的键一致） */
export function buildUsqueConfig(warp, { sni } = {}) {
  return {
    private_key: warp.privateKey,
    endpoint_pub_key: warp.peerPublicKey,
    ipv4: warp.ipv4,
    ipv6: warp.ipv6,
    sni: normalizeSni(sni) || DEFAULT_SNI
  };
}

/** 允许在设置页勾选的 VPNGate 国家列表（唯一来源：vpngate.js 的 VG_ALLOWED_COUNTRIES） */
export const VG_COUNTRY_KEYS = VG_ALLOWED_COUNTRIES;

/** 构建 VPNGate 查询参数使用的国家列表 */
export function vgCountriesFromSettings(s) {
  return VG_COUNTRY_KEYS.filter((c) => s[`vg${c}`] !== false);
}