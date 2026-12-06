// ===== cart.js — корзина, расчёт заказа и оформление =====
// Корзина хранится в localStorage (ключ pinout-cart), выбор доставки
// и промокод — в pinout-checkout. calcTotals() считает все суммы через reduce.

// ===== Корзина =====
// Товары хранятся в localStorage браузера (пока нет backend),
// поэтому корзина сохраняется при переходе между страницами.
const CART_KEY = 'pinout-cart';

function loadCart() {
  try {
    return JSON.parse(localStorage.getItem(CART_KEY)) || [];
  } catch (error) {
    return [];
  }
}

function saveCart(cart) {
  try {
    localStorage.setItem(CART_KEY, JSON.stringify(cart));
  } catch (error) {
    // хранилище недоступно — корзина не сохранится
  }
  updateCartCount(cart);
}

// ===== Расчёт заказа: доставка, промокод, итог =====
// выбор доставки и промокод хранятся отдельно от корзины
const CHECKOUT_KEY = 'pinout-checkout';
const FREE_DELIVERY_FROM = 5000;
const DELIVERY = {
  courier: { label: 'Курьер по Москве', price: 300, free: true },
  pickup: { label: 'Пункт выдачи на Мясницкой', price: 0, free: true },
  locker: { label: 'Постамат или почта', price: 150, free: true },
};
const PROMOS = {
  ESP10: { label: 'ESP10 (−10%)', percent: 10, minTotal: 0 },
  PINOUT500: { label: 'PINOUT500 (−500 ₽)', amount: 500, minTotal: 3000 },
};

function loadCheckout() {
  try {
    const state = JSON.parse(localStorage.getItem(CHECKOUT_KEY)) || {};
    return { delivery: DELIVERY[state.delivery] ? state.delivery : 'courier', promo: PROMOS[state.promo] ? state.promo : '' };
  } catch (error) {
    return { delivery: 'courier', promo: '' };
  }
}

function saveCheckout(state) {
  try {
    localStorage.setItem(CHECKOUT_KEY, JSON.stringify(state));
  } catch (error) {
    // хранилище недоступно
  }
}

// все суммы заказа в одном месте — их используют корзина, оформление и история заказов
function calcTotals(cart, state = loadCheckout()) {
  const qty = cart.reduce((sum, item) => sum + item.qty, 0);
  const full = cart.reduce((sum, item) => sum + (item.oldPrice || item.price) * item.qty, 0);
  const subtotal = cart.reduce((sum, item) => sum + item.price * item.qty, 0);
  const promo = PROMOS[state.promo];
  let promoDiscount = 0;
  if (promo && subtotal >= promo.minTotal) {
    promoDiscount = promo.percent ? Math.round(subtotal * promo.percent / 100) : promo.amount;
  }
  const delivery = DELIVERY[state.delivery];
  const deliveryFree = subtotal >= FREE_DELIVERY_FROM || subtotal === 0;
  const deliveryCost = deliveryFree ? 0 : delivery.price;
  return {
    qty,
    full,
    productDiscount: full - subtotal,
    subtotal,
    promo: promo && promoDiscount > 0 ? promo : null,
    promoDiscount,
    delivery,
    deliveryCost,
    freeLeft: Math.max(FREE_DELIVERY_FROM - subtotal, 0),
    total: Math.max(subtotal - promoDiscount, 0) + deliveryCost,
  };
}

function cartQuantity(cart) {
  return cart.reduce((sum, item) => sum + item.qty, 0);
}

function formatRub(value) {
  return `${value.toLocaleString('ru-RU')} ₽`;
}

// 1 товар, 2 товара, 5 товаров
function plural(n, forms) {
  const mod10 = n % 10;
  const mod100 = n % 100;
  if (mod10 === 1 && mod100 !== 11) return forms[0];
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 10 || mod100 >= 20)) return forms[1];
  return forms[2];
}

// счётчик на иконке корзины в шапке
function updateCartCount(cart = loadCart()) {
  document.querySelectorAll('.header-actions__count-value').forEach((counter) => {
    counter.textContent = cartQuantity(cart);
  });
}

updateCartCount();

// уведомление о добавлении: сколько осталось до бесплатной доставки
function notifyAdded(text, cart) {
  const sum = cart.reduce((total, item) => total + item.price * item.qty, 0);
  const left = FREE_DELIVERY_FROM - sum;
  const extra = left > 0 ? ` До бесплатной доставки: ${formatRub(left)}.` : ' Доставка курьером — бесплатно!';
  notify(text + extra, {
    type: 'success',
    title: 'Добавлено в корзину',
    key: 'cart-added',
    action: { label: 'Открыть корзину', onClick: () => { window.location.href = 'cart.html'; } },
  });
}

// добавить товар в корзину (данные берутся из data-атрибутов)
function addToCart(cart, data) {
  const found = cart.find((item) => item.id === data.id);
  if (found && found.qty >= 10) {
    notify(`«${data.name}»: в одном заказе не больше 10 штук.`, { type: 'warning', title: 'Лимит количества', key: 'limit' });
    return;
  }
  if (found) {
    found.qty = Math.min(found.qty + 1, 10);
  } else {
    cart.push({
      id: data.id,
      name: data.name,
      category: data.category,
      price: Number(data.price),
      oldPrice: Number(data.oldPrice) || 0,
      qty: 1,
    });
  }
}

// кнопки «В корзину» в карточках и на странице товара.
// Карточки создаются JavaScript-ом, поэтому используется делегирование событий:
// один обработчик на document ловит клики по всем кнопкам, даже появившимся позже.
document.addEventListener('click', (event) => {
  const button = event.target.closest('.product-card__cart, .product-detail__cart');
  if (!button || button.disabled) return;
  // данные товара записаны один раз — на карточке <article data-id data-name ...>
  const item = button.closest('[data-id]').dataset;
  const cart = loadCart();
  addToCart(cart, item);
  saveCart(cart);
  notifyAdded(`«${item.name}» в корзине. Товаров: ${cartQuantity(cart)}.`, cart);
});

// готовые наборы: одна кнопка добавляет все детали набора
document.querySelectorAll('.kit-card__cart').forEach((button) => {
  button.addEventListener('click', () => {
    const cart = loadCart();
    button.closest('.kit-card').querySelectorAll('.kit-card__part').forEach((part) => {
      addToCart(cart, part.dataset);
    });
    saveCart(cart);
    notifyAdded(`Набор «${button.dataset.kit}» в корзине. Товаров: ${cartQuantity(cart)}.`, cart);
  });
});

// страница корзины: список строится из localStorage
const cartList = document.getElementById('cart-list');

if (cartList) {
  const cartTitle = document.getElementById('cart-title');
  const cartStatus = document.getElementById('cart-status');
  const cartEmpty = document.getElementById('cart-empty');
  const checkout = document.getElementById('cart-checkout');

  function createPicture(item) {
    const picture = document.createElement('picture');
    const source = document.createElement('source');
    source.type = 'image/webp';
    source.srcset = `images/products/${item.id}-480.webp 480w`;
    const img = document.createElement('img');
    img.className = 'cart-item__image';
    img.src = `images/products/${item.id}-480.jpg`;
    img.alt = item.name;
    img.width = 480;
    img.height = 320;
    img.loading = 'lazy';
    picture.append(source, img);
    return picture;
  }

  function createElement(tag, className, text) {
    const element = document.createElement(tag);
    element.className = className;
    if (text !== undefined) element.textContent = text;
    return element;
  }

  function createCartItem(item) {
    const li = createElement('li', 'cart-item');
    li.dataset.id = item.id;

    const info = createElement('div', 'cart-item__info');
    const title = createElement('h3', 'cart-item__title');
    const link = createElement('a', 'cart-item__link', item.name);
    link.href = 'product.html';
    title.append(link);
    const price = createElement('p', 'cart-item__price', formatRub(item.price));
    if (item.oldPrice) {
      const old = createElement('s', 'cart-item__old-price', formatRub(item.oldPrice));
      price.append(' ', old);
    }
    info.append(createElement('p', 'cart-item__category', item.category), title, price);

    const controls = createElement('div', 'cart-item__controls');
    const label = createElement('label', 'visually-hidden', `Количество «${item.name}»`);
    label.htmlFor = `qty-${item.id}`;

    // степпер: «−», поле количества, «+»
    const stepper = createElement('div', 'stepper');
    const minus = createElement('button', 'stepper__button', '−');
    minus.type = 'button';
    minus.dataset.step = '-1';
    minus.setAttribute('aria-label', `Уменьшить количество «${item.name}»`);
    minus.disabled = item.qty <= 1;
    const input = createElement('input', 'cart-item__qty stepper__input');
    input.type = 'number';
    input.id = `qty-${item.id}`;
    input.min = '1';
    input.max = '10';
    input.value = item.qty;
    input.inputMode = 'numeric';
    const plus = createElement('button', 'stepper__button', '+');
    plus.type = 'button';
    plus.dataset.step = '1';
    plus.setAttribute('aria-label', `Увеличить количество «${item.name}»`);
    plus.disabled = item.qty >= 10;
    stepper.append(minus, input, plus);

    const sum = createElement('p', 'cart-item__sum', formatRub(item.price * item.qty));
    const remove = createElement('button', 'cart-item__remove', 'Удалить');
    remove.type = 'button';
    remove.setAttribute('aria-label', `Удалить «${item.name}» из корзины`);
    controls.append(label, stepper, sum, remove);

    li.append(createPicture(item), info, controls);
    return li;
  }

  const clearButton = document.getElementById('cart-clear');
  const promoForm = document.getElementById('promo-form');
  const promoInput = document.getElementById('promo-code');
  const promoRemove = document.getElementById('promo-remove');

  function renderSummary() {
    const cart = loadCart();
    const state = loadCheckout();
    const totals = calcTotals(cart, state);

    document.getElementById('cart-count').textContent = `${totals.qty} ${plural(totals.qty, ['товар', 'товара', 'товаров'])}`;
    document.getElementById('summary-items-label').textContent = `Товары (${totals.qty})`;
    document.getElementById('summary-items').textContent = formatRub(totals.full);
    document.getElementById('summary-discount').textContent = totals.productDiscount > 0 ? `−${formatRub(totals.productDiscount)}` : formatRub(0);
    document.getElementById('summary-promo-row').hidden = !totals.promo;
    if (totals.promo) {
      document.getElementById('summary-promo-label').textContent = `Промокод ${totals.promo.label}`;
      document.getElementById('summary-promo').textContent = `−${formatRub(totals.promoDiscount)}`;
    }
    document.getElementById('summary-delivery').textContent = totals.deliveryCost ? formatRub(totals.deliveryCost) : 'Бесплатно';
    document.getElementById('summary-total').textContent = formatRub(totals.total);

    // полоса «до бесплатной доставки»
    const freeText = document.getElementById('free-delivery-text');
    const freeBar = document.getElementById('free-delivery-bar');
    if (totals.qty === 0) {
      freeText.textContent = `Бесплатная доставка от ${formatRub(FREE_DELIVERY_FROM)}`;
    } else if (totals.freeLeft > 0) {
      freeText.textContent = `До бесплатной доставки: ${formatRub(totals.freeLeft)}`;
    } else {
      freeText.textContent = 'Доставка бесплатная';
    }
    freeBar.style.transform = `scaleX(${Math.min(totals.subtotal / FREE_DELIVERY_FROM, 1)})`;

    document.querySelectorAll('.delivery__radio').forEach((radio) => {
      radio.checked = radio.value === state.delivery;
    });
    promoRemove.hidden = !state.promo;
    if (state.promo) promoInput.value = state.promo;

    // пустая корзина: показываем подсказку и блокируем оформление
    cartEmpty.hidden = cart.length > 0;
    clearButton.hidden = cart.length === 0;
    checkout.classList.toggle('button--disabled', cart.length === 0);
    if (cart.length === 0) {
      checkout.setAttribute('aria-disabled', 'true');
    } else {
      checkout.removeAttribute('aria-disabled');
    }
  }

  function renderCart() {
    cartList.replaceChildren(...loadCart().map(createCartItem));
    renderSummary();
  }

  // изменение количества (поле ввода и кнопки «−» / «+»)
  function setQuantity(li, value) {
    const cart = loadCart();
    const item = cart.find((entry) => entry.id === li.dataset.id);
    if (!item) return;
    if (value > 10) {
      notify(`«${item.name}»: в одном заказе не больше 10 штук.`, { type: 'warning', title: 'Лимит количества', key: 'limit' });
    }
    const qty = Math.min(Math.max(value || 1, 1), 10);
    item.qty = qty;
    saveCart(cart);
    li.querySelector('.cart-item__qty').value = qty;
    li.querySelector('.cart-item__sum').textContent = formatRub(item.price * qty);
    li.querySelector('[data-step="-1"]').disabled = qty <= 1;
    li.querySelector('[data-step="1"]').disabled = qty >= 10;
    renderSummary();
  }

  cartList.addEventListener('change', (event) => {
    if (!event.target.classList.contains('cart-item__qty')) return;
    setQuantity(event.target.closest('.cart-item'), parseInt(event.target.value, 10));
  });

  cartList.addEventListener('click', (event) => {
    const stepButton = event.target.closest('.stepper__button');
    if (!stepButton) return;
    const li = stepButton.closest('.cart-item');
    const input = li.querySelector('.cart-item__qty');
    setQuantity(li, parseInt(input.value, 10) + Number(stepButton.dataset.step));
  });

  // удаление товара — с возможностью отменить
  cartList.addEventListener('click', (event) => {
    const button = event.target.closest('.cart-item__remove');
    if (!button) return;
    const li = button.closest('.cart-item');
    const before = loadCart();
    const removed = before.find((entry) => entry.id === li.dataset.id);
    saveCart(before.filter((entry) => entry.id !== li.dataset.id));
    li.remove();
    renderSummary();
    // фокус возвращается к заголовку, диктор сообщает об удалении
    cartTitle.focus();
    cartStatus.textContent = `«${removed.name}» удалён из корзины`;
    notify(`«${removed.name}» удалён из корзины.`, {
      type: 'info',
      title: 'Корзина',
      action: { label: 'Отменить', onClick: () => { saveCart(before); renderCart(); } },
    });
  });

  // очистить всю корзину — тоже с отменой
  clearButton.addEventListener('click', () => {
    const before = loadCart();
    saveCart([]);
    renderCart();
    cartTitle.focus();
    notify('Корзина очищена.', {
      type: 'warning',
      title: 'Корзина',
      action: { label: 'Вернуть товары', onClick: () => { saveCart(before); renderCart(); } },
    });
  });

  // способ доставки
  document.getElementById('delivery').addEventListener('change', (event) => {
    if (!event.target.classList.contains('delivery__radio')) return;
    const state = loadCheckout();
    state.delivery = event.target.value;
    saveCheckout(state);
    renderSummary();
  });

  // промокод
  promoForm.addEventListener('submit', (event) => {
    event.preventDefault();
    const code = promoInput.value.trim().toUpperCase();
    const promo = PROMOS[code];
    const totals = calcTotals(loadCart());
    if (!code) {
      notify('Введите промокод.', { type: 'warning', title: 'Промокод', key: 'promo' });
      promoInput.focus();
      return;
    }
    if (!promo) {
      promoInput.setAttribute('aria-invalid', 'true');
      notify(`Промокод «${code}» не найден.`, { type: 'error', title: 'Промокод', key: 'promo' });
      return;
    }
    promoInput.removeAttribute('aria-invalid');
    const state = loadCheckout();
    state.promo = code;
    saveCheckout(state);
    renderSummary();
    if (totals.subtotal < promo.minTotal) {
      notify(`Промокод ${code} сохранён и сработает при заказе от ${formatRub(promo.minTotal)}.`, { type: 'warning', title: 'Промокод', key: 'promo' });
    } else {
      notify(`Промокод ${promo.label} применён.`, { type: 'success', title: 'Промокод', key: 'promo' });
    }
  });

  promoRemove.addEventListener('click', () => {
    const state = loadCheckout();
    state.promo = '';
    saveCheckout(state);
    promoInput.value = '';
    renderSummary();
    promoInput.focus();
    notify('Промокод убран.', { type: 'info', title: 'Промокод', key: 'promo' });
  });

  checkout.addEventListener('click', (event) => {
    if (checkout.getAttribute('aria-disabled') === 'true') {
      event.preventDefault();
      notify('Корзина пуста — сначала добавьте товары.', { type: 'warning', title: 'Оформление' });
    }
  });

  renderCart();
}

// способы оплаты: короткое название — для истории заказов
const PAYMENTS = {
  card: 'Карта онлайн',
  sbp: 'СБП',
  cash: 'При получении',
  invoice: 'Счёт для организации',
};

// заказ из корзины; вошедшему пользователю он попадает в историю
// serverOrder — ответ Go-сервера (если сайт запущен через server.go)
function recordOrder(cart, payment, serverOrder) {
  const totals = calcTotals(cart);
  const order = {
    id: serverOrder ? serverOrder.id : 10000 + (Date.now() % 90000),
    date: new Date().toLocaleDateString('ru-RU'),
    items: cart.map((item) => `${item.name} × ${item.qty}`).join(', '),
    total: serverOrder ? serverOrder.total : totals.total,
    delivery: totals.delivery.label,
    payment: PAYMENTS[payment] || PAYMENTS.card,
    status: 'Принят',
  };
  const login = readJSON(SESSION_KEY, null);
  const users = getUsers();
  const user = login ? findUser(users, login) : null;
  if (user) {
    user.orders.unshift(order);
    writeJSON(USERS_KEY, users);
  }
  return { order, saved: Boolean(user) };
}


// ===== Оформление заказа: состав, доставка, оплата =====
const orderForm = document.getElementById('order-form');

function renderOrderSummary() {
  const list = document.getElementById('order-summary-list');
  if (!list) return;
  const cart = loadCart();
  const totals = calcTotals(cart);
  list.replaceChildren(...cart.map((item) => {
    const li = makeElement('li', 'order-summary__item');
    li.append(makeElement('span', 'order-summary__name', `${item.name} × ${item.qty}`), makeElement('span', 'order-summary__sum', formatRub(item.price * item.qty)));
    return li;
  }));
  document.getElementById('order-summary-empty').hidden = cart.length > 0;
  document.getElementById('order-sum-items-label').textContent = `Товары (${totals.qty})`;
  document.getElementById('order-sum-items').textContent = formatRub(totals.subtotal);
  document.getElementById('order-sum-promo-row').hidden = !totals.promo;
  if (totals.promo) {
    document.getElementById('order-sum-promo-label').textContent = `Промокод ${totals.promo.label}`;
    document.getElementById('order-sum-promo').textContent = `−${formatRub(totals.promoDiscount)}`;
  }
  document.getElementById('order-sum-delivery').textContent = totals.deliveryCost ? formatRub(totals.deliveryCost) : 'Бесплатно';
  if (orderForm) {
    const checked = orderForm.querySelector('.pay__radio:checked');
    document.getElementById('order-sum-payment').textContent = PAYMENTS[checked ? checked.value : 'card'];
  }
  document.getElementById('order-sum-total').textContent = formatRub(totals.total);
}

if (orderForm) {
  const deliverySelect = document.getElementById('order-topic');
  const innField = document.getElementById('inn-field');
  const innInput = document.getElementById('order-inn');

  // способ получения берём из корзины и сохраняем при изменении
  deliverySelect.value = loadCheckout().delivery;
  deliverySelect.addEventListener('change', () => {
    if (!DELIVERY[deliverySelect.value]) return;
    const state = loadCheckout();
    state.delivery = deliverySelect.value;
    saveCheckout(state);
    checkPaymentRules();
    renderOrderSummary();
  });

  // оплата при получении невозможна в постамате
  function checkPaymentRules() {
    const cash = orderForm.querySelector('.pay__radio[value="cash"]');
    if (deliverySelect.value === 'locker' && cash.checked) {
      orderForm.querySelector('.pay__radio[value="card"]').checked = true;
      notify('В постамате нельзя оплатить при получении — выбрана оплата картой онлайн.', { type: 'warning', title: 'Способ оплаты' });
    }
  }

  orderForm.addEventListener('change', (event) => {
    if (!event.target.classList.contains('pay__radio')) return;
    // для оплаты по счёту нужен ИНН — поле появляется и становится обязательным
    const invoice = event.target.value === 'invoice';
    innField.hidden = !invoice;
    innInput.disabled = !invoice;
    innInput.required = invoice;
    if (invoice) innInput.focus();
    checkPaymentRules();
    renderOrderSummary();
  });

  orderForm.addEventListener('reset', () => {
    innField.hidden = true;
    innInput.disabled = true;
    innInput.required = false;
    setTimeout(() => {
      deliverySelect.value = loadCheckout().delivery;
      renderOrderSummary();
    });
  });

  renderOrderSummary();
}
