# crenvex

> 🛠️ Generate `.env.example` files easily from `.env`-style environment files.

**crenvex** is a lightweight CLI tool to help you generate `.env.example` files from your existing `.env` files. It removes sensitive values while optionally preserving or removing comments and blank lines.

---

## 📦 Installation

Install globally via npm:

```bash
npm install -g crenvex
```

or use it directly with npx:

```bash
npx crenvex
```

---

## 🚀 Usage

```bash
crenvex [inputFile] [options]
```

- Default for

* inputFile : .env
* --output <file> : .env.example

## ⚙️ Options

| Option           | Alias | Description                                |
| ---------------- | ----- | ------------------------------------------ |
| --output <file>  | -o    | Specify output filename                    |
| --no-empty-lines | -nel  | Remove all empty lines from the output     |
| --no-comments    | -nc   | Remove all comment lines (starting with #) |
| --compare        | -c    | Preview synchronization without writing files |
| --compare-apply  | -ca   | Update the input file from the example |

### Sync an existing .env

```bash
crenvex -c
crenvex -ca
crenvex .env.local -ca -o .env.local.example
```

In sync mode, the positional file is the target and `-o` selects the template.
Both files must exist. The preview reports keys and layout changes without printing values.

The template supplies key order, comments, blank lines and defaults for missing keys.
Existing values, including empty strings, take precedence. For shared keys the
template replaces local comments and formatting, including the `export` prefix.
Keys absent from the template retain their relative order in a final
`# Local only` section. The section disappears when no local-only keys remain.
Duplicate keys, invalid assignments and unclosed quotes stop the update.

---

## 📘 Examples

### Basic usage

```bash
crenvex
```

### Specify an input file

```bash
crenvex .env.local
```

### Specify both input and output file

```bash
crenvex .env.local -o .env.local.example
```

### Remove comments

```bash
crenvex -nc
```

### Remove Empty lines

```bash
crenvex -nel
```
