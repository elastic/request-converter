import { normalize, normalizeArgs } from "./integration/normalize";

describe("normalize", () => {
  it("collapses match and term query shorthands", () => {
    expect(
      normalize({ query: { match: { message: { query: "x" } } } }),
    ).toEqual(normalize({ query: { match: { message: "x" } } }));
    expect(normalize({ term: { "user.id": { value: "kimchy" } } })).toEqual(
      normalize({ term: { "user.id": "kimchy" } }),
    );
  });

  it("keeps match options that change the query", () => {
    expect(
      normalize({ match: { message: { query: "x", operator: "and" } } }),
    ).not.toEqual(normalize({ match: { message: "x" } }));
  });

  it("collapses a script with only a source", () => {
    expect(normalize({ script: { source: "ctx.x" } })).toEqual(
      normalize({ script: "ctx.x" }),
    );
    expect(
      normalize({ script: { source: "s", lang: "painless" } }),
    ).not.toEqual(normalize({ script: "s" }));
  });

  it("expands dotted index settings and coerces scalars", () => {
    expect(normalize({ settings: { "index.number_of_replicas": 0 } })).toEqual(
      normalize({ settings: { index: { number_of_replicas: "0" } } }),
    );
    expect(normalize({ owner: "true" })).toEqual(normalize({ owner: true }));
    expect(normalize({ slice: { id: "0" } })).toEqual(
      normalize({ slice: { id: 0 } }),
    );
    // only under the listed parent
    expect(normalize({ doc: { version: "1" } })).not.toEqual(
      normalize({ doc: { version: 1 } }),
    );
    expect(normalize({ start: "1454530200001" })).not.toEqual(
      normalize({ start: 1454530200001 }),
    );
  });

  it("compares other strings and keys as sent", () => {
    // a document field keeps its type
    expect(normalize({ doc: { code: "01" } })).not.toEqual(
      normalize({ doc: { code: 1 } }),
    );
    expect(normalize({ doc: { id: "1" } })).not.toEqual(
      normalize({ doc: { id: 1 } }),
    );
    // index.* is only expanded inside settings
    expect(normalize({ doc: { "index.a": 1 } })).not.toEqual(
      normalize({ doc: { index: { a: 1 } } }),
    );
    expect(normalize({ "index.a": "1" }, "settings")).toEqual(
      normalize({ index: { a: "1" } }, "settings"),
    );
  });

  it("accepts one value or an array only where the field takes either", () => {
    expect(normalize({ input: ["a"] })).toEqual(normalize({ input: "a" }));
    expect(normalize({ docs: ["a"] })).not.toEqual(normalize({ docs: "a" }));
    expect(normalize({ source: { index: ["a"] } })).toEqual(
      normalize({ source: { index: "a" } }),
    );
    expect(normalize({ index: ["a", "b"] })).not.toEqual(
      normalize({ index: "a" }),
    );
    // only a body's top-level indices is a comma-separated list
    expect(normalize({ doc: { index: "a,b" } })).not.toEqual(
      normalize({ doc: { index: ["a", "b"] } }),
    );
    // Elasticsearch splits an index string on commas, but not array items.
    expect(normalize({ indices: "a,b" })).toEqual(
      normalize({ indices: ["a", "b"] }),
    );
    expect(normalize({ indices: "a,b" })).not.toEqual(
      normalize({ indices: ["a,b"] }),
    );
  });

  it("accepts one value or an array in role mapping field rules", () => {
    expect(
      normalize({ rules: { any: [{ field: { "realm.name": ["ldap1"] } }] } }),
    ).toEqual(
      normalize({ rules: { any: [{ field: { "realm.name": "ldap1" } }] } }),
    );
    // only directly inside a field of a role mapping's rules
    expect(normalize({ field: { tags: ["red"] } })).not.toEqual(
      normalize({ field: { tags: "red" } }),
    );
    expect(
      normalize({ rules: { field: { groups: { tags: ["red"] } } } }),
    ).not.toEqual(normalize({ rules: { field: { groups: { tags: "red" } } } }));
  });

  it("treats a _source list as its includes", () => {
    expect(normalize({ _source: ["a", "b"] })).toEqual(
      normalize({ _source: { includes: ["a", "b"] } }),
    );
  });

  it("treats _source include and exclude as their plural aliases", () => {
    expect(normalize({ _source: { include: ["a"], exclude: ["b"] } })).toEqual(
      normalize({ _source: { includes: ["a"], excludes: ["b"] } }),
    );
    expect(normalize({ terms: { include: ["a"] } })).not.toEqual(
      normalize({ terms: { includes: ["a"] } }),
    );
  });

  it("adds the default object type to mapped fields with properties", () => {
    expect(
      normalize({
        properties: { user: { properties: { id: { type: "keyword" } } } },
      }),
    ).toEqual(
      normalize({
        properties: {
          user: { type: "object", properties: { id: { type: "keyword" } } },
        },
      }),
    );
  });

  it("treats aggs and calendar interval aliases as equal", () => {
    expect(
      normalize({
        aggs: { d: { date_histogram: { calendar_interval: "1d" } } },
      }),
    ).toEqual(
      normalize({
        aggregations: { d: { date_histogram: { calendar_interval: "day" } } },
      }),
    );
  });

  it("keeps empty objects, which can change the request", () => {
    expect(normalize({ metrics: { mse: {} } })).not.toEqual(
      normalize({ metrics: {} }),
    );
  });

  it("parses numeric and boolean URL arguments", () => {
    expect(
      normalizeArgs({ requests_per_second: "10.0", pretty: "true" }),
    ).toEqual(normalizeArgs({ requests_per_second: "10", pretty: "true" }));
  });
});
