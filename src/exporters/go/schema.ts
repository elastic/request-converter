import {
  Model,
  TypeDefinition,
  Interface,
  Request,
  Response,
  Property,
  ValueOf,
  InstanceOf,
  ArrayOf,
  UnionOf,
  TypeAlias,
  Enum,
  TypeName,
} from "../../metamodel";
import { spec } from "../../parse";
import { expandGenerics } from "./expand-generics";
import { NUMERIC_TYPES, STRING_ALIAS_TYPES } from "./constants";

let cachedResolver: TypeResolver | undefined;
// The schema the cached resolver was expanded from, so a later loadSchema()
// (e.g. switching versions in the browser demo) triggers a re-expansion.
let cachedFrom: Model | undefined;

export class TypeResolver {
  constructor(private readonly schema: Model) {}

  static async load(): Promise<TypeResolver> {
    if (spec === undefined) {
      throw new Error(
        "Specification is not loaded; call loadSchema() or parse a request first",
      );
    }
    if (cachedResolver && cachedFrom === spec) {
      return cachedResolver;
    }
    // The go-elasticsearch typed API is generated from the generics-free spec,
    // so expand the currently-loaded schema at runtime (works in the browser).
    const schema = expandGenerics(spec, {
      inlinedTypes: ["_spec_utils:WithNullValue"],
    });
    cachedResolver = new TypeResolver(schema);
    cachedFrom = spec;
    return cachedResolver;
  }

  getType(name: string, namespace: string): TypeDefinition | undefined {
    for (const type of this.schema.types) {
      if (type.name.name === name && type.name.namespace === namespace) {
        return type;
      }
    }
    return undefined;
  }

  // Return the request from the expanded (generics-free) schema.
  getRequest(name: string, namespace: string): Request | undefined {
    const type = this.getType(name, namespace);
    return type?.kind === "request" ? (type as Request) : undefined;
  }

  // True when the request body declares a property with this name. go-elasticsearch
  // gives a query param a typed (numeric) setter only when it is also a body
  // field; query-only params get a string setter.
  requestBodyHasProperty(
    name: string,
    namespace: string,
    propName: string,
  ): boolean {
    return this.requestBodyProperty(name, namespace, propName) !== undefined;
  }

  // The request body property named `propName` (or one of its aliases), from
  // the body's own properties, a value body's type, or an inherited type.
  requestBodyProperty(
    name: string,
    namespace: string,
    propName: string,
  ): Property | undefined {
    const req = this.getRequest(name, namespace);
    if (!req) return undefined;
    const find = (props: Property[]): Property | undefined =>
      props.find((p) => p.name === propName || p.aliases?.includes(propName));
    const body = req.body;
    if (body.kind === "properties") {
      const prop = find(body.properties);
      if (prop) return prop;
    }
    if (body.kind === "value" && body.value.kind === "instance_of") {
      const inst = body.value as InstanceOf;
      const prop = find(
        this.getInterfaceProperties(inst.type.name, inst.type.namespace),
      );
      if (prop) return prop;
    }
    if (req.inherits) {
      return find(
        this.getInterfaceProperties(
          req.inherits.type.name,
          req.inherits.type.namespace,
        ),
      );
    }
    return undefined;
  }

  // True for a type alias of a union, which go-es renders as an interface
  // with a `...Variant` setter, like `Duration`.
  isUnionAlias(typeName: TypeName): boolean {
    const def = this.getType(typeName.name, typeName.namespace);
    return (
      def?.kind === "type_alias" &&
      (def as TypeAlias).type.kind === "union_of" &&
      !this.isEnumType(typeName)
    );
  }

  // True for an inline union of scalars with a string member, like
  // `string | float | boolean`, which go-es types as `string`.
  isScalarStringUnion(union: UnionOf): boolean {
    const scalar = (item: ValueOf): "string" | "other" | undefined => {
      if (item.kind !== "instance_of") return undefined;
      const t = (item as InstanceOf).type;
      if (
        this.isStringType(t) ||
        (t.namespace === "_builtins" && t.name === "string")
      ) {
        return "string";
      }
      return this.isNumericType(t) || this.isBooleanType(t)
        ? "other"
        : undefined;
    };
    const kinds = union.items.map(scalar);
    return (
      union.items.length > 1 &&
      kinds.every((k) => k !== undefined) &&
      kinds.includes("string")
    );
  }

  // True when the API response has no body; go-es then exposes only Perform, not Do.
  responseHasNoBody(namespace: string): boolean {
    const resp = this.getType("Response", namespace);
    return (
      resp?.kind === "response" && (resp as Response).body.kind === "no_body"
    );
  }

  getInterfaceProperties(name: string, namespace: string): Property[] {
    let props: Property[] = [];
    const type = this.getType(name, namespace);
    if (type?.kind === "interface") {
      let i = type as Interface;
      props = [...i.properties];
      while (i.inherits) {
        const parent = this.getType(
          i.inherits.type.name,
          i.inherits.type.namespace,
        ) as Interface | undefined;
        if (!parent) break;
        i = parent;
        props = [...props, ...i.properties];
      }
    }
    return props;
  }

  isNumericType(typeName: TypeName): boolean {
    if (typeName.namespace === "_builtins" && typeName.name === "number") {
      return true;
    }
    if (typeName.namespace === "_types" && NUMERIC_TYPES.has(typeName.name)) {
      return true;
    }
    return false;
  }

  isBooleanType(typeName: TypeName): boolean {
    return typeName.namespace === "_builtins" && typeName.name === "boolean";
  }

  numericGoKind(typeName: TypeName): "int" | "int64" | "float64" | undefined {
    if (typeName.namespace === "_builtins" && typeName.name === "number") {
      return "int";
    }
    if (typeName.namespace !== "_types") return undefined;
    const n = typeName.name;
    if (n === "float" || n === "double") return "float64";
    if (n === "long" || n === "ulong") return "int64";
    if (NUMERIC_TYPES.has(n)) return "int";
    return undefined;
  }

  isStringType(typeName: TypeName): boolean {
    if (typeName.namespace === "_builtins" && typeName.name === "string") {
      return true;
    }
    if (
      typeName.namespace === "_types" &&
      STRING_ALIAS_TYPES.has(typeName.name)
    ) {
      return true;
    }
    const type = this.getType(typeName.name, typeName.namespace);
    if (type?.kind === "type_alias") {
      const alias = type as TypeAlias;
      if (alias.type.kind === "instance_of") {
        return this.isStringType((alias.type as InstanceOf).type);
      }
    }
    return false;
  }

  isEnumType(typeName: TypeName): Enum | undefined {
    const type = this.getType(typeName.name, typeName.namespace);
    if (type?.kind === "enum") {
      return type as Enum;
    }
    if (type?.kind === "type_alias") {
      const alias = type as TypeAlias;
      if (alias.type.kind === "instance_of") {
        return this.isEnumType((alias.type as InstanceOf).type);
      }
    }
    return undefined;
  }

  classifyUnion(union: UnionOf): "integer_string" | "any" | null {
    if (union.items.length === 2) {
      const [a, b] = union.items;
      if (
        a.kind === "instance_of" &&
        b.kind === "array_of" &&
        (b as ArrayOf).value.kind === "instance_of" &&
        (a as InstanceOf).type.name ===
          ((b as ArrayOf).value as InstanceOf).type.name
      ) {
        return null;
      }
      if (
        a.kind === "array_of" &&
        b.kind === "instance_of" &&
        (a as ArrayOf).value.kind === "instance_of" &&
        (b as InstanceOf).type.name ===
          ((a as ArrayOf).value as InstanceOf).type.name
      ) {
        return null;
      }

      let hasNumeric = false;
      let hasString = false;
      for (const item of union.items) {
        if (item.kind === "instance_of") {
          const inst = item as InstanceOf;
          if (this.isNumericType(inst.type)) hasNumeric = true;
          if (
            this.isStringType(inst.type) ||
            (inst.type.namespace === "_builtins" && inst.type.name === "string")
          ) {
            hasString = true;
          }
        }
      }
      if (hasNumeric && hasString) return "integer_string";
    }

    if (union.items.length > 1) return "any";
    return null;
  }

  resolveEnum(
    typeName: TypeName,
  ): { enum: Enum; typeName: TypeName } | undefined {
    const direct = this.isEnumType(typeName);
    if (direct) return { enum: direct, typeName };
    const type = this.getType(typeName.name, typeName.namespace);
    if (type?.kind === "type_alias") {
      const alias = (type as TypeAlias).type;
      if (alias.kind === "instance_of") {
        return this.resolveEnum((alias as InstanceOf).type);
      }
      if (alias.kind === "union_of") {
        for (const item of (alias as UnionOf).items) {
          if (item.kind === "instance_of") {
            const r = this.resolveEnum((item as InstanceOf).type);
            if (r) return r;
          }
          if (
            item.kind === "array_of" &&
            (item as ArrayOf).value.kind === "instance_of"
          ) {
            const r = this.resolveEnum(
              ((item as ArrayOf).value as InstanceOf).type,
            );
            if (r) return r;
          }
        }
      }
    }
    return undefined;
  }

  getPathParamOrder(api: string): string[] {
    const endpoint = this.schema.endpoints.find((e) => e.name === api);
    if (!endpoint) return [];
    let best: string[] = [];
    for (const url of endpoint.urls) {
      const params = [...url.path.matchAll(/\{([^}]+)\}/g)].map((m) => m[1]);
      if (params.length > best.length) best = params;
    }
    return best;
  }

  getBehaviorProperties(behaviorNames: string[]): Property[] {
    const props: Property[] = [];
    for (const bName of behaviorNames) {
      for (const type of this.schema.types) {
        if (type.name.name === bName && type.kind === "interface") {
          props.push(...(type as Interface).properties);
        }
      }
    }
    return props;
  }

  isUserDefinedValueBody(name: string, namespace: string): boolean {
    const type = this.getType(name, namespace);
    if (type?.kind === "request") {
      const req = type as Request;
      if (
        req.body.kind === "value" &&
        req.body.value.kind === "user_defined_value"
      ) {
        return true;
      }
    }
    return false;
  }

  getAdditionalPropertyBehavior(
    iface: Interface,
  ): { key: ValueOf; value: ValueOf } | undefined {
    const behavior = iface.behaviors?.find(
      (b) => b.type.name === "AdditionalProperty",
    );
    if (behavior?.generics && behavior.generics.length === 2) {
      return { key: behavior.generics[0], value: behavior.generics[1] };
    }
    return undefined;
  }

  resolveTypeAlias(typeInfo: ValueOf): ValueOf {
    if (typeInfo.kind === "instance_of") {
      const inst = typeInfo as InstanceOf;
      const type = this.getType(inst.type.name, inst.type.namespace);
      if (type?.kind === "type_alias") {
        return (type as TypeAlias).type;
      }
    }
    return typeInfo;
  }
}
