package main

import (
	"fmt"
	"net/http"

	"github.com/go-chi/chi/v5"
	"github.com/go-chi/chi/v5/middleware"
)

func main() {
	initDB()
	InitKafkaProducer()

	r := chi.NewRouter()
	r.Use(middleware.Logger)

	r.Post("/", createDeviceHandler)
	r.Post("/devices", createDeviceHandler)

	r.Get("/", getDevicesHandler)
	r.Get("/devices", getDevicesHandler)

	r.Put("/{id}", updateDeviceHandler)
	r.Put("/devices/{id}", updateDeviceHandler)

	r.Delete("/{id}", deleteDeviceHandler)
	r.Delete("/devices/{id}", deleteDeviceHandler)

	r.Get("/all", getAllDevicesHandler)

	fmt.Println("Device Service ruleaza pe portul 8082...")
	http.ListenAndServe(":8082", r)
}
