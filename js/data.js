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

// ===== Каталог (КР №4) =====
// Категории: ключ совпадает со значением в фильтре каталога (value у radio).
const CATEGORIES = {
  mcu: 'Микроконтроллеры',
  sbc: 'Raspberry Pi',
  sensors: 'Датчики и дисплеи',
  kits: 'Наборы',
};

// Массив товаров. У всех товаров одинаковая структура:
// id — уникальный номер, slug — имя файлов картинок и ключ в корзине/избранном,
// title, category, price (число), oldPrice (0 — без скидки), isAvailable,
// rating, badge ('hit' | 'new' | ''), description, specs (характеристики),
// tags (wifi, ble — для фильтров «Связь»).
// Блок между метками products:start / products:end записан в формате JSON
// (ключи и строки в двойных кавычках): его же читает Go-сервер server.go.
// products:start
const products = [
  {
    "id": 1,
    "slug": "esp32",
    "title": "ESP32-DevKitC V4",
    "category": "mcu",
    "price": 890,
    "oldPrice": 0,
    "isAvailable": true,
    "rating": 4.8,
    "badge": "hit",
    "description": "Плата на модуле ESP32-WROOM-32E: Wi‑Fi и Bluetooth для умного дома и IoT.",
    "specs": ["Wi‑Fi", "BLE 4.2", "2×240 МГц", "4 МБ Flash"],
    "tags": ["wifi", "ble"]
  },
  {
    "id": 2,
    "slug": "rpi5",
    "title": "Raspberry Pi 5, 4 ГБ",
    "category": "sbc",
    "price": 8490,
    "oldPrice": 0,
    "isAvailable": true,
    "rating": 4.9,
    "badge": "new",
    "description": "Одноплатный компьютер: 4 ядра 2,4 ГГц, два монитора 4K, PCIe для NVMe.",
    "specs": ["4 ГБ ОЗУ", "4×2,4 ГГц", "2×4K", "PCIe 2.0"],
    "tags": ["wifi", "ble"]
  },
  {
    "id": 3,
    "slug": "uno-r4",
    "title": "Arduino UNO R4 WiFi",
    "category": "mcu",
    "price": 3290,
    "oldPrice": 3790,
    "isAvailable": true,
    "rating": 4.7,
    "badge": "",
    "description": "Классический форм-фактор UNO, 32-битный RA4M1, Wi‑Fi и матрица 12×8.",
    "specs": ["RA4M1 48 МГц", "Wi‑Fi", "5 В логика", "USB‑C"],
    "tags": ["wifi", "ble"]
  },
  {
    "id": 4,
    "slug": "pico-w",
    "title": "Raspberry Pi Pico W",
    "category": "mcu",
    "price": 790,
    "oldPrice": 0,
    "isAvailable": true,
    "rating": 4.6,
    "badge": "",
    "description": "Двухъядерный RP2040 и Wi‑Fi за копейки. Программируется на MicroPython.",
    "specs": ["RP2040", "Wi‑Fi", "264 КБ", "MicroPython"],
    "tags": ["wifi", "ble"]
  },
  {
    "id": 5,
    "slug": "bme280",
    "title": "Датчик BME280",
    "category": "sensors",
    "price": 390,
    "oldPrice": 0,
    "isAvailable": true,
    "rating": 4.5,
    "badge": "",
    "description": "Температура, влажность и давление в одном модуле. Подключение по I²C или SPI.",
    "specs": ["T / RH / P", "I²C · SPI", "3,3 В"],
    "tags": []
  },
  {
    "id": 6,
    "slug": "oled",
    "title": "OLED-дисплей 0,96\" SSD1306",
    "category": "sensors",
    "price": 290,
    "oldPrice": 350,
    "isAvailable": true,
    "rating": 4.4,
    "badge": "",
    "description": "Контрастный монохромный экран 128×64 для показаний датчиков и меню.",
    "specs": ["128×64", "I²C", "SSD1306"],
    "tags": []
  },
  {
    "id": 7,
    "slug": "starter-kit",
    "title": "Стартовый набор с макетной платой",
    "category": "kits",
    "price": 1290,
    "oldPrice": 0,
    "isAvailable": true,
    "rating": 4.6,
    "badge": "new",
    "description": "Макетная плата на 830 точек, 65 перемычек, светодиоды, резисторы и кнопки.",
    "specs": ["830 точек", "65 проводов", "120 деталей"],
    "tags": []
  },
  {
    "id": 8,
    "slug": "cam3",
    "title": "Raspberry Pi Camera Module 3",
    "category": "sbc",
    "price": 3190,
    "oldPrice": 0,
    "isAvailable": false,
    "rating": 4.7,
    "badge": "",
    "description": "Камера 12 Мп с автофокусом и HDR для Raspberry Pi: видеонаблюдение и CV.",
    "specs": ["12 Мп", "автофокус", "HDR"],
    "tags": []
  }
];
// products:end
