package main

import (
	"database/sql"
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
	dbPort := getEnv("DB_PORT", "5433")
	dbUser := getEnv("DB_USER", "laurentiu")
	dbPass := getEnv("DB_PASSWORD", "omniscient_pe_htb")
	dbName := getEnv("DB_NAME", "Users")

	connStr := fmt.Sprintf("postgres://%s:%s@%s:%s/%s?sslmode=disable", dbUser, dbPass, dbHost, dbPort, dbName)
	var err error
	DB, err = sql.Open("postgres", connStr)
	if err != nil {
		log.Fatal("Erroare de deschidere a bazei de date!: ", err)
	}

	for i := 1; i <= 10; i++ {
		err = DB.Ping()
		if err == nil {
			break
		}
		fmt.Printf("Asteptam pornirea PostgreSQL [USERS] (%d/10)...\n", i)
		time.Sleep(2 * time.Second)
	}

	if err != nil {
		log.Fatal("Nu ma pot conecta la baza de date [USERS]: ", err)
	}

	fmt.Println("Conexiunea la PostgreSQL [USERS] a mers!")
	createTable()
}

func createTable(){
	query := `
		CREATE TABLE IF NOT EXISTS users_info(
		id SERIAL PRIMARY KEY,
		user_id INT NOT NULL UNIQUE,
		nume VARCHAR(100) NOT NULL,
		prenume VARCHAR(100) NOT NULL,
		adresa TEXT,
		varsta INT
		);
	`
	_,err := DB.Exec(query)
	if err != nil{
		log.Fatal("Erroare la crearea tabelei USERS_INFO!: ",err)
	}
}
func insertUser(user_id int ,nume string,prenume string,adresa string,varsta int) error{
	query := `
		INSERT INTO users_info(user_id,nume,prenume,adresa,varsta) values ($1,$2,$3,$4,$5)
	`
	_,err := DB.Exec(query,user_id,nume,prenume,adresa,varsta)
	return err
}

func GetUserByEmail(adresa string)(*UserInfo,error){
	query := `SELECT user_id,nume,prenume,adresa,varsta FROM users_info WHERE adresa = $1`
	row := DB.QueryRow(query,adresa)
	var u UserInfo
	err := row.Scan(&u.UserID,&u.Nume,&u.Prenume,&u.Adresa,&u.Varsta)

	if err != nil{
		return nil,err
	}
	return &u,nil

}
func GetUserByNume(nume string)(*UserInfo,error){
	query := `SELECT user_id,nume,prenume,email,varsta FROM users_info WHERE nume = $1`
	row := DB.QueryRow(query,nume)
	var u UserInfo
	err := row.Scan(&u.UserID,&u.Nume,&u.Prenume,&u.Adresa,&u.Varsta)

	if err != nil{
		return nil,err
	}
	return &u,nil
}
func GetUserByPrenume(prenume string)(*UserInfo,error){
	query := `SELECT user_id,nume,prenume,varsta,email FROM users_info WHERE prenume = $1`
	row := DB.QueryRow(query,prenume)
	var u UserInfo
	err := row.Scan(&u.UserID,&u.Nume,&u.Prenume,&u.Adresa,&u.Varsta)

	if err != nil{
		return nil,err
	}
	return &u,nil
}
func GetUserByUserID(userID int) (*UserInfo,error){
	query := `SELECT id, user_id, nume, prenume, adresa, varsta FROM users_info WHERE user_id = $1`
	row := DB.QueryRow(query, userID)
	var u UserInfo
	err := row.Scan(&u.ID, &u.UserID, &u.Nume, &u.Prenume, &u.Adresa, &u.Varsta)
	if err != nil {
		return nil, err
	}
	return &u, nil

}
func UpdateUserInfo(userID int, nume string, prenume string, adresa string, varsta int) error {
	query := `UPDATE users_info SET nume = $1, prenume = $2, adresa = $3, varsta = $4 WHERE user_id = $5`
	result, err := DB.Exec(query, nume, prenume, adresa, varsta, userID)
	if err != nil {
		return err
	}
	rowsAffected, err := result.RowsAffected()
	if err != nil {
		return err
	}
	if rowsAffected == 0 {
		return fmt.Errorf("profilul nu a fost gasit")
	}
	return nil
}

func DeleteUserInfo(userID int) error {
	query := `DELETE FROM users_info WHERE user_id = $1`
	result, err := DB.Exec(query, userID)
	if err != nil {
		return err
	}
	rowsAffected, err := result.RowsAffected()
	if err != nil {
		return err
	}
	if rowsAffected == 0 {
		return fmt.Errorf("profilul nu a fost gasit")
	}
	return nil
}

func GetAllUsers() ([]*UserInfo, error) {
	query := `SELECT id, user_id, nume, prenume, adresa, varsta FROM users_info`
	rows, err := DB.Query(query)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	users := []*UserInfo{}
	for rows.Next() {
		var u UserInfo
		err := rows.Scan(&u.ID, &u.UserID, &u.Nume, &u.Prenume, &u.Adresa, &u.Varsta)
		if err != nil {
			return nil, err
		}
		users = append(users, &u)
	}
	return users, nil
}

func DeleteUserByID(id int) error {
	query := `DELETE FROM users_info WHERE id = $1`
	result, err := DB.Exec(query, id)
	if err != nil {
		return err
	}
	rowsAffected, err := result.RowsAffected()
	if err != nil {
		return err
	}
	if rowsAffected == 0 {
		return fmt.Errorf("profilul nu a fost gasit")
	}
	return nil
}

func UpdateUserByID(id int, nume string, prenume string, adresa string, varsta int) error {
	query := `UPDATE users_info SET nume = $1, prenume = $2, adresa = $3, varsta = $4 WHERE id = $5`
	result, err := DB.Exec(query, nume, prenume, adresa, varsta, id)
	if err != nil {
		return err
	}
	rowsAffected, err := result.RowsAffected()
	if err != nil {
		return err
	}
	if rowsAffected == 0 {
		return fmt.Errorf("profilul nu a fost gasit")
	}
	return nil
}

type UserInfo struct {
	ID      int    `json:"id"`
	UserID  int    `json:"user_id"`
	Nume    string `json:"nume"`
	Prenume string `json:"prenume"`
	Adresa  string `json:"adresa"`
	Varsta  int    `json:"varsta"`
}













