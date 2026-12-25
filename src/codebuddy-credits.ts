/**
 * CodeBuddy 크레딧 — 9router 경유 `cbai/*` 모델의 구독 크레딧.
 *
 * 엔드포인트(9router 의 codebuddy-intl `transport.usage.url` 과 같은 것):
 *   POST https://www.codebuddy.ai/v2/billing/meter/get-user-resource
 *   Authorization: Bearer <9router 가 들고 있는 accessToken>
 *
 * 응답은 **패키지(계정) 배열**이다. 패키지마다:
 *   CapacitySize / CapacityRemain             전체 풀 (연간 플랜은 12 사이클의 합)
 *   CycleCapacitySize / CycleCapacityRemain   이번 사이클(월) 몫
 *   Status                                    0 = 활성, 3 = 만료 (실측)
 *   CycleEndTime "YYYY-MM-DD HH:MM:SS"        UTC+8 (Tencent)
 *
 * 총량은 **고정이 아니다**. 매일 체크인 보상이 새 패키지로 들어오고, 만료된 패키지는
 * 빠진다. 그래서 분모를 상수로 박지 않고 매 응답에서 다시 합산한다.
 *
 * 토큰은 9router 소유다 — 여기서는 읽기만 하고 절대 갱신하지 않는다. 갱신하면 그
 * 토큰을 쓰는 9router 의 다음 요청이 401 로 실패한다(Cline 과 같은 규율).
 */

export interface CodebuddyCredits {
	/** 활성 패키지 전체 풀 크레딧 (체크인 보상 포함 — 매일 변한다). */
	total: number;
	/** 지금 남은 크레딧. */
	remain: number;
	/** 지금까지 쓴 크레딧 = total - remain. */
	used: number;
	/** 이번 사이클(월) 몫. 연간 플랜은 2500/월 처럼 쪼개져 있다. */
	cycleSize: number;
	cycleRemain: number;
	cycleUsed: number;
	/** 이번 사이클이 끝나는 시각(ms). 플랜 사이클이 있으면 그것을, 없으면 가장 늦은 만료. */
	resetsAt: number;
}

function num(v: unknown): number {
	return typeof v === "number" && Number.isFinite(v) ? v : 0;
}

/** Tencent 시각 문자열("2026-12-25 11:06:19", UTC+8) → ms. */
export function cstMs(v: unknown): number {
	if (typeof v !== "string") return 0;
	const m = /^(\d{4}-\d{2}-\d{2})[ T](\d{2}:\d{2}:\d{2})/.exec(v.trim());
	if (!m) return 0;
	const ms = Date.parse(`${m[1]}T${m[2]}+08:00`);
	return Number.isFinite(ms) ? ms : 0;
}

/** 응답 한 덩어리에서 활성 패키지만 합산한다. 모르는 모양이면 null. */
export function codebuddyCredits(payload: unknown): CodebuddyCredits | null {
	const accounts = (payload as any)?.data?.Response?.Data?.Accounts;
	if (!Array.isArray(accounts)) return null;
	let total = 0;
	let remain = 0;
	let cycleSize = 0;
	let cycleRemain = 0;
	let cycleEnd = 0;
	let planEnd = 0;
	for (const a of accounts) {
		if (!a || typeof a !== "object") continue;
		if (num(a.Status) !== 0) continue; // 3 = 만료된 패키지 — 쓸 수 없다
		total += num(a.CapacitySize);
		remain += num(a.CapacityRemain);
		cycleSize += num(a.CycleCapacitySize);
		cycleRemain += num(a.CycleCapacityRemain);
		const end = cstMs(a.CycleEndTime);
		if (end) {
			cycleEnd = Math.max(cycleEnd, end);
			// 여러 사이클을 가진 패키지(연간 플랜)가 진짜 월 리셋이다. 단발 보너스의
			// 만료일을 리셋으로 보여주면 "6d 남음"처럼 오해를 만든다.
			if (num(a.TotalCycles) > 1) planEnd = Math.max(planEnd, end);
		}
	}
	if (total <= 0) return null;
	return {
		total,
		remain,
		used: total - remain,
		cycleSize,
		cycleRemain,
		cycleUsed: cycleSize - cycleRemain,
		resetsAt: planEnd || cycleEnd,
	};
}

const PROVIDERS = ["codebuddy-intl", "codebuddy-cn"] as const;

/**
 * 9router DB(`~/.9router/db/data.sqlite`)에서 codebuddy accessToken 을 읽는다.
 * 읽기 전용 · 갱신 없음. DB 가 없거나 스키마가 다르면 null (칩 없음).
 *
 * `node:sqlite` 는 동적 import — 이 모듈을 불러오는 것만으로 확장 전체가
 * 구형 Node 에서 죽지 않게 한다.
 */
export async function readCodebuddyToken(dbPath: string): Promise<string | null> {
	try {
		const { DatabaseSync } = await import("node:sqlite");
		const db = new DatabaseSync(dbPath, { readOnly: true });
		try {
			for (const provider of PROVIDERS) {
				const row = db
					.prepare("select data from providerConnections where provider = ? and isActive = 1 limit 1")
					.get(provider) as { data?: string } | undefined;
				if (!row?.data) continue;
				const cred = JSON.parse(row.data) as { accessToken?: unknown };
				if (typeof cred.accessToken === "string" && cred.accessToken) return cred.accessToken;
			}
		} finally {
			db.close();
		}
	} catch {
		/* DB 없음 · 잠김 · 스키마 다름 · node:sqlite 없음 → 칩 없이 진행 */
	}
	return null;
}

/**
 * 이 pi 모델 id 가 CodeBuddy 크레딧을 쓰는가.
 *
 * pi 는 9router 모델을 두 모양으로 부른다: 직접 `cbai/deepseek-v4.1-flash`, 또는
 * 9router 콤보 이름(`codebuddy-deepseek-v4.1-flash`). 콤보는 이름이 자유라서
 * 접두사로 판단할 수 없다 — 9router DB 의 combos 테이블에서 구성을 읽어
 * **구성원 중 하나라도 cbai/** 면 CodeBuddy 로 본다.
 * 무료 모델(oc/*, crow/*)은 구성에 cbai 가 없으니 자연히 빠진다.
 */
export async function isCodebuddyModel(dbPath: string, modelId: string): Promise<boolean> {
	if (!modelId) return false;
	if (modelId.startsWith("cbai/")) return true;
	try {
		const { DatabaseSync } = await import("node:sqlite");
		const db = new DatabaseSync(dbPath, { readOnly: true });
		try {
			const row = db.prepare("select models from combos where name = ? limit 1").get(modelId) as
				| { models?: string }
				| undefined;
			if (!row?.models) return false;
			const list = JSON.parse(row.models) as unknown;
			return Array.isArray(list) && list.some((m) => typeof m === "string" && m.startsWith("cbai/"));
		} finally {
			db.close();
		}
	} catch {
		return false;
	}
}

/**
 * 표시용 숫자 — 크레딧은 토큰이 아니다. 30 크레딧과 30k 토큰을 같은 표기로 쓰면
 * 오해하므로 1,000 이상만 k 로 줄이고 나머지는 정수 그대로 둔다.
 */
export function creditNumber(n: number): string {
	if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
	if (n >= 1000) return `${(n / 1000).toFixed(1)}k`;
	return `${Math.round(n)}`;
}

/**
 * 게이지가 쓰는 값 한 벌 — 반올림과 % 계산을 한 곳에 둔다.
 *
 * 분모는 응답에서 합산한 **활성 크레딧 전부**다. 사용자가 말한 대로 기본 지급과
 * 매일 체크인 보상이 섞이고 만료 패키지가 빠져 총량이 매일 변한다 — 그래서 상수로
 * 박지 않고 응답마다 다시 계산한다(cycleSize 는 참고 수치, 게이지 분모가 아니다).
 */
export function creditChip(c: CodebuddyCredits): {
	usedPct: number;
	left: string;
	used: string;
	cycle: string;
} {
	const usedPct = c.total > 0 ? Math.round((c.used * 100) / c.total) : 0;
	return {
		usedPct: Math.max(0, Math.min(100, usedPct)),
		left: creditNumber(c.remain),
		used: creditNumber(c.used),
		cycle: `${creditNumber(c.cycleUsed)}/${creditNumber(c.cycleSize)}`,
	};
}
