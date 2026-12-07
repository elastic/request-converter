import { normalize } from "./integration/normalize";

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
  });

  it("accepts one value or an array only where the field takes either", () => {
    expect(normalize({ input: ["a"] })).toEqual(normalize({ input: "a" }));
    expect(normalize({ docs: ["a"] })).not.toEqual(normalize({ docs: "a" }));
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
});
