import childProcess, { ChildProcess } from "child_process";
import path from "path";
import {
  convertRequests,
  listFormats,
  FormatExporter,
  ConvertOptions,
  ExternalExporter,
  SubprocessExporter,
  WebExporter,
  UnsupportedEndpointError,
} from "../src/convert";
import { ParsedRequest } from "../src/parse";
import wasmRust from "./wasm/wasm-simple/pkg/wasm_simple";

const devConsoleScript = `GET /

POST /my-index/_search?from=40&size=20
{
  "query": {
    "term": {
      "user.id": "kimchy's"
    }
  }
}`;

const devConsoleBulkScript = `POST _bulk
{ "index" : { "_index" : "test", "_id" : "1" } }
{ "field1" : "value1" }
{ "delete" : { "_index" : "test", "_id" : "2" } }
{ "create" : { "_index" : "test", "_id" : "3" } }
{ "field1" : "value3" }
{ "update" : {"_id" : "1", "_index" : "test"} }
{ "doc" : {"field2" : "value2"} }`;

const kibanaScript = `GET /

GET kbn:/api/saved_objects/_find?type=dashboard`;

describe("convert", () => {
  it("checks for curl", async () => {
    expect(
      await convertRequests(devConsoleScript, "curl", {
        checkOnly: true,
      }),
    ).toBeTruthy();
    expect(
      await convertRequests(kibanaScript, "curl", {
        checkOnly: true,
      }),
    ).toBeTruthy();
  });

  it("checks for python", async () => {
    expect(
      await convertRequests(devConsoleScript, "python", {
        checkOnly: true,
      }),
    ).toBeTruthy();
    expect(
      await convertRequests(kibanaScript, "python", {
        checkOnly: true,
      }),
    ).toBeFalsy();
  });

  it("checks for javascript", async () => {
    expect(
      await convertRequests(devConsoleScript, "javascript", {
        checkOnly: true,
      }),
    ).toBeTruthy();
    expect(
      await convertRequests(kibanaScript, "javascript", {
        checkOnly: true,
      }),
    ).toBeFalsy();
  });

  it("checks for php", async () => {
    expect(
      await convertRequests(devConsoleScript, "php", {
        checkOnly: true,
      }),
    ).toBeTruthy();
    expect(
      await convertRequests(kibanaScript, "php", {
        checkOnly: true,
      }),
    ).toBeFalsy();
  });

  it("checks for ruby", async () => {
    expect(
      await convertRequests(devConsoleScript, "ruby", {
        checkOnly: true,
      }),
    ).toBeTruthy();
    expect(
      await convertRequests(kibanaScript, "ruby", {
        checkOnly: true,
      }),
    ).toBeFalsy();
  });

  it("errors for unknown language", async () => {
    expect(
      async () =>
        await convertRequests(devConsoleScript, "perl", {
          checkOnly: true,
        }),
    ).rejects.toThrowError("Invalid output format");
  });

  it("converts to curl", async () => {
    expect(
      await convertRequests(devConsoleScript, "curl", {
        elasticsearchUrl: "http://localhost:9876",
      }),
    ).toEqual(
      'curl -X GET -H "Authorization: ApiKey $ELASTIC_API_KEY" "http://localhost:9876/"\ncurl -X POST -H "Authorization: ApiKey $ELASTIC_API_KEY" -H "Content-Type: application/json" -d \'{"query":{"term":{"user.id":"kimchy\'"\'"\'s"}}}\' "http://localhost:9876/my-index/_search?from=40&size=20"\n',
    );
  });

  it("converts to curl without URL", async () => {
    expect(await convertRequests(devConsoleScript, "curl", {})).toEqual(
      'curl -X GET -H "Authorization: ApiKey $ELASTIC_API_KEY" "$ELASTICSEARCH_URL/"\ncurl -X POST -H "Authorization: ApiKey $ELASTIC_API_KEY" -H "Content-Type: application/json" -d \'{"query":{"term":{"user.id":"kimchy\'"\'"\'s"}}}\' "$ELASTICSEARCH_URL/my-index/_search?from=40&size=20"\n',
    );
  });

  it("converts to curl on Windows", async () => {
    expect(
      await convertRequests(devConsoleScript, "curl", {
        elasticsearchUrl: "http://localhost:9876",
        windows: true,
      }),
    ).toEqual(
      'curl -X GET -H "Authorization: ApiKey $Env:ELASTIC_API_KEY" "http://localhost:9876/"\ncurl -X POST -H "Authorization: ApiKey $Env:ELASTIC_API_KEY" -H "Content-Type: application/json" -d \'{"query":{"term":{"user.id":"kimchy\'\'s"}}}\' "http://localhost:9876/my-index/_search?from=40&size=20"\n',
    );
  });

  it("converts to curl on Windows without URL", async () => {
    expect(
      await convertRequests(devConsoleScript, "curl", {
        windows: true,
      }),
    ).toEqual(
      'curl -X GET -H "Authorization: ApiKey $Env:ELASTIC_API_KEY" "$Env:ELASTICSEARCH_URL/"\ncurl -X POST -H "Authorization: ApiKey $Env:ELASTIC_API_KEY" -H "Content-Type: application/json" -d \'{"query":{"term":{"user.id":"kimchy\'\'s"}}}\' "$Env:ELASTICSEARCH_URL/my-index/_search?from=40&size=20"\n',
    );
  });

  it("converts a bulk request to curl", async () => {
    expect(
      await convertRequests(devConsoleBulkScript, "curl", {
        elasticsearchUrl: "http://localhost:9876",
      }),
    ).toEqual(
      `curl -X POST -H "Authorization: ApiKey $ELASTIC_API_KEY" -H "Content-Type: application/x-ndjson" -d $'{"index":{"_index":"test","_id":"1"}}\\n{"field1":"value1"}\\n{"delete":{"_index":"test","_id":"2"}}\\n{"create":{"_index":"test","_id":"3"}}\\n{"field1":"value3"}\\n{"update":{"_id":"1","_index":"test"}}\\n{"doc":{"field2":"value2"}}\\n' "http://localhost:9876/_bulk"\n`,
    );
  });

  it("converts a bulk request to curl on Windows", async () => {
    expect(
      await convertRequests(devConsoleBulkScript, "curl", {
        elasticsearchUrl: "http://localhost:9876",
        windows: true,
      }),
    ).toEqual(
      `curl -X POST -H "Authorization: ApiKey $Env:ELASTIC_API_KEY" -H "Content-Type: application/x-ndjson" -d "{""index"":{""_index"":""test"",""_id"":""1""}}\`n{""field1"":""value1""}\`n{""delete"":{""_index"":""test"",""_id"":""2""}}\`n{""create"":{""_index"":""test"",""_id"":""3""}}\`n{""field1"":""value3""}\`n{""update"":{""_id"":""1"",""_index"":""test""}}\`n{""doc"":{""field2"":""value2""}}\`n" "http://localhost:9876/_bulk"\n`,
    );
  });

  it("converts Kibana to curl", async () => {
    expect(
      await convertRequests(kibanaScript, "curl", {
        elasticsearchUrl: "http://localhost:9876",
        otherUrls: { kbn: "http://localhost:5601" },
      }),
    ).toEqual(
      'curl -X GET -H "Authorization: ApiKey $ELASTIC_API_KEY" "http://localhost:9876/"\ncurl -X GET -H "Authorization: ApiKey $ELASTIC_API_KEY" "http://localhost:5601/api/saved_objects/_find?type=dashboard"\n',
    );
  });

  it("converts to python", async () => {
    expect(await convertRequests(devConsoleScript, "python", {})).toEqual(
      `resp = client.info()

resp1 = client.search(
    index="my-index",
    from_="40",
    size="20",
    query={
        "term": {
            "user.id": "kimchy's"
        }
    },
)

`,
    );
  });

  it("converts to python and prints the response", async () => {
    expect(
      await convertRequests(devConsoleScript, "python", {
        printResponse: true,
      }),
    ).toEqual(
      `resp = client.info()
print(resp)

resp1 = client.search(
    index="my-index",
    from_="40",
    size="20",
    query={
        "term": {
            "user.id": "kimchy's"
        }
    },
)
print(resp1)

`,
    );
  });

  it("converts to a complete python script", async () => {
    expect(
      await convertRequests(devConsoleScript, "python", {
        complete: true,
        elasticsearchUrl: "https://localhost:9999",
      }),
    ).toEqual(
      `import os
from elasticsearch import Elasticsearch

client = Elasticsearch(
    hosts=["https://localhost:9999"],
    api_key=os.getenv("ELASTIC_API_KEY"),
)

resp = client.info()

resp1 = client.search(
    index="my-index",
    from_="40",
    size="20",
    query={
        "term": {
            "user.id": "kimchy's"
        }
    },
)

`,
    );
  });

  it("converts attribute with dashes or dots to python", async () => {
    expect(
      await convertRequests(
        `PUT /_security/settings {"security-profile": {}}
PUT /_watcher/settings {"index.auto_expand_replicas":"0-4"}`,
        "python",
        {},
      ),
    ).toEqual(
      `resp = client.security.update_settings(
    security_profile={},
)

resp1 = client.watcher.update_settings(
    index_auto_expand_replicas="0-4",
)

`,
    );
  });

  it("converts an unsupported API to python", async () => {
    expect(
      await convertRequests("GET /_internal/desired_balance", "python", {
        complete: false,
        elasticsearchUrl: "https://localhost:9999",
      }),
    ).toEqual(
      `resp = client.perform_request(
    "GET",
    "/_internal/desired_balance",
)

`,
    );
  });

  it("errors when converting Kibana to Python", async () => {
    expect(
      async () =>
        await convertRequests(kibanaScript, "python", {
          complete: false,
          elasticsearchUrl: "https://localhost:9999",
        }),
    ).rejects.toThrowError("Cannot perform conversion");
  });

  it("converts to javascript", async () => {
    expect(await convertRequests(devConsoleScript, "javascript", {})).toEqual(
      `const response = await client.info();

const response1 = await client.search({
  index: "my-index",
  from: 40,
  size: 20,
  query: {
    term: {
      "user.id": "kimchy's",
    },
  },
});
`,
    );
  });

  it("converts to a complete javascript snippet with full async compatibility", async () => {
    expect(
      await convertRequests(devConsoleScript, "javascript", { complete: true }),
    ).toEqual(
      `const { Client } = require("@elastic/elasticsearch");

const client = new Client({
  nodes: [process.env["ELASTICSEARCH_URL"]],
  auth: {
    apiKey: process.env["ELASTIC_API_KEY"],
  },
});

async function run() {
  const response = await client.info();

  const response1 = await client.search({
    index: "my-index",
    from: 40,
    size: 20,
    query: {
      term: {
        "user.id": "kimchy's",
      },
    },
  });
}

run();
`,
    );
  });

  it("errors when converting Kibana to JavaScript", async () => {
    expect(
      async () =>
        await convertRequests(kibanaScript, "javascript", {
          complete: false,
          elasticsearchUrl: "https://localhost:9999",
        }),
    ).rejects.toThrowError("Cannot perform conversion");
  });

  it("converts to php", async () => {
    expect(await convertRequests(devConsoleScript, "php", {})).toEqual(
      `$resp = $client->info();

$resp1 = $client->search([
    "index" => "my-index",
    "from" => "40",
    "size" => "20",
    "body" => [
        "query" => [
            "term" => [
                "user.id" => "kimchy's",
            ],
        ],
    ],
]);

`,
    );
  });

  it("converts to php and prints the response", async () => {
    expect(
      await convertRequests(devConsoleScript, "php", {
        printResponse: true,
      }),
    ).toEqual(
      `$resp = $client->info();
echo $resp->asString();

$resp1 = $client->search([
    "index" => "my-index",
    "from" => "40",
    "size" => "20",
    "body" => [
        "query" => [
            "term" => [
                "user.id" => "kimchy's",
            ],
        ],
    ],
]);
echo $resp1->asString();

`,
    );
  });

  it("converts to a complete PHP script", async () => {
    expect(
      await convertRequests(devConsoleScript, "php", {
        complete: true,
        elasticsearchUrl: "https://localhost:9999",
      }),
    ).toEqual(
      `<?php

require(__DIR__ . "/vendor/autoload.php");

use Elastic\\Elasticsearch\\ClientBuilder;

$client = ClientBuilder::create()
    ->setHosts(["https://localhost:9999"])
    ->setApiKey(getenv("ELASTIC_API_KEY"))
    ->build();

$resp = $client->info();

$resp1 = $client->search([
    "index" => "my-index",
    "from" => "40",
    "size" => "20",
    "body" => [
        "query" => [
            "term" => [
                "user.id" => "kimchy's",
            ],
        ],
    ],
]);

`,
    );
  });

  it("converts a dollar-variable to php", async () => {
    expect(
      await convertRequests('POST /my-index/_doc\n{"key":"${value}"}', "php", {
        complete: false,
        elasticsearchUrl: "https://localhost:9999",
      }),
    ).toEqual(
      `$resp = $client->index([
    "index" => "my-index",
    "body" => [
        "key" => "\\\${value}",
    ],
]);

`,
    );
  });

  it("converts an unsupported API to php", async () => {
    expect(
      await convertRequests("GET /_internal/desired_balance", "php", {
        complete: false,
        elasticsearchUrl: "https://localhost:9999",
      }),
    ).toEqual(
      `$requestFactory = Psr17FactoryDiscovery::findRequestFactory();
$request = $requestFactory->createRequest(
    "GET",
    "/_internal/desired_balance",
);
$resp = $client->sendRequest($request);

`,
    );
  });

  it("errors when converting Kibana to php", async () => {
    expect(
      async () =>
        await convertRequests(kibanaScript, "php", {
          complete: false,
          elasticsearchUrl: "https://localhost:9999",
        }),
    ).rejects.toThrowError("Cannot perform conversion");
  });

  it("converts to ruby", async () => {
    expect(await convertRequests(devConsoleScript, "ruby", {})).toEqual(
      `response = client.info

response1 = client.search(
  index: "my-index",
  from: "40",
  size: "20",
  body: {
    "query": {
      "term": {
        "user.id": "kimchy's"
      }
    }
  }
)

`,
    );
  });

  it("converts to ruby and prints the response", async () => {
    expect(
      await convertRequests(devConsoleScript, "ruby", {
        printResponse: true,
      }),
    ).toEqual(
      `response = client.info
print(resp)

response1 = client.search(
  index: "my-index",
  from: "40",
  size: "20",
  body: {
    "query": {
      "term": {
        "user.id": "kimchy's"
      }
    }
  }
)
print(resp1)

`,
    );
  });

  it("converts to a complete ruby script", async () => {
    expect(
      await convertRequests(devConsoleScript, "ruby", {
        complete: true,
        elasticsearchUrl: "https://localhost:9999",
      }),
    ).toEqual(
      `require "elasticsearch"

client = Elasticsearch::Client.new(
  host: "https://localhost:9999",
  api_key: ENV["ELASTIC_API_KEY"]
)

response = client.info

response1 = client.search(
  index: "my-index",
  from: "40",
  size: "20",
  body: {
    "query": {
      "term": {
        "user.id": "kimchy's"
      }
    }
  }
)

`,
    );
  });

  it("converts an unsupported API to ruby", async () => {
    expect(
      await convertRequests("GET /_internal/desired_balance", "ruby", {
        complete: false,
        elasticsearchUrl: "https://localhost:9999",
      }),
    ).toEqual(
      `response = client.perform_request(
  "GET",
  "/_internal/desired_balance",
  {},
)

`,
    );
  });

  it("errors when converting Kibana to ruby", async () => {
    expect(
      async () =>
        await convertRequests(kibanaScript, "ruby", {
          complete: false,
          elasticsearchUrl: "https://localhost:9999",
        }),
    ).rejects.toThrowError("Cannot perform conversion");
  });

  it("converts each language independently of conversion order", async () => {
    // Every template exporter defines helpers under the same names ("alias",
    // "supportedApi", "hasArgs", ...) but with language specific behavior, so
    // converting one language must not affect the output of any other.
    const formats = ["python", "javascript", "php", "ruby"];
    const expected: Record<string, string> = {};
    for (const format of formats) {
      expected[format] = (await convertRequests(
        devConsoleScript,
        format,
        {},
      )) as string;
    }

    // convert again, now that every exporter has been initialized
    for (const format of formats) {
      expect(await convertRequests(devConsoleScript, format, {})).toEqual(
        expected[format],
      );
    }
  });

  it("supports a custom exporter", async () => {
    class MyExporter implements FormatExporter {
      // eslint-disable-next-line @typescript-eslint/no-unused-vars
      async check(requests: ParsedRequest[]): Promise<boolean> {
        return true;
      }
      async convert(
        requests: ParsedRequest[],
        options: ConvertOptions, // eslint-disable-line @typescript-eslint/no-unused-vars
      ): Promise<string> {
        return requests.map((req) => req.api).join("\n");
      }
    }

    expect(
      await convertRequests(
        "GET /my-index/_search\nGET /\n",
        new MyExporter(),
        {},
      ),
    ).toEqual("search\ninfo");
  });

  it("returns the list of available formats", () => {
    expect(listFormats()).toContain("Python");
  });

  it("supports a simple external exporter", async () => {
    const externalExporter = new ExternalExporter({
      check: (json: string) => {
        const api: string = JSON.parse(json).requests[0].api;
        const ret = api.indexOf("search") >= 0;
        const error = api.indexOf("ml") >= 0 ? `unsupported:${api}` : null;
        return JSON.stringify({ return: ret, error });
      },
      convert: (json: string) => {
        const rets = JSON.parse(json).requests.map(
          (req: ParsedRequest) => req.api,
        );
        return JSON.stringify({ return: rets.join("\n") });
      },
    });

    expect(
      await convertRequests(
        "GET /my-index/_search\nGET /\n",
        externalExporter,
        { checkOnly: true },
      ),
    ).toBeTruthy();

    expect(
      await convertRequests("GET /_cat/indices", externalExporter, {
        checkOnly: true,
      }),
    ).toBeFalsy();

    expect(
      async () =>
        await convertRequests(
          "POST _ml/anomaly_detectors/it_ops_new_logs/model_snapshots/1491852978/_update",
          externalExporter,
          { checkOnly: true },
        ),
    ).rejects.toThrowError("unsupported:ml.update_model_snapshot");

    expect(
      await convertRequests(
        "GET /my-index/_search\nGET /\n",
        externalExporter,
        {},
      ),
    ).toEqual("search\ninfo");
  });

  it("raises UnsupportedEndpointError when an external exporter reports the code", async () => {
    const externalExporter = new ExternalExporter({
      check: () => JSON.stringify({ return: false }),
      convert: (json: string) => {
        const api: string = JSON.parse(json).requests[0].api;
        return api.startsWith("cat.")
          ? JSON.stringify({
              error: `no ${api}`,
              code: "unsupported_endpoint",
            })
          : JSON.stringify({ error: "bad body" });
      },
    });

    const unsupported = await convertRequests(
      "GET /_cat/indices",
      externalExporter,
      {},
    ).catch((err) => err);
    expect(unsupported).toBeInstanceOf(UnsupportedEndpointError);
    // Callers that can't import the class match it by name.
    expect(unsupported.name).toEqual("UnsupportedEndpointError");
    expect(unsupported.api).toEqual("cat.indices");
    expect(unsupported.message).toEqual("no cat.indices");

    // In a batch the error doesn't say which request it is about.
    const batch = await convertRequests(
      "GET /_cat/indices\nGET /_cat/health",
      externalExporter,
      {},
    ).catch((err) => err);
    expect(batch).toBeInstanceOf(UnsupportedEndpointError);
    expect(batch.api).toEqual("");

    const failed = await convertRequests(
      "GET /my-index/_search",
      externalExporter,
      {},
    ).catch((err) => err);
    expect(failed).toBeInstanceOf(Error);
    expect(failed).not.toBeInstanceOf(UnsupportedEndpointError);
  });

  it("supports a Rust/wasm external exporter", async () => {
    const wasmExporter = new ExternalExporter(wasmRust);

    expect(
      await convertRequests("GET /my-index/_search\nGET /\n", wasmExporter, {
        checkOnly: true,
      }),
    ).toBeTruthy();

    expect(
      await convertRequests("GET /my-index/_search\nGET /\n", wasmExporter, {}),
    ).toEqual("search,info");
  });

  it("supports a C#/wasm external exporter", async () => {
    const dotnetExporter = new SubprocessExporter(
      "node tests/wasm/wasm-dotnet/bin/Release/net9.0/browser-wasm/AppBundle/main.mjs",
    );

    expect(
      await convertRequests("GET /my-index/_search\nGET /\n", dotnetExporter, {
        checkOnly: true,
      }),
    ).toBeTruthy();

    expect(
      await convertRequests(
        "GET /my-index/_search\nGET /\n",
        dotnetExporter,
        {},
      ),
    ).toEqual("search,info");
  });

  describe("csharp exporter", () => {
    const fixture = "tests/fixtures/csharp-bundle/main.mjs";

    it("applies typed-document descriptor defaults", async () => {
      const { CSharpExporter } = await import("../src/exporters/csharp");
      const code = await convertRequests(
        "GET /my-index/_search\n{}",
        new CSharpExporter(fixture),
        {},
      );
      expect(code).toContain('"syntax_mode":"descriptor"');
      expect(code).toContain('"use_strongly_typed_document":true');
      expect(code).toContain('"document_type_name":"MyDocument"');
    });

    it("lets callers override the defaults", async () => {
      const { CSharpExporter } = await import("../src/exporters/csharp");
      const code = await convertRequests(
        "GET /my-index/_search\n{}",
        new CSharpExporter(fixture),
        { syntax_mode: "object_initializer" },
      );
      expect(code).toContain('"syntax_mode":"object_initializer"');
    });

    it("is listed as a format", () => {
      expect(listFormats()).toContain("C#");
    });

    it("does not build the dynamic-import shim until a conversion loads the bundle", async () => {
      const originalFunction = global.Function;
      // Fails only the exact construction the shim performs, so unrelated
      // Function/eval usage elsewhere in the module graph is unaffected.
      global.Function = new Proxy(originalFunction, {
        construct(target, args) {
          if (
            args[0] === "specifier" &&
            args[1] === "return import(specifier)"
          ) {
            throw new Error("new Function must not run at import time");
          }
          return Reflect.construct(target, args);
        },
      });
      try {
        // isolateModulesAsync gives this import its own registry, so loading
        // src/convert.ts (which eagerly imports csharp.ts) here re-runs
        // module-scope code under the patched Function above.
        await jest.isolateModulesAsync(async () => {
          const freshConvert: typeof import("../src/convert") = await import(
            "../src/convert"
          );
          const { CSharpExporter }: typeof import("../src/exporters/csharp") =
            await import("../src/exporters/csharp");
          global.Function = originalFunction;
          const code = await freshConvert.convertRequests(
            "GET /my-index/_search\n{}",
            new CSharpExporter(fixture),
            {},
          );
          expect(code).toContain('"syntax_mode":"descriptor"');
        });
      } finally {
        global.Function = originalFunction;
      }
    });

    it("fails with a helpful error when the bundle is missing", async () => {
      const { CSharpExporter } = await import("../src/exporters/csharp");
      await expect(
        convertRequests(
          "GET /_search\n{}",
          new CSharpExporter("./does-not-exist.mjs"),
          {},
        ),
      ).rejects.toThrow(/request-converter-dotnet/);
    });

    it("errors when converting Kibana to C#", async () => {
      const { CSharpExporter } = await import("../src/exporters/csharp");
      await expect(
        convertRequests(kibanaScript, new CSharpExporter(fixture), {}),
      ).rejects.toThrowError("Cannot perform conversion");
    });

    const realBundle = process.env.CSHARP_REQUEST_CONVERTER_BUNDLE;
    (realBundle ? it : it.skip)(
      "converts a search request with the real bundle",
      async () => {
        const code = await convertRequests(
          'GET /my-index-000001/_search?from=40&size=20\n{"query":{"term":{"user.id":{"value":"kimchy"}}}}',
          "csharp",
          {},
        );
        expect(code).toContain("new SearchRequestDescriptor<MyDocument>()");
        expect(code).toContain(".Field(x => x.User.Id)");
      },
      30_000,
    );
  });

  describe("cli exporter", () => {
    const fixture = path.join(__dirname, "fixtures/cli-exporter.mjs");

    it("is listed as a format", () => {
      expect(listFormats()).toContain("CLI");
    });

    it("rejects Kibana before loading the package", async () => {
      expect(
        await convertRequests(kibanaScript, "cli", { checkOnly: true }),
      ).toBeFalsy();
      await expect(convertRequests(kibanaScript, "cli", {})).rejects.toThrow(
        "Cannot perform conversion",
      );
    });

    it("names the package when it is not installed", async () => {
      const { CliExporter } = await import("../src/exporters/cli");
      await expect(
        convertRequests("GET /", new CliExporter("not-a-real-package"), {}),
      ).rejects.toThrow(/@elastic\/request-converter-cli/);
    });

    it("rejects a module that does not export convert", async () => {
      const { CliExporter } = await import("../src/exporters/cli");
      const empty = path.join(__dirname, "fixtures/cli-exporter-empty.mjs");
      await expect(
        convertRequests("GET /", new CliExporter(empty), {}),
      ).rejects.toThrow(/does not export convert/);
    });

    it("passes each parsed request to convert", async () => {
      const { CliExporter } = await import("../src/exporters/cli");
      expect(
        await convertRequests(
          "GET _cluster/health?level=indices\nGET /\n",
          new CliExporter(fixture),
          {},
        ),
      ).toBe("cluster.health:indices\ninfo");
    });

    it("raises UnsupportedEndpointError when the CLI reports the code", async () => {
      const { CliExporter } = await import("../src/exporters/cli");
      const fixture = path.join(
        __dirname,
        "fixtures/cli-exporter-unsupported.mjs",
      );
      const unsupported = await convertRequests(
        "GET /_cat/indices",
        new CliExporter(fixture),
        {},
      ).catch((err) => err);
      expect(unsupported).toBeInstanceOf(UnsupportedEndpointError);
      expect(unsupported.name).toEqual("UnsupportedEndpointError");
      expect(unsupported.api).toEqual("cat.indices");
      expect(unsupported.message).toEqual(
        "The CLI does not support the 'cat.indices' endpoint",
      );

      const failed = await convertRequests(
        "GET /my-index/_search",
        new CliExporter(fixture),
        {},
      ).catch((err) => err);
      expect(failed).toBeInstanceOf(Error);
      expect(failed).not.toBeInstanceOf(UnsupportedEndpointError);
    });
  });

  describe("web external exporter tests", () => {
    const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
    const baseUrl = "http://127.0.0.1:5000";
    const webExporter = new WebExporter(baseUrl);
    let proc: ChildProcess | null = null;

    beforeEach(async () => {
      proc = childProcess.spawn("python", [
        path.join(__dirname, "web/python-simple/web.py"),
      ]);
      // eslint-disable-next-line no-constant-condition
      while (true) {
        await sleep(1_000); // give the web app time to boot
        try {
          const response = await fetch(baseUrl);
          if (response.ok) {
            break; // web service is responsive
          }
        } catch (err) {
          // we need to wait some more
        }
      }
    }, 30_000); // use a longer timeout here, to give the web service time to start

    afterEach(async () => {
      if (proc) {
        proc.kill("SIGKILL");
        proc = null;
      }
    });

    it("supports a web external exporter", async () => {
      expect(
        await convertRequests("GET /my-index/_search\nGET /\n", webExporter, {
          checkOnly: true,
        }),
      ).toBeTruthy();

      expect(
        await convertRequests(
          "GET /my-index/_search\nGET /\n",
          webExporter,
          {},
        ),
      ).toEqual("search,info");
    });
  });
});
