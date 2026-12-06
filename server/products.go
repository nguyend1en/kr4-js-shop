package main

import (
	"encoding/json"
	"os"
	"sort"
	"strconv"
	"strings"
	"unicode"
)

// Product — товар из data/products.json (тот же файл использует React-каталог).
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

// loadProducts читает товары из JSON и считает скидку для каждого.
func loadProducts(path string) ([]Product, error) {
	data, err := os.ReadFile(path)
	if err != nil {
		return nil, err
	}
	var products []Product
	if err := json.Unmarshal(data, &products); err != nil {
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

// ProductFilter — параметры запроса GET /api/products.
type ProductFilter struct {
	Query     string // ?q=rasp — поиск по названию
	Category  string // ?category=sbc
	PriceFrom int    // ?price-from=500
	PriceTo   int    // ?price-to=5000
	Sort      string // ?sort=price-asc | price-desc | title-asc | rating-desc
}

func parseFilter(q map[string][]string) ProductFilter {
	get := func(key string) string {
		if values := q[key]; len(values) > 0 {
			return strings.TrimSpace(values[0])
		}
		return ""
	}
	from, _ := strconv.Atoi(get("price-from"))
	to, _ := strconv.Atoi(get("price-to"))
	return ProductFilter{Query: get("q"), Category: get("category"), PriceFrom: from, PriceTo: to, Sort: get("sort")}
}

// filterProducts возвращает новый срез — исходный каталог не меняется.
// С границами цены сравнивается цена после скидки (поле price).
func filterProducts(all []Product, f ProductFilter) []Product {
	query := strings.ToLower(f.Query)
	list := make([]Product, 0, len(all))
	for _, p := range all {
		if query != "" && !strings.Contains(strings.ToLower(p.Title), query) {
			continue
		}
		if f.Category != "" && f.Category != "all" && p.Category != f.Category {
			continue
		}
		if f.PriceFrom > 0 && p.Price < f.PriceFrom {
			continue
		}
		if f.PriceTo > 0 && p.Price > f.PriceTo {
			continue
		}
		list = append(list, p)
	}
	switch f.Sort {
	case "price-asc":
		sort.SliceStable(list, func(i, j int) bool { return list[i].Price < list[j].Price })
	case "price-desc":
		sort.SliceStable(list, func(i, j int) bool { return list[i].Price > list[j].Price })
	case "title-asc":
		sort.SliceStable(list, func(i, j int) bool { return titleLess(list[i].Title, list[j].Title) })
	case "rating-desc":
		sort.SliceStable(list, func(i, j int) bool { return list[i].Rating > list[j].Rating })
	}
	return list
}

// titleLess — порядок «по названию А–Я» как в браузере: сначала русские названия, потом латиница.
func titleLess(a, b string) bool {
	ca, cb := startsCyrillic(a), startsCyrillic(b)
	if ca != cb {
		return ca
	}
	return strings.ToLower(a) < strings.ToLower(b)
}

func startsCyrillic(s string) bool {
	for _, r := range s {
		return unicode.Is(unicode.Cyrillic, r)
	}
	return false
}
