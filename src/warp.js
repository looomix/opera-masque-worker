// Cloudflare WARP（MASQUE）设备注册：注册临时账号 → 生成 P-256 密钥 → enroll 为 masque
import { b64, fetchWithTimeout, randB64, randHex } from "./util.js";

const API = "https://api.cloudflareclient.com/v0a4471";
const H = {
  "User-Agent": "WARP for Android",
  "CF-Client-Version": "a-6.35-4471",
  "Content-Type": "application/json; charset=UTF-8"
};

function cfTime() {
  return new Date().toISOString().replace("Z", "+00:00");
}

export async function registerWarp(deviceName = "cf-worker") {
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
    }, 15000);
  } catch (e) {
    throw new Error(`WARP 注册网络错误: ${e?.message || e}（边缘节点访问 api.cloudflareclient.com 可能超时，请重试）`);
  }
  const regBody = await reg.text();
  if (!reg.ok) {
    const isRL = reg.status === 429 || /\b1015\b/i.test(regBody) || /rate\s*limit/i.test(regBody);
    const retry = reg.headers.get("Retry-After") || (isRL ? "30" : "");
    throw new Error(
      isRL
        ? `WARP 注册限流(${reg.status}/1015)，请等待 ${retry || 30} 秒后再试，勿连续点击`
        : `WARP 注册失败 ${reg.status}: ${regBody.slice(0, 200)}`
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
    }, 15000);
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
  const peerPub = pem.includes("-----")
    ? pem.split(/\r?\n/).map((l) => l.trim()).filter((l) => l && !l.startsWith("-----")).join("")
    : pem.trim();
  if (!peerPub) throw new Error("注册成功但响应缺少 peer public_key");

  return {
    deviceId: acc.id,
    token: acc.token,
    privateKey: sec1,
    peerPublicKey: peerPub,
    ipv4: up.config?.interface?.addresses?.v4 || acc.config?.interface?.addresses?.v4,
    ipv6: up.config?.interface?.addresses?.v6 || acc.config?.interface?.addresses?.v6,
    registeredAt: new Date().toISOString()
  };
}

function tlv2(buf, pos) {
  const tag = buf[pos];
  let len = buf[pos + 1];
  let p = pos + 2;
  if (len & 128) {
    const n = len & 127;
    len = 0;
    for (let k = 0; k < n; k++) len = (len << 8) | buf[p + k];
    p += n;
  }
  return [tag, p, len, p + len];
}

function derLen(n) {
  if (n < 128) return [n];
  if (n < 256) return [129, n];
  return [130, n >> 8, n & 255];
}

/** 把 WebCrypto 导出的 PKCS#8 P-256 私钥转成 mihomo / usque 使用的 SEC1 格式（base64） */
export function pkcs8ToSec1(b64pkcs8) {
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