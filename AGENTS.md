<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

## Post a brief to the Task Manager after every push

Greg tracks work in a Claude artifact called **Task Manager** (artifact slug `c36d1b62-ab12-4354-a93f-9d20c5b76f94`). After every successful `git push`, write one document to its database with the `db_write` tool of the claude-artifacts connector:

- path: `updates/u<unix-ms>` (for example `updates/u1796659000000`), op `set`
- data:
  - `repo`: `"IT-App"`
  - `branch`: the branch you pushed
  - `title`: one line, under 80 characters, saying what changed
  - `summary`: 1–3 plain sentences for a non-developer: what changed and why
  - `status`: where the work is at, in a few words, e.g. `"In progress"`, `"Ready for review"`, `"Done"`, `"Blocked: waiting on X"`
  - `next`: the next step, or `""`
  - `commits`: `[{ "sha": "<full sha>", "msg": "<subject line>" }]` for the commits in this push
  - `at`: the current time as unix milliseconds

Tasks live in `tasks/<id>` with fields `title`, `status` (`"todo"`, `"doing"` or `"done"`), `date` (`YYYY-MM-DD` or `""`), `time` (`HH:MM` or `""`), `project`, `priority` (`"high"`, `"normal"` or `"low"`), `notes`, `remindAt` (unix ms or `null`), `reminded`, `source` (`"claude"` when you add one), `createdAt`, `updatedAt`, and optional `subtasks`: `[{ "id": "s1", "title": "…", "done": false }]`. When a task has several distinct parts, list them as `subtasks`, and tick off the ones a push completes.

If the push finishes or starts a task in `tasks/`, update that task's `status` too (`"todo"`, `"doing"` or `"done"`, with `doneAt` in unix ms when done). Read it first with `db_get` so you can pass `ifVersion`. If the connector isn't available, skip this step and carry on.
