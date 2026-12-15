package main

import "testing"

func TestPickReplicaSticky(t *testing.T) {
	for id := -5; id <= 20; id++ {
		got := pickReplica(id, 2)
		if got < 0 || got >= 2 {
			t.Fatalf("device %d -> replica %d, in afara intervalului", id, got)
		}
		if got != pickReplica(id, 2) {
			t.Fatalf("device %d nu e sticky", id)
		}
	}
	if pickReplica(1, 2) == pickReplica(2, 2) {
		t.Fatal("device-uri consecutive ar trebui sa fie pe replici diferite")
	}
}
