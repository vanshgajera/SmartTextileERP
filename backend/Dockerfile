FROM node:22-alpine

WORKDIR /app

COPY package*.json ./
RUN npm ci --omit=dev

COPY . .

RUN mkdir -p /app/uploads/logos /app/uploads/designs /app/uploads/documents

EXPOSE 5000

CMD ["node", "server.js"]
