import React, { useEffect, useRef, useState } from 'react';
import { PulseBackArrow } from './Icons';
import PulseIconButton from './PulseIconButton';
import useSwipeBack from '../hooks/useSwipeBack';

export function ProfilePageShell({
  panelRef,
  titleId,
  title,
  description,
  hideTitle = false,
  onBack,
  backLabel = 'Terug',
  headerAction = null,
  hero = null,
  scrollContent = false,
  navigationVariant = 'page',
  children,
  className = 'chat-side-panel contact-profile-panel',
  panelProps = {},
}) {
  const fallbackPanelRef = useRef(null);
  const rootRef = panelRef || fallbackPanelRef;
  const [isClosing, setIsClosing] = useState(false);
  const exitTimerRef = useRef(null);

  useEffect(() => () => {
    window.clearTimeout(exitTimerRef.current);
  }, []);

  const handleBack = () => {
    if (!onBack || isClosing) return;
    if (navigationVariant !== 'page') {
      onBack();
      return;
    }

    setIsClosing(true);
    exitTimerRef.current = window.setTimeout(() => {
      // De bestemmingspagina weet hierdoor dat hij van links moet terugkomen.
      document.documentElement.classList.add('pulse-navigation-back-transition');
      onBack();
      window.setTimeout(() => {
        document.documentElement.classList.remove('pulse-navigation-back-transition');
      }, 320);
    }, 200);
  };

  useSwipeBack(rootRef, handleBack);

  return (
    <aside
      ref={rootRef}
      className={`${className}${scrollContent ? ' profile-page-shell--scroll' : ''} pulse-navigation pulse-navigation--${navigationVariant}${isClosing ? ' is-closing' : ''}`}
      aria-labelledby={hideTitle ? undefined : titleId}
      aria-label={hideTitle ? title : undefined}
      aria-describedby={`${titleId}-description`}
      {...panelProps}
    >
      <div className="contact-profile-topbar">
        <PulseIconButton
          Icon={PulseBackArrow}
          className="contact-profile-nav-btn"
          label={backLabel}
          title="Terug"
          onClick={handleBack}
        />
        {!hideTitle && <h2 id={titleId} className="contact-profile-heading">{title}</h2>}
        {headerAction || <span className="contact-profile-topbar-spacer" aria-hidden="true" />}
      </div>
      <p id={`${titleId}-description`} className="sr-only">{description}</p>
      {scrollContent ? (
        <div className="profile-page-scroll-content">
          {hero}
          {children}
        </div>
      ) : (
        <>
          {hero}
          {children}
        </>
      )}
    </aside>
  );
}

export function ProfilePageHero({
  avatar,
  name,
  nameEditor = null,
  subtitle = null,
  belowSubtitle = null,
  status = null,
  className = 'contact-profile-hero',
  children = null,
}) {
  return (
    <div className={className}>
      {avatar ? <div className="contact-profile-avatar-shell">{avatar}</div> : null}
      {(name || subtitle || belowSubtitle || status) ? (
        <div className="contact-profile-hero-copy">
          {nameEditor || (name ? <div className="contact-profile-name">{name}</div> : null)}
          {subtitle ? <div className="contact-profile-subtitle">{subtitle}</div> : null}
          {belowSubtitle}
          {status}
        </div>
      ) : null}
      {children}
    </div>
  );
}
