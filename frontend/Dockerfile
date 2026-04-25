FROM node:18-alpine AS builder

WORKDIR /app

COPY package*.json ./
RUN npm ci

COPY public ./public
COPY src ./src

ARG REACT_APP_API_URL=http://localhost:8080
ENV REACT_APP_API_URL=$REACT_APP_API_URL

RUN npm run build

FROM node:18-alpine AS production

WORKDIR /app

RUN npm install -g serve@14.2.0 && npm cache clean --force

COPY --from=builder /app/build ./build

EXPOSE 3000

USER node

CMD ["serve", "-s", "build", "-l", "3000"]
