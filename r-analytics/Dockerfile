FROM rocker/r-ver:4.4.1

RUN apt-get update && apt-get install -y --no-install-recommends \
  libcurl4-openssl-dev \
  libssl-dev \
  libxml2-dev \
  libsodium-dev \
  zlib1g-dev \
  && rm -rf /var/lib/apt/lists/*

RUN R -e "install.packages(c('plumber', 'dplyr', 'ggplot2', 'forecast', 'jsonlite'), repos='https://cloud.r-project.org')"

WORKDIR /app
COPY plumber.R /app/plumber.R

EXPOSE 8000
CMD ["R", "-e", "pr <- plumber::plumb('/app/plumber.R'); pr$run(host='0.0.0.0', port=as.numeric(Sys.getenv('PORT', '8000')))"]
