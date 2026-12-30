// src/components/ChatModals.js
import React, { useEffect, useRef, useState } from 'react';
import { Camera, Delete, Trash2, Search, Users, UserPlus, Check, Cancel, Share, Heart, AdminIcon, StarFilled, StarOutline, PulseBackArrow, ArrowRight, Bell, BellOff, Block, InfoIcon, List, Message, Phone, Video, Logout, MagicEdit } from '../components/Icons';
import { ProfilePageHero, ProfilePageShell } from '../components/ProfilePageShell';
import { getInitials, formatTime } from '../utils';
import UserAvatar from '../components/UserAvatar';
import PulseConfirmSheet from '../components/PulseConfirmSheet';
import { getMessageDisplayText } from '../lib/e2ee/messageModel';
import useSwipeBack from '../hooks/useSwipeBack';
import { isPhoneDisplay } from '../hooks/usePhoneDisplay';
import { resetNativeSystemBars, setNativeSystemBars } from '../services/nativeNavigation';

function getFriendRequestId(request) {
  return request?.id || request?.requestId || null;
}

export default function ChatModals({
  // contact rename
  renamingContact, setRenamingContact,
  renameValue, setRenameValue,
  saveContactNickname, setContacts,

  // share contact
  sharingContact, setSharingContact,
  shareRecipients, setShareRecipients,
  shareContactInSidebar = false,
  contacts, sendContactCard,
  getContactDisplayName,

  // shared contact profile
  viewingSharedContact, setViewingSharedContact,
  onlineUsers, inactiveUsers,
  friendReqLoading, friendReqSent,
  sendFriendRequestToEmail,

  // contact profile
  findConvWithUid, setConvLabel, convLabels,

  // confirm dialog
  confirmDialog, setConfirmDialog,

  // add contact
  addContactSheetInSidebar = false,
  showAddContact, setShowAddContact,
  contactEmail, setContactEmail,
  contactNickname, setContactNickname,
  contactRelation, setContactRelation,
  contactErr, friendRequestActionErr, contactLoading,
  addContact,
  clearPendingFriendRequestState,
  friendRequests,
  sentFriendRequests,
  showFriendRequestsPanel, setShowFriendRequestsPanel,
  friendRequestsSheetInSidebar = false,
  onAcceptFriendRequest,
  onDeclineFriendRequest,
  friendRequestAction,
  onRemindFriendRequest,
  onCancelFriendRequest,

  // new chat
  showNewChat, setShowNewChat,
  searchEmail, setSearchEmail,
  searchErr, searchResult,
  searchUser, startConversationWith,

  // new group
  newGroupSheetInSidebar = false,
  showNewGroup, setShowNewGroup,
  groupName, setGroupName,
  groupMembers, toggleGroupMember, createGroup,

  // profile/avatar support
  photoPreview,
  user,

  // contact profile modal (from chat header)
  showContactProfile, setShowContactProfile,
  contactProfileContact = null,
  setContactProfileContact,
  activeConv, getConvName, getOtherUid, getConvPhoto,
  setSharingContact: _sc,
  showStarredMsgs, setShowStarredMsgs,
  starredMsgs, messages, onJumpToMsg,
  onToggleConversationMute,
  markConversationUnreadEnabled = false,
  onMarkConversationUnread,
  onEnterMessageSelection,
  onOpenConversationForMessageSelection,
  onLeaveGroup,
  onDissolveGroup,
  onClearChat,
  onDeleteChat,
  onBlockContact,
  onRemoveContact,
  showChatSearch = false,
  setShowChatSearch,
  onOpenConversationSearch,
  onOpenConversationStarred,
  conversationMuted = false,
  mutedConversationIds = [],
  messageSelectionMode = false,
  callLaunchPending = false,
  audioCallingAvailable = false,
  videoCallingAvailable = false,
  onStartAudioCall,
  onStartVideoCall,
  newChatSheetInSidebar = false,

  // group info
  showGroupInfo, setShowGroupInfo,
  addingMember, setAddingMember,
  groupPhotoLoading, uploadGroupPhoto,
  removeMemberFromGroup, addMemberToGroup, renameGroup, promoteGroupAdmin, relinquishGroupAdmin,

  // forward
  forwardMsg, setForwardMsg,
  conversations, forwardToConv,

  // toasts
  errToast, dismissErrToast, mentionToast, dismissMentionToast, parentToast, dismissParentToast,
  onOpenMentionConversation,

  // blocked contacts
  blockedContacts, parentBlockedUids, unblockContact,

}) {
  const [starredSearch,   setStarredSearch]   = useState('');
  const [requestsTab,     setRequestsTab]     = useState('ontvangen');
  const [groupMemberSearch, setGroupMemberSearch] = useState('');
  const [groupMemberSearchOpen, setGroupMemberSearchOpen] = useState(false);
  const [memberSearchOpen,setMemberSearchOpen] = useState(false);
  const [allGroupMembersSearch, setAllGroupMembersSearch] = useState('');
  const [showAllGroupMembers, setShowAllGroupMembers] = useState(false);
  const [selectedGroupMemberUids, setSelectedGroupMemberUids] = useState([]);
  const [editingGroupName, setEditingGroupName] = useState(false);
  const [groupNameDraft, setGroupNameDraft] = useState('');
  const groupNameOriginalRef = useRef('');
  const [showAdminPicker, setShowAdminPicker] = useState(false);
  const [groupMemberAction, setGroupMemberAction] = useState(null);
  const [confirmCheckboxChecked, setConfirmCheckboxChecked] = useState(false);
  const [forwardSearch, setForwardSearch] = useState('');
  const [forwardSearchOpen, setForwardSearchOpen] = useState(false);
  const forwardSearchInputRef = useRef(null);
  const [selectedForwardConversationIds, setSelectedForwardConversationIds] = useState([]);
  const [shareContactSearch, setShareContactSearch] = useState('');
  const [shareContactSearchOpen, setShareContactSearchOpen] = useState(false);
  const groupInfoPanelRef = useRef(null);
  useEffect(() => {
    if (forwardMsg) return;
    setForwardSearch('');
    setForwardSearchOpen(false);
    setSelectedForwardConversationIds([]);
  }, [forwardMsg]);
  useEffect(() => {
    if (sharingContact) return;
    setShareContactSearch('');
    setShareContactSearchOpen(false);
  }, [sharingContact]);
  useEffect(() => {
    if (!forwardMsg) return undefined;
    const isDark = window.matchMedia?.('(prefers-color-scheme: dark)').matches;
    setNativeSystemBars({
      statusBarColor: isDark ? '#1c1830' : '#fbfaff',
      navigationBarColor: isDark ? '#1c1830' : '#fbfaff',
      lightStatusIcons: !isDark,
      lightNavigationIcons: !isDark,
    });
    return () => { resetNativeSystemBars(); };
  }, [forwardMsg]);
  const isGroupAdmin = (conversation, uid) => (
    Array.isArray(conversation?.adminIds)
      ? conversation.adminIds.includes(uid)
      : conversation?.creatorId === uid
  );
  const isGroupInfoAdmin = activeConv?.isGroup && isGroupAdmin(activeConv, user?.uid);
  const hasPromotableGroupMember = activeConv?.members?.some((memberId) => memberId !== user?.uid && !isGroupAdmin(activeConv, memberId));

  function closeGroupInfo() {
    setEditingGroupName(false);
    setGroupNameDraft('');
    setShowAdminPicker(false);
    setGroupMemberAction(null);
    setShowAllGroupMembers(false);
    setAllGroupMembersSearch('');
    setShowGroupInfo(false);
    setAddingMember(false);
  }
  useSwipeBack(
    groupInfoPanelRef,
    closeGroupInfo,
    Boolean(showGroupInfo && !addingMember && !showAllGroupMembers),
  );


  useEffect(() => {
    if (!editingGroupName) return;
    const cancelOutside = event => {
      if (event.target.closest?.('.group-info-name-editor')) return;
      setGroupNameDraft(groupNameOriginalRef.current);
      setEditingGroupName(false);
    };
    document.addEventListener('pointerdown', cancelOutside, true);
    return () => document.removeEventListener('pointerdown', cancelOutside, true);
  }, [editingGroupName]);

  function editOrSaveGroupName() {
    if (!editingGroupName) {
      groupNameOriginalRef.current = getConvName(activeConv) || '';
      setGroupNameDraft(groupNameOriginalRef.current);
      setEditingGroupName(true);
      return;
    }
    if (!groupNameDraft.trim() || groupNameDraft.trim() === groupNameOriginalRef.current.trim()) return;
    renameGroup?.(groupNameDraft.trim());
    setEditingGroupName(false);
  }
  useEffect(() => {
    if (!confirmDialog) {
      setConfirmCheckboxChecked(false);
      return;
    }
    setConfirmCheckboxChecked(Boolean(confirmDialog.checkboxDefault));
  }, [confirmDialog]);

  useEffect(() => {
    if (!addingMember) {
      setGroupMemberSearch('');
      setGroupMemberSearchOpen(false);
      setSelectedGroupMemberUids([]);
    }
  }, [addingMember]);

  function openStarredFromProfile(contact) {
    const conversation = contact?.uid ? findConvWithUid?.(contact.uid) : null;
    if (conversation) {
      onOpenConversationStarred?.(conversation);
      return;
    }
    setShowStarredMsgs(true);
  }

  function openChatSearchFromProfile(contact) {
    setShowContactProfile(false);
    const conversation = contact?.uid ? findConvWithUid?.(contact.uid) : null;
    if (conversation) {
      onOpenConversationSearch?.(conversation);
      return;
    }
    setShowChatSearch?.(true);
  }

  function openChatFromProfile(contact) {
    setShowContactProfile(false);
    setContactProfileContact?.(null);
    startConversationWith?.(contact);
  }

  function openSelectionFromProfile(contact) {
    // Alleen een brede tablet/desktop in ligstand kan het profiel werkelijk
    // naast het gesprek tonen. Een telefoon in ligstand kan óók breder dan
    // 768 CSS-px rapporteren, maar heeft door zijn lage hoogte nog steeds
    // één schermvlak. Sluit het profiel daar zodat selectiemodus zichtbaar is.
    const keepsProfileBesideChat = window.matchMedia('(min-width: 768px) and (orientation: landscape) and (min-height: 521px)').matches;
    if (!keepsProfileBesideChat) {
      setShowContactProfile(false);
      setContactProfileContact?.(null);
    }

    const conversation = contact?.uid ? findConvWithUid?.(contact.uid) : activeConv;
    if (conversation) {
      onOpenConversationForMessageSelection?.(conversation);
      return;
    }

    onEnterMessageSelection?.();
  }

  function toggleMuteFromProfile() {
    onToggleConversationMute?.();
  }

  function openGroupMessageSelection() {
    setShowGroupInfo(false);
    onEnterMessageSelection?.();
  }

  function openGroupStarredMessages() {
    if (window.matchMedia('(max-width: 839px)').matches) {
      setShowGroupInfo(false);
    }
    if (activeConv) {
      onOpenConversationStarred?.(activeConv);
      return;
    }
    setShowStarredMsgs(true);
  }

  function openGroupChatSearch() {
    if (window.matchMedia('(max-width: 839px)').matches || isPhoneDisplay(window.screen, window.matchMedia('(any-pointer: coarse)').matches || window.navigator.maxTouchPoints > 0)) {
      setShowGroupInfo(false);
    }
    onOpenConversationSearch?.(activeConv);
  }

  function leaveCurrentGroup() {
    onLeaveGroup?.(activeConv);
  }

  function dissolveCurrentGroup() {
    onDissolveGroup?.(activeConv);
  }

  function clearChatFromProfile() {
    onClearChat?.();
  }

  function deleteChatFromProfile(contact) {
    setContactProfileContact?.(contact);
    onDeleteChat?.();
  }

  const anyModalOpen = !!confirmDialog;

  useEffect(() => {
    if (!anyModalOpen) return;
    const overlays = document.querySelectorAll('.modal-overlay');
    const overlay = overlays[overlays.length - 1];
    if (!overlay) return;
    const box = overlay.querySelector('.modal-box') || overlay;
    const getFocusable = (el) => [...el.querySelectorAll(
      'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
    )];
    function onKeyDown(e) {
      if (e.key !== 'Tab') return;
      const focusable = getFocusable(box);
      if (focusable.length === 0) return;
      const first = focusable[0];
      const last  = focusable[focusable.length - 1];
      if (e.shiftKey) {
        if (document.activeElement === first) { e.preventDefault(); last.focus(); }
      } else {
        if (document.activeElement === last)  { e.preventDefault(); first.focus(); }
      }
    }
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [anyModalOpen]);

  const normalizedNewChatQuery = searchEmail.trim().toLowerCase();
  const [editingContactProfileName, setEditingContactProfileName] = useState(false);
  const [pendingProfileRelation, setPendingProfileRelation] = useState(undefined);
  const contactProfileOriginalNameRef = useRef('');

  useEffect(() => {
    if (!showContactProfile) {
      setEditingContactProfileName(false);
      setPendingProfileRelation(undefined);
    }
  }, [showContactProfile]);

  useEffect(() => {
    if (!editingContactProfileName) return undefined;
    const stopEditingOutside = (event) => {
      const target = event.target;
      if (!(target instanceof Element)) return;
      if (target.closest('.contact-profile-name-editor, .contact-profile-name-save-header')) return;
      setRenameValue(contactProfileOriginalNameRef.current);
      setEditingContactProfileName(false);
    };
    document.addEventListener('pointerdown', stopEditingOutside);
    return () => document.removeEventListener('pointerdown', stopEditingOutside);
  }, [editingContactProfileName, setRenameValue]);
  const filteredNewChatContacts = normalizedNewChatQuery
    ? contacts.filter(c => {
        const displayName = (getContactDisplayName(c) || c.displayName || '').toLowerCase();
        const email = (c.email || '').toLowerCase();
        const username = (c.username || '').toLowerCase();
        return displayName.includes(normalizedNewChatQuery) || email.includes(normalizedNewChatQuery) || username.includes(normalizedNewChatQuery);
      })
    : contacts;

  return (
    <>
      {/* ── CONTACT HERNOEMEN ── */}
      {renamingContact && (
        <div
          className="pulse-sheet-backdrop pulse-sheet-backdrop--rename-contact"
          onClick={() => setRenamingContact(null)}
        >
          <aside
            className="pulse-sheet pulse-sheet--rename-contact rename-contact-panel"
            aria-labelledby="rename-contact-title"
            aria-describedby="rename-contact-description"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="pulse-sheet-handle" aria-hidden="true" />
            <div className="pulse-sheet-header pulse-sheet-header--rename-contact">
              <div id="rename-contact-title" className="pulse-sheet-title pulse-sheet-title--rename-contact">Naam wijzigen</div>
              <button type="button" className="pulse-sheet-close pulse-sheet-close--rename-contact" aria-label="Sluiten" onClick={() => setRenamingContact(null)}><span aria-hidden="true">✕</span></button>
            </div>
            <p id="rename-contact-description" className="new-chat-sheet-sub">Wijzig de bijnaam van deze contactpersoon binnen dezelfde Pulse sheet-stijl.</p>
            <div className="new-chat-sheet-section">
              <div className="new-chat-sheet-kicker">Bijnaam</div>
              <div className="sheet-input-wrap">
                <input
                  className="form-input sheet-form-input"
                  value={renameValue}
                  onChange={e => setRenameValue(e.target.value)}
                  placeholder={renamingContact.displayName}
                  onKeyDown={e => { if (e.key === 'Enter') { saveContactNickname(renamingContact.uid, renameValue); setRenamingContact(null); setContacts(prev => [...prev]); } }}
                />
              </div>
            </div>
            <div className="modal-actions add-contact-sheet-actions">
              <button type="button" className="btn-secondary" onClick={() => setRenamingContact(null)}>Sluiten</button>
              <button type="button" className="btn-primary" onClick={() => { saveContactNickname(renamingContact.uid, renameValue); setRenamingContact(null); setContacts(prev => [...prev]); }}>Opslaan</button>
            </div>
          </aside>
        </div>
      )}

      {/* ── CONTACTPERSOON DELEN ── */}
      {sharingContact && !shareContactInSidebar && (() => {
        const needle = shareContactSearch.trim().toLocaleLowerCase('nl-NL');
        const candidates = contacts.filter((contact) => {
          if (contact.uid === sharingContact.uid) return false;
          const title = getContactDisplayName(contact) || contact.displayName || contact.username || contact.email || '';
          return !needle || title.toLocaleLowerCase('nl-NL').includes(needle) || (contact.email || '').toLocaleLowerCase('nl-NL').includes(needle);
        });
        const closeShareContact = () => {
          setSharingContact(null);
          setShareRecipients([]);
        };
        const sendSharedContact = () => {
          if (shareRecipients.length === 0) return;
          shareRecipients.forEach((uid) => {
            const contact = contacts.find((item) => item.uid === uid);
            if (contact) sendContactCard(contact, sharingContact);
          });
          closeShareContact();
        };
        return (
          <aside className="share-contact-modal-page" aria-label="Contact delen">
            <div className="share-contact-modal-topbar">
              <button type="button" className="share-contact-modal-back" onClick={closeShareContact} aria-label="Terug naar gesprek">
                <PulseBackArrow size={24} aria-hidden="true" />
              </button>
              <button
                type="button"
                className="share-contact-modal-send"
                disabled={shareRecipients.length === 0}
                onClick={sendSharedContact}
              >
                Contact delen{shareRecipients.length > 1 ? ` (${shareRecipients.length})` : ''}
              </button>
              <button
                type="button"
                className="share-contact-modal-search-trigger"
                onClick={() => setShareContactSearchOpen(true)}
                aria-label="Contacten zoeken"
                aria-expanded={shareContactSearchOpen}
                title="Zoeken"
              >
                <Search size={22} aria-hidden="true" />
              </button>
              {shareContactSearchOpen && (
                <div className="share-contact-modal-header-search" role="search">
                  <Search size={19} aria-hidden="true" />
                  <input
                    autoFocus
                    ref={forwardSearchInputRef}
                    type="search"
                    value={shareContactSearch}
                    onChange={(event) => setShareContactSearch(event.target.value)}
                    placeholder="Zoeken"
                    aria-label="Zoek contacten"
                  />
                  <button
                    type="button"
                    className="share-contact-modal-header-search-close"
                    onClick={() => {
                      setShareContactSearch('');
                      setShareContactSearchOpen(false);
                    }}
                    aria-label="Zoeken sluiten"
                    title="Zoeken sluiten"
                  >
                    <Cancel size={20} aria-hidden="true" />
                  </button>
                </div>
              )}
            </div>
            <div className="share-contact-modal-body">
              <section className="share-contact-modal-directory" aria-label="Kies contacten">
                <span className="share-contact-modal-directory-label">Kies contacten</span>
                <div className="share-contact-modal-list">
                  {candidates.map((contact) => {
                    const selected = shareRecipients.includes(contact.uid);
                    const title = getContactDisplayName(contact) || contact.displayName || contact.username || contact.email || 'Contactpersoon';
                    return (
                      <button
                        key={contact.uid}
                        type="button"
                        className={`share-contact-modal-row${selected ? ' selected' : ''}`}
                        aria-pressed={selected}
                        onClick={() => setShareRecipients((current) => (current.includes(contact.uid) ? current.filter((uid) => uid !== contact.uid) : [...current, contact.uid]))}
                      >
                        <UserAvatar photoURL={contact.photoURL} displayName={title} className="sm" decorative />
                        <span className="share-contact-modal-row-copy">
                          <strong>{title}</strong>
                          <small>{contact.email}</small>
                        </span>
                        <span className="share-contact-modal-selection" aria-hidden="true">
                          {selected && <Check size={17} />}
                        </span>
                      </button>
                    );
                  })}
                  {candidates.length === 0 && <div className="group-info-empty" role="status">Geen contacten gevonden.</div>}
                </div>
              </section>
            </div>
          </aside>
        );
      })()}

      {/* ── VRIENDSCHAPSVERZOEKEN ── */}
      {showFriendRequestsPanel && !friendRequestsSheetInSidebar && (
        <div
          className="pulse-sheet-backdrop pulse-sheet-backdrop--friend-requests"
          onClick={() => setShowFriendRequestsPanel(false)}
        >
          <aside
            className="pulse-sheet pulse-sheet--friend-requests"
            aria-labelledby="friend-requests-title"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="pulse-sheet-handle" aria-hidden="true" />
            <div className="pulse-sheet-header pulse-sheet-header--friend-requests">
              <div id="friend-requests-title" className="pulse-sheet-title pulse-sheet-title--friend-requests">Verzoeken</div>
              <button
                type="button"
                className="pulse-sheet-close pulse-sheet-close--friend-requests"
                aria-label="Sluiten"
                onClick={() => setShowFriendRequestsPanel(false)}
              >
                <span aria-hidden="true">✕</span>
              </button>
            </div>

            <div className="friend-requests-sheet-body">
              <p className="new-chat-sheet-sub">
                Beheer binnenkomende en verstuurde vriendschapsverzoeken.
              </p>

              <div className="new-chat-sheet-section">
                <div className="new-chat-sheet-kicker">Tabblad</div>
                <div className="friend-requests-tabs">
                  <button type="button" onClick={() => setRequestsTab('ontvangen')} className={requestsTab === 'ontvangen' ? 'btn-primary' : 'btn-secondary'} style={{ flex: 1, minWidth: 0 }}>
                    Ontvangen
                    {friendRequests.length > 0 && <span style={{ marginLeft: 6, fontSize: 10, fontWeight: 800 }}>{friendRequests.length}</span>}
                  </button>
                  <button type="button" onClick={() => setRequestsTab('verstuurd')} className={requestsTab === 'verstuurd' ? 'btn-primary' : 'btn-secondary'} style={{ flex: 1, minWidth: 0 }}>
                    Verstuurd
                    {sentFriendRequests.length > 0 && <span style={{ marginLeft: 6, fontSize: 10, fontWeight: 800 }}>{sentFriendRequests.length}</span>}
                  </button>
                </div>
              </div>

              <div className="new-chat-sheet-section">
                <div className="new-chat-sheet-kicker">
                  {requestsTab === 'ontvangen' ? 'Ontvangen verzoeken' : 'Verstuurde verzoeken'}
                </div>
                <div className="pulse-sheet-list pulse-sheet-list--new-chat friend-requests-list">
                {requestsTab === 'ontvangen' && (
                  <>
                    {friendRequests.map(req => (
                      <div key={req.id} className="friend-request-row">
                        <div className="avatar-circle sm" aria-hidden="true">{getInitials(req.fromName)}</div>
                        <div className="friend-request-copy">
                          <div className="friend-request-person-name">{req.fromName}</div>
                          <div className="friend-request-person-email">{req.fromEmail}</div>
                        </div>
                        <div className="friend-request-actions">
                          <button type="button" className="friend-request-action friend-request-action--primary" onClick={() => onAcceptFriendRequest(req.id)} disabled={Boolean(friendRequestAction)} aria-busy={(friendRequestAction?.requestId === req.id && friendRequestAction.type === 'accept') || undefined} aria-label="Vriendschapsverzoek accepteren" title="Vriendschapsverzoek accepteren"><span aria-hidden="true">{friendRequestAction?.requestId === req.id && friendRequestAction.type === 'accept' ? '…' : '✓'}</span></button>
                          <button type="button" className="friend-request-action friend-request-action--secondary" onClick={() => onDeclineFriendRequest(req.id)} disabled={Boolean(friendRequestAction)} aria-busy={(friendRequestAction?.requestId === req.id && friendRequestAction.type === 'decline') || undefined} aria-label="Vriendschapsverzoek weigeren" title="Vriendschapsverzoek weigeren"><span aria-hidden="true">{friendRequestAction?.requestId === req.id && friendRequestAction.type === 'decline' ? '…' : '✗'}</span></button>
                        </div>
                      </div>
                    ))}
                    {friendRequests.length === 0 && (
                      <div className="empty-convs" style={{ paddingTop: 10, paddingBottom: 10 }}>
                        <p>Geen ontvangen vriendschapsverzoeken.</p>
                      </div>
                    )}
                  </>
                )}

                {requestsTab === 'verstuurd' && (
                  <>
                    {friendRequestActionErr && (
                      <div className="auth-error" style={{ marginBottom: 10 }}>
                        ⚠️ {friendRequestActionErr}
                      </div>
                    )}
                    {sentFriendRequests.map(req => {
                      const requestId = getFriendRequestId(req);
                      const reminderCount = Number(req.reminderCount || 0);
                      const remindersRemaining = Math.max(0, 3 - reminderCount);
                      return (
                        <div key={requestId || req.toUid || req.toEmail} className="friend-request-row friend-request-row--stacked">
                          <div className="friend-request-row-top">
                            <div className="avatar-circle sm" aria-hidden="true">{getInitials(req.toEmail || req.toUid)}</div>
                            <div className="friend-request-copy">
                              <div className="friend-request-person-name">{req.toEmail || req.toIdentifier || req.toUid}</div>
                              <div className="friend-request-person-email">
                                {remindersRemaining > 0 ? `Nog ${remindersRemaining} ${remindersRemaining === 1 ? 'herinnering' : 'herinneringen'} over` : 'Geen herinneringen meer over'}
                              </div>
                            </div>
                          </div>
                          <div className="friend-request-actions friend-request-actions--wide">
                            <button type="button" className="friend-request-action friend-request-action--secondary friend-request-action--text" onClick={() => requestId && onCancelFriendRequest(requestId)} disabled={!requestId}>
                              Annuleren
                            </button>
                            <button type="button" className="friend-request-action friend-request-action--primary friend-request-action--text" onClick={() => requestId && onRemindFriendRequest(requestId)} disabled={!requestId || remindersRemaining <= 0}>
                              Herinneren
                            </button>
                          </div>
                        </div>
                      );
                    })}
                    {sentFriendRequests.length === 0 && (
                      <div className="empty-convs" style={{ paddingTop: 10, paddingBottom: 10 }}>
                        <p>Geen verstuurde vriendschapsverzoeken.</p>
                      </div>
                    )}
                  </>
                )}
                </div>
              </div>
            </div>
          </aside>
        </div>
      )}

      {/* ── GEDEELD CONTACT PROFIEL ── */}
      {viewingSharedContact && (
        <div
          className="pulse-sheet-backdrop pulse-sheet-backdrop--shared-contact"
          onClick={() => setViewingSharedContact(null)}
        >
          <aside
            className="pulse-sheet pulse-sheet--shared-contact shared-contact-panel contact-profile-panel"
            aria-labelledby="shared-contact-title"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="pulse-sheet-handle" aria-hidden="true" />
            <div className="pulse-sheet-header pulse-sheet-header--shared-contact">
              <div className="pulse-sheet-title pulse-sheet-title--shared-contact">Profiel</div>
              <button
                type="button"
                className="pulse-sheet-close pulse-sheet-close--shared-contact"
                aria-label="Profiel sluiten"
                onClick={() => setViewingSharedContact(null)}
              >
                <span aria-hidden="true">✕</span>
              </button>
            </div>

            <div className="contact-profile-hero shared-contact-hero">
              <div className="contact-profile-avatar-shell">
                <div className="profile-avatar-big contact-profile-avatar">{getInitials(viewingSharedContact.name || '')}</div>
              </div>
              <div id="shared-contact-title" className="contact-profile-name">{viewingSharedContact.name || 'Onbekend contact'}</div>
              {viewingSharedContact.email && <div className="contact-profile-subtitle">{viewingSharedContact.email}</div>}
              <div className={`profile-status-badge contact-profile-status ${viewingSharedContact.uid && onlineUsers.has(viewingSharedContact.uid) && !inactiveUsers.has(viewingSharedContact.uid) ? 'online' : viewingSharedContact.uid && onlineUsers.has(viewingSharedContact.uid) ? 'inactive' : 'offline'}`}>
                <span className="profile-status-dot" />
                {viewingSharedContact.uid && onlineUsers.has(viewingSharedContact.uid)
                  ? inactiveUsers.has(viewingSharedContact.uid) ? 'Afwezig' : 'Online'
                  : 'Offline'}
              </div>
            </div>

            <section className="contact-profile-card shared-contact-card">
              <div className="contact-profile-field">
                <span className="contact-profile-field-label">Naam</span>
                <div className="contact-profile-field-value">{viewingSharedContact.name || 'Onbekend contact'}</div>
              </div>
              {viewingSharedContact.email && (
                <div className="contact-profile-field">
                  <span className="contact-profile-field-label">E-mailadres</span>
                  <div className="contact-profile-field-value">{viewingSharedContact.email}</div>
                </div>
              )}
            </section>

            <section className="contact-profile-card shared-contact-card">
              <div className="shared-contact-panel-note">
                {viewingSharedContact.isAlreadyContact
                  ? 'Dit gedeelde contact staat al in je contactenlijst.'
                  : 'Voeg deze contactpersoon toe om direct te kunnen chatten in Pulse.'}
              </div>
              <div className="shared-contact-panel-actions">
                <button type="button" className="btn-secondary shared-contact-panel-close" onClick={() => setViewingSharedContact(null)}>
                  Sluiten
                </button>
                {viewingSharedContact.isAlreadyContact ? (
                  <div className="shared-contact-panel-badge" role="status" aria-live="polite">
                    <Check size={16} aria-hidden="true" />
                    <span>Al in contacten</span>
                  </div>
                ) : (
                  <button
                    type="button"
                    className="btn-primary shared-contact-panel-primary"
                    disabled={friendReqLoading || friendReqSent || !viewingSharedContact.email}
                    onClick={() => sendFriendRequestToEmail(viewingSharedContact.email)}
                  >
                    {friendReqSent ? 'Vriendschapsverzoek verzonden' : friendReqLoading ? 'Verzenden…' : 'Vriendschapsverzoek sturen'}
                  </button>
                )}
              </div>
            </section>
          </aside>
        </div>
      )}

      {/* ── BEVESTIGINGSDIALOOG ── */}
      {confirmDialog && (
        <PulseConfirmSheet
          title={confirmDialog.title || 'Bevestiging'}
          description={confirmDialog.message}
          dismissible={!confirmDialog.hideClose}
          onClose={() => setConfirmDialog(null)}
          actions={[
            !confirmDialog.hideCancel && {
              label: confirmDialog.cancelLabel || 'Annuleren',
              tone: 'neutral',
              icon: confirmDialog.cancelIcon === 'cancel' ? Cancel : undefined,
              onSelect: () => {
                confirmDialog.onCancel?.();
                setConfirmDialog(null);
              },
            },
            {
              label: confirmDialog.confirmLabel || 'Verwijderen',
              tone: ['admin-promotion', 'e2ee-recovery'].includes(confirmDialog.type) ? 'primary' : 'danger',
              icon: confirmDialog.confirmIcon === 'trash' ? Delete : confirmDialog.confirmIcon === 'logout' ? Logout : confirmDialog.confirmIcon === 'check' ? Check : undefined,
              onSelect: async () => {
                // Laat de bevestigingssheet open terwijl de achterliggende
                // netwerkactie loopt. PulseConfirmSheet toont dan "Bezig..."
                // en voorkomt een tweede tik op dezelfde actie.
                await confirmDialog.onConfirm?.({ keepStarred: confirmCheckboxChecked });
                setConfirmDialog(null);
              },
            },
          ]}
        >
          {confirmDialog.type === 'clear-chat' && confirmDialog.checkboxLabel && (
              <label className="confirm-dialog-checkbox-row">
                <input
                  type="checkbox"
                  checked={confirmCheckboxChecked}
                  onChange={(event) => setConfirmCheckboxChecked(event.target.checked)}
                />
                <span>{confirmDialog.checkboxLabel}</span>
              </label>
          )}
        </PulseConfirmSheet>
      )}

      {/* ── CONTACT TOEVOEGEN MODAL ── */}
      {showAddContact && !addContactSheetInSidebar && (
        <div
          className="pulse-sheet-backdrop pulse-sheet-backdrop--add-contact"
          onClick={() => { setShowAddContact(false); setContactEmail(''); setContactNickname(''); setContactRelation(null); clearPendingFriendRequestState(); }}
        >
          <aside
            className="pulse-sheet pulse-sheet--add-contact"
            aria-labelledby="add-contact-title"
            aria-describedby="add-contact-description"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="pulse-sheet-handle" aria-hidden="true" />
            <div className="pulse-sheet-header pulse-sheet-header--add-contact">
              <div className="pulse-sheet-title pulse-sheet-title--add-contact">Nieuw contact</div>
              <button
                type="button"
                className="pulse-sheet-close pulse-sheet-close--add-contact"
                aria-label="Sluiten"
                onClick={() => { setShowAddContact(false); setContactEmail(''); setContactNickname(''); setContactRelation(null); clearPendingFriendRequestState(); }}
              >
                <span aria-hidden="true">✕</span>
              </button>
            </div>

            <div className="add-contact-sheet-body">
              <p id="add-contact-description" className="new-chat-sheet-sub">
                Voeg familie en vrienden toe via e-mailadres of kind<code>@pulse.internal</code>.
              </p>
              <div className="new-chat-sheet-section">
                <div className="new-chat-sheet-kicker">E-mailadres of kind@pulse.internal</div>
                <div className="sheet-input-wrap">
                  <input className="form-input sheet-form-input" placeholder="naam@voorbeeld.nl of kind@pulse.internal" value={contactEmail} onChange={e => { setContactEmail(e.target.value); clearPendingFriendRequestState(); }} onKeyDown={e => e.key === 'Enter' && addContact()} />
                </div>
              </div>
              <div className="new-chat-sheet-section">
                <div className="new-chat-sheet-kicker">Relatie</div>
                <div className="label-chip-row">
                  {['familie', 'vrienden'].map(lbl => (
                    <button key={lbl} type="button" onClick={() => setContactRelation(contactRelation === lbl ? null : lbl)}
                      className={`label-chip${contactRelation === lbl ? ' active' : ''}`}>
                      {lbl === 'familie' ? <><Heart size={15} /> Familie</> : <><Users size={15} /> Vrienden</>}
                    </button>
                  ))}
                </div>
              </div>
              {contactErr && <div className="auth-error">⚠️ {contactErr}</div>}
              <div className="modal-actions add-contact-sheet-actions">
                <button type="button" className="btn-primary" style={{ flex: 1 }} onClick={addContact} disabled={contactLoading}>{contactLoading ? 'Verzenden…' : 'Verzoek sturen'}</button>
              </div>
            </div>
          </aside>
        </div>
      )}

      {/* ── NIEUW GESPREK PANEEL ── */}
      {showNewChat && !newChatSheetInSidebar && (
        <div
          className="pulse-sheet-backdrop pulse-sheet-backdrop--new-chat"
          onClick={() => { setShowNewChat(false); setSearchEmail(''); }}
        >
          <aside
            className="pulse-sheet pulse-sheet--new-chat"
            aria-labelledby="new-chat-title"
            aria-describedby="new-chat-description"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="pulse-sheet-handle" aria-hidden="true" />
            <div className="pulse-sheet-header pulse-sheet-header--new-chat">
              <div className="pulse-sheet-title pulse-sheet-title--new-chat">Nieuwe chat</div>
              <button
                type="button"
                className="pulse-sheet-close pulse-sheet-close--new-chat"
                aria-label="Sluiten"
                onClick={() => { setShowNewChat(false); setSearchEmail(''); }}
              >
                <span aria-hidden="true">✕</span>
              </button>
            </div>

            <div className="new-chat-sheet-body">
              <p id="new-chat-description" className="new-chat-sheet-sub">
                Zoek op e-mailadres, <code>@pulse.internal</code>-adres of gebruikersnaam
              </p>

              <div className="new-chat-sheet-search">
                <div className="starred-search-wrap call-log-search-wrap new-chat-search-wrap">
                  <input
                    className="starred-search-input"
                    placeholder="naam@voorbeeld.nl of kind@pulse.internal"
                    value={searchEmail}
                    onChange={e => setSearchEmail(e.target.value)}
                    onKeyDown={e => e.key === 'Enter' && searchUser()}
                  />
                </div>
              </div>

              {searchErr && <div className="auth-error" style={{ marginBottom: 14 }}>⚠️ {searchErr}</div>}

              {searchResult && (
                <div className="new-chat-sheet-section">
                  <div className="new-chat-sheet-kicker">Zoekresultaat</div>
                  <div className="pulse-sheet-list pulse-sheet-list--new-chat">
                    <button type="button" className="search-result new-chat-sheet-result" onClick={() => startConversationWith(searchResult)}>
                      <UserAvatar photoURL={searchResult.photoURL} displayName={searchResult.displayName} className="sm" decorative />
                      <div>
                        <div className="conv-name">{searchResult.displayName}</div>
                        <div className="conv-preview">{searchResult.email}</div>
                      </div>
                    </button>
                  </div>
                </div>
              )}

              {contacts.length > 0 && (
                <div className="new-chat-sheet-section new-chat-sheet-section--contacts">
                  <div className="new-chat-sheet-kicker">Kies uit je contacten</div>
                  <div className="pulse-sheet-list pulse-sheet-list--new-chat new-chat-contact-list">
                    {filteredNewChatContacts.map(c => (
                      <button key={c.uid} type="button" className="search-result new-chat-sheet-result" onClick={() => startConversationWith(c)}>
                        <UserAvatar photoURL={c.photoURL} displayName={c.displayName} className="sm" decorative />
                        <div>
                          <div className="conv-name">{getContactDisplayName(c)}</div>
                          <div className="conv-preview">{c.email}</div>
                        </div>
                      </button>
                    ))}
                    {filteredNewChatContacts.length === 0 && (
                      <div className="new-chat-sheet-empty">
                        Geen contacten die overeenkomen met je zoekopdracht.
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          </aside>
        </div>
      )}

      {/* ── GROEP AANMAKEN PANEEL ── */}
      {showNewGroup && !newGroupSheetInSidebar && (
        <div
          className="pulse-sheet-backdrop pulse-sheet-backdrop--new-group"
          onClick={() => { setShowNewGroup(false); setGroupName(''); }}
        >
          <aside
            className="pulse-sheet pulse-sheet--new-group"
            aria-labelledby="new-group-title"
            aria-describedby="new-group-description"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="pulse-sheet-handle" aria-hidden="true" />
            <div className="pulse-sheet-header pulse-sheet-header--new-group">
              <div className="pulse-sheet-title pulse-sheet-title--new-group">Nieuwe groep</div>
              <button
                type="button"
                className="pulse-sheet-close pulse-sheet-close--new-group"
                aria-label="Sluiten"
                onClick={() => { setShowNewGroup(false); setGroupName(''); }}
              >
                <span aria-hidden="true">✕</span>
              </button>
            </div>

            <div className="new-group-sheet-body">
              <p id="new-group-description" className="new-chat-sheet-sub">
                Start een groepsgesprek met familie en vrienden.
              </p>
              <div className="new-chat-sheet-section">
                <div className="new-chat-sheet-kicker">Groepsnaam</div>
                <div className="sheet-input-wrap">
                  <input className="form-input sheet-form-input" placeholder="Bijv. Familie, Werk…" value={groupName} onChange={e => setGroupName(e.target.value)} maxLength={50} />
                </div>
              </div>
              <div className="new-chat-sheet-section">
                <div className="new-chat-sheet-kicker">Kies deelnemers</div>
                {contacts.length === 0 && <div className="auth-error">⚠️ Voeg eerst contacten toe.</div>}
                <div className="pulse-sheet-list pulse-sheet-list--new-chat new-group-contact-list">
                  {contacts.map(c => {
                    const selected = groupMembers.find(m => m.uid === c.uid);
                    const contactTitle = getContactDisplayName(c)
                      || c.displayName
                      || c.username
                      || (c.email ? c.email.split('@')[0] : '')
                      || 'Contactpersoon';
                    return (
                      <button key={c.uid} type="button" className={`search-result new-chat-sheet-result new-group-sheet-result${selected ? ' selected' : ''}`} onClick={() => toggleGroupMember(c)}>
                        <UserAvatar photoURL={c.photoURL} displayName={contactTitle} className="sm" decorative />
                        <div className="new-group-sheet-result-copy"><div className="conv-name">{contactTitle}</div><div className="conv-preview">{c.email}</div></div>
                        {selected
                          ? <span className="new-group-sheet-check new-group-sheet-check--selected"><Check size={14} color="#fff" /></span>
                          : <span className="new-group-sheet-check" />
                        }
                      </button>
                    );
                  })}
                </div>
              </div>
              {groupMembers.length > 0 && <p className="new-chat-sheet-sub">{groupMembers.length} deelnemer(s) geselecteerd</p>}
              <div className="modal-actions add-contact-sheet-actions">
                <button type="button" className="btn-primary" style={{ flex: 1 }} onClick={createGroup} disabled={!groupName.trim() || groupMembers.length === 0}>Groep aanmaken</button>
              </div>
            </div>
          </aside>
        </div>
      )}

      {/* ── CONTACTPROFIEL PANEEL ── */}
      {showContactProfile && !sharingContact && (() => {
        const targetContact = contactProfileContact || (activeConv && !activeConv.isGroup ? {
          uid: getOtherUid(activeConv),
          displayName: getConvName(activeConv),
          email: activeConv.memberEmails?.[getOtherUid(activeConv)] || contacts.find(c => c.uid === getOtherUid(activeConv))?.email || '',
          photoURL: getConvPhoto(activeConv),
        } : null);
        if (!targetContact) return null;
        const targetConv = targetContact?.uid ? findConvWithUid?.(targetContact.uid) : null;
        const targetConversationMuted = Boolean(targetConv?.id && mutedConversationIds.includes(targetConv.id));
        const uid       = targetContact.uid;
        const isBlocked = (blockedContacts || []).some((blockedContact) => blockedContact.uid === uid);
        const name      = getContactDisplayName?.(targetContact) || targetContact.name || targetContact.email || 'Contact';
        const email     = targetContact.email || '';
        const photo     = targetContact.photoURL || null;
        const relationLabel = targetConv?.id ? convLabels[targetConv.id] : targetContact.relation;
        const displayedRelationLabel = pendingProfileRelation === undefined ? relationLabel : pendingProfileRelation;
        const hasPendingProfileChanges = editingContactProfileName || pendingProfileRelation !== undefined;
        const contactNameChanged = Boolean(renameValue.trim()) && renameValue.trim() !== contactProfileOriginalNameRef.current.trim();
        const saveContactProfileChanges = () => {
          if (editingContactProfileName) {
            const updatedName = renameValue.trim();
            if (!updatedName) return;
            saveContactNickname(uid, updatedName);
            setContacts(prev => [...prev]);
          }
          if (pendingProfileRelation !== undefined && targetConv?.id) {
            setConvLabel(targetConv.id, pendingProfileRelation);
          }
          setEditingContactProfileName(false);
          setPendingProfileRelation(undefined);
        };
        return (
            <ProfilePageShell
              scrollContent
              className="chat-side-panel contact-profile-panel contact-profile-page-panel"
              titleId="contact-profile-title"
              title="Profiel"
              description={`Bekijk en bewerk de profielgegevens van ${name}.`}
              onBack={() => { setEditingContactProfileName(false); setShowContactProfile(false); setContactProfileContact?.(null); }}
              backLabel="Profiel sluiten"
              headerAction={hasPendingProfileChanges && !editingContactProfileName ? (
                <button
                  type="button"
                  className="contact-profile-edit-btn contact-profile-name-save-header"
                  aria-label={`Sla ${name} op`}
                  onClick={saveContactProfileChanges}
                >
                  Opslaan
                </button>
              ) : null}
              hero={(
                <ProfilePageHero
                  className="contact-profile-hero contact-profile-hero--main"
                  avatar={photo
                    ? <img src={photo} alt={name || 'Profielfoto'} className="profile-avatar-big contact-profile-avatar" style={{ objectFit: 'cover' }} loading="lazy" />
                    : <div className="profile-avatar-big contact-profile-avatar">{getInitials(name)}</div>
                  }
                  name={editingContactProfileName ? null : (
                    <div className="contact-profile-name-row">
                      <span className="contact-profile-name">{name}</span>
                      <button
                        type="button"
                        className="contact-profile-name-edit-trigger"
                        aria-label={`Bewerk ${name}`}
                        title="Bewerken"
                        onClick={() => {
                          contactProfileOriginalNameRef.current = name;
                          setRenameValue(name);
                          setEditingContactProfileName(true);
                        }}
                      >
                        <MagicEdit size={18} aria-hidden="true" />
                      </button>
                    </div>
                  )}
                  nameEditor={editingContactProfileName ? (
                    <form
                      className="contact-profile-name-editor"
                      onSubmit={(event) => {
                        event.preventDefault();
                        if (!contactNameChanged) return;
                        saveContactProfileChanges();
                      }}
                    >
                      <input
                        className="contact-profile-name contact-profile-name-input contact-profile-name-input--hero"
                        autoFocus
                        value={renameValue}
                        onChange={e => setRenameValue(e.target.value)}
                        aria-label="Naam contactpersoon"
                      />
                      <button
                        type="submit"
                        className="contact-profile-name-save"
                        aria-label="Naam contactpersoon opslaan"
                        title="Opslaan"
                        disabled={!contactNameChanged}
                      >
                        <Check size={21} aria-hidden="true" />
                      </button>
                    </form>
                  ) : null}
                  subtitle={email || null}
                  belowSubtitle={(
                    <div className="label-chip-row contact-profile-chip-row contact-profile-chip-row--profile contact-profile-relation-options">
                      {['familie', 'vrienden'].map(lbl => (
                        <button key={lbl} type="button" disabled={!targetConv?.id} onClick={() => targetConv?.id && setPendingProfileRelation(displayedRelationLabel === lbl ? null : lbl)}
                          className={`label-chip${displayedRelationLabel === lbl ? ' active' : ''}`}>
                          {lbl === 'familie' ? <><Heart size={15} /> Familie</> : <><Users size={15} /> Vrienden</>}
                        </button>
                      ))}
                    </div>
                  )}
                />
              )}
            >

              <div className="contact-profile-quick-actions">
                <button type="button" className="contact-profile-quick-card" onClick={() => openChatFromProfile(targetContact)}>
                  <span className="contact-profile-quick-icon"><Message size={24} aria-hidden="true" /></span>
                  <span>Chat</span>
                </button>
                <button
                  type="button"
                  className="contact-profile-quick-card"
                  aria-label={`Bel ${name}`}
                  title={`Bel ${name}`}
                  disabled={callLaunchPending || isBlocked || parentBlockedUids?.includes(uid)}
                  onClick={() => onStartAudioCall?.(targetContact)}
                >
                  <span className="contact-profile-quick-icon"><Phone size={24} aria-hidden="true" /></span>
                  <span>Bel</span>
                </button>
                <button
                  type="button"
                  className="contact-profile-quick-card"
                  aria-label={`Videobel ${name}`}
                  title={`Videobel ${name}`}
                  disabled={!videoCallingAvailable || callLaunchPending || isBlocked || parentBlockedUids?.includes(uid)}
                  onClick={() => onStartVideoCall?.(targetContact)}
                >
                  <span className="contact-profile-quick-icon"><Video size={25} aria-hidden="true" /></span>
                  <span>Video</span>
                </button>
              </div>

              <section className="contact-profile-card contact-profile-card--profile-actions">
                <button type="button" className={`contact-profile-row-button${targetConversationMuted ? ' danger' : ''}`} disabled={!targetConv?.id} onClick={() => onToggleConversationMute?.(targetConv.id)} aria-pressed={targetConversationMuted}>
                  <span className="contact-profile-row-icon">{targetConversationMuted ? <BellOff size={20} aria-hidden="true" /> : <Bell size={20} aria-hidden="true" />}</span>
                  <span className="contact-profile-row-copy">
                    <span className="contact-profile-row-title">Meldingen {targetConversationMuted ? 'uit' : 'aan'}</span>
                  </span>
                  <ArrowRight size={18} aria-hidden="true" className="contact-profile-row-arrow" />
                </button>
                {markConversationUnreadEnabled && targetConv && (
                  <button
                    type="button"
                    className="contact-profile-row-button"
                    onClick={() => {
                      onMarkConversationUnread?.(targetConv);
                      setShowContactProfile(false);
                      setContactProfileContact?.(null);
                    }}
                  >
                    <span className="contact-profile-row-icon"><Message size={20} aria-hidden="true" /></span>
                    <span className="contact-profile-row-copy">
                      <span className="contact-profile-row-title">Markeren als ongelezen</span>
                    </span>
                    <ArrowRight size={18} aria-hidden="true" className="contact-profile-row-arrow" />
                  </button>
                )}
                <button type="button" className="contact-profile-row-button" onClick={() => openSelectionFromProfile(targetContact)}>
                  <span className="contact-profile-row-icon">
                    <List size={18} aria-hidden="true" />
                  </span>
                  <span className="contact-profile-row-copy">
                    <span className="contact-profile-row-title">{messageSelectionMode ? 'Berichten selecteren stoppen' : 'Berichten selecteren'}</span>
                  </span>
                  <ArrowRight size={18} aria-hidden="true" className="contact-profile-row-arrow" />
                </button>
                <button type="button" className="contact-profile-row-button" onClick={openStarredFromProfile}>
                  <span className="contact-profile-row-icon"><StarOutline size={20} aria-hidden="true" /></span>
                  <span className="contact-profile-row-copy">
                    <span className="contact-profile-row-title">Berichten met ster</span>
                  </span>
                  <ArrowRight size={18} aria-hidden="true" className="contact-profile-row-arrow" />
                </button>
                <button type="button" className="contact-profile-row-button" onClick={() => { const contact = contacts.find(c => c.uid === uid); if (contact) setSharingContact(contact); }}>
                  <span className="contact-profile-row-icon"><Share size={20} aria-hidden="true" /></span>
                  <span className="contact-profile-row-copy">
                    <span className="contact-profile-row-title">Contact delen</span>
                  </span>
                  <ArrowRight size={18} aria-hidden="true" className="contact-profile-row-arrow" />
                </button>
                <button type="button" className="contact-profile-row-button" onClick={() => openChatSearchFromProfile(targetContact)}>
                  <span className="contact-profile-row-icon"><Search size={20} aria-hidden="true" /></span>
                  <span className="contact-profile-row-copy">
                    <span className="contact-profile-row-title">{showChatSearch ? 'Zoeken openen' : 'Zoeken'}</span>
                  </span>
                  <ArrowRight size={18} aria-hidden="true" className="contact-profile-row-arrow" />
                </button>
              </section>

              <section className="contact-profile-card contact-profile-card-danger contact-profile-card--profile-danger">
                <button type="button" className="contact-profile-row-button danger" onClick={clearChatFromProfile}>
                  <span className="contact-profile-row-icon"><Delete size={20} aria-hidden="true" /></span>
                  <span className="contact-profile-row-copy">
                    <span className="contact-profile-row-title">Chat wissen</span>
                  </span>
                  <ArrowRight size={18} aria-hidden="true" className="contact-profile-row-arrow" />
                </button>
                <button type="button" className="contact-profile-row-button danger" onClick={() => deleteChatFromProfile(targetContact)}>
                  <span className="contact-profile-row-icon"><Trash2 size={20} aria-hidden="true" /></span>
                  <span className="contact-profile-row-copy">
                    <span className="contact-profile-row-title">Chat verwijderen</span>
                  </span>
                  <ArrowRight size={18} aria-hidden="true" className="contact-profile-row-arrow" />
                </button>
              </section>

              <section className="contact-profile-card contact-profile-card-danger contact-profile-card--profile-danger">
                <button type="button" className={`contact-profile-row-button${isBlocked ? '' : ' danger'}`} onClick={() => (isBlocked ? unblockContact?.(uid) : onBlockContact?.(targetContact))}>
                  <span className="contact-profile-row-icon"><Block size={20} aria-hidden="true" /></span>
                  <span className="contact-profile-row-copy">
                    <span className="contact-profile-row-title">{isBlocked ? 'Deblokkeren' : 'Contact blokkeren'}</span>
                  </span>
                  <ArrowRight size={18} aria-hidden="true" className="contact-profile-row-arrow" />
                </button>
                <button type="button" className="contact-profile-row-button danger" onClick={() => onRemoveContact?.(uid)}>
                  <span className="contact-profile-row-icon"><Trash2 size={20} aria-hidden="true" /></span>
                  <span className="contact-profile-row-copy">
                    <span className="contact-profile-row-title">Contact verwijderen</span>
                  </span>
                  <ArrowRight size={18} aria-hidden="true" className="contact-profile-row-arrow" />
                </button>
              </section>

            </ProfilePageShell>
        );
      })()}

      {/* ── BERICHTEN MET STER ── */}
      {showStarredMsgs && (() => {
        const q       = starredSearch.trim().toLowerCase();
        const starred = (messages || []).filter(m =>
          (starredMsgs || []).includes(m.id) && m.text &&
          (!q || m.text.toLowerCase().includes(q) || m.senderName?.toLowerCase().includes(q))
        );
        return (
          <div
            className="pulse-sheet-backdrop pulse-sheet-backdrop--starred"
            onClick={() => { setShowStarredMsgs(false); setStarredSearch(''); }}
          >
            <aside
              className="pulse-sheet pulse-sheet--starred"
              aria-labelledby="starred-messages-title"
              aria-describedby="starred-messages-description"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="pulse-sheet-handle" aria-hidden="true" />
              <div className="pulse-sheet-header pulse-sheet-header--starred">
                <div id="starred-messages-title" className="pulse-sheet-title pulse-sheet-title--starred">
                  Berichten met ster
                </div>
                <button type="button" className="pulse-sheet-close pulse-sheet-close--starred" aria-label="Berichten met ster sluiten" onClick={() => { setShowStarredMsgs(false); setStarredSearch(''); }}><span aria-hidden="true">✕</span></button>
              </div>
              <p id="starred-messages-description" className="sr-only">
                Bekijk en doorzoek berichten met ster uit het actieve gesprek.
              </p>
              <div className="starred-sheet-body">
                <p className="new-chat-sheet-sub">
                  Doorzoek belangrijke opgeslagen berichten in dezelfde rustige Pulse sheet-stijl.
                </p>
                <div className="new-chat-sheet-section">
                  <div className="new-chat-sheet-kicker">Zoeken</div>
                  <div className="starred-search-wrap call-log-search-wrap call-log-search-wrap--full">
                    <Search size={15} style={{ color: 'var(--text3)', flexShrink: 0 }} aria-hidden="true" />
                    <input
                      className="starred-search-input"
                      placeholder="Zoek in berichten met ster…"
                      value={starredSearch}
                      onChange={e => setStarredSearch(e.target.value)}
                    />
                    {starredSearch && (
                      <button type="button" className="starred-search-clear" aria-label="Zoekopdracht wissen" onClick={() => setStarredSearch('')}>
                        <Cancel size={14} aria-hidden="true" />
                      </button>
                    )}
                  </div>
                </div>
                <div className="new-chat-sheet-section">
                  <div className="new-chat-sheet-kicker">Opgeslagen berichten</div>
                  {starred.length === 0 ? (
                    <div className="starred-empty-state">
                      <StarFilled size={36} style={{ opacity: .3, color: '#f59e0b', marginBottom: 8 }} aria-hidden="true" />
                      <div style={{ fontSize: 14 }}>{q ? 'Geen resultaten' : 'Nog geen berichten met ster'}</div>
                    </div>
                  ) : (
                    <div className="pulse-sheet-list pulse-sheet-list--new-chat starred-list">
                      {starred.map(msg => (
                        <div key={msg.id} className="starred-msg-item" role="button" tabIndex={0}
                          onClick={() => { setShowStarredMsgs(false); setStarredSearch(''); onJumpToMsg(msg.id); }}
                          onKeyDown={e => e.key === 'Enter' && (setShowStarredMsgs(false), setStarredSearch(''), onJumpToMsg(msg.id))}
                        >
                          <div className="starred-msg-meta">
                            <span className="starred-msg-name">{msg.senderName}</span>
                            <span className="starred-msg-time">{formatTime(msg.createdAt)}</span>
                          </div>
                          <div className="starred-msg-text">{getMessageDisplayText(msg)}</div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </aside>
          </div>
        );
      })()}

      {/* ── GROEPSLEDEN TOEVOEGEN PAGINA ── */}
      {showGroupInfo && addingMember && activeConv?.isGroup && (() => {
        const availableContacts = contacts.filter((contact) => !activeConv.members.includes(contact.uid));
        const query = groupMemberSearch.trim().toLowerCase();
        const filteredContacts = query
          ? availableContacts.filter((contact) => {
              const displayName = (getContactDisplayName(contact) || contact.displayName || '').toLowerCase();
              const email = (contact.email || '').toLowerCase();
              const username = (contact.username || '').toLowerCase();
              return displayName.includes(query) || email.includes(query) || username.includes(query);
            })
          : availableContacts;
        const toggleGroupMemberSelection = (uid) => {
          setSelectedGroupMemberUids((previous) => (
            previous.includes(uid) ? previous.filter((id) => id !== uid) : [...previous, uid]
          ));
        };
        const addSelectedGroupMembers = () => {
          const selectedContacts = availableContacts.filter((contact) => selectedGroupMemberUids.includes(contact.uid));
          if (selectedContacts.length === 0) return;
          selectedContacts.forEach((contact) => addMemberToGroup(contact, { closeAfterAdd: false }));
          setAddingMember(false);
        };
        return (
          <div className="pulse-sheet-backdrop pulse-sheet-backdrop--group-info" onClick={closeGroupInfo}>
            <ProfilePageShell
              className="chat-side-panel contact-profile-panel group-info-panel group-member-add-page-panel"
              titleId="group-member-add-title"
              title="Groepslid"
              description={`Selecteer contacten om toe te voegen aan ${getConvName(activeConv)}.`}
              onBack={() => {
                setGroupMemberSearchOpen(false);
                setAddingMember(false);
              }}
              backLabel="Terug naar groepsinfo"
              panelProps={{ onClick: (event) => event.stopPropagation() }}
              headerAction={(
                <div className="new-group-header-actions">
                  <button
                    type="button"
                    className="contact-profile-edit-btn new-group-create-header-btn"
                    disabled={selectedGroupMemberUids.length === 0}
                    onClick={addSelectedGroupMembers}
                  >
                    Toevoegen{selectedGroupMemberUids.length > 0 ? ` (${selectedGroupMemberUids.length})` : ''}
                  </button>
                  <button
                    type="button"
                    className="contact-profile-edit-btn contact-profile-close-btn new-group-header-search-trigger"
                    aria-label="Contacten zoeken"
                    aria-expanded={groupMemberSearchOpen}
                    title="Zoeken"
                    onClick={() => setGroupMemberSearchOpen(true)}
                  >
                    <Search size={22} aria-hidden="true" />
                  </button>
                  {groupMemberSearchOpen && (
                    <div className="new-group-header-search" role="search">
                      <Search size={19} aria-hidden="true" />
                      <input
                        id="group-member-search-page"
                        autoFocus
                        type="search"
                        value={groupMemberSearch}
                        onChange={(event) => setGroupMemberSearch(event.target.value)}
                        placeholder="Zoeken"
                        aria-label="Zoek contact om toe te voegen"
                        autoComplete="off"
                      />
                      <button
                        type="button"
                        className="new-group-header-search-close"
                        aria-label="Zoeken sluiten"
                        title="Zoeken sluiten"
                        onClick={() => {
                          setGroupMemberSearch('');
                          setGroupMemberSearchOpen(false);
                        }}
                      >
                        <Cancel size={20} aria-hidden="true" />
                      </button>
                    </div>
                  )}
                </div>
              )}
            >
              <section className="group-member-add-content group-info-add-view" aria-labelledby="group-member-add-list-title">
                <h3 id="group-member-add-list-title" className="group-member-add-list-title">Kies deelnemers</h3>
                <div role="list" className={`pulse-sheet-list pulse-sheet-list--new-chat group-info-member-list group-info-add-list${availableContacts.length === 0 ? ' is-empty' : ''}`}>
                  {availableContacts.length === 0 ? (
                    <div className="group-info-empty group-info-empty--all-members" role="status">Alle contacten zijn al lid van deze groep.</div>
                  ) : filteredContacts.length === 0 ? (
                    <div className="group-info-empty" role="status">Geen contacten gevonden.</div>
                  ) : filteredContacts.map((contact) => {
                    const selected = selectedGroupMemberUids.includes(contact.uid);
                    const contactName = getContactDisplayName(contact) || contact.displayName;
                    return (
                      <button
                        key={contact.uid}
                        type="button"
                        className={`search-result group-info-member-row group-info-add-row${selected ? ' selected' : ''}`}
                        aria-pressed={selected}
                        aria-label={`${selected ? 'Deselecteer' : 'Selecteer'} ${contactName}`}
                        onClick={() => toggleGroupMemberSelection(contact.uid)}
                      >
                        <UserAvatar photoURL={contact.photoURL} displayName={contactName} className="sm" decorative />
                        <div>
                          <div className="conv-name">{contactName}</div>
                          <div className="conv-preview">{contact.email || contact.username || 'Contactpersoon'}</div>
                        </div>
                        <span className={`group-info-member-check${selected ? ' selected' : ''}`} aria-hidden="true">
                          {selected && <Check size={16} />}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </section>
            </ProfilePageShell>
          </div>
        );
      })()}

      {/* ── ALLE GROEPSLEDEN ── */}
      {showGroupInfo && showAllGroupMembers && activeConv?.isGroup && (() => {
        const query = allGroupMembersSearch.trim().toLowerCase();
        const members = activeConv.members.filter((memberId) => {
          if (!query) return true;
          const contact = contacts.find((item) => item.uid === memberId);
          const name = memberId === user.uid
            ? (user.displayName || user.email || memberId)
            : ((contact ? getContactDisplayName(contact) : null) || contact?.displayName || activeConv.memberNames?.[memberId] || memberId);
          return name.toLowerCase().includes(query)
            || (contact?.email || activeConv.memberEmails?.[memberId] || '').toLowerCase().includes(query);
        });
        return (
          <div className="pulse-sheet-backdrop pulse-sheet-backdrop--group-info" onClick={closeGroupInfo}>
            <ProfilePageShell
              className="chat-side-panel contact-profile-panel group-member-directory-page-panel"
              titleId="group-member-directory-title"
              title={`Alle deelnemers (${activeConv.members.length})`}
              description={`Overzicht van alle deelnemers in ${getConvName(activeConv)}.`}
              onBack={() => { setShowAllGroupMembers(false); setAllGroupMembersSearch(''); }}
              backLabel="Terug naar groepsinfo"
              panelProps={{ onClick: (event) => event.stopPropagation() }}
              headerAction={(
        <>
          <button
            type="button"
            className="contact-profile-edit-btn contact-profile-close-btn new-chat-header-search-trigger"
            aria-label="Deelnemers zoeken"
            aria-expanded={memberSearchOpen}
            title="Zoeken"
            onClick={() => setMemberSearchOpen(true)}
          >
            <Search size={22} aria-hidden="true" />
          </button>
          {memberSearchOpen && (
            <div className="new-chat-header-search" role="search">
              <Search size={19} aria-hidden="true" />
              <input
                autoFocus
                aria-label="Naam of e-mailadres zoeken"
                placeholder="Zoeken"
                value={allGroupMembersSearch}
                onChange={(event) => setAllGroupMembersSearch(event.target.value)}
                onKeyDown={(event) => event.key === 'Escape' && (setAllGroupMembersSearch(''), setMemberSearchOpen(false))}
              />
              <button
                type="button"
                className="new-chat-header-search-close"
                aria-label="Zoeken sluiten"
                title="Zoeken sluiten"
                onClick={() => {
                  setAllGroupMembersSearch('');
                  setMemberSearchOpen(false);
                }}
              >
                <Cancel size={20} aria-hidden="true" />
              </button>
            </div>
          )}
        </>
      )}
 >
<section className="group-member-directory-content" aria-label="Groepsleden">
<div role="list" className="group-member-directory-list">
                  {members.length === 0 ? <p className="group-member-directory-empty">Geen deelnemers gevonden.</p> : members.map((memberId) => {
                    const isMe = memberId === user.uid;
                    const contact = contacts.find((item) => item.uid === memberId);
                    const name = isMe
                      ? (user.displayName || user.email || memberId)
                      : ((contact ? getContactDisplayName(contact) : null) || contact?.displayName || activeConv.memberNames?.[memberId] || memberId);
                    const email = isMe ? user.email : (contact?.email || activeConv.memberEmails?.[memberId] || '');
                    const photo = isMe ? (photoPreview || user.photoURL || null) : (contact?.photoURL || null);
                    const isMemberAdmin = isGroupAdmin(activeConv, memberId);
                    const canOpenMemberActions = !isMe;
                    const canManageMember = isGroupInfoAdmin && !isMemberAdmin;
                    const actionContact = contact || { uid: memberId, displayName: name, email, photoURL: contact?.photoURL || null };
                    return (
                      <div
                        key={memberId}
                        role="listitem"
                        className={`group-member-directory-row${canOpenMemberActions ? ' group-member-directory-row--action' : ''}`}
                        onClick={canOpenMemberActions ? () => setGroupMemberAction({ memberId, name, email, photo: contact?.photoURL || null, contact: actionContact, canManageMember }) : undefined}
                        onKeyDown={canOpenMemberActions ? (event) => {
                          if (event.key === 'Enter' || event.key === ' ') {
                            event.preventDefault();
                            setGroupMemberAction({ memberId, name, email, photo: contact?.photoURL || null, contact: actionContact, canManageMember });
                          }
                        } : undefined}
                        tabIndex={canOpenMemberActions ? 0 : undefined}
                      >
                        <div className="avatar-wrap">
                          <UserAvatar photoURL={photo} displayName={name} className="sm" decorative />
                        </div>
                        <div>
                          <div className="conv-name">{name}{isMe ? ' (jij)' : ''}{isMemberAdmin && <span className="admin-badge"><AdminIcon size={11} aria-hidden="true" /> Beheerder</span>}</div>
                          <div className="conv-preview">{email || 'Geen e-mailadres'}</div>
                        </div>
                        {canOpenMemberActions && <ArrowRight className="group-member-directory-row-arrow" size={20} aria-hidden="true" />}
                      </div>
                    );
                  })}
                </div>
              </section>
            </ProfilePageShell>
          </div>
        );
      })()}

      {/* ── GROEPSINFORMATIE PANEEL ── */}
      {showGroupInfo && !addingMember && !showAllGroupMembers && activeConv?.isGroup && (
        <div
          className="pulse-sheet-backdrop pulse-sheet-backdrop--group-info"
          onClick={closeGroupInfo}
        >
        <aside
          ref={groupInfoPanelRef}
          className="pulse-sheet pulse-sheet--group-info group-info-panel"
          aria-labelledby="group-info-title"
          aria-describedby="group-info-description"
          onClick={(e) => e.stopPropagation()}
        >
            <div className="contact-profile-topbar group-info-topbar">
              <button type="button" className="contact-profile-nav-btn" aria-label="Terug" title="Terug" onClick={closeGroupInfo}>
                <PulseBackArrow size={24} aria-hidden="true" />
              </button>
              <h2 id="group-info-title" className="contact-profile-heading">Groepsinfo</h2>
              <div className="group-info-header-actions" aria-label="Groepsacties">
                {isGroupInfoAdmin && (
                  <button
                    type="button"
                    className="group-info-header-action group-info-header-action--dissolve"
                    aria-label="Groep opheffen"
                    title="Groep opheffen"
                    onClick={dissolveCurrentGroup}
                  >
                    <Trash2 size={20} aria-hidden="true" />
                  </button>
                )}
                <button
                  type="button"
                  className="group-info-header-action group-info-header-action--leave"
                  aria-label="Groep verlaten"
                  title="Groep verlaten"
                  onClick={leaveCurrentGroup}
                >
                  <Logout size={20} aria-hidden="true" />
                </button>
              </div>
            </div>
            <div className="group-info-content">
            {addingMember ? (() => {
              const availableContacts = contacts.filter(c => !activeConv.members.includes(c.uid));
              const query = groupMemberSearch.trim().toLowerCase();
              const filteredContacts = query
                ? availableContacts.filter(c => {
                    const displayName = (getContactDisplayName(c) || c.displayName || '').toLowerCase();
                    const email = (c.email || '').toLowerCase();
                    const username = (c.username || '').toLowerCase();
                    return displayName.includes(query) || email.includes(query) || username.includes(query);
                  })
                : availableContacts;
              const toggleGroupMemberSelection = (uid) => {
                setSelectedGroupMemberUids(prev => (
                  prev.includes(uid) ? prev.filter(id => id !== uid) : [...prev, uid]
                ));
              };
              const addSelectedGroupMembers = () => {
                const selectedContacts = availableContacts.filter(c => selectedGroupMemberUids.includes(c.uid));
                if (selectedContacts.length === 0) return;
                selectedContacts.forEach(contact => addMemberToGroup(contact, { closeAfterAdd: false }));
                setAddingMember(false);
              };
              return (
                <div className="group-info-add-view">
                  <div className="group-info-add-toolbar">
                    <div className="group-info-subview-header">
                      <button
                        type="button"
                        className="group-info-back-btn"
                        aria-label="Terug naar groepsinfo"
                        onClick={() => setAddingMember(false)}
                      >
                        <PulseBackArrow size={24} aria-hidden="true" />
                      </button>
                      <div>
                        <h2 id="group-info-title" className="group-info-subview-title">Leden toevoegen ({selectedGroupMemberUids.length})</h2>
                        <p id="group-info-description" className="group-info-subview-subtitle">Selecteer contacten voor {getConvName(activeConv)}</p>
                      </div>
                    </div>

                    <label className="sr-only" htmlFor="group-member-search">Zoek contact om toe te voegen</label>
                    <div className="starred-search-wrap call-log-search-wrap call-log-search-wrap--full group-info-search-wrap">
                      <Search size={18} aria-hidden="true" />
                      <input
                        id="group-member-search"
                        className="starred-search-input group-info-search"
                        type="search"
                        value={groupMemberSearch}
                        onChange={(e) => setGroupMemberSearch(e.target.value)}
                        placeholder="Zoek op naam of e-mailadres"
                        autoComplete="off"
                      />
                    </div>
                  </div>

                  <div id="group-add-member-list" role="list" className={`pulse-sheet-list pulse-sheet-list--new-chat group-info-member-list group-info-add-list${availableContacts.length === 0 ? ' is-empty' : ''}`}>
                    {availableContacts.length === 0 ? (
                      <div className="group-info-empty group-info-empty--all-members" role="status">Alle contacten zijn al lid van deze groep.</div>
                    ) : filteredContacts.length === 0 ? (
                      <div className="group-info-empty" role="status">Geen contacten gevonden.</div>
                    ) : filteredContacts.map(c => {
                      const selected = selectedGroupMemberUids.includes(c.uid);
                      return (
                        <button
                          key={c.uid}
                          type="button"
                          className={`search-result group-info-member-row group-info-add-row${selected ? ' selected' : ''}`}
                          aria-pressed={selected}
                          aria-label={`${selected ? 'Deselecteer' : 'Selecteer'} ${getContactDisplayName(c) || c.displayName}`}
                          onClick={() => toggleGroupMemberSelection(c.uid)}
                        >
                          <UserAvatar photoURL={c.photoURL} displayName={getContactDisplayName(c) || c.displayName} className="sm" decorative />
                          <div>
                            <div className="conv-name">{getContactDisplayName(c) || c.displayName}</div>
                            <div className="conv-preview">{c.email || c.username || 'Contactpersoon'}</div>
                          </div>
                          <span className={`group-info-member-check${selected ? ' selected' : ''}`} aria-hidden="true">
                            {selected && <Check size={16} />}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                  {availableContacts.length > 0 && (
                    <div className="group-info-add-footer">
                      <button type="button" className="btn-primary group-info-add-selected-btn" disabled={selectedGroupMemberUids.length === 0} onClick={addSelectedGroupMembers}>
                        Voeg toe
                      </button>
                    </div>
                  )}
                </div>
              );
            })() : (
              <>
            {(() => {
              const isAdmin = isGroupAdmin(activeConv, user.uid);
              return (
                <div className="group-info-hero">
                  <label
                    htmlFor={isAdmin ? 'group-photo-upload' : undefined}
                    aria-label={isAdmin ? `${activeConv.photoURL ? 'Wijzig' : 'Voeg'} groepsfoto toe voor ${getConvName(activeConv)}` : undefined}
                    aria-describedby={isAdmin ? 'group-photo-upload-status' : undefined}
                    aria-busy={isAdmin && groupPhotoLoading ? 'true' : undefined}
                    aria-disabled={isAdmin && groupPhotoLoading ? 'true' : undefined}
                    aria-haspopup={isAdmin ? 'dialog' : undefined}
                    role={isAdmin ? 'button' : undefined}
                    tabIndex={isAdmin && !groupPhotoLoading ? 0 : undefined}
                    onKeyDown={isAdmin ? (e) => {
                      if ((e.key === 'Enter' || e.key === ' ') && !groupPhotoLoading) {
                        e.preventDefault();
                        e.currentTarget.querySelector('input[type="file"]')?.click();
                      }
                    } : undefined}
                    className="group-info-photo-control"
                    style={{ cursor: isAdmin && !groupPhotoLoading ? 'pointer' : 'default' }}
                  >
                    {activeConv.photoURL
                      ? <img src={activeConv.photoURL} alt={`Groepsfoto van ${getConvName(activeConv)}`} className="group-info-photo" />
                      : <div className="group-info-photo group-info-photo-fallback">
                          {getConvName(activeConv)?.[0]?.toUpperCase() || '?'}
                        </div>}
                    {isAdmin && (
                      <>
                        <div aria-hidden="true" className="group-info-photo-edit">
                          {groupPhotoLoading ? <div className="splash-spinner" style={{ width: 12, height: 12 }} /> : <Camera size={12} color="#fff" aria-hidden="true" />}
                        </div>
                        <input
                          id="group-photo-upload"
                          type="file"
                          accept="image/*"
                          aria-label="Kies een nieuwe groepsfoto"
                          aria-describedby="group-photo-upload-status"
                          disabled={groupPhotoLoading}
                          style={{ display: 'none' }}
                          onChange={e => { const f = e.target.files?.[0]; if (f) uploadGroupPhoto(f); e.target.value = ''; }}
                        />
                      </>
                    )}
                  </label>
                  {isAdmin && (
                    <p id="group-photo-upload-status" className="sr-only" aria-live="polite">
                      {groupPhotoLoading
                        ? `Groepsfoto voor ${getConvName(activeConv)} wordt geupload.`
                        : activeConv.photoURL
                          ? `Kies een afbeelding om de groepsfoto voor ${getConvName(activeConv)} te wijzigen. Toegestane bestandssoorten zijn afbeeldingsbestanden.`
                          : `Kies een afbeelding om een groepsfoto toe te voegen voor ${getConvName(activeConv)}. Toegestane bestandssoorten zijn afbeeldingsbestanden.`}
                    </p>
                  )}
                  <div className="group-info-hero-copy">
                  {editingGroupName ? (
                    <form className="contact-profile-name-editor group-info-name-editor" onSubmit={(event) => { event.preventDefault(); editOrSaveGroupName(); }}>
                      <label className="group-info-name-edit" htmlFor="group-name-edit">
                        <span className="sr-only">Groepsnaam</span>
                        <input id="group-name-edit" className="form-input contact-profile-name-input" autoFocus value={groupNameDraft} onChange={(event) => setGroupNameDraft(event.target.value)} maxLength={50} />
                      </label>
                      <button
                        type="submit"
                        className="contact-profile-name-save"
                        disabled={!groupNameDraft.trim() || groupNameDraft.trim() === groupNameOriginalRef.current.trim()}
                      >
                        Opslaan
                      </button>
                    </form>
                  ) : (
                    <div className="group-info-name-row">
                      <h2 id="group-info-title" className="group-info-title">{getConvName(activeConv)}</h2>
                      {isAdmin && (
                        <button
                          type="button"
                          className="contact-profile-name-edit-trigger"
                          aria-label={`Bewerk ${getConvName(activeConv)}`}
                          title="Bewerken"
                          onClick={editOrSaveGroupName}
                        >
                          <MagicEdit size={18} aria-hidden="true" />
                        </button>
                      )}
                    </div>
                  )}
                  <p id="group-info-description" className="group-info-subtitle">{activeConv.members.length} deelnemers</p>
                  <div className="group-info-hero-actions" aria-label="Snelle groepsacties">
                    <button
                      type="button"
                      className="group-info-hero-action"
                      onClick={() => setAddingMember(true)}
                      disabled={!isAdmin}
                      title={isAdmin ? 'Lid toevoegen' : 'Alleen beheerders kunnen leden toevoegen'}
                    >
                      <UserPlus size={18} aria-hidden="true" />
                      <span className="sr-only">Lid toevoegen</span>
                    </button>
                    <button type="button" className="group-info-hero-action" onClick={openGroupStarredMessages} title="Berichten met ster">
                      <StarOutline size={18} aria-hidden="true" />
                      <span className="sr-only">Berichten met ster</span>
                    </button>
                    <button type="button" className="group-info-hero-action" onClick={openGroupChatSearch} title="Zoeken in groep">
                      <Search size={18} aria-hidden="true" />
                      <span className="sr-only">Zoeken in groep</span>
                    </button>
                  </div>
                  </div>
                </div>
              );
            })()}
            {(() => {
              const isAdmin = isGroupAdmin(activeConv, user.uid);
              return (
                <>
                  <div role="list" className="pulse-sheet-list pulse-sheet-list--new-chat group-info-member-list">
                    {activeConv.members.slice(0, 4).map(memberId => {
                      const isMe      = memberId === user.uid;
                      const memberContact = contacts.find(c => c.uid === memberId);
                      const name      = isMe
                        ? (user.displayName || user.email || memberId)
                        : ((memberContact ? getContactDisplayName(memberContact) : null) || memberContact?.displayName || activeConv.memberNames?.[memberId] || memberId);
                      const isOnline  = onlineUsers.has(memberId);
                      const isMemberAdmin = isGroupAdmin(activeConv, memberId);
                      const photo     = isMe ? (photoPreview || user.photoURL || null) : (memberContact?.photoURL || null);
                      const email     = isMe ? user.email : (memberContact?.email || activeConv.memberEmails?.[memberId] || '');
                      const canOpenMemberActions = !isMe;
                      const canManageMember = isAdmin && !isMemberAdmin;
                      return (
                        <div
                          key={memberId}
                          role="listitem"
                          className={`search-result group-info-member-row${canOpenMemberActions ? ' group-info-member-row--action' : ''}`}
                          onClick={canOpenMemberActions ? () => setGroupMemberAction({ memberId, name, email, photo, contact: memberContact || { uid: memberId, displayName: name, email, photoURL: photo }, canManageMember }) : undefined}
                          onKeyDown={canOpenMemberActions ? (event) => {
                            if (event.key === 'Enter' || event.key === ' ') {
                              event.preventDefault();
                              setGroupMemberAction({ memberId, name, email, photo, contact: memberContact || { uid: memberId, displayName: name, email, photoURL: photo }, canManageMember });
                            }
                          } : undefined}
                          tabIndex={canOpenMemberActions ? 0 : undefined}
                        >
                          <div className="avatar-wrap">
                            <UserAvatar photoURL={photo} displayName={name} className="sm" decorative />
                            {isOnline && <span className="online-dot sm" />}
                          </div>
                          <div style={{ flex: 1 }}>
                            <div className="conv-name" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                              {name}{isMe ? ' (jij)' : ''}
                              {isMemberAdmin && (isMe ? (
                                <button
                                  type="button"
                                  className="admin-badge admin-badge--action"
                                  aria-label="Beheerderrol opgeven"
                                  title="Beheerderrol opgeven"
                                  onClick={relinquishGroupAdmin}
                                >
                                  <AdminIcon size={11} aria-hidden="true" /> Beheerder
                                </button>
                              ) : <span className="admin-badge"><AdminIcon size={11} aria-hidden="true" /> Beheerder</span>)}
                            </div>
                            <div className="conv-preview">{email || 'Geen e-mailadres'}</div>
                          </div>
                          {isMe && isAdmin && hasPromotableGroupMember && (
                            <div className="group-info-member-actions">
                              <button type="button" className="group-info-promote-btn" aria-label="Beheerder toevoegen" title="Beheerder toevoegen" aria-expanded={showAdminPicker} onClick={() => setShowAdminPicker((visible) => !visible)}><AdminIcon size={17} aria-hidden="true" /></button>
                              {showAdminPicker && (
                                <div className="group-info-admin-picker" role="list" aria-label="Kies een nieuwe beheerder">
                                  {activeConv.members.filter((candidateId) => candidateId !== user.uid && !isGroupAdmin(activeConv, candidateId)).map((candidateId) => {
                                    const candidateContact = contacts.find((contact) => contact.uid === candidateId);
                                    const candidateName = (candidateContact ? getContactDisplayName(candidateContact) : null) || candidateContact?.displayName || activeConv.memberNames?.[candidateId] || candidateId;
                                    return <button key={candidateId} type="button" role="listitem" onClick={() => { promoteGroupAdmin?.(candidateId, candidateName); setShowAdminPicker(false); }}>{candidateName}</button>;
                                  })}
                                </div>
                              )}
                            </div>
                          )}
                        </div>
                      );
                    })}
                    {activeConv.members.length > 4 && (
                      <button type="button" className="group-info-member-row group-info-all-members-row" onClick={() => {setMemberSearchOpen(false); setShowAllGroupMembers(true)}}>
                        <span className="group-info-all-members-icon"><Users size={20} aria-hidden="true" /></span>
                        <span>Alle deelnemers</span>
                        <ArrowRight className="group-info-quick-arrow" size={20} aria-hidden="true" />
                      </button>
                    )}
                  </div>
                </>
              );
            })()}
            <div className="group-info-quick-actions" aria-label="Groepsinstellingen">
              <div className="group-info-quick-card-list">
                <button
                  type="button"
                  className={`group-info-quick-card${conversationMuted ? ' is-muted' : ''}`}
                  onClick={toggleMuteFromProfile}
                  aria-pressed={conversationMuted}
                >
                  <span className="group-info-quick-icon">
                    {conversationMuted ? <BellOff size={22} aria-hidden="true" /> : <Bell size={22} aria-hidden="true" />}
                  </span>
                  <span>Meldingen {conversationMuted ? 'uit' : 'aan'}</span>
                  <ArrowRight className="group-info-quick-arrow" size={20} aria-hidden="true" />
                </button>
                <button type="button" className="group-info-quick-card" onClick={openGroupMessageSelection}>
                  <span className="group-info-quick-icon" aria-hidden="true"><List size={22} aria-hidden="true" /></span>
                  <span>Berichten selecteren</span>
                  <ArrowRight className="group-info-quick-arrow" size={20} aria-hidden="true" />
                </button>
                <button type="button" className="group-info-quick-card" onClick={openGroupStarredMessages}>
                  <span className="group-info-quick-icon"><StarOutline size={22} aria-hidden="true" /></span>
                  <span>Berichten met ster</span>
                  <ArrowRight className="group-info-quick-arrow" size={20} aria-hidden="true" />
                </button>
              </div>
            </div>
              </>
            )}
            <div className="modal-actions" style={{ marginTop: '16px' }}>
              <button type="button" className="btn-secondary" onClick={closeGroupInfo}>Sluiten</button>
            </div>
            </div>
        </aside>
        </div>
      )}

      {groupMemberAction && (
        <div className="pulse-confirm-backdrop group-member-action-backdrop" onClick={() => setGroupMemberAction(null)}>
          <aside
            className="pulse-confirm-sheet group-member-action-sheet"
            role="dialog"
            aria-modal="true"
            aria-labelledby="group-member-action-title"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="pulse-confirm-handle" aria-hidden="true" />
            <button type="button" className="pulse-confirm-close" aria-label="Sluiten" onClick={() => setGroupMemberAction(null)}>
              <Cancel size={28} aria-hidden="true" />
            </button>
            <div className="group-member-action-identity">
              <UserAvatar photoURL={groupMemberAction.photo} displayName={groupMemberAction.name} className="lg" decorative />
              <div className="group-member-action-copy">
                <h2 id="group-member-action-title">{groupMemberAction.name}</h2>
                <p>{groupMemberAction.email || 'Geen e-mailadres'}</p>
              </div>
            </div>
            <div className="group-member-action-shortcuts" aria-label={`Contact opnemen met ${groupMemberAction.name}`}>
              <button type="button" onClick={() => { closeGroupInfo(); startConversationWith?.(groupMemberAction.contact); }}>
                <Message size={27} aria-hidden="true" />
                <span>Bericht</span>
              </button>
              <button
                type="button"
                aria-label={`Bel ${groupMemberAction.name}`}
                disabled={
                  callLaunchPending
                  || !audioCallingAvailable
                  || blockedContacts?.some((contact) => contact.uid === groupMemberAction.memberId)
                  || parentBlockedUids?.includes(groupMemberAction.memberId)
                }
                onClick={() => {
                  const contact = groupMemberAction.contact;
                  closeGroupInfo();
                  onStartAudioCall?.(contact);
                }}
              >
                <Phone size={27} aria-hidden="true" />
                <span>Bel</span>
              </button>
              <button
                type="button"
                aria-label={`Videobel ${groupMemberAction.name}`}
                disabled={
                  callLaunchPending
                  || !videoCallingAvailable
                  || blockedContacts?.some((contact) => contact.uid === groupMemberAction.memberId)
                  || parentBlockedUids?.includes(groupMemberAction.memberId)
                }
                onClick={() => {
                  const contact = groupMemberAction.contact;
                  closeGroupInfo();
                  onStartVideoCall?.(contact);
                }}
              >
                <Video size={27} aria-hidden="true" />
                <span>Video</span>
              </button>
            </div>
            <div className="group-member-action-list">
              {groupMemberAction.canManageMember && (
                <button type="button" onClick={() => { promoteGroupAdmin?.(groupMemberAction.memberId, groupMemberAction.name); setGroupMemberAction(null); }}>
                  <AdminIcon size={27} aria-hidden="true" />
                  <span>Maak groepsbeheerder</span>
                </button>
              )}
              <button type="button" onClick={() => {
                const contact = groupMemberAction.contact;
                closeGroupInfo();
                setContactProfileContact?.(contact);
                setShowContactProfile(true);
              }}>
                <InfoIcon size={27} aria-hidden="true" />
                <span>Info</span>
              </button>
              {groupMemberAction.canManageMember && (
                <button type="button" className="group-member-action-list-danger" onClick={() => {
                  const memberId = groupMemberAction.memberId;
                  setGroupMemberAction(null);
                  removeMemberFromGroup?.(memberId);
                }}>
                  <Block size={28} aria-hidden="true" />
                  <span>Verwijder uit groep</span>
                </button>
              )}
            </div>
          </aside>
        </div>
      )}

      {/* ── DOORSTUREN ── */}
      {forwardMsg && (() => {
        const candidates = conversations.filter((conversation) => {
          if (conversation.id === activeConv?.id) return false;
          const needle = forwardSearch.trim().toLocaleLowerCase('nl-NL');
          return !needle || getConvName(conversation).toLocaleLowerCase('nl-NL').includes(needle);
        });
        const selectedConversations = conversations.filter((conversation) => selectedForwardConversationIds.includes(conversation.id));
        const toggleForwardConversation = (conversationId) => {
          setSelectedForwardConversationIds((current) => (
            current.includes(conversationId)
              ? current.filter((id) => id !== conversationId)
              : [...current, conversationId]
          ));
        };
        const sendForwardedMessage = async () => {
          for (let index = 0; index < selectedConversations.length; index += 1) {
            const isLastRecipient = index === selectedConversations.length - 1;
            const sent = await forwardToConv(selectedConversations[index], {
              close: isLastRecipient,
              notify: isLastRecipient,
            });
            if (!sent) return;
          }
        };
        return (
          <aside className="forward-message-page" aria-labelledby="forward-message-title">
            <div className="forward-message-page-topbar">
              <button type="button" className="forward-message-page-back" onClick={() => setForwardMsg(null)} aria-label="Terug naar gesprek">
                <PulseBackArrow size={24} aria-hidden="true" />
              </button>
              <h2 id="forward-message-title">Bericht</h2>
              <div className="forward-message-header-actions">
                <button
                  type="button"
                  className="forward-message-page-send"
                  disabled={selectedConversations.length === 0}
                  onClick={sendForwardedMessage}
                  aria-label={selectedConversations.length > 0 ? `Doorsturen naar ${selectedConversations.length} ${selectedConversations.length === 1 ? 'gesprek' : 'gesprekken'}` : 'Doorsturen'}
                >
                  Doorsturen
                  {selectedConversations.length > 0 && <span className="forward-message-page-send-count" aria-hidden="true">{selectedConversations.length}</span>}
                </button>
                <button
                  type="button"
                  className="forward-message-page-search-trigger"
                  onClick={() => setForwardSearchOpen(true)}
                  aria-label="Gesprekken zoeken"
                  aria-expanded={forwardSearchOpen}
                  title="Zoeken"
                >
                  <Search size={22} aria-hidden="true" />
                </button>
              </div>
              {forwardSearchOpen && (
                <div className="forward-message-header-search" role="search">
                  <Search size={19} aria-hidden="true" />
                  <input
                    autoFocus
                    type="search"
                    value={forwardSearch}
                    onChange={(event) => setForwardSearch(event.target.value)}
                    placeholder="Zoeken"
                    aria-label="Zoek een gesprek om het bericht naartoe te sturen"
                  />
                  <button
                    type="button"
                    className="forward-message-header-search-close"
                    onClick={() => {
                      if (forwardSearch) {
                        setForwardSearch('');
                        forwardSearchInputRef.current?.focus();
                      } else {
                        setForwardSearchOpen(false);
                      }
                    }}
                    aria-label={forwardSearch ? 'Zoekterm wissen' : 'Zoeken sluiten'}
                    title={forwardSearch ? 'Zoekterm wissen' : 'Zoeken sluiten'}
                  >
                    <Cancel size={20} aria-hidden="true" />
                  </button>
                </div>
              )}
            </div>
            <div className="forward-message-page-body">
              <section className="forward-message-directory" aria-label="Kies een gesprek">
                <span className="forward-message-directory-label">Stuur naar</span>
                <div className="forward-message-list">
                  {candidates.map((conversation) => {
                    const selected = selectedForwardConversationIds.includes(conversation.id);
                    const otherUid = conversation.isGroup ? null : getOtherUid(conversation);
                    const contact = otherUid ? contacts.find((item) => item.uid === otherUid) : null;
                    const subtitle = conversation.isGroup
                      ? 'Groepsgesprek'
                      : contact?.email || conversation.memberEmails?.[otherUid] || '';
                    return (
                      <button
                        key={conversation.id}
                        type="button"
                        className={`forward-message-row${selected ? ' selected' : ''}`}
                        aria-pressed={selected}
                        onClick={() => toggleForwardConversation(conversation.id)}
                      >
                        <UserAvatar photoURL={getConvPhoto(conversation)} displayName={getConvName(conversation)} className="sm" decorative />
                        <span className="forward-message-row-copy">
                          <strong>{getConvName(conversation)}</strong>
                          {subtitle && <small>{subtitle}</small>}
                        </span>
                        <span className="forward-message-selection" aria-hidden="true">
                          {selected && <Check size={17} />}
                        </span>
                      </button>
                    );
                  })}
                  {candidates.length === 0 && (
                    <div className="forward-message-empty" role="status">Geen contactpersoon gevonden.</div>
                  )}
                </div>
              </section>
            </div>
          </aside>
        );
      })()}

      {/* ── ERROR / INFO TOAST ── */}
      {errToast && (
        <PulseConfirmSheet
          title={typeof errToast === 'object' ? (errToast.title || (errToast.tone === 'success' ? 'Gelukt' : 'Meldingen')) : errToast.startsWith('📋') ? 'Gelukt' : 'Let op'}
          description={typeof errToast === 'object' ? errToast.text : errToast}
          tone={typeof errToast === 'object' ? (errToast.tone || 'success') : errToast.startsWith('📋') ? 'success' : 'error'}
          onClose={dismissErrToast}
          actions={getFriendRequestId(errToast?.friendRequest) ? [
            {
              label: 'Weigeren',
              tone: 'neutral',
              icon: Cancel,
              disabled: Boolean(friendRequestAction),
              pendingLabel: 'Weigeren...',
              onSelect: async () => {
                const declined = await onDeclineFriendRequest?.(getFriendRequestId(errToast.friendRequest));
                if (declined) dismissErrToast();
              },
            },
            {
              label: 'Accepteren',
              tone: 'primary',
              icon: Check,
              disabled: Boolean(friendRequestAction),
              pendingLabel: 'Accepteren...',
              onSelect: async () => {
                const accepted = await onAcceptFriendRequest?.(getFriendRequestId(errToast.friendRequest));
                if (accepted) dismissErrToast();
              },
            },
          ] : []}
        />
      )}

      {/* ── MENTION TOAST ── */}
      {mentionToast && (
        <PulseConfirmSheet
          title="Nieuwe vermelding"
          description={`${mentionToast.senderName} heeft je vermeld in ${mentionToast.groupName}.`}
          tone="info"
          onClose={dismissMentionToast}
          actions={mentionToast.convId ? [{
            label: 'Open gesprek',
            tone: 'primary',
            onSelect: () => {
              const conv = conversations?.find?.((item) => item.id === mentionToast.convId);
              if (conv) onOpenMentionConversation?.(conv);
            },
          }] : []}
        />
      )}

      {/* ── OUDER ACTIVITEIT TOAST ── */}
      {parentToast && (
        <PulseConfirmSheet
          title="Ouderactiviteit"
          description={parentToast.description}
          tone="info"
          onClose={dismissParentToast}
          actions={[]}
        />
      )}

    </>
  );
}
