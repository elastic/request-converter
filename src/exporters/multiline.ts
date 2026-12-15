// A string worth printing as a multi-line literal: it has a line break and no
// backslash or other control character, so the literal holds the value exactly
// as written, with nothing to escape. `forbidden` lists what would end or
// interpolate the target language's literal.
export function isMultiline(s: string, forbidden: string[]): boolean {
  return (
    s.includes("\n") &&
    // eslint-disable-next-line no-control-regex
    !/[\\\x00-\x09\x0b-\x1f\x7f]/.test(s) &&
    !forbidden.some((f) => s.includes(f))
  );
}

// Replaces the string values (not the keys) in JSON text with the literal
// `render` returns for them, leaving the ones it returns undefined for as JSON.
export function replaceJsonStrings(
  json: string,
  render: (s: string) => string | undefined,
): string {
  // Keys are matched too, so that every match starts at a token's opening quote.
  return json.replace(/"(?:[^"\\]|\\.)*"(\s*:)?/g, (token, key?: string) =>
    key ? token : render(JSON.parse(token) as string) ?? token,
  );
}
