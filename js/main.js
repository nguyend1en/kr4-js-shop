// ===== main.js — общие функции всех страниц =====
// Меню, уведомления, чат, анимации, кнопка «Наверх» и ПЗ №15.
// Остальная логика разнесена по файлам: cart.js, favorites.js, catalog.js,
// account.js, modal.js, validation.js (порядок подключения описан в README).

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

// ===== Уведомления =====
// notify(текст, { type, title, action, duration }) показывает всплывающее
// уведомление одного из четырёх типов: success, info, warning, error.
// Уведомления складываются стопкой (до 3, на телефоне до 2), закрываются сами,
// по кнопке × или по Esc; при наведении и фокусе таймер останавливается.
// Опция key объединяет однотипные уведомления: вместо новой карточки
// обновляется уже открытая (например, «Добавлено в корзину» ×3).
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

const openToasts = new Map(); // key -> { toast, update }
const toastLimit = () => (window.matchMedia('(min-width: 600px)').matches ? 3 : 2);

function notify(text, options = {}) {
  // уже есть уведомление с тем же ключом — обновляем его, а не добавляем новое
  if (options.key && openToasts.has(options.key)) {
    return openToasts.get(options.key).update(text, options);
  }
  const type = options.type || 'success';
  const toast = makeElement('div', `toast toast--${type}`);
  // ошибки диктор зачитывает сразу, остальные — когда освободится
  if (type === 'error') toast.setAttribute('role', 'alert');

  const icon = makeElement('span', 'toast__icon', TOAST_ICONS[type]);
  icon.setAttribute('aria-hidden', 'true');
  const body = makeElement('div', 'toast__body');
  const titleElement = makeElement('p', 'toast__title', options.title || TOAST_TITLES[type]);
  const textElement = makeElement('p', 'toast__text', text);
  const countElement = makeElement('span', 'toast__count');
  countElement.hidden = true;
  titleElement.append(countElement);
  body.append(titleElement, textElement);
  let count = 1;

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
    if (options.key && openToasts.get(options.key)?.toast === toast) openToasts.delete(options.key);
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

  // повтор того же уведомления: новый текст, счётчик ×N, таймер заново
  function update(newText) {
    count += 1;
    textElement.textContent = newText;
    countElement.textContent = `×${count}`;
    countElement.hidden = false;
    clearTimeout(timer);
    remaining = duration;
    bar.style.animation = 'none';
    void bar.offsetWidth; // перезапуск полосы времени
    bar.style.animation = '';
    toast.classList.remove('is-bumped');
    void toast.offsetWidth;
    toast.classList.add('is-bumped');
    if (!toast.matches(':hover, :focus-within')) start();
    return toast;
  }

  toast.append(icon, body, closeButton, bar);
  bar.style.animationDuration = `${duration}ms`;
  toastRegion.append(toast);
  if (options.key) openToasts.set(options.key, { toast, update });
  // старые уведомления уходят, чтобы стопка не закрывала страницу
  const visible = Array.from(toastRegion.children).filter((item) => !item.classList.contains('is-leaving'));
  visible.slice(0, Math.max(0, visible.length - toastLimit())).forEach((item) => {
    item.classList.add('is-leaving');
    setTimeout(() => item.remove(), 250);
  });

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
  // сохраняем исходные узлы строк (с подсветкой «OK») — без innerHTML
  const originals = Array.from(terminalLines, (line) => Array.from(line.childNodes, (node) => node.cloneNode(true)));
  const texts = Array.from(terminalLines, (line) => line.textContent);
  terminalLines.forEach((line) => {
    line.textContent = '';
  });
  const cursor = document.createElement('span');
  cursor.className = 'terminal__cursor';

  let lineIndex = 0;
  function typeLine() {
    if (lineIndex >= texts.length) return;
    const line = terminalLines[lineIndex];
    const plain = texts[lineIndex];
    let charIndex = 0;
    const timer = setInterval(() => {
      charIndex += 1;
      line.textContent = plain.slice(0, charIndex);
      line.append(cursor);
      if (charIndex >= plain.length) {
        clearInterval(timer);
        line.replaceChildren(...originals[lineIndex], cursor); // возвращаем подсветку «OK»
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
