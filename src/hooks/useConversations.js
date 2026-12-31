// src/hooks/useConversations.js
import { useState, useEffect, useCallback, useRef } from 'react';
import { getSocket, BACKEND_URL } from '../services/socket';
import { messagingService } from '../lib/e2ee/messagingService';
import {
  buildSocketMessagePayload,
  buildServiceMessageResult,
  buildForwardServicePayload,
  buildRetryServicePayload,
  resolveOutgoingMessageDisplayText,
  SOCKET_FALLBACK_PROTOCOL,
} from '../lib/e2ee/messageTransportPayload';
import { ENCRYPTED_MESSAGE_PROTOCOL } from '../lib/e2ee/messageProtocolConstants';
import {
  buildPendingMessage,
  getMessageDisplayText,
  normalizeIncomingMessage,
} from '../lib/e2ee/messageModel';
import { getEncryptedMessageDisplayText } from '../lib/e2ee/messageCopy';
import {
  applyConversationSummaryToList,
  applyConversationReactionSummaryToList,
  mergeLocalDecryptedConversationPreviews,
  normalizeConversationSummaryRecord,
} from '../lib/e2ee/conversationSummaries';
import {
  isE2EEServiceTransportEnabled,
} from '../lib/e2ee/config';
import { canEditMessage, ENCRYPTED_EDIT_UNAVAILABLE_MESSAGE } from '../lib/e2ee/policy';
import { normalizeSingleUserReaction, toggleSingleUserReaction } from '../lib/e2ee/messageReactions';
import { secureKeyStore } from '../lib/e2ee/secureKeyStore';
import { PULSE_E2EE_V2_PROTOCOL } from '../lib/e2ee/v2/protocolV2Contract';
import { encodeStructuredContactContent, encodeStructuredEditContent, encodeStructuredReactionContent, encodeStructuredTextContent } from '../lib/e2ee/v2/structuredContent';
import { getE2eeLoadErrorMessage, getE2eeSendErrorMessage } from '../lib/e2ee/v2/e2eeErrorCopy';
import { usesV2ConversationProtocol } from '../lib/e2ee/v2/conversationProtocolPolicy';
import { PULSE_GROUP_E2EE_PROTOCOL } from '../lib/e2ee/group/groupProtocolContract';
import {
  clearE2eeV2PlaintextWebStorage,
  readCachedConversations,
  readCachedMessages,
  readE2eeV2SafeCachedConversations,
  readSessionConversations,
  writeCachedMessages,
  writeCachedConversations,
  writeSessionConversations,
} from '../utils';

const MSG_LIMIT = 30;

export default function useConversations({
  user,
  text, setText,
  setActiveTab,
  setShowChatSearch, setChatSearch,
  replyTo, setReplyTo,
  editingMsg, setEditingMsg, editSubmitting, setEditSubmitting,
  setReactionPickerMsgId,
  forwardMsg, setForwardMsg,
  pendingMentions, setPendingMentions, setMentionSuggestions,
  setUnreadCounts,
  convLabels, setConvLabels,
  groupName, setGroupName,
  groupMembers, setGroupMembers,
  setShowNewGroup,
  setAddingMember,
  showErrToast, setConfirmDialog,
  msgCache, msgsAreaRef, activeConvRef, conversationsRef, textareaRef, typingTimer,
  serviceTransportReady = false,
  messageEditingEnabled = false,
  e2eeV2QaRuntime = null,
}) {
  const isV2QaEnabled = e2eeV2QaRuntime?.enabled === true;
  // E2EE-concepten mogen niet als leesbare tekst in webopslag terechtkomen.
  // Deze map bewaart ze daarom alleen zolang de app-sessie actief is.
  const e2eeDraftsRef = useRef(new Map());
  const usesV2Protocol = useCallback((conversation) => (
    usesV2ConversationProtocol(isV2QaEnabled, conversation)
  ), [isV2QaEnabled]);
  const authFetch = useCallback(async (url, options = {}, { forceRefresh = false } = {}) => {
    const token = await user.getIdToken(forceRefresh);
    const response = await fetch(url, {
      ...options,
      headers: {
        ...(options.headers || {}),
        'Authorization': `Bearer ${token}`,
      },
    });

    if (!forceRefresh && (response.status === 401 || response.status === 403)) {
      return authFetch(url, options, { forceRefresh: true });
    }

    return response;
  }, [user]);

  const readJsonResponse = useCallback(async (res, fallbackError = 'request_failed') => {
    const raw = await res.text();
    let data = null;

    if (raw) {
      try {
        data = JSON.parse(raw);
      } catch {
        const error = new Error(fallbackError);
        error.status = res.status;
        error.responseText = raw;
        throw error;
      }
    }

    if (!res.ok) {
      const error = new Error(data?.error || fallbackError);
      error.status = res.status;
      error.payload = data;
      throw error;
    }

    return data;
  }, []);

  const pendingTempIds = useRef(new Set());
  const sessionConversationStateRef = useRef(
    isV2QaEnabled ? {} : readSessionConversations(user.uid)
  );
  const loadConversationsStateRef = useRef({ promise: null, lastAt: 0, pendingForce: false });
  const previewHydrationRef = useRef(new Map());
  const LOAD_CONVERSATIONS_THROTTLE_MS = 900;

  const [conversations,  setConversations]  = useState(() => (
    isV2QaEnabled
      ? readE2eeV2SafeCachedConversations(user.uid)
      : readCachedConversations(user.uid)
  ));
  const [activeConv,     setActiveConv]     = useState(null);
  const [messages,       setMessages]       = useState([]);
  const [loadingConvs,   setLoadingConvs]   = useState(() => (
    isV2QaEnabled || readCachedConversations(user.uid).length === 0
  ));
  const [loadingMsgs,    setLoadingMsgs]    = useState(false);
  const [hasMore,        setHasMore]        = useState(false);
  const [loadingMore,    setLoadingMore]    = useState(false);
  const [msgOffset,      setMsgOffset]      = useState(0);
  const [currentDeviceId, setCurrentDeviceId] = useState(null);

  useEffect(() => {
    if (!isV2QaEnabled) return;
    sessionConversationStateRef.current = {};
    clearE2eeV2PlaintextWebStorage(user.uid);
  }, [isV2QaEnabled, user.uid]);

  useEffect(() => {
    const cached = conversations.map((conversation) => ({
      id: conversation.id,
      members: conversation.members || [],
      memberNames: conversation.memberNames || {},
      memberEmails: conversation.memberEmails || {},
      isGroup: !!conversation.isGroup,
      groupName: conversation.groupName || null,
      e2eeState: conversation.e2eeState || null,
      lastMessage: isV2QaEnabled && conversation.lastMessage
        ? 'Versleuteld bericht'
        : conversation.lastMessage || '',
      lastMessageType: conversation.lastMessageType || null,
      lastCallEvent: conversation.lastCallEvent || null,
      updatedAt: conversation.updatedAt || conversation.lastMessageAt || null,
      lastMessageAt: conversation.lastMessageAt || conversation.updatedAt || null,
      lastReactionMessageId: conversation.lastReactionMessageId || null,
      lastReactionEmoji: conversation.lastReactionEmoji || null,
      lastReactionReactorId: conversation.lastReactionReactorId || null,
      lastReactionAt: conversation.lastReactionAt || null,
      lastReactionTargetText: isV2QaEnabled
        ? null
        : conversation.lastReactionTargetText || null,
    }));
    writeCachedConversations(user.uid, cached);
  }, [conversations, isV2QaEnabled, user.uid]);

  useEffect(() => {
    if (isV2QaEnabled) return;
    const convId = activeConvRef.current?.id;
    if (!convId || !Array.isArray(messages) || messages.length === 0) return;
    writeCachedMessages(user.uid, convId, messages);
  }, [messages, user.uid, activeConvRef, isV2QaEnabled]);
  // Sync refs owned by ChatScreen
  useEffect(() => { activeConvRef.current = activeConv; }, [activeConv, activeConvRef]);
  useEffect(() => { conversationsRef.current = conversations; }, [conversations, conversationsRef]);

  const persistActiveDraft = useCallback(() => {
    const convId = activeConvRef.current?.id;
    if (!convId || editingMsg) return;
    if (isV2QaEnabled) {
      if (text.trim()) e2eeDraftsRef.current.set(convId, text);
      else e2eeDraftsRef.current.delete(convId);
      return;
    }
    const draftKey = `pulse_draft_${user.uid}_${convId}`;
    if (text.trim()) localStorage.setItem(draftKey, text);
    else localStorage.removeItem(draftKey);
  }, [activeConvRef, editingMsg, isV2QaEnabled, text, user.uid]);

  // Bewaar concepten tijdens het typen. Een korte debounce beperkt lokale
  // schrijfacties; pagehide/visibilitychange voorkomt verlies bij afsluiten.
  useEffect(() => {
    if (editingMsg) return undefined;
    const timeoutId = window.setTimeout(persistActiveDraft, 300);
    const flushDraft = () => persistActiveDraft();
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'hidden') flushDraft();
    };
    window.addEventListener('pagehide', flushDraft);
    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => {
      window.clearTimeout(timeoutId);
      window.removeEventListener('pagehide', flushDraft);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [editingMsg, persistActiveDraft]);

  useEffect(() => {
    let mounted = true;

    secureKeyStore.getIdentity(user.uid).then((identity) => {
      if (mounted) setCurrentDeviceId(identity?.deviceId || null);
    });

    return () => {
      mounted = false;
    };
  }, [user.uid]);

  const toMessageTimestamp = useCallback((message = {}) => {
    const raw = message?.createdAt || message?.updatedAt || 0;
    if (raw?.toDate) return raw.toDate().getTime();
    if (raw?._seconds) return raw._seconds * 1000;
    const value = new Date(raw).getTime();
    return Number.isFinite(value) ? value : 0;
  }, []);

  const sortConversationMessages = useCallback((messages = []) => {
    return [...messages].sort((a, b) => {
      const timeDiff = toMessageTimestamp(a) - toMessageTimestamp(b);
      if (timeDiff !== 0) return timeDiff;
      return String(a?.id || '').localeCompare(String(b?.id || ''));
    });
  }, [toMessageTimestamp]);

  function mergeConversationMessages(persistedMessages = [], sessionMessages = []) {
    const merged = [];
    const seenIds = new Set();

    [...persistedMessages, ...sessionMessages].forEach((message) => {
      if (!message) return;
      const messageId = message.id || null;
      if (messageId && seenIds.has(messageId)) return;
      if (messageId) seenIds.add(messageId);
      merged.push(message);
    });

    return sortConversationMessages(merged);
  }

  const persistSessionConversationState = useCallback((nextState) => {
    sessionConversationStateRef.current = nextState;
    if (!isV2QaEnabled) writeSessionConversations(user.uid, nextState);
  }, [isV2QaEnabled, user.uid]);

  function getSessionMessagesForConversation(convId) {
    const items = sessionConversationStateRef.current?.[convId];
    return Array.isArray(items) ? items : [];
  }

  function syncConversationCache(convId) {
    const cachedMessages = Array.isArray(msgCache.current[convId]) ? msgCache.current[convId] : [];
    const sessionMessages = getSessionMessagesForConversation(convId);
    const merged = mergeConversationMessages(
      cachedMessages.filter((message) => !message?.transient),
      sessionMessages,
    );
    msgCache.current[convId] = merged;
    return merged;
  }

  function setSessionMessagesForConversation(convId, messages) {
    const nextState = { ...sessionConversationStateRef.current };
    if (Array.isArray(messages) && messages.length > 0) nextState[convId] = sortConversationMessages(messages);
    else delete nextState[convId];
    persistSessionConversationState(nextState);
    syncConversationCache(convId);
  }

  const removeRetainedMessages = useCallback(async (convId, ids) => {
    if (!convId || !Array.isArray(ids) || !ids.length) return;
    const removed = new Set(ids);
    const keep = (entry) => !removed.has(entry?.id);
    // Native history must also be cleaned; otherwise reopening the chat can
    // restore a message which has already expired on the server.
    if (isV2QaEnabled && e2eeV2QaRuntime?.ready) {
      for (const messageId of removed) {
        try { await e2eeV2QaRuntime.removeTextMessage({ conversationId: convId, messageId }); }
        catch (error) { console.warn('[Pulse] Lokaal bericht opruimen mislukt:', error?.message || error); }
      }
    }
    if (Array.isArray(msgCache.current[convId])) msgCache.current[convId] = msgCache.current[convId].filter(keep);
    const session = sessionConversationStateRef.current?.[convId];
    if (Array.isArray(session)) {
      const nextState = { ...sessionConversationStateRef.current };
      const remaining = session.filter(keep);
      if (remaining.length) nextState[convId] = remaining;
      else delete nextState[convId];
      persistSessionConversationState(nextState);
    }
    if (!isV2QaEnabled) writeCachedMessages(user.uid, convId, readCachedMessages(user.uid, convId).filter(keep));
    setMessages((previous) => activeConvRef.current?.id === convId ? previous.filter(keep) : previous);
  }, [activeConvRef, e2eeV2QaRuntime, isV2QaEnabled, msgCache, persistSessionConversationState, user.uid]);

  const removeDeletedChildConversations = useCallback((childUid) => {
    if (!childUid) return [];

    const isDeletedChildDirectConversation = (conversation = {}) => {
      const uniqueMembers = [...new Set((conversation.members || []).filter(Boolean))];
      return !conversation.isGroup
        && uniqueMembers.length === 2
        && uniqueMembers.includes(user.uid)
        && uniqueMembers.includes(childUid);
    };

    const removedIds = conversationsRef.current
      .filter(isDeletedChildDirectConversation)
      .map((conversation) => conversation.id);

    if (!removedIds.length) return [];

    const removedIdSet = new Set(removedIds);
    writeCachedConversations(
      user.uid,
      readCachedConversations(user.uid).filter((conversation) => !removedIdSet.has(conversation.id)),
    );

    const nextSessionState = { ...sessionConversationStateRef.current };
    removedIds.forEach((conversationId) => {
      delete nextSessionState[conversationId];
      delete msgCache.current[conversationId];
      writeCachedMessages(user.uid, conversationId, []);
    });
    persistSessionConversationState(nextSessionState);

    setConversations((current) => current.filter((conversation) => !removedIdSet.has(conversation.id)));
    if (activeConvRef.current && removedIdSet.has(activeConvRef.current.id)) {
      activeConvRef.current = null;
      setActiveConv(null);
      setMessages([]);
      setMsgOffset(0);
      setHasMore(false);
    }

    return removedIds;
  }, [activeConvRef, conversationsRef, msgCache, persistSessionConversationState, user.uid]);

  function storeTransientConversationMessage(convId, message, { replaceMessageId = null } = {}) {
    if (!convId || !message?.transient) return null;
    const currentMessages = getSessionMessagesForConversation(convId);
    const filtered = currentMessages.filter((entry) => entry?.id !== replaceMessageId);
    const existingIndex = filtered.findIndex((entry) => entry?.id === message.id);
    const nextMessages = [...filtered];
    if (existingIndex >= 0) nextMessages[existingIndex] = message;
    else nextMessages.push(message);
    setSessionMessagesForConversation(convId, nextMessages);
    return message;
  }

  const applySessionConversationSummaries = useCallback((baseConversations = []) => {
    let nextConversations = baseConversations;
    Object.entries(sessionConversationStateRef.current || {}).forEach(([convId, messages]) => {
      if (!Array.isArray(messages) || messages.length === 0) return;
      const serverConversation = nextConversations.find((conversation) => conversation.id === convId);
      if (!serverConversation) return;
      const latestMessage = sortConversationMessages(messages).at(-1);
      if (!latestMessage) return;
      // Session storage can survive an Android app restart. Never let an older
      // cached message overwrite newer, persistent conversation metadata from
      // the server (such as a reaction preview).
      const localTime = Date.parse(latestMessage.createdAt || latestMessage.updatedAt || '');
      const serverTime = Date.parse(
        serverConversation.updatedAt
        || serverConversation.lastMessageAt
        || serverConversation.createdAt
        || ''
      );
      if (Number.isFinite(localTime) && Number.isFinite(serverTime) && localTime <= serverTime) return;
      nextConversations = applyConversationSummaryToList(
        nextConversations,
        convId,
        latestMessage,
        latestMessage.createdAt || new Date().toISOString(),
      );
    });
    return nextConversations;
  }, [sortConversationMessages]);

  function getConversationRecipients(conv) {
    if (!conv) return [];
    return Array.from(new Set((conv.members || []).filter((memberUid) => memberUid && memberUid !== user.uid)));
  }

  async function hydrateMessages(rawMessages) {
    return Promise.all(
      rawMessages.map(async (raw) => {
        try {
          return await messagingService.hydrateIncomingMessage(raw, user.uid);
        } catch {
          return normalizeIncomingMessage(raw, user.uid);
        }
      })
    );
  }

  const fetchConversationMessages = useCallback(async (convId, { limit = MSG_LIMIT, offset = 0 } = {}) => {
    const conversation = (conversationsRef.current || []).find(value => value.id === convId);
    if (usesV2Protocol(conversation)) {
      const isGroupE2ee = conversation?.isGroup
        && e2eeV2QaRuntime?.groupsEnabled
        && Number.isSafeInteger(Number(conversation?.e2eeGroupEpoch))
        && Number(conversation.e2eeGroupEpoch) >= 1;
      if (conversation?.isGroup && !isGroupE2ee) return [];
      const received = isGroupE2ee
        ? await e2eeV2QaRuntime.fetchGroupMessages({
          conversationId: convId,
          epoch: Number(conversation.e2eeGroupEpoch),
          limit,
        })
        : await e2eeV2QaRuntime.fetchTextMessages({
          conversationId: convId,
          limit,
          offset,
        });
      return received.map((message) => ({
        ...message,
        id: message.messageId,
        localId: message.clientMessageId || null,
        convId: message.conversationId,
        senderId: message.senderUserId,
        text: message.plaintext,
        type: message.messageType,
        protocol: isGroupE2ee ? PULSE_GROUP_E2EE_PROTOCOL : PULSE_E2EE_V2_PROTOCOL,
        decryptedLocally: true,
        ciphertextAvailable: true,
        transient: true,
      }));
    }
    const query = new URLSearchParams({
      limit: String(limit),
      offset: String(offset),
    });
    if (currentDeviceId) query.set('deviceId', currentDeviceId);

    const e2eeFeedRes = await authFetch(`${BACKEND_URL}/messages/feed/${convId}?${query.toString()}`);
    if (e2eeFeedRes.ok) return e2eeFeedRes.json();
    const e2eeError = await readJsonResponse(e2eeFeedRes, 'e2ee_feed_failed').catch((error) => error);

    const legacyRes = await authFetch(`${BACKEND_URL}/api/messages/${convId}?${query.toString()}`);
    if (!legacyRes.ok) {
      const legacyError = await readJsonResponse(legacyRes, 'messages_load_failed').catch((error) => error);
      const error = new Error('messages_load_failed');
      error.status = legacyError?.status || legacyRes.status || e2eeError?.status || e2eeFeedRes.status;
      error.payload = {
        e2ee: {
          status: e2eeError?.status || e2eeFeedRes.status,
          error: e2eeError?.payload?.error || e2eeError?.message || null,
        },
        legacy: {
          status: legacyError?.status || legacyRes.status,
          error: legacyError?.payload?.error || legacyError?.message || null,
        },
      };
      throw error;
    }
    return legacyRes.json();
  }, [authFetch, conversationsRef, currentDeviceId, e2eeV2QaRuntime, readJsonResponse, usesV2Protocol]);

  const hydrateMissingConversationPreviews = useCallback(async (serverConversations, localConversations) => {
    const encryptedPreview = getEncryptedMessageDisplayText();
    const unresolvedConversations = mergeLocalDecryptedConversationPreviews(
      serverConversations,
      localConversations,
    ).filter((conversation) => conversation.lastMessage === encryptedPreview);

    await Promise.all(unresolvedConversations.map(async (conversation) => {
      const serverTimestamp = toMessageTimestamp({
        createdAt: conversation.lastMessageAt || conversation.updatedAt,
      });
      const hydrationKey = `${conversation.id}:${serverTimestamp}`;
      if (previewHydrationRef.current.get(conversation.id) === hydrationKey) return;
      previewHydrationRef.current.set(conversation.id, hydrationKey);

      try {
        const rawMessages = await fetchConversationMessages(conversation.id, { limit: 1, offset: 0 });
        const latestRawMessage = Array.isArray(rawMessages) ? rawMessages.at(-1) : null;
        if (!latestRawMessage) return;
        const hydratedMessage = await messagingService.hydrateIncomingMessage(latestRawMessage, user.uid);
        if (hydratedMessage.decryptedLocally === false) return;

        setConversations((previousConversations) => {
          const currentConversation = previousConversations.find(({ id }) => id === conversation.id);
          if (!currentConversation || currentConversation.lastMessage !== encryptedPreview) {
            return previousConversations;
          }
          const currentTimestamp = toMessageTimestamp({
            createdAt: currentConversation.lastMessageAt || currentConversation.updatedAt,
          });
          const messageTimestamp = toMessageTimestamp(hydratedMessage);
          if (currentTimestamp && messageTimestamp && messageTimestamp < currentTimestamp - 5000) {
            return previousConversations;
          }
          return applyConversationSummaryToList(
            previousConversations,
            conversation.id,
            hydratedMessage,
            hydratedMessage.createdAt,
          );
        });
      } catch (error) {
        previewHydrationRef.current.delete(conversation.id);
        console.warn('[Pulse] Gesprekspreview ontsleutelen mislukt:', conversation.id, error?.message || error);
      }
    }));
  }, [fetchConversationMessages, toMessageTimestamp, user.uid]);

  async function markConversationMessagesAsRead(items) {
    const targets = items.filter((message) =>
      message?.protocol === ENCRYPTED_MESSAGE_PROTOCOL &&
      message?.id &&
      message?.senderId !== user.uid
    );

    await Promise.all(targets.map((message) =>
      messagingService.sendReceipt({ user, messageId: message.id, type: 'read' }).catch(() => {})
    ));
  }

  function shouldUseServiceTransport(conv) {
    return isE2EEServiceTransportEnabled && serviceTransportReady && !!currentDeviceId && getConversationRecipients(conv).length > 0;
  }

  function resolvePendingMessageProtocol(conv) {
    if (usesV2Protocol(conv)) {
      return conv?.isGroup ? PULSE_GROUP_E2EE_PROTOCOL : PULSE_E2EE_V2_PROTOCOL;
    }
    return shouldUseServiceTransport(conv) ? ENCRYPTED_MESSAGE_PROTOCOL : SOCKET_FALLBACK_PROTOCOL;
  }

  async function sendViaV2Qa({ conv, plaintext, displayText = plaintext, replyTo = null, mentions = [], contentVersion }) {
    const recipients = getConversationRecipients(conv);
    if (!e2eeV2QaRuntime?.ready) throw new Error('E2EE is nog niet gereed.');
    if (!['v2_pending', 'v2_required'].includes(conv?.e2eeState)) {
      throw new Error('Dit gesprek is nog niet voor E2EE geactiveerd.');
    }
    let result;
    let protocol = PULSE_E2EE_V2_PROTOCOL;
    if (conv?.isGroup) {
      if (!e2eeV2QaRuntime.groupsEnabled) throw new Error('Groeps-E2EE is niet ingeschakeld.');
      const epoch = Number(conv.e2eeGroupEpoch);
      if (!Number.isSafeInteger(epoch) || epoch < 1) {
        throw new Error('De groepssleutel moet veilig worden vernieuwd.');
      }
      await e2eeV2QaRuntime.prepareGroupEpoch({
        conversationId: conv.id,
        epoch,
        memberUserIds: conv.members,
      });
      result = await e2eeV2QaRuntime.sendGroupText({
        conversationId: conv.id,
        epoch,
        plaintext,
        contentVersion,
      });
      protocol = PULSE_GROUP_E2EE_PROTOCOL;
    } else {
      if (recipients.length !== 1) throw new Error('E2EE-ontvanger ontbreekt.');
      result = await e2eeV2QaRuntime.sendText({
        conversationId: conv.id,
        recipientUserId: recipients[0],
        plaintext,
        contentVersion,
      });
    }
    return {
      id: result.messageId,
      localId: result.clientMessageId || null,
      convId: conv.id,
      conversationId: conv.id,
      senderId: user.uid,
      senderDeviceId: e2eeV2QaRuntime.localDeviceId,
      text: displayText,
      replyTo,
      mentions,
      type: 'text',
      messageType: 'text',
      createdAt: result.acceptedAt || new Date().toISOString(),
      protocol,
      decryptedLocally: true,
      ciphertextAvailable: true,
      transient: true,
    };
  }

  function patchMessageAsSending(messageId, retryCount = 0) {
    setMessages(prev => prev.map((message) => (
      message.id === messageId
        ? {
            ...message,
            pending: true,
            failed: false,
            _retryCount: retryCount,
            _retrying: retryCount > 0,
            deliveryState: 'sending',
          }
        : message
    )));
  }

  function patchMessageAsFailed(messageId) {
    setMessages(prev => prev.map((message) => (
      message.id === messageId
        ? {
            ...message,
            pending: false,
            failed: true,
            _retrying: false,
            deliveryState: 'failed',
          }
        : message
    )));
  }

  function patchMessageAsSent(messageId, savedMsg, fallbackKey = messageId) {
    setMessages(prev => prev.map((message) => (
      message.id === messageId
        ? {
            ...normalizeIncomingMessage(savedMsg, user.uid),
            _key: fallbackKey,
            pending: false,
            failed: false,
            _retrying: false,
            deliveryState: 'sent',
          }
        : message
    )));
  }

  async function sendViaService({ conv, plaintext, recipientUserIds, replyToMessageId, messageType = 'text', sharedContact = null, mentions = [] }) {
    const result = await messagingService.sendMessage({
      user,
      conversationId: conv.id,
      recipientUserIds,
      plaintext,
      replyToMessageId,
      messageType,
      sharedContact,
      mentions,
    }, currentDeviceId);

    return buildServiceMessageResult({
      messageId: result.messageId,
      conversationId: conv.id,
      senderId: user.uid,
      senderDeviceId: currentDeviceId,
      plaintext: resolveOutgoingMessageDisplayText({ plaintext, messageType, sharedContact }),
      messageType,
      sharedContact,
      replyToMessageId,
    });
  }

  // ── Gesprekken laden ──────────────────────────────────────────────────────
  const loadConversations = useCallback(async ({ force = false } = {}) => {
    const now = Date.now();
    const state = loadConversationsStateRef.current;
    if (state.promise) {
      if (force) state.pendingForce = true;
      return state.promise;
    }
    if (!force && now - state.lastAt < LOAD_CONVERSATIONS_THROTTLE_MS) return;
    state.lastAt = now;

    const run = (async () => {
      do {
        state.pendingForce = false;
        try {
          const res  = await authFetch(`${BACKEND_URL}/api/conversations/${user.uid}`);
          const data = await readJsonResponse(res, 'conversations_load_failed');
          if (Array.isArray(data)) {
            const stored = (() => { try { return JSON.parse(localStorage.getItem(`pulse_labels_${user.uid}`) || '{}'); } catch { return {}; } })();
            let updated = false;
            data.forEach(conv => {
              if (!conv.isGroup && !stored[conv.id]) {
                const otherUid = (conv.members || []).find(m => m !== user.uid);
                const otherEmail = conv.memberEmails?.[otherUid] || '';
                if (otherEmail.endsWith('@pulse.internal')) { stored[conv.id] = 'familie'; updated = true; }
              }
            });
            if (updated) { localStorage.setItem(`pulse_labels_${user.uid}`, JSON.stringify(stored)); setConvLabels(stored); }
          }
          const normalizedConversations = Array.isArray(data) ? data.map(normalizeConversationSummaryRecord) : [];
          // Een geopend gesprek heeft zijn eigen state. Neem nieuwe ledengegevens
          // over zodra de server ze aanvult, zonder andere lokale state te wissen.
          if (Array.isArray(data)) {
            setActiveConv((current) => {
              if (!current) return current;
              const refreshed = data.find((conversation) => conversation.id === current.id);
              if (!refreshed?.memberEmails) return current;
              return { ...current, memberEmails: { ...current.memberEmails, ...refreshed.memberEmails } };
            });
          }
          // De backend bewaart alleen leesmetadata per gesprek. Laad die bij
          // iedere synchronisatie opnieuw, zodat ongelezen tellers ook na een
          // herstart, reconnect of een gemist socket-event juist blijven.
          if (Array.isArray(data)) {
            setUnreadCounts((previous) => {
              const next = { ...previous };
              data.forEach((conversation) => {
                if (!conversation || !Object.prototype.hasOwnProperty.call(conversation, 'unreadCounts')) return;
                const count = Number(conversation.unreadCounts?.[user.uid] || 0);
                if (Number.isFinite(count) && count > 0) next[conversation.id] = count;
                else delete next[conversation.id];
              });
              return next;
            });
          }
          const cachedConversations = isV2QaEnabled
            ? readE2eeV2SafeCachedConversations(user.uid)
            : readCachedConversations(user.uid);
          const localConversationsForPreviewHydration = conversationsRef.current?.length
            ? conversationsRef.current
            : cachedConversations;
          setConversations((previousConversations) => {
            const localConversations = previousConversations.length
              ? previousConversations
              : cachedConversations;
            const conversationsWithLocalPreviews = mergeLocalDecryptedConversationPreviews(
              normalizedConversations,
              localConversations,
            );
            return applySessionConversationSummaries(conversationsWithLocalPreviews);
          });
          hydrateMissingConversationPreviews(normalizedConversations, localConversationsForPreviewHydration)
            .catch(() => {});
          const sock = getSocket();
          if (sock && Array.isArray(data)) {
            data.forEach(conv => sock.emit('conversation:join', { convId: conv.id }));
            sock.emit('users:online:request');
          }
        } catch (error) {
          console.warn('[Pulse] Gesprekken laden mislukt:', error?.status || 'unknown_status', error?.message || error);
          if (!conversationsRef.current?.length) showErrToast('Gesprekken laden mislukt');
        } finally {
          setLoadingConvs(false);
        }
      } while (state.pendingForce);
    })();

    state.promise = run;
    try {
      return await run;
    } finally {
      if (loadConversationsStateRef.current.promise === run) {
        loadConversationsStateRef.current.promise = null;
      }
    }
  }, [applySessionConversationSummaries, authFetch, conversationsRef, hydrateMissingConversationPreviews, isV2QaEnabled, readJsonResponse, setConvLabels, setUnreadCounts, showErrToast, user.uid]);

  // ── Gesprek openen ────────────────────────────────────────────────────────
  async function openConversation(conv) {
    const convId = conv.id;
    const previousConvId = activeConvRef.current?.id;
    if (previousConvId) {
      stopTyping();
      if (isV2QaEnabled) {
        if (!editingMsg && text.trim()) e2eeDraftsRef.current.set(previousConvId, text);
        else e2eeDraftsRef.current.delete(previousConvId);
      } else {
        const draftKey = `pulse_draft_${user.uid}_${previousConvId}`;
        if (!editingMsg && text.trim()) {
          localStorage.setItem(draftKey, text);
        } else {
          localStorage.removeItem(draftKey);
        }
      }
    }
    setActiveConv(conv);
    activeConvRef.current = conv;
    const draft = isV2QaEnabled
      ? e2eeDraftsRef.current.get(convId) || ''
      : localStorage.getItem(`pulse_draft_${user.uid}_${convId}`) || '';
    setText(draft);
    setReplyTo(null);
    setEditingMsg(null);
    setEditSubmitting(false);
    setPendingMentions([]);
    setMentionSuggestions([]);
    setActiveTab('chats');
    setShowChatSearch(false);
    setChatSearch('');
    setMsgOffset(0);
    setHasMore(false);
    setLoadingMore(false);
    setTimeout(() => {
      if (!textareaRef.current) return;
      textareaRef.current.style.height = 'auto';
      textareaRef.current.style.height = draft ? `${Math.min(textareaRef.current.scrollHeight, 120)}px` : 'auto';
    }, 0);
    setUnreadCounts(prev => { const n = { ...prev }; delete n[conv.id]; return n; });
    const sessionMessages = getSessionMessagesForConversation(convId);
    const localCachedMessages = isV2QaEnabled ? [] : readCachedMessages(user.uid, convId);
    const cached = msgCache.current[convId] || (localCachedMessages.length > 0 ? localCachedMessages : null);
    if (cached) {
      setMessages(mergeConversationMessages(cached, sessionMessages));
      setLoadingMsgs(false);
    } else if (sessionMessages.length > 0) {
      setMessages(sessionMessages);
      setLoadingMsgs(true);
    } else {
      setMessages([]);
      setLoadingMsgs(true);
    }
    if (conv.isDraft) {
      setMessages([]);
      setLoadingMsgs(false);
      return;
    }
    const liveSocket = getSocket();
    liveSocket?.emit('conversation:join', { convId: conv.id });
    liveSocket?.emit('messages:read', { convId: conv.id });
    try {
      const data = await fetchConversationMessages(conv.id, { limit: MSG_LIMIT, offset: 0 });
      const arr  = Array.isArray(data) ? data : [];
      const hydrated = await hydrateMessages(arr);
      if (activeConvRef.current?.id !== convId) return;
      const mergedFetchedMessages = mergeConversationMessages(hydrated, getSessionMessagesForConversation(convId));
      msgCache.current[convId] = mergedFetchedMessages;
      if (!isV2QaEnabled) writeCachedMessages(user.uid, convId, mergedFetchedMessages);
      const latestHydratedMessage = mergedFetchedMessages.at(-1);
      if (latestHydratedMessage && latestHydratedMessage.decryptedLocally !== false) {
        setConversations((previous) => applyConversationSummaryToList(
          previous,
          convId,
          latestHydratedMessage,
          latestHydratedMessage.createdAt || new Date().toISOString(),
        ));
      }
      const reactionTargetMessage = mergedFetchedMessages.find(
        (message) => message.id === conv.lastReactionMessageId,
      );
      const reactionTargetText = getMessageDisplayText(reactionTargetMessage);
      if (conv.lastReactionEmoji && conv.lastReactionReactorId && reactionTargetText) {
        setConversations((previous) => applyConversationReactionSummaryToList(
          previous,
          convId,
          {
            messageId: conv.lastReactionMessageId,
            emoji: conv.lastReactionEmoji,
            reactorId: conv.lastReactionReactorId,
            reactions: reactionTargetMessage?.reactions || {},
            updatedAt: conv.lastReactionAt || conv.updatedAt || null,
            targetText: reactionTargetText,
          },
        ));
      }
      markConversationMessagesAsRead(hydrated).catch(() => {});
      setMessages(prev => {
        const fetchedIds = new Set(mergedFetchedMessages.map(m => m.id).filter(Boolean));
        const live = prev.filter(m => {
          if (!m.id) return false;
          if (fetchedIds.has(m.id)) return false;
          // Stale tempId: al bevestigd door server maar state nog niet bijgewerkt
          if (m.id.startsWith('temp-') && !pendingTempIds.current.has(m.id)) return false;
          return true;
        });
        return mergeConversationMessages(mergedFetchedMessages, live);
      });
      setMsgOffset(hydrated.length);
      setHasMore(arr.length === MSG_LIMIT);
      setTimeout(() => { if (msgsAreaRef.current) msgsAreaRef.current.scrollTop = msgsAreaRef.current.scrollHeight; }, 100);
    } catch (e) {
      console.warn(
        '[Pulse] Berichten laden mislukt:',
        {
          conversationId: convId,
          backendUrl: BACKEND_URL,
          errorMessage: e?.message || String(e),
          errorStatus: e?.status || null,
          responseText: e?.responseText || null,
          payloadError: e?.payload?.error || null,
        }
      );
      if (activeConvRef.current?.id === convId) {
        const qaError = e?.code || e?.message;
        showErrToast(
          usesV2Protocol(conv) && qaError
            ? getE2eeLoadErrorMessage(e)
            : 'Berichten laden mislukt',
        );
      }
    }
    finally {
      if (activeConvRef.current?.id === convId) setLoadingMsgs(false);
    }
  }

  // ── Gesprek verwijderen ───────────────────────────────────────────────────
  async function deleteConversation(e, convId, options = {}) {
    e?.stopPropagation?.();
    const { skipConfirm = false } = options || {};

    const performDelete = async () => {
      try {
        const res = await authFetch(`${BACKEND_URL}/api/conversations/${convId}`, { method: 'DELETE' });
        if (!res.ok) throw new Error('conversation_delete_failed');
        if (isV2QaEnabled) await e2eeV2QaRuntime.clearTextMessages({ conversationId: convId });
      } catch {
        showErrToast('Verwijderen mislukt');
        return;
      }

      setSessionMessagesForConversation(convId, []);
      delete msgCache.current[convId];
      setConversations((prev) => prev.filter((conversation) => conversation.id !== convId));
      if (activeConvRef.current?.id === convId) {
        setActiveConv(null);
        setMessages([]);
      }
      showErrToast({ text: 'Chat verwijderd.', tone: 'success' });
    };

    if (skipConfirm) {
      await performDelete();
      return;
    }

    setConfirmDialog({
      title: 'Chat verwijderen',
      message: 'Weet je zeker dat je dit gesprek wilt verwijderen?',
      hideCancel: true,
      confirmLabel: 'Chat verwijderen',
      confirmIcon: 'trash',
      onConfirm: performDelete,
    });
  }

  async function clearConversationHistoryHard(convId) {
    try {
      const res = await authFetch(`${BACKEND_URL}/api/conversations/${convId}/clear`, { method: 'DELETE' });
      if (!res.ok) throw new Error('conversation_clear_failed');
      if (isV2QaEnabled) await e2eeV2QaRuntime.clearTextMessages({ conversationId: convId });
      setSessionMessagesForConversation(convId, []);
      msgCache.current[convId] = [];
      setMessages((prev) => (activeConvRef.current?.id === convId ? [] : prev));
      setConversations((prev) => prev.map((conversation) => (
        conversation.id === convId
          ? {
              ...conversation,
              lastMessage: '',
              lastMessageAt: null,
            }
          : conversation
      )));
      showErrToast({ text: 'Chatgeschiedenis verwijderd.', tone: 'success' });
    } catch {
      showErrToast('Chat wissen mislukt');
    }
  }

  async function hardDeleteConversation(convId) {
    try {
      const res = await authFetch(`${BACKEND_URL}/api/conversations/${convId}/hard?mode=delete`, { method: 'DELETE' });
      if (!res.ok) throw new Error('conversation_delete_failed');
      if (isV2QaEnabled) await e2eeV2QaRuntime.clearTextMessages({ conversationId: convId });
      setSessionMessagesForConversation(convId, []);
      delete msgCache.current[convId];
      setConversations((prev) => prev.filter((conversation) => conversation.id !== convId));
      if (activeConvRef.current?.id === convId) {
        setActiveConv(null);
        setMessages([]);
      }
      showErrToast({ text: 'Chat verwijderd.', tone: 'success' });
    } catch {
      showErrToast('Chat verwijderen mislukt');
    }
  }

  // ── Meer berichten laden ──────────────────────────────────────────────────
  async function loadMoreMessages() {
    if (!activeConv || loadingMore) return;
    const convId = activeConv.id;
    const scrollArea = msgsAreaRef.current;
    const previousScrollHeight = scrollArea?.scrollHeight || 0;
    const previousScrollTop = scrollArea?.scrollTop || 0;
    setLoadingMore(true);
    try {
      const data = await fetchConversationMessages(convId, { limit: MSG_LIMIT, offset: msgOffset });
      const arr  = Array.isArray(data) ? data : [];
      const hydrated = await hydrateMessages(arr);
      if (activeConvRef.current?.id !== convId) return;
      setMessages(prev => {
        const merged = mergeConversationMessages(hydrated, prev);
        msgCache.current[convId] = merged;
        return merged;
      });
      setMsgOffset(prev => prev + arr.length);
      setHasMore(arr.length === MSG_LIMIT);
      setTimeout(() => {
        if (!scrollArea) return;
        const nextScrollHeight = scrollArea.scrollHeight || 0;
        scrollArea.scrollTop = previousScrollTop + Math.max(0, nextScrollHeight - previousScrollHeight);
      }, 0);
    } catch {
      if (activeConvRef.current?.id === convId) showErrToast('Meer berichten laden mislukt');
    }
    finally {
      if (activeConvRef.current?.id === convId) setLoadingMore(false);
    }
  }

  // ── Lokale pending-berichten backup ──────────────────────────────────────
  function savePending(tempId, convId, msg) {
    try {
      const key  = `pulse_pending_${user.uid}`;
      const list = JSON.parse(localStorage.getItem(key) || '[]');
      list.push({ tempId, convId, msg });
      localStorage.setItem(key, JSON.stringify(list));
    } catch (e) { console.warn('[Pulse] Fout:', e.message); }
  }
  function removePending(tempId) {
    try {
      const key  = `pulse_pending_${user.uid}`;
      const list = JSON.parse(localStorage.getItem(key) || '[]');
      localStorage.setItem(key, JSON.stringify(list.filter(m => m.tempId !== tempId)));
    } catch (e) { console.warn('[Pulse] Fout:', e.message); }
  }

  // ── Berichten ─────────────────────────────────────────────────────────────
  function stopTyping() {
    clearTimeout(typingTimer.current);
    const conv = activeConvRef.current;
    if (conv) {
      const typingStopPayload = {
        convId: conv.id,
        conversationId: conv.id,
        typing: false,
      };
      getSocket()?.emit('typing:stop', typingStopPayload);
      getSocket()?.emit('typing', typingStopPayload);
    }
  }

  function sendEditedMessage() {
    const socket = getSocket();
    if (editSubmitting || !editingMsg || !text.trim()) return;
    if (usesV2Protocol(activeConv)) {
      const trimmed = text.trim();
      const editedMessageId = editingMsg.id;
      setEditSubmitting(true);
      sendViaV2Qa({
        conv: activeConv,
        plaintext: encodeStructuredEditContent({ messageId: editedMessageId, text: trimmed }),
        contentVersion: 1,
      }).then(() => {
        setMessages(prev => prev.map(m => m.id === editedMessageId ? { ...m, text: trimmed, editedAt: new Date().toISOString() } : m));
        setEditingMsg(null); setText('');
        if (textareaRef.current) textareaRef.current.style.height = 'auto';
      }).catch((error) => showErrToast(getE2eeSendErrorMessage(error, 'Bericht bewerken mislukt')))
        .finally(() => setEditSubmitting(false));
      return;
    }
    if (!socket?.connected) {
      showErrToast('Geen verbinding. Probeer opnieuw zodra Pulse weer online is.');
      return;
    }
    if (!messageEditingEnabled) {
      showErrToast('Bericht bewerken is nog niet beschikbaar.');
      setEditingMsg(null);
      setText('');
      return;
    }
    if (!canEditMessage(editingMsg)) {
      showErrToast(ENCRYPTED_EDIT_UNAVAILABLE_MESSAGE);
      setEditingMsg(null);
      setText('');
      return;
    }
    const trimmed = text.trim();
    const editedMessageId = editingMsg.id;
    setEditSubmitting(true);
    socket.emit('message:edit', {
      convId: activeConv.id,
      msgId: editingMsg.id,
      newText: trimmed,
      featureFlagged: true,
    }, (res) => {
      setEditSubmitting(false);
      if (res?.error) {
        showErrToast(res.error);
        return;
      }
      setMessages(prev => prev.map(m => m.id === editedMessageId ? { ...m, text: trimmed, editedAt: new Date().toISOString() } : m));
      setEditingMsg(null);
      setText('');
      if (textareaRef.current) textareaRef.current.style.height = 'auto';
    });
  }

  function sendMessage() {
    const socket = getSocket();
    if (editingMsg) return sendEditedMessage();
    if (!text.trim() || !activeConv) return;
    const trimmedText = text.trim();
    const mentions = pendingMentions.filter(m => trimmedText.includes(`@${m.displayName}`)).map(m => m.uid);
    const replyContext = replyTo || null;
    const draftStorageConvId = activeConv.id;

    const resetComposer = (convIdForDraft) => {
      setText('');
      if (isV2QaEnabled) e2eeDraftsRef.current.delete(convIdForDraft);
      else localStorage.removeItem(`pulse_draft_${user.uid}_${convIdForDraft}`);
      setPendingMentions([]);
      setMentionSuggestions([]);
      if (textareaRef.current) textareaRef.current.style.height = 'auto';
      stopTyping();
    };

    const sendPreparedMessage = (conv) => {
      const recipientUserIds = getConversationRecipients(conv);
      const useV2 = usesV2Protocol(conv);
      if (useV2 && !e2eeV2QaRuntime?.ready) {
        // Startup registration is intentionally silent. Do not expose native
        // key or contract errors while the authenticated device is recovering.
        if (e2eeV2QaRuntime?.status === 'failed') {
          showErrToast('Beveiligde berichten zijn tijdelijk niet beschikbaar. Probeer het zo opnieuw.');
        }
        return false;
      }
      if (useV2 && conv.isGroup && !e2eeV2QaRuntime?.groupsEnabled) {
        showErrToast('Groeps-E2EE is niet ingeschakeld in deze testbuild.');
        return false;
      }
      if (useV2 && !conv.isGroup && recipientUserIds.length !== 1) {
        showErrToast('E2EE-ontvanger ontbreekt.');
        return false;
      }
      if (!useV2 && !socket?.connected && !shouldUseServiceTransport(conv)) {
        showErrToast('Geen verbinding. Controleer je internet en probeer opnieuw.');
        return false;
      }

      const tempId = `temp-${Date.now()}`;
      const optimisticMsg = {
        ...buildPendingMessage({
          text: trimmedText,
          conversationId: conv.id,
          userId: user.uid,
          replyTo: replyContext,
          protocol: resolvePendingMessageProtocol(conv),
          mentions,
        }),
        id: tempId,
        convId: conv.id,
        senderName: user.displayName || user.email,
        mentions,
        _key: tempId,
        _retryCount: 0,
      };
      const msg = buildSocketMessagePayload({
        conversationId: conv.id,
        localId: optimisticMsg.id,
        senderId: user.uid,
        senderName: user.displayName || user.email,
        senderDeviceId: currentDeviceId,
        plaintext: trimmedText,
        createdAt: optimisticMsg.createdAt,
        replyTo: replyContext,
        mentions,
      });

      setReplyTo(null);
      pendingTempIds.current.add(optimisticMsg.id);
      setMessages(prev => [...prev, optimisticMsg]);
      if (!useV2) savePending(optimisticMsg.id, conv.id, msg);
      setConversations(prev => applyConversationSummaryToList(prev, conv.id, optimisticMsg, msg.createdAt));
      const failTimer = setTimeout(() => {
        patchMessageAsFailed(optimisticMsg.id);
      }, 20000);

      if (useV2) {
        const structured = replyContext || mentions.length > 0;
        const encryptedPlaintext = structured
          ? encodeStructuredTextContent({ text: trimmedText, replyTo: replyContext, mentions })
          : trimmedText;
        sendViaV2Qa({
          conv,
          plaintext: encryptedPlaintext,
          displayText: trimmedText,
          replyTo: replyContext,
          mentions,
          ...(structured ? { contentVersion: 1 } : {}),
        }).then((savedMsg) => {
          clearTimeout(failTimer);
          pendingTempIds.current.delete(optimisticMsg.id);
          patchMessageAsSent(optimisticMsg.id, savedMsg, optimisticMsg.id);
          const normalizedSavedMessage = normalizeIncomingMessage(savedMsg, user.uid);
          setConversations((previous) => applyConversationSummaryToList(
            previous,
            conv.id,
            normalizedSavedMessage,
            normalizedSavedMessage.createdAt,
          ));
          storeTransientConversationMessage(conv.id, normalizedSavedMessage, { replaceMessageId: optimisticMsg.id });
        }).catch((error) => {
          clearTimeout(failTimer);
          patchMessageAsFailed(optimisticMsg.id);
          showErrToast(getE2eeSendErrorMessage(error));
        });
      } else if (shouldUseServiceTransport(conv)) {
        sendViaService({
          conv,
          plaintext: trimmedText,
          recipientUserIds,
          replyToMessageId: replyContext?.id || null,
          mentions,
        }).then((savedMsg) => {
          clearTimeout(failTimer);
          pendingTempIds.current.delete(optimisticMsg.id);
          patchMessageAsSent(optimisticMsg.id, savedMsg, optimisticMsg.id);
          const normalizedSavedMessage = normalizeIncomingMessage(savedMsg, user.uid);
          setConversations((previous) => applyConversationSummaryToList(
            previous,
            conv.id,
            normalizedSavedMessage,
            normalizedSavedMessage.createdAt,
          ));
          storeTransientConversationMessage(conv.id, normalizedSavedMessage, { replaceMessageId: optimisticMsg.id });
          removePending(optimisticMsg.id);
        }).catch((error) => {
          clearTimeout(failTimer);
          patchMessageAsFailed(optimisticMsg.id);
          showErrToast(error?.message || 'Bericht verzenden mislukt');
        });
      } else {
        socket.emit('message:send', { convId: conv.id, message: msg }, (savedMsg) => {
          clearTimeout(failTimer);
          if (savedMsg?.error || !savedMsg?.id) {
            patchMessageAsFailed(optimisticMsg.id);
            showErrToast('Bericht verzenden mislukt');
            return;
          }
          if (savedMsg?.id) {
            pendingTempIds.current.delete(optimisticMsg.id);
            patchMessageAsSent(optimisticMsg.id, savedMsg, optimisticMsg.id);
            const normalizedSavedMessage = normalizeIncomingMessage(savedMsg, user.uid);
            storeTransientConversationMessage(conv.id, normalizedSavedMessage, { replaceMessageId: optimisticMsg.id });
            removePending(optimisticMsg.id);
          }
        });
      }

      return true;
    };

    if (activeConv.isDraft) {
      if (!socket?.connected) {
        showErrToast('Geen verbinding. Controleer je internet en probeer opnieuw.');
        return;
      }
      socket.emit('conversation:create', {
        members: activeConv.members,
        memberNames: activeConv.memberNames,
        memberEmails: activeConv.memberEmails,
        isGroup: false,
      }, ({ convId, error }) => {
        if (error || !convId) {
          showErrToast(error || 'Gesprek kon niet worden aangemaakt');
          return;
        }

        const realConversation = {
          ...activeConv,
          id: convId,
          isDraft: false,
        };
        setConversations(prev => {
          const withoutDraft = prev.filter((conv) => conv.id !== activeConv.id && conv.id !== convId);
          return [realConversation, ...withoutDraft];
        });
        setActiveConv(realConversation);
        activeConvRef.current = realConversation;
        socket.emit('conversation:join', { convId });

        if (sendPreparedMessage(realConversation)) {
          resetComposer(draftStorageConvId);
        }
      });
      return;
    }

    if (sendPreparedMessage(activeConv)) {
      resetComposer(draftStorageConvId);
    }
  }

  function sendContactCardToConversation(conv, sharedContact) {
    const socket = getSocket();
    if ((!usesV2Protocol(conv) && !socket?.connected && !shouldUseServiceTransport(conv)) || !conv || !sharedContact) return;

    const normalizedSharedContact = {
      uid: sharedContact.uid || null,
      name: sharedContact.name || 'Contactpersoon',
      email: sharedContact.email || '',
    };
    const tempId = `temp-${Date.now()}`;
    const optimisticMsg = {
      ...buildPendingMessage({
        text: resolveOutgoingMessageDisplayText({
          plaintext: '',
          messageType: 'contact',
          sharedContact: normalizedSharedContact,
        }),
        conversationId: conv.id,
        userId: user.uid,
        type: 'contact',
        protocol: resolvePendingMessageProtocol(conv),
        sharedContact: normalizedSharedContact,
      }),
      id: tempId,
      convId: conv.id,
      senderName: user.displayName || user.email,
      _key: tempId,
      _retryCount: 0,
    };
    const isActiveConversation = activeConvRef.current?.id === conv.id;

    if (isActiveConversation) {
      pendingTempIds.current.add(optimisticMsg.id);
      setMessages(prev => [...prev, optimisticMsg]);
    }
    const failTimer = isActiveConversation
      ? setTimeout(() => {
          patchMessageAsFailed(optimisticMsg.id);
        }, 20000)
      : null;

    setConversations(prev => applyConversationSummaryToList(prev, conv.id, optimisticMsg, optimisticMsg.createdAt));

    if (usesV2Protocol(conv)) {
      sendViaV2Qa({
        conv,
        plaintext: encodeStructuredContactContent(normalizedSharedContact),
        displayText: optimisticMsg.text,
        contentVersion: 1,
      }).then((savedMsg) => {
        clearTimeout(failTimer);
        const normalized = normalizeIncomingMessage({ ...savedMsg, type: 'contact', messageType: 'contact', sharedContact: normalizedSharedContact }, user.uid);
        setConversations(previous => applyConversationSummaryToList(previous, conv.id, normalized, normalized.createdAt));
        if (!isActiveConversation) return;
        pendingTempIds.current.delete(optimisticMsg.id);
        patchMessageAsSent(optimisticMsg.id, { ...normalized, sharedContact: normalizedSharedContact }, optimisticMsg.id);
      }).catch((error) => {
        clearTimeout(failTimer);
        if (isActiveConversation) patchMessageAsFailed(optimisticMsg.id);
        showErrToast(getE2eeSendErrorMessage(error, 'Contactpersoon delen mislukt'));
      });
      return;
    }

    if (shouldUseServiceTransport(conv)) {
      const recipientUserIds = getConversationRecipients(conv);
      sendViaService({
        conv,
        plaintext: optimisticMsg.text,
        recipientUserIds,
        replyToMessageId: null,
        messageType: 'contact',
        sharedContact: normalizedSharedContact,
      }).then((savedMsg) => {
        clearTimeout(failTimer);
        const normalizedSavedMessage = normalizeIncomingMessage(savedMsg, user.uid);
        setConversations((previous) => applyConversationSummaryToList(
          previous,
          conv.id,
          normalizedSavedMessage,
          normalizedSavedMessage.createdAt,
        ));
        if (!isActiveConversation) return;
        pendingTempIds.current.delete(optimisticMsg.id);
        patchMessageAsSent(optimisticMsg.id, savedMsg, optimisticMsg.id);
        storeTransientConversationMessage(conv.id, normalizedSavedMessage, { replaceMessageId: optimisticMsg.id });
      }).catch((error) => {
        clearTimeout(failTimer);
        if (!isActiveConversation) return;
        patchMessageAsFailed(optimisticMsg.id);
        showErrToast(error?.message || 'Contactpersoon delen mislukt');
      });
      return;
    }

    socket.emit('message:send', {
      convId: conv.id,
      message: buildSocketMessagePayload({
        conversationId: conv.id,
        localId: optimisticMsg.id,
        senderId: user.uid,
        senderName: user.displayName || user.email,
        senderDeviceId: currentDeviceId,
        plaintext: optimisticMsg.text,
        messageType: 'contact',
        sharedContact: normalizedSharedContact,
        createdAt: optimisticMsg.createdAt,
      }),
    }, (savedMsg) => {
      clearTimeout(failTimer);
      if (savedMsg?.error || !savedMsg?.id) {
        if (isActiveConversation) {
          patchMessageAsFailed(optimisticMsg.id);
          showErrToast('Contactpersoon delen mislukt');
        }
        return;
      }
      if (isActiveConversation) {
        pendingTempIds.current.delete(optimisticMsg.id);
        patchMessageAsSent(optimisticMsg.id, savedMsg, optimisticMsg.id);
      }
      const normalizedSavedMessage = normalizeIncomingMessage(savedMsg, user.uid);
      storeTransientConversationMessage(conv.id, normalizedSavedMessage, { replaceMessageId: optimisticMsg.id });
    });
  }

  function retryMessage(failedMsg) {
    const socket = getSocket();
    if (!activeConv) return;
    const useV2 = usesV2Protocol(activeConv);
    if (!useV2 && !socket?.connected && !shouldUseServiceTransport(activeConv)) return;
    const retryCount = (failedMsg._retryCount || 0) + 1;
    const recipientUserIds = getConversationRecipients(activeConv);
    const retryPayload = buildRetryServicePayload(failedMsg);
    const retryScopeError = retryPayload.scopeError;
    if (retryScopeError) {
      showErrToast(retryScopeError);
      return;
    }
    patchMessageAsSending(failedMsg.id, retryCount);
    const failTimer = setTimeout(() => {
      patchMessageAsFailed(failedMsg.id);
    }, 20000);
    if (useV2) {
      sendViaV2Qa({ conv: activeConv, plaintext: retryPayload.plaintext }).then((savedMsg) => {
        clearTimeout(failTimer);
        pendingTempIds.current.delete(failedMsg.id);
        patchMessageAsSent(failedMsg.id, savedMsg, failedMsg.id);
        storeTransientConversationMessage(
          activeConv.id,
          normalizeIncomingMessage(savedMsg, user.uid),
          { replaceMessageId: failedMsg.id },
        );
      }).catch((error) => {
        clearTimeout(failTimer);
        patchMessageAsFailed(failedMsg.id);
        showErrToast(getE2eeSendErrorMessage(
          error,
          'Opnieuw versleuteld versturen mislukt'
        ));
      });
    } else if (shouldUseServiceTransport(activeConv)) {
      sendViaService({
        conv: activeConv,
        plaintext: retryPayload.plaintext,
        recipientUserIds,
        replyToMessageId: retryPayload.replyToMessageId,
        messageType: retryPayload.messageType,
        sharedContact: retryPayload.sharedContact,
      }).then((savedMsg) => {
        clearTimeout(failTimer);
        pendingTempIds.current.delete(failedMsg.id);
        patchMessageAsSent(failedMsg.id, savedMsg, failedMsg.id);
        removePending(failedMsg.id);
      }).catch((error) => {
        clearTimeout(failTimer);
        patchMessageAsFailed(failedMsg.id);
        showErrToast(error?.message || 'Opnieuw versturen mislukt');
      });
    } else {
      socket.emit('message:send', {
        convId: activeConv.id,
        message: buildSocketMessagePayload({
          conversationId: activeConv.id,
          localId: failedMsg.localId || failedMsg.id,
          senderId: user.uid,
          senderName: user.displayName || user.email,
          senderDeviceId: currentDeviceId,
          plaintext: retryPayload.plaintext,
          messageType: retryPayload.messageType,
          sharedContact: retryPayload.sharedContact,
          createdAt: new Date().toISOString(),
          replyTo: failedMsg.replyTo || null,
          mentions: Array.isArray(failedMsg.mentions) ? failedMsg.mentions : [],
        }),
      }, (savedMsg) => {
        clearTimeout(failTimer);
        if (savedMsg?.error || !savedMsg?.id) {
          patchMessageAsFailed(failedMsg.id);
          showErrToast('Opnieuw versturen mislukt');
          return;
        }
        pendingTempIds.current.delete(failedMsg.id);
        patchMessageAsSent(failedMsg.id, savedMsg, failedMsg.id);
        removePending(failedMsg.id);
      });
    }
  }

  function retryAllFailed() {
    const conv = activeConvRef.current;
    if (!conv) return;
    messages
      .filter(m => (m.deliveryState === 'failed' || m.failed) && (m._retryCount || 0) < 3)
      .forEach(msg => retryMessage(msg));
  }

  function toggleReaction(msgId, emoji) {
    const socket = getSocket();
    if (!activeConv) return;
    const targetText = getMessageDisplayText(messages.find((message) => message.id === msgId));
    const applyReactionPreview = (reactions, reactionAt = null) => {
      setConversations((previous) => applyConversationReactionSummaryToList(
        previous,
        activeConv.id,
        {
          messageId: msgId,
          emoji,
          reactorId: user.uid,
          reactions: normalizeSingleUserReaction(reactions || {}, user.uid),
          updatedAt: reactionAt || new Date().toISOString(),
          targetText,
        },
      ));
    };
    setMessages(prev => prev.map(m => (
      m.id === msgId ? { ...m, reactions: toggleSingleUserReaction(m.reactions || {}, emoji, user.uid) } : m
    )));
    if (usesV2Protocol(activeConv)) {
      sendViaV2Qa({
        conv: activeConv,
        plaintext: encodeStructuredReactionContent({ messageId: msgId, emoji }),
        contentVersion: 1,
      }).catch((error) => {
        setMessages(prev => prev.map(m => (
          m.id === msgId ? { ...m, reactions: toggleSingleUserReaction(m.reactions || {}, emoji, user.uid) } : m
        )));
        showErrToast(getE2eeSendErrorMessage(error, 'Reactie bijwerken mislukt'));
      });
      setReactionPickerMsgId(null);
      return;
    }
    if (shouldUseServiceTransport(activeConv)) {
      authFetch(`${BACKEND_URL}/api/messages/${activeConv.id}/${msgId}/react`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ emoji }),
      })
        .then(res => res.json().then(data => ({ ok: res.ok, data })))
        .then(({ ok, data }) => {
          if (!ok) throw new Error(data?.error || 'reaction_failed');
          setMessages(prev => prev.map(m => (
            m.id === msgId ? { ...m, reactions: normalizeSingleUserReaction(data.reactions || {}, user.uid) } : m
          )));
          applyReactionPreview(data.reactions, data.reactionAt);
        })
        .catch(() => {
          showErrToast('Reactie bijwerken mislukt');
        });
      setReactionPickerMsgId(null);
      return;
    }
    if (!socket?.connected) {
      showErrToast('Reactie bijwerken mislukt');
      return;
    }
    socket.emit('message:react', { convId: activeConv.id, msgId, emoji }, (data = {}) => {
      if (data.error) {
        showErrToast('Reactie bijwerken mislukt');
        return;
      }
      if (data.reactions) {
        setMessages(prev => prev.map(m => (
          m.id === msgId ? { ...m, reactions: normalizeSingleUserReaction(data.reactions || {}, user.uid) } : m
        )));
        applyReactionPreview(data.reactions, data.reactionAt);
      }
    });
    setReactionPickerMsgId(null);
  }

  async function forwardToConv(conv, { close = true, notify = true } = {}) {
    const socket = getSocket();
    if ((!usesV2Protocol(conv) && !socket?.connected && !shouldUseServiceTransport(conv)) || !forwardMsg) return false;
    const recipientUserIds = getConversationRecipients(conv);
    const forwardPayload = buildForwardServicePayload(forwardMsg);
    const forwardScopeError = forwardPayload.scopeError;
    if (forwardScopeError) {
      showErrToast(forwardScopeError);
      return false;
    }
    if (usesV2Protocol(conv)) {
      try {
        const isContact = forwardPayload.messageType === 'contact';
        await sendViaV2Qa({
          conv,
          plaintext: isContact
            ? encodeStructuredContactContent(forwardPayload.sharedContact)
            : encodeStructuredTextContent({ text: forwardPayload.plaintext }),
          displayText: forwardPayload.plaintext,
          contentVersion: 1,
        });
      } catch (error) {
        showErrToast(getE2eeSendErrorMessage(error, 'Doorsturen mislukt'));
        return false;
      }
      if (close) setForwardMsg(null);
      if (notify) showErrToast('📋 Bericht doorgestuurd');
      return true;
    }
    const msg = buildSocketMessagePayload({
      conversationId: conv.id,
      senderId: user.uid,
      senderName: user.displayName || user.email,
      senderDeviceId: currentDeviceId,
      plaintext: forwardPayload.plaintext,
      messageType: forwardPayload.messageType,
      sharedContact: forwardPayload.sharedContact,
    });
    if (shouldUseServiceTransport(conv)) {
      try {
        await sendViaService({
          conv,
          plaintext: forwardPayload.plaintext,
          recipientUserIds,
          replyToMessageId: null,
          messageType: forwardPayload.messageType,
          sharedContact: forwardPayload.sharedContact,
        });
      } catch {
        showErrToast('Doorsturen mislukt');
        return false;
      }
    } else {
      socket.emit('message:send', {
        convId: conv.id,
        message: msg,
      });
    }
    if (close) setForwardMsg(null);
    if (notify) showErrToast('📋 Bericht doorgestuurd');
    return true;
  }

  async function deleteMessage(msgId, scope) {
    try {
      const res = await authFetch(`${BACKEND_URL}/api/messages/${activeConv.id}/${msgId}?scope=${scope}`, { method: 'DELETE' });
      if (!res.ok) throw new Error('message_delete_failed');
      setMessages(prev => prev.filter(m => m.id !== msgId));
      return true;
    } catch (e) {
      console.warn('[Pulse] Fout:', e.message);
      showErrToast('Bericht verwijderen mislukt.');
      return false;
    }
  }

  // ── Groepen ───────────────────────────────────────────────────────────────
  function toggleGroupMember(contact) {
    setGroupMembers(prev => prev.find(c => c.uid === contact.uid) ? prev.filter(c => c.uid !== contact.uid) : [...prev, contact]);
  }

  function createGroup() {
    const socket = getSocket();
    if (!socket || !groupName.trim() || groupMembers.length === 0) return;
    const memberUids  = [user.uid, ...groupMembers.map(c => c.uid)];
    const memberNames = Object.fromEntries([[user.uid, user.displayName || user.email], ...groupMembers.map(c => [c.uid, c.displayName])]);
    const memberEmails = Object.fromEntries([[user.uid, user.email], ...groupMembers.map(c => [c.uid, c.email])].filter(([, email]) => email));
    socket.emit('conversation:create', { members: memberUids, memberNames, isGroup: true, groupName: groupName.trim() }, ({ convId, error }) => {
      if (error) return showErrToast(error);
      const conv = { id: convId, members: memberUids, memberNames, memberEmails, isGroup: true, groupName: groupName.trim(), creatorId: user.uid, adminIds: [user.uid] };
      setShowNewGroup(false); setGroupName(''); setGroupMembers([]);
      openConversation(conv); loadConversations();
    });
  }

  function renameGroup(nextGroupName) {
    const socket = getSocket();
    const groupNameValue = String(nextGroupName || '').trim();
    if (!socket || !activeConv?.isGroup || !groupNameValue) return Promise.resolve(false);
    return new Promise((resolve) => {
      let settled = false;
      const timeout = window.setTimeout(() => { settled = true; resolve(false); }, 10000);
      socket.emit('conversation:rename', { convId: activeConv.id, groupName: groupNameValue }, (res = {}) => {
        if (settled) return;
        settled = true;
        window.clearTimeout(timeout);
        const conversation = res.conversation;
        if (res.error || !conversation?.id) { resolve(false); return; }
        setConversations(prev => prev.map(conv => conv.id === conversation.id ? { ...conv, ...conversation } : conv));
        setActiveConv(prev => prev?.id === conversation.id ? { ...prev, ...conversation } : prev);
        resolve(true);
      });
    });
  }

  function promoteGroupAdmin(uid, displayName) {
    const socket = getSocket();
    if (!socket || !activeConv?.isGroup || !uid) return;
    socket.emit('conversation:promoteAdmin', { convId: activeConv.id, uid }, (res = {}) => {
      if (res.error) return showErrToast(res.error);
      if (!res.request?.id) return;
      showErrToast({ text: `Verzoek om ${displayName || 'dit groepslid'} beheerder te maken is verstuurd.`, tone: 'success' });
    });
  }

  function relinquishGroupAdmin() {
    const socket = getSocket();
    if (!socket || !activeConv?.isGroup) return;
    setConfirmDialog({
      title: 'Beheerderrol opgeven',
      message: 'Weet je het zeker?',
      hideCancel: true,
      confirmLabel: 'Opgeven',
      confirmIcon: 'trash',
      onConfirm: () => {
        socket.emit('conversation:relinquishAdmin', { convId: activeConv.id }, (res = {}) => {
          if (res.error) {
            return showErrToast(
              res.error === 'last_group_admin'
                ? 'Maak eerst een ander groepslid beheerder.'
                : res.error,
            );
          }
          if (res.conversation?.id) {
            setConversations(prev => prev.map(conv => conv.id === res.conversation.id ? { ...conv, ...res.conversation } : conv));
            setActiveConv(prev => prev?.id === res.conversation.id ? { ...prev, ...res.conversation } : prev);
          }
          showErrToast({ title: 'Beheerderrol opgegeven', text: 'Je hebt je beheerderrol opgegeven.', tone: 'success' });
        });
      },
    });
  }

  function addMemberToGroup(contact, { closeAfterAdd = true } = {}) {
    const socket = getSocket();
    if (!socket || !activeConv) return;
    socket.emit('conversation:addMember', { convId: activeConv.id, uid: contact.uid, displayName: contact.displayName }, (res = {}) => {
      if (res.error) return showErrToast(res.error);
      setActiveConv(prev => ({
        ...prev,
        members:     [...prev.members, contact.uid],
        memberNames: { ...prev.memberNames, [contact.uid]: contact.displayName },
        memberEmails: { ...prev.memberEmails, ...(contact.email ? { [contact.uid]: contact.email } : {}) },
      }));
      if (closeAfterAdd) setAddingMember(false);
    });
  }

  function removeMemberFromGroup(uid) {
    const socket = getSocket();
    if (!socket || !activeConv) return;
    const memberName = uid === user?.uid
      ? (user?.displayName || user?.email || 'dit groepslid')
      : (activeConv.memberNames?.[uid] || 'dit groepslid');
    setConfirmDialog({
      title: 'Groepslid verwijderen',
      message: `Weet je zeker dat je ${memberName} uit de groep wilt verwijderen?`,
      hideCancel: true,
      confirmLabel: 'Verwijderen uit groep',
      confirmIcon: 'trash',
      onConfirm: () => {
        socket.emit('conversation:removeMember', { convId: activeConv.id, uid }, (res = {}) => {
          if (res.error) return showErrToast(res.error);
          setActiveConv(prev => {
            const members     = prev.members.filter(m => m !== uid);
            const memberNames = { ...prev.memberNames };
            delete memberNames[uid];
            return { ...prev, members, memberNames };
          });
        });
      },
    });
  }

  function leaveGroup() {
    const socket = getSocket();
    if (!socket || !activeConv?.isGroup) return;
    const convId = activeConv.id;
    const performLeave = () => {
      socket.emit('conversation:removeMember', { convId, uid: user.uid }, (res = {}) => {
        if (res.error) return showErrToast(res.error);
        setSessionMessagesForConversation(convId, []);
        delete msgCache.current[convId];
        setConversations(prev => prev.filter(conv => conv.id !== convId));
        setActiveConv(null);
        setMessages([]);
        showErrToast({ text: 'Je hebt de groep verlaten.', tone: 'success' });
      });
    };
    setConfirmDialog({
      title: 'Groep verlaten',
      message: 'Groep verlaten? Je verlaat deze groep en ziet het gesprek niet meer in je lijst.',
      confirmLabel: 'Groep verlaten',
      hideCancel: true,
      onConfirm: performLeave,
    });
  }

  function dissolveGroup() {
    const socket = getSocket();
    if (!socket || !activeConv?.isGroup) return;
    const convId = activeConv.id;
    setConfirmDialog({
      title: 'Groep opheffen',
      message: `Weet je zeker dat je ${activeConv.groupName || 'deze groep'} wilt opheffen? Dit kan niet ongedaan worden gemaakt.`,
      confirmLabel: 'Groep opheffen',
      confirmIcon: 'trash',
      hideCancel: true,
      onConfirm: () => {
        socket.emit('conversation:dissolveGroup', { convId }, (res = {}) => {
          if (res.error) return showErrToast(res.error);
          setSessionMessagesForConversation(convId, []);
          delete msgCache.current[convId];
          setConversations(prev => prev.filter(conv => conv.id !== convId));
          setActiveConv(prev => (prev?.id === convId ? null : prev));
          setMessages(prev => (activeConvRef.current?.id === convId ? [] : prev));
          showErrToast({ text: 'De groep is opgeheven.', tone: 'success' });
        });
      },
    });
  }

  return {
    conversations, setConversations,
    activeConv, setActiveConv,
    messages, setMessages,
    loadingConvs, loadingMsgs, hasMore, loadingMore, msgOffset, setMsgOffset,
    currentDeviceId,
    loadConversations, openConversation, deleteConversation, clearConversationHistoryHard, hardDeleteConversation, loadMoreMessages, fetchConversationMessages,
    sendMessage, sendEditedMessage, stopTyping, retryMessage, retryAllFailed, toggleReaction,
    sendContactCardToConversation,
    forwardToConv, deleteMessage,
    toggleGroupMember, createGroup, renameGroup, promoteGroupAdmin, relinquishGroupAdmin, addMemberToGroup, removeMemberFromGroup, leaveGroup, dissolveGroup,
    storeTransientConversationMessage, removeDeletedChildConversations,
    removeRetainedMessages,
  };
}
