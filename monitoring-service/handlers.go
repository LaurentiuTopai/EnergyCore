package main

import (
	"encoding/json"
	"net/http"
	"strconv"
	"strings"
	"time"

	"github.com/go-chi/chi/v5"
)


func healthHandler(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(map[string]string{"status": "ok", "service": "monitoring-service", "replica": replicaID()})
}

func getAllReadingsHandler(w http.ResponseWriter, r *http.Request) {
	readings, err := getAllReadings()
	if err != nil {
		http.Error(w, "Eroare la citirea datelor din DB", http.StatusInternalServerError)
		return
	}
	if readings == nil {
		readings = []*DeviceReading{}
	}
	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(readings)
}

func getReadingsByDeviceHandler(w http.ResponseWriter, r *http.Request) {
	deviceIDStr := chi.URLParam(r, "device_id")
	deviceID, err := strconv.Atoi(deviceIDStr)
	if err != nil {
		http.Error(w, "device_id invalid", http.StatusBadRequest)
		return
	}

	readings, err := getReadingsByDevice(deviceID)
	if err != nil {
		http.Error(w, "Eroare la citirea datelor din DB", http.StatusInternalServerError)
		return
	}
	if readings == nil {
		readings = []*DeviceReading{}
	}
	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(readings)
}

// GET /readings/hourly?date=YYYY-MM-DD&device_ids=1,2,3
// Returneaza consumul agregat pe 24 ore pentru device-urile specificate intr-o zi
func getHourlyConsumptionHandler(w http.ResponseWriter, r *http.Request) {
	date := r.URL.Query().Get("date")
	if date == "" {
		date = time.Now().Format("2006-01-02")
	}

	deviceIDsStr := r.URL.Query().Get("device_ids")
	var deviceIDs []int
	if deviceIDsStr != "" {
		for _, s := range strings.Split(deviceIDsStr, ",") {
			s = strings.TrimSpace(s)
			if id, err := strconv.Atoi(s); err == nil {
				deviceIDs = append(deviceIDs, id)
			}
		}
	}

	readings, err := getHourlyConsumption(deviceIDs, date)
	if err != nil {
		http.Error(w, "Eroare la agregarea datelor", http.StatusInternalServerError)
		return
	}
	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(readings)
}

// GET /sensors/latest — ultima stare per fiecare device
func getLatestSensorsHandler(w http.ResponseWriter, r *http.Request) {
	states, err := getLatestSensorStates()
	if err != nil {
		http.Error(w, "Eroare la citirea starii senzorilor", http.StatusInternalServerError)
		return
	}
	if states == nil {
		states = []*SensorState{}
	}
	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(states)
}

// GET /sensors/{device_id}/history?limit=20 — ultimele N stari pentru un device
func getSensorHistoryHandler(w http.ResponseWriter, r *http.Request) {
	deviceIDStr := chi.URLParam(r, "device_id")
	deviceID, err := strconv.Atoi(deviceIDStr)
	if err != nil {
		http.Error(w, "device_id invalid", http.StatusBadRequest)
		return
	}
	limitStr := r.URL.Query().Get("limit")
	limit := 30
	if l, err := strconv.Atoi(limitStr); err == nil && l > 0 && l <= 200 {
		limit = l
	}
	states, err := getSensorHistory(deviceID, limit)
	if err != nil {
		http.Error(w, "Eroare la citirea istoricului", http.StatusInternalServerError)
		return
	}
	if states == nil {
		states = []*SensorState{}
	}
	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(states)
}

// GET /service_data?source=user-service|device-service&limit=50
// Returneaza evenimentele de INSERT/UPDATE/DELETE din user-service si device-service
func getAllServiceEventsHandler(w http.ResponseWriter, r *http.Request) {
	source := r.URL.Query().Get("source") // "user-service" | "device-service" | "" (all)
	limitStr := r.URL.Query().Get("limit")
	limit := 50
	if l, err := strconv.Atoi(limitStr); err == nil && l > 0 && l <= 500 {
		limit = l
	}

	events, err := getAllServiceEvents(source, limit)
	if err != nil {
		http.Error(w, "Eroare la citirea evenimentelor", http.StatusInternalServerError)
		return
	}
	if events == nil {
		events = []*ServiceEvent{}
	}
	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(events)
}

// GET /service_data/stats
// Returneaza numarul de events per sursa si actiune (created/updated/deleted)
func getServiceStatsHandler(w http.ResponseWriter, r *http.Request) {
	stats, err := getServiceEventStats()
	if err != nil {
		http.Error(w, "Eroare la calculul statisticilor", http.StatusInternalServerError)
		return
	}
	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(stats)
}
