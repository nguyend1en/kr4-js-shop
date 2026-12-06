// Минимальная логика: мобильное меню, модальное окно и обработка форм.

// Мобильное меню: кнопка «Меню» открывает и закрывает список ссылок.
// aria-expanded сообщает экранному диктору, открыто меню или нет.
const nav = document.querySelector('.site-nav');
const navToggle = document.querySelector('.site-nav__toggle');

function setMenu(open) {
  nav.classList.toggle('site-nav--open', open);
  navToggle.setAttribute('aria-expanded', String(open));
}

if (nav && navToggle) {
  navToggle.addEventListener('click', () => {
    setMenu(navToggle.getAttribute('aria-expanded') !== 'true');
  });

  // Esc закрывает меню и возвращает фокус на кнопку
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && nav.classList.contains('site-nav--open')) {
      setMenu(false);
      navToggle.focus();
    }
  });

  // после перехода по ссылке меню закрывается
  nav.querySelectorAll('.site-nav__link').forEach((link) => {
    link.addEventListener('click', () => setMenu(false));
  });
}

const dialog = document.getElementById('order-dialog');

// ===== Уведомления =====
// notify(текст, { type, title, action, duration }) показывает всплывающее
// уведомление одного из четырёх типов: success, info, warning, error.
// Уведомления складываются стопкой (до 4), закрываются сами, по кнопке ×
// или по Esc; при наведении и фокусе таймер останавливается.
const TOAST_TITLES = { success: 'Готово', info: 'К сведению', warning: 'Внимание', error: 'Ошибка' };
const TOAST_ICONS = { success: '✓', info: 'i', warning: '!', error: '×' };

const toastRegion = document.createElement('div');
toastRegion.className = 'toasts';
toastRegion.setAttribute('aria-live', 'polite');
toastRegion.setAttribute('aria-label', 'Уведомления');
document.body.append(toastRegion);

function makeElement(tag, className, text) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text !== undefined) element.textContent = text;
  return element;
}

function notify(text, options = {}) {
  const type = options.type || 'success';
  const toast = makeElement('div', `toast toast--${type}`);
  // ошибки диктор зачитывает сразу, остальные — когда освободится
  if (type === 'error') toast.setAttribute('role', 'alert');

  const icon = makeElement('span', 'toast__icon', TOAST_ICONS[type]);
  icon.setAttribute('aria-hidden', 'true');
  const body = makeElement('div', 'toast__body');
  body.append(makeElement('p', 'toast__title', options.title || TOAST_TITLES[type]), makeElement('p', 'toast__text', text));

  const closeButton = makeElement('button', 'toast__close', '×');
  closeButton.type = 'button';
  closeButton.setAttribute('aria-label', 'Закрыть уведомление');
  const bar = makeElement('span', 'toast__bar');
  bar.setAttribute('aria-hidden', 'true');

  const duration = options.duration || (type === 'error' ? 7000 : options.action ? 6000 : 4500);
  let remaining = duration;
  let startedAt = 0;
  let timer = 0;

  function close() {
    clearTimeout(timer);
    toast.classList.add('is-leaving');
    setTimeout(() => toast.remove(), 250);
  }

  function start() {
    startedAt = Date.now();
    timer = setTimeout(close, remaining);
    toast.classList.remove('is-paused');
  }

  function pause() {
    clearTimeout(timer);
    remaining -= Date.now() - startedAt;
    toast.classList.add('is-paused');
  }

  // кнопка действия, например «Отменить» или «Открыть корзину»
  if (options.action) {
    const actionButton = makeElement('button', 'toast__action', options.action.label);
    actionButton.type = 'button';
    actionButton.addEventListener('click', () => {
      options.action.onClick();
      close();
    });
    body.append(actionButton);
  }

  toast.append(icon, body, closeButton, bar);
  bar.style.animationDuration = `${duration}ms`;
  toastRegion.append(toast);
  while (toastRegion.children.length > 4) toastRegion.firstElementChild.remove();

  closeButton.addEventListener('click', close);
  toast.addEventListener('mouseenter', pause);
  toast.addEventListener('mouseleave', start);
  toast.addEventListener('focusin', pause);
  toast.addEventListener('focusout', start);
  toast.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') close();
  });
  start();
  return toast;
}

// короткая запись для сообщений об успехе
function showMessage(text, type = 'success') {
  notify(text || 'Готово!', { type });
}

// потеря и восстановление соединения
window.addEventListener('offline', () => {
  notify('Нет подключения к интернету. Корзина и избранное сохранятся в браузере.', { type: 'warning', title: 'Офлайн' });
});
window.addEventListener('online', () => {
  notify('Соединение восстановлено.', { type: 'success', title: 'Снова онлайн' });
});

if (dialog) {
  const selectedProduct = document.getElementById('selected-product');
  const closeButton = document.getElementById('close-order-dialog');

  // Кнопки «Заказать» (в карточках и на странице товара):
  // записываем товар в скрытое поле и открываем окно.
  document.querySelectorAll('.product-card__button, .product-detail__button').forEach((button) => {
    button.addEventListener('click', () => {
      selectedProduct.value = button.dataset.product;
      dialog.showModal();
    });
  });

  closeButton.addEventListener('click', () => dialog.close());

  // Закрытие по клику на затемнённый фон
  dialog.addEventListener('click', (event) => {
    if (event.target === dialog) dialog.close();
  });
}

// Обработка форм: проверка, подсветка ошибок, сообщение об успехе.
document.querySelectorAll('.order-form').forEach((form) => {
  form.addEventListener('submit', (event) => {
    // Backend пока не подключён, поэтому отменяем стандартную отправку.
    event.preventDefault();

    const elements = Array.from(form.elements);
    elements.forEach((element) => {
      if (element.willValidate) element.removeAttribute('aria-invalid');
    });

    if (!form.checkValidity()) {
      elements.forEach((element) => {
        if (element.willValidate && !element.checkValidity()) {
          element.setAttribute('aria-invalid', 'true');
        }
      });
      form.reportValidity();
      return;
    }

    if (form.dataset.account && !handleAccount(form)) return;

    // оформление заказа: нужна непустая корзина
    if ('clearCart' in form.dataset) {
      const cart = loadCart();
      if (cart.length === 0) {
        notify('В корзине нет товаров — добавьте их в каталоге.', { type: 'warning', title: 'Заказ не оформлен' });
        return;
      }
      const payment = form.elements.payment.value;
      const { order, saved } = recordOrder(cart, payment);
      form.reset();
      saveCart([]);
      saveCheckout({ delivery: loadCheckout().delivery, promo: '' });
      renderOrderSummary();
      notify(`Заказ № ${order.id} на ${formatRub(order.total)} принят. Оплата: ${order.payment}.`, { type: 'success', title: 'Заказ оформлен', duration: 7000 });
      if (payment === 'card') {
        notify('Ссылка на оплату картой придёт на ваш e-mail в течение 5 минут.', { type: 'info', title: 'Оплата' });
      } else if (payment === 'invoice') {
        notify('Счёт для организации отправим на e-mail после проверки ИНН.', { type: 'info', title: 'Оплата' });
      }
      if (!saved) {
        notify('Войдите в личный кабинет, чтобы заказы сохранялись в истории.', {
          type: 'info',
          title: 'Совет',
          action: { label: 'Войти', onClick: () => { window.location.href = 'account.html'; } },
        });
      }
      return;
    }

    form.reset();
    if (dialog && dialog.open) dialog.close();
    showMessage(form.dataset.success);
  });
});

// Браузер не отправляет форму с ошибками и не вызывает submit — вместо этого
// у каждого неверного поля срабатывает событие invalid. Ловим его на форме
// (фаза перехвата), отмечаем поле и показываем одно уведомление об ошибке.
document.querySelectorAll('.order-form').forEach((form) => {
  let warned = false;
  form.addEventListener('invalid', (event) => {
    event.target.setAttribute('aria-invalid', 'true');
    if (warned) return;
    warned = true;
    notify('Проверьте поля, выделенные красной рамкой.', { type: 'error', title: 'Форма не отправлена' });
    setTimeout(() => {
      warned = false;
    }, 500);
  }, true);
  // при исправлении поля красная рамка исчезает
  form.addEventListener('input', (event) => {
    if (event.target.checkValidity && event.target.checkValidity()) event.target.removeAttribute('aria-invalid');
  });
});

// Чат поддержки. Сообщение уходит менеджеру магазина — отвечает
// сотрудник, а не бот. Пока нет backend, сообщения сохраняются
// в браузере (localStorage), чтобы не пропадали при переходе по страницам.
const chatToggle = document.querySelector('.chat__toggle');
const chatPanel = document.getElementById('chat-panel');

if (chatToggle && chatPanel) {
  const chatClose = chatPanel.querySelector('.chat__close');
  const chatForm = document.getElementById('chat-form');
  const chatInput = document.getElementById('chat-input');
  const chatList = chatPanel.querySelector('.chat__messages');
  const STORAGE_KEY = 'pinout-chat';
  let noteShown = false;
  let history = [];

  function setChat(open) {
    chatPanel.hidden = !open;
    chatToggle.setAttribute('aria-expanded', String(open));
    if (open) {
      chatList.scrollTop = chatList.scrollHeight;
      chatInput.focus();
    }
  }

  // createElement + textContent: текст пользователя не выполняется как HTML
  function addMessage(text, time) {
    const item = document.createElement('li');
    item.className = 'chat__message chat__message--user';
    const body = document.createElement('p');
    body.className = 'chat__text';
    body.textContent = text;
    const stamp = document.createElement('time');
    stamp.className = 'chat__time';
    stamp.textContent = time;
    item.append(body, stamp);
    chatList.append(item);
    chatList.scrollTop = chatList.scrollHeight;
  }

  function addNote(text) {
    const note = document.createElement('li');
    note.className = 'chat__note';
    note.textContent = text;
    chatList.append(note);
  }

  try {
    history = JSON.parse(localStorage.getItem(STORAGE_KEY)) || [];
  } catch (error) {
    history = [];
  }
  history.forEach((message) => addMessage(message.text, message.time));

  chatToggle.addEventListener('click', () => setChat(chatPanel.hidden));

  chatClose.addEventListener('click', () => {
    setChat(false);
    chatToggle.focus();
  });

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && !chatPanel.hidden) {
      setChat(false);
      chatToggle.focus();
    }
  });

  // Enter — отправить, Shift+Enter — новая строка
  chatInput.addEventListener('keydown', (event) => {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      chatForm.requestSubmit();
    }
  });

  chatForm.addEventListener('submit', (event) => {
    event.preventDefault();
    const text = chatInput.value.trim();
    if (!text) return;

    const time = new Date().toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' });
    addMessage(text, time);
    history.push({ text, time });
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(history.slice(-20)));
    } catch (error) {
      // хранилище недоступно — сообщение просто не сохранится
    }
    chatInput.value = '';

    if (!noteShown) {
      addNote('Сообщение передано менеджеру. Ответ придёт в этот чат в рабочее время.');
      noteShown = true;
    }
  });
}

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
    action: { label: 'Открыть корзину', onClick: () => { window.location.href = 'cart.html'; } },
  });
}

// добавить товар в корзину (данные берутся из data-атрибутов)
function addToCart(cart, data) {
  const found = cart.find((item) => item.id === data.id);
  if (found && found.qty >= 10) {
    notify(`«${data.name}»: в одном заказе не больше 10 штук.`, { type: 'warning', title: 'Лимит количества' });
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
      notify(`«${item.name}»: в одном заказе не больше 10 штук.`, { type: 'warning', title: 'Лимит количества' });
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
      notify('Введите промокод.', { type: 'warning', title: 'Промокод' });
      promoInput.focus();
      return;
    }
    if (!promo) {
      promoInput.setAttribute('aria-invalid', 'true');
      notify(`Промокод «${code}» не найден.`, { type: 'error', title: 'Промокод' });
      return;
    }
    promoInput.removeAttribute('aria-invalid');
    const state = loadCheckout();
    state.promo = code;
    saveCheckout(state);
    renderSummary();
    if (totals.subtotal < promo.minTotal) {
      notify(`Промокод ${code} сохранён и сработает при заказе от ${formatRub(promo.minTotal)}.`, { type: 'warning', title: 'Промокод' });
    } else {
      notify(`Промокод ${promo.label} применён.`, { type: 'success', title: 'Промокод' });
    }
  });

  promoRemove.addEventListener('click', () => {
    const state = loadCheckout();
    state.promo = '';
    saveCheckout(state);
    promoInput.value = '';
    renderSummary();
    promoInput.focus();
    notify('Промокод убран.', { type: 'info', title: 'Промокод' });
  });

  checkout.addEventListener('click', (event) => {
    if (checkout.getAttribute('aria-disabled') === 'true') {
      event.preventDefault();
      notify('Корзина пуста — сначала добавьте товары.', { type: 'warning', title: 'Оформление' });
    }
  });

  renderCart();
}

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

// способы оплаты: короткое название — для истории заказов
const PAYMENTS = {
  card: 'Карта онлайн',
  sbp: 'СБП',
  cash: 'При получении',
  invoice: 'Счёт для организации',
};

// заказ из корзины; вошедшему пользователю он попадает в историю
function recordOrder(cart, payment) {
  const totals = calcTotals(cart);
  const order = {
    id: 10000 + (Date.now() % 90000),
    date: new Date().toLocaleDateString('ru-RU'),
    items: cart.map((item) => `${item.name} × ${item.qty}`).join(', '),
    total: totals.total,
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

// кнопка «Спросить техподдержку» открывает чат (без JS ведёт к форме на странице «Контакты»)
document.querySelectorAll('[data-open-chat]').forEach((link) => {
  link.addEventListener('click', (event) => {
    if (!chatToggle || !chatPanel) return;
    event.preventDefault();
    if (chatPanel.hidden) chatToggle.click();
  });
});

// ===== Анимации =====
// Если в системе включено «Уменьшить движение», анимации не запускаются.
const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// 1. Появление блоков при прокрутке: IntersectionObserver добавляет класс is-visible
const revealItems = document.querySelectorAll('[data-reveal]');
if ('IntersectionObserver' in window && !reduceMotion) {
  const revealObserver = new IntersectionObserver((entries, observer) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) {
        entry.target.classList.add('is-visible');
        observer.unobserve(entry.target);
      }
    });
  }, { threshold: 0.12, rootMargin: '0px 0px -40px 0px' });
  revealItems.forEach((item) => revealObserver.observe(item));
} else {
  revealItems.forEach((item) => item.classList.add('is-visible'));
}

// 2. Прогресс прокрутки (полоса сверху) и плотная шапка после начала прокрутки.
// Доля прокрутки 0..1 записывается в CSS-переменную --progress.
const siteHeader = document.querySelector('.site-header');
const scrollHandlers = [];

function onScroll() {
  const max = document.documentElement.scrollHeight - window.innerHeight;
  const ratio = max > 0 ? Math.min(window.scrollY / max, 1) : 0;
  document.documentElement.style.setProperty('--progress', ratio.toFixed(3));
  if (siteHeader) siteHeader.classList.toggle('site-header--scrolled', window.scrollY > 10);
  scrollHandlers.forEach((handler) => handler());
}

window.addEventListener('scroll', onScroll, { passive: true });

// 3. Счётчики в первом экране: число «набегает» от 0 до значения из data-count
function runCounter(element) {
  const target = Number(element.dataset.count);
  const suffix = element.dataset.suffix || '';
  const start = performance.now();
  const duration = 1400;
  function frame(now) {
    const t = Math.min((now - start) / duration, 1);
    const eased = 1 - Math.pow(1 - t, 3);
    element.textContent = Math.round(target * eased).toLocaleString('ru-RU') + suffix;
    if (t < 1) requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

if (!reduceMotion) {
  document.querySelectorAll('[data-count]').forEach(runCounter);
}

// 4. «Монитор порта»: строки печатаются по одной букве. Без JS текст виден сразу.
const terminalLines = document.querySelectorAll('.terminal__line');
if (terminalLines.length && !reduceMotion) {
  const texts = Array.from(terminalLines, (line) => line.innerHTML);
  terminalLines.forEach((line) => {
    line.textContent = '';
  });
  const cursor = document.createElement('span');
  cursor.className = 'terminal__cursor';

  let lineIndex = 0;
  function typeLine() {
    if (lineIndex >= texts.length) return;
    const line = terminalLines[lineIndex];
    const holder = document.createElement('div');
    holder.innerHTML = texts[lineIndex];
    const plain = holder.textContent;
    let charIndex = 0;
    const timer = setInterval(() => {
      charIndex += 1;
      line.textContent = plain.slice(0, charIndex);
      line.append(cursor);
      if (charIndex >= plain.length) {
        clearInterval(timer);
        line.innerHTML = texts[lineIndex]; // возвращаем подсветку «OK»
        line.append(cursor);
        lineIndex += 1;
        setTimeout(typeLine, 350);
      }
    }, 28);
  }
  setTimeout(typeLine, 700);
}

// 5. Отклик на «В корзину»: кнопка и счётчик в шапке коротко «пульсируют»
function pulse(element, className) {
  element.classList.remove(className);
  void element.offsetWidth; // перезапуск CSS-анимации
  element.classList.add(className);
}

document.addEventListener('click', (event) => {
  const button = event.target.closest('.product-card__cart, .product-detail__cart, .kit-card__cart');
  if (!button || button.disabled) return;
  pulse(button, 'is-added');
  document.querySelectorAll('.header-actions__count').forEach((count) => pulse(count, 'is-bumped'));
});

// ===== Кнопка «Наверх» — микросхема =====
// Появляется после прокрутки на 600px; заливка корпуса следует за --progress.
const toTop = document.querySelector('.to-top');
if (toTop) {
  scrollHandlers.push(() => {
    toTop.classList.toggle('is-visible', window.scrollY > 600);
  });

  // #top — это «липкая» шапка: она всегда у верхнего края экрана, поэтому
  // переход по якорю почти не прокручивает страницу. Прокручиваем к началу сами.
  toTop.addEventListener('click', (event) => {
    event.preventDefault();
    window.scrollTo({ top: 0, behavior: reduceMotion ? 'auto' : 'smooth' });
    document.querySelector('.site-header__logo').focus({ preventScroll: true });
  });
}

onScroll();

// ===== Избранное =====
// Сердечко на карточке сохраняет товар в localStorage. В каталоге есть фильтр
// «Только избранное», в личном кабинете — список избранных товаров.
const FAV_KEY = 'pinout-favorites';

function loadFavs() {
  try {
    return JSON.parse(localStorage.getItem(FAV_KEY)) || [];
  } catch (error) {
    return [];
  }
}

function saveFavs(favs) {
  try {
    localStorage.setItem(FAV_KEY, JSON.stringify(favs));
  } catch (error) {
    // хранилище недоступно — избранное работает до перезагрузки страницы
  }
  updateFavs();
}

const favFilter = document.querySelector('.catalog__fav-filter');
const catalogCount = document.querySelector('.catalog__count');
const catalogEmpty = document.querySelector('.catalog__empty');

// показывает в каталоге все товары или только избранные
function applyFavFilter() {
  if (!favFilter) return;
  const onlyFavs = favFilter.getAttribute('aria-pressed') === 'true';
  const ids = loadFavs().map((item) => item.id);
  let visible = 0;
  document.querySelectorAll('#catalog-grid .product-card').forEach((card) => {
    const show = !onlyFavs || ids.includes(card.dataset.id);
    card.hidden = !show;
    if (show) visible += 1;
  });
  if (catalogCount) catalogCount.textContent = `Найдено: ${visible} ${plural(visible, ['товар', 'товара', 'товаров'])}`;
  if (catalogEmpty) catalogEmpty.hidden = !(onlyFavs && visible === 0);
}

// список избранного в личном кабинете (элементы создаются через createElement)
function renderFavList() {
  const list = document.getElementById('favorites-list');
  const empty = document.getElementById('favorites-empty');
  if (!list) return;
  const favs = loadFavs();
  list.replaceChildren();
  favs.forEach((item) => {
    const li = document.createElement('li');
    li.className = 'favorite-item';

    const img = document.createElement('img');
    img.className = 'favorite-item__image';
    img.src = `images/products/${item.id}-480.jpg`;
    img.alt = item.name;
    img.width = 88;
    img.height = 59;
    img.loading = 'lazy';

    const info = document.createElement('div');
    const category = document.createElement('p');
    category.className = 'favorite-item__category';
    category.textContent = item.category;
    const title = document.createElement('h3');
    title.className = 'favorite-item__title';
    const link = document.createElement('a');
    link.className = 'favorite-item__link';
    link.href = 'product.html';
    link.textContent = item.name;
    title.append(link);
    const price = document.createElement('p');
    price.className = 'favorite-item__price';
    price.textContent = formatRub(item.price);
    info.append(category, title, price);

    const remove = document.createElement('button');
    remove.className = 'favorite-item__remove';
    remove.type = 'button';
    remove.textContent = 'Убрать из избранного';
    remove.addEventListener('click', () => {
      saveFavs(loadFavs().filter((fav) => fav.id !== item.id));
      notify(`«${item.name}» удалён из избранного.`, { type: 'info', title: 'Избранное' });
    });

    li.append(img, info, remove);
    list.append(li);
  });
  if (empty) empty.hidden = favs.length > 0;
}

function updateFavs() {
  const favs = loadFavs();
  const ids = favs.map((item) => item.id);
  document.querySelectorAll('.product-card__fav').forEach((button) => {
    const product = button.closest('[data-id]');
    button.setAttribute('aria-pressed', String(ids.includes(product.dataset.id)));
  });
  document.querySelectorAll('.fav-count').forEach((count) => {
    count.textContent = favs.length;
  });
  applyFavFilter();
  renderFavList();
}

// сердечко на карточке — тоже через делегирование событий
document.addEventListener('click', (event) => {
  const button = event.target.closest('.product-card__fav');
  if (!button) return;
  const favs = loadFavs();
  const { id, name, category, price } = button.closest('[data-id]').dataset;
  if (favs.some((item) => item.id === id)) {
    saveFavs(favs.filter((item) => item.id !== id));
    notify(`«${name}» удалён из избранного.`, { type: 'info', title: 'Избранное' });
  } else {
    favs.push({ id, name, category, price: Number(price) });
    saveFavs(favs);
    notify(`«${name}» добавлен в избранное.`, { type: 'info', title: 'Избранное' });
  }
});

if (favFilter) {
  favFilter.addEventListener('click', () => {
    const pressed = favFilter.getAttribute('aria-pressed') === 'true';
    favFilter.setAttribute('aria-pressed', String(!pressed));
    applyFavFilter();
  });
  // ссылка catalog.html#favorites сразу включает фильтр
  if (window.location.hash === '#favorites') favFilter.setAttribute('aria-pressed', 'true');
}

updateFavs();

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

// ===== Практическая работа №15: основы JavaScript =====
// Объект product описан в js/data.js — этот файл подключается раньше main.js,
// поэтому здесь переменная product уже доступна.

// 1. Форматирование цены: число -> строка с символом рубля
function formatPrice(price) {
  return `${price.toLocaleString('ru-RU')} ₽`;
}

// 2. Размер скидки в рублях
function calculateDiscount(price, discountPercent) {
  return price * discountPercent / 100;
}

// 3. Итоговая цена: использует calculateDiscount, формула скидки описана в одном месте
function calculateFinalPrice(price, discountPercent) {
  const discountValue = calculateDiscount(price, discountPercent);
  return price - discountValue;
}

// 4. Статус товара по полю isAvailable (boolean)
function getProductStatus(item) {
  if (item.isAvailable) {
    return 'В наличии';
  }
  return 'Нет в наличии';
}

// 5. Краткое описание товара из результатов остальных функций
function createProductSummary(item) {
  const finalPrice = calculateFinalPrice(item.price, item.discountPercent);
  const status = getProductStatus(item);
  return `${item.title}: ${formatPrice(finalPrice)}. Статус: ${status}.`;
}

const productDiscount = calculateDiscount(product.price, product.discountPercent);
const productFinalPrice = calculateFinalPrice(product.price, product.discountPercent);
const productSummary = createProductSummary(product);

// вывод в консоль (DevTools → Console)
console.log('Объект товара:', product);
console.log('Цена:', formatPrice(product.price));
console.log('Скидка:', formatPrice(productDiscount));
console.log('Итоговая цена:', formatPrice(productFinalPrice));
console.log('Статус:', getProductStatus(product));
console.log(productSummary);

// безопасный вывод на страницу через textContent (блок есть на catalog.html)
const messageElement = document.querySelector('.js-message');
const productOutputElement = document.querySelector('.product-output');

if (messageElement && productOutputElement) {
  messageElement.textContent = 'JavaScript подключён корректно.';
  messageElement.classList.add('is-ok');

  productOutputElement.textContent = [
    `Товар: ${product.title} (id ${product.id}, категория ${product.category})`,
    `Цена: ${formatPrice(product.price)}`,
    `Скидка ${product.discountPercent}%: ${formatPrice(productDiscount)}`,
    `Итоговая цена: ${formatPrice(productFinalPrice)}`,
    `Рейтинг: ${product.rating}`,
    `Статус: ${getProductStatus(product)}`,
    '',
    productSummary,
  ].join('\n');

  // Небезопасный подход — только для понимания, в проекте не используется:
  // const unsafeExample = '<img src=x onerror=alert(1)>';
  // productOutputElement.innerHTML = unsafeExample;  // браузер выполнит код из строки
  // productOutputElement.textContent = unsafeExample; // строка покажется как обычный текст
}
