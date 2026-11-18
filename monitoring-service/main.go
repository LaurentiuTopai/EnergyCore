package main

import (
	"fmt"
	"net/http"

	"github.com/go-chi/chi/v5"
	"github.com/go-chi/chi/v5/middleware"
)

func main() {
	initDB()

	// Porneste Kafka consumers in goroutine-uri separate
	go startKafkaConsumer()
	go startSensorConsumer()
	startServiceConsumers() // user-events + device-events

	r := chi.NewRouter()
	r.Use(middleware.Logger)

	// CORS
	r.Use(func(next http.Handler) http.Handler {
		return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			w.Header().Set("Access-Control-Allow-Origin", "*")
			w.Header().Set("Access-Control-Allow-Methods", "GET, OPTIONS")
			w.Header().Set("Access-Control-Allow-Headers", "Content-Type, Authorization")
			if r.Method == http.MethodOptions {
				w.WriteHeader(http.StatusOK)
				return
			}
			next.ServeHTTP(w, r)
		})
	})

	r.Get("/health", healthHandler)
	r.Get("/readings", getAllReadingsHandler)
	r.Get("/readings/hourly", getHourlyConsumptionHandler)
	r.Get("/readings/{device_id}", getReadingsByDeviceHandler)
	r.Get("/sensors/latest", getLatestSensorsHandler)
	r.Get("/sensors/{device_id}/history", getSensorHistoryHandler)
	r.Get("/service_data", getAllServiceEventsHandler)
	r.Get("/service_data/stats", getServiceStatsHandler)

	fmt.Println("Monitoring Service ruleaza pe portul 8084...")
	http.ListenAndServe(":8084", r)
}
