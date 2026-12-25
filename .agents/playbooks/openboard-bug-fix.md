---
extends: bug-fix
when: Any bug fix in a project tracked by OpenBoard.
---
- **Before** "Reproduce it yourself on the matching surface": Claim the OpenBoard task with `update_task` (in-progress) and read its Rules and pre-check first. Keep the change inside the module the task names.
- **In** "Verify on the same surface.": Run the checks in `docs/process/VERIFICATION.md` and record the real results in the task Rules.
- **In** "Stage the commits so the failing repro lands before the fix in git history.": Keep the failing repro first, then one task commit named `PSL-N: <title>`. Write the post-evaluation, link the SHA to `commit_id`, and move the task to Done.
