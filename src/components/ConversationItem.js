// src/components/ConversationItem.js
import React from 'react';
import { Campaign, Check, ErrorIcon, Lightbulb, Message, Pin, MoreHoriz, Phone, PhoneEnd, PhoneMissed, PhoneOutgoing, Shield, Sparkles, Video } from '../components/Icons';
import { buildConversationPreviewPresentation } from '../lib/e2ee/conversationSummaries';
import UserAvatar from '../components/UserAvatar';
import { formatConversationListTime } from '../utils';

function ConversationItemBase({
  conv,
  isActive,
  actionSelected,
  otherUid,
  isOnline,
  isInactive,
  unread,
  manuallyUnread,
  typingName,
  draftPreview,
  isPinned,
  activeNativeCall,
  currentUid,
  selectionMode,
  isSelected,
  isSwipedOpen,
  onRequestSwipeOpen,
  onRequestSwipeClose,
  onToggleSelect,
  onOpen,
  onCallBack,
  onSwipeMoreActions,
  onLongPress,
}) {
  const SWIPE_ACTION_WIDTH = 92;
  const SWIPE_OPEN_THRESHOLD = 42;
  const SWIPE_CLOSE_THRESHOLD = 28;
  const [swipeOffset, setSwipeOffset] = React.useState(0);
  const longPressTimer = React.useRef(null);
  React.useEffect(() => () => clearTimeout(longPressTimer.current), []);
  const pointerStateRef = React.useRef({
    active: false,
    pointerId: null,
    startX: 0,
    startY: 0,
    startOffset: 0,
    dragging: false,
    lockAxis: null,
    moved: false,
  });
  const conversationPreview = buildConversationPreviewPresentation(conv, { currentUid });
  const isPulseSystem = conv.isPulseSystem === true;
  const canCallBack = !selectionMode
    && !activeNativeCall
    && !conv.isGroup
    && conversationPreview.isCallSummary
    && conversationPreview.callKind === 'missed_incoming';
  const handleKeyDown = (event) => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      onOpen();
    }
  };

  const handleOpen = () => {
    if (pointerStateRef.current.moved) {
      pointerStateRef.current.moved = false;
      return;
    }
    if (isSwipedOpen) {
      onRequestSwipeClose?.();
      return;
    }
    if (selectionMode) {
      onToggleSelect?.(conv.id);
      return;
    }
    onOpen();
  };

  React.useEffect(() => {
    if (selectionMode && isSwipedOpen) onRequestSwipeClose?.();
  }, [selectionMode, isSwipedOpen, onRequestSwipeClose]);

  React.useEffect(() => {
    setSwipeOffset(isSwipedOpen ? -SWIPE_ACTION_WIDTH : 0);
  }, [isSwipedOpen]);

  const onPointerDown = (event) => {
    if (selectionMode || event.target.closest('button, input, a')) return;
    clearTimeout(longPressTimer.current);
    pointerStateRef.current = {
      active: true,
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      startOffset: swipeOffset,
      dragging: false,
      lockAxis: null,
      moved: false,
    };
    if (event.pointerType !== 'mouse') longPressTimer.current = setTimeout(() => {
      if (!pointerStateRef.current.active) return;
      pointerStateRef.current.moved = true;
      pointerStateRef.current.active = false;
      onRequestSwipeClose?.();
      onLongPress?.();
    }, 500);
  };

  const onPointerMove = (event) => {
    const state = pointerStateRef.current;
    if (!state.active || state.pointerId !== event.pointerId) return;
    const dx = event.clientX - state.startX;
    const dy = event.clientY - state.startY;
    if (!state.lockAxis) {
      const absX = Math.abs(dx);
      const absY = Math.abs(dy);
      if (absX < 8 && absY < 8) return;
      clearTimeout(longPressTimer.current);
      state.lockAxis = absX > absY ? 'x' : 'y';
    }
    if (state.lockAxis !== 'x') return;
    state.dragging = true;
    state.moved = true;
    const next = Math.max(-SWIPE_ACTION_WIDTH, Math.min(0, state.startOffset + dx));
    setSwipeOffset(next);
  };

  const closeSwipe = () => {
    onRequestSwipeClose?.();
  };

  const onPointerUp = (event) => {
    clearTimeout(longPressTimer.current);
    const state = pointerStateRef.current;
    if (!state.active || state.pointerId !== event.pointerId) return;
    pointerStateRef.current.active = false;
    if (!state.dragging) return;
    const shouldOpen = swipeOffset <= -SWIPE_OPEN_THRESHOLD || (isSwipedOpen && swipeOffset <= -SWIPE_CLOSE_THRESHOLD);
    if (shouldOpen) {
      onRequestSwipeOpen?.();
    } else {
      closeSwipe();
    }
    pointerStateRef.current.moved = true;
  };

  const onPointerCancel = (event) => {
    clearTimeout(longPressTimer.current);
    const state = pointerStateRef.current;
    if (!state.active || state.pointerId !== event.pointerId) return;
    pointerStateRef.current.active = false;
    if (!isSwipedOpen) setSwipeOffset(0);
  };

  if (isPulseSystem) {
    const AnnouncementIcon = ({ feature: Campaign, veiligheid: Shield, update: Sparkles, nieuws: Message, tip: Lightbulb, storing: ErrorIcon })[conv.announcementType] || Shield;
    return (
      <button
        type="button"
        className={`conv-item conv-item--pulse-system ${isActive ? 'active' : ''}`}
        aria-label="Open officiële Pulse-aankondigingen"
        onClick={onOpen}
      >
        <img className="pulse-system-avatar pulse-system-brand-logo" src="/logo192.png" alt="" aria-hidden="true" />
        <span className="conv-info">
          <span className="conv-name-row">
            <span className="conv-name">Pulse <span className="pulse-system-verified pulse-system-verified--blue" aria-label="Geverifieerd"><Check size={11} /></span></span>
            {(conv.updatedAt || conv.lastMessageAt) && (
              <span className="conv-meta"><span className="conv-meta-time">{formatConversationListTime(conv.updatedAt || conv.lastMessageAt)}</span></span>
            )}
          </span>
          <span className="conv-preview conv-preview--pulse-system">
            <AnnouncementIcon size={15} aria-hidden="true" />
            <span className="conv-preview-text">{conv.lastMessage || 'Officiële aankondigingen'}</span>
          </span>
        </span>
      </button>
    );
  }

  return (
    <div
      className={`conv-item-swipe-shell ${isSwipedOpen ? 'swiped-open' : ''}`}
    >
      <div className="conv-item-swipe-actions" aria-hidden={!isSwipedOpen}>
        <button
          type="button"
          className="conv-swipe-action-btn conv-swipe-more-btn"
          aria-label={`Meer acties voor ${conv.name}`}
          onPointerDown={(e) => e.stopPropagation()}
          onClick={(e) => {
            e.stopPropagation();
            closeSwipe();
            onSwipeMoreActions?.();
          }}
        >
          <MoreHoriz size={20} aria-hidden="true" />
        </button>
      </div>
      <div
      className={`conv-item ${isActive ? 'active' : ''}${actionSelected ? ' conv-item--action-selected' : ''}`}
      role="button"
      tabIndex={0}
      aria-pressed={isActive || actionSelected}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerCancel}
      onClick={handleOpen}
      onKeyDown={handleKeyDown}
      style={{ transform: `translateX(${swipeOffset}px)` }}
    >
      {selectionMode && (
        <label
          style={{ display: 'flex', alignItems: 'center', marginRight: 10 }}
          onClick={(e) => e.stopPropagation()}
        >
          <input
            type="checkbox"
            checked={!!isSelected}
            onChange={() => onToggleSelect?.(conv.id)}
            aria-label={`${conv.name} selecteren`}
          />
        </label>
      )}
      <div className="avatar-wrap">
        <UserAvatar photoURL={conv.photoURL || null} displayName={conv.name || conv.id} decorative />
        {isOnline && <span className={`online-dot${isInactive ? ' inactive' : ''}`} aria-hidden="true" />}
      </div>
      <div className="conv-info">
        <div className="conv-name-row">
          <div className="conv-name">
            {conv.name}
            {isPinned && <span aria-hidden="true"><Pin size={11} style={{ color: 'var(--accent,#7c3aed)', flexShrink: 0, opacity: 0.7 }} /></span>}
          </div>
          <div className="conv-meta">
            {(conv.updatedAt || conv.lastMessageAt) && (
              <span className="conv-meta-time">{formatConversationListTime(conv.updatedAt || conv.lastMessageAt)}</span>
            )}
            {manuallyUnread && (
              <span className="unread-badge unread-badge--marked" aria-label="Gemarkeerd als ongelezen" />
            )}
            {!canCallBack && !manuallyUnread && unread > 0 && (
              <span className="unread-badge" aria-label={`${unread} ongelezen ${unread === 1 ? 'bericht' : 'berichten'}`}>{unread}</span>
            )}
            {canCallBack && (
              <button
                type="button"
                className="conv-call-back-btn"
                aria-label={`${conv.name} terugbellen`}
                onPointerDown={(event) => event.stopPropagation()}
                onClick={(event) => {
                  event.stopPropagation();
                  onCallBack?.(conversationPreview.isVideoCall ? 'video' : 'audio');
                }}
              >
                {conversationPreview.isVideoCall
                  ? <Video size={16} aria-hidden="true" />
                  : <Phone size={15} aria-hidden="true" />}
                <span>Bel terug</span>
              </button>
            )}
          </div>
        </div>
        <div className="conv-preview">
          {activeNativeCall ? (
            <span className="conv-active-call-preview" aria-label={`Actief ${String(activeNativeCall.mediaType).toUpperCase() === 'VIDEO' ? 'videogesprek' : 'gesprek'}`}>
              {String(activeNativeCall.mediaType).toUpperCase() === 'VIDEO'
                ? <Video className="conv-call-preview-icon" aria-hidden="true" />
                : <PhoneOutgoing className="conv-call-preview-icon" aria-hidden="true" />}
              <span> {String(activeNativeCall.mediaType).toUpperCase() === 'VIDEO' ? 'Videogesprek' : 'Gesprek'} · In oproep</span>
            </span>
          ) : draftPreview ? (
            <span className="conv-draft-preview" aria-label={`Concept: ${draftPreview}`}>
              <span className="conv-draft-label">Concept:</span>
              <span className="conv-preview-text">{draftPreview}</span>
            </span>
          ) : typingName ? (
            <span className="conv-typing-pill" aria-label={`${typingName} typt`}>
              <span className="conv-typing-dots" aria-hidden="true">
                <span />
                <span />
                <span />
              </span>
            </span>
          ) : (
            <>
              {conversationPreview.isCallSummary && (
                conversationPreview.isVideoCall
                  ? <Video className={`conv-call-preview-icon${conversationPreview.callKind === 'missed_incoming' || conversationPreview.callKind?.endsWith('_declined') ? ' conv-call-preview-icon--negative' : ''}`} aria-hidden="true" />
                  : conversationPreview.callKind === 'missed_incoming'
                  ? <PhoneMissed className="conv-call-preview-icon conv-call-preview-icon--negative" aria-hidden="true" />
                  : conversationPreview.callKind?.endsWith('_declined')
                    ? <PhoneEnd className="conv-call-preview-icon conv-call-preview-icon--negative" aria-hidden="true" />
                    : <PhoneOutgoing className="conv-call-preview-icon" aria-hidden="true" />
              )}
              <span className="conv-preview-text">
                {conversationPreview.previewText || conv.lastMessage || 'Start een gesprek…'}
              </span>
              {conversationPreview.showRemoteAttachmentBadge && (
                <>
                  <span
                    style={{
                      marginLeft: 8,
                      fontSize: 10,
                      fontWeight: 700,
                      letterSpacing: '.04em',
                      textTransform: 'uppercase',
                      color: 'var(--accent)',
                      opacity: 0.9,
                    }}
                  >
                    {conversationPreview.storageShortLabel}
                  </span>
                  {conversationPreview.mimeLabel && (
                    <span
                      style={{
                        marginLeft: 6,
                        fontSize: 10,
                        color: 'var(--text3)',
                        opacity: 0.9,
                      }}
                    >
                      {conversationPreview.mimeLabel}
                    </span>
                  )}
                  {conversationPreview.strategyHintLabel && (
                    <span
                      style={{
                        marginLeft: 6,
                        fontSize: 10,
                        color: 'var(--text3)',
                        opacity: 0.9,
                      }}
                    >
                      {conversationPreview.strategyHintLabel}
                    </span>
                  )}
                  {conversationPreview.availabilityHintLabel && (
                    <span
                      style={{
                        marginLeft: 6,
                        fontSize: 10,
                        color: 'var(--text3)',
                        opacity: 0.82,
                      }}
                    >
                      {conversationPreview.availabilityHintLabel}
                    </span>
                  )}
                  {(conversationPreview.storageDetail || conversationPreview.keyContractDetail) && (
                    <span
                      style={{
                        marginLeft: 6,
                        fontSize: 10,
                        color: 'var(--text3)',
                        opacity: 0.82,
                      }}
                      title={[conversationPreview.storageDetail, conversationPreview.keyContractDetail].filter(Boolean).join(' · ')}
                    >
                      {conversationPreview.keyContractDetail ? 'key-contract' : 'envelope'}
                    </span>
                  )}
                </>
              )}
            </>
          )}
        </div>
      </div>
      </div>
    </div>
  );
}

const ConversationItem = React.memo(ConversationItemBase, (prev, next) =>
  prev.conv.id          === next.conv.id          &&
  prev.conv.lastMessage === next.conv.lastMessage  &&
  prev.conv.lastMessageType === next.conv.lastMessageType &&
  prev.conv.lastCallEvent?.sessionId === next.conv.lastCallEvent?.sessionId &&
  prev.conv.lastAttachmentTransfer === next.conv.lastAttachmentTransfer &&
  prev.conv.lastAttachmentStrategyKey === next.conv.lastAttachmentStrategyKey &&
  prev.conv.lastAttachmentEncoding === next.conv.lastAttachmentEncoding &&
  prev.conv.lastAttachmentEnvelopeKind === next.conv.lastAttachmentEnvelopeKind &&
  prev.conv.lastAttachmentName === next.conv.lastAttachmentName &&
  prev.conv.lastAttachmentOriginalMimeType === next.conv.lastAttachmentOriginalMimeType &&
  prev.conv.lastAttachmentExpectedPayloadSha256 === next.conv.lastAttachmentExpectedPayloadSha256 &&
  prev.conv.lastAttachmentMediaKeyId === next.conv.lastAttachmentMediaKeyId &&
  prev.conv.lastAttachmentKeyWrapAlg === next.conv.lastAttachmentKeyWrapAlg &&
  prev.conv.lastAttachmentWrappedMediaKeyDigest === next.conv.lastAttachmentWrappedMediaKeyDigest &&
  prev.conv.updatedAt   === next.conv.updatedAt    &&
  prev.conv.lastMessageAt === next.conv.lastMessageAt &&
  prev.conv.lastReactionMessageId === next.conv.lastReactionMessageId &&
  prev.conv.lastReactionEmoji === next.conv.lastReactionEmoji &&
  prev.conv.lastReactionReactorId === next.conv.lastReactionReactorId &&
  prev.conv.photoURL    === next.conv.photoURL     &&
  prev.isActive         === next.isActive          &&
  prev.isOnline         === next.isOnline          &&
  prev.isInactive       === next.isInactive        &&
  prev.unread           === next.unread            &&
  prev.manuallyUnread   === next.manuallyUnread    &&
  prev.typingName       === next.typingName        &&
  prev.draftPreview     === next.draftPreview      &&
  prev.isPinned         === next.isPinned          &&
  prev.activeNativeCall?.sessionId === next.activeNativeCall?.sessionId &&
  prev.currentUid       === next.currentUid        &&
  prev.isSwipedOpen     === next.isSwipedOpen      &&
  prev.selectionMode    === next.selectionMode     &&
  prev.isSelected       === next.isSelected
);

export default ConversationItem;
