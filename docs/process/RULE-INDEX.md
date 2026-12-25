# Rule Index
상태: **현행(정본)**


The project's standing rules, kept short enough to read before a task. A task's Rules field adds
to these for one task. Add a rule when it would change what a future task does, not for a one-off
preference.

Rule ids are stable. Retire a rule by changing its status, not by reusing its id.

Status values:

- `확정`: applies now. A design that depends on it must stop when it is violated.
- `논의 예정`: not decided. A design that depends on it needs a discussion task first.
- `폐기`: no longer applies.

## Process rules

| ID | 상태 | 규칙 | 정본 | 검증 방법 |
| --- | --- | --- | --- | --- |
| PROC-1 | 확정 | Read `TASK-GUARD.md` and this index before starting a task. | [TASK-GUARD.md](TASK-GUARD.md) | The task Rules name the applied ids. |
| PROC-2 | 확정 | Write the pre-check into the task Rules before implementation. | [TASK-GUARD.md](TASK-GUARD.md) | `get_task` shows the pre-check. |
| PROC-3 | 확정 | Verify with the commands in `VERIFICATION.md` and record the real results in the post-evaluation's 검증 근거 in Rules. A short summary may also go in Notes. | [VERIFICATION.md](VERIFICATION.md) | VERIFICATION.md names the commands; the Rules post-evaluation records their output and exit codes. |
| PROC-4 | 확정 | Do the post-evaluation before Done, and check rules off only after the rules are final. | [TASK-GUARD.md](TASK-GUARD.md) | A Done task has an evaluation and `rulesComplete`. |
| PROC-5 | 확정 | Audit the last three completed tasks every third completion. | [TASK-GUARD.md](TASK-GUARD.md) | An audit task exists with its findings. |
| PROC-6 | 확정 | After committing a task's work, link the SHA to OpenBoard `commit_id` and match the post-evaluation's `커밋` line. | [TASK-FORMAT.md](TASK-FORMAT.md) | `get_task` shows the commit; the Rules line matches. |

## OpenBoard module and source-area rules

| ID | 상태 | 규칙 | 정본 | 검증 방법 |
| --- | --- | --- | --- | --- |
| MOD-1 | 확정 | One module is one lasting source area: a package, app, or service. | [MODULE-REGISTRY.md](MODULE-REGISTRY.md) | Each module row has real source paths. |
| MOD-2 | 확정 | Every module has its source paths and responsibility in the registry. | [MODULE-REGISTRY.md](MODULE-REGISTRY.md) | `openboard modules` matches the registry. |
| MOD-3 | 확정 | Epics, themes, and work batches are task titles, notes, or labels, never modules. | [MODULE-REGISTRY.md](MODULE-REGISTRY.md) | No module is named after a batch. |
| MOD-4 | 확정 | `meta` is for discussion and audit only, never code changes. | [MODULE-REGISTRY.md](MODULE-REGISTRY.md) | `meta` holds no code tasks. |
| MOD-5 | 확정 | Setup never renames, reassigns, or deletes existing modules or tasks. | [MODULE-REGISTRY.md](MODULE-REGISTRY.md) | A setup rerun reports only. |

## Project-specific architecture rules

Add rules for this project's own structure below. Keep the id prefix distinct from `PROC-` and
`MOD-`, for example the project's short name. Each rule should point at an authority document and
a check that can fail.

| ID | 상태 | 적용 module | 규칙 | 근거 | 정본 | 검증 방법 |
| --- | --- | --- | --- | --- | --- | --- |
|  |  |  |  |  |  |  |
