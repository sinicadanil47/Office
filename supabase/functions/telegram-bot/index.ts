// Supabase Edge Function: Telegram welcome message + event notifications
// Required secrets: TELEGRAM_BOT_TOKEN, TELEGRAM_WEBHOOK_SECRET, INTERNAL_NOTIFY_SECRET
// Optional: GAME_URL, WELCOME_IMAGE_URL
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const cors = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type", "Access-Control-Allow-Methods": "POST, OPTIONS" };
const supabase = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
const token = Deno.env.get("TELEGRAM_BOT_TOKEN")!;
const gameUrl = Deno.env.get("GAME_URL") || "https://sinicadanil47.github.io/Office/";
const imageUrl = Deno.env.get("WELCOME_IMAGE_URL") || "";
const botApi = (method: string) => `https://api.telegram.org/bot${token}/${method}`;

const welcomeText = `🏢 <b>Корпоративный небоскрёб</b>

От маленького офиса до бизнес-империи!

🏗️ Строй и улучшай офис
👥 Нанимай сотрудников
💰 Увеличивай доход
🧬 Открывай новые направления
🏆 Соревнуйся с другими корпорациями

Твоя история начинается с первого офиса. Готов стать генеральным директором?`;

async function telegram(method: string, payload: Record<string, unknown>) {
  const response = await fetch(botApi(method), { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(payload) });
  const result = await response.json();
  if (!result.ok) throw new Error(result.description || `Telegram API ${method} failed`);
  return result;
}
async function welcome(chatId: number, notificationsEnabled = true) {
  const keyboard = { inline_keyboard: [[{ text: "🎮 Открыть свою корпорацию", web_app: { url: gameUrl } }], [{ text: notificationsEnabled ? "🔕 Отключить уведомления" : "🔔 Включить уведомления", callback_data: "notifications_toggle" }]] };
  if (imageUrl) {
    try { await telegram("sendPhoto", { chat_id: chatId, photo: imageUrl, caption: welcomeText, parse_mode: "HTML", reply_markup: keyboard }); return; } catch (_) { /* fall back to text */ }
  }
  await telegram("sendMessage", { chat_id: chatId, text: welcomeText, parse_mode: "HTML", reply_markup: keyboard, disable_web_page_preview: false });
}
async function validateInitData(initData: string): Promise<{ id: number; username?: string; first_name?: string; last_name?: string } | null> {
  if (!initData) return null;
  const params = new URLSearchParams(initData); const hash = params.get("hash"); if (!hash) return null;
  params.delete("hash");
  const check = [...params.entries()].sort(([a],[b]) => a.localeCompare(b)).map(([k,v]) => `${k}=${v}`).join("\n");
  const enc = new TextEncoder();
  const secretKey = await crypto.subtle.importKey("raw", enc.encode("WebAppData"), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const secret = await crypto.subtle.sign("HMAC", secretKey, enc.encode(token));
  const key = await crypto.subtle.importKey("raw", secret, { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const signature = new Uint8Array(await crypto.subtle.sign("HMAC", key, enc.encode(check)));
  const hex = [...signature].map(b => b.toString(16).padStart(2,"0")).join("");
  if (hex !== hash) return null;
  const authDate = Number(params.get("auth_date") || 0);
  if (!authDate || Math.abs(Date.now()/1000-authDate) > 86400) return null;
  try { const user = JSON.parse(params.get("user") || "{}"); return Number.isFinite(Number(user.id)) ? user : null; } catch { return null; }
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  try {
    const body = await req.json();
    // Telegram webhook: authenticate via Telegram's secret-token header.
    if (req.headers.get("x-telegram-bot-api-secret-token") === Deno.env.get("TELEGRAM_WEBHOOK_SECRET")) {
      const msg = body.message;
      if (msg?.chat?.id && /^\/(start|help)(\s|$)/.test(msg.text || "")) {
        const u = msg.from || {};
        await supabase.from("telegram_bot_users").upsert({ telegram_id: Number(u.id), chat_id: Number(msg.chat.id), username: u.username || null, first_name: u.first_name || null, last_name: u.last_name || null, updated_at: new Date().toISOString() }, { onConflict: "telegram_id" });
        const { data: savedUser } = await supabase.from("telegram_bot_users").select("notifications_enabled").eq("telegram_id", Number(u.id)).maybeSingle();
        await welcome(Number(msg.chat.id), savedUser?.notifications_enabled !== false);
      } else if (body.callback_query?.data === "notifications_toggle") {
        const cb = body.callback_query; const id = Number(cb.from.id);
        const { data, error: readError } = await supabase.from("telegram_bot_users").select("notifications_enabled").eq("telegram_id", id).maybeSingle();
        if (readError) throw readError;
        const currentEnabled = data?.notifications_enabled !== false;
        const enabled = !currentEnabled;
        const { error: writeError } = await supabase.from("telegram_bot_users").upsert({ telegram_id: id, chat_id: Number(cb.message.chat.id), notifications_enabled: enabled, updated_at: new Date().toISOString() }, { onConflict: "telegram_id" });
        if (writeError) throw writeError;
        const keyboard = { inline_keyboard: [[{ text: "🎮 Открыть свою корпорацию", web_app: { url: gameUrl } }], [{ text: enabled ? "🔕 Отключить уведомления" : "🔔 Включить уведомления", callback_data: "notifications_toggle" }]] };
        await telegram("answerCallbackQuery", { callback_query_id: cb.id, text: enabled ? "Уведомления включены" : "Уведомления выключены" });
        await telegram("editMessageReplyMarkup", { chat_id: cb.message.chat.id, message_id: cb.message.message_id, reply_markup: keyboard });
        await telegram("sendMessage", { chat_id: cb.message.chat.id, text: enabled ? "🔔 Игровые уведомления включены." : "🔕 Игровые уведомления отключены.", reply_markup: { inline_keyboard: [[{ text: "🎮 Открыть игру", web_app: { url: gameUrl } }]] } });
      }
      return new Response("ok", { headers: cors });
    }

    // Server-to-server notification request. Authenticated Mini App initData proves the Telegram identity.
    if (body.action === "notify") {
      if (body.internal_secret !== Deno.env.get("INTERNAL_NOTIFY_SECRET")) {
        const user = await validateInitData(String(body.initData || ""));
        if (!user) return new Response(JSON.stringify({ error: "Unauthorized Telegram initData" }), { status: 401, headers: { ...cors, "content-type": "application/json" } });
        body.telegram_id = Number(user.id);
      }
      const telegramId = Number(body.telegram_id);
      const eventKey = String(body.event_key || "").slice(0,120);
      const type = String(body.type || "").slice(0,40);
      if (!telegramId || !eventKey || !type) return new Response(JSON.stringify({ error: "telegram_id, event_key and type required" }), { status: 400, headers: { ...cors, "content-type": "application/json" } });
      const { data: recipient } = await supabase.from("telegram_bot_users").select("chat_id,notifications_enabled").eq("telegram_id", telegramId).maybeSingle();
      if (!recipient) return new Response(JSON.stringify({ skipped: "User has not started the bot yet" }), { headers: { ...cors, "content-type": "application/json" } });
      if (recipient.notifications_enabled === false) return new Response(JSON.stringify({ skipped: "Notifications disabled" }), { headers: { ...cors, "content-type": "application/json" } });
      const { error: dedupeError } = await supabase.from("telegram_notification_events").insert({ telegram_id: telegramId, event_key: eventKey, event_type: type });
      if (dedupeError?.code === "23505") return new Response(JSON.stringify({ duplicate: true }), { headers: { ...cors, "content-type": "application/json" } });
      if (dedupeError) throw dedupeError;
      const templates: Record<string, { title: string; text: string }> = {
        branch_unlocked: { title: "🔓 Новая ветка развития доступна!", text: "Твой доход и развитие открыли новую специализацию. Загляни на карту развития и выбери следующий путь." },
        floor_unlocked: { title: "🏗️ Новый этаж доступен!", text: "Корпорация выросла — можно расширять офис и строить новый этаж." },
        upgrade_available: { title: "⬆️ Доступно улучшение!", text: "Твои ресурсы позволяют улучшить офис или оборудование." },
        contract_complete: { title: "📋 Контракт завершён!", text: "Работа выполнена. Забери награду и продолжай развивать корпорацию." },
        achievement: { title: "🏆 Новое достижение!", text: "Ты достиг важной вехи в развитии своей корпорации." },
        employee_candidate: { title: "👥 Новый кандидат!", text: "В офисе появился потенциальный сотрудник. Посмотри, кого можно нанять." },
        incident: { title: "⚠️ В офисе требуется внимание!", text: "Произошло событие, которое может повлиять на работу корпорации." },
      };
      const template = templates[type] || { title: String(body.title || "🏢 Корпоративный небоскрёб"), text: String(body.text || "В твоей корпорации произошло новое событие.") };
      const message = `<b>${template.title}</b>\n\n${template.text}`;
      try {
        await telegram("sendMessage", { chat_id: recipient.chat_id, text: message, parse_mode: "HTML", reply_markup: { inline_keyboard: [[{ text: "🎮 Открыть игру", web_app: { url: gameUrl } }]] } });
      } catch (sendError) {
        // Allow retry after transient Telegram errors.
        await supabase.from("telegram_notification_events").delete().eq("telegram_id", telegramId).eq("event_key", eventKey);
        throw sendError;
      }
      return new Response(JSON.stringify({ sent: true }), { headers: { ...cors, "content-type": "application/json" } });
    }
    return new Response(JSON.stringify({ error: "Unknown request" }), { status: 400, headers: { ...cors, "content-type": "application/json" } });
  } catch (e) {
    console.error(e);
    return new Response(JSON.stringify({ error: String(e?.message || e) }), { status: 500, headers: { ...cors, "content-type": "application/json" } });
  }
});
