import useMessageFocus from '../hooks/useMessageFocus';
// src/screens/ChatScreen.js
import React, { useState, useEffect, useRef, lazy, Suspense, useCallback, useMemo } from 'react';
import { signOut } from 'firebase/auth';
import { canEditMessage, ENCRYPTED_EDIT_UNAVAILABLE_MESSAGE } from '../lib/e2ee/policy';
import { useFeatureFlag } from '../context/FeatureFlagsContext';
import { Delete, Message, Trash2 } from '../components/Icons';
import ChatInput from '../components/ChatInput';
import InlineConversationSearch from '../components/InlineConversationSearch';
import usePhoneDisplay, { useTabletLandscape } from '../hooks/usePhoneDisplay';
import { getConversationSearchMatches } from '../lib/conversationSearch';
import useScrollNewSentMessage from '../hooks/useScrollNewSentMessage';
import ChatHeader from '../components/ChatHeader';
import GroupCallPicker, { getGroupCallMembers } from '../components/GroupCallPicker';
import ConversationSearchPanel from '../components/ConversationSearchPanel';
import AllStarredMessagesPanel from '../components/AllStarredMessagesPanel';
import PulseAdminPanel from '../components/PulseAdminPanel';
import PulseSystemChat from '../components/PulseSystemChat';
import PulseSystemProfile from '../components/PulseSystemProfile';
import { serializeForwardedAnnouncement } from '../lib/forwardedAnnouncement';
import ChatSidebar from '../components/ChatSidebar';
import MessageList from '../components/MessageList';
import MsgContextMenu from '../components/MsgContextMenu';
import BlockConfirmModal from '../components/BlockConfirmModal';
import BrowserCallOverlay from '../components/BrowserCallOverlay';
import PulseConfirmSheet from '../components/PulseConfirmSheet';
import useConversations from '../hooks/useConversations';
import useChat from '../hooks/useChat';
import useProfile from '../hooks/useProfile';
import useContacts from '../hooks/useContacts';
import useRealtimeSync from '../hooks/useRealtimeSync';
import useMessageExistenceSync from '../hooks/useMessageExistenceSync';
import useBrowserCall from '../hooks/useBrowserCall';
import useAndroidE2eeV2QaRuntime from '../hooks/useAndroidE2eeV2QaRuntime';
import useSwipeBack from '../hooks/useSwipeBack';
import { auth, db } from '../firebase';
import { doc, getDoc, updateDoc } from 'firebase/firestore';
import {
  addNativeCallStatusListener,
  consumeNativeCallFollowUpAction,
  getNativeCallCapabilities,
  nativeCallErrorMessage,
  startNativeAudioCall,
  startNativeVideoCall,
} from '../services/nativeCall';
import { addNativeChatBackListener, getNativeSystemBarOverlap, setNativeChatBackEnabled } from '../services/nativeNavigation';
import { browserCallErrorMessage } from '../services/browserCall';
import { loadPulseCallHistory } from '../services/callHistory';
import { BACKEND_URL } from '../services/socket';
import { clearPulseUserStorage, copyTextToClipboard, readCachedMessages, writeCachedMessages } from '../utils';

const ChatModals = lazy(() => import('../components/ChatModals'));

export default function ChatScreen({ user, socket = null, onlineUsers = new Set(), inactiveUsers = new Set(), isParent, isChild = false, parentActivityBadge = 0, parentToast = null, onDismissParentToast, onOpenDashboard, showParentDashboard = false, setShowParentDashboard, onParentActivitiesViewed, initialConvId = null, onConvIdHandled, openSystemChat = false, onSystemChatHandled, serviceTransportReady = false, minimizedNativeCall = null }) {
  useMessageFocus();
  const messageEditingEnabled = useFeatureFlag('message_editing');
  const draftIndicatorsEnabled = useFeatureFlag('draft_indicators');
  const markConversationUnreadEnabled = useFeatureFlag('mark_conversation_unread');
  // ── UI state ──────────────────────────────────────────────────────────────
  const [text,           setText]           = useState('');
  const [draftPreviews,  setDraftPreviews]   = useState({});
  const [unreadCounts,   setUnreadCounts]   = useState({});
  const [manuallyUnreadConversationIds, setManuallyUnreadConversationIds] = useState(() => {
    try {
      const stored = JSON.parse(localStorage.getItem(`pulse_manually_unread_conversations_${user.uid}`) || '[]');
      return Array.isArray(stored) ? stored.filter((id) => typeof id === 'string') : [];
    } catch {
      return [];
    }
  });
  const [activeTab,      setActiveTab]      = useState('chats');
  const [searchQuery,    setSearchQuery]    = useState('');
  const [chatFilter,     setChatFilter]     = useState('all');
  const [selectedGroupId, setSelectedGroupId] = useState(null);
  const [convLabels,     setConvLabels]     = useState(() => { try { return JSON.parse(localStorage.getItem(`pulse_labels_${user.uid}`) || '{}'); } catch { return {}; } });
  const [showGroupInfo,  setShowGroupInfo]  = useState(false);
  const [headerConversationActions, setHeaderConversationActions] = useState(null);
  const [addingMember,   setAddingMember]   = useState(false);
  const [showContactProfile, setShowContactProfile] = useState(false);
  const [contactProfileContact, setContactProfileContact] = useState(null);
  const [confirmDialog,  setConfirmDialog]  = useState(null);
  const [nativeCallCapabilities, setNativeCallCapabilities] = useState({
    audio: false,
    video: false,
    browserFallback: false,
  });
  const [callLaunchPending, setCallLaunchPending] = useState(false);
  const [groupCallPicker, setGroupCallPicker] = useState(null);
  const [callHistory, setCallHistory] = useState([]);
  const [callHistoryLoading, setCallHistoryLoading] = useState(false);
  const [callHistoryError, setCallHistoryError] = useState('');
  const [callHistoryRefreshVersion, setCallHistoryRefreshVersion] = useState(0);
  const [replyTo,        setReplyTo]        = useState(null);
  const [showChatSearch, setShowChatSearch] = useState(false);
  const [conversationPanelMode, setConversationPanelMode] = useState('search');
  const [chatSearch,     setChatSearch]     = useState('');
  const [chatSearchIdx,  setChatSearchIdx]  = useState(0);
  const [deleteMenuMsgId, setDeleteMenuMsgId] = useState(null);
  const [editingMsg,     setEditingMsg]     = useState(null);
  const [editSubmitting, setEditSubmitting] = useState(false);
  const [reactionPickerMsgId, setReactionPickerMsgId] = useState(null);
  const [forwardMsg,     setForwardMsg]     = useState(null);
  const [dnd, setDnd]   = useState(() => localStorage.getItem('pulse_dnd') === '1');
  const dndRef           = useRef(dnd);
  const [announcementNotifications, setAnnouncementNotifications] = useState(true);
  const [showNewGroup,   setShowNewGroup]   = useState(false);
  const [groupName,      setGroupName]      = useState('');
  const [groupMembers,   setGroupMembers]   = useState([]);
  const [showProfile,    setShowProfile]    = useState(false);
  const [mentionSuggestions, setMentionSuggestions] = useState([]);
  const [mentionSelIdx,  setMentionSelIdx]  = useState(0);
  const [pendingMentions, setPendingMentions] = useState([]);
  const [errToast,       setErrToast]       = useState('');
  const [contextMenu,    setContextMenu]    = useState(null); // { msg, isOwn, x, y }
  const [starredMsgs,    setStarredMsgs]    = useState(() => { try { return JSON.parse(localStorage.getItem(`pulse_starred_${user.uid}`) || '[]'); } catch { return []; } });
  const [pinnedMsgs,     setPinnedMsgs]     = useState(() => { try { return JSON.parse(localStorage.getItem(`pulse_pinned_msgs_${user.uid}`) || '{}'); } catch { return {}; } });
  const [deleteConfirm,  setDeleteConfirm]  = useState(null); // { msgId, isOwn }
  const [showStarredMsgs, setShowStarredMsgs] = useState(false);
  const [showAllStarredMessages, setShowAllStarredMessages] = useState(false);
  const [hydratedStarredMessages, setHydratedStarredMessages] = useState([]);
  const [loadingAllStarredMessages, setLoadingAllStarredMessages] = useState(false);
  const [showPulseAdmin, setShowPulseAdmin] = useState(false);
  const [showPulseSystemChat, setShowPulseSystemChat] = useState(false);
  const [showPulseSystemProfile, setShowPulseSystemProfile] = useState(false);
  const [systemAnnouncements, setSystemAnnouncements] = useState([]);
  const [isPulseAdmin, setIsPulseAdmin] = useState(false);
  const [allStarredReturnToSettings, setAllStarredReturnToSettings] = useState(false);
  const [jumpToMsgId,     setJumpToMsgId]     = useState(null);
  const [conversationSelectionMode, setConversationSelectionMode] = useState(false);
  const [selectedConversationIds, setSelectedConversationIds] = useState([]);
  const [messageSelectionMode, setMessageSelectionMode] = useState(false);
  const [selectedMessageIds, setSelectedMessageIds] = useState([]);
  const [mutedConversationIds, setMutedConversationIds] = useState(() => {
    try { return JSON.parse(localStorage.getItem(`pulse_muted_conversations_${user.uid}`) || '[]'); } catch { return []; }
  });
  const jumpTimer = useRef(null);
  const chatMainRef = useRef(null);

  function handleJumpToMsg(msgId) {
    clearTimeout(jumpTimer.current);
    setJumpToMsgId(msgId);
    jumpTimer.current = setTimeout(() => setJumpToMsgId(null), 2500);
  }

  const errToastTimer  = useRef(null);
  const msgCache       = useRef({});
  const messagesRef    = useRef([]);
  const msgEndRef      = useRef(null);
  const msgsAreaRef    = useRef(null);
  const textareaRef    = useRef(null);
  const typingTimer    = useRef(null);
  const activeConvRef  = useRef(null);
  const conversationsRef = useRef([]);
  const audioCtxRef    = useRef(null);
  const chatSearchRef  = useRef(null);
  const isPhoneDisplay = usePhoneDisplay();
  const isTabletLandscape = useTabletLandscape();
  const inlineSearch = Boolean(showChatSearch && !showStarredMsgs && isPhoneDisplay);
  const closeConversationSearch = useCallback(() => {
    chatSearchRef.current?.blur();
    setShowChatSearch(false);
    setChatSearch('');
    setChatSearchIdx(0);
  }, []);
  const composerFocusTimerRef = useRef(null);
  const mutedConversationIdsRef = useRef(mutedConversationIds);

  const keepLatestMessageVisible = useCallback(() => {
    const area = msgsAreaRef.current;
    if (!area) return;

    // Alleen een gesprek dat al onderaan stond, volgt het toetsenbord. Dit
    // voorkomt dat een focus een gelezen deel van het gesprek verspringt.
    const distanceFromBottom = area.scrollHeight - area.scrollTop - area.clientHeight;
    if (distanceFromBottom > 56) return;

    // Android verkleint de WebView iets ná focus. Eén uitlijning nadat die
    // viewportwijziging is afgerond voorkomt de zichtbare dubbele sprong.
    window.clearTimeout(composerFocusTimerRef.current);
    composerFocusTimerRef.current = window.setTimeout(() => {
      const area = msgsAreaRef.current;
      if (area) area.scrollTop = area.scrollHeight;
    }, 240);
  }, []);

  useEffect(() => () => window.clearTimeout(composerFocusTimerRef.current), []);

  const showErrToast = useCallback((msg) => {
    setErrToast(msg);
    clearTimeout(errToastTimer.current);
    errToastTimer.current = setTimeout(() => setErrToast(''), 4000);
  }, []);

  useEffect(() => {
    let active = true;
    getNativeCallCapabilities().then((capabilities) => {
      if (active) setNativeCallCapabilities(capabilities);
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let listener = null;
    let active = true;
    addNativeCallStatusListener((event) => {
      if (active && event?.status === 'failed') {
        showErrToast(nativeCallErrorMessage({ code: event.code }));
      }
    }).then((handle) => {
      if (active) listener = handle;
      else handle?.remove?.();
    });
    return () => {
      active = false;
      listener?.remove?.();
    };
  }, [showErrToast]);

  function toggleDnd() {
    const next = !dndRef.current;
    dndRef.current = next; setDnd(next);
    localStorage.setItem('pulse_dnd', next ? '1' : '0');
  }
  useEffect(() => {
    let active = true;
    getDoc(doc(db, 'users', user.uid)).then((snapshot) => {
      if (!active || !snapshot.exists()) return;
      setAnnouncementNotifications(snapshot.data()?.notificationPreferences?.announcements !== false);
    }).catch(() => {});
    return () => { active = false; };
  }, [user.uid]);
  const toggleAnnouncementNotifications = useCallback(async () => {
    const next = !announcementNotifications;
    setAnnouncementNotifications(next);
    try {
      await updateDoc(doc(db, 'users', user.uid), { 'notificationPreferences.announcements': next });
    } catch {
      setAnnouncementNotifications(!next);
      showErrToast('Meldingsvoorkeur opslaan mislukt.');
    }
  }, [announcementNotifications, showErrToast, user.uid]);
  function persistMutedConversationIds(nextIds) {
    mutedConversationIdsRef.current = nextIds;
    setMutedConversationIds(nextIds);
    localStorage.setItem(`pulse_muted_conversations_${user.uid}`, JSON.stringify(nextIds));
  }
  function toggleConversationMute(convId = activeConv?.id) {
    if (!convId) return;
    const nextIds = mutedConversationIdsRef.current.includes(convId)
      ? mutedConversationIdsRef.current.filter((id) => id !== convId)
      : [...mutedConversationIdsRef.current, convId];
    persistMutedConversationIds(nextIds);
  }
  const handleShowContextMenu = useCallback((e, msg) => {
    e.preventDefault?.();
    if (messageSelectionMode) return;
    setReactionPickerMsgId(null);
    setContextMenu({
      msg,
      isOwn: msg.senderId === user.uid,
      x: e.clientX,
      y: e.clientY,
      anchorRect: e.anchorRect || null,
    });
  }, [messageSelectionMode, user.uid]);
  function handleStar(msgId) {
    setStarredMsgs(prev => {
      const next = prev.includes(msgId) ? prev.filter(id => id !== msgId) : [...prev, msgId];
      localStorage.setItem(`pulse_starred_${user.uid}`, JSON.stringify(next));
      return next;
    });
  }
  function handlePin(msg) {
    const convId = activeConv?.id;
    if (!convId) return;
    setPinnedMsgs(prev => {
      const next = { ...prev };
      if (next[convId]?.id === msg.id) delete next[convId];
      else next[convId] = { id: msg.id, text: msg.text };
      localStorage.setItem(`pulse_pinned_msgs_${user.uid}`, JSON.stringify(next));
      return next;
    });
  }
  function handleDeleteRequest(msg) {
    setContextMenu(null);
    setReactionPickerMsgId(null);
    setMessageSelectionMode(true);
    setSelectedMessageIds([msg.id]);
  }
  function toggleConversationSelection(convId) {
    setSelectedConversationIds((prev) => prev.includes(convId) ? prev.filter((id) => id !== convId) : [...prev, convId]);
  }
  function enterConversationSelection() {
    setConversationSelectionMode(true);
    setSelectedConversationIds([]);
  }
  function cancelConversationSelection() {
    setConversationSelectionMode(false);
    setSelectedConversationIds([]);
  }
  function enterMessageSelection() {
    setContextMenu(null);
    setMessageSelectionMode(true);
    setSelectedMessageIds([]);
  }
  function openStarredMessages() {
    setChatSearch('');
    setChatSearchIdx(0);
    setConversationPanelMode('starred');
    setShowChatSearch(false);
    setShowStarredMsgs(true);
  }
  function openConversationSearch() {
    setChatSearch('');
    setChatSearchIdx(0);
    setJumpToMsgId(null);
    setShowStarredMsgs(false);
    setConversationPanelMode('search');
    setShowChatSearch(true);
  }
  async function openConversationAndRun(conv, action) {
    await openConversation(conv);
    action?.();
  }

  async function openConversationForMessageSelection(conv) {
    // Alleen een brede tablet/desktop in ligstand kan een profielpaneel naast
    // de chat behouden. Een brede telefoon in ligstand heeft een lage hoogte
    // en blijft één schermvlak; sluit daar eerst Profiel zodat de selectie
    // niet onzichtbaar onder het paneel wordt geactiveerd.
    const keepsProfileBesideChat = window.matchMedia('(min-width: 768px) and (orientation: landscape) and (min-height: 521px)').matches;
    if (!keepsProfileBesideChat) {
      setShowContactProfile(false);
      setContactProfileContact(null);
    }
    await openConversationAndRun(conv, enterMessageSelection);
  }

  function cancelMessageSelection() {
    setMessageSelectionMode(false);
    setSelectedMessageIds([]);
  }
  function toggleMessageSelection(msgId) {
    setSelectedMessageIds((prev) => prev.includes(msgId) ? prev.filter((id) => id !== msgId) : [...prev, msgId]);
  }
  function openDeleteConversationConfirm(conv) {
    if (!conv?.id) return;
    const conversationName = getConvName(conv) || 'dit gesprek';
    setConfirmDialog({
      title: `Verwijder chat met ${conversationName}?`,
      hideCancel: true,
      confirmLabel: 'Verwijderen',
      confirmIcon: 'trash',
      onConfirm: async () => {
        await deleteConversation?.(null, conv.id, { skipConfirm: true });
      },
    });
  }
  function openClearConversationConfirm(conv) {
    if (!conv?.id) return;
    setConfirmDialog({
      type: 'clear-chat',
      title: 'Deze chat wissen?',
      checkboxLabel: 'Berichten met ster opslaan',
      checkboxDefault: false,
      hideCancel: true,
      confirmLabel: 'Chat wissen',
      confirmIcon: 'trash',
      onConfirm: async ({ keepStarred } = {}) => {
        if (!keepStarred) {
          const cachedMessageIds = Array.isArray(msgCache.current?.[conv.id])
            ? msgCache.current[conv.id].map((message) => message?.id).filter(Boolean)
            : [];
          const openMessageIds = activeConvRef.current?.id === conv.id
            ? (messages || []).map((message) => message?.id).filter(Boolean)
            : [];
          const idsToUnstar = new Set([...cachedMessageIds, ...openMessageIds]);
          if (idsToUnstar.size > 0) {
            setStarredMsgs((prev) => {
              const next = prev.filter((msgId) => !idsToUnstar.has(msgId));
              localStorage.setItem(`pulse_starred_${user.uid}`, JSON.stringify(next));
              return next;
            });
          }
        }
        await clearConversationHistoryHard?.(conv.id);
      },
    });
  }
  function handleDeleteSelectedMessages() {
    if (!selectedMessageIds.length) return;
    const selectedMessageIdSet = new Set(selectedMessageIds);
    const selectedMessages = messages.filter((message) => selectedMessageIdSet.has(message.id));
    const allOwn = selectedMessages.every((message) => message.senderId === user.uid);
    setDeleteConfirm({
      msgIds: selectedMessageIds,
      isOwn: allOwn,
      count: selectedMessageIds.length,
      onComplete: cancelMessageSelection,
    });
  }
  function deleteSelectedConversations() {
    if (!selectedConversationIds.length) return;
    setConfirmDialog({
      title: 'Chats verwijderen',
      message: `${selectedConversationIds.length} gesprek${selectedConversationIds.length === 1 ? '' : 'ken'} verwijderen?`,
      confirmLabel: 'Chats verwijderen',
      confirmIcon: 'trash',
      hideCancel: true,
      onConfirm: async () => {
        for (const convId of selectedConversationIds) {
          // eslint-disable-next-line no-await-in-loop
          await deleteConversation(null, convId, { skipConfirm: true });
        }
        cancelConversationSelection();
      },
    });
  }
  const setConvLabel = (convId, label) => {
    const next = label ? { ...convLabels, [convId]: label } : Object.fromEntries(Object.entries(convLabels).filter(([k]) => k !== convId));
    setConvLabels(next);
    localStorage.setItem(`pulse_labels_${user.uid}`, JSON.stringify(next));
  };

  // ── Hooks ─────────────────────────────────────────────────────────────────
  const e2eeV2QaRuntime = useAndroidE2eeV2QaRuntime({ user });
  const draftIndicatorsVisible = draftIndicatorsEnabled || e2eeV2QaRuntime.enabled === true;
  const {
    conversations, setConversations, activeConv, setActiveConv,
    messages, setMessages, loadingConvs, loadingMsgs, hasMore, loadingMore, currentDeviceId,
    loadConversations, openConversation, deleteConversation, clearConversationHistoryHard, loadMoreMessages, fetchConversationMessages,
    sendMessage, stopTyping, retryMessage, retryAllFailed, toggleReaction,
    sendContactCardToConversation,
    forwardToConv, deleteMessage,
    toggleGroupMember, createGroup, renameGroup, promoteGroupAdmin, relinquishGroupAdmin, addMemberToGroup, removeMemberFromGroup, leaveGroup, dissolveGroup,
    storeTransientConversationMessage, removeDeletedChildConversations, removeRetainedMessages,
  } = useConversations({
    user, text, setText, setActiveTab, setShowChatSearch, setChatSearch,
    replyTo, setReplyTo, editingMsg, setEditingMsg, editSubmitting, setEditSubmitting,
    setReactionPickerMsgId, forwardMsg, setForwardMsg,
    pendingMentions, setPendingMentions, setMentionSuggestions,
    setUnreadCounts, convLabels, setConvLabels,
    groupName, setGroupName, groupMembers, setGroupMembers,
    setShowNewGroup, setAddingMember,
    showErrToast, setConfirmDialog,
    msgCache, msgsAreaRef, activeConvRef, conversationsRef, textareaRef, typingTimer,
    serviceTransportReady,
    messageEditingEnabled,
    e2eeV2QaRuntime,
  });

  useEffect(() => { setGroupCallPicker(null); }, [activeConv?.id]);

  useEffect(() => {
    if (!activeConv?.id) return undefined;
    const container = chatMainRef.current;
    if (!container) return undefined;
    let active = true;
    let requestId = 0;
    const updateOverlap = async () => {
      const currentRequest = ++requestId;
      const overlap = await getNativeSystemBarOverlap();
      if (!active || currentRequest !== requestId || !overlap) return;
      container.style.setProperty('--pulse-chat-status-overlap', `${overlap.top}px`);
      container.style.setProperty('--pulse-chat-navigation-overlap', `${overlap.bottom}px`);
    };
    updateOverlap();
    const retry = window.setTimeout(updateOverlap, 500);
    window.addEventListener('resize', updateOverlap);
    window.addEventListener('orientationchange', updateOverlap);
    window.visualViewport?.addEventListener('resize', updateOverlap);
    return () => {
      active = false;
      window.clearTimeout(retry);
      window.removeEventListener('resize', updateOverlap);
      window.removeEventListener('orientationchange', updateOverlap);
      window.visualViewport?.removeEventListener('resize', updateOverlap);
      container.style.removeProperty('--pulse-chat-status-overlap');
      container.style.removeProperty('--pulse-chat-navigation-overlap');
    };
  }, [activeConv?.id]);

  useEffect(() => {
    if (!openSystemChat) return;
    setShowPulseSystemChat(true); setShowPulseSystemProfile(false); setShowPulseAdmin(false); setActiveConv(null); onSystemChatHandled?.();
  }, [openSystemChat, onSystemChatHandled, setActiveConv]);

  // Android sends its system back action through PulseNavigation. Keep the
  // current surface in a ref so the listener is always able to close the
  // foreground view instead of letting Android close the entire activity.
  const nativeBackSurfaceRef = useRef({
    hasConversation: false,
    groupCallPicker: false,
    inlineSearch: false,
    pulseAdmin: false,
    pulseSystemChat: false,
    pulseSystemProfile: false,
  });
  const [sidebarBackAvailable, setSidebarBackAvailable] = useState(false);

  useEffect(() => {
    nativeBackSurfaceRef.current = {
      hasConversation: Boolean(activeConv?.id),
      groupCallPicker: Boolean(groupCallPicker),
      inlineSearch,
      pulseAdmin: showPulseAdmin,
      pulseSystemChat: showPulseSystemChat,
      pulseSystemProfile: showPulseSystemProfile,
    };
  }, [activeConv?.id, groupCallPicker, inlineSearch, showPulseAdmin, showPulseSystemChat, showPulseSystemProfile]);

  useEffect(() => {
    let mounted = true;
    let listener = null;
    addNativeChatBackListener(() => {
      if (nativeBackSurfaceRef.current.groupCallPicker) {
        setGroupCallPicker(null);
        return;
      }
      if (nativeBackSurfaceRef.current.inlineSearch) {
        closeConversationSearch();
        return;
      }
      const sidebarBack = { handled: false };
      window.dispatchEvent(new CustomEvent('pulse:sidebar-back', { detail: sidebarBack }));
      if (sidebarBack.handled) return;
      const surface = nativeBackSurfaceRef.current;
      if (surface.pulseSystemProfile) {
        setShowPulseSystemProfile(false);
        return;
      }
      if (surface.pulseAdmin) {
        setShowPulseAdmin(false);
        return;
      }
      if (surface.pulseSystemChat) {
        setShowPulseSystemChat(false);
        return;
      }
      if (surface.hasConversation) {
        setActiveConv(null);
      }
    }).then((handle) => {
      if (mounted) listener = handle;
      else handle?.remove?.();
    });
    return () => {
      mounted = false;
      listener?.remove?.();
      setNativeChatBackEnabled(false);
    };
  }, [closeConversationSearch, setActiveConv]);

  useEffect(() => {
    setNativeChatBackEnabled(Boolean(
      activeConv?.id
      || showPulseAdmin
      || showPulseSystemChat
      || showPulseSystemProfile
      || sidebarBackAvailable
    ));
  }, [activeConv?.id, showPulseAdmin, showPulseSystemChat, showPulseSystemProfile, sidebarBackAvailable]);

  useSwipeBack(chatMainRef, () => setActiveConv(null), Boolean(activeConv?.id) && !messageSelectionMode);

  const callHistoryRefreshKey = useMemo(() => conversations.map((conversation) => (
    [
      conversation.id,
      conversation.lastMessageType,
      conversation.lastCallEvent?.sessionId,
      conversation.lastMessageAt || conversation.updatedAt,
    ].filter(Boolean).join(':')
  )).join('|'), [conversations]);

  useEffect(() => {
    if (activeTab !== 'calls') return undefined;
    let cancelled = false;
    setCallHistoryLoading(true);
    setCallHistoryError('');
    loadPulseCallHistory({ user, conversations, currentDeviceId })
      .then((history) => {
        if (!cancelled) setCallHistory(history);
      })
      .catch(() => {
        if (!cancelled) setCallHistoryError('Oproepen konden niet worden geladen.');
      })
      .finally(() => {
        if (!cancelled) setCallHistoryLoading(false);
      });
    return () => { cancelled = true; };
  }, [activeTab, callHistoryRefreshKey, callHistoryRefreshVersion, conversations, currentDeviceId, user]);

  useEffect(() => {
    messagesRef.current = messages;
  }, [messages]);

  const markConversationUnread = useCallback((conv) => {
    if (!conv?.id) return;
    setManuallyUnreadConversationIds((previous) => {
      const nextIds = previous.includes(conv.id) ? previous : [...previous, conv.id];
      localStorage.setItem(`pulse_manually_unread_conversations_${user.uid}`, JSON.stringify(nextIds));
      return nextIds;
    });
    setActiveTab('chats');
    setActiveConv(null);
  }, [user.uid, setActiveConv]);

  const visibleUnreadCounts = useMemo(() => {
    if (manuallyUnreadConversationIds.length === 0) return unreadCounts;
    const nextCounts = { ...unreadCounts };
    manuallyUnreadConversationIds.forEach((conversationId) => {
      nextCounts[conversationId] = Math.max(1, Number(nextCounts[conversationId] || 0));
    });
    return nextCounts;
  }, [manuallyUnreadConversationIds, unreadCounts]);

  const clearManuallyUnreadConversation = useCallback((conversationId) => {
    if (!conversationId) return;
    setManuallyUnreadConversationIds((previous) => {
      if (!previous.includes(conversationId)) return previous;
      const nextIds = previous.filter((id) => id !== conversationId);
      localStorage.setItem(`pulse_manually_unread_conversations_${user.uid}`, JSON.stringify(nextIds));
      return nextIds;
    });
  }, [user.uid]);

  const openConversationWithUnreadClear = useCallback(async (conversation) => {
    if (conversation?.isPulseSystem) {
      setShowPulseSystemChat(true);
      setShowPulseSystemProfile(false);
      setShowPulseAdmin(false);
      setActiveConv(null);
      return;
    }
    // A normal conversation must replace every Pulse system surface. Otherwise
    // its row becomes active in the sidebar while the read-only system chat
    // keeps rendering in the main panel.
    setShowPulseSystemChat(false);
    setShowPulseSystemProfile(false);
    setShowPulseAdmin(false);
    clearManuallyUnreadConversation(conversation?.id);
    return openConversation(conversation);
  }, [clearManuallyUnreadConversation, openConversation, setActiveConv]);

  const refreshSystemAnnouncements = useCallback(() => {
    let active = true;
    user.getIdToken().then((token) => fetch(`${BACKEND_URL}/api/announcements`, {
      headers: { Authorization: `Bearer ${token}` },
    })).then((response) => response.ok ? response.json() : { announcements: [] })
      .then((value) => { if (active) setSystemAnnouncements(Array.isArray(value.announcements) ? value.announcements : []); })
      .catch(() => { if (active) setSystemAnnouncements([]); });
    return () => { active = false; };
  }, [user]);

  useEffect(() => refreshSystemAnnouncements(), [refreshSystemAnnouncements]);

  useEffect(() => {
    let active = true;
    user.getIdToken().then((token) => fetch(`${BACKEND_URL}/api/admin/announcements/access`, { headers: { Authorization: `Bearer ${token}` } }))
      .then((response) => response.ok ? response.json() : { isPulseAdmin: false })
      .then((value) => { if (active) setIsPulseAdmin(value.isPulseAdmin === true); })
      .catch(() => { if (active) setIsPulseAdmin(false); });
    return () => { active = false; };
  }, [user]);

  const chatListConversations = useMemo(() => {
    const latest = systemAnnouncements[0] || null;
    const systemConversation = {
      id: 'pulse-system', isGroup: true, isPulseSystem: true, groupName: 'Pulse',
      members: [user.uid], memberNames: { [user.uid]: 'Pulse' },
      lastMessage: latest?.title || 'Officiële aankondigingen',
      announcementType: latest?.type,
      lastMessageAt: latest?.publishedAt || latest?.createdAt || '1970-01-01T00:00:00.000Z',
      updatedAt: latest?.publishedAt || latest?.createdAt || '1970-01-01T00:00:00.000Z',
    };
    return [...conversations.filter((conversation) => conversation.id !== systemConversation.id), systemConversation];
  }, [conversations, systemAnnouncements, user.uid]);

  const formatDraftPreview = useCallback((value) => String(value || '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 90), []);

  // E2EE-concepten blijven alleen in het geheugen; gewone concepten worden
  // lokaal opgeslagen en kunnen bij het openen opnieuw worden gelezen.
  useEffect(() => {
    if (!draftIndicatorsVisible) {
      setDraftPreviews({});
      return;
    }
    if (e2eeV2QaRuntime.enabled) return;
    const storedDrafts = {};
    conversations.forEach((conversation) => {
      const preview = formatDraftPreview(localStorage.getItem(`pulse_draft_${user.uid}_${conversation.id}`));
      if (preview) storedDrafts[conversation.id] = preview;
    });
    setDraftPreviews(storedDrafts);
  }, [conversations, draftIndicatorsVisible, e2eeV2QaRuntime.enabled, formatDraftPreview, user.uid]);

  useEffect(() => {
    if (!draftIndicatorsVisible || !activeConv?.id || editingMsg) return;
    const preview = formatDraftPreview(text);
    setDraftPreviews((current) => {
      if (preview && current[activeConv.id] === preview) return current;
      if (!preview && !current[activeConv.id]) return current;
      const next = { ...current };
      if (preview) next[activeConv.id] = preview;
      else delete next[activeConv.id];
      return next;
    });
  }, [activeConv?.id, draftIndicatorsVisible, editingMsg, formatDraftPreview, text]);

  const {
    contacts, setContacts, pinnedContacts, friendRequests, setFriendRequests,
    contactSuccess, setContactSuccess, showAddContact, setShowAddContact,
    contactEmail, setContactEmail, contactNickname, setContactNickname,
    contactRelation, setContactRelation, contactErr, friendRequestActionErr, contactLoading,
    showNewChat, setShowNewChat, searchEmail, setSearchEmail,
    searchResult, searchErr, friendReqSent, setFriendReqSent, friendReqLoading, friendRequestAction,
    pendingFriendRequest,
    sentFriendRequests, showFriendRequestsPanel, setShowFriendRequestsPanel,
    renamingContact, setRenamingContact, sharingContact, setSharingContact,
    shareRecipients, setShareRecipients, viewingSharedContact, setViewingSharedContact,
    renameValue, setRenameValue,
    loadContacts, loadFriendRequests, loadBlockedContacts, markFriendRequestSeen,
    getContactNickname, saveContactNickname, getContactDisplayName, findConvWithUid,
    addContact, sendFriendRequestToEmail, remindPendingFriendRequest, cancelPendingFriendRequest, acceptFriendRequest, declineFriendRequest,
    remindFriendRequestById, cancelFriendRequestById,
    removeContact, togglePin, startChatWithContact, searchUser, startConversationWith,
    clearPendingFriendRequestState,
    blockedContacts, setBlockedContacts,
    parentBlockedUids, setParentBlockedUids,
    blockingContact, setBlockingContact, blockContact, unblockContact,
  } = useContacts({
    user, conversations, setConversations, activeConv, setActiveConv,
    setMessages, setConvLabels, openConversation, loadConversations,
    showErrToast, setConfirmDialog,
  });

  const { typing, typingName, typingByConv, pausedFeatures, mentionToast, clearMentionToast } = useChat({
    user, socket, activeConvRef, conversationsRef, messagesRef, msgCache, msgsAreaRef, dndRef, audioCtxRef,
    mutedConversationIdsRef,
    loadConversations, loadContacts, loadFriendRequests, markFriendRequestSeen, setMessages, setConversations, setUnreadCounts,
    setFriendRequests, setContacts, setActiveConv,
    setBlockedContacts, setParentBlockedUids, showErrToast, setConfirmDialog,
    onReconnect: retryAllFailed,
    onOpenMentionConversation: openConversation,
    onTransientMessage: storeTransientConversationMessage,
    e2eeV2QaRuntime,
  });

  // Central invalidation layer: local socket handlers keep the UI responsive,
  // while this hook reloads the affected API lists for every domain event and
  // fully reconciles them when the device comes back online.
  useRealtimeSync({
    user,
    socket,
    loadConversations,
    loadContacts,
    loadFriendRequests,
    loadBlockedContacts,
  });

  useMessageExistenceSync({
    user, socket, conversationId: activeConv?.id, messages, removeMessages: removeRetainedMessages,
  });

  useEffect(() => {
    mutedConversationIdsRef.current = mutedConversationIds;
  }, [mutedConversationIds]);

  useEffect(() => {
    cancelMessageSelection();
  }, [activeConv?.id]);

  const {
    profileTab, setProfileTab, newName, setNewName, photoPreview, setPhotoPreview,
    profileLoading, profileMsg, setProfileMsg, newUsername, newPassword, setNewPassword,
    confirmPassword, setConfirmPassword, showNewPassword, setShowNewPassword,
    passwordLoading, passwordMsg, chatBg, chatBgLoading, chatBgTab, setChatBgTab,
    chatBgMsg, showAvatarBuilder, setShowAvatarBuilder, avatarOptions, setAvatarOptions,
    groupPhotoLoading, historyRules, setHistoryRules,
    childHistoryRulesByUid, setChildHistoryRulesByUid,
    historyChildren, historySettingsLoading, historySettingsSavingTarget, historySettingsMsg,
    photoInputRef, bgInputRef, openProfile,
    handlePhotoChange, saveProfile, changePassword,
    uploadChatBgPhoto, saveChatBgColor, removeChatBg, uploadGroupPhoto, handleDeleteAccount,
    loadHistorySettings, saveHistorySettings, saveChildHistorySettings,
  } = useProfile({ user, activeConv, setActiveConv, setConversations, showErrToast, setConfirmDialog, isParent });

  // ── Effects ───────────────────────────────────────────────────────────────
  useEffect(() => () => clearTimeout(typingTimer.current), []);
  useEffect(() => {
    if (!initialConvId || !conversations.length) return;
    const conv = conversations.find(c => c.id === initialConvId);
    if (conv) { openConversation(conv); onConvIdHandled?.(); }
  }, [conversations, initialConvId, onConvIdHandled, openConversation]);
  useEffect(() => {
    let active = true;
    const openPendingCallConversation = async () => {
      const action = await consumeNativeCallFollowUpAction();
      if (!active || !action) return;
      const contact = contacts.find((entry) => entry.uid === action.peerUid) || {
        uid: action.peerUid,
        displayName: action.displayName,
      };
      startChatWithContact(contact);
    };
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') openPendingCallConversation();
    };
    openPendingCallConversation();
    window.addEventListener('focus', openPendingCallConversation);
    document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      active = false;
      window.removeEventListener('focus', openPendingCallConversation);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [contacts, startChatWithContact]);
  // Intentionally run once on mount to avoid re-fetch loops from recreated callbacks.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { loadConversations(); loadContacts(); loadFriendRequests(); loadBlockedContacts(); }, []);
  useEffect(() => {
    const handler = (event) => {
      // Een kindaccount kan zojuist uit de database zijn verwijderd. Om geen
      // verouderde lijst terug te tonen, verwijder het ouder-kindgesprek
      // direct uit de lokale staat en cache. Daarna bevestigt de serverrefresh
      // de definitieve lijst.
      if (event?.type === 'pulse:child-removed') {
        removeDeletedChildConversations(event.detail?.childUid);
      }
      loadContacts({ force: true });
      loadConversations({ force: true });
    };
    window.addEventListener('pulse:child-added', handler);
    window.addEventListener('pulse:child-removed', handler);
    return () => { window.removeEventListener('pulse:child-added', handler); window.removeEventListener('pulse:child-removed', handler); };
  }, [loadContacts, loadConversations, removeDeletedChildConversations]);
  useEffect(() => {
    if (!conversations.length || !contacts.length) return;
    const stored = (() => { try { return JSON.parse(localStorage.getItem(`pulse_labels_${user.uid}`) || '{}'); } catch { return {}; } })();
    let updated = false;
    contacts.forEach(contact => {
      const rel = contact.relation;
      if (rel !== 'familie' && rel !== 'vrienden') return;
      const conv = conversations.find(c => !c.isGroup && c.members?.includes(contact.id || contact.uid));
      if (conv && !stored[conv.id]) { stored[conv.id] = rel; updated = true; }
    });
    const pending = (() => { try { return JSON.parse(localStorage.getItem(`pulse_pending_labels_${user.uid}`) || '{}'); } catch { return {}; } })();
    let pendingChanged = false;
    Object.entries(pending).forEach(([uid, rel]) => {
      const conv = conversations.find(c => !c.isGroup && c.members?.includes(uid));
      if (conv && !stored[conv.id]) { stored[conv.id] = rel; updated = true; delete pending[uid]; pendingChanged = true; }
    });
    if (pendingChanged) localStorage.setItem(`pulse_pending_labels_${user.uid}`, JSON.stringify(pending));
    if (updated) { localStorage.setItem(`pulse_labels_${user.uid}`, JSON.stringify(stored)); setConvLabels(stored); }
  }, [conversations, contacts, user.uid]);
  useEffect(() => {
    if (!deleteMenuMsgId) return;
    const close = () => setDeleteMenuMsgId(null);
    document.addEventListener('click', close);
    return () => document.removeEventListener('click', close);
  }, [deleteMenuMsgId]);
  useEffect(() => {
    if (!reactionPickerMsgId) return;
    const close = (event) => {
      if (event.key === 'Escape') setReactionPickerMsgId(null);
    };
    document.addEventListener('keydown', close);
    return () => document.removeEventListener('keydown', close);
  }, [reactionPickerMsgId]);
  useEffect(() => {
    function onKeyDown(e) {
      if (e.key !== 'Escape') return;
      if (showAddContact) { setShowAddContact(false); setContactEmail(''); }
      else if (showNewChat)   { setShowNewChat(false); setSearchEmail(''); }
      else if (showNewGroup)  { setShowNewGroup(false); setGroupName(''); setGroupMembers([]); }
      else if (showProfile)   setShowProfile(false);
      else if (showGroupInfo) { setShowGroupInfo(false); setAddingMember(false); }
    }
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [setContactEmail, setSearchEmail, setShowAddContact, setShowNewChat, showAddContact, showGroupInfo, showNewChat, showNewGroup, showProfile]);

  const visibleMessages = useMemo(
    () => {
      const blockedUidSet = new Set(blockedContacts.map((contact) => contact.uid));
      return messages.filter((message) => (
        message.senderId === user.uid || !blockedUidSet.has(message.senderId)
      ));
    },
    [blockedContacts, messages, user.uid],
  );
  const inlineSearchMatches = useMemo(() => getConversationSearchMatches(visibleMessages, chatSearch), [visibleMessages, chatSearch]);
  useScrollNewSentMessage({ conversationId: activeConv?.id, messages: visibleMessages, currentUserId: user.uid, areaRef: msgsAreaRef });
  const handleMessageReaction = useCallback((msgId, emoji) => {
    toggleReaction(msgId, emoji);
  }, [toggleReaction]);
  const handleMessageRetry = useCallback((msg) => {
    retryMessage(msg);
  }, [retryMessage]);
  const handleOpenReactionPicker = useCallback((msgId) => {
    setContextMenu(null);
    setReactionPickerMsgId((current) => (current === msgId ? current : msgId));
  }, []);
  const handleCloseReactionPicker = useCallback(() => {
    setReactionPickerMsgId(null);
  }, []);
  const openUnifiedContactProfile = useCallback((contact, options = {}) => {
    if (!contact) return;
    setRenameValue(getContactNickname(contact.uid) || contact.displayName || '');
    setContactProfileContact(contact);
    if (!options.preserveActiveConversation) {
      startChatWithContact(contact);
    }
    setShowContactProfile(true);
  }, [getContactNickname, setRenameValue, startChatWithContact]);
  const handleViewSharedContact = useCallback((sc) => {
    const existingContact = contacts.find((contact) =>
      (sc?.uid && contact.uid === sc.uid)
      || (!!sc?.email && !!contact.email && contact.email.toLowerCase() === sc.email.toLowerCase())
    );
    if (existingContact) {
      openUnifiedContactProfile(existingContact);
      return;
    }
    setFriendReqSent(false);
    setViewingSharedContact({ ...sc, isAlreadyContact: contacts.some(c => c.uid === sc?.uid) });
  }, [contacts, openUnifiedContactProfile, setFriendReqSent, setViewingSharedContact]);

  // ── Helpers ───────────────────────────────────────────────────────────────
  function sendContactCard(toContact, sharedContact) {
    const conv = findConvWithUid(toContact.uid);
    if (!conv) return;
    sendContactCardToConversation(conv, {
      uid: sharedContact.uid,
      name: getContactDisplayName(sharedContact),
      email: sharedContact.email || '',
    });
    setSharingContact(null);
  }
  const contactsByUid = useMemo(() => new Map(contacts.map((contact) => [contact.uid, contact])), [contacts]);
  const getOtherUid = useCallback((conv) => {
    if (conv?.isGroup) return null;
    return conv?.members?.find((memberUid) => memberUid !== user.uid);
  }, [user.uid]);
  const getConvName = useCallback((conv) => {
    if (conv.isGroup) return conv.groupName || 'Groepsgesprek';
    const otherUid = getOtherUid(conv);
    const liveContact = contactsByUid.get(otherUid);
    return getContactDisplayName(liveContact || { uid: otherUid, displayName: conv.memberNames?.[otherUid] || '' }) || conv.memberNames?.[otherUid] || 'Contactpersoon';
  }, [contactsByUid, getContactDisplayName, getOtherUid]);
  const getConvPhoto = useCallback((conv) => {
    if (conv.isGroup) return null;
    return contactsByUid.get(getOtherUid(conv))?.photoURL || null;
  }, [contactsByUid, getOtherUid]);
  const resolveCallPeer = useCallback((uid) => {
    const contact = contactsByUid.get(uid);
    return {
      displayName: getContactDisplayName(contact || { uid, displayName: '' }) || 'Pulse-gebruiker',
      photoURL: contact?.photoURL || '',
    };
  }, [contactsByUid, getContactDisplayName]);
  const loadAllStarredMessages = useCallback(async () => {
    if (!starredMsgs.length) {
      setHydratedStarredMessages([]);
      return;
    }

    setLoadingAllStarredMessages(true);
    const starredIds = new Set(starredMsgs);
    const resolved = [];

    // E2EE-v2 slaat de berichtgeschiedenis alleen versleuteld op. Haal voor
    // het steroverzicht daarom per gesprek de lokale, beveiligde geschiedenis
    // op in plaats van een leesbare localStorage-cache te gebruiken.
    for (const conversation of conversations) {
      let source = conversation.id === activeConv?.id
        ? messages
        : (msgCache.current[conversation.id] || readCachedMessages(user.uid, conversation.id));
      if (!source.some((message) => starredIds.has(message?.id))) {
        try {
          // Bewaar alleen in het geheugen; fetchConversationMessages gebruikt
          // voor E2EE de native versleutelde geschiedenis op dit apparaat.
          source = await fetchConversationMessages(conversation.id, { limit: 120 });
          msgCache.current[conversation.id] = source;
        } catch {
          // Een niet-beschikbaar gesprek mag de overige sterberichten niet
          // blokkeren. Het verschijnt zodra de beveiligde historie beschikbaar is.
        }
      }
      source
        .filter((message) => starredIds.has(message?.id))
        .forEach((message) => {
          resolved.push({
            conversation,
            conversationName: getConvName(conversation),
            senderName: message.senderName || '',
            message,
          });
        });
    }

    setHydratedStarredMessages(resolved);
    setLoadingAllStarredMessages(false);
  }, [activeConv?.id, conversations, fetchConversationMessages, getConvName, messages, starredMsgs, user.uid]);

  const allStarredMessages = useMemo(() => {
    const byMessage = new Map();
    const add = (item) => {
      if (!item?.conversation?.id || !item?.message?.id) return;
      byMessage.set(`${item.conversation.id}:${item.message.id}`, item);
    };

    conversations.forEach((conversation) => {
      const source = conversation.id === activeConv?.id
        ? messages
        : (msgCache.current[conversation.id] || readCachedMessages(user.uid, conversation.id));
      source
        .filter((message) => starredMsgs.includes(message?.id))
        .forEach((message) => add({
          conversation,
          conversationName: getConvName(conversation),
          senderName: message.senderName || '',
          message,
        }));
    });
    hydratedStarredMessages.forEach(add);

    return [...byMessage.values()].sort((left, right) => (
      new Date(right.message.createdAt || 0) - new Date(left.message.createdAt || 0)
    ));
  }, [activeConv?.id, conversations, getConvName, hydratedStarredMessages, messages, starredMsgs, user.uid]);
  const browserCall = useBrowserCall({
    user,
    resolvePeer: resolveCallPeer,
    // ChromeOS runs Pulse through Android ARC. It must not launch the native
    // Core-Telecom service, but can safely use the same WebRTC call path as
    // Pulse Web. Android phones never receive this flag.
    allowNativeRuntime: nativeCallCapabilities.browserFallback === true,
  });
  const nativeCallE2eeReady = nativeCallCapabilities.e2eeRequired !== true || e2eeV2QaRuntime.ready;
  const nativeAudioCallingAvailable = nativeCallCapabilities.audio && nativeCallE2eeReady;
  const nativeVideoCallingAvailable = nativeCallCapabilities.video && nativeCallE2eeReady;
  const audioCallingAvailable = nativeAudioCallingAvailable || browserCall.supported;
  const videoCallingAvailable = nativeVideoCallingAvailable || browserCall.supported;

  async function handleStartCall(contact = null, mediaType = 'audio') {
    if (callLaunchPending) return;
    const pausedFeature = mediaType === 'video' ? 'video' : 'call';
    if (pausedFeatures?.[pausedFeature]) {
      showErrToast(`${mediaType === 'video' ? 'Videobellen' : 'Bellen'} is gepauzeerd door je ouder.`);
      return;
    }
    const selectedContact = contact?.uid ? contact : null;
    if (!selectedContact && (!activeConv || activeConv.isGroup)) return;
    const calleeUid = selectedContact?.uid || getOtherUid(activeConv);
    if (!calleeUid || blockedContacts.some((contact) => contact.uid === calleeUid) || parentBlockedUids.includes(calleeUid)) {
      showErrToast('Dit contact kan niet worden gebeld.');
      return;
    }

    setCallLaunchPending(true);
    try {
      const callTarget = {
        calleeUid,
        displayName: selectedContact ? getContactDisplayName(selectedContact) : getConvName(activeConv),
        photoURL: selectedContact ? (selectedContact.photoURL || null) : getConvPhoto(activeConv),
      };
      // The capability probe runs asynchronously after this screen mounts. Refresh it
      // at the moment of action so an Android call never falls through to WebRTC.
      const capabilities = await getNativeCallCapabilities();
      setNativeCallCapabilities(capabilities);
      const nativeMediaSupported = mediaType === 'video'
        ? capabilities.video
        : capabilities.audio;
      const nativeCallingAvailable = nativeMediaSupported
        && (capabilities.e2eeRequired !== true || e2eeV2QaRuntime.ready);
      if (nativeMediaSupported && !nativeCallingAvailable) {
        showErrToast('Beveiligde oproepen worden nog voorbereid. Probeer het over enkele seconden opnieuw.');
        return;
      }
      if (nativeCallingAvailable) {
        await (mediaType === 'video'
          ? startNativeVideoCall(callTarget)
          : startNativeAudioCall(callTarget));
      } else {
        await browserCall.startCall({ ...callTarget, mediaType });
      }
    } catch (error) {
      const nativeCallingAvailable = mediaType === 'video'
        ? nativeVideoCallingAvailable
        : nativeAudioCallingAvailable;
      showErrToast(nativeCallingAvailable
        ? nativeCallErrorMessage(error)
        : browserCallErrorMessage(error, mediaType));
      if (nativeCallingAvailable) {
        const capabilities = await getNativeCallCapabilities();
        setNativeCallCapabilities(capabilities);
      }
    } finally {
      setCallLaunchPending(false);
    }
  }
  const handleStartAudioCall = (contact = null) => handleStartCall(contact, 'audio');
  const handleStartVideoCall = (contact = null) => handleStartCall(contact, 'video');
  const handleDeleteCallHistory = useCallback(async (rows = []) => {
    const uniqueRows = Array.from(new Map(rows
      .filter((row) => row?.call?.conversationId && row?.call?.id)
      .map((row) => [`${row.call.conversationId}:${row.call.id}`, row]))
      .values());
    if (!uniqueRows.length) return;

    const token = await user.getIdToken();
    const results = await Promise.all(uniqueRows.map(async ({ call }) => {
      const response = await fetch(`${BACKEND_URL}/api/messages/${encodeURIComponent(call.conversationId)}/${encodeURIComponent(call.id)}?scope=self`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!response.ok) throw new Error('call_history_delete_failed');
      return call;
    }));

    const removedByConversation = new Map();
    results.forEach((call) => {
      const ids = removedByConversation.get(call.conversationId) || new Set();
      ids.add(call.id);
      removedByConversation.set(call.conversationId, ids);
    });
    removedByConversation.forEach((ids, conversationId) => {
      writeCachedMessages(user.uid, conversationId, readCachedMessages(user.uid, conversationId)
        .filter((message) => !ids.has(message.id)));
    });
    const removed = new Set(results.map((call) => `${call.conversationId}:${call.id}`));
    setCallHistory((current) => current.filter((call) => !removed.has(`${call.conversationId}:${call.id}`)));
  }, [user]);
  const handleClearCallHistory = useCallback(async (rows = []) => {
    await handleDeleteCallHistory(rows);
  }, [handleDeleteCallHistory]);

  // ── Render ────────────────────────────────────────────────────────────────
  const browserCallVisible = browserCall.call?.status === 'call';
  // Portrait tablets use the same single-pane transition as phones. The
  // official Pulse surfaces are rendered in chat-main too, so they need the
  // same open state as an ordinary conversation.
  const mainSurfaceOpen = Boolean(activeConv || showPulseSystemChat || showPulseSystemProfile || showPulseAdmin);

  return (
    <div className={`app-screen${isTabletLandscape ? ' app-screen--tablet-landscape' : ''}${mainSurfaceOpen ? ' chat-open' : ''}${browserCallVisible ? ' browser-call-layout-active' : ''}`}>

      <ChatSidebar
        user={user}
        mainSurfaceOpen={mainSurfaceOpen}
        onlineUsers={onlineUsers} inactiveUsers={inactiveUsers}
        dnd={dnd} onToggleDnd={toggleDnd}
        announcementNotifications={announcementNotifications} onToggleAnnouncementNotifications={toggleAnnouncementNotifications}
        searchQuery={searchQuery} setSearchQuery={setSearchQuery}
        activeTab={activeTab} setActiveTab={setActiveTab}
        chatFilter={chatFilter} setChatFilter={setChatFilter}
        selectedGroupId={selectedGroupId} setSelectedGroupId={setSelectedGroupId}
        friendRequests={friendRequests} sentFriendRequests={sentFriendRequests}
        showFriendRequestsPanel={showFriendRequestsPanel} setShowFriendRequestsPanel={setShowFriendRequestsPanel}
        contacts={contacts} conversations={chatListConversations}
        sharingContact={sharingContact} setSharingContact={setSharingContact}
        shareRecipients={shareRecipients} setShareRecipients={setShareRecipients}
        onShareContact={sendContactCard}
        activeConv={activeConv} showChatSearch={showChatSearch} loadingConvs={loadingConvs}
        convLabels={convLabels} pinnedContacts={pinnedContacts}
        unreadCounts={visibleUnreadCounts} typingByConv={typingByConv} draftPreviews={draftPreviews} photoPreview={photoPreview}
        incomingUnreadCounts={unreadCounts}
        manuallyUnreadConversationIds={manuallyUnreadConversationIds}
        isParent={isParent} isChild={isChild} parentActivityBadge={parentActivityBadge}
        onOpenDashboard={onOpenDashboard}
        showParentDashboard={showParentDashboard}
        setShowParentDashboard={setShowParentDashboard}
        onParentActivitiesViewed={onParentActivitiesViewed}
        setLabelMenuConvId={() => {}}
        nativeAudioCallingAvailable={audioCallingAvailable}
        videoCallingAvailable={videoCallingAvailable}
        callLaunchPending={callLaunchPending}
        callHistory={callHistory}
        minimizedNativeCall={minimizedNativeCall}
        callHistoryLoading={callHistoryLoading}
        callHistoryError={callHistoryError}
        onRefreshCallHistory={() => setCallHistoryRefreshVersion((version) => version + 1)}
        onDeleteCallHistory={handleDeleteCallHistory}
        onClearCallHistory={handleClearCallHistory}
        onStartAudioCall={handleStartAudioCall}
        onStartVideoCall={handleStartVideoCall}
        onNativeBackAvailabilityChange={setSidebarBackAvailable}
        showNewChat={showNewChat}
        setShowNewChat={setShowNewChat}
        searchEmail={searchEmail}
        setSearchEmail={setSearchEmail}
        searchErr={searchErr}
        searchResult={searchResult}
        searchUser={searchUser}
        startConversationWith={startConversationWith}
        showNewGroup={showNewGroup}
        setShowNewGroup={setShowNewGroup}
        groupName={groupName}
        setGroupName={setGroupName}
        groupMembers={groupMembers}
        toggleGroupMember={toggleGroupMember}
        createGroup={createGroup}
        showAddContact={showAddContact}
        setShowAddContact={setShowAddContact}
        contactEmail={contactEmail}
        setContactEmail={setContactEmail}
        contactNickname={contactNickname}
        setContactNickname={setContactNickname}
        contactRelation={contactRelation}
        setContactRelation={setContactRelation}
        contactErr={contactErr}
        contactLoading={contactLoading}
        addContact={addContact}
        clearPendingFriendRequestState={clearPendingFriendRequestState}
        onOpenProfile={() => { setShowProfile(true); openProfile(); }}
        showProfile={showProfile}
        contactProfileVisible={showContactProfile}
        onCloseContactProfile={() => { setShowContactProfile(false); setContactProfileContact(null); }}
        groupInfoVisible={showGroupInfo}
        onCloseGroupInfo={() => setShowGroupInfo(false)}
        onShowChatsFromContextPanel={() => setActiveConv(null)}
        setShowProfile={setShowProfile}
        profileTab={profileTab}
        setProfileTab={setProfileTab}
        newName={newName}
        setNewName={setNewName}
        newUsername={newUsername}
        showNewPassword={showNewPassword}
        setShowNewPassword={setShowNewPassword}
        newPassword={newPassword}
        setNewPassword={setNewPassword}
        confirmPassword={confirmPassword}
        setConfirmPassword={setConfirmPassword}
        passwordLoading={passwordLoading}
        passwordMsg={passwordMsg}
        profileMsg={profileMsg}
        profileLoading={profileLoading}
        historyRules={historyRules}
        setHistoryRules={setHistoryRules}
        childHistoryRulesByUid={childHistoryRulesByUid}
        setChildHistoryRulesByUid={setChildHistoryRulesByUid}
        historyChildren={historyChildren}
        historySettingsLoading={historySettingsLoading}
        historySettingsSavingTarget={historySettingsSavingTarget}
        historySettingsMsg={historySettingsMsg}
        chatBgTab={chatBgTab}
        setChatBgTab={setChatBgTab}
        chatBgMsg={chatBgMsg}
        chatBg={chatBg}
        chatBgLoading={chatBgLoading}
        saveProfile={saveProfile}
        changePassword={changePassword}
        saveHistorySettings={saveHistorySettings}
        saveChildHistorySettings={saveChildHistorySettings}
        uploadChatBgPhoto={uploadChatBgPhoto}
        saveChatBgColor={saveChatBgColor}
        removeChatBg={removeChatBg}
        handlePhotoChange={handlePhotoChange}
        handleDeleteAccount={handleDeleteAccount}
        photoInputRef={photoInputRef}
        bgInputRef={bgInputRef}
        showAvatarBuilder={showAvatarBuilder}
        setShowAvatarBuilder={setShowAvatarBuilder}
        avatarOptions={avatarOptions}
        onAvatarSaved={(photoURL, opts) => {
          setAvatarOptions(opts);
          setPhotoPreview(photoURL);
          localStorage.setItem(`pulse_photo_${user.uid}`, photoURL);
          setShowAvatarBuilder(false);
          setProfileMsg('Avatar opgeslagen!');
        }}
        onProfileHistoryOpen={loadHistorySettings}
        onRequestSettingsLogout={() => {
          setConfirmDialog({
            title: 'Uitloggen',
            message: 'Weet je zeker dat je wilt uitloggen?',
            hideCancel: true,
            confirmLabel: 'Uitloggen',
            confirmIcon: 'logout',
            onConfirm: async () => {
              clearPulseUserStorage(user.uid);
              await signOut(auth);
            },
          });
        }}
        onAcceptFriendRequest={acceptFriendRequest}
        onDeclineFriendRequest={declineFriendRequest}
        friendRequestAction={friendRequestAction}
        onRemindFriendRequest={remindFriendRequestById}
        onCancelFriendRequest={cancelFriendRequestById}
        onTogglePin={togglePin}
        onViewContact={openUnifiedContactProfile}
        onStartChat={startChatWithContact}
        onRemoveContact={removeContact}
        onBlockContact={contact => setBlockingContact(contact)}
        onUnblockContact={unblockContact}
        blockedContacts={blockedContacts}
        parentBlockedUids={parentBlockedUids}
        onOpenConversation={openConversationWithUnreadClear}
        conversationReadAvailable={Boolean(socket?.connected)}
        onMarkConversationRead={(conv) => {
          if (!conv?.id || !socket?.connected) return;
          socket.emit('messages:read', { convId: conv.id });
          clearManuallyUnreadConversation(conv.id);
          setUnreadCounts((previous) => {
            const next = { ...previous };
            delete next[conv.id];
            return next;
          });
        }}
        onClearConversation={(conv) => {
          openClearConversationConfirm(conv);
        }}
        onHardDeleteConversation={(conv) => {
          openDeleteConversationConfirm(conv);
        }}
        onToggleConversationMute={toggleConversationMute}
        markConversationUnreadEnabled={markConversationUnreadEnabled}
        onMarkConversationUnread={markConversationUnread}
        onShowGroupInfo={(conv) => openConversationAndRun(conv, () => setShowGroupInfo(true))}
        onEnterMessageSelectionForConversation={openConversationForMessageSelection}
        onShowStarredForConversation={(conv) => openConversationAndRun(conv, openStarredMessages)}
        onShowAllStarred={(options = {}) => {
          setAllStarredReturnToSettings(Boolean(options.returnToSettings));
          setShowAllStarredMessages(true);
            void loadAllStarredMessages();
        }}
        onOpenPulseAdmin={() => {
          // Pulse Beheer is a foreground surface. When it is opened from
          // Instellingen while the officiële Pulse-chat is still selected,
          // explicitly close that chat/profile first; otherwise the render
          // priority keeps the system chat visible above Pulse Beheer.
          setShowPulseSystemChat(false);
          setShowPulseSystemProfile(false);
          setShowPulseAdmin(true);
          setActiveConv(null);
        }}
        isPulseAdmin={isPulseAdmin}
        onLeaveGroup={(conv) => openConversationAndRun(conv, leaveGroup)}
        conversationActionsRequest={headerConversationActions}
        onConversationActionsRequestHandled={() => setHeaderConversationActions(null)}
        mutedConversationIds={mutedConversationIds}
        selectionMode={conversationSelectionMode}
        selectedConversationIds={selectedConversationIds}
        onToggleConversationSelection={toggleConversationSelection}
        onEnterConversationSelection={enterConversationSelection}
        onCancelConversationSelection={cancelConversationSelection}
        onDeleteSelectedConversations={deleteSelectedConversations}
        getConvName={getConvName} getOtherUid={getOtherUid} getConvPhoto={getConvPhoto}
        getContactDisplayName={getContactDisplayName}
        setPhotoPreview={setPhotoPreview}
      />

      {showAllStarredMessages && (
        <AllStarredMessagesPanel
          items={allStarredMessages}
          loading={loadingAllStarredMessages}
          onClose={() => {
            const returnToSettings = allStarredReturnToSettings;
            setShowAllStarredMessages(false);
            setAllStarredReturnToSettings(false);
            if (returnToSettings) {
              setProfileTab('overview');
              setShowProfile(true);
            }
          }}
          onOpenMessage={async ({ conversation, message }) => {
            setShowAllStarredMessages(false);
            setAllStarredReturnToSettings(false);
            await openConversationAndRun(conversation, () => handleJumpToMsg(message.id));
          }}
        />
      )}

      {showPulseSystemProfile ? <PulseSystemProfile onClose={() => setShowPulseSystemProfile(false)} onSearch={() => setShowPulseSystemProfile(false)} /> : showPulseSystemChat ? <PulseSystemChat user={user} onClose={() => setShowPulseSystemChat(false)} onOpenProfile={() => setShowPulseSystemProfile(true)} onForwardAnnouncement={(announcement) => {
        const text = serializeForwardedAnnouncement(announcement);
        if (!text) return;
        setForwardMsg({ text, type: 'text', messageType: 'text', isPulseAnnouncementForward: true });
      }} /> : showPulseAdmin ? <PulseAdminPanel user={user} onClose={() => setShowPulseAdmin(false)} onPublished={refreshSystemAnnouncements} /> : <main ref={chatMainRef} className={`chat-main${inlineSearch ? ' chat-main--inline-search' : ''}`} aria-label={activeConv ? `Chatvenster voor ${getConvName(activeConv)}` : 'Chatvenster'}>
        {!activeConv ? (
          <div className="empty-state" role="status" aria-live="polite" aria-labelledby="chat-empty-title" aria-describedby="chat-empty-description">
            <div className="empty-icon" aria-hidden="true"><img src="/logo192.png" alt="" width="48" height="48" /></div>
            <div className="empty-title" id="chat-empty-title">Kies een gesprek</div>
            <p id="chat-empty-description" className="chat-empty-description-inline">
              Of klik op het{' '}
              <span className="chat-empty-description-icon" aria-hidden="true">
                <Message size={14} style={{ verticalAlign: 'middle', margin: '0 2px', color: 'currentColor' }} />
              </span>{' '}
              om een nieuwe chat te beginnen.
            </p>
          </div>
        ) : (
          <>
            <ChatHeader
              activeConv={activeConv} onlineUsers={onlineUsers} inactiveUsers={inactiveUsers}
              unreadCounts={unreadCounts}
              onBack={() => setActiveConv(null)}
              onShowGroupInfo={() => setShowGroupInfo(true)}
              onShowContactProfile={() => { setContactProfileContact(null); setShowContactProfile(true); }}
              onToggleConversationMute={() => toggleConversationMute(activeConv?.id)}
              onEnterMessageSelection={() => messageSelectionMode ? cancelMessageSelection() : enterMessageSelection()}
              onShowStarredMsgs={openStarredMessages}
              onLeaveGroup={leaveGroup}
              onClearChat={() => {
                openClearConversationConfirm(activeConv);
              }}
              onDeleteChat={() => {
                openDeleteConversationConfirm(activeConv);
              }}
              setRenameValue={setRenameValue}
              getConvName={getConvName} getOtherUid={getOtherUid} getConvPhoto={getConvPhoto}
              getContactNickname={getContactNickname}
              serviceTransportReady={serviceTransportReady}
              conversationMuted={mutedConversationIds.includes(activeConv?.id)}
              messageSelectionMode={messageSelectionMode}
              callLaunchPending={callLaunchPending}
              audioCallingAvailable={audioCallingAvailable}
              videoCallingAvailable={videoCallingAvailable}
              onStartAudioCall={handleStartAudioCall}
              onStartVideoCall={handleStartVideoCall}
              groupCallPicker={groupCallPicker}
              onSelectGroupCall={(mediaType) => setGroupCallPicker((current) => current?.conversationId === activeConv.id && current.mediaType === mediaType ? null : { mediaType, conversationId: activeConv.id })}
              groupCallMenu={groupCallPicker && activeConv.isGroup && activeConv.id === groupCallPicker.conversationId ? (
                <GroupCallPicker
                  mediaType={groupCallPicker.mediaType}
                  members={getGroupCallMembers(activeConv, user.uid, contacts, getContactDisplayName)}
                  onClose={() => setGroupCallPicker(null)}
                  onSelect={(contact) => {
                    const { mediaType } = groupCallPicker;
                    setGroupCallPicker(null);
                    handleStartCall(contact, mediaType);
                  }}
                />
              ) : null}
            />
            {pinnedMsgs[activeConv?.id] && (
              <div className="pinned-msg-bar" role="status" aria-live="polite">
                <span className="pinned-msg-icon" aria-hidden="true">📌</span>
                <div className="pinned-msg-text">{pinnedMsgs[activeConv.id].text}</div>
                <button type="button" className="pinned-msg-close" aria-label="Losmaken" onClick={() => handlePin(pinnedMsgs[activeConv.id])}><span aria-hidden="true">✕</span></button>
              </div>
            )}
            <MessageList
              user={user}
              contacts={contacts}
              currentUserPhotoURL={photoPreview || user.photoURL}
              messages={visibleMessages}
              starredMessageIds={starredMsgs}
              activeConv={activeConv} currentUid={user.uid}
              chatSearch={chatSearch} chatSearchIdx={chatSearchIdx}
              chatBg={chatBg}
              hasMore={hasMore} loadingMore={loadingMore} loadingMsgs={loadingMsgs}
              showChatSearch={showChatSearch && !inlineSearch} inlineSearch={inlineSearch} msgsAreaRef={msgsAreaRef} msgEndRef={msgEndRef}
              typing={typing}
              typingName={typingName}
              onLoadMore={loadMoreMessages}
              onCloseSearch={() => { setShowChatSearch(false); setChatSearch(''); }}
              onReact={handleMessageReaction}
              onShowContextMenu={handleShowContextMenu}
              onOpenReactionPicker={handleOpenReactionPicker}
              reactionPickerMsgId={reactionPickerMsgId}
              onCloseReactionPicker={handleCloseReactionPicker}
              jumpToMsgId={jumpToMsgId}
              onRetry={handleMessageRetry}
              onViewContact={handleViewSharedContact}
              onStartAudioCall={handleStartAudioCall}
              onStartVideoCall={handleStartVideoCall}
              selectionMode={messageSelectionMode}
              selectedMessageIds={selectedMessageIds}
              onToggleMessageSelection={toggleMessageSelection}
            />
            {inlineSearch && <InlineConversationSearch query={chatSearch} setQuery={setChatSearch} index={chatSearchIdx} setIndex={setChatSearchIdx} count={inlineSearchMatches.length} hasMore={hasMore} inputRef={chatSearchRef} onClose={closeConversationSearch} />}
            {!inlineSearch && (() => {
              const blockedOtherUid = !activeConv.isGroup && getOtherUid(activeConv);
              const isBlockedConv   = blockedOtherUid && blockedContacts.some(c => c.uid === blockedOtherUid);
              const isParentBlocked = blockedOtherUid && parentBlockedUids.includes(blockedOtherUid);
              return messageSelectionMode ? (
                <div className="chat-message-selection-bar" role="toolbar" aria-label="Berichten selecteren">
                  <button
                    type="button"
                    className="chat-message-selection-delete"
                    disabled={!selectedMessageIds.length}
                    onClick={handleDeleteSelectedMessages}
                    aria-label={`${selectedMessageIds.length || 'Geen'} geselecteerde ${selectedMessageIds.length === 1 ? 'bericht' : 'berichten'} verwijderen`}
                    title="Verwijderen"
                  >
                    <Delete size={27} aria-hidden="true" />
                  </button>
                  <div className="chat-message-selection-count" role="status" aria-live="polite">
                    {selectedMessageIds.length
                      ? `${selectedMessageIds.length} geselecteerd`
                      : 'Tik op berichten om te selecteren'}
                  </div>
                  <button type="button" className="chat-message-selection-close" aria-label="Berichtselectie sluiten" onClick={cancelMessageSelection}>
                    <span aria-hidden="true">✕</span>
                  </button>
                </div>
              ) : isBlockedConv ? (
                <div className="blocked-input-overlay" role="status" aria-live="polite">
                  {isParentBlocked
                    ? 'Dit contact is geblokkeerd door je ouder.'
                    : <><span>Je hebt dit contact geblokkeerd.</span> <button type="button" className="blocked-input-unblock" onClick={() => unblockContact(blockedOtherUid)}>Deblokkeren</button></>
                  }
                </div>
              ) : (
                <ChatInput
                  text={text} setText={setText}
                  editingMsg={editingMsg} setEditingMsg={setEditingMsg}
                  editSubmitting={editSubmitting}
                  replyTo={replyTo} setReplyTo={setReplyTo}
                  mentionSuggestions={mentionSuggestions} setMentionSuggestions={setMentionSuggestions}
                  mentionSelIdx={mentionSelIdx} setMentionSelIdx={setMentionSelIdx}
                  setPendingMentions={setPendingMentions}
                  pausedFeatures={pausedFeatures} activeConv={activeConv}
                  user={user} contacts={contacts}
                  textareaRef={textareaRef} activeConvRef={activeConvRef}
                  typingTimerRef={typingTimer} stopTyping={stopTyping} onSend={sendMessage}
                  onFocus={keepLatestMessageVisible}
                />
              );
            })()}
          </>
        )}
      </main>}

      {activeConv && !inlineSearch && (showChatSearch || showStarredMsgs) && (
        <ConversationSearchPanel
          activeConv={activeConv}
          messages={messages}
          chatSearch={chatSearch}
          setChatSearch={setChatSearch}
          chatSearchIdx={chatSearchIdx}
          setChatSearchIdx={setChatSearchIdx}
          chatSearchRef={chatSearchRef}
          getConvName={getConvName}
          onJumpToMsg={handleJumpToMsg}
          mode={showStarredMsgs ? 'starred' : conversationPanelMode}
          starredMsgs={starredMsgs}
          onClose={() => {
            setShowChatSearch(false);
            setShowStarredMsgs(false);
            setConversationPanelMode('search');
          }}
        />
      )}

      <Suspense fallback={null}>
      <ChatModals
        renamingContact={renamingContact} setRenamingContact={setRenamingContact}
        renameValue={renameValue} setRenameValue={setRenameValue}
        saveContactNickname={saveContactNickname} setContacts={setContacts}
        sharingContact={sharingContact} setSharingContact={setSharingContact}
        shareRecipients={shareRecipients} setShareRecipients={setShareRecipients}
        shareContactInSidebar
        contacts={contacts} sendContactCard={sendContactCard}
        getContactDisplayName={getContactDisplayName}
        viewingSharedContact={viewingSharedContact} setViewingSharedContact={setViewingSharedContact}
        onlineUsers={onlineUsers} inactiveUsers={inactiveUsers}
        friendReqLoading={friendReqLoading} friendReqSent={friendReqSent}
        sendFriendRequestToEmail={sendFriendRequestToEmail}
        findConvWithUid={findConvWithUid} setConvLabel={setConvLabel} convLabels={convLabels}
        getContactNickname={getContactNickname}
        confirmDialog={confirmDialog} setConfirmDialog={setConfirmDialog}
        addContactSheetInSidebar
        showAddContact={showAddContact} setShowAddContact={setShowAddContact}
        contactEmail={contactEmail} setContactEmail={setContactEmail}
        contactNickname={contactNickname} setContactNickname={setContactNickname}
        contactRelation={contactRelation} setContactRelation={setContactRelation}
        contactErr={contactErr}
        friendRequestActionErr={friendRequestActionErr}
        contactLoading={contactLoading}
        addContact={addContact}
        pendingFriendRequest={pendingFriendRequest}
        remindPendingFriendRequest={remindPendingFriendRequest}
        cancelPendingFriendRequest={cancelPendingFriendRequest}
        clearPendingFriendRequestState={clearPendingFriendRequestState}
        friendRequests={friendRequests}
        sentFriendRequests={sentFriendRequests}
        showFriendRequestsPanel={showFriendRequestsPanel} setShowFriendRequestsPanel={setShowFriendRequestsPanel}
        friendRequestsSheetInSidebar
        onAcceptFriendRequest={acceptFriendRequest}
        onDeclineFriendRequest={declineFriendRequest}
        friendRequestAction={friendRequestAction}
        onRemindFriendRequest={remindFriendRequestById}
        onCancelFriendRequest={cancelFriendRequestById}
        showNewChat={showNewChat} setShowNewChat={setShowNewChat}
        searchEmail={searchEmail} setSearchEmail={setSearchEmail}
        searchErr={searchErr} searchResult={searchResult}
        searchUser={searchUser} startConversationWith={startConversationWith}
        newGroupSheetInSidebar
        showNewGroup={showNewGroup} setShowNewGroup={setShowNewGroup}
        groupName={groupName} setGroupName={setGroupName}
        groupMembers={groupMembers} toggleGroupMember={toggleGroupMember} createGroup={createGroup}
        photoPreview={photoPreview}
        user={user}
        showContactProfile={showContactProfile} setShowContactProfile={setShowContactProfile}
        contactProfileContact={contactProfileContact}
        setContactProfileContact={setContactProfileContact}
        showStarredMsgs={showStarredMsgs} setShowStarredMsgs={setShowStarredMsgs}
        starredMsgs={starredMsgs} messages={messages}
        onJumpToMsg={handleJumpToMsg}
        onToggleConversationMute={toggleConversationMute}
        mutedConversationIds={mutedConversationIds}
        markConversationUnreadEnabled={markConversationUnreadEnabled}
        onMarkConversationUnread={markConversationUnread}
        onEnterMessageSelection={() => messageSelectionMode ? cancelMessageSelection() : enterMessageSelection()}
        onOpenConversationForMessageSelection={openConversationForMessageSelection}
        onLeaveGroup={leaveGroup}
        onDissolveGroup={dissolveGroup}
        onClearChat={() => activeConv && openClearConversationConfirm(activeConv)}
        onDeleteChat={() => activeConv && openDeleteConversationConfirm(activeConv)}
        onBlockContact={contact => setBlockingContact(contact)}
        onRemoveContact={removeContact}
        showChatSearch={showChatSearch}
        setShowChatSearch={setShowChatSearch}
        onOpenConversationSearch={(conversation) => openConversationAndRun(conversation, openConversationSearch)}
        onOpenConversationStarred={(conversation) => openConversationAndRun(conversation, openStarredMessages)}
        conversationMuted={mutedConversationIds.includes(activeConv?.id)}
        messageSelectionMode={messageSelectionMode}
        callLaunchPending={callLaunchPending}
        audioCallingAvailable={audioCallingAvailable}
        videoCallingAvailable={videoCallingAvailable}
        onStartAudioCall={handleStartAudioCall}
        onStartVideoCall={handleStartVideoCall}
        activeConv={activeConv} getConvName={getConvName} getOtherUid={getOtherUid} getConvPhoto={getConvPhoto}
        newChatSheetInSidebar
        showGroupInfo={showGroupInfo} setShowGroupInfo={setShowGroupInfo}
        addingMember={addingMember} setAddingMember={setAddingMember}
        groupPhotoLoading={groupPhotoLoading} uploadGroupPhoto={uploadGroupPhoto}
        removeMemberFromGroup={removeMemberFromGroup} addMemberToGroup={addMemberToGroup} renameGroup={renameGroup} promoteGroupAdmin={promoteGroupAdmin} relinquishGroupAdmin={relinquishGroupAdmin}
        unreadCounts={visibleUnreadCounts}
        forwardMsg={forwardMsg} setForwardMsg={setForwardMsg}
        conversations={conversations} forwardToConv={forwardToConv}
        errToast={errToast} dismissErrToast={() => setErrToast('')} mentionToast={mentionToast} dismissMentionToast={clearMentionToast} parentToast={parentToast} dismissParentToast={onDismissParentToast}
        onOpenMentionConversation={openConversation}
        blockedContacts={blockedContacts} parentBlockedUids={parentBlockedUids} unblockContact={unblockContact}
      />
      </Suspense>

      {deleteConfirm && (
        <PulseConfirmSheet
          title={deleteConfirm.count > 1 ? 'Berichten verwijderen' : 'Bericht verwijderen'}
          onClose={() => setDeleteConfirm(null)}
          actions={[
            {
              label: 'Voor mezelf verwijderen',
              tone: 'danger',
              icon: Delete,
              onSelect: async () => {
                const outcomes = await Promise.all(
                  deleteConfirm.msgIds.map((msgId) => deleteMessage(msgId, 'self'))
                );
                const deletedCount = outcomes.filter(Boolean).length;
                const failedIds = deleteConfirm.msgIds.filter((_, index) => !outcomes[index]);
                if (deletedCount) {
                  showErrToast({
                    text: `${deletedCount} ${deletedCount === 1 ? 'bericht is' : 'berichten zijn'} voor jezelf verwijderd.`,
                    tone: 'success',
                  });
                }
                if (failedIds.length) setSelectedMessageIds(failedIds);
                else deleteConfirm.onComplete?.();
                setDeleteConfirm(null);
              },
            },
            deleteConfirm.isOwn && {
              label: 'Voor iedereen verwijderen',
              tone: 'danger',
              icon: Trash2,
              onSelect: async () => {
                const outcomes = await Promise.all(
                  deleteConfirm.msgIds.map((msgId) => deleteMessage(msgId, 'all'))
                );
                const deletedCount = outcomes.filter(Boolean).length;
                const failedIds = deleteConfirm.msgIds.filter((_, index) => !outcomes[index]);
                if (deletedCount) {
                  showErrToast({
                    text: `${deletedCount} ${deletedCount === 1 ? 'bericht is' : 'berichten zijn'} voor iedereen verwijderd.`,
                    tone: 'success',
                  });
                }
                if (failedIds.length) setSelectedMessageIds(failedIds);
                else deleteConfirm.onComplete?.();
                setDeleteConfirm(null);
              },
            },
          ]}
        />
      )}

      {blockingContact && (
        <BlockConfirmModal
          contactName={blockingContact.displayName || blockingContact.email || 'dit contact'}
          onConfirm={() => blockContact(blockingContact.uid)}
          onCancel={() => setBlockingContact(null)}
        />
      )}

      {contactSuccess && (
        <PulseConfirmSheet
          title="Gelukt"
          description={contactSuccess}
          tone="success"
          onClose={() => setContactSuccess('')}
          actions={[]}
        />
      )}

      {contextMenu && (
        <MsgContextMenu
          msg={contextMenu.msg}
          isOwn={contextMenu.isOwn}
          position={{ x: contextMenu.x, y: contextMenu.y }}
          anchorRect={contextMenu.anchorRect}
          starred={starredMsgs.includes(contextMenu.msg.id)}
          pinned={pinnedMsgs[activeConv?.id]?.id === contextMenu.msg.id}
          messageEditingEnabled={messageEditingEnabled}
          onClose={() => setContextMenu(null)}
          onReply={() => { setReplyTo({ id: contextMenu.msg.id, text: contextMenu.msg.text, senderName: contextMenu.msg.senderName }); }}
          onCopy={() => {
            copyTextToClipboard(contextMenu.msg.text || '')
              .then(() => showErrToast('📋 Bericht gekopieerd'))
              .catch((e) => {
                showErrToast('Kopieren lukt niet in deze browser.');
              });
          }}
          onReact={emoji => toggleReaction(contextMenu.msg.id, emoji)}
          onForward={() => setForwardMsg(contextMenu.msg)}
          onPin={() => handlePin(contextMenu.msg)}
          onStar={() => handleStar(contextMenu.msg.id)}
          onEdit={() => {
            if (!messageEditingEnabled) {
              showErrToast('Bericht bewerken is nog niet beschikbaar.');
              return;
            }
            if (!canEditMessage(contextMenu.msg)) {
              showErrToast(ENCRYPTED_EDIT_UNAVAILABLE_MESSAGE);
              return;
            }
            setEditingMsg({ id: contextMenu.msg.id, text: contextMenu.msg.text, protocol: contextMenu.msg.protocol });
            setText(contextMenu.msg.text);
          }}
          onDeleteRequest={() => handleDeleteRequest(contextMenu.msg)}
          onRetry={() => retryMessage(contextMenu.msg)}
        />
      )}
      <BrowserCallOverlay
        call={browserCall.call}
        localStream={browserCall.localStream}
        remoteStream={browserCall.remoteStream}
        onAnswer={() => browserCall.answer().catch((error) => showErrToast(browserCallErrorMessage(error, browserCall.call?.mediaType)))}
        onDecline={browserCall.decline}
        onHangup={browserCall.hangup}
        onToggleMute={browserCall.toggleMute}
        onToggleVideo={browserCall.toggleVideo}
        onDismiss={browserCall.dismiss}
      />
    </div>
  );
}
