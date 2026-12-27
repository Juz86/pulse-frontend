import React from 'react';
import { Campaign, Check, CheckDouble, ChevronDown, Clock, ErrorIcon, Lightbulb, Message, Shield, Sparkles, StarFilled } from '../components/Icons';
import MessageBubbleActions from './MessageBubbleActions';
import { formatTime } from '../utils';
import { getMessageDisplayText } from '../lib/e2ee/messageModel';
import { parseForwardedAnnouncement } from '../lib/forwardedAnnouncement';

const FORWARDED_ANNOUNCEMENT_TYPES = {
  tip: { label: 'Tip', Icon: Lightbulb },
  veiligheid: { label: 'Veiligheidstip', Icon: Shield },
  storing: { label: 'Storing', Icon: ErrorIcon },
  update: { label: 'Update van Pulse', Icon: Sparkles },
  feature: { label: 'Nieuwe feature', Icon: Campaign },
  nieuws: { label: 'Nieuws', Icon: Message },
  aankondiging: { label: 'Aankondiging', Icon: Campaign },
};

export default function TextMessageCard({
  msg,
  isOwn,
  isStarred = false,
  isFocused,
  renderedContent,
  status,
  receiptSummaryLabel,
  onRetry,
  onReact,
  onShowContextMenu,
  onOpenReactionPicker,
  reactionPickerOpen,
  onCloseReactionPicker,
}) {
  const forwardedAnnouncement = parseForwardedAnnouncement(msg.text);
  const announcementMeta = forwardedAnnouncement
    ? (FORWARDED_ANNOUNCEMENT_TYPES[forwardedAnnouncement.type] || FORWARDED_ANNOUNCEMENT_TYPES.aankondiging)
    : null;
  const AnnouncementIcon = announcementMeta?.Icon || Campaign;

  const renderStatus = () => (
    <span className="msg-time">
      {isStarred && <span className="msg-starred-indicator" role="img" aria-label="Gemarkeerd met ster"><StarFilled size={12} aria-hidden="true" /></span>}
      {formatTime(msg.createdAt)}
      {isOwn && status && (
        status.failed
          ? (
            <button
              type="button"
              className="msg-ticks failed"
              onClick={onRetry}
              title="Opnieuw versturen"
              aria-label="Bericht niet verzonden, probeer opnieuw"
            >
              <span className="sr-only">Niet verzonden.</span>
              <span aria-hidden="true"><ErrorIcon size={12} /></span>
            </button>
          ) : (
            <span className={`msg-ticks${status.read ? ' read' : ''}`} aria-label={`Bericht ${status.label}`}>
              <span className="sr-only">{status.label}</span>
              {status.icon === 'clock'
                ? <span className={msg._retrying ? 'msg-clock-spin' : ''} aria-hidden="true"><Clock size={11} /></span>
                : status.icon === 'double'
                  ? <span aria-hidden="true"><CheckDouble size={11} /></span>
                  : <span aria-hidden="true"><Check size={11} /></span>}
            </span>
          )
      )}
    </span>
  );

  function handleMenuClick(event) {
    event.stopPropagation();
    onShowContextMenu({
      clientX: event.clientX,
      clientY: event.clientY,
      preventDefault: () => event.preventDefault(),
      stopPropagation: () => event.stopPropagation(),
      anchorRect: event.currentTarget.closest('.msg-bubble')?.getBoundingClientRect(),
    });
  }

  return (
    <div className={`msg-bubble-wrap${msg.replyTo ? ' has-reply' : ''}`}>
      {msg.replyTo && (
        <div className="msg-reply-quote" aria-label={`Antwoord op bericht van ${msg.replyTo.senderName}`}>
          <span className="msg-reply-name">{msg.replyTo.senderName}</span>
          <span className="msg-reply-text">{getMessageDisplayText(msg.replyTo)}</span>
        </div>
      )}
      <div
        className="msg-bubble"
        tabIndex={-1}
        style={isFocused ? { outline: '2px solid #f59e0b', outlineOffset: '2px' } : {}}
        onClick={(event) => {
          if (window.matchMedia?.('(hover: none), (pointer: coarse)').matches) {
            event.currentTarget.focus();
          }
        }}
      >
        <button
          type="button"
          className="msg-bubble-menu-btn"
          aria-label="Berichtopties"
          onClick={handleMenuClick}
        >
          <ChevronDown size={16} aria-hidden="true" />
        </button>
        {forwardedAnnouncement && announcementMeta ? (
          <article className="forwarded-announcement-card" aria-label={`Doorgestuurd van Pulse: ${forwardedAnnouncement.title}`}>
            <div className="forwarded-announcement-source"><Campaign size={15} aria-hidden="true" />Doorgestuurd van Pulse</div>
            {forwardedAnnouncement.imageUrl && <img src={forwardedAnnouncement.imageUrl} alt="Illustratie bij doorgestuurde Pulse-aankondiging" />}
            <span className={`forwarded-announcement-type forwarded-announcement-type--${forwardedAnnouncement.type}`}><AnnouncementIcon size={14} aria-hidden="true" />{announcementMeta.label}</span>
            <strong>{forwardedAnnouncement.title}</strong>
            <p>{forwardedAnnouncement.body}</p>
            <footer>{renderStatus()}</footer>
          </article>
        ) : (
          <span className="msg-bubble-text">
            {renderedContent}
            {msg.editedAt && <span className="msg-edited" aria-label="Bewerkt"><span aria-hidden="true">(bewerkt)</span></span>}
            {renderStatus()}
          </span>
        )}
      </div>
      {receiptSummaryLabel && (
        <div
          className="msg-group-receipt-summary"
          style={{
            marginTop: 4,
            fontSize: 11,
            color: isOwn ? 'rgba(255,255,255,.62)' : 'var(--text3)',
            textAlign: isOwn ? 'right' : 'left',
          }}
        >
          {receiptSummaryLabel}
        </div>
      )}
      <MessageBubbleActions
        onReact={onReact}
        isOpen={reactionPickerOpen}
        onOpen={onOpenReactionPicker}
        onClose={onCloseReactionPicker}
        isOwn={isOwn}
      />
    </div>
  );
}
