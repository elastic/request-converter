// Builds every Go example into one binary, so each test runs `<binary> <id>`
// instead of linking its own program (about 0.4 s per example).
import { existsSync } from "fs";
import { mkdir, rm, writeFile } from "fs/promises";
import childProcess from "child_process";
import util from "util";

const execAsync = util.promisify(childProcess.exec);

// Set up by `run-go.sh` without arguments.
const GO_DIR = "/tmp/go-test";
const BATCH_DIR = `${GO_DIR}/batch`;
export const GO_BATCH_BINARY = `${GO_DIR}/batch-main`;

// Turns a complete Go script into a file of the batch package, with its
// `main` renamed and registered under `id`.
export function toBatchFile(code: string, id: string): string {
  if (!code.includes("\nfunc main() {")) {
    throw new Error("not a complete Go script");
  }
  return (
    code.replace("\nfunc main() {", `\nfunc ${id}() {`) +
    `\nfunc init() { examples["${id}"] = ${id} }\n`
  );
}

// Writes and builds the batch. A file that doesn't compile is left out and
// its example falls back to the per-test build, which reports the error.
// Returns the ids in the binary.
export async function buildGoBatch(
  scripts: Map<string, string>,
): Promise<Set<string>> {
  // Without the module that `run-go.sh` sets up, leave GO_DIR alone: creating
  // it here would make `run-go.sh <file>` skip its setup, and every build fail.
  if (!existsSync(`${GO_DIR}/go.mod`)) return new Set();
  await rm(BATCH_DIR, { recursive: true, force: true });
  await mkdir(BATCH_DIR, { recursive: true });
  await writeFile(
    `${BATCH_DIR}/main.go`,
    `package main

import "os"

var examples = map[string]func(){}

func main() { examples[os.Args[1]]() }
`,
  );
  const ids = new Set<string>();
  for (const [id, code] of scripts) {
    try {
      await writeFile(`${BATCH_DIR}/${id}.go`, toBatchFile(code, id));
      ids.add(id);
    } catch {
      // not a complete script: runs through the per-test build
    }
  }

  // The compiler stops after a few errors, so drop the failing files and retry.
  for (;;) {
    try {
      await execAsync(
        `go build -ldflags="-s -w" -o ${GO_BATCH_BINARY} ./batch`,
        {
          cwd: GO_DIR,
          maxBuffer: 64 * 1024 * 1024,
        },
      );
      return ids;
    } catch (err) {
      const output = String((err as { stderr?: string }).stderr ?? err);
      const failing = new Set(
        [...output.matchAll(/batch\/(\w+)\.go:\d+/g)].map((m) => m[1]),
      );
      failing.delete("main");
      if (failing.size === 0) {
        // shortcut: an error outside the example files disables the batch, and every test builds on its own
        console.warn(
          `Go batch build failed, building each test on its own:\n${output}`,
        );
        return new Set();
      }
      for (const id of failing) {
        ids.delete(id);
        await rm(`${BATCH_DIR}/${id}.go`);
      }
    }
  }
}
