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

	r.Post("/profile", createOrUpdateProfileHandler)
	r.Get("/profile", getProfileHandler)
	r.Put("/profile", updateProfileHandler)
	r.Delete("/profile", deleteProfileHandler)
	r.Get("/all", getAllUsersHandler)
	r.Put("/{id}", updateUserByIDHandler)
	r.Delete("/{id}", deleteUserByIDHandler)

	fmt.Println("User Service rulează pe portul 8081...")
	http.ListenAndServe(":8081", r)
}
