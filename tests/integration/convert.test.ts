import { readFileSync } from "fs";
import { writeFile, rm } from "fs/promises";
import childProcess from "child_process";
import path from "path";
import util from "util";
import { convertRequests } from "../../src/convert";
import { parseRequest, ParsedRequest, JSONValue } from "../../src/parse";
import { startServer, stopServer } from "./testserver";
import { shouldBeSkipped } from "./skip";
import { normalize, normalizeArgs } from "./normalize";
import { buildGoBatch, GO_BATCH_BINARY } from "./go-batch";
import {
  compileJavaBatch,
  convertJavaBatch,
  JavaConversion,
  JavaRunner,
} from "./java-batch";
import { Model } from "../../src/metamodel";

const execAsync = util.promisify(childProcess.exec);

const TEST_FORMATS: Record<string, string> = {
  python: "py",
  javascript: "js",
  php: "php",
  curl: "sh",
  ruby: "rb",
  go: "go",
  java: "java",
  cli: "cli",
};

interface SchemaExample {
  method_request: string;
  value: string;
}

interface Example {
  key: string;
  source: string;
  api: string;
}

beforeAll(async () => {
  // start a simple web server that will capture requests sent when running
  // converted scripts
  await startServer();
});

afterAll(async () => {
  // stop the testing web server
  await stopServer();
});

const isPlainObject = (v: JSONValue): v is { [key: string]: JSONValue } =>
  typeof v === "object" && v !== null && !Array.isArray(v);

// The path and query arguments of a request, without unset path params. A path
// argument is keyed as `path:<name>`, unless the endpoint also takes it in the
// query (`shared`), so that it only matches where the endpoint accepts it.
function argsOf(
  params: Record<string, string | undefined> = {},
  query: Record<string, string> = {},
  shared: Set<string> = new Set(),
): Record<string, string> {
  const args: Record<string, string> = {};
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined) args[shared.has(k) ? k : `path:${k}`] = v;
  }
  return { ...args, ...query };
}

// The arguments an endpoint takes both in its path and in its query string.
function sharedArgs(req?: ParsedRequest): Set<string> {
  const query = new Set((req?.request?.query ?? []).map((q) => q.name));
  return new Set(
    (req?.request?.path ?? []).map((p) => p.name).filter((n) => query.has(n)),
  );
}

const isScalar = (v: JSONValue): boolean => v === null || typeof v !== "object";

// The endpoint a captured request was routed to, and its arguments. Falls back
// to the raw path when the method and path match no endpoint.
async function routeOf(
  method: string,
  path: string,
  query: Record<string, string>,
  shared: Set<string>,
): Promise<{ api?: string; args: Record<string, string> } | string> {
  try {
    const parsed = await parseRequest(`${method} ${path}`);
    return { api: parsed.api, args: argsOf(parsed.params, query, shared) };
  } catch {
    return path;
  }
}

// APIs whose whole body is index settings, so the normalizer reads it as
// settings and expands its `index.*` keys.
const SETTINGS_BODIES = new Set([
  "indices.put_settings",
  "indices.put_data_stream_settings",
]);
const bodyKey = (req?: ParsedRequest): string =>
  SETTINGS_BODIES.has(req?.api ?? "") ? "settings" : "";

describe("convert", () => {
  const examples: Example[] = [];
  const schema = JSON.parse(readFileSync("src/schema.json", "utf-8")) as Model;
  for (const type of schema.types) {
    if (type.kind === "request" && "examples" in type) {
      for (const example in type.examples as Record<string, SchemaExample>) {
        if (process.env.ONLY_EXAMPLE && example != process.env.ONLY_EXAMPLE) {
          continue;
        }
        let code = (type.examples as Record<string, SchemaExample>)[example]
          .method_request;
        if ((type.examples as Record<string, SchemaExample>)[example].value) {
          code += `\n${
            (type.examples as Record<string, SchemaExample>)[example].value
          }`;
        }
        examples.push({
          key: example,
          source: code,
          api: type.name.namespace,
        });
      }
    }
  }
  // A few example names are used by two endpoints: name those after their
  // endpoint too, so a skip can target one of them.
  const counts = new Map<string, number>();
  for (const { key } of examples) counts.set(key, (counts.get(key) ?? 0) + 1);
  for (const example of examples) {
    if ((counts.get(example.key) ?? 0) > 1) {
      example.key = `${example.key}[${example.api}]`;
    }
  }

  // Go examples built into one binary, by id. Built before the tests, since
  // linking a program per example takes most of the Go run.
  let goBatch = new Set<string>();
  const goScripts = new Map<string, string>();
  const goId = (i: number) => `example${i}`;
  // Java examples converted in one JVM, compiled with one javac and run by a
  // single JVM, since starting one per example is too slow.
  let javaCode = new Map<string, JavaConversion>();
  let javaBatch = new Set<string>();
  let javaRunner: JavaRunner | undefined;
  beforeAll(async () => {
    if (process.env.ONLY_FORMAT != "java") return;
    javaCode = await convertJavaBatch(
      new Map(examples.map(({ source }, i) => [goId(i), source])),
      "http://127.0.0.1:9876",
    );
    const programs = new Map<string, string>();
    for (const [id, { code }] of javaCode) if (code) programs.set(id, code);
    javaBatch = await compileJavaBatch(programs);
    javaRunner = new JavaRunner();
  }, 30 * 60 * 1000);
  afterAll(() => javaRunner?.stop());
  beforeAll(async () => {
    if (process.env.ONLY_FORMAT && process.env.ONLY_FORMAT != "go") return;
    for (const [i, { source }] of examples.entries()) {
      try {
        const code = await convertRequests(source, "go", {
          complete: true,
          elasticsearchUrl: "http://localhost:9876",
        });
        goScripts.set(goId(i), code as string);
      } catch {
        // the test reports the conversion error
      }
    }
    goBatch = await buildGoBatch(goScripts);
  }, 30 * 60 * 1000);

  for (const [i, example] of examples.entries()) {
    const { key, source } = example;
    for (const format of Object.keys(TEST_FORMATS)) {
      // Java needs a JDK and the converter jar (test:setup-java), so it only
      // runs when asked for.
      if (format == "java" && process.env.ONLY_FORMAT != "java") continue;
      if (process.env.ONLY_FORMAT && format != process.env.ONLY_FORMAT) {
        continue;
      }
      const reason = shouldBeSkipped(key, format);
      const testOrFail = !reason ? test : test.failing;
      testOrFail.each([
        [key, format, reason ? ` (FAIL: ${reason})` : "", source],
      ])(
        `convert %s to %s%s`,
        async (
          key: string,
          format: string,
          skipReason: string,
          source: string,
        ): Promise<void> => {
          let code: string;
          if (format == "java") {
            const java = javaCode.get(goId(i));
            if (!java?.code) throw new Error(java?.error ?? "not converted");
            code = java.code;
          } else {
            code =
              (format == "go" && goScripts.get(goId(i))) ||
              ((await convertRequests(source, format, {
                complete: true,
                elasticsearchUrl: "http://127.0.0.1:9876",
              })) as string);
          }

          const ext = TEST_FORMATS[format];
          await writeFile(`.tmp.request.${ext}`, code as string);

          const failureMessage = `Failed code snippet:\n\n${source}\n\n${code}\n\n`;

          let runError: unknown;
          try {
            if (format == "java" && javaRunner && javaBatch.has(goId(i))) {
              await javaRunner.run(goId(i));
            } else {
              await execAsync(
                format == "go" && goBatch.has(goId(i))
                  ? `${GO_BATCH_BINARY} ${goId(i)}`
                  : path.join(
                      __dirname,
                      `./run-${format}.sh .tmp.request.${ext}`,
                    ),
              );
            }
          } catch (err) {
            runError = err;
          }
          await rm(`.tmp.request.${ext}`);
          const parsedRequest: ParsedRequest | undefined = await parseRequest(
            source,
          );

          const res = await fetch("http://127.0.0.1:9876/__getLastRequest");
          const capturedRequest = await res.json();

          // The test server answers every request with {}, which the Go and
          // Java clients can't decode into some responses (e.g. the cat APIs,
          // which return arrays). That error comes after the request was sent,
          // and only the request is under test, so it is the one error allowed.
          const DECODE_ERRORS: Record<string, RegExp> = {
            go: /Error: json: cannot unmarshal .* into Go value of type \w+\.Response/,
            java: /^co\.elastic\.clients\.transport\.TransportException: .* (Failed to decode response|Expecting text data but response content-type is: application\/json)$/,
          };
          const isDecodeError =
            capturedRequest !== "undefined" &&
            DECODE_ERRORS[format]?.test(
              String((runError as { stderr?: string } | undefined)?.stderr),
            ) === true;
          if (runError !== undefined && !isDecodeError) {
            // force an assertion to have a reference to the failing test
            expect({ error: runError, source }, failureMessage).toEqual({
              error: undefined,
              source,
            });
          }
          if (capturedRequest === "undefined") {
            expect(
              { error: "no request was sent", source },
              failureMessage,
            ).toEqual({ error: undefined, source });
          }

          if (capturedRequest.method != "GET") {
            // arguments expected in the query are also accepted in the body
            // here we check for this case and move arguments to the query if
            // the example has them there
            for (const q of Object.keys(parsedRequest?.query ?? {})) {
              if (
                (!capturedRequest.query ||
                  capturedRequest.query === undefined) &&
                capturedRequest.body !== undefined
              ) {
                capturedRequest.query[q] = capturedRequest.body[q].toString();
                delete capturedRequest.body[q];
              }
            }
          }

          /* this is useful for debugging, but too noisy otherwise
          if (parsedRequest?.method != capturedRequest.method) {
            console.log(
              `Method mismatch in ${key} expected:${parsedRequest?.method} actual:${capturedRequest.method}`,
            );
          }
          */

          for (const param in parsedRequest?.query ?? {}) {
            if (
              capturedRequest.query[param] === undefined &&
              capturedRequest.body[param] !== undefined
            ) {
              // the client moved a query argument to the body
              // we can't be sure this is legal, but since it is in many cases
              // we allow it
              capturedRequest.query[param] =
                capturedRequest.body[param].toString();
              delete capturedRequest.body[param];
            }
          }

          // The Go and Java clients always ask for typed_keys, which only
          // changes how aggregation names come back in the response.
          if (
            (format === "go" || format === "java") &&
            capturedRequest.query.typed_keys === "true" &&
            parsedRequest?.query?.typed_keys === undefined
          ) {
            delete capturedRequest.query.typed_keys;
          }

          // A client may use another URL of the same endpoint, with an argument
          // in the path instead of the query (/_cat/fielddata/body instead of
          // /_cat/fielddata?fields=body). Compare the endpoint and all of its
          // path and query arguments, rather than the exact path.
          const shared = sharedArgs(parsedRequest);
          const captured = await routeOf(
            capturedRequest.method,
            capturedRequest.path,
            capturedRequest.query,
            shared,
          );
          // A client may also move a body field to the URL (render_search_template
          // sends its `id` in the path): accept it when the value is the same and
          // the field is no longer in the body.
          const expectedArgs = argsOf(
            parsedRequest?.params,
            parsedRequest?.query,
            shared,
          );
          // The Java cat APIs always ask for JSON, so they have no `v`, which
          // only adds column headers to text output.
          if (format === "java") delete expectedArgs.v;
          const expectedBody: JSONValue = structuredClone(
            parsedRequest?.body ?? {},
          );
          if (typeof captured === "object" && isPlainObject(expectedBody)) {
            for (const [k, v] of Object.entries(captured.args)) {
              const name = k.replace(/^path:/, "");
              const value = expectedBody[name];
              // only a scalar or a list of scalars has a URL form
              const urlValue =
                value !== undefined &&
                (isScalar(value) ||
                  (Array.isArray(value) && value.every(isScalar)));
              if (
                expectedArgs[k] === undefined &&
                urlValue &&
                String(value) === v &&
                capturedRequest.body?.[name] === undefined
              ) {
                expectedArgs[k] = v;
                delete expectedBody[name];
              }
            }
          }
          // Arguments are compared in the canonical form too, so `10.0` matches `10`.
          expect(
            {
              result:
                typeof captured === "object"
                  ? { ...captured, args: normalizeArgs(captured.args) }
                  : captured,
              source,
            },
            failureMessage,
          ).toEqual({
            result: {
              api: parsedRequest?.api,
              args: normalizeArgs(expectedArgs),
            },
            source,
          });
          // Bodies are compared in a canonical form, so equivalent forms that a
          // client may send (a shorthand expanded, a number as a string) match.
          expect(
            {
              result: normalize(capturedRequest.body, bodyKey(parsedRequest)),
              source,
            },
            failureMessage,
          ).toEqual({
            result: normalize(expectedBody, bodyKey(parsedRequest)),
            source,
          });
        },
      );
    }
  }
});
