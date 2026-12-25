# Task format

<!-- openboard-setup:canonical:start -->
상태: **현행(정본)**
task-format-version: 3

## Checker contract

The warnings in `set_tasks`, `update_task`, and `get_task` look for fixed Korean headings: `## 적용 규칙`, `## 설계 사전 검토`, `## 사후 평가`, and a `- 결과:` line. They do not require a date or a section order.

Version 3 adds three Done checks. `## 사후 평가` needs a usable `- 검증 근거:` value, Notes needs a first line that is not a heading, and Notes needs a filled `## 인계` section (write `해당 없음` when there is nothing to hand off). The evidence must name a command and a result, such as `pnpm test exit 0`. A placeholder is rejected, and only `meta` may say `해당 없음`. `## 상세 설계` and `## 검증` stay advisory. A task declares version 3 with `task-format-version: 3` in its Rules. New tasks get that marker from setup or the Pi tools. When a task moves to Done, a task without a marker follows the project's TASK-FORMAT version. A task that was already Done keeps the contract it finished under, so migrating a project does not retroactively gate its old Done work; add the marker to opt a task in. An explicit marker always overrides the project.

Setup never overwrites an existing `docs/process/TASK-FORMAT.md`. If a project keeps a different format, align its headings with the checker, or the warnings describe a format that project does not use.

OpenBoard `commit_id` is checked against the `- 커밋:` line of `## 사후 평가`. When that line holds a 7-40 character hex SHA, the board commit_id must be present and match it (a short SHA is a prefix of the full one). `없음`, `none`, an empty value, and prose are ignored, so a discussion or audit task needs no commit.

## Gates and exceptions

Done, `rulesComplete`, and a commit mismatch are blocked, not only warned. A blocked write needs a one-write exception:

```json
{ "gates": ["done", "rulesComplete", "commit"], "reason": "at least 20 characters after trim", "approvedBy": "owner identity" }
```

The tool records the gates, reason, approver, time, agent, and the before/after state as one JSON line in Notes. Only an exception whose recorded after state matches the task is honored. A Done task with no commit, no rules check, and no post-evaluation is treated as legacy; put `task-format-version: 3` in its Rules to keep a new task out of that bucket. There is no permanent exemption, global bypass, or `all` gate. An exception covers only the format gate: field types, permissions, and real Git commit checks still apply.

`meta` is the discussion and audit exception, so it needs no commit. It can write `해당 없음` for the verification and handoff values.

## Migrating a project

An existing project keeps the task format it declares. Setup keeps an older TASK-FORMAT contract and reports it instead of silently replacing it, so the owner can discuss the migration first. In the Pi extension, setup also starts that discussion in chat; the CLI only prints the warning. `--upgrade-format` replaces the managed block when the owner agrees.

<!-- openboard-setup:canonical:end -->

One shape for a task's Rules and Notes, in every project. It keeps the pre-check, the decision, and the post-evaluation readable after the conversation is gone.

A task's Rules say what applies and what was planned. Notes say what happened. Do not trade them.


## Rules

Use these sections, in this order. Keep the heading text and add the date.

```md
## 적용 규칙
- R-...
- (the rule ids that govern this task)

## 설계 사전 검토 (YYYY-MM-DD)
- 목적:
- 적용 module / source area:
- 공개 API·계약 영향:
- 저장·권한 영향:
- 문서 영향:
- 선택한 설계와 대안:
- 미확정 사항:

## 완료 기준
- (what must be true before this task is Done; write it before starting. Advisory: the checker does not gate it.)

## 상세 설계 사전 검토 (YYYY-MM-DD)
(optional: only when the design needs a second, longer pass)

## 사후 평가 (YYYY-MM-DD)
- 결과: pass | exception | fail
- 구현 내용:
- 규칙 준수:
- 검증 근거: (the commands and their real results, as listed in `docs/process/VERIFICATION.md`)
- 예외와 후속:
- 갱신 문서:
- 커밋:
```

Rules for Rules:

- Write the pre-check before implementation, not after.
- A `fail` result keeps the task out of Done.
- The post-evaluation is written before the task is moved to Done.
- `rulesComplete` goes on only after Done and only when the rules are final.
- Do not leave an empty heading. Remove it or fill it.

## Notes

```md
One line: what this task is and the decision.

## 상세 설계 (YYYY-MM-DD)
- the design that was actually chosen, with its evidence

## 검증
- the commands and their exit codes, briefly (advisory: the Done gate reads the
  post-evaluation's `- 검증 근거:`)

## 인계
- what the next task needs: commit, documents, open questions (write `해당 없음`
  when there is nothing)
```

Rules for Notes:

- The first line is required at Done and must not be a heading. It says what the task is and the decision.
- `## 인계` is required at Done in version 3. `## 검증` holds the detail; the post-evaluation's `- 검증 근거:` is the gated summary.
- Put the result, not the diary, here.
- Name the commands and results. "Tests pass" is not evidence. `pnpm test: 49 passed` is.
- Link the documents a later session needs.
- Do not repeat the whole Rules section.

## Examples

Weak:

```md
## 사후 평가
- 결과: pass
- 테스트 통과
```

Strong:

```md
## 사후 평가 (2026-12-21)
- 결과: pass
- 구현 내용: Docs 선택 시 linked source를 해제하고 선택한 행을 항상 읽는다.
- 규칙 준수: VR-1, VR-2.
- 검증 근거: `pnpm openboard:check` exit 0 (42 patches) · `swift build` exit 0.
- 예외와 후속: 없음.
- 갱신 문서: `patches/openboard/README.md`.
- 커밋: `c6bb5c3`.
```
