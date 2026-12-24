// Opera 免费 VPN（sec-tunnel）客户端：注册订阅者 → 设备 → 生成设备密码 → discover 各区域落地
import { md5Hex } from "./md5.js";
import { fetchWithTimeout } from "./util.js";

const EP = "https://api2.sec-tunnel.com/v4";
const API_USER = "se0316";
const API_PASS = "SILrMEPBmJuhomxWkfm3JalqHX2Eheg1YhlEZiMh8II";
const CLIENT_TYPE = "se0316";
const H2 = {
  "SE-Client-Version": "Stable 114.0.5282.21",
  "SE-Operating-System": "Windows",
  "User-Agent":
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/128.0.0.0 Safari/537.36 OPR/114.0.0.0",
  "Content-Type": "application/x-www-form-urlencoded",
  Accept: "application/json"
};

export const REGIONS = { AS: "亚洲", EU: "欧洲", AM: "美洲" };

export function isValidLandingIp(ip) {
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

class Session {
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
    const resp = q2
      ? await digestHash(algo, `${H1}:${nonce}:${nc}:${cnonce}:${q2}:${H22}`)
      : await digestHash(algo, `${H1}:${nonce}:${H22}`);
    let a = `Digest username="${API_USER}", realm="${realm}", nonce="${nonce}", uri="${uri}", response="${resp}", algorithm=${algo}`;
    if (q2) a += `, qop=${q2}, nc=${nc}, cnonce="${cnonce}"`;
    if (opaque) a += `, opaque="${opaque}"`;
    return a;
  }
  async rpc(path, params) {
    const url = `${EP}/${path}`;
    const body = new URLSearchParams(params).toString();
    const base = () => ({ ...H2, ...(this.jar ? { Cookie: this.jar } : {}) });
    let r = await fetchWithTimeout(url, { method: "POST", headers: base(), body }, 15000);
    // 401 Digest：最多重试 2 次（兼容服务端 nonce 过期 / stale 的情况）
    let retries = 0;
    while (r.status === 401 && retries < 2) {
      retries++;
      const auth = await this._digestAuth(r, url);
      this._absorb(r);
      r = await fetchWithTimeout(url, { method: "POST", headers: { ...base(), Authorization: auth }, body }, 15000);
    }
    this._absorb(r);
    if (!r.ok) throw new Error(`${path} HTTP ${r.status}`);
    const j = await r.json();
    if (j.status && j.status.code !== 0) throw new Error(`${path} code=${j.status.code} ${j.status.message || ""}`);
    return j;
  }
}

export async function fetchOpera() {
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
  return { username: idHash, password, landings, fetchedAt: new Date().toISOString(), warnings };
}