FROM node:20-alpine

WORKDIR /app

COPY package.json yarn.lock* ./
RUN yarn install

COPY . .

ARG MONGO_URL
ARG DB_NAME
ARG JWT_SECRET
ENV MONGO_URL=$MONGO_URL
ENV DB_NAME=$DB_NAME
ENV JWT_SECRET=$JWT_SECRET

RUN yarn build

EXPOSE 3000
CMD sh -c "npx next start -p ${PORT:-3000}"
