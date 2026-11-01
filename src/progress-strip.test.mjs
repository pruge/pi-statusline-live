// 프롬프트 위 진행 표시 — 확장 상태 텍스트가 어떤 줄이 되는지.
import assert from "node:assert/strict";
const { statusLines, sanitizeStatus } = await import("./progress-strip.ts");

// 상태가 없으면 빈 배열 — 위젯이 0줄이라 프롬프트 위 여백이 늘지 않는다.
assert.deepEqual(statusLines(undefined), []);
assert.deepEqual(statusLines(null), []);
assert.deepEqual(statusLines(new Map()), []);

// pstack 실제 문구(agent-text.ts statusText)는 한 줄로 그대로 나온다.
const pstack = "pstack: 2 running · 4f1a9c02 now: bash npm test";
assert.deepEqual(statusLines(new Map([["pstack-agents", pstack]])), [pstack]);

// 키 알파벳 순 — 내장 footer 와 같은 순서.
assert.deepEqual(statusLines(new Map([["zeta", "z"], ["alpha", "a"]])), ["a", "z"]);

// 개행·탭은 공백으로 접힌다 — 한 상태가 여러 줄로 터져 프롬프트를 밀지 않게.
assert.deepEqual(statusLines(new Map([["x", "a\nb\tc"]])), ["a b c"]);

// 공백뿐인 상태는 줄을 만들지 않는다.
assert.deepEqual(statusLines(new Map([["x", "   "], ["y", "ok"]])), ["ok"]);

assert.equal(sanitizeStatus("  a   b  "), "a b");
assert.equal(sanitizeStatus(""), "");
