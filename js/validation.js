// ===== Валидация форм (КР №4) =====
// Все формы с классом .order-form проверяются JavaScript-ом:
// ошибки выводятся текстом рядом с полем и в блоке сообщений формы,
// без alert(). Встроенные подсказки браузера отключаются атрибутом novalidate,
// но правила (required, type, pattern, minlength) берутся из HTML.

const NAME_PATTERN = /^[A-Za-zА-Яа-яЁё\s-]+$/;

function todayISO() {
  const now = new Date();
  now.setMinutes(now.getMinutes() - now.getTimezoneOffset());
  return now.toISOString().slice(0, 10);
}

// подпись поля без звёздочки: «Имя», «E-mail», «Телефон»
function getFieldLabel(field) {
  const label = field.id ? document.querySelector(`label[for="${field.id}"]`) : null;
  return (label ? label.textContent : field.name).replace('*', '').trim();
}

// дополнительные правила, которых нет в HTML-атрибутах
function applyCustomRules(field) {
  field.setCustomValidity('');
  const value = field.value.trim();
  if (field.name === 'name' && value && !NAME_PATTERN.test(value)) {
    field.setCustomValidity('Имя может содержать только буквы, пробел и дефис');
  }
  if (field.name === 'password2' && field.value && field.value !== field.form.elements.password.value) {
    field.setCustomValidity('Пароли не совпадают');
  }
  if (field.type === 'date' && field.value && field.value < todayISO()) {
    field.setCustomValidity('Дата получения не может быть в прошлом');
  }
}

// текст ошибки по объекту validity; пустая строка — поле заполнено верно
function getErrorMessage(field) {
  if (field.disabled || !field.willValidate) return '';
  applyCustomRules(field);
  const validity = field.validity;
  if (validity.valid) return '';
  if (validity.customError) return field.validationMessage;
  if (validity.valueMissing) {
    if (field.type === 'checkbox') return 'Подтвердите согласие, чтобы продолжить';
    if (field.type === 'radio') return 'Выберите один из вариантов';
    if (field.tagName === 'SELECT') return `Выберите значение: «${getFieldLabel(field)}»`;
    return `Заполните поле «${getFieldLabel(field)}»`;
  }
  if (validity.typeMismatch && field.type === 'email') return 'Введите e-mail в формате name@mail.ru';
  if (validity.patternMismatch) {
    if (field.type === 'tel') return 'Введите телефон полностью: +7 (900) 000-00-00';
    if (field.name === 'login') return 'Логин: 3–20 символов — латиница, цифры, точка, дефис, подчёркивание';
    if (field.name === 'inn') return 'ИНН — 10 цифр для организации или 12 для ИП';
    return 'Проверьте формат значения';
  }
  if (validity.tooShort) return `Минимум ${field.minLength} символов — сейчас ${field.value.length}`;
  if (validity.tooLong) return `Максимум ${field.maxLength} символов`;
  return field.validationMessage;
}

// показать или убрать ошибку под полем
function setFieldError(field, message) {
  const box = field.closest('.order-form__field');
  const errorId = `${field.id || field.name}-error`;
  let error = box ? box.querySelector(':scope > .order-form__error') : null;
  const describedBy = (field.getAttribute('aria-describedby') || '').split(' ').filter((id) => id && id !== errorId);

  if (message) {
    field.setAttribute('aria-invalid', 'true');
    if (box) {
      if (!error) {
        error = makeElement('p', 'order-form__error');
        error.id = errorId;
        box.append(error);
      }
      error.textContent = message;
      describedBy.push(errorId);
    }
  } else {
    field.removeAttribute('aria-invalid');
    if (error) error.remove();
  }
  if (describedBy.length) {
    field.setAttribute('aria-describedby', describedBy.join(' '));
  } else {
    field.removeAttribute('aria-describedby');
  }
}

function validateField(field) {
  const message = getErrorMessage(field);
  setFieldError(field, message);
  return message;
}

// все поля формы; у группы radio проверяем одно поле
function getFields(form) {
  const seen = new Set();
  return Array.from(form.elements).filter((field) => {
    if (!field.willValidate || field.disabled || field.type === 'submit' || field.type === 'button') return false;
    if (field.type === 'radio') {
      if (seen.has(field.name)) return false;
      seen.add(field.name);
    }
    return true;
  });
}

function validateForm(form) {
  return getFields(form).filter((field) => validateField(field));
}

// блок сообщений формы: успех или список ошибок
function setFormMessage(form, text, type) {
  let box = form.querySelector('.form-message');
  if (!text) {
    if (box) box.remove();
    return;
  }
  if (!box) {
    box = makeElement('p', 'form-message');
    box.setAttribute('role', 'status');
    const actions = form.querySelector('.order-form__actions');
    if (actions) {
      form.insertBefore(box, actions);
    } else {
      form.append(box);
    }
  }
  box.className = `form-message form-message--${type}`;
  box.textContent = text;
}

function clearForm(form) {
  getFields(form).forEach((field) => setFieldError(field, ''));
  setFormMessage(form, '');
}

// маска телефона: цифры сами превращаются в +7 (900) 000-00-00
function formatPhone(value) {
  let digits = value.replace(/\D/g, '');
  if (!digits) return '';
  if (digits[0] === '8') digits = `7${digits.slice(1)}`;
  if (digits[0] !== '7') digits = `7${digits}`;
  const rest = digits.slice(1, 11);
  let result = '+7';
  if (rest.length > 0) result += ` (${rest.slice(0, 3)}`;
  if (rest.length >= 3) result += ')';
  if (rest.length > 3) result += ` ${rest.slice(3, 6)}`;
  if (rest.length > 6) result += `-${rest.slice(6, 8)}`;
  if (rest.length > 8) result += `-${rest.slice(8, 10)}`;
  return result;
}

// имитация отправки: кнопка блокируется и показывает «Отправляем…»
function simulateSend(form, done) {
  const button = form.querySelector('[type="submit"]');
  const label = button.textContent;
  button.disabled = true;
  button.classList.add('is-loading');
  button.textContent = 'Отправляем…';
  form.setAttribute('aria-busy', 'true');
  setTimeout(() => {
    button.disabled = false;
    button.classList.remove('is-loading');
    button.textContent = label;
    form.removeAttribute('aria-busy');
    done();
  }, 800);
}

// успешное оформление заказа: запись в историю, очистка корзины, сообщения.
// serverOrder — ответ Go-сервера: номер и сумма заказа берутся из него.
function completeOrder(form, serverOrder) {
  const cart = loadCart();
  const payment = form.elements.payment.value;
  const { order, saved } = recordOrder(cart, payment, serverOrder);
  form.reset();
  saveCart([]);
  saveCheckout({ delivery: loadCheckout().delivery, promo: '' });
  renderOrderSummary();
  setFormMessage(form, `Заявка подготовлена: заказ № ${order.id} на ${formatRub(order.total)}. Оплата: ${order.payment}. Менеджер подтвердит отправку по e-mail.`, 'success');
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
}

// отправка заказа на Go-сервер: сервер ещё раз проверяет поля и сам считает сумму
async function submitOrderToServer(form) {
  const button = form.querySelector('[type="submit"]');
  const label = button.textContent;
  button.disabled = true;
  button.classList.add('is-loading');
  button.textContent = 'Отправляем…';
  form.setAttribute('aria-busy', 'true');

  const checkout = loadCheckout();
  const payload = {
    name: form.elements.name.value.trim(),
    email: form.elements.email.value.trim(),
    phone: form.elements.phone.value.trim(),
    payment: form.elements.payment.value,
    delivery: checkout.delivery,
    promo: checkout.promo,
    items: loadCart().map((item) => ({ id: item.id, qty: item.qty })),
  };

  try {
    const { ok, data } = await sendOrder(payload);
    if (ok) {
      completeOrder(form, data);
      return;
    }
    // ошибки по полям от сервера показываем так же, как свои
    const fields = data.fields || {};
    Object.entries(fields).forEach(([name, message]) => {
      const field = form.elements[name];
      const target = field instanceof RadioNodeList ? field[0] : field;
      if (target) setFieldError(target, message);
    });
    setFormMessage(form, `Сервер не принял заказ: ${fields.items || data.error || 'проверьте данные'}.`, 'error');
  } catch (error) {
    setFormMessage(form, 'Сервер не отвечает. Проверьте, что запущен go run server.go, и попробуйте ещё раз.', 'error');
  } finally {
    button.disabled = false;
    button.classList.remove('is-loading');
    button.textContent = label;
    form.removeAttribute('aria-busy');
  }
}

document.querySelectorAll('.order-form').forEach((form) => {
  form.noValidate = true;

  // проверка поля при уходе из него, если в нём что-то ввели
  form.addEventListener('focusout', (event) => {
    const field = event.target;
    if (!field.willValidate || field.type === 'radio') return;
    if (field.value || field.getAttribute('aria-invalid') === 'true') validateField(field);
  });

  form.addEventListener('input', (event) => {
    const field = event.target;
    if (field.type === 'tel') field.value = formatPhone(field.value);
    // поле с ошибкой перепроверяется на каждый символ — ошибка исчезает сразу после исправления
    if (field.getAttribute('aria-invalid') === 'true') validateField(field);
    if (field.name === 'password' && form.elements.password2 && form.elements.password2.value) {
      validateField(form.elements.password2);
    }
  });

  form.addEventListener('change', (event) => {
    if (event.target.type === 'radio' || event.target.type === 'checkbox') validateField(event.target);
  });

  form.addEventListener('reset', () => clearForm(form));

  form.addEventListener('submit', (event) => {
    // backend пока нет — стандартную отправку отменяем
    event.preventDefault();

    const invalid = validateForm(form);
    if (invalid.length > 0) {
      invalid[0].focus();
      const count = invalid.length;
      setFormMessage(form, `Форма не отправлена: ${count} ${plural(count, ['ошибка', 'ошибки', 'ошибок'])}. Исправьте поля, отмеченные красным.`, 'error');
      notify('Проверьте поля, выделенные красной рамкой.', { type: 'error', title: 'Форма не отправлена' });
      return;
    }
    setFormMessage(form, '');

    // вход и регистрация — сразу, без имитации отправки
    if (form.dataset.account) {
      handleAccount(form).then((ok) => {
        if (!ok) return;
        form.reset();
        showMessage(form.dataset.success);
      });
      return;
    }

    // оформление заказа: нужна непустая корзина
    if ('clearCart' in form.dataset && loadCart().length === 0) {
      setFormMessage(form, 'В корзине нет товаров — добавьте их в каталоге.', 'error');
      notify('В корзине нет товаров — добавьте их в каталоге.', { type: 'warning', title: 'Заказ не оформлен' });
      return;
    }

    // запущен Go-сервер — заказ проверяет и считает сервер
    if (API_URL && 'clearCart' in form.dataset) {
      submitOrderToServer(form);
      return;
    }

    simulateSend(form, () => {
      if ('clearCart' in form.dataset) {
        completeOrder(form);
        return;
      }
      form.reset();
      if (dialog && dialog.open) dialog.close();
      setFormMessage(form, form.dataset.success, 'success');
      showMessage(form.dataset.success);
    });
  });
});

// дата получения не может быть раньше сегодняшней
document.querySelectorAll('input[type="date"]').forEach((input) => {
  input.min = todayISO();
});
