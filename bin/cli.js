#!/usr/bin/env node

const fs = require("fs");
const path = require("path");
const { version } = require("../package.json");
const parse = require("../utils/content_to_object");
const syncEnv = require("../utils/sync_env");

const help = `crenvex ${version}
Usage: crenvex [inputFile] [options]

Default: generate .env.example from .env, overwriting the example.
  -c,   --check           Check for changes without writing
  -ca,  --check-apply     Update the input from the example
  -o,   --output <file>   Example to write or read (default .env.example)
  -nc,  --no-comments     Omit comment lines when generating
  -nel, --no-empty-lines  Omit blank lines when generating
        --json            Print one JSON object, including on errors
  -h,   --help            Show usage
  -v,   --version         Show version

Exit: 0 success, 1 check found changes, 2 invalid arguments, file or syntax error`;

function usage(message) {
  throw Object.assign(new Error(message), { code: "INVALID_ARGUMENT" });
}

function options(args) {
  let input, example, check, apply, noComments, noEmptyLines;
  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    switch (arg) {
      case "--json": break;
      case "-c": case "--check": check = true; break;
      case "-ca": case "--check-apply": apply = true; break;
      case "-nc": case "--no-comments": noComments = true; break;
      case "-nel": case "--no-empty-lines": noEmptyLines = true; break;
      case "-o": case "--output":
        example = args[++i];
        if (!example || example.startsWith("-")) usage("Missing filename after " + arg);
        break;
      default:
        if (arg.startsWith("-")) usage("Unknown option: " + arg.split("=")[0]);
        if (input) usage("Expected only one input file.");
        input = arg;
    }
  }
  if (check && apply) usage("Choose either --check or --check-apply.");
  if ((check || apply) && (noComments || noEmptyLines)) {
    usage("Comment and blank line filters only apply to generation.");
  }
  return { input: input || ".env", example: example || ".env.example",
    check, apply, noComments, noEmptyLines };
}

// Write beside the target so the final rename stays on the same filesystem.
function replaceFile(target, result) {
  const dir = fs.mkdtempSync(path.join(path.dirname(target), ".crenvex-"));
  const temp = path.join(dir, "env");
  try {
    fs.writeFileSync(temp, result, { mode: fs.statSync(target).mode & 0o777 });
    fs.renameSync(temp, target);
  } finally {
    if (fs.existsSync(temp)) fs.unlinkSync(temp);
    fs.rmdirSync(dir);
  }
}

function generate(content, opts) {
  const { layout } = parse(content, opts.input);
  const lines = [];
  for (const item of layout) {
    if (typeof item !== "string") {
      lines.push(item.prefix.trimEnd());
    } else if (item.trim() ? !opts.noComments : !opts.noEmptyLines) {
      lines.push(item);
    }
  }
  fs.writeFileSync(opts.example, lines.join("\n"));
  return { command: "generate", output: opts.example };
}

function run(args) {
  if (args.includes("--help") || args.includes("-h")) return { command: "help", help };
  if (args.includes("--version") || args.includes("-v")) return { command: "version" };
  const opts = options(args);
  const { input, example, check, apply } = opts;
  const target = fs.realpathSync(input);
  if (fs.existsSync(example)) {
    const a = fs.statSync(target);
    const b = fs.statSync(example);
    if (a.dev === b.dev && a.ino === b.ino) usage("Input and example must be different files.");
  }
  const content = fs.readFileSync(target, "utf8");
  if (!check && !apply) return generate(content, opts);

  const template = fs.readFileSync(example, "utf8");
  const { result, missing, extra, empty, reordered } = syncEnv(content, template, input, example);
  const changed = content !== result;
  if (apply && changed) replaceFile(target, result);
  const needsSync = Boolean(check && changed);
  if (needsSync) process.exitCode = 1;

  // Explicit allowlist: never serialize the merged file or parser entries.
  return {
    command: check ? "check" : "check-apply",
    valid: !needsSync, needsSync, applied: Boolean(apply && changed),
    missing, extra, empty, orderMismatch: reordered,
    warnings: [
      ...empty.map(key => ({ code: "EMPTY_VALUE", key })),
      ...extra.map(key => ({ code: "LOCAL_ONLY", key })),
    ],
  };
}

function print(report) {
  if (report.command === "help") return console.log(help);
  if (report.command === "version") return console.log(version);
  if (report.command === "generate") return console.log("Example file created: " + report.output);
  const { empty, extra, missing, orderMismatch, needsSync, applied } = report;
  if (empty.length) console.log("Warning: Empty values: " + empty.join(", "));
  if (extra.length) console.log("Warning: Local only: " + extra.join(", "));
  if (missing.length) console.log("Missing keys: " + missing.join(", "));
  if (orderMismatch) console.log("Key order differs from template.");
  if (needsSync) console.log("Layout or keys differ. Run --check-apply to update.");
  else console.log(applied ? "Updated environment file." : "Environment file is up to date.");
}

const args = process.argv.slice(2);
const json = args.includes("--json");
const meta = { schemaVersion: 1, version, errors: [] };
try {
  const report = run(args);
  if (json) console.log(JSON.stringify({ ...meta, ...report }));
  else print(report);
} catch (error) {
  process.exitCode = 2;
  const { code = "INVALID_ENV", message } = error;
  if (json) console.log(JSON.stringify({ ...meta, valid: false, errors: [{ code, message }] }));
  else console.error(message);
}
