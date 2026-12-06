// PINOUT — учебный backend на Go (стандартная библиотека, Go 1.22+).
//
// Две функции сервера:
//  1. GET  /api/products — каталог из data/products.json в JSON; фильтр по запросу,
//     категории и диапазону цены (?q=, ?category=, ?price-from=, ?price-to=, ?sort=).
//  2. POST /api/order    — проверка заказа: поля покупателя, товары и количество;
//     сумма, промокод и доставка пересчитываются по ценам каталога.
//
// Файлы: main.go — запуск и маршруты, products.go — каталог, order.go — заказ.
// Запуск из корня проекта:  go run ./server  →  http://127.0.0.1:8080/
package main

import (
	"encoding/json"
	"log"
	"net/http"
	"strings"
	"sync"
	"time"
)

// ===== HTTP =====

func writeJSON(w http.ResponseWriter, status int, value any) {
	w.Header().Set("Content-Type", "application/json; charset=utf-8")
	w.WriteHeader(status)
	if err := json.NewEncoder(w).Encode(value); err != nil {
		log.Printf("ответ JSON: %v", err)
	}
}

// staticFiles отдаёт файлы сайта, но не служебные: .git, исходники Go, node_modules.
func staticFiles() http.Handler {
	files := http.FileServer(http.Dir("."))
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		for _, part := range strings.Split(r.URL.Path, "/") {
			if strings.HasPrefix(part, ".") {
				http.NotFound(w, r)
				return
			}
		}
		if strings.HasSuffix(r.URL.Path, ".go") || strings.HasPrefix(r.URL.Path, "/server/") || strings.HasPrefix(r.URL.Path, "/node_modules/") {
			http.NotFound(w, r)
			return
		}
		w.Header().Set("Cache-Control", "no-cache")
		files.ServeHTTP(w, r)
	})
}

func main() {
	products, err := loadProducts("data/products.json")
	if err != nil {
		log.Fatalf("не удалось прочитать каталог: %v", err)
	}
	bySlug := make(map[string]Product, len(products))
	for _, p := range products {
		bySlug[p.Slug] = p
	}

	var (
		ordersMu sync.Mutex
		orders   []OrderResponse // заказы хранятся в памяти, пока работает сервер
	)

	mux := http.NewServeMux()

	// 1. каталог: /api/products?category=sbc&price-to=5000&sort=price-asc
	mux.HandleFunc("GET /api/products", func(w http.ResponseWriter, r *http.Request) {
		writeJSON(w, http.StatusOK, filterProducts(products, parseFilter(r.URL.Query())))
	})

	// один товар: /api/products/esp32
	mux.HandleFunc("GET /api/products/{slug}", func(w http.ResponseWriter, r *http.Request) {
		p, ok := bySlug[r.PathValue("slug")]
		if !ok {
			writeJSON(w, http.StatusNotFound, map[string]string{"error": "Товар не найден"})
			return
		}
		writeJSON(w, http.StatusOK, p)
	})

	// 2. заказ: проверка и расчёт на сервере
	mux.HandleFunc("POST /api/order", func(w http.ResponseWriter, r *http.Request) {
		var req OrderRequest
		r.Body = http.MaxBytesReader(w, r.Body, 64<<10)
		if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
			writeJSON(w, http.StatusBadRequest, map[string]any{"error": "Неверный формат запроса"})
			return
		}
		if errs := validateOrder(req, bySlug); len(errs) > 0 {
			writeJSON(w, http.StatusUnprocessableEntity, map[string]any{"error": "Проверьте данные заказа", "fields": errs})
			return
		}
		order := calcOrder(req, bySlug)
		ordersMu.Lock()
		orders = append(orders, order)
		count := len(orders)
		ordersMu.Unlock()
		log.Printf("заказ № %d на %d ₽ (всего заказов: %d)", order.ID, order.Total, count)
		writeJSON(w, http.StatusCreated, order)
	})

	mux.Handle("GET /", staticFiles())

	server := &http.Server{
		Addr:              "127.0.0.1:8080",
		Handler:           mux,
		ReadHeaderTimeout: 5 * time.Second,
	}
	log.Printf("PINOUT: http://%s/  (каталог: /api/products)", server.Addr)
	log.Fatal(server.ListenAndServe())
}
