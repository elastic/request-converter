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

  it("checks for go", async () => {
    expect(
      await convertRequests(devConsoleScript, "go", {
        checkOnly: true,
      }),
    ).toBeTruthy();
    expect(
      await convertRequests(kibanaScript, "go", {
        checkOnly: true,
      }),
    ).toBeFalsy();
  });

  it("converts to go", async () => {
    expect(await convertRequests(devConsoleScript, "go", {})).toEqual(
      `res, err := es.Info().Do(context.Background())

res1, err := es.Search().
	Index("my-index").
	Request(&search.Request{
		Query: &types.Query{
			Term: map[string]types.TermQuery{
				"user.id": types.TermQuery{Value: "kimchy's"},
			},
		},
	}).
	From(40).
	Size(20).
	Do(context.Background())
`,
    );
  });

  it("converts to a complete go script", async () => {
    expect(
      await convertRequests(devConsoleScript, "go", {
        complete: true,
        elasticsearchUrl: "https://localhost:9999",
      }),
    ).toEqual(
      `package main

import (
	"context"
	"log"

	"github.com/elastic/go-elasticsearch/v9"
	"github.com/elastic/go-elasticsearch/v9/typedapi/core/search"
	"github.com/elastic/go-elasticsearch/v9/typedapi/types"
)

func main() {
	cfg := elasticsearch.Config{
		Addresses: []string{"https://localhost:9999"},
	}
	es, err := elasticsearch.NewTypedClient(cfg)
	if err != nil {
		log.Fatalf("Error creating client: %s", err)
	}

	res, err := es.Info().Do(context.Background())
	if err != nil {
		log.Fatalf("Error: %s", err)
	}
	_ = res

	res1, err := es.Search().
		Index("my-index").
		Request(&search.Request{
			Query: &types.Query{
				Term: map[string]types.TermQuery{
					"user.id": types.TermQuery{Value: "kimchy's"},
				},
			},
		}).
		From(40).
		Size(20).
		Do(context.Background())
	if err != nil {
		log.Fatalf("Error: %s", err)
	}
	_ = res1
}
`,
    );
  });

  it("converts an unsupported API to go", async () => {
    expect(
      await convertRequests("GET /_internal/desired_balance", "go", {
        complete: false,
        elasticsearchUrl: "https://localhost:9999",
      }),
    ).toEqual(
      `res, err := es.Transport.Perform(&http.Request{
	Method: "GET",
	URL:    &url.URL{Path: "/_internal/desired_balance"},
	Header: make(http.Header),
})
`,
    );
  });

  it("converts an unsupported API with a body to go", async () => {
    expect(
      await convertRequests(
        `PUT /_internal/desired_nodes/my_history/1
{"nodes":[]}`,
        "go",
        {},
      ),
    ).toEqual(
      `res, err := es.Transport.Perform(&http.Request{
	Method: "PUT",
	URL:    &url.URL{Path: "/_internal/desired_nodes/my_history/1"},
	Header: http.Header{"Content-Type": []string{"application/json"}},
	Body:   io.NopCloser(strings.NewReader("{\\"nodes\\":[]}")),
})
`,
    );
  });

  it("converts a bulk request to go with a trailing newline", async () => {
    expect(
      await convertRequests(
        `POST _bulk
{"index":{"_index":"test","_id":"1"}}
{"field1":"value1"}`,
        "go",
        {},
      ),
    ).toEqual(
      `res, err := es.Bulk().
	Raw(strings.NewReader("{\\"index\\":{\\"_index\\":\\"test\\",\\"_id\\":\\"1\\"}}\\n{\\"field1\\":\\"value1\\"}\\n")).
	Do(context.Background())
`,
    );
  });

  it("aliases go API packages that share a name", async () => {
    const out = await convertRequests(
      `PUT _ingest/pipeline/my-pipeline-id
{"description":"ingest"}

PUT _logstash/pipeline/my-logstash-id
{"description":"ls"}`,
      "go",
      { complete: true },
    );
    // ingest keeps the plain package name; logstash gets an aliased import.
    expect(out).toContain(
      `logstashputpipeline "github.com/elastic/go-elasticsearch/v9/typedapi/logstash/putpipeline"`,
    );
    expect(out).toContain("&putpipeline.Request{");
    expect(out).toContain("&logstashputpipeline.Request{");
  });

  it("preserves query params in an unsupported go request", async () => {
    expect(
      await convertRequests(
        "GET /_internal/desired_balance?pretty=true&filter_path=nodes.%2A",
        "go",
        { complete: false, elasticsearchUrl: "https://localhost:9999" },
      ),
    ).toEqual(
      `res, err := es.Transport.Perform(&http.Request{
	Method: "GET",
	URL:    &url.URL{Path: "/_internal/desired_balance", RawQuery: "pretty=true&filter_path=nodes.%2A"},
	Header: make(http.Header),
})
`,
    );
  });

  it("escapes control characters in go string values", async () => {
    expect(
      await convertRequests(
        `PUT _ingest/pipeline/p
{"description":"a\\rb\\tc"}`,
        "go",
        {},
      ),
    ).toEqual(
      `res, err := es.Ingest.PutPipeline("p").
	Request(&putpipeline.Request{
		Description: some.String("a\\rb\\tc"),
	}).
	Do(context.Background())
`,
    );
  });

  it("escapes the elasticsearch URL in generated go", async () => {
    const out = await convertRequests("GET /_internal/desired_balance", "go", {
      complete: true,
      elasticsearchUrl: 'http://a"b\\c',
    });
    expect(out).toContain(`Addresses: []string{"http://a\\"b\\\\c"}`);
  });

  it("renders query-only integer params as ints in go", async () => {
    // from/size are plain `integer` query params; go-elasticsearch types these
    // as int even on APIs without a body, so they must not become strings.
    expect(
      await convertRequests("GET /_query_rules?from=0&size=10", "go", {}),
    ).toEqual(
      `res, err := es.QueryRules.ListRulesets().
	From(0).
	Size(10).
	Do(context.Background())
`,
    );
  });

  it("renders query-only numeric params as strings in go", async () => {
    // go-elasticsearch types a numeric query param only when it is also a body
    // field; forcemerge has no body, so max_num_segments is a string setter.
    expect(
      await convertRequests(
        "POST /my-index/_forcemerge?max_num_segments=1",
        "go",
        {},
      ),
    ).toEqual(
      `res, err := es.Indices.Forcemerge().
	Index("my-index").
	MaxNumSegments("1").
	Do(context.Background())
`,
    );
  });

  it("keeps float precision for query-only numeric params in go", async () => {
    expect(
      await convertRequests("POST /my-index/_count?min_score=0.5", "go", {}),
    ).toEqual(
      `res, err := es.Count().
	Index("my-index").
	MinScore("0.5").
	Do(context.Background())
`,
    );
  });

  it("adds a trailing underscore to leading-underscore query params in go", async () => {
    // go-elasticsearch names `_source_includes` as `SourceIncludes_`.
    expect(
      await convertRequests(
        "GET /my-index/_doc/1?_source_includes=a",
        "go",
        {},
      ),
    ).toEqual(
      `res, err := es.Get("my-index", "1").
	SourceIncludes_("a").
	Do(context.Background())
`,
    );
  });

  it("renders a union-alias enum array in a go body field", async () => {
    // expand_wildcards is `ExpandWildcard | ExpandWildcard[]`, so an array must
    // render as []expandwildcard.ExpandWildcard, not a stringified enum.
    expect(
      await convertRequests(
        `PUT _ml/datafeeds/my-feed
{"indices":["x"],"job_id":"j","indices_options":{"expand_wildcards":["open","closed"]}}`,
        "go",
        {},
      ),
    ).toEqual(
      `res, err := es.Ml.PutDatafeed("my-feed").
	Request(&putdatafeed.Request{
		Indices: []string{
			"x",
		},
		JobId: some.String("j"),
		IndicesOptions: &types.IndicesOptions{
			ExpandWildcards: []expandwildcard.ExpandWildcard{
				expandwildcard.Open,
				expandwildcard.Closed,
			},
		},
	}).
	Do(context.Background())
`,
    );
  });

  it("renders a non-string alias field with its real go type", async () => {
    // GeoTilePrecision is an integer, not a string alias, so it must render as
    // some.Int, not some.String (which would not compile against *int).
    expect(
      await convertRequests(
        `POST /my-index/_search
{"aggregations":{"g":{"geotile_grid":{"field":"loc","precision":8}}}}`,
        "go",
        {},
      ),
    ).toEqual(
      `res, err := es.Search().
	Index("my-index").
	Request(&search.Request{
		Aggregations: map[string]types.Aggregations{
			"g": types.Aggregations{
				GeotileGrid: &types.GeoTileGridAggregation{
					Field:     some.String("loc"),
					Precision: some.Int(8),
				},
			},
		},
	}).
	Do(context.Background())
`,
    );
  });

  it("errors when converting Kibana to go", async () => {
    expect(
      async () =>
        await convertRequests(kibanaScript, "go", {
          complete: false,
          elasticsearchUrl: "https://localhost:9999",
        }),
    ).rejects.toThrowError("Cannot perform conversion");
  });

  it("converts subclient call with enum query param to go", async () => {
    expect(
      await convertRequests(
        `GET /_settings?expand_wildcards=all&filter_path=*.settings.index.*.slowlog`,
        "go",
        {},
      ),
    ).toEqual(
      `res, err := es.Indices.GetSettings().
	ExpandWildcards(expandwildcard.All).
	FilterPath("*.settings.index.*.slowlog").
	Do(context.Background())
`,
    );
  });

  it("converts cluster reroute with commands to go", async () => {
    expect(
      await convertRequests(
        `POST /_cluster/reroute?metric=none
{"commands":[{"move":{"index":"test","shard":0,"from_node":"node1","to_node":"node2"}},{"allocate_replica":{"index":"test","shard":1,"node":"node3"}}]}`,
        "go",
        {},
      ),
    ).toEqual(
      `res, err := es.Cluster.Reroute().
	Metric("none").
	Request(&reroute.Request{
		Commands: []types.Command{
			types.Command{
				Move: &types.CommandMoveAction{
					Index:    "test",
					Shard:    0,
					FromNode: "node1",
					ToNode:   "node2",
				},
			},
			types.Command{
				AllocateReplica: &types.CommandAllocateReplicaAction{
					Index: "test",
					Shard: 1,
					Node:  "node3",
				},
			},
		},
	}).
	Do(context.Background())
`,
    );
  });

  it("converts string params that are actually numbers to go", async () => {
    expect(
      await convertRequests(
        `PUT /_ml/trained_models/elastic__distilbert-base-uncased-finetuned-conll03-english/definition/0
{"definition":"...","total_definition_length":265632637,"total_parts":64}`,
        "go",
        {},
      ),
    ).toEqual(
      `res, err := es.Ml.PutTrainedModelDefinitionPart("elastic__distilbert-base-uncased-finetuned-conll03-english", "0").
	Request(&puttrainedmodeldefinitionpart.Request{
		Definition:            "...",
		TotalDefinitionLength: 265632637,
		TotalParts:            64,
	}).
	Do(context.Background())
`,
    );
  });

  it("converts infer trained model to go", async () => {
    expect(
      await convertRequests(
        `POST /_ml/trained_models/test/_infer
{"docs":[{"text":"The fool doth think he is wise, but the wise man knows himself to be a fool."}]}`,
        "go",
        {},
      ),
    ).toEqual(
      `res, err := es.Ml.InferTrainedModel("test").
	Request(&infertrainedmodel.Request{
		Docs: []map[string]json.RawMessage{
			map[string]json.RawMessage{
				"text": json.RawMessage("\\"The fool doth think he is wise, but the wise man knows himself to be a fool.\\""),
			},
		},
	}).
	Do(context.Background())
`,
    );
  });

  it("converts deeply nested role mapping rules to go", async () => {
    expect(
      await convertRequests(
        `PUT /_security/role_mapping/mapping8
{"roles":["superuser"],"enabled":true,"rules":{"all":[{"any":[{"field":{"dn":"*,ou=admin,dc=example,dc=com"}},{"field":{"username":["es-admin","es-system"]}}]},{"field":{"groups":"cn=people,dc=example,dc=com"}},{"except":{"field":{"metadata.terminated_date":null}}}]}}`,
        "go",
        {},
      ),
    ).toEqual(
      `res, err := es.Security.PutRoleMapping("mapping8").
	Request(&putrolemapping.Request{
		Roles: []string{
			"superuser",
		},
		Enabled: some.Bool(true),
		Rules: &types.RoleMappingRule{
			All: []types.RoleMappingRule{
				types.RoleMappingRule{
					Any: []types.RoleMappingRule{
						types.RoleMappingRule{
							Field: map[string][]types.FieldValue{
								"dn": []types.FieldValue{"*,ou=admin,dc=example,dc=com"},
							},
						},
						types.RoleMappingRule{
							Field: map[string][]types.FieldValue{
								"username": []types.FieldValue{
									"es-admin",
									"es-system",
								},
							},
						},
					},
				},
				types.RoleMappingRule{
					Field: map[string][]types.FieldValue{
						"groups": []types.FieldValue{"cn=people,dc=example,dc=com"},
					},
				},
				types.RoleMappingRule{
					Except: &types.RoleMappingRule{
						Field: map[string][]types.FieldValue{
							"metadata.terminated_date": nil,
						},
					},
				},
			},
		},
	}).
	Do(context.Background())
`,
    );
  });

  it("converts match_all with enum and multi-index to go", async () => {
    expect(
      await convertRequests(
        `POST /my-index-000001,my-index-000002/_search?from=40&size=20&default_operator=AND
{"query":{"match_all":{}}}`,
        "go",
        {},
      ),
    ).toEqual(
      `res, err := es.Search().
	Index("my-index-000001,my-index-000002").
	DefaultOperator(operator.And).
	Request(&search.Request{
		Query: &types.Query{
			MatchAll: &types.MatchAllQuery{},
		},
	}).
	From(40).
	Size(20).
	Do(context.Background())
`,
    );
  });

  it("converts range query with aggregation to go", async () => {
    expect(
      await convertRequests(
        `POST /my-index-000001/_search?from=40&size=20
{"query":{"range":{"@timestamp":{"gte":"now-1d/d","lt":"now/d"}}},"aggs":{"my-agg-name":{"terms":{"field":"my-field"}}}}`,
        "go",
        {},
      ),
    ).toEqual(
      `res, err := es.Search().
	Index("my-index-000001").
	Request(&search.Request{
		Query: &types.Query{
			Range: map[string]types.RangeQuery{
				"@timestamp": types.UntypedRangeQuery{
					Gte: json.RawMessage("\\"now-1d/d\\""),
					Lt:  json.RawMessage("\\"now/d\\""),
				},
			},
		},
		Aggregations: map[string]types.Aggregations{
			"my-agg-name": types.Aggregations{
				Terms: &types.TermsAggregation{
					Field: some.String("my-field"),
				},
			},
		},
	}).
	From(40).
	Size(20).
	Do(context.Background())
`,
    );
  });

  it("converts nested aggregation to go", async () => {
    expect(
      await convertRequests(
        `POST /_search
{"aggs":{"my-agg-name":{"terms":{"field":"my-field"},"aggs":{"my-sub-agg-name":{"avg":{"field":"my-other-field"}}}}}}`,
        "go",
        {},
      ),
    ).toEqual(
      `res, err := es.Search().
	Request(&search.Request{
		Aggregations: map[string]types.Aggregations{
			"my-agg-name": types.Aggregations{
				Terms: &types.TermsAggregation{
					Field: some.String("my-field"),
				},
				Aggregations: map[string]types.Aggregations{
					"my-sub-agg-name": types.Aggregations{
						Avg: &types.AverageAggregation{
							Field: some.String("my-other-field"),
						},
					},
				},
			},
		},
	}).
	Do(context.Background())
`,
    );
  });

  it("converts aggregation with metadata to go", async () => {
    expect(
      await convertRequests(
        `POST /_search
{"aggs":{"my-agg-name":{"terms":{"field":"my-field"},"meta":{"my-metadata-field":"foo"}}}}`,
        "go",
        {},
      ),
    ).toEqual(
      `res, err := es.Search().
	Request(&search.Request{
		Aggregations: map[string]types.Aggregations{
			"my-agg-name": types.Aggregations{
				Terms: &types.TermsAggregation{
					Field: some.String("my-field"),
				},
				Meta: map[string]json.RawMessage{
					"my-metadata-field": json.RawMessage("\\"foo\\""),
				},
			},
		},
	}).
	Do(context.Background())
`,
    );
  });

  it("converts runtime mappings with script to go", async () => {
    expect(
      await convertRequests(
        `POST /_search
{"runtime_mappings":{"message.length":{"type":"long","script":"emit(doc['message.keyword'].value.length())"}},"aggs":{"message_length":{"histogram":{"interval":10,"field":"message.length"}}}}`,
        "go",
        {},
      ),
    ).toEqual(
      `res, err := es.Search().
	Request(&search.Request{
		RuntimeMappings: map[string]types.RuntimeField{
			"message.length": types.RuntimeField{
				Type:   runtimefieldtype.Long,
				Script: &types.Script{Source: "emit(doc['message.keyword'].value.length())"},
			},
		},
		Aggregations: map[string]types.Aggregations{
			"message_length": types.Aggregations{
				Histogram: &types.HistogramAggregation{
					Interval: some.Float64(10),
					Field:    some.String("message.length"),
				},
			},
		},
	}).
	Do(context.Background())
`,
    );
  });

  it("converts mapping properties to go by their type tag", async () => {
    expect(
      await convertRequests(
        `PUT /my-index/_mapping
{"properties":{"title":{"type":"text"},"created":{"type":"date","format":"yyyy"},"user":{"properties":{"id":{"type":"keyword"}}}}}`,
        "go",
        {},
      ),
    ).toEqual(
      `res, err := es.Indices.PutMapping("my-index").
	Request(&putmapping.Request{
		Properties: map[string]types.Property{
			"title": types.TextProperty{
				Type: "text",
			},
			"created": types.DateProperty{
				Type:   "date",
				Format: some.String("yyyy"),
			},
			"user": types.ObjectProperty{
				Properties: map[string]types.Property{
					"id": types.KeywordProperty{
						Type: "keyword",
					},
				},
			},
		},
	}).
	Do(context.Background())
`,
    );
  });

  it("converts a dictionary body to go as a raw body", async () => {
    expect(
      await convertRequests(
        `PUT /_security/privilege
{"myapp":{"read":{"actions":["data:read/*"]}}}`,
        "go",
        {},
      ),
    ).toEqual(
      `res, err := es.Security.PutPrivileges().
	Raw(strings.NewReader("{\\"myapp\\":{\\"read\\":{\\"actions\\":[\\"data:read/*\\"]}}}")).
	Do(context.Background())
`,
    );
  });

  it("converts dotted enum values to go", async () => {
    expect(
      await convertRequests(
        `GET _cat/ml/anomaly_detectors?h=id,data.processed_records`,
        "go",
        {},
      ),
    ).toEqual(
      `res, err := es.Cat.MlJobs().
	H(catanomalydetectorcolumn.Id, catanomalydetectorcolumn.Dataprocessedrecords).
	Do(context.Background())
`,
    );
  });

  it("splits a comma-separated index string in a go body", async () => {
    expect(
      await convertRequests(
        `PUT /_snapshot/my_repository/snapshot_2?wait_for_completion=true
{"indices":"index_1,index_2"}`,
        "go",
        {},
      ),
    ).toContain(`Indices: []string{
			"index_1",
			"index_2",
		},`);
  });

  it("uses go-es' renamed setter for a path param that clashes with a body field", async () => {
    const code = await convertRequests(
      `PUT /my-index-000001/_settings
{"index":{"number_of_replicas":2}}`,
      "go",
      {},
    );
    expect(code).toContain(`Indices("my-index-000001").`);
    expect(code).not.toContain(`Index("my-index-000001")`);
  });

  it("puts a go query param with a Variant body setter in the request body", async () => {
    const code = await convertRequests(
      `DELETE _ml/_delete_expired_data?timeout=1h`,
      "go",
      {},
    );
    expect(code).toMatch(
      /Request\(&deleteexpireddata\.Request\{\s+Timeout: some\.String\("1h"\),/,
    );
    expect(code).not.toContain(`Timeout("1h")`);
  });

  it("renders a number as a string in a go scalar union typed as string", async () => {
    const code = await convertRequests(
      `GET /_search
{"query":{"match":{"response":{"query":404}}}}`,
      "go",
      {},
    );
    expect(code).toMatch(/Query:\s+"404"/);
  });

  it("keeps a comma string as one value where Elasticsearch doesn't split it in go", async () => {
    const code = await convertRequests(
      `PUT _index_template/t
{"index_patterns":"a*,b*"}`,
      "go",
      {},
    );
    expect(code).toContain(`"a*,b*"`);
    expect(code).not.toMatch(/"a\*",\s*"b\*"/);
  });

  it("splits a comma string in reindex source.index in go", async () => {
    const code = await convertRequests(
      `POST _reindex
{"source":{"index":"a,b"},"dest":{"index":"c"}}`,
      "go",
      {},
    );
    expect(code).toMatch(/"a",\s*"b"/);
  });

  it("keeps a digit-only body string as a string in javascript", async () => {
    const code = await convertRequests(
      `GET _ml/anomaly_detectors/low_request_rate/results/buckets?from=0
{"anomaly_score":80,"start":"1454530200001"}`,
      "javascript",
      {},
    );
    expect(code).toContain(`start: "1454530200001"`);
    // a query argument still becomes a number
    expect(code).toContain(`from: 0`);
  });

  it("converts an enum named after a Go keyword to go", async () => {
    expect(
      await convertRequests(
        `PUT /_nodes/node-1/shutdown
{"type":"restart","reason":"maintenance"}`,
        "go",
        {},
      ),
    ).toEqual(
      `res, err := es.Shutdown.PutNode("node-1").
	Request(&putnode.Request{
		Type:   type_.Restart,
		Reason: "maintenance",
	}).
	Do(context.Background())
`,
    );
  });

  it("sets a query param that is also a body field after the go body", async () => {
    expect(
      await convertRequests(
        `POST my-index/_update_by_query?conflicts=proceed
{"query":{"term":{"user.id":"kimchy"}}}`,
        "go",
        {},
      ),
    ).toEqual(
      `res, err := es.UpdateByQuery("my-index").
	Request(&updatebyquery.Request{
		Query: &types.Query{
			Term: map[string]types.TermQuery{
				"user.id": types.TermQuery{Value: "kimchy"},
			},
		},
	}).
	Conflicts(conflicts.Proceed).
	Do(context.Background())
`,
    );
  });

  it("converts function score query to go", async () => {
    expect(
      await convertRequests(
        `POST /_search
{"size":10,"query":{"function_score":{"query":{"bool":{"filter":[{"terms":{"tags.keyword":["Monkey","Lion"]}}]}},"functions":[{"filter":{"term":{"mustHaveTags.keyword":{"value":"Monkey"}}},"weight":1}],"score_mode":"sum","boost_mode":"sum"}}}`,
        "go",
        {},
      ),
    ).toEqual(
      `res, err := es.Search().
	Request(&search.Request{
		Size: some.Int(10),
		Query: &types.Query{
			FunctionScore: &types.FunctionScoreQuery{
				Query: &types.Query{
					Bool: &types.BoolQuery{
						Filter: []types.Query{
							types.Query{
								Terms: &types.TermsQuery{
									TermsQuery: map[string]types.TermsQueryField{
										"tags.keyword": []types.FieldValue{
											"Monkey",
											"Lion",
										},
									},
								},
							},
						},
					},
				},
				Functions: []types.FunctionScore{
					types.FunctionScore{
						Filter: &types.Query{
							Term: map[string]types.TermQuery{
								"mustHaveTags.keyword": types.TermQuery{
									Value: "Monkey",
								},
							},
						},
						Weight: some.Float64(1),
					},
				},
				ScoreMode: &functionscoremode.Sum,
				BoostMode: &functionboostmode.Sum,
			},
		},
	}).
	Do(context.Background())
`,
    );
  });

  it("converts ingest pipeline with processors to go", async () => {
    expect(
      await convertRequests(
        `PUT /_ingest/pipeline/my-pipeline
{"description":"My optional pipeline description","processors":[{"set":{"description":"My optional processor description","field":"my-long-field","value":10}},{"set":{"description":"Set 'my-boolean-field' to true","field":"my-boolean-field","value":true}},{"lowercase":{"field":"my-keyword-field"}}]}`,
        "go",
        {},
      ),
    ).toEqual(
      `res, err := es.Ingest.PutPipeline("my-pipeline").
	Request(&putpipeline.Request{
		Description: some.String("My optional pipeline description"),
		Processors: []types.ProcessorContainer{
			types.ProcessorContainer{
				Set: &types.SetProcessor{
					Description: some.String("My optional processor description"),
					Field:       "my-long-field",
					Value:       json.RawMessage("10"),
				},
			},
			types.ProcessorContainer{
				Set: &types.SetProcessor{
					Description: some.String("Set 'my-boolean-field' to true"),
					Field:       "my-boolean-field",
					Value:       json.RawMessage("true"),
				},
			},
			types.ProcessorContainer{
				Lowercase: &types.LowercaseProcessor{
					Field: "my-keyword-field",
				},
			},
		},
	}).
	Do(context.Background())
`,
    );
  });

  it("converts simulate ingest to go", async () => {
    expect(
      await convertRequests(
        `POST /_ingest/pipeline/my-pipeline/_simulate?verbose=true
{"docs":[{"_index":"index","_id":"id","_source":{"my-keyword-field":"bar"}},{"_index":"index","_id":"id","_source":{"my-long-field":10}}]}`,
        "go",
        {},
      ),
    ).toEqual(
      `res, err := es.Ingest.Simulate().
	Id("my-pipeline").
	Verbose(true).
	Request(&simulate.Request{
		Docs: []types.Document{
			types.Document{
				Index_:  some.String("index"),
				Id_:     some.String("id"),
				Source_: json.RawMessage("{\\"my-keyword-field\\":\\"bar\\"}"),
			},
			types.Document{
				Index_:  some.String("index"),
				Id_:     some.String("id"),
				Source_: json.RawMessage("{\\"my-long-field\\":10}"),
			},
		},
	}).
	Do(context.Background())
`,
    );
  });

  it("converts index creation with analyzers to go", async () => {
    expect(
      await convertRequests(
        `PUT /arabic_example
{"settings":{"analysis":{"filter":{"arabic_stop":{"type":"stop","stopwords":"_arabic_"},"arabic_keywords":{"type":"keyword_marker","keywords":["مثال"]},"arabic_stemmer":{"type":"stemmer","language":"arabic"}},"analyzer":{"rebuilt_arabic":{"tokenizer":"standard","filter":["lowercase","decimal_digit","arabic_stop","arabic_normalization","arabic_keywords","arabic_stemmer"]}}}}}`,
        "go",
        {},
      ),
    ).toEqual(
      `res, err := es.Indices.Create("arabic_example").
	Request(&create.Request{
		Settings: &types.IndexSettings{
			Analysis: &types.IndexSettingsAnalysis{
				Filter: map[string]types.TokenFilter{
					"arabic_stop": map[string]interface{}{
						"type":      "stop",
						"stopwords": "_arabic_",
					},
					"arabic_keywords": map[string]interface{}{
						"type": "keyword_marker",
						"keywords": []interface{}{
							"مثال",
						},
					},
					"arabic_stemmer": map[string]interface{}{
						"type":     "stemmer",
						"language": "arabic",
					},
				},
				Analyzer: map[string]types.Analyzer{
					"rebuilt_arabic": types.CustomAnalyzer{
						Tokenizer: "standard",
						Filter: []string{
							"lowercase",
							"decimal_digit",
							"arabic_stop",
							"arabic_normalization",
							"arabic_keywords",
							"arabic_stemmer",
						},
					},
				},
			},
		},
	}).
	Do(context.Background())
`,
    );
  });

  it("converts multiple aggregations to go", async () => {
    expect(
      await convertRequests(
        `POST /my-index-000001/_search?from=40&size=20
{"aggs":{"my-first-agg-name":{"terms":{"field":"my-field"}},"my-second-agg-name":{"avg":{"field":"my-other-field"}}}}`,
        "go",
        {},
      ),
    ).toEqual(
      `res, err := es.Search().
	Index("my-index-000001").
	Request(&search.Request{
		Aggregations: map[string]types.Aggregations{
			"my-first-agg-name": types.Aggregations{
				Terms: &types.TermsAggregation{
					Field: some.String("my-field"),
				},
			},
			"my-second-agg-name": types.Aggregations{
				Avg: &types.AverageAggregation{
					Field: some.String("my-other-field"),
				},
			},
		},
	}).
	From(40).
	Size(20).
	Do(context.Background())
`,
    );
  });

  it("converts KNN search with rescore to go", async () => {
    expect(
      await convertRequests(
        `POST /my-index-000001/_search?from=40&size=20
{"knn":{"field":"image-vector","query_vector":[0.1,-2],"k":15,"num_candidates":100},"fields":["title"],"rescore":{"window_size":10,"query":{"rescore_query":{"script_score":{"query":{"match_all":{}},"script":{"source":"cosineSimilarity(params.query_vector, 'image-vector') + 1.0","params":{"query_vector":[0.1,-2]}}}}}}}`,
        "go",
        {},
      ),
    ).toEqual(
      `res, err := es.Search().
	Index("my-index-000001").
	Request(&search.Request{
		Knn: []types.KnnSearch{types.KnnSearch{
			Field: "image-vector",
			QueryVector: []types.Float64{
				0.1,
				-2,
			},
			K:             some.Int(15),
			NumCandidates: some.Int(100),
		}},
		Fields: []types.FieldAndFormat{
			types.FieldAndFormat{Field: "title"},
		},
		Rescore: []types.Rescore{types.Rescore{
			WindowSize: some.Int(10),
			Query: &types.RescoreQuery{
				Query: types.Query{
					ScriptScore: &types.ScriptScoreQuery{
						Query: types.Query{
							MatchAll: &types.MatchAllQuery{},
						},
						Script: types.Script{
							Source: "cosineSimilarity(params.query_vector, 'image-vector') + 1.0",
							Params: map[string]json.RawMessage{
								"query_vector": json.RawMessage("[0.1,-2]"),
							},
						},
					},
				},
			},
		}},
	}).
	From(40).
	Size(20).
	Do(context.Background())
`,
    );
  });

  it("converts deeply nested queries (6 levels) to go", async () => {
    expect(
      await convertRequests(
        `POST /my-index-000001/_search?from=40&size=20
{"query":{"nested":{"path":"driver","query":{"nested":{"path":"driver.vehicle","query":{"nested":{"path":"driver.vehicle.wheel","query":{"nested":{"path":"driver.vehicle.wheel.nut","query":{"nested":{"path":"driver.vehicle.wheel.nut.metal","query":{"nested":{"path":"driver.vehicle.wheel.nut.metal.atom","query":{"match_all":{}}}}}}}}}}}}}}}`,
        "go",
        {},
      ),
    ).toEqual(
      `res, err := es.Search().
	Index("my-index-000001").
	Request(&search.Request{
		Query: &types.Query{
			Nested: &types.NestedQuery{
				Path: "driver",
				Query: types.Query{
					Nested: &types.NestedQuery{
						Path: "driver.vehicle",
						Query: types.Query{
							Nested: &types.NestedQuery{
								Path: "driver.vehicle.wheel",
								Query: types.Query{
									Nested: &types.NestedQuery{
										Path: "driver.vehicle.wheel.nut",
										Query: types.Query{
											Nested: &types.NestedQuery{
												Path: "driver.vehicle.wheel.nut.metal",
												Query: types.Query{
													Nested: &types.NestedQuery{
														Path: "driver.vehicle.wheel.nut.metal.atom",
														Query: types.Query{
															MatchAll: &types.MatchAllQuery{},
														},
													},
												},
											},
										},
									},
								},
							},
						},
					},
				},
			},
		},
	}).
	From(40).
	Size(20).
	Do(context.Background())
`,
    );
  });

  it("converts distance feature query to go", async () => {
    expect(
      await convertRequests(
        `POST /my-index-000001/_search?from=40&size=20
{"query":{"bool":{"must":{"match":{"name":"chocolate"}},"should":{"distance_feature":{"field":"location","pivot":"1000m","origin":[-71.3,41.15]}}}}}`,
        "go",
        {},
      ),
    ).toEqual(
      `res, err := es.Search().
	Index("my-index-000001").
	Request(&search.Request{
		Query: &types.Query{
			Bool: &types.BoolQuery{
				Must: []types.Query{types.Query{
					Match: map[string]types.MatchQuery{
						"name": types.MatchQuery{Query: "chocolate"},
					},
				}},
				Should: []types.Query{types.Query{
					DistanceFeature: types.UntypedDistanceFeatureQuery{
						Field:  "location",
						Pivot:  json.RawMessage("\\"1000m\\""),
						Origin: json.RawMessage("[-71.3,41.15]"),
					},
				}},
			},
		},
	}).
	From(40).
	Size(20).
	Do(context.Background())
`,
    );
  });

  it("converts complex sub-aggregation with ordering to go", async () => {
    expect(
      await convertRequests(
        `POST /_search
{"size":0,"query":{"bool":{"filter":[{"term":{"is_sold":true}},{"term":{"lender_id":4477943}}]}},"aggs":{"group_by_summaryGroup":{"terms":{"field":"group.keyword","order":{"_key":"desc"}},"aggs":{"note_count":{"value_count":{"field":"id"}},"invested_sum":{"sum":{"field":"amount_participation"}},"outstanding_principal_sum":{"sum":{"field":"principal_balance"}},"principal_repaid_sum":{"sum":{"field":"principal_repaid"}},"interest_paid_sum":{"sum":{"field":"interest_paid"}}}}}}`,
        "go",
        {},
      ),
    ).toEqual(
      `res, err := es.Search().
	Request(&search.Request{
		Size: some.Int(0),
		Query: &types.Query{
			Bool: &types.BoolQuery{
				Filter: []types.Query{
					types.Query{
						Term: map[string]types.TermQuery{
							"is_sold": types.TermQuery{Value: true},
						},
					},
					types.Query{
						Term: map[string]types.TermQuery{
							"lender_id": types.TermQuery{Value: 4477943},
						},
					},
				},
			},
		},
		Aggregations: map[string]types.Aggregations{
			"group_by_summaryGroup": types.Aggregations{
				Terms: &types.TermsAggregation{
					Field: some.String("group.keyword"),
					Order: map[string]interface{}{
						"_key": "desc",
					},
				},
				Aggregations: map[string]types.Aggregations{
					"note_count": types.Aggregations{
						ValueCount: &types.ValueCountAggregation{
							Field: some.String("id"),
						},
					},
					"invested_sum": types.Aggregations{
						Sum: &types.SumAggregation{
							Field: some.String("amount_participation"),
						},
					},
					"outstanding_principal_sum": types.Aggregations{
						Sum: &types.SumAggregation{
							Field: some.String("principal_balance"),
						},
					},
					"principal_repaid_sum": types.Aggregations{
						Sum: &types.SumAggregation{
							Field: some.String("principal_repaid"),
						},
					},
					"interest_paid_sum": types.Aggregations{
						Sum: &types.SumAggregation{
							Field: some.String("interest_paid"),
						},
					},
				},
			},
		},
	}).
	Do(context.Background())
`,
    );
  });

  it("converts cat health with boolean query param from behavior to go", async () => {
    expect(await convertRequests(`GET /_cat/health?v`, "go", {})).toEqual(
      `res, err := es.Cat.Health().
	V(true).
	Do(context.Background())
`,
    );
  });

  it("converts index doc with user_defined_value body to go", async () => {
    expect(
      await convertRequests(
        `PUT /my-index/_doc/1
{"title":"Hello World","tags":["intro","welcome"],"metadata":{"author":"test","version":2}}`,
        "go",
        {},
      ),
    ).toEqual(
      `res, err := es.Index("my-index").
	Id("1").
	Request(map[string]interface{}{
		"title": "Hello World",
		"tags": []interface{}{
			"intro",
			"welcome",
		},
		"metadata": map[string]interface{}{
			"author":  "test",
			"version": 2,
		},
	}).
	Do(context.Background())
`,
    );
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

describe("multi-line strings", () => {
  const esql = `POST /_query
{
  "query": """
    FROM library
    | LIMIT 5
  """
}`;

  it.each([
    ["python", 'query="""\n    FROM library\n    | LIMIT 5\n  """,'],
    ["javascript", "query: `\n    FROM library\n    | LIMIT 5\n  `,"],
    ["ruby", "\"query\": '\n    FROM library\n    | LIMIT 5\n  '"],
    ["php", "\"query\" => '\n    FROM library\n    | LIMIT 5\n  ',"],
    ["go", "Query: `\n    FROM library\n    | LIMIT 5\n  `,"],
  ])(
    "prints a multi-line string as a %s multi-line literal",
    async (format, literal) => {
      expect(await convertRequests(esql, format, {})).toContain(literal);
    },
  );

  it("keeps a go raw string's contents in a complete script", async () => {
    expect(await convertRequests(esql, "go", { complete: true })).toContain(
      "`\n    FROM library\n    | LIMIT 5\n  `",
    );
  });

  const formats = ["python", "javascript", "ruby", "php", "go"];
  it.each([
    ...formats.map((f) => [
      f,
      "a backslash",
      'FROM library\n| WHERE a LIKE "x\\\\d" | LIMIT 5',
    ]),
    ...formats.map((f) => [f, "a tab", "FROM library\n|\tLIMIT 5"]),
    ["python", 'a """', 'FROM library\n| WHERE a == """x""" | LIMIT 5'],
    ["python", 'a trailing "', 'FROM library\n| WHERE a == "x"'],
    ["javascript", "a backtick", "FROM library\n| WHERE `a` == 1"],
    ["javascript", "a ${", 'FROM library\n| WHERE a == "${x}"'],
    ["ruby", "a '", "FROM library\n| WHERE a == 'x' | LIMIT 5"],
    ["php", "a '", "FROM library\n| WHERE a == 'x' | LIMIT 5"],
    ["go", "a backtick", "FROM library\n| WHERE `a` == 1"],
  ])(
    "keeps an escaped %s string when the value has %s",
    async (format, _, query) => {
      const request = `POST /_query\n${JSON.stringify({ query })}`;
      const code = await convertRequests(request, format, {});
      expect(code).not.toContain("FROM library\n|");
      expect(code).toContain("FROM library\\n|");
    },
  );
});
