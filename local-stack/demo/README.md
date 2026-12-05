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
- Stand-in: the draft writer. It only repeats the topic, and says so in the draft. With a model
  (below) the app's own writer is used instead.
- Real once the tenant has the source routes (start-simpli-api, startsim-iv18p): checking an address,
  and collecting a saved source into its project. Without them a source is saved and nothing is read.
- An invented feed: add the source `feed.demo.invalid` and its articles are collected. Only this
  local tenant can read it (local-stack/demo/feed). Its articles have whole pages, one with a planted
  instruction and one with a correction, for checking the writer.
- Topic suggestions, drafting and translation need a real model and are off by default. For a local
  run only: `DEMO_CONTENT_MODEL=gpt-5-mini` with `OPENAI_API_KEY` in that command's environment.
- Not there yet: collecting or suggesting on a schedule, sign-up, payment.
- Each source and its documents belong to one project (local-stack/demo/project-sources.schema.json).
  The seeded addresses end in .example, so reading them fails.
- Translate is not offered: no translation model is configured here (a run with
  `DEMO_CONTENT_MODEL` configures it with that model).
