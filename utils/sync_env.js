const parse = require("./content_to_object");

module.exports = function syncEnv(content, template, filename, templateName) {
  const local = parse(content, filename).entries;
  const { entries, layout } = parse(template, templateName);
  const missing = [...entries.keys()].filter(key => !local.has(key));
  const extra = [...local.keys()].filter(key => !entries.has(key));
  const empty = [...local.values()]
    .filter(({ value }) => ["", '""', "''", "``"].includes(value))
    .map(({ key }) => key);
  const order = [...entries.keys(), ...extra].filter(key => local.has(key));
  const reordered = [...local.keys()].some((key, i) => key !== order[i]);

  const lines = layout.map(item => {
    if (typeof item === "string") return item;
    if (!local.has(item.key)) return item.raw;
    return item.prefix + local.get(item.key).value + item.suffix;
  });

  if (extra.length) {
    while (lines.length && !lines[lines.length - 1].trim()) lines.pop();
    if (lines.length) lines.push("");
    lines.push("# Local only");
    for (const key of extra) lines.push(local.get(key).raw);
    lines.push("");
  }

  const eol = (content.match(/\r?\n/) || template.match(/\r?\n/) || ["\n"])[0];
  const bom = content.startsWith("\uFEFF") ? "\uFEFF" : "";
  const result = bom + lines.join("\n").replace(/\n/g, eol);
  return { result, missing, extra, empty, reordered };
};
