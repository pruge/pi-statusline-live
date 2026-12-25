<!-- openboard-setup:start -->
## OpenBoard process (managed by openboard-setup)

Read in this order when a session starts, resumes, or recovers from compaction:

1. `AGENTS.md`
2. `docs/process/TASK-GUARD.md`
3. `docs/process/TASK-FORMAT.md`
4. `docs/process/RULE-INDEX.md`
5. `docs/process/MODULE-REGISTRY.md`
6. `docs/process/VERIFICATION.md`
7. The current OpenBoard task's Rules, then its Notes

- An OpenBoard module is a lasting source-code area: a package, app, or service. Map it to source paths in `MODULE-REGISTRY.md`. Epics, themes, and work batches go in task titles, notes, or labels.
- `MODULE-REGISTRY.md` may have an optional `Group` column. A group is a display heading in the OpenBoard sidebar, not a module, task owner, or timer target. Group by the area a module ships in (the app, service, CLI, or host it is installed as) and name the group in English after that area (`Android App`, `Mac App`, `Dev Tools`); reuse a fitting group name when one fits. Modules inside a group are named for their internal source area only and do not repeat the area word (`domain`, not `android domain`). Do not group by layer inside a unit (ui, core, libs, tests) — layers are modules inside a group, not groups. When an older flat registry used the deploy unit as the module name, the group takes that name and the modules become their internal source areas: propose the split and the task reassignment, and change them only with the user's approval. Leave Group empty for `meta`, exception/retired rows, and modules with no shipped unit. An empty Group shows under the built-in "Other" heading last; never write "Other", "Misc", "Exception", or any catch-all name in the Group column. Do not infer groups from names or folders, and do not change existing groups or move tasks on your own.
- `meta` is the only exception module: discussion and audit only, never code work.
- Keep a task's Rules apart from its Notes. Check rules off with `rulesComplete` only on a Done task after the rules are final; changing the rules clears the check.
<!-- openboard-setup:end -->
