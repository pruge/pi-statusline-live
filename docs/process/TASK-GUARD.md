# Task Guard
상태: **현행(정본)**


<!-- openboard-setup:canonical:start -->
## OpenBoard process contract

This managed block is the authoritative procedure. It wins over other prose in this file.

1. Read in order: `AGENTS.md`, this file, `TASK-FORMAT.md`, `RULE-INDEX.md`, the registry (`docs/MODULE-REGISTRY.md` first, else `docs/process/MODULE-REGISTRY.md`), `VERIFICATION.md`, then the current task's Rules and Notes.
2. Write the pre-check in the task Rules, not Notes.
3. Run verification from `VERIFICATION.md`, and record the real results in the post-evaluation's 검증 근거 in Rules.
4. Write `## 사후 평가` before Done. After committing, link the SHA to OpenBoard `commit_id` and match the `커밋:` line.
5. Set `rulesComplete` only after Done and after the rules are final.
6. `meta` is discussion and audit only.
7. Run a Guard Audit every 3 completed tasks.
<!-- openboard-setup:canonical:end -->

The working agreement for every OpenBoard task in this project. It applies to people and to
agents. A task's own Rules field adds to it; when the two disagree, the task Rules wins for that
task, and the conflict is worth fixing in the Rule Index.

## Start

1. Read, in order: `AGENTS.md`, this file, `docs/process/TASK-FORMAT.md`, `docs/process/RULE-INDEX.md`,
   `docs/process/MODULE-REGISTRY.md`, `docs/process/VERIFICATION.md`, then the current task's Rules
   and Notes.
2. Put the task in the module of the source area it changes. A module is a lasting area of the
   codebase, such as a package, app, or service. Epics, themes, and batches of work are task
   titles, notes, or labels, not modules.
3. `meta` is the only exception module. Use it for discussion, audits, and planning that
   changes no source area. Never park code work there.
4. Before designing or writing code, read the task Rules and do the pre-check they ask for.
   Record the result in the task Rules, not Notes: which rules apply, which source area is in
   scope, and what would make the change wrong.
5. If the source area is unclear, stop and settle it first. Ask the person when the answer is a
   product call, not a fact you can check.

## Rules에 적는 형식

`docs/process/TASK-FORMAT.md`가 정본이다. 태스크의 Rules에는 최소한 이 두 블록을 남긴다. v3 태스크는 Rules 맨 위에 `task-format-version: 3`을 둔다. 마커가 없으면 프로젝트 TASK-FORMAT 버전을 따른다.

```md
task-format-version: 3

## 적용 규칙
- (적용할 규칙 ID)

## 설계 사전 검토 (YYYY-MM-DD)
- 목적:
- 적용 module / source area:
- 공개 API·계약 영향:
- 저장·권한 영향:
- 문서 영향:
- 선택한 설계와 대안:
- 미확정 사항:

## 완료 기준
- (Done 전에 참이어야 하는 것. 권고이며 checker gate는 아니다.)
```

```md
## 사후 평가 (YYYY-MM-DD)
- 결과: pass | exception | fail
- 구현 내용:
- 규칙 준수:
- 검증 근거: 실행한 명령과 결과
- 예외와 후속:
- 갱신 문서:
- 커밋:
```

Notes의 최소 형식은 다음과 같다. v3 Done은 첫 줄, 채워진 `## 인계`, Rules의 검증 근거를 요구한다.

```md
한 줄: 이 태스크가 무엇이고 어떤 결정을 했는지.

## 상세 설계 (YYYY-MM-DD)
- 실제로 선택한 설계와 근거

## 검증
- 실행한 명령과 결과

## 인계
- 다음 세션에 필요한 커밋, 문서, 남은 질문
```

결과가 `fail`이면 Done으로 옮기지 않는다. 예외는 숨기지 말고 후속 태스크로 남긴다.

## Implement and verify

- Keep the change inside the source area named by the module. A second area means a second task
  or an explicit note in this one.
- Run the project's own checks from `docs/process/VERIFICATION.md`. A passing test in the wrong
  place is not verification.
- Do not mark rules complete while the rules are still changing. Editing the rules clears the
  check by design.
- Record commands and their real results in the post-evaluation's 검증 근거 in the task Rules. A
  short summary may go in Notes. Do not write "tests pass" without naming what ran.

## Finish

1. Do the post-evaluation the task Rules ask for. For each rule, say whether it held, and why.
2. Write the post-evaluation in the task Rules: result, what changed, the verification evidence, and the documents updated. Keep Notes to a short result and the handoff links a later session needs.
3. After committing the work, link the SHA to OpenBoard `commit_id` and make it equal the `커밋:` line in the post-evaluation. A discussion or audit task with no commit leaves both out.
4. Move the task to Done.
5. Set `rulesComplete` only after the task is Done and every rule is final and accounted for.
   Use a separate update after the rules settle. Done by itself does not check anything.
6. If a rule was wrong or missing, fix the Rule Index or the task Rules before closing, not after.

## Guard Audit, every 3 completed tasks

Stop and audit after each third completed task.

- Read the last three done tasks: their Rules, Notes, and the diff or documents they point to.
- Did each task actually follow its rules, or only say so?
- Did any rule repeat across tasks? Move it to the Rule Index.
- Did a module stop matching its source area, or a new area appear? Update the Module Registry.
- Record the audit in the current task Notes, with what changed or "no change".

## Context recovery

After a compaction, a restart, or a handoff, read in this order.

1. `AGENTS.md`
2. `docs/process/TASK-GUARD.md`
3. `docs/process/TASK-FORMAT.md`
4. `docs/process/RULE-INDEX.md`
5. `docs/process/MODULE-REGISTRY.md`
6. `docs/process/VERIFICATION.md`
7. The current OpenBoard task's Rules, then its Notes
8. Recent commits and the latest test output for the touched area

Do not guess what an earlier session decided. The task Notes and the documents above are the
record. If they are silent, say so and ask instead of inventing a decision.
