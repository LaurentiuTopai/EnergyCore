package main

// Websocket microservice:
//  - clientul se conecteaza la /ws?token=<JWT>
//  - alertele de supraconsum (Kafka: overconsumption-alerts) sunt trimise
//    tuturor conexiunilor utilizatorului proprietar al device-ului
//  - mesajele de chat {"type":"chat","text":...} primesc raspuns de la chatbot

import (
	"context"
	"encoding/json"
	"fmt"
	"log"
	"net/http"
	"os"
	"sync"
	"time"

	"github.com/golang-jwt/jwt/v5"
	"github.com/gorilla/websocket"
	kafka "github.com/segmentio/kafka-go"
)

func getEnv(key, fallback string) string {
	if v, ok := os.LookupEnv(key); ok && v != "" {
		return v
	}
	return fallback
}

type client struct {
	conn   *websocket.Conn
	userID string
	mu     sync.Mutex // gorilla permite un singur writer simultan
}

func (c *client) send(v interface{}) {
	c.mu.Lock()
	defer c.mu.Unlock()
	c.conn.SetWriteDeadline(time.Now().Add(5 * time.Second))
	if err := c.conn.WriteJSON(v); err != nil {
		log.Printf("[WS] Eroare la trimitere catre user %s: %v\n", c.userID, err)
	}
}

type hub struct {
	mu      sync.Mutex
	clients map[string]map[*client]bool // user_id -> conexiuni
}

func (h *hub) add(c *client) {
	h.mu.Lock()
	defer h.mu.Unlock()
	if h.clients[c.userID] == nil {
		h.clients[c.userID] = map[*client]bool{}
	}
	h.clients[c.userID][c] = true
}

func (h *hub) remove(c *client) {
	h.mu.Lock()
	defer h.mu.Unlock()
	delete(h.clients[c.userID], c)
	if len(h.clients[c.userID]) == 0 {
		delete(h.clients, c.userID)
	}
}

func (h *hub) sendToUser(userID string, v interface{}) int {
	h.mu.Lock()
	var targets []*client
	for c := range h.clients[userID] {
		targets = append(targets, c)
	}
	h.mu.Unlock()
	for _, c := range targets {
		c.send(v)
	}
	return len(targets)
}

var (
	h        = &hub{clients: map[string]map[*client]bool{}}
	upgrader = websocket.Upgrader{
		// shortcut: accepta orice Origin (frontend pe alt port); restrange la origin-ul frontend-ului in productie
		CheckOrigin: func(r *http.Request) bool { return true },
	}
	jwtSecret = []byte(getEnv("JWT_SECRET", "DA_MI_10_SD_PROFU"))
)

// userFromToken valideaza JWT-ul emis de auth-service si intoarce user_id.
func userFromToken(tokenString string) (string, error) {
	token, err := jwt.Parse(tokenString, func(t *jwt.Token) (interface{}, error) {
		if _, ok := t.Method.(*jwt.SigningMethodHMAC); !ok {
			return nil, fmt.Errorf("algoritm neasteptat: %v", t.Header["alg"])
		}
		return jwtSecret, nil
	})
	if err != nil || !token.Valid {
		return "", fmt.Errorf("token invalid")
	}
	claims, _ := token.Claims.(jwt.MapClaims)
	userID, _ := claims["user_id"].(string)
	if userID == "" {
		return "", fmt.Errorf("token fara user_id")
	}
	return userID, nil
}

func wsHandler(w http.ResponseWriter, r *http.Request) {
	userID, err := userFromToken(r.URL.Query().Get("token"))
	if err != nil {
		http.Error(w, "Acces interzis: "+err.Error(), http.StatusUnauthorized)
		return
	}
	conn, err := upgrader.Upgrade(w, r, nil)
	if err != nil {
		return
	}
	c := &client{conn: conn, userID: userID}
	h.add(c)
	log.Printf("[WS] User %s conectat\n", userID)
	defer func() {
		h.remove(c)
		conn.Close()
		log.Printf("[WS] User %s deconectat\n", userID)
	}()

	conn.SetReadLimit(4096)
	for {
		var in struct {
			Type string `json:"type"`
			Text string `json:"text"`
		}
		if err := conn.ReadJSON(&in); err != nil {
			return
		}
		if in.Type == "chat" && in.Text != "" {
			c.send(map[string]string{"type": "chat", "from": "bot", "text": botReply(in.Text)})
		}
	}
}

func consumeAlerts(broker string) {
	r := kafka.NewReader(kafka.ReaderConfig{
		Brokers:     []string{broker},
		Topic:       "overconsumption-alerts",
		GroupID:     "websocket-service",
		MinBytes:    1,
		MaxBytes:    10e6,
		StartOffset: kafka.LastOffset,
	})
	defer r.Close()
	log.Println("[KAFKA] Ascult alertele de supraconsum")

	for {
		msg, err := r.ReadMessage(context.Background())
		if err != nil {
			log.Printf("[KAFKA] Eroare: %v\n", err)
			time.Sleep(2 * time.Second)
			continue
		}
		var alert map[string]interface{}
		if err := json.Unmarshal(msg.Value, &alert); err != nil {
			log.Printf("[KAFKA] Alerta invalida: %s\n", string(msg.Value))
			continue
		}
		userID := fmt.Sprint(alert["user_id"]) // JSON number -> "7"
		alert["type"] = "alert"
		n := h.sendToUser(userID, alert)
		log.Printf("[ALERT] user %s, device %v -> %d conexiuni\n", userID, alert["device_id"], n)
	}
}

func waitKafkaAndConsume(broker string) {
	for i := 1; i <= 20; i++ {
		conn, err := kafka.DialLeader(context.Background(), "tcp", broker, "overconsumption-alerts", 0)
		if err == nil {
			conn.Close()
			break
		}
		log.Printf("[WS] Kafka indisponibil (%d/20)...\n", i)
		time.Sleep(3 * time.Second)
	}
	consumeAlerts(broker)
}

func main() {
	broker := getEnv("KAFKA_BROKER", "localhost:9092")
	go waitKafkaAndConsume(broker)

	http.HandleFunc("/ws", wsHandler)
	http.HandleFunc("/health", func(w http.ResponseWriter, r *http.Request) {
		h.mu.Lock()
		users := len(h.clients)
		h.mu.Unlock()
		w.Header().Set("Content-Type", "application/json")
		json.NewEncoder(w).Encode(map[string]interface{}{"status": "ok", "service": "websocket-service", "connected_users": users})
	})

	port := getEnv("PORT", "8085")
	log.Printf("Websocket Service ruleaza pe portul %s...\n", port)
	log.Fatal(http.ListenAndServe(":"+port, nil))
}
