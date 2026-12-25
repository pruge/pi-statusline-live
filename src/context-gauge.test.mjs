// known / unknown 구분 회귀 — "모른다"가 0% 로 낙수되면 게이지가 빈 컨텍스트를
// 주장한다(실측: compaction 직후 세션이 계속 0/200k 로 보였다).
import assert from "node:assert/strict";
const { contextGauge, holdIfImplausible, streamTokens, overlayInFlight } = await import("./context-gauge.ts");

// pi 의 post-compaction truth: tokens/percent 모두 null, 창은 살아 있다.
assert.deepEqual(contextGauge({ tokens: null, percent: null, contextWindow: 200_000 }, 200_000), {
	known: false,
	contextWindow: 200_000,
});

// 실제 점유량(104k of 200k) → known, 정수 % 로 내림.
assert.deepEqual(contextGauge({ tokens: 104_228, percent: 52.114, contextWindow: 200_000 }, 200_000), {
	known: true,
	tokens: 104_228,
	percent: 52,
	contextWindow: 200_000,
});

// 정말로 빈 컨텍스트는 0 이 맞다 — unknown 과 달라야 한다.
assert.equal(contextGauge({ tokens: 0, percent: 0, contextWindow: 200_000 }, 200_000)?.known, true);
assert.equal(contextGauge({ tokens: 0, percent: 0, contextWindow: 200_000 }, 200_000)?.percent, 0);

// 창은 usage 가 없으면 세션 모델로 폴백, 둘 다 없거나 0이면 그리지 않는다.
assert.deepEqual(contextGauge({ tokens: null }, 128_000), { known: false, contextWindow: 128_000 });
assert.equal(contextGauge({ tokens: 500, contextWindow: 0 }, 0), null);
assert.equal(contextGauge(undefined, 200_000), null);
assert.equal(contextGauge(null, 200_000), null);

// ── in-flight 추정: pi estimateTokens 와 같은 chars/4 (ACP 턴 중 게이지 정지 회귀) ──
assert.equal(streamTokens({ role: "assistant", content: [{ type: "text", text: "a".repeat(400) }] }), 100);
assert.equal(
	streamTokens({ role: "assistant", content: [{ type: "thinking", thinking: "b".repeat(400) }, { type: "text", text: "c".repeat(400) }] }),
	200,
	"thinking + text 합산",
);
assert.equal(streamTokens({ role: "assistant", content: [{ type: "toolCall", name: "ls", arguments: { a: 1 } }] }) > 0, true, "toolCall 도 센다");
assert.equal(streamTokens({ role: "assistant", content: [] }), 0);
assert.equal(streamTokens({ role: "user", content: [{ type: "text", text: "hello" }] }), 0, "사용자 메시지는 in-flight 가 아니다");
assert.equal(streamTokens(undefined), 0);
assert.equal(streamTokens(null), 0);
assert.equal(streamTokens("junk"), 0);

// ── 오버레이: known 에만 더하고 % 를 다시 낮춘다 ──
const base = { known: true, tokens: 100_000, percent: 50, contextWindow: 200_000 };
assert.deepEqual(overlayInFlight(base, 1_000), { known: true, tokens: 101_000, percent: 50, contextWindow: 200_000 });
assert.deepEqual(overlayInFlight(base, 80_000), { known: true, tokens: 180_000, percent: 90, contextWindow: 200_000 });
assert.equal(overlayInFlight(base, 0), base, "in-flight 0 = 게이지 그대로");
assert.equal(overlayInFlight(base, -5), base, "음수는 더하지 않는다");
assert.deepEqual(
	overlayInFlight({ known: false, contextWindow: 200_000 }, 50_000),
	{ known: false, contextWindow: 200_000 },
	"모른다 + 진행분 = 여전히 모른다 — 0% 로 떨어지지 않는다",
);
assert.equal(overlayInFlight(null, 50_000), null);

// ── 0 토큰 보고 걸러내기 (9router 경유 스트림 회귀) ──
// 9router 는 마지막 usage 청크를 prompt_tokens:0 으로 보내는 경우가 있다(한국어
// 260k chars 실측). pi 는 last-wins 로 기록하므로 그대로 그리면 게이지가 바닥으로
// 떨어진다 — 내용은 줄지 않았으므로 직전 값을 유지한다.
const prev = { known: true, tokens: 78_145, percent: 39, contextWindow: 200_000 };
assert.deepEqual(
	holdIfImplausible(prev, { known: true, tokens: 0, percent: 0, contextWindow: 200_000 }),
	prev,
	"0 토큰 보고는 관측이 아니라 보고 실패 — 직전 값을 유지한다",
);
// 정상 증가는 그대로 통과.
const grown = { known: true, tokens: 90_000, percent: 45, contextWindow: 200_000 };
assert.deepEqual(holdIfImplausible(prev, grown), grown, "정상 값은 가로채지 않는다");
// 직전 값이 없으면 0 도 그대로 둔다 — 판단 근거가 없을 때 숫자를 지어내지 않는다.
const zero = { known: true, tokens: 0, percent: 0, contextWindow: 200_000 };
assert.deepEqual(holdIfImplausible(null, zero), zero, "직전 관측이 없으면 0 을 유지");
assert.deepEqual(holdIfImplausible({ known: false, contextWindow: 200_000 }, zero), zero, "unknown 직전값으로는 대체하지 않는다");
// unknown / null 은 그대로 — compaction 직후 ? 표시를 막지 않는다.
const unknown = { known: false, contextWindow: 200_000 };
assert.deepEqual(holdIfImplausible(prev, unknown), unknown, "unknown 은 가로채지 않는다");
assert.equal(holdIfImplausible(prev, null), null, "게이지 없음은 그대로");

console.log("context-gauge.test.mjs: all green");
