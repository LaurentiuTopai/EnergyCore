# EnergyCore EMS

Sistem de management al energiei bazat pe microservicii. Proiect realizat in cadrul materiei Sisteme Distribuite.

## Structura

```
api/            - gateway, rutare, JWT middleware
auth-service/   - autentificare, inregistrare
user-service/   - gestionare profiluri utilizatori
device-service/ - gestionare dispozitive
frontend/       - interfata React (Vite)
```

## Tehnologii

- **Backend**: Go, Chi router
- **Frontend**: React, Vite, Nginx
- **Baze de date**: PostgreSQL (cate una per serviciu)
- **Autentificare**: JWT (HMAC-SHA256)
- **Deployment**: Docker, Docker Compose

## Deployment

![DeployDiagram](./DeployDiagram.drawio.png)

## Rulare

```bash
docker-compose up --build
```

| Serviciu   | URL                   |
|------------|-----------------------|
| Frontend   | http://localhost:3000 |
| API Gateway| http://localhost:8000 |

## Cont implicit

```
Email:  admin@gmail.com
Parola: admin
```
