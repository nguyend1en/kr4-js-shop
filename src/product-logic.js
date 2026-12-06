// ===== Логика каталога: обычные функции JavaScript без React =====
// Их использует React-каталог (src/catalog.jsx). Те же правила фильтрации
// выполняет Go-сервер (server/products.go), когда сайт запущен через него.

export const CATEGORIES = {
  mcu: 'Микроконтроллеры',
  sbc: 'Raspberry Pi',
  sensors: 'Датчики и дисплеи',
  kits: 'Наборы',
};

export const PAGE_SIZE = 6;

// 890 -> «890 ₽», 8490 -> «8 490 ₽»
export function formatRub(value) {
  return `${value.toLocaleString('ru-RU')} ₽`;
}

// 1 товар, 2 товара, 5 товаров
export function plural(n, forms) {
  const mod10 = n % 10;
  const mod100 = n % 100;
  if (mod10 === 1 && mod100 !== 11) return forms[0];
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 10 || mod100 >= 20)) return forms[1];
  return forms[2];
}

// скидка в процентах по старой цене; с сервера Go она приходит готовой
export function getDiscountPercent(item) {
  if (typeof item.discountPercent === 'number') return item.discountPercent;
  return item.oldPrice > item.price ? Math.round((1 - item.price / item.oldPrice) * 100) : 0;
}

// фильтры, которые умеет и сервер: запрос, категория, цена
export function filterBase(list, filters) {
  const query = filters.query.trim().toLowerCase();
  return list.filter((item) => {
    if (query && !item.title.toLowerCase().includes(query)) return false;
    if (filters.category !== 'all' && item.category !== filters.category) return false;
    if (filters.maxPrice && item.price > filters.maxPrice) return false;
    return true;
  });
}

// фильтры только в браузере: связь, наличие, избранное
export function filterExtra(list, filters, favIds) {
  return list.filter((item) => {
    if (filters.wifi && !item.tags.includes('wifi')) return false;
    if (filters.ble && !item.tags.includes('ble')) return false;
    if (filters.inStock && !item.isAvailable) return false;
    if (filters.onlyFavs && !favIds.includes(item.slug)) return false;
    return true;
  });
}

const SORTERS = {
  'price-asc': (a, b) => a.price - b.price,
  'price-desc': (a, b) => b.price - a.price,
  'title-asc': (a, b) => a.title.localeCompare(b.title, 'ru'),
  'rating-desc': (a, b) => b.rating - a.rating,
};

export function isSort(value) {
  return value in SORTERS;
}

// сортировка копии массива — исходный порядок не меняется
export function sortProducts(list, sort) {
  const sorter = SORTERS[sort];
  return sorter ? [...list].sort(sorter) : [...list];
}

// товары одной страницы для пагинации
export function paginate(list, page) {
  const pages = Math.max(1, Math.ceil(list.length / PAGE_SIZE));
  const current = Math.min(Math.max(1, page), pages);
  return { pages, current, items: list.slice((current - 1) * PAGE_SIZE, current * PAGE_SIZE) };
}
