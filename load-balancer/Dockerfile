# ---- Build ----
FROM golang:1.21-alpine AS builder

WORKDIR /app
COPY go.mod go.sum ./
RUN go mod download
COPY . .
RUN go build -o load-balancer .

# ---- Run ----
FROM alpine:latest
WORKDIR /app
COPY --from=builder /app/load-balancer .
CMD ["./load-balancer"]
