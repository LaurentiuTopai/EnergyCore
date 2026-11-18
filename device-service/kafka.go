package main

import (
	"context"
	"encoding/json"
	"fmt"
	"log"
	"time"

	kafka "github.com/segmentio/kafka-go"
)

var deviceProducer *kafka.Writer

// InitKafkaProducer initializeaza producatorul Kafka pentru device-events
func InitKafkaProducer() {
	broker := getEnv("KAFKA_BROKER", "kafka:9092")
	deviceProducer = &kafka.Writer{
		Addr:         kafka.TCP(broker),
		Topic:        "device-events",
		Balancer:     &kafka.LeastBytes{},
		WriteTimeout: 5 * time.Second,
		ReadTimeout:  5 * time.Second,
	}
	fmt.Printf("[KAFKA] Device Producer initializat -> broker=%s topic=device-events\n", broker)
}


// PublishDeviceEvent trimite un event pe topicul device-events
// action: "created" | "updated" | "deleted"
func PublishDeviceEvent(action string, deviceID int, userID int, payload interface{}) {
	if deviceProducer == nil {
		return
	}

	event := map[string]interface{}{
		"action":    action,
		"device_id": deviceID,
		"user_id":   userID,
		"payload":   payload,
		"timestamp": time.Now().UTC().Format(time.RFC3339),
	}

	data, err := json.Marshal(event)
	if err != nil {
		log.Printf("[KAFKA] Eroare la serializarea eventului: %v\n", err)
		return
	}

	err = deviceProducer.WriteMessages(context.Background(),
		kafka.Message{Value: data},
	)
	if err != nil {
		log.Printf("[KAFKA] Eroare la trimiterea eventului device (%s): %v\n", action, err)
		return
	}

	log.Printf("[KAFKA] Event publicat -> topic=device-events | action=%s | device_id=%d | user_id=%d\n", action, deviceID, userID)
}
