package main

import (
	"time"
	"github.com/golang-jwt/jwt/v5"
	"golang.org/x/crypto/bcrypt"
	"fmt"
)


var jwtSecret = []byte("DA_MI_10_SD_PROFU")

func hashPassword(password string) (string, error) {
	bytes, err := bcrypt.GenerateFromPassword([]byte(password), bcrypt.DefaultCost)
	if err != nil {
		return "", err
	}
	return string(bytes), nil
}

func checkPassword(hashedPassword, password string) bool {
	err := bcrypt.CompareHashAndPassword([]byte(hashedPassword), []byte(password))
	return err == nil
}

func generateJWT(userID int ,email string,rol string)(string,error){
	claims := jwt.MapClaims{
		"user_id": fmt.Sprintf("%d", userID),
		"email":   email,
		"rol":    rol,
		"exp":     time.Now().Add(time.Hour * 24).Unix(), // Expira in 24h
	}
	token := jwt.NewWithClaims(jwt.SigningMethodHS256, claims)
	return token.SignedString(jwtSecret)
}
