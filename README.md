# pi-statusline-live

Realtime pi statusline — one package mixing two ideas:

- **Base UI** from [`@wierdbytes/pi-statusline`](https://github.com/wierdbytes/pi-wierd-stuff): one-line widget with `phase │ model[thinking] │ provider │ path │ git │ context │ cost │ tokens`
- **Live quotas** from [`@latentminds/pi-quotas`](https://github.com/latentminds-ai/pi-quotas): realtime `5h / 7d` (Anthropic, Codex), `5h / 7d / monthly` (OpenCode Go), and `5h / 7d / 30d` (Cline Pass), refreshed every 60s + on every turn. The `⚡provider` chip is always visible — quota bars only appear where a quota endpoint exists.

Since 0.2.0 the line lives in the **native footer slot** (`ctx.ui.setFooter`) — pi's built-in `cwd │ tokens` footer is replaced, not duplicated. `/live-status off` restores the native footer.

Since 0.3.4 the extension statuses that the replaced footer used to print (`setStatus`, e.g. pstack's running-agent line) are re-drawn above the prompt editor — see [Progress above the prompt](#progress-above-the-prompt).

Gauges: fixed identity colors, all bold — context = cyan, `5h` = yellow, `7d` = green. Any gauge at 90%+ flips red.

Survives `/reload` (singleton released on `session_shutdown`, footer reinstalled on `session_start`). `on/off` state persists across reloads.

```
⠋ think:high │ 🤖 opus-4-8 🧠 high │ ⚡Anthropic 5h 78%[▓▓▓▓▓▓▓░░░] ⏳2h 7d 91%[▓▓▓▓▓▓▓▓▓░] ⏳3d │ …/ai2/pi │ main ✓ │ 12% 8k[▓░░░░░░░░░] 190k left │ $0.42 │ ↑12k ↓8k
```

Thinking level (`🧠 high`) shows next to the model when active; hidden when `off` (non-reasoning models). Busy phase also carries it (`⠋ think:high`).

No-quota provider (e.g. OpenAI, Gemini, Ollama, custom proxies) — `🧠` chip works the same here (shown when level isn't `off`):

```
○ idle │ 🤖 gpt-5.1 🧠 medium │ ⚡OpenAI │ …/ai2/pi │ main ✓ │ 12% 8k[▓░░░░░░░░░] 190k left
```

## Install

```bash
pi install github.com/pruge/pi-statusline-live
# or
pi install npm:pi-statusline-live
```

Try without installing:

```bash
pi -e github.com/pruge/pi-statusline-live
```

## What you get

| Block | Source |
|---|---|
| `○ idle / ⠋ think[:level] / ⠋ run / ⠋ <tool>` | live agent phase (`agent_start` → run, `thinking_*` stream events → think, `tool_execution_*` → tool, `agent_settled` → idle; spinner ticks at 120ms while busy) |
| `🤖 model[ 🧠 level]` | active pi model (shortened) + thinking level (`off` → hidden) |
| `⚡provider` | active provider, always shown (`⚡OpenAI`, `⚡Gemini`, `⚡Ollama`, custom `my-proxy` → `⚡My Proxy`); quota bars appended below when available |
| `path` | last 3 segments of cwd |
| `git` | branch + `✓/✗` dirty |
| `context` | mode chip (`🔒slim` dim when the session window is below the native window / `🔓max` warning when it matches) + `% + bar` against the active session model's context window. When pi has no usage yet (right after a compaction) it prints `? ?░░░░░░░░░ ?/200k`, never a confident `0%`. While a turn is streaming, the in-flight message is added (chars/4, same rule as pi's `estimateTokens`) so the gauge moves during the turn instead of only at `turn_end`. Display-only — `pi-ctx` owns policy |
| `cost` | session USD |
| `tokens` | `↑in ↓out R W` session totals |
| `⚡Anthropic 5h 7d` | Anthropic OAuth usage (`api.anthropic.com/api/oauth/usage`), used % + reset |
| `⚡Codex 5h 7d` | OpenAI Codex (`chatgpt.com/backend-api/wham/usage`), `rate_limit` 의 5h/7d 창, used % + reset |
| `⚡OpenCode Go 5h 7d 30d` | OpenCode Go API key (`/zen/go/v1/usage`; dashboard scrape as fallback). `rolling`/`weekly`/`monthly` → `5h`/`7d`/`30d` gauges |
| `⚡Cline 5h 7d 30d` | ClinePass subscription — `api.cline.bot` `/api/v1/users/me/plan/usage-limits` gives the server-computed `percentUsed` + `resetsAt` per window (five_hour/weekly/monthly). One call, no client-side synthesis |
| `pane badge` | right end of the first footer line: the pane address mirrored by the `pi-message` extension at `~/.pi/agent/pi-message/badges/<key>.json` (`{ v:1, text, at }`, key = `HC_TERMINAL_ID ?? HERDR_PANE_ID ?? PI_SESSION_ID ?? pid-<pid>`). Read from the filesystem at render time (no watch, no spawn); with no file the footer is byte-identical. Session-title mirroring and its directory watch were removed in 0.3.6 |
| `⬡ 66.2k left 13 used ░░░░░░░░░░ 31d` | CodeBuddy credits via 9router (`cbai/*` models, direct or through a combo named `codebuddy-*`). `POST https://www.codebuddy.ai/v2/billing/meter/get-user-resource` — the same `transport.usage.url` 9router uses for `codebuddy-intl`. The token is read read-only from `~/.9router/db/data.sqlite` (`providerConnections`); the statusline never refreshes it. The **denominator is not constant**: daily check-in rewards add packages and expired ones (`Status: 3`) drop out, so the total is re-summed from every response. Free models (`oc/*`, `crow/*`) spend no subscription credits and show no gauge. `ResetsAt` comes from the multi-cycle plan package (monthly cycle), not from a single-shot bonus expiry. `/live-status refresh` prints used / left / total / cycle |
| `$X spent · $Y left` | APInex wallet — `api.apinex.bond/v1/balance` gives `balance_usd` (wallet) + `api_key.spent_usd` (this key's spend). Money, not a window: text chip, no gauge. Optional `/ $Z cap` when the key has a spend limit |

### Progress above the prompt

`ctx.ui.setStatus()` values from other extensions — pstack's
`pstack: 2 running · 4f1a9c02 now: bash npm test`, for example — belong to pi's built-in
footer, and this package replaces that footer. They are re-drawn in a widget **above the
editor** instead: one line per status, sorted by key, dim and truncated to the terminal
width. Values come from `footerData.getExtensionStatuses()` at render time, so there is no
subscription and no timer — `setStatus` already triggers a repaint. With no statuses the
widget renders zero lines, so the prompt does not move, and `/live-status off` (native
footer back) drops the widget since the native footer prints those lines itself.

## Commands

```
/live-status          — show on/off state
/live-status refresh  — force quota refetch now
/live-status on|off   — toggle custom footer (off = native footer back)
```

Context-window policy and the `/ctx` command belong to `pi-ctx`. This extension only
reports the active session model's current window in the footer.

## Context window display

The context gauge reads `ctx.getContextUsage()` and the active model's `contextWindow`.
It does not adjust the model or store slim/max state. `getContextUsage()` answers
`{tokens: null, percent: null}` until the first response after the latest compaction —
pi's own footer prints `?/200k` there, and `src/context-gauge.ts` keeps that distinction
instead of flattening `null` to a `0%` that would claim an empty context. Use `pi-ctx` to change the active
window; the footer then displays the value pi is using.

`getContextUsage()` only reads **persisted** entries, and pi persists an assistant
message at `message_end` — so during a turn the base value stands still and the gauge
would jump once at `turn_end`. The footer adds the message currently streaming
(`message_update`, measured with pi's own chars/4 rule in `streamTokens`) and drops it
again at `message_end`. This matters most for ACP sessions (`pi-acp`), where the
protocol reports no token usage: the whole session value is already an estimate, and a
turn is a single assistant message with no tool results in between. The overlay is
display-only — it never feeds `getContextUsage()`, so pi's compaction decisions are
untouched, and an unknown (`?`) base stays unknown instead of growing from zero.

## Ctx ownership (T06)

There is no shared per-session ctx snapshot file anymore. pi-ctx owns context-window policy
and `/ctx`; this footer reads the live session (`ctx.getContextUsage()` / `ctx.model`)
via pi's public API and displays it. Removing a consumerless file also removes the
60s-tick revert race after `/ctx slim`. See `pi-ctx/docs/PLAN.md` T06.

One thing is still read from pi-ctx: the *definition* of the native window, needed to label
`🔒slim` / `🔓max`. The footer reproduces pi-ctx's precedence — observed store
(`~/.pi/agent/pi-ctx/windows.json`) → provider override (`~/.pi/agent/ctx-window.json`) →
pi's model registry — in `src/native-window.ts`. Reading the registry alone inverts the chip
for exactly the models pi-ctx overrides: `openai-codex` ships 272k in the catalog while the
real window is 1.05M, so `/ctx slim` (272k) compared against the catalog alone looks equal
and prints 🔓max, and `/ctx max` looks "undecidable" and prints nothing. Read-only, mtime
cached, never written — same rule as the Cline bridge token.

## Quota refresh

The `⚡provider` chip and the gauges come from a cached quota state, so the footer
never shows a provider the session has already left. A session replacement — pi-ctx's
`/clear` is the usual one — comes up on the settings-default provider and only then
has its own model restored, so `model_select` fires while the `session_start` fetch
for that default is still in flight. The refresh queue coalesces instead of dropping:
a request that lands mid-flight schedules one follow-up run, and a state whose provider
no longer matches the live `ctx.model.provider` is not applied (the chip falls back to
the live provider, the gauges drop). `src/quota-refresh.ts` owns both rules.

## Credentials

No extra setup — reads what pi already has:

- Anthropic: `~/.pi/agent/auth.json` (`anthropic` OAuth, `/login anthropic`). `sk-ant-api*` keys have no subscription usage → chip hidden.
- Codex: pi auth `openai-codex` (access token + `accountId`), with `~/.codex/auth.json` as a read-only fallback for older installs. `av harden codex` keyring mode removes that file, so the pi auth `accountId` is the primary source.
- OpenCode Go: pi auth `opencode-go` / `opencode` key (or `OPENCODE_API_KEY`) — no setup. Dashboard scrape (`OPENCODE_GO_WORKSPACE_ID` + `OPENCODE_GO_AUTH_COOKIE`, or `~/.config/opencode/opencode-quota/opencode-go.json`) stays as fallback for keys without API access.
- Cline: pi auth `clinepass` OAuth token (or `CLINE_API_KEY`). Reuses the WorkOS login that `pi-clinepass-provider` stores in `~/.pi/agent/auth.json` / `~/.cline`; the token is read-only here — refreshing it would break the client's own next refresh (WorkOS refresh tokens are single-use). Needs a ClinePass plan; without a subscription the gauges stay hidden (`no-plan`), which is a subscription state, not a failure.
  - Two clients can own the token, so the footer keeps a candidate list and lets the **server** pick: `~/.cline/data/bridge-token.json` (published by `pi-cline-bridge`) → pi auth `clinepass` (refreshed by `pi-clinepass-provider`) → `~/.cline/data/settings/providers.json` → `CLINE_API_KEY`. A published key is only good while its client is running — measured 2026-10-28, an 83-minute-old bridge key answered `401` while pi's `clinepass` credential (44 minutes left) answered `200` with the real windows. All candidates rejected → `token-rejected`; a `200` with no windows → `no-plan`.
- APInex: pi auth `apinex` API key (the `!security find-generic-password -ws 'apinex'` command ref is expanded at call time, same as the provider). Balance chip shows for the active `apinex` provider; `APINEX_API_BASE` overrides the endpoint.

## Context gauge: what the number means, and 9router

The gauge is **the provider's own report**, not a character count. pi stores the last
assistant message's `usage` and `getContextUsage()` returns it (`input + output +
cacheRead + cacheWrite`) plus an estimate for trailing messages. Two consequences are
by design:

- it moves once per completed turn (during a turn, `overlayInFlight` adds the streaming
  message with the same chars/4 rule pi uses);
- right after a compaction pi returns `tokens: null` and the footer prints `? ░░░ ?/`
  rather than claiming `0%`.

### 9router adds three behaviours of its own

Measured against `9router` 0.5.119 / `deepseek-v4-1-flash-free` (2026-11-18).
Upstream issues: [#5097](https://github.com/decolua/9router/issues/5097),
[#5596](https://github.com/decolua/9router/issues/5596),
[#5640](https://github.com/decolua/9router/pull/5640),
[#4665](https://github.com/decolua/9router/pull/4665).

1. **Two usage chunks.** 9router emits `{prompt_tokens, estimated: true}` and then a
   second, lower, non-estimated chunk. pi's `parseChunkUsage` overwrites on every usage
   chunk, so the last one wins. Rationale: 469 turns of `deepseek-v4-1-flash-free`
   showed 74 turns (15.8%) where the gauge went *down* while content only grew.
2. **No cache fields.** 9router's usage has no `prompt_tokens_details` and no
   `prompt_cache_hit_tokens`, so `cacheRead`/`cacheWrite` stay 0 and the `R…·89%`
   segment never renders. Across all local sessions 9router reported cache values on
   66.3% of turns vs 99.3% for `opencode-go` and 97.9% for `agnes`.
3. **`prompt_tokens: 0` on a 200.** Seen with Korean prose near the window ceiling.
   pi records it verbatim, so the gauge fell to `0%`. `holdIfImplausible` now keeps the
   previous observation instead — a 0 is a reporting failure, not an empty context.

### The advertised window is not the usable window

9router republishes whatever the catalog claims and never validates it against live
behaviour, so the number can be **too large** (requests hard-fail before a client's
auto-compaction fires). For `100millionseek/deepseek-v4.1-flash-free` the advertised
value was 1,000,000 while the real wall was 198,000.

The token count 9router uses for its own 400 decision is **not** the count it reports in
`usage`. Measured on the six sessions where a 400 actually happened:

| session | pi's recorded ctx | 9router's wall | ratio |
| --- | --- | --- | --- |
| test | 182,541 | 198,331 | 1.09x |
| test | 179,646 | 192,947 | 1.07x |
| cuevia2 | 171,559 | 196,916 | 1.15x |

So the gap that matters in practice is **7–15%**, not a multiple. The ratio depends on
content, measured by pushing real session text through the proxy:

| content | pi's recorded max that passed | ratio |
| --- | --- | --- |
| real sessions (57% en / 30% code / 10% ko) | 170,208 | — |
| Korean prose | 162,068 | 1.15x |
| English prose only | 129,522 | **1.53x** |
| mixed ko/code/en corpus | 200,106 | ~1.0x |

English prose is the outlier: it is the *most* token-dense per character and the least
like an actual session, so a window sized for it throws away a third of the real one.
Size the reserve against real content instead.

### The local fix

Keep the window at its true value and move the compaction trigger instead. pi resolves
`reserveTokens` per model, so the window stays honest and only the trigger shifts:

```json
// ~/.pi/agent/settings.json
{ "compaction": { "modelOverrides": {
  "9router/deepseek-v4-1-flash-free": { "reserveTokens": 33000 }
} } }
```

`198,000 - 33,000 = 165,000`, which is 5,208 below the largest real-session value that
still passed (170,208) and 14,541 below the smallest value that produced a 400 (179,646).
The footer keeps showing `198k` because that is what the model actually has; only the
point where pi starts compacting moved. Verified by calling pi's own
`shouldCompact(tokens, 198000, settings)` — false at 120,000, true at 170,208/179,646/182,541.

`models.json` and `settings.json` both survive `9router` restarts.
`~/.9router/model-catalog.json` does **not** — it is re-synced from models.dev on its own
schedule (one sync at 05:59 on 2026-11-18 silently reverted a hand edit made the night
before). The catalog side therefore lives in
`~/Documents/setting/9router/reapply-ernie-context.py`, which is re-run after a sync.

### Sending upstream

These are 9router bugs, not footer bugs, and three PRs already exist — all unmerged:
real usage must replace the estimate instead of max-merging (#5640, #4665), usage-only
SSE trailers must survive passthrough so cache hits reach the client (#5616), and
`prompt_tokens_details.cached_tokens` must be emitted at all (#5596). The `prompt_tokens: 0`
case has no issue yet.

## Credits

- UI base: [@wierdbytes/pi-statusline](https://github.com/wierdbytes/pi-wierd-stuff) (MIT)
- Quota endpoints/shape: [@latentminds/pi-quotas](https://github.com/latentminds-ai/pi-quotas) (MIT)

Standalone, zero runtime deps.
