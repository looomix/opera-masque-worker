// VPNGate 家宽 OpenVPN 节点源：抓取 CSV → 解析 → 输出 Clash proxy-provider YAML
// 访问受保护：必须在 URL 中带 settings.vgToken；原始 CSV 与生成结果均缓存 5 分钟，避免每次请求都打 VPNGate
import { VERSION, fetchWithTimeout } from "./util.js";

const VPNGATE_API_URLS = [
  "https://www.vpngate.net/api/iphone/",
  "https://cdn.jsdelivr.net/gh/GeorgeXie2333/vpngate-list-mirror@latest/data/vpngate.csv"
];

// 允许的查询国家码白名单（设置页与 vgCountriesFromSettings 的唯一来源），避免任意字符串制造无限缓存键
export const VG_ALLOWED_COUNTRIES = ["JP", "KR", "US", "TW", "HK", "SG", "DE", "GB"];

export const VPNGATE_COUNTRY_META = {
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

const VPNGATE_DC_HOST_RE = /^(public-vpn-|vpn\d+\.opengw\.net)/i;
const VPNGATE_DC_IP_PREFIXES = ["219.100.37."];

function vgYamlQuote(s) {
  return JSON.stringify(String(s ?? ""));
}

export function parseOvpnFields(configText) {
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

export function isLikelyDatacenter(hostname, ip) {
  const h = String(hostname || "");
  const ipStr = String(ip || "");
  if (VPNGATE_DC_HOST_RE.test(h)) return true;
  if (VPNGATE_DC_IP_PREFIXES.some((p) => ipStr.startsWith(p))) return true;
  return false;
}

export function parseVpngateCsv(body) {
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
        const head = cols.slice(0, idx.OpenVPN_ConfigData_Base64);
        const tail = cols.slice(idx.OpenVPN_ConfigData_Base64).join(",");
        cols.length = 0;
        cols.push(...head, tail);
      } else continue;
    }
    const get = (name) => String(cols[idx[name]] || "").trim();
    const hostname = get("HostName");
    const ip = get("IP");
    const countryCode = get("CountryShort").toUpperCase();
    const b64 = get("OpenVPN_ConfigData_Base64");
    if (!ip || !countryCode || !b64) continue;
    let configText = "";
    try {
      const bin = atob(b64);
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

export async function fetchVpngateRaw() {
  let lastErr = null;
  for (const url of VPNGATE_API_URLS) {
    try {
      const resp = await fetchWithTimeout(url, {
        headers: { "User-Agent": `Mozilla/5.0 (compatible; OperaMasque-Worker/${VERSION})`, Accept: "text/plain,*/*" }
      }, 20000);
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

export function buildVpngateClashYaml(nodes, { countries, residentialOnly, limit }) {
  // countries 语义：null / undefined = 不过滤（全部国家）；Set（即便为空）= 仅保留集合内国家
  const filtered = nodes.filter((n) => {
    if (countries && !countries.has(n.countryCode)) return false;
    if (residentialOnly && n.isDc) return false;
    return true;
  });
  filtered.sort((a, b) => b.speed - a.speed || a.ping - b.ping);
  const perCountryLimit = Math.max(1, Math.min(30, Number(limit) || 8));
  const perCountryCount = new Map();
  const selected = [];
  for (const n of filtered) {
    const c = perCountryCount.get(n.countryCode) || 0;
    if (c >= perCountryLimit) continue;
    perCountryCount.set(n.countryCode, c + 1);
    selected.push(n);
  }
  const lines = [
    "# VPNGate OpenVPN subscription (auto-generated by Opera-Masque Worker)",
    `# generated_at: ${new Date().toISOString()}`,
    `# nodes: ${selected.length}`,
    "proxies:"
  ];
  const usedNames = new Set();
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

export function parseVpngateQuery(url) {
  // 区分「未带 countries 参数」= 不过滤（null）与「显式 countries=（空串）或全部非法」= 空集合（0 节点）
  const hasCountries = url.searchParams.has("countries");
  const countriesRaw = String(url.searchParams.get("countries") || "").trim();
  const residentialOnly = !["0", "false", "no"].includes(String(url.searchParams.get("residential") || "1").toLowerCase());
  const limit = Math.max(1, Math.min(30, Number(url.searchParams.get("limit") || 8) || 8));
  const allowed = new Set(VG_ALLOWED_COUNTRIES);
  const countries = hasCountries
    ? new Set(
        (countriesRaw
          ? countriesRaw.split(/[,|+\s]+/).map((x) => x.trim().toUpperCase()).filter((x) => allowed.has(x))
          : [])
      )
    : null;
  return { countries, residentialOnly, limit };
}

export async function handleVpngateRequest(request, ctx) {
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
        const p = cache.put(rawKey, rawRes).catch(() => {});
        if (ctx && typeof ctx.waitUntil === "function") ctx.waitUntil(p);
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
      const p = cache.put(yamlKey.toString(), res.clone()).catch(() => {});
      if (ctx && typeof ctx.waitUntil === "function") ctx.waitUntil(p);
    }
    return res;
  } catch (e) {
    return new Response(`# VPNGate fetch failed\nproxies: []\n# error: ${String(e?.message || e)}\n`, {
      status: 502,
      headers: { "Content-Type": "text/yaml; charset=utf-8", "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" }
    });
  }
}