FROM golang:alpine AS builder
ENV GOTOOLCHAIN=auto
WORKDIR /app
COPY go.mod go.sum ./
RUN go mod download
COPY . .
RUN CGO_ENABLED=0 GOOS=linux go build -o device-service .

FROM alpine:latest
WORKDIR /app
COPY --from=builder /app/device-service .
EXPOSE 8082
CMD ["./device-service"]
