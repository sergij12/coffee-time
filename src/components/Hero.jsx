import { cafe, heroSizes, images, srcSet } from '../data/cafe';
import { formatPrice } from '../lib/format';

function todayHours() {
  const day = new Date().getDay();
  return day === 0 || day === 6 ? cafe.hours[1].time : cafe.hours[0].time;
}

// Головний акцент сторінки — «дошка дня»: фетрова letterboard, як на стіні кав'ярні.
export default function Hero({ board, onQuizOpen }) {
  return (
    <section className="hero" id="home" aria-labelledby="hero-title">
      <div className="hero-copy">
        <h1 id="hero-title">Кава, заради якої варто прокинутись</h1>
        <p className="hero-lead">
          Обсмажуємо зерно самі й варимо його так, як любите ви. Заберіть по дорозі
          або замовте доставку додому.
        </p>
        <div className="hero-actions">
          <a href="#menu" className="primary-btn">Обрати каву</a>
          <button type="button" className="ghost-btn" onClick={onQuizOpen}>Підібрати за 3 питання</button>
        </div>
        <p className="hero-hours">
          <span className="dot" aria-hidden="true" />
          Сьогодні працюємо {todayHours()}, {cafe.address}
        </p>
      </div>

      <div className="hero-visual">
        <img
          src={images.hero}
          srcSet={srcSet(images.hero, [480, 800, 1200])}
          sizes={heroSizes}
          alt="Бариста наливає молоко в капучино"
          width="1200"
          height="960"
          fetchpriority="high"
        />
        <div className="letterboard" aria-label="Дошка дня">
          <p className="letterboard-title">Сьогодні на дошці</p>
          <ul>
            {board.map((item) => (
              <li key={item.id}>
                <span>{item.title}</span>
                <span>{formatPrice(item.price)}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}
