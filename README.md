# EnergyCore EMS

Sistem de management al energiei bazat pe microservicii. Proiect realizat in cadrul materiei Sisteme Distribuite.

## Structura

```
api/            - gateway, rutare, JWT middleware
auth-service/   - autentificare, inregistrare
user-service/   - gestionare profiluri utilizatori
device-service/ - gestionare dispozitive
monitoring-service/   - citiri energie/senzori, agregare orara, detectie supraconsum (2 replici)
load-balancer/        - imparte traficul simulatorului intre replicile monitoring
websocket-service/    - notificari supraconsum in timp real + chatbot suport (rule-based)
device-data-simulator/ - genereaza citiri de energie si senzori
frontend/       - interfata React (Vite)
```

## Tehnologii

- **Backend**: Go, Chi router
- **Frontend**: React, Vite, Nginx
- **Baze de date**: PostgreSQL (cate una per serviciu)
- **Autentificare**: JWT (HMAC-SHA256)
- **Deployment**: Docker, Docker Compose

## Deployment

### Assignment 1

![DeployDiagram](./DeployDiagram.drawio.png)

### Assignment 2

![DeployDiagramAssignment2](./assignment2.drawio.png)

### Assignment 3

**Load balancing.** Simulatorul publica pe `device-readings` si `sensor-states`.
`load-balancer` consuma aceste topicuri si redirectioneaza fiecare mesaj pe
`<topic>-<replica>`, cu `replica = device_id % REPLICAS`. Un device ajunge mereu
la aceeasi replica, deci suma orara si alerta (o data pe ora pe device) raman corecte.
Fiecare replica `monitoring-service` are `REPLICA_ID` si citeste doar topicurile ei.

**Notificari supraconsum.** Dupa fiecare citire, replica calculeaza consumul
device-ului in ora curenta si il compara cu `max_hourly_energy_consumption`
(luat din `device-service /all`, cache 30s). La depasire publica pe
`overconsumption-alerts`. `websocket-service` consuma topicul si trimite alerta
pe websocket tuturor conexiunilor utilizatorului proprietar.

**Chatbot suport.** Clientul se conecteaza la `ws://localhost:8085/ws?token=<JWT>`
(token validat cu acelasi secret ca API Gateway). Mesajele
`{"type":"chat","text":"..."}` primesc raspuns de la un chatbot cu 15 reguli
pe cuvinte cheie (`websocket-service/chatbot.go`): alerte, adaugare/stergere
dispozitiv, limite, grafice de consum, senzori, parola, cont, admin, cost,
contact, multumiri, salut, la revedere, ajutor si un raspuns implicit.

```
simulator -> [device-readings, sensor-states] -> load-balancer
          -> [*-0] monitoring-service   \
          -> [*-1] monitoring-service-1 -> overconsumption-alerts -> websocket-service -> browser
```

Teste: `cd load-balancer && go test ./...`, `cd websocket-service && go test ./...`

## Interfata

### Panou Admin

![Panou Admin](./poze/Panou_Admin.png)

![Panou Admin 2](./poze/Panou_Admin2.png)

![Panou Admin 3](./poze/Panou_Admin3.png)

### Grafic senzori

![Graf senzori proprii](./poze/Graf_senzori_Propri.png)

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
