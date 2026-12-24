// src/util.js
var VERSION = "2.3.0";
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
  if (!x.length || !y.length) return false;
  const n = Math.max(x.length, y.length);
  let diff = x.length ^ y.length;
  for (let i = 0; i < n; i++) diff |= (x[i] || 0) ^ (y[i] || 0);
  return diff === 0;
}
var MAX_JSON_BYTES = 65536;
async function readJson(req) {
  try {
    const cl = Number(req.headers.get("content-length") || 0);
    if (Number.isFinite(cl) && cl > MAX_JSON_BYTES) return {};
    let text;
    if (req.body && typeof req.body.getReader === "function") {
      const reader = req.body.getReader();
      const chunks = [];
      let total = 0;
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        total += value.byteLength;
        if (total > MAX_JSON_BYTES) {
          try {
            await reader.cancel();
          } catch {
          }
          return {};
        }
        chunks.push(value);
      }
      const buf = new Uint8Array(total);
      let off = 0;
      for (const c of chunks) {
        buf.set(c, off);
        off += c.byteLength;
      }
      text = new TextDecoder().decode(buf);
    } else {
      text = await req.text();
      if (enc.encode(text).byteLength > MAX_JSON_BYTES) return {};
    }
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
      "referrer-policy": "no-referrer",
      "strict-transport-security": "max-age=31536000",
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
var VG_ALLOWED_COUNTRIES = ["JP", "KR", "US", "TW", "HK", "SG", "DE", "GB"];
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
      const resp = await fetchWithTimeout(url, {
        headers: { "User-Agent": `Mozilla/5.0 (compatible; OperaMasque-Worker/${VERSION})`, Accept: "text/plain,*/*" }
      }, 2e4);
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
    if (countries && !countries.has(n.countryCode)) return false;
    if (residentialOnly && n.isDc) return false;
    return true;
  });
  filtered.sort((a, b) => b.speed - a.speed || a.ping - b.ping);
  const perCountryLimit = Math.max(1, Math.min(30, Number(limit) || 8));
  const perCountryCount = /* @__PURE__ */ new Map();
  const selected = [];
  for (const n of filtered) {
    const c = perCountryCount.get(n.countryCode) || 0;
    if (c >= perCountryLimit) continue;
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
  const hasCountries = url.searchParams.has("countries");
  const countriesRaw = String(url.searchParams.get("countries") || "").trim();
  const residentialOnly = !["0", "false", "no"].includes(String(url.searchParams.get("residential") || "1").toLowerCase());
  const limit = Math.max(1, Math.min(30, Number(url.searchParams.get("limit") || 8) || 8));
  const allowed = new Set(VG_ALLOWED_COUNTRIES);
  const countries = hasCountries ? new Set(
    countriesRaw ? countriesRaw.split(/[,|+\s]+/).map((x) => x.trim().toUpperCase()).filter((x) => allowed.has(x)) : []
  ) : null;
  return { countries, residentialOnly, limit };
}
async function handleVpngateRequest(request, ctx) {
  const url = new URL(request.url);
  const opts = parseVpngateQuery(url);
  const yamlKey = new URL("https://vgcache.internal/v2/yaml");
  yamlKey.searchParams.set("countries", opts.countries === null ? "*" : [...opts.countries].sort().join(","));
  yamlKey.searchParams.set("residential", opts.residentialOnly ? "1" : "0");
  yamlKey.searchParams.set("limit", String(opts.limit));
  const rawKey = "https://vgcache.internal/v2/raw";
  let cache = null;
  try {
    cache = typeof caches !== "undefined" && caches.default ? caches.default : null;
  } catch {
    cache = null;
  }
  if (cache) {
    const hit = await cache.match(yamlKey.toString());
    if (hit) return new Response(hit.body, { status: hit.status, headers: hit.headers });
  }
  try {
    let raw = null;
    if (cache) {
      const rawHit = await cache.match(rawKey);
      if (rawHit) raw = await rawHit.text();
    }
    if (!raw) {
      raw = await fetchVpngateRaw();
      if (cache) {
        const rawRes = new Response(raw, {
          status: 200,
          headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "public, max-age=300" }
        });
        const p2 = cache.put(rawKey, rawRes).catch(() => {
        });
        if (ctx && typeof ctx.waitUntil === "function") ctx.waitUntil(p2);
      }
    }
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
      const p2 = cache.put(yamlKey.toString(), res.clone()).catch(() => {
      });
      if (ctx && typeof ctx.waitUntil === "function") ctx.waitUntil(p2);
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
var ANTI_AD_URL = RS + "/privacy-protection-tools/anti-AD/master/anti-ad-clash.yaml";
var RULESETS = [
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
function masqueNode(name, ip, port, priv, pub, v4, v6, sni, transport = {}, dialerProxy = null) {
  const srv = ip.includes(":") ? yq(ip) : ip;
  const extra = sni ? `
    sni: ${yq(sni)}` : "";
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
function buildEntries(warp, sni, transport = {}, warpInner = null) {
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
  if (vg.countries && Array.isArray(vg.countries)) params.set("countries", vg.countries.join(","));
  params.set("residential", vg.residential ? "1" : "0");
  params.set("limit", String(vg.limit || 15));
  if (vg.token) params.set("token", vg.token);
  const base = vg.origin ? `${vg.origin}/api/vpngate` : "/api/vpngate";
  const direct = `${base}?${params.toString()}`;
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
  const isIp = (v) => /^(25[0-5]|2[0-4]\d|1?\d?\d)(\.(25[0-5]|2[0-4]\d|1?\d?\d)){3}$/.test(v) || /^[0-9a-fA-F:]{2,45}$/.test(v) && v.includes(":");
  const landings = (Array.isArray(opera?.landings) ? opera.landings : []).map((l) => {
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
  }).filter(Boolean);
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
  const locDefs = Object.entries(byLoc).map(([loc, tags]) => gm(`${loc}线路`, "url-test", tags, { ...gi, tolerance: 80 })).join("\n\n");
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
function buildShadowrocketLinks(warp, { sni = "", transport = {} } = {}) {
  const encUri = (v) => encodeURIComponent(String(v ?? "")).replace(/%2C/g, ",");
  const cfgSni = normalizeSni(sni) || "";
  const cfgMtu = Number(transport && transport.mtu) || 0;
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
      ];
      if (cfgSni) params.push(`sni=${encUri(cfgSni)}`);
      if (cfgMtu) params.push(`mtu=${cfgMtu}`);
      lines.push(`masque://${host}:${port}?${params.join("&")}#${encUri(name)}`);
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
var VG_COUNTRY_KEYS = VG_ALLOWED_COUNTRIES;
function vgCountriesFromSettings(s) {
  return VG_COUNTRY_KEYS.filter((c) => s[`vg${c}`] !== false);
}

// src/keys.js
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
var K_TOKEN_EXP = "auth:defaultExp";
var RESET_KEYS = [
  K_CRED,
  K_SET,
  K_WARP,
  K_WARP_INNER,
  K_WARP_CD,
  K_CFG,
  K_STATE,
  K_ERR,
  K_LOCK,
  K_LANDINGS,
  K_LOGS,
  K_TOKENS,
  K_CLAIM,
  K_TOKEN_EXP
];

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
async function getDefaultToken(env, cred, neverExpire = true) {
  if (neverExpire) return `0.${await hmac(cred.hash, "0")}`;
  const now = Date.now();
  let exp = Number(await env.KV.get(K_TOKEN_EXP));
  if (!Number.isFinite(exp) || exp <= now || exp > now + TTL_MS + 6e4) {
    exp = now + TTL_MS;
    await env.KV.put(K_TOKEN_EXP, String(exp), { expirationTtl: Math.ceil(TTL_MS / 1e3) + 60 });
  }
  return `${exp}.${await hmac(cred.hash, String(exp))}`;
}
async function clearDefaultTokenExpiry(env) {
  await env.KV.delete(K_TOKEN_EXP);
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
  const raw = await env.KV.get(K_TOKENS, "json") || [];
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
  await env.KV.put(K_TOKENS, JSON.stringify(tokens));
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
  await env.KV.put(K_TOKENS, JSON.stringify(next));
  return true;
}
var TOUCH_THROTTLE_MS = 10 * 60 * 1e3;
async function touchToken(env, id) {
  const tokens = await listTokens(env);
  const rec = tokens.find((t) => t.id === id);
  if (!rec) return;
  const last = rec.lastUsedAt ? Date.parse(rec.lastUsedAt) : 0;
  if (Date.now() - last < TOUCH_THROTTLE_MS) return;
  rec.lastUsedAt = (/* @__PURE__ */ new Date()).toISOString();
  await env.KV.put(K_TOKENS, JSON.stringify(tokens));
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
  const reserved = ["login", "logout", "api", "setup", "gate", "favicon.ico"];
  if (reserved.includes(clean.toLowerCase())) return null;
  return clean;
}
var GATE_COOKIE = "__Host-om_gate";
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
    reg = await fetchWithTimeout(`${API}/reg`, {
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
    }, 15e3);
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
    patch = await fetchWithTimeout(`${API}/reg/${acc.id}`, {
      method: "PATCH",
      headers: { ...headers, Authorization: `Bearer ${acc.token}` },
      body: JSON.stringify({ key: spki, key_type: "secp256r1", tunnel_type: "masque", name: deviceName })
    }, 15e3);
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
  const peerPub = pem.includes("-----") ? pem.split(/\r?\n/).map((l) => l.trim()).filter((l) => l && !l.startsWith("-----")).join("") : pem.trim();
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
function isValidLandingIp(ip) {
  const s = String(ip || "").trim();
  if (/^(25[0-5]|2[0-4]\d|1?\d?\d)(\.(25[0-5]|2[0-4]\d|1?\d?\d)){3}$/.test(s)) return true;
  return s.includes(":") && s.length <= 45 && /^[0-9a-fA-F:]+$/.test(s);
}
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
function buildDigestHeader(wa, url, cnonce) {
  const g = (k) => (wa.match(new RegExp(`${k}="([^"]*)"`)) || [])[1] || "";
  const realm = g("realm");
  const nonce = g("nonce");
  const qop = g("qop");
  const opaque = g("opaque");
  const algo = g("algorithm") || (wa.match(/algorithm=([\w-]+)/) || [])[1] || "MD5";
  return { realm, nonce, qop, opaque, algo, uri: new URL(url).pathname, cnonce };
}
var Session = class {
  constructor() {
    this.jar = "";
  }
  _absorb(r) {
    const sc = r.headers.getSetCookie?.() || [];
    if (sc.length) this.jar = sc.map((c) => c.split(";")[0]).join("; ");
  }
  async _digestAuth(r, url) {
    const { realm, nonce, qop, opaque, algo, uri, cnonce } = buildDigestHeader(r.headers.get("www-authenticate") || "", url, randHex2(8));
    const nc = "00000001";
    const H1 = await digestHash(algo, `${API_USER}:${realm}:${API_PASS}`);
    const H22 = await digestHash(algo, `POST:${uri}`);
    const q2 = qop ? qop.split(",")[0].trim() : "";
    const resp = q2 ? await digestHash(algo, `${H1}:${nonce}:${nc}:${cnonce}:${q2}:${H22}`) : await digestHash(algo, `${H1}:${nonce}:${H22}`);
    let a = `Digest username="${API_USER}", realm="${realm}", nonce="${nonce}", uri="${uri}", response="${resp}", algorithm=${algo}`;
    if (q2) a += `, qop=${q2}, nc=${nc}, cnonce="${cnonce}"`;
    if (opaque) a += `, opaque="${opaque}"`;
    return a;
  }
  async rpc(path, params) {
    const url = `${EP}/${path}`;
    const body = new URLSearchParams(params).toString();
    const base = () => ({ ...H2, ...this.jar ? { Cookie: this.jar } : {} });
    let r = await fetchWithTimeout(url, { method: "POST", headers: base(), body }, 15e3);
    let retries = 0;
    while (r.status === 401 && retries < 2) {
      retries++;
      const auth = await this._digestAuth(r, url);
      this._absorb(r);
      r = await fetchWithTimeout(url, { method: "POST", headers: { ...base(), Authorization: auth }, body }, 15e3);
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
  const warnings = [];
  const results = await Promise.all(
    Object.entries(REGIONS).map(async ([code, loc]) => {
      let disc;
      try {
        disc = await s.rpc("discover", { serial_no: idHash, requested_geo: code });
      } catch (e) {
        warnings.push(`${loc}（${code}）discover 失败：${String(e?.message || e)}`);
        return [];
      }
      const out = [];
      const ips = disc.data?.ips || [];
      for (let i = 0; i < ips.length; i++) {
        const x = ips[i];
        const ip = String(x?.ip || "").trim();
        if (!isValidLandingIp(ip)) continue;
        const rawPort = Array.isArray(x?.port) ? Number(x.port[0]) : Number(x?.port);
        const port = Number.isInteger(rawPort) && rawPort > 0 && rawPort < 65536 ? rawPort : 443;
        out.push({
          tag: `${loc}${i + 1}`,
          loc,
          ip,
          port,
          host: `${code.toLowerCase()}${i}.sec-tunnel.com`
        });
      }
      return out;
    })
  );
  const landings = results.flat();
  if (!landings.length) throw new Error("Opera 未返回任何可用落地" + (warnings.length ? `（${warnings.join("；")}）` : ""));
  return { username: idHash, password, landings, fetchedAt: (/* @__PURE__ */ new Date()).toISOString(), warnings };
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
        headers: { "Content-Type": "application/json", "User-Agent": `OperaMasque-Worker/${VERSION}` },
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
var DEFAULT_SUB = "sub";
var CC_MODES = ["cubic", "bbr", "bbr3", "reno"];
var BBR_PROFILES = ["standard", "conservative", "aggressive"];
var RULESET_MODES = ["full", "lite", "mrs"];
var RULE_SOURCES = ["github", "jsdelivr", "custom"];
var MAX_AUDIT_LOGS = 120;
var LANDINGS_STALE_MS = 7 * 24 * 3600 * 1e3;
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
function cleanHeaderText(v, max = 40) {
  return String(v ?? "").replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim().slice(0, max);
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
  out.profileName = cleanHeaderText(s.profileName, 40) || DEFAULT_SETTINGS.profileName;
  out.updateInterval = clampInt(s.updateInterval, 1, 168, 4);
  out.quotaGB = clampInt(s.quotaGB, 0, 1e5, 0);
  const expRaw = String(s.expireDate || "");
  const expDate = /^\d{4}-\d{2}-\d{2}$/.test(expRaw) ? /* @__PURE__ */ new Date(`${expRaw}T00:00:00Z`) : null;
  out.expireDate = expDate && !Number.isNaN(expDate.getTime()) && expDate.toISOString().slice(0, 10) === expRaw ? expRaw : "";
  out.tgToken = cleanHeaderText(s.tgToken, 120);
  out.tgChat = cleanHeaderText(s.tgChat, 40);
  out.webhookUrl = /^https:\/\/[^\s]+$/i.test(String(s.webhookUrl || "")) ? cleanHeaderText(s.webhookUrl, 300) : "";
  out.cfAccountId = /^[0-9a-f]{32}$/i.test(String(s.cfAccountId || "")) ? String(s.cfAccountId) : "";
  out.cfApiToken = cleanHeaderText(s.cfApiToken, 200);
  out.siteOrigin = /^https:\/\/[^/\s]+$/i.test(String(s.siteOrigin || "")) ? String(s.siteOrigin) : "";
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
var logDedupe = /* @__PURE__ */ new Map();
var LOG_DEDUPE_MS = 5e3;
async function addLog(env, type, msg, level = "info") {
  try {
    const key = `${type}|${level}|${msg}`;
    const now = Date.now();
    const last = logDedupe.get(key) || 0;
    if (now - last < LOG_DEDUPE_MS) return;
    logDedupe.set(key, now);
    if (logDedupe.size > 300) logDedupe.clear();
    const arr = await env.KV.get(K_LOGS, "json") || [];
    const list = Array.isArray(arr) ? arr : [];
    list.unshift({ t: new Date(now).toISOString(), type, level, msg: String(msg).slice(0, 300) });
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
async function registerDeviceToKv(env, key, name) {
  const cool = await env.KV.get(K_WARP_CD);
  if (cool) {
    const left = Math.max(0, Math.ceil((Number(cool) - Date.now()) / 1e3));
    if (left > 0) throw new Error(`WARP 注册冷却中，请 ${left} 秒后再试`);
  }
  try {
    const w = await registerWarp(name);
    await env.KV.put(key, JSON.stringify(w));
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
function registerWarpToKv(env, name = "cf-worker") {
  return registerDeviceToKv(env, K_WARP, name);
}
function registerInnerToKv(env) {
  return registerDeviceToKv(env, K_WARP_INNER, "cf-worker-inner");
}
async function rebuild(env, { ctx = null, origin = "", trigger = "manual", refreshOpera = trigger === "manual" } = {}) {
  const settings = await getSettings(env);
  const warnings = [];
  let dirty = false;
  if (origin && settings.siteOrigin !== origin) {
    settings.siteOrigin = origin;
    dirty = true;
  }
  if (settings.mode === "mom" && settings.vgEnabled && !settings.vgToken) {
    settings.vgToken = randHex(16);
    dirty = true;
  }
  if (dirty) await saveSettings(env, settings);
  try {
    const warp = await getWarpCached(env);
    const warpInner = settings.mode === "mom" ? await env.KV.get(K_WARP_INNER, "json") : null;
    if (settings.mode === "mom" && (!warpInner || !warpInner.privateKey)) {
      warnings.push("尚未注册内层 WARP（MasqueOverMasque 节点已跳过）");
    }
    const cachedRaw = await env.KV.get(K_LANDINGS, "json");
    const cachedOk = !!(cachedRaw && Array.isArray(cachedRaw.landings) && cachedRaw.landings.length);
    let opera;
    let operaCached = false;
    let operaRefreshFailed = false;
    if (!refreshOpera && cachedOk) {
      opera = cachedRaw;
      operaCached = true;
    } else {
      try {
        opera = await fetchOpera();
        await env.KV.put(K_LANDINGS, JSON.stringify(opera));
        if (Array.isArray(opera.warnings) && opera.warnings.length) warnings.push(...opera.warnings);
      } catch (e) {
        if (cachedOk) {
          opera = cachedRaw;
          operaCached = true;
          operaRefreshFailed = true;
          warnings.push(`Opera 落地刷新失败，已沿用缓存（${new Date(cachedRaw.fetchedAt || 0).toISOString().slice(0, 16)}）：${String(e?.message || e)}`);
        } else {
          throw e;
        }
      }
    }
    if (operaCached && !operaRefreshFailed) {
      const fetchedMs = Date.parse(opera.fetchedAt || "");
      if (Number.isFinite(fetchedMs) && Date.now() - fetchedMs > LANDINGS_STALE_MS) {
        warnings.push(`Opera 落地缓存已超过 7 天（抓取于 ${new Date(fetchedMs).toISOString().slice(0, 16)}），建议点「刷新订阅」更新`);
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
      // 不设过期时间：生成一次后长期复用，只有手动刷新或修改设置才会重建
      expiresAt: null,
      siteOrigin: settings.siteOrigin,
      stats: built.stats,
      configSize: new TextEncoder().encode(built.yaml).length,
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
      operaCached,
      operaRefreshFailed,
      landingsFetchedAt: opera.fetchedAt || null,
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
async function rebuildWithLock(env, { ctx = null, origin = "", trigger = "auto" } = {}) {
  const lock = await env.KV.get(K_LOCK);
  if (lock && Date.now() - Number(lock) < 9e4) return null;
  await env.KV.put(K_LOCK, String(Date.now()), { expirationTtl: 120 });
  try {
    await rebuild(env, { ctx, origin, trigger, refreshOpera: false });
    return await env.KV.get(K_CFG);
  } catch {
    return null;
  } finally {
    await env.KV.delete(K_LOCK).catch(() => {
    });
  }
}
async function ensureConfig(env, { ctx = null, origin = "" } = {}) {
  const [state, yaml] = await Promise.all([env.KV.get(K_STATE, "json"), env.KV.get(K_CFG)]);
  if (yaml) {
    if (origin && (!state || state.siteOrigin !== origin)) {
      const rebuilt2 = await rebuildWithLock(env, { ctx, origin, trigger: "origin" });
      if (rebuilt2) return rebuilt2;
    }
    return yaml;
  }
  const warp = await env.KV.get(K_WARP, "json");
  if (!warp || !warp.privateKey) return null;
  const rebuilt = await rebuildWithLock(env, { ctx, origin, trigger: "auto" });
  return rebuilt || await env.KV.get(K_CFG);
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
async function runDiagnose(env, { host, origin } = {}) {
  const items = [];
  const add = (name, status, detail) => items.push({ name, status, detail });
  if (!env || !env.KV) {
    add("KV 绑定", "fail", "未绑定名为 KV 的 KV 命名空间");
    return items;
  }
  add("KV 绑定", "ok", "KV 命名空间可访问");
  try {
    await env.KV.put("diag:ping", String(Date.now()), { expirationTtl: 60 });
    await env.KV.delete("diag:ping");
    add("KV 读写权限", "ok", "读写与删除均正常");
  } catch (e) {
    add("KV 读写权限", "fail", `KV 写入失败：${String(e?.message || e)}`);
  }
  const [cred, warp, warpInner, state, lastErr, landings, settings, tokens] = await Promise.all([
    env.KV.get(K_CRED, "json"),
    env.KV.get(K_WARP, "json"),
    env.KV.get(K_WARP_INNER, "json"),
    env.KV.get(K_STATE, "json"),
    env.KV.get(K_ERR, "json"),
    env.KV.get(K_LANDINGS, "json"),
    getSettings(env),
    env.KV.get(K_TOKENS, "json")
  ]);
  add("管理密码", cred && cred.hash ? "ok" : "fail", cred && cred.hash ? `已设置（更新于 ${cred.updatedAt || "未知"}）` : "尚未初始化密码");
  const hasAccessPw = !!accessPassword(env);
  const hasSetupToken = !!String(env.SETUP_TOKEN || "").trim();
  add(
    "访问密码门禁",
    hasAccessPw ? "ok" : "info",
    hasAccessPw ? "ACCESS_PASSWORD 已启用（面板与订阅均需访问密码）" : "未设置 ACCESS_PASSWORD（仅靠管理密码 + 订阅 Token；可在 Worker 变量中设置开启）"
  );
  add(
    "初始化保护",
    hasSetupToken ? "ok" : "info",
    hasSetupToken ? "SETUP_TOKEN 已设置，首次初始化需携带初始化码" : "未设置 SETUP_TOKEN：首次初始化前请尽快完成初始化，防止被他人抢先认领"
  );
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
  let cfgInfo = { ok: false, size: 0 };
  if (state && typeof state.configSize === "number") {
    cfgInfo = { ok: true, size: state.configSize };
  } else {
    const legacyCfg = await env.KV.get(K_CFG);
    cfgInfo = { ok: !!legacyCfg, size: legacyCfg ? legacyCfg.length : 0 };
  }
  add(
    "订阅配置缓存",
    cfgInfo.ok ? "ok" : "warn",
    cfgInfo.ok ? `${(cfgInfo.size / 1024).toFixed(0)} KB · 有效（按需生成，不自动重建）` : "尚未生成，请点「刷新订阅」"
  );
  add(
    "最近重建",
    lastErr ? "fail" : state ? "ok" : "warn",
    lastErr ? `失败于 ${lastErr.at}（${lastErr.trigger || "manual"}）：${lastErr.message}` : state ? `成功于 ${state.updatedAt} · ${state.stats?.combos ?? "?"} 组合节点` : "暂无记录"
  );
  const landingsOk = !!(landings && Array.isArray(landings.landings) && landings.landings.length);
  const fetchedMs = Date.parse(landings && landings.fetchedAt || "");
  const stale = landingsOk && Number.isFinite(fetchedMs) && Date.now() - fetchedMs > LANDINGS_STALE_MS;
  add(
    "Opera 落地缓存",
    landingsOk ? state?.operaRefreshFailed || stale ? "warn" : "ok" : "warn",
    landingsOk ? `${landings.landings.length} 个落地 · 抓取于 ${String(landings.fetchedAt || "").slice(0, 16).replace("T", " ")}` + (state?.operaRefreshFailed ? " · 最近一次刷新失败，当前沿用缓存" : stale ? " · 已超过 7 天，建议刷新订阅" : "") : "还没有落地缓存：刷新订阅时会注册 Opera 临时账号并抓取"
  );
  if (origin) {
    const siteOk = settings.siteOrigin === origin;
    add(
      "站点地址",
      siteOk ? "ok" : "warn",
      siteOk ? `${origin}（与订阅内 VPNGate 节点源地址一致）` : `当前访问 ${origin}，记录为 ${settings.siteOrigin || "未记录"}；下次拉取订阅会自动重建一次以更新节点源地址`
    );
  }
  const tokenList = Array.isArray(tokens) ? tokens : [];
  const expired = tokenList.filter((t) => t && t.expiresAt && Date.parse(t.expiresAt) < Date.now()).length;
  add(
    "附加 Token",
    expired ? "warn" : "ok",
    `已启用 ${tokenList.length} 个（上限 20）${expired ? ` · 其中 ${expired} 个已过期` : ""} · 主令牌${settings.tokenNeverExpire ? "永不过期" : "7 天有效期"}`
  );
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
  --wall:url("data:image/jpeg;base64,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aaJokM5s1g0gARSgCgUiwilioWUVT51y1ndxc243DGs3WfZnz+lOCrbrO5HPrjHbFTO9s7Mrk3cb3x1m2Seny9o3nWZWaZ1virrM22wpAJDVxSgBQAKiKFqUJRYFABKAgAACwAAqwKCLACgCABCwLACpYBRVCSLINMw0zVtyN3mTpMRdSFELck1JSmbJACkolEWUAVSAABSiVYFPmyzpmWI2zc6Z6Ys1rCztCy9OfVHLtyztms9MXWc6rNGpDozrXLUmme7j6Jeed4SUQCKqNDLSszSsrC6wOjGlolAAWIqVbc0qCoKlAAgACwCwAAsKFIBUKlggssAAEKFFQsSEGpUAAQRbEWoKhBUFGmRmzUAKEsQoAKFlAC5K55s7YxTTMrcwPJct5pJWpZdJcamizHo4k69ee9Z1neY5qustZzuZ3M7zTN1c0tq4u+Wrj0851zeDpilyudIKEIrUXUzneSLBYXWsDYzoQoFgolWCgAqUACKgVBUAAFlJQSwAWAUhSVBLKAUBJUCKIASqlJKlhSKSUBRuRGTUAABSiLBZRQM8bnvy5asUsqFqkigg8k3necWJdXNmtXNzrom83PLvyuevTyes653m54l0JSTSaxNyazrLOuuvPM69WeXSS7luesxqM565XnN4sIubczU6XldZ6M0stMWyBVmsU2JqCKgqUWC3NlWCgqCgWAIAAAAqBYLLACgEBKABaSRBQApAShKC0iwksFUlhELAACiKAAFcTr5+d3ibUoFAhagpSW2XxXn06c857czFkl3rGpd9uHo59M8+3M8/biufpuHqjyt56ZzRCapNal5Z6ZXE1M6ysztvDOu15al6ueosSySzWYXWIrWZRLrCztrzl7M7hnSJvnpaJQUIqUJSpRYioWgAqCkKICggACxSUBACAlKFIJQIKJCgqCoNMjUkSoqpUSygAKIAsoAZnn1LhrWGmpZUCFqULSaWUoJTw5rfPo49zjj0caz056l6d/P3xvfPrz5782enLeOn0fm9I93H0cNTM3nUlzbOlyjWdQ5464XCyUSaUmrrCXoxZalIsRZbLZbCrnKy5CzfThZeud2EFIlWFqCiKgoLc2KhaAACpYJQCwAAAApLIAFEsCFCkAAAECoEAACrKJQACFABi8dZzhrUbmoRBErSFtzY1cWNzKNsrNIPndMTU74dCuW7OV6YN9eOpfTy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");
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
  --wall:url("data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAwICQsJCAwLCgsODQwOEh4UEhEREiUbHBYeLCcuLisnKyoxN0Y7MTRCNCorPVM+QkhKTk9OLztWXFVMW0ZNTkv/2wBDAQ0ODhIQEiQUFCRLMisyS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0v/wgARCAMgBQADASIAAhEBAxEB/8QAGgABAQEBAQEBAAAAAAAAAAAAAAECAwQFBv/EABkBAQEBAQEBAAAAAAAAAAAAAAABAgMEBf/aAAwDAQACEAMQAAAB/NDeRQEWKtgtlTTNKEFIq2FAttzbdXN01ZbaLYsqKWKJKIoikk1EioiiKSWoysRKklVFVmVUiwmbIkslCWSiBRRZUqrFUKsysWTWVkqVLFKtgWAhViwSwSyJLIgyiwCAAAAAEsFABAUJQAAtlq2XUus60SqglWWqWpnUTKzLmOSoKlARYq2DSE1c0tiygKWKtiqWW3Wsa1dJbQtpTM3kiiLayqIqzLSMqSKE1JJLJJVSVWVVJRGdZjMsliyEokqWBQS2apVsVUFszNSXOdZaglKtlFkstiwKWSiCJLIksyhIssCwCFSiiLAIAAAAAAAAus2tDUus60srSSyWg0WszUMzWY5jjAFBLCpbALYLYNXNS3NrSWhViqFtms23TNrWs23Vi6iiLazVMtEzVMtEy0MtRMzWZIJFWSaVkq5iyMy5iSyVKEqMrFlAWKWxWrFauZKM53iaksaillFLKkprKiKtkshLCSzKSyIsyShKAAAEollIsgAAAUhSAKFlrSXUu860K0zNSUUtl0ksiZ1I5WXjICooIAopYS2CpS2DVza0lqiqW2KtgLrFt6MW3VltVaFqKJbTLUTN1Emd5M50zMqmZbWTRmKTM1iMyoksCpZLCTUiKFC6lRpblask1DMuZuZpRVlW2Z1FysWKtijM1JZLCQykMosgAAAEABQEogAAFiBQCWC2WzVl1W861NStszUllli2XRLDMsy5U5SCFgsKCBaAAWUWDSK3cU3c3TVzqgoVYq0C6zdXdxq3RbVUNKk0STUM43mZyqTNtmZbpmKTLUTGN5yzNQk0kiwk1mWLCVRVRZpLpbkpMzWVznWZqS1qW2s2xZncXMq6iiSxZNRZnWYmdTKSzIIhSKSKJQAiiABQAIqIsFCKApZS2XUu8601ZrozneZc0i2WkoznWY5jjDWSKAAABoy1kWCgWC3NrVyresWtpdLYXUq2Vaiwtlt3cat6XO9NGly0M53hM51JM22ZzpWDVTLUTNYjGdyTM0jLRMqM53IzKllVFVGppm6W5iwznWWszWZotWW2zM1GsyxqKtijM1FzLFmbM3KyIIggohUhSKIoiyAIaMhRSAAlAABZS2XU1rOtNazvpZneawrJZoTWazNZy5LOMAAAAFIsABQlEoINIrWsWt3FrdzdXVza1c22lotqaaW7zutWLdMlmblEqQtZmmmI0JN5OeN5mczSTLQw3JMzUMzUjDUiW1JaS7m2VtZxneTOd4mpnRqW6I1KzneWsymottk1DE1Gs51lZnWcpLIiyAgCUABSASwSogBViwALAAAEqUus3TWs601vG+lud50xLMGs2rLCZ1mOY4SUEolQUEoBAIpZQlCAWUqK1cjdxdOlxbd75601rG9W1qrpul1TCrZjWFSQ1ck3rG5NazphaJjeExnSZyoi1MNJMZ3IzNQw1JJakVtLuaYNRnGd4ms53lrK1WrUk1KxjeW2dGotrOdxcTWWs43lcSzNkqIIhYCooAAOnMgiCAEUixVlIsAACkllLZrS6zrTXTn06WzU05zWcgKDOd5jkOEKSFIogooSiAFiKIBKtCAKirYNXKumud1eu+W9OnTn003159a1LFk1i3OLm1jUJRNXNOmuek6XBNYZmQZstSNDLUk5zckzOmTDVkw3JmbbkaaYk3iTGd5XE1GpptJdVMZ3lrnncu8tVctKxneWs53hrGdYmszUlkqJKiKIoiiUoBLBLMksAgABYUEShKJQlFtzrU1rN03vG+l2XbnneZYJAJnUy4peEWEooUikiiKIohSBQAIoilAAWUtza3vnvTr149tzt05603Mm987i2Z1LZNDNtIpJaCQsyTbNZ3cbkqGSGRZJNSM22ZytRtrOJq1nON5jnNxedtiau7I3E5Y6Zb5za6zbVzNyueemG8Y6c2sZ1mazNSWSpZKIoiiAKAqLIgiCEoiwCAAAAAAVqWzVl2305dOl6WXdzjpgzLMixJNZjgPPKlKiy2C2EWVIUgCxQEohVhSKIolACpau87s32471nu5Na7Xldb3nK61cjZbbVMaUy3lM53msTSM6Kus2SyZZ3cJnesaSwmdLZiVuZXTODUkxnpiMTcM3VSdLpJz68znjpm6w1Vzbazjplrnjpzu8c+nOdMZ1GszUlgIqIqpKIpRSKqSyJLIiogAiLAsFBKJYCyALZaupdt759Ol62a6WY6YjksgJMzUk8484BYLYsthKCiwUiiLBKW9OSoqIUiiUUBWrLqauakq3BrreN1rredt6b5a1euue7rpcbLqaMTpDlnrmubcTNulxOmDGdRIiTWsVN3nZjtednPfbj1zjWsbzktkxjpiTNaSbdGZrVk48+3OuU2XDVty3DGemLrljpzdOXPrzdMZ1GsqlysE1ACTRYpZaqTUrM1MsrIiiCIsgAAAAAACirrOq1vG+jtvG+umemThNZyiySSyTzI81oSoqpSorVxU1rnU2zbKAUikixY0MqIolAqm5pKSxEU1hVi61cWumuWrrtvhvV7a5bt7749LeklJnrDk6Ssa2OWOuLeWemTE0kk1CCYtyme3ThrPPv18vaY7XGsYkJGpuZdHVJOmJOPPrmznOkMXVrM2OWOvO648uvK9eeOnN0xNRrLUjKly0qTUXNaMrVlrTM1DE1M3KyEqJLAIiiFJQ6cqEUiiKJQtlre8a6O3Xl266Va8+OvPLM1JJnUk8g8tWBYKECqgtiqlTTNrVwTpeek0LEtMtDLUIoVRVuYFksUFAlLVFusW3p04a1fR083TV764at9OvP1XpZ0WY74OGO2K4564t5t05zcTE3JMTUYIznp14amPTrzbxz765dM46a59Znt1z2yxy78pOU2ueU65szd05Trk5ce/HThy683XlneXTE3GsTUqTRctRZNQillt0jUtzneZc51MpKWLCSzJKiAFIAAAAAC2Wt6xvbr38/p626mtXjx9PnywJMrJPGPLQAAFhKKWCoLYq3NSircjprlbnqxpmzUJVFEAk1CLbctCTQy1FlpZNKlFu8NXrvhrV9HTz9LfT28na69LlqaZ6y68+O/OuetyuU6DnnplOWevOYw1JguZm65XGfR18vTPP1+jxezPP2deXXGsY6RMTrE4tmM3dt457c2eHn9Pn1OPLtzvTlnplvE3lcTcXLctzNww1Gs22pq3VzNDnneZcZ3JrKlmdSMrIiyAJSEogCiKIoSyrZTW8a26enzejpetN2ef1+aTiszMrI8Q8tAVAACpQLFgApC2DVyrSLKQ3rms63lU6uZOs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");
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
    alert: svg('<path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><path d="M12 9v4M12 17h.01"/>'),
    nodes: svg('<circle cx="12" cy="5" r="2.4"/><circle cx="5" cy="19" r="2.4"/><circle cx="19" cy="19" r="2.4"/><path d="M12 7.4 6.4 16.8M12 7.4l5.6 9.4M7.4 19h9.2"/>'),
    layers: svg('<path d="m12 2 10 6-10 6L2 8l10-6z"/><path d="m2 14 10 6 10-6"/>'),
    clock: svg('<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>'),
    gauge: svg('<path d="M12 14 17 8"/><path d="M3.5 18a9.5 9.5 0 1 1 17 0"/>')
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
    if (r.status === 401 && path !== "/login" && path !== "/gate" && path !== "/api/setup" && path !== "/api/password") {
      location.href = "/";
      throw new Error("登录已失效，请重新登录");
    }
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
      if (mode === "setup" && pw.length < 8) { msg.textContent = "密码至少 8 位"; return; }
      var btn = f.querySelector("button[type=submit]");
      btn.disabled = true;
      try {
        if (mode === "setup") await post("/api/setup", { password: pw, setupToken: f.setupToken ? f.setupToken.value : "" });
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
  var S = { d: boot, ui: { fmt: "clash", qr: false, diag: null, usage: null, newToken: null } };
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
    if (d.state.expiresAt && Date.parse(d.state.expiresAt) < Date.now()) return { k: "warn", t: "订阅待刷新" };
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
    var warnList = [];
    if (st && st.warnings && st.warnings.length) warnList = warnList.concat(st.warnings);
    if (st && st.landingsFetchedAt) {
      var lAge = Date.now() - Date.parse(st.landingsFetchedAt);
      if (lAge > 7 * 86400000 && warnList.join(" ").indexOf("超过 7 天") < 0) {
        warnList.push("Opera 落地缓存抓取于 " + fmtFull(st.landingsFetchedAt) + "，已超过 7 天，建议点「刷新订阅」更新");
      }
    }
    if (warnList.length) {
      html += '<div class="card alert"><div class="alert-line">' + I.alert + '<div><b>重建提示</b><div style="margin-top:2px">' +
        warnList.map(function (w) { return "<div>" + esc(w) + "</div>"; }).join("") + "</div></div></div></div>";
    }

    var combos = st ? st.stats.combos : null;
    var momN = st ? st.stats.momEntries : null;
    var modeName = stt.mode === "mom" ? "MoM 全家桶" : "基础 MASQUE";
    var modeSub = stt.mode === "mom" ? ("VPNGate " + (st && st.stats.vgEnabled ? "开" : "关") + " · 规则 " + (RULESET_LABEL[stt.rulesetMode] || stt.rulesetMode)) : ("仅外层 MASQUE · 规则 " + (RULESET_LABEL[stt.rulesetMode] || stt.rulesetMode));
    html += '<div class="grid stats">' +
      '<div class="stat"><div class="k"><span class="stat-ico">' + I.nodes + '</span>订阅节点</div><div class="v">' + (st ? combos : "—") + '</div><div class="s">' + (st ? st.stats.entries + " 接入点 × " + st.stats.landings + " 落地" : "尚未生成") + "</div></div>" +
      '<div class="stat"><div class="k"><span class="stat-ico">' + I.layers + '</span>MasqueOverMasque</div><div class="v">' + (stt.mode === "mom" ? (st ? momN : "—") : "关闭") + '</div><div class="s">' + (stt.mode === "mom" ? (d.warpInner ? "内层已注册" : "未注册内层") : "基础模式") + "</div></div>" +
      '<div class="stat"><div class="k"><span class="stat-ico">' + I.clock + '</span>订阅有效期</div><div class="v">' + (st ? (st.expiresAt ? until(st.expiresAt) : "长期有效") : "—") + '</div><div class="s">' + (st ? "首次生成 " + rel(st.updatedAt) : "尚未生成") + "</div></div>" +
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
      '<div class="card"><div class="card-h"><div><div class="card-t">快捷操作</div><div class="card-d">按需手动触发，不会自动定时重建；只在首次生成、修改设置或点下面按钮时才调用外部接口并写入 KV。</div></div></div>' +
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
      '<button class="btn" data-a="qr">' + I.qr + '二维码</button>' +
      (f === "clash" ? '<button class="btn" data-a="copyImport">' + I.copy + '复制导入命令</button>' : "") + '</div>' +
      '<div class="seg" style="margin-top:12px;display:none" id="fmtMobile">' + Object.keys(FORMATS).map(function (k) {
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
    html += '<div class="list-item"><div><div class="li-t">主令牌 <span class="badge">默认</span></div><div class="li-d">随密码创建 · ' + (stt.tokenNeverExpire ? "永不过期" : "有效期 7 天，到期后自动轮换新链接") + " · 用于当前登录与订阅链接</div></div></div>";
    toks.forEach(function (t) {
      html += '<div class="list-item"><div><div class="li-t">' + esc(t.name) + '</div><div class="li-d">创建 ' + esc(fmtFull(t.createdAt)) + " · " + (t.expiresAt ? "到期 " + esc(fmtFull(t.expiresAt)) : "永不过期") + " · " + (t.lastUsedAt ? "最近使用 " + esc(rel(t.lastUsedAt)) : "尚未使用") + (t.note ? " · " + esc(t.note) : "") + '</div></div>' +
        '<div class="row-r"><button class="btn sm danger" data-a="revokeToken" data-id="' + esc(t.id) + '" data-name="' + esc(t.name) + '">吊销</button></div></div>';
    });
    html += '<form data-form="token" class="form-grid" style="margin-top:16px">' +
      '<div class="field"><label for="tokName">名称</label><input class="input" id="tokName" name="name" maxlength="40" placeholder="例如：书房电脑"></div>' +
      '<div class="field"><label for="tokDays">有效期（天，留空为永久）</label><input class="input" id="tokDays" name="days" type="number" min="1" max="3650" placeholder="永不过期"></div>' +
      '<div class="field full"><label for="tokNote">备注（可选）</label><input class="input" id="tokNote" name="note" maxlength="120" placeholder="例如：放在书房路由器上"></div>' +
      '<div class="full btn-row"><button class="btn" type="submit">' + I.plus + "创建 Token</button></div></form></div>";

    // 订阅路径
    html += '<div class="card"><div class="card-h"><div><div class="card-t">订阅路径</div><div class="card-d">当前：<code class="mono">/' + esc(stt.subPath) + '</code>。修改后旧链接立即失效（Token 不变）。</div></div></div>' +
      '<form data-form="sub" class="linkbox"><input class="input mono" name="subPath" value="' + esc(stt.subPath) + '" maxlength="64" pattern="[A-Za-z0-9_\\-]{1,64}" required>' +
      '<button class="btn" type="submit">保存</button></form></div>';
    // 订阅信息（subscription-userinfo 响应头）
    html += '<div class="card"><div class="card-h"><div><div class="card-t">订阅信息</div><div class="card-d">可选：写入 Clash 兼容的 <code class="mono">subscription-userinfo</code> 响应头（客户端显示流量与到期时间）。</div></div></div>' +
      '<form data-form="subinfo" class="form-grid">' +
      '<div class="field"><label for="quotaGB">总流量（GB，0 为不显示）</label><input class="input" id="quotaGB" name="quotaGB" type="number" min="0" max="100000" value="' + esc(stt.quotaGB) + '"></div>' +
      '<div class="field"><label for="expireDate">到期日期</label><input class="input" id="expireDate" name="expireDate" type="date" value="' + esc(stt.expireDate || "") + '"></div>' +
      '<div class="full btn-row"><button class="btn" type="submit">保存订阅信息</button></div></form></div>';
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
    html += '<div class="card"><div class="card-h"><div><div class="card-t">分流与规则集</div><div class="card-d">完整档 = 原项目 27 个规则集；精简档保留常用 18 个；MRS 档改用 MetaCubeX 官方二进制规则集，加载更快。</div></div></div>' +
      '<form data-form="routing">' +
      '<div class="row"><div><div class="row-t">规则集档位</div><div class="row-d">MRS 仅支持 domain 规则集，其余走 GeoIP / 内联规则。</div></div><div class="row-r">' + segGroup("rulesetMode", stt.rulesetMode, [["full", "完整"], ["lite", "精简"], ["mrs", "MRS"]]) + "</div></div>" +
      switchRow("广告拦截", "关闭后移除 Anti-AD、BanProgramAD、adobe、IDM 等净化规则集。", "adblock", stt.adblock) +
      '<div class="row"><div><div class="row-t">规则源</div><div class="row-d">GitHub 直连不稳时可切到 jsDelivr，或填自己的反代前缀。</div></div><div class="row-r">' + segGroup("ruleSource", stt.ruleSource, [["github", "GitHub"], ["jsdelivr", "jsDelivr"], ["custom", "自定义"]]) + "</div></div>" +
      '<div class="field" style="margin-top:10px"><label for="rulePrefix">自定义规则源前缀</label><input class="input mono" id="rulePrefix" name="rulePrefix" value="' + esc(stt.rulePrefix) + '" placeholder="https://your-mirror.example.com/（规则源选「自定义」时生效）"></div>' +
      '<div class="field" style="margin-top:14px"><label for="customRules">自定义规则</label><textarea class="input mono" id="customRules" name="customRules" rows="4" placeholder="每行一条，例如：&#10;DOMAIN-SUFFIX,example.com,🚀 节点选择&#10;IP-CIDR,1.2.3.0/24,DIRECT,no-resolve">' + esc(stt.customRules) + '</textarea><div class="hint">策略名只接受已有策略组、DIRECT 或 REJECT；非法行会被忽略并在重建结果里提示。</div></div>' +
      '<div style="margin-top:14px">' +
      switchRow("节点友好命名", "组合节点加地区 Emoji（🌏 亚洲1@…），便于在客户端里区分线路。", "prettyNames", stt.prettyNames) +
      '<div class="row"><div><div class="row-t">策略组图标</div><div class="row-d">使用 Qure 图标库（jsDelivr），客户端需联网加载图标。</div></div><div class="row-r"><input class="switch" type="checkbox" name="groupIcons"' + (stt.groupIcons ? " checked" : "") + "></div></div>" +
      '<div class="row"><div><div class="row-t">客户端自动更新间隔（小时）</div><div class="row-d">仅写入 profile-update-interval 响应头；客户端到点只会重新拉取已生成的缓存（只读），不会触发重建或写入 KV。</div></div><div class="row-r"><input class="input" style="width:96px" type="number" name="updateInterval" min="1" max="168" value="' + esc(stt.updateInterval) + '"></div></div>' +
      '<div class="row"><div><div class="row-t">订阅名称</div><div class="row-d">显示在客户端配置列表与 profile-title 响应头。</div></div><div class="row-r"><input class="input" style="width:200px" name="profileName" maxlength="40" value="' + esc(stt.profileName) + '"></div></div>' +
      "</div>" +
      '<div class="btn-row" style="margin-top:14px"><button class="btn" type="submit">保存分流设置</button></div></form></div>';

    // VPNGate
    if (stt.mode === "mom") {
      html += '<div class="card"><div class="card-h"><div><div class="card-t">VPNGate 家宽节点源</div><div class="card-d">订阅里的 proxy-provider 会带内部 Token 请求 <code class="mono">/api/vpngate</code>，原始 CSV 与结果均缓存 5 分钟。limit 为「每个国家」的节点上限。</div></div>' +
        '<button class="btn sm" type="button" data-a="rotateVgToken">轮换内部 Token</button></div>' +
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
    html += '<div class="card"><div class="card-h"><div><div class="card-t">安全</div><div class="card-d">修改密码会让所有订阅 Token 立即失效，并需要重新登录。</div></div></div>' +
      '<div class="row"><div><div class="row-t">主令牌永不过期</div><div class="row-d">关闭后主令牌 7 天过期，到期后自动轮换新链接；切换为关闭时原永久链接立即失效，需要重新导入新链接。已有附加 Token 不受影响。</div></div><div class="row-r"><input class="switch" type="checkbox" data-a="toggleNever"' + (stt.tokenNeverExpire ? " checked" : "") + "></div></div>" +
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

    // 通知（密钥类字段只写不读：留空保持不变，勾选清除才会清空）
    var sec = d.secretsSet || {};
    html += '<div class="card"><div class="card-h"><div><div class="card-t">通知</div><div class="card-d">重建失败、注册失败、登录被限速时推送。密钥字段留空表示不修改；需清除请勾选对应「清除」。</div></div></div>' +
      '<form data-form="notify" class="form-grid">' +
      '<div class="field"><label for="tgToken">Telegram Bot Token</label><input class="input mono" id="tgToken" name="tgToken" type="password" autocomplete="off" value="" placeholder="' + (sec.tgToken ? "已配置（留空保持不变）" : "123456:ABC...") + '">' +
      (sec.tgToken ? '<label class="hint" style="display:flex;gap:6px;align-items:center;margin-top:6px"><input type="checkbox" name="clearTgToken"> 清除已保存的 Token</label>' : "") + '</div>' +
      '<div class="field"><label for="tgChat">Telegram Chat ID</label><input class="input mono" id="tgChat" name="tgChat" value="' + esc(stt.tgChat) + '" placeholder="123456789 或 -100..."></div>' +
      '<div class="field full"><label for="webhookUrl">Webhook URL（HTTPS）</label><input class="input mono" id="webhookUrl" name="webhookUrl" type="password" autocomplete="off" value="" placeholder="' + (sec.webhookUrl ? "已配置（留空保持不变）" : "https://example.com/hook") + '">' +
      (sec.webhookUrl ? '<label class="hint" style="display:flex;gap:6px;align-items:center;margin-top:6px"><input type="checkbox" name="clearWebhook"> 清除已保存的 Webhook</label>' : "") + '</div>' +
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
    html += '<div class="card"><div class="card-h"><div><div class="card-t">用量统计</div><div class="card-d">调用 Cloudflare GraphQL Analytics API。API Token 留空表示不修改。</div></div><button class="btn sm" data-a="usage">查询用量</button></div>' + usageHtml +
      '<form data-form="usage" class="form-grid" style="margin-top:14px">' +
      '<div class="field"><label for="cfAccountId">Account ID</label><input class="input mono" id="cfAccountId" name="cfAccountId" value="' + esc(stt.cfAccountId) + '" placeholder="32 位十六进制"></div>' +
      '<div class="field"><label for="cfApiToken">API Token</label><input class="input mono" id="cfApiToken" name="cfApiToken" type="password" autocomplete="off" value="" placeholder="' + (sec.cfApiToken ? "已配置（留空保持不变）" : "Workers Analytics: Read") + '">' +
      (sec.cfApiToken ? '<label class="hint" style="display:flex;gap:6px;align-items:center;margin-top:6px"><input type="checkbox" name="clearCfApiToken"> 清除已保存的 Token</label>' : "") + '</div>' +
      '<div class="full btn-row"><button class="btn" type="submit">保存用量设置</button></div></form></div>';

    // 备份
    html += '<div class="card"><div class="card-h"><div><div class="card-t">备份与恢复</div><div class="card-d">导出包含设置、附加 Token 与订阅信息；「含密钥」还会带上 WARP 私钥，请妥善保管。</div></div></div>' +
      '<div class="btn-row"><button class="btn" data-a="backup">导出设置</button><button class="btn" data-a="backup" data-secrets="1">导出（含密钥）</button></div>' +
      '<form data-form="restore" style="margin-top:14px"><div class="field"><label for="restoreText">粘贴备份 JSON</label><textarea class="input mono" id="restoreText" name="data" rows="3" placeholder=\\'{"version":"2.3.0","settings":{...}}\\'></textarea></div>' +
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
      var ok = await confirmDlg({ title: "重注册外层 WARP", message: "将先注册新的外层设备，成功后再替换旧设备；若注册失败，旧设备保持可用。", okText: "重新注册", danger: true });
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
      if (input) copyText(input.value).then(function () { toast("已复制", "ok"); }, function () { toast("复制失败，请手动选择复制", "err"); });
    },
    copyImport(el) {
      var f = S.ui.fmt || "clash";
      var link = (S.d.links && S.d.links[f]) || "";
      var input = $("#subLink");
      if (input && input.value) link = input.value;
      var cmd = f === "clash" ? "clash://install-config?url=" + encodeURIComponent(link) : link;
      copyText(cmd).then(function () { toast("已复制导入命令", "ok"); }, function () { toast("复制失败，请手动选择复制", "err"); });
    },
    async rotateVgToken(el) {
      var ok = await confirmDlg({ title: "轮换 VPNGate 内部 Token", message: "将生成新的内部 Token 并重建订阅；旧订阅里的 VPNGate 节点源地址会立即失效，需要重新导入订阅。", okText: "轮换并重建", danger: true });
      if (!ok) return;
      await withBtn(el, async function () {
        var j = await post("/api/actions/rotate-vg-token", {});
        await reload(); render();
        toast(j.warning ? ("已轮换，但重建有提示：" + j.warning) : "已轮换内部 Token 并重建订阅", j.warning ? "" : "ok");
      });
    },
    async logout(el) {
      await withBtn(el, async function () {
        await post("/logout", {});
        location.href = "/";
      });
    },
    dl(el) {
      var v = el.getAttribute("data-v") || "clash";
      var link = (S.d.links && S.d.links[v]) || "";
      if (!link) { toast("暂无可下载的订阅链接", "err"); return; }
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
        withBtn(el, async function () {
          try {
            var j = await post("/api/settings/general", { mode: v });
            await reload(); render();
            toast(j.warning ? ("已切换模式，但重建提示：" + j.warning) : "已切换为" + (v === "mom" ? " MoM 全家桶" : "基础 MASQUE"), j.warning ? "" : "ok");
          } catch (e) { render(); toast(e.message, "err"); }
        });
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
      var j = await post("/api/reset", { scope: "settings" });
      S.ui = { fmt: "clash", qr: false, diag: null, usage: null, newToken: null };
      await reload(); render();
      toast(j.warning ? ("设置已重置，但重建提示：" + j.warning) : "设置已重置并为默认配置重建订阅", j.warning ? "" : "ok");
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
    async subinfo(data, f) {
      await withBtn(f.querySelector("[type=submit]"), async function () {
        await post("/api/settings/sub-info", { quotaGB: Number(data.quotaGB) || 0, expireDate: data.expireDate || "" });
        await reload(); render();
        toast("订阅信息已保存", "ok");
      });
    },
    async token(data, f) {
      await withBtn(f.querySelector("[type=submit]"), async function () {
        var j = await post("/api/tokens", { name: data.name, days: Number(data.days) || 0, note: data.note || "" });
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
    if (A[name]) {
      e.preventDefault();
      Promise.resolve(A[name](el, e)).catch(function (err) { toast((err && err.message) || "操作失败", "err"); });
    }
  });
  document.addEventListener("change", function (e) {
    var el = e.target;
    if (el && el.getAttribute && el.getAttribute("data-a") === "toggleNever") {
      A.toggleNever(el).catch(function (err) { toast((err && err.message) || "操作失败", "err"); });
    }
    var chip = el && el.closest ? el.closest(".chip") : null;
    if (chip) {
      var cb = chip.querySelector("input");
      if (cb) chip.classList.toggle("on", cb.checked);
    }
  });
  document.addEventListener("submit", function (e) {
    var f = e.target.closest ? e.target.closest("form[data-form]") : null;
    if (!f) return;
    e.preventDefault();
    var h = FORMS[f.getAttribute("data-form")];
    if (h) Promise.resolve(h(readForm(f), f)).catch(function (err) { toast((err && err.message) || "操作失败", "err"); });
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
        '<button type="button" data-a="logout">' + I.logout + "<span>退出登录</span></button>" +
        '<div class="ver">v' + esc(S.d.version) + " · 单文件 Worker</div></div>";
      $("#themeBtn").addEventListener("click", themeToggle);
    }
    var tb = $("#themeBtnM");
    if (tb) tb.addEventListener("click", themeToggle);
    // 服务端注入的 boot 数据即最新快照，直接渲染，不再重复请求 /api/overview
    render();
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
  return '<div class="auth"><div class="auth-card">' + BRAND + "<h1>" + (isSetup ? "初始化管理面板" : "登录管理面板") + '</h1><p class="muted">' + (isSetup ? "设置管理密码后即可注册 WARP 并生成订阅。密码至少 8 位，无法通过网页找回。若部署时设置了 SETUP_TOKEN，请在「初始化码」填写。" : "输入管理密码以管理订阅、线路与令牌。") + '</p><form id="authForm" method="post" action="' + (isSetup ? "/api/setup" : "/login") + '"><div class="field"><label for="password">' + (isSetup ? "设置密码" : "管理密码") + '</label><input class="input" id="password" name="password" type="password" autocomplete="' + (isSetup ? "new-password" : "current-password") + '" required' + (isSetup ? ' minlength="8"' : "") + " autofocus></div>" + (isSetup ? '<div class="field"><label for="password2">确认密码</label><input class="input" id="password2" name="password2" type="password" autocomplete="new-password" required minlength="8"></div><div class="field"><label for="setupToken">初始化码（如已配置 SETUP_TOKEN）</label><input class="input mono" id="setupToken" name="setupToken" type="password" autocomplete="off" placeholder="部署时设置了 SETUP_TOKEN 才需要填写"></div>' : "") + '<div class="auth-msg" id="authMsg"></div><button class="btn primary" type="submit" style="height:40px">' + (isSetup ? "完成初始化" : "登录") + '</button></form><div class="auth-foot">' + (isSetup ? "初始化后自动登录；订阅链接在生成后出现。" : "登录态 30 天 · 订阅链接不依赖登录") + "</div></div></div>";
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
var COOKIE = "__Host-om_session";
var COOKIE_MAX_AGE = 30 * 24 * 3600;
var SEC_HEADERS = {
  "x-content-type-options": "nosniff",
  "referrer-policy": "no-referrer",
  "x-frame-options": "DENY",
  "permissions-policy": "camera=(), microphone=(), geolocation=()",
  "strict-transport-security": "max-age=31536000"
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
var SECRET_SETTING_KEYS = ["tgToken", "cfApiToken", "webhookUrl", "vgToken"];
function publicSettings(settings) {
  const out = { ...settings };
  for (const k of SECRET_SETTING_KEYS) out[k] = "";
  return out;
}
function secretsSet(settings) {
  const out = {};
  for (const k of SECRET_SETTING_KEYS) out[k] = !!settings[k];
  return out;
}
function sanitizeBackupTokens(arr) {
  if (!Array.isArray(arr)) return null;
  const out = [];
  for (const t of arr.slice(0, 20)) {
    if (!t || typeof t !== "object") continue;
    const id = String(t.id || "");
    if (!/^[0-9a-f]{12}$/.test(id) || out.some((x) => x.id === id)) continue;
    const iso = (v) => v && !Number.isNaN(Date.parse(v)) ? new Date(v).toISOString() : null;
    out.push({
      id,
      name: String(t.name || "").trim().slice(0, 40) || `Token ${out.length + 1}`,
      note: String(t.note || "").trim().slice(0, 120),
      createdAt: iso(t.createdAt) || (/* @__PURE__ */ new Date()).toISOString(),
      expiresAt: iso(t.expiresAt),
      lastUsedAt: iso(t.lastUsedAt)
    });
  }
  return out;
}
function sanitizeBackupWarp(w) {
  if (!w || typeof w !== "object") return null;
  const priv = String(w.privateKey || "");
  const pub = String(w.peerPublicKey || "");
  if (!/^[A-Za-z0-9+/=_-]{20,512}$/.test(priv) || !/^[A-Za-z0-9+/=_-]{20,512}$/.test(pub)) return null;
  const pickIp = (v) => /^[0-9a-fA-F:.]{3,64}$/.test(String(v || "")) ? String(v) : "";
  return {
    deviceId: String(w.deviceId || "").slice(0, 64),
    token: String(w.token || "").slice(0, 256),
    privateKey: priv,
    peerPublicKey: pub,
    ipv4: pickIp(w.ipv4),
    ipv6: pickIp(w.ipv6),
    registeredAt: w.registeredAt && !Number.isNaN(Date.parse(w.registeredAt)) ? new Date(w.registeredAt).toISOString() : (/* @__PURE__ */ new Date()).toISOString()
  };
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
    const text = buildShadowrocketLinks(warp, { sni: resolveSni(settings), transport: resolveTransport(settings) });
    return new Response(text, {
      status: 200,
      headers: {
        ...subBaseHeaders(settings),
        ...SEC_HEADERS,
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
        ...SEC_HEADERS,
        "content-type": "application/json; charset=utf-8",
        "content-disposition": 'inline; filename="usque-config.json"'
      }
    });
  }
  const headers = {
    ...subBaseHeaders(settings),
    ...SEC_HEADERS,
    "content-type": "text/yaml; charset=utf-8",
    "content-disposition": `inline; filename="${settings.subPath}.yaml"`
  };
  if (settings.quotaGB > 0) {
    const total = Math.round(settings.quotaGB * 1024 ** 3);
    const expMs = settings.expireDate ? (/* @__PURE__ */ new Date(`${settings.expireDate}T23:59:59Z`)).getTime() : NaN;
    const expire = Number.isFinite(expMs) ? Math.floor(expMs / 1e3) : 0;
    headers["subscription-userinfo"] = `upload=0; download=0; total=${total}; expire=${expire}`;
  }
  const etag = `"${(await sha256hex(yaml)).slice(0, 20)}"`;
  headers.etag = etag;
  if (req.headers.get("if-none-match") === etag) return new Response(null, { status: 304, headers });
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
  const defaultToken = await getDefaultToken(env, cred, settings.tokenNeverExpire);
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
    settings: publicSettings(settings),
    secretsSet: secretsSet(settings),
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
  const utcDay = now.toISOString().slice(0, 10);
  const dayStart = utcDay;
  const dayEnd = utcDay;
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
        { label: "KV 读取类操作（今日 UTC 累计，免费版 100,000/天）", value: kvRead, limit: 1e5 },
        { label: "KV 写入（今日 UTC 累计，免费版 1,000/天）", value: kvWrite, limit: 1e3 }
      ]
    };
  } catch (e) {
    return { ok: false, error: String(e?.message || e) };
  }
}
function cmpVersion(a, b) {
  const parse = (v) => String(v || "").replace(/^v/i, "").split(/[-+]/)[0].split(".").map((x) => parseInt(x, 10) || 0);
  const pa = parse(a), pb = parse(b);
  const n = Math.max(pa.length, pb.length, 3);
  for (let i = 0; i < n; i++) {
    const x = pa[i] || 0, y = pb[i] || 0;
    if (x !== y) return x > y ? 1 : -1;
  }
  const preA = /-/.test(String(a || "").replace(/^v/i, ""));
  const preB = /-/.test(String(b || "").replace(/^v/i, ""));
  if (preA !== preB) return preA ? -1 : 1;
  return 0;
}
async function checkUpdate(env) {
  const repo = env && env.UPDATE_REPO ? String(env.UPDATE_REPO) : "";
  if (!/^[A-Za-z0-9][A-Za-z0-9-]{0,38}\/[A-Za-z0-9._-]{1,100}$/.test(repo) || repo.split("/").some((x) => x === "." || x === "..")) {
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
async function handleApi(req, env, ctx, url, path, method, { cred, settings: initialSettings, ip }) {
  const origin = url.origin;
  let settings = initialSettings;
  if (method === "GET" || method === "HEAD") {
    if (path === "/api/overview") return json(await buildOverview(env, { url, cred, settings }));
    if (path === "/api/diagnose") return json({ ok: true, items: await runDiagnose(env, { host: url.hostname, origin }) });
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
    const w = await registerWarpToKv(env, "cf-worker");
    await addLog(env, "warp", `重注册外层 WARP 成功：${w.ipv4 || "-"}`, "warn");
    return json({ ok: true, warp: { ipv4: w.ipv4, ipv6: w.ipv6, registeredAt: w.registeredAt } });
  }
  if (path === "/api/actions/refresh" || path === "/api/refresh") {
    try {
      const state = await rebuild(env, { ctx, origin, trigger: "manual", refreshOpera: true });
      await addLog(env, "refresh", `手动重建：${state.stats.combos} 个组合节点 · 落地 ${state.stats.landings}`);
      return json({ ok: true, state });
    } catch (e) {
      return json({ ok: false, error: String(e?.message || e) }, 502);
    }
  }
  if (path === "/api/actions/rotate-vg-token") {
    settings = await saveSettings(env, { ...settings, vgToken: randHex(16) });
    await addLog(env, "vpngate", "已轮换 VPNGate 内部 Token", "warn");
    let warning = "";
    try {
      const st = await rebuild(env, { ctx, origin, trigger: "vpngate" });
      if (st.warnings && st.warnings.length) warning = st.warnings.join("；");
    } catch (e) {
      warning = String(e?.message || e);
    }
    return json({ ok: true, warning, settings: publicSettings(settings) });
  }
  if (path === "/api/actions/notify-test") {
    const sent = await sendNotify(settings, "测试通知", `来自管理面板的测试消息（${(/* @__PURE__ */ new Date()).toISOString()}）`);
    return json({ ok: true, sent });
  }
  const applyAndRebuild = async (patch, logType, logMsg) => {
    const next = normalizeSettings({ ...settings, ...patch });
    if (JSON.stringify(next) === JSON.stringify(settings)) {
      return json({ ok: true, warning: "", unchanged: true, settings: publicSettings(next) });
    }
    await saveSettings(env, next);
    settings = next;
    await addLog(env, logType, logMsg);
    let warning = "";
    try {
      const st = await rebuild(env, { ctx, origin, trigger: logType });
      if (st.warnings && st.warnings.length) warning = st.warnings.join("；");
    } catch (e) {
      warning = String(e?.message || e);
    }
    return json({ ok: true, warning, unchanged: false, settings: publicSettings(settings) });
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
  if (path === "/api/settings/sub-info") {
    const next = normalizeSettings({ ...settings, quotaGB: clampInt(body.quotaGB, 0, 1e5, 0), expireDate: body.expireDate });
    if (JSON.stringify(next) === JSON.stringify(settings)) return json({ ok: true, unchanged: true });
    settings = await saveSettings(env, next);
    await addLog(env, "settings", `订阅信息更新：流量 ${settings.quotaGB} GB，到期 ${settings.expireDate || "未设置"}`);
    return json({ ok: true, settings: publicSettings(settings) });
  }
  if (path === "/api/settings/sub-path" || path === "/api/sub-path") {
    const sp = normalizePath(body.subPath);
    if (!sp) return json({ ok: false, error: "路径只允许 1–64 位字母、数字、下划线、连字符，且不能是保留字（api / login / logout / setup）" }, 400);
    if (sp === settings.subPath) return json({ ok: true, subPath: sp, unchanged: true });
    settings = await patchSettings(env, { subPath: sp });
    await addLog(env, "settings", `订阅路径修改为 /${sp}`);
    return json({ ok: true, subPath: sp });
  }
  if (path === "/api/settings/security" || path === "/api/token-expire") {
    const val = body.tokenNeverExpire !== void 0 ? body.tokenNeverExpire : body.neverExpire;
    const on = val !== false;
    if (on === settings.tokenNeverExpire) return json({ ok: true, unchanged: true });
    settings = await patchSettings(env, { tokenNeverExpire: on });
    if (on) await clearDefaultTokenExpiry(env);
    await addLog(env, "settings", `主令牌永不过期：${on ? "开" : "关"}`);
    return json({ ok: true, settings: publicSettings(settings) });
  }
  if (path === "/api/settings/notify") {
    const patch = {};
    if (body.tgChat !== void 0) patch.tgChat = body.tgChat;
    if (body.clearTgToken === true) patch.tgToken = "";
    else if (String(body.tgToken || "").trim()) patch.tgToken = body.tgToken;
    if (body.clearWebhook === true) patch.webhookUrl = "";
    else if (String(body.webhookUrl || "").trim()) patch.webhookUrl = body.webhookUrl;
    const next = normalizeSettings({ ...settings, ...patch });
    if (JSON.stringify(next) === JSON.stringify(settings)) return json({ ok: true, unchanged: true, secretsSet: secretsSet(settings) });
    settings = await saveSettings(env, next);
    await addLog(env, "settings", "通知设置已更新");
    return json({ ok: true, secretsSet: secretsSet(settings) });
  }
  if (path === "/api/settings/usage") {
    const patch = {};
    if (body.cfAccountId !== void 0) patch.cfAccountId = body.cfAccountId;
    if (body.clearCfApiToken === true) patch.cfApiToken = "";
    else if (String(body.cfApiToken || "").trim()) patch.cfApiToken = body.cfApiToken;
    const next = normalizeSettings({ ...settings, ...patch });
    if (JSON.stringify(next) === JSON.stringify(settings)) return json({ ok: true, unchanged: true, secretsSet: secretsSet(settings) });
    settings = await saveSettings(env, next);
    await addLog(env, "settings", "用量统计设置已更新");
    return json({ ok: true, secretsSet: secretsSet(settings) });
  }
  if (path === "/api/password") {
    if (!await checkPassword(cred, String(body.current || ""))) return json({ ok: false, error: "当前密码不正确" }, 401);
    const vp = validatePassword(body.next);
    if (!vp.ok) return json({ ok: false, error: vp.msg }, 400);
    const nextCred = await makeCred(String(body.next));
    await env.KV.put(K_CRED, JSON.stringify(nextCred));
    await env.KV.delete(K_TOKENS);
    await clearDefaultTokenExpiry(env);
    await clearLoginFailures(env, ip);
    await addLog(env, "password", "管理密码已修改，所有订阅 Token 与登录态失效", "warn");
    return json({ ok: true });
  }
  if (path === "/api/tokens") {
    const days = clampInt(body.days, 0, 3650, 0);
    const created = await createToken(env, cred, { name: body.name, days, note: body.note });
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
    if (!b.settings || typeof b.settings !== "object" || Array.isArray(b.settings)) {
      return json({ ok: false, error: "备份缺少 settings 字段，不是有效的面板备份" }, 400);
    }
    const src = b.settings;
    const next = { ...settings };
    for (const k of Object.keys(DEFAULT_SETTINGS)) {
      if (k === "siteOrigin" || k === "vgToken") continue;
      if (SECRET_SETTING_KEYS.includes(k) && !src[k]) continue;
      if (Object.prototype.hasOwnProperty.call(src, k)) next[k] = src[k];
    }
    settings = await saveSettings(env, next);
    const notes = [];
    const cleanTokens = sanitizeBackupTokens(b.tokens);
    if (cleanTokens) await env.KV.put(K_TOKENS, JSON.stringify(cleanTokens));
    const cleanWarp = sanitizeBackupWarp(b.warp);
    if (cleanWarp) await env.KV.put(K_WARP, JSON.stringify(cleanWarp));
    else if (b.warp) notes.push("备份中的外层 WARP 设备格式无效，已忽略");
    const cleanInner = sanitizeBackupWarp(b.warpInner);
    if (cleanInner) await env.KV.put(K_WARP_INNER, JSON.stringify(cleanInner));
    else if (b.warpInner) notes.push("备份中的内层 WARP 设备格式无效，已忽略");
    await addLog(env, "restore", "从备份恢复设置");
    let warning = notes.join("；");
    try {
      if (await env.KV.get(K_WARP, "json")) {
        const st = await rebuild(env, { ctx, origin, trigger: "restore" });
        if (st.warnings && st.warnings.length) warning = [warning, ...st.warnings].filter(Boolean).join("；");
      }
    } catch (e) {
      warning = [warning, String(e?.message || e)].filter(Boolean).join("；");
    }
    return json({ ok: true, warning });
  }
  if (path === "/api/reset") {
    if (body.scope === "all") {
      await Promise.all(RESET_KEYS.map((k) => env.KV.delete(k)));
      try {
        let cursor;
        do {
          const list = await env.KV.list({ prefix: "rl:", cursor });
          await Promise.all((list.keys || []).map((k) => env.KV.delete(k.name)));
          cursor = list.list_complete ? void 0 : list.cursor;
        } while (cursor);
      } catch {
      }
      return json({ ok: true });
    }
    await env.KV.delete(K_SET);
    await addLog(env, "reset", "设置已重置为默认", "warn");
    let warning = "";
    try {
      if (await env.KV.get(K_WARP, "json")) {
        const st = await rebuild(env, { ctx, origin, trigger: "reset" });
        if (st.warnings && st.warnings.length) warning = st.warnings.join("；");
      }
    } catch (e) {
      warning = String(e?.message || e);
    }
    return json({ ok: true, warning });
  }
  return json({ ok: false, error: "Not Found" }, 404);
}
var index_default = {
  async fetch(req, env, ctx) {
    const url = new URL(req.url);
    const path = url.pathname;
    const method = req.method.toUpperCase();
    const ip = req.headers.get("cf-connecting-ip") || "0.0.0.0";
    let settingsPromise = null;
    const loadSettings = () => settingsPromise ||= getSettings(env);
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
      if (path === "/logout") {
        if (method !== "POST") return new Response("Method Not Allowed", { status: 405, headers: SEC_HEADERS });
        const csrf = checkCsrf(req, url);
        if (!csrf.ok) return json({ ok: false, error: csrf.error }, 403);
        return json({ ok: true }, 200, { "set-cookie": `${COOKIE}=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0` });
      }
      if (path === "/api/vpngate") {
        if (method !== "GET" && method !== "HEAD") return new Response("Method Not Allowed", { status: 405, headers: SEC_HEADERS });
        const settings = await loadSettings();
        const tk = url.searchParams.get("token") || "";
        const ok = settings.mode === "mom" && settings.vgEnabled && settings.vgToken && safeEqual(tk, settings.vgToken);
        if (!ok) return notFound();
        return await handleVpngateRequest(req, ctx);
      }
      if (path === "/login" && method === "POST") {
        const allowed = await loginAllowed(env, ip);
        if (!allowed.ok) return json({ ok: false, error: `尝试次数过多，请 ${allowed.retry} 秒后再试` }, 429);
        const cred2 = await env.KV.get(K_CRED, "json");
        const body = await readJson(req);
        if (!cred2 || !await checkPassword(cred2, String(body.password || ""))) {
          const n = await registerLoginFailure(env, ip);
          await addLog(env, "login", `登录失败（第 ${n} 次）`, "warn");
          if (n >= 8) {
            const st = await loadSettings().catch(() => null);
            if (st) notifyAsync(env, ctx, st, "登录限速", `IP ${ip} 连续失败 ${n} 次，已触发 15 分钟限流`);
          }
          return json({ ok: false, error: "密码错误" }, 401);
        }
        await clearLoginFailures(env, ip);
        const token = await signToken(cred2, true);
        await addLog(env, "login", "登录成功");
        return json({ ok: true }, 200, { "set-cookie": cookieHeader(token) });
      }
      if (path === "/api/setup" && method === "POST") {
        const csrf = checkCsrf(req, url);
        if (!csrf.ok) return json({ ok: false, error: csrf.error }, 403);
        if (await env.KV.get(K_CRED)) return json({ ok: false, error: "面板已初始化" }, 409);
        const allowed = await loginAllowed(env, ip);
        if (!allowed.ok) return json({ ok: false, error: `尝试次数过多，请 ${allowed.retry} 秒后再试` }, 429);
        const body = await readJson(req);
        const expected = String(env.SETUP_TOKEN || "").trim();
        if (expected && !safeEqual(String(body.setupToken || ""), expected)) {
          const n = await registerLoginFailure(env, ip);
          await addLog(env, "setup", `初始化码错误（第 ${n} 次）`, "warn");
          return json({ ok: false, error: "初始化码不正确" }, 401);
        }
        const vp = validatePassword(body.password);
        if (!vp.ok) return json({ ok: false, error: vp.msg }, 400);
        const claim = await env.KV.get(K_CLAIM);
        if (claim && Date.now() - Number(claim) < 3e4) return json({ ok: false, error: "初始化进行中，请稍后重试" }, 409);
        await env.KV.put(K_CLAIM, String(Date.now()), { expirationTtl: 60 });
        try {
          const cred2 = await makeCred(String(body.password));
          await env.KV.put(K_CRED, JSON.stringify(cred2));
          await env.KV.delete(K_CLAIM);
          await clearLoginFailures(env, ip);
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
        const settings = await loadSettings();
        const boot = await buildOverview(env, { url, cred, settings });
        return htmlRes(renderShell({ mode: "app", boot }));
      }
      if (path === "/api" || path.startsWith("/api/")) {
        if (!authed) return json({ ok: false, error: "未登录" }, 401);
        if (method !== "GET" && method !== "HEAD") {
          const csrf = checkCsrf(req, url);
          if (!csrf.ok) return json({ ok: false, error: csrf.error }, 403);
        }
        const settings = await loadSettings();
        return await handleApi(req, env, ctx, url, path, method, { cred, settings, ip });
      }
      if (method === "GET" || method === "HEAD") {
        const settings = await loadSettings();
        if (path === `/${settings.subPath}`) return await handleSubscription(req, env, ctx, url, settings);
      }
      return notFound();
    } catch (e) {
      return json({ ok: false, error: String(e?.message || e) }, 500);
    }
  },
  // 已停用定时重建：v2.2 起订阅只在首次使用 / 手动刷新 / 修改设置时生成，长期有效。
  // 保留空实现以兼容 Cloudflare 控制台里可能残留的 Cron 触发器（不会做任何读写或外部请求）。
  async scheduled() {
    return;
  }
};
export {
  cmpVersion,
  index_default as default
};
