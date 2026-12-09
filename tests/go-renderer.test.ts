import { GoValueRenderer } from "../src/exporters/go/renderer";
import { RenderContext } from "../src/exporters/go/context";
import { TypeResolver } from "../src/exporters/go/schema";
import { ImportTracker } from "../src/exporters/go/imports";
import { DictionaryOf, Model } from "../src/metamodel";

describe("GoValueRenderer", () => {
  const ctx = () =>
    new RenderContext(
      new TypeResolver({ types: [], endpoints: [] } as unknown as Model),
      new ImportTracker(),
    );
  const builtin = (name: string) => ({
    kind: "instance_of",
    type: { name, namespace: "_builtins" },
  });

  it("renders a map of `string | null` as map[string]string, with null as the zero value", () => {
    const dict = {
      kind: "dictionary_of",
      key: builtin("string"),
      value: { kind: "union_of", items: [builtin("string"), builtin("null")] },
      singleKey: false,
    } as unknown as DictionaryOf;
    const code = new GoValueRenderer().renderGoValue(
      { billing: "Charges", other: null },
      dict,
      ctx(),
    );
    expect(code).toContain("map[string]string{");
    expect(code).toContain(`"billing": "Charges",`);
    expect(code).toContain(`"other": "",`);
  });
});
