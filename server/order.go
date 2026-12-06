package main

import (
	"math/rand/v2"
	"net/mail"
	"regexp"
	"strings"
	"unicode/utf8"
)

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
