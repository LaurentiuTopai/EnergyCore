import requests
import json
import random
import os
import sys

BASE_URL = os.getenv("BASE_URL", "http://localhost:8000")

# Culori ANSI pentru consola
GREEN = "\033[92m"
RED = "\033[91m"
YELLOW = "\033[93m"
BOLD = "\033[1m"
RESET = "\033[0m"

def log_pass(msg):
    print(f"{GREEN}[PASSED] {msg}{RESET}")

def log_fail(msg):
    print(f"{RED}[FAILED] {msg}{RESET}")

def run_tests():
    print(f"{BOLD}START TESTARE{RESET}\n")

    passed_count = 0
    failed_count = 0

    admin_token = None
    user_token = None
    user_headers = {}
    admin_headers = {}

    # 1. Health Check
    print(f"{BOLD}[1] Testare Health Check...{RESET}")
    try:
        r = requests.get(f"{BASE_URL}/api/health", timeout=5)
        if r.status_code == 200:
            log_pass(f"Status: {r.status_code} | Raspuns: {r.text}")
            passed_count += 1
        else:
            log_fail(f"Status: {r.status_code} | Asteptat: 200")
            failed_count += 1
    except Exception as e:
        log_fail(f"Eroare conexiune Health Check: {e}")
        failed_count += 1
    print()

    # 2. Login Admin
    print(f"{BOLD}[2] Autentificare Admin...{RESET}")
    try:
        r = requests.post(f"{BASE_URL}/api/auth/login", json={
            "email": "admin@gmail.com",
            "password": "admin"
        }, timeout=5)
        if r.status_code == 200:
            admin_data = r.json()
            admin_token = admin_data.get("token")
            admin_headers = {"Authorization": f"Bearer {admin_token}"}
            log_pass(f"Admin Token generat cu succes ({admin_token[:20]}...)")
            passed_count += 1
        else:
            log_fail(f"Status: {r.status_code} | Nu s-a putut autentifica adminul")
            failed_count += 1
    except Exception as e:
        log_fail(f"Eroare login admin: {e}")
        failed_count += 1
    print()

    # Dynamic user credentials to allow multiple test runs
    rand_id = random.randint(1000, 9999)
    test_email = f"user_{rand_id}@gmail.com"
    test_pass = "Parola123!"

    # 3. Inregistrare Utilizator Nou
    print(f"{BOLD}[3] Inregistrare Utilizator Nou ({test_email})...{RESET}")
    try:
        r = requests.post(f"{BASE_URL}/api/auth/register", json={
            "username": f"user_{rand_id}",
            "email": test_email,
            "password": test_pass
        }, timeout=5)
        if r.status_code in [200, 201]:
            log_pass(f"Status: {r.status_code} | Cont inregistrat cu succes!")
            passed_count += 1
        else:
            log_fail(f"Status: {r.status_code} | Raspuns: {r.text}")
            failed_count += 1
    except Exception as e:
        log_fail(f"Eroare inregistrare utilizator: {e}")
        failed_count += 1
    print()

    # 4. Autentificare User Nou
    print(f"{BOLD}[4] Autentificare User Nou...{RESET}")
    try:
        r = requests.post(f"{BASE_URL}/api/auth/login", json={
            "email": test_email,
            "password": test_pass
        }, timeout=5)
        if r.status_code == 200:
            user_data = r.json()
            user_token = user_data.get("token")
            user_headers = {"Authorization": f"Bearer {user_token}"}
            log_pass(f"User Token generat cu succes ({user_token[:20]}...)")
            passed_count += 1
        else:
            log_fail(f"Status: {r.status_code} | Login user esuat")
            failed_count += 1
    except Exception as e:
        log_fail(f"Eroare login user: {e}")
        failed_count += 1
    print()

    print(f"{BOLD}[5] Creare Profil in user-service...{RESET}")
    try:
        r = requests.post(f"{BASE_URL}/api/users/profile", headers=user_headers, json={
            "nume": "Popescu",
            "prenume": "Ion",
            "adresa": "Str. Victoriei nr. 5",
            "varsta": 28
        }, timeout=5)
        if r.status_code in [200, 201]:
            log_pass(f"Status: {r.status_code} | Profil creat cu succes!")
            passed_count += 1
        else:
            log_fail(f"Status: {r.status_code} | Raspuns: {r.text}")
            failed_count += 1
    except Exception as e:
        log_fail(f"Eroare creare profil: {e}")
        failed_count += 1
    print()

    print(f"{BOLD}[6] Preluare Profil Curent...{RESET}")
    try:
        r = requests.get(f"{BASE_URL}/api/users/profile", headers=user_headers, timeout=5)
        if r.status_code == 200:
            log_pass(f"Profil extras: {r.json()}")
            passed_count += 1
        else:
            log_fail(f"Status: {r.status_code} | Nu s-a putut extrage profilul")
            failed_count += 1
    except Exception as e:
        log_fail(f"Eroare preluare profil: {e}")
        failed_count += 1
    print()

    print(f"{BOLD}[7] Adaugare Dispozitiv in device-service...{RESET}")
    try:
        r = requests.post(f"{BASE_URL}/api/devices", headers=user_headers, json={
            "name": "Contor Inteligent Sufragerie",
            "max_hourly_energy_consumption": 3.5
        }, timeout=5)
        if r.status_code in [200, 201]:
            log_pass(f"Status: {r.status_code} | Dispozitiv adaugat cu succes!")
            passed_count += 1
        else:
            log_fail(f"Status: {r.status_code} | Raspuns: {r.text}")
            failed_count += 1
    except Exception as e:
        log_fail(f"Eroare adaugare dispozitiv: {e}")
        failed_count += 1
    print()

    
    print(f"{BOLD}[8] Preluare Dispozitive Utilizator...{RESET}")
    try:
        r = requests.get(f"{BASE_URL}/api/devices", headers=user_headers, timeout=5)
        if r.status_code == 200:
            log_pass(f"Dispozitive gasite: {r.json()}")
            passed_count += 1
        else:
            log_fail(f"Status: {r.status_code} | Nu s-au putut extrage dispozitivele")
            failed_count += 1
    except Exception as e:
        log_fail(f"Eroare preluare dispozitive: {e}")
        failed_count += 1
    print()

    print(f"{BOLD}[9] Admin - Inspectie Toti Utilizatorii...{RESET}")
    try:
        r = requests.get(f"{BASE_URL}/api/users/all", headers=admin_headers, timeout=5)
        if r.status_code == 200:
            log_pass(f"Total utilizatori in DB: {len(r.json())}")
            passed_count += 1
        else:
            log_fail(f"Status: {r.status_code} | Esec la inspectie utilizatori")
            failed_count += 1
    except Exception as e:
        log_fail(f"Eroare inspectie utilizatori: {e}")
        failed_count += 1
    print()

    print(f"{BOLD}[10] Admin - Inspectie Toate Dispozitivele...{RESET}")
    try:
        r = requests.get(f"{BASE_URL}/api/devices/all", headers=admin_headers, timeout=5)
        if r.status_code == 200:
            log_pass(f"Total dispozitive in DB: {len(r.json())}")
            passed_count += 1
        else:
            log_fail(f"Status: {r.status_code} | Esec la inspectie dispozitive")
            failed_count += 1
    except Exception as e:
        log_fail(f"Eroare inspectie dispozitive: {e}")
        failed_count += 1
    print()

    print(f"{BOLD}REZUMAT TESTARE{RESET}")
    print(f"{GREEN}Teste Trecute  (PASSED): {passed_count}{RESET}")
    if failed_count > 0:
        print(f"{RED}Teste Esuate   (FAILED): {failed_count}{RESET}")
    else:
        print(f"{GREEN}Toate testele au trecut cu succes! (0 esecuri){RESET}")
    return failed_count

if __name__ == "__main__":
    # cod de iesire != 0 daca a picat ceva, ca sa pice si pipeline-ul CI
    sys.exit(1 if run_tests() else 0)
