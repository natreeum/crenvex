# crenvex

Check and sync dotenv files or generate a value-free `.env.example`.
The CLI has zero runtime dependencies and runs on Node.js 14 or later.
Use JSON reports in CI and AI agents to inspect key names without printing values.

## Quick start

Start with a read-only check from a directory containing both files.

```sh
npx crenvex@1.1.0 --check
```

Install with `npm install -g crenvex` to run the following commands directly.

| Command | Effect |
| --- | --- |
| `crenvex --check` (`-c`) | Preview changes without writing |
| `crenvex --check-apply` (`-ca`) | Rewrite .env from the template when needed |
| `crenvex` | Generate or **overwrite** .env.example from .env |
| `crenvex --help` (`-h`) | Print usage without reading files |
| `crenvex --version` (`-v`) | Print the installed version |

### Sync an existing file

```sh
crenvex .env.local -o .env.local.example --check
crenvex .env.local -o .env.local.example --check-apply
crenvex .env.local -o .env.local.example --check
```

The positional argument selects the local file (default `.env`).
`-o` or `--output` selects the template (default `.env.example`).
Check and apply read both files. The template supplies key order, comments,
blank lines, export prefixes and defaults for missing keys. Existing values,
including empty strings, take precedence. Local-only keys keep their relative
order in a final `# Local only` section. Standalone local comments are replaced.

For example, given this template and an existing file containing
`DEBUG=true` followed by `PORT=8080`:

```dotenv
# Server
PORT=3000
HOST=localhost
```

Applying the template produces:

```dotenv
# Server
PORT=8080
HOST=localhost

# Local only
DEBUG=true
```

### Generate an example

```sh
crenvex .env.local -o .env.local.example --no-comments --no-empty-lines
```

Generation strips assignment values, including quoted multiline values.
Full-line comments can contain sensitive text. Use `--no-comments` (`-nc`)
to omit them and `--no-empty-lines` (`-nel`) to remove blank lines.
Invalid assignments, duplicate keys and unclosed quotes stop processing before writing.

## CI and AI agents

```sh
crenvex --check --json
```

`--json` emits one JSON object on stdout, including on errors.
A check with a missing key might return:

```json
{
  "schemaVersion": 1,
  "version": "1.1.0",
  "command": "check",
  "valid": false,
  "needsSync": true,
  "applied": false,
  "missing": ["HOST"],
  "extra": [],
  "empty": [],
  "orderMismatch": false,
  "warnings": [],
  "errors": []
}
```

| Exit | Meaning | Action |
| --- | --- | --- |
| 0 | Success | Review any warnings |
| 1 | Check found drift, including layout-only changes | Review and apply if authorized |
| 2 | Invalid arguments, file error or invalid dotenv syntax | Inspect `errors[].code` and `errors[].message` |

For check and apply, key lists, order and warnings describe the **input**.
`applied` indicates a write and `needsSync` indicates outstanding drift.
Empty values and local-only keys produce `EMPTY_VALUE` and `LOCAL_ONLY` warnings.
They do not fail a check by themselves. Key names and file paths may appear in reports.
Only file contents are checked. Runtime environment variables are outside this check.

Install the [Agent Skill](skills/crenvex/SKILL.md) in a compatible agent:

```sh
npx skills add natreeum/crenvex --skill crenvex
```

Use the check report instead of sending raw files to a model. After an authorized
`--check-apply --json`, run the check again to verify the result.

## Migrating from 1.0.6

Replace `--compare` with `--check` and `--compare-apply` with `--check-apply`.
The short forms remain `-c` and `-ca`. Scripts using `-c` should handle exit 1
for drift and exit 2 for errors. Generation now rejects malformed files and duplicate keys.
