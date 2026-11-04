package main

import (
	"net/http"
	"net/url"
	"strings"

	"github.com/go-chi/chi/v5"
	chimiddleware "github.com/go-chi/chi/v5/middleware"
	"api/middleware"
)

func stripPrefix(prefix string, h http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		p := strings.TrimPrefix(r.URL.Path, prefix)
		if p == "" {
			p = "/"
		}
		r2 := new(http.Request)
		*r2 = *r
		r2.URL = new(url.URL)
		*r2.URL = *r.URL
		r2.URL.Path = p
		h.ServeHTTP(w, r2)
	})
}

func NewRouter(cfg *Config, proxies *ProxyService) http.Handler {
	r := chi.NewRouter()
	r.Use(chimiddleware.Logger)
	r.Use(chimiddleware.Recoverer)
	r.Use(middleware.CORSMiddleware)

	r.Mount("/api/auth", stripPrefix("/api/auth", proxies.AuthProxy))

	r.Get("/api/health", func(w http.ResponseWriter, r *http.Request) {
		w.WriteHeader(http.StatusOK)
		w.Write([]byte("API Gateway este functional!"))
	})

	r.Group(func(r chi.Router) {
		r.Use(middleware.JWT_Middleware(cfg.JWTSecret))

		r.Mount("/api/users", stripPrefix("/api/users", proxies.UserProxy))
		r.Mount("/api/devices", stripPrefix("/api/devices", proxies.DeviceProxy))
	})

	return r
}




