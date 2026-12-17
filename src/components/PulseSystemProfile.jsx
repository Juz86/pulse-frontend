import { PulseBackArrow, Check, InfoIcon } from './Icons';
import usePageCloseAnimation from '../hooks/usePageCloseAnimation';

export default function PulseSystemProfile({ onClose, onSearch }) {
  const { isClosing, closePage } = usePageCloseAnimation(onClose);
  return (
    <section className={`pulse-system-profile pulse-navigation pulse-navigation--page${isClosing ? ' is-closing' : ''}`} aria-label="Account van Pulse">
      <header className="pulse-system-profile-header">
        <button type="button" className="pulse-system-profile-back" onClick={closePage} aria-label="Terug naar officiële Pulse-chat"><PulseBackArrow size={24} /></button>
        <div className="pulse-system-hero-profile pulse-system-profile-header-copy">
          <img className="pulse-system-header-avatar pulse-system-header-avatar--hero pulse-system-brand-logo" src="/logo192.png" alt="" aria-hidden="true" />
          <span className="pulse-system-header-copy pulse-system-header-copy--hero"><strong>Pulse <span className="pulse-system-verified pulse-system-verified--blue" aria-label="Geverifieerd"><Check size={12} /></span></strong><span>Officieel account van Pulse</span></span>
        </div>
        <button type="button" className="pulse-system-hero-info" onClick={onSearch} aria-label="Zoek in officiële Pulse-aankondigingen"><InfoIcon size={25} /></button>
      </header>
      <div className="pulse-system-profile-content">
        <article className="pulse-system-profile-card">
          <p>Hallo! Welkom bij deze officiële chat van Pulse.</p>
          <p>Hier ontvang je tips, zie je aankondigingen en lees je alles over de nieuwste functies, rechtstreeks van ons.</p>
          <p>Officiële chats van Pulse bevatten altijd een blauwe geverifieerde badge. We vragen je nooit om je persoonsgegevens.</p>
          <a href="https://pulse-messenger.com/" target="_blank" rel="noreferrer">https://pulse-messenger.com/</a>
        </article>
      </div>
    </section>
  );
}
