// src/util.js
var VERSION = "2.0.0";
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
var CSS = `:root{
  --bg:#f5f5f7;--surface:#fff;--surface-2:#fafafa;--line:#e7e8ec;--line-soft:#f0f1f4;
  --text:#111318;--text-2:#4b5563;--text-3:#8b93a1;
  --accent:#4f46e5;--accent-hover:#4338ca;--accent-soft:#eef2ff;--accent-text:#4338ca;
  --ok:#0f9d6e;--ok-soft:#e9f8f2;--warn:#b45309;--warn-soft:#fff6e5;--err:#dc2626;--err-soft:#fdecec;
  --radius:16px;--radius-s:10px;--shadow:0 1px 2px rgba(16,24,40,.04),0 1px 1px rgba(16,24,40,.03);
  --sidebar:236px;
  --font:-apple-system,BlinkMacSystemFont,"Segoe UI","PingFang SC","Hiragino Sans GB","Microsoft YaHei","Noto Sans SC",sans-serif;
  --mono:ui-monospace,SFMono-Regular,"SF Mono",Menlo,Consolas,monospace;
}
:root[data-theme=dark]{
  --bg:#0b0c10;--surface:#131418;--surface-2:#181a20;--line:#252832;--line-soft:#1c1e26;
  --text:#f3f4f6;--text-2:#a8b0bf;--text-3:#6b7382;
  --accent:#818cf8;--accent-hover:#6f7af0;--accent-soft:#1e1b4b;--accent-text:#c7d2fe;
  --ok:#34d399;--ok-soft:#0d2b22;--warn:#fbbf24;--warn-soft:#2d230b;--err:#f87171;--err-soft:#2c1214;
  --shadow:0 1px 2px rgba(0,0,0,.3);
}
*{box-sizing:border-box}
html,body{margin:0}
body{font-family:var(--font);background:var(--bg);color:var(--text);-webkit-font-smoothing:antialiased;font-size:14px;line-height:1.5}
a{color:inherit}
button{font-family:inherit}
svg{display:block}
.muted{color:var(--text-3)}
.mono{font-family:var(--mono)}
.hide{display:none!important}

/* ---------- 布局 ---------- */
.app{display:grid;grid-template-columns:var(--sidebar) minmax(0,1fr);min-height:100vh}
.side{position:sticky;top:0;height:100vh;padding:20px 14px 14px;display:flex;flex-direction:column;gap:4px;border-right:1px solid var(--line);background:var(--surface)}
.brand{display:flex;align-items:center;gap:10px;padding:2px 8px 18px}
.brand-mark{width:30px;height:30px;border-radius:9px;background:var(--text);color:var(--surface);display:grid;place-items:center;font-weight:700;font-size:15px;letter-spacing:-.5px;flex:none}
.brand-name{font-weight:650;font-size:15px;letter-spacing:.1px;line-height:1.2}
.brand-sub{font-size:11px;color:var(--text-3);margin-top:1px}
.nav{display:flex;flex-direction:column;gap:2px}
.nav a{display:flex;align-items:center;gap:10px;padding:9px 10px;border-radius:10px;color:var(--text-2);text-decoration:none;font-weight:500;font-size:13.5px;transition:background .12s,color .12s}
.nav a svg{width:17px;height:17px;flex:none}
.nav a:hover{background:var(--surface-2);color:var(--text)}
.nav a.on{background:var(--accent-soft);color:var(--accent-text)}
.side-foot{margin-top:auto;display:flex;flex-direction:column;gap:2px;padding-top:10px;border-top:1px solid var(--line-soft)}
.side-foot button{display:flex;align-items:center;gap:10px;padding:9px 10px;border:0;background:transparent;color:var(--text-2);border-radius:10px;font-size:13px;font-weight:500;cursor:pointer;text-align:left;width:100%}
.side-foot button:hover{background:var(--surface-2);color:var(--text)}
.side-foot button svg{width:17px;height:17px;flex:none}
.ver{padding:8px 10px 2px;font-size:11.5px;color:var(--text-3)}
.main{padding:30px 38px 70px;max-width:1100px;width:100%;margin:0 auto}
.topbar{display:none}

/* ---------- 标题 ---------- */
.page-head{display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:22px}
.page-head h1{margin:0;font-size:23px;font-weight:650;letter-spacing:-.02em}
.page-head .sub{font-size:12.5px;color:var(--text-3);margin-top:3px}
.head-r{display:flex;align-items:center;gap:8px;flex-wrap:wrap}

/* ---------- 通用组件 ---------- */
.pill{display:inline-flex;align-items:center;gap:6px;padding:4px 11px;border-radius:999px;font-size:12px;font-weight:550;background:var(--surface-2);color:var(--text-2);border:1px solid var(--line)}
.pill i{width:6px;height:6px;border-radius:50%;background:currentColor;display:block}
.pill.ok{background:var(--ok-soft);color:var(--ok);border-color:transparent}
.pill.warn{background:var(--warn-soft);color:var(--warn);border-color:transparent}
.pill.err{background:var(--err-soft);color:var(--err);border-color:transparent}
.card{background:var(--surface);border:1px solid var(--line);border-radius:var(--radius);box-shadow:var(--shadow);padding:20px 22px;margin-top:16px}
.card.alert{border-color:#f4caca;background:var(--err-soft)}
:root[data-theme=dark] .card.alert{border-color:#5b2428}
.card-h{display:flex;align-items:flex-start;justify-content:space-between;gap:12px;margin-bottom:12px}
.card-t{font-weight:600;font-size:15px;letter-spacing:-.005em}
.card-d{font-size:12.5px;color:var(--text-3);margin-top:2px;line-height:1.55}
.card-h + .card-b{padding-top:2px}
.grid{display:grid;gap:14px}
.stats{grid-template-columns:repeat(4,1fr);margin-bottom:2px}
.stat{background:var(--surface);border:1px solid var(--line);border-radius:var(--radius);padding:16px 18px;box-shadow:var(--shadow);min-width:0}
.stat .k{font-size:12px;color:var(--text-3)}
.stat .v{font-size:26px;font-weight:650;letter-spacing:-.025em;margin-top:5px;font-variant-numeric:tabular-nums;line-height:1.15;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.stat .s{font-size:12px;color:var(--text-3);margin-top:3px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}

.btn{display:inline-flex;align-items:center;justify-content:center;gap:7px;height:36px;padding:0 14px;border-radius:var(--radius-s);border:1px solid var(--line);background:var(--surface);color:var(--text);font-weight:550;font-size:13px;cursor:pointer;transition:background .12s,border-color .12s,opacity .12s;white-space:nowrap;text-decoration:none}
.btn:hover{background:var(--surface-2);border-color:var(--line)}
.btn svg{width:15px;height:15px;flex:none}
.btn.primary{background:var(--accent);border-color:var(--accent);color:#fff}
.btn.primary:hover{background:var(--accent-hover);border-color:var(--accent-hover)}
.btn.danger{color:var(--err);border-color:var(--line)}
.btn.danger:hover{background:var(--err-soft);border-color:#f4caca}
.btn.ghost{border-color:transparent;background:transparent}
.btn.ghost:hover{background:var(--surface-2)}
.btn.sm{height:30px;padding:0 10px;font-size:12.5px;border-radius:8px}
.btn.icon{width:36px;padding:0}
.btn:disabled{opacity:.5;cursor:not-allowed}
.btn-row{display:flex;gap:8px;flex-wrap:wrap;align-items:center}

.input,select.input,textarea.input{width:100%;height:38px;padding:0 12px;border:1px solid var(--line);border-radius:var(--radius-s);background:var(--surface);color:var(--text);font-family:inherit;font-size:13.5px;outline:none;transition:border-color .12s,box-shadow .12s}
select.input{appearance:none;-webkit-appearance:none;background-image:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='12' viewBox='0 0 24 24' fill='none' stroke='%238b93a1' stroke-width='2.5'%3E%3Cpath d='m6 9 6 6 6-6'/%3E%3C/svg%3E");background-repeat:no-repeat;background-position:right 12px center;padding-right:32px}
textarea.input{height:auto;min-height:92px;padding:10px 12px;resize:vertical;line-height:1.6}
.input:focus{border-color:var(--accent);box-shadow:0 0 0 3px var(--accent-soft)}
.input::placeholder{color:var(--text-3);opacity:.8}
.field{display:flex;flex-direction:column;gap:6px;min-width:0}
.field > label,.field > .lbl{font-size:12.5px;color:var(--text-2);font-weight:500}
.hint{font-size:12px;color:var(--text-3);line-height:1.5}
.form-grid{display:grid;grid-template-columns:1fr 1fr;gap:14px}
.form-grid .full{grid-column:1/-1}

.row{display:flex;align-items:center;justify-content:space-between;gap:18px;padding:13px 0;border-top:1px solid var(--line-soft)}
.row:first-child{border-top:0;padding-top:2px}
.row:last-child{padding-bottom:2px}
.row-t{font-size:13.5px;font-weight:500}
.row-d{font-size:12px;color:var(--text-3);margin-top:2px;line-height:1.5;max-width:560px}
.row-r{flex:none;display:flex;align-items:center;gap:8px}

.switch{appearance:none;-webkit-appearance:none;width:38px;height:22px;border-radius:999px;background:#d6d8df;position:relative;cursor:pointer;transition:background .16s;flex:none;border:0;margin:0}
:root[data-theme=dark] .switch{background:#343846}
.switch::after{content:"";position:absolute;top:2px;left:2px;width:18px;height:18px;border-radius:50%;background:#fff;box-shadow:0 1px 2px rgba(0,0,0,.22);transition:transform .16s}
.switch:checked{background:var(--accent)}
.switch:checked::after{transform:translateX(16px)}
.switch:focus-visible{outline:2px solid var(--accent);outline-offset:2px}

.seg{display:inline-flex;padding:3px;background:var(--surface-2);border:1px solid var(--line);border-radius:10px;gap:2px;flex-wrap:wrap;max-width:100%}
.seg button{border:0;background:transparent;color:var(--text-2);height:28px;padding:0 12px;border-radius:7px;font-size:12.5px;font-weight:550;cursor:pointer;white-space:nowrap}
.seg button:hover{color:var(--text)}
.seg button.on{background:var(--surface);color:var(--text);box-shadow:var(--shadow)}
:root[data-theme=dark] .seg button.on{background:#2a2d38}

.chips{display:flex;flex-wrap:wrap;gap:7px}
.chip{display:inline-flex;align-items:center;gap:5px;height:30px;padding:0 11px;border-radius:999px;border:1px solid var(--line);background:var(--surface);color:var(--text-2);font-size:12.5px;font-weight:500;cursor:pointer;user-select:none}
.chip input{display:none}
.chip.on{background:var(--accent-soft);border-color:transparent;color:var(--accent-text)}

.linkbox{display:flex;gap:8px}
.linkbox .input{font-family:var(--mono);font-size:12.5px;flex:1;min-width:0;text-overflow:ellipsis}

.alert-line{display:flex;gap:10px;align-items:flex-start;font-size:13px;line-height:1.55}
.alert-line svg{width:17px;height:17px;flex:none;margin-top:1px}

.list-item{display:flex;align-items:center;justify-content:space-between;gap:14px;padding:12px 0;border-top:1px solid var(--line-soft)}
.list-item:first-child{border-top:0;padding-top:2px}
.list-item:last-child{padding-bottom:2px}
.li-t{font-size:13.5px;font-weight:500}
.li-d{font-size:12px;color:var(--text-3);margin-top:2px;line-height:1.5}

.log{display:flex;gap:12px;padding:10px 0;border-top:1px solid var(--line-soft);font-size:13px;align-items:baseline}
.log:first-child{border-top:0;padding-top:2px}
.log time{font-family:var(--mono);font-size:11.5px;color:var(--text-3);flex:none;width:120px}
.log .msg{min-width:0;word-break:break-word;flex:1}
.badge{font-size:11px;padding:2px 7px;border-radius:6px;background:var(--surface-2);border:1px solid var(--line);color:var(--text-2);flex:none;white-space:nowrap}
.badge.err{color:var(--err);border-color:#f4caca;background:var(--err-soft)}
.badge.warn{color:var(--warn);border-color:#f5e0b8;background:var(--warn-soft)}
:root[data-theme=dark] .badge.err{border-color:#5b2428}
:root[data-theme=dark] .badge.warn{border-color:#4a3a12}

.qr{display:flex;flex-direction:column;align-items:center;gap:8px;padding:18px 0 4px}
.qr svg{width:236px;height:236px;border-radius:14px;border:1px solid var(--line);background:#fff;padding:10px}

.diag-item{display:flex;gap:10px;align-items:flex-start;padding:10px 0;border-top:1px solid var(--line-soft);font-size:13px}
.diag-item:first-child{border-top:0}
.dot{width:8px;height:8px;border-radius:50%;margin-top:6px;flex:none;background:var(--text-3)}
.dot.ok{background:var(--ok)}.dot.warn{background:var(--warn)}.dot.fail{background:var(--err)}.dot.info{background:#60a5fa}
.diag-n{font-weight:550}
.diag-d{font-size:12px;color:var(--text-3);margin-top:1px;line-height:1.5;word-break:break-word}

.meter{height:8px;border-radius:99px;background:var(--surface-2);border:1px solid var(--line);overflow:hidden;margin-top:6px}
.meter > i{display:block;height:100%;background:var(--accent);border-radius:99px}
.meter.warn > i{background:var(--warn)}
.meter.err > i{background:var(--err)}

.wizard{display:flex;flex-direction:column;gap:0}
.wz{display:flex;gap:14px;padding:14px 0;border-top:1px solid var(--line-soft);align-items:flex-start}
.wz:first-child{border-top:0;padding-top:2px}
.wz-n{width:24px;height:24px;border-radius:50%;background:var(--surface-2);border:1px solid var(--line);display:grid;place-items:center;font-size:12px;font-weight:600;color:var(--text-2);flex:none}
.wz.done .wz-n{background:var(--ok-soft);border-color:transparent;color:var(--ok)}
.wz-b{flex:1;min-width:0}
.wz-t{font-weight:550;font-size:13.5px}
.wz-d{font-size:12.5px;color:var(--text-3);margin-top:2px;line-height:1.55}

/* ---------- Toast / Dialog ---------- */
.toasts{position:fixed;top:18px;right:18px;display:flex;flex-direction:column;gap:8px;z-index:100;pointer-events:none;max-width:min(360px,calc(100vw - 32px))}
.toast{background:var(--text);color:var(--surface);padding:10px 14px;border-radius:12px;font-size:13px;box-shadow:0 8px 24px rgba(0,0,0,.18);animation:t-in .18s ease;line-height:1.45}
.toast.ok{background:var(--ok);color:#fff}
.toast.err{background:var(--err);color:#fff}
@keyframes t-in{from{opacity:0;transform:translateY(-6px)}to{opacity:1;transform:none}}
dialog.dlg{border:0;border-radius:18px;padding:0;max-width:410px;width:calc(100% - 32px);box-shadow:0 24px 60px rgba(0,0,0,.25);background:var(--surface);color:var(--text)}
dialog.dlg::backdrop{background:rgba(15,17,23,.42);backdrop-filter:blur(2px)}
.dlg-b{padding:22px 22px 6px}
.dlg-t{font-weight:650;font-size:16px}
.dlg-m{font-size:13.5px;color:var(--text-2);margin-top:8px;line-height:1.6;white-space:pre-wrap}
.dlg-f{display:flex;justify-content:flex-end;gap:8px;padding:16px 22px 20px}

/* ---------- 登录 / 初始化 / 无 KV ---------- */
.auth{min-height:100vh;display:grid;place-items:center;padding:24px}
.auth-card{width:100%;max-width:390px;background:var(--surface);border:1px solid var(--line);border-radius:20px;padding:28px;box-shadow:var(--shadow)}
.auth-card .brand{padding:0 0 20px}
.auth-card h1{font-size:19px;font-weight:650;margin:0 0 4px;letter-spacing:-.01em}
.auth-card p.muted{margin:0 0 20px;font-size:13px;line-height:1.6}
.auth-card form{display:flex;flex-direction:column;gap:12px}
.auth-msg{font-size:12.5px;color:var(--err);min-height:18px}
.auth-foot{margin-top:18px;font-size:12px;color:var(--text-3);line-height:1.6}

/* ---------- 响应式 ---------- */
@media(max-width:1000px){.stats{grid-template-columns:repeat(2,1fr)}.main{padding:26px 24px 60px}}
@media(max-width:860px){
  .app{display:block;padding-bottom:76px}
  .side{position:fixed;left:0;right:0;bottom:0;top:auto;height:auto;flex-direction:row;padding:6px 8px calc(6px + env(safe-area-inset-bottom));border-right:0;border-top:1px solid var(--line);z-index:50;justify-content:space-around;background:var(--surface)}
  .brand,.side-foot{display:none}
  .nav{flex-direction:row;flex:1;justify-content:space-around;gap:0}
  .nav a{flex:1;flex-direction:column;gap:3px;font-size:10.5px;padding:6px 4px;border-radius:10px;align-items:center;justify-content:center}
  .nav a span{font-size:10.5px}
  .main{padding:16px 16px 36px}
  .topbar{display:flex;align-items:center;justify-content:space-between;padding:2px 0 14px}
  .topbar .brand{padding:0;display:flex}
  .topbar-r{display:flex;gap:6px}
  .hide-m{display:none!important}
  .row{flex-direction:column;align-items:stretch;gap:10px}
  .row-r{justify-content:flex-end}
  .form-grid{grid-template-columns:1fr}
  .linkbox{flex-wrap:wrap}
  .linkbox .input{flex-basis:100%}
  .log{flex-wrap:wrap}
  .log time{width:auto}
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
    alert: svg('<path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><path d="M12 9v4M12 17h.01"/>')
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
      if (!pw || pw.length < 8) { msg.textContent = "密码至少 8 位"; return; }
      var btn = f.querySelector("button[type=submit]");
      btn.disabled = true;
      try {
        if (mode === "setup") await post("/api/setup", { password: pw });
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
      '<div class="stat"><div class="k">订阅节点</div><div class="v">' + (st ? combos : "—") + '</div><div class="s">' + (st ? st.stats.entries + " 接入点 × " + st.stats.landings + " 落地" : "尚未生成") + "</div></div>" +
      '<div class="stat"><div class="k">MasqueOverMasque</div><div class="v">' + (stt.mode === "mom" ? (st ? momN : "—") : "关闭") + '</div><div class="s">' + (stt.mode === "mom" ? (d.warpInner ? "内层已注册" : "未注册内层") : "基础模式") + "</div></div>" +
      '<div class="stat"><div class="k">距下次重建</div><div class="v">' + (st ? until(st.expiresAt) : "—") + '</div><div class="s">' + (st ? "上次更新 " + rel(st.updatedAt) : "尚未生成") + "</div></div>" +
      '<div class="stat"><div class="k">运行模式</div><div class="v" style="font-size:20px;margin-top:9px">' + esc(modeName) + '</div><div class="s">' + esc(modeSub) + "</div></div>" +
      "</div>";

    if (d.warp && d.links) {
      html += '<div class="card"><div class="card-h"><div><div class="card-t">订阅链接</div><div class="card-d">导入 mihomo Alpha（需支持 masque 与 dialer-proxy）。完整格式与二维码在「订阅」页。</div></div></div>' +
        '<div class="linkbox"><input class="input" id="subLink" readonly value="' + esc(d.links.clash) + '">' +
        '<button class="btn primary" data-a="copy" data-v="clash">' + I.copy + '复制</button>' +
        '<button class="btn" data-a="dl" data-v="clash">' + I.download + '下载</button></div></div>';
    }

    html += '<div class="card"><div class="card-h"><div><div class="card-t">快捷操作</div><div class="card-d">凭据刷新与设备注册都会消耗 Cloudflare 侧额度，按需操作即可。</div></div></div>' +
      '<div class="row"><div><div class="row-t">刷新 Opera 凭据并重建订阅</div><div class="row-d">重新注册 Opera 临时账号、抓取亚洲 / 欧洲 / 美洲落地并生成配置。约 3–6 秒。</div></div><div class="row-r"><button class="btn sm" data-a="refresh">' + I.refresh + '刷新</button></div></div>' +
      '<div class="row"><div><div class="row-t">' + (d.warp ? "更换外层 WARP 设备" : "注册外层 WARP 设备") + '</div><div class="row-d">重新调用 Cloudflare 客户端接口注册 MASQUE 设备，会有 35 秒冷却；推送过多可能触发 1015 限流。</div></div><div class="row-r"><button class="btn sm" data-a="register">' + (d.warp ? "更换" : "注册") + "</button></div></div>" +
      (stt.mode === "mom" ? '<div class="row"><div><div class="row-t">' + (d.warpInner ? "更换内层 WARP 设备" : "注册内层 WARP 设备") + '</div><div class="row-d">MasqueOverMasque 的第二层隧道：本机 → WARP 直连 → 内层 MASQUE → 目标。未注册时自动跳过 MoM 节点。</div></div><div class="row-r"><button class="btn sm" data-a="registerInner">' + (d.warpInner ? "更换内层" : "注册内层") + "</button></div></div>" : "") +
      '<div class="row"><div><div class="row-t">重注册外层 WARP（危险）</div><div class="row-d">清空当前外层设备并重新注册，旧节点立即失效。仅在外层节点全部不可用时使用。</div></div><div class="row-r"><button class="btn sm danger" data-a="resetWarp">重注册</button></div></div>' +
      "</div>";

    html += '<div class="card"><div class="card-h"><div><div class="card-t">最近记录</div></div><a class="btn ghost sm" href="#/logs">全部</a></div>' + logList((d.logs || []).slice(0, 5)) + "</div>";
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
    html += '<div class="card"><div class="card-h"><div><div class="card-t">MASQUE SNI</div><div class="card-d">当前生效：<code class="mono">' + esc(st ? st.sni : "—") + '</code>。更改后立即重建订阅。</div></div></div>' +
      '<form data-form="sni" class="form-grid">' +
      '<div class="field"><label for="sniPreset">预设域名</label><select class="input" id="sniPreset" name="sniPreset">' +
      groups.map(function (g) {
        return '<optgroup label="' + esc(g) + '">' + byGroup[g].map(function (p) {
          return '<option value="' + esc(p.value) + '"' + (stt.sniPreset === p.value ? " selected" : "") + ">" + esc(p.label) + "</option>";
        }).join("") + "</optgroup>";
      }).join("") + "</select>" +
      '<div class="hint">预设都是 Cloudflare 侧可达的大站域名，用于伪装 MASQUE 握手的 SNI。</div></div>' +
      '<div class="field"><label for="sniCustom">自定义 SNI</label><input class="input mono" id="sniCustom" name="sniCustom" value="' + esc(stt.sniCustom) + '" placeholder="example.com（仅在选择「自定义」时生效）" maxlength="253"></div>' +
      '<div class="full btn-row"><button class="btn" type="submit">保存 SNI</button></div></form></div>';

    // 模式
    html += '<div class="card"><div class="card-h"><div><div class="card-t">运行模式</div><div class="card-d">切换后立即重建订阅。基础模式更轻、节点少；全家桶包含 MasqueOverMasque 与 VPNGate 家宽节点源。</div></div></div>' +
      '<div class="row"><div><div class="row-t">当前模式</div><div class="row-d">MoM 全家桶：节点更多但需要 mihomo Alpha 与内层 WARP；基础 MASQUE：只保留 4×7 + 官方域名接入点。</div></div>' +
      '<div class="row-r">' + segGroup("mode", stt.mode, [["mom", "MoM 全家桶"], ["warp", "基础 MASQUE"]]) + "</div></div></div>";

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
function noKvPage() {
  return '<div class="auth"><div class="auth-card">' + BRAND + '<h1>缺少 KV 绑定</h1><p class="muted">当前 Worker / Pages 项目还没有绑定名为 <code class="mono">KV</code> 的 KV 命名空间。</p><div class="hint">在 Cloudflare 控制台的 Worker → 设置 → 绑定 中添加 KV 命名空间，变量名填 <code class="mono">KV</code>，保存后刷新本页。</div></div></div>';
}
function appPage() {
  return '<div class="app"><aside class="side" id="side"></aside><div class="main"><div class="topbar">' + BRAND + '<div class="topbar-r"><button class="btn icon ghost" id="themeBtnM" type="button" aria-label="切换主题"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg></button></div></div><div id="view"></div></div></div><dialog id="dlg" class="dlg"><div class="dlg-b"><div class="dlg-t" id="dlgT"></div><div class="dlg-m" id="dlgM"></div></div><div class="dlg-f"><button class="btn ghost" id="dlgCancel" type="button">取消</button><button class="btn primary" id="dlgOk" type="button">确定</button></div></dialog>';
}
function renderShell({ mode = "app", boot = null } = {}) {
  const body = mode === "setup" ? authPage("setup") : mode === "login" ? authPage("login") : mode === "nokv" ? noKvPage() : appPage();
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
  const base = `${url.origin}/${settings.subPath}?token=${encodeURIComponent(defaultToken)}`;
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
    const link = `${origin}/${settings.subPath}?token=${encodeURIComponent(created.token)}`;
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
