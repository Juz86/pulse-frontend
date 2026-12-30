// src/components/ConversationList.js
import React, { useMemo } from 'react';
import ConversationItem from './ConversationItem';
import { toMs } from '../utils';

const ConversationList = React.memo(function ConversationList({
  conversations,
  activeConv,
  loadingConvs,
  searchQuery,
  chatFilter,
  selectedGroupId,
  convLabels,
  pinnedContacts,
  unreadCounts,
  incomingUnreadCounts = {},
  manuallyUnreadConversationIds = [],
  typingByConv,
  draftPreviews,
  onlineUsers,
  inactiveUsers,
  currentUid,
  selectionMode,
  selectedConversationIds,
  minimizedNativeCall,
  onToggleSelectConversation,
  onCallBack,
  getConvName,
  getOtherUid,
  getConvPhoto,
  onOpen,
  actionConversationId,
  onSelectConversationActions,
  setLabelMenuConvId,
}) {
  const listRef = React.useRef(null);
  const normalizedSearch = searchQuery.trim().toLowerCase();
  const pinnedUidSet = useMemo(() => new Set(pinnedContacts), [pinnedContacts]);
  const manuallyUnreadConversationIdSet = useMemo(
    () => new Set(manuallyUnreadConversationIds),
    [manuallyUnreadConversationIds],
  );


  // Een ander filter begint altijd bovenaan binnen dezelfde vaste lijstzone.
  // Daarmee blijft de positie onder de filters visueel stabiel.
  React.useEffect(() => {
    if (listRef.current) listRef.current.scrollTop = 0;
  }, [chatFilter, selectedGroupId, normalizedSearch]);

  const filtered = useMemo(() => {
    return conversations
      .filter(conv => {
        const matchSearch = !normalizedSearch ||
          getConvName(conv).toLowerCase().includes(normalizedSearch) ||
          (conv.lastMessage || '').toLowerCase().includes(normalizedSearch);
        const matchFilter = chatFilter === 'ongelezen'
          ? Number(unreadCounts[conv.id] || 0) > 0 || manuallyUnreadConversationIdSet.has(conv.id)
          : conv.isPulseSystem
          ? chatFilter === 'all'
          : chatFilter === 'all'
          || (chatFilter === 'groepen' && conv.isGroup && (!selectedGroupId || conv.id === selectedGroupId))
          || convLabels[conv.id] === chatFilter;
        return matchSearch && matchFilter;
      })
      .sort((a, b) => {
        const aPinned = pinnedUidSet.has(a.isGroup ? `group:${a.id}` : getOtherUid(a));
        const bPinned = pinnedUidSet.has(b.isGroup ? `group:${b.id}` : getOtherUid(b));
        if (aPinned !== bPinned) return bPinned - aPinned;
        const aHasDraft = Boolean(draftPreviews?.[a.id]);
        const bHasDraft = Boolean(draftPreviews?.[b.id]);
        if (aHasDraft !== bHasDraft) return Number(bHasDraft) - Number(aHasDraft);
        return toMs(b.updatedAt || b.lastMessageAt || b.createdAt) - toMs(a.updatedAt || a.lastMessageAt || a.createdAt);
      })
      .map(conv => ({
        ...conv,
        name:     getConvName(conv),
        photoURL: getConvPhoto(conv),
      }));
  }, [conversations, normalizedSearch, chatFilter, selectedGroupId, convLabels, draftPreviews, pinnedUidSet, unreadCounts, manuallyUnreadConversationIdSet, getConvName, getOtherUid, getConvPhoto]);

  return (
    <div
      ref={listRef}
      className="conv-list conv-list--chats"
      aria-busy={loadingConvs}
      onClick={() => { setLabelMenuConvId(null); }}
    >
      {loadingConvs && [0, 1, 2, 3].map(i => (
        <div key={i} className="conv-item skeleton-item" aria-hidden="true">
          <div className="skeleton-avatar" />
          <div className="skeleton-lines">
            <div className="skeleton-line wide" />
            <div className="skeleton-line narrow" />
          </div>
        </div>
      ))}

      {!loadingConvs && conversations.length === 0 && (
        <div className="empty-convs" role="status" aria-live="polite">
          <p>Start een gesprek.</p>
        </div>
      )}

      {!loadingConvs && conversations.length > 0 && filtered.length === 0 && (
        <div className="empty-convs" role="status" aria-live="polite">
          <p>Geen gesprekken gevonden.</p>
          <p>
            {searchQuery.trim()
              ? `Er zijn geen resultaten voor "${searchQuery}".`
              : 'Er zijn geen gesprekken die bij het gekozen filter passen.'}
          </p>
        </div>
      )}

      {filtered.map(conv => {
        const otherUid  = getOtherUid(conv);
        const isOnline  = !!(otherUid && onlineUsers.has(otherUid));
        const isInactive = isOnline && inactiveUsers.has(otherUid);
        const unread    = unreadCounts[conv.id] || 0;
        const manuallyUnread = manuallyUnreadConversationIdSet.has(conv.id)
          && !(incomingUnreadCounts[conv.id] > 0);
        const isPinned  = pinnedUidSet.has(conv.isGroup ? `group:${conv.id}` : otherUid);
        return (
          <ConversationItem
            key={conv.id}
            conv={conv}
            isActive={activeConv?.id === conv.id}
            actionSelected={actionConversationId === conv.id}
            otherUid={otherUid}
            isOnline={isOnline}
            isInactive={isInactive}
            unread={unread}
            manuallyUnread={manuallyUnread}
            typingName={typingByConv?.[conv.id] || ''}
            draftPreview={draftPreviews?.[conv.id] || ''}
            isPinned={isPinned}
            activeNativeCall={otherUid && otherUid === minimizedNativeCall?.peerUid ? minimizedNativeCall : null}
            currentUid={currentUid}
            selectionMode={selectionMode}
            isSelected={selectedConversationIds?.includes(conv.id)}
            onToggleSelect={onToggleSelectConversation}
            onOpen={() => onOpen(conv)}
            onLongPress={() => onSelectConversationActions?.(conv.id)}
            onCallBack={(mediaType) => onCallBack?.(conv, otherUid, mediaType)}
          />
        );
      })}
    </div>
  );
});

export default ConversationList;
