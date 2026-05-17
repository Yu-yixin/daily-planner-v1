# Security Notes

## Trial release model

This GitHub trial release is meant for local, friend-scale testing.

- No cloud backend is bundled.
- No telemetry backend is bundled.
- Runtime logs stay on the local machine unless the tester shares them manually.

## Secrets handling

- `.env.local` and other `.env*` files are ignored by Git.
- `.env.example` contains placeholders only.
- API keys should stay server-side and must not be copied into client-exposed variables for this trial flow.

## What was reviewed for this release

- `.env` and `.env.local` are not tracked.
- `node_modules/`, `.next/`, local logs, and runtime state artifacts are ignored.
- Public docs avoid machine-specific startup instructions and local absolute path links in the friend-facing flow.
- The repository was scanned for obvious API key and bearer token leakage before release.

## Before sharing publicly

Run:

```bash
git status --short --untracked-files=all
git grep -n -I -E "(sk-[A-Za-z0-9_-]{10,}|DEEPSEEK_API_KEY=|OPENAI_API_KEY=|Bearer )" -- . ':(exclude).env' ':(exclude).env.local'
```

Review the newest files in `logs/runtime/` before sharing them to make sure they do not contain sensitive local context you do not want to disclose.
