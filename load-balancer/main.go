package main

// Load balancer: citeste traficul simulatorului si il imparte intre replicile
// Monitoring. Fiecare replica are topicul ei: <topic>-<replica>.
// Alegerea replicii: device_id % REPLICAS (sticky), ca toate citirile unui
// device sa ajunga la aceeasi replica (agregarea orara si alertele raman corecte).

import (
	"context"
	"encoding/json"
	"fmt"
	"log"
	"os"
	"net/http"
	"strconv"
	"sync"
	"time"

	kafka "github.com/segmentio/kafka-go"
)

var inputTopics = []string{"device-readings", "sensor-states"}

// stats: cate mesaje a trimis LB pe fiecare topic de iesire, expus pe GET /stats
var (
	statsMu sync.Mutex
	stats   = map[string]int{}
)

func getEnv(key, fallback string) string {
	if v, ok := os.LookupEnv(key); ok && v != "" {
		return v
	}
	return fallback
}

// pickReplica intoarce indexul replicii (0..replicas-1) pentru un device.
func pickReplica(deviceID, replicas int) int {
	if deviceID < 0 {
		deviceID = -deviceID
	}
	return deviceID % replicas
}

func balance(broker, topic string, replicas int, w *kafka.Writer) {
	r := kafka.NewReader(kafka.ReaderConfig{
		Brokers:     []string{broker},
		Topic:       topic,
		GroupID:     "load-balancer-" + topic,
		MinBytes:    1,
		MaxBytes:    10e6,
		StartOffset: kafka.LastOffset,
	})
	defer r.Close()
	log.Printf("[LB] Ascult pe '%s', impart intre %d replici\n", topic, replicas)

	for {
		msg, err := r.ReadMessage(context.Background())
		if err != nil {
			log.Printf("[LB] Eroare citire %s: %v\n", topic, err)
			time.Sleep(2 * time.Second)
			continue
		}
		var m struct {
			DeviceID int `json:"device_id"`
		}
		if err := json.Unmarshal(msg.Value, &m); err != nil {
			log.Printf("[LB] Mesaj invalid ignorat: %s\n", string(msg.Value))
			continue
		}
		idx := pickReplica(m.DeviceID, replicas)
		out := fmt.Sprintf("%s-%d", topic, idx)
		if err := w.WriteMessages(context.Background(), kafka.Message{Topic: out, Value: msg.Value}); err != nil {
			log.Printf("[LB] Eroare scriere %s: %v\n", out, err)
			continue
		}
		statsMu.Lock()
		stats[out]++
		statsMu.Unlock()
		log.Printf("[LB] %s device_id=%d -> replica %d (%s)\n", topic, m.DeviceID, idx, out)
	}
}

func startBalancing(broker string, replicas int) {
	// Asteapta Kafka (DialLeader creeaza si topicul daca lipseste)
	for i := 1; i <= 20; i++ {
		conn, err := kafka.DialLeader(context.Background(), "tcp", broker, inputTopics[0], 0)
		if err == nil {
			conn.Close()
			break
		}
		log.Printf("[LB] Kafka indisponibil (%d/20)...\n", i)
		time.Sleep(3 * time.Second)
	}

	w := &kafka.Writer{Addr: kafka.TCP(broker), AllowAutoTopicCreation: true}

	for _, t := range inputTopics {
		go balance(broker, t, replicas, w)
	}
	select {} // writer-ul ramane deschis cat ruleaza goroutine-urile balance
}

func main() {
	broker := getEnv("KAFKA_BROKER", "localhost:9092")
	replicas, err := strconv.Atoi(getEnv("REPLICAS", "2"))
	if err != nil || replicas < 1 {
		log.Fatal("REPLICAS invalid")
	}

	go startBalancing(broker, replicas)

	http.HandleFunc("/health", func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "application/json")
		json.NewEncoder(w).Encode(map[string]interface{}{"status": "ok", "service": "load-balancer", "replicas": replicas})
	})
	http.HandleFunc("/stats", func(w http.ResponseWriter, r *http.Request) {
		statsMu.Lock()
		defer statsMu.Unlock()
		w.Header().Set("Content-Type", "application/json")
		json.NewEncoder(w).Encode(stats)
	})
	port := getEnv("PORT", "8086")
	log.Printf("[LB] HTTP pe portul %s (/health, /stats)\n", port)
	log.Fatal(http.ListenAndServe(":"+port, nil))
}
