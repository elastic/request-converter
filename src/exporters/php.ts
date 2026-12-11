import { readFileSync } from "fs";
import path from "path";
import Handlebars from "handlebars";
import { FormatExporter, ConvertOptions } from "../convert";
import { ParsedRequest } from "../parse";
import "./templates";
import { isMultiline } from "./multiline";

type jsontype =
  | number
  | boolean
  | null
  | undefined
  | string
  | jsonarray
  | jsonobject;
interface jsonarray extends Array<jsontype> {}
interface jsonobject extends Record<string, jsontype> {}

function isSupportedAPI(req: ParsedRequest) {
  const unsupportedApis = [
    "_internal.prevalidate_node_removal",
    "indices.create_from",
    "indices.migrate_reindex",
    "indices.get_migrate_reindex_status",
    "indices.cancel_migrate_reindex",
    "security.delegate_pki",
  ];
  if (req.api && unsupportedApis.includes(req.api)) {
    return false;
  }

  let supported = false;
  if (req.availability) {
    if (req.availability.stack) {
      if (
        req.availability.stack.visibility === "public" ||
        req.availability.stack.visibility === undefined ||
        (req.availability.stack.visibility === "private" &&
          req.availability.stack.stability !== "experimental")
      ) {
        supported = true;
      }
    } else if (req.availability.serverless) {
      if (
        req.availability.serverless.visibility === "public" ||
        req.availability.serverless.visibility === undefined
      ) {
        supported = true;
      }
    } else {
      supported = true;
    }
  } else {
    supported = true;
  }
  return supported;
}

export class PHPExporter implements FormatExporter {
  template: Handlebars.TemplateDelegate | undefined;
  helpers: Record<string, Handlebars.HelperDelegate> | undefined;

  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  async check(requests: ParsedRequest[]): Promise<boolean> {
    // only return true if all requests are for Elasticsearch
    return requests
      .map((req) => req.service == "es")
      .reduce((prev, curr) => prev && curr, true);
  }

  async convert(
    requests: ParsedRequest[],
    options: ConvertOptions,
  ): Promise<string> {
    if (!(await this.check(requests))) {
      throw new Error("Cannot perform conversion");
    }
    const template = await this.getTemplate();
    return template({ requests, ...options }, { helpers: this.getHelpers() });
  }

  phpprint(data: jsontype, indent: string, startIndented: boolean): string {
    // render a JSON data structure with PHP syntax
    if (typeof data === "number" || typeof data === "boolean") {
      return (startIndented ? indent : "") + String(data);
    } else if (data === null || data === undefined) {
      return (startIndented ? indent : "") + "null";
    } else if (typeof data === "string") {
      const literal = isMultiline(data, ["'"])
        ? `'${data}'`
        : JSON.stringify(data).replaceAll("${", "\\${");
      return (startIndented ? indent : "") + literal;
    } else if (Array.isArray(data)) {
      const elements =
        data.length === 0
          ? ""
          : data
              .map(
                (elem) => "    " + this.phpprint(elem, indent + "    ", true),
              )
              .join(",\n") + ",\n";
      return (
        (startIndented ? indent + "    " : "") +
        "array(\n" +
        elements +
        indent +
        "    )"
      );
    } else if (typeof data === "object") {
      const elements =
        Object.keys(data).length === 0
          ? ""
          : Object.keys(data)
              .map(
                (key) =>
                  `${indent}        "${key}" => ` +
                  this.phpprint(data[key] as jsontype, indent + "    ", false),
              )
              .join(",\n") + ",\n";
      if (elements.length) {
        return (
          (startIndented ? indent : "") + "[\n" + elements + indent + "    ]"
        );
      } else {
        return (startIndented ? indent : "") + "new ArrayObject([])";
      }
    } else {
      throw new Error(`Unexpected type in JSON payload`);
    }
  }

  // Helpers are handed to the template at render time instead of being
  // registered on the global Handlebars environment, because every exporter
  // defines helpers under the same names but with different behavior.
  getHelpers(): Record<string, Handlebars.HelperDelegate> {
    if (!this.helpers) {
      this.helpers = {
        // custom data renderer for PHP
        phpprint: (context) => {
          return this.phpprint(context, "", false);
        },

        needsRequestFactory: function (
          this: { requests: ParsedRequest[] } & ConvertOptions,
          options: Handlebars.HelperOptions,
        ) {
          let anyUnsupported = false;
          for (const request of this.requests) {
            if (!isSupportedAPI(request)) {
              anyUnsupported = true;
              break;
            }
          }
          if (anyUnsupported) {
            return options.fn(this);
          } else {
            return options.inverse(this);
          }
        },

        // custom conditional for requests without any arguments
        hasArgs: function (
          this: ParsedRequest,
          options: Handlebars.HelperOptions,
        ) {
          if (
            Object.keys(this.params ?? {}).length +
              Object.keys(this.query ?? {}).length +
              Object.keys(this.body ?? {}).length >
            0
          ) {
            return options.fn(this);
          } else {
            return options.inverse(this);
          }
        },

        // custom conditional to separate supported vs unsupported APIs
        supportedApi: function (
          this: ParsedRequest,
          options: Handlebars.HelperOptions,
        ) {
          if (isSupportedAPI(this)) {
            return options.fn(this);
          } else {
            return options.inverse(this);
          }
        },

        phpEndpoint: (name) => {
          const snakeToCamel = (str: string) =>
            str
              .toLowerCase()
              .replace(/([-_][a-z])/g, (group) =>
                group.toUpperCase().replace("-", "").replace("_", ""),
              );

          const parts = name
            .split(".")
            .map((part: string) => snakeToCamel(part));
          const phpParts = parts
            .slice(0, -1)
            .map((part: string) => part + "()");
          phpParts.push(parts.slice(-1));
          return phpParts.join("->");
        },
      };
    }
    return this.helpers;
  }

  async getTemplate(): Promise<Handlebars.TemplateDelegate> {
    if (!this.template) {
      if (process.env.NODE_ENV !== "test") {
        this.template = Handlebars.templates["php.tpl"];
      } else {
        // when running tests we read the templates directly, in case the
        // compiled file is not up to date
        const t = readFileSync(path.join(__dirname, "./php.tpl"), "utf-8");
        this.template = Handlebars.compile(t);
      }
    }
    return this.template;
  }
}
