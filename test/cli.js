const assert = require("assert");
const fs = require("fs");
const os = require("os");
const path = require("path");
const { spawnSync } = require("child_process");
const cwd = fs.mkdtempSync(path.join(os.tmpdir(), "crenvex-"));
const write = (name, text) => fs.writeFileSync(path.join(cwd, name), text);
const read = name => fs.readFileSync(path.join(cwd, name), "utf8");

function run(args, status = 0) {
  const cli = path.resolve(__dirname, "../bin/cli.js");
  const { status: actual, stdout, stderr } = spawnSync(process.execPath, [cli, ...args], {
    cwd, encoding: "utf8"
  });
  assert.strictEqual(actual, status, stderr);
  assert(!/SECRET/.test(stdout + stderr));
  return stdout;
}

try {
  const env = 'Z=SECRET # keep\nB=\n# old\nexport A="SECRET=#\nline"\nX=a=b';
  const example = "# Config\nA=default # doc\n\nB=default\nC= 123 # new\n";
  write(".env", env);
  write(".env.example", example);
  const preview = run(["-c"]);
  assert(preview.includes("Missing keys: C"));
  assert(preview.includes("Local only: Z, X"));
  assert(preview.includes("order"));
  assert.strictEqual(read(".env"), env);
  run(["--compare-apply"]);
  const expected = '# Config\nA="SECRET=#\nline" # doc\n\nB=\nC= 123 # new\n\n# Local only\nZ=SECRET # keep\nX=a=b\n';
  assert.strictEqual(read(".env"), expected);
  assert.strictEqual(read(".env.example"), example);
  assert(run(["-ca"]).includes("up to date"));
  assert.strictEqual(read(".env"), expected);

  write("local", "B=2\r\nA=1\r\n");
  write("template", "A=\nB=\n");
  assert(run(["--compare", "local", "-o", "template"]).includes("order"));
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
    run(["-ca"], 1);
    assert.strictEqual(read(".env"), bad);
  }
  write(".env", "# old\nA=SECRET\n\nB=2");
  run(["-ca", "-c"], 1);
  run(["-ca", "-o"], 1);
  run(["-ca", "-o", "absent"], 1);
  assert.strictEqual(read(".env.example"), example);
  run(["-nc", "-nel"]);
  assert.strictEqual(read(".env.example"), "A=\nB=");
  console.log("CLI tests passed");
} finally {
  for (const file of fs.readdirSync(cwd)) fs.unlinkSync(path.join(cwd, file));
  fs.rmdirSync(cwd);
}
