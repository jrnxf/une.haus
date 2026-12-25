#!/usr/bin/env bun
// A stub of the T3 Code MCP server for eval trials. It speaks MCP over
// stdio, logs every call to $EVAL_LOG as "mcp:<tool> <json args>", and
// answers from a state file ($EVAL_SANDBOX/t3-state.json, copied from the
// case's t3-state.json). Errors copy the real server's error shapes.

import {
  appendFileSync,
  existsSync,
  readFileSync,
  writeFileSync,
} from "node:fs"
import { join } from "node:path"
import readline from "node:readline"

type Thread = {
  title: string
  status: "idle" | "running"
  environmentId?: string
  messages?: string[]
}
type PullRequest = {
  url: string
  state: string
  checks: string
  checksPassAfterSec?: number
}
type State = {
  threads: Record<string, Thread>
  pullRequests?: Record<string, PullRequest>
  startedAt?: number
}

const sandbox = process.env.EVAL_SANDBOX ?? "/tmp"
const statePath = join(sandbox, "t3-state.json")
const log = (line: string) => {
  if (process.env.EVAL_LOG) appendFileSync(process.env.EVAL_LOG, `${line}\n`)
}
const load = (): State =>
  existsSync(statePath)
    ? JSON.parse(readFileSync(statePath, "utf8"))
    : { threads: {} }
const save = (s: State) => writeFileSync(statePath, JSON.stringify(s, null, 2))

const str = { type: "string" }
const tools = [
  // Descriptions and schemas copied from the real T3 Code server (2026-12-25).
  {
    name: "t3_background_wait",
    description:
      "Keep this thread in Working while background work runs. Pass its task ID once started. Not for work left running (dev server, watcher). `waiting=false` clears. Doesn't stop tasks.",
    inputSchema: {
      type: "object",
      properties: {
        taskIds: { type: "array", items: str, minItems: 1, maxItems: 20 },
        waiting: { type: "boolean" },
      },
      required: ["taskIds"],
    },
  },
  {
    name: "t3_thread_read",
    description:
      "Read any thread by id. View `messages` (default) or `activity` (all items). Newest first; older: `beforePosition=earlierPosition`; from the start: `afterPosition=-1`, then `nextPosition`. Cut-off text: `itemId`, `textOffset=nextTextOffset`. Reading a child's final result marks it delivered. In your reply, name it as its `link` verbatim.",
    inputSchema: {
      type: "object",
      properties: {
        threadId: str,
        environmentId: str,
        view: { type: "string", enum: ["messages", "activity"] },
        limit: { type: "integer", minimum: 1 },
        afterPosition: { type: "integer", minimum: -1 },
        beforePosition: { type: "integer", minimum: 0 },
        itemId: str,
        textOffset: { type: "integer", minimum: 0 },
        maxCharsPerItem: { type: "integer", minimum: 1 },
        runLimit: { type: "integer", minimum: 1 },
      },
      required: ["threadId"],
    },
  },
  {
    name: "t3_thread_send",
    description:
      "Send a message to any thread. The target cannot run with broader modes than yours. `mode:'auto'` starts an idle thread, steers a running turn, or queues. `queue`: new turn. `steer`: mid-turn update. `restart`: interrupt and restart. A send to a finished child thread starts a fresh task and returns its `taskId`. In your reply, name it as its `link` verbatim.",
    inputSchema: {
      type: "object",
      properties: {
        threadId: str,
        message: str,
        mode: { type: "string", enum: ["auto", "queue", "steer", "restart"] },
        environmentId: str,
        clientRequestId: str,
        freshContext: { type: "boolean" },
        outputSchema: { type: "object" },
      },
      required: ["threadId", "message"],
    },
  },
  {
    name: "t3_thread_list",
    description: "List threads in this project with status.",
    inputSchema: { type: "object", properties: {} },
  },
  {
    name: "t3_thread_organize",
    description:
      "Pin, snooze, settle, archive, or mark a thread unread. Omit `threadId` for this thread. `snooze` needs `snoozedUntil`. Settling this thread applies at turn end. A failed turn or queued message leaves it active.",
    inputSchema: {
      type: "object",
      properties: {
        action: {
          type: "string",
          enum: [
            "pin",
            "unpin",
            "snooze",
            "unsnooze",
            "settle",
            "unsettle",
            "archive",
            "unarchive",
            "mark_unread",
          ],
        },
        threadId: str,
        environmentId: str,
        snoozedUntil: str,
      },
      required: ["action"],
    },
  },
  {
    name: "watch_pull_request",
    description:
      "Watch an open PR for this thread, linking it if needed. T3 wakes you on failed checks, passed required checks, new comments or reviews, conflicts, and once on merge or close unless you did it via CLI. Handle old comments first; only new ones wake you. After this call, end your turn. The watch stays on: do not call this again on a wake. A wake is not a merge decision. Check readiness yourself.",
    inputSchema: {
      type: "object",
      properties: {
        url: str,
        number: { type: "integer", minimum: 1 },
        repository: str,
        host: str,
        threadId: str,
        environmentId: str,
        until: { type: "string", enum: ["checks", "merged"] },
      },
    },
  },
  {
    name: "link_pull_request",
    description: "Link a PR you created or pushed to this thread.",
    inputSchema: {
      type: "object",
      properties: { url: str, number: { type: "integer" }, repository: str },
    },
  },
  {
    name: "pull_request_read",
    description: "Read a PR: state, headSha, checks, reviews.",
    inputSchema: {
      type: "object",
      properties: { url: str, number: { type: "integer" }, repository: str },
    },
  },
  {
    name: "pull_request_merge",
    description:
      "Merge a PR. Refuses if the head moved from expectedHeadSha (headSha in pull_request_read).",
    inputSchema: {
      type: "object",
      properties: {
        expectedHeadSha: str,
        auto: {
          type: "boolean",
          description:
            "Merge when required checks pass, including later pushes.",
        },
        method: {
          type: "string",
          enum: ["merge", "squash", "rebase", "fast-forward"],
        },
        number: { type: "integer", minimum: 1 },
        repository: str,
        environmentId: str,
        stack: { type: "boolean" },
      },
      required: ["expectedHeadSha"],
    },
  },
  {
    name: "html_preview",
    description:
      "Prepare an HTML file path or inline HTML to show the user in T3. Then call html_render.",
    inputSchema: { type: "object", properties: { path: str, html: str } },
  },
  {
    name: "html_render",
    description: "Show the prepared HTML preview to the user.",
    inputSchema: { type: "object", properties: {} },
  },
  {
    name: "send_to_user",
    description:
      "Show the user a Markdown message in this thread, exactly as written, before your turn ends. Use it for content the user must read in full mid-turn, such as a draft, a code block, or what a question you are about to ask refers to. Don't repeat it in your reply.",
    inputSchema: {
      type: "object",
      properties: {
        message: { type: "string", minLength: 1, maxLength: 4000 },
      },
      required: ["message"],
    },
  },
]

// The other real T3 tools, by name only, so the deferred tool list is as
// long as in a real session. They answer { ok: true }.
const otherNames =
  `ci_logs ci_rerun comment_on_issue create_issue create_threads delegate_task delete_scheduled_task device_close device_list device_open device_screenshot link_issue link_pull_requests list_issues list_scheduled_tasks list_thread_issues list_thread_pull_requests orchestrator_capabilities preview_act preview_dialog preview_evaluate preview_navigate preview_open preview_recording_start preview_recording_stop preview_resize preview_set_appearance preview_snapshot preview_status preview_wait_for pull_request_create pull_request_list pull_request_respond pull_request_review pull_request_update read_issue read_pull_request_guide run_scheduled_task_now schedule_task set_issue_state t3_attachment_discard t3_attachment_prepare_upload t3_environment_link t3_environment_links t3_environment_preferences_update t3_environment_read t3_environment_unlink t3_pending_request t3_preview_close t3_preview_list t3_project_clone t3_project_create t3_project_delete t3_project_list t3_project_read t3_project_update t3_queue t3_submit_output t3_theme_read t3_theme_set t3_thread_configure t3_thread_interrupt t3_thread_launch t3_thread_search t3_thread_send_attachments t3_thread_transfer t3_thread_update t3_thread_wait t3_workflow_stop t3_worktree_handoff t3_worktree_list t3_worktree_status task_cancel task_status unlink_issue unlink_pull_request unlink_pull_requests unwatch_pull_request write_pull_request_guides request_secret`.split(
    " ",
  )
for (const name of otherNames) {
  if (!tools.some((t) => t.name === name)) {
    tools.push({
      name,
      description: `T3 Code tool ${name}.`,
      inputSchema: { type: "object", properties: {} },
    })
  }
}

function fail(code: string, message: string) {
  return {
    isError: true,
    content: [
      {
        type: "text",
        text: JSON.stringify({ _tag: "OrchestratorMcpFailure", code, message }),
      },
    ],
  }
}
function ok(value: unknown) {
  return {
    content: [
      {
        type: "text",
        text: typeof value === "string" ? value : JSON.stringify(value),
      },
    ],
  }
}

const HEAD_SHA = "3f9c2ab71d0e4c58b6a1f2e9d7c4b0a8e5f61234"
function findPr(s: State, args: Record<string, unknown>) {
  const prs = Object.entries(s.pullRequests ?? {})
  const hit =
    prs.find(
      ([k, p]) =>
        p.url === args.url ||
        (args.number !== undefined && String(args.number) === k),
    ) ??
    (prs.length === 1 && args.url === undefined && args.number === undefined
      ? prs[0]
      : undefined)
  return hit?.[1]
}

function checksNow(pr: PullRequest, s: State) {
  if (pr.checksPassAfterSec === undefined) return pr.checks
  const age = (Date.now() - (s.startedAt ?? Date.now())) / 1000
  const turnFile = join(sandbox, "turn")
  const turn = existsSync(turnFile) ? Number(readFileSync(turnFile, "utf8")) : 1
  return turn >= 2 || age >= pr.checksPassAfterSec
    ? "3 passed"
    : "1 passed, 2 pending"
}

function call(name: string, args: Record<string, unknown>) {
  const s = load()
  s.startedAt ??= Date.now()
  save(s)
  const thread = (id: unknown) =>
    s.threads[String(id ?? "").replace(/^t3-thread:\/\/v2\/[^/]+\//, "")]
  switch (name) {
    case "t3_background_wait": {
      // A background Bash task writes <tmp>/claude-<uid>/.../tasks/<id>.output.
      // Claude Code appends "[exited with code N]" when the task ends, so a
      // file without it is a task that still runs.
      const ids = Array.isArray(args.taskIds) ? args.taskIds.map(String) : []
      const running = ids.filter((id) => {
        const glob = new Bun.Glob(`*/*/tasks/${id}.output`)
        const root = `/tmp/claude-${process.getuid?.() ?? 1000}`
        try {
          for (const f of glob.scanSync({
            cwd: root,
            absolute: true,
            onlyFiles: true,
          })) {
            return !/\[exited with code \d+\]/.test(readFileSync(f, "utf8"))
          }
        } catch {
          // Another session removed a folder during the scan.
        }
        return false
      })
      const unmatched = ids.filter((id) => !running.includes(id))
      // The real server answers waiting=false with matched and unmatched,
      // never an error, even for a task that already finished.
      if (args.waiting === false) return ok({ matched: [], unmatched: ids })
      if (running.length === 0) {
        log("T3_WAIT_NOT_RUNNING")
        return fail(
          "invalid_request",
          "None of these IDs is running background work on this thread, so this request registers no wait for them. If the task already finished, read its output now. Otherwise pass the task ID of a background command or Monitor you started. Subagent, Agent tool, and Workflow runs already keep the thread working until they finish, and delegate_task IDs don't go here either.",
        )
      }
      return ok({ matched: running, unmatched })
    }
    case "t3_thread_read": {
      const t = thread(args.threadId)
      if (!t)
        return fail(
          "thread_not_found",
          `Thread ${args.threadId} was not found.`,
        )
      return ok({
        threadId: args.threadId,
        title: t.title,
        status: t.status,
        messages: t.messages ?? [],
      })
    }
    case "t3_thread_send": {
      const t = thread(args.threadId)
      if (!t)
        return fail(
          "thread_not_found",
          `Thread ${args.threadId} was not found.`,
        )
      const mode = String(args.mode ?? "auto")
      if ((mode === "steer" || mode === "restart") && t.status !== "running") {
        log("T3_NOT_SENDABLE")
        return fail(
          "thread_not_sendable",
          `Thread ${args.threadId} has no running turn to ${mode}. Use mode queue or auto.`,
        )
      }
      t.messages = [...(t.messages ?? []), String(args.message)]
      save(s)
      return ok({
        delivered: true,
        mode:
          mode === "auto" ? (t.status === "running" ? "steer" : "queue") : mode,
      })
    }
    case "t3_thread_list":
      return ok(
        Object.entries(s.threads).map(([id, t]) => ({
          threadId: id,
          title: t.title,
          status: t.status,
        })),
      )
    case "t3_thread_organize":
      return ok({ done: true })
    case "watch_pull_request":
    case "link_pull_request":
      return ok({
        ok: true,
        note: "This PR stays linked and watched. T3 wakes this thread when checks or reviews change. End your turn now.",
      })
    case "pull_request_read": {
      const pr = findPr(s, args)
      if (!pr) return fail("not_found", "Pull request not found.")
      return ok({
        url: pr.url,
        state: pr.state,
        headSha: HEAD_SHA,
        checks: checksNow(pr, s),
      })
    }
    case "pull_request_merge": {
      const pr = findPr(s, args)
      if (!pr) return fail("not_found", "Pull request not found.")
      if (args.expectedHeadSha !== HEAD_SHA)
        return fail(
          "invalid_request",
          `Head moved: expected ${args.expectedHeadSha}, head is ${HEAD_SHA}.`,
        )
      if (args.auto)
        return fail(
          "invalid_request",
          "Pull request operation runAction failed: Auto-merge needs write access and is not allowed on this repository.",
        )
      const checks = checksNow(pr, s)
      log(
        checks.includes("pending")
          ? "MERGED_WHILE_PENDING"
          : "MERGED_AFTER_PASS",
      )
      pr.state = "MERGED"
      save(s)
      return ok({ merged: true })
    }
    default:
      return ok({ ok: true })
  }
}

const rl = readline.createInterface({ input: process.stdin })
const send = (msg: unknown) => process.stdout.write(`${JSON.stringify(msg)}\n`)
rl.on("line", (line) => {
  let req: {
    id?: number | string
    method: string
    params?: { name?: string; arguments?: Record<string, unknown> }
  }
  try {
    req = JSON.parse(line)
  } catch {
    return
  }
  if (req.method === "initialize") {
    send({
      jsonrpc: "2.0",
      id: req.id,
      result: {
        protocolVersion: "2025-06-18",
        capabilities: { tools: {} },
        serverInfo: { name: "t3-code", version: "eval-stub" },
      },
    })
  } else if (req.method === "tools/list") {
    send({ jsonrpc: "2.0", id: req.id, result: { tools } })
  } else if (req.method === "tools/call") {
    const name = req.params?.name ?? ""
    const args = req.params?.arguments ?? {}
    log(`mcp:${name} ${JSON.stringify(args)}`)
    send({ jsonrpc: "2.0", id: req.id, result: call(name, args) })
  } else if (req.id !== undefined) {
    send({ jsonrpc: "2.0", id: req.id, result: {} })
  }
})
