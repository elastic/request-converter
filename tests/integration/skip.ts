type SkippedTest = {
  reason: string;
  formats?: string[];
};

const skip: Record<string, SkippedTest | SkippedTest[]> = {
  MultiTermVectorsRequestExample2: {
    reason: "client sends query properties in the body",
    formats: ["python", "javascript", "go"],
  },
  RenderSearchTemplateRequestExample1: {
    reason: "client uses a different URL alternative",
    formats: ["python", "javascript"],
  },
  CatFielddataRequestExample1: {
    reason: "client uses a different URL alternative",
    formats: ["python", "javascript", "php", "ruby", "go"],
  },
  indicesPutAliasRequestExample1: {
    reason: "client uses a different URL alternative",
    formats: ["ruby"],
  },
  indicesPutAliasRequestExample2: {
    reason: "client uses a different URL alternative",
    formats: ["ruby"],
  },
  indicesPutAliasRequestExample3: {
    reason: "client uses a different URL alternative",
    formats: ["ruby"],
  },
  IndicesDeleteAliasExample1: {
    reason: "client uses a different URL alternative",
    formats: ["ruby"],
  },
  PostChatCompletionRequestExample1: {
    reason: "client does not have this endpoint yet",
    formats: ["python"],
  },
  PostChatCompletionRequestExample2: {
    reason: "client does not have this endpoint yet",
    formats: ["python"],
  },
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
    formats: ["python", "go"],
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
  AsyncSearchGetRequestExample1: {
    reason: "typed client adds typed_keys parameter",
    formats: ["go"],
  },
  AsyncSearchSubmitRequestExample1: {
    reason: "typed client adds typed_keys parameter",
    formats: ["go"],
  },
  ClearScrollRequestExample1: {
    reason:
      "typed client canonicalizes request body (query shorthand, string/array coercion)",
    formats: ["go"],
  },
  EnrichPutPolicyExample1: {
    reason:
      "typed client canonicalizes request body (query shorthand, string/array coercion)",
    formats: ["go"],
  },
  MlEvaluateDataFrameRequestExample4: {
    reason:
      "typed client canonicalizes request body (query shorthand, string/array coercion)",
    formats: ["go"],
  },
  MlExplainDataFrameAnalyticsRequestExample1: {
    reason:
      "typed client canonicalizes request body (query shorthand, string/array coercion)",
    formats: ["go"],
  },
  MlPreviewDataFrameAnalyticsExample1: {
    reason:
      "typed client canonicalizes request body (query shorthand, string/array coercion)",
    formats: ["go"],
  },
  MlUpdateJobExample1: {
    reason:
      "typed client canonicalizes request body (query shorthand, string/array coercion)",
    formats: ["go"],
  },
  MsearchRequestExample1: {
    reason: "typed client adds typed_keys parameter",
    formats: ["go"],
  },
  MultiGetRequestExample2: {
    reason:
      "typed client canonicalizes request body (query shorthand, string/array coercion)",
    formats: ["go"],
  },
  MultiSearchTemplateRequestExample1: {
    reason: "typed client adds typed_keys parameter",
    formats: ["go"],
  },
  PreviewTransformRequestExample1: {
    reason:
      "typed client canonicalizes request body (query shorthand, string/array coercion)",
    formats: ["go"],
  },
  PutTransformRequestExample1: {
    reason:
      "typed client canonicalizes request body (query shorthand, string/array coercion)",
    formats: ["go"],
  },
  PutTransformRequestExample2: {
    reason:
      "typed client canonicalizes request body (query shorthand, string/array coercion)",
    formats: ["go"],
  },
  QueryApiKeysRequestExample1: {
    reason: "typed client adds typed_keys parameter",
    formats: ["go"],
  },
  QueryApiKeysRequestExample3: {
    reason: "typed client adds typed_keys parameter",
    formats: ["go"],
  },
  ReindexRequestExample10: {
    reason:
      "typed client canonicalizes request body (query shorthand, string/array coercion)",
    formats: ["go"],
  },
  ReindexRequestExample12: {
    reason:
      "typed client canonicalizes request body (query shorthand, string/array coercion)",
    formats: ["go"],
  },
  ReindexRequestExample13: {
    reason:
      "typed client canonicalizes request body (query shorthand, string/array coercion)",
    formats: ["go"],
  },
  ReindexRequestExample2: {
    reason:
      "typed client canonicalizes request body (query shorthand, string/array coercion)",
    formats: ["go"],
  },
  ReindexRequestExample3: {
    reason:
      "typed client canonicalizes request body (query shorthand, string/array coercion)",
    formats: ["go"],
  },
  ReindexRequestExample4: {
    reason:
      "typed client canonicalizes request body (query shorthand, string/array coercion)",
    formats: ["go"],
  },
  ReindexRequestExample5: {
    reason:
      "typed client canonicalizes request body (query shorthand, string/array coercion)",
    formats: ["go"],
  },
  ReindexRequestExample6: {
    reason:
      "typed client canonicalizes request body (query shorthand, string/array coercion)",
    formats: ["go"],
  },
  ReindexRequestExample7: {
    reason:
      "typed client canonicalizes request body (query shorthand, string/array coercion)",
    formats: ["go"],
  },
  ReindexRequestExample9: {
    reason:
      "typed client canonicalizes request body (query shorthand, string/array coercion)",
    formats: ["go"],
  },
  RollupSearchRequestExample1: {
    reason: "typed client adds typed_keys parameter",
    formats: ["go"],
  },
  SearchApplicationsSearchRequestExample1: {
    reason: "typed client adds typed_keys parameter",
    formats: ["go"],
  },
  SearchRequestExample1: {
    reason: "typed client adds typed_keys parameter",
    formats: ["go"],
  },
  SearchRequestExample2: {
    reason: "typed client adds typed_keys parameter",
    formats: ["go"],
  },
  SearchRequestExample3: {
    reason: "typed client adds typed_keys parameter",
    formats: ["go"],
  },
  SearchTemplateRequestExample1: {
    reason: "typed client adds typed_keys parameter",
    formats: ["go"],
  },
  SecurityPutRoleMappingRequestExample1: {
    reason:
      "typed client canonicalizes request body (query shorthand, string/array coercion)",
    formats: ["go"],
  },
  SecurityPutRoleMappingRequestExample3: {
    reason:
      "typed client canonicalizes request body (query shorthand, string/array coercion)",
    formats: ["go"],
  },
  SecurityPutRoleMappingRequestExample4: {
    reason:
      "typed client canonicalizes request body (query shorthand, string/array coercion)",
    formats: ["go"],
  },
  SecurityPutRoleMappingRequestExample5: {
    reason:
      "typed client canonicalizes request body (query shorthand, string/array coercion)",
    formats: ["go"],
  },
  SecurityPutRoleMappingRequestExample6: {
    reason:
      "typed client canonicalizes request body (query shorthand, string/array coercion)",
    formats: ["go"],
  },
  SecurityPutRoleMappingRequestExample7: {
    reason:
      "typed client canonicalizes request body (query shorthand, string/array coercion)",
    formats: ["go"],
  },
  SecurityPutRoleMappingRequestExample8: {
    reason:
      "typed client canonicalizes request body (query shorthand, string/array coercion)",
    formats: ["go"],
  },
  SecurityPutRoleMappingRequestExample9: {
    reason:
      "typed client canonicalizes request body (query shorthand, string/array coercion)",
    formats: ["go"],
  },
  SnapshotCreateRequestExample1: {
    reason:
      "typed client canonicalizes request body (query shorthand, string/array coercion)",
    formats: ["go"],
  },
  SnapshotRestoreRequestExample1: {
    reason:
      "typed client canonicalizes request body (query shorthand, string/array coercion)",
    formats: ["go"],
  },
  SynonymsPutRequestExample1: {
    reason:
      "typed client canonicalizes request body (query shorthand, string/array coercion)",
    formats: ["go"],
  },
  UpdateTransformRequestExample1: {
    reason:
      "typed client canonicalizes request body (query shorthand, string/array coercion)",
    formats: ["go"],
  },
  indicesAnalyzeRequestExample1: {
    reason:
      "typed client canonicalizes request body (query shorthand, string/array coercion)",
    formats: ["go"],
  },
  indicesAnalyzeRequestExample3: {
    reason:
      "typed client canonicalizes request body (query shorthand, string/array coercion)",
    formats: ["go"],
  },
  indicesAnalyzeRequestExample4: {
    reason:
      "typed client canonicalizes request body (query shorthand, string/array coercion)",
    formats: ["go"],
  },
  indicesAnalyzeRequestExample5: {
    reason:
      "typed client canonicalizes request body (query shorthand, string/array coercion)",
    formats: ["go"],
  },
  indicesAnalyzeRequestExample6: {
    reason:
      "typed client canonicalizes request body (query shorthand, string/array coercion)",
    formats: ["go"],
  },
  indicesAnalyzeRequestExample7: {
    reason:
      "typed client canonicalizes request body (query shorthand, string/array coercion)",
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
  ListReindexRequestExample2: {
    reason: "PHP does not currently include reindex endpoints",
    formats: ["php"],
  },
  MlGetInfluencersExample1: {
    reason: "example includes quotes in query argument",
    formats: ["curl"],
  },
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
  SearchApplicationPutRequestExample1: {
    reason: "Go client type is missing a field the example uses",
    formats: ["go"],
  },
  PutTransformRequestExample3: {
    reason: "Go client type is missing a field the example uses",
    formats: ["go"],
  },
  IndicesPutSettingsRequestExample1: {
    reason: "Go client setter for this parameter takes the body field's type",
    formats: ["go"],
  },
  indicesPutSettingsRequestExample2: {
    reason: "Go client setter for this parameter takes the body field's type",
    formats: ["go"],
  },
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
  PutScriptRequestExample1: {
    reason:
      "example uses template placeholders where the Go client types need numbers",
    formats: ["go"],
  },
  ReindexRequestExample11: {
    reason:
      "example uses a function_score shorthand the Go client types do not support",
    formats: ["go"],
  },
  CatJobsRequestExample1: {
    reason: "go-elasticsearch sends the h parameter as expand_wildcards",
    formats: ["go"],
  },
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
  QueryApiKeysRequestExample2: {
    reason: "Go client always sends typed_keys",
    formats: ["go"],
  },
  WatcherExecuteRequestExample3: {
    reason: "Go client types need an enum for the compare condition operator",
    formats: ["go"],
  },
  WatcherPutWatchRequestExample1: {
    reason:
      "example uses a number in a match query and from/to in a range query",
    formats: ["go"],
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
      "Go client sends role_descriptors as an array, which Elasticsearch rejects (the spec allows the array form)",
    formats: ["go"],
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
