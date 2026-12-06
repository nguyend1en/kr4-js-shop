// ===== modal.js — модальное окно «Купить в один клик» =====
// Окно <dialog> есть только на странице товара, поэтому код выполняется,
// только если элемент найден (иначе на других страницах была бы ошибка).

const dialog = document.getElementById('order-dialog');

if (dialog) {
  const selectedProduct = document.getElementById('selected-product');
  const closeButton = document.getElementById('close-order-dialog');

  // кнопка с data-product записывает товар в скрытое поле и открывает окно
  // (делегирование: работает и для кнопок, созданных JavaScript-ом)
  document.addEventListener('click', (event) => {
    const button = event.target.closest('.product-detail__button[data-product]');
    if (!button) return;
    selectedProduct.value = button.dataset.product;
    dialog.showModal();
  });

  if (closeButton) closeButton.addEventListener('click', () => dialog.close());

  // закрытие по клику на затемнённый фон
  dialog.addEventListener('click', (event) => {
    if (event.target === dialog) dialog.close();
  });
}
