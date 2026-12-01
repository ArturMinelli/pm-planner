package api

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net/http"
	"strings"
	"time"
)

// IPLocation is an approximate (city-level) position derived from the public IP.
type IPLocation struct {
	Latitude  float64 `json:"latitude"`
	Longitude float64 `json:"longitude"`
	Accuracy  float64 `json:"accuracy"`
	Address   string  `json:"address"`
}

// ipLocateURL is a var so tests can point it at httptest.
var ipLocateURL = "https://ipwho.is/"

var ipLocateClient = &http.Client{Timeout: 4 * time.Second}

// IPLocate resolves the caller's approximate location via ipwho.is (no key).
func IPLocate(ctx context.Context) (IPLocation, error) {
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, ipLocateURL, nil)
	if err != nil {
		return IPLocation{}, err
	}
	res, err := ipLocateClient.Do(req)
	if err != nil {
		return IPLocation{}, fmt.Errorf("ip lookup: %w", err)
	}
	defer res.Body.Close()

	var body struct {
		Success   bool    `json:"success"`
		Latitude  float64 `json:"latitude"`
		Longitude float64 `json:"longitude"`
		City      string  `json:"city"`
		Region    string  `json:"region"`
		Country   string  `json:"country"`
		Message   string  `json:"message"`
	}
	if err := json.NewDecoder(io.LimitReader(res.Body, 64<<10)).Decode(&body); err != nil {
		return IPLocation{}, fmt.Errorf("ip lookup: %w", err)
	}
	if !body.Success {
		return IPLocation{}, fmt.Errorf("ip lookup failed: %s", body.Message)
	}
	lat, lon := body.Latitude, body.Longitude
	if (lat == 0 && lon == 0) || lat < -90 || lat > 90 || lon < -180 || lon > 180 {
		return IPLocation{}, errors.New("ip lookup returned invalid coordinates")
	}
	var parts []string
	for _, p := range []string{body.City, body.Region, body.Country} {
		if p != "" {
			parts = append(parts, p)
		}
	}
	return IPLocation{lat, lon, 5000, strings.Join(parts, ", ")}, nil
}
