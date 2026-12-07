import { toBatchFile } from "./integration/go-batch";

describe("toBatchFile", () => {
  it("renames main and registers it under the id", () => {
    const code = `package main

import "log"

func main() {
	log.Print("x")
}
`;
    const out = toBatchFile(code, "example7");
    expect(out).toContain("\nfunc example7() {\n");
    expect(out).not.toContain("func main()");
    expect(out).toContain(`func init() { examples["example7"] = example7 }`);
  });

  it("rejects code that isn't a complete script", () => {
    expect(() => toBatchFile(`res, err := es.Info()`, "example1")).toThrow();
  });
});
