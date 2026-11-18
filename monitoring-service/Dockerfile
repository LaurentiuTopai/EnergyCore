# ---- Build ----
FROM golang:1.21-alpine AS builder

WORKDIR /app
COPY go.mod go.sum ./
RUN go mod download
COPY . .
RUN go build -o monitoring-service .

# ---- Run ----
FROM alpine:latest
WORKDIR /app
COPY --from=builder /app/monitoring-service .
EXPOSE 8084
CMD ["./monitoring-service"]
