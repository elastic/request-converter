// Converts, compiles and runs the Java examples in batches. Starting a JVM per
// example for each of these steps is what made the Java tests too slow to run.
import { mkdir, readFile, rm, writeFile } from "fs/promises";
import childProcess from "child_process";
import readline from "readline";
import util from "util";
import { parseRequests } from "../../src/parse";
import { javaRequests } from "../../src/exporters/java";

const execFileAsync = util.promisify(childProcess.execFile);

// Set up by `run-java.sh` without arguments.
const JAVA_DIR = "/tmp/java-test";
export const JAVA_JAR =
  process.env.JAVA_ES_REQUEST_CONVERTER_JAR ??
  `${JAVA_DIR}/converter/build/libs/java-request-converter-1.0.0.jar`;
const HELPER_DIR = `${JAVA_DIR}/helper`;
const SRC_DIR = `${JAVA_DIR}/batch/src`;
const CLASSES_DIR = `${JAVA_DIR}/batch/classes`;

export type JavaConversion = { code?: string; error?: string };

// Compiles the helper, which calls the jar's converter in-process.
async function buildHelper(): Promise<void> {
  await mkdir(HELPER_DIR, { recursive: true });
  await execFileAsync("javac", [
    "-cp",
    JAVA_JAR,
    "-d",
    HELPER_DIR,
    `${__dirname}/java/Batch.java`,
  ]);
}

// Converts each source to a complete Java program, in one JVM.
export async function convertJavaBatch(
  sources: Map<string, string>,
  elasticsearchUrl: string,
): Promise<Map<string, JavaConversion>> {
  await buildHelper();
  const inputs: Record<string, string> = {};
  const results = new Map<string, JavaConversion>();
  for (const [id, source] of sources) {
    try {
      inputs[id] = JSON.stringify(javaRequests(await parseRequests(source)));
    } catch (err) {
      results.set(id, { error: String(err) });
    }
  }
  await writeFile(`${JAVA_DIR}/convert-in.json`, JSON.stringify(inputs));
  await execFileAsync(
    "java",
    [
      "-cp",
      `${JAVA_JAR}:${HELPER_DIR}`,
      "Batch",
      "convert",
      `${JAVA_DIR}/convert-in.json`,
      `${JAVA_DIR}/convert-out.json`,
      elasticsearchUrl,
    ],
    { maxBuffer: 64 * 1024 * 1024 },
  );
  const out = JSON.parse(
    await readFile(`${JAVA_DIR}/convert-out.json`, "utf-8"),
  ) as Record<string, JavaConversion>;
  for (const [id, result] of Object.entries(out)) results.set(id, result);
  return results;
}

// Renames the converter's `App` class to `id`, so all examples fit in one package.
export function toBatchClass(code: string, id: string): string {
  if (!code.includes("public class App ")) {
    throw new Error("not a complete Java program");
  }
  return code.replace("public class App ", `public class ${id} `);
}

// Compiles all programs with one javac. A file that doesn't compile is left
// out, and its example falls back to `run-java.sh`, which reports the error.
// Returns the ids that compiled.
export async function compileJavaBatch(
  programs: Map<string, string>,
): Promise<Set<string>> {
  await rm(`${JAVA_DIR}/batch`, { recursive: true, force: true });
  await mkdir(SRC_DIR, { recursive: true });
  const ids = new Set<string>();
  for (const [id, code] of programs) {
    try {
      await writeFile(`${SRC_DIR}/${id}.java`, toBatchClass(code, id));
      ids.add(id);
    } catch {
      // not a complete program: runs through run-java.sh
    }
  }
  // javac stops after 100 errors, so drop the failing files and retry.
  for (;;) {
    await writeFile(
      `${JAVA_DIR}/batch/files`,
      [...ids].map((id) => `${SRC_DIR}/${id}.java`).join("\n"),
    );
    try {
      await execFileAsync(
        "javac",
        [
          "-cp",
          JAVA_JAR,
          "-d",
          CLASSES_DIR,
          "-proc:none",
          "-nowarn",
          "-encoding",
          "UTF-8",
          `@${JAVA_DIR}/batch/files`,
        ],
        { maxBuffer: 64 * 1024 * 1024 },
      );
      return ids;
    } catch (err) {
      const output = String((err as { stderr?: string }).stderr ?? err);
      const failing = new Set(
        [...output.matchAll(/\/(\w+)\.java:\d+: error:/g)].map((m) => m[1]),
      );
      if (failing.size === 0 || ids.size === 0) {
        // shortcut: an error outside the example files disables the batch, and every test compiles on its own
        return new Set();
      }
      for (const id of failing) ids.delete(id);
    }
  }
}

// A JVM that runs compiled examples by id, one at a time.
export class JavaRunner {
  private proc: childProcess.ChildProcessWithoutNullStreams;
  private pending?: (error: string) => void;
  private stdout: string[] = [];

  constructor() {
    this.proc = childProcess.spawn("java", [
      "-cp",
      `${JAVA_JAR}:${HELPER_DIR}:${CLASSES_DIR}`,
      "Batch",
      "run",
    ]);
    readline.createInterface({ input: this.proc.stdout }).on("line", (line) => {
      if (line.startsWith("@@done@@")) {
        this.pending?.(line.slice("@@done@@".length).trim());
        this.pending = undefined;
      } else {
        this.stdout.push(line);
      }
    });
  }

  // Resolves with the example's output, or rejects with `{stderr}` if it threw,
  // like `exec` does for the other languages.
  run(id: string): Promise<{ stdout: string }> {
    this.stdout = [];
    return new Promise((resolve, reject) => {
      this.pending = (error) =>
        error
          ? reject({ stderr: error, stdout: this.stdout.join("\n") })
          : resolve({ stdout: this.stdout.join("\n") });
      this.proc.stdin.write(`${id}\n`);
    });
  }

  stop(): void {
    this.proc.stdin.end();
  }
}
