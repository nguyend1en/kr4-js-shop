// PINOUT — учебный backend на Go (стандартная библиотека, Go 1.22+).
//
// Две функции сервера:
//  1. GET  /api/products — каталог в JSON (фильтр ?q=, ?category=, ?sort=)
//     с рассчитанной на сервере скидкой в процентах и в рублях.
//  2. POST /api/order    — проверка заказа на сервере: поля покупателя,
//     товары и количество; сумма, промокод и доставка пересчитываются
//     по ценам из каталога, а не по ценам, присланным браузером.
//
// Запуск из папки проекта:  go run server.go  →  http://127.0.0.1:8080/
// Исходные данные — тот же массив products из js/data.js, что и у статической версии.
package main

import (
	"bytes"
	"encoding/json"
	"errors"
	"log"
	"math/rand/v2"
	"net/http"
	"net/mail"
	"os"
	"regexp"
	"sort"
	"strings"
	"sync"
	"time"
	"unicode/utf8"
)

// ===== Данные =====

type Product struct {
	ID          int      `json:"id"`
	Slug        string   `json:"slug"`
	Title       string   `json:"title"`
	Category    string   `json:"category"`
	Price       int      `json:"price"`
	OldPrice    int      `json:"oldPrice"`
	IsAvailable bool     `json:"isAvailable"`
	Rating      float64  `json:"rating"`
	Badge       string   `json:"badge"`
	Description string   `json:"description"`
	Specs       []string `json:"specs"`
	Tags        []string `json:"tags"`
	// поля, которые считает сервер
	DiscountPercent int `json:"discountPercent"`
	DiscountAmount  int `json:"discountAmount"`
}

// loadProducts читает массив products из js/data.js: блок между метками
// products:start и products:end записан в формате JSON.
func loadProducts(path string) ([]Product, error) {
	data, err := os.ReadFile(path)
	if err != nil {
		return nil, err
	}
	start := bytes.Index(data, []byte("// products:start"))
	end := bytes.Index(data, []byte("// products:end"))
	if start < 0 || end < start {
		return nil, errors.New("в js/data.js нет меток products:start / products:end")
	}
	block := data[start:end]
	block = block[bytes.IndexByte(block, '['):]                   // начало массива
	block = bytes.TrimSuffix(bytes.TrimSpace(block), []byte(";")) // убираем «;» в конце

	var products []Product
	if err := json.Unmarshal(block, &products); err != nil {
		return nil, err
	}
	for i := range products {
		products[i].DiscountPercent, products[i].DiscountAmount = calcDiscount(products[i])
	}
	return products, nil
}

// calcDiscount — скидка в процентах (с округлением) и в рублях по старой цене.
func calcDiscount(p Product) (percent, amount int) {
	if p.OldPrice <= p.Price {
		return 0, 0
	}
	amount = p.OldPrice - p.Price
	percent = (amount*100 + p.OldPrice/2) / p.OldPrice
	return percent, amount
}

// ===== 1. Каталог =====

func filterProducts(all []Product, query, category, order string) []Product {
	query = strings.ToLower(strings.TrimSpace(query))
	list := make([]Product, 0, len(all)) // новый срез — исходный каталог не меняется
	for _, p := range all {
		if query != "" && !strings.Contains(strings.ToLower(p.Title), query) {
			continue
		}
		if category != "" && category != "all" && p.Category != category {
			continue
		}
		list = append(list, p)
	}
	switch order {
	case "price-asc":
		sort.SliceStable(list, func(i, j int) bool { return list[i].Price < list[j].Price })
	case "price-desc":
		sort.SliceStable(list, func(i, j int) bool { return list[i].Price > list[j].Price })
	case "rating-desc":
		sort.SliceStable(list, func(i, j int) bool { return list[i].Rating > list[j].Rating })
	}
	return list
}

// ===== 2. Заказ =====

type OrderItem struct {
	ID  string `json:"id"` // slug товара
	Qty int    `json:"qty"`
}

type OrderRequest struct {
	Name     string      `json:"name"`
	Email    string      `json:"email"`
	Phone    string      `json:"phone"`
	Payment  string      `json:"payment"`
	Delivery string      `json:"delivery"`
	Promo    string      `json:"promo"`
	Items    []OrderItem `json:"items"`
}

type OrderLine struct {
	ID    string `json:"id"`
	Title string `json:"title"`
	Price int    `json:"price"`
	Qty   int    `json:"qty"`
	Sum   int    `json:"sum"`
}

type OrderResponse struct {
	ID            int         `json:"id"`
	Lines         []OrderLine `json:"lines"`
	Subtotal      int         `json:"subtotal"`
	PromoDiscount int         `json:"promoDiscount"`
	Delivery      int         `json:"delivery"`
	Total         int         `json:"total"`
}

// правила те же, что в js/cart.js и js/validation.js
const freeDeliveryFrom = 5000

var (
	deliveryPrice = map[string]int{"courier": 300, "pickup": 0, "locker": 150}
	payments      = map[string]bool{"card": true, "sbp": true, "cash": true, "invoice": true}
	namePattern   = regexp.MustCompile(`^[A-Za-zА-Яа-яЁё\s-]+$`)
	phonePattern  = regexp.MustCompile(`^\+7 \(\d{3}\) \d{3}-\d{2}-\d{2}$`)
)

// validateOrder возвращает ошибки по полям: ключ — name поля формы.
func validateOrder(req OrderRequest, bySlug map[string]Product) map[string]string {
	errs := map[string]string{}
	name := strings.TrimSpace(req.Name)
	switch {
	case name == "":
		errs["name"] = "Заполните поле «Имя»"
	case utf8.RuneCountInString(name) < 2:
		errs["name"] = "Минимум 2 символа"
	case !namePattern.MatchString(name):
		errs["name"] = "Имя может содержать только буквы, пробел и дефис"
	}
	if addr, err := mail.ParseAddress(req.Email); err != nil || addr.Address != req.Email || !strings.Contains(req.Email, ".") {
		errs["email"] = "Введите e-mail в формате name@mail.ru"
	}
	if !phonePattern.MatchString(req.Phone) {
		errs["phone"] = "Введите телефон полностью: +7 (900) 000-00-00"
	}
	if !payments[req.Payment] {
		errs["payment"] = "Выберите способ оплаты"
	}
	if req.Payment == "cash" && req.Delivery == "locker" {
		errs["payment"] = "В постамате нельзя оплатить при получении"
	}
	if len(req.Items) == 0 {
		errs["items"] = "Корзина пуста"
	}
	for _, item := range req.Items {
		p, ok := bySlug[item.ID]
		switch {
		case !ok:
			errs["items"] = "В корзине есть неизвестный товар: " + item.ID
		case !p.IsAvailable:
			errs["items"] = "Товара «" + p.Title + "» нет в наличии"
		case item.Qty < 1 || item.Qty > 10:
			errs["items"] = "Количество каждого товара — от 1 до 10"
		}
	}
	return errs
}

// calcOrder считает сумму по ценам каталога (цены из браузера не используются).
func calcOrder(req OrderRequest, bySlug map[string]Product) OrderResponse {
	var res OrderResponse
	for _, item := range req.Items {
		p := bySlug[item.ID]
		line := OrderLine{ID: p.Slug, Title: p.Title, Price: p.Price, Qty: item.Qty, Sum: p.Price * item.Qty}
		res.Lines = append(res.Lines, line)
		res.Subtotal += line.Sum
	}
	switch strings.ToUpper(strings.TrimSpace(req.Promo)) {
	case "ESP10":
		res.PromoDiscount = (res.Subtotal*10 + 50) / 100
	case "PINOUT500":
		if res.Subtotal >= 3000 {
			res.PromoDiscount = 500
		}
	}
	if price, ok := deliveryPrice[req.Delivery]; ok && res.Subtotal < freeDeliveryFrom {
		res.Delivery = price
	}
	res.Total = res.Subtotal - res.PromoDiscount + res.Delivery
	res.ID = 10000 + rand.IntN(90000)
	return res
}

// ===== HTTP =====

func writeJSON(w http.ResponseWriter, status int, value any) {
	w.Header().Set("Content-Type", "application/json; charset=utf-8")
	w.WriteHeader(status)
	if err := json.NewEncoder(w).Encode(value); err != nil {
		log.Printf("ответ JSON: %v", err)
	}
}

// staticFiles отдаёт файлы сайта, но не служебные: .git, .gitignore, server.go.
func staticFiles() http.Handler {
	files := http.FileServer(http.Dir("."))
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		for _, part := range strings.Split(r.URL.Path, "/") {
			if strings.HasPrefix(part, ".") {
				http.NotFound(w, r)
				return
			}
		}
		if strings.HasSuffix(r.URL.Path, ".go") {
			http.NotFound(w, r)
			return
		}
		w.Header().Set("Cache-Control", "no-cache")
		files.ServeHTTP(w, r)
	})
}

func main() {
	products, err := loadProducts("js/data.js")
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

	// 1. каталог: /api/products?q=rasp&category=sbc&sort=price-asc
	mux.HandleFunc("GET /api/products", func(w http.ResponseWriter, r *http.Request) {
		q := r.URL.Query()
		writeJSON(w, http.StatusOK, filterProducts(products, q.Get("q"), q.Get("category"), q.Get("sort")))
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
