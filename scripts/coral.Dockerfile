# Runs the Coral CLI inside Ubuntu 24.04 (glibc 2.39) so it works on hosts whose glibc is
# older than the prebuilt binary requires (e.g. Linux Mint 21.3 / Ubuntu 22.04 = glibc 2.35).
# Build:  docker build -f scripts/coral.Dockerfile -t secondmind-coral .
# Used via scripts/coral-docker.sh (set CORAL_BIN to that wrapper in .env).
FROM ubuntu:24.04
RUN apt-get update \
 && apt-get install -y --no-install-recommends curl ca-certificates git \
 && rm -rf /var/lib/apt/lists/*
RUN curl -fsSL https://withcoral.com/install.sh | sh \
 && cp /root/.local/bin/coral /usr/local/bin/coral \
 && coral --version
ENTRYPOINT ["coral"]
