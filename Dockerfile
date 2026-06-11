# ─── Backend Dockerfile ───────────────────────────────────────────────────────
FROM node:20-alpine AS backend

WORKDIR /app/backend

# Install dependencies
COPY backend/package*.json ./
RUN npm ci --only=production

# Copy source
COPY backend/ .

# Create uploads directory
RUN mkdir -p uploads logs

EXPOSE 5000

ENV NODE_ENV=production

CMD ["node", "server.js"]

# ─── Frontend Build Stage ──────────────────────────────────────────────────────
FROM node:20-alpine AS frontend-build

WORKDIR /app/frontend

COPY frontend/package*.json ./
RUN npm ci

COPY frontend/ .
RUN npm run build

# ─── Nginx Serve Frontend ─────────────────────────────────────────────────────
FROM nginx:alpine AS frontend

COPY --from=frontend-build /app/frontend/build /usr/share/nginx/html
COPY docker/nginx.conf /etc/nginx/conf.d/default.conf

EXPOSE 80
CMD ["nginx", "-g", "daemon off;"]
