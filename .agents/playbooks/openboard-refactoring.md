---
extends: refactoring
when: Any refactoring in a project tracked by OpenBoard.
---
- **Before** "Pin the behavior contract first.": Claim the OpenBoard task with `update_task` (in-progress) and read its Rules and pre-check first. Keep the change inside the module the task names.
- **In** "Prove behavior is unchanged on the real artifact": Run the checks in `docs/process/VERIFICATION.md` and record the real results in the task Rules.
- **In** "Rebase into small ordered commits.": Keep one commit per task named `PSL-N: <title>`, write the post-evaluation, link the SHA to `commit_id`, and move the task to Done.
