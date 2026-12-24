// 事件通知：Telegram Bot / 通用 Webhook（失败静默，不影响主流程）
import { VERSION, fetchWithTimeout } from "./util.js";

export async function sendNotify(settings, event, text) {
  const tasks = [];
  const ts = new Date().toISOString();
  if (settings?.tgToken && settings?.tgChat) {
    tasks.push(
      fetchWithTimeout(`https://api.telegram.org/bot${settings.tgToken}/sendMessage`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ chat_id: settings.tgChat, text: `[OperaMasque] ${event}\n${text}`, disable_web_page_preview: true })
      }, 8000).catch(() => null)
    );
  }
  if (settings?.webhookUrl) {
    tasks.push(
      fetchWithTimeout(settings.webhookUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json", "User-Agent": `OperaMasque-Worker/${VERSION}` },
        body: JSON.stringify({ event, text, time: ts })
      }, 8000).catch(() => null)
    );
  }
  if (!tasks.length) return false;
  await Promise.all(tasks);
  return true;
}

/** 在请求上下文里异步发送；cron 上下文直接 await */
export function notifyAsync(env, ctx, settings, event, text) {
  const p = sendNotify(settings, event, text).catch(() => {});
  if (ctx && typeof ctx.waitUntil === "function") ctx.waitUntil(p);
  return p;
}