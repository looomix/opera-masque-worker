// 测试公共工具：内存 KV 与事件上下文
export class FakeKV {
  constructor() {
    this.map = new Map();
  }
  async get(key, type) {
    const v = this.map.get(key);
    if (v === undefined) return null;
    if (type === "json") {
      try { return JSON.parse(v); } catch { return null; }
    }
    return v;
  }
  async put(key, value) {
    this.map.set(key, String(value));
  }
  async delete(key) {
    this.map.delete(key);
  }
  async list(opts = {}) {
    const prefix = opts && opts.prefix ? String(opts.prefix) : "";
    const names = [...this.map.keys()].filter((k) => k.startsWith(prefix));
    return { keys: names.map((name) => ({ name })), list_complete: true };
  }
}

export function makeCtx() {
  return { waitUntil() {} };
}

export function jsonResponse(obj, status = 200, headers = {}) {
  return new Response(JSON.stringify(obj), { status, headers: { "content-type": "application/json", ...headers } });
}

export const SAMPLE_WARP = {
  deviceId: "device-1",
  token: "tok-1",
  privateKey: "cHJpdmF0ZS1rZXktc2VjMQ==",
  peerPublicKey: "cGVlci1wdWJsaWMta2V5",
  ipv4: "172.16.0.2",
  ipv6: "2606:4700:110:8a36::2",
  registeredAt: "2026-12-23T00:00:00.000Z"
};

export const SAMPLE_OPERA = {
  username: "USERHASH",
  password: "pw-123",
  landings: [
    { tag: "亚洲1", loc: "亚洲", ip: "1.1.1.1", port: 443, host: "as0.sec-tunnel.com" },
    { tag: "欧洲1", loc: "欧洲", ip: "2.2.2.2", port: 443, host: "eu0.sec-tunnel.com" },
    { tag: "美洲1", loc: "美洲", ip: "3.3.3.3", port: 443, host: "am0.sec-tunnel.com" }
  ],
  fetchedAt: "2026-12-23T00:00:00.000Z"
};

export const SAMPLE_SETTINGS = {
  mode: "mom",
  ipv6: true,
  udp: true,
  mtu: 1280,
  prettyNames: true,
  groupIcons: true,
  rulesetMode: "full",
  adblock: true,
  ruleSource: "github",
  rulePrefix: "",
  customRules: "",
  vgEnabled: true,
  vgUseWarp: true,
  vgResidential: true,
  vgLimit: 2,
  vgCountries: ["JP", "US"],
  vgToken: "deadbeefdeadbeefdeadbeef",
  origin: "https://panel.example.workers.dev"
};

export const SAMPLE_TRANSPORT = { cc: "bbr3", outerCc: "bbr", bbrProfile: "aggressive", udp: true, mtu: 1280 };