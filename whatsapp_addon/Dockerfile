ARG BUILD_FROM
FROM ${BUILD_FROM}

RUN apk add --no-cache nodejs npm

WORKDIR /
COPY package.json package-lock.json /
RUN npm ci --omit=dev --no-audit --no-fund && npm cache clean --force

COPY . /
RUN chmod a+x /run.sh /finish.sh

EXPOSE 3000
CMD [ "/run.sh" ]
