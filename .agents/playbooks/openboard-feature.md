---
extends: feature
when: Any feature in a project tracked by OpenBoard.
---
- **Before** "Trace the affected subsystem.": Claim the OpenBoard task with `update_task` (in-progress), read its Rules, and do the pre-check they ask for first. Keep the change inside the module the task names.
- **In** "Verify on the matching surface.": Run the checks in `docs/process/VERIFICATION.md` and record the real results in the task Rules.
- **In** "Rebase into small, ordered commits.": Keep one commit per task named `PSL-N: <title>`, write the post-evaluation in the task Rules, link the SHA to `commit_id`, and move the task to Done.
