# Cheerio-based actor: small image, no browser. Switch to
# apify/actor-node-playwright-chrome only if the target genuinely needs JS rendering —
# browser actors cost ~5-10x the compute per result and mis-priced compute is the
# documented way an actor nets $0 (see /research/04).
FROM apify/actor-node:20

COPY package*.json ./

RUN npm --quiet set progress=false \
    && npm install --omit=dev --omit=optional \
    && echo "Installed NPM packages:" \
    && (npm list --omit=dev --all || true) \
    && echo "Node.js version:" \
    && node --version

COPY . ./

CMD npm start --silent
