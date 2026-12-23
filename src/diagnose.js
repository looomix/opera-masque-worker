// 一键诊断：KV / 密码 / WARP / 配置缓存 / Opera 落地 / Token / VPNGate / 最近错误 / 面板 ECH
import { VERSION, fetchWithTimeout } from "./util.js";
import {
  getSettings, K_CRED, K_WARP, K_WARP_INNER, K_CFG, K_STATE, K_ERR, K_LANDINGS, K_TOKENS, isFresh
} from "./store.js";

/**
 * 检查面板域名的 ECH 发布状态（DoH JSON 查询 HTTPS(65) 记录）
 * 注意：ECH 只影响「浏览器 → 面板域名」这一段，与订阅里的 MASQUE 隧道无关
 */
export async function checkEch(host) {
  const h = String(host || "").replace(/:\d+$/, "").toLowerCase();
  if (!h || h === "localhost" || /^\d+\.\d+\.\d+\.\d+$/.test(h)) {
    return { status: "info", detail: "当前地址不支持 ECH 检测" };
  }
  try {
    const res = await fetchWithTimeout(
      `https://cloudflare-dns.com/dns-query?name=${encodeURIComponent(h)}&type=HTTPS`,
      { headers: { accept: "application/dns-json" } },
      6000
    );
    if (!res.ok) return { status: "info", detail: `DoH 查询返回 HTTP ${res.status}` };
    const text = await res.text();
    let j;
    try { j = JSON.parse(text); } catch { return { status: "info", detail: "DoH 返回非 JSON" }; }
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

export async function runDiagnose(env, { host } = {}) {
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
    cfg ? (isFresh(state) ? "ok" : "warn") : "warn",
    cfg ? `${(cfg.length / 1024).toFixed(0)} KB · ${isFresh(state) ? "有效" : "已过期，下次拉取时自动重建"}` : "尚未生成，请点「刷新订阅」"
  );
  add(
    "最近重建",
    lastErr ? "fail" : state ? "ok" : "warn",
    lastErr
      ? `失败于 ${lastErr.at}（${lastErr.trigger || "manual"}）：${lastErr.message}`
      : state
        ? `成功于 ${state.updatedAt} · ${state.stats?.combos ?? "?"} 组合节点`
        : "暂无记录"
  );
  add(
    "Opera 落地缓存",
    landings && Array.isArray(landings.landings) && landings.landings.length ? (state && state.operaCached ? "warn" : "ok") : "warn",
    landings && Array.isArray(landings.landings) && landings.landings.length
      ? `${landings.landings.length} 个落地 · 抓取于 ${String(landings.fetchedAt || "").slice(0, 16).replace("T", " ")}`
      : "还没有落地缓存：刷新订阅时会注册 Opera 临时账号并抓取"
  );
  add("附加 Token", "ok", `已启用 ${Array.isArray(tokens) ? tokens.length : 0} 个（上限 20）`);
  if (settings.mode === "mom" && settings.vgEnabled) {
    add(
      "VPNGate 节点源",
      settings.vgToken && settings.siteOrigin ? "ok" : "warn",
      settings.vgToken && settings.siteOrigin
        ? `已启用，内部 Token 已生成 · 来源 ${settings.siteOrigin}`
        : "缺少内部 Token 或站点地址，请到「路由」页保存一次 VPNGate 设置并刷新订阅"
    );
  }
  const ech = await checkEch(host);
  add("面板域名 ECH", ech.status, ech.detail);
  add("版本", "ok", `opera-masque-worker v${VERSION}`);
  return items;
}