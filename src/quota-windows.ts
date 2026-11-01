/**
 * quota-windows — 외부 쿼터 응답(JSON)을 5h/7d 게이지로 옮기는 순수 파싱.
 *
 * 경계 규율: 서버가 보내는 필드 이름·단위는 여기서 한 번만 해석한다. 푸터(extensions/)는
 * 이미 해석된 remainPct/resetsAt 만 본다. 엔드포인트마다 이름이 다르므로(five_hour.utilization,
 * rolling.percent, primary_window.used_percent) 파서를 한 곳에 모으고 실측 payload 로 고정한다.
 *
 * 남은 퍼센트의 정의는 하나다. remainPct = 100 - 사용률. 서버가 사용률을 보내면 여기서 뒤집는다.
 */

export interface QuotaWindow {
	label: "5h" | "7d" | "30d";
	remainPct: number;
	resetsAt: number;
}

/** 창 하나에서 남은 퍼센트를 읽는다. 서버마다 이름이 다르고, used_percent 는 뒤집어야 한다. */
function remainPctOf(w: any): number | null {
	if (!w) return null;
	if (w.percent_left != null) return Number(w.percent_left);
	if (w.remaining_percent != null) return Number(w.remaining_percent);
	if (w.used_percent != null) return 100 - Number(w.used_percent);
	return null;
}

/** 초/밀리초 혼용 타임스탬프를 ms 로. 1e11 초과는 이미 ms 로 본다. */
export function toMs(v: unknown): number {
	if (typeof v === "number") return v > 1e11 ? v : v * 1000;
	if (typeof v === "string") return new Date(v).getTime();
	return 0;
}

/** chatgpt.com/backend-api/wham/usage 의 rate_limit 창 — Codex 5h/7d. */
export function codexWindows(payload: unknown): QuotaWindow[] {
	const rl = ((payload as any)?.rate_limit ?? (payload as any)?.rate_limits ?? {}) as any;
	const out: QuotaWindow[] = [];
	const labelFor = (fallback: QuotaWindow["label"], w: any): QuotaWindow["label"] => {
		const secs = Number(w?.limit_window_seconds);
		if (!Number.isFinite(secs) || secs <= 0) return fallback;
		if (secs >= 20 * 86400) return "30d";
		if (secs >= 2 * 86400) return "7d";
		return "5h";
	};
	const add = (fallback: QuotaWindow["label"], w: any) => {
		const remain = remainPctOf(w);
		if (remain == null || !Number.isFinite(remain)) return;
		const label = labelFor(fallback, w);
		if (out.some((x) => x.label === label)) return; // primary/secondary may describe the same window
		out.push({ label, remainPct: Math.max(0, Math.min(100, remain)), resetsAt: toMs(w.reset_at ?? w.reset_time_ms) });
	};
	add("5h", rl.primary_window ?? rl.primary ?? rl.five_hour);
	add("7d", rl.secondary_window ?? rl.secondary ?? rl.weekly);
	return out;
}

/**
 * ClinePass 구독의 사용량 창 — GET /api/v1/users/me/plan/usage-limits.
 *
 * 서버가 사용률을 직접 계산해서 준다(클라이언트가 한도와 거래를 합성하면 비구독 사용량까지
 * 끌어오는 등 의미가 틀어진다 — 실측). 응답:
 *   { data: { limits: [ { type: "five_hour"|"weekly"|"monthly",
 *                      percentUsed: 0..100, resetsAt: ISO } ] } }
 * percentUsed 는 **사용률**이므로 여기서 remainPct 로 뒤집는다. resetsAt 는 서버 값 그대로.
 */
const CLINE_LIMIT_TYPES: Record<string, QuotaWindow["label"]> = {
	five_hour: "5h",
	weekly: "7d",
	monthly: "30d",
};

export function clineWindows(payload: unknown): QuotaWindow[] {
	const limits = ((payload as any)?.data?.limits ?? (payload as any)?.limits ?? []) as any[];
	if (!Array.isArray(limits)) return [];
	const out: QuotaWindow[] = [];
	for (const lim of limits) {
		const label = CLINE_LIMIT_TYPES[lim?.type];
		const used = Number(lim?.percentUsed);
		if (!label || !Number.isFinite(used)) continue;
		const usedPct = Math.max(0, Math.min(100, used));
		out.push({ label, remainPct: Math.max(0, Math.min(100, 100 - usedPct)), resetsAt: toMs(lim?.resetsAt) });
	}
	return out;
}

/**
 * mmx quota show 의 model_remains[] 안의 한 항목. 텍스트 모델은 `model_name: "general"` 항목에
 * 있고, video 등 다른 모델은 `current_interval_status: 3` 으로 들어온다(스킵). 우리는 텍스트
 * 모델만 본다(pi 는 텍스트 모델만 쓴다).
 *
 *   {
 *     model_name: "general",                          // 텍스트 모델
 *     current_interval_remaining_percent: 0..100,     // 5h 남은 %
 *     current_interval_status: 1,                     // 1=활성, 3=무관(스킵)
 *     end_time: ms,                                   // 5h 리셋 절대 시각
 *     current_weekly_remaining_percent: 0..100,       // 7d 남은 %
 *     current_weekly_status: 1,
 *     weekly_end_time: ms,                            // 7d 리셋 절대 시각
 *   }
 *
 * server 는 **남은 퍼센트**를 그대로 보낸다(codex/opencode 와 반대). 여기서 뒤집지 않는다.
 */
const MINIMAX_ACTIVE_STATUS = 1;

export function minimaxWindows(payload: unknown): QuotaWindow[] {
	const remains = ((payload as any)?.model_remains ?? []) as any[];
	if (!Array.isArray(remains)) return [];
	const out: QuotaWindow[] = [];
	for (const r of remains) {
		if (r?.model_name !== "general") continue; // 텍스트 모델만 본다
		const add = (label: QuotaWindow["label"], remain: unknown, status: unknown, endTime: unknown) => {
			if (Number(status) !== MINIMAX_ACTIVE_STATUS) return;
			const pct = Number(remain);
			if (!Number.isFinite(pct)) return;
			const reset = Number(endTime);
			out.push({ label, remainPct: Math.max(0, Math.min(100, pct)), resetsAt: Number.isFinite(reset) ? reset : 0 });
		};
		add("5h", r.current_interval_remaining_percent, r.current_interval_status, r.end_time);
		add("7d", r.current_weekly_remaining_percent, r.current_weekly_status, r.weekly_end_time);
	}
	return out;
}

/**
 * opencode.ai/zen/go/v1/usage 의 usage 창 — OpenCode Go 5h/7d/30d(monthly).
 * 이 엔드포인트는 `percent` 를 **사용률**로 보낸다(다른 둘과 반대) — 여기서 뒤집는다.
 */
export function opencodeWindows(payload: unknown): QuotaWindow[] {
	const u = (((payload as any)?.usage ?? payload) ?? {}) as any;
	const out: QuotaWindow[] = [];
	const add = (label: QuotaWindow["label"], w: any) => {
		if (!w || typeof w.percent !== "number" || !Number.isFinite(w.percent)) return;
		out.push({ label, remainPct: Math.max(0, Math.min(100, 100 - w.percent)), resetsAt: toMs(w.resetsAt ?? w.resets_at) });
	};
	add("5h", u.rolling);
	add("7d", u.weekly);
	add("30d", u.monthly);
	return out;
}

/**
 * APInex GET /v1/balance — 지갑 잔액 + 키별 사용량. 5h/7d 같은 시간 창이 아니라 **돈**이라
 * 여기서 창(QuotaWindow)으로 만들지 않고 숫자만 돌려준다. 푸터가 텍스트 칩으로 그린다.
 * 실측(2026-10-11, HTTP 200):
 *   { object: "balance", balance_usd: 0, reserved_usd: 0,
 *     api_key: { id: "key_…", spend_limit_usd: null, spent_usd: 0,
 *                reserved_usd: 0, remaining_usd: null, limit_reached: false } }
 * spend_limit_usd 는 키에 한도를 걸었을 때만 나온다(null = 무한도).
 */
export interface ApinexBalance {
	spentUsd: number;
	balanceUsd: number;
	/** 키별 지출 한도. null = 한도 없음. */
	limitUsd: number | null;
	limitReached: boolean;
}

export function apinexBalance(payload: unknown): ApinexBalance | null {
	const p = payload as any;
	if (!p || typeof p.balance_usd !== "number" || !Number.isFinite(p.balance_usd)) return null;
	const k = (p.api_key ?? {}) as any;
	const spent = Number(k.spent_usd);
	const limit = k.spend_limit_usd == null ? null : Number(k.spend_limit_usd);
	return {
		spentUsd: Number.isFinite(spent) ? spent : 0,
		balanceUsd: p.balance_usd,
		limitUsd: limit != null && Number.isFinite(limit) ? limit : null,
		limitReached: k.limit_reached === true,
	};
}
