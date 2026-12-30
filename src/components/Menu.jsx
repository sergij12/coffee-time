import { useMemo, useState } from 'react';
import { categories, formatPrice } from '../lib/format';
import { srcSet } from '../data/cafe';

function ProductCard({ item, isFavorite, onToggleFavorite, onAdd }) {
  return (
    <article className={`product ${item.type === 'iced' ? 'product-iced' : ''} ${item.available ? '' : 'is-out'}`}>
      <div className="product-media">
        <img
          src={item.image}
          srcSet={srcSet(item.image)}
          sizes="(max-width: 560px) 92vw, (max-width: 960px) 46vw, 30vw"
          alt=""
          width="800"
          height="640"
          loading="lazy"
          decoding="async"
        />
        <span className="badges">
          {item.featured && <span className="badge badge-hit">Хіт</span>}
          {item.type === 'iced' && <span className="badge badge-iced">Холодний</span>}
          {!item.available && <span className="badge badge-out">Закінчилось</span>}
        </span>
        <button
          type="button"
          className={`fav-btn ${isFavorite ? 'is-on' : ''}`}
          onClick={() => onToggleFavorite(item.id)}
          aria-pressed={isFavorite}
          aria-label={`${item.title}: ${isFavorite ? 'прибрати з улюблених' : 'додати до улюблених'}`}
        >
          <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z" fill={isFavorite ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="1.8" /></svg>
        </button>
      </div>
      <div className="product-body">
        <div className="product-title">
          <h3>{item.title}</h3>
          <span className="rating" aria-label={`Рейтинг ${item.rating} з 5`}>★ {item.rating}</span>
        </div>
        <p>{item.description}</p>
        {item.ingredients?.length > 0 && (
          <ul className="tags" aria-label="Склад">
            {item.ingredients.slice(0, 3).map((ingredient) => <li key={ingredient}>{ingredient}</li>)}
          </ul>
        )}
        <div className="product-foot">
          <strong className="price">{formatPrice(item.price)}</strong>
          {item.available ? (
            <button type="button" className="primary-btn small" onClick={() => onAdd(item)} aria-label={`Додати ${item.title} в кошик`}>
              В кошик
            </button>
          ) : (
            <span className="out-note">Скоро повернеться</span>
          )}
        </div>
      </div>
    </article>
  );
}

export default function Menu({ items, isLoading, favorites, onToggleFavorite, onAdd }) {
  const [filter, setFilter] = useState('all');
  const [search, setSearch] = useState('');

  // Вкладки лише для категорій, у яких щось є.
  const filters = useMemo(() => {
    const present = new Set(items.map((item) => item.type));
    return [
      ['all', 'Усе меню'],
      ...categories.filter((category) => present.has(category.value)).map((category) => [category.value, category.short]),
      ['favorites', 'Улюблені'],
    ];
  }, [items]);

  const visible = useMemo(() => {
    const query = search.trim().toLowerCase();
    return items
      .filter((item) => {
        const byFilter = filter === 'all' ? true : filter === 'favorites' ? favorites.includes(item.id) : item.type === filter;
        const bySearch = !query || item.title.toLowerCase().includes(query) || (item.ingredients || []).some((part) => part.toLowerCase().includes(query));
        return byFilter && bySearch;
      })
      // Те, що закінчилось, показуємо в кінці.
      .sort((a, b) => Number(b.available) - Number(a.available));
  }, [items, filter, search, favorites]);

  const reset = () => { setFilter('all'); setSearch(''); };

  return (
    <section className="menu" id="menu" aria-labelledby="menu-title">
      <div className="section-head">
        <h2 id="menu-title">Меню</h2>
        <p className="muted">Кава, десерти й випічка. Ціни за стандартну порцію.</p>
      </div>

      <div className="menu-controls">
        <div className="segmented" role="group" aria-label="Фільтр меню">
          {filters.map(([value, label]) => (
            <button key={value} type="button" aria-pressed={filter === value} onClick={() => setFilter(value)}>
              {label}
            </button>
          ))}
        </div>
        <label className="search">
          <span className="visually-hidden">Пошук у меню</span>
          <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><circle cx="11" cy="11" r="6.5" fill="none" stroke="currentColor" strokeWidth="1.8" /><path d="M16 16l4 4" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" /></svg>
          <input type="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Назва або інгредієнт" maxLength={40} />
        </label>
      </div>

      {isLoading ? (
        <div className="product-grid" aria-busy="true" aria-label="Завантаження меню">
          {Array.from({ length: 6 }, (_, index) => <div className="product skeleton" key={index} />)}
        </div>
      ) : visible.length === 0 ? (
        <div className="empty">
          <p>
            {filter === 'favorites' && !search
              ? 'У вас ще немає улюблених. Натисніть серце на картці.'
              : `За запитом «${search}» нічого не знайшли.`}
          </p>
          <button type="button" className="ghost-btn" onClick={reset}>Показати все меню</button>
        </div>
      ) : (
        <div className="product-grid">
          {visible.map((item) => (
            <ProductCard key={item.id} item={item} isFavorite={favorites.includes(item.id)} onToggleFavorite={onToggleFavorite} onAdd={onAdd} />
          ))}
        </div>
      )}
    </section>
  );
}
