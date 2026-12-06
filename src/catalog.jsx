// ===== React-каталог PINOUT =====
// React отвечает за карточки товаров, фильтры, результаты, пагинацию,
// избранное в каталоге и страницу товара (product.html?id=…).
// Исходник собирается в js/catalog.bundle.js командой npm run build.
//
// Корзина, уведомления и избранное — общие для всего сайта функции
// из js/cart.js, js/main.js и js/favorites.js (тот же localStorage).

import { useEffect, useMemo, useState } from 'react';
import { createRoot } from 'react-dom/client';
import productsData from '../data/products.json';
import {
  CATEGORIES, formatRub, plural, getDiscountPercent,
  filterBase, filterExtra, sortProducts, isSort, paginate,
} from './product-logic.js';

// сайт запущен через Go-сервер? (на GitHub Pages и из файла — нет)
const API_URL = window.location.protocol.startsWith('http')
  && ['127.0.0.1', 'localhost'].includes(window.location.hostname) ? '/api' : '';

const CARD_SIZES = '(min-width: 1280px) 280px, (min-width: 1024px) 30vw, 50vw';
const DEFAULT_FILTERS = {
  query: '', category: 'all', maxPrice: 0, wifi: false, ble: false, inStock: false, onlyFavs: false, sort: 'default',
};

// id избранных товаров из общего хранилища (js/favorites.js)
function readFavIds() {
  return typeof window.loadFavs === 'function' ? window.loadFavs().map((fav) => fav.id) : [];
}

// подписка на изменения избранного: сердечко в любой карточке обновляет все компоненты
function useFavIds() {
  const [favIds, setFavIds] = useState(readFavIds);
  useEffect(() => {
    const update = () => setFavIds(readFavIds());
    document.addEventListener('favorites:change', update);
    return () => document.removeEventListener('favorites:change', update);
  }, []);
  return favIds;
}

function Icon({ id, className, size }) {
  return (
    <svg className={className} viewBox="0 0 24 24" width={size} height={size} aria-hidden="true" focusable="false">
      <use href={`#${id}`} />
    </svg>
  );
}

function ProductPicture({ item, className, sizes, width, height, eager }) {
  const path = `images/products/${item.slug}`;
  return (
    <picture>
      <source type="image/webp" srcSet={`${path}-480.webp 480w, ${path}-960.webp 960w`} sizes={sizes} />
      <img
        alt={item.title}
        className={className}
        src={`${path}-${width}.jpg`}
        srcSet={`${path}-480.jpg 480w, ${path}-960.jpg 960w`}
        sizes={sizes}
        width={width}
        height={height}
        loading={eager ? 'eager' : 'lazy'}
        decoding="async"
      />
    </picture>
  );
}

function Badge({ item }) {
  const discount = getDiscountPercent(item);
  if (!item.isAvailable) return <span className="product-card__badge product-card__badge--muted">Нет в наличии</span>;
  if (discount) return <span className="product-card__badge"><span className="visually-hidden">Скидка </span>−{discount}%</span>;
  if (item.badge === 'hit') return <span className="product-card__badge product-card__badge--hit">Хит</span>;
  if (item.badge === 'new') return <span className="product-card__badge product-card__badge--new">Новинка</span>;
  return null;
}

// Карточка товара. data-атрибуты читают общие обработчики корзины и избранного.
function ProductCard({ item, isFav }) {
  const discount = getDiscountPercent(item);
  const classes = ['product-card'];
  if (item.badge === 'hit') classes.push('product-card--hit');
  if (discount) classes.push('product-card--discount');
  if (!item.isAvailable) classes.push('product-card--unavailable');
  return (
    <article
      className={classes.join(' ')}
      data-id={item.slug}
      data-name={item.title}
      data-category={CATEGORIES[item.category]}
      data-price={item.price}
      data-old-price={item.oldPrice || undefined}
    >
      <button className="product-card__fav" type="button" aria-pressed={isFav}>
        <Icon id="icon-heart" className="product-card__fav-icon" />
        <span className="visually-hidden">В избранное: {item.title}</span>
      </button>
      <Badge item={item} />
      <ProductPicture item={item} className="product-card__image" sizes={CARD_SIZES} width={480} height={320} />
      <p className="product-card__category">{CATEGORIES[item.category]}</p>
      <h3 className="product-card__title">{item.title}</h3>
      <p className="product-card__description">{item.description}</p>
      <ul className="product-card__specs" aria-label="Кратко о товаре">
        {item.specs.map((spec) => <li className="product-card__spec" key={spec}>{spec}</li>)}
      </ul>
      <p className="product-card__rating">
        <span className="product-card__star" aria-hidden="true">★</span>
        <span className="visually-hidden">Рейтинг </span>{item.rating.toFixed(1)}<span className="visually-hidden"> из 5</span>
      </p>
      <p className="product-card__price">
        {formatRub(item.price)}
        {item.oldPrice > 0 && <> <s className="product-card__old-price"><span className="visually-hidden">Старая цена: </span>{formatRub(item.oldPrice)}</s></>}
      </p>
      <div className="product-card__actions">
        <a className="button button--secondary" href={`product.html?id=${item.slug}`}>
          Подробнее<span className="visually-hidden"> о товаре «{item.title}»</span>
        </a>
        {item.isAvailable ? (
          <button className="button button--primary product-card__cart" type="button">
            В корзину<span className="visually-hidden"> «{item.title}»</span>
          </button>
        ) : (
          <button className="button button--primary product-card__cart" type="button" disabled>Нет в наличии</button>
        )}
      </div>
    </article>
  );
}

function ProductGrid({ items, favIds, id }) {
  return (
    <div className="products-grid" id={id}>
      {items.map((item) => <ProductCard item={item} isFav={favIds.includes(item.slug)} key={item.slug} />)}
    </div>
  );
}

// ===== Каталог: фильтры, результаты, пагинация =====

function readFiltersFromUrl() {
  const params = new URLSearchParams(window.location.search);
  const filters = { ...DEFAULT_FILTERS };
  if (CATEGORIES[params.get('category')]) filters.category = params.get('category');
  if (isSort(params.get('sort'))) filters.sort = params.get('sort');
  filters.query = params.get('q') || '';
  if (window.location.hash === '#favorites') filters.onlyFavs = true;
  return filters;
}

function Catalog() {
  const [filters, setFilters] = useState(readFiltersFromUrl);
  const [page, setPage] = useState(1);
  const [serverList, setServerList] = useState(null);
  const [serverStatus, setServerStatus] = useState('');
  const favIds = useFavIds();

  // любое изменение фильтра возвращает на первую страницу
  function update(changes) {
    setFilters((current) => ({ ...current, ...changes }));
    setPage(1);
  }

  // режим Go: запрос, категорию, цену и сортировку выполняет сервер (видно в DevTools → Network)
  useEffect(() => {
    if (!API_URL) return undefined;
    const controller = new AbortController();
    const params = new URLSearchParams();
    if (filters.query.trim()) params.set('q', filters.query.trim());
    if (filters.category !== 'all') params.set('category', filters.category);
    if (filters.maxPrice) params.set('price-to', filters.maxPrice);
    if (filters.sort !== 'default') params.set('sort', filters.sort);
    const timer = setTimeout(() => {
      const query = params.toString();
      fetch(`${API_URL}/products${query ? `?${query}` : ''}`, { signal: controller.signal })
        .then((response) => {
          if (!response.ok) throw new Error(`HTTP ${response.status}`);
          return response.json();
        })
        .then((list) => {
          setServerList(list);
          setServerStatus('Каталог загружен с сервера Go');
        })
        .catch((error) => {
          if (error.name === 'AbortError') return;
          setServerList(null);
          setServerStatus('Сервер Go не ответил — каталог отфильтрован в браузере');
        });
    }, 250);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [filters.query, filters.category, filters.maxPrice, filters.sort]);

  // адрес страницы отражает выбор: ссылкой на результат можно поделиться
  useEffect(() => {
    const params = new URLSearchParams();
    if (filters.query) params.set('q', filters.query);
    if (filters.category !== 'all') params.set('category', filters.category);
    if (filters.sort !== 'default') params.set('sort', filters.sort);
    const query = params.toString();
    window.history.replaceState(null, '', query ? `?${query}` : window.location.pathname);
  }, [filters.query, filters.category, filters.sort]);

  const list = useMemo(() => {
    const base = serverList || sortProducts(filterBase(productsData, filters), filters.sort);
    return filterExtra(base, filters, favIds);
  }, [serverList, filters, favIds]);
  const { pages, current, items } = paginate(list, page);

  function reset() {
    setFilters({ ...DEFAULT_FILTERS });
    setPage(1);
  }

  let emptyText = 'Под выбранные фильтры не подошёл ни один товар. Попробуйте ослабить условия.';
  if (filters.onlyFavs && favIds.length === 0) emptyText = 'В избранном пока пусто. Нажмите на сердечко у товара, чтобы сохранить его.';
  else if (filters.query) emptyText = `По запросу «${filters.query}» с выбранными фильтрами ничего нет. Попробуйте другое слово или сбросьте фильтры.`;

  return (
    <div className="catalog-layout">
      <aside className="catalog-filters" aria-labelledby="filters-title">
        <h2 className="catalog-filters__title" id="filters-title">Фильтры</h2>
        <form className="catalog-filters__form" id="catalog-filters" onSubmit={(event) => event.preventDefault()}>
          <fieldset className="catalog-filters__group">
            <legend className="catalog-filters__legend">Категория</legend>
            {[['all', 'Все товары'], ...Object.entries(CATEGORIES)].map(([value, label]) => (
              <label className="catalog-filters__option" key={value}>
                <input className="catalog-filters__radio" type="radio" name="category" value={value}
                  checked={filters.category === value} onChange={() => update({ category: value })} /> {label}
              </label>
            ))}
          </fieldset>
          <fieldset className="catalog-filters__group">
            <legend className="catalog-filters__legend">Цена</legend>
            {[[0, 'Любая'], [1000, 'до 1 000 ₽'], [5000, 'до 5 000 ₽']].map(([value, label]) => (
              <label className="catalog-filters__option" key={value}>
                <input className="catalog-filters__radio" type="radio" name="price" value={value}
                  checked={filters.maxPrice === value} onChange={() => update({ maxPrice: value })} /> {label}
              </label>
            ))}
          </fieldset>
          <fieldset className="catalog-filters__group">
            <legend className="catalog-filters__legend">Связь и наличие</legend>
            {[['wifi', 'Wi‑Fi'], ['ble', 'Bluetooth'], ['inStock', 'Только в наличии']].map(([name, label]) => (
              <label className="catalog-filters__option" key={name}>
                <input className="catalog-filters__checkbox" type="checkbox" name={name}
                  checked={filters[name]} onChange={(event) => update({ [name]: event.target.checked })} /> {label}
              </label>
            ))}
          </fieldset>
          <button className="button button--secondary catalog-filters__reset" type="button" onClick={reset}>Сбросить фильтры</button>
        </form>
      </aside>

      <section className="catalog" aria-labelledby="catalog-title">
        <div className="catalog__search">
          <label className="visually-hidden" htmlFor="catalog-search">Поиск по названию товара</label>
          <input className="order-form__input catalog__search-input" id="catalog-search" type="search"
            placeholder="Поиск: ESP32, Raspberry, датчик…" autoComplete="off"
            value={filters.query} onChange={(event) => update({ query: event.target.value })} />
          <label className="catalog__sort-label" htmlFor="catalog-sort">Сортировка</label>
          <select className="order-form__select catalog__sort" id="catalog-sort" value={filters.sort}
            onChange={(event) => update({ sort: event.target.value })}>
            <option value="default">По умолчанию</option>
            <option value="price-asc">Сначала дешевле</option>
            <option value="price-desc">Сначала дороже</option>
            <option value="title-asc">По названию А–Я</option>
            <option value="rating-desc">По рейтингу</option>
          </select>
        </div>

        <div className="catalog__toolbar">
          <h2 className="catalog__title" id="catalog-title">
            {filters.category === 'all' ? 'Все товары' : CATEGORIES[filters.category]}
          </h2>
          <p className="catalog__count" id="catalog-count" role="status">
            Найдено: {list.length} {plural(list.length, ['товар', 'товара', 'товаров'])}
          </p>
          <button className="catalog__fav-filter" type="button" aria-pressed={filters.onlyFavs}
            aria-controls="catalog-grid" onClick={() => update({ onlyFavs: !filters.onlyFavs })}>
            <Icon id="icon-heart" size={18} /> Только избранное <span className="catalog__fav-count fav-count">{favIds.length}</span>
          </button>
        </div>

        {serverStatus && <p className="catalog__source">{serverStatus}</p>}

        {list.length === 0 ? (
          <div className="catalog-empty" id="catalog-empty">
            <p className="catalog-empty__icon" aria-hidden="true">∅</p>
            <h3 className="catalog-empty__title">Ничего не найдено</h3>
            <p className="catalog-empty__text" id="catalog-empty-text">{emptyText}</p>
            <div className="catalog-empty__actions">
              <button className="button button--primary" id="catalog-empty-reset" type="button" onClick={reset}>Сбросить фильтры</button>
            </div>
            <p className="catalog-empty__hint">Часто ищут:</p>
            <ul className="catalog-empty__chips" id="catalog-empty-chips">
              {['ESP32', 'Raspberry', 'Датчик', 'Arduino'].map((query) => (
                <li key={query}>
                  <button className="catalog-empty__chip" type="button" data-query={query}
                    onClick={() => { setFilters({ ...DEFAULT_FILTERS, query }); setPage(1); }}>{query}</button>
                </li>
              ))}
            </ul>
          </div>
        ) : (
          <ProductGrid items={items} favIds={favIds} id="catalog-grid" />
        )}

        {pages > 1 && (
          <nav className="pagination" aria-label="Страницы каталога">
            <button className="pagination__button" type="button" disabled={current === 1}
              onClick={() => setPage(current - 1)} aria-label="Предыдущая страница">←</button>
            {Array.from({ length: pages }, (_, index) => index + 1).map((number) => (
              <button className="pagination__button" type="button" key={number}
                aria-current={number === current ? 'page' : undefined} onClick={() => setPage(number)}>
                <span className="visually-hidden">Страница </span>{number}
              </button>
            ))}
            <button className="pagination__button" type="button" disabled={current === pages}
              onClick={() => setPage(current + 1)} aria-label="Следующая страница">→</button>
          </nav>
        )}
      </section>
    </div>
  );
}

// ===== Подборки на главной и на странице товара: <div data-products="esp32,rpi5"> =====
// элемент-контейнер уже имеет класс products-grid, поэтому здесь только карточки
function Collection({ slugs }) {
  const favIds = useFavIds();
  const items = slugs.map((slug) => productsData.find((item) => item.slug === slug)).filter(Boolean);
  return items.map((item) => <ProductCard item={item} isFav={favIds.includes(item.slug)} key={item.slug} />);
}

// ===== Страница товара: product.html?id=rpi5 =====
function ProductPage({ slug }) {
  const [item, setItem] = useState(() => productsData.find((product) => product.slug === slug) || null);

  // режим Go: данные товара с /api/products/{slug}
  useEffect(() => {
    // товара нет в каталоге — запрос не нужен (сервер ответил бы 404)
    if (!API_URL || !productsData.some((product) => product.slug === slug)) return;
    fetch(`${API_URL}/products/${encodeURIComponent(slug)}`)
      .then((response) => (response.ok ? response.json() : null))
      .then((data) => { if (data) setItem(data); })
      .catch(() => {});
  }, [slug]);

  useEffect(() => {
    if (item) document.title = `${item.title} — PINOUT`;
    // сравнение и отзывы написаны только для ESP32
    document.querySelectorAll('[data-only="esp32"]').forEach((section) => {
      section.hidden = slug !== 'esp32';
    });
    const similar = document.querySelector('#similar-title');
    if (similar) similar.textContent = slug === 'esp32' ? 'С этим покупают' : 'Другие товары';
  }, [item, slug]);

  if (!item) {
    return (
      <div className="catalog-empty">
        <h1 className="catalog-empty__title">Товар не найден</h1>
        <p className="catalog-empty__text">Возможно, ссылка устарела. Посмотрите другие товары в каталоге.</p>
        <a className="button button--primary" href="catalog.html">Перейти в каталог</a>
      </div>
    );
  }

  const discount = getDiscountPercent(item);
  return (
    <>
      <nav className="breadcrumbs" aria-label="Хлебные крошки">
        <ol className="breadcrumbs__list">
          <li className="breadcrumbs__item"><a className="breadcrumbs__link" href="index.html">Главная</a></li>
          <li className="breadcrumbs__item"><a className="breadcrumbs__link" href={`catalog.html?category=${item.category}`}>{CATEGORIES[item.category]}</a></li>
          <li className="breadcrumbs__item"><span className="breadcrumbs__current" aria-current="page">{item.title}</span></li>
        </ol>
      </nav>
      <article className="product-detail" data-id={item.slug} data-name={item.title}
        data-category={CATEGORIES[item.category]} data-price={item.price} data-old-price={item.oldPrice || undefined}>
        <div className="product-detail__media">
          <Badge item={item} />
          <ProductPicture item={item} className="product-detail__image"
            sizes="(min-width: 1024px) 640px, (min-width: 768px) 50vw, 100vw" width={960} height={640} eager />
        </div>
        <div className="product-detail__info">
          <p className="product-detail__category">{CATEGORIES[item.category]}</p>
          <h1 className="product-detail__title">{item.title}</h1>
          <p className="product-detail__description">{item.description}</p>
          <ul className="product-card__specs" aria-label="Кратко о товаре">
            {item.specs.map((spec) => <li className="product-card__spec" key={spec}>{spec}</li>)}
          </ul>
          <p className="product-detail__price">
            {formatRub(item.price)}
            {item.oldPrice > 0 && <> <s className="product-card__old-price"><span className="visually-hidden">Старая цена: </span>{formatRub(item.oldPrice)}</s></>}
          </p>
          {discount > 0 && (
            <p className="product-detail__discount">Скидка {discount}% — экономия {formatRub(item.oldPrice - item.price)}</p>
          )}
          <p className={`product-detail__status product-detail__status--${item.isAvailable ? 'available' : 'unavailable'}`}>
            {item.isAvailable ? 'В наличии' : 'Нет в наличии — сообщим, когда появится'}
          </p>
          <div className="product-detail__actions">
            <button className="button button--primary product-detail__cart" type="button" disabled={!item.isAvailable}>В корзину</button>
            <button className="button button--secondary product-detail__button" type="button" data-product={item.title}
              disabled={!item.isAvailable}>Купить в один клик</button>
          </div>
        </div>
      </article>
      <section className="section" aria-labelledby="specs-title">
        <h2 className="section__title" id="specs-title">Характеристики</h2>
        <div className="table-wrap" role="region" aria-labelledby="specs-caption" tabIndex={0}>
          <table className="data-table">
            <caption className="data-table__caption" id="specs-caption">Характеристики: {item.title}</caption>
            <tbody>
              <tr className="data-table__row"><th className="data-table__row-head" scope="row">Категория</th><td className="data-table__cell">{CATEGORIES[item.category]}</td></tr>
              {item.specs.map((spec, index) => (
                <tr className="data-table__row" key={spec}><th className="data-table__row-head" scope="row">{index === 0 ? 'Особенности' : ''}</th><td className="data-table__cell">{spec}</td></tr>
              ))}
              <tr className="data-table__row"><th className="data-table__row-head" scope="row">Рейтинг</th><td className="data-table__cell">{item.rating.toFixed(1)} из 5</td></tr>
              <tr className="data-table__row"><th className="data-table__row-head" scope="row">Гарантия</th><td className="data-table__cell">12 месяцев</td></tr>
            </tbody>
          </table>
        </div>
      </section>
    </>
  );
}

// ===== Подключение компонентов к страницам =====
const catalogRoot = document.getElementById('catalog-root');
if (catalogRoot) createRoot(catalogRoot).render(<Catalog />);

document.querySelectorAll('[data-products]').forEach((element) => {
  createRoot(element).render(<Collection slugs={element.dataset.products.split(',')} />);
});

const productRoot = document.getElementById('product-root');
if (productRoot) {
  const slug = new URLSearchParams(window.location.search).get('id') || 'esp32';
  createRoot(productRoot).render(<ProductPage slug={slug} />);
  // «С этим покупают»: три других товара
  const similar = document.getElementById('similar-grid');
  if (similar) {
    const others = productsData.filter((item) => item.slug !== slug && item.isAvailable).slice(0, 3).map((item) => item.slug);
    createRoot(similar).render(<Collection slugs={slug === 'esp32' ? ['pico-w', 'uno-r4', 'bme280'] : others} />);
  }
}
