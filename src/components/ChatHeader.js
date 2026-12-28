// src/components/ChatHeader.js
import React, { useLayoutEffect, useMemo, useRef } from 'react';
import { PulseBackArrow, Phone, Video } from '../components/Icons';
import PulseIconButton from '../components/PulseIconButton';
import {
  getServiceTransportFallbackBannerState,
  E2EE_TRANSPORT,
} from '../lib/e2ee/config';
import UserAvatar from '../components/UserAvatar';

const ChatHeader = React.memo(function ChatHeader({
  activeConv,
  onlineUsers,
  inactiveUsers,
  unreadCounts,
  onBack,
  onShowGroupInfo,
  onShowContactProfile,
  setRenameValue,
  getConvName,
  getOtherUid,
  getConvPhoto,
  getContactNickname,
  serviceTransportReady,
  conversationMuted = false,
  onToggleConversationMute,
  onEnterMessageSelection,
  messageSelectionMode = false,
  onShowStarredMsgs,
  onLeaveGroup,
  callLaunchPending = false,
  audioCallingAvailable = false,
  videoCallingAvailable = false,
  onStartAudioCall,
  onStartVideoCall,
  onSelectGroupCall,
  groupCallPicker,
  groupCallMenu,
  onClearChat,
  onDeleteChat,
}) {
  const headerRef = useRef(null);
  useLayoutEffect(() => {
    const header = headerRef.current;
    const container = header?.closest('.chat-main');
    if (!header || !container) return undefined;
    const updateHeight = () => container.style.setProperty('--chat-floating-header-height', `${header.getBoundingClientRect().height}px`);
    updateHeight();
    const observer = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(updateHeight) : null;
    observer?.observe(header);
    window.addEventListener('resize', updateHeight);
    return () => {
      observer?.disconnect();
      window.removeEventListener('resize', updateHeight);
      container.style.removeProperty('--chat-floating-header-height');
    };
  }, []);
  const otherUid  = getOtherUid(activeConv);
  const isOnline  = otherUid && onlineUsers.has(otherUid);
  const isActive  = isOnline && !inactiveUsers.has(otherUid);

  const totalUnread = useMemo(() =>
    Object.entries(unreadCounts)
      .filter(([id]) => id !== activeConv?.id)
      .reduce((sum, [, n]) => sum + n, 0),
    [unreadCounts, activeConv?.id]
  );

  const serviceFallbackBannerState = getServiceTransportFallbackBannerState({
    transport: E2EE_TRANSPORT,
    serviceTransportReady,
  });

  function openContactProfile() {
    if (!activeConv.isGroup) {
      setRenameValue(getContactNickname(otherUid) || getConvName(activeConv));
      onShowContactProfile();
    }
  }

  function openHeaderDetails() {
    if (activeConv.isGroup) {
      onShowGroupInfo?.();
      return;
    }
    openContactProfile();
  }

  function handleProfileKeyDown(event) {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      openHeaderDetails();
    }
  }

  return (
    <>
      <div className="chat-header" ref={headerRef}>
        <PulseIconButton
          Icon={PulseBackArrow}
          className="chat-header-back-btn"
          label={totalUnread > 0 ? `Terug, ${totalUnread} ongelezen ${totalUnread === 1 ? 'bericht' : 'berichten'} in andere gesprekken` : 'Terug'}
          title="Terug"
          onClick={onBack}
          style={{ position: 'relative' }}
        >
          {totalUnread > 0 && (
            <span aria-hidden="true" className="chat-header-back-badge">
              {totalUnread > 99 ? '99+' : totalUnread}
            </span>
          )}
        </PulseIconButton>

        <div
          className="chat-header-contact"
          role="button"
          tabIndex={0}
          aria-label={activeConv.isGroup ? `Open groepsinfo van ${getConvName(activeConv)}` : `Open profiel van ${getConvName(activeConv)}`}
          onClick={openHeaderDetails}
          onKeyDown={handleProfileKeyDown}
        >
          <div className="chat-header-avatar-wrap">
            <UserAvatar photoURL={getConvPhoto(activeConv)} displayName={getConvName(activeConv)} className="sm chat-header-avatar" decorative />
            {isOnline && <span className={`online-dot${inactiveUsers.has(otherUid) ? ' inactive' : ''}`} aria-hidden="true" />}
          </div>
          <div className="chat-header-copy">
            <div className="chat-header-name">{getConvName(activeConv)}</div>
            {isOnline ? <div className={isActive ? 'sr-only' : 'chat-header-online'}>{isActive ? 'Online' : 'Afwezig'}</div> : null}
          </div>
        </div>

        <div className="chat-header-actions">
          <PulseIconButton
            Icon={Video}
            variant="primary"
            className="chat-header-action-btn chat-header-menu-btn"
            label={activeConv.isGroup ? 'Videobel een groepslid' : `Videobel ${getConvName(activeConv)}`}
            aria-haspopup={activeConv.isGroup ? 'dialog' : undefined}
            aria-expanded={activeConv.isGroup ? groupCallPicker?.mediaType === 'video' : undefined}
            title="Videobellen"
            disabled={callLaunchPending || !videoCallingAvailable}
            onClick={activeConv.isGroup ? () => onSelectGroupCall?.('video') : onStartVideoCall}
          />
          <PulseIconButton
            Icon={Phone}
            variant="primary"
            className="chat-header-action-btn chat-header-menu-btn"
            label={activeConv.isGroup ? 'Bel een groepslid' : `Bel ${getConvName(activeConv)}`}
            aria-haspopup={activeConv.isGroup ? 'dialog' : undefined}
            aria-expanded={activeConv.isGroup ? groupCallPicker?.mediaType === 'audio' : undefined}
            title="Bellen"
            disabled={callLaunchPending || !audioCallingAvailable}
            onClick={activeConv.isGroup ? () => onSelectGroupCall?.('audio') : onStartAudioCall}
          />
          {groupCallMenu}
        </div>
      </div>

      {serviceFallbackBannerState.visible && (
        <div
          className="chat-service-fallback-banner"
          role="status"
          aria-live="polite"
          style={{
            margin: '0 12px 10px',
            padding: '8px 12px',
            borderRadius: 12,
            background: 'rgba(245, 158, 11, 0.14)',
            border: '1px solid rgba(245, 158, 11, 0.28)',
            color: 'var(--text2)',
            fontSize: 12,
          }}
        >
          {serviceFallbackBannerState.text}
        </div>
      )}
    </>
  );
});

export default ChatHeader;
