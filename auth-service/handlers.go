package main

import (
	"encoding/json"
	"net/http"
)

type LoginRequest struct {
	Email    string `json:"email"`
	Password string `json:"password"`
}
type RegisterRequest struct {
	Email 		 string `json:"email"`
	Password 	 string `json:"password"`
	UserName	 string `json:"username"`
}
func registerHandler(w http.ResponseWriter, r *http.Request) {
	var req RegisterRequest

	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		http.Error(w, "body invalid", http.StatusBadRequest)
		return
	}

	hashedPassword, err := hashPassword(req.Password)
	if err != nil {
		http.Error(w, "Eroare la procesarea parolei", http.StatusInternalServerError)
		return
	}

		
	errInsertUser := insertUser(req.UserName,req.Email,hashedPassword,"Client")
	if errInsertUser!=nil{
		http.Error(w,"Utilizatorul sau emailul exista deja in baza de date: ",http.StatusConflict)
		return
	}

	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(http.StatusCreated) 

	response := map[string]string{
		"message":  "Utilizator Inregistrat",
		"username": req.UserName,
		"email":    req.Email,
	}
	json.NewEncoder(w).Encode(response)
}
func loginHandler(w http.ResponseWriter, r *http.Request) {
	var req LoginRequest

	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		http.Error(w, "body invalid", http.StatusBadRequest)
		return
	}

	user,err := GetUserByEmail(req.Email)
	if err!=nil{
		http.Error(w,"Erroare la email sau parola",http.StatusUnauthorized)
		return
	}
	
	 if !checkPassword(user.PasswordHash, req.Password) {
	     http.Error(w, "Email sau parola incorecta", http.StatusUnauthorized)
	     return
	 }

	token,err := generateJWT(user.ID,user.Email,user.Rol)
	if err != nil{
		http.Error(w,"Erroare la generarea token-ului!: ",http.StatusInternalServerError)
		return
	}

	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(http.StatusOK)

	response := map[string]interface{}{
		"message": "Logare Acceptata",
		"token":   token,
		"user_id": user.ID,
		"email":   req.Email,
		"role":    user.Rol,
	}
	json.NewEncoder(w).Encode(response)
}

func healthHandler(w http.ResponseWriter, r *http.Request) {
	w.Write([]byte("ok"))
}
