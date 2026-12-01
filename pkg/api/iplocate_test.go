package api

import (
	"context"
	"net/http"
	"net/http/httptest"
	"testing"
)

func TestIPLocate(t *testing.T) {
	tests := []struct {
		name    string
		body    string
		want    IPLocation
		wantErr bool
	}{
		{"ok", `{"success":true,"latitude":-23.55,"longitude":-46.63,"city":"Sao Paulo","region":"Sao Paulo","country":"Brazil"}`,
			IPLocation{-23.55, -46.63, 5000, "Sao Paulo, Sao Paulo, Brazil"}, false},
		{"failure", `{"success":false,"message":"Invalid IP address"}`, IPLocation{}, true},
		{"zero coords", `{"success":true,"latitude":0,"longitude":0,"city":"X"}`, IPLocation{}, true},
		{"out of range", `{"success":true,"latitude":91,"longitude":10}`, IPLocation{}, true},
		{"not json", `<html>`, IPLocation{}, true},
	}
	for _, tc := range tests {
		t.Run(tc.name, func(t *testing.T) {
			srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) {
				_, _ = w.Write([]byte(tc.body))
			}))
			defer srv.Close()
			old := ipLocateURL
			ipLocateURL = srv.URL
			defer func() { ipLocateURL = old }()

			got, err := IPLocate(context.Background())
			if (err != nil) != tc.wantErr || got != tc.want {
				t.Fatalf("got %+v, %v; want %+v err=%v", got, err, tc.want, tc.wantErr)
			}
		})
	}
}
