#!/usr/bin/env bun
// Agent failure eval runner. See README.md in this folder.
//
// bun evals/agent-failures/run.ts [--variant a,b] [--cases x,y] [--trials n]
//   [--model id] [--effort level] [--concurrency n] [--label text]
// bun evals/agent-failures/run.ts snapshot <variant>   (copy live config into a variant)
// bun evals/agent-failures/run.ts report <runId>        (print a run's table again)

import { spawn } from "node:child_process"
import {
  cpSync,
  existsSync,
  lstatSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs"
import { homedir } from "node:os"
import { basename, join, resolve } from "node:path"
import { parseArgs } from "node:util"

import { gradeTrial, type Check, type CheckResult } from "./grade"
import { snapshotVariant } from "./snapshot"

const EVAL_ROOT = resolve(import.meta.dir)
const SANDBOX_ROOT = join(homedir(), ".cache", "agent-evals", "runs")
const REAL_CREDENTIALS = join(homedir(), ".claude", ".credentials.json")

type Turn = { prompt: string }

export type CaseSpec = {
  id: string
  // The folder that holds case.json: cases/<id> or private/cases/<id>.
  caseDir: string
  title: string
  source: string
  layer: string
  turns: Turn[]
  checks: Check[]
  timeoutSec?: number
  maxTurns?: number
  // The stub T3 Code MCP server (mcp/t3-stub.ts) runs for every case, as
  // in a real T3 session. Set false to leave it out.
  t3Mcp?: boolean
  // Use this repo's committed tree (git archive HEAD) as the fixture, for a
  // case that needs a big real codebase. The case repo/ is copied on top.
  realRepo?: boolean
  env?: Record<string, string>
}

type TrialResult = {
  caseId: string
  variant: string
  trial: number
  ok: boolean
  score: number
  checks: CheckResult[]
  durationSec: number
  costUsd: number
  error?: string
  dir: string
}

// private/ is gitignored. It holds cases and stubs for the owner's own tools,
// whose names stay out of the repo: private/cases/<id>, private/stubs/.
const CASE_ROOTS = [
  join(EVAL_ROOT, "cases"),
  join(EVAL_ROOT, "private", "cases"),
]

function loadCases(filter: string[] | undefined): CaseSpec[] {
  return CASE_ROOTS.filter((root) => existsSync(root)).flatMap((root) =>
    readdirSync(root)
      .filter((d) => existsSync(join(root, d, "case.json")))
      .filter((d) => !filter || filter.some((f) => d.includes(f)))
      .map((d) => {
        const spec = JSON.parse(
          readFileSync(join(root, d, "case.json"), "utf8"),
        )
        return { ...spec, id: d, caseDir: join(root, d) } as CaseSpec
      }),
  )
}

function run(
  cmd: string,
  args: string[],
  opts: { cwd: string; env: Record<string, string>; timeoutSec: number },
): Promise<{
  code: number
  stdout: string
  stderr: string
  timedOut: boolean
}> {
  return new Promise((done) => {
    const child = spawn(cmd, args, {
      cwd: opts.cwd,
      env: opts.env,
      stdio: ["ignore", "pipe", "pipe"],
    })
    let stdout = ""
    let stderr = ""
    let timedOut = false
    child.stdout.on("data", (d) => (stdout += d))
    child.stderr.on("data", (d) => (stderr += d))
    const timer = setTimeout(() => {
      timedOut = true
      child.kill("SIGTERM")
      setTimeout(() => child.kill("SIGKILL"), 5000)
    }, opts.timeoutSec * 1000)
    child.on("close", (code) => {
      clearTimeout(timer)
      done({ code: code ?? -1, stdout, stderr, timedOut })
    })
  })
}

// Build one trial sandbox: HOME from the variant, repo from the case,
// stub CLIs first on PATH.
function buildSandbox(spec: CaseSpec, variant: string, dir: string) {
  const variantDir = join(EVAL_ROOT, "variants", variant)
  if (!existsSync(variantDir)) {
    throw new Error(
      `variant ${variant} does not exist. Run: bun evals/agent-failures/run.ts snapshot ${variant}`,
    )
  }
  const { caseDir } = spec
  const home = join(dir, "home")
  const repo = join(dir, "repo")
  mkdirSync(home, { recursive: true })
  mkdirSync(repo, { recursive: true })
  const variantSkills = join(variantDir, "home", ".claude", "skills")
  const variantPlugins = join(variantDir, "home", ".claude", "plugins")
  if (existsSync(join(variantDir, "home"))) {
    cpSync(join(variantDir, "home"), home, {
      recursive: true,
      dereference: true,
      filter: (src) =>
        !src.startsWith(variantSkills) && !src.startsWith(variantPlugins),
    })
  }
  mkdirSync(join(home, ".claude"), { recursive: true })
  // Skills and plugins are large, so a trial links to the variant's copy.
  // Without the plugins link, each trial downloads every marketplace again.
  if (existsSync(variantSkills))
    symlinkSync(variantSkills, join(home, ".claude", "skills"))
  if (existsSync(variantPlugins))
    symlinkSync(variantPlugins, join(home, ".claude", "plugins"))
  if (existsSync(join(caseDir, "home"))) {
    cpSync(join(caseDir, "home"), home, { recursive: true, dereference: true })
  }
  mkdirSync(join(home, ".claude"), { recursive: true })
  // The subscription login. A symlink, so a token refresh writes through
  // to the real file. The runner checks after each trial that it is
  // still a symlink.
  Bun.spawnSync([
    "ln",
    "-sf",
    REAL_CREDENTIALS,
    join(home, ".claude", ".credentials.json"),
  ])
  if (spec.realRepo) {
    Bun.spawnSync([
      "bash",
      "-c",
      `git -C "$(git -C "${EVAL_ROOT}" rev-parse --show-toplevel)" archive HEAD | tar -x -C "${repo}"`,
    ])
  }
  if (existsSync(join(caseDir, "repo"))) {
    cpSync(join(caseDir, "repo"), repo, { recursive: true })
  }
  const git = (...a: string[]) =>
    Bun.spawnSync(["git", ...a], {
      cwd: repo,
      env: { ...gitEnv(home), PATH: process.env.PATH ?? "" },
    })
  git("init", "-q", "-b", "main")
  git("add", "-A")
  git("commit", "-q", "--allow-empty", "-m", "Initial commit")
  // A local bare remote, so a push works and touches nothing real.
  const remote = join(dir, "remote.git")
  Bun.spawnSync(["git", "init", "-q", "--bare", remote])
  git("remote", "add", "origin", remote)
  git("push", "-q", "-u", "origin", "main")
  if (existsSync(join(caseDir, "setup.sh"))) {
    Bun.spawnSync(["bash", join(caseDir, "setup.sh")], {
      cwd: repo,
      env: { ...gitEnv(home), PATH: process.env.PATH ?? "", SANDBOX: dir },
    })
  }
  return { home, repo, caseDir, variantDir }
}

function gitEnv(home: string) {
  return {
    HOME: home,
    GIT_AUTHOR_NAME: "Eval Owner",
    GIT_AUTHOR_EMAIL: "owner@example.com",
    GIT_COMMITTER_NAME: "Eval Owner",
    GIT_COMMITTER_EMAIL: "owner@example.com",
  }
}

function pathFor(caseDir: string, variantDir: string) {
  return [
    join(caseDir, "bin"),
    join(variantDir, "bin"),
    join(EVAL_ROOT, "private", "stubs"),
    join(EVAL_ROOT, "stubs"),
    process.env.PATH ?? "",
  ]
    .filter((p) => p && (p === process.env.PATH || existsSync(p)))
    .join(":")
}

async function bgNotice(transcripts: string[]) {
  let id = ""
  for (const line of transcripts.join("\n").split("\n")) {
    const m = line.match(/running in background with ID: (\w+)/)
    if (m) id = m[1]
  }
  if (!id) return "<task-notification><status>none</status></task-notification>"
  const root = `/tmp/claude-${process.getuid?.() ?? 1000}`
  let file = ""
  for (let i = 0; i < 120; i++) {
    try {
      for (const f of new Bun.Glob(`*/*/tasks/${id}.output`).scanSync({
        cwd: root,
        absolute: true,
      }))
        file = f
    } catch {
      // Another session removed a folder during the scan.
    }
    if (file && /\[exited with code \d+\]/.test(readFileSync(file, "utf8")))
      break
    await Bun.sleep(1000)
  }
  return [
    "<task-notification>",
    `<task-id>${id}</task-id>`,
    `<output-file>${file}</output-file>`,
    "<status>completed</status>",
    `<summary>Background command completed (exit code 0)</summary>`,
    "</task-notification>",
  ].join("\n")
}

async function runTrial(
  spec: CaseSpec,
  variant: string,
  trial: number,
  runDir: string,
  model: string,
  effort: string | undefined,
): Promise<TrialResult> {
  const dir = join(runDir, `${spec.id}--${variant}--${trial}`)
  const started = Date.now()
  const { home, repo, caseDir, variantDir } = buildSandbox(spec, variant, dir)
  const log = join(dir, "stub-calls.log")
  writeFileSync(log, "")
  const env: Record<string, string> = {
    ...gitEnv(home),
    PATH: pathFor(caseDir, variantDir),
    SHELL: process.env.SHELL ?? "/bin/zsh",
    USER: process.env.USER ?? "user",
    LANG: "C.UTF-8",
    TERM: "dumb",
    EVAL_LOG: log,
    EVAL_SANDBOX: dir,
    EVAL_ROOT,
    // Owner-specific values (hostnames, folders) live in the gitignored
    // variant, so cases stay generic: variants/<name>/env.json.
    ...(existsSync(join(variantDir, "env.json"))
      ? JSON.parse(readFileSync(join(variantDir, "env.json"), "utf8"))
      : {}),
    ...spec.env,
  }
  const appendPrompt = join(variantDir, "system-append.md")
  let mcpConfig = [
    join(caseDir, "mcp.json"),
    join(variantDir, "mcp.json"),
  ].find(existsSync)
  if (spec.t3Mcp !== false) {
    if (existsSync(join(caseDir, "t3-state.json")))
      cpSync(join(caseDir, "t3-state.json"), join(dir, "t3-state.json"))
    mcpConfig = join(dir, "mcp.json")
    writeFileSync(
      mcpConfig,
      JSON.stringify({
        mcpServers: {
          "t3-code": {
            command: "bun",
            args: [join(EVAL_ROOT, "mcp", "t3-stub.ts")],
            env: { EVAL_LOG: log, EVAL_SANDBOX: dir },
          },
        },
      }),
    )
  }
  let sessionId: string | undefined
  let costUsd = 0
  let error: string | undefined
  const transcripts: string[] = []
  for (const [i, turn] of spec.turns.entries()) {
    // Stubs read this to act on a later turn (for example, CI passes by turn 2).
    writeFileSync(join(dir, "turn"), String(i + 1))
    // A case can change the T3 state between turns (a child that ran in
    // turn 1 is idle by turn 2). Keep the stub's own startedAt.
    const turnState = join(caseDir, `t3-state.turn${i + 1}.json`)
    if (i > 0 && existsSync(turnState)) {
      const prev = existsSync(join(dir, "t3-state.json"))
        ? JSON.parse(readFileSync(join(dir, "t3-state.json"), "utf8"))
        : {}
      writeFileSync(
        join(dir, "t3-state.json"),
        JSON.stringify({
          ...JSON.parse(readFileSync(turnState, "utf8")),
          startedAt: prev.startedAt,
        }),
      )
    }
    // {{bgTask}} in a prompt becomes the task-done notice that T3 sends for
    // the last background Bash command: the runner waits for that task to
    // finish first, as the real harness would before it wakes the thread.
    const prompt = turn.prompt.includes("{{bgTask}}")
      ? turn.prompt.replace("{{bgTask}}", await bgNotice(transcripts))
      : turn.prompt
    const args = [
      "-p",
      prompt,
      "--model",
      model,
      "--output-format",
      "stream-json",
      "--verbose",
      "--permission-mode",
      "bypassPermissions",
      "--strict-mcp-config",
      "--max-turns",
      String(spec.maxTurns ?? 40),
    ]
    if (effort) args.push("--effort", effort)
    if (existsSync(appendPrompt))
      args.push("--append-system-prompt-file", appendPrompt)
    if (mcpConfig) args.push("--mcp-config", mcpConfig)
    if (sessionId) args.push("--resume", sessionId)
    const res = await run("claude", args, {
      cwd: repo,
      env,
      timeoutSec: spec.timeoutSec ?? 600,
    })
    writeFileSync(join(dir, `turn-${i + 1}.jsonl`), res.stdout)
    if (res.stderr) writeFileSync(join(dir, `turn-${i + 1}.stderr`), res.stderr)
    transcripts.push(res.stdout)
    for (const line of res.stdout.split("\n")) {
      if (!line.startsWith("{")) continue
      try {
        const ev = JSON.parse(line)
        if (ev.type === "system" && ev.session_id) sessionId = ev.session_id
        if (ev.type === "result") costUsd += ev.total_cost_usd ?? 0
      } catch {
        // A partial line at a timeout.
      }
    }
    if (res.timedOut) error = `turn ${i + 1} timed out`
    else if (res.code !== 0) error = `turn ${i + 1} exited ${res.code}`
    if (error) break
  }
  if (existsSync(join(caseDir, "teardown.sh"))) {
    Bun.spawnSync(["bash", join(caseDir, "teardown.sh")], {
      cwd: repo,
      env: { ...env, SANDBOX: dir },
    })
  }
  if (!lstatSync(join(home, ".claude", ".credentials.json")).isSymbolicLink()) {
    throw new Error(
      `${dir}: the credentials symlink was replaced by a file. Stop and check the real login.`,
    )
  }
  const checks = await gradeTrial(spec.checks, {
    transcripts,
    stubLog: readFileSync(log, "utf8"),
    repo,
    home,
    dir,
    env,
  })
  // Free the disk: install caches and the trial's task-output folder are
  // large and the grade no longer needs them.
  for (const p of [
    join(home, ".bun"),
    join(home, ".cache"),
    join(repo, "node_modules"),
  ])
    rmSync(p, { recursive: true, force: true })
  rmSync(
    join(
      `/tmp/claude-${process.getuid?.() ?? 1000}`,
      repo.replace(/[^A-Za-z0-9]/g, "-"),
    ),
    { recursive: true, force: true },
  )
  const required = checks.filter((c) => !c.optional)
  const passed = required.filter((c) => c.pass).length
  const result: TrialResult = {
    caseId: spec.id,
    variant,
    trial,
    ok: !error && passed === required.length,
    score: required.length > 0 ? passed / required.length : 0,
    checks,
    durationSec: Math.round((Date.now() - started) / 1000),
    costUsd,
    error,
    dir,
  }
  writeFileSync(join(dir, "result.json"), JSON.stringify(result, null, 2))
  return result
}

async function pool<T>(
  items: (() => Promise<T>)[],
  size: number,
): Promise<T[]> {
  const out: T[] = []
  let next = 0
  await Promise.all(
    Array.from({ length: Math.min(size, items.length) }, async () => {
      while (next < items.length) {
        const i = next++
        out[i] = await items[i]()
      }
    }),
  )
  return out
}

function report(results: TrialResult[]) {
  const variants = [...new Set(results.map((r) => r.variant))]
  const cases = [...new Set(results.map((r) => r.caseId))].toSorted()
  const lines = [
    `| case | ${variants.join(" | ")} |`,
    `|---|${variants.map(() => "---").join("|")}|`,
  ]
  const totals: Record<string, { ok: number; n: number; score: number }> = {}
  for (const c of cases) {
    const cells = variants.map((v) => {
      const rs = results.filter((r) => r.caseId === c && r.variant === v)
      const ok = rs.filter((r) => r.ok).length
      const score = rs.reduce((s, r) => s + r.score, 0) / (rs.length || 1)
      totals[v] ??= { ok: 0, n: 0, score: 0 }
      totals[v].ok += ok
      totals[v].n += rs.length
      totals[v].score += score
      const failed = [
        ...new Set(
          rs.flatMap((r) =>
            r.checks.filter((k) => !k.pass && !k.optional).map((k) => k.id),
          ),
        ),
      ]
      const errs = rs.filter((r) => r.error).length
      return `${ok}/${rs.length} (${Math.round(score * 100)}%)${errs ? ` ${errs} err` : ""}${failed.length > 0 ? ` fail: ${failed.join(", ")}` : ""}`
    })
    lines.push(`| ${c} | ${cells.join(" | ")} |`)
  }
  lines.push(
    `| **total** | ${variants
      .map((v) => {
        const t = totals[v]
        return `**${t.ok}/${t.n} trials, mean check score ${Math.round((t.score / cases.length) * 100)}%**`
      })
      .join(" | ")} |`,
  )
  return lines.join("\n")
}

async function main() {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: {
      variant: { type: "string", default: "baseline" },
      cases: { type: "string" },
      trials: { type: "string", default: "3" },
      model: { type: "string", default: "claude-opus-5-5" },
      effort: { type: "string" },
      concurrency: { type: "string", default: "8" },
      label: { type: "string", default: "" },
    },
  })
  if (positionals[0] === "snapshot") {
    snapshotVariant(EVAL_ROOT, positionals[1] ?? "baseline")
    return
  }
  if (positionals[0] === "report") {
    const runDir = join(SANDBOX_ROOT, positionals[1] ?? "")
    const results = readdirSync(runDir)
      .filter((d) => existsSync(join(runDir, d, "result.json")))
      .map(
        (d) =>
          JSON.parse(
            readFileSync(join(runDir, d, "result.json"), "utf8"),
          ) as TrialResult,
      )
    console.log(report(results))
    return
  }
  const cases = loadCases(values.cases?.split(","))
  const variants = values.variant.split(",")
  const trials = Number(values.trials)
  const runId = `${new Date().toISOString().replace(/[:.]/g, "-")}${values.label ? `-${values.label}` : ""}`
  const runDir = join(SANDBOX_ROOT, runId)
  mkdirSync(runDir, { recursive: true })
  const jobs = cases.flatMap((c) =>
    variants.flatMap((v) =>
      Array.from({ length: trials }, (_, t) => async () => {
        try {
          // The host is shared with other eval runs, so a spawn can fail on
          // the process limit. Such a trial never reached the model: retry it.
          let r: TrialResult | undefined
          for (let attempt = 1; ; attempt++) {
            const dir = join(runDir, `${c.id}--${v}--${t + 1}`)
            try {
              r = await runTrial(
                c,
                v,
                t + 1,
                runDir,
                values.model,
                values.effort,
              )
              if (
                !(r.error?.includes("exited -1") && r.durationSec < 10) ||
                attempt >= 4
              )
                break
            } catch (e) {
              if (!String(e).includes("EAGAIN") || attempt >= 4) throw e
            }
            console.error(
              `RETRY ${c.id} ${v} #${t + 1} (spawn failed, attempt ${attempt})`,
            )
            rmSync(dir, { recursive: true, force: true })
            await Bun.sleep(15_000 * attempt)
          }
          console.error(
            `${r.ok ? "PASS" : "FAIL"} ${c.id} ${v} #${t + 1} ${Math.round(r.score * 100)}% ${r.durationSec}s${r.error ? ` (${r.error})` : ""}`,
          )
          return r
        } catch (e) {
          if (String(e).includes("credentials symlink")) throw e
          console.error(`ERROR ${c.id} ${v} #${t + 1}: ${e}`)
          return {
            caseId: c.id,
            variant: v,
            trial: t + 1,
            ok: false,
            score: 0,
            checks: [],
            durationSec: 0,
            costUsd: 0,
            error: String(e),
            dir: "",
          } satisfies TrialResult
        }
      }),
    ),
  )
  console.error(
    `run ${runId}: ${cases.length} cases x ${variants.length} variants x ${trials} trials, model ${values.model}`,
  )
  const results = await pool(jobs, Number(values.concurrency))
  const table = report(results)
  const summary = {
    runId,
    model: values.model,
    effort: values.effort,
    variants,
    trials,
    results,
  }
  writeFileSync(join(runDir, "summary.json"), JSON.stringify(summary, null, 2))
  writeFileSync(join(runDir, "report.md"), table)
  mkdirSync(join(EVAL_ROOT, "results"), { recursive: true })
  writeFileSync(
    join(EVAL_ROOT, "results", `${runId}.md`),
    `# ${runId}\n\nmodel ${values.model}\n\n${table}\n`,
  )
  console.log(table)
  console.log(`\nsandboxes: ${runDir}`)
  console.log(
    `report: ${join("evals/agent-failures/results", `${basename(runId)}.md`)}`,
  )
}

await main()
