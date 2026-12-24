---
name: crenvex
description: Check dotenv files for missing or empty keys, sync .env with .env.example in template order, or generate a value-free example from an existing .env. Use for file-based environment drift and CI checks.
---

# Manage dotenv files with crenvex

Run in the project directory. Prefer the project's installed CLI (1.1.0 or later).
If a package download is allowed, use `npx --yes crenvex@1.1.0` in place of `crenvex`.

## Inspect and synchronize

Run `crenvex --check --json` for a read-only report. For custom files use
`crenvex .env.local -o .env.local.example --check --json`. Both files must exist.
Use the JSON report instead of printing dotenv files or raw diffs.

- Exit 0 means aligned. Report relevant warnings. Empty values and local-only keys can remain.
- Exit 1 means changes are pending. Summarize missing keys, local-only keys and layout changes.
- Exit 2 means the check failed. Stop and report the error without exposing values.

For an authorized update, replace `--check` with `--check-apply` and keep the same paths.
The template supplies comments, ordering and defaults for missing keys. Existing values
including empty strings survive. Local-only keys move to the bottom. Recheck once
after applying. If drift remains, report it instead of looping.

## Generate a template

Only for an authorized template write, use `crenvex --no-comments --json`.
This overwrites .env.example. Use `-o` for another destination.
Omit `--no-comments` only when retaining full-line comments is intended, as they may
contain sensitive text. Never run bare crenvex to inspect a project.
