# ---- Build ----
FROM golang:1.21-alpine AS builder

WORKDIR /app
COPY go.mod go.sum ./
RUN go mod download
COPY . .
RUN go build -o websocket-service .

# ---- Run ----
FROM alpine:latest
WORKDIR /app
COPY --from=builder /app/websocket-service .
EXPOSE 8085
CMD ["./websocket-service"]
