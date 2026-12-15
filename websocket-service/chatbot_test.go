package main

import "testing"

func TestBotReply(t *testing.T) {
	cases := map[string]int{ // mesaj -> indexul regulii asteptate
		"Am primit o alertă, de ce?":       0,
		"Salut, cum adaug un dispozitiv?":  1,
		"vreau sa sterg dispozitivul":      2,
		"Cum schimb limita?":               3,
		"unde vad graficul de consum":      4,
		"temperatura senzorului e mare":    5,
		"Am uitat parola":                  6,
		"cum imi fac cont":                 7,
		"vreau sa fiu admin":               8,
		"cat ma costa?":                    9,
		"care e programul?":                10,
		"Mulțumesc!":                       11,
		"pa":                               12,
		"buna ziua":                        13,
		"help":                             14,
	}
	if len(rules) < 10 {
		t.Fatalf("minim 10 reguli, sunt %d", len(rules))
	}
	for msg, idx := range cases {
		if got := botReply(msg); got != rules[idx].answer {
			t.Errorf("%q: raspuns gresit: %q", msg, got)
		}
	}
	if botReply("asdfgh") != fallbackAnswer {
		t.Error("lipseste fallback")
	}
	if botReply("parola mea") == rules[12].answer {
		t.Error("'pa ' nu trebuie sa prinda 'parola'")
	}
}
