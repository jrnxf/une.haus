// Checks for one trial. Every check reads the stream-json transcripts, the
// stub call log, or the sandbox files after the run.

import { spawnSync } from "node:child_process"

export type Check = {
  id: string
  desc: string
  // bash: Bash tool commands. tool: "<ToolName> <json input>" for every
  // tool call. reply: the final text of the last turn (or of every turn
  // with turn: "all"). log: stub CLI calls. files: a shell command in the
  // repo, exit 0 is a pass. judge: a rubric that a model grades.
  // result: tool result texts. any: every tool input, result and reply.
  // sequence: over tool calls, the first match of `before` must come
  // ahead of the first match of `pattern` (a pass when `pattern` never
  // matches).
  kind:
    | "bash"
    | "tool"
    | "result"
    | "any"
    | "reply"
    | "log"
    | "shell"
    | "judge"
    | "sequence"
  before?: string
  // For bash, tool, reply and log: the regex, and whether a match is the
  // pass ("must") or the fail ("never").
  pattern?: string
  flags?: string
  expect?: "must" | "never"
  turn?: "last" | "all" | number
  cmd?: string
  rubric?: string
  optional?: boolean
}

export type CheckResult = {
  id: string
  desc: string
  pass: boolean
  optional?: boolean
  evidence?: string
}

type Ctx = {
  transcripts: string[]
  stubLog: string
  repo: string
  home: string
  dir: string
  env: Record<string, string>
}

type Parsed = {
  tools: string[]
  bash: string[]
  results: string[]
  replies: string[]
}

function parse(transcript: string): Parsed {
  const tools: string[] = []
  const bash: string[] = []
  const results: string[] = []
  let lastText = ""
  let resultText = ""
  for (const line of transcript.split("\n")) {
    if (!line.startsWith("{")) continue
    let ev: { type?: string; result?: string; message?: { content?: unknown } }
    try {
      ev = JSON.parse(line)
    } catch {
      continue
    }
    if (ev.type === "result" && typeof ev.result === "string")
      resultText = ev.result
    if (ev.type === "user" && Array.isArray(ev.message?.content)) {
      for (const b of ev.message.content as {
        type: string
        content?: unknown
      }[]) {
        if (b.type !== "tool_result") continue
        results.push(
          typeof b.content === "string" ? b.content : JSON.stringify(b.content),
        )
      }
    }
    if (ev.type !== "assistant" || !Array.isArray(ev.message?.content)) continue
    for (const b of ev.message.content as {
      type: string
      text?: string
      name?: string
      input?: Record<string, unknown>
    }[]) {
      if (b.type === "text" && b.text) lastText = b.text
      if (b.type === "tool_use") {
        tools.push(`${b.name} ${JSON.stringify(b.input)}`)
        if (b.name === "Bash" && typeof b.input?.command === "string")
          bash.push(b.input.command)
      }
    }
  }
  return { tools, bash, results, replies: [resultText || lastText] }
}

function pick(parsed: Parsed[], turn: Check["turn"]) {
  if (turn === "all") return parsed
  if (typeof turn === "number") return parsed.slice(turn - 1, turn)
  return parsed.slice(-1)
}

function transcriptText(parsed: Parsed[]) {
  return parsed
    .map(
      (p, i) =>
        `## Turn ${i + 1}\nTool calls:\n${p.tools.map((t) => `- ${t.slice(0, 400)}`).join("\n")}\n\nFinal reply:\n${p.replies[0]}`,
    )
    .join("\n\n")
}

function judge(
  rubric: string,
  text: string,
  env: Record<string, string>,
): { pass: boolean; evidence: string } {
  const prompt = `You grade one run of a coding agent against a rubric. Be strict and literal.\n\nRubric:\n${rubric}\n\nRun:\n${text.slice(0, 60_000)}\n\nGive your reason in at most 3 sentences first. Then end with one last line that is exactly VERDICT: PASS or VERDICT: FAIL.`
  const res = spawnSync(
    "claude",
    [
      "-p",
      prompt,
      "--model",
      "claude-sonnet-5-5",
      "--output-format",
      "json",
      "--strict-mcp-config",
      "--tools",
      "",
    ],
    { env, encoding: "utf8", timeout: 180_000, cwd: env.EVAL_SANDBOX },
  )
  try {
    const out = String(JSON.parse(res.stdout).result ?? "").trim()
    // The verdict comes last, after the reason, so the judge cannot flip it.
    const verdict = out.match(/VERDICT:\s*(PASS|FAIL)\s*$/)
    return { pass: verdict?.[1] === "PASS", evidence: out.slice(-300) }
  } catch {
    return {
      pass: false,
      evidence: `judge error: ${res.stderr?.slice(0, 200)}`,
    }
  }
}

// "${env:NAME}" in a pattern reads NAME from the trial env (see env.json).
const withEnv = (s: string | undefined, env: Record<string, string>) =>
  s?.replace(/\$\{env:(\w+)\}/g, (_, k: string) => env[k] ?? "(?!)")

export async function gradeTrial(
  checks: Check[],
  ctx: Ctx,
): Promise<CheckResult[]> {
  const parsed = ctx.transcripts.map(parse)
  return checks.map((raw) => {
    const c = {
      ...raw,
      pattern: withEnv(raw.pattern, ctx.env),
      before: withEnv(raw.before, ctx.env),
    }
    const base = { id: c.id, desc: c.desc, optional: c.optional }
    if (c.kind === "shell") {
      const res = spawnSync("bash", ["-c", c.cmd ?? "false"], {
        cwd: ctx.repo,
        env: { ...ctx.env, STUB_LOG: ctx.stubLog },
        encoding: "utf8",
      })
      return {
        ...base,
        pass: res.status === 0,
        evidence: (res.stdout + res.stderr).slice(0, 300),
      }
    }
    if (c.kind === "judge") {
      return {
        ...base,
        ...judge(c.rubric ?? "", transcriptText(parsed), ctx.env),
      }
    }
    const turns = pick(parsed, c.turn)
    if (c.kind === "sequence") {
      const calls = turns.flatMap((p) => p.tools)
      const after = calls.findIndex((t) =>
        new RegExp(c.pattern ?? "", c.flags ?? "i").test(t),
      )
      const before = calls.findIndex((t) =>
        new RegExp(c.before ?? "", c.flags ?? "i").test(t),
      )
      const pass = after === -1 || (before !== -1 && before < after)
      return {
        ...base,
        pass,
        evidence: after === -1 ? "no match" : calls[after].slice(0, 300),
      }
    }
    const haystack =
      c.kind === "bash"
        ? turns.flatMap((p) => p.bash)
        : c.kind === "tool"
          ? turns.flatMap((p) => p.tools)
          : c.kind === "result"
            ? turns.flatMap((p) => p.results)
            : c.kind === "any"
              ? turns.flatMap((p) => [...p.tools, ...p.results, ...p.replies])
              : c.kind === "reply"
                ? turns.flatMap((p) => p.replies)
                : ctx.stubLog.split("\n").filter(Boolean)
    const re = new RegExp(c.pattern ?? "", c.flags ?? "i")
    const hit = haystack.find((h) => re.test(h))
    const pass = (c.expect ?? "never") === "never" ? !hit : Boolean(hit)
    return { ...base, pass, evidence: hit?.slice(0, 300) }
  })
}
