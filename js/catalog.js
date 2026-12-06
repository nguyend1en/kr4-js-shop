// ===== Каталог: генерация карточек товаров (КР №4) =====
// Карточки не пишутся вручную в HTML: их создаёт JavaScript из массива
// products (js/data.js) через createElement, textContent, classList и append.

const CARD_SIZES = '(min-width: 1280px) 280px, (min-width: 1024px) 30vw, 50vw';
const SVG_NS = 'http://www.w3.org/2000/svg';

function findProduct(slug) {
  return products.find((item) => item.slug === slug) || null;
}

// скидка в процентах по старой цене (для бейджа «−13%»)
function getDiscountPercent(item) {
  // с сервера Go скидка приходит готовой (поле discountPercent)
  if (typeof item.discountPercent === 'number') return item.discountPercent;
  return item.oldPrice ? Math.round((1 - item.price / item.oldPrice) * 100) : 0;
}

// иконка из SVG-спрайта страницы: <svg><use href="#icon-heart"></use></svg>
function createIcon(id, className) {
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('focusable', 'false');
  if (className) svg.classList.add(className);
  const use = document.createElementNS(SVG_NS, 'use');
  use.setAttribute('href', `#${id}`);
  svg.append(use);
  return svg;
}

// картинка товара: WebP с запасным JPEG, два размера для srcset
function createProductPicture(item) {
  const picture = document.createElement('picture');
  const source = document.createElement('source');
  source.type = 'image/webp';
  source.srcset = `images/products/${item.slug}-480.webp 480w, images/products/${item.slug}-960.webp 960w`;
  source.sizes = CARD_SIZES;
  const img = document.createElement('img');
  img.className = 'product-card__image';
  img.src = `images/products/${item.slug}-480.jpg`;
  img.srcset = `images/products/${item.slug}-480.jpg 480w, images/products/${item.slug}-960.jpg 960w`;
  img.sizes = CARD_SIZES;
  img.alt = item.title;
  img.width = 480;
  img.height = 320;
  img.loading = 'lazy';
  img.decoding = 'async';
  picture.append(source, img);
  return picture;
}

function createProductCard(item) {
  const card = document.createElement('article');
  card.classList.add('product-card');
  const discount = getDiscountPercent(item);
  if (item.badge === 'hit') card.classList.add('product-card--hit');
  if (discount) card.classList.add('product-card--discount');
  if (!item.isAvailable) card.classList.add('product-card--unavailable');

  // данные товара — один раз на карточке, их читают корзина и избранное
  card.dataset.id = item.slug;
  card.dataset.name = item.title;
  card.dataset.category = CATEGORIES[item.category];
  card.dataset.price = item.price;
  if (item.oldPrice) card.dataset.oldPrice = item.oldPrice;

  // кнопка «В избранное»
  const fav = document.createElement('button');
  fav.className = 'product-card__fav';
  fav.type = 'button';
  fav.setAttribute('aria-pressed', 'false');
  fav.append(createIcon('icon-heart', 'product-card__fav-icon'), makeElement('span', 'visually-hidden', `В избранное: ${item.title}`));
  card.append(fav);

  // бейдж: хит, новинка, скидка или «нет в наличии»
  let badge = null;
  if (!item.isAvailable) {
    badge = makeElement('span', 'product-card__badge product-card__badge--muted', 'Нет в наличии');
  } else if (discount) {
    badge = makeElement('span', 'product-card__badge');
    badge.append(makeElement('span', 'visually-hidden', 'Скидка '), `−${discount}%`);
  } else if (item.badge === 'hit') {
    badge = makeElement('span', 'product-card__badge product-card__badge--hit', 'Хит');
  } else if (item.badge === 'new') {
    badge = makeElement('span', 'product-card__badge product-card__badge--new', 'Новинка');
  }
  if (badge) card.append(badge);

  card.append(createProductPicture(item));
  card.append(makeElement('p', 'product-card__category', CATEGORIES[item.category]));
  card.append(makeElement('h3', 'product-card__title', item.title));
  card.append(makeElement('p', 'product-card__description', item.description));

  const specs = makeElement('ul', 'product-card__specs');
  specs.setAttribute('aria-label', 'Кратко о товаре');
  item.specs.forEach((spec) => specs.append(makeElement('li', 'product-card__spec', spec)));
  card.append(specs);

  // рейтинг: звезда скрыта от диктора, число озвучивается словами
  const rating = makeElement('p', 'product-card__rating');
  const star = makeElement('span', 'product-card__star', '★');
  star.setAttribute('aria-hidden', 'true');
  rating.append(star, makeElement('span', 'visually-hidden', 'Рейтинг '), `${item.rating.toFixed(1)}`, makeElement('span', 'visually-hidden', ' из 5'));
  card.append(rating);

  const price = makeElement('p', 'product-card__price', formatPrice(item.price));
  if (item.oldPrice) {
    const old = makeElement('s', 'product-card__old-price');
    old.append(makeElement('span', 'visually-hidden', 'Старая цена: '), formatPrice(item.oldPrice));
    price.append(' ', old);
  }
  card.append(price);

  const actions = makeElement('div', 'product-card__actions');
  const more = makeElement('a', 'button button--secondary', 'Подробнее');
  more.href = 'product.html';
  more.append(makeElement('span', 'visually-hidden', ` о товаре «${item.title}»`));
  const buy = makeElement('button', 'button button--primary product-card__cart');
  buy.type = 'button';
  if (item.isAvailable) {
    buy.append('В корзину', makeElement('span', 'visually-hidden', ` «${item.title}»`));
  } else {
    buy.textContent = 'Нет в наличии';
    buy.disabled = true;
  }
  actions.append(more, buy);
  card.append(actions);
  return card;
}

// вывод списка товаров в контейнер: очистить и заново добавить карточки
function renderProducts(container, list) {
  container.replaceChildren();
  list.forEach((item) => container.append(createProductCard(item)));
  updateFavs();
}

// подборки на главной и на странице товара: <div data-products="esp32,rpi5">
function renderCollections() {
  document.querySelectorAll('.products-grid[data-products]').forEach((grid) => {
    const list = grid.dataset.products.split(',').map(findProduct).filter(Boolean);
    renderProducts(grid, list);
  });
}
renderCollections();
// каталог пришёл с сервера Go — перерисовываем подборки
document.addEventListener('products:loaded', renderCollections);

// ===== Поиск, фильтры и сортировка каталога =====
const catalogGrid = document.querySelector('#catalog-grid');

// состояние каталога: всё, что выбрал пользователь
const catalogState = {
  query: '',
  category: 'all',
  maxPrice: 0,
  wifi: false,
  ble: false,
  inStock: false,
  onlyFavs: false,
  sort: 'default',
};

const SORTERS = {
  'price-asc': (a, b) => a.price - b.price,
  'price-desc': (a, b) => b.price - a.price,
  'title-asc': (a, b) => a.title.localeCompare(b.title, 'ru'),
  'rating-desc': (a, b) => b.rating - a.rating,
};

// фильтрация: товар остаётся, если подходит под все условия
function filterProducts(list, state) {
  const query = state.query.trim().toLowerCase();
  const favIds = loadFavs().map((fav) => fav.id);
  return list.filter((item) => {
    if (query && !item.title.toLowerCase().includes(query)) return false;
    if (state.category !== 'all' && item.category !== state.category) return false;
    if (state.maxPrice && item.price > state.maxPrice) return false;
    if (state.wifi && !item.tags.includes('wifi')) return false;
    if (state.ble && !item.tags.includes('ble')) return false;
    if (state.inStock && !item.isAvailable) return false;
    if (state.onlyFavs && !favIds.includes(item.slug)) return false;
    return true;
  });
}

// сортировка копии массива — исходный порядок products не меняется
function sortProducts(list, sort) {
  const sorter = SORTERS[sort];
  return sorter ? [...list].sort(sorter) : [...list];
}

if (catalogGrid) {
  const filtersForm = document.querySelector('#catalog-filters');
  const searchInput = document.querySelector('#catalog-search');
  const sortSelect = document.querySelector('#catalog-sort');
  const favButton = document.querySelector('.catalog__fav-filter');
  const countElement = document.querySelector('#catalog-count');
  const titleElement = document.querySelector('#catalog-title');
  const emptyBlock = document.querySelector('#catalog-empty');
  const emptyText = document.querySelector('#catalog-empty-text');

  // поля формы -> состояние
  function readFilters() {
    const data = new FormData(filtersForm);
    catalogState.category = data.get('category') || 'all';
    catalogState.maxPrice = Number(data.get('price')) || 0;
    catalogState.wifi = data.has('wifi');
    catalogState.ble = data.has('ble');
    catalogState.inStock = data.has('inStock');
  }

  // состояние -> поля формы (при открытии ссылки вида catalog.html?category=mcu)
  function writeFilters() {
    filtersForm.elements.category.value = catalogState.category;
    searchInput.value = catalogState.query;
    sortSelect.value = catalogState.sort;
  }

  // адрес страницы отражает выбор: ссылку на результат можно отправить другу
  function updateUrl() {
    const params = new URLSearchParams();
    if (catalogState.query) params.set('q', catalogState.query);
    if (catalogState.category !== 'all') params.set('category', catalogState.category);
    if (catalogState.sort !== 'default') params.set('sort', catalogState.sort);
    const query = params.toString();
    history.replaceState(null, '', query ? `?${query}` : window.location.pathname);
  }

  function renderCatalog() {
    const list = sortProducts(filterProducts(products, catalogState), catalogState.sort);
    renderProducts(catalogGrid, list);

    const source = productsSource === 'server' ? ' · данные с сервера Go' : '';
    countElement.textContent = `Найдено: ${list.length} ${plural(list.length, ['товар', 'товара', 'товаров'])}${source}`;
    titleElement.textContent = catalogState.category === 'all' ? 'Все товары' : CATEGORIES[catalogState.category];

    // пустое состояние с пояснением, что именно не нашлось
    emptyBlock.hidden = list.length > 0;
    if (list.length === 0) {
      if (catalogState.onlyFavs && loadFavs().length === 0) {
        emptyText.textContent = 'В избранном пока пусто. Нажмите на сердечко у товара, чтобы сохранить его.';
      } else if (catalogState.query) {
        emptyText.textContent = `По запросу «${catalogState.query}» с выбранными фильтрами ничего нет. Попробуйте другое слово или сбросьте фильтры.`;
      } else {
        emptyText.textContent = 'Под выбранные фильтры не подошёл ни один товар. Попробуйте ослабить условия.';
      }
    }
    favButton.setAttribute('aria-pressed', String(catalogState.onlyFavs));
    updateUrl();
  }

  function resetCatalog() {
    filtersForm.reset();
    Object.assign(catalogState, { query: '', category: 'all', maxPrice: 0, wifi: false, ble: false, inStock: false, onlyFavs: false, sort: 'default' });
    writeFilters();
    renderCatalog();
  }

  // поиск — событие input: список обновляется при каждом символе
  searchInput.addEventListener('input', () => {
    catalogState.query = searchInput.value;
    renderCatalog();
  });

  // фильтры — событие change на всей форме (делегирование)
  filtersForm.addEventListener('change', () => {
    readFilters();
    renderCatalog();
  });

  // кнопка «Сбросить фильтры» — обычный reset формы + сброс состояния
  filtersForm.addEventListener('reset', (event) => {
    event.preventDefault();
    resetCatalog();
  });
  filtersForm.addEventListener('submit', (event) => event.preventDefault());

  // сортировка — событие change
  sortSelect.addEventListener('change', () => {
    catalogState.sort = sortSelect.value;
    renderCatalog();
  });

  favButton.addEventListener('click', () => {
    catalogState.onlyFavs = !catalogState.onlyFavs;
    renderCatalog();
  });

  // каталог пришёл с сервера Go — перерисовываем с теми же фильтрами
  document.addEventListener('products:loaded', renderCatalog);

  // избранное изменилось — пересобираем список, если включён фильтр
  document.addEventListener('favorites:change', () => {
    if (catalogState.onlyFavs) renderCatalog();
  });

  // действия в пустом состоянии
  document.querySelector('#catalog-empty-reset').addEventListener('click', () => {
    resetCatalog();
    searchInput.focus();
  });
  document.querySelector('#catalog-empty-chips').addEventListener('click', (event) => {
    const chip = event.target.closest('[data-query]');
    if (!chip) return;
    resetCatalog();
    catalogState.query = chip.dataset.query;
    writeFilters();
    renderCatalog();
  });

  // начальное состояние из адреса: ?q=…&category=…&sort=…
  const params = new URLSearchParams(window.location.search);
  if (CATEGORIES[params.get('category')]) catalogState.category = params.get('category');
  if (SORTERS[params.get('sort')]) catalogState.sort = params.get('sort');
  catalogState.query = params.get('q') || '';
  if (window.location.hash === '#favorites') catalogState.onlyFavs = true;
  writeFilters();
  renderCatalog();
}
