package main

import (
	"database/sql"
	"encoding/json"
	"fmt"
	"log"
	"os"
	"time"

	_ "github.com/lib/pq"
)



var DB *sql.DB

func getEnv(key, fallback string) string {
	if val, ok := os.LookupEnv(key); ok && val != "" {
		return val
	}
	return fallback
}

func initDB() {
	dbHost := getEnv("DB_HOST", "localhost")
	dbPort := getEnv("DB_PORT", "5436")
	dbUser := getEnv("DB_USER", "laurentiu")
	dbPass := getEnv("DB_PASSWORD", "omniscient_pe_htb")
	dbName := getEnv("DB_NAME", "Monitoring")

	connStr := fmt.Sprintf("postgres://%s:%s@%s:%s/%s?sslmode=disable",
		dbUser, dbPass, dbHost, dbPort, dbName)

	var err error
	DB, err = sql.Open("postgres", connStr)
	if err != nil {
		log.Fatal("Erroare la deschiderea bazei de date [MONITORING]: ", err)
	}

	for i := 1; i <= 15; i++ {
		err = DB.Ping()
		if err == nil {
			break
		}
		fmt.Printf("Asteptam pornirea PostgreSQL [MONITORING] (%d/15)...\n", i)
		time.Sleep(2 * time.Second)
	}
	if err != nil {
		log.Fatal("Nu ma pot conecta la baza de date [MONITORING]: ", err)
	}

	fmt.Println("Conexiunea la PostgreSQL [MONITORING] a mers!")
	createTable()
}

func createTable() {
	query := `
		CREATE TABLE IF NOT EXISTS device_readings (
			id          SERIAL PRIMARY KEY,
			device_id   INT NOT NULL,
			energy_kwh  DOUBLE PRECISION NOT NULL,
			timestamp   TIMESTAMP NOT NULL,
			received_at TIMESTAMP DEFAULT NOW()
		);`
	_, err := DB.Exec(query)
	if err != nil {
		log.Fatal("Erroare la crearea tabelei device_readings: ", err)
	}
	fmt.Println("Tabela device_readings este gata.")

	// Tabela sensor_states
	sensorQuery := `
		CREATE TABLE IF NOT EXISTS sensor_states (
			id          SERIAL PRIMARY KEY,
			device_id   INT NOT NULL,
			device_name VARCHAR(100),
			temperature DOUBLE PRECISION NOT NULL,
			voltage     DOUBLE PRECISION NOT NULL,
			current_a   DOUBLE PRECISION NOT NULL,
			status      VARCHAR(20) NOT NULL,
			timestamp   TIMESTAMP NOT NULL,
			received_at TIMESTAMP DEFAULT NOW()
		);`
	_, err = DB.Exec(sensorQuery)
	if err != nil {
		log.Fatal("Erroare la crearea tabelei sensor_states: ", err)
	}
	fmt.Println("Tabela sensor_states este gata.")

	// Tabela service_events - stocheaza evenimentele din user-events si device-events
	eventsQuery := `
		CREATE TABLE IF NOT EXISTS service_events (
			id          SERIAL PRIMARY KEY,
			source      VARCHAR(50)  NOT NULL,
			action      VARCHAR(20)  NOT NULL,
			entity_id   INT,
			payload     JSONB        NOT NULL,
			received_at TIMESTAMP    DEFAULT NOW()
		);`
	_, err = DB.Exec(eventsQuery)
	if err != nil {
		log.Fatal("Erroare la crearea tabelei service_events: ", err)
	}
	fmt.Println("Tabela service_events este gata.")
}

type ServiceEvent struct {
	ID         int             `json:"id"`
	Source     string          `json:"source"`
	Action     string          `json:"action"`
	EntityID   *int            `json:"entity_id"`
	Payload    json.RawMessage `json:"payload"`
	ReceivedAt time.Time       `json:"received_at"`
}

func insertServiceEvent(source, action string, entityID *int, payload []byte) error {
	query := `
		INSERT INTO service_events(source, action, entity_id, payload)
		VALUES ($1, $2, $3, $4)`
	_, err := DB.Exec(query, source, action, entityID, payload)
	return err
}

// getAllServiceEvents returneaza toate evenimentele ordonate descrescator
func getAllServiceEvents(source string, limit int) ([]*ServiceEvent, error) {
	var rows *sql.Rows
	var err error
	if source != "" {
		rows, err = DB.Query(`
			SELECT id, source, action, entity_id, payload, received_at
			FROM service_events
			WHERE source = $1
			ORDER BY received_at DESC
			LIMIT $2`, source, limit)
	} else {
		rows, err = DB.Query(`
			SELECT id, source, action, entity_id, payload, received_at
			FROM service_events
			ORDER BY received_at DESC
			LIMIT $1`, limit)
	}
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var events []*ServiceEvent
	for rows.Next() {
		var e ServiceEvent
		if err := rows.Scan(&e.ID, &e.Source, &e.Action, &e.EntityID, &e.Payload, &e.ReceivedAt); err != nil {
			return nil, err
		}
		events = append(events, &e)
	}
	return events, rows.Err()
}

// getServiceEventStats returneaza numarul de events per sursa si actiune
func getServiceEventStats() (interface{}, error) {
	rows, err := DB.Query(`
		SELECT source, action, COUNT(*) as count
		FROM service_events
		GROUP BY source, action
		ORDER BY source, action`)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	type Stat struct {
		Source string `json:"source"`
		Action string `json:"action"`
		Count  int    `json:"count"`
	}
	var stats []Stat
	for rows.Next() {
		var s Stat
		if err := rows.Scan(&s.Source, &s.Action, &s.Count); err != nil {
			return nil, err
		}
		stats = append(stats, s)
	}
	return stats, rows.Err()
}


func insertSensorState(deviceID int, deviceName string, temperature, voltage, currentA float64, status string, timestamp time.Time) error {
	query := `
		INSERT INTO sensor_states(device_id, device_name, temperature, voltage, current_a, status, timestamp)
		VALUES ($1, $2, $3, $4, $5, $6, $7)`
	_, err := DB.Exec(query, deviceID, deviceName, temperature, voltage, currentA, status, timestamp)
	return err
}

// getLatestSensorStates returneaza ultimul reading pentru fiecare device_id
func getLatestSensorStates() ([]*SensorState, error) {
	query := `
		SELECT DISTINCT ON (device_id)
			id, device_id, device_name, temperature, voltage, current_a, status, timestamp, received_at
		FROM sensor_states
		ORDER BY device_id, received_at DESC`
	rows, err := DB.Query(query)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	var states []*SensorState
	for rows.Next() {
		var s SensorState
		err := rows.Scan(&s.ID, &s.DeviceID, &s.DeviceName, &s.Temperature, &s.Voltage, &s.CurrentA, &s.Status, &s.Timestamp, &s.ReceivedAt)
		if err != nil {
			return nil, err
		}
		states = append(states, &s)
	}
	return states, rows.Err()
}

// getSensorHistory returneaza ultimele N stari pentru un device
func getSensorHistory(deviceID, limit int) ([]*SensorState, error) {
	query := `
		SELECT id, device_id, device_name, temperature, voltage, current_a, status, timestamp, received_at
		FROM sensor_states
		WHERE device_id = $1
		ORDER BY received_at DESC
		LIMIT $2`
	rows, err := DB.Query(query, deviceID, limit)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	var states []*SensorState
	for rows.Next() {
		var s SensorState
		err := rows.Scan(&s.ID, &s.DeviceID, &s.DeviceName, &s.Temperature, &s.Voltage, &s.CurrentA, &s.Status, &s.Timestamp, &s.ReceivedAt)
		if err != nil {
			return nil, err
		}
		states = append(states, &s)
	}
	return states, rows.Err()
}

type SensorState struct {
	ID         int       `json:"id"`
	DeviceID   int       `json:"device_id"`
	DeviceName string    `json:"device_name"`
	Temperature float64  `json:"temperature"`
	Voltage    float64   `json:"voltage"`
	CurrentA   float64   `json:"current_a"`
	Status     string    `json:"status"`
	Timestamp  time.Time `json:"timestamp"`
	ReceivedAt time.Time `json:"received_at"`
}


func insertReading(deviceID int, energyKwh float64, timestamp time.Time) error {
	query := `
		INSERT INTO device_readings(device_id, energy_kwh, timestamp)
		VALUES ($1, $2, $3)`
	_, err := DB.Exec(query, deviceID, energyKwh, timestamp)
	return err
}

func getAllReadings() ([]*DeviceReading, error) {
	query := `SELECT id, device_id, energy_kwh, timestamp, received_at
	          FROM device_readings ORDER BY received_at DESC`
	rows, err := DB.Query(query)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var readings []*DeviceReading
	for rows.Next() {
		var r DeviceReading
		err := rows.Scan(&r.ID, &r.DeviceID, &r.EnergyKwh, &r.Timestamp, &r.ReceivedAt)
		if err != nil {
			return nil, err
		}
		readings = append(readings, &r)
	}
	return readings, rows.Err()
}

func getReadingsByDevice(deviceID int) ([]*DeviceReading, error) {
	query := `SELECT id, device_id, energy_kwh, timestamp, received_at
	          FROM device_readings WHERE device_id = $1 ORDER BY timestamp DESC`
	rows, err := DB.Query(query, deviceID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var readings []*DeviceReading
	for rows.Next() {
		var r DeviceReading
		err := rows.Scan(&r.ID, &r.DeviceID, &r.EnergyKwh, &r.Timestamp, &r.ReceivedAt)
		if err != nil {
			return nil, err
		}
		readings = append(readings, &r)
	}
	return readings, rows.Err()
}

type DeviceReading struct {
	ID         int       `json:"id"`
	DeviceID   int       `json:"device_id"`
	EnergyKwh  float64   `json:"energy_kwh"`
	Timestamp  time.Time `json:"timestamp"`
	ReceivedAt time.Time `json:"received_at"`
}

type HourlyReading struct {
	Hour      int     `json:"hour"`
	EnergyKwh float64 `json:"energy_kwh"`
}

// getHourlyConsumption returneaza consumul agregat pe ore pentru un set de device_id-uri intr-o zi data
func getHourlyConsumption(deviceIDs []int, date string) ([]*HourlyReading, error) {
	if len(deviceIDs) == 0 {
		// Returneaza 24 ore cu 0
		result := make([]*HourlyReading, 24)
		for i := 0; i < 24; i++ {
			result[i] = &HourlyReading{Hour: i, EnergyKwh: 0}
		}
		return result, nil
	}

	// Construieste placeholders pentru IN ($1, $2, ...)
	placeholders := ""
	args := []interface{}{}
	for i, id := range deviceIDs {
		if i > 0 {
			placeholders += ","
		}
		placeholders += fmt.Sprintf("$%d", i+1)
		args = append(args, id)
	}
	// Adauga parametrul pentru data
	dateArg := len(args) + 1
	args = append(args, date)

	query := fmt.Sprintf(`
		SELECT EXTRACT(HOUR FROM timestamp)::INT AS hour,
		       COALESCE(SUM(energy_kwh), 0) AS total_kwh
		FROM device_readings
		WHERE device_id IN (%s)
		  AND DATE(timestamp) = $%d
		GROUP BY hour
		ORDER BY hour`, placeholders, dateArg)

	rows, err := DB.Query(query, args...)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	// Initializeaza toate 24 de ore cu 0
	hourMap := make(map[int]float64)
	for i := 0; i < 24; i++ {
		hourMap[i] = 0
	}

	for rows.Next() {
		var hour int
		var kwh float64
		if err := rows.Scan(&hour, &kwh); err != nil {
			return nil, err
		}
		hourMap[hour] = kwh
	}
	if err := rows.Err(); err != nil {
		return nil, err
	}

	result := make([]*HourlyReading, 24)
	for i := 0; i < 24; i++ {
		result[i] = &HourlyReading{Hour: i, EnergyKwh: hourMap[i]}
	}
	return result, nil
}
