/**
 * 프롬프트 위 진행 표시의 텍스트 — 확장 상태(ctx.ui.setStatus) 값을 한 줄씩.
 *
 * pi 의 내장 footer 는 이 값들을 자기 줄에 그리지만, 이 패키지는 footer 슬롯을 통째로
 * 대체하므로(setFooter) 그 줄이 화면에서 사라진다. pstack 처럼 "몇 개가 도는 중"을
 * setStatus 로만 알리는 확장이 있으면 사용자는 입력창에서 진행 여부를 볼 수 없다 —
 * 그래서 같은 값을 프롬프트 위 위젯으로 다시 세운다. 폭 자르기·색은 부르는 쪽이
 * 입히고, 여기서는 텍스트 모양만 정한다(터미널 의존 없음 = 테스트 가능).
 */

/** 상태 텍스트 정리 — 내장 footer 와 같은 규칙(개행·탭·CR → 공백, 중복 공백 접기). */
export function sanitizeStatus(text: string): string {
  return String(text ?? "").replace(/[\r\n\t]/g, " ").replace(/ +/g, " ").trim();
}

/**
 * 상태 맵 → 표시 줄. 키 알파벳 순(내장 footer 와 같은 순서), 상태 하나가 한 줄.
 * 빈 값·공백뿐인 값은 줄을 만들지 않는다 — 빈 줄이 프롬프트를 아래로 밀지 않게.
 */
export function statusLines(statuses: ReadonlyMap<string, string> | undefined | null): string[] {
  if (!statuses || statuses.size === 0) return [];
  return [...statuses.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([, text]) => sanitizeStatus(text))
    .filter((line) => line.length > 0);
}
