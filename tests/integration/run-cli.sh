#!/usr/bin/env bash

set -eo pipefail

CLI_DIR=/tmp/cli-test

if [[ "$1" == "" ]]; then
    rm -rf "$CLI_DIR"
    CONVERTER_VER=$(node -p 'require("./package.json").peerDependencies["@elastic/request-converter-cli"]')
    # Bump with the @elastic/request-converter-cli peer. Latest can reject flags the converter emits.
    CLI_VER=0.8.0
    mkdir -p "$CLI_DIR/bin"
    echo '{"private":true}' > "$CLI_DIR/package.json"
    npm --prefix "$CLI_DIR" install "@elastic/cli@${CLI_VER}" "@elastic/request-converter-cli@${CONVERTER_VER}"
    mkdir -p node_modules/@elastic
    ln -sfn "$CLI_DIR/node_modules/@elastic/request-converter-cli" node_modules/@elastic/request-converter-cli
    cat >"$CLI_DIR/elasticrc.yml" <<'EOF'
current_context: ci
contexts:
  ci:
    elasticsearch:
      url: http://localhost:9876
      auth:
        api_key: ci
EOF
    chmod 600 "$CLI_DIR/elasticrc.yml"
    # Docs snippets omit --yes so copy-pasted destructive commands prompt in a
    # TTY. In non-interactive tests, retry with --yes only when asked.
    cat >"$CLI_DIR/bin/elastic" <<'EOF'
#!/usr/bin/env bash
set -eo pipefail
REAL_CLI="$(dirname "$0")/../node_modules/.bin/elastic"
err=$(mktemp)
trap 'rm -f "$err"' EXIT
if "$REAL_CLI" "$@" 2>"$err"; then
    exit 0
fi
if grep -q "Pass --yes to confirm this destructive action\." "$err"; then
    "$REAL_CLI" "$@" --yes
    exit $?
fi
cat "$err" >&2
exit 1
EOF
    chmod +x "$CLI_DIR/bin/elastic"
fi

if [[ "$1" != "" ]]; then
    if [[ ! -x "$CLI_DIR/bin/elastic" ]]; then
        echo "CLI test environment not set up. Run: npm run test:setup-cli" >&2
        exit 1
    fi
    ELASTIC_CLI_CONFIG_FILE="$CLI_DIR/elasticrc.yml" PATH="$CLI_DIR/bin:$PATH" bash "$1"
fi
