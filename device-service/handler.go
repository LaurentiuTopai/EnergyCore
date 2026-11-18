package main

import (
	"encoding/json"
	"net/http"
	"strconv"

	"github.com/go-chi/chi/v5"
)

type DeviceRequest struct {
	Name                       string  `json:"name"`
	MaxHourlyEnergyConsumption float64 `json:"max_hourly_energy_consumption"`
}

func createDeviceHandler(w http.ResponseWriter, r *http.Request) {
	userIDHeader := r.Header.Get("X-User-Id")
	if userIDHeader == "" {
		http.Error(w, "Lipseste ID-ul de utilizator", http.StatusUnauthorized)
		return
	}

	userID, err := strconv.Atoi(userIDHeader)
	if err != nil {
		http.Error(w, "ID utilizator invalid", http.StatusBadRequest)
		return
	}

	var req DeviceRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		http.Error(w, "Eroare la formatul body-ului", http.StatusBadRequest)
		return
	}

	err = insertDevice(userID, req.Name, req.MaxHourlyEnergyConsumption)
	if err != nil {
		http.Error(w, "Eroare la salvarea dispozitivului in DB", http.StatusInternalServerError)
		return
	}

	// Publica evenimentul pe Kafka
	go PublishDeviceEvent("created", 0, userID, map[string]interface{}{
		"user_id": userID, "name": req.Name,
		"max_hourly_energy_consumption": req.MaxHourlyEnergyConsumption,
	})

	w.WriteHeader(http.StatusCreated)
	w.Write([]byte("Dispozitiv adaugat cu succes!"))
}

func getDevicesHandler(w http.ResponseWriter, r *http.Request) {
	userIDHeader := r.Header.Get("X-User-Id")
	if userIDHeader == "" {
		http.Error(w, "Lipseste ID-ul de utilizator", http.StatusUnauthorized)
		return
	}

	userID, err := strconv.Atoi(userIDHeader)
	if err != nil {
		http.Error(w, "ID utilizator invalid", http.StatusBadRequest)
		return
	}

	devices, err := GetDeviceByUser(userID)
	if err != nil {
		http.Error(w, "Eroare la preluarea dispozitivelor", http.StatusInternalServerError)
		return
	}

	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(http.StatusOK)
	json.NewEncoder(w).Encode(devices)
}

func updateDeviceHandler(w http.ResponseWriter, r *http.Request) {
	idStr := chi.URLParam(r, "id")
	id, err := strconv.Atoi(idStr)
	if err != nil {
		http.Error(w, "ID dispozitiv invalid", http.StatusBadRequest)
		return
	}

	userRole := r.Header.Get("X-User-Role")
	userIDHeader := r.Header.Get("X-User-Id")
	userID, _ := strconv.Atoi(userIDHeader)

	var req DeviceRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		http.Error(w, "Body invalid", http.StatusBadRequest)
		return
	}

	if userRole == "Admin" {
		err = UpdateDeviceByAdmin(id, req.Name, req.MaxHourlyEnergyConsumption)
	} else {
		err = UpdateDevice(id, userID, req.Name, req.MaxHourlyEnergyConsumption)
	}

	if err != nil {
		http.Error(w, err.Error(), http.StatusForbidden)
		return
	}

	// Publica evenimentul pe Kafka
	go PublishDeviceEvent("updated", id, userID, map[string]interface{}{
		"device_id": id, "user_id": userID, "name": req.Name,
		"max_hourly_energy_consumption": req.MaxHourlyEnergyConsumption,
		"updated_by_admin": userRole == "Admin",
	})

	w.WriteHeader(http.StatusOK)
	w.Write([]byte("Dispozitiv actualizat cu succes!"))
}

func deleteDeviceHandler(w http.ResponseWriter, r *http.Request) {
	idStr := chi.URLParam(r, "id")
	id, err := strconv.Atoi(idStr)
	if err != nil {
		http.Error(w, "ID dispozitiv invalid", http.StatusBadRequest)
		return
	}

	userRole := r.Header.Get("X-User-Role")
	userIDHeader := r.Header.Get("X-User-Id")
	userID, _ := strconv.Atoi(userIDHeader)

	if userRole == "Admin" {
		err = DeleteDeviceByAdmin(id)
	} else {
		err = DeleteDevice(id, userID)
	}

	if err != nil {
		http.Error(w, err.Error(), http.StatusForbidden)
		return
	}

	// Publica evenimentul pe Kafka
	go PublishDeviceEvent("deleted", id, userID, map[string]interface{}{
		"device_id": id, "user_id": userID,
		"deleted_by_admin": userRole == "Admin",
	})

	w.WriteHeader(http.StatusOK)
	w.Write([]byte("Dispozitiv sters cu succes!"))
}

func getAllDevicesHandler(w http.ResponseWriter, r *http.Request) {
	devices, err := GetAllDevices()
	if err != nil {
		http.Error(w, "Eroare la preluarea dispozitivelor", http.StatusInternalServerError)
		return
	}
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(http.StatusOK)
	json.NewEncoder(w).Encode(devices)
}
