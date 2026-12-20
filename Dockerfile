# --- Stage 1: Build the static SPA ---
# Node 20 matches the version CI (.github/workflows/ci.yml) builds and tests with.
FROM node:20-alpine AS build
WORKDIR /app

# Install dependencies first so this layer is cached until the lockfile changes.
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund

COPY . .

# Same-origin deployment: nginx proxies /api to the backend service, so the API base URL is
# intentionally empty. It must be defined (not just absent), otherwise template strings like
# `${import.meta.env.VITE_API_BASE_URL}/api` would compile to "undefined/api".
ENV VITE_API_BASE_URL=""

# `npm run build` runs the prebuild hook (champion tags from ddragon), `tsc -b` and `vite build`.
# Any failure here fails the image build, so a broken build never produces a deployable image.
RUN npm run build

# --- Stage 2: Serve with nginx ---
FROM nginx:stable-alpine
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html

EXPOSE 80
