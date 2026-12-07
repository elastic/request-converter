import childProcess from "child_process";
import util from "util";
import {
  FormatExporter,
  ConvertOptions,
  UnsupportedEndpointError,
} from "../convert";
import { ParsedRequest, JSONValue } from "../parse";

// java-request-converter exits with this status when the Java client has no
// method for the endpoint.
const UNSUPPORTED_ENDPOINT = 2;

type JavaRequest = {
  api?: string;
  params: Record<string, string | undefined>;
  query?: Record<string, string>;
  body: JSONValue;
};

/**
 * The input of the java-request-converter jar: one entry per request, with
 * path params under the Java client's names.
 */
export function javaRequests(requests: ParsedRequest[]): JavaRequest[] {
  return requests
    .filter((req) => req.request)
    .map((req) => {
      const params = { ...req.params };
      for (const prop of req.request?.path ?? []) {
        if (prop.codegenName !== undefined && prop.name in params) {
          params[prop.codegenName] = params[prop.name];
          delete params[prop.name];
        }
      }
      return {
        api: req.api,
        params,
        query: req.query,
        body: req.body ?? {},
      };
    });
}

/**
 * Converts requests with the java-request-converter jar, which needs a Java 21
 * runtime. Only available outside the browser, when the jar path is set in
 * `JAVA_ES_REQUEST_CONVERTER_JAR`.
 */
export class JavaExporter implements FormatExporter {
  constructor(private jar: string) {}

  async check(requests: ParsedRequest[]): Promise<boolean> {
    return requests.every((req) => req.service == "es");
  }

  async convert(
    requests: ParsedRequest[],
    options: ConvertOptions,
  ): Promise<string> {
    const args = [
      "-jar",
      this.jar,
      JSON.stringify(javaRequests(requests)),
      options.complete ? "true" : "false",
    ];
    if (options.elasticsearchUrl) args.push(options.elasticsearchUrl);
    try {
      const { stdout } = await util.promisify(childProcess.execFile)(
        "java",
        args,
        { maxBuffer: 16 * 1024 * 1024 },
      );
      return stdout;
    } catch (err) {
      const { code, stderr } = err as { code?: number; stderr?: string };
      if (code === UNSUPPORTED_ENDPOINT) {
        throw new UnsupportedEndpointError(
          String(stderr).trim(),
          (requests.length === 1 && requests[0].api) || "",
        );
      }
      throw new Error(`Java converter failed: ${stderr ?? err}`);
    }
  }
}
