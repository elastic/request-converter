import { Property, TypeName } from "../../metamodel";
import { GO_TYPE_RENAMES } from "./constants";

export function toPascalCase(name: string): string {
  // Split on `_`, `-` and `.` so dotted/hyphenated keys map to one Go identifier.
  return name
    .split(/[._-]/)
    .map((part) => {
      if (part.length === 0) return "";
      return part.charAt(0).toUpperCase() + part.slice(1);
    })
    .join("");
}

// Builder method name for a query/path parameter. go-elasticsearch appends a
// trailing underscore to params whose spec name starts with `_`
// (e.g. `_source_includes` -> `SourceIncludes_`).
export function paramSetterName(name: string): string {
  if (name.startsWith("_")) {
    return toPascalCase(name.slice(1)) + "_";
  }
  return toPascalCase(name);
}

const GO_KEYWORDS = new Set(
  "break case chan const continue default defer else fallthrough for func go goto if import interface map package range return select struct switch type var".split(
    " ",
  ),
);

// The enums package of an enum type, with a trailing underscore for Go
// keywords as in go-es (e.g. `type_`).
export function enumPackageName(typeName: TypeName): string {
  const name = typeName.name.toLowerCase();
  return GO_KEYWORDS.has(name) ? `${name}_` : name;
}

export function enumMemberName(name: string): string {
  const joined = name.replace(/[_.]/g, "");
  if (joined.length === 0) return "";
  return joined.charAt(0).toUpperCase() + joined.slice(1);
}

export function apiToGoMethod(api: string): {
  subclient: string;
  method: string;
} {
  const parts = api.split(".");
  if (parts.length === 1) {
    return { subclient: "", method: toPascalCase(parts[0]) };
  }
  const method = toPascalCase(parts[parts.length - 1]);
  const subclient = parts
    .slice(0, -1)
    .map((p) => toPascalCase(p))
    .join(".");
  return { subclient, method };
}

export function resolveGoFieldName(name: string, props?: Property[]): string {
  if (props) {
    for (const prop of props) {
      if (prop.name === name || prop.aliases?.includes(name)) {
        if (prop.codegenName != undefined) {
          return toPascalCase(prop.codegenName);
        }
        const canonical = prop.name;
        if (canonical.startsWith("_")) {
          return toPascalCase(canonical.slice(1)) + "_";
        }
        return toPascalCase(canonical);
      }
    }
  }
  if (name.startsWith("_")) {
    return toPascalCase(name.slice(1)) + "_";
  }
  return toPascalCase(name);
}

export function goTypeName(typeName: TypeName): string {
  const nsMap = GO_TYPE_RENAMES[typeName.namespace];
  if (nsMap) {
    const renamed = nsMap[typeName.name];
    if (renamed) return renamed;
  }
  return toPascalCase(typeName.name);
}

export function indent(depth: number): string {
  return "    ".repeat(depth);
}
