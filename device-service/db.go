package main

import(
	"database/sql"
	"fmt"
	"log"
	"os"
	"time"
	_ "github.com/lib/pq"
)

var DB *sql.DB

func getEnv(key,fallback string) string{
	if val,ok := os.LookupEnv(key);ok && val!=""{
		return val
	}
	return fallback
}

func initDB(){
	dbHost := getEnv("DB_HOST","localhost")
	dbPort := getEnv("DB_PORT","5434")
	dbUser := getEnv("DB_USER","laurentiu")
	dbPass := getEnv("DB_PASSWORD","omnicient_pe_htb")
	dbName := getEnv("DB_NAME","Devices")

	connStr := fmt.Sprintf("postgres://%s:%s@%s:%s/%s?sslmode=disable",dbUser,dbPass,dbHost,dbPort,dbName)
	var err error
	DB,err = sql.Open("postgres",connStr)
	if err != nil{
		log.Fatal("Erroare de deschidere a bazei de date!: ",err)
	}

	for i := 1; i<=10;i++{
		err = DB.Ping()
		if err == nil{
			break
		}
		fmt.Printf("Asteptam pronirea PostgreSQL [DEVICE] (%d/10)...\n",i)
		time.Sleep(2 * time.Second)
	}
	if err != nil{
		log.Fatal("Nu ma pot conecta la baza de date [DEVICE]: ",err)
	}
	fmt.Println("Conexiunea la PostgreSQL [DEVICE] a mers!")
	createTable()
}

func createTable(){
	query := `
		CREATE TABLE IF NOT EXISTS devices (
  		id SERIAL PRIMARY KEY,                         
    		user_id INT NOT NULL,                          
    		name VARCHAR(100) NOT NULL,                     
    		max_hourly_energy_consumption DOUBLE PRECISION 
		);`
	_,err := DB.Exec(query)
	if err != nil{
		log.Fatal("Erroare la crearea tabelei DEVICE_INFO!: ",err)
	}
}
func insertDevice(user_id int,name string,max_hourly_energy_consumption float64) error{
	query := `
		INSERT INTO devices(user_id,name,max_hourly_energy_consumption) values($1,$2,$3)
	`
	_,err := DB.Exec(query,user_id,name,max_hourly_energy_consumption)
	return err
}

func GetDeviceByUser(userID int) ([]*DeviceInfo, error) {
	query := `SELECT id, user_id, name, max_hourly_energy_consumption FROM devices WHERE user_id = $1`
	rows, err := DB.Query(query, userID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	devices := []*DeviceInfo{}

	for rows.Next() {
		var d DeviceInfo
		err := rows.Scan(&d.ID, &d.UserID, &d.Name, &d.MaxHourlyEnergyConsumption)
		if err != nil {
			return nil, err
		}
		devices = append(devices, &d)
	}

	if err = rows.Err(); err != nil {
		return nil, err
	}

	return devices, nil
}


func UpdateDevice(id int, userID int, name string, maxConsumption float64) error {
	query := `UPDATE devices SET name = $1, max_hourly_energy_consumption = $2 WHERE id = $3 AND user_id = $4`
	result, err := DB.Exec(query, name, maxConsumption, id, userID)
	if err != nil {
		return err
	}
	rowsAffected, err := result.RowsAffected()
	if err != nil {
		return err
	}
	if rowsAffected == 0 {
		return fmt.Errorf("dispozitivul nu exista sau nu va apartine")
	}
	return nil
}

func DeleteDevice(id int, userID int) error {
	query := `DELETE FROM devices WHERE id = $1 AND user_id = $2`
	result, err := DB.Exec(query, id, userID)
	if err != nil {
		return err
	}
	rowsAffected, err := result.RowsAffected()
	if err != nil {
		return err
	}
	if rowsAffected == 0 {
		return fmt.Errorf("dispozitivul nu exista sau nu va apartine")
	}
	return nil
}

func GetAllDevices() ([]*DeviceInfo, error) {
	query := `SELECT id, user_id, name, max_hourly_energy_consumption FROM devices`
	rows, err := DB.Query(query)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	devices := []*DeviceInfo{}
	for rows.Next() {
		var d DeviceInfo
		err := rows.Scan(&d.ID, &d.UserID, &d.Name, &d.MaxHourlyEnergyConsumption)
		if err != nil {
			return nil, err
		}
		devices = append(devices, &d)
	}
	return devices, nil
}

func UpdateDeviceByAdmin(id int, name string, maxConsumption float64) error {
	query := `UPDATE devices SET name = $1, max_hourly_energy_consumption = $2 WHERE id = $3`
	result, err := DB.Exec(query, name, maxConsumption, id)
	if err != nil {
		return err
	}
	rowsAffected, err := result.RowsAffected()
	if err != nil {
		return err
	}
	if rowsAffected == 0 {
		return fmt.Errorf("dispozitivul nu exista")
	}
	return nil
}

func DeleteDeviceByAdmin(id int) error {
	query := `DELETE FROM devices WHERE id = $1`
	result, err := DB.Exec(query, id)
	if err != nil {
		return err
	}
	rowsAffected, err := result.RowsAffected()
	if err != nil {
		return err
	}
	if rowsAffected == 0 {
		return fmt.Errorf("dispozitivul nu exista")
	}
	return nil
}

type DeviceInfo struct {
	ID                         int     `json:"id"`
	UserID                     int     `json:"user_id"`
	Name                       string  `json:"name"`
	MaxHourlyEnergyConsumption float64 `json:"max_hourly_energy_consumption"`
}
