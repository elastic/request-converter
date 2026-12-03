export function convert(request) {
  if (request.api === "cat.indices") {
    const error = new Error(
      `The CLI does not support the '${request.api}' endpoint`,
    );
    error.code = "unsupported_endpoint";
    error.api = request.api;
    throw error;
  }
  if (request.api === "search") throw new Error("body does not match");
  return request.api;
}
