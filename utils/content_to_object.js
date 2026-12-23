// Keep raw values (including quotes and embedded newlines) out of diagnostics.
module.exports = function contentToObject(content, filename) {
  const lines = content.replace(/^\uFEFF/, "").split(/\r?\n/);
  const entries = new Map();
  const layout = [];

  for (let i = 0; i < lines.length; i++) {
    const start = i;
    const line = lines[i];
    if (/^\s*(#|$)/.test(line)) {
      layout.push(line);
      continue;
    }

    const match = /^(\s*(?:export\s+)?([\w.-]+)\s*=)(.*)$/.exec(line);
    const location = filename + ":" + (i + 1);
    if (!match) throw new Error("Invalid assignment at " + location);
    const [, prefix, key, rhs] = match;
    if (entries.has(key)) throw new Error("Duplicate key " + key + " at " + location);

    let raw = rhs.trimStart();
    let end = raw.indexOf("#");
    if (["'", '"', "`"].includes(raw[0])) {
      const quote = raw[0];
      end = 1;
      while (true) {
        if (end >= raw.length) {
          if (++i >= lines.length) throw new Error("Unclosed quote at " + location);
          raw += "\n" + lines[i];
        } else if (raw[end] === quote) {
          end++;
          break;
        } else {
          end += raw[end] === "\\" ? 2 : 1;
        }
      }
      if (!/^\s*(#.*)?$/.test(raw.slice(end))) {
        throw new Error("Invalid quoted value at " + location);
      }
    } else if (end === -1) {
      end = raw.length;
    }

    const value = raw.slice(0, end).trimEnd();
    const padding = rhs.slice(0, rhs.length - rhs.trimStart().length);
    const entry = {
      key,
      value,
      prefix: prefix + (value ? padding : ""),
      suffix: (value ? "" : padding) + raw.slice(value.length),
      raw: lines.slice(start, i + 1).join("\n"),
    };
    entries.set(key, entry);
    layout.push(entry);
  }
  return { entries, layout };
};
