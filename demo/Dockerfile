FROM node:24-bookworm AS node
FROM ghcr.io/charmbracelet/vhs
COPY --from=node /usr/local/bin/node /usr/local/bin/node
COPY dist /app/dist
COPY package.json /app/
COPY demo /demo
RUN printf '#!/bin/sh\nexec node --import /demo/ages.mjs /app/dist/cli.js --lang "$DEMO_LANG"\n' > /usr/local/bin/npx && chmod +x /usr/local/bin/npx /demo/setup.sh
ENTRYPOINT ["/demo/setup.sh"]
