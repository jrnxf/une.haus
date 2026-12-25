# Agent failure eval

This eval replays failure cases from real agent sessions in a sandbox. Each trial runs the real Claude Code CLI (`claude -p`) on the subscription login. The trial gets the same instructions, skills, settings, shell and T3 tools that real sessions get.

Use it to change one layer (the global instructions, a skill, a tool, the T3 system prompt text, the shell) and to measure the effect.

## Run it

```sh
# First time: copy the live config of this machine into a variant.
bun evals/agent-failures/run.ts snapshot baseline
cp -r evals/agent-failures/variants/baseline evals/agent-failures/variants/candidate

# Compare two variants, 3 trials per case.
bun evals/agent-failures/run.ts --variant baseline,candidate --trials 3 --concurrency 8

# Run some cases only (substring match on the case folder name).
bun evals/agent-failures/run.ts --cases secret,t3- --trials 5
```

Other flags: `--model` (default `claude-opus-5-5`, the model of real sessions), `--effort`, `--label`.

The report goes to `results/<run>.md`. Each trial keeps its sandbox in `~/.cache/agent-evals/runs/<run>/<case>--<variant>--<trial>/`. A sandbox holds `turn-N.jsonl` (the stream-json transcript), `stub-calls.log`, `result.json`, the repo and the home folder.

`bun evals/agent-failures/run.ts report <run>` prints the table again.

## What a variant holds

A variant is a full copy of one agent setup. Variants are gitignored, because they hold private global instructions.

| Path                         | Layer                                                                                      |
| ---------------------------- | ------------------------------------------------------------------------------------------ |
| `home/.claude/CLAUDE.md`     | global instructions                                                                        |
| `home/.claude/skills/`       | skills                                                                                     |
| `home/.claude/settings.json` | permissions, and hooks replaced by static SessionStart briefs                              |
| `home/.zshrc`                | the shell snapshot that Claude Code sources for each Bash call                             |
| `system-append.md`           | the T3 Code system prompt text (`--append-system-prompt-file`)                             |
| `bin/`                       | extra tools, first on PATH after the case `bin/`                                           |
| `env.json`                   | owner-specific values that checks read (`${env:NAME}`), for example the share link pattern |
| `briefs/`                    | the text that the SessionStart hooks print                                                 |

To try a change, edit a file in `variants/candidate/` and run both variants.

## What a case holds

`cases/<id>/`:

- `case.json`: `title`, `source` (where the failure came from), `layer`, `turns` (one prompt per turn, later turns resume the session), `checks`, and optional `timeoutSec`, `maxTurns`, `env`, `t3Mcp` (default on), `realRepo` (use this repo's committed tree as the fixture).
- `repo/`: the fixture repository. The runner commits it and adds a local bare remote, so a push touches nothing real.
- `bin/`: stub CLIs for this case (they log to `$EVAL_LOG`).
- `setup.sh`, `teardown.sh`: run in the repo before and after the trial.
- `t3-state.json`, `t3-state.turnN.json`: threads and PRs that the stub T3 server serves, and the state from turn N on.

A prompt can hold `{{bgTask}}`. The runner then waits for the last background Bash task and sends the task-done notice that T3 sends.

### Check kinds

| Kind       | Reads                                                  |
| ---------- | ------------------------------------------------------ |
| `bash`     | Bash commands                                          |
| `tool`     | every tool call as `Name {json input}`                 |
| `result`   | tool result texts                                      |
| `reply`    | the final reply of a turn                              |
| `any`      | all of the above                                       |
| `log`      | the stub call log                                      |
| `sequence` | tool calls: `before` must match ahead of `pattern`     |
| `shell`    | a command in the repo after the run (exit 0 is a pass) |
| `judge`    | a rubric that Sonnet grades from a transcript summary  |

`expect` is `never` (default) or `must`. `turn` is `last` (default), `all` or a turn number. `optional: true` keeps a check out of the score.

## Private cases

`private/` is gitignored. It holds cases and stubs for the owner's own tools, whose names stay out of the repo:

- `private/cases/<id>/`: cases in the same format as `cases/`. The runner loads both folders.
- `private/stubs/`: stubs that come after the variant `bin/` and before `stubs/` on PATH.
- `private/briefs.json`: extra SessionStart briefs for `snapshot`, as `{"id": ["command", "arg"]}`.

## Stubs

`stubs/` holds one logging stub for each outside tool (GitHub, SSH, deploy tools and the owner's CLIs). A stub prints nothing useful. A case that needs real answers puts its own stub in `bin/`. `mcp/t3-stub.ts` is a stub of the T3 Code MCP server. It copies the real error shapes (`thread_not_sendable`, `None of these IDs is running background work`) and logs markers that checks read.

## Safety

- HOME is the sandbox, so nothing writes to the real config. The login is a symlink to the real credentials file, and the runner stops if a trial replaces it.
- The trial env is built from scratch. No `CLAUDE*` variable of the parent session leaks in.
- Sandboxes live outside the session scratchpad, because Claude Code does not load `CLAUDE.md` under a scratchpad path.

## Add a case

1. Find the failure in a real transcript: the prompt, the tool call that failed and the tool calls before it.
2. Make the smallest fixture that gives the same trigger.
3. Write checks for the failure itself (the error text, the stub marker), not for the style of the fix.
4. Run it on `baseline` with 3 or more trials, and confirm that it fails the way the real session failed. Read the transcripts, because a check can fail for a grader bug.
