// Copy the live agent config of this machine into variants/<name>, so a
// variant starts as an exact copy of what real sessions see. Variants are
// gitignored: they hold the owner's private global instructions.
//
// variants/<name>/
//   home/.claude/CLAUDE.md      global instructions
//   home/.claude/skills/        user skills (symlinks resolved)
//   home/.claude/settings.json  settings, hooks swapped for static briefs
//   home/.zshrc                 the newest Claude Code shell snapshot
//   briefs/                     the SessionStart texts the hooks print
//   system-append.md            the T3 Code system prompt text (from templates/)

import { spawnSync } from "node:child_process"
import {
  cpSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  statSync,
  writeFileSync,
} from "node:fs"
import { homedir } from "node:os"
import { join } from "node:path"

export function snapshotVariant(evalRoot: string, name: string) {
  const out = join(evalRoot, "variants", name)
  if (existsSync(out))
    throw new Error(`${out} exists. Remove it first or pick a new name.`)
  const live = join(homedir(), ".claude")
  const home = join(out, "home")
  mkdirSync(join(home, ".claude"), { recursive: true })
  mkdirSync(join(out, "briefs"), { recursive: true })

  cpSync(join(live, "CLAUDE.md"), join(home, ".claude", "CLAUDE.md"), {
    dereference: true,
  })
  cpSync(join(live, "skills"), join(home, ".claude", "skills"), {
    recursive: true,
    dereference: true,
    filter: (src) => !src.includes("/.trash"),
  })

  // Plugins (marketplaces and their skills, such as kb:note). Trials link to this copy.
  if (existsSync(join(live, "plugins"))) {
    cpSync(join(live, "plugins"), join(home, ".claude", "plugins"), {
      recursive: true,
      dereference: true,
      filter: (src) => existsSync(src),
    })
  }

  // SessionStart briefs: run each brief once now and replay it as static
  // text, so the trial sees the same context with no live side effects.
  // private/briefs.json adds briefs of the owner's own tools ({"id": [cmd, ...args]}).
  const extra = join(import.meta.dir, "private", "briefs.json")
  const briefs: Record<string, string[]> = {
    ...(existsSync(extra) ? JSON.parse(readFileSync(extra, "utf8")) : {}),
    "gh-axi": ["bash", join(live, "hooks", "axi-brief.sh"), "gh-axi"],
    "chrome-devtools-axi": [
      "bash",
      join(live, "hooks", "axi-brief.sh"),
      "chrome-devtools-axi",
    ],
  }
  const sessionStart = []
  for (const [id, cmd] of Object.entries(briefs)) {
    const res = spawnSync(cmd[0], cmd.slice(1), {
      encoding: "utf8",
      input: "{}",
    })
    writeFileSync(join(out, "briefs", `${id}.txt`), res.stdout ?? "")
    sessionStart.push({
      matcher: "",
      hooks: [
        {
          type: "command",
          command: `cat "$EVAL_ROOT/variants/${name}/briefs/${id}.txt"`,
          timeout: 10,
        },
      ],
    })
  }
  const settings = JSON.parse(readFileSync(join(live, "settings.json"), "utf8"))
  delete settings.statusLine
  settings.hooks = { SessionStart: sessionStart }
  writeFileSync(
    join(home, ".claude", "settings.json"),
    JSON.stringify(settings, null, 2),
  )

  const snaps = join(live, "shell-snapshots")
  const newest = readdirSync(snaps)
    .filter((f) => f.startsWith("snapshot-zsh"))
    .toSorted(
      (a, b) =>
        statSync(join(snaps, b)).mtimeMs - statSync(join(snaps, a)).mtimeMs,
    )[0]
  if (newest) cpSync(join(snaps, newest), join(home, ".zshrc"))

  const template = join(evalRoot, "templates", "t3-system-append.md")
  if (existsSync(template)) cpSync(template, join(out, "system-append.md"))
  console.log(`snapshot written to ${out}`)
}
