// ===== api.js — отправка заказа на Go-сервер =====
// Если сайт открыт через сервер Go (go run ./server → http://127.0.0.1:8080),
// заказ проверяется и считается на сервере (POST /api/order).
// На GitHub Pages сервера нет — API_URL пустой, заказ проверяет только JavaScript.
// Каталог загружает с сервера React-компонент (src/catalog.jsx).

const API_URL = window.location.protocol.startsWith('http') && ['127.0.0.1', 'localhost'].includes(window.location.hostname)
  ? '/api'
  : '';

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
