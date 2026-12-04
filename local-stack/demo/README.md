# Demo stack

A built app over a fresh local database. Every firm, source, topic and draft is invented.

```bash
git -C <your start-simpli-api> fetch origin
git -C <your start-simpli-api> worktree add --detach /path/to/api-staging origin/staging
export START_SIMPLI_API_DIR=/path/to/api-staging   # skip if your checkout already has tenant-starter/local-stack
local-stack/demo/run.sh        # build, reset demo data, serve on http://localhost:4410
local-stack/demo/run.sh down
```

Sign-in is the shared local dev login, pre-filled on the page.

Needs `pnpm`, `node`, `python3`, `caddy` and a `start-simpli-api` checkout that has
`tenant-starter/local-stack` (set `START_SIMPLI_API_DIR` if yours is elsewhere).
Ports: `DEMO_PORT_GATEWAY`, `_DEVAUTH`, `_TENANT`, `_FRONTEND`, `_WRITER` (4410-4413, 4415).

## What is real and what is not

- Real: projects, source settings, research lists, topic pages, content review, comments, scheduling, calendar.
- Written by hand, not by AI: all seeded drafts and topics.
- Stand-in: the draft writer. It only repeats the topic, and says so in the draft.
- Not there yet: collecting documents from sources, suggesting topics, sign-up, payment.
  Sources are not yet tied to a project, so a source applies to every project.
  A project's source count shows a dash until sources are tied to projects.
  Translate is not offered: no translation model is configured here.
