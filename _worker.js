// src/util.js
var VERSION = "2.1.0";
var enc = new TextEncoder();
var b64 = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf)));
function b64utf8(str) {
  return b64(enc.encode(String(str)));
}
function randB64(n) {
  const a = new Uint8Array(n);
  crypto.getRandomValues(a);
  return b64(a);
}
function randHex(n) {
  const a = new Uint8Array(n);
  crypto.getRandomValues(a);
  return [...a].map((b) => b.toString(16).padStart(2, "0")).join("");
}
function clampInt(v, min, max, dflt) {
  const n = Number(v);
  if (!Number.isFinite(n)) return dflt;
  return Math.max(min, Math.min(max, Math.trunc(n)));
}
function isPlainObject(v) {
  return !!v && typeof v === "object" && !Array.isArray(v);
}
function safeEqual(a, b) {
  const x = enc.encode(String(a ?? ""));
  const y = enc.encode(String(b ?? ""));
  const n = Math.max(x.length, y.length);
  let diff = x.length ^ y.length;
  for (let i = 0; i < n; i++) diff |= (x[i] || 0) ^ (y[i] || 0);
  return diff === 0;
}
async function readJson(req) {
  try {
    const text = await req.text();
    if (text.length > 65536) return {};
    const v = JSON.parse(text || "{}");
    return isPlainObject(v) ? v : {};
  } catch {
    return {};
  }
}
function json(data, status = 200, extraHeaders = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store",
      "x-content-type-options": "nosniff",
      ...extraHeaders
    }
  });
}
async function fetchWithTimeout(url, init = {}, ms = 15e3) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), ms);
  try {
    return await fetch(url, { ...init, signal: ctrl.signal });
  } finally {
    clearTimeout(timer);
  }
}

// src/sni.js
var DEFAULT_SNI = "www.microsoft.com";
var SNI_PRESETS = [
  { value: "speed.cloudflare.com", label: "Cloudflare 测速 · speed.cloudflare.com", group: "推荐" },
  { value: "www.cloudflare.com", label: "Cloudflare 官网 · www.cloudflare.com", group: "推荐" },
  { value: "developers.cloudflare.com", label: "Cloudflare 开发者 · developers.cloudflare.com", group: "推荐" },
  { value: "research.cloudflare.com", label: "Cloudflare 研究 · research.cloudflare.com", group: "推荐" },
  { value: "cdnjs.cloudflare.com", label: "cdnjs · cdnjs.cloudflare.com", group: "推荐" },
  { value: "challenges.cloudflare.com", label: "Cloudflare Challenges · challenges.cloudflare.com", group: "推荐" },
  { value: "www.shopify.com", label: "Shopify · www.shopify.com", group: "推荐" },
  { value: "www.hcaptcha.com", label: "hCaptcha · www.hcaptcha.com", group: "推荐" },
  { value: "unpkg.com", label: "unpkg · unpkg.com", group: "推荐" },
  { value: "cdn.jsdelivr.net", label: "jsDelivr CDN · cdn.jsdelivr.net", group: "推荐" },
  { value: "www.jsdelivr.com", label: "jsDelivr 官网 · www.jsdelivr.com", group: "推荐" },
  { value: "www.wto.org", label: "世贸组织 · www.wto.org", group: "推荐" },
  { value: "www.microsoft.com", label: "微软官网 · www.microsoft.com", group: "大站" },
  { value: "www.apple.com", label: "苹果 · www.apple.com", group: "大站" },
  { value: "www.bing.com", label: "必应 · www.bing.com", group: "大站" },
  { value: "www.office.com", label: "Office · www.office.com", group: "大站" },
  { value: "login.microsoftonline.com", label: "微软登录 · login.microsoftonline.com", group: "大站" },
  { value: "www.microsoftonline.com", label: "Microsoft Online · www.microsoftonline.com", group: "大站" },
  { value: "gateway.icloud.com", label: "iCloud 网关 · gateway.icloud.com", group: "大站" },
  { value: "www.amazon.com", label: "亚马逊 · www.amazon.com", group: "大站" },
  { value: "www.hku.hk", label: "香港大学 · www.hku.hk", group: "教育企业" },
  { value: "www.ntu.edu.sg", label: "南洋理工 · www.ntu.edu.sg", group: "教育企业" },
  { value: "www.um.edu.mo", label: "澳门大学 · www.um.edu.mo", group: "教育企业" },
  { value: "www.unilever.com", label: "联合利华 · www.unilever.com", group: "教育企业" },
  { value: "www.luckincoffee.com", label: "瑞幸咖啡 · www.luckincoffee.com", group: "教育企业" },
  { value: "www.speedtest.net", label: "Speedtest · www.speedtest.net", group: "CDN" },
  { value: "www.msftconnecttest.com", label: "微软连通检测（实验） · www.msftconnecttest.com", group: "实验" },
  { value: "captive.apple.com", label: "苹果连通检测（实验） · captive.apple.com", group: "实验" },
  { value: "custom", label: "自定义 · 在下方输入域名", group: "自定义" }
];
function normalizeSni(raw) {
  let s = String(raw || "").trim().toLowerCase();
  s = s.replace(/^https?:\/\//, "").split("/")[0].split("?")[0].trim();
  if (!s || s.length > 253) return null;
  if (!/^[a-z0-9]([a-z0-9.-]*[a-z0-9])?$/i.test(s)) return null;
  if (s.includes("..")) return null;
  return s;
}
function resolveSni(settings) {
  const preset = String(settings?.sniPreset || DEFAULT_SNI);
  if (preset === "custom") return normalizeSni(settings?.sniCustom) || DEFAULT_SNI;
  const ok = SNI_PRESETS.some((x) => x.value === preset && x.value !== "custom");
  return ok ? preset : DEFAULT_SNI;
}

// src/domains.js
var AI_DOMAINS = [
  // OpenAI（规则集已有 openai.com/chatgpt.com/sora.com，这几个是补的）
  "openai.fm",
  "operator.chatgpt.com",
  "chat.com",
  // Anthropic
  "anthropic.com",
  "claude.ai",
  "claudeusercontent.com",
  // Google
  "gemini.google.com",
  "aistudio.google.com",
  "generativelanguage.googleapis.com",
  "notebooklm.google.com",
  "notebooklm.google",
  "labs.google",
  "deepmind.com",
  // xAI
  "x.ai",
  "grok.com",
  // Meta
  "meta.ai",
  // Perplexity
  "perplexity.ai",
  "pplx.ai",
  "perplexity.com",
  // Mistral
  "mistral.ai",
  "chat.mistral.ai",
  // Cohere / AI21 / Together / Fireworks / Groq
  "cohere.com",
  "cohere.ai",
  "ai21.com",
  "together.ai",
  "together.xyz",
  "fireworks.ai",
  "groq.com",
  // 开源社区与推理平台
  "huggingface.co",
  "hf.co",
  "huggingface.js.org",
  "replicate.com",
  "replicate.delivery",
  "runpod.io",
  "modal.com",
  "openrouter.ai",
  "poe.com",
  "quora.com",
  // 编程助手
  "cursor.com",
  "cursor.sh",
  "codeium.com",
  "windsurf.com",
  "tabnine.com",
  "sourcegraph.com",
  "phind.com",
  "v0.dev",
  "v0.app",
  "bolt.new",
  "lovable.dev",
  "devin.ai",
  "cognition.ai",
  // 图像与视频
  "midjourney.com",
  "stability.ai",
  "stablediffusionweb.com",
  "leonardo.ai",
  "runwayml.com",
  "pika.art",
  "lumalabs.ai",
  "ideogram.ai",
  "recraft.ai",
  "krea.ai",
  "civitai.com",
  // 语音
  "elevenlabs.io",
  "eleven-labs.com",
  "play.ht",
  "suno.com",
  "suno.ai",
  "udio.com",
  "assemblyai.com",
  "deepgram.com",
  // 搜索与写作
  "you.com",
  "kagi.com",
  "exa.ai",
  "tavily.com",
  "jasper.ai",
  "copy.ai",
  "writesonic.com",
  "notion.so",
  // 观测与工具链
  "langchain.com",
  "langsmith.com",
  "wandb.ai",
  "weightsandbiases.com",
  "pinecone.io",
  "weaviate.io",
  "qdrant.tech",
  "chromadb.com",
  // 国产（默认也走代理，很多在国内反而连不上或要境外号）
  "deepseek.com",
  "moonshot.cn",
  "moonshotai.com",
  "kimi.com",
  "bigmodel.cn",
  "zhipuai.cn",
  "z.ai",
  "minimaxi.com",
  "minimax.io",
  "hailuoai.com",
  "siliconflow.cn",
  "dashscope.aliyuncs.com"
];
var GH_DOMAINS = [
  "github.com",
  "github.io",
  "githubusercontent.com",
  "githubassets.com",
  "github.githubassets.com",
  "ghcr.io",
  "npm.pkg.github.com",
  "containers.pkg.github.com",
  "pkg.github.com"
];

// src/vpngate.js
var VPNGATE_API_URLS = [
  "https://www.vpngate.net/api/iphone/",
  "https://cdn.jsdelivr.net/gh/GeorgeXie2333/vpngate-list-mirror@latest/data/vpngate.csv"
];
var VPNGATE_COUNTRY_META = {
  JP: "日本",
  KR: "韩国",
  US: "美国",
  TW: "台湾",
  HK: "香港",
  SG: "新加坡",
  DE: "德国",
  GB: "英国",
  FR: "法国",
  CA: "加拿大",
  AU: "澳大利亚",
  RU: "俄罗斯",
  IN: "印度",
  TH: "泰国",
  VN: "越南",
  ID: "印尼",
  MY: "马来西亚",
  PH: "菲律宾",
  IT: "意大利",
  ES: "西班牙",
  NL: "荷兰",
  PL: "波兰",
  BR: "巴西",
  AR: "阿根廷",
  UA: "乌克兰"
};
var VPNGATE_DC_HOST_RE = /^(public-vpn-|vpn\d+\.opengw\.net)/i;
var VPNGATE_DC_IP_PREFIXES = ["219.100.37."];
function vgYamlQuote(s) {
  return JSON.stringify(String(s ?? ""));
}
function parseOvpnFields(configText) {
  const text = String(configText || "");
  let host = "";
  let port = 1194;
  let proto = "udp";
  const remoteM = text.match(/^\s*remote\s+(\S+)\s+(\d+)/mi);
  if (remoteM) {
    host = remoteM[1];
    port = Number(remoteM[2]) || 1194;
  }
  const protoM = text.match(/^\s*proto\s+(\w+)/mi);
  if (protoM) proto = String(protoM[1] || "udp").toLowerCase();
  let ca = "";
  const caM = text.match(/<ca>\s*([\s\S]*?)\s*<\/ca>/i);
  if (caM) ca = caM[1].trim();
  return { host, port, proto, ca };
}
function isLikelyDatacenter(hostname, ip) {
  const h = String(hostname || "");
  const ipStr = String(ip || "");
  if (VPNGATE_DC_HOST_RE.test(h)) return true;
  if (VPNGATE_DC_IP_PREFIXES.some((p2) => ipStr.startsWith(p2))) return true;
  return false;
}
function parseVpngateCsv(body) {
  const lines = String(body || "").split(/\r?\n/);
  const kept = [];
  for (const raw of lines) {
    const line = raw.trimEnd();
    if (!line || line.startsWith("*")) continue;
    kept.push(line.startsWith("#") ? line.slice(1) : line);
  }
  if (kept.length < 2) return [];
  const header = kept[0].split(",").map((x) => x.trim());
  const idx = {};
  header.forEach((name, i) => {
    idx[name] = i;
  });
  const need = ["HostName", "IP", "CountryLong", "CountryShort", "OpenVPN_ConfigData_Base64"];
  for (const k of need) if (idx[k] == null) return [];
  const nodes = [];
  for (let i = 1; i < kept.length; i++) {
    const cols = kept[i].split(",");
    if (cols.length < header.length) {
      if (cols.length > idx.OpenVPN_ConfigData_Base64) {
        const head2 = cols.slice(0, idx.OpenVPN_ConfigData_Base64);
        const tail = cols.slice(idx.OpenVPN_ConfigData_Base64).join(",");
        cols.length = 0;
        cols.push(...head2, tail);
      } else continue;
    }
    const get = (name) => String(cols[idx[name]] || "").trim();
    const hostname = get("HostName");
    const ip = get("IP");
    const countryCode = get("CountryShort").toUpperCase();
    const b642 = get("OpenVPN_ConfigData_Base64");
    if (!ip || !countryCode || !b642) continue;
    let configText = "";
    try {
      const bin = atob(b642);
      const bytes = new Uint8Array(bin.length);
      for (let j = 0; j < bin.length; j++) bytes[j] = bin.charCodeAt(j);
      configText = new TextDecoder("utf-8", { fatal: false }).decode(bytes);
    } catch {
      continue;
    }
    const ovpn = parseOvpnFields(configText);
    const server = ovpn.host || ip;
    if (!server || !ovpn.ca) continue;
    nodes.push({
      hostname,
      ip,
      countryCode,
      countryLong: get("CountryLong"),
      ping: Number(get("Ping")) || 0,
      speed: Number(get("Speed")) || 0,
      sessions: Number(get("NumVpnSessions")) || 0,
      server,
      port: ovpn.port,
      proto: ovpn.proto === "tcp" ? "tcp" : "udp",
      ca: ovpn.ca,
      isDc: isLikelyDatacenter(hostname, ip)
    });
  }
  return nodes;
}
async function fetchVpngateRaw() {
  let lastErr = null;
  for (const url of VPNGATE_API_URLS) {
    try {
      const resp = await fetch(url, {
        headers: { "User-Agent": "Mozilla/5.0 (compatible; OperaMasque-Worker/2)", Accept: "text/plain,*/*" }
      });
      if (!resp.ok) {
        lastErr = new Error(`HTTP ${resp.status} from ${url}`);
        continue;
      }
      const text = await resp.text();
      if (!text.includes("HostName") || !text.includes("OpenVPN_ConfigData_Base64")) {
        lastErr = new Error(`invalid CSV from ${url}`);
        continue;
      }
      return text;
    } catch (e) {
      lastErr = e;
    }
  }
  throw lastErr || new Error("VPNGate 列表拉取失败");
}
function buildVpngateClashYaml(nodes, { countries, residentialOnly, limit }) {
  const filtered = nodes.filter((n) => {
    if (countries && countries.size && !countries.has(n.countryCode)) return false;
    if (residentialOnly && n.isDc) return false;
    return true;
  });
  filtered.sort((a, b) => b.speed - a.speed || a.ping - b.ping);
  const perCountryCount = /* @__PURE__ */ new Map();
  const selected = [];
  for (const n of filtered) {
    const c = perCountryCount.get(n.countryCode) || 0;
    if (c >= limit) continue;
    perCountryCount.set(n.countryCode, c + 1);
    selected.push(n);
  }
  const lines = [
    "# VPNGate OpenVPN subscription (auto-generated by Opera-Masque Worker)",
    `# generated_at: ${(/* @__PURE__ */ new Date()).toISOString()}`,
    `# nodes: ${selected.length}`,
    "proxies:"
  ];
  const usedNames = /* @__PURE__ */ new Set();
  for (const n of selected) {
    let name = `VG-${n.countryCode}-${n.ip}`;
    let i = 2;
    while (usedNames.has(name)) name = `VG-${n.countryCode}-${n.ip}-${i++}`;
    usedNames.add(name);
    lines.push(
      `  - name: ${vgYamlQuote(name)}`,
      `    type: openvpn`,
      `    server: ${vgYamlQuote(n.server)}`,
      `    port: ${n.port}`,
      `    proto: ${n.proto}`,
      `    username: "vpn"`,
      `    password: "vpn"`,
      `    udp: ${n.proto === "udp" ? "true" : "false"}`,
      `    ca: |`
    );
    for (const caLine of n.ca.split(/\r?\n/)) lines.push(`      ${caLine}`);
  }
  if (!selected.length) lines.push("  # (no nodes matched filters)");
  lines.push("");
  return lines.join("\n");
}
function parseVpngateQuery(url) {
  const countriesRaw = String(url.searchParams.get("countries") || "").trim();
  const residentialOnly = !["0", "false", "no"].includes(String(url.searchParams.get("residential") || "1").toLowerCase());
  const limit = Math.max(1, Math.min(30, Number(url.searchParams.get("limit") || 8) || 8));
  const countries = new Set(
    countriesRaw ? countriesRaw.split(/[,|+\s]+/).map((x) => x.trim().toUpperCase()).filter(Boolean) : []
  );
  return { countries, residentialOnly, limit };
}
async function handleVpngateRequest(request, ctx) {
  const url = new URL(request.url);
  const opts = parseVpngateQuery(url);
  const cacheKey = new URL("https://vgcache.internal/v1");
  cacheKey.searchParams.set("countries", [...opts.countries].sort().join(","));
  cacheKey.searchParams.set("residential", opts.residentialOnly ? "1" : "0");
  cacheKey.searchParams.set("limit", String(opts.limit));
  let cache = null;
  try {
    cache = typeof caches !== "undefined" && caches.default ? caches.default : null;
  } catch {
    cache = null;
  }
  if (cache) {
    const hit = await cache.match(cacheKey.toString());
    if (hit) return new Response(hit.body, { status: hit.status, headers: hit.headers });
  }
  try {
    const raw = await fetchVpngateRaw();
    const nodes = parseVpngateCsv(raw);
    const yaml = buildVpngateClashYaml(nodes, opts);
    const res = new Response(yaml, {
      status: 200,
      headers: {
        "Content-Type": "text/yaml; charset=utf-8",
        "Cache-Control": "public, max-age=300",
        "X-VPNGate-Nodes": String(nodes.length),
        "X-Content-Type-Options": "nosniff"
      }
    });
    if (cache) {
      const p2 = cache.put(cacheKey.toString(), res.clone());
      if (ctx && typeof ctx.waitUntil === "function") ctx.waitUntil(p2.catch(() => {
      }));
    }
    return res;
  } catch (e) {
    return new Response(`# VPNGate fetch failed
proxies: []
# error: ${String(e?.message || e)}
`, {
      status: 502,
      headers: { "Content-Type": "text/yaml; charset=utf-8", "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" }
    });
  }
}

// src/config.js
var V4 = ["162.159.198.1", "162.159.198.2", "162.159.199.1", "162.159.199.2"];
var V6 = ["2606:4700:103::1", "2606:4700:103::2", "2606:4700:104::1", "2606:4700:104::2"];
var PORTS = [443, 500, 1701, 4500, 4443, 8443, 8095];
var SNI_NODE = ["162.159.198.1", 443];
var RS = "https://raw.githubusercontent.com";
var MRS_BASE = "https://raw.githubusercontent.com/MetaCubeX/meta-rules-dat/meta/geo";
var ICON_BASE = "https://cdn.jsdelivr.net/gh/Koolson/Qure@master/IconSet/Color/";
var G = {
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
var GROUP_ICONS = {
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
var RULESETS = [
  { g: G.DIRECT, u: RS + "/cmliu/ACL4SSR/refs/heads/main/Clash/CFnat.list", lite: true },
  { g: G.DIRECT, u: RS + "/ACL4SSR/ACL4SSR/master/Clash/LocalAreaNetwork.list", lite: true },
  { g: G.BLOCK, u: RS + "/privacy-protection-tools/anti-AD/master/anti-ad-clash.yaml", name: "Anti-AD", behavior: "domain", format: "yaml", ext: "yaml", ad: true, lite: true },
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
var MRS_ITEMS = [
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
var LOC_EMOJI = { 亚洲: "🌏", 欧洲: "🌍", 美洲: "🌎" };
var VALID_POLICIES = /* @__PURE__ */ new Set([...Object.values(G), "DIRECT", "REJECT", "REJECT-DROP", "PASS"]);
var RULE_TYPES = /* @__PURE__ */ new Set([
  "DOMAIN",
  "DOMAIN-SUFFIX",
  "DOMAIN-KEYWORD",
  "DOMAIN-REGEX",
  "DOMAIN-WILDCARD",
  "IP-CIDR",
  "IP-CIDR6",
  "IP-SUFFIX",
  "IP-ASN",
  "SRC-IP-CIDR",
  "SRC-PORT",
  "DST-PORT",
  "PROCESS-NAME",
  "PROCESS-PATH",
  "GEOIP",
  "GEOSITE",
  "RULE-SET",
  "AND",
  "OR",
  "NOT",
  "NETWORK",
  "IN-TYPE",
  "IN-USER",
  "IN-NAME",
  "DSCP",
  "UID"
]);
var yq = (s) => JSON.stringify(String(s));
var p = (a, n = 6) => a.map((x) => " ".repeat(n) + `- ${yq(x)}`).join("\n");
function entryName(ip, port) {
  if (ip.includes(":")) {
    const parts = ip.split(":");
    return `v6-${parts[2]}-${parts[parts.length - 1]}-${port}`;
  }
  return `${ip.split(".").slice(2).join(".")}-${port}`;
}
function mirrorUrl(url, source = "github", prefix = "") {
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
function sanitizeCustomRules(text) {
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
function buildRules(opts = {}) {
  const mode = opts.rulesetMode === "lite" || opts.rulesetMode === "mrs" ? opts.rulesetMode : "full";
  const adblock = opts.adblock !== false;
  const source = opts.ruleSource || "github";
  const prefix = opts.rulePrefix || "";
  const prov = [];
  const rules = [];
  const warnings = [];
  const pushProv = (name, { behavior, format, url, ext }) => {
    prov.push(`  ${name}:
    type: http
    behavior: ${behavior}
    format: ${format}
    interval: 86400
    url: ${mirrorUrl(url, source, prefix)}
    path: ./ruleset/${name}.${ext}`);
    rules.push(`  - RULE-SET,${name},${groupOf(name)}`);
  };
  const groupMap = /* @__PURE__ */ new Map();
  const groupOf = (name) => groupMap.get(name);
  if (mode === "mrs") {
    if (adblock) {
      groupMap.set("Anti-AD", G.BLOCK);
      prov.push(`  Anti-AD:
    type: http
    behavior: domain
    format: yaml
    interval: 86400
    url: ${mirrorUrl(RULESETS[2].u, source, prefix)}
    path: ./ruleset/Anti-AD.yaml`);
      rules.push(`  - RULE-SET,Anti-AD,${G.BLOCK}`);
    }
    for (const m of MRS_ITEMS) {
      groupMap.set(m.name, m.g);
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
      groupMap.set(pn, r.g);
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
function masqueNode(name, ip, port, priv, pub, v4, v6, sni, transport = {}, dialerProxy = null) {
  const srv = ip.includes(":") ? `"${ip}"` : ip;
  const extra = sni ? `
    sni: ${sni}` : "";
  const cc = transport.cc || "bbr3";
  const outerCc = transport.outerCc || "";
  const bbrProfile = transport.bbrProfile || "aggressive";
  const udp = transport.udp !== false;
  const mtu = Number(transport.mtu) || 1280;
  let outer = "";
  if (outerCc) {
    outer = `
    congestion-controller: ${outerCc}`;
    if (outerCc === "bbr") outer += `
    bbr-profile: ${bbrProfile}`;
  }
  const dialer = dialerProxy ? `
    dialer-proxy: ${yq(dialerProxy)}` : "";
  return `  - name: ${yq(name)}
    type: masque
    server: ${srv}
    port: ${port}${extra}
    private-key: ${priv}
    public-key: ${pub}
    ip: ${v4}
    ipv6: ${v6}
    mtu: ${mtu}
    udp: ${udp}
    ip-stack:
      mode: auto
      congestion-controller: ${cc}${outer}${dialer}
    remote-dns-resolve: true
    dns: [1.1.1.1, 2606:4700:4700::1111]`;
}
function buildEntries(warp, sni, transport = {}, warpInner = null) {
  const { privateKey: priv, peerPublicKey: pub, ipv4: v4, ipv6: v6 } = warp;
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
function buildVgProviderBlock(vg, source, prefix) {
  if (!vg.enabled) return "";
  const params = new URLSearchParams();
  if (vg.countries && vg.countries.length) params.set("countries", vg.countries.join(","));
  params.set("residential", vg.residential ? "1" : "0");
  params.set("limit", String(vg.limit || 15));
  if (vg.token) params.set("token", vg.token);
  const base = vg.origin ? `${vg.origin}/api/vpngate` : "/api/vpngate";
  const direct = `${base}?${params.toString()}`;
  void source;
  void prefix;
  const url = yq(direct);
  const proxyLine = vg.useWarp ? `
    proxy: ${yq(G.WARP)}` : "";
  const dialerLine = vg.useWarp ? `
      dialer-proxy: ${yq(G.WARP)}` : "";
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
  const icon = opts.groupIcons && GROUP_ICONS[name] ? `
    icon: ${ICON_BASE}${GROUP_ICONS[name]}` : "";
  const common = type === "select" ? "" : `
    url: http://www.gstatic.com/generate_204
    interval: ${opts.interval || 300}
    tolerance: ${opts.tolerance ?? 50}
    lazy: true`;
  return `  - name: ${yq(name)}
    type: ${type}${icon}${common}
    proxies:
${p(members)}`;
}
function buildConfig({ warp, warpInner = null, opera, sni, transport = {}, opts = {} }) {
  const pretty = opts.prettyNames !== false;
  const groupIcons = opts.groupIcons !== false;
  const ipv6 = opts.ipv6 !== false;
  const mode = opts.mode === "warp" ? "warp" : "mom";
  const { entries, proxies, momEntries, sni: useSni } = buildEntries(warp, sni, transport, mode === "mom" ? warpInner : null);
  const byLoc = {};
  const comboNodes = [];
  for (const land of opera.landings) {
    for (const ent of entries) {
      const name = pretty ? `${LOC_EMOJI[land.loc] || "🌐"} ${land.tag}@${ent}` : `${land.tag}@${ent}`;
      (byLoc[land.loc] ||= []).push(name);
      comboNodes.push(
        `  - {name: ${yq(name)}, type: http, server: ${land.ip}, port: ${land.port}, username: ${yq(opera.username)}, password: ${yq(opera.password)}, tls: true, sni: ${land.host}, skip-cert-verify: false, dialer-proxy: ${yq(ent)}}`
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
  const locDefs = Object.entries(byLoc).map(([loc, tags]) => gm(`${loc}线路`, "url-test", tags, { ...gi, tolerance: 80 })).join("\n\n");
  const { prov, rules, warnings } = buildRules(opts);
  if (vgOn && !opts.origin) warnings.push("未记录站点地址，VPNGate 节点源使用相对路径，请在管理页点一次刷新");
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
  const lead = [...hasMom ? [G.MOM] : [], ...vgOn ? [G.VG] : []];
  groups.push(gm(G.GH, "select", [...lead, G.WARP, G.SELECT, G.AUTO, G.FALLBACK, ...locNames], gi));
  groups.push(gm(G.YT, "select", [...lead, G.WARP, G.SELECT, G.AUTO, G.FALLBACK, ...locNames], gi));
  groups.push(gm(G.NF, "select", [G.SELECT, G.AUTO, G.FALLBACK, ...picks], gi));
  groups.push(gm(G.MEDIA, "select", [G.WARP, ...vgOn ? [G.VG] : [], G.SELECT, G.AUTO, G.FALLBACK, G.DIRECT], gi));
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
  const yaml = `# Opera over Cloudflare WARP (MASQUE)${hasMom ? " + Masque Over Masque" : ""}
# 由 opera-masque-worker 生成于 ${(/* @__PURE__ */ new Date()).toISOString()}
# 模式: ${mode === "mom" ? "MoM 全家桶" : "基础 MASQUE"} · MASQUE SNI: ${useSni}
# Transport: QUIC/H3 · ip-stack.cc=${transport.cc || "bbr3"} · outer=${transport.outerCc || "off"} · bbr-profile=${transport.bbrProfile || "aggressive"} · udp=${transport.udp !== false} · mtu=${transport.mtu || 1280}
#
#   ${locNames.join(" / ") || "亚洲/欧洲/美洲线路"}   本机 -> 外层 MASQUE -> Opera 落地 -> 目标
#   WARP直连                         本机 -> 外层 MASQUE -> 目标
${hasMom ? "#   MasqueOverMasque                 本机 -> WARP直连 -> 内层 MASQUE -> 目标（尝试境外 IP）\n" : ""}${vgOn ? "#   VPNGate家宽                      由 proxy-providers 拉取 /api/vpngate（家宽 OpenVPN）\n" : ""}#
# 接入点 ${entries.length} x 落地 ${opera.landings.length} = 组合 ${combos}
# MoM 节点 ${momEntries.length} · VPNGate ${vgOn ? "已启用" : "未启用"}
# 需要 mihomo Alpha（masque + dialer-proxy）；VPNGate 需 mihomo ≥ 1.19.25（openvpn）

${head(ipv6)}

proxies:
${[...proxies, ...comboNodes].join("\n")}
${vgOn ? buildVgProviderBlock({ enabled: true, useWarp: opts.vgUseWarp !== false, residential: opts.vgResidential !== false, limit: opts.vgLimit, countries: opts.vgCountries, token: opts.vgToken, origin: opts.origin }, opts.ruleSource, opts.rulePrefix) : ""}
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
      landings: opera.landings.length,
      combos,
      momEntries: momEntries.length,
      vgEnabled: vgOn,
      mode
    }
  };
}
function buildShadowrocketLinks(warp, { sni } = {}) {
  const encUri = (v) => encodeURIComponent(String(v ?? "")).replace(/%2C/g, ",");
  const lines = [];
  for (const ip of [...V4, ...V6]) {
    for (const port of PORTS) {
      const host = ip.includes(":") ? `[${ip}]` : ip;
      const name = ip.includes(":") ? `WARP6-${ip.split(":")[2]}-${ip.split(":").pop()}-${port}` : `WARP-${ip.split(".").slice(2).join(".")}-${port}`;
      const params = [
        `publicKey=${encUri(warp.peerPublicKey)}`,
        `privateKey=${encUri(warp.privateKey)}`,
        `ip=${encUri(warp.ipv4 || "")}`,
        `dns=${encUri("1.1.1.1, 8.8.8.8")}`,
        "udp=1",
        "cc=",
        "flag=CDN"
      ].join("&");
      void sni;
      lines.push(`masque://${host}:${port}?${params}#${encUri(name)}`);
    }
  }
  return lines.join("\n") + "\n";
}
function buildUsqueConfig(warp, { sni } = {}) {
  return {
    private_key: warp.privateKey,
    endpoint_pub_key: warp.peerPublicKey,
    ipv4: warp.ipv4,
    ipv6: warp.ipv6,
    sni: normalizeSni(sni) || DEFAULT_SNI
  };
}
function vgCountriesFromSettings(s) {
  const codes = ["JP", "KR", "US", "TW", "HK", "SG", "DE", "GB"];
  const out = [];
  for (const c of codes) if (s[`vg${c}`] !== false) out.push(c);
  return out;
}
var VG_COUNTRY_KEYS = ["JP", "KR", "US", "TW", "HK", "SG", "DE", "GB"];

// src/auth.js
var ITER = 1e5;
var TTL_MS = 7 * 24 * 3600 * 1e3;
async function pbkdf2(password, saltB64, iter = ITER) {
  const salt = Uint8Array.from(atob(saltB64), (c) => c.charCodeAt(0));
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(password), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits({ name: "PBKDF2", salt, iterations: iter, hash: "SHA-256" }, key, 256);
  return b64(bits);
}
async function makeCred(password) {
  const s = new Uint8Array(16);
  crypto.getRandomValues(s);
  const salt = b64(s);
  return {
    salt,
    iter: ITER,
    hash: await pbkdf2(password, salt, ITER),
    updatedAt: (/* @__PURE__ */ new Date()).toISOString()
  };
}
async function checkPassword(cred, password) {
  if (!cred || !cred.hash) return false;
  const h = await pbkdf2(password, cred.salt, cred.iter || ITER);
  return safeEqual(h, cred.hash);
}
var WEAK_PASSWORDS = /* @__PURE__ */ new Set([
  "12345678",
  "123456789",
  "1234567890",
  "password",
  "password1",
  "password123",
  "qwerty123",
  "abc12345",
  "11111111",
  "00000000",
  "admin123",
  "iloveyou",
  "letmein1",
  "welcome1",
  "cloudflare"
]);
function validatePassword(pw) {
  const s = String(pw || "");
  if (s.length < 8) return { ok: false, msg: "密码至少 8 位" };
  if (s.length > 128) return { ok: false, msg: "密码最长 128 位" };
  if (WEAK_PASSWORDS.has(s.toLowerCase())) return { ok: false, msg: "这是常见弱密码，请换一个" };
  if (new Set(s).size < 4) return { ok: false, msg: "密码过于简单（字符种类太少）" };
  return { ok: true, msg: "" };
}
async function hmac(secret, msg) {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(msg));
  return b64(sig).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
async function signToken(cred, neverExpire = true) {
  if (neverExpire) return `0.${await hmac(cred.hash, "0")}`;
  const exp = Date.now() + TTL_MS;
  return `${exp}.${await hmac(cred.hash, String(exp))}`;
}
async function verifyToken(cred, token, neverExpire = true) {
  if (!cred || !cred.hash || !token || !token.includes(".")) return false;
  const i = token.lastIndexOf(".");
  const exp = token.slice(0, i);
  const sig = token.slice(i + 1);
  if (exp === "0") {
    if (!neverExpire) return false;
    return safeEqual(sig, await hmac(cred.hash, "0"));
  }
  if (!/^\d+$/.test(exp) || Number(exp) < Date.now()) return false;
  return safeEqual(sig, await hmac(cred.hash, exp));
}
async function listTokens(env) {
  const raw = await env.KV.get("auth:tokens", "json") || [];
  return Array.isArray(raw) ? raw : [];
}
async function createToken(env, cred, { name = "", days = 0, note = "" } = {}) {
  const tokens = await listTokens(env);
  if (tokens.length >= 20) throw new Error("最多 20 个附加 Token，请先吊销不用的");
  const id = randHex(6);
  const exp = days > 0 ? Date.now() + days * 864e5 : 0;
  const sig = await hmac(cred.hash, `tok:${id}:${exp}`);
  const rec = {
    id,
    name: String(name || "").trim().slice(0, 40) || `Token ${tokens.length + 1}`,
    note: String(note || "").trim().slice(0, 120),
    createdAt: (/* @__PURE__ */ new Date()).toISOString(),
    expiresAt: exp ? new Date(exp).toISOString() : null,
    lastUsedAt: null
  };
  tokens.unshift(rec);
  await env.KV.put("auth:tokens", JSON.stringify(tokens));
  return { record: rec, token: `t${id}.${exp}.${sig}` };
}
async function verifyAnyToken(env, cred, token, neverExpire = true) {
  if (!cred || !cred.hash || !token) return null;
  if (await verifyToken(cred, token, neverExpire)) return { kind: "default", id: null };
  if (!token.startsWith("t")) return null;
  const parts = token.split(".");
  if (parts.length !== 3) return null;
  const id = parts[0].slice(1);
  const exp = parts[1];
  const sig = parts[2];
  if (!/^[0-9a-f]{12}$/.test(id) || !/^\d+$/.test(exp)) return null;
  const tokens = await listTokens(env);
  const rec = tokens.find((t) => t.id === id);
  if (!rec) return null;
  const expectExp = rec.expiresAt ? String(Date.parse(rec.expiresAt)) : "0";
  if (expectExp !== exp) return null;
  if (exp !== "0" && Number(exp) < Date.now()) return null;
  if (!safeEqual(sig, await hmac(cred.hash, `tok:${id}:${exp}`))) return null;
  return { kind: "token", id, rec };
}
async function revokeToken(env, id) {
  const tokens = await listTokens(env);
  const next = tokens.filter((t) => t.id !== id);
  if (next.length === tokens.length) return false;
  await env.KV.put("auth:tokens", JSON.stringify(next));
  return true;
}
async function touchToken(env, id) {
  const tokens = await listTokens(env);
  const rec = tokens.find((t) => t.id === id);
  if (!rec) return;
  const last = rec.lastUsedAt ? Date.parse(rec.lastUsedAt) : 0;
  if (Date.now() - last < 10 * 60 * 1e3) return;
  rec.lastUsedAt = (/* @__PURE__ */ new Date()).toISOString();
  await env.KV.put("auth:tokens", JSON.stringify(tokens));
}
function readCookie(req, name) {
  const raw = req.headers.get("cookie") || "";
  for (const part of raw.split(";")) {
    const [k, ...v] = part.trim().split("=");
    if (k === name) return v.join("=");
  }
  return null;
}
var memLimit = /* @__PURE__ */ new Map();
var MAX_FAIL = 8;
var WINDOW_MS = 15 * 60 * 1e3;
async function loginAllowed(env, ip) {
  const now = Date.now();
  const m = memLimit.get(ip);
  if (m && now - m.start < WINDOW_MS && m.n >= MAX_FAIL) return { ok: false, retry: Math.ceil((WINDOW_MS - (now - m.start)) / 1e3) };
  const n = Number(await env.KV.get(`rl:${ip}`) || 0);
  return n >= MAX_FAIL ? { ok: false, retry: 900 } : { ok: true, retry: 0 };
}
async function registerLoginFailure(env, ip) {
  const now = Date.now();
  const m = memLimit.get(ip);
  if (!m || now - m.start >= WINDOW_MS) memLimit.set(ip, { start: now, n: 1 });
  else m.n += 1;
  if (memLimit.size > 5e3) memLimit.clear();
  const n = Number(await env.KV.get(`rl:${ip}`) || 0);
  await env.KV.put(`rl:${ip}`, String(n + 1), { expirationTtl: 900 });
  return n + 1;
}
async function clearLoginFailures(env, ip) {
  memLimit.delete(ip);
  await env.KV.delete(`rl:${ip}`);
}
function normalizePath(p2) {
  const clean = String(p2 || "").trim().replace(/^\/+|\/+$/g, "");
  if (!clean) return null;
  if (!/^[A-Za-z0-9_-]{1,64}$/.test(clean)) return null;
  const reserved = ["login", "logout", "api", "setup", "favicon.ico"];
  if (reserved.includes(clean.toLowerCase())) return null;
  return clean;
}
var GATE_COOKIE = "om_gate";
function accessPassword(env) {
  return String(env && env.ACCESS_PASSWORD || "").trim();
}
async function accessGateKey(env) {
  const pw = accessPassword(env);
  if (!pw) return "";
  return hmac(pw, "opera-masque-access-gate-v1");
}
async function checkAccess(req, env, url) {
  const pw = accessPassword(env);
  if (!pw) return { required: false, ok: true };
  const key = await accessGateKey(env);
  const cookie = readCookie(req, GATE_COOKIE);
  if (cookie && safeEqual(cookie, key)) return { required: true, ok: true, via: "cookie" };
  const q = url.searchParams.get("pw") || "";
  if (q && safeEqual(q, pw)) return { required: true, ok: true, via: "query" };
  const h = req.headers.get("x-access-password") || "";
  if (h && safeEqual(h, pw)) return { required: true, ok: true, via: "header" };
  return { required: true, ok: false };
}
function gateCookieHeader(key) {
  return `${GATE_COOKIE}=${key}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${30 * 24 * 3600}`;
}

// src/warp.js
var API = "https://api.cloudflareclient.com/v0a4471";
var H = {
  "User-Agent": "WARP for Android",
  "CF-Client-Version": "a-6.35-4471",
  "Content-Type": "application/json; charset=UTF-8"
};
function cfTime() {
  return (/* @__PURE__ */ new Date()).toISOString().replace("Z", "+00:00");
}
async function registerWarp(deviceName = "cf-worker") {
  const headers = { ...H, Accept: "application/json" };
  let reg;
  try {
    reg = await fetch(`${API}/reg`, {
      method: "POST",
      headers,
      body: JSON.stringify({
        key: randB64(32),
        install_id: "",
        fcm_token: "",
        tos: cfTime(),
        model: "PC",
        serial_number: randHex(8),
        os_version: "",
        key_type: "curve25519",
        tunnel_type: "wireguard",
        locale: "en-US"
      })
    });
  } catch (e) {
    throw new Error(`WARP 注册网络错误: ${e?.message || e}（边缘节点访问 api.cloudflareclient.com 可能超时，请重试）`);
  }
  const regBody = await reg.text();
  if (!reg.ok) {
    const isRL = reg.status === 429 || /\b1015\b/i.test(regBody) || /rate\s*limit/i.test(regBody);
    const retry = reg.headers.get("Retry-After") || (isRL ? "30" : "");
    throw new Error(
      isRL ? `WARP 注册限流(${reg.status}/1015)，请等待 ${retry || 30} 秒后再试，勿连续点击` : `WARP 注册失败 ${reg.status}: ${regBody.slice(0, 200)}`
    );
  }
  let acc;
  try {
    acc = JSON.parse(regBody || "{}");
  } catch {
    throw new Error("WARP 注册响应不是合法 JSON");
  }
  if (!acc.id || !acc.token) throw new Error("WARP 注册响应缺少 id/token");
  const kp = await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign", "verify"]);
  const spki = b64(await crypto.subtle.exportKey("spki", kp.publicKey));
  const pkcs8 = b64(await crypto.subtle.exportKey("pkcs8", kp.privateKey));
  const sec1 = pkcs8ToSec1(pkcs8);
  let patch;
  try {
    patch = await fetch(`${API}/reg/${acc.id}`, {
      method: "PATCH",
      headers: { ...headers, Authorization: `Bearer ${acc.token}` },
      body: JSON.stringify({ key: spki, key_type: "secp256r1", tunnel_type: "masque", name: deviceName })
    });
  } catch (e) {
    throw new Error(`MASQUE enroll 网络错误: ${e?.message || e}`);
  }
  const patchBody = await patch.text();
  if (!patch.ok) {
    const isRL = patch.status === 429 || /\b1015\b/i.test(patchBody) || /rate\s*limit/i.test(patchBody);
    throw new Error(
      isRL ? `MASQUE enroll 限流(${patch.status})，请稍后重试` : `MASQUE enroll 失败 ${patch.status}: ${patchBody.slice(0, 200)}`
    );
  }
  let up;
  try {
    up = JSON.parse(patchBody || "{}");
  } catch {
    throw new Error("MASQUE enroll 响应不是合法 JSON");
  }
  const pem = up.config?.peers?.[0]?.public_key || "";
  const peerPub = pem.includes("-----") ? pem.split("\n").filter((l) => l && !l.startsWith("-----")).join("") : pem;
  if (!peerPub) throw new Error("注册成功但响应缺少 peer public_key");
  return {
    deviceId: acc.id,
    token: acc.token,
    privateKey: sec1,
    peerPublicKey: peerPub,
    ipv4: up.config?.interface?.addresses?.v4 || acc.config?.interface?.addresses?.v4,
    ipv6: up.config?.interface?.addresses?.v6 || acc.config?.interface?.addresses?.v6,
    registeredAt: (/* @__PURE__ */ new Date()).toISOString()
  };
}
function tlv2(buf, pos) {
  const tag = buf[pos];
  let len = buf[pos + 1];
  let p2 = pos + 2;
  if (len & 128) {
    const n = len & 127;
    len = 0;
    for (let k = 0; k < n; k++) len = len << 8 | buf[p2 + k];
    p2 += n;
  }
  return [tag, p2, len, p2 + len];
}
function derLen(n) {
  if (n < 128) return [n];
  if (n < 256) return [129, n];
  return [130, n >> 8, n & 255];
}
function pkcs8ToSec1(b64pkcs8) {
  const der = Uint8Array.from(atob(b64pkcs8), (c) => c.charCodeAt(0));
  const tlv = (pos) => tlv2(der, pos);
  let i = tlv(0)[1];
  i = tlv(i)[3];
  i = tlv(i)[3];
  const [tag, start, len] = tlv(i);
  if (tag !== 4) throw new Error("PKCS8 结构不符合预期");
  const inner = der.subarray(start, start + len);
  let j = tlv2(inner, 0)[1];
  j = tlv2(inner, j)[3];
  const [ptag, pstart, plen] = tlv2(inner, j);
  if (ptag !== 4) throw new Error("SEC1 结构不符合预期");
  const rawKey = inner.subarray(pstart, pstart + plen);
  const oid = [6, 8, 42, 134, 72, 206, 61, 3, 1, 7];
  const body = [2, 1, 1, 4, rawKey.length, ...rawKey, 160, oid.length, ...oid];
  const out = [48, ...derLen(body.length), ...body];
  return btoa(String.fromCharCode(...out));
}

// src/md5.js
function md5Hex(str) {
  const msg = new TextEncoder().encode(str);
  const S = [
    7,
    12,
    17,
    22,
    7,
    12,
    17,
    22,
    7,
    12,
    17,
    22,
    7,
    12,
    17,
    22,
    5,
    9,
    14,
    20,
    5,
    9,
    14,
    20,
    5,
    9,
    14,
    20,
    5,
    9,
    14,
    20,
    4,
    11,
    16,
    23,
    4,
    11,
    16,
    23,
    4,
    11,
    16,
    23,
    4,
    11,
    16,
    23,
    6,
    10,
    15,
    21,
    6,
    10,
    15,
    21,
    6,
    10,
    15,
    21,
    6,
    10,
    15,
    21
  ];
  const K = new Uint32Array(64);
  for (let i = 0; i < 64; i++) K[i] = Math.floor(Math.abs(Math.sin(i + 1)) * 4294967296);
  const len = msg.length;
  const withOne = len + 1;
  const padLen = withOne + 8 + 63 & ~63;
  const buf = new Uint8Array(padLen);
  buf.set(msg);
  buf[len] = 128;
  const dv = new DataView(buf.buffer);
  dv.setUint32(padLen - 8, len << 3 >>> 0, true);
  dv.setUint32(padLen - 4, Math.floor(len / 536870912), true);
  let a0 = 1732584193, b0 = 4023233417, c0 = 2562383102, d0 = 271733878;
  const rol = (x, c) => x << c | x >>> 32 - c;
  for (let off = 0; off < padLen; off += 64) {
    const M = new Uint32Array(16);
    for (let i = 0; i < 16; i++) M[i] = dv.getUint32(off + i * 4, true);
    let A = a0, B = b0, C = c0, D = d0;
    for (let i = 0; i < 64; i++) {
      let F, g;
      if (i < 16) {
        F = B & C | ~B & D;
        g = i;
      } else if (i < 32) {
        F = D & B | ~D & C;
        g = (5 * i + 1) % 16;
      } else if (i < 48) {
        F = B ^ C ^ D;
        g = (3 * i + 5) % 16;
      } else {
        F = C ^ (B | ~D);
        g = 7 * i % 16;
      }
      F = F + A + K[i] + M[g] >>> 0;
      A = D;
      D = C;
      C = B;
      B = B + rol(F, S[i]) >>> 0;
    }
    a0 = a0 + A >>> 0;
    b0 = b0 + B >>> 0;
    c0 = c0 + C >>> 0;
    d0 = d0 + D >>> 0;
  }
  const out = new Uint8Array(16);
  const odv = new DataView(out.buffer);
  odv.setUint32(0, a0, true);
  odv.setUint32(4, b0, true);
  odv.setUint32(8, c0, true);
  odv.setUint32(12, d0, true);
  return [...out].map((b) => b.toString(16).padStart(2, "0")).join("");
}

// src/opera.js
var EP = "https://api2.sec-tunnel.com/v4";
var API_USER = "se0316";
var API_PASS = "SILrMEPBmJuhomxWkfm3JalqHX2Eheg1YhlEZiMh8II";
var CLIENT_TYPE = "se0316";
var H2 = {
  "SE-Client-Version": "Stable 114.0.5282.21",
  "SE-Operating-System": "Windows",
  "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/128.0.0.0 Safari/537.36 OPR/114.0.0.0",
  "Content-Type": "application/x-www-form-urlencoded",
  Accept: "application/json"
};
var REGIONS = { AS: "亚洲", EU: "欧洲", AM: "美洲" };
async function digestHash(algo, s) {
  if (/^md5$/i.test(algo)) return md5Hex(s);
  const name = /512/.test(algo) ? "SHA-512" : "SHA-256";
  const d = await crypto.subtle.digest(name, new TextEncoder().encode(s));
  return [...new Uint8Array(d)].map((b) => b.toString(16).padStart(2, "0")).join("");
}
async function sha1Upper(s) {
  const d = await crypto.subtle.digest("SHA-1", new TextEncoder().encode(s));
  return [...new Uint8Array(d)].map((b) => b.toString(16).padStart(2, "0")).join("").toUpperCase();
}
function randHex2(n) {
  const a = new Uint8Array(n);
  crypto.getRandomValues(a);
  return [...a].map((b) => b.toString(16).padStart(2, "0")).join("");
}
var Session = class {
  constructor() {
    this.jar = "";
  }
  _absorb(r) {
    const sc = r.headers.getSetCookie?.() || [];
    if (sc.length) this.jar = sc.map((c) => c.split(";")[0]).join("; ");
  }
  async rpc(path, params) {
    const url = `${EP}/${path}`;
    const body = new URLSearchParams(params).toString();
    const base = () => ({ ...H2, ...this.jar ? { Cookie: this.jar } : {} });
    let r = await fetch(url, { method: "POST", headers: base(), body });
    if (r.status === 401) {
      const wa = r.headers.get("www-authenticate") || "";
      const g = (k) => (wa.match(new RegExp(`${k}="([^"]*)"`)) || [])[1] || "";
      const realm = g("realm");
      const nonce = g("nonce");
      const qop = g("qop");
      const opaque = g("opaque");
      const algo = g("algorithm") || (wa.match(/algorithm=([\w-]+)/) || [])[1] || "MD5";
      const uri = new URL(url).pathname;
      const cnonce = randHex2(8);
      const nc = "00000001";
      const H1 = await digestHash(algo, `${API_USER}:${realm}:${API_PASS}`);
      const H22 = await digestHash(algo, `POST:${uri}`);
      const q2 = qop ? qop.split(",")[0].trim() : "";
      const resp = q2 ? await digestHash(algo, `${H1}:${nonce}:${nc}:${cnonce}:${q2}:${H22}`) : await digestHash(algo, `${H1}:${nonce}:${H22}`);
      let a = `Digest username="${API_USER}", realm="${realm}", nonce="${nonce}", uri="${uri}", response="${resp}", algorithm=${algo}`;
      if (q2) a += `, qop=${q2}, nc=${nc}, cnonce="${cnonce}"`;
      if (opaque) a += `, opaque="${opaque}"`;
      this._absorb(r);
      r = await fetch(url, { method: "POST", headers: { ...base(), Authorization: a }, body });
    }
    this._absorb(r);
    if (!r.ok) throw new Error(`${path} HTTP ${r.status}`);
    const j = await r.json();
    if (j.status && j.status.code !== 0) throw new Error(`${path} code=${j.status.code} ${j.status.message || ""}`);
    return j;
  }
};
async function fetchOpera() {
  const s = new Session();
  const email = `${randHex2(10)}@${CLIENT_TYPE}.best.vpn`;
  await s.rpc("register_subscriber", { email, password: await sha1Upper(email) });
  const dev = await s.rpc("register_device", {
    client_type: CLIENT_TYPE,
    device_hash: randHex2(20).toUpperCase(),
    device_name: "Opera-Browser-Client"
  });
  const deviceId = dev.data?.device_id;
  if (!deviceId) throw new Error("Opera 未返回 device_id");
  const idHash = await sha1Upper(deviceId);
  const gp = await s.rpc("device_generate_password", { device_id: deviceId });
  const password = gp.data?.device_password;
  if (!password) throw new Error("Opera 未返回设备密码");
  const landings = [];
  for (const [code, loc] of Object.entries(REGIONS)) {
    let disc;
    try {
      disc = await s.rpc("discover", { serial_no: idHash, requested_geo: code });
    } catch {
      continue;
    }
    let seq = 0;
    for (const x of disc.data?.ips || []) {
      seq += 1;
      landings.push({
        tag: `${loc}${seq}`,
        loc,
        ip: x.ip,
        port: x.port && x.port[0] || 443,
        host: `${code.toLowerCase()}${seq - 1}.sec-tunnel.com`
      });
    }
  }
  if (!landings.length) throw new Error("Opera 未返回任何可用落地");
  return { username: idHash, password, landings, fetchedAt: (/* @__PURE__ */ new Date()).toISOString() };
}

// src/notify.js
async function sendNotify(settings, event, text) {
  const tasks = [];
  const ts = (/* @__PURE__ */ new Date()).toISOString();
  if (settings?.tgToken && settings?.tgChat) {
    tasks.push(
      fetchWithTimeout(`https://api.telegram.org/bot${settings.tgToken}/sendMessage`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ chat_id: settings.tgChat, text: `[OperaMasque] ${event}
${text}`, disable_web_page_preview: true })
      }, 8e3).catch(() => null)
    );
  }
  if (settings?.webhookUrl) {
    tasks.push(
      fetchWithTimeout(settings.webhookUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json", "User-Agent": "OperaMasque-Worker/2" },
        body: JSON.stringify({ event, text, time: ts })
      }, 8e3).catch(() => null)
    );
  }
  if (!tasks.length) return false;
  await Promise.all(tasks);
  return true;
}
function notifyAsync(env, ctx, settings, event, text) {
  const p2 = sendNotify(settings, event, text).catch(() => {
  });
  if (ctx && typeof ctx.waitUntil === "function") ctx.waitUntil(p2);
  return p2;
}

// src/store.js
var K_WARP = "warp:device";
var K_WARP_INNER = "warp:device:inner";
var K_WARP_CD = "warp:cooldown";
var K_CFG = "config:yaml";
var K_STATE = "state:meta";
var K_ERR = "config:lastError";
var K_CRED = "auth:cred";
var K_SET = "settings";
var K_CLAIM = "auth:claim";
var K_LOCK = "rebuild:lock";
var K_LANDINGS = "opera:landings";
var K_LOGS = "logs:audit";
var K_TOKENS = "auth:tokens";
var TTL_MS2 = 4 * 3600 * 1e3;
var SKEW_MS = 10 * 60 * 1e3;
var DEFAULT_SUB = "sub";
var CC_MODES = ["cubic", "bbr", "bbr3", "reno"];
var BBR_PROFILES = ["standard", "conservative", "aggressive"];
var RULESET_MODES = ["full", "lite", "mrs"];
var RULE_SOURCES = ["github", "jsdelivr", "custom"];
var MAX_AUDIT_LOGS = 120;
var DEFAULT_SETTINGS = {
  subPath: DEFAULT_SUB,
  sniPreset: DEFAULT_SNI,
  sniCustom: "",
  tokenNeverExpire: true,
  ccMode: "bbr3",
  outerCc: "bbr",
  bbrProfile: "aggressive",
  // 运行模式：mom = 基础 MASQUE + MasqueOverMasque + VPNGate；warp = 只保留基础 MASQUE
  mode: "mom",
  // 传输
  ipv6: true,
  udp: true,
  mtu: 1280,
  // VPNGate
  vgEnabled: true,
  vgUseWarp: true,
  vgResidential: true,
  vgLimit: 15,
  vgJP: true,
  vgKR: true,
  vgUS: true,
  vgTW: true,
  vgHK: true,
  vgSG: true,
  vgDE: true,
  vgGB: true,
  vgToken: "",
  // 路由
  rulesetMode: "full",
  adblock: true,
  ruleSource: "github",
  rulePrefix: "",
  customRules: "",
  prettyNames: true,
  groupIcons: true,
  // 订阅
  profileName: "Opera × MASQUE",
  updateInterval: 4,
  quotaGB: 0,
  expireDate: "",
  // 通知
  tgToken: "",
  tgChat: "",
  webhookUrl: "",
  // 用量（可选）
  cfAccountId: "",
  cfApiToken: "",
  // 运行时记录
  siteOrigin: ""
};
function normalizeCc(v) {
  const x = String(v || "").toLowerCase();
  return CC_MODES.includes(x) ? x : "bbr3";
}
function normalizeOuterCc(v) {
  return String(v || "").toLowerCase() === "bbr" ? "bbr" : "";
}
function normalizeBbrProfile(v) {
  const x = String(v || "").toLowerCase();
  return BBR_PROFILES.includes(x) ? x : "aggressive";
}
function resolveTransport(settings) {
  return {
    network: "quic",
    cc: normalizeCc(settings?.ccMode),
    outerCc: normalizeOuterCc(settings?.outerCc),
    bbrProfile: normalizeBbrProfile(settings?.bbrProfile),
    udp: settings?.udp !== false,
    mtu: clampInt(settings?.mtu, 1200, 1500, 1280)
  };
}
function normalizeSettings(raw) {
  const s = raw && typeof raw === "object" ? raw : {};
  const out = { ...DEFAULT_SETTINGS };
  out.subPath = normalizePath(s.subPath) || DEFAULT_SUB;
  const preset = String(s.sniPreset || DEFAULT_SNI);
  out.sniPreset = SNI_PRESETS.some((p2) => p2.value === preset) ? preset : DEFAULT_SNI;
  out.sniCustom = normalizeSni(s.sniCustom) || "";
  out.tokenNeverExpire = s.tokenNeverExpire !== false;
  out.ccMode = normalizeCc(s.ccMode);
  out.outerCc = Object.prototype.hasOwnProperty.call(s, "outerCc") ? normalizeOuterCc(s.outerCc) : "bbr";
  out.bbrProfile = normalizeBbrProfile(s.bbrProfile);
  out.mode = s.mode === "warp" ? "warp" : "mom";
  out.ipv6 = s.ipv6 !== false;
  out.udp = s.udp !== false;
  out.mtu = clampInt(s.mtu, 1200, 1500, 1280);
  out.vgEnabled = s.vgEnabled !== false;
  out.vgUseWarp = s.vgUseWarp !== false;
  out.vgResidential = s.vgResidential !== false;
  out.vgLimit = clampInt(s.vgLimit, 1, 30, 15);
  for (const c of VG_COUNTRY_KEYS) out[`vg${c}`] = s[`vg${c}`] !== false;
  out.vgToken = /^[0-9a-f]{24,64}$/.test(String(s.vgToken || "")) ? String(s.vgToken) : "";
  out.rulesetMode = RULESET_MODES.includes(s.rulesetMode) ? s.rulesetMode : "full";
  out.adblock = s.adblock !== false;
  out.ruleSource = RULE_SOURCES.includes(s.ruleSource) ? s.ruleSource : "github";
  out.rulePrefix = String(s.rulePrefix || "").trim().slice(0, 200);
  if (out.rulePrefix && !/^https:\/\//i.test(out.rulePrefix)) out.rulePrefix = "";
  out.customRules = String(s.customRules || "").slice(0, 4e3);
  out.prettyNames = s.prettyNames !== false;
  out.groupIcons = s.groupIcons !== false;
  out.profileName = String(s.profileName || DEFAULT_SETTINGS.profileName).trim().slice(0, 40) || DEFAULT_SETTINGS.profileName;
  out.updateInterval = clampInt(s.updateInterval, 1, 168, 4);
  out.quotaGB = clampInt(s.quotaGB, 0, 1e5, 0);
  out.expireDate = /^\d{4}-\d{2}-\d{2}$/.test(String(s.expireDate || "")) ? String(s.expireDate) : "";
  out.tgToken = String(s.tgToken || "").trim().slice(0, 120);
  out.tgChat = String(s.tgChat || "").trim().slice(0, 40);
  out.webhookUrl = /^https:\/\//i.test(String(s.webhookUrl || "")) ? String(s.webhookUrl).trim().slice(0, 300) : "";
  out.cfAccountId = /^[0-9a-f]{32}$/i.test(String(s.cfAccountId || "")) ? String(s.cfAccountId) : "";
  out.cfApiToken = String(s.cfApiToken || "").trim().slice(0, 200);
  out.siteOrigin = /^https:\/\/[^/]+$/i.test(String(s.siteOrigin || "")) ? String(s.siteOrigin) : "";
  return out;
}
async function getSettings(env) {
  const raw = await env.KV.get(K_SET, "json");
  return normalizeSettings(raw || {});
}
async function saveSettings(env, next) {
  const normalized = normalizeSettings(next);
  await env.KV.put(K_SET, JSON.stringify(normalized));
  return normalized;
}
async function patchSettings(env, patch) {
  const cur = await getSettings(env);
  return saveSettings(env, { ...cur, ...patch });
}
async function addLog(env, type, msg, level = "info") {
  try {
    const arr = await env.KV.get(K_LOGS, "json") || [];
    const list = Array.isArray(arr) ? arr : [];
    list.unshift({ t: (/* @__PURE__ */ new Date()).toISOString(), type, level, msg: String(msg).slice(0, 300) });
    if (list.length > MAX_AUDIT_LOGS) list.length = MAX_AUDIT_LOGS;
    await env.KV.put(K_LOGS, JSON.stringify(list));
  } catch {
  }
}
async function getLogs(env) {
  const arr = await env.KV.get(K_LOGS, "json");
  return Array.isArray(arr) ? arr : [];
}
async function getWarpCached(env) {
  const cached = await env.KV.get(K_WARP, "json");
  if (cached && cached.privateKey) return cached;
  throw new Error("尚未注册 WARP 设备。请到管理页点击「注册 WARP」；订阅拉取不会自动注册。");
}
async function registerWarpToKv(env, name = "cf-worker") {
  const cool = await env.KV.get(K_WARP_CD);
  if (cool) {
    const left = Math.max(0, Math.ceil((Number(cool) - Date.now()) / 1e3));
    if (left > 0) throw new Error(`WARP 注册冷却中，请 ${left} 秒后再试`);
  }
  try {
    const w = await registerWarp(name);
    await env.KV.put(K_WARP, JSON.stringify(w));
    await env.KV.delete(K_WARP_CD);
    return w;
  } catch (e) {
    const msg = String(e?.message || e);
    if (/限流|1015|429|冷却/.test(msg)) {
      await env.KV.put(K_WARP_CD, String(Date.now() + 35e3), { expirationTtl: 60 });
    }
    throw e;
  }
}
async function registerInnerToKv(env) {
  const cool = await env.KV.get(K_WARP_CD);
  if (cool) {
    const left = Math.max(0, Math.ceil((Number(cool) - Date.now()) / 1e3));
    if (left > 0) throw new Error(`WARP 注册冷却中，请 ${left} 秒后再试`);
  }
  try {
    const w = await registerWarp("cf-worker-inner");
    await env.KV.put(K_WARP_INNER, JSON.stringify(w));
    await env.KV.delete(K_WARP_CD);
    return w;
  } catch (e) {
    const msg = String(e?.message || e);
    if (/限流|1015|429|冷却/.test(msg)) {
      await env.KV.put(K_WARP_CD, String(Date.now() + 35e3), { expirationTtl: 60 });
    }
    throw e;
  }
}
async function rebuild(env, { ctx = null, origin = "", trigger = "manual" } = {}) {
  const settings = await getSettings(env);
  const warnings = [];
  if (origin && settings.siteOrigin !== origin) {
    settings.siteOrigin = origin;
  }
  if (settings.mode === "mom" && settings.vgEnabled && !settings.vgToken) {
    settings.vgToken = randHex(16);
  }
  await saveSettings(env, settings);
  try {
    const warp = await getWarpCached(env);
    const warpInner = settings.mode === "mom" ? await env.KV.get(K_WARP_INNER, "json") : null;
    if (settings.mode === "mom" && (!warpInner || !warpInner.privateKey)) {
      warnings.push("尚未注册内层 WARP（MasqueOverMasque 节点已跳过）");
    }
    let opera;
    try {
      opera = await fetchOpera();
      await env.KV.put(K_LANDINGS, JSON.stringify(opera));
    } catch (e) {
      const cached = await env.KV.get(K_LANDINGS, "json");
      if (cached && Array.isArray(cached.landings) && cached.landings.length) {
        opera = cached;
        warnings.push(`Opera 落地刷新失败，已沿用缓存（${new Date(cached.fetchedAt || 0).toISOString().slice(0, 16)}）：${String(e?.message || e)}`);
      } else {
        throw e;
      }
    }
    const sni = resolveSni(settings);
    const transport = resolveTransport(settings);
    const opts = {
      mode: settings.mode,
      ipv6: settings.ipv6,
      prettyNames: settings.prettyNames,
      groupIcons: settings.groupIcons,
      rulesetMode: settings.rulesetMode,
      adblock: settings.adblock,
      ruleSource: settings.ruleSource,
      rulePrefix: settings.rulePrefix,
      customRules: settings.customRules,
      vgEnabled: settings.mode === "mom" && settings.vgEnabled,
      vgUseWarp: settings.vgUseWarp,
      vgResidential: settings.vgResidential,
      vgLimit: settings.vgLimit,
      vgCountries: vgCountriesFromSettings(settings),
      vgToken: settings.vgToken,
      origin: settings.siteOrigin
    };
    const built = buildConfig({ warp, warpInner, opera, sni, transport, opts });
    warnings.push(...built.warnings);
    const now = Date.now();
    const state = {
      version: VERSION,
      mode: settings.mode,
      updatedAt: new Date(now).toISOString(),
      expiresAt: new Date(now + TTL_MS2).toISOString(),
      stats: built.stats,
      sni,
      transport: {
        network: "quic",
        ccMode: transport.cc,
        outerCc: transport.outerCc || "off",
        bbrProfile: transport.bbrProfile,
        udp: transport.udp,
        mtu: transport.mtu
      },
      warp: { deviceId: warp.deviceId, ipv4: warp.ipv4, ipv6: warp.ipv6, registeredAt: warp.registeredAt },
      hasInner: !!(warpInner && warpInner.privateKey),
      operaCached: warnings.some((w) => w.includes("Opera 落地刷新失败")),
      rulesetMode: settings.rulesetMode,
      warnings,
      trigger
    };
    await env.KV.put(K_CFG, built.yaml);
    await env.KV.put(K_STATE, JSON.stringify(state));
    await env.KV.delete(K_ERR);
    return state;
  } catch (e) {
    const msg = String(e?.message || e);
    await env.KV.put(K_ERR, JSON.stringify({ at: (/* @__PURE__ */ new Date()).toISOString(), message: msg, trigger }));
    await addLog(env, "rebuild", `重建失败：${msg}`, "error");
    notifyAsync(env, ctx, settings, "重建失败", `触发方式：${trigger}
原因：${msg}`);
    throw e;
  }
}
function isFresh(state) {
  if (!state || !state.expiresAt) return false;
  return Date.parse(state.expiresAt) - SKEW_MS > Date.now();
}
async function ensureConfig(env, { ctx = null, origin = "" } = {}) {
  const state = await env.KV.get(K_STATE, "json");
  const yaml = await env.KV.get(K_CFG);
  if (yaml && isFresh(state)) {
    if (origin) {
      const settings = await getSettings(env);
      if (settings.siteOrigin !== origin) {
        settings.siteOrigin = origin;
        await saveSettings(env, settings);
      }
    }
    return yaml;
  }
  const warp = await env.KV.get(K_WARP, "json");
  if (!warp || !warp.privateKey) return null;
  const lock = await env.KV.get(K_LOCK);
  if (lock && Date.now() - Number(lock) < 9e4) {
    return yaml || null;
  }
  await env.KV.put(K_LOCK, String(Date.now()), { expirationTtl: 120 });
  try {
    await rebuild(env, { ctx, origin, trigger: "auto" });
    return await env.KV.get(K_CFG);
  } catch {
    return yaml || null;
  }
}

// src/diagnose.js
async function checkEch(host) {
  const h = String(host || "").replace(/:\d+$/, "").toLowerCase();
  if (!h || h === "localhost" || /^\d+\.\d+\.\d+\.\d+$/.test(h)) {
    return { status: "info", detail: "当前地址不支持 ECH 检测" };
  }
  try {
    const res = await fetchWithTimeout(
      `https://cloudflare-dns.com/dns-query?name=${encodeURIComponent(h)}&type=HTTPS`,
      { headers: { accept: "application/dns-json" } },
      6e3
    );
    if (!res.ok) return { status: "info", detail: `DoH 查询返回 HTTP ${res.status}` };
    const text = await res.text();
    let j;
    try {
      j = JSON.parse(text);
    } catch {
      return { status: "info", detail: "DoH 返回非 JSON" };
    }
    const answers = (j.Answer || []).map((x) => String(x.data || "")).join(" ");
    if (/ech=/i.test(answers)) {
      return { status: "ok", detail: "HTTPS 记录已包含 ech 配置：支持 ECH 的浏览器（配合 DoH）会自动加密 ClientHello" };
    }
    if (answers) {
      return { status: "info", detail: "有 HTTPS 记录但没有 ech：自定义域可在 Cloudflare SSL/TLS → 边缘证书 开启 ECH；*.workers.dev 不支持" };
    }
    return { status: "info", detail: "未查询到 HTTPS 记录：*.workers.dev 或未开 ECH 的自定义域属正常；ECH 不影响 MASQUE 隧道" };
  } catch (e) {
    return { status: "info", detail: `ECH 检测失败：${String(e?.message || e)}` };
  }
}
async function runDiagnose(env, { host } = {}) {
  const items = [];
  const add = (name, status, detail) => items.push({ name, status, detail });
  if (!env || !env.KV) {
    add("KV 绑定", "fail", "未绑定名为 KV 的 KV 命名空间");
    return items;
  }
  add("KV 绑定", "ok", "KV 命名空间可访问");
  const [cred, warp, warpInner, cfg, state, lastErr, landings, settings, tokens] = await Promise.all([
    env.KV.get(K_CRED, "json"),
    env.KV.get(K_WARP, "json"),
    env.KV.get(K_WARP_INNER, "json"),
    env.KV.get(K_CFG),
    env.KV.get(K_STATE, "json"),
    env.KV.get(K_ERR, "json"),
    env.KV.get(K_LANDINGS, "json"),
    getSettings(env),
    env.KV.get(K_TOKENS, "json")
  ]);
  add("管理密码", cred && cred.hash ? "ok" : "fail", cred && cred.hash ? `已设置（更新于 ${cred.updatedAt || "未知"}）` : "尚未初始化密码");
  add(
    "外层 WARP 设备",
    warp && warp.privateKey ? "ok" : "fail",
    warp && warp.privateKey ? `${warp.ipv4 || "-"} · 注册于 ${String(warp.registeredAt || "").slice(0, 16).replace("T", " ")}` : "尚未注册，请到概览页注册"
  );
  if (settings.mode === "mom") {
    add(
      "内层 WARP（MoM）",
      warpInner && warpInner.privateKey ? "ok" : "warn",
      warpInner && warpInner.privateKey ? `${warpInner.ipv4 || "-"} · 已就绪` : "未注册内层 WARP，订阅里会跳过 MasqueOverMasque 节点"
    );
  }
  add(
    "订阅配置缓存",
    cfg ? isFresh(state) ? "ok" : "warn" : "warn",
    cfg ? `${(cfg.length / 1024).toFixed(0)} KB · ${isFresh(state) ? "有效" : "已过期，下次拉取时自动重建"}` : "尚未生成，请点「刷新订阅」"
  );
  add(
    "最近重建",
    lastErr ? "fail" : state ? "ok" : "warn",
    lastErr ? `失败于 ${lastErr.at}（${lastErr.trigger || "manual"}）：${lastErr.message}` : state ? `成功于 ${state.updatedAt} · ${state.stats?.combos ?? "?"} 组合节点` : "暂无记录"
  );
  add(
    "Opera 落地缓存",
    landings && Array.isArray(landings.landings) && landings.landings.length ? state && state.operaCached ? "warn" : "ok" : "warn",
    landings && Array.isArray(landings.landings) && landings.landings.length ? `${landings.landings.length} 个落地 · 抓取于 ${String(landings.fetchedAt || "").slice(0, 16).replace("T", " ")}` : "还没有落地缓存：刷新订阅时会注册 Opera 临时账号并抓取"
  );
  add("附加 Token", "ok", `已启用 ${Array.isArray(tokens) ? tokens.length : 0} 个（上限 20）`);
  if (settings.mode === "mom" && settings.vgEnabled) {
    add(
      "VPNGate 节点源",
      settings.vgToken && settings.siteOrigin ? "ok" : "warn",
      settings.vgToken && settings.siteOrigin ? `已启用，内部 Token 已生成 · 来源 ${settings.siteOrigin}` : "缺少内部 Token 或站点地址，请到「路由」页保存一次 VPNGate 设置并刷新订阅"
    );
  }
  const ech = await checkEch(host);
  add("面板域名 ECH", ech.status, ech.detail);
  add("版本", "ok", `opera-masque-worker v${VERSION}`);
  return items;
}

// src/ui.js
var CSS = `/* ============================================================
   Opera × MASQUE · Aurora Glass 主题
   浅色/深色壁纸由 build.mjs 在构建时以内联 data URI 注入。
   ============================================================ */
:root{
  --wall:url("data:image/jpeg;base64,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9aQjjvSEQMnNM24FWWGajK/jTKTIORTgacy+1NIxQMeh9alQjNVwSKljPzAnnikwN5h3ph9+alIphHevPBERFJjNPIwPem4xQMaabjvUh6cdDSdqYERpQccU489BTSKBDwaU9MVGGxTweKBhzikpT0pKAAHFB96SgmgY7PagGm0ufagB2admo8inA0APyailt45OcbW9RUg6UUAm1sUpLeSPnG4eq1FWlmo5IY35K4PqKVuxqqncpBsU8NTntnX7vzD261Fjt39KObuVZPYlzn8acOnv6VCCQaeGqkyXEk68g0Y55poanZB9/emSHXoKT0HFKSP896MgY4zTEA4x70rDikJ49KO3tSYxCPz9KcrEe9CkE80u386hou44qrY96jZKORTww79PWpsO9iHFOFSFNwytRlSDSsVccDjFSBuKh5pwPrQJonV6eGz3qAN+Apwb8qDNxLAanZqDdTg2RTIcSXPNGaYppc0ybDjSGm5pCaLjSFPNMIpc0UikRsMmmMOalI7UjAYpFpkWOKaRzmpCKaRSKTGY4prJmn4oFBVyFkpMYNTkUxkoKTIsc+lGOcDmnkE9eT70mKB3EDY96kBHFR457n3p2cdPwpiY4rnmm4x2pwbNLigVyPFJjmnkUnekO43bSYp5FGKB3IyDSd6kYUwjFMApOlHejNUmJoVaU03OKXNUmS0BFFL1pK0TIaFFKDgZplKDV3IY8Ek+5p4PqKizTs07isTK3qakWTLZP5VWDVID+dMlom6jmm4oU+9OBFJq4bETxA8j8qiIweatGmsgce9LYe5Xo4pXQqcGm0AOGKXtTQcU7NABj1phFP5NB4FADOtJTjScYppiGmilopiCjFFLQAlLSGloAKKKKAFBpRTaWkId2pAKKWgBDS0UZpAKDRSck0tIBRTqbSikwHUUgNLUgKOlHUUUopAFFFGaAFoFFFIAzS9aSlFIYUopKKAFoopRQAppKWkoASil70dqAEoo70c0ABpM0tJQAGkpaKBCAUtHQUUwCkNLSUAJRzS0GgQlFBpaYCUUUUAFFFFABSGlzRTEIaTvTqCKAGilNJ3pTTASjtRRQIQ0lLRimA00U7FNpjEooNFO4CHmilxRimMSlxQaKYBRilooAQjiozUhNNYZoLQw0UtJSKEpc0dKaaBgfakJyemPalIpp6UxMShhgA5HIopDVIkYaQ4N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");
  --overlay:linear-gradient(180deg,rgba(250,250,255,.50) 0%,rgba(246,247,252,.66) 55%,rgba(244,245,251,.78) 100%);
  --bg:#f3f4fa;
  --glass:rgba(255,255,255,.62);
  --glass-strong:rgba(255,255,255,.80);
  --glass-soft:rgba(255,255,255,.42);
  --glass-border:rgba(255,255,255,.78);
  --surface:rgba(255,255,255,.86);
  --surface-2:rgba(255,255,255,.46);
  --line:rgba(23,28,48,.09);
  --line-soft:rgba(23,28,48,.06);
  --text:#12141f;
  --text-2:#4a5164;
  --text-3:#7d8599;
  --accent:#5b5bd6;
  --accent-2:#8b5cf6;
  --accent-hover:#4d4bd0;
  --accent-soft:rgba(99,102,241,.12);
  --accent-text:#4a47c9;
  --grad:linear-gradient(135deg,#6366f1 0%,#8b5cf6 55%,#d946ef 100%);
  --grad-soft:linear-gradient(135deg,rgba(99,102,241,.16),rgba(168,85,247,.14));
  --ok:#0d9b6c;--ok-soft:rgba(16,185,129,.13);
  --warn:#b45309;--warn-soft:rgba(245,158,11,.15);
  --err:#dc2626;--err-soft:rgba(239,68,68,.11);
  --radius:24px;--radius-s:13px;
  --shadow:0 1px 2px rgba(23,30,70,.04),0 18px 40px -22px rgba(40,52,120,.28);
  --shadow-lg:0 30px 80px -30px rgba(35,45,110,.38);
  --ring:0 0 0 4px rgba(99,102,241,.16);
  --sidebar:256px;
  --font:-apple-system,BlinkMacSystemFont,"Segoe UI Variable Text","Segoe UI","PingFang SC","Hiragino Sans GB","Microsoft YaHei UI","Microsoft YaHei","Noto Sans SC",sans-serif;
  --mono:ui-monospace,"SF Mono",SFMono-Regular,Menlo,Consolas,"Liberation Mono",monospace;
}
:root[data-theme=dark]{
  --wall:url("data:image/jpeg;base64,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");
  --overlay:linear-gradient(180deg,rgba(5,6,16,.40) 0%,rgba(6,7,18,.58) 50%,rgba(5,6,14,.74) 100%);
  --bg:#06070f;
  --glass:rgba(17,19,36,.56);
  --glass-strong:rgba(19,21,40,.78);
  --glass-soft:rgba(255,255,255,.045);
  --glass-border:rgba(255,255,255,.10);
  --surface:rgba(22,24,44,.72);
  --surface-2:rgba(255,255,255,.055);
  --line:rgba(255,255,255,.10);
  --line-soft:rgba(255,255,255,.065);
  --text:#f1f3fb;
  --text-2:#b8c0d8;
  --text-3:#838ca6;
  --accent:#9a9cff;
  --accent-2:#c48bff;
  --accent-hover:#adaeff;
  --accent-soft:rgba(139,140,248,.16);
  --accent-text:#d4d5ff;
  --grad:linear-gradient(135deg,#7c7ff5 0%,#a274f7 55%,#e06ef0 100%);
  --grad-soft:linear-gradient(135deg,rgba(124,127,245,.22),rgba(192,132,252,.16));
  --ok:#3ddc97;--ok-soft:rgba(52,211,153,.14);
  --warn:#fbbf24;--warn-soft:rgba(251,191,36,.14);
  --err:#fb8080;--err-soft:rgba(248,113,113,.14);
  --shadow:0 1px 1px rgba(0,0,0,.25),0 22px 50px -26px rgba(0,0,0,.7);
  --shadow-lg:0 36px 90px -30px rgba(0,0,0,.8);
  --ring:0 0 0 4px rgba(139,140,248,.22);
}
*{box-sizing:border-box}
html,body{margin:0}
html{scroll-behavior:smooth}
body{
  font-family:var(--font);color:var(--text);font-size:14px;line-height:1.55;
  -webkit-font-smoothing:antialiased;text-rendering:optimizeLegibility;
  background:var(--overlay),var(--wall) center center/cover no-repeat fixed;
  background-color:var(--bg);
  min-height:100vh;
}
a{color:inherit}
button{font-family:inherit}
svg{display:block}
.muted{color:var(--text-3)}
.mono{font-family:var(--mono)}
.hide{display:none!important}
::selection{background:rgba(124,127,245,.28)}
::-webkit-scrollbar{width:10px;height:10px}
::-webkit-scrollbar-thumb{background:rgba(120,128,165,.32);border-radius:99px;border:3px solid transparent;background-clip:content-box}
::-webkit-scrollbar-track{background:transparent}

/* ---------- 布局 ---------- */
.app{display:grid;grid-template-columns:var(--sidebar) minmax(0,1fr);min-height:100vh}
.side{
  position:sticky;top:0;height:100vh;padding:24px 16px 16px;display:flex;flex-direction:column;gap:4px;
  background:var(--glass-strong);-webkit-backdrop-filter:blur(30px) saturate(1.6);backdrop-filter:blur(30px) saturate(1.6);
  border-right:1px solid var(--glass-border);
  box-shadow:1px 0 0 rgba(255,255,255,.25) inset;
}
.brand{display:flex;align-items:center;gap:12px;padding:2px 8px 22px}
.brand-mark{
  width:38px;height:38px;border-radius:13px;flex:none;display:grid;place-items:center;
  background:var(--grad);color:#fff;font-weight:750;font-size:17px;letter-spacing:-.5px;
  box-shadow:0 8px 22px -8px rgba(108,92,231,.75),inset 0 1px 0 rgba(255,255,255,.35);
}
.brand-name{font-weight:700;font-size:15.5px;letter-spacing:.12em;line-height:1.2}
.brand-sub{font-size:11.5px;color:var(--text-3);margin-top:2px;letter-spacing:.02em}
.nav{display:flex;flex-direction:column;gap:4px}
.nav a{
  display:flex;align-items:center;gap:11px;padding:10px 12px;border-radius:14px;color:var(--text-2);text-decoration:none;
  font-weight:550;font-size:13.5px;transition:background .16s,color .16s,box-shadow .16s,transform .16s;
}
.nav a svg{width:18px;height:18px;flex:none;opacity:.9}
.nav a:hover{background:var(--surface-2);color:var(--text)}
.nav a.on{
  background:var(--grad-soft);color:var(--accent-text);font-weight:650;
  box-shadow:inset 0 0 0 1px rgba(124,127,245,.26),0 10px 22px -16px rgba(99,102,241,.7);
}
.nav a.on svg{opacity:1}
.side-foot{margin-top:auto;display:flex;flex-direction:column;gap:2px;padding-top:12px;border-top:1px solid var(--line-soft)}
.side-foot button{
  display:flex;align-items:center;gap:11px;padding:9px 12px;border:0;background:transparent;color:var(--text-2);
  border-radius:12px;font-size:13px;font-weight:550;cursor:pointer;text-align:left;width:100%;transition:background .16s,color .16s;
}
.side-foot button:hover{background:var(--surface-2);color:var(--text)}
.side-foot button svg{width:17px;height:17px;flex:none}
.ver{padding:10px 12px 2px;font-size:11.5px;color:var(--text-3);letter-spacing:.01em}
.main{padding:34px 44px 84px;max-width:1200px;width:100%;margin:0 auto;min-width:0}
.topbar{display:none}
.cols{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:0 18px;align-items:start}
.cols > .card{margin-top:16px}
.cols > div > .card:first-child{margin-top:16px}

/* ---------- 标题 Hero ---------- */
.page-head{
  display:flex;align-items:center;justify-content:space-between;gap:16px;margin-bottom:18px;
  padding:22px 26px;border-radius:26px;
  background:linear-gradient(120deg,var(--glass-strong) 0%,var(--glass) 55%,var(--glass-soft) 100%);
  border:1px solid var(--glass-border);box-shadow:var(--shadow);
  -webkit-backdrop-filter:blur(26px) saturate(1.5);backdrop-filter:blur(26px) saturate(1.5);
  position:relative;overflow:hidden;
}
.page-head::after{
  content:"";position:absolute;right:-60px;top:-90px;width:260px;height:260px;border-radius:50%;
  background:radial-gradient(circle at 30% 30%,rgba(139,92,246,.30),rgba(99,102,241,.10) 45%,transparent 70%);
  pointer-events:none;
}
.page-head > *{position:relative;z-index:1}
.page-head h1{margin:0;font-size:26px;font-weight:700;letter-spacing:-.025em;line-height:1.15}
.page-head .sub{font-size:13px;color:var(--text-2);margin-top:5px;opacity:.85}
.head-r{display:flex;align-items:center;gap:8px;flex-wrap:wrap;justify-content:flex-end}

/* ---------- 通用组件 ---------- */
.pill{
  display:inline-flex;align-items:center;gap:7px;padding:6px 13px;border-radius:999px;font-size:12.5px;font-weight:600;
  background:var(--glass-strong);color:var(--text-2);border:1px solid var(--glass-border);
}
.pill i{width:7px;height:7px;border-radius:50%;background:currentColor;display:block}
.pill.ok{background:var(--ok-soft);color:var(--ok);border-color:transparent}
.pill.ok i{box-shadow:0 0 0 4px rgba(16,185,129,.18);animation:pulse 2.2s ease-in-out infinite}
.pill.warn{background:var(--warn-soft);color:var(--warn);border-color:transparent}
.pill.err{background:var(--err-soft);color:var(--err);border-color:transparent}
@keyframes pulse{0%,100%{box-shadow:0 0 0 3px rgba(16,185,129,.20)}50%{box-shadow:0 0 0 6px rgba(16,185,129,.05)}}

.card{
  background:var(--glass);
  -webkit-backdrop-filter:blur(26px) saturate(1.55);backdrop-filter:blur(26px) saturate(1.55);
  border:1px solid var(--glass-border);border-radius:var(--radius);box-shadow:var(--shadow);
  padding:22px 24px;margin-top:16px;position:relative;
  animation:rise .32s cubic-bezier(.2,.7,.2,1) both;
}
@keyframes rise{from{opacity:0;transform:translateY(6px)}to{opacity:1;transform:none}}
.card.alert{border-color:rgba(239,68,68,.38);background:var(--err-soft)}
.card-h{display:flex;align-items:flex-start;justify-content:space-between;gap:12px;margin-bottom:12px}
.card-t{font-weight:650;font-size:15.5px;letter-spacing:-.01em}
.card-d{font-size:12.5px;color:var(--text-2);opacity:.82;margin-top:3px;line-height:1.6}
.card-h + .card-b{padding-top:2px}
.grid{display:grid;gap:14px}
.stats{grid-template-columns:repeat(4,minmax(0,1fr));margin-bottom:2px}
.stat{
  background:var(--glass);-webkit-backdrop-filter:blur(26px) saturate(1.55);backdrop-filter:blur(26px) saturate(1.55);
  border:1px solid var(--glass-border);border-radius:22px;padding:18px 18px 16px;box-shadow:var(--shadow);min-width:0;
  position:relative;overflow:hidden;transition:transform .2s,box-shadow .2s;
  animation:rise .34s cubic-bezier(.2,.7,.2,1) both;
}
.stat:hover{transform:translateY(-2px);box-shadow:var(--shadow-lg)}
.stat::before{content:"";position:absolute;right:-30px;top:-40px;width:120px;height:120px;border-radius:50%;opacity:.55;pointer-events:none}
.stat:nth-child(1)::before{background:radial-gradient(circle,rgba(99,102,241,.32),transparent 68%)}
.stat:nth-child(2)::before{background:radial-gradient(circle,rgba(168,85,247,.30),transparent 68%)}
.stat:nth-child(3)::before{background:radial-gradient(circle,rgba(14,165,233,.28),transparent 68%)}
.stat:nth-child(4)::before{background:radial-gradient(circle,rgba(236,72,153,.26),transparent 68%)}
.stat .k{font-size:12.5px;color:var(--text-2);opacity:.85;display:flex;align-items:center;gap:7px}
.stat .k .stat-ico{
  width:26px;height:26px;border-radius:9px;display:grid;place-items:center;flex:none;color:#fff;
  box-shadow:0 6px 14px -6px rgba(80,80,200,.55);
}
.stat-ico svg{width:14px;height:14px}
.stat:nth-child(1) .stat-ico{background:linear-gradient(135deg,#6366f1,#818cf8)}
.stat:nth-child(2) .stat-ico{background:linear-gradient(135deg,#9333ea,#c084fc)}
.stat:nth-child(3) .stat-ico{background:linear-gradient(135deg,#0284c7,#38bdf8)}
.stat:nth-child(4) .stat-ico{background:linear-gradient(135deg,#db2777,#f472b6)}
.stat .v{font-size:28px;font-weight:720;letter-spacing:-.03em;margin-top:10px;font-variant-numeric:tabular-nums;line-height:1.1;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.stat .s{font-size:12px;color:var(--text-3);margin-top:5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}

.btn{
  display:inline-flex;align-items:center;justify-content:center;gap:7px;height:38px;padding:0 15px;border-radius:12px;
  border:1px solid var(--glass-border);background:var(--glass-strong);color:var(--text);font-weight:600;font-size:13px;
  cursor:pointer;transition:transform .14s,box-shadow .14s,background .14s,opacity .14s,border-color .14s;
  white-space:nowrap;text-decoration:none;box-shadow:0 1px 2px rgba(20,26,60,.05);
}
.btn:hover{background:var(--surface);box-shadow:0 8px 18px -10px rgba(40,50,110,.35);transform:translateY(-1px)}
.btn:active{transform:translateY(0)}
.btn svg{width:15px;height:15px;flex:none}
.btn.primary{background:var(--grad);border-color:transparent;color:#fff;box-shadow:0 10px 24px -12px rgba(99,102,241,.85)}
.btn.primary:hover{filter:brightness(1.06);background:var(--grad)}
.btn.danger{color:var(--err);border-color:rgba(239,68,68,.22);background:var(--glass-strong)}
.btn.danger:hover{background:var(--err-soft);border-color:rgba(239,68,68,.35)}
.btn.ghost{border-color:transparent;background:transparent;box-shadow:none}
.btn.ghost:hover{background:var(--surface-2);box-shadow:none}
.btn.sm{height:31px;padding:0 11px;font-size:12.5px;border-radius:10px}
.btn.icon{width:38px;padding:0}
.btn:disabled{opacity:.45;cursor:not-allowed;transform:none;box-shadow:none}
.btn.busy{position:relative;color:transparent!important}
.btn.busy::after{content:"";position:absolute;width:14px;height:14px;border-radius:50%;border:2px solid currentColor;border-top-color:transparent;animation:spin .7s linear infinite;color:var(--text-3)}
.btn.primary.busy::after{color:#fff}
@keyframes spin{to{transform:rotate(360deg)}}
.btn-row{display:flex;gap:8px;flex-wrap:wrap;align-items:center}

.input,select.input,textarea.input{
  width:100%;height:40px;padding:0 13px;border:1px solid var(--line);border-radius:12px;background:var(--surface);
  color:var(--text);font-family:inherit;font-size:13.5px;outline:none;transition:border-color .16s,box-shadow .16s,background .16s;
}
select.input{
  appearance:none;-webkit-appearance:none;
  background-image:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='12' viewBox='0 0 24 24' fill='none' stroke='%237d8599' stroke-width='2.5' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='m6 9 6 6 6-6'/%3E%3C/svg%3E");
  background-repeat:no-repeat;background-position:right 13px center;padding-right:34px;
}
textarea.input{height:auto;min-height:96px;padding:11px 13px;resize:vertical;line-height:1.65}
.input:focus{border-color:rgba(124,127,245,.7);box-shadow:var(--ring);background:var(--surface)}
.input::placeholder{color:var(--text-3);opacity:.75}
.field{display:flex;flex-direction:column;gap:7px;min-width:0}
.field > label,.field > .lbl{font-size:12.5px;color:var(--text-2);font-weight:600}
.hint{font-size:12px;color:var(--text-3);line-height:1.6}
.form-grid{display:grid;grid-template-columns:1fr 1fr;gap:15px}
.form-grid .full{grid-column:1/-1}

.row{display:flex;align-items:center;justify-content:space-between;gap:20px;padding:14px 0;border-top:1px solid var(--line-soft)}
.row:first-child{border-top:0;padding-top:4px}
.row:last-child{padding-bottom:2px}
.row-t{font-size:13.5px;font-weight:600}
.row-d{font-size:12px;color:var(--text-3);margin-top:3px;line-height:1.55;max-width:580px}
.row-r{flex:none;display:flex;align-items:center;gap:8px}

.switch{
  appearance:none;-webkit-appearance:none;width:42px;height:24px;border-radius:999px;background:rgba(125,133,153,.32);
  position:relative;cursor:pointer;transition:background .18s;flex:none;border:0;margin:0;
}
.switch::after{content:"";position:absolute;top:3px;left:3px;width:18px;height:18px;border-radius:50%;background:#fff;box-shadow:0 2px 5px rgba(15,20,50,.28);transition:transform .18s cubic-bezier(.3,.7,.3,1)}
.switch:checked{background:var(--grad)}
.switch:checked::after{transform:translateX(18px)}
.switch:focus-visible{outline:none;box-shadow:var(--ring)}

.seg{display:inline-flex;padding:3px;background:var(--surface-2);border:1px solid var(--line);border-radius:12px;gap:2px;flex-wrap:wrap;max-width:100%}
.seg button{border:0;background:transparent;color:var(--text-2);height:29px;padding:0 13px;border-radius:9px;font-size:12.5px;font-weight:600;cursor:pointer;white-space:nowrap;transition:background .14s,color .14s,box-shadow .14s}
.seg button:hover{color:var(--text)}
.seg button.on{background:var(--surface);color:var(--text);box-shadow:0 2px 8px -2px rgba(25,32,70,.18),inset 0 0 0 1px rgba(124,127,245,.18)}

.chips{display:flex;flex-wrap:wrap;gap:8px}
.chip{
  display:inline-flex;align-items:center;gap:5px;height:32px;padding:0 13px;border-radius:999px;border:1px solid var(--line);
  background:var(--surface-2);color:var(--text-2);font-size:12.5px;font-weight:550;cursor:pointer;user-select:none;transition:background .14s,color .14s,box-shadow .14s;
}
.chip:hover{color:var(--text)}
.chip input{display:none}
.chip.on{background:var(--grad-soft);border-color:transparent;color:var(--accent-text);box-shadow:inset 0 0 0 1px rgba(124,127,245,.32)}

.linkbox{display:flex;gap:8px}
.linkbox .input{font-family:var(--mono);font-size:12.5px;flex:1;min-width:0;text-overflow:ellipsis;background:var(--surface);height:42px}
.card.link-card{border-color:rgba(124,127,245,.35);box-shadow:0 24px 50px -28px rgba(99,102,241,.55),var(--shadow)}
.card.link-card::before{
  content:"";position:absolute;inset:0;border-radius:inherit;padding:1px;pointer-events:none;
  background:linear-gradient(135deg,rgba(99,102,241,.55),rgba(217,70,239,.35),rgba(56,189,248,.4));
  -webkit-mask:linear-gradient(#000 0 0) content-box,linear-gradient(#000 0 0);-webkit-mask-composite:xor;mask-composite:exclude;opacity:.55;
}

.alert-line{display:flex;gap:10px;align-items:flex-start;font-size:13px;line-height:1.6}
.alert-line svg{width:18px;height:18px;flex:none;margin-top:1px}

.list-item{display:flex;align-items:center;justify-content:space-between;gap:14px;padding:13px 0;border-top:1px solid var(--line-soft)}
.list-item:first-child{border-top:0;padding-top:2px}
.list-item:last-child{padding-bottom:2px}
.li-t{font-size:13.5px;font-weight:600}
.li-d{font-size:12px;color:var(--text-3);margin-top:3px;line-height:1.55}

/* 日志时间线 */
.log{display:flex;gap:12px;padding:11px 0;border-top:1px solid var(--line-soft);font-size:13px;align-items:baseline}
.log:first-child{border-top:0;padding-top:2px}
.log time{font-family:var(--mono);font-size:11.5px;color:var(--text-3);flex:none;width:118px}
.log .msg{min-width:0;word-break:break-word;flex:1}
.badge{font-size:11px;font-weight:600;padding:3px 8px;border-radius:8px;background:var(--surface-2);border:1px solid var(--line);color:var(--text-2);flex:none;white-space:nowrap;letter-spacing:.01em}
.badge.err{color:var(--err);border-color:rgba(239,68,68,.28);background:var(--err-soft)}
.badge.warn{color:var(--warn);border-color:rgba(245,158,11,.3);background:var(--warn-soft)}

.qr{display:flex;flex-direction:column;align-items:center;gap:10px;padding:18px 0 4px}
.qr svg{width:244px;height:244px;border-radius:20px;border:1px solid var(--line);background:#fff;padding:12px;box-shadow:0 20px 40px -24px rgba(30,40,100,.45)}

.diag-item{display:flex;gap:11px;align-items:flex-start;padding:11px 0;border-top:1px solid var(--line-soft);font-size:13px}
.diag-item:first-child{border-top:0}
.dot{width:9px;height:9px;border-radius:50%;margin-top:5px;flex:none;background:var(--text-3)}
.dot.ok{background:var(--ok);box-shadow:0 0 0 4px var(--ok-soft)}
.dot.warn{background:var(--warn);box-shadow:0 0 0 4px var(--warn-soft)}
.dot.fail{background:var(--err);box-shadow:0 0 0 4px var(--err-soft)}
.dot.info{background:#60a5fa;box-shadow:0 0 0 4px rgba(96,165,250,.16)}
.diag-n{font-weight:600}
.diag-d{font-size:12px;color:var(--text-3);margin-top:2px;line-height:1.55;word-break:break-word}

.meter{height:9px;border-radius:99px;background:var(--surface-2);border:1px solid var(--line);overflow:hidden;margin-top:7px}
.meter > i{display:block;height:100%;background:var(--grad);border-radius:99px;transition:width .5s}
.meter.warn > i{background:linear-gradient(90deg,#f59e0b,#fbbf24)}
.meter.err > i{background:linear-gradient(90deg,#dc2626,#f87171)}

.wizard{display:flex;flex-direction:column;gap:0}
.wz{display:flex;gap:14px;padding:15px 0;border-top:1px solid var(--line-soft);align-items:flex-start}
.wz:first-child{border-top:0;padding-top:2px}
.wz-n{width:28px;height:28px;border-radius:50%;background:var(--grad-soft);border:1px solid rgba(124,127,245,.28);display:grid;place-items:center;font-size:12.5px;font-weight:700;color:var(--accent-text);flex:none}
.wz.done .wz-n{background:var(--ok-soft);border-color:transparent;color:var(--ok)}
.wz-b{flex:1;min-width:0}
.wz-t{font-weight:600;font-size:13.5px}
.wz-d{font-size:12.5px;color:var(--text-3);margin-top:3px;line-height:1.6}

/* ---------- Toast / Dialog ---------- */
.toasts{position:fixed;top:18px;right:18px;display:flex;flex-direction:column;gap:8px;z-index:100;pointer-events:none;max-width:min(360px,calc(100vw - 32px))}
.toast{
  padding:11px 15px;border-radius:14px;font-size:13px;line-height:1.45;
  background:rgba(18,20,32,.92);color:#fff;box-shadow:0 18px 40px -16px rgba(0,0,0,.5);
  -webkit-backdrop-filter:blur(16px);backdrop-filter:blur(16px);animation:t-in .2s ease;
}
.toast.ok{background:linear-gradient(135deg,rgba(13,155,108,.97),rgba(16,185,129,.95));color:#fff}
.toast.err{background:linear-gradient(135deg,rgba(220,38,38,.97),rgba(239,68,68,.95));color:#fff}
@keyframes t-in{from{opacity:0;transform:translateY(-6px) scale(.98)}to{opacity:1;transform:none}}
dialog.dlg{
  border:1px solid var(--glass-border);border-radius:22px;padding:0;max-width:420px;width:calc(100% - 32px);
  box-shadow:var(--shadow-lg);background:var(--surface);color:var(--text);
}
dialog.dlg::backdrop{background:rgba(8,10,22,.45);-webkit-backdrop-filter:blur(4px);backdrop-filter:blur(4px)}
.dlg-b{padding:24px 24px 6px}
.dlg-t{font-weight:700;font-size:16.5px}
.dlg-m{font-size:13.5px;color:var(--text-2);margin-top:9px;line-height:1.65;white-space:pre-wrap}
.dlg-f{display:flex;justify-content:flex-end;gap:8px;padding:18px 24px 22px}

/* ---------- 登录 / 初始化 / 访问验证 / 无 KV ---------- */
.auth{min-height:100vh;display:grid;place-items:center;padding:24px}
.auth-card{
  width:100%;max-width:410px;background:var(--glass-strong);border:1px solid var(--glass-border);border-radius:28px;
  padding:34px 32px 30px;box-shadow:var(--shadow-lg);
  -webkit-backdrop-filter:blur(32px) saturate(1.6);backdrop-filter:blur(32px) saturate(1.6);
  animation:rise .4s cubic-bezier(.2,.7,.2,1) both;
}
.auth-card .brand{padding:0 0 24px}
.auth-card .brand-mark{width:44px;height:44px;border-radius:15px;font-size:19px}
.auth-card h1{font-size:21px;font-weight:700;margin:0 0 6px;letter-spacing:-.015em}
.auth-card p.muted{margin:0 0 22px;font-size:13px;line-height:1.65}
.auth-card form{display:flex;flex-direction:column;gap:13px}
.auth-card .input{height:44px;font-size:14px}
.auth-msg{font-size:12.5px;color:var(--err);min-height:18px}
.auth-foot{margin-top:20px;font-size:12px;color:var(--text-3);line-height:1.65}

/* ---------- 响应式 ---------- */
@media(max-width:1180px){
  .stats{grid-template-columns:repeat(2,minmax(0,1fr))}
  .main{padding:28px 26px 70px}
}
@media(max-width:960px){
  .cols{grid-template-columns:1fr;gap:0}
}
@media(max-width:860px){
  body{background-attachment:scroll}
  .app{display:block;padding-bottom:98px}
  .side{
    position:fixed;left:12px;right:12px;bottom:10px;top:auto;height:auto;flex-direction:row;padding:6px;
    border:1px solid var(--glass-border);border-radius:24px;z-index:50;justify-content:space-around;
    background:var(--glass-strong);-webkit-backdrop-filter:blur(30px) saturate(1.6);backdrop-filter:blur(30px) saturate(1.6);
    box-shadow:0 22px 50px -18px rgba(20,26,70,.45),0 1px 0 rgba(255,255,255,.35) inset;
  }
  .brand,.side-foot{display:none}
  .nav{flex-direction:row;flex:1;justify-content:space-around;gap:2px}
  .nav a{flex:1;flex-direction:column;gap:3px;font-size:10px;padding:8px 4px;border-radius:17px;align-items:center;justify-content:center}
  .nav a span{font-size:10.5px}
  .nav a.on{box-shadow:none}
  .main{padding:16px 16px 34px}
  .topbar{display:flex;align-items:center;justify-content:space-between;padding:4px 2px 14px}
  .topbar .brand{padding:0;display:flex}
  .topbar-r{display:flex;gap:6px}
  .page-head{padding:18px 18px;border-radius:22px;margin-bottom:14px;flex-direction:column;align-items:stretch}
  .page-head h1{font-size:22px}
  .head-r{justify-content:flex-start}
  .hide-m{display:none!important}
  .row{flex-direction:column;align-items:stretch;gap:10px}
  .row-r{justify-content:flex-end}
  .form-grid{grid-template-columns:1fr}
  .linkbox{flex-wrap:wrap}
  .linkbox .input{flex-basis:100%}
  .log{flex-wrap:wrap}
  .log time{width:auto}
  .card{padding:18px 18px;border-radius:22px}
  .stat{padding:16px 16px 14px;border-radius:20px}
  .stat .v{font-size:24px}
  .auth-card{padding:28px 22px 24px;border-radius:24px}
}
@media(prefers-reduced-motion:reduce){
  *{animation:none!important;transition:none!important}
}`;
var CLIENT_JS = `// 轻量二维码编码器（Byte 模式 / ECC M / 版本 1-20 自动），零依赖，生成 SVG
// 算法遵循 ISO/IEC 18004；用于在订阅页展示带 Token 的链接（纯本地渲染，不请求第三方服务）
(function (g) {
  "use strict";
  // 版本 1..20（下标即版本号）ECC 级别 M 的参数
  var EC_PER_BLOCK = [0, 10, 16, 26, 18, 24, 16, 18, 22, 22, 26, 30, 22, 22, 24, 24, 28, 28, 30, 30, 28];
  var NUM_BLOCKS = [0, 1, 1, 1, 2, 2, 4, 4, 4, 5, 5, 5, 8, 9, 9, 10, 10, 11, 12, 13, 14];
  var TOTAL_CW = [0, 26, 44, 70, 100, 134, 172, 196, 242, 292, 346, 404, 466, 532, 581, 655, 733, 815, 901, 991, 1085];
  var ALIGN = [
    [], [],
    [6, 18], [6, 22], [6, 26], [6, 30], [6, 34],
    [6, 22, 38], [6, 24, 42], [6, 26, 46], [6, 28, 50], [6, 30, 54], [6, 32, 58], [6, 34, 62],
    [6, 26, 46, 66], [6, 26, 48, 70], [6, 26, 50, 74], [6, 30, 54, 78], [6, 30, 56, 82], [6, 30, 58, 86], [6, 34, 62, 90]
  ];

  // GF(256) 表，本原多项式 0x11D
  var EXP = new Uint8Array(512), LOG = new Uint8Array(256);
  (function () {
    var x = 1;
    for (var i = 0; i < 255; i++) {
      EXP[i] = x;
      LOG[x] = i;
      x <<= 1;
      if (x & 0x100) x ^= 0x11d;
    }
    for (var j = 255; j < 512; j++) EXP[j] = EXP[j - 255];
  })();
  function mul(a, b) { return (a === 0 || b === 0) ? 0 : EXP[LOG[a] + LOG[b]]; }
  function polyMul(a, b) {
    var r = new Array(a.length + b.length - 1).fill(0);
    for (var i = 0; i < a.length; i++) for (var j = 0; j < b.length; j++) r[i + j] ^= mul(a[i], b[j]);
    return r;
  }
  function rsGen(deg) {
    var p = [1];
    for (var i = 0; i < deg; i++) p = polyMul(p, [1, EXP[i]]);
    return p;
  }
  function rsRemainder(data, gen) {
    var res = data.concat(new Array(gen.length - 1).fill(0));
    for (var i = 0; i < data.length; i++) {
      var coef = res[i];
      if (!coef) continue;
      for (var j = 0; j < gen.length; j++) res[i + j] ^= mul(gen[j], coef);
    }
    return res.slice(data.length);
  }

  function utf8Bytes(str) {
    var out = [];
    var s = unescape(encodeURIComponent(String(str)));
    for (var i = 0; i < s.length; i++) out.push(s.charCodeAt(i));
    return out;
  }

  function pickVersion(len) {
    for (var v = 1; v <= 20; v++) {
      var capCw = TOTAL_CW[v] - EC_PER_BLOCK[v] * NUM_BLOCKS[v];
      var need = 4 + (v <= 9 ? 8 : 16) + len * 8;
      if (need <= capCw * 8) return v;
    }
    return -1;
  }

  function encodeData(bytes, ver) {
    var capCw = TOTAL_CW[ver] - EC_PER_BLOCK[ver] * NUM_BLOCKS[ver];
    var bits = [];
    function push(val, n) { for (var i = n - 1; i >= 0; i--) bits.push((val >>> i) & 1); }
    push(4, 4);
    push(bytes.length, ver <= 9 ? 8 : 16);
    for (var i = 0; i < bytes.length; i++) push(bytes[i], 8);
    var capBits = capCw * 8;
    var term = Math.min(4, capBits - bits.length);
    for (var t = 0; t < term; t++) bits.push(0);
    while (bits.length % 8 !== 0) bits.push(0);
    var out = [];
    for (var k = 0; k < bits.length; k += 8) {
      var b = 0;
      for (var j = 0; j < 8; j++) b = (b << 1) | bits[k + j];
      out.push(b);
    }
    var pad = [0xec, 0x11], pi = 0;
    while (out.length < capCw) out.push(pad[pi++ & 1]);
    return out;
  }

  function addEcc(dataCw, ver) {
    var nb = NUM_BLOCKS[ver], ecLen = EC_PER_BLOCK[ver], rawCw = TOTAL_CW[ver];
    var numShort = nb - (rawCw % nb);
    var shortLen = Math.floor(rawCw / nb);
    var dataShort = shortLen - ecLen;
    var gen = rsGen(ecLen);
    var blocks = [], pos = 0;
    for (var i = 0; i < nb; i++) {
      var len = dataShort + (i < numShort ? 0 : 1);
      var d = dataCw.slice(pos, pos + len);
      pos += len;
      blocks.push({ data: d, ecc: rsRemainder(d, gen) });
    }
    var out = [];
    var maxData = dataShort + 1;
    for (var c = 0; c < maxData; c++) for (var bi = 0; bi < nb; bi++) if (c < blocks[bi].data.length) out.push(blocks[bi].data[c]);
    for (var e = 0; e < ecLen; e++) for (var bj = 0; bj < nb; bj++) out.push(blocks[bj].ecc[e]);
    return out;
  }

  function getBit(x, i) { return ((x >>> i) & 1) !== 0; }

  function buildMatrix(text, forceMask) {
    var bytes = utf8Bytes(text);
    var ver = pickVersion(bytes.length);
    if (ver < 0) throw new Error("QR: 内容过长");
    var cw = addEcc(encodeData(bytes, ver), ver);
    var size = ver * 4 + 17;
    var mod = [], fn = [];
    for (var y = 0; y < size; y++) {
      mod.push(new Uint8Array(size));
      fn.push(new Uint8Array(size));
    }
    function setFn(x, y, dark) { mod[y][x] = dark ? 1 : 0; fn[y][x] = 1; }
    function drawFinder(cx, cy) {
      for (var dy = -4; dy <= 4; dy++) {
        for (var dx = -4; dx <= 4; dx++) {
          var xx = cx + dx, yy = cy + dy;
          if (xx < 0 || xx >= size || yy < 0 || yy >= size) continue;
          var dist = Math.max(Math.abs(dx), Math.abs(dy));
          setFn(xx, yy, dist !== 2 && dist !== 4);
        }
      }
    }
    function drawAlign(cx, cy) {
      for (var dy = -2; dy <= 2; dy++) for (var dx = -2; dx <= 2; dx++) setFn(cx + dx, cy + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1);
    }
    function drawFormat(mask) {
      var data = mask; // ECC M 的格式位为 00
      var rem = data;
      for (var i = 0; i < 10; i++) rem = (rem << 1) ^ ((rem >>> 9) * 0x537);
      var bits = ((data << 10) | rem) ^ 0x5412;
      for (var a = 0; a <= 5; a++) setFn(8, a, getBit(bits, a));
      setFn(8, 7, getBit(bits, 6));
      setFn(8, 8, getBit(bits, 7));
      setFn(7, 8, getBit(bits, 8));
      for (var b = 9; b < 15; b++) setFn(14 - b, 8, getBit(bits, b));
      for (var c = 0; c < 8; c++) setFn(size - 1 - c, 8, getBit(bits, c));
      for (var d = 8; d < 15; d++) setFn(8, size - 15 + d, getBit(bits, d));
      setFn(8, size - 8, true);
    }
    function drawVersion() {
      if (ver < 7) return;
      var rem = ver;
      for (var i = 0; i < 12; i++) rem = (rem << 1) ^ ((rem >>> 11) * 0x1f25);
      var bits = (ver << 12) | rem;
      for (var j = 0; j < 18; j++) {
        var bit = getBit(bits, j);
        var a = size - 11 + (j % 3), b = Math.floor(j / 3);
        setFn(a, b, bit);
        setFn(b, a, bit);
      }
    }

    // 功能图形
    for (var t = 0; t < size; t++) { setFn(6, t, t % 2 === 0); setFn(t, 6, t % 2 === 0); }
    drawFinder(3, 3); drawFinder(size - 4, 3); drawFinder(3, size - 4);
    var pos = ALIGN[ver];
    for (var i2 = 0; i2 < pos.length; i2++) {
      for (var j2 = 0; j2 < pos.length; j2++) {
        var px = pos[i2], py = pos[j2];
        if ((px === 6 && py === 6) || (px === 6 && py === size - 7) || (py === 6 && px === size - 7)) continue;
        drawAlign(px, py);
      }
    }
    drawFormat(0);
    drawVersion();

    // 数据区蛇形填充
    var bitIdx = 0, totalBits = cw.length * 8;
    for (var right = size - 1; right >= 1; right -= 2) {
      if (right === 6) right = 5;
      for (var vert = 0; vert < size; vert++) {
        for (var jj = 0; jj < 2; jj++) {
          var x = right - jj;
          var upward = ((right + 1) & 2) === 0;
          var yy = upward ? size - 1 - vert : vert;
          if (!fn[yy][x] && bitIdx < totalBits) {
            mod[yy][x] = (cw[bitIdx >>> 3] >>> (7 - (bitIdx & 7))) & 1;
            bitIdx++;
          }
        }
      }
    }

    function maskFn(mask, x, y) {
      switch (mask) {
        case 0: return (x + y) % 2 === 0;
        case 1: return y % 2 === 0;
        case 2: return x % 3 === 0;
        case 3: return (x + y) % 3 === 0;
        case 4: return (Math.floor(x / 3) + Math.floor(y / 2)) % 2 === 0;
        case 5: return ((x * y) % 2) + ((x * y) % 3) === 0;
        case 6: return (((x * y) % 2) + ((x * y) % 3)) % 2 === 0;
        default: return (((x + y) % 2) + ((x * y) % 3)) % 2 === 0;
      }
    }
    function applyMask(mask) {
      for (var y = 0; y < size; y++) for (var x = 0; x < size; x++) if (!fn[y][x] && maskFn(mask, x, y)) mod[y][x] ^= 1;
    }
    function penalty() {
      var score = 0, x, y, run, dark;
      for (y = 0; y < size; y++) {
        run = 1;
        for (x = 1; x < size; x++) {
          if (mod[y][x] === mod[y][x - 1]) run++;
          else { if (run >= 5) score += 3 + (run - 5); run = 1; }
        }
        if (run >= 5) score += 3 + (run - 5);
      }
      for (x = 0; x < size; x++) {
        run = 1;
        for (y = 1; y < size; y++) {
          if (mod[y][x] === mod[y - 1][x]) run++;
          else { if (run >= 5) score += 3 + (run - 5); run = 1; }
        }
        if (run >= 5) score += 3 + (run - 5);
      }
      for (y = 0; y < size - 1; y++) for (x = 0; x < size - 1; x++) {
        dark = mod[y][x];
        if (dark === mod[y][x + 1] && dark === mod[y + 1][x] && dark === mod[y + 1][x + 1]) score += 3;
      }
      var pat = [1, 0, 1, 1, 1, 0, 1, 0, 0, 0, 0];
      var patR = [0, 0, 0, 0, 1, 0, 1, 1, 1, 0, 1];
      for (y = 0; y < size; y++) {
        for (x = 0; x <= size - 11; x++) {
          var okA = true, okB = true, okC = true, okD = true;
          for (var k = 0; k < 11; k++) {
            if (mod[y][x + k] !== pat[k]) okA = false;
            if (mod[y][x + k] !== patR[k]) okB = false;
            if (mod[x + k][y] !== pat[k]) okC = false;
            if (mod[x + k][y] !== patR[k]) okD = false;
          }
          if (okA) score += 40;
          if (okB) score += 40;
          if (okC) score += 40;
          if (okD) score += 40;
        }
      }
      return score;
    }

    var best = 0, bestScore = Infinity;
    if (typeof forceMask === "number" && forceMask >= 0 && forceMask <= 7) {
      best = forceMask;
    } else {
      for (var m = 0; m < 8; m++) {
        applyMask(m);
        var sc = penalty();
        if (sc < bestScore) { bestScore = sc; best = m; }
        applyMask(m);
      }
    }
    applyMask(best);
    drawFormat(best);
    return { size: size, version: ver, mask: best, modules: mod };
  }

  function toSvg(text, opt) {
    opt = opt || {};
    var border = opt.border == null ? 4 : opt.border;
    var dark = opt.dark || "#111318";
    var light = opt.light || "#ffffff";
    var m = buildMatrix(text);
    var n = m.size + border * 2;
    var d = "";
    for (var y = 0; y < m.size; y++) {
      for (var x = 0; x < m.size; x++) {
        if (m.modules[y][x]) d += "M" + (x + border) + " " + (y + border) + "h1v1h-1z";
      }
    }
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + n + " " + n + '" shape-rendering="crispEdges" role="img" aria-label="QR"><rect width="' + n + '" height="' + n + '" fill="' + light + '"/><path d="' + d + '" fill="' + dark + '"/></svg>';
  }

  g.QR = { matrix: buildMatrix, svg: toSvg };
})(typeof window !== "undefined" ? window : globalThis);
/* eslint-disable no-undef */
(function () {
  "use strict";
  var boot = window.__BOOT__ || {};
  var body = document.body;
  var mode = body.getAttribute("data-mode") || "app";
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };

  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function svg(p, extra) {
    return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"' + (extra || "") + ">" + p + "</svg>";
  }
  var I = {
    overview: svg('<rect x="3" y="3" width="7" height="9" rx="1.5"/><rect x="14" y="3" width="7" height="5" rx="1.5"/><rect x="14" y="12" width="7" height="9" rx="1.5"/><rect x="3" y="16" width="7" height="5" rx="1.5"/>'),
    sub: svg('<path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/>'),
    routing: svg('<path d="M4 6h10M18 6h2M4 12h4M12 12h8M4 18h10M18 18h2"/><circle cx="16" cy="6" r="2"/><circle cx="10" cy="12" r="2"/><circle cx="16" cy="18" r="2"/>'),
    settings: svg('<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/>'),
    logs: svg('<path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/>'),
    copy: svg('<rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>'),
    download: svg('<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 10l5 5 5-5M12 15V3"/>'),
    refresh: svg('<path d="M21 12a9 9 0 1 1-2.64-6.36M21 3v6h-6"/>'),
    moon: svg('<path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/>'),
    logout: svg('<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9"/>'),
    qr: svg('<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><path d="M14 14h3v3h-3zM20 14v.01M14 20v.01M20 20v.01M20 17v.01M17 20v.01"/>'),
    plus: svg('<path d="M12 5v14M5 12h14"/>'),
    trash: svg('<path d="M3 6h18M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/>'),
    check: svg('<path d="M20 6 9 17l-5-5"/>'),
    alert: svg('<path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><path d="M12 9v4M12 17h.01"/>'),
    nodes: svg('<circle cx="12" cy="5" r="2.4"/><circle cx="5" cy="19" r="2.4"/><circle cx="19" cy="19" r="2.4"/><path d="M12 7.4 6.4 16.8M12 7.4l5.6 9.4M7.4 19h9.2"/>'),
    layers: svg('<path d="m12 2 10 6-10 6L2 8l10-6z"/><path d="m2 14 10 6 10-6"/>'),
    clock: svg('<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>'),
    gauge: svg('<path d="M12 14 17 8"/><path d="M3.5 18a9.5 9.5 0 1 1 17 0"/>'),
    lock: svg('<rect x="4" y="11" width="16" height="10" rx="2.5"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>')
  };

  // ---------- 基础工具 ----------
  function toast(msg, kind) {
    var box = $("#toasts");
    if (!box) { box = document.createElement("div"); box.id = "toasts"; box.className = "toasts"; document.body.appendChild(box); }
    var el = document.createElement("div");
    el.className = "toast " + (kind || "");
    el.textContent = msg;
    box.appendChild(el);
    setTimeout(function () { el.style.opacity = "0"; el.style.transition = "opacity .25s"; }, 2600);
    setTimeout(function () { el.remove(); }, 3000);
  }

  function confirmDlg(opts) {
    return new Promise(function (resolve) {
      var d = $("#dlg");
      if (!d) { resolve(window.confirm(opts.message || opts.title)); return; }
      $("#dlgT").textContent = opts.title || "确认操作";
      $("#dlgM").textContent = opts.message || "";
      var ok = $("#dlgOk"), cancel = $("#dlgCancel");
      ok.textContent = opts.okText || "确定";
      ok.className = "btn " + (opts.danger ? "danger" : "primary");
      function done(v) {
        d.close();
        ok.onclick = null; cancel.onclick = null; d.oncancel = null;
        resolve(v);
      }
      ok.onclick = function () { done(true); };
      cancel.onclick = function () { done(false); };
      d.oncancel = function (e) { e.preventDefault(); done(false); };
      d.showModal();
    });
  }

  async function api(path, opts) {
    var r = await fetch(path, opts || {});
    var j = await r.json().catch(function () { return { ok: false, error: "HTTP " + r.status }; });
    if (!r.ok || j.ok === false) throw new Error(j.error || ("HTTP " + r.status));
    return j;
  }
  function post(path, data) {
    return api(path, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(data || {}) });
  }
  function copyText(text) {
    if (navigator.clipboard && window.isSecureContext) return navigator.clipboard.writeText(text);
    return new Promise(function (resolve, reject) {
      var ta = document.createElement("textarea");
      ta.value = text; ta.style.position = "fixed"; ta.style.opacity = "0";
      document.body.appendChild(ta); ta.select();
      try { document.execCommand("copy"); resolve(); } catch (e) { reject(e); }
      ta.remove();
    });
  }
  function fmtTime(iso) {
    if (!iso) return "—";
    var d = new Date(iso);
    if (isNaN(d)) return "—";
    var p = function (n) { return String(n).padStart(2, "0"); };
    return p(d.getMonth() + 1) + "-" + p(d.getDate()) + " " + p(d.getHours()) + ":" + p(d.getMinutes());
  }
  function fmtFull(iso) {
    if (!iso) return "—";
    var d = new Date(iso);
    if (isNaN(d)) return "—";
    var p = function (n) { return String(n).padStart(2, "0"); };
    return d.getFullYear() + "-" + p(d.getMonth() + 1) + "-" + p(d.getDate()) + " " + p(d.getHours()) + ":" + p(d.getMinutes());
  }
  function rel(iso) {
    var t = Date.parse(iso || "");
    if (!t) return "—";
    var s = Math.round((Date.now() - t) / 1000);
    if (s < 60) return "刚刚";
    if (s < 3600) return Math.floor(s / 60) + " 分钟前";
    if (s < 86400) return Math.floor(s / 3600) + " 小时前";
    return Math.floor(s / 86400) + " 天前";
  }
  function until(iso) {
    var t = Date.parse(iso || "");
    if (!t) return "—";
    var s = Math.floor((t - Date.now()) / 1000);
    if (s <= 0) return "已到期";
    var h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60);
    return (h ? h + "h " : "") + m + "m";
  }

  // ---------- 登录 / 初始化页 ----------
  function initAuth() {
    var f = $("#authForm");
    if (!f) return;
    var msg = $("#authMsg");
    f.addEventListener("submit", async function (e) {
      e.preventDefault();
      msg.textContent = "";
      var pw = f.password.value;
      var pw2 = f.password2 ? f.password2.value : null;
      if (mode === "setup" && pw !== pw2) { msg.textContent = "两次输入的密码不一致"; return; }
      if (!pw) { msg.textContent = mode === "gate" ? "请输入访问密码" : "请输入密码"; return; }
      if (mode !== "gate" && pw.length < 8) { msg.textContent = "密码至少 8 位"; return; }
      var btn = f.querySelector("button[type=submit]");
      btn.disabled = true;
      try {
        if (mode === "setup") await post("/api/setup", { password: pw });
        else if (mode === "gate") await post("/gate", { password: pw });
        else await post("/login", { password: pw });
        location.href = "/";
      } catch (err) {
        msg.textContent = err.message || "操作失败";
        btn.disabled = false;
      }
    });
  }

  // ---------- 应用 ----------
  var S = { d: boot, ui: { fmt: "clash", qr: false, diag: null, usage: null, newToken: null, backup: "" } };
  var PAGES = ["overview", "sub", "routing", "settings", "logs"];
  var FORMATS = {
    clash: { t: "Clash YAML", d: "mihomo Alpha 完整配置（含 MoM / VPNGate / 规则）", file: "opera-masque.yaml" },
    shadowrocket: { t: "Shadowrocket", d: "masque:// 链接列表（仅外层 WARP 直连）", file: "opera-masque-shadowrocket.txt" },
    usque: { t: "usque JSON", d: "usque 客户端配置（仅外层 WARP 直连）", file: "usque-config.json" }
  };
  var RULESET_LABEL = { full: "完整", lite: "精简", mrs: "MRS" };

  function page() {
    var h = (location.hash || "#/overview").replace(/^#\\/?/, "");
    return PAGES.indexOf(h) >= 0 ? h : "overview";
  }

  function themeToggle() {
    var cur = document.documentElement.getAttribute("data-theme") === "dark" ? "light" : "dark";
    document.documentElement.setAttribute("data-theme", cur);
    try { localStorage.setItem("om-theme", cur); } catch (e) {}
  }

  async function reload() {
    var j = await api("/api/overview");
    S.d = j;
  }

  async function refresh() {
    await post("/api/actions/refresh", {});
    await reload();
    toast("订阅已重建", "ok");
  }

  async function withBtn(el, fn) {
    if (el) { el.disabled = true; el.classList.add("busy"); }
    try { return await fn(); }
    finally { if (el) { el.disabled = false; el.classList.remove("busy"); } }
  }

  // ---- 通用片段 ----
  function switchRow(title, desc, name, checked) {
    return '<div class="row"><div><div class="row-t">' + esc(title) + '</div><div class="row-d">' + esc(desc) + '</div></div>' +
      '<div class="row-r"><input class="switch" type="checkbox" name="' + name + '"' + (checked ? " checked" : "") + "></div></div>";
  }
  function segGroup(name, current, options) {
    return '<div class="seg" data-seg="' + name + '">' + options.map(function (o) {
      return '<button type="button" data-a="seg" data-seg="' + name + '" data-v="' + esc(o[0]) + '" class="' + (o[0] === current ? "on" : "") + '">' + esc(o[1]) + "</button>";
    }).join("") + '</div><input type="hidden" name="' + name + '" value="' + esc(current) + '">';
  }
  function logList(logs) {
    if (!logs || !logs.length) return '<div class="hint">暂无记录</div>';
    return logs.map(function (l) {
      var kind = l.level === "error" ? "err" : l.level === "warn" ? "warn" : "";
      return '<div class="log"><time>' + esc(fmtTime(l.t)) + '</time><span class="badge ' + kind + '">' + esc(l.type) + '</span><span class="msg">' + esc(l.msg) + "</span></div>";
    }).join("");
  }
  function statusPill() {
    var d = S.d;
    if (!d.warp) return { k: "warn", t: "待初始化" };
    if (d.lastError) return { k: "err", t: "最近重建失败" };
    if (!d.state) return { k: "warn", t: "尚未生成订阅" };
    if (Date.parse(d.state.expiresAt || 0) < Date.now()) return { k: "warn", t: "订阅待刷新" };
    return { k: "ok", t: "运行正常" };
  }

  // ---- 页面：概览 ----
  function renderOverview() {
    var d = S.d, st = d.state, stt = d.settings, s = statusPill();
    var html = '<div class="page-head"><div><h1>概览</h1><div class="sub">Opera over WARP · v' + esc(d.version) + '</div></div>' +
      '<div class="head-r"><span class="pill ' + s.k + '"><i></i>' + s.t + '</span>' +
      '<button class="btn sm" data-a="refresh">' + I.refresh + "刷新订阅</button></div></div>";

    if (!d.warp) {
      html += '<div class="card"><div class="card-h"><div><div class="card-t">三步完成初始化</div><div class="card-d">完成下面的步骤后即可导入订阅，全程约 1 分钟。</div></div></div>' +
        '<div class="wizard">' +
        '<div class="wz"><div class="wz-n">1</div><div class="wz-b"><div class="wz-t">注册外层 WARP 设备</div><div class="wz-d">调用 Cloudflare 客户端接口注册并生成 MASQUE 密钥；有 35 秒冷却，请勿连点。</div></div><div class="row-r"><button class="btn primary sm" data-a="register">注册 WARP</button></div></div>' +
        '<div class="wz"><div class="wz-n">2</div><div class="wz-b"><div class="wz-t">生成订阅</div><div class="wz-d">注册 Opera 落地并生成 Clash 配置（约 3–6 秒）。</div></div><div class="row-r"><button class="btn sm" data-a="refresh" disabled>等待上一步</button></div></div>' +
        '<div class="wz"><div class="wz-n">3</div><div class="wz-b"><div class="wz-t">复制订阅链接并导入 mihomo Alpha</div><div class="wz-d">订阅链接在初始化完成后出现在本页。</div></div></div>' +
        '</div></div>';
    }
    if (d.lastError) {
      html += '<div class="card alert"><div class="alert-line">' + I.alert + '<div><b>最近一次重建失败</b>（' + esc(fmtFull(d.lastError.at)) + '，' + esc(d.lastError.trigger || "manual") + '）<div style="margin-top:2px">' + esc(d.lastError.message) + '</div></div></div></div>';
    }

    var combos = st ? st.stats.combos : null;
    var momN = st ? st.stats.momEntries : null;
    var modeName = stt.mode === "mom" ? "MoM 全家桶" : "基础 MASQUE";
    var modeSub = stt.mode === "mom" ? ("VPNGate " + (st && st.stats.vgEnabled ? "开" : "关") + " · 规则 " + (RULESET_LABEL[stt.rulesetMode] || stt.rulesetMode)) : ("仅外层 MASQUE · 规则 " + (RULESET_LABEL[stt.rulesetMode] || stt.rulesetMode));
    html += '<div class="grid stats">' +
      '<div class="stat"><div class="k"><span class="stat-ico">' + I.nodes + '</span>订阅节点</div><div class="v">' + (st ? combos : "—") + '</div><div class="s">' + (st ? st.stats.entries + " 接入点 × " + st.stats.landings + " 落地" : "尚未生成") + "</div></div>" +
      '<div class="stat"><div class="k"><span class="stat-ico">' + I.layers + '</span>MasqueOverMasque</div><div class="v">' + (stt.mode === "mom" ? (st ? momN : "—") : "关闭") + '</div><div class="s">' + (stt.mode === "mom" ? (d.warpInner ? "内层已注册" : "未注册内层") : "基础模式") + "</div></div>" +
      '<div class="stat"><div class="k"><span class="stat-ico">' + I.clock + '</span>距下次重建</div><div class="v">' + (st ? until(st.expiresAt) : "—") + '</div><div class="s">' + (st ? "上次更新 " + rel(st.updatedAt) : "尚未生成") + "</div></div>" +
      '<div class="stat"><div class="k"><span class="stat-ico">' + I.gauge + '</span>运行模式</div><div class="v" style="font-size:20px;margin-top:9px">' + esc(modeName) + '</div><div class="s">' + esc(modeSub) + "</div></div>" +
      "</div>";

    if (d.warp && d.links) {
      html += '<div class="card link-card"><div class="card-h"><div><div class="card-t">订阅链接</div><div class="card-d">导入 mihomo Alpha（需支持 masque 与 dialer-proxy）。完整格式与二维码在「订阅」页。</div></div><button class="btn sm" data-a="qr">' + I.qr + '二维码</button></div>' +
        '<div class="linkbox"><input class="input" id="subLink" readonly value="' + esc(d.links.clash) + '">' +
        '<button class="btn primary" data-a="copy" data-v="clash">' + I.copy + '复制</button>' +
        '<button class="btn" data-a="dl" data-v="clash">' + I.download + '下载</button></div>' +
        (S.ui.qr ? '<div class="qr">' + QR.svg(d.links.clash, { border: 4 }) + '<div class="hint">使用客户端扫码导入 · 本地生成，不经过第三方</div></div>' : "") +
        "</div>";
    }

    html += '<div class="cols"><div>' +
      '<div class="card"><div class="card-h"><div><div class="card-t">快捷操作</div><div class="card-d">凭据刷新与设备注册都会消耗 Cloudflare 侧额度，按需操作即可。</div></div></div>' +
      '<div class="row"><div><div class="row-t">刷新 Opera 凭据并重建订阅</div><div class="row-d">重新注册 Opera 临时账号、抓取亚洲 / 欧洲 / 美洲落地并生成配置。约 3–6 秒。</div></div><div class="row-r"><button class="btn sm" data-a="refresh">' + I.refresh + '刷新</button></div></div>' +
      '<div class="row"><div><div class="row-t">' + (d.warp ? "更换外层 WARP 设备" : "注册外层 WARP 设备") + '</div><div class="row-d">重新调用 Cloudflare 客户端接口注册 MASQUE 设备，会有 35 秒冷却；推送过多可能触发 1015 限流。</div></div><div class="row-r"><button class="btn sm" data-a="register">' + (d.warp ? "更换" : "注册") + "</button></div></div>" +
      (stt.mode === "mom" ? '<div class="row"><div><div class="row-t">' + (d.warpInner ? "更换内层 WARP 设备" : "注册内层 WARP 设备") + '</div><div class="row-d">MasqueOverMasque 的第二层隧道：本机 → WARP 直连 → 内层 MASQUE → 目标。未注册时自动跳过 MoM 节点。</div></div><div class="row-r"><button class="btn sm" data-a="registerInner">' + (d.warpInner ? "更换内层" : "注册内层") + "</button></div></div>" : "") +
      '<div class="row"><div><div class="row-t">重注册外层 WARP（危险）</div><div class="row-d">清空当前外层设备并重新注册，旧节点立即失效。仅在外层节点全部不可用时使用。</div></div><div class="row-r"><button class="btn sm danger" data-a="resetWarp">重注册</button></div></div>' +
      "</div></div>";

    html += '<div><div class="card"><div class="card-h"><div><div class="card-t">最近记录</div><div class="card-d">最新的重建、注册与安全事件</div></div><a class="btn ghost sm" href="#/logs">全部</a></div>' + logList((d.logs || []).slice(0, 5)) + "</div></div></div>";
    return html;
  }

  // ---- 页面：订阅 ----
  function renderSub() {
    var d = S.d, stt = d.settings, f = S.ui.fmt;
    var link = d.links ? d.links[f] : "";
    var html = '<div class="page-head"><div><h1>订阅</h1><div class="sub">订阅链接、二维码与访问令牌</div></div></div>';

    html += '<div class="card"><div class="card-h"><div><div class="card-t">订阅链接</div><div class="card-d">' + esc(FORMATS[f].d) + '。链接里的 Token 等同于密码，请勿公开分享。</div></div>' +
      '<div class="seg hide-m">' + Object.keys(FORMATS).map(function (k) {
        return '<button type="button" data-a="fmt" data-v="' + k + '" class="' + (k === f ? "on" : "") + '">' + esc(FORMATS[k].t) + "</button>";
      }).join("") + "</div></div>" +
      '<div class="linkbox"><input class="input" id="subLink" readonly value="' + esc(link) + '">' +
      '<button class="btn primary" data-a="copy" data-v="' + f + '">' + I.copy + '复制</button>' +
      '<button class="btn" data-a="dl" data-v="' + f + '">' + I.download + '下载</button>' +
      '<button class="btn" data-a="qr">' + I.qr + '二维码</button></div>' +
      '<div class="seg hide-m" style="margin-top:12px;display:none" id="fmtMobile">' + Object.keys(FORMATS).map(function (k) {
        return '<button type="button" data-a="fmt" data-v="' + k + '" class="' + (k === f ? "on" : "") + '">' + esc(FORMATS[k].t) + "</button>";
      }).join("") + "</div>" +
      (S.ui.qr && link ? '<div class="qr">' + QR.svg(link, { border: 4 }) + '<div class="hint">使用客户端扫码导入 · 本地生成，不经过第三方</div></div>' : "") +
      "</div>";

    // Token 管理
    var toks = d.tokens || [];
    html += '<div class="card"><div class="card-h"><div><div class="card-t">附加 Token</div><div class="card-d">主令牌随密码生成，改密码后失效；附加 Token 可单独吊销、可设有效期，适合分配给不同设备。</div></div></div>';
    if (S.ui.newToken) {
      html += '<div class="card" style="margin:0 0 14px;background:var(--ok-soft);border-color:transparent;box-shadow:none"><div class="card-t" style="font-size:13px">已创建：' + esc(S.ui.newToken.name) + '</div>' +
        '<div class="linkbox" style="margin-top:8px"><input class="input" id="newTokInput" readonly value="' + esc(S.ui.newToken.link) + '"><button class="btn primary sm" data-a="copyNewToken">' + I.copy + '复制</button></div>' +
        '<div class="hint" style="margin-top:6px">只显示这一次，关闭后无法再次查看。</div></div>';
    }
    html += '<div class="list-item"><div><div class="li-t">主令牌 <span class="badge">默认</span></div><div class="li-d">随密码创建 · ' + (stt.tokenNeverExpire ? "永不过期" : "有效期 7 天，过期后自动换新") + " · 当前登录与服务端共享</div></div></div>";
    toks.forEach(function (t) {
      html += '<div class="list-item"><div><div class="li-t">' + esc(t.name) + '</div><div class="li-d">创建 ' + esc(fmtFull(t.createdAt)) + " · " + (t.expiresAt ? "到期 " + esc(fmtFull(t.expiresAt)) : "永不过期") + " · " + (t.lastUsedAt ? "最近使用 " + esc(rel(t.lastUsedAt)) : "尚未使用") + (t.note ? " · " + esc(t.note) : "") + '</div></div>' +
        '<div class="row-r"><button class="btn sm danger" data-a="revokeToken" data-id="' + esc(t.id) + '" data-name="' + esc(t.name) + '">吊销</button></div></div>';
    });
    html += '<form data-form="token" class="form-grid" style="margin-top:16px">' +
      '<div class="field"><label for="tokName">名称</label><input class="input" id="tokName" name="name" maxlength="40" placeholder="例如：书房电脑"></div>' +
      '<div class="field"><label for="tokDays">有效期（天，留空为永久）</label><input class="input" id="tokDays" name="days" type="number" min="1" max="3650" placeholder="永不过期"></div>' +
      '<div class="full btn-row"><button class="btn" type="submit">' + I.plus + "创建 Token</button></div></form></div>";

    // 订阅路径
    html += '<div class="card"><div class="card-h"><div><div class="card-t">订阅路径</div><div class="card-d">当前：<code class="mono">/' + esc(stt.subPath) + '</code>。修改后旧链接立即失效（Token 不变）。</div></div></div>' +
      '<form data-form="sub" class="linkbox"><input class="input mono" name="subPath" value="' + esc(stt.subPath) + '" maxlength="64" pattern="[A-Za-z0-9_\\-]{1,64}" required>' +
      '<button class="btn" type="submit">保存</button></form></div>';
    return html;
  }

  // ---- 页面：路由 ----
  function renderRouting() {
    var d = S.d, stt = d.settings, st = d.state;
    var html = '<div class="page-head"><div><h1>路由</h1><div class="sub">SNI、传输、运行模式与分流规则</div></div></div>';

    // SNI
    var groups = [];
    var byGroup = {};
    (d.sniPresets || []).forEach(function (p) {
      if (!byGroup[p.group]) { byGroup[p.group] = []; groups.push(p.group); }
      byGroup[p.group].push(p);
    });
    html += '<div class="cols"><div><div class="card"><div class="card-h"><div><div class="card-t">MASQUE SNI</div><div class="card-d">当前生效：<code class="mono">' + esc(st ? st.sni : "—") + '</code>。更改后立即重建订阅。</div></div></div>' +
      '<form data-form="sni">' +
      '<div class="field"><label for="sniPreset">预设域名</label><select class="input" id="sniPreset" name="sniPreset">' +
      groups.map(function (g) {
        return '<optgroup label="' + esc(g) + '">' + byGroup[g].map(function (p) {
          return '<option value="' + esc(p.value) + '"' + (stt.sniPreset === p.value ? " selected" : "") + ">" + esc(p.label) + "</option>";
        }).join("") + "</optgroup>";
      }).join("") + "</select>" +
      '<div class="hint">预设都是 Cloudflare 侧可达的大站域名，用于伪装 MASQUE 握手的 SNI。</div></div>' +
      '<div class="field" style="margin-top:14px"><label for="sniCustom">自定义 SNI</label><input class="input mono" id="sniCustom" name="sniCustom" value="' + esc(stt.sniCustom) + '" placeholder="example.com（仅在选择「自定义」时生效）" maxlength="253"></div>' +
      '<div class="btn-row" style="margin-top:14px"><button class="btn" type="submit">保存 SNI</button></div></form></div></div>';

    // 模式
    html += '<div><div class="card"><div class="card-h"><div><div class="card-t">运行模式</div><div class="card-d">切换后立即重建订阅。基础模式更轻、节点少；全家桶包含 MasqueOverMasque 与 VPNGate 家宽节点源。</div></div></div>' +
      '<div class="row"><div><div class="row-t">当前模式</div><div class="row-d">MoM 全家桶：节点更多但需要 mihomo Alpha 与内层 WARP；基础 MASQUE：只保留 4×7 + 官方域名接入点。</div></div>' +
      '<div class="row-r">' + segGroup("mode", stt.mode, [["mom", "MoM 全家桶"], ["warp", "基础 MASQUE"]]) + "</div></div></div></div></div>";

    // 传输与拥塞
    html += '<div class="card"><div class="card-h"><div><div class="card-t">传输与拥塞控制</div><div class="card-d">CC 只影响内层 QUIC/H3；外层 MASQUE 可选 BBR。修改后重建订阅。</div></div></div>' +
      '<form data-form="transport">' +
      '<div class="row"><div><div class="row-t">内层拥塞控制</div><div class="row-d">默认 BBRv3 在抗丢包与吞吐上更均衡；cubic 更省 CPU。</div></div><div class="row-r">' + segGroup("ccMode", stt.ccMode, [["bbr3", "BBRv3"], ["bbr", "BBR"], ["cubic", "Cubic"], ["reno", "Reno"]]) + "</div></div>" +
      '<div class="row"><div><div class="row-t">外层拥塞控制</div><div class="row-d">外层 BBR 仅在内核支持时生效，默认开启。</div></div><div class="row-r">' + segGroup("outerCc", stt.outerCc, [["bbr", "BBR"], ["", "关闭"]]) + "</div></div>" +
      '<div class="row"><div><div class="row-t">BBR Profile</div><div class="row-d">外层为 BBR 时的档位。</div></div><div class="row-r">' + segGroup("bbrProfile", stt.bbrProfile, [["standard", "Standard"], ["conservative", "Conservative"], ["aggressive", "Aggressive"]]) + "</div></div>" +
      switchRow("IPv6 传输", "在订阅里加入 IPv6 接入点并开启 ipv6；纯 IPv4 网络关闭可减少一半无效节点。", "ipv6", stt.ipv6) +
      switchRow("UDP 转发", "为 masque 节点写入 udp 字段；关闭后 QUIC 流量走 TCP 兜底。", "udp", stt.udp) +
      '<div class="row"><div><div class="row-t">MTU</div><div class="row-d">1200–1500，默认 1280。链路异常时优先尝试 1280。</div></div><div class="row-r"><input class="input" style="width:96px" type="number" name="mtu" min="1200" max="1500" value="' + esc(stt.mtu) + '"></div></div>' +
      '<div class="btn-row" style="margin-top:14px"><button class="btn" type="submit">保存传输设置</button></div></form></div>';

    // 分流规则
    html += '<div class="card"><div class="card-h"><div><div class="card-t">分流与规则集</div><div class="card-d">完整档 = 原项目 27 个规则集；精简档保留常用 21 个；MRS 档改用 MetaCubeX 官方二进制规则集，加载更快。</div></div></div>' +
      '<form data-form="routing">' +
      '<div class="row"><div><div class="row-t">规则集档位</div><div class="row-d">MRS 仅支持 domain 规则集，其余走 GeoIP / 内联规则。</div></div><div class="row-r">' + segGroup("rulesetMode", stt.rulesetMode, [["full", "完整"], ["lite", "精简"], ["mrs", "MRS"]]) + "</div></div>" +
      switchRow("广告拦截", "关闭后移除 Anti-AD、BanProgramAD、adobe、IDM 等净化规则集。", "adblock", stt.adblock) +
      '<div class="row"><div><div class="row-t">规则源</div><div class="row-d">GitHub 直连不稳时可切到 jsDelivr，或填自己的反代前缀。</div></div><div class="row-r">' + segGroup("ruleSource", stt.ruleSource, [["github", "GitHub"], ["jsdelivr", "jsDelivr"], ["custom", "自定义"]]) + "</div></div>" +
      '<div class="field" style="margin-top:10px"><label for="rulePrefix">自定义规则源前缀</label><input class="input mono" id="rulePrefix" name="rulePrefix" value="' + esc(stt.rulePrefix) + '" placeholder="https://your-mirror.example.com/（规则源选「自定义」时生效）"></div>' +
      '<div class="field" style="margin-top:14px"><label for="customRules">自定义规则</label><textarea class="input mono" id="customRules" name="customRules" rows="4" placeholder="每行一条，例如：&#10;DOMAIN-SUFFIX,example.com,🚀 节点选择&#10;IP-CIDR,1.2.3.0/24,DIRECT,no-resolve">' + esc(stt.customRules) + '</textarea><div class="hint">策略名只接受已有策略组、DIRECT 或 REJECT；非法行会被忽略并在重建结果里提示。</div></div>' +
      '<div style="margin-top:14px">' +
      switchRow("节点友好命名", "组合节点加地区 Emoji（🌏 亚洲1@…），便于在客户端里区分线路。", "prettyNames", stt.prettyNames) +
      '<div class="row"><div><div class="row-t">策略组图标</div><div class="row-d">使用 Qure 图标库（jsDelivr），客户端需联网加载图标。</div></div><div class="row-r"><input class="switch" type="checkbox" name="groupIcons"' + (stt.groupIcons ? " checked" : "") + "></div></div>" +
      '<div class="row"><div><div class="row-t">客户端自动更新间隔（小时）</div><div class="row-d">写入 profile-update-interval 响应头，1–168。</div></div><div class="row-r"><input class="input" style="width:96px" type="number" name="updateInterval" min="1" max="168" value="' + esc(stt.updateInterval) + '"></div></div>' +
      '<div class="row"><div><div class="row-t">订阅名称</div><div class="row-d">显示在客户端配置列表与 profile-title 响应头。</div></div><div class="row-r"><input class="input" style="width:200px" name="profileName" maxlength="40" value="' + esc(stt.profileName) + '"></div></div>' +
      "</div>" +
      '<div class="btn-row" style="margin-top:14px"><button class="btn" type="submit">保存分流设置</button></div></form></div>';

    // VPNGate
    if (stt.mode === "mom") {
      html += '<div class="card"><div class="card-h"><div><div class="card-t">VPNGate 家宽节点源</div><div class="card-d">订阅里的 proxy-provider 会带内部 Token 请求 <code class="mono">/api/vpngate</code>，响应缓存 5 分钟。limit 为「每个国家」的节点上限。</div></div></div>' +
        '<form data-form="vpngate">' +
        switchRow("启用 VPNGate 家宽分组", "关闭后订阅中不再包含 🏠 VPNGate家宽 与 proxy-provider。", "vgEnabled", stt.vgEnabled) +
        switchRow("通过 WARP 直连拉取 / 拨号", "开启后 provider 的 proxy / dialer-proxy 指向 WARP直连，避免直连 OpenVPN 暴露本机 IP。", "vgUseWarp", stt.vgUseWarp) +
        switchRow("仅住宅 / 家宽节点", "过滤掉机房特征的 HostName 与 219.100.37.* 段。", "vgResidential", stt.vgResidential) +
        '<div class="row"><div><div class="row-t">每国家节点上限</div><div class="row-d">1–30，默认 15。</div></div><div class="row-r"><input class="input" style="width:96px" type="number" name="vgLimit" min="1" max="30" value="' + esc(stt.vgLimit) + '"></div></div>' +
        '<div class="row" style="flex-direction:column;align-items:stretch"><div class="row-t" style="margin-bottom:8px">国家 / 地区</div><div class="chips">' +
        (d.vgCountries || []).map(function (c) {
          return '<label class="chip' + (stt["vg" + c[0]] ? " on" : "") + '"><input type="checkbox" name="vg' + c[0] + '"' + (stt["vg" + c[0]] ? " checked" : "") + ">" + esc(c[1]) + " " + esc(c[0]) + "</label>";
        }).join("") + "</div></div>" +
        '<div class="btn-row" style="margin-top:14px"><button class="btn" type="submit">保存 VPNGate 设置</button></div></form></div>';
    }
    return html;
  }

  // ---- 页面：设置 ----
  function renderSettings() {
    var d = S.d, stt = d.settings;
    var html = '<div class="page-head"><div><h1>设置</h1><div class="sub">安全、诊断、通知、用量与备份</div></div></div>';

    // 安全
    var strength = "";
    html += '<div class="card"><div class="card-h"><div><div class="card-t">安全</div><div class="card-d">修改密码会让所有订阅 Token 立即失效，并需要重新登录。</div></div></div>' +
      '<div class="row"><div><div class="row-t">主令牌永不过期</div><div class="row-d">关闭后主令牌 7 天过期，客户端需重新导入新链接；已有附加 Token 不受影响。</div></div><div class="row-r"><input class="switch" type="checkbox" data-a="toggleNever"' + (stt.tokenNeverExpire ? " checked" : "") + "></div></div>" +
      '<form data-form="password" class="form-grid" style="margin-top:12px">' +
      '<div class="field full"><label for="pwCur">当前密码</label><input class="input" id="pwCur" name="current" type="password" autocomplete="current-password" required></div>' +
      '<div class="field"><label for="pwNext">新密码（至少 8 位）</label><input class="input" id="pwNext" name="next" type="password" autocomplete="new-password" minlength="8" required></div>' +
      '<div class="field"><label for="pwNext2">确认新密码</label><input class="input" id="pwNext2" name="next2" type="password" autocomplete="new-password" minlength="8" required></div>' +
      '<div class="full btn-row"><button class="btn" type="submit">修改密码</button><span class="hint" id="pwHint"></span></div></form></div>';

    // 诊断
    var diagHtml = "";
    if (S.ui.diag) {
      diagHtml = S.ui.diag.map(function (x) {
        return '<div class="diag-item"><span class="dot ' + esc(x.status) + '"></span><div><div class="diag-n">' + esc(x.name) + '</div><div class="diag-d">' + esc(x.detail) + "</div></div></div>";
      }).join("");
    } else {
      diagHtml = '<div class="hint">运行诊断会检查 KV、WARP 设备、Opera 落地、订阅缓存、Token、VPNGate、最近错误，以及面板域名的 ECH 发布状态。</div>';
    }
    html += '<div class="card"><div class="card-h"><div><div class="card-t">诊断</div><div class="card-d">逐项检查运行依赖与面板域名安全状态。</div></div><button class="btn sm" data-a="diagnose">' + I.refresh + '运行诊断</button></div>' + diagHtml + "</div>";

    // 通知
    html += '<div class="card"><div class="card-h"><div><div class="card-t">通知</div><div class="card-d">重建失败、注册失败、登录被限速时推送。留空即关闭。</div></div></div>' +
      '<form data-form="notify" class="form-grid">' +
      '<div class="field"><label for="tgToken">Telegram Bot Token</label><input class="input mono" id="tgToken" name="tgToken" type="password" autocomplete="off" value="' + esc(stt.tgToken) + '" placeholder="123456:ABC..."></div>' +
      '<div class="field"><label for="tgChat">Telegram Chat ID</label><input class="input mono" id="tgChat" name="tgChat" value="' + esc(stt.tgChat) + '" placeholder="123456789 或 -100..."></div>' +
      '<div class="field full"><label for="webhookUrl">Webhook URL（HTTPS）</label><input class="input mono" id="webhookUrl" name="webhookUrl" type="password" autocomplete="off" value="' + esc(stt.webhookUrl) + '" placeholder="https://example.com/hook"></div>' +
      '<div class="full btn-row"><button class="btn" type="submit">保存通知设置</button><button class="btn ghost" type="button" data-a="testNotify">发送测试</button></div></form></div>';

    // 用量
    var usageHtml = '<div class="hint">可选：填入 Cloudflare Account ID 与只读 API Token（权限 Workers Analytics: Read），查看近 24 小时 Workers 请求与 KV 操作，提前感知免费额度。</div>';
    if (S.ui.usage) {
      var u = S.ui.usage;
      if (!u.ok) usageHtml = '<div class="hint">查询失败：' + esc(u.error || "未知错误") + "</div>";
      else usageHtml = u.items.map(function (it) {
        var pct = Math.max(0, Math.min(100, Math.round(it.value / it.limit * 100)));
        var cls = pct >= 90 ? "err" : pct >= 70 ? "warn" : "";
        return '<div style="margin-top:12px"><div style="display:flex;justify-content:space-between;font-size:13px"><span>' + esc(it.label) + '</span><span class="muted">' + esc(it.value.toLocaleString()) + " / " + esc(it.limit.toLocaleString()) + " · " + pct + '%</span></div><div class="meter ' + cls + '"><i style="width:' + pct + '%"></i></div></div>';
      }).join("");
    }
    html += '<div class="card"><div class="card-h"><div><div class="card-t">用量统计</div><div class="card-d">调用 Cloudflare GraphQL Analytics API。</div></div><button class="btn sm" data-a="usage">查询用量</button></div>' + usageHtml +
      '<form data-form="usage" class="form-grid" style="margin-top:14px">' +
      '<div class="field"><label for="cfAccountId">Account ID</label><input class="input mono" id="cfAccountId" name="cfAccountId" value="' + esc(stt.cfAccountId) + '" placeholder="32 位十六进制"></div>' +
      '<div class="field"><label for="cfApiToken">API Token</label><input class="input mono" id="cfApiToken" name="cfApiToken" type="password" autocomplete="off" value="' + esc(stt.cfApiToken) + '" placeholder="Workers Analytics: Read"></div>' +
      '<div class="full btn-row"><button class="btn" type="submit">保存用量设置</button></div></form></div>';

    // 备份
    html += '<div class="card"><div class="card-h"><div><div class="card-t">备份与恢复</div><div class="card-d">导出包含设置、附加 Token 与订阅信息；「含密钥」还会带上 WARP 私钥，请妥善保管。</div></div></div>' +
      '<div class="btn-row"><button class="btn" data-a="backup">导出设置</button><button class="btn" data-a="backup" data-secrets="1">导出（含密钥）</button></div>' +
      '<form data-form="restore" style="margin-top:14px"><div class="field"><label for="restoreText">粘贴备份 JSON</label><textarea class="input mono" id="restoreText" name="data" rows="3" placeholder=\\'{"version":"2.0.0",...}\\'></textarea></div>' +
      '<div class="btn-row" style="margin-top:8px"><button class="btn" type="submit">从备份恢复</button><span class="hint">恢复设置后会自动重建订阅；是否恢复 WARP 设备取决于备份内容。</span></div></form>' +
      '<div style="margin-top:18px;padding-top:14px;border-top:1px solid var(--line-soft)"><div class="li-t" style="color:var(--err)">危险区域</div><div class="btn-row" style="margin-top:10px">' +
      '<button class="btn sm danger" data-a="resetSettings">重置设置</button><button class="btn sm danger" data-a="resetAll">清空全部数据</button></div></div></div>';

    // 关于
    html += '<div class="card"><div class="card-h"><div><div class="card-t">关于</div><div class="card-d">Opera-Masque Worker v' + esc(d.version) + ' · 单文件 Worker，零运行时依赖。</div></div><button class="btn sm" data-a="checkUpdate">检查更新</button></div>' +
      '<div class="hint">需要 mihomo Alpha（支持 masque 与 dialer-proxy）；VPNGate 家宽使用 openvpn 类型，需要较新版本。本项目仅供学习与个人自用，请遵守当地法律与 Cloudflare 服务条款。</div></div>';
    return html;
  }

  // ---- 页面：日志 ----
  function renderLogs() {
    var logs = S.d.logs || [];
    return '<div class="page-head"><div><h1>日志</h1><div class="sub">审计与重建记录 · 共 ' + logs.length + ' 条</div></div>' +
      '<div class="head-r"><button class="btn sm" data-a="reload">' + I.refresh + '刷新</button><button class="btn sm danger" data-a="clearLogs">' + I.trash + '清空</button></div></div>' +
      '<div class="card">' + logList(logs) + "</div>";
  }

  // ---- 渲染 ----
  function render() {
    var p = page();
    var v = $("#view");
    if (!v) return;
    var html = p === "sub" ? renderSub() : p === "routing" ? renderRouting() : p === "settings" ? renderSettings() : p === "logs" ? renderLogs() : renderOverview();
    v.innerHTML = html;
    $$(".nav a").forEach(function (a) { a.classList.toggle("on", a.getAttribute("data-p") === p); });
    if (p === "routing") {
      // 分段控件由 data-a=seg 写入 hidden input
    }
    // 移动端格式切换显示
    var fm = $("#fmtMobile");
    if (fm) fm.style.display = window.matchMedia("(max-width:860px)").matches ? "" : "none";
  }

  async function refreshAll() {
    await reload();
    render();
  }

  // ---- 表单序列化 ----
  function readForm(f) {
    var out = {};
    $$("[name]", f).forEach(function (el) {
      if (el.type === "checkbox") out[el.name] = el.checked;
      else if (el.type === "number") out[el.name] = el.value === "" ? 0 : Number(el.value);
      else out[el.name] = el.value;
    });
    return out;
  }

  async function saveAndRebuild(url, body, btn, okMsg) {
    return withBtn(btn, async function () {
      var j = await post(url, body);
      await reload();
      render();
      toast(j.warning ? (okMsg + "，但重建有提示：" + j.warning) : okMsg, j.warning ? "" : "ok");
      return j;
    });
  }

  // ---- 事件：点击 ----
  var A = {
    async refresh(el) {
      await withBtn(el, async function () {
        await refresh();
        render();
      });
    },
    async register(el) {
      if (S.d.warp) {
        var ok = await confirmDlg({ title: "更换外层 WARP 设备", message: "将注册新的外层 MASQUE 设备，旧的 29 个接入点节点会失效，订阅链接不变。", okText: "继续更换" });
        if (!ok) return;
      }
      await withBtn(el, async function () {
        await post("/api/actions/register-warp", {});
        await reload(); render();
        toast("WARP 注册成功，正在生成订阅…", "ok");
        try { await refresh(); render(); } catch (e) { toast("订阅重建失败：" + e.message, "err"); }
      });
    },
    async registerInner(el) {
      if (S.d.warpInner) {
        var ok = await confirmDlg({ title: "更换内层 WARP 设备", message: "将注册新的内层 MASQUE 设备，MasqueOverMasque 节点会更新。", okText: "继续更换" });
        if (!ok) return;
      }
      await withBtn(el, async function () {
        await post("/api/actions/register-inner", {});
        await reload(); render();
        toast("内层 WARP 注册成功", "ok");
        try { await refresh(); render(); } catch (e) { toast("订阅重建失败：" + e.message, "err"); }
      });
    },
    async resetWarp(el) {
      var ok = await confirmDlg({ title: "重注册外层 WARP", message: "将清空当前外层设备并重新注册。旧节点立即失效，若注册失败需要重新手动注册。", okText: "清空并重注册", danger: true });
      if (!ok) return;
      await withBtn(el, async function () {
        await post("/api/actions/reset-warp", {});
        await reload(); render();
        toast("已重注册外层 WARP", "ok");
        try { await refresh(); render(); } catch (e) { toast("订阅重建失败：" + e.message, "err"); }
      });
    },
    copy(el) {
      var v = el.getAttribute("data-v") || "clash";
      var link = S.d.links ? S.d.links[v] : "";
      var input = $("#subLink");
      if (input && input.value) link = input.value;
      copyText(link).then(function () { toast("已复制到剪贴板", "ok"); }, function () { toast("复制失败，请手动选择复制", "err"); });
    },
    copyNewToken() {
      var input = $("#newTokInput");
      if (input) copyText(input.value).then(function () { toast("已复制", "ok"); });
    },
    dl(el) {
      var v = el.getAttribute("data-v") || "clash";
      var link = (S.d.links && S.d.links[v]) || "";
      var a = document.createElement("a");
      a.href = link; a.download = FORMATS[v] ? FORMATS[v].file : "subscription.yaml";
      document.body.appendChild(a); a.click(); a.remove();
    },
    qr() { S.ui.qr = !S.ui.qr; render(); },
    fmt(el) { S.ui.fmt = el.getAttribute("data-v"); render(); },
    seg(el) {
      var name = el.getAttribute("data-seg"), v = el.getAttribute("data-v");
      var wrap = el.closest(".seg");
      $$("button", wrap).forEach(function (b) { b.classList.toggle("on", b === el); });
      var form = el.closest("form") || el.closest(".card");
      var hid = form ? form.querySelector('input[name="' + name + '"]') : null;
      if (hid) hid.value = v;
      if (name === "mode") {
        post("/api/settings/general", { mode: v }).then(function (j) {
          return reload().then(function () { render(); toast(j.warning ? ("已切换模式，但重建提示：" + j.warning) : "已切换为" + (v === "mom" ? " MoM 全家桶" : "基础 MASQUE"), j.warning ? "" : "ok"); });
        }).catch(function (e) { toast(e.message, "err"); });
      }
    },
    async toggleNever(el) {
      try {
        await post("/api/settings/security", { tokenNeverExpire: el.checked });
        await reload(); render();
        toast("已更新主令牌策略", "ok");
      } catch (e) { el.checked = !el.checked; toast(e.message, "err"); }
    },
    async revokeToken(el) {
      var ok = await confirmDlg({ title: "吊销 Token", message: "吊销「" + el.getAttribute("data-name") + "」后，使用该 Token 的设备将无法再拉取订阅。", okText: "吊销", danger: true });
      if (!ok) return;
      await withBtn(el, async function () {
        await post("/api/tokens/revoke", { id: el.getAttribute("data-id") });
        await reload(); render();
        toast("已吊销", "ok");
      });
    },
    async reload() { await reload(); render(); toast("已刷新", "ok"); },
    async clearLogs() {
      var ok = await confirmDlg({ title: "清空日志", message: "将删除全部审计日志，不可恢复。", okText: "清空", danger: true });
      if (!ok) return;
      await post("/api/logs/clear", {});
      await reload(); render();
      toast("日志已清空", "ok");
    },
    async diagnose(el) {
      await withBtn(el, async function () {
        var j = await api("/api/diagnose");
        S.ui.diag = j.items || [];
        render();
      });
    },
    async usage(el) {
      await withBtn(el, async function () {
        var j = await api("/api/usage");
        S.ui.usage = j;
        render();
      });
    },
    async testNotify(el) {
      await withBtn(el, async function () {
        var j = await post("/api/actions/notify-test", {});
        toast(j.sent ? "已发送测试通知" : "未配置通知渠道", j.sent ? "ok" : "");
      });
    },
    async backup(el) {
      var secrets = el.getAttribute("data-secrets") === "1";
      if (secrets) {
        var ok = await confirmDlg({ title: "导出含密钥备份", message: "文件将包含 WARP 私钥与各种 Token，泄露即等于订阅被完全接管。", okText: "继续导出", danger: true });
        if (!ok) return;
      }
      var j = await api("/api/backup" + (secrets ? "?secrets=1" : ""));
      var blob = new Blob([JSON.stringify(j.backup, null, 2)], { type: "application/json" });
      var a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = "opera-masque-backup-" + new Date().toISOString().slice(0, 10) + ".json";
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(function () { URL.revokeObjectURL(a.href); }, 3000);
      toast("备份已导出", "ok");
    },
    async resetSettings() {
      var ok = await confirmDlg({ title: "重置设置", message: "仅清除设置（SNI、传输、路由、通知等），保留密码、WARP 设备与订阅缓存。", okText: "重置设置", danger: true });
      if (!ok) return;
      await post("/api/reset", { scope: "settings" });
      S.ui = { fmt: "clash", qr: false, diag: null, usage: null, newToken: null, backup: "" };
      await reload(); render();
      toast("设置已重置", "ok");
    },
    async resetAll() {
      var ok = await confirmDlg({ title: "清空全部数据", message: "将删除密码、WARP 设备、Token、日志、订阅缓存等全部 KV 数据，且不可恢复。操作完成后需要重新初始化。", okText: "清空全部", danger: true });
      if (!ok) return;
      await post("/api/reset", { scope: "all" });
      location.href = "/";
    },
    async checkUpdate(el) {
      await withBtn(el, async function () {
        try {
          var j = await api("/api/check-update");
          if (j.hasUpdate) toast("发现新版本 " + j.latest + "（当前 " + j.current + "）", "ok");
          else toast(j.latest ? "已是最新版本 " + j.current : j.note || "未获取到版本信息", "ok");
        } catch (e) { toast(e.message, "err"); }
      });
    }
  };

  var FORMS = {
    async sni(data, f) {
      await saveAndRebuild("/api/settings/sni", data, f.querySelector("[type=submit]"), "SNI 已保存");
    },
    async transport(data, f) {
      await saveAndRebuild("/api/settings/transport", data, f.querySelector("[type=submit]"), "传输设置已保存");
    },
    async routing(data, f) {
      await saveAndRebuild("/api/settings/routing", data, f.querySelector("[type=submit]"), "分流设置已保存");
    },
    async vpngate(data, f) {
      await saveAndRebuild("/api/settings/vpngate", data, f.querySelector("[type=submit]"), "VPNGate 设置已保存");
    },
    async sub(data, f) {
      await saveAndRebuild("/api/settings/sub-path", data, f.querySelector("[type=submit]"), "订阅路径已更新");
    },
    async token(data, f) {
      await withBtn(f.querySelector("[type=submit]"), async function () {
        var j = await post("/api/tokens", { name: data.name, days: Number(data.days) || 0 });
        await reload();
        S.ui.newToken = { name: j.record.name, link: j.link };
        render();
        toast("Token 已创建", "ok");
      });
    },
    async notify(data, f) {
      await withBtn(f.querySelector("[type=submit]"), async function () {
        await post("/api/settings/notify", data);
        await reload(); render();
        toast("通知设置已保存", "ok");
      });
    },
    async usage(data, f) {
      await withBtn(f.querySelector("[type=submit]"), async function () {
        await post("/api/settings/usage", data);
        await reload(); render();
        toast("用量设置已保存", "ok");
      });
    },
    async password(data, f) {
      if (data.next !== data.next2) { toast("两次输入的新密码不一致", "err"); return; }
      await withBtn(f.querySelector("[type=submit]"), async function () {
        try {
          await post("/api/password", { current: data.current, next: data.next });
          toast("密码已修改，请重新登录", "ok");
          setTimeout(function () { location.href = "/"; }, 900);
        } catch (e) { toast(e.message, "err"); }
      });
    },
    async restore(data, f) {
      var raw = (data.data || "").trim();
      if (!raw) { toast("请先粘贴备份 JSON", "err"); return; }
      var parsed;
      try { parsed = JSON.parse(raw); } catch (e) { toast("JSON 格式不正确", "err"); return; }
      var ok = await confirmDlg({ title: "从备份恢复", message: "将覆盖当前设置" + (parsed.warp || parsed.warpInner ? "与 WARP 设备" : "") + "，并自动重建订阅。", okText: "恢复" });
      if (!ok) return;
      await withBtn(f.querySelector("[type=submit]"), async function () {
        try {
          var j = await post("/api/restore", { backup: parsed });
          await reload(); render();
          toast(j.warning ? ("已恢复，重建提示：" + j.warning) : "已恢复并重建订阅", j.warning ? "" : "ok");
        } catch (e) { toast(e.message, "err"); }
      });
    }
  };

  document.addEventListener("click", function (e) {
    var el = e.target.closest ? e.target.closest("[data-a]") : null;
    if (!el) return;
    var name = el.getAttribute("data-a");
    if (name === "toggleNever") return;
    if (A[name]) { e.preventDefault(); A[name](el, e); }
  });
  document.addEventListener("change", function (e) {
    var el = e.target;
    if (el && el.getAttribute && el.getAttribute("data-a") === "toggleNever") A.toggleNever(el);
    if (el && el.classList && el.classList.contains("chip")) {
      var cb = el.querySelector("input");
      if (cb) el.classList.toggle("on", cb.checked);
    }
  });
  document.addEventListener("submit", function (e) {
    var f = e.target.closest ? e.target.closest("form[data-form]") : null;
    if (!f) return;
    e.preventDefault();
    var h = FORMS[f.getAttribute("data-form")];
    if (h) h(readForm(f), f);
  });
  window.addEventListener("hashchange", function () { S.ui.qr = false; render(); });

  async function initApp() {
    var side = $("#side");
    if (side) {
      side.innerHTML =
        '<div class="brand"><div class="brand-mark">M</div><div><div class="brand-name">MASQUE</div><div class="brand-sub">Opera × WARP</div></div></div>' +
        '<nav class="nav">' +
        '<a href="#/overview" data-p="overview">' + I.overview + "<span>概览</span></a>" +
        '<a href="#/sub" data-p="sub">' + I.sub + "<span>订阅</span></a>" +
        '<a href="#/routing" data-p="routing">' + I.routing + "<span>路由</span></a>" +
        '<a href="#/settings" data-p="settings">' + I.settings + "<span>设置</span></a>" +
        '<a href="#/logs" data-p="logs">' + I.logs + "<span>日志</span></a>" +
        "</nav>" +
        '<div class="side-foot">' +
        '<button type="button" data-a="theme" id="themeBtn">' + I.moon + "<span>切换主题</span></button>" +
        '<button type="button" onclick="location.href=\\'/logout\\'">' + I.logout + "<span>退出登录</span></button>" +
        '<div class="ver">v' + esc(S.d.version) + " · 单文件 Worker</div></div>";
      $("#themeBtn").addEventListener("click", themeToggle);
    }
    var tb = $("#themeBtnM");
    if (tb) tb.addEventListener("click", themeToggle);
    render();
    // 后台刷新一次数据，避免使用过期的 boot 数据
    reload().then(render).catch(function () {});
  }

  if (mode === "app") initApp();
  else initAuth();
})();`;
function bootJson(obj) {
  return JSON.stringify(obj).replace(/</g, "\\u003c").replace(/\u2028/g, "\\u2028").replace(/\u2029/g, "\\u2029");
}
var BRAND = '<div class="brand"><div class="brand-mark">M</div><div><div class="brand-name">MASQUE</div><div class="brand-sub">Opera × WARP</div></div></div>';
function authPage(kind) {
  const isSetup = kind === "setup";
  return '<div class="auth"><div class="auth-card">' + BRAND + "<h1>" + (isSetup ? "初始化管理面板" : "登录管理面板") + '</h1><p class="muted">' + (isSetup ? "设置管理密码后即可注册 WARP 并生成订阅。密码至少 8 位，无法通过网页找回。" : "输入管理密码以管理订阅、线路与令牌。") + '</p><form id="authForm" method="post" action="' + (isSetup ? "/api/setup" : "/login") + '"><div class="field"><label for="password">' + (isSetup ? "设置密码" : "管理密码") + '</label><input class="input" id="password" name="password" type="password" autocomplete="' + (isSetup ? "new-password" : "current-password") + '" required minlength="8" autofocus></div>' + (isSetup ? '<div class="field"><label for="password2">确认密码</label><input class="input" id="password2" name="password2" type="password" autocomplete="new-password" required minlength="8"></div>' : "") + '<div class="auth-msg" id="authMsg"></div><button class="btn primary" type="submit" style="height:40px">' + (isSetup ? "完成初始化" : "登录") + '</button></form><div class="auth-foot">' + (isSetup ? "初始化后自动登录；订阅链接在生成后出现。" : "登录态 30 天 · 订阅链接不依赖登录") + "</div></div></div>";
}
function gatePage() {
  return '<div class="auth"><div class="auth-card">' + BRAND + '<h1>访问验证</h1><p class="muted">本站已开启访问密码，请输入访问密码后继续。</p><form id="authForm" method="post" action="/gate"><div class="field"><label for="password">访问密码</label><input class="input" id="password" name="password" type="password" autocomplete="current-password" required autofocus></div><div class="auth-msg" id="authMsg"></div><button class="btn primary" type="submit" style="height:44px">进入</button></form><div class="auth-foot">访问密码由部署者在 Cloudflare 环境变量 <code class="mono">ACCESS_PASSWORD</code> 中设置 · 验证后本设备 30 天免输</div></div></div>';
}
function noKvPage() {
  return '<div class="auth"><div class="auth-card">' + BRAND + '<h1>缺少 KV 绑定</h1><p class="muted">当前 Worker / Pages 项目还没有绑定名为 <code class="mono">KV</code> 的 KV 命名空间。</p><div class="hint">在 Cloudflare 控制台的 Worker → 设置 → 绑定 中添加 KV 命名空间，变量名填 <code class="mono">KV</code>，保存后刷新本页。</div></div></div>';
}
function appPage() {
  return '<div class="app"><aside class="side" id="side"></aside><div class="main"><div class="topbar">' + BRAND + '<div class="topbar-r"><button class="btn icon ghost" id="themeBtnM" type="button" aria-label="切换主题"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg></button></div></div><div id="view"></div></div></div><dialog id="dlg" class="dlg"><div class="dlg-b"><div class="dlg-t" id="dlgT"></div><div class="dlg-m" id="dlgM"></div></div><div class="dlg-f"><button class="btn ghost" id="dlgCancel" type="button">取消</button><button class="btn primary" id="dlgOk" type="button">确定</button></div></dialog>';
}
function renderShell({ mode = "app", boot = null } = {}) {
  const body = mode === "setup" ? authPage("setup") : mode === "login" ? authPage("login") : mode === "gate" ? gatePage() : mode === "nokv" ? noKvPage() : appPage();
  const bootScript = boot ? `<script>window.__BOOT__=${bootJson(boot)};</script>` : "";
  return `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><meta name="color-scheme" content="light dark"><meta name="robots" content="noindex,nofollow"><link rel="icon" href="data:,"><title>MASQUE 管理面板</title><script>try{var t=localStorage.getItem('om-theme');document.documentElement.dataset.theme=t||(matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light')}catch(e){}</script><style>` + CSS + '</style></head><body data-mode="' + (mode === "app" ? "app" : mode) + '">' + body + bootScript + "<script>" + CLIENT_JS + "</script></body></html>";
}

// src/index.js
var COOKIE = "om_session";
var COOKIE_MAX_AGE = 30 * 24 * 3600;
var SEC_HEADERS = {
  "x-content-type-options": "nosniff",
  "referrer-policy": "no-referrer",
  "x-frame-options": "DENY",
  "permissions-policy": "camera=(), microphone=(), geolocation=()"
};
var CSP = "default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; img-src data:; connect-src 'self'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'";
function htmlRes(body, status = 200) {
  return new Response(body, {
    status,
    headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store", "content-security-policy": CSP, ...SEC_HEADERS }
  });
}
function notFound() {
  return new Response("Not Found", { status: 404, headers: { "content-type": "text/plain; charset=utf-8", ...SEC_HEADERS } });
}
function cookieHeader(token) {
  return `${COOKIE}=${token}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${COOKIE_MAX_AGE}`;
}
function checkCsrf(req, url) {
  const site = req.headers.get("sec-fetch-site");
  if (site && site !== "same-origin" && site !== "none") return { ok: false, error: "跨站请求被拒绝" };
  const origin = req.headers.get("origin");
  if (origin && origin !== url.origin) return { ok: false, error: "Origin 不匹配" };
  return { ok: true };
}
async function sha256hex(text) {
  const d = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return [...new Uint8Array(d)].map((b) => b.toString(16).padStart(2, "0")).join("");
}
function subBaseHeaders(settings) {
  return {
    "cache-control": "no-store",
    "x-content-type-options": "nosniff",
    "referrer-policy": "no-referrer",
    "profile-title": "base64:" + b64utf8(settings.profileName),
    "profile-update-interval": String(settings.updateInterval)
  };
}
async function handleSubscription(req, env, ctx, url, settings) {
  const cred = await env.KV.get(K_CRED, "json");
  if (!cred) return notFound();
  const cookie = readCookie(req, COOKIE);
  const authed = !!(cookie && await verifyToken(cred, cookie, true));
  let matched = null;
  if (!authed) {
    const token = url.searchParams.get("token") || "";
    if (!token) return notFound();
    matched = await verifyAnyToken(env, cred, token, settings.tokenNeverExpire);
    if (!matched) return notFound();
  }
  if (matched && matched.kind === "token" && ctx && typeof ctx.waitUntil === "function") {
    ctx.waitUntil(touchToken(env, matched.id).catch(() => {
    }));
  }
  const origin = url.origin;
  const yaml = await ensureConfig(env, { ctx, origin });
  if (!yaml) {
    return new Response("# 尚未注册 WARP 或尚未生成订阅，请打开管理面板完成初始化\n", {
      status: 503,
      headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store", ...SEC_HEADERS }
    });
  }
  const target = String(url.searchParams.get("target") || "clash").toLowerCase();
  if (target === "shadowrocket" || target === "sr") {
    const warp = await env.KV.get(K_WARP, "json");
    if (!warp || !warp.privateKey) return notFound();
    const text = buildShadowrocketLinks(warp, { sni: resolveSni(settings) });
    return new Response(text, {
      status: 200,
      headers: {
        ...subBaseHeaders(settings),
        "content-type": "text/plain; charset=utf-8",
        "content-disposition": 'inline; filename="opera-masque-shadowrocket.txt"'
      }
    });
  }
  if (target === "usque") {
    const warp = await env.KV.get(K_WARP, "json");
    if (!warp || !warp.privateKey) return notFound();
    const cfg = buildUsqueConfig(warp, { sni: resolveSni(settings) });
    return new Response(JSON.stringify(cfg, null, 2) + "\n", {
      status: 200,
      headers: {
        ...subBaseHeaders(settings),
        "content-type": "application/json; charset=utf-8",
        "content-disposition": 'inline; filename="usque-config.json"'
      }
    });
  }
  const headers = { ...subBaseHeaders(settings), "content-type": "text/yaml; charset=utf-8", "content-disposition": `inline; filename="${settings.subPath}.yaml"` };
  const etag = `"${(await sha256hex(yaml)).slice(0, 20)}"`;
  headers.etag = etag;
  if (req.headers.get("if-none-match") === etag) return new Response(null, { status: 304, headers });
  if (settings.quotaGB > 0) {
    const total = settings.quotaGB * 1024 ** 3;
    const expire = settings.expireDate ? Math.floor((/* @__PURE__ */ new Date(`${settings.expireDate}T23:59:59Z`)).getTime() / 1e3) : 0;
    headers["subscription-userinfo"] = `upload=0; download=0; total=${total}; expire=${expire}`;
  }
  return new Response(yaml, { status: 200, headers });
}
async function buildOverview(env, { url, cred, settings }) {
  const [state, warp, warpInner, logs, tokens, lastErr] = await Promise.all([
    env.KV.get(K_STATE, "json"),
    env.KV.get(K_WARP, "json"),
    env.KV.get(K_WARP_INNER, "json"),
    getLogs(env),
    listTokens(env),
    env.KV.get(K_ERR, "json")
  ]);
  const defaultToken = await signToken(cred, settings.tokenNeverExpire);
  const accessPw = accessPassword(env);
  const pwq = accessPw ? `&pw=${encodeURIComponent(accessPw)}` : "";
  const base = `${url.origin}/${settings.subPath}?token=${encodeURIComponent(defaultToken)}${pwq}`;
  const safeWarp = (w) => w && w.privateKey ? { deviceId: w.deviceId, ipv4: w.ipv4, ipv6: w.ipv6, registeredAt: w.registeredAt, hasKey: true } : null;
  return {
    mode: "app",
    version: VERSION,
    origin: url.origin,
    host: url.host,
    subPath: settings.subPath,
    defaultToken,
    links: {
      clash: base,
      shadowrocket: `${base}&target=shadowrocket`,
      usque: `${base}&target=usque`
    },
    tokens: tokens.map((t) => ({ id: t.id, name: t.name, note: t.note || "", createdAt: t.createdAt, expiresAt: t.expiresAt || null, lastUsedAt: t.lastUsedAt || null })),
    settings,
    state: state || null,
    warp: safeWarp(warp),
    warpInner: safeWarp(warpInner),
    logs: logs.slice(0, 120),
    lastError: lastErr || null,
    sniPresets: SNI_PRESETS,
    vgCountries: VG_COUNTRY_KEYS.map((c) => [c, VPNGATE_COUNTRY_META[c] || c])
  };
}
async function getUsage(settings) {
  if (!settings.cfAccountId || !settings.cfApiToken) return { ok: false, error: "请先填写 Account ID 与 API Token" };
  const now = /* @__PURE__ */ new Date();
  const since = new Date(now.getTime() - 24 * 3600 * 1e3);
  const dayStart = since.toISOString().slice(0, 10);
  const dayEnd = now.toISOString().slice(0, 10);
  const query = `query($acc:String!,$start:Time!,$end:Time!,$d1:Date!,$d2:Date!){
  viewer { accounts(filter:{accountTag:$acc}) {
    workersInvocationsAdaptive(limit:100, filter:{datetime_geq:$start, datetime_leq:$end}) { sum { requests errors subrequests } }
    kvOperationsAdaptiveGroups(limit:100, filter:{date_geq:$d1, date_leq:$d2}) { sum { requests } dimensions { actionType } }
  } }
}`;
  try {
    const r = await fetchWithTimeout(
      "https://api.cloudflare.com/client/v4/graphql",
      {
        method: "POST",
        headers: { authorization: `Bearer ${settings.cfApiToken}`, "content-type": "application/json" },
        body: JSON.stringify({ query, variables: { acc: settings.cfAccountId, start: since.toISOString(), end: now.toISOString(), d1: dayStart, d2: dayEnd } })
      },
      1e4
    );
    const j = await r.json();
    if (Array.isArray(j.errors) && j.errors.length) return { ok: false, error: j.errors.map((e) => e.message).join("; ").slice(0, 300) };
    const acc = j?.data?.viewer?.accounts?.[0];
    if (!acc) return { ok: false, error: "未找到该 Account（请检查 Account ID 与 Token 的 Workers Analytics 读取权限）" };
    const reqs = (acc.workersInvocationsAdaptive || []).reduce((a, x) => a + (x.sum?.requests || 0), 0);
    const errs = (acc.workersInvocationsAdaptive || []).reduce((a, x) => a + (x.sum?.errors || 0), 0);
    const kv = {};
    for (const x of acc.kvOperationsAdaptiveGroups || []) {
      const t = x.dimensions?.actionType || "other";
      kv[t] = (kv[t] || 0) + (x.sum?.requests || 0);
    }
    const kvWrite = kv.write || 0;
    const kvRead = Object.entries(kv).filter(([k]) => k !== "write").reduce((a, [, v]) => a + v, 0);
    return {
      ok: true,
      items: [
        { label: "Workers 请求（近 24h，免费版 100,000/天）", value: reqs, limit: 1e5 },
        { label: "Workers 错误（近 24h）", value: errs, limit: Math.max(1e3, reqs) },
        { label: "KV 读取（今日，免费版 100,000/天）", value: kvRead, limit: 1e5 },
        { label: "KV 写入（今日，免费版 1,000/天）", value: kvWrite, limit: 1e3 }
      ]
    };
  } catch (e) {
    return { ok: false, error: String(e?.message || e) };
  }
}
function cmpVersion(a, b) {
  const pa = String(a).replace(/^v/, "").split(".").map(Number);
  const pb = String(b).replace(/^v/, "").split(".").map(Number);
  for (let i = 0; i < 3; i++) {
    const x = pa[i] || 0, y = pb[i] || 0;
    if (x !== y) return x > y ? 1 : -1;
  }
  return 0;
}
async function checkUpdate(env) {
  const repo = env && env.UPDATE_REPO ? String(env.UPDATE_REPO) : "";
  if (!/^[\w.-]+\/[\w.-]+$/.test(repo)) {
    return { ok: true, hasUpdate: false, current: VERSION, latest: "", note: "未配置更新源（在 Worker 变量里设置 UPDATE_REPO=用户名/仓库名 后可检查 GitHub Release）" };
  }
  try {
    const r = await fetchWithTimeout(`https://api.github.com/repos/${repo}/releases/latest`, {
      headers: { "user-agent": "opera-masque-worker", accept: "application/vnd.github+json" }
    }, 8e3);
    if (!r.ok) return { ok: true, hasUpdate: false, current: VERSION, latest: "", note: `更新源返回 HTTP ${r.status}` };
    const j = await r.json();
    const latest = String(j.tag_name || "").replace(/^v/, "");
    return { ok: true, hasUpdate: !!latest && cmpVersion(latest, VERSION) > 0, current: VERSION, latest, url: j.html_url || "" };
  } catch (e) {
    return { ok: true, hasUpdate: false, current: VERSION, latest: "", note: "检查更新失败：" + String(e?.message || e) };
  }
}
async function handleApi(req, env, ctx, url, path, method, { cred, settings, ip }) {
  const origin = url.origin;
  if (method === "GET" || method === "HEAD") {
    if (path === "/api/overview") return json(await buildOverview(env, { url, cred, settings }));
    if (path === "/api/state") {
      const state = await env.KV.get(K_STATE, "json");
      return json({ ok: true, state: state || null, settings, version: VERSION });
    }
    if (path === "/api/logs") return json({ ok: true, logs: await getLogs(env) });
    if (path === "/api/tokens") return json({ ok: true, tokens: await listTokens(env) });
    if (path === "/api/diagnose") return json({ ok: true, items: await runDiagnose(env, { host: url.hostname }) });
    if (path === "/api/usage") return json(await getUsage(settings));
    if (path === "/api/check-update") return json(await checkUpdate(env));
    if (path === "/api/backup") {
      const secrets = url.searchParams.get("secrets") === "1";
      const backupSettings = { ...settings };
      if (!secrets) {
        backupSettings.tgToken = "";
        backupSettings.cfApiToken = "";
        backupSettings.webhookUrl = "";
        backupSettings.vgToken = "";
      }
      const backup = { version: VERSION, exportedAt: (/* @__PURE__ */ new Date()).toISOString(), settings: backupSettings, tokens: await listTokens(env) };
      if (secrets) {
        backup.warp = await env.KV.get(K_WARP, "json");
        backup.warpInner = await env.KV.get(K_WARP_INNER, "json");
      }
      return json({ ok: true, backup });
    }
    return json({ ok: false, error: "Not Found" }, 404);
  }
  if (method !== "POST") return json({ ok: false, error: "Method Not Allowed" }, 405);
  const body = await readJson(req);
  if (path === "/api/actions/register-warp" || path === "/api/register-warp") {
    const w = await registerWarpToKv(env, "cf-worker");
    await addLog(env, "warp", `注册外层 WARP 成功：${w.ipv4 || "-"}`);
    return json({ ok: true, warp: { ipv4: w.ipv4, ipv6: w.ipv6, registeredAt: w.registeredAt } });
  }
  if (path === "/api/actions/register-inner") {
    const w = await registerInnerToKv(env);
    await addLog(env, "warp", `注册内层 WARP 成功：${w.ipv4 || "-"}`);
    return json({ ok: true, warpInner: { ipv4: w.ipv4, ipv6: w.ipv6, registeredAt: w.registeredAt } });
  }
  if (path === "/api/actions/reset-warp" || path === "/api/reset-warp") {
    await env.KV.delete(K_WARP);
    await env.KV.delete(K_WARP_CD);
    const w = await registerWarpToKv(env, "cf-worker");
    await addLog(env, "warp", `重注册外层 WARP：${w.ipv4 || "-"}`, "warn");
    return json({ ok: true });
  }
  if (path === "/api/actions/refresh" || path === "/api/refresh") {
    try {
      const state = await rebuild(env, { ctx, origin, trigger: "manual" });
      await addLog(env, "refresh", `手动重建：${state.stats.combos} 个组合节点 · 落地 ${state.stats.landings}`);
      return json({ ok: true, state });
    } catch (e) {
      return json({ ok: false, error: String(e?.message || e) }, 502);
    }
  }
  if (path === "/api/actions/notify-test") {
    const sent = await sendNotify(settings, "测试通知", `来自管理面板的测试消息（${(/* @__PURE__ */ new Date()).toISOString()}）`);
    return json({ ok: true, sent });
  }
  const applyAndRebuild = async (patch, logType, logMsg) => {
    const next = await patchSettings(env, patch);
    await addLog(env, logType, logMsg);
    let warning = "";
    try {
      const st = await rebuild(env, { ctx, origin, trigger: logType });
      if (st.warnings && st.warnings.length) warning = st.warnings.join("；");
    } catch (e) {
      warning = String(e?.message || e);
    }
    return json({ ok: true, warning, settings: next });
  };
  if (path === "/api/settings/sni" || path === "/api/sni") {
    const preset = String(body.sniPreset || DEFAULT_SNI);
    if (!SNI_PRESETS.some((p2) => p2.value === preset)) return json({ ok: false, error: "未知的 SNI 预设" }, 400);
    let sniCustom = settings.sniCustom;
    if (preset === "custom") {
      const n = normalizeSni(body.sniCustom);
      if (!n) return json({ ok: false, error: "自定义 SNI 不是合法域名（只填主机名，如 example.com）" }, 400);
      sniCustom = n;
    }
    return applyAndRebuild({ sniPreset: preset, sniCustom }, "sni", `SNI 切换为 ${preset === "custom" ? sniCustom : preset}`);
  }
  if (path === "/api/settings/congestion" || path === "/api/congestion") {
    const ccMode = normalizeCc(body.ccMode);
    const outerCc = normalizeOuterCc(body.outerCc);
    const bbrProfile = normalizeBbrProfile(body.bbrProfile);
    return applyAndRebuild({ ccMode, outerCc, bbrProfile }, "congestion", `拥塞控制：${ccMode} / 外层 ${outerCc || "off"} / ${bbrProfile}`);
  }
  if (path === "/api/settings/transport") {
    const ipv6 = !!body.ipv6, udp = !!body.udp, mtu = clampInt(body.mtu, 1200, 1500, 1280);
    return applyAndRebuild({ ipv6, udp, mtu }, "transport", `传输：ipv6=${ipv6} udp=${udp} mtu=${mtu}`);
  }
  if (path === "/api/settings/general") {
    const mode = body.mode === "warp" ? "warp" : "mom";
    return applyAndRebuild({ mode }, "mode", `运行模式切换为 ${mode === "mom" ? "MoM 全家桶" : "基础 MASQUE"}`);
  }
  if (path === "/api/settings/routing") {
    if (body.ruleSource === "custom" && !/^https:\/\//i.test(String(body.rulePrefix || ""))) {
      return json({ ok: false, error: "自定义规则源前缀必须以 https:// 开头" }, 400);
    }
    const patch = {
      rulesetMode: body.rulesetMode,
      adblock: !!body.adblock,
      ruleSource: body.ruleSource,
      rulePrefix: body.rulePrefix,
      customRules: body.customRules,
      prettyNames: !!body.prettyNames,
      groupIcons: !!body.groupIcons,
      updateInterval: body.updateInterval,
      profileName: body.profileName
    };
    return applyAndRebuild(patch, "routing", `分流设置更新（档位 ${patch.rulesetMode}，广告拦截 ${patch.adblock ? "开" : "关"}）`);
  }
  if (path === "/api/settings/vpngate") {
    const patch = {
      vgEnabled: !!body.vgEnabled,
      vgUseWarp: !!body.vgUseWarp,
      vgResidential: !!body.vgResidential,
      vgLimit: clampInt(body.vgLimit, 1, 30, 15)
    };
    for (const c of VG_COUNTRY_KEYS) patch[`vg${c}`] = !!body[`vg${c}`];
    return applyAndRebuild(patch, "vpngate", `VPNGate 设置更新（${patch.vgEnabled ? "启用" : "关闭"}，每国家上限 ${patch.vgLimit}）`);
  }
  if (path === "/api/settings/sub-path" || path === "/api/sub-path") {
    const sp = normalizePath(body.subPath);
    if (!sp) return json({ ok: false, error: "路径只允许 1–64 位字母、数字、下划线、连字符，且不能是保留字（api / login / logout / setup）" }, 400);
    await patchSettings(env, { subPath: sp });
    await addLog(env, "settings", `订阅路径修改为 /${sp}`);
    return json({ ok: true, subPath: sp });
  }
  if (path === "/api/settings/security" || path === "/api/token-expire") {
    const val = body.tokenNeverExpire !== void 0 ? body.tokenNeverExpire : body.neverExpire;
    const on = val !== false;
    await patchSettings(env, { tokenNeverExpire: on });
    await addLog(env, "settings", `主令牌永不过期：${on ? "开" : "关"}`);
    return json({ ok: true });
  }
  if (path === "/api/settings/notify") {
    await patchSettings(env, { tgToken: body.tgToken, tgChat: body.tgChat, webhookUrl: body.webhookUrl });
    await addLog(env, "settings", "通知设置已更新");
    return json({ ok: true });
  }
  if (path === "/api/settings/usage") {
    await patchSettings(env, { cfAccountId: body.cfAccountId, cfApiToken: body.cfApiToken });
    await addLog(env, "settings", "用量统计设置已更新");
    return json({ ok: true });
  }
  if (path === "/api/password") {
    if (!await checkPassword(cred, String(body.current || ""))) return json({ ok: false, error: "当前密码不正确" }, 401);
    const vp = validatePassword(body.next);
    if (!vp.ok) return json({ ok: false, error: vp.msg }, 400);
    const nextCred = await makeCred(String(body.next));
    await env.KV.put(K_CRED, JSON.stringify(nextCred));
    await env.KV.delete(K_TOKENS);
    await clearLoginFailures(env, ip);
    await addLog(env, "password", "管理密码已修改，所有订阅 Token 与登录态失效", "warn");
    return json({ ok: true });
  }
  if (path === "/api/tokens") {
    const days = clampInt(body.days, 0, 3650, 0);
    const created = await createToken(env, cred, { name: body.name, days });
    await addLog(env, "token", `创建附加 Token：${created.record.name}${days ? `（${days} 天）` : "（永久）"}`);
    const accessPw = accessPassword(env);
    const link = `${origin}/${settings.subPath}?token=${encodeURIComponent(created.token)}${accessPw ? `&pw=${encodeURIComponent(accessPw)}` : ""}`;
    return json({ ok: true, record: created.record, link });
  }
  if (path === "/api/tokens/revoke") {
    const ok = await revokeToken(env, String(body.id || ""));
    if (ok) await addLog(env, "token", "吊销了一个附加 Token", "warn");
    return json({ ok: true });
  }
  if (path === "/api/logs/clear") {
    await env.KV.delete(K_LOGS);
    return json({ ok: true });
  }
  if (path === "/api/restore") {
    const b = body.backup;
    if (!b || typeof b !== "object" || Array.isArray(b)) return json({ ok: false, error: "备份内容为空或格式不正确" }, 400);
    const src = b.settings && typeof b.settings === "object" ? b.settings : {};
    const next = { ...settings };
    for (const k of Object.keys(DEFAULT_SETTINGS)) {
      if (k === "siteOrigin" || k === "vgToken") continue;
      if (Object.prototype.hasOwnProperty.call(src, k)) next[k] = src[k];
    }
    await saveSettings(env, next);
    if (Array.isArray(b.tokens)) await env.KV.put(K_TOKENS, JSON.stringify(b.tokens.slice(0, 20)));
    if (b.warp && b.warp.privateKey && b.warp.peerPublicKey) {
      await env.KV.put(K_WARP, JSON.stringify({ ...b.warp, registeredAt: b.warp.registeredAt || (/* @__PURE__ */ new Date()).toISOString() }));
    }
    if (b.warpInner && b.warpInner.privateKey && b.warpInner.peerPublicKey) {
      await env.KV.put(K_WARP_INNER, JSON.stringify({ ...b.warpInner, registeredAt: b.warpInner.registeredAt || (/* @__PURE__ */ new Date()).toISOString() }));
    }
    await addLog(env, "restore", "从备份恢复设置");
    let warning = "";
    try {
      if (await env.KV.get(K_WARP, "json")) await rebuild(env, { ctx, origin, trigger: "restore" });
    } catch (e) {
      warning = String(e?.message || e);
    }
    return json({ ok: true, warning });
  }
  if (path === "/api/reset") {
    if (body.scope === "all") {
      const keys = [K_CRED, "settings", K_WARP, K_WARP_INNER, K_WARP_CD, K_CFG, K_STATE, K_ERR, K_LOCK, K_LANDINGS, K_LOGS, K_TOKENS, K_CLAIM, "stat:usage:cache"];
      await Promise.all(keys.map((k) => env.KV.delete(k)));
      return json({ ok: true });
    }
    await env.KV.delete("settings");
    await addLog(env, "reset", "设置已重置为默认", "warn");
    return json({ ok: true });
  }
  return json({ ok: false, error: "Not Found" }, 404);
}
var index_default = {
  async fetch(req, env, ctx) {
    const url = new URL(req.url);
    const path = url.pathname;
    const method = req.method.toUpperCase();
    const ip = req.headers.get("cf-connecting-ip") || "0.0.0.0";
    try {
      if (!env || !env.KV) return htmlRes(renderShell({ mode: "nokv" }), 500);
      if (path !== "/api/vpngate") {
        const gate = await checkAccess(req, env, url);
        if (gate.required) {
          if (path === "/gate" && method === "POST") {
            const allowed = await loginAllowed(env, ip);
            if (!allowed.ok) return json({ ok: false, error: `尝试次数过多，请 ${allowed.retry} 秒后再试` }, 429);
            const body = await readJson(req);
            if (!safeEqual(String(body.password || ""), accessPassword(env))) {
              const n = await registerLoginFailure(env, ip);
              await addLog(env, "gate", `访问密码错误（第 ${n} 次）`, "warn");
              return json({ ok: false, error: "访问密码错误" }, 401);
            }
            await clearLoginFailures(env, ip);
            return json({ ok: true }, 200, { "set-cookie": gateCookieHeader(await accessGateKey(env)) });
          }
          if (!gate.ok) {
            if (path === "/api" || path.startsWith("/api/")) return json({ ok: false, error: "需要访问密码" }, 401);
            if (method === "GET" && (path === "/" || path === "/login" || path === "/setup" || path === "/gate")) {
              return htmlRes(renderShell({ mode: "gate" }));
            }
            return notFound();
          }
          if (path === "/gate" && method === "GET") {
            return new Response(null, { status: 302, headers: { location: "/", ...SEC_HEADERS } });
          }
        }
      }
      const settings = await getSettings(env);
      if (path === "/api/vpngate") {
        if (method !== "GET" && method !== "HEAD") return new Response("Method Not Allowed", { status: 405, headers: SEC_HEADERS });
        const tk = url.searchParams.get("token") || "";
        const ok = settings.mode === "mom" && settings.vgEnabled && settings.vgToken && safeEqual(tk, settings.vgToken);
        if (!ok) return notFound();
        return await handleVpngateRequest(req, ctx);
      }
      if (path === `/${settings.subPath}` && (method === "GET" || method === "HEAD")) {
        return await handleSubscription(req, env, ctx, url, settings);
      }
      if (path === "/logout") {
        return new Response(null, {
          status: 302,
          headers: { location: "/", "set-cookie": `${COOKIE}=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0`, ...SEC_HEADERS }
        });
      }
      if (path === "/login" && method === "POST") {
        const allowed = await loginAllowed(env, ip);
        if (!allowed.ok) return json({ ok: false, error: `尝试次数过多，请 ${allowed.retry} 秒后再试` }, 429);
        const cred2 = await env.KV.get(K_CRED, "json");
        const body = await readJson(req);
        if (!cred2 || !await checkPassword(cred2, String(body.password || ""))) {
          const n = await registerLoginFailure(env, ip);
          await addLog(env, "login", `登录失败（第 ${n} 次）`, "warn");
          if (n >= 8) notifyAsync(env, ctx, settings, "登录限速", `IP ${ip} 连续失败 ${n} 次，已触发 15 分钟限流`);
          return json({ ok: false, error: "密码错误" }, 401);
        }
        await clearLoginFailures(env, ip);
        const token = await signToken(cred2, true);
        await addLog(env, "login", "登录成功");
        return json({ ok: true }, 200, { "set-cookie": cookieHeader(token) });
      }
      if (path === "/api/setup" && method === "POST") {
        if (await env.KV.get(K_CRED)) return json({ ok: false, error: "面板已初始化" }, 409);
        const body = await readJson(req);
        const vp = validatePassword(body.password);
        if (!vp.ok) return json({ ok: false, error: vp.msg }, 400);
        const claim = await env.KV.get(K_CLAIM);
        if (claim && Date.now() - Number(claim) < 3e4) return json({ ok: false, error: "初始化进行中，请稍后重试" }, 409);
        await env.KV.put(K_CLAIM, String(Date.now()), { expirationTtl: 60 });
        try {
          const cred2 = await makeCred(String(body.password));
          await env.KV.put(K_CRED, JSON.stringify(cred2));
          await env.KV.delete(K_CLAIM);
          const token = await signToken(cred2, true);
          await addLog(env, "setup", "管理面板初始化完成");
          return json({ ok: true }, 200, { "set-cookie": cookieHeader(token) });
        } catch (e) {
          await env.KV.delete(K_CLAIM);
          throw e;
        }
      }
      const cred = await env.KV.get(K_CRED, "json");
      if (!cred) {
        if (path === "/" && method === "GET") return htmlRes(renderShell({ mode: "setup" }));
        return notFound();
      }
      const cookie = readCookie(req, COOKIE);
      const authed = !!(cookie && await verifyToken(cred, cookie, true));
      if (path === "/" && method === "GET") {
        if (!authed) return htmlRes(renderShell({ mode: "login" }));
        const boot = await buildOverview(env, { url, cred, settings });
        return htmlRes(renderShell({ mode: "app", boot }));
      }
      if (path === "/api" || path.startsWith("/api/")) {
        if (!authed) return json({ ok: false, error: "未登录" }, 401);
        if (method !== "GET" && method !== "HEAD") {
          const csrf = checkCsrf(req, url);
          if (!csrf.ok) return json({ ok: false, error: csrf.error }, 403);
        }
        return await handleApi(req, env, ctx, url, path, method, { cred, settings, ip });
      }
      return notFound();
    } catch (e) {
      return json({ ok: false, error: String(e?.message || e) }, 500);
    }
  },
  // Cron Trigger：定时重建（wrangler.toml [triggers] crons）
  async scheduled(event, env, ctx) {
    if (!env || !env.KV) return;
    const warp = await env.KV.get(K_WARP, "json");
    if (!warp || !warp.privateKey) return;
    try {
      const state = await rebuild(env, { ctx, trigger: "cron" });
      await addLog(env, "cron", `定时重建：${state.stats.combos} 个组合节点`);
    } catch {
    }
  }
};
export {
  index_default as default
};
