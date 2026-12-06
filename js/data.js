// ===== Данные магазина PINOUT =====
// Практическая работа №15: описание одного товара через объект JavaScript.

const product = {
  id: 1,
  title: 'ESP32-DevKitC V4',  // название (string)
  category: 'mcu',            // категория: микроконтроллеры (string)
  price: 890,                 // цена в рублях (number)
  discountPercent: 10,        // скидка в процентах (number)
  rating: 4.8,                // рейтинг от 1 до 5 (number)
  isAvailable: true,          // есть ли товар на складе (boolean)
};

// Каталог товаров (КР №4) хранится в data/products.json:
// его читают React-каталог (src/catalog.jsx, сборка js/catalog.bundle.js) и Go-сервер.
