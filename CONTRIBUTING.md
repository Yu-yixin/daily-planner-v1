# Contributing

## Scope

This repository is a local-first daily planner with a Windows-first trial flow.

Please keep contributions focused on:

- startup reliability
- planner UX clarity
- documentation quality
- scheduler and contract safety

Please avoid broad drive-by rewrites when a local change will do.

## Local setup

1. Use Windows native Node as the default runtime.
2. Run `npm install`.
3. Start dev mode with `npm run dev` or the trial flow with `start-planner.bat`.

If you need provider keys, copy `.env.example` to `.env.local` and fill in only the keys you plan to use.

## Validation

Before opening a pull request, run:

```bash
npm test
npm run lint
npm run build
npm run planner:status
git status --short --untracked-files=all
```

If your change touches startup or release flow, also verify:

```bash
npm run planner:stop
npm run planner:prod
npm run planner:restart
```

## Feedback and issues

Use [FEEDBACK_TEMPLATE.md](FEEDBACK_TEMPLATE.md) when sharing bugs or UX feedback.

Include:

- Windows version
- Node.js version
- exact startup path
- expected behavior
- actual behavior
- reproduction steps
- screenshots
- the newest file from `logs/runtime/`

## Pull request notes

Please describe:

- why the change is needed
- what changed
- how you verified it
- whether docs or screenshots were updated
