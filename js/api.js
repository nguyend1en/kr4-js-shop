// ===== api.js — связь с Go-сервером (server.go) =====
// Если сайт открыт через локальный сервер Go (http://127.0.0.1:8080),
// каталог загружается с /api/products, а заказ проверяется на /api/order.
// На GitHub Pages и при открытии файла index.html сервера нет —
// тогда API_URL пустой и сайт работает с массивом products из data.js.

const API_URL = window.location.protocol.startsWith('http') && ['127.0.0.1', 'localhost'].includes(window.location.hostname)
  ? '/api'
  : '';

// источник данных каталога: 'static' — data.js, 'server' — Go
let productsSource = 'static';

// GET /api/products → массив товаров со скидкой, рассчитанной на сервере
async function fetchProducts() {
  const response = await fetch(`${API_URL}/products`);
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  return response.json();
}

// POST /api/order → { ok, status, data }; при ошибке проверки data.fields — ошибки по полям
async function sendOrder(payload) {
  const response = await fetch(`${API_URL}/order`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const data = await response.json().catch(() => ({}));
  return { ok: response.ok, status: response.status, data };
}

// загрузка каталога с сервера: массив products обновляется на месте,
// затем catalog.js получает событие products:loaded и перерисовывает карточки
if (API_URL) {
  fetchProducts()
    .then((list) => {
      products.splice(0, products.length, ...list);
      productsSource = 'server';
      document.dispatchEvent(new CustomEvent('products:loaded'));
    })
    .catch(() => {
      notify('Сервер Go не ответил — показываем каталог из data.js.', { type: 'warning', title: 'Каталог', key: 'api' });
    });
}
