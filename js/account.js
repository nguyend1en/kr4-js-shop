// ===== account.js — личный кабинет и уведомления сеанса =====

// ===== Личный кабинет =====
// Backend ещё нет, поэтому аккаунты, вход и заказы хранятся
// в localStorage. Демо-аккаунт для проверки описан в README.
// Хранить пароль в браузере допустимо только в учебном демо!
const USERS_KEY = 'pinout-users';
const SESSION_KEY = 'pinout-session';
const DEMO_USER = {
  name: 'Dien',
  login: 'admin',
  email: 'admin@pinout.ru',
  password: 'admin123',
  phone: '+7 (900) 123-45-67',
  orders: [
    { id: 10517, date: '12.11.2026', items: 'ESP32-DevKitC V4 × 2, Датчик BME280 × 2', total: 2860, payment: 'СБП', status: 'В пути' },
    { id: 10482, date: '02.11.2026', items: 'Raspberry Pi 5, 4 ГБ × 1', total: 8490, payment: 'Карта онлайн', status: 'Доставлен' },
  ],
};

function readJSON(key, fallback) {
  try {
    const value = JSON.parse(localStorage.getItem(key));
    return value ?? fallback;
  } catch (error) {
    return fallback;
  }
}

function writeJSON(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch (error) {
    // хранилище недоступно
  }
}

// Вход по простой паре «логин + пароль». Логин сравнивается без учёта регистра.
function normalizeLogin(value) {
  return String(value || '').trim().toLowerCase();
}

// демо-аккаунт всегда есть в списке пользователей;
// у старых аккаунтов (вход по e-mail) логином становится e-mail
function getUsers() {
  const users = readJSON(USERS_KEY, []);
  users.forEach((user) => {
    if (!user.login) user.login = normalizeLogin(user.email);
  });
  if (!users.some((user) => user.login === DEMO_USER.login)) {
    users.unshift(JSON.parse(JSON.stringify(DEMO_USER)));
  }
  return users;
}

function findUser(users, login) {
  const key = normalizeLogin(login);
  return users.find((user) => user.login === key || normalizeLogin(user.email) === key) || null;
}

function currentUser() {
  const login = readJSON(SESSION_KEY, null);
  return login ? findUser(getUsers(), login) : null;
}

// вызывается из общего обработчика форм; true — вход выполнен
function handleAccount(form) {
  const users = getUsers();
  if (form.dataset.account === 'login') {
    const user = findUser(users, form.elements.login.value);
    const error = document.getElementById('login-error');
    if (!user || user.password !== form.elements.password.value) {
      error.hidden = false;
      form.elements.password.setAttribute('aria-invalid', 'true');
      form.elements.password.value = '';
      form.elements.password.focus();
      notify('Неверный логин или пароль.', { type: 'error', title: 'Вход не выполнен' });
      return false;
    }
    error.hidden = true;
    writeJSON(SESSION_KEY, user.login);
  } else {
    const login = normalizeLogin(form.elements.login.value);
    const error = document.getElementById('register-error');
    if (form.elements.password.value !== form.elements.password2.value) {
      form.elements.password2.setAttribute('aria-invalid', 'true');
      form.elements.password2.focus();
      notify('Пароли не совпадают. Введите пароль ещё раз.', { type: 'error', title: 'Регистрация' });
      return false;
    }
    if (findUser(users, login)) {
      error.hidden = false;
      form.elements.login.setAttribute('aria-invalid', 'true');
      form.elements.login.focus();
      notify(`Логин «${login}» уже занят.`, { type: 'warning', title: 'Регистрация' });
      return false;
    }
    error.hidden = true;
    users.push({
      name: form.elements.name.value.trim(),
      login,
      email: form.elements.email.value.trim().toLowerCase(),
      password: form.elements.password.value,
      phone: form.elements.phone.value,
      orders: [],
    });
    writeJSON(USERS_KEY, users);
    writeJSON(SESSION_KEY, login);
  }
  renderAccount(true);
  return true;
}

function renderAccount(moveFocus = false) {
  const user = currentUser();

  // в шапке вместо «Войти» — имя пользователя
  document.querySelectorAll('.header-actions__link[href="account.html"] .header-actions__text').forEach((label) => {
    label.textContent = user ? user.name : 'Войти';
  });

  const auth = document.getElementById('account-auth');
  const profile = document.getElementById('account-profile');
  if (!auth || !profile) return;

  auth.hidden = Boolean(user);
  profile.hidden = !user;
  if (!user) return;

  document.getElementById('profile-avatar').textContent = user.name.charAt(0).toUpperCase();
  document.getElementById('profile-name').textContent = user.name;
  // логин, e-mail и телефон через точку; пустые поля пропускаются
  document.getElementById('profile-meta').textContent = [`@${user.login}`, user.email, user.phone].filter(Boolean).join(' · ');

  const spent = user.orders.reduce((total, order) => total + order.total, 0);
  document.getElementById('stat-orders').textContent = user.orders.length;
  document.getElementById('stat-spent').textContent = formatRub(spent);
  document.getElementById('stat-bonus').textContent = Math.round(spent * 0.05).toLocaleString('ru-RU');

  const body = document.getElementById('orders-body');
  const statusClass = { 'Доставлен': 'done', 'В пути': 'way', 'Принят': 'new' };
  body.replaceChildren(...user.orders.map((order) => {
    const row = document.createElement('tr');
    row.className = 'data-table__row';
    const cells = [`№ ${order.id}`, order.date, order.items, formatRub(order.total), order.payment || '—'];
    cells.forEach((text, index) => {
      const cell = document.createElement(index === 0 ? 'th' : 'td');
      cell.className = index === 0 ? 'data-table__row-head' : 'data-table__cell';
      if (index === 0) cell.scope = 'row';
      cell.textContent = text;
      row.append(cell);
    });
    const statusCell = document.createElement('td');
    statusCell.className = 'data-table__cell';
    const badge = document.createElement('span');
    badge.className = `order-status order-status--${statusClass[order.status] || 'new'}`;
    badge.textContent = order.status;
    statusCell.append(badge);
    row.append(statusCell);
    return row;
  }));
  document.getElementById('orders-empty').hidden = user.orders.length > 0;

  if (moveFocus) document.getElementById('profile-title').focus();
}

const logout = document.getElementById('logout');
if (logout) {
  logout.addEventListener('click', () => {
    try {
      localStorage.removeItem(SESSION_KEY);
    } catch (error) {
      // ничего
    }
    renderAccount();
    document.getElementById('login-name').focus();
    notify('Вы вышли из личного кабинета. До встречи!', { type: 'info', title: 'Выход' });
  });
}

renderAccount();

// кнопка-глаз: показать или скрыть пароль
document.querySelectorAll('.password-field__toggle').forEach((button) => {
  button.addEventListener('click', () => {
    const input = document.getElementById(button.getAttribute('aria-controls'));
    const show = input.type === 'password';
    input.type = show ? 'text' : 'password';
    button.setAttribute('aria-pressed', String(show));
    button.setAttribute('aria-label', show ? 'Скрыть пароль' : 'Показать пароль');
  });
});

// ===== Уведомления при открытии сайта (один раз за сеанс) =====
function oncePerSession(key) {
  try {
    if (sessionStorage.getItem(key)) return false;
    sessionStorage.setItem(key, '1');
  } catch (error) {
    return false;
  }
  return true;
}

// приветствие вошедшего покупателя
const signedIn = currentUser();
if (signedIn && oncePerSession('pinout-welcome')) {
  notify(`С возвращением, ${signedIn.name}!`, { type: 'info', title: 'Личный кабинет' });
}

// напоминание о незавершённой корзине (кроме страниц корзины и оформления)
if (!document.getElementById('cart-list') && !document.getElementById('order-form')) {
  const savedCart = loadCart();
  if (savedCart.length > 0 && oncePerSession('pinout-cart-reminder')) {
    const count = cartQuantity(savedCart);
    notify(`В корзине ${count} ${plural(count, ['товар', 'товара', 'товаров'])}. Не забудьте оформить заказ.`, {
      type: 'info',
      title: 'Корзина ждёт',
      action: { label: 'Оформить', onClick: () => { window.location.href = 'cart.html'; } },
    });
  }
}
