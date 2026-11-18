package main

import (
	"context"
	"encoding/json"
	"fmt"
	"log"
	"time"

	kafka "github.com/segmentio/kafka-go"
)

var userProducer *kafka.Writer

// InitKafkaProducer initializeaza producatorul Kafka pentru user-events
func InitKafkaProducer() {
	broker := getEnv("KAFKA_BROKER", "kafka:9092")
	userProducer = &kafka.Writer{
		Addr:         kafka.TCP(broker),
		Topic:        "user-events",
		Balancer:     &kafka.LeastBytes{},
		WriteTimeout: 5 * time.Second,
		ReadTimeout:  5 * time.Second,
	}
	fmt.Printf("[KAFKA] User Producer initializat -> broker=%s topic=user-events\n", broker)
}


// PublishUserEvent trimite un event pe topicul user-events
// action: "created" | "updated" | "deleted"
func PublishUserEvent(action string, userID int, payload interface{}) {
	if userProducer == nil {
		return
	}

	event := map[string]interface{}{
		"action":    action,
		"user_id":   userID,
		"payload":   payload,
		"timestamp": time.Now().UTC().Format(time.RFC3339),
	}

	data, err := json.Marshal(event)
	if err != nil {
		log.Printf("[KAFKA] Eroare la serializarea eventului: %v\n", err)
		return
	}

	err = userProducer.WriteMessages(context.Background(),
		kafka.Message{Value: data},
	)
	if err != nil {
		log.Printf("[KAFKA] Eroare la trimiterea eventului user (%s): %v\n", action, err)
		return
	}

	log.Printf("[KAFKA] Event publicat -> topic=user-events | action=%s | user_id=%d\n", action, userID)
}
