# syntax=docker/dockerfile:1

# One image that can BOTH serve the app and run the full quality suite
# (npm test / coverage / lint / typecheck) — so everything works inside Docker.
FROM node:22-slim
WORKDIR /app

# Install ALL dependencies, including dev (vitest, @vitest/coverage-v8, testing-library,
# jsdom, eslint, typescript). NODE_ENV is unset here so npm does not prune devDependencies.
COPY package.json package-lock.json ./
RUN npm ci

# App source + configs (vitest.config.ts, eslint.config.js, tsconfig.json, index.html, ...).
COPY . .

# Build the client bundle into dist/.
RUN npm run build

EXPOSE 3000

# Default command serves the SPA + socket.io (npm start sets NODE_ENV=production itself).
# Run the test suite inside Docker with, e.g.:
#   docker compose run --rm redtetris npm run coverage
#   docker compose run --rm redtetris npm test
#   docker compose run --rm redtetris npm run lint
CMD ["npm", "start"]
