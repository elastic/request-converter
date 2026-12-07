#!/bin/bash

set -eo pipefail
set -x

JAVA_DIR=/tmp/java-test
JAR=${JAVA_ES_REQUEST_CONVERTER_JAR:-$JAVA_DIR/converter/build/libs/java-request-converter-1.0.0.jar}

if [[ "$1" == "" ]]; then
    rm -rf $JAVA_DIR
fi

if [ ! -d "$JAVA_DIR" ]; then
    mkdir -p $JAVA_DIR
    # The converter's jar bundles elasticsearch-java and its dependencies, so it
    # is also the classpath to compile and run the examples.
    git clone --depth=1 https://github.com/elastic/java-request-converter $JAVA_DIR/converter
    pushd $JAVA_DIR/converter
    ./gradlew jar --quiet
    popd
fi

if [[ "$1" != "" ]]; then
    # Examples that don't compile with the others: compile and run on their own.
    java -cp "$JAR" "$1"
fi
