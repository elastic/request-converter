import { isMultiline } from "../multiline";

// Escape a string for use inside a Go interpreted (double-quoted) string literal.
// Handles the common escapes plus any remaining control character via \xNN so the
// generated source always compiles.
export function escapeGoString(s: string): string {
  let out = "";
  for (const ch of s) {
    switch (ch) {
      case "\\":
        out += "\\\\";
        break;
      case '"':
        out += '\\"';
        break;
      case "\n":
        out += "\\n";
        break;
      case "\r":
        out += "\\r";
        break;
      case "\t":
        out += "\\t";
        break;
      default: {
        const code = ch.codePointAt(0)!;
        if (code < 0x20 || code === 0x7f) {
          out += "\\x" + code.toString(16).padStart(2, "0");
        } else {
          out += ch;
        }
      }
    }
  }
  return out;
}

// A Go string literal for s: a raw (backtick) literal when s spans lines and
// needs no escaping, otherwise an interpreted (double-quoted) one.
export function goStringLiteral(s: string): string {
  return isMultiline(s, ["`"]) ? `\`${s}\`` : `"${escapeGoString(s)}"`;
}

// Prefixes each line of generated Go with `prefix`, except the lines that
// continue a raw string literal: their leading whitespace is part of the value.
export function indentGo(code: string, prefix: string): string {
  let quote = ""; // the delimiter of the literal being scanned, if any
  let out = "";
  let lineStart = true;
  for (let i = 0; i < code.length; i++) {
    const ch = code[i];
    if (lineStart && ch !== "\n" && quote !== "`") out += prefix;
    lineStart = ch === "\n";
    out += ch;
    if (quote === "") {
      if (ch === '"' || ch === "`" || ch === "'") quote = ch;
    } else if (ch === "\\" && quote !== "`") {
      out += code[++i] ?? "";
    } else if (ch === quote) {
      quote = "";
    }
  }
  return out;
}
