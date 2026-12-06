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
document.querySelectorAll('.products-grid[data-products]').forEach((grid) => {
  const list = grid.dataset.products.split(',').map(findProduct).filter(Boolean);
  renderProducts(grid, list);
});

// каталог: все товары
const catalogGrid = document.querySelector('#catalog-grid');
if (catalogGrid) {
  renderProducts(catalogGrid, products);
}
