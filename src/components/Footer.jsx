import { cafe } from '../data/cafe';

export default function Footer() {
  return (
    <footer className="footer">
      <div className="footer-inner">
        <p className="footer-brand">Coffee Time</p>
        <p>{cafe.address}</p>
        <p><a href={`tel:${cafe.phoneHref}`}>{cafe.phone}</a></p>
        <p><a href={cafe.instagram} target="_blank" rel="noopener noreferrer">Instagram</a></p>
        <p className="muted">© {new Date().getFullYear()} Coffee Time</p>
      </div>
    </footer>
  );
}
