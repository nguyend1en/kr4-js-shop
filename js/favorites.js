// ===== favorites.js — избранное =====
// Сердечко на карточке сохраняет товар в localStorage (pinout-favorites).
// Фильтр «Только избранное» в каталоге — в catalog.js (событие favorites:change).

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
  // сообщаем каталогу, что избранное изменилось (фильтр «Только избранное»)
  document.dispatchEvent(new CustomEvent('favorites:change'));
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
      notify(`«${item.name}» удалён из избранного.`, { type: 'info', title: 'Избранное', key: 'favorites' });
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
    notify(`«${name}» удалён из избранного.`, { type: 'info', title: 'Избранное', key: 'favorites' });
  } else {
    favs.push({ id, name, category, price: Number(price) });
    saveFavs(favs);
    notify(`«${name}» добавлен в избранное.`, { type: 'info', title: 'Избранное', key: 'favorites' });
  }
});

updateFavs();
