import { ArrowLeft, Check, Search } from './Icons';

export default function PulseSystemProfile({ onClose, onSearch }) {
  return (
    <section className="pulse-system-profile" aria-label="Account van Pulse">
      <header className="pulse-system-profile-header">
        <button type="button" className="pulse-system-profile-back" onClick={onClose} aria-label="Terug naar officiële Pulse-chat"><ArrowLeft size={34} /></button>
        <h1>Account</h1>
      </header>
      <div className="pulse-system-profile-content">
        <img className="pulse-system-profile-avatar pulse-system-brand-logo" src="/logo192.png" alt="" aria-hidden="true" />
        <h2>Pulse <span className="pulse-system-verified pulse-system-verified--blue" aria-label="Geverifieerd"><Check size={17} /></span></h2>
        <p className="pulse-system-profile-subtitle">Officieel account van Pulse</p>
        <button type="button" className="pulse-system-profile-search" onClick={onSearch} aria-label="Zoek in officiële Pulse-aankondigingen"><Search size={38} /></button>
        <span className="pulse-system-profile-search-label">Zoek</span>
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
