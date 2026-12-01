# Telegram welcome + game notifications

This adds the server-side Telegram bot handler. The existing game stays hosted on GitHub Pages; the bot token is never placed in the game client.

## 1) Apply database migration
Run `supabase/migrations/20261201_telegram_bot.sql` in Supabase SQL Editor.

## 2) Deploy the Edge Function
Deploy `supabase/functions/telegram-bot/index.ts` as function `telegram-bot` (Supabase CLI: `supabase functions deploy telegram-bot --no-verify-jwt`). It is intentionally public at the HTTP layer because it verifies Telegram webhook secret and Telegram Mini App initData itself.

Set Edge Function secrets:
- `TELEGRAM_BOT_TOKEN`: token from BotFather (keep private)
- `TELEGRAM_WEBHOOK_SECRET`: random string, 1–256 chars, used by Telegram webhook header
- `INTERNAL_NOTIFY_SECRET`: another random secret for server-only notifications
- `GAME_URL`: `https://sinicadanil47.github.io/Office/`
- `WELCOME_IMAGE_URL`: optional publicly accessible HTTPS image URL. If omitted, welcome message is text-only. Upload the generated cover somewhere publicly accessible and use its direct image URL here.

## 3) Register webhook
Call Telegram Bot API `setWebhook` with:
- URL: `https://pksslllgveuozcxcedwx.supabase.co/functions/v1/telegram-bot`
- secret_token: the exact `TELEGRAM_WEBHOOK_SECRET`
- allowed_updates: `message,callback_query`

## 4) Configure bot commands
In BotFather, set:
- `start` — Open the corporation
- `help` — Game help

## 5) Notification endpoint
POST to `https://pksslllgveuozcxcedwx.supabase.co/functions/v1/telegram-bot`:
```json
{
  "action": "notify",
  "initData": "<Telegram.WebApp.initData>",
  "event_key": "unique-idempotency-key",
  "type": "branch_unlocked"
}
```
Supported event types: `branch_unlocked`, `floor_unlocked`, `upgrade_available`, `contract_complete`, `achievement`, `employee_candidate`, `incident`.
The function verifies Telegram initData, deduplicates events per user, and respects the user's notification toggle. Do not send arbitrary client-supplied secrets.

For trusted server-side callers, `internal_secret` may be used instead of initData. Never include it in the public game.

## Limitations
The code is committed, but it is not deployed yet. Deployment requires the bot token and Supabase project access. Until the webhook is registered, users won't receive /start messages or notifications. The welcome photo is optional and requires a hosted image URL.
