// 컨텍스트 게이지 판정 — 표시 전용이다. pi 의 getContextUsage() 가 말하는
// "아직 안다 / 모른다"를 렌더 상태로 바꾼다.
// - known: 마지막 어시스턴트 usage 로 얻은 점유량 → NN% + 채워진 바
// - unknown: 최신 compaction 이후 아직 LLM 응답이 없어 pi 가 percent=null 로
//   돌려보내는 자리. 0 과 구분해야 정직하다 — 0% 로 그리면 컨텍스트가 비어
//   있다는 거짓말이 된다(pi 내장 푸터는 ?/200k 로 그린다).
// - null: 창 자체가 없다 → 아무것도 그리지 않는다.
//
// holdIfImplausible: 어떤 프로바이더(9router 경유 시 실측)는 어시스턴트 usage 의
// 마지막 청크를 prompt_tokens:0 으로 보낸다. pi 는 last-wins 로 이걸 기록하므로
// 게이지가 0/100k 처럼 **뒤로** 떨어진다. 앞 턴에 이미 N 토큰을 차지했다는 사실은
// 변하지 않았으므로 0 은 관측이 아니라 보고 실패다 — 이전 값을 유지한다.
export type ContextGauge =
	| { known: true; tokens: number; percent: number; contextWindow: number }
	| { known: false; contextWindow: number }
	| null;

export function contextGauge(
	usage: { tokens?: number | null; contextWindow?: number | null } | undefined | null,
	modelWindow: number
): ContextGauge {
	if (!usage) return null;
	const win = usage.contextWindow ?? modelWindow ?? 0;
	if (!(win > 0)) return null;
	const tokens = usage.tokens;
	if (tokens === null || tokens === undefined) return { known: false, contextWindow: win };
	return { known: true, tokens, percent: Math.floor((tokens * 100) / win), contextWindow: win };
}

/**
 * 0 토큰 보고를 이전 관측으로 대체한다 — 표시 전용이다.
 *
 * `tokens === 0` 은 정상적으로 나올 수 있는 값이 아니다: 시스템 프롬프트만으로도
 * 수천 토큰이 든다. 9router 경유 스트림에서 마지막 usage 청크가 `prompt_tokens: 0`
 * 으로 오는 사례가 실측됐고(한국어 260k chars), 그대로 그리면 게이지가 바닥으로
 * 떨어진다. 내용은 줄지 않았으므로 0 은 "모른다"에 가깝다 — 다만 unknown 으로
 * 바꾸면 ? 로 깜빡이므로, 직전 값을 그대로 두는 쪽이 덜 놀랍다.
 */
export function holdIfImplausible(prev: ContextGauge, next: ContextGauge): ContextGauge {
	if (!next || !next.known) return next;
	if (next.tokens > 0) return next;
	return prev && prev.known ? prev : next;
}

// 스트리밍 중인 어시스턴트 메시지의 in-flight 토큰 추정 — 표시 전용이다.
// pi 는 어시스턴트 메시지를 message_end 에서 세션에 넣으므로, 턴이 도는 동안
// getContextUsage() 는 턴 시작 시점에서 멈춰 있다(ACP 는 usage=0 이라 세션 값마저
// chars/4 추정치). 그래서 아직 세션에 없는 **현재** 메시지를 pi estimateTokens 와
// 같은 규칙(text + thinking + toolCall 의 chars/4)으로 세어 게이지에 더한다.
export function streamTokens(message: unknown): number {
	if (!message || typeof message !== "object") return 0;
	const m = message as { role?: unknown; content?: unknown };
	if (m.role !== "assistant" || !Array.isArray(m.content)) return 0;
	let chars = 0;
	for (const block of m.content as Array<Record<string, unknown>>) {
		if (!block || typeof block !== "object") continue;
		if (block.type === "text" && typeof block.text === "string") chars += block.text.length;
		else if (block.type === "thinking" && typeof block.thinking === "string") chars += block.thinking.length;
		else if (block.type === "toolCall") {
			if (typeof block.name === "string") chars += block.name.length;
			try { chars += JSON.stringify(block.arguments ?? {}).length; } catch { /* 추정식이라 직렬화 실패는 무시 */ }
		}
	}
	return Math.ceil(chars / 4);
}

// in-flight 추정치를 게이지에 얹는다 — 표시 전용이다.
// 모른다(unknown)·게이지 없음은 그대로 둔다: 출발점을 모르는 상태에서 진행분만
// 아는 숫자는 빈 컨텍스트를 주장하는 0% 와 같다(다르게 말하면 같은 거짓말).
// 끝난 메시지는 세션에 이미 들어가 getContextUsage() 에 포함되므로 호출측이
// message_end 에서 0 으로 지운다 — 그 뒤에도 더하면 이중 계상이다.
export function overlayInFlight(gauge: ContextGauge, inFlight: number): ContextGauge {
	if (!gauge || !gauge.known || !(inFlight > 0)) return gauge;
	const tokens = gauge.tokens + Math.floor(inFlight);
	return { known: true, tokens, percent: Math.floor((tokens * 100) / gauge.contextWindow), contextWindow: gauge.contextWindow };
}
