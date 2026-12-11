import { readFileSync } from "fs";
import { writeFile, rm } from "fs/promises";
import childProcess from "child_process";
import path from "path";
import util from "util";
import { convertRequests } from "../../src/convert";
import { parseRequest, ParsedRequest } from "../../src/parse";
import { startServer, stopServer } from "./testserver";
import { shouldBeSkipped } from "./skip";
import { normalize } from "./normalize";
import { buildGoBatch, GO_BATCH_BINARY } from "./go-batch";
import { Model } from "../../src/metamodel";

const execAsync = util.promisify(childProcess.exec);

const TEST_FORMATS: Record<string, string> = {
  python: "py",
  javascript: "js",
  php: "php",
  curl: "sh",
  ruby: "rb",
  go: "go",
  cli: "cli",
};

interface SchemaExample {
  method_request: string;
  value: string;
}

interface Example {
  key: string;
  source: string;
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
        });
      }
    }
  }

  // Go examples built into one binary, by id. Built before the tests, since
  // linking a program per example takes most of the Go run.
  let goBatch = new Set<string>();
  const goScripts = new Map<string, string>();
  const goId = (i: number) => `example${i}`;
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
          const code =
            (format == "go" && goScripts.get(goId(i))) ||
            (await convertRequests(source, format, {
              complete: true,
              elasticsearchUrl: "http://localhost:9876",
            }));

          const ext = TEST_FORMATS[format];
          await writeFile(`.tmp.request.${ext}`, code as string);

          const failureMessage = `Failed code snippet:\n\n${source}\n\n${code}\n\n`;

          let runError: unknown;
          try {
            await execAsync(
              format == "go" && goBatch.has(goId(i))
                ? `${GO_BATCH_BINARY} ${goId(i)}`
                : path.join(
                    __dirname,
                    `./run-${format}.sh .tmp.request.${ext}`,
                  ),
            );
          } catch (err) {
            runError = err;
          }
          await rm(`.tmp.request.${ext}`);
          const parsedRequest: ParsedRequest | undefined = await parseRequest(
            source,
          );

          const res = await fetch("http://localhost:9876/__getLastRequest");
          const capturedRequest = await res.json();

          // The test server answers every request with {}, which the Go typed
          // client can't decode into some responses (e.g. the cat APIs, which
          // return arrays). That error comes after the request was sent, and
          // only the request is under test, so it is the one error allowed.
          const isGoDecodeError =
            format === "go" &&
            capturedRequest !== "undefined" &&
            /Error: json: cannot unmarshal .* into Go value of type \w+\.Response/.test(
              String((runError as { stderr?: string } | undefined)?.stderr),
            );
          if (runError !== undefined && !isGoDecodeError) {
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

          expect(
            { result: capturedRequest.path, source },
            failureMessage,
          ).toEqual({
            result: parsedRequest?.path,
            source,
          });
          expect(
            { result: capturedRequest.query, source },
            failureMessage,
          ).toEqual({
            result: parsedRequest?.query ?? {},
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
            result: normalize(
              parsedRequest?.body ?? {},
              bodyKey(parsedRequest),
            ),
            source,
          });
        },
      );
    }
  }
});
