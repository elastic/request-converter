#!/bin/bash

set -eo pipefail
set -x

GO_DIR=/tmp/go-test
BRANCH=$(jq -r .version package.json | grep -Eo "^[0-9]+\.[0-9]+")

if [[ "$1" == "" ]]; then
    rm -rf $GO_DIR
fi

if [ ! -d "$GO_DIR" ]; then
    mkdir -p $GO_DIR
    pushd $GO_DIR
    go mod init go-test
    echo "Installing go-elasticsearch from branch $BRANCH"
    go get github.com/elastic/go-elasticsearch/v9@$BRANCH ||
        (echo "Branch $BRANCH not found. Using main branch." &&
            go get github.com/elastic/go-elasticsearch/v9@main)
    # Compile the typed client once, so the first test doesn't spend its timeout on it.
    cat >main.go <<'EOF'
package main

import "github.com/elastic/go-elasticsearch/v9"

func main() { _, _ = elasticsearch.NewTypedClient(elasticsearch.Config{}) }
EOF
    go build -o main main.go
    popd
fi

if [[ "$1" != "" ]]; then
    cp "$1" "$GO_DIR/main.go"
    pushd $GO_DIR
    # go run caches every executable it builds (Go 1.24+), which fills the runner's disk over the whole suite.
    go build -o main main.go
    ./main
    popd
fi
