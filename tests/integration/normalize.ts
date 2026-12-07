// Rewrites a request body to one canonical form, so that two bodies that
// Elasticsearch treats the same compare equal. Each rule is scoped to where
// the two forms are equivalent; anything else is compared as sent.

type JSON = null | boolean | number | string | JSON[] | { [key: string]: JSON };

// Queries whose `{"field": {"query": x}}` form has the shorthand `{"field": x}`.
const MATCH_QUERIES = new Set([
  "match",
  "match_phrase",
  "match_phrase_prefix",
  "match_bool_prefix",
]);
// Queries whose `{"field": {"value": x}}` form has the shorthand `{"field": x}`.
const TERM_QUERIES = new Set(["term", "prefix", "wildcard", "regexp", "fuzzy"]);
// Fields that take one value or an array of values.
const ONE_OR_MANY = new Set([
  "routing",
  "input",
  "role_descriptors",
  "scroll_id",
  "index",
  "indices",
  "text",
  "detectors",
  "synonyms_set",
]);
// `_source` filter keys and their aliases.
const SOURCE_ALIASES: Record<string, string> = {
  include: "includes",
  exclude: "excludes",
};

// `calendar_interval` units and their single-unit aliases.
const CALENDAR_UNITS: Record<string, string> = {
  "1m": "minute",
  "1h": "hour",
  "1d": "day",
  "1w": "week",
  "1M": "month",
  "1q": "quarter",
  "1y": "year",
};

const isObject = (v: JSON): v is { [key: string]: JSON } =>
  typeof v === "object" && v !== null && !Array.isArray(v);

// Elasticsearch coerces numeric and boolean strings to the field's type.
function scalar(v: string): JSON {
  if (v === "true") return true;
  if (v === "false") return false;
  if (/^-?\d+(\.\d+)?$/.test(v)) return Number(v);
  return v;
}

// `{"field": {"<key>": x}}` -> `{"field": x}` when <key> is the only property.
function collapse(fields: JSON, key: string): JSON {
  if (!isObject(fields)) return fields;
  const out: { [key: string]: JSON } = {};
  for (const [field, value] of Object.entries(fields)) {
    const keys = isObject(value) ? Object.keys(value) : [];
    out[field] =
      isObject(value) && keys.length === 1 && keys[0] === key
        ? value[key]
        : value;
  }
  return out;
}

// `{"index.a.b": x}` -> `{"index": {"a": {"b": x}}}`, for index settings.
function expandIndexSettings(obj: { [key: string]: JSON }): {
  [key: string]: JSON;
} {
  const out: { [key: string]: JSON } = {};
  for (const [key, value] of Object.entries(obj)) {
    if (!key.startsWith("index.")) {
      const prev = out[key];
      out[key] =
        isObject(prev) && isObject(value) ? { ...prev, ...value } : value;
      continue;
    }
    const parts = key.split(".");
    let node = out;
    for (const part of parts.slice(0, -1)) {
      if (!isObject(node[part])) node[part] = {};
      node = node[part] as { [key: string]: JSON };
    }
    node[parts[parts.length - 1]] = value;
  }
  return out;
}

// Fields where Elasticsearch splits a comma-separated string into a list.
const COMMA_LISTS = new Set(["index", "indices"]);

export function normalize(value: JSON, parentKey = ""): JSON {
  if (typeof value === "string") {
    if (COMMA_LISTS.has(parentKey) && value.includes(",")) {
      return value.split(",").map((v) => v.trim());
    }
    return scalar(value);
  }
  if (Array.isArray(value)) {
    const items = value.map((v) =>
      typeof v === "string" ? scalar(v) : normalize(v, parentKey),
    );
    // A role mapping `field` rule takes one value or an array for each field.
    const oneOrMany = ONE_OR_MANY.has(parentKey) || parentKey === "field";
    return oneOrMany && items.length === 1 ? items[0] : items;
  }
  if (!isObject(value)) return value;

  let obj = expandIndexSettings(value);
  if (MATCH_QUERIES.has(parentKey)) obj = collapse(obj, "query") as typeof obj;
  if (TERM_QUERIES.has(parentKey)) obj = collapse(obj, "value") as typeof obj;

  const out: { [key: string]: JSON } = {};
  for (const [key, child] of Object.entries(obj)) {
    let v = child;
    // `"script": {"source": x}` -> `"script": x`
    if (key === "script" && isObject(v)) {
      const keys = Object.keys(v);
      if (keys.length === 1 && keys[0] === "source") v = v.source;
    }
    // A `_source` list is the same filter as `{"includes": [...]}`.
    if (key === "_source" && Array.isArray(v)) v = { includes: v };
    // A mapped field with sub-properties is an object field by default.
    if (parentKey === "properties" && isObject(v) && "properties" in v) {
      v = { type: "object", ...v };
    }
    if (key === "calendar_interval" && typeof v === "string") {
      v = CALENDAR_UNITS[v] ?? v;
    }
    // `aggs` is an alias of `aggregations`.
    let name =
      key === "aggs" && !("aggregations" in obj) ? "aggregations" : key;
    if (
      parentKey === "_source" &&
      SOURCE_ALIASES[key] &&
      !(SOURCE_ALIASES[key] in obj)
    ) {
      name = SOURCE_ALIASES[key];
    }
    out[name] = normalize(v, parentKey === "field" ? "field" : name);
  }
  return out;
}
