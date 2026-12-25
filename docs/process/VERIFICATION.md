# Verification
상태: **현행(정본)**


Purpose and status: this is the project's single place for verification commands and CI boundaries. Fill it in as soon as the project has a runnable check, and keep it current when a command or a CI job changes.

Do not guess a command. Add a row only for a command that exists and was run.

## Project verification commands

| Command | Scope | Notes |
| --- | --- | --- |
| `npm test` | every `src/*.test.mjs` (cache segment, quota windows, cline token, quota refresh, cap chip, native window, context gauge, progress strip, pane badge, codebuddy credits) | exit 0 on all green; `node` runs the `.ts` sources directly (no build) |
| `npm run check` | `esbuild extensions/*.ts` type-free bundle check | exit 0; catches missing/unused imports and syntax only, `--log-level=warning` |

## CI scope

- Runs on every change: `npm test` and `npm run check` (run locally; the repo has no CI job)
- Runs before merge: both of the above
- Deliberately not in CI: live terminal rendering, real quota endpoints, and `pi-message` badge mirroring — see `skills/verify-statusline` for the manual pass

## Manual and external verification

- What a person must check:
- What needs a device, browser, network, or credential:

## Update rules

- Change this file in the same task as the command or CI change.
- Record the real command and its exit code, not a hope.
- An exit code 2 or a skipped cell is not a pass.
- Link the authority document for a contract this verification protects.
