import { URL } from "url";
import { readFile } from "fs/promises";
import path from "path";
import * as Router from "find-my-way-ts";
import { Availabilities, Model, Request } from "./metamodel";

const isBrowser = typeof window !== "undefined";
export const httpMethods = ["GET", "POST", "PUT", "DELETE", "HEAD"];
export type JSONValue = string | number | boolean | JSONArray | JSONObject;
interface JSONArray extends Array<JSONValue> {}
interface JSONObject {
  [x: string]: JSONValue;
}

export type ParseOptions = {
  /** Wether to ignore errors and continue parsing */
  ignoreErrors?: boolean;
};

export type ParsedRequest = {
  /** The source request. */
  source: string;
  /** The target service code. This is "es" for Elasticsearch, "kbn" for Kibana. */
  service: string;
  /** The name of the Elasticsearch API this request refers to. */
  api?: string;
  /** The availability definition from the Elasticsearch specification. */
  availability?: Availabilities;
  /** The media types that are accepted for the request body. */
  mediaTypes?: string[];
  /** The request definition from the Elasticsearch specification that applies to this request. */
  request?: Request;
  /** The dynamic parameters that are part of the request's URL. */
  params: Record<string, string | undefined>;
  /** The request method. */
  method: string;
  /** The complete request URL, including query string. */
  url: string;
  /** The path portion of the request URL, with URL decoding applied. */
  path: string;
  /** The path portion of the request URL, without URL decoding applied. */
  rawPath: string;
  /** An object with the arguments passed in the query string of the request. */
  query?: Record<string, string>;
  /** The body of the request, given as an object for a JSON body, or an array of
   * objects for the ndjson bodies used in bulk requests. */
  body?: JSONObject | JSONObject[] | string;
};

type ESRoute = {
  name: string;
  availability: Availabilities;
  request: Request;
  mediaTypes?: string[];
};

let router = Router.make<ESRoute>({
  ignoreTrailingSlash: true,
  maxParamLength: 1000,
});
export let spec: Model;

// split Dev Console source code into individual commands
export function splitSource(source: string): string[] {
  source = source.replace(/^#.*$/gm, "\n"); // remove comments
  source = source.trim();
  const len = source.length;
  const sources = [];
  let index = 0;
  let prev = 0;
  while (index < len) {
    // Beginning of a new command, we should find the method and proceede to the url.
    for (const method of httpMethods) {
      if (source.slice(index, len).startsWith(method)) {
        index += method.length;
        break;
      }
    }

    nextCommand();
    sources.push(source.slice(prev, index).trim());
    prev = index;
  }

  return sources;

  function nextCommand() {
    if (index == len) return;
    let brackets = 0;
    // If we found an http method, then we have found a new command.
    for (const method of httpMethods) {
      if (source.slice(index, len).startsWith(method)) {
        return;
      }
    }

    // If we didn't find an http method, we should increment the index.
    // If we find an open curly bracket, we should also find the closing one
    // before to checking for the http method.
    if (source[index] == "{") {
      while (index < len) {
        if (source[index] == "{") {
          brackets += 1;
        } else if (source[index] == "}") {
          brackets -= 1;
        }
        if (brackets == 0) {
          break;
        }
        index += 1;
      }
    } else {
      index += 1;
    }
    nextCommand();
  }
}

// parse a single console command
function parseCommand(source: string, options: ParseOptions) {
  source = source
    // removes the callouts of the documentation, such as `<1>`
    .replace(/^.*$/gm, removeCallouts)
    // removes comments, such as `// optional`
    .replace(/\s*\/\/\s.+/g, "")
    // trimp whitespace
    .trim();

  const data: ParsedRequest = {
    source: source,
    service: "es",
    params: {},
    method: "",
    url: "",
    path: "",
    rawPath: "",
  };

  const len = source.length;
  let index = 0;
  // identify the method
  for (const method of httpMethods) {
    if (source.slice(index, len).startsWith(method)) {
      data.method = method;
      index += method.length;
      break;
    }
  }
  /* istanbul ignore if */
  if (!data.method) {
    if (options?.ignoreErrors) {
      return data;
    }
    throw new Error("Invalid request method");
  }

  // identify the url and query
  skip(" ", "\n");
  const urlStart = index;
  until("{", "\n");
  while (source[index] == "{" && source[index + 1].match(/[a-z]/i)) {
    // this is a placeholder element inside the URL (as used in doc examples),
    // so we continue scanning
    index++;
    until("{", "\n");
  }

  data.url = source.slice(urlStart, index).trim();
  if (data.url.indexOf(":/") >= 0) {
    [data.service, data.url] = data.url.split(":/", 2);
    data.url = "/" + data.url;
  }
  if (data.url[0] != "/") {
    data.url = "/" + data.url;
  }
  data.url = data.url
    // replaces { with %7B (braces in many doc examples are not URIencoded)
    .replace(/{/g, "%7B")
    // replaces } with %7D
    .replace(/}/g, "%7D");
  const parsedUrl = new URL(`http://localhost${data.url}`);
  data.rawPath =
    parsedUrl.pathname != "/"
      ? parsedUrl.pathname.replace(/\/$/, "")
      : parsedUrl.pathname;
  data.path = decodeURIComponent(data.rawPath);

  if (parsedUrl.search.length) {
    const parsedQuery = new URLSearchParams(parsedUrl.search.slice(1));
    data.query = {};
    for (const [key, value] of parsedQuery) {
      data.query[key] = value || "true";
    }
  }

  // identify the body
  const body = removeTrailingCommas(
    collapseLiteralStrings(source.slice(index)),
  );

  if (body != "") {
    try {
      // json body
      data.body = JSON.parse(body) as JSONObject;
    } catch (err) {
      try {
        // ndjson body
        const ndbody = body.split("\n").filter(Boolean) as string[];
        data.body = ndbody.map((b) => JSON.parse(b));
      } catch (err) {
        if (options?.ignoreErrors) {
          data.body = body;
        } else {
          throw new Error("body cannot be parsed");
        }
      }
    }
  }

  return data;

  // A callout is what docs-builder, which builds the Elasticsearch
  // documentation, reads as one: a number in angle brackets after whitespace,
  // as the last text of a line that holds code before it. A tag anywhere
  // else, such as `<b>` or `<1>` in a JSON string, belongs to the request.
  // The expression accepts the same lines as CallOutParser.CallOutNumber of
  // elastic/docs-builder, `^.+\S+.*?\s<\d+>$`. That literal form backtracks
  // in cubic time in V8 on a long line without whitespace, and Kibana runs
  // this parser in its server on the text of a user.
  function removeCallouts(line: string) {
    if (!/^.\s*\S.*\s<\d+>$/.test(line)) {
      return line;
    }
    // words at the even indexes, the whitespace between them at the odd ones
    const words = line.split(/(\s+)/);
    let last = words.length - 1;
    while (/^<\d+>$/.test(words[last])) {
      last -= 2;
    }
    // a comment marker before the callouts, as in `{ // <1>`, is there for
    // them alone
    if (words[last] == "//" || words[last] == "#") {
      last -= 2;
    }
    return words.slice(0, last + 2).join("");
  }

  // some commands have three double quotes `"""` in the body
  // this utility removes them and makes the string a valid json
  function collapseLiteralStrings(data: string) {
    const splitData = data.split('"""');
    for (let idx = 1; idx < splitData.length - 1; idx += 2) {
      splitData[idx] = JSON.stringify(splitData[idx]);
    }
    return splitData.join("");
  }

  // remove any trailing commas to prevent JSON parser failures
  function removeTrailingCommas(data: string) {
    return data.replace(/,([ |\t|\n]+[}|\]|)])/g, "$1");
  }

  // proceeds until it finds a character not present
  // in the list passed as input
  function skip(...args: string[]) {
    if (index == len) return;
    if (!args.includes(source[index])) {
      return;
    }
    index += 1;
    skip(...args);
  }

  // proceeds until it finds a character present
  // in the list passed as input
  function until(...args: string[]) {
    if (index == len) return;
    if (args.includes(source[index])) {
      return;
    }
    index += 1;
    until(...args);
  }
}

/** Load a schema.json file with the Elasticsearch specification.
 *
 * This function is used internally to load the Elasticsearch specification to
 * use to categorize requests. It is normally not necessary to invoke this
 * function directly, but it can be used to load a different version of the
 * specification than the one bundled with this package.
 *
 * @param filename_or_object The path to the schema.json file to load, or an
 *   object with a loaded schema.
 */
export async function loadSchema(filename_or_object: string | object) {
  if (typeof filename_or_object === "string") {
    spec = JSON.parse(
      await readFile(filename_or_object, { encoding: "utf-8" }),
    ) as Model;
  } else {
    spec = filename_or_object as Model;
  }

  if (router.find("GET", "/") != undefined) {
    // start from a clean router
    router = Router.make<ESRoute>({
      ignoreTrailingSlash: true,
      maxParamLength: 1000,
    });
  }

  for (const endpoint of spec.endpoints) {
    for (const url of endpoint.urls) {
      const { path, methods } = url;
      let formattedPath = path
        .split("/")
        .map((p) => (p.startsWith("{") ? `:${p.slice(1, -1)}` : p))
        .join("/");
      /* istanbul ignore next */
      if (!formattedPath.startsWith("/")) {
        formattedPath = "/" + formattedPath;
      }

      // find the request in the spec
      try {
        let req: Request | undefined;
        let mt: string[] | undefined;
        for (const type of spec.types) {
          if (
            type.name.namespace == endpoint.request?.namespace &&
            type.name.name == endpoint.request?.name
          ) {
            if (type.kind != "request") {
              /* istanbul ignore next */
              throw new Error(
                `Unexpected request type ${type.kind} for URL ${url}`,
              );
            }
            req = type as Request;
            mt = endpoint.requestMediaType;
            break;
          }
        }
        const r = {
          name: endpoint.name,
          availability: endpoint.availability,
          request: req as Request,
          mediaTypes: mt,
        };
        router.on(methods, formattedPath as Router.PathInput, r);
      } catch (err) {
        // in some cases there are routes that have the same url but different
        // dynamic parameters, which causes find-my-way to fail
      }
    }
  }
}

// use a router to figure out the API name
export async function getAPI(
  method: string,
  endpointPath: string,
): Promise<Router.FindResult<ESRoute>> {
  if (router.find("GET", "/") == undefined) {
    if (!isBrowser) {
      // load the Elasticsearch spec
      await loadSchema(path.join(__dirname, "./schema.json"));
    } else {
      throw new Error("Specification is missing");
    }
  }

  const formattedPath = endpointPath.startsWith("/")
    ? endpointPath
    : `/${endpointPath}`;
  const route = router.find(method, formattedPath);
  if (!route) {
    /* istanbul ignore next */
    throw new Error(
      `There is no handler for method '${method}' and url '${formattedPath}'`,
    );
  }
  return route;
}

export async function parseRequest(
  source: string,
  options?: ParseOptions,
): Promise<ParsedRequest> {
  source = source.replace(/^\s+|\s+$/g, ""); // trim whitespace
  const req = parseCommand(source, options ?? {});
  if (req.service == "es") {
    // for Elasticsearch URLs we can get API details
    try {
      const route = await getAPI(req.method, req.rawPath);
      req.api = route.handler.name;
      req.availability = route.handler.availability;
      req.request = route.handler.request;
      req.mediaTypes = route.handler.mediaTypes;
      if (Object.keys(route.params).length > 0) {
        req.params = route.params;
      }
    } catch (error) {
      if (!options?.ignoreErrors) {
        throw error;
      }
    }
  }
  return req;
}

/** Parse a Dev Console script.
 *
 * This function is used internally by the `convertRequests()` function, so in
 * general it does not need to be called directly.
 *
 * @param source The source code to parse in Dev Console syntax. Multiple requests
 *   can be separated with an empty line.
 * @returns The function returns an array of `ParsedRequest` objects, each describing
 *   a request.
 */
export async function parseRequests(
  source: string,
  options?: ParseOptions,
): Promise<ParsedRequest[]> {
  const sources = splitSource(source);
  return await Promise.all(
    sources.map((source) => parseRequest(source, options)),
  );
}
