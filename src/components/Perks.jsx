// Три різні за змістом блоки: акція, бонуси і QR для столиків.
export default function Perks({ loyaltyPoints, onQuizOpen }) {
  const progress = loyaltyPoints % 100;
  const qrUrl = `https://api.qrserver.com/v1/create-qr-code/?size=160x160&margin=0&data=${encodeURIComponent(window.location.origin)}`;

  return (
    <section className="perks" aria-label="Пропозиції">
      <div className="perk perk-offer">
        <h2>Перше замовлення на 50 грн дешевше</h2>
        <p>Введіть код <strong className="code">WELCOME50</strong> у кошику.</p>
        <button type="button" className="ghost-btn ghost-btn-light" onClick={onQuizOpen}>Не знаєте, що взяти? Підберемо</button>
      </div>

      <div className="perk perk-loyalty">
        <h2>Coffee Club</h2>
        <p className="points"><strong>{loyaltyPoints}</strong> балів</p>
        <div className="meter" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={progress} aria-label="Прогрес до безкоштовної кави">
          <span style={{ width: `${progress}%` }} />
        </div>
        <p className="muted">Ще {100 - progress} балів до безкоштовної кави. 1 бал за кожну гривню. Бали зберігаються в цьому браузері.</p>
      </div>

      <div className="perk perk-qr">
        <img src={qrUrl} alt="QR-код з посиланням на меню Coffee Time" width="120" height="120" loading="lazy" />
        <div>
          <h2>Меню на столику</h2>
          <p className="muted">Скануйте код, щоб замовити зі смартфона, не стоячи в черзі.</p>
        </div>
      </div>
    </section>
  );
}
