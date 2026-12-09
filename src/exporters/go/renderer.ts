import {
  ValueOf,
  InstanceOf,
  ArrayOf,
  DictionaryOf,
  UnionOf,
  Interface,
  Property,
  Enum,
  TypeAlias,
  TypeName,
  InternalTag,
  LiteralValue,
} from "../../metamodel";
import { RenderContext } from "./context";
import { escapeGoString as goEscape } from "./escape";
import {
  toPascalCase,
  resolveGoFieldName,
  goTypeName,
  enumMemberName,
  enumPackageName,
} from "./naming";

export class GoValueRenderer {
  renderGoValue(
    value: unknown,
    typeInfo: ValueOf,
    ctx: RenderContext,
    prop?: Property,
  ): string {
    if (value === null) {
      return "nil";
    }

    switch (typeInfo.kind) {
      case "instance_of":
        return this.renderInstanceOf(value, typeInfo as InstanceOf, ctx, prop);
      case "dictionary_of":
        return this.renderDictionaryOf(value, typeInfo as DictionaryOf, ctx);
      case "array_of":
        return this.renderArrayOf(value, typeInfo as ArrayOf, ctx);
      case "union_of":
        return this.renderUnionOf(value, typeInfo as UnionOf, ctx, prop);
      case "user_defined_value":
        return this.renderRawMessage(value, ctx);
      case "literal_value":
        return JSON.stringify(value);
      default:
        return this.renderLiteralValue(value, ctx);
    }
  }

  // Expand a flattened key (`index.number_of_replicas`) into a nested object when its head is a property; leave literal-property keys untouched.
  private expandDottedKeys(
    obj: Record<string, unknown>,
    properties: Property[],
  ): Record<string, unknown> {
    const isProp = (name: string): boolean =>
      properties.some((p) => p.name === name || p.aliases?.includes(name));
    const out: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(obj)) {
      const dot = key.indexOf(".");
      if (dot > 0 && !isProp(key) && isProp(key.slice(0, dot))) {
        const head = key.slice(0, dot);
        const tail = key.slice(dot + 1);
        const existing =
          typeof out[head] === "object" &&
          out[head] !== null &&
          !Array.isArray(out[head])
            ? (out[head] as Record<string, unknown>)
            : {};
        out[head] = { ...existing, [tail]: value };
      } else {
        out[key] = value;
      }
    }
    return out;
  }

  renderStructFields(
    obj: Record<string, unknown>,
    properties: Property[],
    ctx: RenderContext,
  ): string {
    obj = this.expandDottedKeys(obj, properties);
    const lines: string[] = [];
    for (const [key, value] of Object.entries(obj)) {
      const prop = properties.find(
        (p) => p.name === key || p.aliases?.includes(key),
      );
      const fieldName = resolveGoFieldName(key, properties);
      if (!prop) {
        lines.push(
          `${ctx.indent()}${fieldName}: ${this.renderLiteralValue(
            value,
            ctx,
          )},`,
        );
        continue;
      }
      lines.push(
        `${ctx.indent()}${fieldName}: ${this.renderGoValue(
          value,
          prop.type,
          ctx,
          prop,
        )},`,
      );
    }
    return lines.join("\n");
  }

  renderLiteralValue(value: unknown, ctx: RenderContext): string {
    if (value === null) return "nil";
    if (typeof value === "string") return `"${this.escapeGoString(value)}"`;
    if (typeof value === "number") return String(value);
    if (typeof value === "boolean") return String(value);
    if (Array.isArray(value)) {
      if (value.length === 0) return "[]interface{}{}";
      const nested = ctx.nested();
      const elements = value.map(
        (item) => `${nested.indent()}${this.renderLiteralValue(item, nested)},`,
      );
      return `[]interface{}{\n${elements.join("\n")}\n${ctx.indent()}}`;
    }
    if (typeof value === "object") {
      const obj = value as Record<string, unknown>;
      const entries = Object.entries(obj);
      if (entries.length === 0) return `map[string]interface{}{}`;
      const nested = ctx.nested();
      const lines = entries.map(
        ([k, v]) =>
          `${nested.indent()}"${this.escapeGoString(
            k,
          )}": ${this.renderLiteralValue(v, nested)},`,
      );
      return `map[string]interface{}{\n${lines.join("\n")}\n${ctx.indent()}}`;
    }
    return String(value);
  }

  goTypeString(typeInfo: ValueOf, ctx: RenderContext): string {
    switch (typeInfo.kind) {
      case "instance_of": {
        const inst = typeInfo as InstanceOf;
        if (inst.type.namespace === "_builtins") {
          switch (inst.type.name) {
            case "string":
              return "string";
            case "boolean":
              return "bool";
            case "number":
              return "int";
            case "null":
              return "interface{}";
          }
        }
        const numKind = ctx.resolver.numericGoKind(inst.type);
        if (numKind === "float64") {
          ctx.imports.addTypes();
          return "types.Float64";
        }
        if (numKind === "float32") return "float32";
        if (numKind === "int64") return "int64";
        if (numKind === "int") return "int";
        if (ctx.resolver.isStringType(inst.type)) return "string";
        const enumType = ctx.resolver.isEnumType(inst.type);
        if (enumType) {
          const enumPkg = enumPackageName(inst.type);
          ctx.imports.addEnumPackage(inst.type);
          return `${enumPkg}.${toPascalCase(inst.type.name)}`;
        }
        const typeDef = ctx.resolver.getType(
          inst.type.name,
          inst.type.namespace,
        );
        if (typeDef?.kind === "interface") {
          ctx.imports.addTypes();
          return `types.${goTypeName(inst.type)}`;
        }
        if (typeDef?.kind === "type_alias") {
          const alias = typeDef as TypeAlias;
          if (alias.type.kind === "union_of") {
            const classification = ctx.resolver.classifyUnion(
              alias.type as UnionOf,
            );
            if (classification === "any") {
              ctx.imports.addTypes();
              return `types.${goTypeName(inst.type)}`;
            }
            if (classification === "integer_string") {
              return "string";
            }
          }
        }
        const resolved = ctx.resolver.resolveTypeAlias(typeInfo);
        if (resolved !== typeInfo) {
          return this.goTypeString(resolved, ctx);
        }
        ctx.imports.addTypes();
        return `types.${goTypeName(inst.type)}`;
      }
      case "dictionary_of": {
        const dict = typeInfo as DictionaryOf;
        const keyType = this.goTypeString(dict.key, ctx);
        const valueType = this.goTypeString(dict.value, ctx);
        return `map[${keyType}]${valueType}`;
      }
      case "array_of": {
        const arr = typeInfo as ArrayOf;
        const elemType = this.goTypeString(arr.value, ctx);
        return `[]${elemType}`;
      }
      case "union_of": {
        const union = typeInfo as UnionOf;
        if (union.items.length === 0) return "interface{}";
        // go-es types `T | null` as T (a pointer when it is a struct field).
        const nonNull = this.nonNullItem(union);
        if (nonNull) return this.goTypeString(nonNull, ctx);
        const classification = ctx.resolver.classifyUnion(union);
        if (classification === "integer_string") return "string";
        if (classification === "any") return "interface{}";
        if (union.items.length === 2) {
          const arr = union.items.find((i) => i.kind === "array_of") as
            | ArrayOf
            | undefined;
          const inst = union.items.find((i) => i.kind === "instance_of") as
            | InstanceOf
            | undefined;
          if (
            arr &&
            inst &&
            arr.value.kind === "instance_of" &&
            (arr.value as InstanceOf).type.name === inst.type.name
          ) {
            return `[]${this.goTypeString(arr.value, ctx)}`;
          }
        }
        return this.goTypeString(union.items[0], ctx);
      }
      case "user_defined_value":
        ctx.imports.add("encoding/json");
        return "json.RawMessage";
      default:
        return "interface{}";
    }
  }

  toGoNumber(value: unknown): number {
    if (typeof value === "number") return value;
    if (typeof value === "string") return parseInt(value, 10) || 0;
    return 0;
  }

  toGoFloat(value: unknown): number {
    if (typeof value === "number") return value;
    if (typeof value === "string") return parseFloat(value) || 0;
    return 0;
  }

  renderRawMessage(value: unknown, ctx: RenderContext): string {
    ctx.imports.add("encoding/json");
    return `json.RawMessage(${JSON.stringify(JSON.stringify(value))})`;
  }

  escapeGoString(s: string): string {
    return goEscape(s);
  }

  private renderInstanceOf(
    value: unknown,
    typeInfo: InstanceOf,
    ctx: RenderContext,
    prop?: Property,
  ): string {
    const { name, namespace } = typeInfo.type;

    if (namespace === "_builtins") {
      return this.renderBuiltin(value, name, ctx, prop);
    }

    const numKind = ctx.resolver.numericGoKind(typeInfo.type);
    if (numKind) {
      const optional = prop != undefined && !prop.required;
      if (numKind === "float64" || numKind === "float32") {
        const n = this.toGoFloat(value);
        if (optional) {
          ctx.imports.addSome();
          return numKind === "float32"
            ? `some.Float32(${n})`
            : `some.Float64(${n})`;
        }
        return String(n);
      }
      const n = this.toGoNumber(value);
      if (optional) {
        ctx.imports.addSome();
        return numKind === "int64" ? `some.Int64(${n})` : `some.Int(${n})`;
      }
      return String(n);
    }

    if (ctx.resolver.isStringType(typeInfo.type)) {
      const str =
        typeof value === "string" ? this.escapeGoString(value) : String(value);
      if (prop && !prop.required) {
        ctx.imports.addSome();
        return `some.String("${str}")`;
      }
      return `"${str}"`;
    }

    // Resolve any alias first so a union alias (e.g. ExpandWildcards =
    // ExpandWildcard | ExpandWildcard[]) is handled as a union rather than being
    // stringified by the enum path, which mishandles arrays and `any` unions.
    const resolved = ctx.resolver.resolveTypeAlias(typeInfo);
    if (resolved !== typeInfo && resolved.kind === "union_of") {
      const classification = ctx.resolver.classifyUnion(resolved as UnionOf);
      if (classification === "integer_string") {
        const strValue = String(value);
        if (prop && !prop.required) {
          ctx.imports.addSome();
          return `some.String("${this.escapeGoString(strValue)}")`;
        }
        return `"${this.escapeGoString(strValue)}"`;
      }
      const tagged = this.taggedVariant(value, typeInfo.type, ctx);
      if (tagged) return this.renderGoValue(value, tagged, ctx);
      // A named union alias is an `any` interface in go-es, so render its
      // natural form rather than collapsing a single value into a slice.
      return this.renderUnionOf(value, resolved as UnionOf, ctx, prop, true);
    }

    const resolvedEnum = ctx.resolver.resolveEnum(typeInfo.type);
    if (resolvedEnum) {
      return this.renderEnumValue(
        value,
        resolvedEnum.typeName,
        resolvedEnum.enum,
        ctx,
        prop,
      );
    }

    if (resolved !== typeInfo) {
      return this.renderGoValue(value, resolved, ctx, prop);
    }

    const typeDef = ctx.resolver.getType(name, namespace);
    if (!typeDef) {
      return this.renderLiteralValue(value, ctx);
    }

    if (typeDef.kind === "interface") {
      const iface = typeDef as Interface;
      if (
        typeof value === "object" &&
        value !== null &&
        !Array.isArray(value)
      ) {
        const usePointer = prop && !prop.required;
        const prefix = usePointer ? "&" : "";
        if (
          iface.variants?.kind === "container" ||
          ctx.resolver.getAdditionalPropertyBehavior(iface) !== undefined
        ) {
          return this.renderContainerVariant(
            value as Record<string, unknown>,
            iface,
            ctx,
            prefix,
          );
        }
        const props = ctx.resolver.getInterfaceProperties(name, namespace);
        const goName = goTypeName(typeInfo.type);
        ctx.imports.addTypes();
        const nested = ctx.nested();
        const fields = this.renderStructFields(
          value as Record<string, unknown>,
          props,
          nested,
        );
        if (!fields.trim()) {
          return `${prefix}types.${goName}{}`;
        }
        return `${prefix}types.${goName}{\n${fields}\n${ctx.indent()}}`;
      }
      if (
        typeof value === "string" ||
        typeof value === "number" ||
        typeof value === "boolean"
      ) {
        if (iface.shortcutProperty) {
          const shortcutProp = ctx.resolver
            .getInterfaceProperties(name, namespace)
            .find((p) => p.name === iface.shortcutProperty);
          if (shortcutProp) {
            const goName = goTypeName(typeInfo.type);
            const fieldName = resolveGoFieldName(
              iface.shortcutProperty,
              ctx.resolver.getInterfaceProperties(name, namespace),
            );
            const nested = ctx.nested();
            const renderedVal = this.renderGoValue(
              value,
              shortcutProp.type,
              nested,
              shortcutProp,
            );
            ctx.imports.addTypes();
            const prefix = prop && !prop.required ? "&" : "";
            return `${prefix}types.${goName}{${fieldName}: ${renderedVal}}`;
          }
        }
        return this.renderLiteralValue(value, ctx);
      }
    }

    return this.renderLiteralValue(value, ctx);
  }

  private renderBuiltin(
    value: unknown,
    name: string,
    ctx: RenderContext,
    prop?: Property,
  ): string {
    const optional = prop != undefined && !prop.required;
    switch (name) {
      case "string": {
        const str =
          typeof value === "string"
            ? this.escapeGoString(value)
            : String(value);
        if (optional) {
          ctx.imports.addSome();
          return `some.String("${str}")`;
        }
        return `"${str}"`;
      }
      case "boolean":
        if (optional) {
          ctx.imports.addSome();
          return `some.Bool(${!!value})`;
        }
        return String(!!value);
      case "number":
        if (optional) {
          ctx.imports.addSome();
          return `some.Int(${this.toGoNumber(value)})`;
        }
        return String(value);
      case "null":
        return "nil";
      default:
        return this.renderLiteralValue(value, ctx);
    }
  }

  private renderContainerVariant(
    obj: Record<string, unknown>,
    iface: Interface,
    ctx: RenderContext,
    prefix: string,
  ): string {
    const props = ctx.resolver.getInterfaceProperties(
      iface.name.name,
      iface.name.namespace,
    );
    const goName = goTypeName(iface.name);
    ctx.imports.addTypes();

    const additionalProp = ctx.resolver.getAdditionalPropertyBehavior(iface);

    const knownEntries: Record<string, unknown> = {};
    const additionalEntries: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(obj)) {
      const isKnown = props.some(
        (p) => p.name === key || p.aliases?.includes(key),
      );
      if (isKnown) {
        knownEntries[key] = value;
      } else if (additionalProp) {
        additionalEntries[key] = value;
      } else {
        knownEntries[key] = value;
      }
    }

    const nested = ctx.nested();
    const lines: string[] = [];

    const knownFields = this.renderStructFields(knownEntries, props, nested);
    if (knownFields.trim()) {
      lines.push(knownFields);
    }

    if (additionalProp && Object.keys(additionalEntries).length > 0) {
      const keyType = this.goTypeString(additionalProp.key, ctx);
      const valueType = this.goTypeString(additionalProp.value, ctx);
      const mapNested = nested.nested();
      const mapEntries: string[] = [];
      for (const [k, v] of Object.entries(additionalEntries)) {
        const renderedValue = this.renderGoValue(
          v,
          additionalProp.value,
          mapNested,
        );
        mapEntries.push(
          `${mapNested.indent()}"${this.escapeGoString(k)}": ${renderedValue},`,
        );
      }
      const mapLiteral = `map[${keyType}]${valueType}{\n${mapEntries.join(
        "\n",
      )}\n${nested.indent()}}`;
      lines.push(`${nested.indent()}${goName}: ${mapLiteral},`);
    }

    if (lines.length === 0) {
      return `${prefix}types.${goName}{}`;
    }
    return `${prefix}types.${goName}{\n${lines.join("\n")}\n${ctx.indent()}}`;
  }

  // The other member of a `T | null` union.
  private nonNullItem(union: UnionOf): ValueOf | undefined {
    const isNull = (i: ValueOf) =>
      i.kind === "instance_of" &&
      (i as InstanceOf).type.namespace === "_builtins" &&
      (i as InstanceOf).type.name === "null";
    const others = union.items.filter((i) => !isNull(i));
    return others.length === 1 && others.length < union.items.length
      ? others[0]
      : undefined;
  }

  private zeroValue(goType: string): string {
    if (goType === "string") return `""`;
    if (goType === "bool") return "false";
    if (/^(u?int\d*|float32|types\.Float64)$/.test(goType)) return "0";
    return "nil";
  }

  private renderDictionaryOf(
    value: unknown,
    typeInfo: DictionaryOf,
    ctx: RenderContext,
  ): string {
    if (typeof value !== "object" || value === null || Array.isArray(value)) {
      return this.renderLiteralValue(value, ctx);
    }

    const obj = value as Record<string, unknown>;
    const keyType = this.goTypeString(typeInfo.key, ctx);
    const valueType = this.goTypeString(typeInfo.value, ctx);

    const nested = ctx.nested();
    const entries: string[] = [];
    // A `T | null` map value is a T in go-es, which can't hold null: a null
    // becomes T's zero value, the closest request the Go client can send.
    const nonNull =
      typeInfo.value.kind === "union_of"
        ? this.nonNullItem(typeInfo.value as UnionOf)
        : undefined;
    for (const [k, v] of Object.entries(obj)) {
      const renderedValue =
        v === null && nonNull
          ? this.zeroValue(this.goTypeString(nonNull, ctx))
          : this.renderGoValue(v, typeInfo.value, nested);
      entries.push(
        `${nested.indent()}"${this.escapeGoString(k)}": ${renderedValue},`,
      );
    }

    if (entries.length === 0) {
      return `map[${keyType}]${valueType}{}`;
    }
    return `map[${keyType}]${valueType}{\n${entries.join(
      "\n",
    )}\n${ctx.indent()}}`;
  }

  private renderArrayOf(
    value: unknown,
    typeInfo: ArrayOf,
    ctx: RenderContext,
  ): string {
    if (!Array.isArray(value)) {
      const singleElemType = this.goTypeString(typeInfo.value, ctx);
      return `[]${singleElemType}{${this.renderGoValue(
        value,
        typeInfo.value,
        ctx,
      )}}`;
    }

    const elemType = this.goTypeString(typeInfo.value, ctx);
    const nested = ctx.nested();
    const elements: string[] = [];
    for (const item of value) {
      elements.push(
        `${nested.indent()}${this.renderGoValue(
          item,
          typeInfo.value,
          nested,
        )},`,
      );
    }

    if (elements.length === 0) {
      return `[]${elemType}{}`;
    }
    return `[]${elemType}{\n${elements.join("\n")}\n${ctx.indent()}}`;
  }

  // The member of an internally tagged union alias (e.g. mapping `Property`,
  // tagged by `type`) that an object value selects, falling back to the
  // default tag when the value has none.
  private taggedVariant(
    value: unknown,
    aliasName: TypeName,
    ctx: RenderContext,
  ): InstanceOf | undefined {
    if (typeof value !== "object" || value === null || Array.isArray(value)) {
      return undefined;
    }
    const alias = ctx.resolver.getType(aliasName.name, aliasName.namespace);
    if (
      alias?.kind !== "type_alias" ||
      (alias as TypeAlias).variants?.kind !== "internal_tag" ||
      (alias as TypeAlias).type.kind !== "union_of"
    ) {
      return undefined;
    }
    const { tag, defaultTag } = (alias as TypeAlias).variants as InternalTag;
    const tagValue = (value as Record<string, unknown>)[tag] ?? defaultTag;
    for (const item of ((alias as TypeAlias).type as UnionOf).items) {
      if (item.kind !== "instance_of") continue;
      const inst = item as InstanceOf;
      const def = ctx.resolver.getType(inst.type.name, inst.type.namespace);
      const tagProp = (def as Interface | undefined)?.properties?.find(
        (p) => p.name === tag,
      );
      if (
        tagProp?.type.kind === "literal_value" &&
        (tagProp.type as LiteralValue).value === tagValue
      ) {
        return inst;
      }
    }
    return undefined;
  }

  private renderUnionOf(
    value: unknown,
    typeInfo: UnionOf,
    ctx: RenderContext,
    prop?: Property,
    fromAlias = false,
  ): string {
    const classification = ctx.resolver.classifyUnion(typeInfo);
    if (classification === "integer_string") {
      const strValue = String(value);
      if (prop && !prop.required) {
        ctx.imports.addSome();
        return `some.String("${this.escapeGoString(strValue)}")`;
      }
      return `"${this.escapeGoString(strValue)}"`;
    }

    if (typeInfo.items.length === 2) {
      const [a, b] = typeInfo.items;
      const arrayItem =
        a.kind === "array_of"
          ? (a as ArrayOf)
          : b.kind === "array_of"
          ? (b as ArrayOf)
          : undefined;
      const instItem =
        a.kind === "instance_of"
          ? (a as InstanceOf)
          : b.kind === "instance_of"
          ? (b as InstanceOf)
          : undefined;
      if (
        arrayItem &&
        instItem &&
        arrayItem.value.kind === "instance_of" &&
        (arrayItem.value as InstanceOf).type.name === instItem.type.name
      ) {
        return this.renderArrayOf(value, arrayItem, ctx);
      }
      // An inline `Dict | Dict[]` union collapses to `[]map[...]` in go-es; a
      // single dict value is wrapped in a slice by renderArrayOf. Named alias
      // unions are `any` interfaces, so their natural form is kept.
      const dictItem =
        a.kind === "dictionary_of"
          ? a
          : b.kind === "dictionary_of"
          ? b
          : undefined;
      if (
        !fromAlias &&
        arrayItem &&
        dictItem &&
        arrayItem.value.kind === "dictionary_of"
      ) {
        return this.renderArrayOf(value, arrayItem, ctx);
      }
    }

    // A nullable scalar (e.g. `string | null`) maps to a pointer field in
    // go-es, so `prop` is passed through to keep optionality (some.*). Unions
    // with an object member map to an interface, where a bare value is wanted.
    const nonNull = typeInfo.items.filter(
      (it) =>
        !(
          it.kind === "instance_of" &&
          (it as InstanceOf).type.namespace === "_builtins" &&
          (it as InstanceOf).type.name === "null"
        ),
    );
    const scalarNullable =
      nonNull.length > 0 &&
      nonNull.every(
        (it) =>
          it.kind === "instance_of" &&
          (ctx.resolver.isStringType((it as InstanceOf).type) ||
            ctx.resolver.isNumericType((it as InstanceOf).type) ||
            ctx.resolver.isBooleanType((it as InstanceOf).type)),
      );
    const scalarProp = scalarNullable ? prop : undefined;

    for (const item of typeInfo.items) {
      if (item.kind === "instance_of") {
        const inst = item as InstanceOf;
        if (typeof value === "string" && ctx.resolver.isStringType(inst.type)) {
          return this.renderGoValue(value, item, ctx, scalarProp);
        }
        if (
          typeof value === "number" &&
          ctx.resolver.isNumericType(inst.type)
        ) {
          return this.renderGoValue(value, item, ctx, scalarProp);
        }
        if (
          typeof value === "boolean" &&
          ctx.resolver.isBooleanType(inst.type)
        ) {
          return this.renderGoValue(value, item, ctx, scalarProp);
        }
        if (
          typeof value === "object" &&
          value !== null &&
          !Array.isArray(value)
        ) {
          const typeDef = ctx.resolver.getType(
            inst.type.name,
            inst.type.namespace,
          );
          if (typeDef?.kind === "interface") {
            return this.renderGoValue(value, item, ctx);
          }
        }
      }
      if (item.kind === "array_of" && Array.isArray(value)) {
        return this.renderArrayOf(value, item as ArrayOf, ctx);
      }
    }

    return this.renderLiteralValue(value, ctx);
  }

  private renderEnumValue(
    value: unknown,
    typeName: TypeName,
    enumType: Enum,
    ctx: RenderContext,
    prop?: Property,
  ): string {
    const strValue = String(value);
    const member = enumType.members.find(
      (m) =>
        m.name === strValue ||
        m.aliases?.includes(strValue) ||
        m.name.toLowerCase() === strValue.toLowerCase(),
    );
    ctx.imports.addEnumPackage(typeName);
    const enumPkg = enumPackageName(typeName);
    const prefix = prop && !prop.required ? "&" : "";
    if (member) {
      return `${prefix}${enumPkg}.${enumMemberName(member.name)}`;
    }
    // Open-enum custom value: go-es enums are structs, so an unknown value is
    // built as pkg.EnumType{"value"} rather than a bare string.
    return `${prefix}${enumPkg}.${toPascalCase(
      typeName.name,
    )}{"${this.escapeGoString(strValue)}"}`;
  }
}
