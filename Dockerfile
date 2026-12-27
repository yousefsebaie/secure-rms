# Security-hardened RMS auth service
FROM node:22-slim

WORKDIR /app

# Install production dependencies only, using the lockfile for reproducibility.
COPY package*.json ./
RUN npm ci --omit=dev

# Application code.
COPY src ./src

# Writable data directory for the SQLite file, owned by the non-root user.
RUN mkdir -p /app/data && chown -R node:node /app
USER node

ENV NODE_ENV=production
ENV DB_PATH=/app/data/app.db
EXPOSE 5001

# JWT_SECRET must be supplied at runtime (see docker-compose.yml / README).
CMD ["node", "src/server.js"]
