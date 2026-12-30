import { useEffect, useState } from 'react';

const links = [
  ['#menu', 'Меню'],
  ['#about', 'Про нас'],
  ['#reviews', 'Відгуки'],
  ['#contacts', 'Контакти'],
];

export default function Header({ cartCount, onCartOpen, onAdminOpen, isAdmin, theme, onThemeToggle }) {
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    if (!menuOpen) return undefined;
    const onKey = (event) => { if (event.key === 'Escape') setMenuOpen(false); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [menuOpen]);

  return (
    <header className="topbar">
      <a className="skip-link" href="#main">Перейти до вмісту</a>
      <div className="topbar-inner">
        <a href="#home" className="logo" aria-label="Coffee Time, на початок сторінки">
          <svg viewBox="0 0 32 32" width="28" height="28" aria-hidden="true">
            <ellipse cx="16" cy="16" rx="9" ry="13" transform="rotate(35 16 16)" fill="currentColor" />
            <path d="M10 25c4-5 8-13 12-18" stroke="var(--espresso)" strokeWidth="2" fill="none" strokeLinecap="round" />
          </svg>
          <span>Coffee Time</span>
        </a>

        <nav id="site-nav" className={`nav ${menuOpen ? 'is-open' : ''}`} aria-label="Основна навігація">
          {links.map(([href, label]) => (
            <a key={href} href={href} onClick={() => setMenuOpen(false)}>{label}</a>
          ))}
          <button type="button" className="nav-admin" onClick={() => { setMenuOpen(false); onAdminOpen(); }}>
            {isAdmin ? 'Панель адміністратора' : 'Вхід для адміністратора'}
          </button>
        </nav>

        <div className="toolbar">
          <button
            type="button"
            className="icon-btn icon-btn-dark"
            onClick={onThemeToggle}
            aria-label={theme === 'dark' ? 'Увімкнути світлу тему' : 'Увімкнути темну тему'}
          >
            {theme === 'dark' ? (
              <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><circle cx="12" cy="12" r="4.5" fill="currentColor" /><path d="M12 2v2.5M12 19.5V22M2 12h2.5M19.5 12H22M4.9 4.9l1.8 1.8M17.3 17.3l1.8 1.8M4.9 19.1l1.8-1.8M17.3 6.7l1.8-1.8" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" /></svg>
            ) : (
              <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z" fill="currentColor" /></svg>
            )}
          </button>
          <button type="button" className="ghost-btn admin-btn" onClick={onAdminOpen}>
            {isAdmin ? 'Панель' : 'Адмін'}
          </button>
          <button type="button" className="cart-btn" onClick={onCartOpen} aria-label={`Кошик, позицій: ${cartCount}`}>
            <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M5 8h14l-1.2 11.2a2 2 0 0 1-2 1.8H8.2a2 2 0 0 1-2-1.8L5 8z" fill="none" stroke="currentColor" strokeWidth="1.8" /><path d="M9 8V6a3 3 0 0 1 6 0v2" fill="none" stroke="currentColor" strokeWidth="1.8" /></svg>
            <span className="cart-label">Кошик</span>
            <span className="cart-count" aria-hidden="true">{cartCount}</span>
          </button>
          <button
            type="button"
            className="icon-btn icon-btn-dark burger"
            aria-expanded={menuOpen}
            aria-controls="site-nav"
            aria-label={menuOpen ? 'Закрити меню' : 'Відкрити меню'}
            onClick={() => setMenuOpen((open) => !open)}
          >
            <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
              {menuOpen
                ? <path d="M6 6l12 12M18 6L6 18" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                : <path d="M4 7h16M4 12h16M4 17h16" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />}
            </svg>
          </button>
        </div>
      </div>
    </header>
  );
}
