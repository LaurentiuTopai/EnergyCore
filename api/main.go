package main

import (
	"log"
	"net/http"

	"github.com/fatih/color"
)

func main() {
	color.Green("[API GATEWAY] pornit cu succes!")

	cfg := loadConfig()

	proxies, err := loadProxy(cfg)

	if err != nil {
		color.Red("[ERROR] erroare la load-ul proxy-urilor:%v", err)
	}

	router := NewRouter(cfg, proxies)

	serverAddr := ":" + cfg.ServerPort
	color.Green("[SUCCES] API Gateway asculta pe http://localhost%s", serverAddr)
	color.Green("[SUCCES] Auth Service target: %s", cfg.AuthServiceURL)
	color.Green("[SUCCES] User Service target: %s", cfg.UserServiceURL)
	color.Green("[SUCCES] Device Service target: %s", cfg.DeviceServiceURL)

	if err := http.ListenAndServe(serverAddr, router); err != nil {
		log.Fatalf("[ERROR] catastrofala la serverul HTTP: %v", err)
	}
}
