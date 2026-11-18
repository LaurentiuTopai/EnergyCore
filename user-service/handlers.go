package main

import (
	"encoding/json"
	"net/http"
	"strconv"

	"github.com/go-chi/chi/v5"
)

type UserInfoRequest struct {
	UserID 		int    `json:"user_id"`
	Nume		string `json:"nume"`
	Prenume		string `json:"prenume"`
	Varsta		int    `json:"varsta"`
	Adresa		string `json:"adresa"`
}

func createOrUpdateProfileHandler(w http.ResponseWriter,r *http.Request){
	userIDHeader := r.Header.Get("X-User-Id")
	if userIDHeader == ""{
		http.Error(w,"Lipseste ID-ul de utilizator",http.StatusUnauthorized)
		return
	}
	userID,err := strconv.Atoi(userIDHeader)
	if err != nil{
		http.Error(w,"ID utilizator invalid",http.StatusBadRequest)
		return
	}

	var req UserInfoRequest
	if err := json.NewDecoder(r.Body).Decode(&req);err != nil{
		http.Error(w,"Eroare la formatul body-ului",http.StatusBadRequest)
		return
	}
	err = insertUser(userID, req.Nume, req.Prenume, req.Adresa, req.Varsta)
	if err != nil {
		http.Error(w, "Eroare la salvare in DB", http.StatusInternalServerError)
		return
	}

	// Publica evenimentul pe Kafka
	go PublishUserEvent("created", userID, map[string]interface{}{
		"user_id": userID, "nume": req.Nume, "prenume": req.Prenume,
		"adresa": req.Adresa, "varsta": req.Varsta,
	})

	w.WriteHeader(http.StatusCreated)
	w.Write([]byte("Profil salvat cu succes!"))
}
func getProfileHandler(w http.ResponseWriter, r *http.Request) {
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

	user, err := GetUserByUserID(userID)
	if err != nil {
		http.Error(w, "Profilul nu a fost gasit", http.StatusNotFound)
		return
	}
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(http.StatusOK)
	json.NewEncoder(w).Encode(user)
}

func updateProfileHandler(w http.ResponseWriter, r *http.Request) {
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

	var req UserInfoRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		http.Error(w, "Body invalid", http.StatusBadRequest)
		return
	}

	err = UpdateUserInfo(userID, req.Nume, req.Prenume, req.Adresa, req.Varsta)
	if err != nil {
		http.Error(w, err.Error(), http.StatusNotFound)
		return
	}

	// Publica evenimentul pe Kafka
	go PublishUserEvent("updated", userID, map[string]interface{}{
		"user_id": userID, "nume": req.Nume, "prenume": req.Prenume,
		"adresa": req.Adresa, "varsta": req.Varsta,
	})

	w.WriteHeader(http.StatusOK)
	w.Write([]byte("Profil actualizat cu succes!"))
}

func deleteProfileHandler(w http.ResponseWriter, r *http.Request) {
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

	err = DeleteUserInfo(userID)
	if err != nil {
		http.Error(w, err.Error(), http.StatusNotFound)
		return
	}

	// Publica evenimentul pe Kafka
	go PublishUserEvent("deleted", userID, map[string]interface{}{"user_id": userID})

	w.WriteHeader(http.StatusOK)
	w.Write([]byte("Profil sters cu succes!"))
}

func getAllUsersHandler(w http.ResponseWriter, r *http.Request) {
	users, err := GetAllUsers()
	if err != nil {
		http.Error(w, "Eroare la preluarea utilizatorilor", http.StatusInternalServerError)
		return
	}
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(http.StatusOK)
	json.NewEncoder(w).Encode(users)
}

func deleteUserByIDHandler(w http.ResponseWriter, r *http.Request) {
	idStr := chi.URLParam(r, "id")
	id, err := strconv.Atoi(idStr)
	if err != nil {
		http.Error(w, "ID utilizator invalid", http.StatusBadRequest)
		return
	}

	err = DeleteUserByID(id)
	if err != nil {
		http.Error(w, err.Error(), http.StatusNotFound)
		return
	}

	// Publica evenimentul pe Kafka (admin delete)
	go PublishUserEvent("deleted", id, map[string]interface{}{"user_id": id, "deleted_by": "admin"})

	w.WriteHeader(http.StatusOK)
	w.Write([]byte("Utilizator sters cu succes!"))
}

func updateUserByIDHandler(w http.ResponseWriter, r *http.Request) {
	idStr := chi.URLParam(r, "id")
	id, err := strconv.Atoi(idStr)
	if err != nil {
		http.Error(w, "ID utilizator invalid", http.StatusBadRequest)
		return
	}

	var req UserInfoRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		http.Error(w, "Body invalid", http.StatusBadRequest)
		return
	}

	err = UpdateUserByID(id, req.Nume, req.Prenume, req.Adresa, req.Varsta)
	if err != nil {
		http.Error(w, err.Error(), http.StatusNotFound)
		return
	}

	// Publica evenimentul pe Kafka (admin update)
	go PublishUserEvent("updated", id, map[string]interface{}{
		"user_id": id, "nume": req.Nume, "prenume": req.Prenume,
		"adresa": req.Adresa, "varsta": req.Varsta, "updated_by": "admin",
	})

	w.WriteHeader(http.StatusOK)
	w.Write([]byte("Utilizator actualizat cu succes!"))
}
