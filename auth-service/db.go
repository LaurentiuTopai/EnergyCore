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

func InitDB() {
	dbHost := getEnv("DB_HOST", "localhost")
	dbPort := getEnv("DB_PORT", "5432")
	dbUser := getEnv("DB_USER", "laurentiu")
	dbPass := getEnv("DB_PASSWORD", "omniscient_pe_htb")
	dbName := getEnv("DB_NAME", "Auth")

	connStr := fmt.Sprintf("postgres://%s:%s@%s:%s/%s?sslmode=disable", dbUser, dbPass, dbHost, dbPort, dbName)
	var err error
	DB, err = sql.Open("postgres", connStr)
	if err != nil {
		log.Fatal("Erroare la deschiderea bazei de date!: ", err)
	}

	for i := 1; i <= 10; i++ {
		err = DB.Ping()
		if err == nil {
			break
		}
		fmt.Printf("Asteptam pornirea PostgreSQL [AUTH] (%d/10)...\n", i)
		time.Sleep(2 * time.Second)
	}

	if err != nil {
		log.Fatal("Nu ma pot conecta la baza de date [AUTH]: ", err)
	}

	fmt.Println("Conexiunea la PostgreSQL [AUTH] a mers!")
	createTable()
}

func createTable() {
	query := `
		CREATE TABLE IF NOT EXISTS users(
		id SERIAL PRIMARY KEY,
		username VARCHAR(50) UNIQUE NOT NULL,
		email VARCHAR(50) UNIQUE NOT NULL,
		password_hash TEXT NOT NULL,
		rol VARCHAR(20) NOT NULL DEFAULT 'Client'
	);`

	_, err := DB.Exec(query)
	if err != nil {
		log.Fatal("Erroare la crearea tabelei USERS!: ", err)
	}

	adminHash, _ := hashPassword("admin")
	adminQuery := `
		INSERT INTO users(username, email, password_hash, rol)
		VALUES('admin', 'admin@gmail.com', $1, 'Admin')
		ON CONFLICT (email) DO NOTHING;
	`
	_, _ = DB.Exec(adminQuery, adminHash)
}
func insertUser(username,email,passwordHash,rol string) error{
	query := `
		INSERT INTO users(username,email,password_hash,rol) VALUES ($1,$2,$3,$4)`
		_,err := DB.Exec(query,username,email,passwordHash,rol)
	return err
}

func GetUserByEmail(email string) (*User,error){
	query := `SELECT id,username,email,password_hash,rol FROM users where email = $1`
	row := DB.QueryRow(query,email)
	var u User
	err:=row.Scan(&u.ID,&u.Username,&u.Email,&u.PasswordHash,&u.Rol)
	if err != nil{
		return nil,err
	}
	return &u,nil
}

type User struct{
	ID 		int	`json:"id"`
	Username 	string	`json:"username"`
	Email 		string	`json:"email"`
	PasswordHash	string	`json:"passwordhash"`
	Rol 		string	`json:"rol"`
}
