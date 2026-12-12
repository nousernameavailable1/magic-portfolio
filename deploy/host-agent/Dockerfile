FROM docker:29-cli@sha256:7033d6e9290fd5ef08d3844decb87257ec87670a62865d5be57f8fa10bbb3a08

RUN apk add --no-cache python3
WORKDIR /app
COPY agent.py healthcheck.py ./
ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1
ENTRYPOINT ["python3", "/app/agent.py"]
