package middleware

import (
	"fmt"
	"net/http"
	"strings"

	"github.com/golang-jwt/jwt/v5"
)

func JWT_Middleware(jwtsecret string) func(http.Handler) http.Handler{
	return func(next http.Handler) http.Handler{

		return http.HandlerFunc(func(w http.ResponseWriter,r *http.Request){

			authHeader := r.Header.Get("Authorization")
			if authHeader == ""{
				http.Error(w,"Acces interzis!",http.StatusUnauthorized)
				return
			} 
			tokenString := strings.TrimSpace(strings.TrimPrefix(authHeader, "Bearer"))
			if tokenString == "" || tokenString == authHeader {
				http.Error(w, "Format token invalid (trebuie sa fie Bearer <token>)", http.StatusBadRequest)
				return
			}

			token,err := jwt.Parse(tokenString,func(t *jwt.Token)(interface {},error){
				if _, ok := t.Method.(*jwt.SigningMethodHMAC); !ok {
					return nil, fmt.Errorf("algoritm neasteptat: %v", t.Header["alg"])
				}
					return []byte(jwtsecret), nil
			})
			if err != nil || !token.Valid {
				http.Error(w, "Acces interzis: Token invalid sau expirat", http.StatusUnauthorized)
				return
			}
			if claims, ok := token.Claims.(jwt.MapClaims); ok {
				if userID, ok := claims["user_id"].(string); ok {
					r.Header.Set("X-User-Id", userID)
				}
				if role, ok := claims["role"].(string); ok {
					r.Header.Set("X-User-Role", role)
				}
			}
			next.ServeHTTP(w, r)
		})

	}

}
