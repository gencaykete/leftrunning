#!/bin/bash
# Starts sample servers, then records. Memory, orphaning, connections and the deleted folder are real.
# Git dates are set below and process ages are staged by ages.mjs, because nobody wants to wait four days for a recording.
set -e
serve() { # project, script, arguments, port, megabytes, days since git activity
  local dir="$HOME/code/$1"
  mkdir -p "$dir/$(dirname "$2")" "$dir/.git"
  echo '{}' > "$dir/package.json"
  touch -d "$6 days ago" "$dir/.git/HEAD"
  echo "globalThis.m = Buffer.alloc($5 * 1048576, 1); require('net').createServer(() => {}).listen($4)" > "$dir/$2"
  # The subshell exits at once, which leaves the server orphaned.
  (cd "$dir"; nohup node "$2" $3 >/dev/null 2>&1 &)
}
serve old-blog node_modules/next/dist/bin/next.js dev 3000 700 12
serve demo-app node_modules/vite/bin/vite.js "" 5173 380 6
serve pricing-test node_modules/astro/astro.js dev 4321 240 9
serve shop node_modules/next/dist/bin/next.js dev 3001 420 0
for port in 3000 5173 4321 3001; do
  until (exec 3<>"/dev/tcp/127.0.0.1/$port") 2>/dev/null; do sleep 0.2; done
done
(node -e 'require("net").connect(3001, "127.0.0.1")' >/dev/null 2>&1 &)
rm -rf "$HOME/code/demo-app"
sleep 1
cd "$HOME/code"
sed "s#OUTPUT#/out/demo.$DEMO_LANG.gif#" /demo/demo.tape > /tmp/demo.tape
exec vhs /tmp/demo.tape
