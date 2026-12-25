// 푸터 첫 줄 우측 끝의 pane 주소 badge.
//
// pi-message 확장이 `~/.pi/agent/pi-message/badges/<key>.json` 에
// `{ v:1, text, at }` 을 쓰고 지운다. 패키지 import 금지라 key 식과 파일 읽기를
// 여기서 같은 규칙으로 다시 구현한다: key = HC_TERMINAL_ID ?? HERDR_PANE_ID ??
// PI_SESSION_ID ?? pid-<pid>. 파일이 없으면 빈 문자열이라 푸터는 바이트 동일하다.

import { existsSync, readFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";

export type BadgeEnv = Record<string, string | undefined>;

export function badgeKey(env: BadgeEnv = process.env, pid: number = process.pid): string {
	return env.HC_TERMINAL_ID ?? env.HERDR_PANE_ID ?? env.PI_SESSION_ID ?? `pid-${pid}`;
}

export function badgeDir(): string {
	return join(homedir(), ".pi", "agent", "pi-message", "badges");
}

/** `{ v:1, text, at }` 에서 표시 문자열만. 모르는 모양이면 "". */
export function parseBadge(value: unknown): string {
	if (value === null || typeof value !== "object") return "";
	if (!("v" in value) || value.v !== 1) return "";
	if (!("text" in value) || typeof value.text !== "string") return "";
	return value.text.replace(/\s+/g, " ").trim().slice(0, 64).trim();
}

/** 이 세션의 주소. 없거나 깨졌으면 "" — spawn 없이 fs 직접, render 에 안전. */
export function readBadgeText(env: BadgeEnv = process.env, dir: string = badgeDir()): string {
	try {
		const file = join(dir, `${badgeKey(env)}.json`);
		if (!existsSync(file)) return "";
		return parseBadge(JSON.parse(readFileSync(file, "utf8")));
	} catch {
		return "";
	}
}

const ANSI_RE = /\x1b\[[0-9;?]*[A-Za-z]|\x1b\][^\x07]*(?:\x07|\x1b\\)|\x1b[PX^_][^\x1b]*\x1b\\/g;

function stripAnsi(s: string): string {
	return s.replace(ANSI_RE, "");
}

function isWide2(codePoint: number): boolean {
	return (
		(codePoint >= 0x2600 && codePoint <= 0x27bf) ||
		(codePoint >= 0x2b50 && codePoint <= 0x2b55) ||
		(codePoint >= 0x1f000 && codePoint <= 0x1f9ff) ||
		(codePoint >= 0xfe00 && codePoint <= 0xfe0f)
	);
}

/** 표시 폭 — 한글·CJK·이모지는 2칸. pi-tui visibleWidth 와 같은 규칙. */
export function displayWidth(s: string): number {
	const text = stripAnsi(s);
	let width = 0;
	for (const ch of text) {
		const c = ch.codePointAt(0) ?? 0;
		width +=
			c >= 0x1100 &&
			(c <= 0x115f ||
				c === 0x2329 ||
				c === 0x232a ||
				(c >= 0x2e80 && c <= 0xa4cf) ||
				(c >= 0xac00 && c <= 0xd7a3) ||
				(c >= 0xf900 && c <= 0xfaff) ||
				(c >= 0xfe30 && c <= 0xfe4f) ||
				(c >= 0xff00 && c <= 0xff60) ||
				(c >= 0xffe0 && c <= 0xffe6) ||
				(c >= 0x20000 && c <= 0x3fffd) ||
				isWide2(c))
				? 2
				: 1;
	}
	return width;
}

/**
 * `row + 공백 + badge` 가 width 칸에 딱 맞게 첫 줄을 우측 정렬한다.
 * 좁으면 badge 자리를 남기고 row 를 자른다. badge 가 없으면 row 그대로.
 */
export function rightAlignBadge(
	row: string,
	badge: string,
	width: number,
	truncate: (s: string, n: number) => string,
): string {
	const text = String(badge ?? "").replace(/\s+/g, " ").trim().slice(0, 64).trim();
	if (!text || width <= 0) return row;
	const rowWidth = displayWidth(row);
	const badgeWidth = displayWidth(text);
	const gap = width - rowWidth - badgeWidth;
	if (gap >= 1) return row + " ".repeat(gap) + text;
	// 좁음: badge 폭 + 공백 1칸을 남기고 row 를 자른다(ANSI 안전 truncate).
	const room = Math.max(0, width - badgeWidth - 1);
	const cut = room > 0 ? truncate(row, room) : "";
	return (cut ? cut + " " : "") + text;
}
