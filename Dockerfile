FROM node:22-slim
WORKDIR /app
COPY . .
RUN mkdir -p /data && chown node /data
ENV NODE_ENV=production DB_FILE=/data/ga-lift.db
USER node
EXPOSE 3000
CMD ["node", "server/server.js"]
