// 一键诊断：KV / 密码 / WARP / 配置缓存 / Opera 落地 / Token / VPNGate / 最近错误 / 面板 ECH
import { VERSION, fetchWithTimeout } from "./util.js";
import { accessPassword } from "./auth.js";
import { getSettings, LANDINGS_STALE_MS, K_CRED, K_WARP, K_WARP_INNER, K_CFG, K_STATE, K_ERR, K_LANDINGS, K_TOKENS } from "./store.js";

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

export async function runDiagnose(env, { host, origin } = {}) {
  const items = [];
  const add = (name, status, detail) => items.push({ name, status, detail });

  if (!env || !env.KV) {
    add("KV 绑定", "fail", "未绑定名为 KV 的 KV 命名空间");
    return items;
  }
  add("KV 绑定", "ok", "KV 命名空间可访问");

  // KV 写权限探针（短 TTL 临时键，检查后立即删除）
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
    hasAccessPw
      ? "ACCESS_PASSWORD 已启用（面板与订阅均需访问密码）"
      : "未设置 ACCESS_PASSWORD（仅靠管理密码 + 订阅 Token；可在 Worker 变量中设置开启）"
  );
  add(
    "初始化保护",
    hasSetupToken ? "ok" : "info",
    hasSetupToken
      ? "SETUP_TOKEN 已设置，首次初始化需携带初始化码"
      : "未设置 SETUP_TOKEN：首次初始化前请尽快完成初始化，防止被他人抢先认领"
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

  // 配置缓存：优先使用 state 里记录的大小，避免为了判空把整份 YAML 读进内存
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
    lastErr
      ? `失败于 ${lastErr.at}（${lastErr.trigger || "manual"}）：${lastErr.message}`
      : state
        ? `成功于 ${state.updatedAt} · ${state.stats?.combos ?? "?"} 组合节点`
        : "暂无记录"
  );

  const landingsOk = !!(landings && Array.isArray(landings.landings) && landings.landings.length);
  const fetchedMs = Date.parse((landings && landings.fetchedAt) || "");
  const stale = landingsOk && Number.isFinite(fetchedMs) && Date.now() - fetchedMs > LANDINGS_STALE_MS;
  add(
    "Opera 落地缓存",
    landingsOk ? (state?.operaRefreshFailed || stale ? "warn" : "ok") : "warn",
    landingsOk
      ? `${landings.landings.length} 个落地 · 抓取于 ${String(landings.fetchedAt || "").slice(0, 16).replace("T", " ")}` +
        (state?.operaRefreshFailed ? " · 最近一次刷新失败，当前沿用缓存" : stale ? " · 已超过 7 天，建议刷新订阅" : "")
      : "还没有落地缓存：刷新订阅时会注册 Opera 临时账号并抓取"
  );

  if (origin) {
    const siteOk = settings.siteOrigin === origin;
    add(
      "站点地址",
      siteOk ? "ok" : "warn",
      siteOk
        ? `${origin}（与订阅内 VPNGate 节点源地址一致）`
        : `当前访问 ${origin}，记录为 ${settings.siteOrigin || "未记录"}；下次拉取订阅会自动重建一次以更新节点源地址`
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