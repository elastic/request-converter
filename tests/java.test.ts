import { asciiJson, JavaExporter, javaRequests } from "../src/exporters/java";
import { toBatchClass } from "./integration/java-batch";
import { ParsedRequest } from "../src/parse";

describe("javaRequests", () => {
  it("renames path params to their codegen names", () => {
    const req = {
      service: "es",
      api: "indices.create",
      params: { index: "my-index" },
      query: { timeout: "1m" },
      request: {
        path: [{ name: "index", codegenName: "indexName" }],
      },
    } as unknown as ParsedRequest;
    expect(javaRequests([req])).toEqual([
      {
        api: "indices.create",
        params: { indexName: "my-index" },
        query: { timeout: "1m" },
        body: {},
      },
    ]);
    expect(req.params).toEqual({ index: "my-index" });
  });

  it("leaves out requests that match no endpoint", () => {
    const req = { service: "es", params: {} } as unknown as ParsedRequest;
    expect(javaRequests([req])).toEqual([]);
  });
});

describe("toBatchClass", () => {
  it("renames the App class to the id", () => {
    const code = `package org.example;\n\npublic class App {\n}\n`;
    expect(toBatchClass(code, "example3")).toContain("public class example3 {");
  });

  it("rejects code that isn't a complete program", () => {
    expect(() => toBatchClass(`client.info();`, "example1")).toThrow();
  });
});

describe("JavaExporter", () => {
  it("doesn't convert a request for another service or for no endpoint", async () => {
    const exporter = new JavaExporter("/no/such.jar");
    const kibana = { service: "kbn", params: {} } as unknown as ParsedRequest;
    const unknown = { service: "es", params: {} } as unknown as ParsedRequest;
    await expect(exporter.convert([kibana], {})).rejects.toThrow(
      "Cannot perform conversion",
    );
    await expect(exporter.convert([unknown], {})).rejects.toThrow(
      "Cannot perform conversion",
    );
  });

  it("passes the requests as ASCII JSON", () => {
    expect(asciiJson({ q: "café ✓" })).toBe('{"q":"caf\\u00e9 \\u2713"}');
    expect(JSON.parse(asciiJson({ q: "café ✓" }))).toEqual({ q: "café ✓" });
  });
});
