import { spawnSync } from "child_process";
import { FormatExporter, ConvertOptions } from "../../convert";
import { ParsedRequest } from "../../parse";
import {
  InstanceOf,
  Property,
  ValueOf,
  UnionOf,
  ArrayOf,
  TypeName,
} from "../../metamodel";
import { UNSUPPORTED_APIS } from "./constants";
import { escapeGoString as goEscape } from "./escape";
import {
  apiToGoMethod,
  indent,
  enumMemberName,
  enumPackageName,
  paramSetterName,
  toPascalCase,
} from "./naming";
import { TypeResolver } from "./schema";
import { ImportTracker } from "./imports";
import { RenderContext } from "./context";
import { GoValueRenderer } from "./renderer";

// Body fields where Elasticsearch splits a comma-separated string into a list,
// by API. go-es types them as slices, so the string has to become one item per
// name. Elsewhere, such as a role's index `names` or `index_patterns`, a
// string with commas is one value and stays one item.
const COMMA_LIST_FIELDS: Record<string, string[][]> = {
  "snapshot.create": [["indices"]],
  "snapshot.restore": [["indices"]],
  reindex: [["source", "index"]],
};

function splitCommaLists(
  api: string | undefined,
  body: Record<string, unknown>,
): Record<string, unknown> {
  const paths = COMMA_LIST_FIELDS[api ?? ""];
  if (!paths) return body;
  const out = structuredClone(body);
  for (const path of paths) {
    let node: Record<string, unknown> | undefined = out;
    for (const key of path.slice(0, -1)) {
      const next: unknown = node?.[key];
      node =
        next && typeof next === "object" && !Array.isArray(next)
          ? (next as Record<string, unknown>)
          : undefined;
    }
    const last = path[path.length - 1];
    const value = node?.[last];
    if (node && typeof value === "string" && value.includes(",")) {
      node[last] = value.split(",").map((v) => v.trim());
    }
  }
  return out;
}

export class GoExporter implements FormatExporter {
  async check(requests: ParsedRequest[]): Promise<boolean> {
    return requests
      .map((req) => req.service === "es")
      .reduce((prev, curr) => prev && curr, true);
  }

  async convert(
    requests: ParsedRequest[],
    options: ConvertOptions,
  ): Promise<string> {
    if (!(await this.check(requests))) {
      throw new Error("Cannot perform conversion");
    }
    const resolver = await TypeResolver.load();
    const imports = new ImportTracker();
    const renderer = new GoValueRenderer();

    const snippets: string[] = [];
    for (let i = 0; i < requests.length; i++) {
      const ctx = new RenderContext(resolver, imports, 2);
      snippets.push(
        this.renderRequest(requests[i], i, imports, ctx, renderer, options),
      );
    }

    let output = snippets.join("\n");

    if (options.complete) {
      imports.addElasticsearch();
      imports.addLog();
      const esUrl = options.elasticsearchUrl
        ? `"${goEscape(options.elasticsearchUrl)}"`
        : `os.Getenv("ELASTICSEARCH_URL")`;
      if (!options.elasticsearchUrl) {
        imports.add("os");
      }
      const header = `package main

${imports.render()}

func main() {
    cfg := elasticsearch.Config{
        Addresses: []string{${esUrl}},
    }
    es, err := elasticsearch.NewTypedClient(cfg)
    if err != nil {
        log.Fatalf("Error creating client: %s", err)
    }

`;
      const footer = `}
`;
      output =
        header +
        output
          .split("\n")
          .map((line) => (line ? "    " + line : line))
          .join("\n") +
        footer;
    }

    return this.formatGo(output, options.complete === true);
  }

  // Best-effort gofmt so output matches the Go toolchain; falls back to the
  // unformatted output when gofmt is unavailable (e.g. Go isn't installed).
  private formatGo(output: string, complete: boolean): string {
    if (complete) {
      return this.runGofmt(output) ?? output;
    }
    // Snippets aren't a full file, so wrap them for gofmt, then unwrap.
    const formatted = this.runGofmt(`package p\nfunc _() {\n${output}\n}\n`);
    if (formatted === null) {
      return output;
    }
    const lines = formatted.split("\n");
    const start = lines.indexOf("func _() {");
    const end = lines.lastIndexOf("}");
    if (start === -1 || end === -1 || end <= start) {
      return output;
    }
    const body = lines
      .slice(start + 1, end)
      .map((line) => (line.startsWith("\t") ? line.slice(1) : line));
    // Drop trailing blank lines from the func wrapper so snippets keep a single
    // trailing newline, matching the pre-gofmt output.
    while (body.length > 0 && body[body.length - 1] === "") {
      body.pop();
    }
    return body.join("\n") + "\n";
  }

  private runGofmt(code: string): string | null {
    try {
      const res = spawnSync("gofmt", {
        input: code,
        encoding: "utf8",
        maxBuffer: 32 * 1024 * 1024,
      });
      if (res.status === 0 && typeof res.stdout === "string") {
        return res.stdout;
      }
    } catch {
      // gofmt not available; caller falls back to unformatted output.
    }
    return null;
  }

  private renderRequest(
    req: ParsedRequest,
    index: number,
    imports: ImportTracker,
    ctx: RenderContext,
    renderer: GoValueRenderer,
    options: ConvertOptions,
  ): string {
    const varName = index === 0 ? "res" : `res${index}`;

    let statement: string;
    if (!req.api || UNSUPPORTED_APIS.test(req.api) || !req.request) {
      statement = this.renderUnsupportedRequest(req, varName, imports);
    } else {
      const { subclient, method } = apiToGoMethod(req.api);
      const caller = subclient ? `es.${subclient}.${method}` : `es.${method}`;

      const parts: string[] = [];

      const requiredPathParams = this.getRequiredPathArgs(req, ctx);
      parts.push(`${varName}, err := ${caller}(${requiredPathParams}).`);

      this.renderPathParams(req, parts, ctx);
      // A query param that is also a body field is set on the request body by
      // go-es, so it goes after Request(...), which would replace it.
      const bodyFieldParams: string[] = [];
      const bodyFieldValues: Record<string, string> = {};
      this.renderQueryParams(req, parts, ctx, bodyFieldParams, bodyFieldValues);
      const bodyReq =
        Object.keys(bodyFieldValues).length === 0
          ? req
          : {
              ...req,
              body: {
                ...(req.body && typeof req.body === "object" ? req.body : {}),
                ...bodyFieldValues,
              },
            };
      this.renderBody(bodyReq, parts, ctx, renderer, imports);
      parts.push(...bodyFieldParams);

      // go-es only generates Do when the response has a body; otherwise use Perform.
      const terminal = ctx.resolver.responseHasNoBody(
        req.request.name.namespace,
      )
        ? "Perform"
        : "Do";
      imports.addContext();
      if (parts.length === 1) {
        // No builder calls: keep the terminal on the same line as the caller.
        parts[0] += `${terminal}(context.Background())`;
      } else {
        parts.push(`${indent(1)}${terminal}(context.Background())`);
      }
      statement = parts.join("\n");
    }

    return (
      statement + this.renderResultHandling(varName, options, imports) + "\n"
    );
  }

  private renderResultHandling(
    varName: string,
    options: ConvertOptions,
    imports: ImportTracker,
  ): string {
    let suffix = "";
    if (options.complete) {
      suffix += `\nif err != nil {\n${indent(
        1,
      )}log.Fatalf("Error: %s", err)\n}`;
    }
    if (options.printResponse) {
      imports.addFmt();
      suffix += `\nfmt.Println(${varName})`;
    } else if (options.complete) {
      suffix += `\n_ = ${varName}`;
    }
    return suffix;
  }

  private renderUnsupportedRequest(
    req: ParsedRequest,
    varName: string,
    imports: ImportTracker,
  ): string {
    imports.add("net/http");
    imports.add("net/url");

    // Preserve the (already encoded) query string in RawQuery so fallback
    // requests keep their parameters.
    const qIndex = req.url.indexOf("?");
    const rawQuery = qIndex >= 0 ? req.url.slice(qIndex + 1) : "";
    const urlFields = [`Path: "${goEscape(req.path)}"`];
    if (rawQuery) {
      urlFields.push(`RawQuery: "${goEscape(rawQuery)}"`);
    }

    const lines = [
      `${varName}, err := es.Transport.Perform(&http.Request{`,
      `${indent(1)}Method: "${goEscape(req.method)}",`,
      `${indent(1)}URL:    &url.URL{${urlFields.join(", ")}},`,
    ];

    if (req.body !== undefined && req.body !== "") {
      // http.Request.Body is an io.ReadCloser, so wrap the reader in NopCloser.
      const { literal, contentType } = this.unsupportedBodyLiteral(req.body);
      imports.add("io");
      imports.add("strings");
      lines.push(
        `${indent(
          1,
        )}Header: http.Header{"Content-Type": []string{"${contentType}"}},`,
      );
      lines.push(
        `${indent(1)}Body:   io.NopCloser(strings.NewReader(${literal})),`,
      );
    } else {
      // Header must be non-nil or elastictransport panics setting the user agent.
      lines.push(`${indent(1)}Header: make(http.Header),`);
    }

    lines.push(`})`);
    return lines.join("\n");
  }

  // Build a Go string literal and content type for a raw fallback body, which may
  // be a plain string, an NDJSON array, or a JSON object.
  private unsupportedBodyLiteral(body: unknown): {
    literal: string;
    contentType: string;
  } {
    if (typeof body === "string") {
      return {
        literal: `"${goEscape(body)}"`,
        contentType: "application/json",
      };
    }
    if (Array.isArray(body)) {
      const ndjson = body
        .map((item) => goEscape(JSON.stringify(item)))
        .join("\\n");
      return {
        literal: `"${ndjson}\\n"`,
        contentType: "application/x-ndjson",
      };
    }
    return {
      literal: `"${goEscape(JSON.stringify(body))}"`,
      contentType: "application/json",
    };
  }

  private getRequiredPathArgs(req: ParsedRequest, ctx: RenderContext): string {
    if (!req.request?.path || Object.keys(req.params).length === 0) {
      return "";
    }
    const required = req.request.path.filter((p) => p.required);
    const order = req.api ? ctx.resolver.getPathParamOrder(req.api) : [];
    const ordered =
      order.length > 0
        ? [...required].sort((a, b) => {
            const ia = order.indexOf(a.name);
            const ib = order.indexOf(b.name);
            return (ia < 0 ? order.length : ia) - (ib < 0 ? order.length : ib);
          })
        : required;
    const args: string[] = [];
    for (const param of ordered) {
      const value = req.params[param.name];
      if (value !== undefined) {
        args.push(`"${this.escapeGoString(value)}"`);
      }
    }
    return args.join(", ");
  }

  private renderPathParams(
    req: ParsedRequest,
    parts: string[],
    ctx: RenderContext,
  ): void {
    if (!req.request?.path) return;
    const request = req.request;
    for (const [name, value] of Object.entries(req.params)) {
      const prop = request.path.find((p) => p.name === name);
      if (value === undefined || prop?.required) continue;
      let methodName = paramSetterName(name);
      // go-es renames an optional path param whose setter would clash with a
      // body field's after its type: put_settings' `index` is `Indices(...)`.
      // shortcut: go-es only keeps the renamed param for put_settings and drops
      // it elsewhere, no other example has such a clash
      if (
        prop?.type.kind === "instance_of" &&
        ctx.resolver.requestBodyHasProperty(
          request.name.name,
          request.name.namespace,
          name,
        )
      ) {
        methodName = toPascalCase((prop.type as InstanceOf).type.name);
      }
      parts.push(`${indent(1)}${methodName}("${this.escapeGoString(value)}").`);
    }
  }

  // The enum type name for a query param, whose type may be `T` or `T | T[]`.
  private queryParamEnumType(typeInfo: ValueOf): TypeName | undefined {
    if (typeInfo.kind === "instance_of") return (typeInfo as InstanceOf).type;
    if (typeInfo.kind === "union_of") {
      for (const item of (typeInfo as UnionOf).items) {
        if (item.kind === "instance_of") return (item as InstanceOf).type;
        if (
          item.kind === "array_of" &&
          (item as ArrayOf).value.kind === "instance_of"
        ) {
          return ((item as ArrayOf).value as InstanceOf).type;
        }
      }
    }
    return undefined;
  }

  private renderQueryParams(
    req: ParsedRequest,
    parts: string[],
    ctx: RenderContext,
    bodyFieldParts: string[],
    bodyFieldValues: Record<string, string>,
  ): void {
    if (!req.query) return;
    for (const [name, value] of Object.entries(req.query)) {
      const bodyProp =
        req.request !== undefined
          ? ctx.resolver.requestBodyProperty(
              req.request.name.name,
              req.request.name.namespace,
              name,
            )
          : undefined;
      const isBodyField = bodyProp !== undefined;
      // go-es only has the body field's setter, which takes a `...Variant` for a
      // union alias like Duration: the value goes in the Request struct instead.
      if (
        bodyProp?.type.kind === "instance_of" &&
        ctx.resolver.isUnionAlias((bodyProp.type as InstanceOf).type)
      ) {
        bodyFieldValues[name] = value;
        continue;
      }
      const out = isBodyField ? bodyFieldParts : parts;
      let specParam = req.request?.query?.find((q) => q.name === name);
      if (!specParam && req.request?.attachedBehaviors) {
        const behaviorProps = ctx.resolver.getBehaviorProperties(
          req.request.attachedBehaviors,
        );
        specParam = behaviorProps.find((p) => p.name === name);
      }
      const methodName = paramSetterName(name);
      if (specParam) {
        const typeInfo = specParam.type;
        if (typeInfo.kind === "instance_of") {
          const inst = typeInfo as InstanceOf;
          if (ctx.resolver.isBooleanType(inst.type)) {
            out.push(`${indent(1)}${methodName}(${value === "true"}).`);
            continue;
          }
          // go-es gives a numeric query param a typed setter when it is also a
          // body field (delegating to the body field's Go type) or when it is a
          // plain `integer` (strconv.Itoa on an int). Other query-only numerics
          // (long, double, float, ...) take a string setter, so they fall
          // through to the string rendering below.
          if (ctx.resolver.isNumericType(inst.type)) {
            const isInteger =
              inst.type.namespace === "_types" && inst.type.name === "integer";
            if (isInteger || isBodyField) {
              out.push(`${indent(1)}${methodName}(${Number(value)}).`);
              continue;
            }
          }
        }
        // Resolve the enum from the param type, which may be `T` or `T | T[]`.
        const enumName = this.queryParamEnumType(typeInfo);
        const resolvedEnum = enumName
          ? ctx.resolver.resolveEnum(enumName)
          : undefined;
        if (resolvedEnum) {
          const enumPkg = enumPackageName(resolvedEnum.typeName);
          const members = value.split(",").map((v) => {
            const m = resolvedEnum.enum.members.find(
              (mm) =>
                mm.name === v ||
                mm.aliases?.includes(v) ||
                mm.name.toLowerCase() === v.toLowerCase(),
            );
            return m ? `${enumPkg}.${enumMemberName(m.name)}` : undefined;
          });
          if (members.every((m) => m !== undefined)) {
            ctx.imports.addEnumPackage(resolvedEnum.typeName);
            out.push(`${indent(1)}${methodName}(${members.join(", ")}).`);
            continue;
          }
        }
      }
      out.push(`${indent(1)}${methodName}("${this.escapeGoString(value)}").`);
    }
  }

  // Escape a string for use inside a Go double-quoted literal.
  private escapeGoString(s: string): string {
    return goEscape(s);
  }

  private renderBody(
    req: ParsedRequest,
    parts: string[],
    ctx: RenderContext,
    renderer: GoValueRenderer,
    imports: ImportTracker,
  ): void {
    if (!req.body || typeof req.body !== "object") {
      return;
    }
    if (Array.isArray(req.body)) {
      // NDJSON body: use an escaped literal ending in \n so the required trailing
      // newline survives as real bytes (a raw string's final newline is lost to
      // gofmt re-indentation of the complete-script wrapper).
      const lines = (req.body as unknown[])
        .map((item) => this.escapeGoString(JSON.stringify(item)))
        .join("\\n");
      imports.add("strings");
      parts.push(`${indent(1)}Raw(strings.NewReader("${lines}\\n")).`);
      return;
    }
    if (!req.request?.body || req.request.body.kind === "no_body") {
      return;
    }

    const body = splitCommaLists(req.api, req.body as Record<string, unknown>);
    if (Object.keys(body).length === 0) return;

    // Use the expanded schema so top-level generics resolve to json.RawMessage.
    const expandedReq = ctx.resolver.getRequest(
      req.request.name.name,
      req.request.name.namespace,
    );
    const bodyDef = expandedReq?.body ?? req.request.body;
    const inherits = expandedReq?.inherits ?? req.request.inherits;

    // Whole-body user_defined_value (e.g. index/create) renders as an untyped map.
    if (
      bodyDef.kind === "value" &&
      (bodyDef.value.kind === "user_defined_value" ||
        (bodyDef.value.kind === "instance_of" &&
          ctx.resolver.isUserDefinedValueBody(
            req.request.name.name,
            req.request.name.namespace,
          )))
    ) {
      this.renderUntypedBody(body, parts, ctx, renderer);
      return;
    }

    // Bodies without typed properties (e.g. a dictionary body) are sent as-is.
    const renderRaw = () => {
      imports.add("strings");
      parts.push(
        `${indent(1)}Raw(strings.NewReader("${goEscape(
          JSON.stringify(body),
        )}")).`,
      );
    };

    let properties: Property[];
    if (bodyDef.kind === "properties") {
      properties = bodyDef.properties;
    } else if (
      bodyDef.kind === "value" &&
      bodyDef.value.kind === "instance_of"
    ) {
      const inst = bodyDef.value as InstanceOf;
      properties = ctx.resolver.getInterfaceProperties(
        inst.type.name,
        inst.type.namespace,
      );
    } else {
      renderRaw();
      return;
    }

    if (inherits) {
      const parentProps = ctx.resolver.getInterfaceProperties(
        inherits.type.name,
        inherits.type.namespace,
      );
      properties = [...properties, ...parentProps];
    }

    if (properties.length === 0) {
      renderRaw();
      return;
    }

    const apiPkg = imports.addApiPackage(req.api!);

    const bodyLines = renderer.renderStructFields(body, properties, ctx);
    parts.push(`${indent(1)}Request(&${apiPkg}.Request{`);
    parts.push(bodyLines);
    parts.push(`${indent(1)}}).`);
  }

  private renderUntypedBody(
    body: Record<string, unknown>,
    parts: string[],
    ctx: RenderContext,
    renderer: GoValueRenderer,
  ): void {
    const lines: string[] = [];
    for (const [key, value] of Object.entries(body)) {
      lines.push(
        `${ctx.indent()}"${renderer.escapeGoString(
          key,
        )}": ${renderer.renderLiteralValue(value, ctx)},`,
      );
    }
    parts.push(`${indent(1)}Request(map[string]interface{}{`);
    parts.push(lines.join("\n"));
    parts.push(`${indent(1)}}).`);
  }
}
