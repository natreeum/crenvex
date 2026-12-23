#!/usr/bin/env node

const fs = require("fs");
const path = require("path");

// parse arguments
const args = process.argv.slice(2);

let inputFile = null;
let outputFile = null;
let noEmptyLines = false;
let noComments = false;

let compareExampleCommand = false;
let compareApplyCommand = false;

for (let i = 0; i < args.length; i++) {
  const arg = args[i];
  if (arg.startsWith("-")) {
    if (arg === "--no-empty-lines" || arg === "-nel") {
      noEmptyLines = true;
    } else if (arg === "--no-comments" || arg === "-nc") {
      noComments = true;
    } else if (arg === "--output" || arg === "-o") {
      if (!args[i + 1] || args[i + 1].startsWith("-")) {
        console.error(`🔴[ERROR] Missing output file name after ${arg}`);
        process.exit(1);
      }
      outputFile = args[i + 1];
      i++;
    } else if (arg === "--compare" || arg === "-c") {
      compareExampleCommand = true;
    } else if (arg === "--compare-apply" || arg === "-ca") {
      compareApplyCommand = true;
    } else {
      console.error("Unknown option: " + arg);
      process.exit(1);
    }
  } else {
    inputFile = arg;
  }
}

// default file names
inputFile = inputFile || ".env";
outputFile = outputFile || ".env.example";

const inputFileFullPath = path.resolve(process.cwd(), inputFile);
const outputFileFullPath = path.resolve(process.cwd(), outputFile);

// check if input file exists
if (!fs.existsSync(inputFileFullPath)) {
  console.error(`🔴[ERROR] File not found: ${inputFile}`);
  process.exit(1);
}

if (compareExampleCommand && compareApplyCommand) {
  console.error("Choose either --compare or --compare-apply.");
  process.exit(1);
}

if (compareExampleCommand || compareApplyCommand) {
  const syncEnv = require("../utils/sync_env");
  try {
    const target = fs.realpathSync(inputFileFullPath);
    const content = fs.readFileSync(target, "utf8");
    const template = fs.readFileSync(outputFileFullPath, "utf8");
    const { result, missing, extra, reordered } = syncEnv(
      content, template, inputFile, outputFile
    );
    if (result === content) {
      console.log(inputFile + " is up to date.");
      return;
    }
    if (missing.length) console.log("Missing keys: " + missing.join(", "));
    if (extra.length) console.log("Local only: " + extra.join(", "));
    if (reordered) console.log("Key order will change.");
    if (compareExampleCommand) {
      console.log("Layout or keys differ. Run --compare-apply to update " + inputFile);
      return;
    }

    // Replace only after the complete file has been written on the same filesystem.
    const dir = fs.mkdtempSync(path.join(path.dirname(target), ".crenvex-"));
    const temp = path.join(dir, "env");
    try {
      fs.writeFileSync(temp, result, { mode: fs.statSync(target).mode & 0o777 });
      fs.renameSync(temp, target);
    } finally {
      if (fs.existsSync(temp)) fs.unlinkSync(temp);
      fs.rmdirSync(dir);
    }
    console.log("Updated " + inputFile);
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
  return;
}

const content = fs.readFileSync(inputFileFullPath, "utf-8");
const exampleLines = content
  .split(/\r?\n/)
  .map((line) => {
    const trimmed = line.trim();

    if (trimmed === "") {
      return noEmptyLines ? null : "";
    }

    if (trimmed.startsWith("#")) {
      return noComments ? null : line;
    }

    const [key] = line.split("=");
    return key ? `${key}=` : "";
  })
  .filter((line) => line !== null);

const outputContent = exampleLines.join("\n");

fs.writeFileSync(path.resolve(process.cwd(), outputFile), outputContent, {
  encoding: "utf-8",
});
console.log(`✅[SUCCESS] Example file created: ${outputFile}`);
