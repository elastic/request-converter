type SkippedTest = {
  reason: string;
  formats?: string[];
};

const skip: Record<string, SkippedTest | SkippedTest[]> = {
  MultiTermVectorsRequestExample2: [
    {
      reason: "client sends query properties in the body",
      formats: ["go"],
    },
    {
      reason: "Java converter drops fields of the request body",
      formats: ["java"],
    },
  ],
  PostChatCompletionRequestExample1: {
    reason: "client does not have this endpoint yet",
    formats: ["python"],
  },
  PostChatCompletionRequestExample2: [
    {
      reason: "client does not have this endpoint yet",
      formats: ["python"],
    },
    {
      reason: "Java converter adds a newline at the end of string values",
      formats: ["java"],
    },
  ],
  PostChatCompletionRequestExample3: [
    {
      reason: "client does not have this endpoint yet",
      formats: ["python"],
    },
    {
      reason:
        "Go client sends empty file and image_url objects in each content item",
      formats: ["go"],
    },
    {
      reason: "Java converter can't build this request body",
      formats: ["java"],
    },
  ],
  PostChatCompletionRequestExample4: [
    {
      reason: "client does not have this endpoint yet",
      formats: ["python"],
    },
    {
      reason:
        "Go client sends empty file and image_url objects in each content item",
      formats: ["go"],
    },
    {
      reason: "Java converter can't build this request body",
      formats: ["java"],
    },
  ],
  PostChatCompletionRequestExample5: [
    {
      reason: "client does not have this endpoint yet",
      formats: ["python"],
    },
    {
      reason:
        "Go client sends empty file and image_url objects in each content item",
      formats: ["go"],
    },
    {
      reason: "Java converter can't build this request body",
      formats: ["java"],
    },
  ],
  StreamInferenceRequestExample1: {
    reason: "client does not implement streaming endpoints",
    formats: ["python"],
  },
  SamlServiceProviderMetadataRequestExample1: {
    reason: "client implements this endpoints as PUT, but example uses POST",
    formats: ["php", "ruby"],
  },
  SnapshotRestoreRequestExample2: {
    reason: "example passes invalid `indices` field in the body",
    formats: ["python", "go", "java"],
  },
  IndicesDeleteSampleConfigurationRequest1: {
    reason: "removed endpoint",
    formats: ["ruby", "go"],
  },
  IndicesGetAllSampleConfigurationRequest1: {
    reason: "removed endpoint",
    formats: ["ruby", "javascript", "go"],
  },
  GetRandomSampleRequest1: {
    reason: "removed endpoint",
    formats: ["ruby", "javascript", "go"],
  },
  IndicesGetSampleConfigurationRequest1: {
    reason: "removed endpoint",
    formats: ["ruby", "javascript", "go"],
  },
  GetRandomSampleStatsRequest1: {
    reason: "removed endpoint",
    formats: ["ruby", "javascript", "go"],
  },
  IndicesPutSampleConfigurationRequest1: {
    reason: "removed endpoint",
    formats: ["ruby", "javascript"],
  },
  MlEvaluateDataFrameRequestExample4: {
    reason: "Go client omits empty objects, which changes the request",
    formats: ["go"],
  },
  CancelReindexRequestExample1: {
    reason: "PHP does not currently include reindex endpoints",
    formats: ["php"],
  },
  CancelReindexRequestExample2: {
    reason: "PHP does not currently include reindex endpoints",
    formats: ["php"],
  },
  GetReindexRequestExample1: {
    reason: "PHP does not currently include reindex endpoints",
    formats: ["php"],
  },
  GetReindexRequestExample2: {
    reason: "PHP does not currently include reindex endpoints",
    formats: ["php"],
  },
  ListReindexRequestExample1: {
    reason: "PHP does not currently include reindex endpoints",
    formats: ["php"],
  },
  ListReindexRequestExample2: [
    {
      reason: "PHP does not currently include reindex endpoints",
      formats: ["php"],
    },
    {
      reason: "Java client has no filter_path, human or pretty parameter",
      formats: ["java"],
    },
  ],
  MlGetInfluencersExample1: [
    {
      reason: "example includes quotes in query argument",
      formats: ["curl"],
    },
    {
      reason: "converted Java code doesn't compile",
      formats: ["java"],
    },
  ],
  EncryptionResetRequestExample1: {
    reason: "client does not have this endpoint yet",
    formats: ["php"],
  },
  MlEvaluateDataFrameRequestExample1: {
    reason: "Go client omits empty objects, which changes the request",
    formats: ["go"],
  },
  MlEvaluateDataFrameRequestExample5: {
    reason: "Go client omits empty objects, which changes the request",
    formats: ["go"],
  },
  SecurityBulkUpdateApiKeysRequestExample2: {
    reason: "Go client omits empty objects, which changes the request",
    formats: ["go"],
  },
  UpdateApiKeyRequestExample2: {
    reason: "Go client omits empty objects, which changes the request",
    formats: ["go"],
  },
  ReindexRequestExample8: {
    reason: "Go client type is missing a field the example uses",
    formats: ["go"],
  },
  SearchApplicationPutRequestExample1: [
    {
      reason: "Go client type is missing a field the example uses",
      formats: ["go"],
    },
    {
      reason: "Java converter drops fields of the request body",
      formats: ["java"],
    },
  ],
  PutTransformRequestExample3: {
    reason: "Go client type is missing a field the example uses",
    formats: ["go"],
  },
  IndicesPutSettingsRequestExample1: {
    reason: "Go client setter for this parameter takes the body field's type",
    formats: ["go"],
  },
  indicesPutSettingsRequestExample2: [
    {
      reason: "Go client setter for this parameter takes the body field's type",
      formats: ["go"],
    },
    {
      reason: "Java converter can't build this request body",
      formats: ["java"],
    },
  ],
  indicesPutSettingsRequestExample3: {
    reason: "Go client setter for this parameter takes the body field's type",
    formats: ["go"],
  },
  MlDeleteExpiredDataExample1: {
    reason: "Go client setter for this parameter takes the body field's type",
    formats: ["go"],
  },
  MlPutDataFrameAnalyticsExample1: {
    reason: "Go client sends numbers as strings and omits empty arrays",
    formats: ["go"],
  },
  PutScriptRequestExample1: [
    {
      reason:
        "example uses template placeholders where the Go client types need numbers",
      formats: ["go"],
    },
    {
      reason: "Java converter can't build this request body",
      formats: ["java"],
    },
  ],
  ReindexRequestExample11: [
    {
      reason:
        "example uses a function_score shorthand the Go client types do not support",
      formats: ["go"],
    },
    {
      reason: "Java converter drops fields of the request body",
      formats: ["java"],
    },
  ],
  CatJobsRequestExample1: [
    {
      reason: "go-elasticsearch sends the h parameter as expand_wildcards",
      formats: ["go"],
    },
    {
      reason: "Java client enum is missing a value the example uses",
      formats: ["java"],
    },
  ],
  CatNodesRequestExample2: {
    reason: "go-elasticsearch sends the h parameter as expand_wildcards",
    formats: ["go"],
  },
  CatPendingTasksRequestExample1: {
    reason: "go-elasticsearch sends the h parameter as expand_wildcards",
    formats: ["go"],
  },
  CatPluginsRequestExample1: {
    reason: "go-elasticsearch sends the h parameter as expand_wildcards",
    formats: ["go"],
  },
  WatcherExecuteRequestExample3: {
    reason: "Go client types need an enum for the compare condition operator",
    formats: ["go"],
  },
  WatcherPutWatchRequestExample1: [
    {
      reason:
        "example uses a number in a match query and from/to in a range query",
      formats: ["go"],
    },
    {
      reason:
        "Java converter sends a single value where the example has an object, or an array where it has a value",
      formats: ["java"],
    },
  ],
  AsyncQueryRequestExample1: {
    reason: "Java client does not have this endpoint",
    formats: ["java"],
  },
  CatCircuitBreakerRequestExample1: {
    reason: "Java client does not have this endpoint",
    formats: ["java"],
  },
  ConnectorUpdateLastSyncRequestExample1: {
    reason: "Java client does not have this endpoint",
    formats: ["java"],
  },
  EsqlAsyncQueryDeleteExample1: {
    reason: "Java client does not have this endpoint",
    formats: ["java"],
  },
  EsqlAsyncQueryGetExample1: {
    reason: "Java client does not have this endpoint",
    formats: ["java"],
  },
  EsqlAsyncQueryStopExample1: {
    reason: "Java client does not have this endpoint",
    formats: ["java"],
  },
  FindStructureRequestExample1: {
    reason: "Java client does not have this endpoint",
    formats: ["java"],
  },
  BulkRequestExample1: {
    reason: "Java converter can't build NDJSON bodies",
    formats: ["java"],
  },
  BulkRequestExample2: {
    reason: "Java converter can't build NDJSON bodies",
    formats: ["java"],
  },
  BulkRequestExample3: {
    reason: "Java converter can't build NDJSON bodies",
    formats: ["java"],
  },
  BulkRequestExample4: {
    reason: "Java converter can't build NDJSON bodies",
    formats: ["java"],
  },
  MsearchRequestExample1: {
    reason: "Java converter can't build NDJSON bodies",
    formats: ["java"],
  },
  MultiSearchTemplateRequestExample1: {
    reason: "Java converter can't build NDJSON bodies",
    formats: ["java"],
  },
  EmbeddingRequestExample2: {
    reason: "Java converter can't build this request body",
    formats: ["java"],
  },
  PutLlamaRequestExample3: {
    reason: "Java client enum is missing a value the example uses",
    formats: ["java"],
  },
  PostStreamsDisableRequestExample1: {
    reason: "Java client enum is missing a value the example uses",
    formats: ["java"],
  },
  PostStreamsEnableRequestExample1: {
    reason: "Java client enum is missing a value the example uses",
    formats: ["java"],
  },
  "CreateProjectRoutingRequestExample1[project.create_many_routing]": {
    reason: "converted Java code doesn't compile",
    formats: ["java"],
  },
  EmbeddingRequestExample3: {
    reason: "converted Java code doesn't compile",
    formats: ["java"],
  },
  IndicesPutDataLifecycleRequestExample2: {
    reason: "converted Java code doesn't compile",
    formats: ["java"],
  },
  ReindexRequestExample9: {
    reason: "converted Java code doesn't compile",
    formats: ["java"],
  },
  UpdateRequestExample10: {
    reason: "converted Java code doesn't compile",
    formats: ["java"],
  },
  UpdateRequestExample9: {
    reason: "converted Java code doesn't compile",
    formats: ["java"],
  },
  ClusterGetSettingsExample1: {
    reason: "Java client has no filter_path, human or pretty parameter",
    formats: ["java"],
  },
  ClusterStateExample1: {
    reason: "Java client has no filter_path, human or pretty parameter",
    formats: ["java"],
  },
  ClusterStatsExample1: {
    reason: "Java client has no filter_path, human or pretty parameter",
    formats: ["java"],
  },
  IndicesGetDataLifecycleStatsRequestExample1: {
    reason: "Java client has no filter_path, human or pretty parameter",
    formats: ["java"],
  },
  indicesRecoveryRequestExample1: {
    reason: "Java client has no filter_path, human or pretty parameter",
    formats: ["java"],
  },
  MlGetMemoryStatsExample1: {
    reason: "Java client has no filter_path, human or pretty parameter",
    formats: ["java"],
  },
  IndicesGetSettingsExample1: {
    reason: "Java client has no filter_path, human or pretty parameter",
    formats: ["java"],
  },
  NodesStatsExample1: {
    reason: "Java client has no filter_path, human or pretty parameter",
    formats: ["java"],
  },
  IndicesGetIndexTemplateExample1: {
    reason: "Java client has no filter_path, human or pretty parameter",
    formats: ["java"],
  },
  GetSnapshotLifecycleRequestExample1: {
    reason: "Java client has no filter_path, human or pretty parameter",
    formats: ["java"],
  },
  IndicesGetDataLifecycleRequestExample1: {
    reason: "Java client has no filter_path, human or pretty parameter",
    formats: ["java"],
  },
  IndicesStatsExample1: {
    reason: "Java client has no filter_path, human or pretty parameter",
    formats: ["java"],
  },
  MlPutDatafeedExample1: {
    reason: "Java client has no filter_path, human or pretty parameter",
    formats: ["java"],
  },
  QuerySqlRequestExample1: {
    reason: "Java converter adds a newline at the end of string values",
    formats: ["java"],
  },
  TranslateSqlRequestExample1: {
    reason: "Java converter adds a newline at the end of string values",
    formats: ["java"],
  },
  QueryRequestExample1: {
    reason: "Java converter adds a newline at the end of string values",
    formats: ["java"],
  },
  EqlSearchRequestExample1: {
    reason: "Java converter adds a newline at the end of string values",
    formats: ["java"],
  },
  EqlSearchRequestExample2: {
    reason: "Java converter adds a newline at the end of string values",
    formats: ["java"],
  },
  LogstashPutPipelineRequestExample1: {
    reason: "Java converter turns an escaped \\n into a newline",
    formats: ["java"],
  },
  SecurityBulkPutRoleRequestExample1: {
    reason: "Java converter rewrites the role query string",
    formats: ["java"],
  },
  SecurityBulkPutRoleRequestExample2: {
    reason: "Java converter rewrites the role query string",
    formats: ["java"],
  },
  SecurityPutRoleRequestExample1: {
    reason: "Java converter rewrites the role query string",
    formats: ["java"],
  },
  PutCustomRequestExample1: {
    reason: "Java client can't parse the custom service settings it builds",
    formats: ["java"],
  },
  PutCustomRequestExample2: {
    reason: "Java client can't parse the custom service settings it builds",
    formats: ["java"],
  },
  PutCustomRequestExample3: {
    reason: "Java client can't parse the custom service settings it builds",
    formats: ["java"],
  },
  PutCustomRequestExample4: {
    reason: "Java client can't parse the custom service settings it builds",
    formats: ["java"],
  },
  PutCustomRequestExample5: {
    reason: "Java client can't parse the custom service settings it builds",
    formats: ["java"],
  },
  IndicesCreateFromExample1: {
    reason: "Java client throws a NullPointerException building the request",
    formats: ["java"],
  },
  indicesSimulateIndexTemplateRequestExample1: {
    reason: "Java client throws a NullPointerException building the request",
    formats: ["java"],
  },
  SecurityPutRoleMappingRequestExample8: {
    reason: "Java client throws a NullPointerException building the request",
    formats: ["java"],
  },
  SnapshotCreateRequestExample1: {
    reason:
      "Java converter sends a comma-separated index list as one index name",
    formats: ["java"],
  },
  SnapshotRestoreRequestExample1: {
    reason:
      "Java converter sends a comma-separated index list as one index name",
    formats: ["java"],
  },
  EmbeddingRequestExample1: {
    reason:
      "Java converter sends a single value where the example has an object, or an array where it has a value",
    formats: ["java"],
  },
  QueryRolesRequestExample1: {
    reason: "Java client expands sort field names to objects",
    formats: ["java"],
  },
  QueryApiKeysRequestExample2: {
    reason: "Java client expands sort field names to objects",
    formats: ["java"],
  },
  MlGetBucketsExample1: {
    reason:
      "JavaScript exporter sends a digit-only string as a number, which Elasticsearch rejects for this field",
    formats: ["javascript"],
  },
  MlGetModelSnapshotsExample1: {
    reason:
      "JavaScript exporter sends a digit-only string as a number, which Elasticsearch rejects for this field",
    formats: ["javascript"],
  },
  MlGetOverallBucketsExample1: {
    reason:
      "JavaScript exporter sends a digit-only string as a number, which Elasticsearch rejects for this field",
    formats: ["javascript"],
  },
  MlGetRecordsExample1: {
    reason:
      "JavaScript exporter sends a digit-only string as a number, which Elasticsearch rejects for this field",
    formats: ["javascript"],
  },
  SecurityGrantApiKeyRequestExample1: {
    reason:
      "Go and Java clients send role_descriptors as an array, which Elasticsearch rejects (the bundled spec allows the array form)",
    formats: ["go", "java"],
  },
};

export function shouldBeSkipped(
  digest: string,
  format: string,
): string | false {
  const entry = skip[digest] ?? skip[digest.split("[", 1)[0]];
  const entries = entry === undefined ? [] : [entry].flat();
  const s = entries.find((e) => (e.formats ?? [format]).includes(format));
  return s ? s.reason : false;
}
