import { heroSizes, images, srcSet } from '../data/cafe';

export default function About() {
  return (
    <section className="about" id="about" aria-labelledby="about-title">
      <img src={images.about} srcSet={srcSet(images.about, [480, 800, 1200])} sizes={heroSizes} decoding="async" alt="Барна стійка Coffee Time з кавомолками і полицями зерна" width="1200" height="960" loading="lazy" />
      <div className="about-copy">
        <h2 id="about-title">Власна обсмажка і місце, де хочеться лишитися</h2>
        <p>
          Coffee Time — це якісна кава, авторські рецепти і затишний простір для роботи та відпочинку. Ми обсмажуємо зерно самі, тож знаємо кожну партію, яка потрапляє у вашу чашку, і швидко доставляємо замовлення додому.
        </p>
        <dl className="facts">
          <div><dt>12 років</dt><dd>варимо каву для міста</dd></div>
          <div><dt>1200+</dt><dd>чашок щотижня</dd></div>
          <div><dt>4,9 з 5</dt><dd>середня оцінка гостей</dd></div>
        </dl>
      </div>
    </section>
  );
}
