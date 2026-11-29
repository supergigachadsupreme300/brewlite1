FROM node:18-alpine
WORKDIR /usr/src/app
RUN apk add --no-cache openssl libc6-compat
COPY package.json package-lock.json* ./
RUN npm install --production=false
COPY . .
RUN npx prisma generate
EXPOSE 8000
CMD ["sh", "-c", "npx prisma db push --accept-data-loss && npx prisma generate && npm run start:dev"]
