#!/bin/sh
# Records demo/demo.en.gif and demo/demo.tr.gif. Needs Docker.
set -e
cd "$(dirname "$0")/.."
npm run build
docker build -q -t leftrunning-demo -f demo/Dockerfile .
docker run --rm --init -e DEMO_LANG=en -v "$PWD/demo:/out" leftrunning-demo & en=$!
docker run --rm --init -e DEMO_LANG=tr -v "$PWD/demo:/out" leftrunning-demo & tr=$!
wait $en
wait $tr
