package main

import (
	"context"
	"encoding/json"
	"fmt"
	"log"
	"os"
	"time"

	kafka "github.com/segmentio/kafka-go"
)

type KafkaMessage struct {
	DeviceID  int     `json:"device_id"`
	EnergyKwh float64 `json:"energy_kwh"`
	Timestamp string  `json:"timestamp"`
}

func replicaID() string {
	return getEnv("REPLICA_ID", "0")
}

func getKafkaBroker() string {
	return getEnv("KAFKA_BROKER", "localhost:9092")
}

// startKafkaConsumer consuma topicul device-readings (energie)
func startKafkaConsumer() {
	broker := getKafkaBroker()
	// Fiecare replica citeste doar topicul ei, alimentat de load-balancer
	topic := "device-readings-" + replicaID()

	fmt.Println("Asteptam Kafka sa fie disponibil...")
	for i := 1; i <= 20; i++ {
		conn, err := kafka.DialLeader(context.Background(), "tcp", broker, topic, 0)
		if err == nil {
			conn.Close()
			break
		}
		fmt.Printf("Kafka nu e disponibil inca (%d/20), asteptam...\n", i)
		time.Sleep(3 * time.Second)
	}

	r := kafka.NewReader(kafka.ReaderConfig{
		Brokers:        []string{broker},
		Topic:          topic,
		GroupID:        "monitoring-group-" + replicaID(),
		MinBytes:       1,
		MaxBytes:       10e6,
		CommitInterval: time.Second,
		StartOffset:    kafka.LastOffset,
	})
	defer r.Close()

	log.Printf("[KAFKA] Energy Consumer pornit. Ascultam pe topicul '%s'\n", topic)

	for {
		msg, err := r.ReadMessage(context.Background())
		if err != nil {
			log.Printf("[KAFKA] Eroare la citirea mesajului: %v\n", err)
			if os.Getenv("STOP_CONSUMER") == "true" {
				break
			}
			time.Sleep(2 * time.Second)
			continue
		}

		var km KafkaMessage
		if err := json.Unmarshal(msg.Value, &km); err != nil {
			log.Printf("[KAFKA] Mesaj invalid: %s\n", string(msg.Value))
			continue
		}

		ts, err := time.Parse(time.RFC3339, km.Timestamp)
		if err != nil {
			ts = time.Now()
		}

		log.Printf("[KAFKA] Energie -> device_id=%d | energy_kwh=%.3f | timestamp=%s\n",
			km.DeviceID, km.EnergyKwh, km.Timestamp)

		if err := insertReading(km.DeviceID, km.EnergyKwh, ts); err != nil {
			log.Printf("[DB] Eroare la salvarea citirii in DB: %v\n", err)
			continue
		}
		checkOverconsumption(km.DeviceID, ts)
	}
}

// startSensorConsumer consuma topicul sensor-states si salveaza starea senzorilor in DB
func startSensorConsumer() {
	broker := getKafkaBroker()
	topic := "sensor-states-" + replicaID()

	// Mic delay pentru a nu concura cu energy consumer la startup-ul Kafka
	time.Sleep(5 * time.Second)

	r := kafka.NewReader(kafka.ReaderConfig{
		Brokers:        []string{broker},
		Topic:          topic,
		GroupID:        "sensor-monitoring-group-" + replicaID(),
		MinBytes:       1,
		MaxBytes:       10e6,
		CommitInterval: time.Second,
		StartOffset:    kafka.LastOffset,
	})
	defer r.Close()

	log.Printf("[KAFKA] Sensor Consumer pornit. Ascultam pe topicul '%s'\n", topic)

	for {
		msg, err := r.ReadMessage(context.Background())
		if err != nil {
			log.Printf("[KAFKA-SENSOR] Eroare la citirea mesajului: %v\n", err)
			time.Sleep(2 * time.Second)
			continue
		}

		var payload struct {
			DeviceID    int     `json:"device_id"`
			DeviceName  string  `json:"device_name"`
			Temperature float64 `json:"temperature"`
			Voltage     float64 `json:"voltage"`
			CurrentA    float64 `json:"current"`
			Status      string  `json:"status"`
			Timestamp   string  `json:"timestamp"`
		}
		if err := json.Unmarshal(msg.Value, &payload); err != nil {
			log.Printf("[KAFKA-SENSOR] Mesaj invalid: %s\n", string(msg.Value))
			continue
		}

		ts, err := time.Parse(time.RFC3339, payload.Timestamp)
		if err != nil {
			ts = time.Now()
		}

		icons := map[string]string{"normal": "[OK]", "warning": "[!!]", "critical": "[XX]"}
		log.Printf("[KAFKA-SENSOR] %s device_id=%d | temp=%.1f°C | volt=%.1fV | status=%s\n",
			icons[payload.Status], payload.DeviceID, payload.Temperature, payload.Voltage, payload.Status)

		if err := insertSensorState(
			payload.DeviceID, payload.DeviceName,
			payload.Temperature, payload.Voltage, payload.CurrentA,
			payload.Status, ts,
		); err != nil {
			log.Printf("[DB] Eroare la salvarea sensorState: %v\n", err)
		}
	}
}

// consumeServiceTopic asculta un topic (user-events sau device-events) si salveaza in service_events
func consumeServiceTopic(topic, source string) {
	broker := getKafkaBroker()

	// Mic delay la startup
	time.Sleep(8 * time.Second)

	r := kafka.NewReader(kafka.ReaderConfig{
		Brokers:        []string{broker},
		Topic:          topic,
		GroupID:        source + "-sync-group",
		MinBytes:       1,
		MaxBytes:       10e6,
		CommitInterval: time.Second,
		StartOffset:    kafka.LastOffset,
	})
	defer r.Close()

	log.Printf("[KAFKA] Service Consumer pornit. Topic='%s' Source='%s'\n", topic, source)

	for {
		msg, err := r.ReadMessage(context.Background())
		if err != nil {
			log.Printf("[KAFKA-%s] Eroare: %v\n", source, err)
			time.Sleep(2 * time.Second)
			continue
		}

		// Parseaza campurile de baza din event
		var base struct {
			Action   string `json:"action"`
			UserID   *int   `json:"user_id"`
			DeviceID *int   `json:"device_id"`
		}
		if err := json.Unmarshal(msg.Value, &base); err != nil {
			log.Printf("[KAFKA-%s] Mesaj invalid: %s\n", source, string(msg.Value))
			continue
		}

		// Alege entity_id: device_id pentru device-events, user_id pentru user-events
		var entityID *int
		if source == "device-service" && base.DeviceID != nil && *base.DeviceID > 0 {
			entityID = base.DeviceID
		} else if base.UserID != nil {
			entityID = base.UserID
		}

		actionIcon := map[string]string{
			"created": "[+]", "updated": "[~]", "deleted": "[-]",
		}
		log.Printf("[KAFKA-%s] %s action=%s | entity_id=%v\n",
			source, actionIcon[base.Action], base.Action, entityID)

		if err := insertServiceEvent(source, base.Action, entityID, msg.Value); err != nil {
			log.Printf("[DB] Eroare la salvarea service event: %v\n", err)
		}
	}
}

// startServiceConsumers porneste consumatorii pentru user-events si device-events
func startServiceConsumers() {
	go consumeServiceTopic("user-events", "user-service")
	go consumeServiceTopic("device-events", "device-service")
}
