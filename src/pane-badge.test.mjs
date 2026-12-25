// pane 주소 badge 회귀: key 식, 미러 읽기, 우측 정렬.
// pi-message 확장이 쓰는 파일과 같은 규칙이어야 푸터에 주소가 뜬다.
import assert from "node:assert/strict";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const { badgeKey, parseBadge, readBadgeText, displayWidth, rightAlignBadge } = await import("./pane-badge.ts");

// key = HC_TERMINAL_ID ?? HERDR_PANE_ID ?? PI_SESSION_ID ?? pid-<pid>
assert.equal(badgeKey({ HC_TERMINAL_ID: "t2r", HERDR_PANE_ID: "w6:pF", PI_SESSION_ID: "s1" }, 7), "t2r");
assert.equal(badgeKey({ HERDR_PANE_ID: "w6:pF", PI_SESSION_ID: "s1" }, 7), "w6:pF");
assert.equal(badgeKey({ PI_SESSION_ID: "s1" }, 7), "s1");
assert.equal(badgeKey({}, 7), "pid-7");

// { v:1, text, at } 만 받는다.
assert.equal(parseBadge({ v: 1, text: "w6:pF", at: "2026-12-21T23:10:00Z" }), "w6:pF");
assert.equal(parseBadge({ v: 2, text: "w6:pF", at: "2026-12-21T23:10:00Z" }), "");
assert.equal(parseBadge({ v: 1, text: 3 }), "");
assert.equal(parseBadge(null), "");

// 파일이 없으면 "" (푸터는 바이트 동일), 있으면 text.
const dir = mkdtempSync(join(tmpdir(), "pi-statusline-badge-"));
const env = { HERDR_PANE_ID: "w6:pF" };
assert.equal(readBadgeText(env, dir), "");
writeFileSync(join(dir, "w6:pF.json"), JSON.stringify({ v: 1, text: "w6:pF", at: "2026-12-21T23:10:00Z" }));
assert.equal(readBadgeText(env, dir), "w6:pF");
writeFileSync(join(dir, "w6:pF.json"), "{broken");
assert.equal(readBadgeText(env, dir), "");

// 표시 폭: ASCII 1, 한글·이모지 2.
assert.equal(displayWidth("abc"), 3);
assert.equal(displayWidth("한글"), 4);
assert.equal(displayWidth("\x1b[31mabc\x1b[0m"), 3);

// 우측 정렬: width 칸에 딱 맞고, 좁으면 badge 자리를 남기고 자른다.
const truncate = (s, n) => s.slice(0, n);
const aligned = rightAlignBadge("row", "w6:pF", 20, truncate);
assert.equal(displayWidth(aligned), 20);
assert.ok(aligned.endsWith("w6:pF"));
assert.equal(rightAlignBadge("row", "", 20, truncate), "row");

const narrow = rightAlignBadge("x".repeat(40), "w6:pF", 12, truncate);
assert.equal(displayWidth(narrow), 12);
assert.ok(narrow.endsWith("w6:pF"));
