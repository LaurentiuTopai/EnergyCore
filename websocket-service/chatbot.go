package main

// Chatbot rule-based pentru customer support.
// Regulile sunt verificate in ordine; prima care are un cuvant cheie potrivit raspunde.
// Un cuvant cheie se potriveste la inceputul unui cuvant din mesaj
// ("dispozitiv" prinde si "dispozitivul"). Un spatiu final cere cuvant exact ("pa ").

import (
	"strings"
	"unicode"
)

type rule struct {
	keywords []string
	answer   string
}

var rules = []rule{
	{[]string{"supraconsum", "alerta", "notificar", "depasi"},
		"Primesti o alerta in timp real cand consumul unui dispozitiv intr-o ora depaseste limita maxima setata pe el. Poti mari limita editand dispozitivul din Dashboard."},
	{[]string{"adaug", "creez", "inregistrez dispozitiv", "dispozitiv nou"},
		"Pentru a adauga un dispozitiv: Dashboard -> sectiunea Dispozitive -> completeaza numele si consumul maxim orar -> Salveaza."},
	{[]string{"sterg", "elimin"},
		"Poti sterge un dispozitiv din Dashboard, apasand butonul de stergere de langa el. Atentie: actiunea nu poate fi anulata."},
	{[]string{"modific", "editez", "schimb limita", "limita"},
		"Limita maxima de consum orar se modifica din Dashboard: editeaza dispozitivul si salveaza noua valoare in kWh."},
	{[]string{"grafic", "istoric", "consum"},
		"Consumul pe ore il gasesti in meniul 'Consum Energetic': alegi ziua si vezi graficul agregat pe fiecare ora."},
	{[]string{"senzor", "temperatur", "tensiun", "voltaj"},
		"Starea senzorilor (temperatura, tensiune, curent) se vede in dashboard-ul de senzori. Statusul 'critical' inseamna valori in afara limitelor normale."},
	{[]string{"parol"},
		"Parola se poate schimba din pagina de profil. Daca ai uitat-o, contacteaza un administrator pentru resetare."},
	{[]string{"cont", "inregistr", "logare", "autentific", "login"},
		"Iti creezi cont din ecranul de start, tab-ul Inregistrare. Dupa logare primesti un token valabil 24 de ore."},
	{[]string{"admin", "administrator"},
		"Administratorii pot gestiona toti utilizatorii si toate dispozitivele din 'Panou Administrare'. Pentru drepturi de admin, cere-le unui administrator existent."},
	{[]string{"pret", "tarif", "factur", "cost"},
		"Platforma masoara consumul in kWh. Costul se calculeaza inmultind consumul cu tariful furnizorului tau de energie."},
	{[]string{"program", "contact", "telefon", "email", "suport uman", "operator"},
		"Echipa de suport e disponibila L-V, 09:00-17:00, la support@energycore.local."},
	{[]string{"multumesc", "mersi", "ms "},
		"Cu placere! Mai te pot ajuta cu ceva?"},
	{[]string{"pa ", "la revedere", "bye"},
		"La revedere! O zi buna!"},
	{[]string{"salut", "buna", "hello", "hey", "neata"},
		"Salut! Sunt asistentul EnergyCore. Te pot ajuta cu dispozitive, consum, alerte, senzori, cont si parola."},
	{[]string{"ajutor", "help", "ce poti"},
		"Te pot ajuta cu: adaugare/stergere dispozitive, limite de consum, grafice de consum, alerte de supraconsum, senzori, cont, parola si contact suport."},
}

const fallbackAnswer = "Nu am inteles intrebarea. Incearca sa intrebi despre dispozitive, consum, alerte, senzori, cont sau parola. Scrie 'ajutor' pentru lista completa."

var diacritics = strings.NewReplacer("ă", "a", "â", "a", "î", "i", "ș", "s", "ş", "s", "ț", "t", "ţ", "t")

// normalize: litere mici, fara diacritice, cuvinte separate printr-un spatiu, cu spatiu la capete.
func normalize(text string) string {
	text = diacritics.Replace(strings.ToLower(text))
	words := strings.FieldsFunc(text, func(r rune) bool { return !unicode.IsLetter(r) && !unicode.IsDigit(r) })
	return " " + strings.Join(words, " ") + " "
}

func botReply(text string) string {
	msg := normalize(text)
	for _, r := range rules {
		for _, kw := range r.keywords {
			if strings.Contains(msg, " "+kw) {
				return r.answer
			}
		}
	}
	return fallbackAnswer
}
