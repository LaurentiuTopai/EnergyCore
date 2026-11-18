import json
import os
import random
import time
from datetime import datetime, timezone

from kafka import KafkaProducer
from kafka.errors import NoBrokersAvailable

KAFKA_BROKER  = os.getenv("KAFKA_BROKER", "localhost:9092")
TOPIC_ENERGY  = "device-readings"
TOPIC_SENSORS = "sensor-states"
INTERVAL      = int(os.getenv("SEND_INTERVAL", "5"))

# Profil realist per dispozitiv
DEVICES = {
    1: {"name": "Pompa Caldura",     "max_kwh": 4.5, "temp_base": 55, "volt_base": 230},
    2: {"name": "Panou Solar",       "max_kwh": 2.0, "temp_base": 45, "volt_base": 220},
    3: {"name": "Incalzitor Boiler", "max_kwh": 3.0, "temp_base": 70, "volt_base": 228},
    4: {"name": "Climatizor",        "max_kwh": 2.5, "temp_base": 40, "volt_base": 232},
    5: {"name": "Pompa Circulatie",  "max_kwh": 1.2, "temp_base": 35, "volt_base": 231},
}


def create_producer() -> KafkaProducer:
    """Creeaza producatorul Kafka cu retry pana cand brokerul e disponibil."""
    for attempt in range(1, 31):
        try:
            producer = KafkaProducer(
                bootstrap_servers=[KAFKA_BROKER],
                value_serializer=lambda v: json.dumps(v).encode("utf-8"),
            )
            print(f"[SIMULATOR] Conectat la Kafka ({KAFKA_BROKER})")
            return producer
        except NoBrokersAvailable:
            print(f"[SIMULATOR] Kafka nu e disponibil inca ({attempt}/30), asteptam 3s...")
            time.sleep(3)
    raise RuntimeError("Nu ma pot conecta la Kafka dupa 30 de incercari.")


def generate_energy_reading(device_id: int) -> dict:
    """Genereaza o citire de consum energetic realista."""
    profile = DEVICES[device_id]
    # Variatie realista: uneori consum mare, uneori mic
    load_factor = random.triangular(0.1, 1.0, 0.6)
    energy = round(profile["max_kwh"] * load_factor, 3)
    return {
        "device_id": device_id,
        "energy_kwh": energy,
        "timestamp": datetime.now(timezone.utc).isoformat(),
    }


def compute_status(temperature: float, voltage: float, current: float) -> str:
    """Determina statusul senzorului pe baza valorilor masurate."""
    if temperature > 80 or voltage < 210 or voltage > 245 or current > 20:
        return "critical"
    if temperature > 65 or voltage < 215 or voltage > 240 or current > 15:
        return "warning"
    return "normal"


def generate_sensor_state(device_id: int) -> dict:
    """Genereaza starea senzorilor pentru un dispozitiv."""
    profile = DEVICES[device_id]

    # Temperatura: oscileaza in jurul valorii de baza ±15°C, cu spike-uri rare
    temp_noise  = random.gauss(0, 5)
    spike       = random.choices([0, random.uniform(15, 25)], weights=[0.92, 0.08])[0]
    temperature = round(profile["temp_base"] + temp_noise + spike, 2)
    temperature = max(20.0, min(95.0, temperature))

    # Tensiune: 220-235V nominal, cu posibile caderi
    volt_noise = random.gauss(0, 3)
    sag        = random.choices([0, random.uniform(-15, -8)], weights=[0.90, 0.10])[0]
    voltage    = round(profile["volt_base"] + volt_noise + sag, 2)
    voltage    = max(195.0, min(250.0, voltage))

    # Curent: depinde de temperatura
    current = round(random.uniform(1.0, 18.0), 2)

    status = compute_status(temperature, voltage, current)

    return {
        "device_id":   device_id,
        "device_name": profile["name"],
        "temperature": temperature,
        "voltage":     voltage,
        "current":     current,
        "status":      status,
        "timestamp":   datetime.now(timezone.utc).isoformat(),
    }


def log_reading(msg: dict, topic: str):
    if topic == TOPIC_ENERGY:
        print(
            f"[ENERGY]  device_id={msg['device_id']} | "
            f"energy_kwh={msg['energy_kwh']} kWh"
        )
    else:
        status_icon = {"normal": "[OK]", "warning": "[!!]", "critical": "[XX]"}.get(msg["status"], "[ ]")
        print(
            f"[SENSOR]  {status_icon} {msg['device_name']} (#{msg['device_id']}) | "
            f"temp={msg['temperature']}°C | volt={msg['voltage']}V | "
            f"current={msg['current']}A | status={msg['status'].upper()}"
        )


def main():
    print(f"[SIMULATOR] Device Data Simulator pornit. Interval={INTERVAL}s")
    print(f"[SIMULATOR] Topicuri: '{TOPIC_ENERGY}' si '{TOPIC_SENSORS}'")
    producer = create_producer()

    tick = 0
    try:
        while True:
            device_id = random.choice(list(DEVICES.keys()))

            # Trimite citire de energie
            energy_msg = generate_energy_reading(device_id)
            producer.send(TOPIC_ENERGY, value=energy_msg)
            log_reading(energy_msg, TOPIC_ENERGY)

            # Trimite stare senzori pentru TOATE dispozitivele la fiecare 3 tick-uri
            if tick % 3 == 0:
                for did in DEVICES:
                    sensor_msg = generate_sensor_state(did)
                    producer.send(TOPIC_SENSORS, value=sensor_msg)
                    log_reading(sensor_msg, TOPIC_SENSORS)
            else:
                # La fiecare tick trimite starea senzorilor pentru dispozitivul curent
                sensor_msg = generate_sensor_state(device_id)
                producer.send(TOPIC_SENSORS, value=sensor_msg)
                log_reading(sensor_msg, TOPIC_SENSORS)

            producer.flush()
            tick += 1
            time.sleep(INTERVAL)

    except KeyboardInterrupt:
        print("[SIMULATOR] Oprit.")
    finally:
        producer.close()


if __name__ == "__main__":
    main()
