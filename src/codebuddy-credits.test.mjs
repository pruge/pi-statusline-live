// CodeBuddy 크레딧 파서 회귀 — 9router 경유 cbai/* 모델의 월 사이클 크레딧.
// 실측 payload(2026-12-25)를 고정한다: 총량은 고정이 아니라 체크인 보상으로 변한다.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const { codebuddyCredits, cstMs, creditChip, isCodebuddyModel, readCodebuddyToken } = await import("./codebuddy-credits.ts");

// Tencent 시각은 UTC+8 이다. UTC 로 읽으면 8시간이 밀린다.
assert.equal(cstMs("2027-01-25 11:06:19"), Date.parse("2027-01-25T03:06:19Z"));
assert.equal(cstMs(""), 0);
assert.equal(cstMs(undefined), 0);

// 실측 응답: 만료 패키지(Status 3)는 빼고 활성만 합산한다.
const payload = JSON.parse(readFileSync(new URL("./codebuddy-credits.fixture.json", import.meta.url), "utf8"));
const c = codebuddyCredits(payload);
assert.equal(c.total, 66200, "활성 패키지 CapacitySize 합");
assert.equal(c.remain, 66179, "활성 패키지 CapacityRemain 합");
assert.equal(c.used, 21, "used = total - remain");
assert.equal(c.cycleSize, 5700, "이번 사이클 몫 합 (2500+3000+두 보너스 25+25+30*4)");
assert.equal(c.resetsAt, Date.parse("2027-01-25T03:06:19Z"), "연간 플랜의 사이클 종료가 리셋이다");

// 만료 패키지는 분모에서 빠진다 — Status 3 은 쓸 수 없는 크레딧이다.
const expiredOnly = { data: { Response: { Data: { Accounts: [{ Status: 3, CapacitySize: 30, CapacityRemain: 30 }] } } } };
assert.equal(codebuddyCredits(expiredOnly), null, "활성 패키지가 없으면 칩 없음");

// 모르는 모양은 null — 게이지를 지어내지 않는다.
assert.equal(codebuddyCredits(null), null);
assert.equal(codebuddyCredits({}), null);
assert.equal(codebuddyCredits({ data: { Response: { Data: { Accounts: "nope" } } } }), null);

// CycleCapacityUsed 가 없는 패키지(실측: 한 번도 안 쓴 패키지)도 0 으로 읽는다.
const noCycleUsed = {
	data: {
		Response: {
			Data: {
				Accounts: [
					{ Status: 0, CapacitySize: 100, CapacityRemain: 100, CycleCapacitySize: 10, CycleCapacityRemain: 10 },
				],
			},
		},
	},
};
const nc = codebuddyCredits(noCycleUsed);
assert.equal(nc.cycleUsed, 0);
assert.equal(nc.used, 0);

// 모델 판별 — 콤보 이름은 9router DB 의 combos 구성을 봐야 안다.
const dbPath = `${process.env.HOME}/.9router/db/data.sqlite`;
assert.equal(await isCodebuddyModel(dbPath, "cbai/deepseek-v4.1-flash"), true, "직접 모델 id");
assert.equal(await isCodebuddyModel(dbPath, "codebuddy-deepseek-v4.1-flash"), true, "9router 콤보 이름");
assert.equal(await isCodebuddyModel(dbPath, "oc/deepseek-v4.1-flash-free"), false, "무료 모델은 구독 크레딧을 쓰지 않는다");
assert.equal(await isCodebuddyModel("/nonexistent/x.sqlite", "codebuddy-deepseek-v4.1-flash"), false, "DB 없으면 false");
assert.equal(await isCodebuddyModel(dbPath, ""), false);

// 토큰 읽기 — DB 가 없으면 null (throw 하지 않는다).
assert.equal(await readCodebuddyToken("/nonexistent/x.sqlite"), null);

// 표시 값 — 게이지는 0..100 으로 자르고, 크레딧 숫자는 토큰과 다른 표기를 쓴다.
const chip = creditChip(c);
assert.equal(chip.usedPct, 0, "21/66200 은 0% 로 반올림");
assert.equal(chip.left, "66.2k");
assert.equal(chip.used, "21");
assert.equal(chip.cycle, "21/5.7k");
// 전부 썼으면 100% (101% 를 그리지 않는다).
assert.equal(creditChip({ ...c, used: c.total, remain: 0 }).usedPct, 100);
// 크레딧이 0 인 응답은 칩이 없다 — 0% 게이지를 지어내지 않는다.
assert.equal(codebuddyCredits({ data: { Response: { Data: { Accounts: [{ Status: 0, CapacitySize: 0, CapacityRemain: 0 }] } } } }), null);

console.log("codebuddy-credits.test.mjs: all green");
