export const VERSION = "2.3.0";

export const enc = new TextEncoder();

export const b64 = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf)));

export function b64utf8(str) {
  return b64(enc.encode(String(str)));
}

export function randB64(n) {
  const a = new Uint8Array(n);
  crypto.getRandomValues(a);
  return b64(a);
}

export function randHex(n) {
  const a = new Uint8Array(n);
  crypto.getRandomValues(a);
  return [...a].map((b) => b.toString(16).padStart(2, "0")).join("");
}

export function clampInt(v, min, max, dflt) {
  const n = Number(v);
  if (!Number.isFinite(n)) return dflt;
  return Math.max(min, Math.min(max, Math.trunc(n)));
}

export function isPlainObject(v) {
  return !!v && typeof v === "object" && !Array.isArray(v);
}

/** 恒等比较（长度不同也不提前返回）；空字符串不视为相等，避免空值绕过校验 */
export function safeEqual(a, b) {
  const x = enc.encode(String(a ?? ""));
  const y = enc.encode(String(b ?? ""));
  if (!x.length || !y.length) return false;
  const n = Math.max(x.length, y.length);
  let diff = x.length ^ y.length;
  for (let i = 0; i < n; i++) diff |= (x[i] || 0) ^ (y[i] || 0);
  return diff === 0;
}

const MAX_JSON_BYTES = 65536;

/** 安全解析 JSON 请求体（按字节流式限制 64KB，超限返回空对象） */
export async function readJson(req) {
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
          try { await reader.cancel(); } catch { /* ignore */ }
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

export function json(data, status = 200, extraHeaders = {}) {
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

export async function fetchWithTimeout(url, init = {}, ms = 15000) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), ms);
  try {
    return await fetch(url, { ...init, signal: ctrl.signal });
  } finally {
    clearTimeout(timer);
  }
}