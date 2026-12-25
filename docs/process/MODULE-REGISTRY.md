# Module Registry
상태: **현행(정본)**


This file is the boundary map between OpenBoard modules and the source tree.

An OpenBoard **module** is one lasting source-code area: a package, an app, a service, or a shared
library. It should map 1:1 to a real boundary in the repository. An **epic**, **theme**, or **work
batch** is not a module. Put those in the task title, the task Notes, or a label.

`meta` is the single exception. It is for discussion, audits, and planning that change no
source area.

Setup only creates missing entries and reports what does not line up. It never renames,
reassigns, or deletes a module or a task. Moving a module is a person's decision, recorded here
first.

## Status values

- `active`: the source area exists and is maintained.
- `planned`: agreed, not built yet.
- `retired`: no longer a source area. Its tasks stay where they are.
- `exception`: `meta` only.

## Modules

| Module | Source paths | Responsibility | Status | Group |
| --- | --- | --- | --- | --- |
| `meta` | none | Discussion, audit, and planning only | exception |  |
| `footer` | `extensions/` | Statusline extension entry: footer rendering, timers, quota refresh, commands | active | Pi Statusline Live |
| `parsers` | `src/` | Pure parsing and display helpers for quotas, credits, context gauge, cache segment, pane badge | active | Pi Statusline Live |

Add one row per source area. Source paths are relative to the repository root and may be globs.
`Group` is an optional display heading: it groups module rows in the OpenBoard module list and is
not a module, task owner, or timer target. Group by the area a module ships in — the app, service,
CLI, or host it is installed as — and name the group in English after that area (`Android App`,
`Mac App`, `Dev Tools`). Do not group by layer inside a unit (ui, core, libs, tests): layers are
modules inside a group, not groups. A module inside a group is named for its internal source area
only and does not repeat the area word (`domain`, not `android domain`). When an older flat
registry used the deploy unit as the module name, the group takes that name and the modules become
their internal source areas — propose the split and the task reassignment, and change them only
with the user's approval. When the repo has no deploy target, group by the published package or
the consumer that installs it. Leave Group empty for `meta`, exception/retired rows, and modules with no
shipped unit. An empty Group shows under the built-in "Other" heading last; never write
"Other", "Misc", "Exception", or any catch-all name in the Group column. Use the same group
name for modules in one area.
