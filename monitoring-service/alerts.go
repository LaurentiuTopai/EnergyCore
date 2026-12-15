package main

// Detectie supraconsum: dupa fiecare citire, suma pe ora curenta a device-ului
// e comparata cu max_hourly_energy_consumption din device-service.
// La depasire se publica un eveniment pe topicul overconsumption-alerts,
// consumat de websocket-service care il trimite utilizatorului.

import (
	"context"
	"encoding/json"
	"log"
	"net/http"
	"time"

	kafka "github.com/segmentio/kafka-go"
)

const alertsTopic = "overconsumption-alerts"

type deviceLimit struct {
	ID     int     `json:"id"`
	UserID int     `json:"user_id"`
	Name   string  `json:"name"`
	Max    float64 `json:"max_hourly_energy_consumption"`
}

// Folosite doar din goroutine-ul consumerului de energie, deci fara mutex.
var (
	deviceLimits  = map[int]deviceLimit{}
	limitsFetched time.Time
	alertedHour   = map[int]time.Time{} // un singur alert pe device pe ora
	alertWriter   *kafka.Writer
)

func refreshDeviceLimits() {
	if time.Since(limitsFetched) < 30*time.Second {
		return
	}
	limitsFetched = time.Now()

	url := getEnv("DEVICE_SERVICE_URL", "http://localhost:8082") + "/all"
	resp, err := http.Get(url)
	if err != nil {
		log.Printf("[ALERT] Nu pot lua limitele device-urilor: %v\n", err)
		return
	}
	defer resp.Body.Close()

	var list []deviceLimit
	if err := json.NewDecoder(resp.Body).Decode(&list); err != nil {
		log.Printf("[ALERT] Raspuns invalid de la device-service: %v\n", err)
		return
	}
	m := make(map[int]deviceLimit, len(list))
	for _, d := range list {
		m[d.ID] = d
	}
	deviceLimits = m
}

func hourlySum(deviceID int, hourStart time.Time) (float64, error) {
	var sum float64
	err := DB.QueryRow(`
		SELECT COALESCE(SUM(energy_kwh), 0) FROM device_readings
		WHERE device_id = $1 AND timestamp >= $2 AND timestamp < $3`,
		deviceID, hourStart, hourStart.Add(time.Hour)).Scan(&sum)
	return sum, err
}

func checkOverconsumption(deviceID int, ts time.Time) {
	refreshDeviceLimits()
	d, ok := deviceLimits[deviceID]
	if !ok || d.Max <= 0 {
		return
	}

	hourStart := ts.UTC().Truncate(time.Hour)
	if alertedHour[deviceID].Equal(hourStart) {
		return
	}

	sum, err := hourlySum(deviceID, hourStart)
	if err != nil {
		log.Printf("[ALERT] Eroare la calculul consumului orar: %v\n", err)
		return
	}
	if sum <= d.Max {
		return
	}

	if alertWriter == nil {
		alertWriter = &kafka.Writer{Addr: kafka.TCP(getKafkaBroker()), Topic: alertsTopic, AllowAutoTopicCreation: true}
	}
	payload, _ := json.Marshal(map[string]interface{}{
		"user_id":     d.UserID,
		"device_id":   d.ID,
		"device_name": d.Name,
		"hourly_kwh":  sum,
		"max_kwh":     d.Max,
		"hour":        hourStart.Format(time.RFC3339),
		"replica":     replicaID(),
	})
	if err := alertWriter.WriteMessages(context.Background(), kafka.Message{Value: payload}); err != nil {
		log.Printf("[ALERT] Eroare la publicarea alertei: %v\n", err)
		return
	}
	alertedHour[deviceID] = hourStart
	log.Printf("[ALERT] Supraconsum device_id=%d user_id=%d: %.2f > %.2f kWh\n", d.ID, d.UserID, sum, d.Max)
}
