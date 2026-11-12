/**
 * pi-statusline-live
 *
 * Mix of:
 *  - @wierdbytes/pi-statusline (base UI: model / path / git / context / cost / tokens)
 *  - @latentminds/pi-quotas (realtime quota fetch: Anthropic 5h/7d, Codex 5h/7d, OpenCode Go 5h/7d/monthly)
 *
 * 0.3.5: 턴 도는 중에도 컨텍스트 게이지가 움직인다 — pi 는 어시스턴트 메시지를
 *   message_end 에서 세션에 넣으므로 getContextUsage() 는 턴 시작 시점에서 멈춰 있고,
 *   ACP 턴(usage=0, 도구 결과 없는 어시스턴트 메시지 하나)은 턴 내내 숫자가
 *   그대로였다가 끝에서 한 번 점프했다(실측 2026-11-12). message_update 의 현재
 *   메시지를 pi estimateTokens 와 같은 규칙(text+thinking+toolCall 의 chars/4)으로
 *   세어 게이지에 얹고, message_end(assistant) / agent_settled / session_start 에서
 *   0 으로 지난다. 표시 전용 — 세션 데이터·자동 compaction 판단은 건드리지 않고,
 *   compaction 직후의 "모른다"(?)는 그대로 둔다.
 * 0.3.4: 프롬프트 위 진행 표시 — 이 패키지가 footer 슬롯을 대체하면서 다른 확장의
 *   ctx.ui.setStatus() 값(pstack 의 "pstack: N running · <id> now: <tool>")이 화면에서
 *   사라졌다. 같은 값을 입력창 위 위젯(aboveEditor)으로 다시 세운다 — 한 상태가 한 줄,
 *   키 알파벳 순, dim + 폭 자르기. 값은 footerData.getExtensionStatuses() 를 render
 *   시점에 읽는다(setStatus 가 requestRender 를 부르므로 구독·타이머 없음). 상태가 없으면
 *   0줄이라 프롬프트 위 여백이 늘지 않고, footer 의 모델/토큰/쿼터/타이틀은 그대로다.
 * 0.3.3: Codex account id 를 pi auth(`~/.pi/agent/auth.json` 의 openai-codex)에서도 읽는다.
 *   `av harden codex`(keyring 모드)는 `~/.codex/auth.json` 을 삭제하므로, 그 파일만 보면
 *   토큰은 있는데 accountId 가 없어 5h/7d 게이지가 사라진다. 기존 파일은 폴백으로 유지.
 * 0.3.2: ClinePass(pi-clinepass-provider) 게이지가 pi auth 의 토큰으로도 뜨게. 지금까지는
 *   pi-cline-bridge 가 발행한 키를 먼저 믿었는데, bridge 가 이번에 안 돌았으면 그 키는 이미
 *   회전된 토큰이라 401 이다(실측 2026-10-28: 발행 83분 경과 → 401, pi auth clinepass 44분
 *   남음 → 200). 후보는 발행 키 → pi auth → CLI 저장 → env 순으로 시도하고 **서버 응답이
 *   선택한다**(src/cline-token.ts). 토큰을 갱신하지 않는 규칙은 그대로다.
 * 0.3.1: APInex 잔액 칩 — GET https://api.apinex.bond/v1/balance 의 balance_usd(지갑) +
 *   api_key.spent_usd(키별 사용량)를 푸터에 `$X spent · $Y left` 텍스트로 보인다. 돈이라
 *   5h/7d 게이지가 아니라 텍스트 칩이다. 응답 해석은 src/quota-windows.ts 의 apinexBalance
 *   한 곳에서만. 키는 pi auth(apinex)에서 읽는다.
 * 0.2.23: Cline 게이지를 pi-cline-bridge 에 연결. 핵심은 토큰이다 — Cline 의 OAuth
 *   refresh token 은 회전해서 디스크의 저장 토큰은 이미 무효인 경우가 대부분이고,
 *   statusline 이 직접 갱신하면 그 토큰을 쓰고 있는 pi-cline-bridge 와 `cline` CLI 의
 *   다음 요청이 401 로 실패한다. 그래서 **bridge 가 갱신해 둔 키를 읽기만 한다**
 *   (~/.cline/data/bridge-token.json). 어느 쪽도 갱신을 두 번 하지 않는다.
 *   pi-clinepass-provider 전용 토큰 소스(~/.pi/agent/auth.json, modelRegistry)는
 *   제거했다 — bridge 가 그 자리를 대신한다.
 *
 * 0.2.22: ClinePass(pi-clinepass-provider) 구독 5h/7d/30d 게이지 — api.cline.bot 의
 *   /api/v1/users/me/plan/usage-limits 를 그대로 쓴다(서버가 percentUsed + resetsAt 를
 *   계산해서 줌). 처음에 plan 한도 + usages 거래를 클라에서 합성했으나 비구독 사용량까지
 *   끌어와 홈페이지와 안 맞았다(18% vs 0%) — 단일 엔드포인트가 정답.
 *   **토큰은 읽기만** — refresh token 이 회전하므로 statusline 이 갱신하면 그 토큰을
 *   쓰는 다른 프로세스의 다음 갱신이 실패한다. 0.2.23 에서 이 읽기 전용 규칙은
 *   bridge 가 발행한 키를 읹는 것으로 지켜진다.
 * 0.2.18: OpenCode Go 월간(monthly) 게이지 추가 — 5h/7d 옆에 30d 로 붙는다.
 * 0.2.16: OpenCode Go 5h/7d 를 API 키로 조회(https://opencode.ai/zen/go/v1/usage).
 * 대시보드 스크랩(workspaceId + authCookie)은 폴백으로 유지 — 별도 설정 없이 pi auth 의
 * opencode-go/opencode 키(OPENCODE_API_KEY)만으로 게이지가 뜬다.
 * 0.2.14: 두 줄 footer — 1줄 식별(모델·경로·git), 2줄 수치(컨텍스트·비용·토큰·캐시)
 * 0.2.0: the line moved into the native footer slot via ctx.ui.setFooter()
 * (replaces pi's built-in `cwd │ tokens` footer). Above-editor widget removed.
 * A live phase chip leads the line: idle / think / run / tool.
 *
 * Realtime: footer repaints on phase events + quota refresh (60s + turn_end /
 * model_select / session_start). No dependency on either package — standalone.
 */

import { capChip } from "../src/cap-chip.ts";
import { statusLines } from "../src/progress-strip.ts";
import { contextGauge, overlayInFlight, streamTokens, type ContextGauge } from "../src/context-gauge.ts";
import { cacheRatio, cacheReadLabel, cacheReadSuffix, cacheTone, cachePaint, colorForTone, GOOD_OPTIONS } from "../src/cache-segment.ts";
import { clineTokenCandidates, probeTokens } from "../src/cline-token.ts";
import { apinexBalance, clineWindows, codexWindows, minimaxWindows, opencodeWindows, toMs } from "../src/quota-windows.ts";
import type { ApinexBalance } from "../src/quota-windows.ts";
import { nativeWindow } from "../src/native-window.ts";
import { createRefreshQueue, providerIsStale } from "../src/quota-refresh.ts";
import { detectColorMode, downgradeAnsi, foldLines, paintLiteral } from "../src/ansi.ts";
import type { ExtensionAPI, ExtensionContext } from "@earendil-works/pi-coding-agent";
import { truncateToWidth } from "@earendil-works/pi-tui";
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, watch } from "node:fs";
import { homedir } from "node:os";
import { basename, dirname, join } from "node:path";

// ── session title (pi-title 이 쓴 미러 읽기 — 패키지 간 import 금지라 복제) ──
// dir: ~/.pi/agent/session-titles/ · file: <key>.json · shape: { v:1, title, at }
// key = HERDR_PANE_ID ?? PI_SESSION_ID ?? pid-<pid> (pi-title 미러와 동일식).
const ANSI_TITLE_RE = /\x1b\[[0-9;?]*[A-Za-z]|\x1b\][^\x07]*(?:\x07|\x1b\\)|\x1b[PX^_][^\x1b]*\x1b\\/g;
function sanitizeTitleKey(k: string): string {
	return String(k ?? "").replace(/[^A-Za-z0-9_.:#-]/g, "-").slice(0, 128) || "unknown";
}
function titleFileKey(env: NodeJS.ProcessEnv = process.env): string {
	const k = env.HERDR_PANE_ID?.trim() || env.PI_SESSION_ID?.trim() || `pid-${process.pid}`;
	return sanitizeTitleKey(k);
}
/** 이 세션의 타이틀. 없으면 "" — spawn 없이 fs 직접, render 폴링에 안전. */
function readSessionTitle(env: NodeJS.ProcessEnv = process.env): string {
	try {
		const p = join(homedir(), ".pi", "agent", "session-titles", `${titleFileKey(env)}.json`);
		if (!existsSync(p)) return "";
		const v = JSON.parse(readFileSync(p, "utf8")) as Record<string, unknown>;
		const t = typeof v?.title === "string" ? v.title : "";
		return t.replace(/\s+/g, " ").trim().slice(0, 40).trim();
	} catch { return ""; }
}
function stripAnsiForTitleWidth(s: string): string {
	return s.replace(ANSI_TITLE_RE, "");
}
/** 터미널이 2칸으로 그리는 Emoji·심볼 범위 — pi-tui visibleWidth와 일치. */
function isWide2(codePoint: number): boolean {
	return (codePoint >= 0x2600 && codePoint <= 0x27BF) ||
		(codePoint >= 0x2B50 && codePoint <= 0x2B55) ||
		(codePoint >= 0x1F000 && codePoint <= 0x1F9FF) ||
		(codePoint >= 0xFE00 && codePoint <= 0xFE0F);
}
/** 표시 폭 — 한글·CJK·이모지는 2칸. 우측 끝 정렬의 자릿수 계산용. */
function titleDisplayWidth(s: string): number {
	const t = stripAnsiForTitleWidth(s);
	let w = 0;
	for (const ch of t) {
		const c = ch.codePointAt(0) ?? 0;
		w += c >= 0x1100 && (c <= 0x115f || c === 0x2329 || c === 0x232a ||
			(c >= 0x2e80 && c <= 0xa4cf) ||
			(c >= 0xac00 && c <= 0xd7a3) ||
			(c >= 0xf900 && c <= 0xfaff) ||
			(c >= 0xfe30 && c <= 0xfe4f) ||
			(c >= 0xff00 && c <= 0xff60) ||
			(c >= 0xffe0 && c <= 0xffe6) ||
			(c >= 0x20000 && c <= 0x3fffd) ||
			isWide2(c)) ? 2 : 1;
	}
	return w;
}
/**
 * 푸터 첫 줄 우측 끝 정렬 — `row + 공백 + ✎ title` 이 width 칸에 딱 맞는다.
 * row 는 이미 truncate 된 ANSI 문자열. 좁으면 row 를 잘라 타이틀 자리를 만든다
 * (타이틀이 잘리면 명패가 아니다). 타이틀이 없으면 입력을 그대로 돌려준다.
 */
function titleRightAligned(row: string, title: string, width: number): string {
	const t = String(title ?? "").replace(/\s+/g, " ").trim().slice(0, 40).trim();
	if (!t || width <= 0) return row;
	const suffix = `✎ ${t}`;
	const sw = titleDisplayWidth(suffix);
	const rw = titleDisplayWidth(row);
	const gap = width - rw - sw;
	if (gap >= 1) return row + " ".repeat(gap) + suffix;
	// 좁음: 타이틀 폭 + 공백 1칸을 남기고 row 를 자른다(ANSI 안전).
	const room = Math.max(0, width - sw - 1);
	const cut = truncateToWidth(row, Math.max(0, room - 1) || 0);
	return (cut ? cut + " " : "") + suffix;
}

// ── config ──
const REFRESH_MS = 60_000;
const FETCH_TIMEOUT_MS = 15_000;
const GIT_CACHE_MS = 5_000;
const SPIN_MS = 120;
const SPIN_FRAMES = ["⠋", "⠙", "⠹", "⠸", "⠼", "⠴", "⠦", "⠧", "⠇", "⠏"];

// ── types ──
type Phase = "idle" | "think" | "run" | "tool";
type QuotaChip = { label: string; remainPct: number; resetsAt: number; limited?: boolean };
type QuotaState = {
  at: number;
  chips: QuotaChip[];
  error?: string;
  provider?: string;
  /** 창 게이지가 아닌 값 — APInex 잔액처럼 돈은 텍스트 칩으로 그린다. */
  balance?: ApinexBalance;
};

// ── gauge colors ──
// context → fullness signal: green (roomy) → yellow (>=60%) → red (>=90%),
// so a low % never reads as danger. 5h/7d → Claude Code usage light blue
// #6da7ec. % number shares its bar color.
const GAUGE_CRIT = 90;
const GAUGE_WARN = 60;
type GaugeColor = "borderAccent" | "warning" | "success" | "error";
function gaugeColor(label: string, used: number): GaugeColor {
  if (used >= GAUGE_CRIT) return "error";
  if (label === "5h" || label === "30d") return "warning";
  if (label === "7d") return "success";
  // context + fallback: fullness signal (green → yellow → red at GAUGE_CRIT).
  return used >= GAUGE_WARN ? "warning" : "success";
}
// Claude Code's usage/limit light blue #6da7ec, emitted raw so downgradeAnsi()
// can step it down for 256/16-color terminals.
const TC_SKY = "38;2;109;167;236";
// 창 게이지(5h/7d/30d)는 한 정체성 색을 공유한다 — 색이 종류를 말하고, 숫자가 한도를 말한다.
const SKY_LABELS = new Set(["5h", "7d", "30d"]);
function paintTC(seq: string, text: string, bold = false): string {
  return `\u001b[${bold ? "1;" : ""}${seq}m${text}\u001b[0m`;
}
// Truecolor sequence for a gauge, or null to use the theme color from
// gaugeColor (context fullness signal, and the >= 90% red).
function gaugeTC(label: string, used: number): string | null {
  if (used >= GAUGE_CRIT) return null;
  if (SKY_LABELS.has(label)) return TC_SKY;
  return null; // context uses the theme fullness color
}
// The colored "NN%" number for a gauge.
function gaugePct(t: any, label: string, used: number): string {
  const seq = gaugeTC(label, used);
  return seq ? paintTC(seq, `${used}%`, true) : t.bold(t.fg(gaugeColor(label, used), `${used}%`));
}
function gaugeBar(t: any, label: string, usedPct: number): string {
  const used = Math.max(0, Math.min(100, Math.round(usedPct)));
  const filled = Math.floor((used * 10) / 100);
  const seq = gaugeTC(label, used);
  const on = seq
    ? paintTC(seq, "▓".repeat(filled), true)
    : t.bold(t.fg(gaugeColor(label, used), "▓".repeat(filled)));
  return on + t.fg("dim", "░".repeat(10 - filled));
}
function fmtTokens(n: number): string {
  if (n < 1000) return `${n}`;
  if (n < 10000) return `${(n / 1000).toFixed(1)}k`;
  if (n < 1000000) return `${Math.round(n / 1000)}k`;
  return `${(n / 1000000).toFixed(1)}M`;
}
/** 창 크기는 "1.0M" 보다 "1M" 로 읽힌다(같은 숫자를 두 번 보지 않게). */
/** 색 강등 모드: /live-status color <m> 또는 PI_STATUSLINE_COLOR 가 감지보다 앞선다. */
export function resolveColorMode(): string {
	const g = globalThis as any;
	const forced = g[COLOR_MODE_KEY] ?? process.env.PI_STATUSLINE_COLOR;
	if (forced === "truecolor" || forced === "256" || forced === "16" || forced === "none") return forced;
	return detectColorMode(process.env);
}
function fmtWin(n: number): string {
  return fmtTokens(n).replace(/\.0(M|k)$/, "$1");
}
function shortenPath(cwd: string): string {
  const s = cwd.split("/");
  if (s.length <= 3) return cwd;
  return `…/${s[s.length - 3]}/${s[s.length - 2]}/${s[s.length - 1]}`;
}
function providerLabel(p?: string): string {
  if (!p) return "?";
  const known: Record<string, string> = {
    anthropic: "Anthropic",
    "claude-bridge": "Claude",
    "openai-codex": "Codex",
    openai: "OpenAI",
    opencode: "OpenCode Zen",
    "opencode-go": "OpenCode Go",
    google: "Gemini",
    xai: "xAI",
    deepseek: "DeepSeek",
    mistral: "Mistral",
    groq: "Groq",
    cerebras: "Cerebras",
    clinepass: "ClinePass",
    cline: "Cline",
    "cline-bridge": "Cline",
    nvidia: "NVIDIA",
    openrouter: "OpenRouter",
    "github-copilot": "Copilot",
    github_copilot: "Copilot",
    copilot: "Copilot",
    "amazon-bedrock": "Bedrock",
    "azure-openai-responses": "Azure",
    "cloudflare-ai-gateway": "CF Gateway",
    "cloudflare-workers-ai": "CF Workers",
    "vercel-ai-gateway": "Vercel",
    fireworks: "Fireworks",
    together: "Together",
    baseten: "Baseten",
    huggingface: "HF",
    zai: "ZAI",
    "zai-coding-cn": "ZAI CN",
    kimi: "Kimi",
    "kimi-coding": "Kimi",
    minimax: "MiniMax",
    "minimax-cn": "MiniMax CN",
    "qwen-token-plan": "Qwen",
    "qwen-token-plan-individual": "Qwen",
    "qwen-token-plan-cn": "Qwen CN",
    xiaomi: "MiMo",
    "xiaomi-token-plan-cn": "MiMo CN",
    "xiaomi-token-plan-ams": "MiMo AMS",
    "xiaomi-token-plan-sgp": "MiMo SGP",
    "ant-ling": "Ant Ling",
    radius: "Radius",
    ollama: "Ollama",
  };
  if (known[p]) return known[p];
  return p.split(/[-_]/).map((s) => (s ? s[0].toUpperCase() + s.slice(1) : s)).join(" ");
}
function shortenModel(m: { id?: string; name?: string } | undefined): string {
  let n = m?.name || m?.id || "no-model";
  if (n.startsWith("Claude ")) n = n.slice(7);
  if (n.startsWith("anthropic/")) n = n.slice(10);
  return n;
}
function fmtReset(resetsAt: number): string {
  if (!resetsAt) return "";
  const ms = resetsAt - Date.now();
  if (ms <= 0) return "now";
  const m = Math.round(ms / 60000);
  if (m < 1) return "<1m";
  if (m < 60) return `${m}m`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h`;
  const d = Math.floor(h / 24);
  const rh = h % 24;
  return rh > 0 ? `${d}d ${rh}h` : `${d}d`;
}

// ── git (cached) ──
let gitCache = { at: 0, cwd: "", branch: null as string | null, dirty: false };
function getGit(cwd: string) {
  const now = Date.now();
  if (gitCache.cwd === cwd && now - gitCache.at < GIT_CACHE_MS) return gitCache;
  let branch: string | null = null;
  let dirty = false;
  try {
    branch = execFileSync("git", ["rev-parse", "--abbrev-ref", "HEAD"], { cwd, timeout: 3000, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim() || null;
  } catch { branch = null; }
  if (branch) {
    try {
      const out = execFileSync("git", ["status", "--porcelain"], { cwd, timeout: 3000, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] });
      dirty = out.trim().length > 0;
    } catch { /* keep clean */ }
  }
  gitCache = { at: now, cwd, branch, dirty };
  return gitCache;
}

// ── session stats (wierd-style gatherStats) ──
function gatherStats(ctx: ExtensionContext) {
  let cost = 0, input = 0, output = 0, cacheRead = 0, cacheWrite = 0, turns = 0;
  try {
    for (const e of ctx.sessionManager.getBranch()) {
      if ((e as any).type === "message" && (e as any).message?.role === "assistant") {
        const u = (e as any).message.usage;
        if (!u) continue;
        turns++;
        cost += u.cost?.total ?? 0;
        input += u.input ?? 0;
        output += u.output ?? 0;
        cacheRead += u.cacheRead ?? 0;
        cacheWrite += u.cacheWrite ?? 0;
      }
    }
  } catch { /* session not ready */ }
  return { cost, input, output, cacheRead, cacheWrite, turns };
}

// ── auth resolution ──
function readJson(path: string): any | undefined {
  try { return JSON.parse(readFileSync(path, "utf8")); } catch { return undefined; }
}
async function anthropicToken(ctx: ExtensionContext): Promise<string | undefined> {
  try {
    const r: any = ctx.modelRegistry as any;
    const t = await r?.authStorage?.getApiKey?.("anthropic")
      ?? await r?.getApiKeyForProvider?.("anthropic")
      ?? (await r?.getProviderAuth?.("anthropic"))?.auth?.apiKey;
    if (t) return t;
  } catch { /* fall through */ }
  const auth = readJson(join(homedir(), ".pi", "agent", "auth.json"));
  const cred = auth?.anthropic;
  if (typeof cred === "string") return cred;
  if (cred?.access) return cred.access;
  if (cred?.key) return cred.key;
  return undefined;
}

// pi-claude-bridge (Claude Code SDK, Pro/Max 구독) 의 OAuth 토큰. 5h/7d(weekly) 는 Claude 구독
// 한도라 anthropic 과 같은 oauth/usage 엔드포인트가 답한다 — 토큰만 찾으면 fetchAnthropic 를 재사용한다.
// 출처 순서(모두 실패하면 undefined → 게이지 없이 ⚡Claude 칩만): 셋 다 자동, 하나라도 되면 auto-fill.
//   1) 환경변수 CLAUDE_CODE_OAUTH_TOKEN (명시 override — 확장/CI 용)
//   2) ~/.claude/.credentials.json 의 claudeAiOauth.accessToken (파일 기반 = Linux)
//   3) macOS Keychain "Claude Code-credentials" 의 claudeAiOauth.accessToken
function claudeBridgeToken(): string | undefined {
  const env = process.env.CLAUDE_CODE_OAUTH_TOKEN?.trim();
  if (env) return env;
  const file = readJson(join(homedir(), ".claude", ".credentials.json"));
  const fromFile = file?.claudeAiOauth?.accessToken;
  if (typeof fromFile === "string" && fromFile) return fromFile;
  if (process.platform === "darwin") {
    try {
      const raw = execFileSync("security", ["find-generic-password", "-s", "Claude Code-credentials", "-w"], { timeout: 3000, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim();
      const tok = JSON.parse(raw)?.claudeAiOauth?.accessToken;
      if (typeof tok === "string" && tok) return tok;
    } catch { /* keychain 없음·접근 거부·미로그인 → 게이지 없이 진행(확장점: 위 env 로 주입) */ }
  }
  return undefined;
}
async function codexCreds(ctx: ExtensionContext): Promise<{ token?: string; accountId?: string }> {
  let token: string | undefined;
  let accountId: string | undefined;
  try {
    const r: any = ctx.modelRegistry as any;
    token = await r?.authStorage?.getApiKey?.("openai-codex") ?? await r?.getApiKeyForProvider?.("openai-codex");
    const stored = r?.authStorage?.get?.("openai-codex") as any;
    accountId = stored?.accountId;
  } catch { /* ignore */ }

  // pi auth survives `av harden codex`: keyring mode removes ~/.codex/auth.json but keeps
  // the OAuth credential (including accountId) in ~/.pi/agent/auth.json.
  const piAuth = readJson(join(homedir(), ".pi", "agent", "auth.json"));
  const piCodex = piAuth?.["openai-codex"];
  if (!token) token = piCodex?.key ?? piCodex?.access;
  if (!accountId) accountId = piCodex?.accountId ?? piCodex?.account_id;

  // Older Codex CLI installs without keyring still keep the account id here; read-only fallback.
  if (!token || !accountId) {
    const codexAuth = readJson(join(homedir(), ".codex", "auth.json"));
    if (!accountId) accountId = codexAuth?.tokens?.account_id ?? codexAuth?.tokens?.accountId;
    if (!token) token = codexAuth?.tokens?.access_token ?? codexAuth?.tokens?.accessToken;
  }
  return { token, accountId };
}
async function opencodeGoApiKey(ctx: ExtensionContext): Promise<string | undefined> {
  try {
    const r: any = ctx.modelRegistry as any;
    const t = await r?.authStorage?.getApiKey?.("opencode-go")
      ?? await r?.authStorage?.getApiKey?.("opencode")
      ?? await r?.getApiKeyForProvider?.("opencode-go")
      ?? await r?.getApiKeyForProvider?.("opencode");
    if (typeof t === "string" && t) return expandCommandRef(t);
  } catch { /* fall through */ }
  if (process.env.OPENCODE_API_KEY?.trim()) return process.env.OPENCODE_API_KEY.trim();
  const auth = readJson(join(homedir(), ".pi", "agent", "auth.json"));
  for (const k of ["opencode-go", "opencode"]) {
    const v = auth?.[k]?.key ?? auth?.[k]?.access;
    if (typeof v === "string" && v) {
      const expanded = expandCommandRef(v);
      if (expanded) return expanded;
    }
  }
  return undefined;
}
// pi auth 의 `!command` 참조(예: `!security find-generic-password -ws 'opencode'`)를 실행해 푼다.
function expandCommandRef(ref: string): string | undefined {
  if (!ref.startsWith("!")) return ref.trim() || undefined;
  try {
    const out = execFileSync("sh", ["-c", ref.slice(1)], { timeout: 3000, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim();
    return out || undefined;
  } catch { return undefined; }
}
function opencodeGoConfig(): { workspaceId: string; authCookie: string } | null {
  const w = process.env.OPENCODE_GO_WORKSPACE_ID?.trim();
  const c = process.env.OPENCODE_GO_AUTH_COOKIE?.trim();
  if (w && c) return { workspaceId: w, authCookie: c };
  for (const p of [
    join(homedir(), ".config", "opencode", "opencode-quota", "opencode-go.json"),
    join(homedir(), ".config", "opencode-go", "config.json"),
  ]) {
    const j = readJson(p);
    if (j?.workspaceId && j?.authCookie) return { workspaceId: j.workspaceId, authCookie: j.authCookie };
  }
  return null;
}

// Cline 구독 사용량 — https://api.cline.bot. **우리는 토큰을 읽기만 한다** — Cline 의
// refresh token 은 회전하기 때문에 statusline 이 갱신을 직접 시도하면 토큰을 쓰는 다른
// 프로세스의 다음 요청이 401 로 실패한다(실측). 만료 임박 토큰은 건너뛰고, 다음
// completion 이 갱신시킬 때까지 기다린다(≤60s tick 이 다시 집는다).
//
// 토큰 출처는 두 갈래다: pi-cline-bridge 가 발행한 ~/.cline/data/bridge-token.json 과
// pi-clinepass-provider 가 쓰는 pi auth(~/.pi/agent/auth.json 의 clinepass — pi 가
// provider 의 refreshToken 으로 갱신해 파일에 다시 쓴다). 어느 쪽이 살아있는지는
// **서버가 정한다**: 발행 키도 그 client 가 이번에 안 돌았으면 이미 회전된 토큰이라
// 401 이다(실측 2026-10-28: 발행 83분 경과 → 401, pi auth 44분 남음 → 200).
// 그래서 후보를 순서대로 시도해 처음 답한 토큰을 쓴다(src/cline-token.ts).
const CLINE_API_BASE = process.env.CLINE_API_BASE?.trim() || "https://api.cline.bot";
function clinePiAuthCredentials(): { access?: string; expires?: number } {
  const auth = readJson(join(homedir(), ".pi", "agent", "auth.json"));
  const cred = auth?.clinepass;
  if (typeof cred === "string" && cred) return { access: cred };
  const access = cred?.access ?? cred?.key;
  if (typeof access !== "string" || !access) return {};
  return { access, expires: Number(cred?.expires) || undefined };
}
function clineStoredCredentials(): { access?: string; expires?: number } {
  const pick = (o: any): { access?: string; expires?: number } | undefined => {
    const access = o?.access ?? o?.key ?? o?.apiKey;
    if (typeof access !== "string" || !access) return undefined;
    return { access, expires: Number(o?.expires) || undefined };
  };
  const cli = readJson(join(homedir(), ".cline", "data", "settings", "providers.json"));
  const providers = cli?.providers;
  for (const k of ["cline-pass", "cline"]) {
    const settings = providers?.[k]?.settings;
    const got = pick(settings?.auth) ?? pick(settings);
    if (got) return got;
  }
  return {};
}
// 후보 토큰들 — 발행 키(bridge) → pi auth(clinepass) → Cline CLI 저장 토큰 → env.
// 갱신은 하지 않는다: 읽기만 하는 것이 이 함수의 계약이다.
function clineTokens(): string[] {
  return clineTokenCandidates({
    published: readJson(join(homedir(), ".cline", "data", "bridge-token.json")),
    piAuth: clinePiAuthCredentials(),
    stored: clineStoredCredentials(),
    envApiKey: process.env.CLINE_API_KEY?.trim(),
  });
}
// Cline usage — 서버가 사용률을 직접 계산하는 단일 엔드포인트. 클라이언트가
// plan(한도)+usages(거래) 를 합성하면 비구독 사용량까지 끌어오므로 쓰지 않는다(실측).
// 응답 해석은 src/quota-windows.ts 의 clineWindows 한 곳에서만.
// 후보를 순서대로 시도해 **서버가 받아준 첫 토큰**을 쓴다 — 발행 키가 있어도 그 client 가
// 이번에 안 돌았으면 401 이라, 우선순위는 선호일 뿐 선택은 응답이 한다.
async function fetchCline(tokens: string[]) {
  const usable = tokens.filter((t) => !t.startsWith("!"));
  return probeTokens(usable, async (token) => {
    const d: any = await fetchJson(`${CLINE_API_BASE}/api/v1/users/me/plan/usage-limits`,
      { Authorization: `Bearer ${token}`, Accept: "application/json", "User-Agent": "Cline/4.1.10" });
    return clineWindows(d);
  });
}

// APInex 잔액 — 같은 키로 모델을 부르고 /v1/balance 가 지갑(balance_usd) + 키별 사용량
// (api_key.spent_usd)을 준다. 5h/7d 창이 아니라 돈이라 게이지가 아니라 텍스트 칩이다.
// 응답 해석은 src/quota-windows.ts 의 apinexBalance 한 곳에서만.
const APINEX_BASE = process.env.APINEX_API_BASE?.trim() || "https://api.apinex.bond";
async function apinexApiKey(ctx: ExtensionContext): Promise<string | undefined> {
  try {
    const r: any = ctx.modelRegistry as any;
    const t = await r?.authStorage?.getApiKey?.("apinex")
      ?? await r?.getApiKeyForProvider?.("apinex");
    if (typeof t === "string" && t) return expandCommandRef(t);
  } catch { /* fall through */ }
  const auth = readJson(join(homedir(), ".pi", "agent", "auth.json"));
  const v = auth?.apinex?.key ?? auth?.apinex?.access;
  if (typeof v === "string" && v) return expandCommandRef(v);
  return undefined;
}
async function fetchApinexBalance(apiKey?: string): Promise<ApinexBalance | null> {
  if (!apiKey || apiKey.startsWith("!")) return null;
  const d: any = await fetchJson(`${APINEX_BASE}/v1/balance`,
    { Authorization: `Bearer ${apiKey}`, Accept: "application/json" });
  return apinexBalance(d);
}

// ── fetch ──
async function fetchJson(url: string, headers: Record<string, string>, signal?: AbortSignal) {
  const combined = AbortSignal.any([AbortSignal.timeout(FETCH_TIMEOUT_MS), ...(signal ? [signal] : [])]);
  const res = await fetch(url, { headers, signal: combined });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}
async function fetchAnthropic(token?: string): Promise<QuotaChip[]> {
  if (!token || token.startsWith("sk-ant-api")) return [];
  const d: any = await fetchJson("https://api.anthropic.com/api/oauth/usage",
    { Authorization: `Bearer ${token}`, "anthropic-beta": "oauth-2025-04-20", Accept: "application/json" });
  const out: QuotaChip[] = [];
  if (d?.five_hour) out.push({ label: "5h", remainPct: Math.max(0, 100 - Number(d.five_hour.utilization ?? 0)), resetsAt: toMs(d.five_hour.resets_at) });
  if (d?.seven_day) out.push({ label: "7d", remainPct: Math.max(0, 100 - Number(d.seven_day.utilization ?? 0)), resetsAt: toMs(d.seven_day.resets_at) });
  return out;
}
async function fetchCodex(token?: string, accountId?: string): Promise<QuotaChip[]> {
  if (!token || !accountId) return [];
  const d: any = await fetchJson("https://chatgpt.com/backend-api/wham/usage",
    { Authorization: `Bearer ${token}`, "ChatGPT-Account-Id": accountId, Accept: "application/json", Origin: "https://chatgpt.com", Referer: "https://chatgpt.com/", "User-Agent": "Mozilla/5.0" });
  return codexWindows(d);
}
// OpenCode Go 5h/7d/30d — 1순위: API 키(推論와 같은 키)로 https://opencode.ai/zen/go/v1/usage 조회.
// 응답: { usage: { rolling: { percent(사용량), resetsAt }, weekly: {...}, monthly: {...} } }.
// 필드 해석은 src/quota-windows.ts 의 opencodeWindows 한 곳에서만 한다.
// 2순위: 대시보드 스크랩(workspaceId + authCookie) — API 접근이 안 되는 키용 폴백.
async function fetchOpenCodeGoApi(apiKey?: string): Promise<QuotaChip[]> {
  if (!apiKey || apiKey.startsWith("!")) return [];
  let d: any;
  try {
    d = await fetchJson("https://opencode.ai/zen/go/v1/usage",
      { Authorization: `Bearer ${apiKey}`, Accept: "application/json" });
  } catch { return []; }
  return opencodeWindows(d);
}
async function fetchOpenCodeGo(ctx?: ExtensionContext): Promise<QuotaChip[]> {
  try {
    const apiKey = ctx ? await opencodeGoApiKey(ctx) : process.env.OPENCODE_API_KEY?.trim() || undefined;
    const viaApi = await fetchOpenCodeGoApi(apiKey);
    if (viaApi.length) return viaApi;
  } catch { /* fall through to scrape */ }
  const cfg = opencodeGoConfig();
  if (!cfg) return [];
  const url = `https://opencode.ai/workspace/${encodeURIComponent(cfg.workspaceId)}/go`;
  const combined = AbortSignal.any([AbortSignal.timeout(10000)]);
  const cookie = cfg.authCookie.includes("=") ? cfg.authCookie : `auth=${cfg.authCookie}`;
  const res = await fetch(url, { headers: { Cookie: cookie, "User-Agent": "Mozilla/5.0" }, signal: combined });
  if (!res.ok) throw new Error(`Go HTTP ${res.status}`);
  const html = await res.text();
  const grab = (key: string): { pct: number; resetSec: number } | null => {
    const m1 = new RegExp(`${key}:\\$R\\[\\d+\\]=\\{[^}]*usagePercent:(-?\\d+(?:\\.\\d+)?)[^}]*resetInSec:(-?\\d+(?:\\.\\d+)?)[^}]*\\}`).exec(html)
      ?? new RegExp(`${key}:\\$R\\[\\d+\\]=\\{[^}]*resetInSec:(-?\\d+(?:\\.\\d+)?)[^}]*usagePercent:(-?\\d+(?:\\.\\d+)?)[^}]*\\}`).exec(html);
    if (!m1) return null;
    // order depends on which regex matched — normalize: first alternative is (pct, reset), second is (reset, pct)
    const a = Number(m1[1]), b = Number(m1[2]);
    const isPctFirst = m1[0].indexOf("usagePercent") < m1[0].indexOf("resetInSec");
    return isPctFirst ? { pct: a, resetSec: b } : { pct: b, resetSec: a };
  };
  const out: QuotaChip[] = [];
  const r = grab("rollingUsage");
  if (r) out.push({ label: "5h", remainPct: Math.max(0, 100 - r.pct), resetsAt: Date.now() + Math.max(0, r.resetSec) * 1000 });
  const w = grab("weeklyUsage");
  if (w) out.push({ label: "7d", remainPct: Math.max(0, 100 - w.pct), resetsAt: Date.now() + Math.max(0, w.resetSec) * 1000 });
  const mo = grab("monthlyUsage");
  if (mo) out.push({ label: "30d", remainPct: Math.max(0, 100 - mo.pct), resetsAt: Date.now() + Math.max(0, mo.resetSec) * 1000 });
  return out;
}
// MiniMax Token Plan 5h/7d — `mmx quota show --output json --quiet --non-interactive` 를
// 그대로 실행한다. CLI 가 Akamai/쿠키/세션 갱신을 다 처리하므로 statusline 은 응답만 해석한다.
// 쿠키를 절대 만지지 않는다 — MiniMax OAuth 토큰은 회전하므로 statusline 이 직접 갱신하면
// 그 토큰을 쓰는 다음 CLI 호출이 401 로 실패한다(다른 provider 와 같은 규율).
// mmx 미설치/로그아웃/네트워크 오류 → 빈 배열(게이지 없음, 에러 상태로 표시).
async function fetchMiniMax(): Promise<QuotaChip[]> {
  let raw: string;
  try {
    raw = execFileSync("mmx", ["quota", "show", "--output", "json", "--quiet", "--non-interactive"],
      { timeout: 10_000, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] });
  } catch {
    return []; // ENOENT / non-zero exit / timeout — 그이지 없음
  }
  let payload: any;
  try { payload = JSON.parse(raw); } catch { return []; }
  if (payload?.base_resp?.status_code !== 0) return [];
  return minimaxWindows(payload);
}

// per-provider cache (anthropic 5min, others 60s)
const quotaCache = new Map<string, QuotaState>();
const TTL: Record<string, number> = { anthropic: 5 * 60_000, "claude-bridge": 5 * 60_000, "openai-codex": 60_000, "opencode-go": 60_000, "cline-bridge": 60_000, clinepass: 60_000, cline: 60_000, minimax: 60_000, "minimax-cn": 60_000, apinex: 60_000 };

async function refreshQuotas(ctx: ExtensionContext, force = false): Promise<QuotaState> {
  const provider = (() => { try { return ctx.model?.provider; } catch { return undefined; } })();
  const modelId = (() => { try { return ctx.model?.id ?? ""; } catch { return ""; } })();
  const isCline = provider === "cline-bridge" || provider === "clinepass" || provider === "cline";
  // 무료 모델(pi id `-free` suffix, 예: deepseek-v4.1-flash-free)은 구독 쿼터를
  // 소모하지 않으므로 5h/7d/30d 게이지를 띄우지 않는다. usage-limits 는 플랜 단위라
  // 모델 무관하게 같은 값을 돌려줘서, 띄우면 오해만 유발한다.
  const isFreeModel = isCline && modelId.endsWith("-free");
  const baseKey = provider ?? "none";
  const key = isCline ? `${baseKey}:${isFreeModel ? "free" : "paid"}` : baseKey;
  const now = Date.now();
  const cached = quotaCache.get(key);
  if (!force && cached && now - cached.at < (TTL[baseKey] ?? 60_000)) return cached;

  if (isFreeModel) {
    const freeState: QuotaState = { at: Date.now(), chips: [], provider, error: "free-model" };
    quotaCache.set(key, freeState);
    return freeState;
  }

  let state: QuotaState = { at: now, chips: [], provider };
  try {
    if (provider === "anthropic") {
      state.chips = await fetchAnthropic(await anthropicToken(ctx));
      if (state.chips.length === 0) state.error = "no-oauth";
    } else if (provider === "claude-bridge") {
      // pi-claude-bridge = Claude 구독. 5h/7d 는 anthropic 과 동일 엔드포인트 — 토큰만 다른 출처.
      state.chips = await fetchAnthropic(claudeBridgeToken());
      if (state.chips.length === 0) state.error = "no-oauth";
    } else if (provider === "openai-codex") {
      const { token, accountId } = await codexCreds(ctx);
      state.chips = await fetchCodex(token, accountId);
      // 자격증명이 있는데 창이 비면 이유는 파싱이다 — 'no-creds' 로 묶으면 진단이 한 단계 멈춘다.
      if (state.chips.length === 0) state.error = token && accountId ? "no-usage" : "no-creds";
    } else if (provider === "opencode" || provider === "opencode-go") {
      state.chips = await fetchOpenCodeGo(ctx);
      if (state.chips.length === 0) state.error = "no-go-config";
    } else if (provider === "apinex") {
      // APInex — 게이지가 아니라 돈. 지갑 잔액 + 키별 사용량을 텍스트 칩으로.
      const key = await apinexApiKey(ctx);
      if (!key) state.error = "no-creds";
      else {
        const b = await fetchApinexBalance(key);
        if (b) state.balance = b; else state.error = "no-balance";
      }
    } else if (provider === "minimax" || provider === "minimax-cn") {
      state.chips = await fetchMiniMax();
      if (state.chips.length === 0) state.error = "no-mmx";
    } else if (provider === "cline-bridge" || provider === "clinepass" || provider === "cline") {
      // Cline 구독(pi-cline-bridge, pi-clinepass-provider, 또는 기본 Cline provider): 서버가
      // 사용률을 직접 계산하는 단일 엔드포인트. 토큰이 있어도 구독이 없으면 게이지가 안 뜬다.
      // 후보가 401 로 전부 거부된 것(nonce 만료)과 200 인데 창이 없는 것(구독 없음)은 다르다.
      const tokens = clineTokens();
      const probe = await fetchCline(tokens);
      state.chips = probe.value;
      if (state.chips.length === 0) {
        state.error = tokens.length === 0 ? "no-creds" : probe.answered ? "no-plan" : "token-rejected";
      }
    } else {
      // background: still try anthropic so switching back is instant — but don't show
      state.chips = [];
    }
  } catch (e) {
    state.error = e instanceof Error ? e.message.slice(0, 80) : "fetch-fail";
    // keep last good chips on transient failure
    if (cached?.chips.length) state.chips = cached.chips;
    if (cached?.balance) state.balance = cached.balance;
  }
  state.at = Date.now();
  quotaCache.set(key, state);
  return state;
}

// ── phase chip ──
function renderPhase(t: any, phase: Phase, toolName: string, thinkLevel: string, tick: number): string {
  if (phase === "idle") return t.fg("dim", "○ idle");
  const frame = SPIN_FRAMES[tick % SPIN_FRAMES.length];
  if (phase === "think") {
    const lvl = thinkLevel && thinkLevel !== "off" ? `:${thinkLevel}` : "";
    return t.fg("warning", `${frame} think${lvl}`);
  }
  if (phase === "tool") return t.fg("accent", `${frame} ${toolName || "tool"}`);
  return t.fg("accent", `${frame} run`);
}

// 스트리밍 중인 어시스턴트의 in-flight 토큰 추정(표시 전용) — pi 는 메시지를
// message_end 에서 세션에 넣으므로 턴이 도는 동안 getContextUsage() 는 턴 시작
// 시점에서 멈춰 있고, ACP 턴(usage=0, 도구 결과 없는 어시스턴트 메시지 하나)은
// 턴 내내 숫자가 그대로였다가 끝에서 한 번 점프했다(실측 2026-11-12).
// message_update 에서 현재 메시지로 다시 세고,
// message_end(assistant) / agent_settled / session_start 에서 0 으로 지난다.
let inFlight = 0;

// ── render (footer line) ──
function renderLine(
  ctx: ExtensionContext, width: number, quota: QuotaState,
  phase: Phase, toolName: string, thinkLevel: string, tick: number,
): string[] {
  const t = ctx.ui.theme;
  const stats = gatherStats(ctx);
  let ctxGauge: ContextGauge = null;
  // Ownership (T06): the window shown here is pi's live session truth —
  // ctx.getContextUsage() / ctx.model — which pi-ctx has already set via setModel.
  // One-way read through pi's public API; this file never decides a cap and never
  // writes. The one thing it does read from pi-ctx is the *definition* of the
  // native window (observed store > provider override > catalog) — without it the
  // chip is blind for exactly the models pi-ctx overrides (openai-codex 272k→1.05M),
  // and slim prints 🔓max. Read-only, same rule as the Cline bridge token.
  try {
    ctxGauge = contextGauge(ctx.getContextUsage(), ctx.model?.contextWindow ?? 0);
  } catch { /* ignore */ }
  // 턴 도는 중에는 base(세션)가 멈춰 있다 — 아직 세션에 없는 현재 메시지를 얹는다.
  ctxGauge = overlayInFlight(ctxGauge, inFlight);

  const parts: string[] = [renderPhase(t, phase, toolName, thinkLevel, tick)];
  // model + thinking level
  const lvl = thinkLevel && thinkLevel !== "off" ? t.fg("dim", ` 🧠 ${thinkLevel}`) : "";
  parts.push(t.fg("accent", `🤖 ${shortenModel(ctx.model)}`) + lvl);
  // ── LIVE quotas (right after model/thinking) + always-visible provider tag ──
  // Quota bars only exist for Anthropic / Codex / OpenCode Go, but the ⚡provider
  // chip renders for every provider so the active provider is always visible.
  const activeProvider = quota.provider ?? (() => { try { return ctx.model?.provider; } catch { return undefined; } })();
  // ⚡provider chip stays by the model; the 5h/7d gauges move down next to the context gauge.
  const quotaChips: string[] = quota.chips.map((c) => {
    const used = Math.max(0, Math.min(100, Math.round(100 - c.remainPct)));
    // 5h/7d 라벨은 빼고 리셋까지 시간만 → "2% ░░░░░░░░░░ 4d 2h" (둘 다 Claude 사용량 옆파랑).
    const tail = fmtReset(c.resetsAt);
    return gaugePct(t, c.label, used) + " " + gaugeBar(t, c.label, used) + (tail ? t.fg("dim", ` ${tail}`) : "");
  });
  if (activeProvider) parts.push(t.fg("accent", `⚡${providerLabel(activeProvider)}`));
  // path
  try {
    const sp = shortenPath(ctx.cwd);
    parts.push(t.fg("dim", `${dirname(sp)}/`) + t.fg("accent", basename(sp) || sp));
  } catch { /* ignore */ }
  // git
  try {
    const g = getGit(ctx.cwd);
    if (g.branch) parts.push(t.fg("accent", g.branch) + " " + (g.dirty ? t.fg("error", "✗") : t.fg("success", "✓")));
  } catch { /* ignore */ }
  parts.push(SPLIT_MARK);
  // context (fullness signal: green → yellow → red), prefixed with the mode chip.
  // 표시 전용: 세션 모델의 현재 창을 네이티브 창과 비교해 🔒slim/🔓max 를 말한다.
  // 캡 정책(pi-ctx)은 읽지 않는다 — pi 가 이미 적용한 창을 다시 그릴 뿐이다.
  // 다만 "네이티브" 의 정의만 pi-ctx 와 같게 맞춘다(아래 주석).
  if (ctxGauge) {
    const native = (() => {
      try {
        const m = ctx.model;
        const w = m ? ctx.modelRegistry.find(m.provider, m.id)?.contextWindow ?? 0 : 0;
        // 카탈로그만 보면 openai-codex(272k) 는 네이티브도 272k 라서 slim 을 못 본다.
        // pi-ctx 의 해석식(관측 > 프로바이더 오버라이드 > 카탈로그)을 읽기 전용으로 재현한다.
        return nativeWindow(m?.provider, m?.id, w);
      } catch { return 0; }
    })();
    const chip = capChip(ctxGauge.contextWindow, native);
    const prefix = chip === "slim" ? t.fg("dim", "🔒slim ") : chip === "max" ? t.fg("warning", "🔓max ") : "";
    // Window, percentage, and remaining tokens are one compact context signal.
    // 모를 때는 비어 있다는 0% 대신 ? 로 답한다 — 최신 compaction 이후 아직
    // LLM 응답이 없으면 pi 도 percent=null 을 돌려보낸다(내장 푸터는 ?/200k).
    const seg = ctxGauge.known
      ? gaugePct(t, "ctx", ctxGauge.percent) + " " + gaugeBar(t, "ctx", ctxGauge.percent) + t.fg("dim", ` ${fmtTokens(ctxGauge.tokens)}/`)
      : t.fg("dim", `? ${"░".repeat(10)} ?/`);
    parts.push(prefix + seg + t.fg("accent", fmtWin(ctxGauge.contextWindow)));
  }
  // 5h/7d quota gauges — each its own part so the │ separator sits between them.
  for (const q of quotaChips) parts.push(q);
  // APInex 잔액 — 창 게이지가 아니라 돈이라 텍스트로(게이지로 만들면 % 가 의미가 없다).
  if (quota.balance) {
    const b = quota.balance;
    const seg = [`$${b.spentUsd.toFixed(2)} spent`, `$${b.balanceUsd.toFixed(2)} left`];
    if (b.limitUsd != null) seg.push(`$${b.limitUsd.toFixed(2)} cap`);
    parts.push(b.limitReached ? t.fg("error", seg.join(" · ")) : t.fg("dim", seg.join(" · ")));
  }
  // cost
  if (stats.cost > 0) parts.push(t.fg("dim", `$${stats.cost.toFixed(2)}`));
  // tokens
  // 토큰·캐시는 하나의 조각으로 합친다 — parts 는 " │ " 로 join 되므로 따로 push 하면
  // ↑ ↓ 와 R 사이에 세로줄이 생겨 한 그룹으로 안 읽힌다(실측: "↓671k │ R255.8M·89%").
  const tok: string[] = [];
  if (stats.input > 0) tok.push(`↑${fmtTokens(stats.input)}`);
  if (stats.output > 0) tok.push(`↓${fmtTokens(stats.output)}`);
  // 캐시 히트율은 R 에 접미어로(별도 조각은 좁은 판에서 잘린다). 색이 판정이다:
  // 85%↑ success · 60%↑ warning · 아래 error = 브리핑·도구블록·TTL 규칙 중 하나를 어기고 있다.
  const rTone = cacheTone(cacheRatio(stats));
  const rw = cacheReadSuffix(stats);
  // 색 배치(주제 무관 16색, bad 만 bold): 85%↑ 초록 · 60%↑ 노랑+! · 아래 빨강+!!(+W↑)
  // 테마 경유가 필요하면 /live-status cache theme — dark 의 success(#b5bd68) 는 text 와 구별이 안 된다.
  const cacheMode = ((globalThis as any)[CACHE_COLOR_MODE_KEY] ?? "literal") === "theme" ? "theme" : "literal";
  const paint = cachePaint(rTone, cacheMode, cacheMode === "theme" ? colorForTone(t, rTone) : undefined, (globalThis as any)[CACHE_GOOD_CODE_KEY]);
  const seg: string[] = [];
  if (tok.length) seg.push(t.fg("dim", tok.join(" ")));
  // 색은 **비율에만** 입힌다. `R272.2M` 은 크기일 뿐(매 턴 커지는 수)이라 그것까지 칠리면
  // 줄 전체가 시안/노랑/빨강로 시끄러워져 판정이 한 조각에서 읽히지 않는다.
  const rQuiet = cacheReadLabel(stats as { cacheRead?: number; turns?: number });
  if (rw) {
    // 한 조각으로 push 한다: seg 는 " " 로 join 되므로 따로 넣으면 "R272.2M ·89%" 가 된다.
    const hot = paint.kind === "literal" ? paintLiteral(paint.code, rw, paint.bold) : paint.kind === "theme" ? (paint.bold ? t.bold(t.fg(paint.name, rw)) : t.fg(paint.name, rw)) : t.fg("dim", rw);
    seg.push(t.fg("dim", rQuiet) + hot);
  }
  if (stats.cacheWrite > 0) seg.push(t.fg("dim", `W${fmtTokens(stats.cacheWrite)}`));
  if (seg.length) parts.push(seg.join(" "));

  const sep = t.fg("dim", " │ ");
  // 테마가 truecolor 로 내는 색을 터미널/중간 계층(herdr·tmux·구 TERM)이 삼키면
  // 전부 "일반 텍스트 색"으로 뜬다. 그 경우엔 256/16 으로 강등해 보낸다(판정이 색에만 실리면 안 된다).
  // **두 줄**: 첫 줄은 식별(모델·경로·git), 둘째 줄은 수치(컨텍스트·비용·토큰·캐시).
  // 한 줄에 다 실으면 폭이 모자라 뒤가 잘리고, 잘린 숫자는 숫자가 아니다(사용자 요구).
  return foldLines(parts, sep, SPLIT_MARK, width, (x, w) => downgradeAnsi(truncateToWidth(x, w), resolveColorMode()));
}

// ── extension ──
// Singleton guard: this package can be loaded twice — once as a global package
// (settings.json → packages) and once project-local when running pi inside this
// repo (package.json → pi.extensions). Both instances would fight over the
// native footer slot and duplicate timers, so only the first load registers.
const GUARD_KEY = "__piStatuslineLiveLoaded";
const FOOTER_ON_KEY = "__piStatuslineLiveFooterOn";
const COLOR_MODE_KEY = "__piStatuslineColorMode";
const CACHE_COLOR_MODE_KEY = "__piStatuslineCacheColors";
const CACHE_GOOD_CODE_KEY = "__piStatuslineCacheGood";
/** render 안의 줄 위치 표식(문자 조각이 아니라 자리). */
const SPLIT_MARK = "\u0000split\u0000";
/** 프롬프트 위 진행 표시 위젯 키 — 다른 확장 상태와 섞이지 않게 패키지 이름을 쓴다. */
const PROGRESS_WIDGET_KEY = "live-statusline-progress";

export default function (pi: ExtensionAPI) {
  const g = globalThis as any;
  if (g[GUARD_KEY]) {
    // Already loaded from another source — stay inert (no footer, no timers).
    return;
  }
  // Owner token: cleared on session_shutdown so /reload (which tears down the
  // old runtime before re-importing extensions) can acquire the slot again.
  // Inert duplicates never set the key, so they never clear it.
  const instanceId = `${Date.now()}-${Math.random()}`;
  g[GUARD_KEY] = instanceId;

  let currentCtx: ExtensionContext | undefined;
  let timer: ReturnType<typeof setInterval> | undefined;
  let spinTimer: ReturnType<typeof setInterval> | undefined;
  let quota: QuotaState = { at: 0, chips: [] };
  let tuiRef: { requestRender(): void } | undefined;
  // footerData 는 setFooter 팩토리로만 들어온다 — 확장 상태(getExtensionStatuses)의 유일한 문.
  let footerDataRef: { getExtensionStatuses?: () => ReadonlyMap<string, string> } | undefined;
  let footerOn = g[FOOTER_ON_KEY] ?? true;
  function setFooterOn(v: boolean) { footerOn = v; g[FOOTER_ON_KEY] = v; }
  // The refresh queue coalesces requests instead of dropping the ones that land
  // while a fetch is in flight: a session replacement (/clear) fires model_select
  // during the session_start fetch, and that correction must not be lost.
  const liveProvider = (): string | undefined => {
    try { return currentCtx?.model?.provider; } catch { return undefined; }
  };
  // Drop a quota fetched for a provider the session has already left, so the ⚡chip
  // falls back to the live ctx.model.provider instead of showing the old provider.
  function dropStaleQuota() {
    if (providerIsStale(quota.provider, liveProvider())) quota = { at: 0, chips: [] };
  }
  const refreshQueue = createRefreshQueue<QuotaState>({
    fetch: (force) => refreshQuotas(currentCtx as ExtensionContext, force),
    // A state whose provider no longer matches the live model must not be applied
    // — otherwise a late fetch for the provider we just left would overwrite the
    // chip back to it. The queued follow-up run refetches for the current one.
    apply: (state) => {
      if (providerIsStale(state.provider, liveProvider())) return;
      quota = state;
      repaint();
    },
    canRun: () => !!currentCtx && footerOn,
  });
  const update = (force = false): Promise<void> => refreshQueue.request(force);
  // live phase
  let phase: Phase = "idle";
  let toolName = "";
  let thinkLevel = "";
  let tick = 0;
  // session-title watch — /title 은 turn 없이 실행돼 turn_end 가 안 온다.
  // pi-title 은 tmp+rename 원자 쓰기라 디렉터리를 본다. spawn 없이 fs 직접.
  let titleWatch: ReturnType<typeof watch> | null = null;
  let titleWatchTimer: ReturnType<typeof setTimeout> | null = null;
  function watchTitles(ctx: ExtensionContext) {
    if (titleWatch) return;
    try {
      const dir = join(homedir(), ".pi", "agent", "session-titles");
      if (!existsSync(dir)) return;
      const key = `${titleFileKey()}.json`;
      const w = watch(dir, (_ev, name) => {
        if (String(name ?? "") !== key) return; // 남의 pane 타이틀에 흔들리지 않는다
        if (titleWatchTimer) clearTimeout(titleWatchTimer);
        titleWatchTimer = setTimeout(() => { titleWatchTimer = null; currentCtx = ctx; repaint(); }, 120);
      });
      w.on("error", () => { try { w.close(); } catch { /* ignore */ } if (titleWatch === w) titleWatch = null; });
      (w as unknown as { unref?: () => void }).unref?.();
      titleWatch = w;
    } catch { /* watch 실패는 60s tick + turn_end 로 — 조용히 있는다 */ }
  }
  function stopTitleWatch() {
    try { if (titleWatchTimer) clearTimeout(titleWatchTimer); } catch { /* ignore */ }
    titleWatchTimer = null;
    try { titleWatch?.close(); } catch { /* ignore */ }
    titleWatch = null;
  }

  function repaint() {
    try { tuiRef?.requestRender(); } catch { /* ignore */ }
  }
  function setPhase(p: Phase, tool = "") {
    phase = p;
    if (p === "tool") toolName = tool;
    if (p === "idle") toolName = "";
    repaint();
  }
  function syncThinkLevel(ctx: ExtensionContext) {
    try {
      const lvl = (ctx as any).thinkingLevel ?? (pi as any).getThinkingLevel?.();
      if (typeof lvl === "string") thinkLevel = lvl;
    } catch { /* ignore */ }
  }

  function installFooter(ctx: ExtensionContext) {
    currentCtx = ctx;
    syncThinkLevel(ctx);
    watchTitles(ctx); // /title 은 turn 없이 실행돼 turn_end 가 안 온다 — 미러를 직접 본다
    ctx.ui.setFooter((tui: any, _theme: any, footerData: any) => {
      tuiRef = tui as unknown as { requestRender(): void };
      footerDataRef = footerData;
      const unsub = footerData?.onBranchChange?.(() => repaint());
      return {
        dispose: () => { try { (unsub as any)?.(); } catch { /* ignore */ } },
        invalidate() {},
        render(width: number): string[] {
          syncThinkLevel(ctx);
          const lines = renderLine(ctx, width, quota, phase, toolName, thinkLevel, tick);
          // 세션 타이틀 → 첫 줄 우측 끝. 없으면 lines 그대로(바이트 동일).
          try {
            const title = readSessionTitle();
            if (title && lines.length) {
              const first = titleRightAligned(lines[0], title, width);
              lines[0] = downgradeAnsi(first, resolveColorMode());
            }
          } catch { /* 타이틀 실패는 푸터를 깨지 않는다 */ }
          return lines;
        },
      };
    });
    installProgressWidget(ctx);
  }
  function removeFooter(ctx?: ExtensionContext) {
    try { (ctx ?? currentCtx)?.ui.setFooter(undefined); } catch { /* ignore */ }
    removeProgressWidget(ctx);
    tuiRef = undefined;
  }

  // ── 프롬프트 위 진행 표시 ──
  // 이 패키지는 footer 슬롯을 통째로 대체하므로(setFooter) 다른 확장이
  // ctx.ui.setStatus() 로 남긴 상태가 화면에서 사라진다 — pstack 의
  // "pstack: N running · <id> now: <tool>" 이 그 경우다. 사용자는 하위 작업이
  // 도는지 입력창에서 판단할 수 없게 된다. 그래서 같은 값을 **입력창 위**에 다시
  // 세운다(footer 는 기존 모델·토큰·쿼터 그대로).
  // 구독은 없다: setStatus 가 requestRender 를 부르고, render 시점에 읽으면 최신이다.
  function renderProgress(theme: any, width: number): string[] {
    let statuses: ReadonlyMap<string, string> | undefined;
    try { statuses = footerDataRef?.getExtensionStatuses?.(); } catch { statuses = undefined; }
    const lines = statusLines(statuses);
    if (!lines.length || width <= 0) return [];
    return lines.map((line) =>
      downgradeAnsi(truncateToWidth(theme.fg("dim", line), width, theme.fg("dim", "...")), resolveColorMode()),
    );
  }
  function installProgressWidget(ctx: ExtensionContext) {
    try {
      ctx.ui.setWidget(PROGRESS_WIDGET_KEY, (_tui: any, theme: any) => ({
        dispose() {},
        render: (width: number): string[] => renderProgress(theme, width),
      }), { placement: "aboveEditor" });
    } catch { /* 위젯 슬롯이 없는 모드(rpc/print)에선 조용히 넘어간다 */ }
  }
  function removeProgressWidget(ctx?: ExtensionContext) {
    try { (ctx ?? currentCtx)?.ui.setWidget(PROGRESS_WIDGET_KEY, undefined); } catch { /* ignore */ }
    footerDataRef = undefined;
  }

  function startTimers() {
    if (!timer) {
      timer = setInterval(() => { void update(false); }, REFRESH_MS);
      (timer as any)?.unref?.();
    }
    if (!spinTimer) {
      spinTimer = setInterval(() => {
        if (phase !== "idle") { tick++; repaint(); }
      }, SPIN_MS);
      (spinTimer as any)?.unref?.();
    }
  }
  function stopTimers() {
    if (timer) clearInterval(timer);
    timer = undefined;
    if (spinTimer) clearInterval(spinTimer);
    spinTimer = undefined;
  }

  pi.on("session_start", async (_e, ctx) => {
    currentCtx = ctx;
    inFlight = 0;
    dropStaleQuota();
    if (!footerOn) return;
    installFooter(ctx);
    startTimers();
    void update(true);
  });

  // ── phase tracking ──
  pi.on("agent_start", async (_e, _ctx) => setPhase("run"));
  pi.on("turn_start", async (_e, _ctx) => { if (phase === "idle") setPhase("run"); });
  pi.on("message_update", async (e: any, _ctx) => {
    inFlight = streamTokens(e?.message);
    const t = e?.assistantMessageEvent?.type;
    if (t === "thinking_start" || t === "thinking_delta") { if (phase !== "tool") setPhase("think"); }
    else if (t === "thinking_end") { if (phase === "think") setPhase("run"); }
    else if (t === "text_start" || t === "text_delta") { if (phase === "idle" || phase === "think") setPhase("run"); }
  });
  pi.on("tool_execution_start", async (e: any, _ctx) => setPhase("tool", String(e?.toolName ?? "")));
  pi.on("tool_execution_end", async (_e, _ctx) => { if (phase === "tool") setPhase("run"); });
  pi.on("thinking_level_select", async (e: any, ctx) => {
    if (typeof e?.level === "string") thinkLevel = e.level;
    else syncThinkLevel(ctx);
    repaint();
  });
  // 끝난 메시지는 세션에 들어갔다(getContextUsage 에 포함) — 그 뒤에도 더하면 이중 계상.
  // 확장 이벤트는 세션 영속화보다 **먼저** 나온다(pi: "Emit to extensions first, then
  // notify public listeners") — 같은 이벤트 체인에서 곧바로 appendMessage 되므로
  // 다음 페인 시점에는 base 에 이미 반영돼 있다.
  pi.on("message_end", async (e: any, _ctx) => {
    if (e?.message?.role === "assistant") inFlight = 0;
  });
  pi.on("agent_settled", async (_e, _ctx) => { inFlight = 0; setPhase("idle"); });

  pi.on("turn_end", async (_e, ctx) => {
    currentCtx = ctx;
    void update(false);
  });

  pi.on("model_select", async (_e, ctx) => {
    currentCtx = ctx;
    syncThinkLevel(ctx);
    // A session replacement (/clear) comes up on the settings-default provider and
    // fires this while the session_start fetch for that default is still in flight.
    // Drop the quota that belongs to the provider we just left so the ⚡chip reads
    // the restored live provider; the queue then refetches for it.
    dropStaleQuota();
    void update(true);
  });

  pi.on("session_shutdown", async () => {
    stopTimers();
    stopTitleWatch();
    setPhase("idle");
    currentCtx = undefined;
    // Release singleton so the reloaded extension can take over the footer.
    // Only the owner clears — inert duplicates have no shutdown handler.
    try { if (g[GUARD_KEY] === instanceId) delete g[GUARD_KEY]; } catch { /* ignore */ }
  });

  pi.registerCommand("legend", {
    description: "푸터의 ↑ ↓ R·89% W 숫자가 각각 무엇을 세는지 설명한다",
    handler: async (_args, ctx) => {
      const t = ctx.ui.theme;
      ctx.ui.notify(
        [
          "↑ 32.2M  캐시에 없는 입력을 맨돈으로 낸 토큰(비쌈 아님·cold 의 증거)",
          "↓ 671k    모델이生成的한 출력 토큰",
          "R 255.8M  앞부분을 재사용한(cacheRead) — 클수록 좋다",
          "·89%      R/(R+W+↑) 히트율. 색: 85%↑ 초록 · 60%↑ 노랑 · 아래 빨강",
          "(W↑)      이번 세션이 쓴(cacheWrite) 것이 읽은 것보다 많다 = 앞부분이 갈렸다",
          "W 20.2k   이번 턴에 새로 캐시에 쓴 토큰(1.25×, long TTL 은 2×)",
          "$0.42     세션 누적 비용 · 24% [▓▓░░] 236k/1M = 컨텍스트 창 사용량",
        ].join("\n"),
        "info",
      );
    },
  });

  pi.registerCommand("live-status", {
    description: "Toggle / refresh live footer · color <truecolor|256|16|none> · cache [literal|theme|good <cyan|green|blue>]",
    handler: async (args, ctx) => {
      const a = (args ?? "").trim();
      if (a === "off") {
        setFooterOn(false);
        removeFooter(ctx);
        stopTimers();
        ctx.ui.notify("live-statusline off (native footer restored)", "info");
        return;
      }
      if (a === "on") {
        setFooterOn(true);
        installFooter(ctx);
        startTimers();
        void update(true);
        ctx.ui.notify("live-statusline on — refreshing quotas…", "info");
        return;
      }
      if (a === "refresh" || a === "r") {
        currentCtx = ctx;
        await update(true);
        const bal = quota.balance
          ? `$${quota.balance.spentUsd.toFixed(2)} spent · $${quota.balance.balanceUsd.toFixed(2)} left${quota.balance.limitUsd != null ? ` · cap $${quota.balance.limitUsd.toFixed(2)}` : ""}`
          : "";
        const chips = quota.chips.map((c) => {
          const used = Math.max(0, Math.min(100, Math.round(100 - c.remainPct)));
          const reset = fmtReset(c.resetsAt);
          // Cline 창은 rolling 이라 리셋이 없다 — 빈 괄호를 남기지 않는다.
          return reset ? `${c.label} ${used}% (⏳ ${reset})` : `${c.label} ${used}%`;
        }).join(", ");
        const q = [bal, chips].filter(Boolean).join(" · ") || quota.error || "no data";
        ctx.ui.notify(`quotas [${quota.provider ?? "?"}]: ${q}`, "info");
        return;
      }
      if (a.startsWith("color")) {
          const m = (a.split(/\s+/)[1] ?? "").trim();
          if (m === "auto" || m === "") delete (globalThis as any)[COLOR_MODE_KEY];
          else if (["truecolor", "256", "16", "none"].includes(m)) (globalThis as any)[COLOR_MODE_KEY] = m;
          else { ctx.ui.notify(`모르는 모드: ${m} — truecolor | 256 | 16 | none | auto`, "error"); return; }
          void update(true);
          ctx.ui.notify(`색 모드 → ${resolveColorMode()} · 안 보이면 16, 그래도 안 보이면 none(색 없이 판정만)`, "info");
          return;
        }

      if (a.startsWith("cache")) {
        const ps = a.split(/\s+/);
        const m = (ps[1] ?? "").trim();
        if (m === "good") {
          const w = (ps[2] ?? "").trim().toLowerCase();
          const code = GOOD_OPTIONS[w];
          if (code == null) {
            ctx.ui.notify(`선택지: ${Object.keys(GOOD_OPTIONS).join(" | ")} — 지금 '정상' 코드는 ${(globalThis as any)[CACHE_GOOD_CODE_KEY] ?? 36}(기본 시안)`, "error");
            return;
          }
          (globalThis as any)[CACHE_GOOD_CODE_KEY] = code;
          void update(true);
          ctx.ui.notify(`캐시 '정상' 색 → SGR ${code} (${w}) · 이 터미널에서 32(초록)가 khaki 로 보이면 36(시안)/94(밝은 파랑)를 써라`, "info");
          return;
        }
        if (m === "theme" || m === "literal") (globalThis as any)[CACHE_COLOR_MODE_KEY] = m;
        else if (m === "" || m === "auto") delete (globalThis as any)[CACHE_COLOR_MODE_KEY];
        else {
          ctx.ui.notify(`캐시 색: /live-status cache [literal|theme|auto] · good <${Object.keys(GOOD_OPTIONS).join("|")}>`, "error");
          return;
        }
        void update(true);
        ctx.ui.notify(`캐시 판정 색 → ${m || "literal(기본)"} · literal 은 SGR 36/33/31 을 bold(주제 무관), theme 은 success/warning/error 를 탄다`, "info");
        return;
      }

      ctx.ui.notify(`live-statusline ${footerOn ? "on" : "off"} · 색 ${resolveColorMode()} · 캐시 ${((globalThis as any)[CACHE_COLOR_MODE_KEY] ?? "literal")}/good ${((globalThis as any)[CACHE_GOOD_CODE_KEY] ?? 36)} — /live-status [on|off|refresh|color <m>|cache [literal|theme|good <c>]]`, "info");
    },
  });
}
