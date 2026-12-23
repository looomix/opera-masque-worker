// MASQUE SNI 预设与校验
export const DEFAULT_SNI = "www.microsoft.com";
export const OFFICIAL_SNI = "zt-masque.cloudflareclient.com";

export const SNI_PRESETS = [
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

export function normalizeSni(raw) {
  let s = String(raw || "").trim().toLowerCase();
  s = s.replace(/^https?:\/\//, "").split("/")[0].split("?")[0].trim();
  if (!s || s.length > 253) return null;
  if (!/^[a-z0-9]([a-z0-9.-]*[a-z0-9])?$/i.test(s)) return null;
  if (s.includes("..")) return null;
  return s;
}

export function resolveSni(settings) {
  const preset = String(settings?.sniPreset || DEFAULT_SNI);
  if (preset === "custom") return normalizeSni(settings?.sniCustom) || DEFAULT_SNI;
  const ok = SNI_PRESETS.some((x) => x.value === preset && x.value !== "custom");
  return ok ? preset : DEFAULT_SNI;
}