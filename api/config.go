package main

import (
	"os"

)


type Config struct {
	ServerPort 		string
	AuthServiceURL		string
	UserServiceURL		string
	DeviceServiceURL	string
	JWTSecret		string
}

//functie pentru variabile de mediu,da-mi keye daca nu este keye valoare bruta
func getEnv(key,fallBack string) string {
	if value,exists := os.LookupEnv(key); exists && value != ""{
		return value
	}
	return fallBack
}

func loadConfig() *Config{
	return &Config{
		ServerPort : 		getEnv("SERVER_PORT","8000"),
		AuthServiceURL:		getEnv("AUTH_SERVICE_URL","http://localhost:8080"),
		UserServiceURL:		getEnv("USER_SERVICE_URL","http://localhost:8081"),
		DeviceServiceURL:	getEnv("DEVICE_SERVICE_URL","http://localhost:8082"),
		JWTSecret:		getEnv("JWT_SECRET","DA_MI_10_SD_PROFU"),
	}

}
