type SkippedTest = {
  reason: string;
  formats?: string[];
};

const skip: Record<string, SkippedTest | SkippedTest[]> = {
  MultiTermVectorsRequestExample2: [
    {
      reason: "client sends query properties in the body",
      formats: ["python", "javascript", "go"],
    },
    {
      reason: "CLI converter cannot map request body to schema flags",
      formats: ["cli"],
    },
  ],
  RenderSearchTemplateRequestExample1: [
    {
      reason: "client uses a different URL alternative",
      formats: ["python", "javascript"],
    },
    {
      reason: "CLI converter cannot map request body to schema flags",
      formats: ["cli"],
    },
  ],
  CatFielddataRequestExample1: {
    reason: "client uses a different URL alternative",
    formats: ["python", "javascript", "php", "ruby", "go", "cli"],
  },
  indicesPutAliasRequestExample1: {
    reason: "client uses a different URL alternative",
    formats: ["ruby", "go", "cli"],
  },
  indicesPutAliasRequestExample2: {
    reason: "client uses a different URL alternative",
    formats: ["ruby", "cli"],
  },
  indicesPutAliasRequestExample3: {
    reason: "client uses a different URL alternative",
    formats: ["ruby", "javascript", "cli"],
  },
  IndicesDeleteAliasExample1: {
    reason: "client uses a different URL alternative",
    formats: ["ruby", "cli"],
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
  StreamInferenceRequestExample1: [
    {
      reason: "client does not implement streaming endpoints",
      formats: ["python"],
    },
    { reason: "Go client sends a single value as an array", formats: ["go"] },
  ],
  MlGetBucketsExample1: {
    reason: "client converts string to a number",
    formats: ["javascript", "cli"],
  },
  MlGetModelSnapshotsExample1: {
    reason: "client converts string to a number",
    formats: ["javascript", "cli"],
  },
  MlGetOverallBucketsExample1: {
    reason: "client converts string to a number",
    formats: ["javascript", "cli"],
  },
  MlGetRecordsExample1: {
    reason: "client converts string to a number",
    formats: ["javascript", "cli"],
  },
  SamlServiceProviderMetadataRequestExample1: {
    reason: "client implements this endpoints as PUT, but example uses POST",
    formats: ["php", "ruby"],
  },
  SecurityInvalidateApiKeyRequestExample5: {
    reason: "example passes boolean in string format",
    formats: ["python", "go", "cli"],
  },
  SnapshotRestoreRequestExample2: [
    {
      reason: "example passes invalid `indices` field in the body",
      formats: ["python", "go"],
    },
    {
      reason: "CLI converter cannot map request body to schema flags",
      formats: ["cli"],
    },
  ],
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
  AsyncSearchSubmitRequestExample1: [
    {
      reason: "typed client adds typed_keys parameter",
      formats: ["go"],
    },
    {
      reason: "CLI converter cannot map request body to schema flags",
      formats: ["cli"],
    },
  ],
  ClearScrollRequestExample1: {
    reason:
      "typed client canonicalizes request body (query shorthand, string/array coercion)",
    formats: ["go"],
  },
  ClusterPutComponentTemplateRequestExample2: {
    reason:
      "typed client canonicalizes request body (query shorthand, string/array coercion)",
    formats: ["go"],
  },
  CountRequestExample1: {
    reason:
      "typed client canonicalizes request body (query shorthand, string/array coercion)",
    formats: ["go"],
  },
  DeleteByQueryRequestExample2: {
    reason:
      "typed client canonicalizes request body (query shorthand, string/array coercion)",
    formats: ["go"],
  },
  DeleteByQueryRequestExample3: {
    reason:
      "typed client canonicalizes request body (query shorthand, string/array coercion)",
    formats: ["go"],
  },
  EnrichPutPolicyExample1: {
    reason:
      "typed client canonicalizes request body (query shorthand, string/array coercion)",
    formats: ["go"],
  },
  IndicesPutIndexTemplateRequestExample1: [
    {
      reason:
        "typed client canonicalizes request body (query shorthand, string/array coercion)",
      formats: ["go"],
    },
    {
      reason: "CLI converter serializes string-or-array flag as JSON string",
      formats: ["cli"],
    },
  ],
  IndicesPutIndexTemplateRequestExample2: [
    {
      reason:
        "typed client canonicalizes request body (query shorthand, string/array coercion)",
      formats: ["go"],
    },
    {
      reason: "CLI converter serializes string-or-array flag as JSON string",
      formats: ["cli"],
    },
  ],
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
  MlPostCalendarEventsExample1: {
    reason:
      "typed client canonicalizes request body (query shorthand, string/array coercion)",
    formats: ["go"],
  },
  MlPreviewDataFrameAnalyticsExample1: {
    reason:
      "typed client canonicalizes request body (query shorthand, string/array coercion)",
    formats: ["go"],
  },
  MlUpdateDatafeedExample1: {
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
  ReindexRequestExample3: [
    {
      reason:
        "typed client canonicalizes request body (query shorthand, string/array coercion)",
      formats: ["go"],
    },
    {
      reason:
        "CLI does not coerce numeric string for number-or-string union flag",
      formats: ["cli"],
    },
  ],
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
  SearchMvtRequestExample1: [
    {
      reason:
        "typed client canonicalizes request body (query shorthand, string/array coercion)",
      formats: ["go"],
    },
    {
      reason: "CLI converter serializes string-or-array flag as JSON string",
      formats: ["cli"],
    },
  ],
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
  SecurityQueryUserRequestExample1: {
    reason:
      "typed client canonicalizes request body (query shorthand, string/array coercion)",
    formats: ["go"],
  },
  SnapshotCreateRequestExample1: [
    {
      reason:
        "typed client canonicalizes request body (query shorthand, string/array coercion)",
      formats: ["go"],
    },
    {
      reason: "CLI splits comma-separated indices into an array",
      formats: ["cli"],
    },
  ],
  SnapshotRestoreRequestExample1: [
    {
      reason:
        "typed client canonicalizes request body (query shorthand, string/array coercion)",
      formats: ["go"],
    },
    {
      reason: "CLI splits comma-separated indices into an array",
      formats: ["cli"],
    },
  ],
  SynonymsPutRequestExample1: {
    reason:
      "typed client canonicalizes request body (query shorthand, string/array coercion)",
    formats: ["go"],
  },
  TextEmbeddingRequestExample1: {
    reason:
      "typed client canonicalizes request body (query shorthand, string/array coercion)",
    formats: ["go"],
  },
  UpdateByQueryRequestExample2: {
    reason:
      "typed client canonicalizes request body (query shorthand, string/array coercion)",
    formats: ["go"],
  },
  UpdateByQueryRequestExample3: {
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
  indicesCreateRequestExample1: {
    reason:
      "typed client canonicalizes request body (query shorthand, string/array coercion)",
    formats: ["go"],
  },
  indicesCreateRequestExample2: {
    reason:
      "typed client canonicalizes request body (query shorthand, string/array coercion)",
    formats: ["go"],
  },
  indicesCreateRequestExample3: {
    reason:
      "typed client canonicalizes request body (query shorthand, string/array coercion)",
    formats: ["go"],
  },
  indicesPutTemplateRequestExample2: [
    {
      reason:
        "typed client canonicalizes request body (query shorthand, string/array coercion)",
      formats: ["go"],
    },
    {
      reason: "CLI converter serializes string-or-array flag as JSON string",
      formats: ["cli"],
    },
  ],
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
  ExplainRequestExample1: {
    reason: "Go client sends the full form of a shorthand value",
    formats: ["go"],
  },
  UpdateRequestExample4: {
    reason: "Go client sends the full form of a shorthand value",
    formats: ["go"],
  },
  UpdateRequestExample5: {
    reason: "Go client sends the full form of a shorthand value",
    formats: ["go"],
  },
  UpdateRequestExample6: {
    reason: "Go client sends the full form of a shorthand value",
    formats: ["go"],
  },
  UpdateByQueryRequestExample1: {
    reason: "Go client sends the full form of a shorthand value",
    formats: ["go"],
  },
  GraphExploreRequestExample1: {
    reason: "Go client sends the full form of a shorthand value",
    formats: ["go"],
  },
  indicesCreateRequestExample6: {
    reason: "Go client sends the full form of a shorthand value",
    formats: ["go"],
  },
  SecurityQueryUserRequestExample2: {
    reason: "Go client sends the full form of a shorthand value",
    formats: ["go"],
  },
  MultiGetRequestExample4: {
    reason: "Go client sends a single value as an array",
    formats: ["go"],
  },
  CompletionRequestExample1: {
    reason: "Go client sends a single value as an array",
    formats: ["go"],
  },
  SparseEmbeddingRequestExample1: {
    reason: "Go client sends a single value as an array",
    formats: ["go"],
  },
  SecurityGrantApiKeyRequestExample1: {
    reason: "Go client sends a single value as an array",
    formats: ["go"],
  },
  CreateFollowIndexRequestExample1: [
    {
      reason: "Go client expands dotted setting names into nested objects",
      formats: ["go"],
    },
    {
      reason:
        "CLI does not coerce numeric string for number-or-string union flag",
      formats: ["cli"],
    },
  ],
  IndicesPutDataStreamSettingsRequestExample1: {
    reason: "Go client expands dotted setting names into nested objects",
    formats: ["go"],
  },
  indicesSimulateTemplateRequestExample1: [
    {
      reason: "Go client expands dotted setting names into nested objects",
      formats: ["go"],
    },
    {
      reason: "CLI converter serializes string-or-array flag as JSON string",
      formats: ["cli"],
    },
  ],
  ClusterPutComponentTemplateRequestExample1: {
    reason: "Go client changes a value between number, boolean and string",
    formats: ["go"],
  },
  indicesPutTemplateRequestExample1: [
    {
      reason: "Go client changes a value between number, boolean and string",
      formats: ["go"],
    },
    {
      reason: "CLI converter serializes string-or-array flag as JSON string",
      formats: ["cli"],
    },
  ],
  indicesRolloverRequestExample1: {
    reason: "Go client changes a value between number, boolean and string",
    formats: ["go"],
  },
  LogstashPutPipelineRequestExample1: [
    {
      reason: "Go client changes a value between number, boolean and string",
      formats: ["go"],
    },
    {
      reason: "CLI converter cannot map request body to schema flags",
      formats: ["cli"],
    },
  ],
  SimulateIngestRequestExample4: {
    reason: "Go client changes a value between number, boolean and string",
    formats: ["go"],
  },
  MlEvaluateDataFrameRequestExample1: {
    reason: "Go client omits empty objects",
    formats: ["go"],
  },
  MlEvaluateDataFrameRequestExample5: {
    reason: "Go client omits empty objects",
    formats: ["go"],
  },
  SecurityBulkUpdateApiKeysRequestExample2: [
    {
      reason: "Go client omits empty objects",
      formats: ["go"],
    },
    {
      reason: "CLI converter serializes string-or-array flag as JSON string",
      formats: ["cli"],
    },
  ],
  UpdateApiKeyRequestExample2: {
    reason: "Go client omits empty objects",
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
  CatJobsRequestExample1: [
    {
      reason: "go-elasticsearch sends the h parameter as expand_wildcards",
      formats: ["go"],
    },
    {
      reason: "CLI schema rejects short column aliases in h parameter",
      formats: ["cli"],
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
  indicesPutMappingRequestExample1: {
    reason: 'Go client adds the default "type": "object" to object fields',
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
  DeleteAutoscalingPolicyRequestExample1: {
    reason: "CLI does not support this endpoint",
    formats: ["cli"],
  },
  GetAutoscalingCapacityRequestExample1: {
    reason: "CLI does not support this endpoint",
    formats: ["cli"],
  },
  GetAutoscalingPolicyRequestExample1: {
    reason: "CLI does not support this endpoint",
    formats: ["cli"],
  },
  PutAutoscalingPolicyRequestExample1: {
    reason: "CLI does not support this endpoint",
    formats: ["cli"],
  },
  PutAutoscalingPolicyRequestExample2: {
    reason: "CLI does not support this endpoint",
    formats: ["cli"],
  },
  ConnectorUpdateLastSyncRequestExample1: {
    reason: "CLI does not support this endpoint",
    formats: ["cli"],
  },
  ShutdownDeleteNodeRequestExample1: {
    reason: "CLI does not support this endpoint",
    formats: ["cli"],
  },
  ShutdownGetNodeRequestExample1: {
    reason: "CLI does not support this endpoint",
    formats: ["cli"],
  },
  ShutdownPutNodeRequestExample1: {
    reason: "CLI does not support this endpoint",
    formats: ["cli"],
  },
  PutLifecycleRequestExample1: {
    reason: "CLI converter cannot map request body to schema flags",
    formats: ["cli"],
  },
  SnapshotCreateRepositoryRequestExample1: {
    reason: "CLI converter cannot map request body to schema flags",
    formats: ["cli"],
  },
  SnapshotCreateRepositoryRequestExample2: {
    reason: "CLI converter cannot map request body to schema flags",
    formats: ["cli"],
  },
  SnapshotCreateRepositoryRequestExample3: {
    reason: "CLI converter cannot map request body to schema flags",
    formats: ["cli"],
  },
  SnapshotCreateRepositoryRequestExample4: {
    reason: "CLI converter cannot map request body to schema flags",
    formats: ["cli"],
  },
  SnapshotCreateRepositoryRequestExample5: {
    reason: "CLI converter cannot map request body to schema flags",
    formats: ["cli"],
  },
  SnapshotCreateRepositoryRequestExample6: {
    reason: "CLI converter cannot map request body to schema flags",
    formats: ["cli"],
  },
  indicesAnalyzeRequestExample2: {
    reason: "CLI converter serializes string-or-array flag as JSON string",
    formats: ["cli"],
  },
  MlPutDatafeedExample1: {
    reason: "CLI converter serializes string-or-array flag as JSON string",
    formats: ["cli"],
  },
  SecurityBulkUpdateApiKeysRequestExample1: {
    reason: "CLI converter serializes string-or-array flag as JSON string",
    formats: ["cli"],
  },
  SamlAuthenticateRequestExample1: {
    reason: "CLI converter serializes string-or-array flag as JSON string",
    formats: ["cli"],
  },
  SamlCompleteLogoutRequestExample1: {
    reason: "CLI converter serializes string-or-array flag as JSON string",
    formats: ["cli"],
  },
  SamlCompleteLogoutRequestExample2: {
    reason: "CLI converter serializes string-or-array flag as JSON string",
    formats: ["cli"],
  },
  DeleteByQueryRequestExample4: {
    reason:
      "CLI does not coerce numeric string for number-or-string union flag",
    formats: ["cli"],
  },
  UpdateByQueryRequestExample4: {
    reason:
      "CLI does not coerce numeric string for number-or-string union flag",
    formats: ["cli"],
  },
  PutLlamaRequestExample3: {
    reason:
      "CLI schema requires underscore task_type instead of hyphenated path value",
    formats: ["cli"],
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
