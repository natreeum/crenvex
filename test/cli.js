const assert = require("assert");
const fs = require("fs");
const os = require("os");
const path = require("path");
const { spawnSync } = require("child_process");
const cwd = fs.mkdtempSync(path.join(os.tmpdir(), "crenvex-"));
const write = (name, text) => fs.writeFileSync(path.join(cwd, name), text);
const read = name => fs.readFileSync(path.join(cwd, name), "utf8");

function run(args, status = 0, expectedError) {
  const cli = path.resolve(__dirname, "../bin/cli.js");
  const { status: actual, stdout, stderr } = spawnSync(process.execPath, [cli, ...args], {
    cwd, encoding: "utf8"
  });
  assert.strictEqual(actual, status, stderr);
  assert(!/SECRET/.test(stdout + stderr));
  if (expectedError) assert(stderr.includes(expectedError), stderr);
  if (args.includes("--json")) {
    assert.strictEqual(stderr, "");
    assert.strictEqual(stdout.trim().split("\n").length, 1);
    const report = JSON.parse(stdout);
    assert.strictEqual(report.schemaVersion, 1);
    assert.strictEqual(report.version, require("../package.json").version);
    assert.strictEqual(report.errors.length, status === 2 ? 1 : 0);
    return report;
  }
  return stdout;
}

try {
  assert(run(["--help"]).includes("--check-apply"));
  assert.strictEqual(run(["-v"]).trim(), require("../package.json").version);
  assert(run(["-h", "--json"]).help.includes("--json"));
  assert.strictEqual(run(["--version", "--json"]).command, "version");
  assert.strictEqual(run(["--check", "--json"], 2).errors[0].code, "ENOENT");
  assert.strictEqual(run(["--bad", "--json"], 2).errors[0].code, "INVALID_ARGUMENT");
  assert.deepStrictEqual(fs.readdirSync(cwd), []);
  const env = 'Z=SECRET # keep\nB=\n# old\nexport A="SECRET=#\nline"\nX=a=b';
  const example = "# Config\nA=default # doc\n\nB=default\nC= 123 # new\n";
  write(".env", env);
  write(".env.example", example);
  const plan = run(["--check", "--json"], 1);
  assert.strictEqual(plan.needsSync, true);
  assert.strictEqual(plan.valid, false);
  assert.strictEqual(plan.applied, false);
  assert.strictEqual(plan.orderMismatch, true);
  assert.deepStrictEqual(plan.missing, ["C"]);
  assert.deepStrictEqual(plan.extra, ["Z", "X"]);
  assert.deepStrictEqual(plan.empty, ["B"]);
  assert.strictEqual(plan.warnings.length, 3);
  const preview = run(["-c"], 1);
  assert.strictEqual(run(["--check"], 1), preview);
  assert(preview.includes("--check-apply"));
  assert(preview.includes("Empty values: B"));
  assert(preview.includes("Missing keys: C"));
  assert(preview.includes("Local only: Z, X"));
  assert(preview.includes("order"));
  assert.strictEqual(read(".env"), env);
  for (const old of ["--compare", "--compare-apply"]) {
    run([old], 2, "Unknown option: " + old);
    assert.strictEqual(read(".env"), env);
    assert.strictEqual(read(".env.example"), example);
  }
  const applied = run(["--check-apply", "--json"]);
  assert.strictEqual(applied.applied, true);
  assert.strictEqual(applied.needsSync, false);
  assert.strictEqual(run(["-ca", "--json"]).applied, false);
  assert.strictEqual(run(["-c", "--json"]).valid, true);
  const expected = '# Config\nA="SECRET=#\nline" # doc\n\nB=\nC= 123 # new\n\n# Local only\nZ=SECRET # keep\nX=a=b\n';
  assert.strictEqual(read(".env"), expected);
  assert.strictEqual(read(".env.example"), example);
  const warnings = run(["--check"]);
  assert(warnings.includes("Warning: Empty values: B"));
  assert(warnings.includes("Warning: Local only: Z, X"));
  assert.strictEqual(run(["-c"]), warnings);
  assert(run(["-ca"]).includes("up to date"));
  assert.strictEqual(read(".env"), expected);

  write(".env", "A=SECRET\n");
  write(".env.example", "# header\nA=\n");
  assert(run(["--check"], 1).includes("Layout"));
  assert.strictEqual(read(".env"), "A=SECRET\n");
  run(["-ca"]);
  assert(run(["-c"]).includes("up to date"));
  write(".env", "A=\"\"\nB=''\nC=``\n");
  write(".env.example", "A=\nB=\nC=\n");
  assert(run(["-c"]).includes("Empty values: A, B, C"));
  write(".env.example", example);

  write("local", "B=2\r\nA=1\r\n");
  write("template", "A=\nB=\n");
  assert(run(["--check", "local", "-o", "template"], 1).includes("order"));
  run(["-ca", "local", "--output", "template"]);
  assert.strictEqual(read("local"), "A=1\r\nB=2\r\n");
  write("template", "B=\n");
  run(["local", "-ca", "-o", "template"]);
  assert.strictEqual(read("local"), "B=2\r\n\r\n# Local only\r\nA=1\r\n");
  write("template", "A=\nB=\n");
  run(["local", "-ca", "-o", "template"]);
  assert.strictEqual(read("local"), "A=1\r\nB=2\r\n");

  for (const bad of ["A=SECRET\nA=2", 'A="SECRET', "invalid SECRET"]) {
    write(".env", bad);
    assert.strictEqual(run(["--check", "--json"], 2).errors[0].code, "INVALID_ENV");
    run(["-ca"], 2);
    assert.strictEqual(read(".env"), bad);
  }
  write(".env", "# old\nA=SECRET\n\nB=2");
  run(["-ca", "-c"], 2);
  run(["-ca", "-o"], 2);
  run(["-ca", "-o", "absent"], 2);
  assert.strictEqual(read(".env.example"), example);
  run(["-nc", "-nel"]);
  assert.strictEqual(read(".env.example"), "A=\nB=");
  write(".env", '# note\nexport A="first\nSECRET=hidden\n# SECRET\nlast"\nB=SECRET\n');
  assert.strictEqual(run(["--json"]).command, "generate");
  assert.strictEqual(read(".env.example"), "# note\nexport A=\nB=\n");
  run(["--no-comments", "--no-empty-lines"]);
  assert.strictEqual(read(".env.example"), "export A=\nB=");
  run(["-o", ".env", "--json"], 2);
  write(".env", 'A="SECRET\nSECRET');
  run(["--json"], 2);
  assert.strictEqual(read(".env.example"), "export A=\nB=");
  console.log("CLI tests passed");
} finally {
  for (const file of fs.readdirSync(cwd)) fs.unlinkSync(path.join(cwd, file));
  fs.rmdirSync(cwd);
}
