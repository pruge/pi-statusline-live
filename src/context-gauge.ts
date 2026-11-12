// 컨텍스트 게이지 판정 — 표시 전용이다. pi 의 getContextUsage() 가 말하는
// "아직 안다 / 모른다"를 렌더 상태로 바꾼다.
// - known: 마지막 어시스턴트 usage 로 얻은 점유량 → NN% + 채워진 바
// - unknown: 최신 compaction 이후 아직 LLM 응답이 없어 pi 가 percent=null 로
//   돌려보내는 자리. 0 과 구분해야 정직하다 — 0% 로 그리면 컨텍스트가 비어
//   있다는 거짓말이 된다(pi 내장 푸터는 ?/200k 로 그린다).
// - null: 창 자체가 없다 → 아무것도 그리지 않는다.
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
