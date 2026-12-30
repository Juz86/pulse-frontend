// src/components/ChatSidebar.js
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { observeAvailableElements } from './sidebarFooterObserver';
import { Phone, PhoneCall, PhoneOutgoing, PhoneMissed, PhoneEnd, Video, Search, Message, ChatDots, Users, Bell, BellOff, Shield, Logout, Pin, MoreHoriz, Plus, XIcon, PulseCloseIcon, PulseBackArrow, Trash2, StarOutline, Clock, Palette, Heart, Check, Camera, EyeOn, EyeOff, ImageIcon, ColorCircle, LayoutTemplate, ArrowRight, Block, List, Checklist, User, ParentAndChild, Accessibility } from '../components/Icons';
import PulseIconButton from '../components/PulseIconButton';
import PulseConfirmSheet from '../components/PulseConfirmSheet';
import PulseLogo from './PulseLogo';
import { ProfilePageHero, ProfilePageShell } from '../components/ProfilePageShell';
import UserAvatar from '../components/UserAvatar';
import ConversationList from './ConversationList';
import ConversationActionFooter from './ConversationActionFooter';
import ParentDashboard from '../screens/ParentDashboard';
import { formatConversationListTime, getInitials, HISTORY_RETENTION_OPTIONS, normalizeHistoryRules } from '../utils';
import { getNativeSystemBarOverlap, resetNativeSystemBars, setNativeSystemBars } from '../services/nativeNavigation';
import chatDefaultPattern from '../assets/chatachtergrond.jpeg';
import usePhoneDisplay from '../hooks/usePhoneDisplay';
import { revealChatFilter } from './chatFilterScroll';
import AccountDisplayNameEditor from './AccountDisplayNameEditor';
import AvatarBuilder from './AvatarBuilder';
import SettingsProfileName from './SettingsProfileName';

function SidebarHistorySelect({ ariaLabel, value, options, onChange, disabled = false, style }) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef(null);
  const selectedOption = options.find((option) => String(option.value) === String(value)) || options[0];
  const resolvedTextColor = style?.color || '#241741';

  useEffect(() => {
    if (!open) return undefined;
    function handlePointerDown(event) {
      if (rootRef.current && !rootRef.current.contains(event.target)) setOpen(false);
    }
    function handleEscape(event) {
      if (event.key === 'Escape') setOpen(false);
    }
    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('touchstart', handlePointerDown);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('touchstart', handlePointerDown);
      document.removeEventListener('keydown', handleEscape);
    };
  }, [open]);

  return (
    <div ref={rootRef} style={{ position: 'relative' }}>
      <button
        type="button"
        aria-label={ariaLabel}
        aria-haspopup="listbox"
        aria-expanded={open}
        disabled={disabled}
        onClick={() => !disabled && setOpen((prev) => !prev)}
        style={{
          ...style,
          textAlign: 'left',
          cursor: disabled ? 'not-allowed' : 'pointer',
          opacity: 1,
          display: 'flex',
          alignItems: 'center',
        }}
      >
        <span style={{ color: resolvedTextColor, fontWeight: 700 }}>{selectedOption?.label || ''}</span>
      </button>

      {open && !disabled && (
        <div
          role="listbox"
          aria-label={ariaLabel}
          style={{
            position: 'absolute',
            top: 'calc(100% + 8px)',
            left: 0,
            right: 0,
            zIndex: 50,
            padding: '8px',
            borderRadius: 20,
            border: '1px solid rgba(140, 122, 214, 0.14)',
            background: 'linear-gradient(180deg, rgba(255,255,255,.98) 0%, rgba(244,239,255,.98) 100%)',
            boxShadow: '0 18px 36px rgba(106, 87, 180, 0.12)',
            display: 'flex',
            flexDirection: 'column',
            gap: '6px',
          }}
        >
          {options.map((option) => {
            const isSelected = String(option.value) === String(value);
            return (
              <button
                key={option.value}
                type="button"
                role="option"
                aria-selected={isSelected}
                onClick={() => {
                  onChange(option.value);
                  setOpen(false);
                }}
                style={{
                  width: '100%',
                  minHeight: 42,
                  borderRadius: 14,
                  border: isSelected ? '1px solid rgba(173, 141, 255, 0.22)' : '1px solid rgba(140,122,214,0.08)',
                  background: isSelected
                    ? 'linear-gradient(135deg, #8374ff 0%, #a855f7 100%)'
                    : 'rgba(255,255,255,0.72)',
                  color: isSelected ? '#fff' : '#241741',
                  fontSize: '14px',
                  fontWeight: isSelected ? 700 : 600,
                  padding: '0 14px',
                  textAlign: 'left',
                  cursor: 'pointer',
                  boxShadow: isSelected ? '0 10px 24px rgba(106, 87, 180, 0.18)' : 'inset 0 1px 0 rgba(255,255,255,.72)',
                }}
              >
                {option.label}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

function PrivacyAccountPicker({ accounts, value, onChange }) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef(null);
  const selectedAccount = accounts.find((account) => account.value === value) || accounts[0];

  useEffect(() => {
    if (!open) return undefined;
    const closeOnOutsidePress = (event) => {
      if (!rootRef.current?.contains(event.target)) setOpen(false);
    };
    const closeOnEscape = (event) => {
      if (event.key === 'Escape') setOpen(false);
    };
    document.addEventListener('pointerdown', closeOnOutsidePress);
    document.addEventListener('keydown', closeOnEscape);
    return () => {
      document.removeEventListener('pointerdown', closeOnOutsidePress);
      document.removeEventListener('keydown', closeOnEscape);
    };
  }, [open]);

  return (
    <div className="privacy-account-picker" ref={rootRef}>
      <button
        type="button"
        className="privacy-account-picker-trigger"
        aria-label="Kies account voor privacy-instellingen"
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => setOpen((current) => !current)}
      >
        <span>{selectedAccount?.label || 'Ouderaccount'}</span>
        <ArrowRight className="privacy-account-picker-chevron" size={17} aria-hidden="true" />
      </button>
      {open && (
        <div className="privacy-account-picker-menu" role="listbox" aria-label="Accounts">
          {accounts.map((account) => {
            const isSelected = account.value === value;
            return (
              <button
                key={account.value}
                type="button"
                className={`privacy-account-picker-option${isSelected ? ' active' : ''}`}
                role="option"
                aria-selected={isSelected}
                onClick={() => {
                  onChange(account.value);
                  setOpen(false);
                }}
              >
                <span>{account.label}</span>
                {account.description ? <small>{account.description}</small> : null}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

function getCallHistoryAppearance(call = {}) {
  const kind = call.callKind || '';
  const isVideo = !!call.isVideo || call.mediaType === 'video';
  if (kind === 'missed_incoming') return { label: isVideo ? 'Gemiste video-oproep' : 'Gemiste oproep', Icon: isVideo ? Video : PhoneMissed, negative: true };
  if (kind.endsWith('_declined')) return { label: isVideo ? 'Video-oproep geweigerd' : 'Oproep geweigerd', Icon: isVideo ? Video : PhoneEnd, negative: true };
  if (kind === 'outgoing_unanswered') return { label: 'Geen antwoord', Icon: isVideo ? Video : PhoneOutgoing, negative: true };
  if (call.direction === 'incoming' || kind.startsWith('incoming_')) return { label: isVideo ? 'Inkomend videogesprek' : 'Inkomend', Icon: isVideo ? Video : PhoneCall, negative: false };
  return { label: isVideo ? 'Uitgaand videogesprek' : 'Uitgaand', Icon: isVideo ? Video : PhoneOutgoing, negative: false };
}

function formatCallDuration(duration) {
  const seconds = Math.max(0, Number(duration) || 0);
  if (!seconds) return '';
  const minutes = Math.floor(seconds / 60);
  return `${minutes}:${String(seconds % 60).padStart(2, '0')}`;
}

function getCallHistoryRowId(call = {}, index = 0) {
  return call.id || `${call.sessionId || call.conversationId || 'call'}-${call.callKind || 'unknown'}-${call.createdAt || index}`;
}

export default function ChatSidebar({
  user,
  onlineUsers,
  inactiveUsers,
  dnd,
  onToggleDnd,
  announcementNotifications = true,
  onToggleAnnouncementNotifications,
  searchQuery,
  setSearchQuery,
  activeTab,
  setActiveTab,
  chatFilter,
  setChatFilter,
  selectedGroupId,
  setSelectedGroupId,
  friendRequests,
  sentFriendRequests,
  showFriendRequestsPanel,
  setShowFriendRequestsPanel,
  contacts,
  sharingContact = null,
  setSharingContact,
  shareRecipients = [],
  setShareRecipients,
  onShareContact,
  conversations,
  activeConv,
  mainSurfaceOpen = false,
  showChatSearch = false,
  loadingConvs,
  convLabels,
  pinnedContacts,
  unreadCounts,
  incomingUnreadCounts = {},
  manuallyUnreadConversationIds = [],
  typingByConv = {},
  draftPreviews = {},
  photoPreview,
  setPhotoPreview,
  isParent,
  isChild = false,
  parentActivityBadge,
  onOpenDashboard,
  showParentDashboard = false,
  setShowParentDashboard,
  onParentActivitiesViewed,
  setLabelMenuConvId,
  // modal openers
  showNewChat = false,
  setShowNewChat,
  searchEmail = '',
  setSearchEmail,
  searchErr,
  searchResult,
  searchUser,
  startConversationWith,
  showNewGroup = false,
  setShowNewGroup,
  groupName = '',
  setGroupName,
  groupMembers = [],
  toggleGroupMember,
  createGroup,
  showAddContact = false,
  setShowAddContact,
  contactEmail = '',
  setContactEmail,
  contactNickname = '',
  setContactNickname,
  contactRelation,
  setContactRelation,
  contactErr,
  contactLoading = false,
  addContact,
  clearPendingFriendRequestState,
  onOpenProfile,
  showProfile = false,
  contactProfileVisible = false,
  onCloseContactProfile,
  groupInfoVisible = false,
  onCloseGroupInfo,
  onShowChatsFromContextPanel,
  setShowProfile,
  profileTab = 'overview',
  setProfileTab,
  newName = '',
  setNewName,
  newUsername = '',
  showNewPassword = false,
  setShowNewPassword,
  newPassword = '',
  setNewPassword,
  confirmPassword = '',
  setConfirmPassword,
  passwordLoading = false,
  passwordMsg = '',
  profileMsg = '',
  profileLoading = false,
  historyRules,
  setHistoryRules,
  childHistoryRulesByUid,
  setChildHistoryRulesByUid,
  historyChildren = [],
  historySettingsLoading = false,
  historySettingsSavingTarget,
  historySettingsMsg = '',
  chatBgTab,
  setChatBgTab,
  chatBgMsg = '',
  chatBg,
  chatBgLoading = false,
  saveProfile,
  changePassword,
  saveHistorySettings,
  saveChildHistorySettings,
  uploadChatBgPhoto,
  saveChatBgColor,
  removeChatBg,
  handlePhotoChange,
  handleDeleteAccount,
  photoInputRef,
  bgInputRef,
  showAvatarBuilder = false,
  setShowAvatarBuilder,
  avatarOptions,
  onAvatarSaved,
  onProfileHistoryOpen,
  onRequestSettingsLogout,
  onOpenPulseAdmin,
  isPulseAdmin = false,
  // contact actions
  onAcceptFriendRequest,
  onDeclineFriendRequest,
  friendRequestAction,
  onRemindFriendRequest,
  onCancelFriendRequest,
  onTogglePin,
  onViewContact,
  onStartChat,
  onRemoveContact,
  onBlockContact,
  onUnblockContact,
  blockedContacts,
  parentBlockedUids,
  // conv actions
  onOpenConversation,
  onMarkConversationRead,
  conversationReadAvailable = false,
  onClearConversation,
  onHardDeleteConversation,
  onToggleConversationMute,
  markConversationUnreadEnabled = false,
  onMarkConversationUnread,
  onShowGroupInfo,
  onEnterMessageSelectionForConversation,
  onShowStarredForConversation,
  onShowAllStarred,
  onLeaveGroup,
  conversationActionsRequest,
  onConversationActionsRequestHandled,
  mutedConversationIds = [],
  selectionMode,
  selectedConversationIds,
  onToggleConversationSelection,
  onEnterConversationSelection,
  onCancelConversationSelection,
  onDeleteSelectedConversations,
  // helpers
  getConvName,
  getOtherUid,
  getConvPhoto,
  getContactDisplayName,
  nativeAudioCallingAvailable = false,
  videoCallingAvailable = false,
  callLaunchPending = false,
  callHistory = [],
  minimizedNativeCall = null,
  callHistoryLoading = false,
  callHistoryError = '',
  onRefreshCallHistory,
  onDeleteCallHistory,
  onClearCallHistory,
  onStartAudioCall,
  onStartVideoCall,
  onNativeBackAvailabilityChange,
}) {
  const isPhoneDisplay = usePhoneDisplay();
  const sidebarRef = useRef(null);
  const sidebarHeaderRef = useRef(null);
  const sidebarFooterRef = useRef(null);
  const [footerHost, setFooterHost] = useState(null);
  const sidebarFooterTabbarRef = useRef(null);
  const [contactMenu, setContactMenu] = useState(null);
  const [convMenu, setConvMenu]       = useState(null); // { conv, otherUid, direction, top, left }
  const [actionConversationId, setActionConversationId] = useState(null);
  const [convActionsSheet, setConvActionsSheet] = useState(null); // { conv, otherUid }
  const [moreActionsMenuOpen, setMoreActionsMenuOpen] = useState(false);
  const [moreActionsMenuClosing, setMoreActionsMenuClosing] = useState(false);
  const [addContactSheetClosing, setAddContactSheetClosing] = useState(false);
  const [newChatSheetClosing, setNewChatSheetClosing] = useState(false);
  const [newGroupSheetClosing, setNewGroupSheetClosing] = useState(false);
  const [requestsSheetClosing, setRequestsSheetClosing] = useState(false);
  const [profileSheetClosing, setProfileSheetClosing] = useState(false);
  const [parentPortalSheetClosing, setParentPortalSheetClosing] = useState(false);
  const [parentPortalView, setParentPortalView] = useState('menu');
  const [shareContactSearch, setShareContactSearch] = useState('');
  const [shareContactSearchOpen, setShareContactSearchOpen] = useState(false);
  const [newGroupContactSearch, setNewGroupContactSearch] = useState('');
  const [sidebarSearchOpen, setSidebarSearchOpen] = useState(false);
  const [newChatSearchOpen, setNewChatSearchOpen] = useState(false);
  const [newGroupSearchOpen, setNewGroupSearchOpen] = useState(false);
  const [showCallContacts, setShowCallContacts] = useState(false);
  const [callHistoryMenuOpen, setCallHistoryMenuOpen] = useState(false);
  const callHistoryMenuRef = useRef(null);
  const [callHistorySelectionMode, setCallHistorySelectionMode] = useState(false);
  const [selectedCallHistoryIds, setSelectedCallHistoryIds] = useState([]);
  const [callHistoryConfirm, setCallHistoryConfirm] = useState(null);
  const [callHistoryActionPending, setCallHistoryActionPending] = useState(false);
  const [callHistoryActionError, setCallHistoryActionError] = useState('');
  const [requestsTab, setRequestsTab] = useState('ontvangen');
  const [selectedHistoryChildUid, setSelectedHistoryChildUid] = useState('');
  const [selectedPrivacyAccountUid, setSelectedPrivacyAccountUid] = useState('parent');
  const [pendingColor, setPendingColor] = useState(null);
  const [pendingPhoto, setPendingPhoto] = useState(null);
  const [requestsReturnToSettings, setRequestsReturnToSettings] = useState(false);
  const [unblockConfirmContact, setUnblockConfirmContact] = useState(null);
  const [largeTextEnabled, setLargeTextEnabled] = useState(() => localStorage.getItem(`pulse_large_text_${user?.uid || 'guest'}`) === '1');
  const [highContrastEnabled, setHighContrastEnabled] = useState(() => localStorage.getItem(`pulse_high_contrast_${user?.uid || 'guest'}`) === '1');
  const moreActionsMenuRef = useRef(null);
  const profilePanelRef = useRef(null);
  const parentPortalPanelRef = useRef(null);
  const moreActionsCloseTimeoutRef = useRef(null);
  const addContactSheetCloseTimeoutRef = useRef(null);
  const newChatSheetCloseTimeoutRef = useRef(null);
  const newGroupSheetCloseTimeoutRef = useRef(null);
  const requestsSheetCloseTimeoutRef = useRef(null);
  const profileSheetCloseTimeoutRef = useRef(null);
  const parentPortalSheetCloseTimeoutRef = useRef(null);
  const convSheetHistoryPushedRef = useRef(false);
  const moreActionsSheetHistoryPushedRef = useRef(false);
  const contactSheetHistoryPushedRef = useRef(false);
  const parentPortalHistoryPushedRef = useRef(false);
  const normalizedSearch = searchQuery.trim().toLowerCase();

  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle('pulse-large-text', largeTextEnabled);
    localStorage.setItem(`pulse_large_text_${user?.uid || 'guest'}`, largeTextEnabled ? '1' : '0');
  }, [largeTextEnabled, user?.uid]);

  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle('pulse-high-contrast', highContrastEnabled);
    localStorage.setItem(`pulse_high_contrast_${user?.uid || 'guest'}`, highContrastEnabled ? '1' : '0');
  }, [highContrastEnabled, user?.uid]);

  useEffect(() => {
    if (!callHistoryMenuOpen) return undefined;
    const closeWhenClickingOutside = (event) => {
      if (!callHistoryMenuRef.current?.contains(event.target)) {
        setCallHistoryMenuOpen(false);
      }
    };
    document.addEventListener('pointerdown', closeWhenClickingOutside, true);
    return () => document.removeEventListener('pointerdown', closeWhenClickingOutside, true);
  }, [callHistoryMenuOpen]);

  useEffect(() => {
    if (activeTab !== 'calls') {
      setShowCallContacts(false);
      setCallHistoryMenuOpen(false);
      setCallHistorySelectionMode(false);
      setSelectedCallHistoryIds([]);
      setCallHistoryConfirm(null);
    }
  }, [activeTab]);

  const normalizedNewGroupContactSearch = newGroupContactSearch.trim().toLowerCase();
  const filteredNewGroupContacts = contacts.filter((contact) => {
    if (!normalizedNewGroupContactSearch) return true;
    const name = (getContactDisplayName(contact) || contact.displayName || contact.username || '').toLowerCase();
    return name.includes(normalizedNewGroupContactSearch)
      || (contact.email || '').toLowerCase().includes(normalizedNewGroupContactSearch);
  });
  const moreActionsSheetVisible = moreActionsMenuOpen || moreActionsMenuClosing;
  const addContactSheetVisible = showAddContact || addContactSheetClosing;
  const newChatSheetVisible = showNewChat || newChatSheetClosing;
  const shareContactPageVisible = Boolean(sharingContact);
  const closeShareContactPage = useCallback(() => {
    setSharingContact?.(null);
    setShareRecipients?.([]);
    setShareContactSearch('');
    setShareContactSearchOpen(false);
  }, [setShareRecipients, setSharingContact]);
  const newGroupSheetVisible = showNewGroup || newGroupSheetClosing;
  const requestsSheetVisible = showFriendRequestsPanel || requestsSheetClosing;
  const contactSheetVisible = !!contactMenu;
  const conversationSheetVisible = !!convActionsSheet;
  const embeddedSettingsActive = showProfile && (profileTab === 'overview' || profileTab === 'account' || profileTab === 'geschiedenis' || profileTab === 'styling' || profileTab === 'geblokkeerd' || profileTab === 'notifications' || profileTab === 'accessibility');
  const settingsSheetVisible = embeddedSettingsActive || profileSheetClosing;
  const settingsProfilePageVisible = embeddedSettingsActive && profileTab === 'overview';
  const accountProfilePageVisible = embeddedSettingsActive && profileTab === 'account';
  const historyProfilePageVisible = embeddedSettingsActive && profileTab === 'geschiedenis';
  const stylingProfilePageVisible = embeddedSettingsActive && profileTab === 'styling';
  const blockedProfilePageVisible = embeddedSettingsActive && profileTab === 'geblokkeerd';
  const notificationsProfilePageVisible = embeddedSettingsActive && profileTab === 'notifications';
  const accessibilityProfilePageVisible = embeddedSettingsActive && profileTab === 'accessibility';
  const parentPortalPageVisible = showParentDashboard || parentPortalSheetClosing;
  const contactActionsPageVisible = contactSheetVisible;
  const conversationActionsPageVisible = conversationSheetVisible;
  // Every full-page surface below uses the light Pulse page theme. Keep the
  // native Android bars in that same theme too; otherwise the landscape
  // navigation rail falls back to the dark app colour beside a light page.
  const lightNativeChromeActive = embeddedSettingsActive
    || parentPortalPageVisible
    || moreActionsSheetVisible
    || newChatSheetVisible
    || shareContactPageVisible
    || addContactSheetVisible
    || newGroupSheetVisible
    || requestsSheetVisible;
  useEffect(() => {
    if (!lightNativeChromeActive) return undefined;
    // Lichte Pulse-pagina's lopen ook door in Androids status- en
    // navigatierail. Donkere iconen houden tijd, wifi en de systeemknoppen
    // vervolgens leesbaar, zowel staand als in ligstand. Plan dit ná de
    // eventuele onderliggende modals: zo kan een oude modal-cleanup de
    // lichte navigatierail van Instellingen niet opnieuw paars maken.
    const frame = window.requestAnimationFrame(() => {
      setNativeSystemBars({
        statusBarColor: '#fbfaff',
        navigationBarColor: '#fbfaff',
        lightStatusIcons: true,
        lightNavigationIcons: true,
      });
    });
    return () => {
      window.cancelAnimationFrame(frame);
      resetNativeSystemBars();
    };
  }, [lightNativeChromeActive]);
  const footerClusterMode = (settingsProfilePageVisible || accountProfilePageVisible || historyProfilePageVisible || stylingProfilePageVisible || blockedProfilePageVisible || notificationsProfilePageVisible || accessibilityProfilePageVisible || parentPortalPageVisible || contactActionsPageVisible || conversationActionsPageVisible || moreActionsSheetVisible || newChatSheetVisible || shareContactPageVisible || addContactSheetVisible || newGroupSheetVisible || requestsSheetVisible) ? null : (settingsSheetVisible ? 'settings' : (contactSheetVisible ? 'contact' : (conversationSheetVisible ? 'conversation' : null)));
  const profileSections = useMemo(() => ([
    ...(isParent ? [{ id: 'account', icon: <Shield size={18} aria-hidden="true" />, label: 'Account', description: 'Wachtwoord en accountbeheer' }] : []),
    { id: 'styling', icon: <Palette size={18} aria-hidden="true" />, label: 'Vormgeving', description: 'Chatachtergrond en sfeer' },
    { id: 'geblokkeerd', icon: <Block size={18} aria-hidden="true" />, label: 'Geblokkeerd', description: 'Beheer geblokkeerde contacten' },
    { id: 'notifications', icon: <Bell size={18} aria-hidden="true" />, label: 'Meldingen', description: 'Kies welke meldingen je ontvangt' },
    ...(isParent ? [{ id: 'geschiedenis', icon: <Clock size={18} aria-hidden="true" />, label: 'Privacy', description: 'Jij bepaalt' }] : []),
  ]), [isParent]);
  const activeProfileSection = profileSections.find((section) => section.id === profileTab) || null;
  const isChildAccount = !!user?.email?.endsWith('@pulse.internal');
  const primaryHistoryChild = historyChildren.find((child) => child.uid === selectedHistoryChildUid) || historyChildren[0] || null;
  const primaryHistoryRules = normalizeHistoryRules(primaryHistoryChild ? childHistoryRulesByUid?.[primaryHistoryChild.uid] : {});
  const canManagePrimaryHistoryChild = !!primaryHistoryChild?.canManageHistory;
  const selectedPrivacyChild = historyChildren.find((child) => child.uid === selectedPrivacyAccountUid) || null;
  const selectedPrivacyChildRules = normalizeHistoryRules(selectedPrivacyChild ? childHistoryRulesByUid?.[selectedPrivacyChild.uid] : {});
  const canManageSelectedPrivacyChild = !!selectedPrivacyChild?.canManageHistory;
  const historySettingRows = [
    { key: 'chatRetentionDays', label: 'Chats' },
    { key: 'callRetentionDays', label: 'Oproepen' },
  ];
  const settingsDisplayName = user.displayName || user.email?.split('@')[0] || 'Gebruiker';
  const settingsEmail = user.email || '';
  const historySelectStyle = {
    width: '100%',
    minHeight: 48,
    borderRadius: 18,
    border: '1px solid rgba(140, 122, 214, 0.14)',
    background: 'linear-gradient(180deg, rgba(255,255,255,.94) 0%, rgba(244,239,255,.96) 100%)',
    boxShadow: 'none',
    color: '#241741',
    padding: '0 44px 0 14px',
    fontSize: '14px',
    fontWeight: 700,
    outline: 'none',
    appearance: 'none',
    WebkitAppearance: 'none',
    MozAppearance: 'none',
    backgroundImage: `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='14' height='14' viewBox='0 0 24 24' fill='none' stroke='%236f5ef0' stroke-width='2.25' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpolyline points='6 9 12 15 18 9'/%3E%3C/svg%3E")`,
    backgroundRepeat: 'no-repeat',
    backgroundPosition: 'right 14px center',
    backgroundSize: '14px',
    display: 'flex',
    alignItems: 'center',
  };
  const renderSimpleSidebarActionList = (items) => (
    <div className="sidebar-settings-sheet-scroll">
      <div className="pulse-sheet-list pulse-sheet-list--sidebar-actions">
        {items.map((item) => (
          <button
            key={item.key}
            type="button"
            role="menuitem"
            className={`chat-header-menu-item${item.active ? ' active' : ''}${item.danger ? ' danger' : ''}`}
            onClick={item.onClick}
          >
            {item.icon}
            <span>{item.label}</span>
            {item.trailing || null}
          </button>
        ))}
      </div>
    </div>
  );
  const renderSettingsOverviewSheet = () => {
    const stylingSection = profileSections.find((section) => section.id === 'styling');
    const blockedSection = profileSections.find((section) => section.id === 'geblokkeerd');
    const privacySection = profileSections.find((section) => section.id === 'geschiedenis');
    const renderOverviewRow = (section, extraClassName = '') => (
      <button
        key={section.id}
        type="button"
        className={`contact-profile-row-button${extraClassName ? ` ${extraClassName}` : ''}`}
        onClick={() => {
          setProfileTab?.(section.id);
          if (section.id === 'geschiedenis') onProfileHistoryOpen?.();
        }}
      >
        <span className="contact-profile-row-icon" aria-hidden="true">{section.icon}</span>
        <span className="contact-profile-row-copy">
          <span className="contact-profile-row-title">{section.label}</span>
        </span>
        <ArrowRight size={18} aria-hidden="true" className="contact-profile-row-arrow" />
      </button>
    );
    return (
      <ProfilePageShell
        panelRef={profilePanelRef}
        scrollContent
      className="chat-side-panel contact-profile-panel settings-profile-page settings-profile-overview-page"
        titleId="settings-profile-title"
        title="Instellingen"
        description="Bekijk en beheer je instellingen in dezelfde profielopbouw."
        onBack={dismissProfileOverviewSheet}
        backLabel="Instellingen sluiten"
        headerAction={(
          <PulseIconButton
            Icon={Logout}
            className="contact-profile-nav-btn settings-header-logout"
            label="Uitloggen"
            title="Uitloggen"
            onClick={() => onRequestSettingsLogout?.()}
          />
        )}
        hero={(
          <ProfilePageHero
            className="contact-profile-hero contact-profile-hero--main"
            avatar={(
              <div className="profile-photo-wrap profile-photo-wrap--account">
                <button
                  type="button"
                  className="profile-avatar-builder-trigger"
                  aria-label="Avatar maken"
                  title="Avatar maken"
                  onClick={() => setShowAvatarBuilder?.(true)}
                >
                  {photoPreview
                    ? <img src={photoPreview} alt="" className="profile-avatar-big contact-profile-avatar" style={{ objectFit: 'cover' }} loading="lazy" onError={() => { setPhotoPreview?.(null); localStorage.removeItem(`pulse_photo_${user.uid}`); }} />
                    : <span className="profile-avatar-big contact-profile-avatar" aria-hidden="true">{getInitials(settingsDisplayName)}</span>
                  }
                </button>
                <button
                  type="button"
                  className="profile-account-avatar-camera"
                  aria-label="Profielfoto wijzigen"
                  title="Profielfoto wijzigen"
                  onClick={() => photoInputRef?.current?.click()}
                >
                  <Camera size={15} aria-hidden="true" />
                </button>
                <input ref={photoInputRef} type="file" accept="image/*" style={{ display: 'none' }} onChange={handlePhotoChange} />
              </div>
            )}
            name={settingsDisplayName}
            nameEditor={<SettingsProfileName name={settingsDisplayName} editable={isChild} busy={profileLoading} onSave={(name) => saveProfile?.(undefined, { name, includePhoto: false })} />}
            subtitle={settingsEmail ? <span title={settingsEmail} aria-label={`E-mailadres: ${settingsEmail}`}>{settingsEmail}</span> : null}
          />
        )}
      >
        <section className="contact-profile-card contact-profile-card--settings-actions">
          {privacySection ? renderOverviewRow(privacySection) : null}
          {isParent && (
            <button
              type="button"
              className="contact-profile-row-button"
              onClick={() => setProfileTab?.('account')}
            >
              <span className="contact-profile-row-icon" aria-hidden="true"><Shield size={18} /></span>
              <span className="contact-profile-row-copy">
                <span className="contact-profile-row-title">Account</span>
              </span>
              <ArrowRight size={18} aria-hidden="true" className="contact-profile-row-arrow" />
            </button>
          )}
          {stylingSection ? renderOverviewRow(stylingSection) : null}
          <button
            type="button"
            className="contact-profile-row-button"
            onClick={() => setProfileTab?.('accessibility')}
          >
            <span className="contact-profile-row-icon" aria-hidden="true"><Accessibility size={18} /></span>
            <span className="contact-profile-row-copy">
              <span className="contact-profile-row-title">Toegankelijkheid</span>
            </span>
            <ArrowRight size={18} aria-hidden="true" className="contact-profile-row-arrow" />
          </button>
          <button
            type="button"
            className="contact-profile-row-button"
            onClick={() => {
              closeProfileOverviewSheet();
              onShowAllStarred?.({ returnToSettings: true });
            }}
          >
            <span className="contact-profile-row-icon" aria-hidden="true"><StarOutline size={18} /></span>
            <span className="contact-profile-row-copy">
              <span className="contact-profile-row-title">Berichten met ster</span>
            </span>
            <ArrowRight size={18} aria-hidden="true" className="contact-profile-row-arrow" />
          </button>
          <button
            type="button"
            className="contact-profile-row-button"
            onClick={() => {
              setRequestsReturnToSettings(true);
              closeProfileOverviewSheet();
              setProfileTab?.('overview');
              setActiveTab('contacts');
              setShowFriendRequestsPanel?.(true);
            }}
          >
            <span className="contact-profile-row-icon" aria-hidden="true"><Heart size={18} /></span>
            <span className="contact-profile-row-copy">
              <span className="contact-profile-row-title">Vriendschapsverzoeken</span>
            </span>
            <ArrowRight size={18} aria-hidden="true" className="contact-profile-row-arrow" />
          </button>
          {blockedSection ? renderOverviewRow(blockedSection) : null}
          <button
            type="button"
            className="contact-profile-row-button"
            onClick={() => setProfileTab?.('notifications')}
          >
            <span className="contact-profile-row-icon" aria-hidden="true">
              {dnd ? <Bell size={18} /> : <BellOff size={18} />}
            </span>
            <span className="contact-profile-row-copy">
              <span className="contact-profile-row-title">Meldingen {dnd ? 'aan' : 'uit'}</span>
            </span>
            <ArrowRight size={18} aria-hidden="true" className="contact-profile-row-arrow" />
          </button>
          {isPulseAdmin && <button type="button" className="contact-profile-row-button contact-profile-row-button--pulse-admin" onClick={() => { closeProfileOverviewSheet(); onOpenPulseAdmin?.(); }}>
            <span className="contact-profile-row-icon" aria-hidden="true">✦</span>
            <span className="contact-profile-row-copy"><span className="contact-profile-row-title">Pulse Beheer</span></span>
            <ArrowRight size={18} aria-hidden="true" className="contact-profile-row-arrow" />
          </button>}
        </section>

      </ProfilePageShell>
    );
  };

  function openNewCallFromMore() {
    closeProfileOverviewSheet();
    closeAddContactSheet();
    closeNewChatSheet();
    closeNewGroupSheet();
    closeMoreActionsSheet();
    setSearchQuery('');
    setSidebarSearchOpen(false);
    setActiveTab('calls');
    setShowCallContacts(true);
  }

  const renderMoreActionsPage = () => {
    const rowActions = [
      {
        id: 'new-chat',
        icon: <ChatDots size={18} aria-hidden="true" />,
        label: 'Nieuwe chat',
        description: 'Start een nieuw gesprek.',
        onClick: () => {
          closeProfileOverviewSheet();
          closeAddContactSheet();
          closeNewGroupSheet();
          closeMoreActionsSheet();
          setShowNewChat?.(true);
        },
      },
      {
        id: 'new-call',
        icon: <Phone size={18} aria-hidden="true" />,
        label: 'Nieuwe oproep',
        description: 'Kies een contact om te bellen.',
        onClick: openNewCallFromMore,
      },
      {
        id: 'new-contact',
        icon: <Plus size={18} aria-hidden="true" />,
        label: 'Nieuw contact',
        description: 'Voeg familie en vrienden toe.',
        onClick: () => {
          closeProfileOverviewSheet();
          closeNewChatSheet();
          closeNewGroupSheet();
          closeMoreActionsSheet();
          setActiveTab('contacts');
          setShowAddContact?.(true);
        },
      },
      {
        id: 'new-group',
        icon: <Users size={18} aria-hidden="true" />,
        label: 'Nieuwe groep',
        description: 'Start een groepsgesprek.',
        onClick: () => {
          closeProfileOverviewSheet();
          closeAddContactSheet();
          closeNewChatSheet();
          closeMoreActionsSheet();
          setShowNewGroup?.(true);
        },
      },
      {
        id: 'requests',
        icon: <Heart size={18} aria-hidden="true" />,
        label: 'Verzoeken',
        description: 'Beheer vriendschapsverzoeken.',
        // Keep the overview in sync with the Requests page: both received and
        // sent pending requests are actionable from this entry point.
        badge: (friendRequests.length + sentFriendRequests.length) || null,
        onClick: () => {
          closeProfileOverviewSheet();
          closeAddContactSheet();
          closeNewChatSheet();
          closeNewGroupSheet();
          closeMoreActionsSheet();
          setActiveTab('contacts');
          setShowFriendRequestsPanel?.(true);
        },
      },
      ...(!selectionMode ? [{
        id: 'selection',
        icon: <Checklist size={18} aria-hidden="true" />,
        label: 'Chats selecteren',
        description: 'Selecteer meerdere gesprekken tegelijk.',
        onClick: () => {
          closeMoreActionsSheet();
          setActiveTab('chats');
          onEnterConversationSelection?.();
        },
      }] : []),
    ];

    return (
      <ProfilePageShell
        panelRef={profilePanelRef}
        scrollContent
        className="chat-side-panel contact-profile-panel more-actions-page"
        titleId="more-actions-title"
        title="Meer opties"
        description="Open extra acties vanuit dezelfde profielopbouw als instellingen."
        onBack={dismissMoreActionsSheet}
        backLabel="Meer opties sluiten"
        headerAction={(
          <button
            type="button"
            className="contact-profile-edit-btn contact-profile-close-btn"
            aria-label="Meer opties sluiten"
            title="Sluiten"
            onClick={dismissMoreActionsSheet}
          >
            <PulseCloseIcon size={22} aria-hidden="true" />
          </button>
        )}
      >
        <section className="contact-profile-card contact-profile-card--more-actions">
          {rowActions.map((action) => (
            <button
              key={action.id}
              type="button"
              className={`contact-profile-row-button${action.danger ? ' danger' : ''}`}
              onClick={action.onClick}
            >
              <span className="contact-profile-row-icon" aria-hidden="true">{action.icon}</span>
              <span className="contact-profile-row-copy">
                <span className="contact-profile-row-title">{action.label}</span>
              </span>
              {action.badge && <span className="unread-badge" aria-label={`${action.badge} openstaand${action.badge === 1 ? ' verzoek' : 'e verzoeken'}`}>{action.badge > 99 ? '99+' : action.badge}</span>}
              <ArrowRight size={18} aria-hidden="true" className="contact-profile-row-arrow" />
            </button>
          ))}
        </section>
      </ProfilePageShell>
    );
  };

  const renderNewChatPage = () => (
    <ProfilePageShell
      panelRef={profilePanelRef}
      className="chat-side-panel contact-profile-panel new-chat-page-panel"
      titleId="new-chat-title"
      title="Nieuwe chat"
      description="Zoek een contact of start een gesprek vanuit dezelfde profielopbouw."
      onBack={() => navigateBackToMoreActions(closeNewChatSheet)}
      backLabel="Terug naar meer opties"
      headerAction={(
        <>
          <button
            type="button"
            className="contact-profile-edit-btn contact-profile-close-btn new-chat-header-search-trigger"
            aria-label="Contacten zoeken"
            aria-expanded={newChatSearchOpen}
            title="Zoeken"
            onClick={() => setNewChatSearchOpen(true)}
          >
            <Search size={22} aria-hidden="true" />
          </button>
          {newChatSearchOpen && (
            <div className="new-chat-header-search" role="search">
              <Search size={19} aria-hidden="true" />
              <input
                autoFocus
                aria-label="Naam of e-mailadres zoeken"
                placeholder="Zoeken"
                value={searchEmail}
                onChange={(event) => setSearchEmail?.(event.target.value)}
                onKeyDown={(event) => event.key === 'Enter' && searchUser?.()}
              />
              <button
                type="button"
                className="new-chat-header-search-close"
                aria-label="Zoeken sluiten"
                title="Zoeken sluiten"
                onClick={() => {
                  setSearchEmail?.('');
                  setNewChatSearchOpen(false);
                }}
              >
                <XIcon size={20} aria-hidden="true" />
              </button>
            </div>
          )}
        </>
      )}
    >
      {searchErr && (
        <div className="new-chat-search-error" role="alert">⚠️ {searchErr}</div>
      )}

      {(searchResult || contacts.length > 0) && (
        <section className="calls-dashboard-section calls-dashboard-section--contacts new-chat-page-directory">
          <div className="conv-list contacts-conv-list new-chat-contact-list new-chat-page-contact-list">
            {searchResult && (
              <div
                className="sidebar-contact-card new-chat-sheet-result new-chat-sheet-result--lookup"
                role="button"
                tabIndex={0}
                onClick={() => startConversationWith?.(searchResult)}
                onKeyDown={(event) => {
                  if (event.key !== 'Enter' && event.key !== ' ') return;
                  event.preventDefault();
                  startConversationWith?.(searchResult);
                }}
              >
                <div className="sidebar-contact-row sidebar-contact-row--openable">
                  <div className="avatar-wrap" aria-hidden="true">
                    <UserAvatar photoURL={searchResult.photoURL} displayName={searchResult.displayName} decorative />
                  </div>
                  <div className="conv-info" aria-hidden="true">
                    <div className="conv-name">{searchResult.displayName}</div>
                    <div className="conv-preview">{searchResult.email}</div>
                  </div>
                </div>
              </div>
            )}
            {filteredNewChatContacts.map((contact) => (
              <div
                key={contact.uid}
                className="sidebar-contact-card new-chat-sheet-result"
                role="button"
                tabIndex={0}
                onClick={() => startConversationWith?.(contact)}
                onKeyDown={(event) => {
                  if (event.key !== 'Enter' && event.key !== ' ') return;
                  event.preventDefault();
                  startConversationWith?.(contact);
                }}
              >
                <div className="sidebar-contact-row sidebar-contact-row--openable">
                  <div className="avatar-wrap" aria-hidden="true">
                    <UserAvatar photoURL={contact.photoURL} displayName={contact.displayName} decorative />
                    {onlineUsers.has(contact.uid) && <span className={`online-dot${inactiveUsers.has(contact.uid) ? ' inactive' : ''}`} aria-hidden="true" />}
                  </div>
                  <div className="conv-info" aria-hidden="true">
                    <div className="conv-name">{getContactDisplayName(contact)}</div>
                    <div className="conv-preview">{contact.email}</div>
                  </div>
                </div>
              </div>
            ))}
            {!searchResult && filteredNewChatContacts.length === 0 && (
              <div className="new-chat-sheet-empty">
                Geen contacten die overeenkomen met je zoekopdracht.
              </div>
            )}
          </div>
        </section>
      )}
    </ProfilePageShell>
  );

  const renderShareContactPage = () => {
    const sendSharedContact = () => {
      if (!sharingContact || shareRecipients.length === 0) return;
      shareRecipients.forEach((uid) => {
        const recipient = contacts.find((contact) => contact.uid === uid);
        if (recipient) onShareContact?.(recipient, sharingContact);
      });
      closeShareContactPage();
    };
    return (
      <ProfilePageShell
        className="chat-side-panel contact-profile-panel new-group-page-panel share-contact-page-panel"
        panelRef={profilePanelRef}
        hideTitle
        titleId="share-contact-page-title"
        title="Contact delen"
        description="Kies contacten waarmee je deze contactpersoon wilt delen."
        onBack={closeShareContactPage}
        backLabel="Contact delen sluiten"
        headerAction={(
          <div className="new-group-header-actions">
            <button
              type="button"
              className="contact-profile-edit-btn new-group-create-header-btn share-contact-page-submit"
              aria-label="Contact delen"
              title="Contact delen"
              disabled={shareRecipients.length === 0}
              onClick={sendSharedContact}
            >
              Contact delen{shareRecipients.length > 1 ? ` (${shareRecipients.length})` : ''}
            </button>
            <button
              type="button"
              className="contact-profile-edit-btn contact-profile-close-btn new-group-header-search-trigger"
              aria-label="Contacten zoeken"
              aria-expanded={shareContactSearchOpen}
              title="Zoeken"
              onClick={() => setShareContactSearchOpen(true)}
            >
              <Search size={22} aria-hidden="true" />
            </button>
            {shareContactSearchOpen && (
              <div className="new-group-header-search" role="search">
                <Search size={19} aria-hidden="true" />
                <input
                  autoFocus
                  type="search"
                  value={shareContactSearch}
                  onChange={(event) => setShareContactSearch(event.target.value)}
                  placeholder="Zoeken"
                  aria-label="Zoek contacten"
                />
                <button
                  type="button"
                  className="new-group-header-search-close"
                  aria-label="Zoeken sluiten"
                  title="Zoeken sluiten"
                  onClick={() => {
                    setShareContactSearch('');
                    setShareContactSearchOpen(false);
                  }}
                >
                  <XIcon size={20} aria-hidden="true" />
                </button>
              </div>
            )}
          </div>
        )}
      >
        <section className="contact-profile-card new-group-page-section new-group-page-section--members share-contact-page-directory">
          <div className="share-contact-page-list-heading">
            <div className="contact-profile-field-label">Selecteer contacten</div>
            {shareRecipients.length > 0 && (
              <span aria-live="polite">
                {`${shareRecipients.length} ${shareRecipients.length === 1 ? 'contact geselecteerd' : 'contacten geselecteerd'}`}
              </span>
            )}
          </div>
          <div className="new-group-page-list-scroll share-contact-page-list-scroll">
            <div className="pulse-sheet-list pulse-sheet-list--new-chat new-group-contact-list share-contact-page-list">
              {filteredShareRecipients.map((contact) => {
                const selected = shareRecipients.includes(contact.uid);
                return (
                  <button
                    key={contact.uid}
                    type="button"
                    className={`search-result new-chat-sheet-result new-group-sheet-result share-contact-page-row${selected ? ' selected' : ''}`}
                    aria-pressed={selected}
                    onClick={() => setShareRecipients?.((current) => current.includes(contact.uid) ? current.filter((uid) => uid !== contact.uid) : [...current, contact.uid])}
                  >
                    <UserAvatar photoURL={contact.photoURL} displayName={contact.displayName} className="sm" decorative />
                    <div className="new-group-sheet-result-copy">
                      <div className="conv-name">{getContactDisplayName(contact)}</div>
                      <div className="conv-preview">{contact.email}</div>
                    </div>
                    {selected
                      ? <span className="new-group-sheet-check new-group-sheet-check--selected" aria-hidden="true"><Check size={14} color="#fff" /></span>
                      : <span className="new-group-sheet-check" aria-hidden="true" />
                    }
                  </button>
                );
              })}
              {filteredShareRecipients.length === 0 && (
                <div className="new-chat-sheet-empty">Geen contacten die overeenkomen met je zoekopdracht.</div>
              )}
            </div>
          </div>
        </section>

      </ProfilePageShell>
    );
  };

  const renderAddContactPage = () => (
    <ProfilePageShell
      panelRef={profilePanelRef}
      scrollContent
      className="chat-side-panel contact-profile-panel add-contact-page-panel"
      titleId="add-contact-title"
      title="Nieuw contact"
      description="Voeg familie en vrienden toe vanuit dezelfde profielopbouw."
      onBack={() => navigateBackToMoreActions(closeAddContactSheet)}
      backLabel="Terug naar meer opties"
      headerAction={(
        <button
          type="button"
          className="contact-profile-edit-btn new-group-create-header-btn add-contact-page-submit"
          aria-label="Verzoek sturen"
          title="Verzoek sturen"
          onClick={() => addContact?.()}
          disabled={contactLoading}
        >
          {contactLoading ? 'Verzenden…' : 'Verzoek sturen'}
        </button>
      )}
    >
      <section className="add-contact-sheet-body add-contact-page-section">
        <div className="contact-profile-field">
          <p id="add-contact-description" className="new-chat-sheet-sub">
            Voeg familie en vrienden toe via e-mailadres of kind<code>@pulse.internal</code>.
          </p>
        </div>
        <div className="contact-profile-field">
          <div className="contact-profile-field-label">E-mailadres of kind@pulse.internal</div>
          <div className="sheet-input-wrap new-group-page-name-field">
            <input
              className="form-input sheet-form-input"
              placeholder="naam@voorbeeld.nl of kind@pulse.internal"
              value={contactEmail}
              onChange={(e) => {
                setContactEmail?.(e.target.value);
                clearPendingFriendRequestState?.();
              }}
              onKeyDown={(e) => e.key === 'Enter' && addContact?.()}
            />
          </div>
        </div>
        <div className="contact-profile-field">
          <div className="contact-profile-field-label">Relatie</div>
          <div className="label-chip-row">
            {['familie', 'vrienden'].map((label) => (
              <button
                key={label}
                type="button"
                onClick={() => setContactRelation?.(contactRelation === label ? null : label)}
                className={`label-chip${contactRelation === label ? ' active' : ''}`}
              >
                {label === 'familie' ? <><Heart size={15} /> Familie</> : <><Users size={15} /> Vrienden</>}
              </button>
            ))}
          </div>
        </div>
        {contactErr && (
          <div className="contact-profile-field">
            <div className="auth-error">⚠️ {contactErr}</div>
          </div>
        )}
      </section>
    </ProfilePageShell>
  );

  const renderNewGroupPage = () => (
    <ProfilePageShell
      panelRef={profilePanelRef}
      className="chat-side-panel contact-profile-panel new-group-page-panel"
      titleId="new-group-title"
      title="Nieuwe groep"
      hideTitle
      description="Start een groepsgesprek vanuit dezelfde profielopbouw."
      onBack={() => navigateBackToMoreActions(closeNewGroupSheet)}
      backLabel="Terug naar meer opties"
      headerAction={(
        <div className="new-group-header-actions">
          <button
            type="button"
            className="contact-profile-edit-btn new-group-create-header-btn"
            aria-label="Groep aanmaken"
            title="Groep aanmaken"
            disabled={!groupName.trim() || groupMembers.length === 0}
            onClick={() => createGroup?.()}
          >
            Groep aanmaken{groupMembers.length > 0 ? ` (${groupMembers.length})` : ''}
          </button>
          <button
            type="button"
            className="contact-profile-edit-btn contact-profile-close-btn new-group-header-search-trigger"
            aria-label="Deelnemers zoeken"
            aria-expanded={newGroupSearchOpen}
            title="Zoeken"
            onClick={() => setNewGroupSearchOpen(true)}
          >
            <Search size={22} aria-hidden="true" />
          </button>
          {newGroupSearchOpen && (
            <div className="new-group-header-search" role="search">
              <Search size={19} aria-hidden="true" />
              <input
                autoFocus
                type="search"
                value={newGroupContactSearch}
                onChange={(event) => setNewGroupContactSearch(event.target.value)}
                placeholder="Zoeken"
                aria-label="Zoek deelnemers"
              />
              <button
                type="button"
                className="new-group-header-search-close"
                aria-label="Zoeken sluiten"
                title="Zoeken sluiten"
                onClick={() => {
                  setNewGroupContactSearch('');
                  setNewGroupSearchOpen(false);
                }}
              >
                <XIcon size={20} aria-hidden="true" />
              </button>
            </div>
          )}
        </div>
      )}
    >
      <section className="contact-profile-card new-group-page-section">
        <div className="contact-profile-field">
          <div className="contact-profile-field-label">Groepsnaam</div>
          <div className="sheet-input-wrap">
            <input
              className="form-input sheet-form-input"
              placeholder="Bijv. Familie, Werk…"
              value={groupName}
              onChange={(e) => setGroupName?.(e.target.value)}
              maxLength={50}
            />
          </div>
        </div>
      </section>

      <section className="contact-profile-card new-group-page-section new-group-page-section--members">
        <div className="contact-profile-field-label">Kies deelnemers</div>
        {contacts.length === 0 && (
          <div className="contact-profile-field">
            <div className="auth-error">⚠️ Voeg eerst contacten toe.</div>
          </div>
        )}
        <div className="new-group-page-list-scroll">
          <div className="pulse-sheet-list pulse-sheet-list--new-chat new-group-contact-list">
            {filteredNewGroupContacts.map((contact) => {
            const selected = groupMembers.find((member) => member.uid === contact.uid);
            const contactTitle = getContactDisplayName(contact)
              || contact.displayName
              || contact.username
              || (contact.email ? contact.email.split('@')[0] : '')
              || 'Contactpersoon';
            return (
              <button
                key={contact.uid}
                type="button"
                className={`search-result new-chat-sheet-result new-group-sheet-result${selected ? ' selected' : ''}`}
                onClick={() => toggleGroupMember?.(contact)}
              >
                <UserAvatar photoURL={contact.photoURL} displayName={contactTitle} className="sm" decorative />
                <div className="new-group-sheet-result-copy">
                  <div className="conv-name">{contactTitle}</div>
                  <div className="conv-preview">{contact.email}</div>
                </div>
                {selected
                  ? <span className="new-group-sheet-check new-group-sheet-check--selected"><Check size={14} color="#fff" /></span>
                  : <span className="new-group-sheet-check" />
                }
              </button>
            );
            })}
            {contacts.length > 0 && filteredNewGroupContacts.length === 0 && (
              <p className="new-group-page-search-empty">Geen contacten gevonden.</p>
            )}
          </div>
        </div>
      </section>
    </ProfilePageShell>
  );

  const renderRequestsPage = () => (
    <ProfilePageShell
      className="chat-side-panel contact-profile-panel friend-requests-page-panel"
      panelRef={profilePanelRef}
      titleId="requests-title"
      title="Verzoeken"
      description="Beheer binnenkomende en verstuurde vriendschapsverzoeken."
      onBack={returnFromRequests}
      backLabel={requestsReturnToSettings ? 'Terug naar instellingen' : 'Terug naar meer opties'}
      headerAction={(
        <button
          type="button"
          className="contact-profile-edit-btn contact-profile-close-btn"
          aria-label="Verzoeken sluiten"
          title="Sluiten"
          onClick={returnFromRequests}
        >
          <PulseCloseIcon size={22} aria-hidden="true" />
        </button>
      )}
    >
      <div className="friend-requests-tabs">
        <button
          type="button"
          onClick={() => setRequestsTab('ontvangen')}
          className={`friend-requests-tab${requestsTab === 'ontvangen' ? ' active' : ''}`}
        >
          Ontvangen
          {friendRequests.length > 0 && <span style={{ marginLeft: 6, fontSize: 10, fontWeight: 800 }}>{friendRequests.length}</span>}
        </button>
        <button
          type="button"
          onClick={() => setRequestsTab('verstuurd')}
          className={`friend-requests-tab${requestsTab === 'verstuurd' ? ' active' : ''}`}
        >
          Verstuurd
          {sentFriendRequests.length > 0 && <span style={{ marginLeft: 6, fontSize: 10, fontWeight: 800 }}>{sentFriendRequests.length}</span>}
        </button>
      </div>

      <section className={`contact-profile-card contact-profile-card--requests-list${(requestsTab === 'ontvangen' ? friendRequests.length === 0 : sentFriendRequests.length === 0) ? ' is-empty' : ''}`}>
        <div className="pulse-sheet-list pulse-sheet-list--new-chat friend-requests-list">
          {requestsTab === 'ontvangen' && (
            <>
              {friendRequests.map((req) => (
                <div key={req.id} className="friend-request-row">
                  <div className="avatar-circle sm" aria-hidden="true">{req.fromName?.slice?.(0, 2)?.toUpperCase?.() || 'VR'}</div>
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
                <div className="empty-convs friend-requests-empty">
                  <p>Geen ontvangen vriendschapsverzoeken.</p>
                </div>
              )}
            </>
          )}

          {requestsTab === 'verstuurd' && (
            <>
              {sentFriendRequests.map((req) => {
                const requestId = req?.id || req?.requestId || null;
                const reminderCount = Number(req.reminderCount || 0);
                const remindersRemaining = Math.max(0, 3 - reminderCount);
                return (
                  <div key={requestId || req.toUid || req.toEmail} className="friend-request-row friend-request-row--stacked">
                    <div className="friend-request-row-top">
                      <div className="avatar-circle sm" aria-hidden="true">{(req.toEmail || req.toUid || 'VR').slice(0, 2).toUpperCase()}</div>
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
                <div className="empty-convs friend-requests-empty">
                  <p>Geen verstuurde vriendschapsverzoeken.</p>
                </div>
              )}
            </>
          )}
        </div>
      </section>
    </ProfilePageShell>
  );

  const renderContactActionsPage = () => {
    const contact = contacts.find((c) => c.uid === contactMenu?.uid) || contactMenu?.contact;
    if (!contact) return null;
    const isParentBlocked = parentBlockedUids?.includes(contact.uid);
    const isBlocked = (blockedContacts || []).some((blockedContact) => blockedContact.uid === contact.uid);
    const isProtectedParentContact = !isParent && contact?.role === 'parent';
    const isPinned = pinnedContacts.includes(contact.uid);
    const title = getContactDisplayName(contact) || contact.displayName || contact.username || 'Contact';
    const handleViewContactFromActions = () => {
      onViewContact(contact, { preserveActiveConversation: true });
    };
    const handleStartChatFromActions = () => {
      onStartChat(contact);
      completeContactActionsSheet();
    };
    const handleTogglePinFromActions = () => {
      onTogglePin(contact.uid);
    };
    const handleBlockContactFromActions = () => {
      if (isBlocked) {
        onUnblockContact?.(contact.uid);
        return;
      }
      onBlockContact(contact);
    };
    const handleRemoveContactFromActions = () => {
      onRemoveContact(contact.uid);
    };

    return (
      <ProfilePageShell
        panelRef={profilePanelRef}
        scrollContent
        titleId="contact-actions-title"
        title={title}
        description={`Beheer acties voor ${title}.`}
        onBack={closeContactActionsSheet}
        backLabel={`${title} sluiten`}
        panelProps={{
          'data-sidebar-actions-menu': 'true',
          onClick: (event) => event.stopPropagation(),
        }}
        headerAction={(
          <button
            type="button"
            className="contact-profile-edit-btn contact-profile-close-btn"
            aria-label={`${title} sluiten`}
            title="Sluiten"
            onClick={closeContactActionsSheet}
          >
            <PulseCloseIcon size={22} aria-hidden="true" />
          </button>
        )}
      >
        <section className="contact-profile-card contact-profile-card--action-list">
          <button type="button" role="menuitem" className="chat-header-menu-item" onClick={handleViewContactFromActions} title="Profiel">
            <User size={14} aria-hidden="true" />
            <span>Profiel</span>
          </button>
          {!isParentBlocked && (
            <>
              <button type="button" role="menuitem" className="chat-header-menu-item" onClick={handleStartChatFromActions} title="Bericht sturen">
                <Message size={14} aria-hidden="true" />
                <span>Bericht sturen</span>
              </button>
              <button type="button" role="menuitem" className={`chat-header-menu-item${isPinned ? ' danger' : ''}`} onClick={handleTogglePinFromActions} title={isPinned ? 'Losmaken' : 'Vastzetten'}>
                <Pin size={14} aria-hidden="true" />
                <span>{isPinned ? 'Losmaken' : 'Vastzetten'}</span>
              </button>
            </>
          )}
          {!isProtectedParentContact && <div className="chat-header-menu-divider" />}
          {!isProtectedParentContact && (
            <button type="button" role="menuitem" className={`chat-header-menu-item${isBlocked ? '' : ' danger'}`} onClick={handleBlockContactFromActions} title={isBlocked ? 'Deblokkeren' : 'Blokkeren'}>
              <Block size={14} aria-hidden="true" />
              <span>{isBlocked ? 'Deblokkeren' : 'Blokkeren'}</span>
            </button>
          )}
          {!isProtectedParentContact && (
            <button type="button" role="menuitem" className="chat-header-menu-item danger" onClick={handleRemoveContactFromActions} title="Verwijderen">
              <Trash2 size={14} aria-hidden="true" />
              <span>Verwijderen</span>
            </button>
          )}
        </section>
      </ProfilePageShell>
    );
  };

  const renderConversationActionsPage = () => {
    if (!convActionsSheet) return null;
    const title = getConvName?.(convActionsSheet.conv) || 'Gesprek';

    return (
      <ProfilePageShell
        panelRef={profilePanelRef}
        scrollContent
        titleId="conversation-actions-title"
        title={title}
        description={`Beheer acties voor ${title}.`}
        onBack={closeConvActionsSheet}
        backLabel={`${title} sluiten`}
        panelProps={{ 'data-sidebar-actions-menu': 'true' }}
        headerAction={(
          <button
            type="button"
            className="contact-profile-edit-btn contact-profile-close-btn"
            aria-label={`${title} sluiten`}
            title="Sluiten"
            onClick={closeConvActionsSheet}
          >
            <PulseCloseIcon size={22} aria-hidden="true" />
          </button>
        )}
      >
        <section className="contact-profile-card contact-profile-card--action-list">
          {renderConvActions(convActionsSheet.conv, convActionsSheet.otherUid, completeConvActionsSheet)}
        </section>
      </ProfilePageShell>
    );
  };

  const renderSettingsAccountSheet = () => (
    <ProfilePageShell
      panelRef={profilePanelRef}
      scrollContent
      className="chat-side-panel contact-profile-panel settings-profile-page"
      titleId="settings-account-title"
      title="Account"
      description="Beheer je weergavenaam, wachtwoord en Pulse-account."
      onBack={() => setProfileTab?.('overview')}
      backLabel="Terug naar instellingen"
      headerAction={isParent ? (
        <PulseIconButton
          Icon={Trash2}
          className="contact-profile-nav-btn account-header-delete"
          label="Account verwijderen"
          title="Account verwijderen"
          onClick={() => handleDeleteAccount?.()}
        />
      ) : null}
    >
      <AccountDisplayNameEditor
        currentName={settingsDisplayName}
        busy={profileLoading}
        onSave={(name) => saveProfile?.(undefined, { name, includePhoto: false })}
      />
      {!user.email?.endsWith('@pulse.internal') && (
        <section className="account-page-section">
          <div className="profile-settings-field-label">Wachtwoord wijzigen</div>
          <div className="contact-profile-field">
            <div style={{ position: 'relative' }}>
              <input
                className="form-input"
                type={showNewPassword ? 'text' : 'password'}
                placeholder="Nieuw wachtwoord"
                aria-label="Nieuw wachtwoord"
                value={newPassword}
                onChange={(e) => setNewPassword?.(e.target.value)}
                style={{ paddingRight: '42px' }}
              />
              <button
                type="button"
                aria-label={showNewPassword ? 'Wachtwoord verbergen' : 'Wachtwoord tonen'}
                onClick={() => setShowNewPassword?.((prev) => !prev)}
                className="profile-account-password-toggle"
              >
                {showNewPassword ? <EyeOff size={18} /> : <EyeOn size={18} />}
              </button>
            </div>
          </div>
          <div className="contact-profile-field">
            <input
              className="form-input"
              type={showNewPassword ? 'text' : 'password'}
              placeholder="Bevestig wachtwoord"
              aria-label="Bevestig wachtwoord"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword?.(e.target.value)}
            />
          </div>
          <div className="contact-profile-field">
            <button type="button" className="btn-secondary" style={{ width: '100%', marginTop: 0 }} disabled={passwordLoading || !newPassword} onClick={() => changePassword?.()}>
              {passwordLoading ? 'Bezig…' : 'Wachtwoord wijzigen'}
            </button>
            {passwordMsg && <div className={`profile-settings-inline-message profile-settings-inline-message--stacked ${passwordMsg.startsWith('Fout') ? 'is-error' : 'is-success'}`}>{passwordMsg}</div>}
          </div>
        </section>
      )}
    </ProfilePageShell>
  );
  const renderSettingsSubpageShell = (title, description, children, pageClassName = '', headerAction = null, hideTitle = false) => (
    <ProfilePageShell
      panelRef={profilePanelRef}
      scrollContent
      className={`chat-side-panel contact-profile-panel settings-profile-page ${pageClassName}`.trim()}
      titleId={`settings-${title.toLowerCase()}-title`}
      title={title}
      description={description}
      hideTitle={hideTitle}
      onBack={() => setProfileTab?.('overview')}
      backLabel="Terug naar instellingen"
      headerAction={headerAction || (
        <button
          type="button"
          className="contact-profile-edit-btn contact-profile-close-btn"
          aria-label={`${title} sluiten`}
          title="Sluiten"
          onClick={() => setProfileTab?.('overview')}
        >
          <PulseCloseIcon size={22} aria-hidden="true" />
        </button>
      )}
    >
      {children}
    </ProfilePageShell>
  );
  const renderSettingsNotificationsSheet = () => renderSettingsSubpageShell(
    'Meldingen',
    'Kies welke meldingen Pulse voor je mag tonen.',
    <section className="contact-profile-card settings-notifications-card">
      <button type="button" className="settings-notification-choice" onClick={() => onToggleDnd?.()}>
        <span className="contact-profile-row-icon" aria-hidden="true">{dnd ? <Bell size={18} /> : <BellOff size={18} />}</span>
        <span className="contact-profile-row-copy"><span className="contact-profile-row-title">Alle meldingen</span><span className="settings-notification-choice-description">{dnd ? 'Aan — berichten en oproepen mogen meldingen tonen.' : 'Uit — Pulse toont tijdelijk geen meldingen.'}</span></span>
        <span className={`settings-notification-choice-state${dnd ? ' is-on' : ''}`}>{dnd ? 'Aan' : 'Uit'}</span>
      </button>
      <button type="button" className="settings-notification-choice" onClick={() => onToggleAnnouncementNotifications?.()}>
        <span className="contact-profile-row-icon" aria-hidden="true">{announcementNotifications ? <Bell size={18} /> : <BellOff size={18} />}</span>
        <span className="contact-profile-row-copy"><span className="contact-profile-row-title">Pulse-aankondigingen</span><span className="settings-notification-choice-description">{announcementNotifications ? 'Aan — tips, updates, storingen en veiligheidsberichten.' : 'Uit — de officiële Pulse-chat blijft wel beschikbaar.'}</span></span>
        <span className={`settings-notification-choice-state${announcementNotifications ? ' is-on' : ''}`}>{announcementNotifications ? 'Aan' : 'Uit'}</span>
      </button>
    </section>,
    'settings-notifications-page',
  );
  const renderSettingsAccessibilitySheet = () => renderSettingsSubpageShell(
    'Toegankelijkheid',
    'Pas Pulse aan voor beter leesbare en duidelijkere bediening.',
    <>
      <section className="accessibility-page-section">
        <div className="accessibility-settings-card">
          <div className="accessibility-settings-copy">
            <div className="accessibility-settings-title">Grotere tekst</div>
            <p>Vergroot namen, berichten, menu’s en belangrijke knoppen in Pulse.</p>
          </div>
          <button
            type="button"
            className={`accessibility-switch${largeTextEnabled ? ' is-on' : ''}`}
            role="switch"
            aria-checked={largeTextEnabled}
            aria-label="Grotere tekst"
            onClick={() => setLargeTextEnabled((current) => !current)}
          >
            <span aria-hidden="true" />
          </button>
        </div>
      </section>
      <section className="accessibility-page-section">
        <div className="accessibility-settings-card">
          <div className="accessibility-settings-copy">
            <div className="accessibility-settings-title">Hoger contrast</div>
            <p>Maak tekst, randen en belangrijke acties duidelijker zichtbaar in lichte en donkere modus.</p>
          </div>
          <button
            type="button"
            className={`accessibility-switch${highContrastEnabled ? ' is-on' : ''}`}
            role="switch"
            aria-checked={highContrastEnabled}
            aria-label="Hoger contrast"
            onClick={() => setHighContrastEnabled((current) => !current)}
          >
            <span aria-hidden="true" />
          </button>
        </div>
      </section>
      <section className="accessibility-page-section">
        <div className="accessibility-note-card">
          <Accessibility size={19} aria-hidden="true" />
          <p>Pulse gebruikt duidelijke knoplabels en beschrijvingen voor schermlezers. De instellingen worden alleen op dit apparaat bewaard.</p>
        </div>
      </section>
    </>,
    'settings-accessibility-page',
  );
  const renderSettingsHistorySheet = () => {
    const isParentAccount = selectedPrivacyAccountUid === 'parent';
    const selectedAccount = isParentAccount ? null : selectedPrivacyChild;
    const selectedRules = isParentAccount ? normalizeHistoryRules(historyRules) : selectedPrivacyChildRules;
    const savingTarget = isParentAccount ? 'parent' : selectedAccount?.uid;
    const canManageSelectedAccount = isParentAccount || canManageSelectedPrivacyChild;
    const selectedAccountUnavailable = !isParentAccount && !selectedAccount;
    const privacySettingsDisabled = selectedAccountUnavailable
      || !canManageSelectedAccount
      || historySettingsLoading
      || historySettingsSavingTarget === savingTarget;
    const accountOptions = [
      { value: 'parent', label: 'Ouderaccount', description: settingsDisplayName },
      ...historyChildren.map((child) => ({ value: child.uid, label: child.displayName || 'Kindaccount', description: 'Kindaccount' })),
    ];

    return renderSettingsSubpageShell(
      'Privacy',
      'Bepaal per account hoe lang gegevens bewaard blijven.',
      <>
        <section className="privacy-page-section">
          <div className="contact-profile-field">
            <div className="parent-dashboard-meta-block">
              <div className="parent-dashboard-meta-title">{isParentAccount ? 'Privacy' : `Privacy van ${selectedAccount?.displayName || 'kindaccount'}`}</div>
              <div className="parent-dashboard-meta-subtitle">Stel in hoe lang chat-, bel- en videogeschiedenis bewaard blijven.</div>
            </div>
          </div>
        </section>
        <section className="privacy-page-section">
          <div className="contact-profile-field">
            {historySettingRows.map((row) => (
              <div key={row.key} className="profile-settings-field-stack profile-settings-field-stack--spaced profile-settings-field-stack--inline">
                <div className="profile-settings-field-label">{row.label}</div>
                <SidebarHistorySelect
                  ariaLabel={`${row.label} ${isParentAccount ? 'ouderaccount' : 'kindaccount'}`}
                  value={selectedRules[row.key] ?? 30}
                  options={HISTORY_RETENTION_OPTIONS}
                  onChange={(nextValue) => {
                    if (isParentAccount) {
                      setHistoryRules?.((previous) => ({ ...normalizeHistoryRules(previous), [row.key]: Number(nextValue) }));
                      return;
                    }
                    if (!selectedAccount) return;
                    setChildHistoryRulesByUid?.((previous) => ({
                      ...previous,
                      [selectedAccount.uid]: {
                        ...normalizeHistoryRules(previous?.[selectedAccount.uid]),
                        [row.key]: Number(nextValue),
                      },
                    }));
                  }}
                  disabled={privacySettingsDisabled}
                  style={historySelectStyle}
                />
              </div>
            ))}
            <button
              type="button"
              className="btn-primary profile-settings-action"
              style={{ width: '100%' }}
              onClick={() => isParentAccount ? saveHistorySettings?.() : selectedAccount && saveChildHistorySettings?.(selectedAccount.uid)}
              disabled={privacySettingsDisabled}
            >
              {historySettingsSavingTarget === savingTarget ? 'Opslaan…' : 'Opslaan'}
            </button>
            {selectedAccount && !canManageSelectedAccount && (
              <div className="profile-settings-helper-copy profile-settings-helper-copy--spaced">
                Alleen ouder A kan de bewaartermijn voor dit kindaccount aanpassen.
              </div>
            )}
            {historySettingsMsg && (
              <div className={`profile-settings-inline-message profile-settings-inline-message--stacked profile-settings-inline-message--spaced ${historySettingsMsg.startsWith('Fout:') ? 'is-error' : 'is-success'}`}>
                {historySettingsMsg}
              </div>
            )}
          </div>
        </section>
      </>,
      'privacy-page-panel',
      <PrivacyAccountPicker
        accounts={accountOptions}
        value={selectedPrivacyAccountUid}
        onChange={(nextValue) => {
          setSelectedPrivacyAccountUid(nextValue);
          if (nextValue !== 'parent') setSelectedHistoryChildUid(nextValue);
        }}
      />,
      true,
    );
  };
  const renderSettingsBlockedSheet = () => {
    const selfBlocked = (blockedContacts || []).filter((c) => !parentBlockedUids?.includes(c.uid));
    const parentBlocked = (blockedContacts || []).filter((c) => parentBlockedUids?.includes(c.uid));
    return renderSettingsSubpageShell(
      'Geblokkeerd',
      'Beheer welke contacten geblokkeerd zijn.',
      <>
        <section className="blocked-contacts-page-section">
          <div className="contact-profile-field">
            {selfBlocked.length === 0 && parentBlocked.length === 0 ? (
              <div className="profile-settings-empty">Geen geblokkeerde contacten.</div>
            ) : (
              <div className="profile-settings-card-stack">
                {selfBlocked.length > 0 && (
                  <div className="profile-settings-block">
                    <div className="profile-settings-subsection-title">Door jou geblokkeerd</div>
                    <div className="profile-settings-list-rows">
                      {selfBlocked.map((c) => (
                        <div key={c.uid} className="profile-settings-contact-row">
                          <UserAvatar photoURL={c.photoURL} displayName={c.displayName || c.email} className="sm" decorative style={{ flexShrink: 0 }} />
                          <div style={{ flex: 1, minWidth: 0 }}>
                            <div className="blocked-contact-name-responsive profile-settings-contact-name">{c.displayName || c.email}</div>
                            {c.email && <div className="profile-settings-contact-email">{c.email}</div>}
                          </div>
                          <button
                            type="button"
                            className="profile-settings-inline-btn"
                            onClick={() => setUnblockConfirmContact(c)}
                          >
                            Deblokkeren
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
                {parentBlocked.length > 0 && (
                  <div className="profile-settings-block">
                    <div className="profile-settings-subsection-title">Geblokkeerd door ouder</div>
                    <div className="profile-settings-list-rows">
                      {parentBlocked.map((c) => (
                        <div key={c.uid} className="profile-settings-contact-row profile-settings-contact-row--danger">
                          <UserAvatar photoURL={c.photoURL} displayName={c.displayName || c.email} className="sm" decorative style={{ flexShrink: 0 }} />
                          <div style={{ flex: 1, minWidth: 0 }}>
                            <div className="blocked-contact-name-responsive profile-settings-contact-name">{c.displayName || c.email}</div>
                            {c.email && <div className="profile-settings-contact-email">{c.email}</div>}
                            <div className="profile-settings-contact-note">Geblokkeerd door ouder</div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </section>
      </>,
    );
  };
  const renderSettingsStylingSheet = () => renderSettingsSubpageShell(
    'Vormgeving',
    'Kies een achtergrond die past bij jouw chats.',
    <>
      <section className="styling-page-section">
        <div className="contact-profile-field">
          <div className="parent-dashboard-meta-block">
            <div className="parent-dashboard-meta-title">Chatachtergrond kiezen</div>
            <div className="parent-dashboard-meta-subtitle">Kies een achtergrond die past bij jouw chats.</div>
          </div>
        </div>
      </section>
      <section className="styling-page-section">
        <div className="contact-profile-field">
          <div className="profile-styling-tabs">
            {[
              ['foto', <ImageIcon size={14} />, 'Foto'],
              ['kleur', <ColorCircle size={14} />, 'Kleur'],
              ['standaard', <LayoutTemplate size={14} />, 'Standaard'],
            ].map(([id, icon, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => {
                  setChatBgTab?.(id);
                  if (id === 'kleur' && !pendingColor && chatBg?.type !== 'color') setPendingColor('#000000');
                }}
                className="profile-styling-tab"
                style={{
                  flex: 1,
                  padding: '7px 4px',
                  border: 'none',
                  borderRadius: '14px',
                  fontSize: '12px',
                  fontWeight: 600,
                  cursor: 'pointer',
                  transition: 'all .15s',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '5px',
                  background: chatBgTab === id ? 'linear-gradient(135deg,#7c6fff,#a855f7)' : 'transparent',
                  color: chatBgTab === id ? '#fff' : '#6f6788',
                }}
              >
                {icon}{label}
              </button>
            ))}
          </div>
          <div
            className="profile-styling-preview"
            style={{
              borderRadius: '18px',
              overflow: 'hidden',
              marginBottom: '14px',
              height: '110px',
              position: 'relative',
              background: chatBgTab === 'kleur'
                ? (pendingColor || (chatBg?.type === 'color' ? chatBg.value : '#000000'))
                : chatBgTab === 'foto'
                  ? (pendingPhoto ? `url(${pendingPhoto.url}) center/cover` : chatBg?.type === 'photo' ? `url(${chatBg.url}) center/cover` : 'var(--bg)')
                  : `#eeeaf8 url(${chatDefaultPattern}) center top / 180px auto repeat`,
              border: '1px solid rgba(140, 122, 214, 0.12)',
            }}
          >
          {chatBgTab === 'foto' && (pendingPhoto || chatBg?.type === 'photo') && <div style={{ position: 'absolute', inset: 0, background: 'rgba(0,0,0,.15)' }} />}
          {chatBgTab === 'foto' && (pendingPhoto || chatBg?.type === 'photo') && (
            <button
              type="button"
              disabled={chatBgLoading}
              onClick={() => {
                if (pendingPhoto?.url) URL.revokeObjectURL(pendingPhoto.url);
                if (pendingPhoto) setPendingPhoto(null);
                else removeChatBg?.();
              }}
              style={{ position: 'absolute', top: '8px', right: '8px', width: '26px', height: '26px', borderRadius: '50%', border: 'none', background: 'rgba(0,0,0,0.55)', color: '#fff', fontSize: '14px', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', backdropFilter: 'blur(4px)', zIndex: 1 }}
              title="Achtergrond verwijderen"
            >
              ×
            </button>
          )}
          <div style={{ position: 'absolute', bottom: '8px', left: '10px' }}>
            <div style={{ background: '#f7f2ff', border: '1px solid #e6dcfb', borderRadius: '12px 12px 12px 3px', padding: '6px 12px', fontSize: '12px', color: '#3f3560' }}>Hallo! 👋</div>
          </div>
          <div style={{ position: 'absolute', bottom: '8px', right: '10px' }}>
            <div style={{ background: 'linear-gradient(135deg,#8c7bff 0%, #7160f5 100%)', borderRadius: '12px 12px 3px 12px', padding: '6px 12px', fontSize: '12px', color: '#fff' }}>Hey!</div>
          </div>
        </div>
        {chatBgTab === 'foto' && (
          <div className="profile-settings-block">
            {!pendingPhoto && chatBg?.type === 'photo' && <div style={{ fontSize: '12px', color: 'var(--success)', marginBottom: '8px' }}>✓ Foto achtergrond actief</div>}
            <div className="profile-settings-actions-row">
              <button type="button" className="btn-secondary" style={{ flex: 1 }} disabled={chatBgLoading} onClick={() => bgInputRef?.current?.click()}>
                {chatBg?.type === 'photo' || pendingPhoto ? 'Andere foto kiezen' : 'Foto kiezen'}
              </button>
              <button
                type="button"
                className="btn-primary"
                style={{ flex: 1 }}
                disabled={chatBgLoading || !pendingPhoto}
                onClick={() => {
                  uploadChatBgPhoto?.(pendingPhoto.file);
                  if (pendingPhoto?.url) URL.revokeObjectURL(pendingPhoto.url);
                  setPendingPhoto(null);
                }}
              >
                {chatBgLoading ? 'Uploaden…' : 'Opslaan'}
              </button>
            </div>
            <div className="profile-settings-meta-copy">JPG, PNG of WEBP · max 5 MB</div>
            <input
              ref={bgInputRef}
              type="file"
              accept=".jpg,.jpeg,.png,.webp"
              style={{ display: 'none' }}
              onChange={(e) => {
                const f = e.target.files[0];
                e.target.value = '';
                if (pendingPhoto?.url) URL.revokeObjectURL(pendingPhoto.url);
                if (f) setPendingPhoto({ file: f, url: URL.createObjectURL(f) });
              }}
            />
          </div>
        )}
        {chatBgTab === 'kleur' && (
          <div className="profile-settings-block">
            <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', justifyContent: 'center', marginBottom: '12px' }}>
              {['#1e0a3c', '#051236', '#0a1f0e', '#1f0a10', '#0f1923', '#1a1206', '#000000', '#1c1a18'].map((color) => {
                const isActive = (pendingColor ?? (chatBg?.type === 'color' ? chatBg.value : null)) === color;
                return (
                  <button
                    key={color}
                    type="button"
                    disabled={chatBgLoading}
                    onClick={() => setPendingColor(color)}
                    style={{
                      width: '48px',
                      height: '48px',
                      borderRadius: '50%',
                      background: color,
                      border: '3px solid #fff',
                      outline: isActive ? '3px solid #7548f5' : '1px solid rgba(45, 30, 86, .48)',
                      outlineOffset: isActive ? '3px' : '1px',
                      cursor: 'pointer',
                      position: 'relative',
                      transition: 'all .15s',
                      boxShadow: 'none',
                    }}
                  >
                    {isActive && <span style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#fff', fontSize: '14px' }}>✓</span>}
                  </button>
                );
              })}
            </div>
            <button
              type="button"
              className="btn-primary"
              style={{ width: '100%' }}
              disabled={chatBgLoading || !pendingColor}
              onClick={() => {
                saveChatBgColor?.(pendingColor);
                setPendingColor(null);
              }}
            >
              {chatBgLoading ? 'Opslaan…' : 'Opslaan'}
            </button>
          </div>
        )}
          {chatBgTab === 'standaard' && (
            chatBg
              ? <button type="button" className="btn-secondary" style={{ width: '100%' }} disabled={chatBgLoading} onClick={() => removeChatBg?.()}>
                  {chatBgLoading ? 'Herstellen…' : 'Standaard herstellen'}
                </button>
              : <div style={{ fontSize: '12px', color: 'var(--success)', textAlign: 'center' }}>✓ Standaard achtergrond actief</div>
          )}
        </div>
      </section>
    </>,
  );

  useEffect(() => {
    if (!historyChildren.length) {
      setSelectedHistoryChildUid('');
      return;
    }
    if (historyChildren.some((child) => child.uid === selectedHistoryChildUid)) return;
    setSelectedHistoryChildUid(historyChildren[0].uid);
  }, [historyChildren, selectedHistoryChildUid]);

  useEffect(() => {
    if (selectedPrivacyAccountUid === 'parent') return;
    if (historyChildren.some((child) => child.uid === selectedPrivacyAccountUid)) return;
    setSelectedPrivacyAccountUid('parent');
  }, [historyChildren, selectedPrivacyAccountUid]);

  useEffect(() => () => {
    if (pendingPhoto?.url) {
      URL.revokeObjectURL(pendingPhoto.url);
    }
  }, [pendingPhoto]);

  const filteredContacts = useMemo(() => contacts.filter((contact) => (
    !normalizedSearch
      || contact.displayName?.toLowerCase().includes(normalizedSearch)
      || contact.email?.toLowerCase().includes(normalizedSearch)
  )), [contacts, normalizedSearch]);
  const callHistoryRows = useMemo(() => callHistory.map((call) => {
    const conversation = conversations.find((item) => item.id === call.conversationId) || null;
    const peerUid = conversation ? getOtherUid(conversation) : (call.senderId !== user.uid ? call.senderId : null);
    const contact = contacts.find((item) => item.uid === peerUid) || null;
    const name = contact
      ? getContactDisplayName(contact)
      : conversation
        ? getConvName(conversation)
        : 'Contactpersoon';
    const photoURL = contact?.photoURL || (conversation ? getConvPhoto(conversation) : null);
    const target = peerUid ? (contact || { uid: peerUid, displayName: name, photoURL }) : null;
    return {
      call,
      conversation,
      peerUid,
      contact,
      name,
      photoURL,
      target,
      appearance: getCallHistoryAppearance(call),
      duration: formatCallDuration(call.duration),
      time: formatConversationListTime(call.createdAt),
    };
  }).filter((row) => (
    !normalizedSearch
      || row.name.toLowerCase().includes(normalizedSearch)
      || row.contact?.email?.toLowerCase().includes(normalizedSearch)
      || row.appearance.label.toLowerCase().includes(normalizedSearch)
  )), [callHistory, contacts, conversations, getContactDisplayName, getConvName, getConvPhoto, getOtherUid, normalizedSearch, user.uid]);
  const groupConversationCount = useMemo(
    // De officiële Pulse-systeemchat kan intern groepsmetadata hebben, maar
    // verschijnt bewust niet in de groepsfilter. Tel daarom exact dezelfde
    // gesprekken als ConversationList onder de filter “groepen” toont.
    () => conversations.filter((conversation) => conversation?.isGroup && !conversation?.isPulseSystem).length,
    [conversations],
  );
  const normalizedNewChatQuery = searchEmail.trim().toLowerCase();
  const filteredNewChatContacts = normalizedNewChatQuery
    ? contacts.filter((contact) => {
        const displayName = (getContactDisplayName(contact) || contact.displayName || '').toLowerCase();
        const email = (contact.email || '').toLowerCase();
        const username = (contact.username || '').toLowerCase();
        return displayName.includes(normalizedNewChatQuery) || email.includes(normalizedNewChatQuery) || username.includes(normalizedNewChatQuery);
      })
    : contacts;
  const normalizedShareContactQuery = shareContactSearch.trim().toLowerCase();
  const filteredShareRecipients = contacts.filter((contact) => {
    if (contact.uid === sharingContact?.uid) return false;
    if (!normalizedShareContactQuery) return true;
    const displayName = (getContactDisplayName(contact) || contact.displayName || '').toLowerCase();
    const email = (contact.email || '').toLowerCase();
    const username = (contact.username || '').toLowerCase();
    return displayName.includes(normalizedShareContactQuery) || email.includes(normalizedShareContactQuery) || username.includes(normalizedShareContactQuery);
  });

  useEffect(() => {
    if (!moreActionsSheetVisible && !settingsSheetVisible && !newChatSheetVisible && !newGroupSheetVisible && !addContactSheetVisible && !requestsSheetVisible && !parentPortalPageVisible) return;
    function handleClickOutside(e) {
      if (e.target?.closest?.('[data-sidebar-actions-menu]')) return;
      if (e.target?.closest?.('[data-parent-portal-overlay]')) return;
      if (profilePanelRef.current?.contains?.(e.target)) return;
      if (parentPortalPanelRef.current?.contains?.(e.target)) return;
      if (moreActionsMenuRef.current && !moreActionsMenuRef.current.contains(e.target)) {
        if (settingsSheetVisible) {
          setProfileSheetClosing(true);
          return;
        }
        if (addContactSheetVisible) {
          setAddContactSheetClosing(true);
          return;
        }
        if (newChatSheetVisible) {
          setNewChatSheetClosing(true);
          return;
        }
        if (newGroupSheetVisible) {
          setNewGroupSheetClosing(true);
          return;
        }
        if (requestsSheetVisible) {
          setRequestsSheetClosing(true);
          return;
        }
        if (parentPortalPageVisible) {
          setParentPortalSheetClosing(true);
          return;
        }
        setMoreActionsMenuClosing(true);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [addContactSheetVisible, moreActionsSheetVisible, newChatSheetVisible, newGroupSheetVisible, parentPortalPageVisible, requestsSheetVisible, settingsSheetVisible]);

  useEffect(() => {
    if (!moreActionsMenuOpen) return undefined;
    const onKeyDown = (event) => {
      if (event.key !== 'Escape') return;
      if (moreActionsSheetHistoryPushedRef.current) {
        moreActionsSheetHistoryPushedRef.current = false;
        window.history.back();
        return;
      }
      setMoreActionsMenuClosing(true);
    };
    const onPopState = () => {
      moreActionsSheetHistoryPushedRef.current = false;
      setMoreActionsMenuClosing(true);
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('popstate', onPopState);
    if (!moreActionsSheetHistoryPushedRef.current) {
      window.history.pushState({ pulseSheet: 'sidebar-actions' }, '');
      moreActionsSheetHistoryPushedRef.current = true;
    }
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('popstate', onPopState);
    };
  }, [moreActionsMenuOpen]);

  useEffect(() => () => {
    if (moreActionsCloseTimeoutRef.current) {
      window.clearTimeout(moreActionsCloseTimeoutRef.current);
    }
    if (addContactSheetCloseTimeoutRef.current) {
      window.clearTimeout(addContactSheetCloseTimeoutRef.current);
    }
    if (newChatSheetCloseTimeoutRef.current) {
      window.clearTimeout(newChatSheetCloseTimeoutRef.current);
    }
    if (newGroupSheetCloseTimeoutRef.current) {
      window.clearTimeout(newGroupSheetCloseTimeoutRef.current);
    }
    if (requestsSheetCloseTimeoutRef.current) {
      window.clearTimeout(requestsSheetCloseTimeoutRef.current);
    }
    if (profileSheetCloseTimeoutRef.current) {
      window.clearTimeout(profileSheetCloseTimeoutRef.current);
    }
    if (parentPortalSheetCloseTimeoutRef.current) {
      window.clearTimeout(parentPortalSheetCloseTimeoutRef.current);
    }
  }, []);

  useEffect(() => {
    if (!embeddedSettingsActive) {
      setProfileSheetClosing(false);
      return;
    }
    setMoreActionsMenuOpen(false);
    setMoreActionsMenuClosing(false);
    setAddContactSheetClosing(false);
    setShowAddContact?.(false);
    setNewChatSheetClosing(false);
    setShowNewChat?.(false);
    setNewGroupSheetClosing(false);
    setShowNewGroup?.(false);
    setRequestsSheetClosing(false);
    setShowFriendRequestsPanel?.(false);
    setParentPortalSheetClosing(false);
    setShowParentDashboard?.(false);
  }, [embeddedSettingsActive, setShowAddContact, setShowFriendRequestsPanel, setShowNewChat, setShowNewGroup, setShowParentDashboard]);

  useEffect(() => {
    if (!showAddContact) {
      setAddContactSheetClosing(false);
      setContactEmail?.('');
      setContactNickname?.('');
      setContactRelation?.(null);
      return;
    }
    setMoreActionsMenuOpen(false);
    setMoreActionsMenuClosing(false);
    setNewChatSheetClosing(false);
    setShowNewChat?.(false);
    setNewGroupSheetClosing(false);
    setShowNewGroup?.(false);
    setRequestsSheetClosing(false);
    setShowFriendRequestsPanel?.(false);
    setProfileSheetClosing(false);
    setShowProfile?.(false);
    setParentPortalSheetClosing(false);
    setShowParentDashboard?.(false);
  }, [setContactEmail, setContactNickname, setContactRelation, setShowAddContact, setShowFriendRequestsPanel, setShowNewChat, setShowNewGroup, setShowParentDashboard, setShowProfile, showAddContact]);

  useEffect(() => {
    if (!showNewChat) {
      setNewChatSheetClosing(false);
      setSearchEmail?.('');
      setNewChatSearchOpen(false);
      return;
    }
    setMoreActionsMenuOpen(false);
    setMoreActionsMenuClosing(false);
    setAddContactSheetClosing(false);
    setShowAddContact?.(false);
    setNewGroupSheetClosing(false);
    setShowNewGroup?.(false);
    setRequestsSheetClosing(false);
    setShowFriendRequestsPanel?.(false);
    setProfileSheetClosing(false);
    setShowProfile?.(false);
    setParentPortalSheetClosing(false);
    setShowParentDashboard?.(false);
  }, [setSearchEmail, setShowAddContact, setShowFriendRequestsPanel, setShowNewChat, setShowNewGroup, setShowParentDashboard, setShowProfile, showNewChat]);

  useEffect(() => {
    if (!showNewGroup) {
      setNewGroupSheetClosing(false);
      setGroupName?.('');
      setNewGroupContactSearch('');
      setNewGroupSearchOpen(false);
      return;
    }
    setMoreActionsMenuOpen(false);
    setMoreActionsMenuClosing(false);
    setAddContactSheetClosing(false);
    setShowAddContact?.(false);
    setNewChatSheetClosing(false);
    setShowNewChat?.(false);
    setRequestsSheetClosing(false);
    setShowFriendRequestsPanel?.(false);
    setProfileSheetClosing(false);
    setShowProfile?.(false);
    setParentPortalSheetClosing(false);
    setShowParentDashboard?.(false);
  }, [setGroupName, setShowAddContact, setShowFriendRequestsPanel, setShowNewChat, setShowNewGroup, setShowParentDashboard, setShowProfile, showNewGroup]);

  useEffect(() => {
    if (!showFriendRequestsPanel) {
      setRequestsSheetClosing(false);
      setRequestsTab('ontvangen');
      return;
    }
    setMoreActionsMenuOpen(false);
    setMoreActionsMenuClosing(false);
    setAddContactSheetClosing(false);
    setShowAddContact?.(false);
    setNewChatSheetClosing(false);
    setShowNewChat?.(false);
    setNewGroupSheetClosing(false);
    setShowNewGroup?.(false);
    setProfileSheetClosing(false);
    setShowProfile?.(false);
    setParentPortalSheetClosing(false);
    setShowParentDashboard?.(false);
  }, [setShowAddContact, setShowFriendRequestsPanel, setShowNewChat, setShowNewGroup, setShowParentDashboard, setShowProfile, showFriendRequestsPanel]);

  useEffect(() => {
    if (!contactMenu) return;
    setMoreActionsMenuOpen(false);
    setMoreActionsMenuClosing(false);
    setAddContactSheetClosing(false);
    setShowAddContact?.(false);
    setNewChatSheetClosing(false);
    setShowNewChat?.(false);
    setNewGroupSheetClosing(false);
    setShowNewGroup?.(false);
    setRequestsSheetClosing(false);
    setShowFriendRequestsPanel?.(false);
    setProfileSheetClosing(false);
    setShowProfile?.(false);
    setParentPortalSheetClosing(false);
    setShowParentDashboard?.(false);
  }, [contactMenu, setShowAddContact, setShowFriendRequestsPanel, setShowNewChat, setShowNewGroup, setShowParentDashboard, setShowProfile]);

  useEffect(() => {
    if (!convActionsSheet) return;
    setMoreActionsMenuOpen(false);
    setMoreActionsMenuClosing(false);
    setAddContactSheetClosing(false);
    setShowAddContact?.(false);
    setNewChatSheetClosing(false);
    setShowNewChat?.(false);
    setNewGroupSheetClosing(false);
    setShowNewGroup?.(false);
    setRequestsSheetClosing(false);
    setShowFriendRequestsPanel?.(false);
    setProfileSheetClosing(false);
    setShowProfile?.(false);
    setParentPortalSheetClosing(false);
    setShowParentDashboard?.(false);
  }, [convActionsSheet, setShowAddContact, setShowFriendRequestsPanel, setShowNewChat, setShowNewGroup, setShowParentDashboard, setShowProfile]);

  useEffect(() => {
    if (!showParentDashboard) {
      setParentPortalSheetClosing(false);
      return;
    }
    setMoreActionsMenuOpen(false);
    setMoreActionsMenuClosing(false);
    setAddContactSheetClosing(false);
    setShowAddContact?.(false);
    setNewChatSheetClosing(false);
    setShowNewChat?.(false);
    setNewGroupSheetClosing(false);
    setShowNewGroup?.(false);
    setRequestsSheetClosing(false);
    setShowFriendRequestsPanel?.(false);
    setProfileSheetClosing(false);
    setShowProfile?.(false);
  }, [setShowAddContact, setShowFriendRequestsPanel, setShowNewChat, setShowNewGroup, setShowProfile, showParentDashboard]);

  useEffect(() => {
    if (!convMenu && !contactMenu) return;
    function handleClickOutside(e) {
      const target = e.target;
      if (target?.closest?.('[data-sidebar-actions-menu]')) return;
      if (target?.closest?.('[data-sidebar-actions-trigger]')) return;
      if (target?.closest?.('.pulse-confirm-backdrop')) return;
      if (target?.closest?.('.contact-profile-panel')) return;
      setConvMenu(null);
      setContactMenu(null);
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [convMenu, contactMenu]);

  useEffect(() => {
    if (!convActionsSheet) return undefined;
    const onKeyDown = (event) => {
      if (event.key !== 'Escape') return;
      if (convSheetHistoryPushedRef.current) {
        convSheetHistoryPushedRef.current = false;
        window.history.back();
        return;
      }
      setConvActionsSheet(null);
    };
    const onPopState = () => {
      convSheetHistoryPushedRef.current = false;
      setConvActionsSheet(null);
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('popstate', onPopState);
    if (!convSheetHistoryPushedRef.current) {
      window.history.pushState({ pulseSheet: 'conv-actions' }, '');
      convSheetHistoryPushedRef.current = true;
    }
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('popstate', onPopState);
    };
  }, [convActionsSheet]);

  useEffect(() => {
    if (!contactMenu) return undefined;
    const onKeyDown = (event) => {
      if (event.key !== 'Escape') return;
      if (contactSheetHistoryPushedRef.current) {
        contactSheetHistoryPushedRef.current = false;
        window.history.back();
        return;
      }
      setContactMenu(null);
    };
    const onPopState = () => {
      contactSheetHistoryPushedRef.current = false;
      setContactMenu(null);
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('popstate', onPopState);
    if (!contactSheetHistoryPushedRef.current) {
      window.history.pushState({ pulseSheet: 'contact-actions' }, '');
      contactSheetHistoryPushedRef.current = true;
    }
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('popstate', onPopState);
    };
  }, [contactMenu]);

  useEffect(() => {
    setFooterHost(sidebarRef.current?.parentElement || null);
  }, []);

  useEffect(() => {
    if (!footerHost) return undefined;
    let active = true;
    let requestId = 0;
    const updateNavigationOverlap = async () => {
      const currentRequest = ++requestId;
      const overlap = await getNativeSystemBarOverlap();
      if (!active || currentRequest !== requestId || !overlap) return;
      footerHost.style.setProperty('--pulse-shared-navigation-overlap', `${overlap.bottom}px`);
    };
    updateNavigationOverlap();
    const retry = window.setTimeout(updateNavigationOverlap, 500);
    window.addEventListener('resize', updateNavigationOverlap);
    window.addEventListener('orientationchange', updateNavigationOverlap);
    window.visualViewport?.addEventListener('resize', updateNavigationOverlap);
    return () => {
      active = false;
      window.clearTimeout(retry);
      window.removeEventListener('resize', updateNavigationOverlap);
      window.removeEventListener('orientationchange', updateNavigationOverlap);
      window.visualViewport?.removeEventListener('resize', updateNavigationOverlap);
      footerHost.style.removeProperty('--pulse-shared-navigation-overlap');
    };
  }, [footerHost]);

  useEffect(() => {
    const root = document.documentElement;
    const updateSidebarSheetBounds = () => {
      if (!sidebarRef.current || !sidebarFooterRef.current || !sidebarFooterTabbarRef.current) return;
      const sidebarRect = sidebarRef.current.getBoundingClientRect();
      footerHost?.style.setProperty('--pulse-shared-footer-width', `${Math.round(sidebarRect.width)}px`);
      if (!sidebarFooterRef.current.getClientRects().length) return;
      const headerRect = sidebarHeaderRef.current?.getBoundingClientRect();
      const footerRect = sidebarFooterRef.current.getBoundingClientRect();
      const footerTabbarRect = sidebarFooterTabbarRef.current.getBoundingClientRect();

      root.style.setProperty('--sidebar-sheet-left', `${Math.round(sidebarRect.left)}px`);
      root.style.setProperty('--sidebar-sheet-right', `${Math.round(sidebarRect.right)}px`);
      if (headerRect) {
        root.style.setProperty('--sidebar-sheet-top', `${Math.round(headerRect.bottom - 2)}px`);
        sidebarRef.current.style.setProperty('--sidebar-local-sheet-top', `${Math.round(headerRect.bottom - sidebarRect.top - 2)}px`);
      }
      root.style.setProperty('--sidebar-sheet-bottom', `${Math.round(footerRect.bottom)}px`);
      root.style.setProperty('--sidebar-sheet-anchor-bottom', `${Math.round(footerTabbarRect.top)}px`);
      root.style.setProperty('--pulse-footer-viewport-clearance', `${Math.max(0, Math.round(window.innerHeight - footerTabbarRect.top))}px`);
      const groupScroll = document.querySelector('.group-info-panel:not(.group-member-add-page-panel) .group-info-content');
      if (groupScroll) {
        root.style.setProperty('--pulse-group-footer-clearance', `${Math.max(0, Math.round(groupScroll.getBoundingClientRect().bottom - footerTabbarRect.top))}px`);
      }

      sidebarRef.current.style.setProperty('--sidebar-local-sheet-bottom', `${Math.round(sidebarRect.bottom - footerTabbarRect.top)}px`);
    };

    updateSidebarSheetBounds();

    const resizeObserver = typeof ResizeObserver !== 'undefined'
      ? new ResizeObserver(() => updateSidebarSheetBounds())
      : null;

    observeAvailableElements(resizeObserver, [
      sidebarRef.current,
      sidebarHeaderRef.current,
      sidebarFooterRef.current,
      sidebarFooterTabbarRef.current,
    ]);

    window.addEventListener('resize', updateSidebarSheetBounds);
    window.addEventListener('orientationchange', updateSidebarSheetBounds);

    return () => {
      resizeObserver?.disconnect();
      window.removeEventListener('resize', updateSidebarSheetBounds);
      window.removeEventListener('orientationchange', updateSidebarSheetBounds);
    };
  }, [footerHost, mainSurfaceOpen, activeTab, footerClusterMode, contactProfileVisible, groupInfoVisible, settingsProfilePageVisible, accountProfilePageVisible, historyProfilePageVisible, stylingProfilePageVisible, blockedProfilePageVisible, notificationsProfilePageVisible, accessibilityProfilePageVisible, parentPortalPageVisible, contactActionsPageVisible, conversationActionsPageVisible, moreActionsSheetVisible, newChatSheetVisible, shareContactPageVisible, addContactSheetVisible, newGroupSheetVisible, requestsSheetVisible]);

  function handleOpenConversation(conv) {
    setConvMenu(null);
    setContactMenu(null);
    setConvActionsSheet(null);
    onOpenConversation(conv);
  }
  const openConvActionsSheet = useCallback((conv, otherUid) => {
    setConvMenu(null);
    setContactMenu(null);
    setConvActionsSheet({ conv, otherUid });
  }, []);
  const openContactProfile = useCallback((contact) => {
    if (!contact) return;
    setConvMenu(null);
    setContactMenu(null);
    setConvActionsSheet(null);
    onViewContact(contact, { preserveActiveConversation: true });
  }, [onViewContact]);
  const openConversationProfile = useCallback((conv, otherUid) => {
    if (conv.isGroup) {
      setConvMenu(null);
      setContactMenu(null);
      setConvActionsSheet(null);
      onShowGroupInfo?.(conv);
      return;
    }
    if (!otherUid) return;
    const contact = contacts.find((item) => item.uid === otherUid) || {
      uid: otherUid,
      displayName: getConvName(conv),
      email: conv.memberEmails?.[otherUid] || '',
      photoURL: getConvPhoto?.(conv),
    };
    openContactProfile(contact);
  }, [contacts, getConvName, getConvPhoto, onShowGroupInfo, openContactProfile]);
  useEffect(() => {
    if (!conversationActionsRequest?.id) return;
    openConvActionsSheet(conversationActionsRequest, getOtherUid?.(conversationActionsRequest));
    onConversationActionsRequestHandled?.();
  }, [conversationActionsRequest, getOtherUid, onConversationActionsRequestHandled, openConvActionsSheet]);
  const closeConvActionsSheet = useCallback(() => {
    if (convSheetHistoryPushedRef.current) {
      convSheetHistoryPushedRef.current = false;
      window.history.back();
      return;
    }
    setConvActionsSheet(null);
  }, []);
  const closeMoreActionsSheet = useCallback(() => {
    if (moreActionsCloseTimeoutRef.current) {
      window.clearTimeout(moreActionsCloseTimeoutRef.current);
      moreActionsCloseTimeoutRef.current = null;
    }
    setMoreActionsMenuClosing(false);
    setMoreActionsMenuOpen(false);
  }, []);
  const dismissMoreActionsSheet = useCallback(() => {
    if (moreActionsMenuClosing || !moreActionsSheetVisible) return;
    if (moreActionsSheetHistoryPushedRef.current) {
      moreActionsSheetHistoryPushedRef.current = false;
      window.history.back();
      return;
    }
    setMoreActionsMenuClosing(true);
  }, [moreActionsMenuClosing, moreActionsSheetVisible]);

  const closeAddContactSheet = useCallback(() => {
    if (addContactSheetCloseTimeoutRef.current) {
      window.clearTimeout(addContactSheetCloseTimeoutRef.current);
      addContactSheetCloseTimeoutRef.current = null;
    }
    setAddContactSheetClosing(false);
    setShowAddContact?.(false);
    setContactEmail?.('');
    setContactNickname?.('');
    setContactRelation?.(null);
    clearPendingFriendRequestState?.();
  }, [clearPendingFriendRequestState, setContactEmail, setContactNickname, setContactRelation, setShowAddContact]);

  const dismissAddContactSheet = useCallback(() => {
    if (addContactSheetClosing || !addContactSheetVisible) return;
    setAddContactSheetClosing(true);
  }, [addContactSheetClosing, addContactSheetVisible]);

  const closeNewChatSheet = useCallback(() => {
    if (newChatSheetCloseTimeoutRef.current) {
      window.clearTimeout(newChatSheetCloseTimeoutRef.current);
      newChatSheetCloseTimeoutRef.current = null;
    }
    setNewChatSheetClosing(false);
    setShowNewChat?.(false);
    setSearchEmail?.('');
    setNewChatSearchOpen(false);
  }, [setSearchEmail, setShowNewChat]);

  const dismissNewChatSheet = useCallback(() => {
    if (newChatSheetClosing || !newChatSheetVisible) return;
    setNewChatSheetClosing(true);
  }, [newChatSheetClosing, newChatSheetVisible]);

  const closeNewGroupSheet = useCallback(() => {
    if (newGroupSheetCloseTimeoutRef.current) {
      window.clearTimeout(newGroupSheetCloseTimeoutRef.current);
      newGroupSheetCloseTimeoutRef.current = null;
    }
    setNewGroupSheetClosing(false);
    setShowNewGroup?.(false);
    setGroupName?.('');
    setNewGroupContactSearch('');
    setNewGroupSearchOpen(false);
  }, [setGroupName, setShowNewGroup]);

  const dismissNewGroupSheet = useCallback(() => {
    if (newGroupSheetClosing || !newGroupSheetVisible) return;
    setNewGroupSheetClosing(true);
  }, [newGroupSheetClosing, newGroupSheetVisible]);

  const closeRequestsSheet = useCallback(() => {
    if (requestsSheetCloseTimeoutRef.current) {
      window.clearTimeout(requestsSheetCloseTimeoutRef.current);
      requestsSheetCloseTimeoutRef.current = null;
    }
    setRequestsSheetClosing(false);
    setShowFriendRequestsPanel?.(false);
    setRequestsTab('ontvangen');
  }, [setShowFriendRequestsPanel]);

  const dismissRequestsSheet = useCallback(() => {
    if (requestsSheetClosing || !requestsSheetVisible) return;
    setRequestsSheetClosing(true);
  }, [requestsSheetClosing, requestsSheetVisible]);

  const navigateBackToMoreActions = useCallback((closeSheet) => {
    closeSheet?.();
    setMoreActionsMenuClosing(false);
    setMoreActionsMenuOpen(true);
  }, []);

  const returnFromRequests = useCallback(() => {
    if (requestsReturnToSettings) {
      closeRequestsSheet();
      setRequestsReturnToSettings(false);
      setProfileTab?.('overview');
      setShowProfile?.(true);
      return;
    }
    navigateBackToMoreActions(closeRequestsSheet);
  }, [closeRequestsSheet, navigateBackToMoreActions, requestsReturnToSettings, setProfileTab, setShowProfile]);

  const closeParentPortalSheet = useCallback(() => {
    if (parentPortalHistoryPushedRef.current) {
      parentPortalHistoryPushedRef.current = false;
      window.history.back();
      return;
    }
    if (parentPortalSheetCloseTimeoutRef.current) {
      window.clearTimeout(parentPortalSheetCloseTimeoutRef.current);
      parentPortalSheetCloseTimeoutRef.current = null;
    }
    setParentPortalSheetClosing(false);
    setParentPortalView('menu');
    setShowParentDashboard?.(false);
  }, [setShowParentDashboard]);

  const dismissParentPortalSheet = useCallback(() => {
    if (parentPortalSheetClosing || !parentPortalPageVisible) return;
    if (parentPortalHistoryPushedRef.current) {
      parentPortalHistoryPushedRef.current = false;
      window.history.back();
      return;
    }
    setParentPortalSheetClosing(true);
  }, [parentPortalSheetClosing, parentPortalPageVisible]);

  /* Android's physical Back button maps to browser history inside the
     WebView. Give Ouderportaal its own entry, just like the other Pulse
     sheets, so Back closes the portal before Android backgrounds Pulse. */
  useEffect(() => {
    if (!showParentDashboard) return undefined;
    const onPopState = () => {
      parentPortalHistoryPushedRef.current = false;
      setParentPortalSheetClosing(true);
    };
    window.addEventListener('popstate', onPopState);
    if (!parentPortalHistoryPushedRef.current) {
      window.history.pushState({ pulseSheet: 'parent-portal' }, '');
      parentPortalHistoryPushedRef.current = true;
    }
    return () => window.removeEventListener('popstate', onPopState);
  }, [showParentDashboard]);

  useEffect(() => {
    if (!moreActionsMenuClosing) return undefined;
    moreActionsCloseTimeoutRef.current = window.setTimeout(() => {
      moreActionsCloseTimeoutRef.current = null;
      setMoreActionsMenuClosing(false);
      setMoreActionsMenuOpen(false);
    }, 240);
    return () => {
      if (moreActionsCloseTimeoutRef.current) {
        window.clearTimeout(moreActionsCloseTimeoutRef.current);
        moreActionsCloseTimeoutRef.current = null;
      }
    };
  }, [moreActionsMenuClosing]);

  useEffect(() => {
    if (!addContactSheetClosing) return undefined;
    addContactSheetCloseTimeoutRef.current = window.setTimeout(() => {
      addContactSheetCloseTimeoutRef.current = null;
      closeAddContactSheet();
    }, 220);
    return () => {
      if (addContactSheetCloseTimeoutRef.current) {
        window.clearTimeout(addContactSheetCloseTimeoutRef.current);
        addContactSheetCloseTimeoutRef.current = null;
      }
    };
  }, [addContactSheetClosing, closeAddContactSheet]);

  useEffect(() => {
    if (!newChatSheetClosing) return undefined;
    newChatSheetCloseTimeoutRef.current = window.setTimeout(() => {
      newChatSheetCloseTimeoutRef.current = null;
      closeNewChatSheet();
    }, 220);
    return () => {
      if (newChatSheetCloseTimeoutRef.current) {
        window.clearTimeout(newChatSheetCloseTimeoutRef.current);
        newChatSheetCloseTimeoutRef.current = null;
      }
    };
  }, [closeNewChatSheet, newChatSheetClosing]);

  useEffect(() => {
    if (!newGroupSheetClosing) return undefined;
    newGroupSheetCloseTimeoutRef.current = window.setTimeout(() => {
      newGroupSheetCloseTimeoutRef.current = null;
      closeNewGroupSheet();
    }, 220);
    return () => {
      if (newGroupSheetCloseTimeoutRef.current) {
        window.clearTimeout(newGroupSheetCloseTimeoutRef.current);
        newGroupSheetCloseTimeoutRef.current = null;
      }
    };
  }, [closeNewGroupSheet, newGroupSheetClosing]);

  useEffect(() => {
    if (!requestsSheetClosing) return undefined;
    requestsSheetCloseTimeoutRef.current = window.setTimeout(() => {
      requestsSheetCloseTimeoutRef.current = null;
      closeRequestsSheet();
    }, 220);
    return () => {
      if (requestsSheetCloseTimeoutRef.current) {
        window.clearTimeout(requestsSheetCloseTimeoutRef.current);
        requestsSheetCloseTimeoutRef.current = null;
      }
    };
  }, [closeRequestsSheet, requestsSheetClosing]);

  useEffect(() => {
    if (!parentPortalSheetClosing) return undefined;
    parentPortalSheetCloseTimeoutRef.current = window.setTimeout(() => {
      parentPortalSheetCloseTimeoutRef.current = null;
      closeParentPortalSheet();
    }, 220);
    return () => {
      if (parentPortalSheetCloseTimeoutRef.current) {
        window.clearTimeout(parentPortalSheetCloseTimeoutRef.current);
        parentPortalSheetCloseTimeoutRef.current = null;
      }
    };
  }, [closeParentPortalSheet, parentPortalSheetClosing]);
  const closeContactActionsSheet = useCallback(() => {
    if (contactSheetHistoryPushedRef.current) {
      contactSheetHistoryPushedRef.current = false;
      window.history.back();
      return;
    }
    setContactMenu(null);
  }, []);

  const completeContactActionsSheet = useCallback(() => {
    contactSheetHistoryPushedRef.current = false;
    setContactMenu(null);
  }, []);

  const completeConvActionsSheet = useCallback(() => {
    convSheetHistoryPushedRef.current = false;
    setConvActionsSheet(null);
  }, []);

  const closeProfileOverviewSheet = useCallback(() => {
    if (profileSheetCloseTimeoutRef.current) {
      window.clearTimeout(profileSheetCloseTimeoutRef.current);
      profileSheetCloseTimeoutRef.current = null;
    }
    setProfileSheetClosing(false);
    setShowProfile?.(false);
  }, [setShowProfile]);

  const dismissProfileOverviewSheet = useCallback(() => {
    if (profileSheetClosing || !settingsSheetVisible) return;
    setProfileSheetClosing(true);
  }, [profileSheetClosing, settingsSheetVisible]);

  function closeFooterPanels() {
    setShowAvatarBuilder?.(false);
    closeMoreActionsSheet();
    closeAddContactSheet();
    closeNewChatSheet();
    closeShareContactPage();
    closeNewGroupSheet();
    closeRequestsSheet();
    closeContactActionsSheet();
    closeConvActionsSheet();
    closeProfileOverviewSheet();
    closeParentPortalSheet();
    setProfileTab?.('overview');
    setSearchQuery('');
  }

  // Android Back must follow the same hierarchy as Pulse's visible back
  // buttons. The screen owns these surfaces, while ChatScreen owns the
  // native plugin listener; a synchronous browser event keeps one native
  // listener authoritative and prevents Android from backgrounding Pulse.
  const sidebarBackSurfaceActive = Boolean(
    showAvatarBuilder
    || actionConversationId
    || sidebarSearchOpen
    || showCallContacts
    || callHistoryMenuOpen
    || callHistorySelectionMode
    || contactMenu
    || convActionsSheet
    || moreActionsSheetVisible
    || addContactSheetVisible
    || newChatSheetVisible
    || newGroupSheetVisible
    || requestsSheetVisible
    || sharingContact
    || settingsSheetVisible
    || parentPortalPageVisible
    || contactProfileVisible
    || groupInfoVisible
  );

  const handleNativeSidebarBack = useCallback(() => {
    if (showAvatarBuilder) {
      setShowAvatarBuilder?.(false);
      return true;
    }
    if (actionConversationId) {
      setActionConversationId(null);
      return true;
    }
    if (sidebarSearchOpen) {
      setSidebarSearchOpen(false);
      setSearchQuery('');
      return true;
    }
    if (showCallContacts) {
      setShowCallContacts(false);
      return true;
    }
    if (callHistoryMenuOpen) {
      setCallHistoryMenuOpen(false);
      return true;
    }
    if (callHistorySelectionMode) {
      setCallHistorySelectionMode(false);
      setSelectedCallHistoryIds([]);
      return true;
    }
    if (contactProfileVisible) {
      onCloseContactProfile?.();
      return true;
    }
    if (groupInfoVisible) {
      onCloseGroupInfo?.();
      return true;
    }
    if (parentPortalPageVisible) {
      if (parentPortalView !== 'menu') {
        setParentPortalView('menu');
      } else {
        dismissParentPortalSheet();
      }
      return true;
    }
    if (settingsSheetVisible) {
      if (profileTab !== 'overview') {
        setProfileTab?.('overview');
      } else {
        dismissProfileOverviewSheet();
      }
      return true;
    }
    if (requestsSheetVisible) {
      returnFromRequests();
      return true;
    }
    if (sharingContact) {
      closeShareContactPage();
      return true;
    }
    if (addContactSheetVisible) {
      navigateBackToMoreActions(closeAddContactSheet);
      return true;
    }
    if (newChatSheetVisible) {
      navigateBackToMoreActions(closeNewChatSheet);
      return true;
    }
    if (newGroupSheetVisible) {
      navigateBackToMoreActions(closeNewGroupSheet);
      return true;
    }
    if (moreActionsSheetVisible) {
      dismissMoreActionsSheet();
      return true;
    }
    if (contactMenu) {
      closeContactActionsSheet();
      return true;
    }
    if (convActionsSheet) {
      closeConvActionsSheet();
      return true;
    }
    return false;
  }, [
    showAvatarBuilder,
    setShowAvatarBuilder,
    actionConversationId,
    addContactSheetVisible,
    callHistoryMenuOpen,
    callHistorySelectionMode,
    closeAddContactSheet,
    closeContactActionsSheet,
    closeConvActionsSheet,
    closeNewChatSheet,
    closeNewGroupSheet,
    closeShareContactPage,
    contactMenu,
    contactProfileVisible,
    convActionsSheet,
    dismissMoreActionsSheet,
    dismissParentPortalSheet,
    dismissProfileOverviewSheet,
    groupInfoVisible,
    moreActionsSheetVisible,
    navigateBackToMoreActions,
    newChatSheetVisible,
    newGroupSheetVisible,
    onCloseContactProfile,
    onCloseGroupInfo,
    parentPortalPageVisible,
    parentPortalView,
    profileTab,
    requestsSheetVisible,
    returnFromRequests,
    setProfileTab,
    setSearchQuery,
    settingsSheetVisible,
    sharingContact,
    showCallContacts,
    sidebarSearchOpen,
  ]);

  useEffect(() => {
    onNativeBackAvailabilityChange?.(sidebarBackSurfaceActive);
    return () => onNativeBackAvailabilityChange?.(false);
  }, [onNativeBackAvailabilityChange, sidebarBackSurfaceActive]);

  useEffect(() => {
    const onNativeBack = (event) => {
      if (event.detail?.handled) return;
      if (handleNativeSidebarBack() && event.detail) event.detail.handled = true;
    };
    window.addEventListener('pulse:sidebar-back', onNativeBack);
    return () => window.removeEventListener('pulse:sidebar-back', onNativeBack);
  }, [handleNativeSidebarBack]);

  useEffect(() => {
    if (!profileSheetClosing) return undefined;
    profileSheetCloseTimeoutRef.current = window.setTimeout(() => {
      profileSheetCloseTimeoutRef.current = null;
      closeProfileOverviewSheet();
    }, 220);
    return () => {
      if (profileSheetCloseTimeoutRef.current) {
        window.clearTimeout(profileSheetCloseTimeoutRef.current);
        profileSheetCloseTimeoutRef.current = null;
      }
    };
  }, [closeProfileOverviewSheet, profileSheetClosing]);
  const profileFooterActive = settingsSheetVisible;
  const parentFooterActive = parentPortalPageVisible;
  const requestsFooterActive = requestsSheetVisible;
  const moreFooterActive = moreActionsSheetVisible || addContactSheetVisible || newChatSheetVisible || newGroupSheetVisible;
  const chatsFooterActive = activeTab === 'chats' && !profileFooterActive && !parentFooterActive && !moreFooterActive;
  const callsFooterActive = activeTab === 'calls' && !profileFooterActive && !parentFooterActive && !moreFooterActive;
  const contactsFooterActive = activeTab === 'contacts' && !profileFooterActive && !parentFooterActive && !moreFooterActive && !requestsFooterActive;
  const chatUnreadCount = Object.values(unreadCounts || {}).reduce((total, count) => total + (Number(count) || 0), 0);
  const contextPanelVisible = contactProfileVisible || groupInfoVisible;
  const closeContextPanel = contactProfileVisible ? onCloseContactProfile : (groupInfoVisible ? onCloseGroupInfo : undefined);
  const actionConversation = conversations.find((conv) => conv.id === actionConversationId && !conv.isPulseSystem);
  const actionPinKey = actionConversation && (actionConversation.isGroup ? `group:${actionConversation.id}` : getOtherUid(actionConversation));
  const actionUnread = actionConversation && (Number(unreadCounts?.[actionConversation.id] || 0) > 0 || manuallyUnreadConversationIds.includes(actionConversation.id));

  useEffect(() => {
    if (!actionConversationId) return undefined;
    const closeOnEscape = (event) => {
      if (event.key === 'Escape') setActionConversationId(null);
    };
    document.addEventListener('keydown', closeOnEscape);
    return () => document.removeEventListener('keydown', closeOnEscape);
  }, [actionConversationId]);

  useEffect(() => {
    if (actionConversationId && !actionConversation) setActionConversationId(null);
  }, [actionConversationId, actionConversation]);

  const footerTabbar = (
    <div
      className="sidebar-footer-tabbar"
      ref={sidebarFooterTabbarRef}
      role="navigation"
      aria-label="Sidebar navigatie"
      onClick={contextPanelVisible ? closeContextPanel : undefined}
    >
      <button
        type="button"
        className={`sidebar-footer-tab${contactsFooterActive ? ' active' : ''}`}
        aria-label="Contacten"
        aria-pressed={contactsFooterActive}
        onClick={() => {
          closeFooterPanels();
          setActiveTab('contacts');
          if (contextPanelVisible) onShowChatsFromContextPanel?.();
        }}
        title="Contacten"
      >
        <span className="sidebar-footer-tab-icon" aria-hidden="true">
          <Users size={26} aria-hidden="true" />
        </span>
        <span className="sidebar-footer-tab-label">Contacten</span>
      </button>

      <button
        type="button"
        className={`sidebar-footer-tab ${chatsFooterActive ? 'active' : ''}`}
        aria-label={chatUnreadCount > 0 ? `Chats, ${chatUnreadCount > 99 ? 'meer dan 99' : chatUnreadCount} ongelezen ${chatUnreadCount === 1 ? 'bericht' : 'berichten'}` : 'Chats'}
        onClick={() => {
          closeFooterPanels();
          setActiveTab('chats');
          if (contextPanelVisible) onShowChatsFromContextPanel?.();
        }}
        title="Chats"
      >
        <span className="sidebar-footer-tab-wrap">
          <span className="sidebar-footer-tab-icon" aria-hidden="true">
            <ChatDots size={26} aria-hidden="true" />
          </span>
          {chatUnreadCount > 0 && <span className="sidebar-footer-tab-count" aria-hidden="true">{chatUnreadCount > 99 ? '99+' : chatUnreadCount}</span>}
        </span>
        <span className="sidebar-footer-tab-label">Chats</span>
      </button>

      <button
        type="button"
        className={`sidebar-footer-tab${callsFooterActive ? ' active' : ''}`}
        aria-label="Oproepen"
        aria-pressed={callsFooterActive}
        onClick={() => {
          closeFooterPanels();
          setActiveTab('calls');
          if (contextPanelVisible) onShowChatsFromContextPanel?.();
        }}
        title="Oproepen"
      >
        <span className="sidebar-footer-tab-icon" aria-hidden="true">
          <Phone size={26} aria-hidden="true" />
        </span>
        <span className="sidebar-footer-tab-label">Oproepen</span>
      </button>

      {!isParent && (
        <button
          type="button"
          className={`sidebar-footer-tab sidebar-footer-tab--requests${requestsFooterActive ? ' active' : ''}`}
          aria-label={friendRequests.length > 0
            ? `Verzoeken, ${friendRequests.length} ontvangen ${friendRequests.length === 1 ? 'verzoek' : 'verzoeken'}`
            : 'Verzoeken'}
          aria-expanded={requestsSheetVisible}
          onClick={() => {
            if (requestsSheetVisible) {
              dismissRequestsSheet();
              return;
            }
            closeFooterPanels();
            setMoreActionsMenuClosing(false);
            setRequestsSheetClosing(false);
            setActiveTab('contacts');
            setShowFriendRequestsPanel?.(true);
          }}
          title="Verzoeken"
        >
          <span className="sidebar-footer-tab-wrap">
            <span className="sidebar-footer-tab-icon" aria-hidden="true">
              <Heart size={24} aria-hidden="true" />
            </span>
            {friendRequests.length > 0 && <span className="sidebar-footer-tab-count" aria-hidden="true">{friendRequests.length > 99 ? '99+' : friendRequests.length}</span>}
          </span>
          <span className="sidebar-footer-tab-label">Verzoeken</span>
        </button>
      )}

      {isParent && (
        <button
          type="button"
          className={`sidebar-footer-tab${parentFooterActive ? ' active' : ''}`}
          aria-label={parentActivityBadge > 0 ? `Open ouderportaal, ${parentActivityBadge > 9 ? 'meer dan 9' : parentActivityBadge} nieuwe activiteiten` : 'Open ouderportaal'}
          aria-expanded={parentPortalPageVisible}
          onClick={() => {
            if (parentPortalPageVisible) {
              // When a child portal page is open, the footer action is a
              // navigation action: return to the portal overview.  Keep the
              // dashboard explicitly mounted; otherwise a stale close
              // transition can expose Chats instead of the overview.
              setShowParentDashboard?.(true);
              setParentPortalView('menu');
              return;
            }
            // Wissel vanuit Meer direct naar het Portaal. closeFooterPanels()
            // gebruikt voor sheets browser-history; dat liet de WebView eerst
            // naar Chats terugvallen voordat het Portaal werd gemount.
            if (moreFooterActive) {
              setMoreActionsMenuClosing(false);
              setMoreActionsMenuOpen(false);
              setParentPortalSheetClosing(false);
              setParentPortalView('menu');
              setShowParentDashboard?.(true);
              return;
            }
            closeFooterPanels();
            if (parentPortalSheetCloseTimeoutRef.current) {
              window.clearTimeout(parentPortalSheetCloseTimeoutRef.current);
              parentPortalSheetCloseTimeoutRef.current = null;
            }
            setParentPortalSheetClosing(false);
            setParentPortalView('menu');
            setActiveTab('chats');
            onOpenDashboard?.();
          }}
          title="Ouderportaal"
        >
          <span className="sidebar-footer-tab-wrap">
            <span className="sidebar-footer-tab-icon" aria-hidden="true">
              <ParentAndChild size={26} aria-hidden="true" />
            </span>
            {parentActivityBadge > 0 && <span className="sidebar-footer-tab-count" aria-hidden="true">{parentActivityBadge > 9 ? '9+' : parentActivityBadge}</span>}
          </span>
          <span className="sidebar-footer-tab-label">Portaal</span>
        </button>
      )}

      <div className="sidebar-footer-tab-slot" ref={moreActionsMenuRef}>
        <button
          type="button"
          className={`sidebar-footer-tab sidebar-footer-tab-profile${profileFooterActive ? ' active' : ''}`}
          aria-label={`Open profielinstellingen voor ${user.displayName || user.email?.split('@')[0] || 'gebruiker'}`}
          onClick={() => {
            if (settingsSheetVisible) {
              setShowAvatarBuilder?.(false);
              setProfileSheetClosing(false);
              setProfileTab?.('overview');
              return;
            }
            closeFooterPanels();
            onOpenProfile?.();
          }}
          title="Jij"
        >
          <span className="sidebar-footer-profile-avatar" aria-hidden="true">
            <UserAvatar photoURL={photoPreview || user.photoURL} displayName={user.displayName || user.email} className="sm" decorative />
          </span>
          <span className="sidebar-footer-tab-label">Jij</span>
        </button>
      </div>
    </div>
  );

  const renderConvActions = useCallback((conv, otherUid, onDone) => {
    const contact = contacts.find(c => c.uid === otherUid);
    const isParentBlocked = parentBlockedUids?.includes(otherUid);
    const isBlocked = (blockedContacts || []).some((blockedContact) => blockedContact.uid === otherUid);
    const isProtectedParentContact = !isParent && contact?.role === 'parent';
    const isPinned = pinnedContacts.includes(otherUid);
    const isMuted = mutedConversationIds.includes(conv.id);
    const handleViewContactFromActions = () => {
      if (!contact) return;
      onViewContact(contact, { preserveActiveConversation: true });
      onDone?.();
    };
    const handleOpenConversationFromActions = () => {
      onOpenConversation(conv);
      onDone?.();
    };
    const handleTogglePinFromConversationActions = () => {
      onTogglePin(otherUid);
      onDone?.();
    };
    const handleBlockContactFromConversationActions = () => {
      if (!contact) return;
      if (isBlocked) {
        onUnblockContact?.(contact.uid);
        return;
      }
      onBlockContact(contact);
    };
    const handleRemoveContactFromConversationActions = () => {
      if (!contact) return;
      onRemoveContact(contact.uid);
    };
    const handleClearConversationFromActions = () => {
      onClearConversation?.(conv);
    };
    const handleHardDeleteConversationFromActions = () => {
      onHardDeleteConversation?.(conv);
    };
    const handleToggleConversationMuteFromActions = () => {
      onToggleConversationMute?.(conv.id);
      onDone?.();
    };
    const handleMarkConversationUnreadFromActions = () => {
      onMarkConversationUnread?.(conv);
      onDone?.();
    };
    const handleLeaveGroupFromActions = () => {
      onLeaveGroup?.(conv);
      onDone?.();
    };
    return (
      <>
        {conv.isGroup && (
          <button type="button" role="menuitem" className="chat-header-menu-item"
            onClick={() => { onShowGroupInfo?.(conv); onDone?.(); }} title="Groepsinfo">
            <Users size={14} aria-hidden="true" />
            <span>Groepsinfo</span>
          </button>
        )}
        {!conv.isGroup && contact && (
          <button type="button" role="menuitem" className="chat-header-menu-item"
            onClick={handleViewContactFromActions} title="Profiel">
            <User size={14} aria-hidden="true" />
            <span>Profiel</span>
          </button>
        )}
        {!isParentBlocked && <>
          {!conv.isGroup && <button type="button" role="menuitem" className="chat-header-menu-item"
            onClick={handleOpenConversationFromActions} title="Bericht sturen">
            <Message size={14} aria-hidden="true" />
            <span>Bericht sturen</span>
          </button>}
          {!conv.isGroup && otherUid && (
            <button type="button" role="menuitem" className={`chat-header-menu-item${isPinned ? ' danger' : ''}`}
              onClick={handleTogglePinFromConversationActions} title={isPinned ? 'Losmaken' : 'Vastzetten'}>
              <Pin size={14} aria-hidden="true" />
              <span>{isPinned ? 'Losmaken' : 'Vastzetten'}</span>
            </button>
          )}
          <button
            type="button"
            role="menuitemcheckbox"
            aria-checked={isMuted}
            className={`chat-header-menu-item${isMuted ? ' danger' : ''}`}
            onClick={handleToggleConversationMuteFromActions}
            title={`Meldingen ${isMuted ? 'uit' : 'aan'}`}
          >
            {isMuted ? <BellOff size={14} aria-hidden="true" /> : <Bell size={14} aria-hidden="true" />}
            <span>Meldingen {isMuted ? 'uit' : 'aan'}</span>
          </button>
          {markConversationUnreadEnabled && (
            <button
              type="button"
              role="menuitem"
              className="chat-header-menu-item"
              onClick={handleMarkConversationUnreadFromActions}
              title="Markeren als ongelezen"
            >
              <Message size={14} aria-hidden="true" />
              <span>Markeren als ongelezen</span>
            </button>
          )}
          <button
            type="button"
            role="menuitem"
            className="chat-header-menu-item"
            onClick={() => { onEnterMessageSelectionForConversation?.(conv); onDone?.(); }}
            title="Berichten selecteren"
          >
            <List size={14} aria-hidden="true" />
            <span>Berichten selecteren</span>
          </button>
          {conv.isGroup && (
            <>
              <button
                type="button"
                role="menuitem"
                className="chat-header-menu-item"
                onClick={() => { onShowStarredForConversation?.(conv); onDone?.(); }}
                title="Berichten met ster"
              >
                <StarOutline size={14} aria-hidden="true" />
                <span>Berichten met ster</span>
              </button>
            </>
          )}
        </>}
        <div className="chat-header-menu-divider" />
        {conv.isGroup ? (
          <button
            type="button"
            role="menuitem"
            className="chat-header-menu-item danger"
            onClick={handleLeaveGroupFromActions}
            title="Groep verlaten"
          >
            <Logout size={14} aria-hidden="true" />
            <span>Groep verlaten</span>
          </button>
        ) : (
          <>
            <button
              type="button"
              role="menuitem"
              className="chat-header-menu-item danger"
              onClick={handleClearConversationFromActions}
              title="Chat wissen"
            >
              <XIcon size={14} aria-hidden="true" />
              <span>Chat wissen</span>
            </button>
            <button
              type="button"
              role="menuitem"
              className="chat-header-menu-item danger"
              onClick={handleHardDeleteConversationFromActions}
              title="Chat verwijderen"
            >
              <Trash2 size={14} aria-hidden="true" />
              <span>Chat verwijderen</span>
            </button>
            {contact && !isProtectedParentContact && (
              <button type="button" role="menuitem" className={`chat-header-menu-item${isBlocked ? '' : ' danger'}`}
                onClick={handleBlockContactFromConversationActions} title={isBlocked ? 'Deblokkeren' : 'Blokkeren'}>
                <Block size={14} aria-hidden="true" />
                <span>{isBlocked ? 'Deblokkeren' : 'Blokkeren'}</span>
              </button>
            )}
            {contact && !isProtectedParentContact && (
              <button type="button" role="menuitem" className="chat-header-menu-item danger"
                onClick={handleRemoveContactFromConversationActions} title="Contact verwijderen">
                <Trash2 size={14} aria-hidden="true" />
                <span>Contact verwijderen</span>
              </button>
            )}
          </>
        )}
      </>
    );
  }, [contacts, blockedContacts, parentBlockedUids, isParent, pinnedContacts, mutedConversationIds, onShowGroupInfo, onViewContact, onOpenConversation, onTogglePin, onToggleConversationMute, markConversationUnreadEnabled, onMarkConversationUnread, onEnterMessageSelectionForConversation, onShowStarredForConversation, onLeaveGroup, onClearConversation, onHardDeleteConversation, onBlockContact, onUnblockContact, onRemoveContact]);
  const footerClusterAriaLabel = footerClusterMode === 'settings'
    ? 'Instellingen'
    : footerClusterMode === 'add-contact'
      ? 'Nieuw contact'
      : footerClusterMode === 'new-chat'
        ? 'Nieuwe chat'
        : footerClusterMode === 'new-group'
          ? 'Nieuwe groep'
          : footerClusterMode === 'requests'
            ? 'Verzoeken'
            : footerClusterMode === 'parent-portal'
              ? 'Ouderportaal'
              : 'Meer acties';
  const footerClusterTitle = footerClusterMode === 'settings'
    ? (profileTab === 'overview' ? 'Instellingen' : activeProfileSection?.label || 'Instellingen')
    : footerClusterMode === 'add-contact'
      ? 'Nieuw contact'
      : footerClusterMode === 'new-chat'
        ? 'Nieuwe chat'
        : footerClusterMode === 'new-group'
          ? 'Nieuwe groep'
          : footerClusterMode === 'requests'
            ? 'Verzoeken'
            : footerClusterMode === 'parent-portal'
              ? 'Ouderportaal'
              : 'Meer opties';
  const selectedCallHistoryRows = callHistoryRows.filter((row, index) => (
    selectedCallHistoryIds.includes(getCallHistoryRowId(row.call, index))
  ));
  const toggleCallHistoryRow = (row, index) => {
    const rowId = getCallHistoryRowId(row.call, index);
    setSelectedCallHistoryIds((current) => (
      current.includes(rowId)
        ? current.filter((id) => id !== rowId)
        : [...current, rowId]
    ));
  };
  const closeCallHistorySelection = () => {
    setCallHistorySelectionMode(false);
    setSelectedCallHistoryIds([]);
  };
  const runCallHistoryDelete = async () => {
    const rows = callHistoryConfirm === 'all' ? callHistoryRows : selectedCallHistoryRows;
    if (!rows.length) {
      setCallHistoryConfirm(null);
      return;
    }
    const action = callHistoryConfirm === 'all' ? onClearCallHistory : onDeleteCallHistory;
    if (!action) {
      setCallHistoryActionError('Oproepgeschiedenis kon niet worden verwijderd.');
      return;
    }
    setCallHistoryActionPending(true);
    setCallHistoryActionError('');
    try {
      await action(rows);
      closeCallHistorySelection();
      setCallHistoryConfirm(null);
    } catch {
      setCallHistoryActionError('Oproepgeschiedenis kon niet worden verwijderd. Probeer het opnieuw.');
    } finally {
      setCallHistoryActionPending(false);
    }
  };
  const isMoreFooterCluster = footerClusterMode === 'more';
  const isSidebarPageMode = embeddedSettingsActive
    || parentPortalPageVisible
    || contactActionsPageVisible
    || conversationActionsPageVisible
    || moreActionsSheetVisible
    || newChatSheetVisible
    || shareContactPageVisible
    || addContactSheetVisible
    || newGroupSheetVisible
    || requestsSheetVisible;
  useEffect(() => {
    if (activeTab !== 'chats' || isSidebarPageMode || contextPanelVisible || selectionMode) setActionConversationId(null);
  }, [activeTab, isSidebarPageMode, contextPanelVisible, selectionMode]);
  const isLightFooterCluster = isMoreFooterCluster;
  const useDetachedFooterCluster = true;
  const footerClusterSheetClassName = isLightFooterCluster
    ? `sidebar-bottom-cluster-panel sidebar-bottom-cluster-panel--more${isMoreFooterCluster && moreActionsMenuClosing ? ' is-closing' : ''}`
    : `pulse-sheet pulse-sheet--sidebar-actions sidebar-bottom-cluster-sheet${footerClusterMode ? ` sidebar-bottom-cluster-sheet--${footerClusterMode}` : ''}${useDetachedFooterCluster ? ' sidebar-bottom-cluster-sheet--detached-footer' : ''}${footerClusterMode === 'settings' && profileSheetClosing ? ' is-closing' : ''}${footerClusterMode === 'add-contact' && addContactSheetClosing ? ' is-closing' : ''}${footerClusterMode === 'new-chat' && newChatSheetClosing ? ' is-closing' : ''}${footerClusterMode === 'new-group' && newGroupSheetClosing ? ' is-closing' : ''}${footerClusterMode === 'requests' && requestsSheetClosing ? ' is-closing' : ''}${footerClusterMode === 'parent-portal' && parentPortalSheetClosing ? ' is-closing' : ''}`;
  const dismissFooterCluster = footerClusterMode === 'settings'
    ? dismissProfileOverviewSheet
    : footerClusterMode === 'add-contact'
      ? dismissAddContactSheet
      : footerClusterMode === 'new-chat'
        ? dismissNewChatSheet
        : footerClusterMode === 'new-group'
        ? dismissNewGroupSheet
        : footerClusterMode === 'requests'
          ? dismissRequestsSheet
          : footerClusterMode === 'parent-portal'
            ? dismissParentPortalSheet
            : dismissMoreActionsSheet;

  return (
    <aside className={`sidebar${isPhoneDisplay ? ' sidebar--phone' : ''}${!isSidebarPageMode ? ' sidebar--light-home' : ''}${chatsFooterActive && !isSidebarPageMode && !contextPanelVisible && !footerClusterMode ? ' sidebar--chats-glass' : ''}${moreActionsMenuOpen ? ' sidebar--more-actions-open' : ''}${isSidebarPageMode ? ' sidebar--settings-open' : ''}`} ref={sidebarRef} onClick={() => { setConvMenu(null); setContactMenu(null); }}>
      {actionConversation && activeTab === 'chats' && !isSidebarPageMode && !contextPanelVisible && (
        <div className="conversation-action-backdrop" aria-hidden="true" onClick={() => setActionConversationId(null)} />
      )}
      {!isSidebarPageMode && (
        <>
          {/* Header */}
          <div className={`sidebar-header${sidebarSearchOpen ? ' sidebar-header--search-open' : ''}${sidebarSearchOpen && activeTab === 'contacts' ? ' sidebar-header--contacts-search' : ''}`} ref={sidebarHeaderRef}>
            <div className="sidebar-top">
              <PulseLogo size={50} textSize={26} color="var(--pulse-home-logo-color, #241b45)" />
              <div className="sidebar-header-actions">
                <button
                  type="button"
                  className="sidebar-search-trigger"
                  aria-label={activeTab === 'chats'
                    ? 'Zoeken in gesprekken openen'
                    : activeTab === 'calls' && !showCallContacts
                      ? 'Zoeken in oproepen openen'
                      : 'Zoeken in contacten openen'}
                  aria-expanded={sidebarSearchOpen}
                  onClick={() => setSidebarSearchOpen(true)}
                >
                  <Search size={20} aria-hidden="true" />
                </button>
                <button
                  type="button"
                  className="sidebar-header-tab sidebar-header-more active"
                  aria-label="Meer acties"
                  aria-expanded={moreActionsSheetVisible}
                  title="Meer acties"
                  onClick={() => {
                    closeFooterPanels();
                    if (moreActionsCloseTimeoutRef.current) {
                      window.clearTimeout(moreActionsCloseTimeoutRef.current);
                      moreActionsCloseTimeoutRef.current = null;
                    }
                    setMoreActionsMenuClosing(false);
                    setMoreActionsMenuOpen(true);
                  }}
                >
                  <Plus size={22} aria-hidden="true" />
                </button>
              </div>
              {sidebarSearchOpen && (
                <div className="sidebar-search-window" role="search">
                  <Search size={19} aria-hidden="true" />
                  <input
                    autoFocus
                    aria-label={activeTab === 'chats'
                      ? 'Zoeken in gesprekken'
                      : activeTab === 'calls' && !showCallContacts
                        ? 'Zoeken in oproepen'
                        : 'Zoeken in contacten'}
                    placeholder="Zoeken"
                    value={searchQuery}
                    onChange={(event) => setSearchQuery(event.target.value)}
                  />
                  <button
                    type="button"
                    className="sidebar-search-window-close"
                    aria-label="Zoekvenster sluiten"
                    title="Zoeken sluiten"
                    onClick={() => {
                      setSearchQuery('');
                      setSidebarSearchOpen(false);
                    }}
                  >
                    <XIcon size={20} aria-hidden="true" />
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* Filters */}
          {activeTab === 'chats' && (
            <div className="chat-filters" role="group" aria-label="Chatfilters">
              {['all', 'ongelezen', 'familie', 'vrienden'].map(f => (
                <button key={f} className={`chat-filter-chip${chatFilter === f ? ' active' : ''}`}
                  type="button"
                  aria-pressed={chatFilter === f}
                  onClick={(event) => { setChatFilter(f); setSelectedGroupId(null); revealChatFilter(event.currentTarget); }}>
                  {f === 'all' ? 'Alles' : f.charAt(0).toUpperCase() + f.slice(1)}
                </button>
              ))}
              <button
                type="button"
                className={`chat-filter-chip${chatFilter === 'groepen' ? ' active' : ''}`}
                aria-pressed={chatFilter === 'groepen'}
                onClick={(event) => { setChatFilter('groepen'); setSelectedGroupId(null); revealChatFilter(event.currentTarget); }}
              >
                Groepen {groupConversationCount}
              </button>
            </div>
          )}

          {/* Chats tab */}
          {activeTab === 'chats' && (
            <>
              {selectionMode && (
                <div className="calls-history-heading"><div className="calls-history-selection-bar" role="status" aria-live="polite">
                    <button type="button" className="calls-history-selection-close" onClick={onCancelConversationSelection} aria-label="Selectie sluiten">
                      <XIcon size={23} aria-hidden="true" />
                    </button>
                    <strong>{selectedConversationIds.length} geselecteerd</strong>
                    <button
                      type="button"
                      className="calls-history-selection-delete"
                      onClick={onDeleteSelectedConversations}
                      disabled={selectedConversationIds.length === 0}
                      aria-label="Geselecteerde chats verwijderen"
                    >
                      <Trash2 size={21} aria-hidden="true" />
                    </button>
                  </div></div>
              )}
              <ConversationList
                conversations={conversations}
                activeConv={activeConv}
                loadingConvs={loadingConvs}
                searchQuery={searchQuery}
                chatFilter={chatFilter}
                selectedGroupId={selectedGroupId}
                convLabels={convLabels}
                pinnedContacts={pinnedContacts}
                unreadCounts={unreadCounts}
                incomingUnreadCounts={incomingUnreadCounts}
                manuallyUnreadConversationIds={manuallyUnreadConversationIds}
                typingByConv={typingByConv}
                draftPreviews={draftPreviews}
                onlineUsers={onlineUsers}
                inactiveUsers={inactiveUsers}
                currentUid={user.uid}
                selectionMode={selectionMode}
                selectedConversationIds={selectedConversationIds}
                minimizedNativeCall={minimizedNativeCall}
                onToggleSelectConversation={onToggleConversationSelection}
                onCallBack={(conv, otherUid, mediaType) => {
                  if (!otherUid) return;
                  const contact = contacts.find((candidate) => candidate.uid === otherUid);
                  const callTarget = contact || {
                    uid: otherUid,
                    displayName: conv.name,
                    photoURL: conv.photoURL || '',
                  };
                  if (mediaType === 'video') onStartVideoCall?.(callTarget);
                  else onStartAudioCall?.(callTarget);
                }}
                getConvName={getConvName}
                getOtherUid={getOtherUid}
                getConvPhoto={getConvPhoto}
                onOpen={(conv) => { setActionConversationId(null); handleOpenConversation(conv); }}
                actionConversationId={actionConversationId}
                onSelectConversationActions={setActionConversationId}
                setLabelMenuConvId={setLabelMenuConvId}
              />
            </>
          )}

          {/* Contacten tab */}
          {activeTab === 'contacts' && (
            <div className="conv-list contacts-conv-list">
              {contacts.length === 0 && friendRequests.length === 0 && sentFriendRequests.length === 0 && (
                <div className="empty-convs">
                  <p>Nog geen contacten.</p>
                  <p>Voeg iemand toe via e-mailadres.</p>
                </div>
              )}

              {filteredContacts.map(contact => (
                <div key={contact.uid} className="sidebar-contact-card" aria-label={`Contact ${getContactDisplayName(contact)}${contact.email ? `, ${contact.email}` : ''}`}>
                  <div
                    className="sidebar-contact-row sidebar-contact-row--openable"
                    role="button"
                    tabIndex={0}
                    onClick={() => onStartChat?.(contact)}
                    onKeyDown={(event) => {
                      if (event.key !== 'Enter' && event.key !== ' ') return;
                      event.preventDefault();
                      onStartChat?.(contact);
                    }}
                  >
                    <div className="avatar-wrap" aria-hidden="true">
                      <UserAvatar photoURL={contact.photoURL} displayName={contact.displayName} decorative />
                      {onlineUsers.has(contact.uid) && <span className={`online-dot${inactiveUsers.has(contact.uid) ? ' inactive' : ''}`} aria-hidden="true" />}
                    </div>
                    <div className="conv-info" style={{ flex: 1, minWidth: 0 }} aria-hidden="true">
                      <div className="conv-name">{getContactDisplayName(contact)}</div>
                      <div className="conv-preview">{contact.email}</div>
                    </div>
                    <div
                      style={{ position: 'relative' }}
                    >
                      <button
                        type="button"
                        className="icon-btn sidebar-item-actions-btn"
                        aria-label={`Meer acties voor ${getContactDisplayName(contact)}`}
                        data-sidebar-actions-trigger
                        onClick={(e) => { e.stopPropagation(); openContactProfile(contact); }}
                        title="Meer acties"
                        style={parentBlockedUids?.includes(contact.uid) ? { color: 'var(--danger, #ef4444)' } : undefined}
                      >
                        <MoreHoriz size={18} aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                </div>
              ))}

              {contacts.length > 0 && normalizedSearch && filteredContacts.length === 0 && (
                <div className="empty-convs" role="status" aria-live="polite">
                  <p>Geen contacten gevonden.</p>
                  <p>Er zijn geen resultaten voor "{searchQuery}".</p>
                </div>
              )}

            </div>
          )}

          {/* Bellen tab */}
          {activeTab === 'calls' && !showCallContacts && (
            <div className="conv-list calls-history-list" aria-label="Recente oproepen">
              <div className="calls-history-heading">
                {callHistorySelectionMode ? (
                  <div className="calls-history-selection-bar" role="status" aria-live="polite">
                    <button type="button" className="calls-history-selection-close" onClick={closeCallHistorySelection} aria-label="Selecteren stoppen">
                      <XIcon size={23} aria-hidden="true" />
                    </button>
                    <strong>{selectedCallHistoryIds.length} geselecteerd</strong>
                    <button
                      type="button"
                      className="calls-history-selection-delete"
                      onClick={() => setCallHistoryConfirm('selected')}
                      disabled={selectedCallHistoryIds.length === 0}
                      aria-label="Geselecteerde oproepen verwijderen"
                    >
                      <Trash2 size={21} aria-hidden="true" />
                    </button>
                  </div>
                ) : (
                  <>
                    <div>
                      <h2>Oproepen</h2>
                      <span>Recent</span>
                    </div>
                    <div className="calls-history-heading-actions">
                      <button
                        type="button"
                        className="calls-new-call-btn"
                        onClick={() => { setSearchQuery(''); setShowCallContacts(true); }}
                        aria-label="Nieuwe oproep"
                        title="Nieuwe oproep"
                      >
                        <Plus size={18} aria-hidden="true" />
                        <Phone size={19} aria-hidden="true" />
                      </button>
                      <div ref={callHistoryMenuRef} className="calls-history-menu-wrap">
                        <button
                          type="button"
                          className="calls-history-menu-trigger"
                          aria-label="Meer opties voor oproepen"
                          aria-expanded={callHistoryMenuOpen}
                          onClick={() => setCallHistoryMenuOpen((open) => !open)}
                        >
                          <MoreHoriz size={24} aria-hidden="true" />
                        </button>
                        {callHistoryMenuOpen && (
                          <div className="calls-history-menu" role="menu" aria-label="Oproepopties">
                            <button type="button" role="menuitem" onClick={() => {
                              setCallHistoryMenuOpen(false);
                              setCallHistorySelectionMode(true);
                            }}>
                              <Check size={19} aria-hidden="true" />
                              <span>Gesprekken selecteren</span>
                            </button>
                            <button type="button" role="menuitem" className="is-danger" onClick={() => {
                              setCallHistoryMenuOpen(false);
                              setCallHistoryConfirm('all');
                            }}>
                              <Trash2 size={19} aria-hidden="true" />
                              <span>Belgeschiedenis wissen</span>
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  </>
                )}
              </div>

              {callHistoryLoading && callHistoryRows.length === 0 && (
                <div className="calls-history-state" role="status">Oproepen laden...</div>
              )}
              {callHistoryError && callHistoryRows.length === 0 && (
                <div className="calls-history-state calls-history-state--error" role="alert">
                  <span>{callHistoryError}</span>
                  <button type="button" onClick={() => onRefreshCallHistory?.()}>Opnieuw proberen</button>
                </div>
              )}
              {!callHistoryLoading && !callHistoryError && callHistoryRows.length === 0 && (
                <div className="calls-history-state">
                  <strong>{normalizedSearch ? 'Geen oproepen gevonden' : 'Nog geen oproepen'}</strong>
                  {normalizedSearch && <span>Probeer een andere zoekopdracht.</span>}
                </div>
              )}

              <div className="calls-history-rows" role="list">
                {callHistoryRows.map((row, index) => {
                  const { Icon } = row.appearance;
                  const isVideo = !!row.call.isVideo || row.call.mediaType === 'video';
                  const blocked = !row.peerUid
                    || parentBlockedUids?.includes(row.peerUid)
                    || (blockedContacts || []).some((blockedContact) => blockedContact.uid === row.peerUid);
                  const callingAvailable = isVideo ? videoCallingAvailable : nativeAudioCallingAvailable;
                  const callDisabled = !callingAvailable || callLaunchPending || blocked;
                  const startCallFromHistory = () => {
                    if (callDisabled || !row.target) return;
                    if (isVideo) onStartVideoCall?.(row.target);
                    else onStartAudioCall?.(row.target);
                  };
                  return (
                    <div
                      key={getCallHistoryRowId(row.call, index)}
                      className={`calls-history-row${callDisabled ? ' is-disabled' : ' is-callable'}`}
                      role="listitem"
                    >
                      {callHistorySelectionMode && (
                        <button
                          type="button"
                          className={`calls-history-select-toggle${selectedCallHistoryIds.includes(getCallHistoryRowId(row.call, index)) ? ' is-selected' : ''}`}
                          aria-label={`${selectedCallHistoryIds.includes(getCallHistoryRowId(row.call, index)) ? 'Deselecteer' : 'Selecteer'} ${row.name}`}
                          aria-pressed={selectedCallHistoryIds.includes(getCallHistoryRowId(row.call, index))}
                          onClick={() => toggleCallHistoryRow(row, index)}
                        >
                          {selectedCallHistoryIds.includes(getCallHistoryRowId(row.call, index)) && <Check size={16} aria-hidden="true" />}
                        </button>
                      )}
                      <button
                        type="button"
                        className="calls-history-row-main"
                        disabled={callDisabled}
                        onClick={callHistorySelectionMode ? () => toggleCallHistoryRow(row, index) : startCallFromHistory}
                        aria-label={`${isVideo ? 'Videobel' : 'Bel'} ${row.name}`}
                      >
                        <UserAvatar photoURL={row.photoURL} displayName={row.name} decorative />
                        <div className="calls-history-row-copy">
                          <div className="calls-history-row-title">
                            <span>{row.name}</span>
                            <time dateTime={row.call.createdAt || undefined}>{row.time}</time>
                          </div>
                          <div className={`calls-history-row-meta${row.appearance.negative ? ' calls-history-row-meta--negative' : ''}`}>
                            <Icon size={17} aria-hidden="true" />
                            <span>{row.appearance.label}{row.duration ? ` · ${row.duration}` : ''}</span>
                          </div>
                        </div>
                      </button>
                      {!callHistorySelectionMode && <button
                        type="button"
                        className="calls-history-call-btn"
                        aria-label={`${isVideo ? 'Videobel' : 'Bel'} ${row.name}`}
                        title={callingAvailable ? `${isVideo ? 'Videobel' : 'Bel'} ${row.name}` : `${isVideo ? 'Videobellen' : 'Bellen'} is niet beschikbaar op dit apparaat`}
                        disabled={callDisabled}
                        onClick={startCallFromHistory}
                      >
                        {isVideo
                          ? <Video size={19} aria-hidden="true" />
                          : <Phone size={19} aria-hidden="true" />}
                      </button>
                      }
                    </div>
                  );
                })}
              </div>
              {callHistoryActionError && (
                <div className="calls-history-action-error" role="alert">{callHistoryActionError}</div>
              )}
              {callHistoryConfirm && (
                <PulseConfirmSheet
                  title={callHistoryConfirm === 'all' ? 'Belgeschiedenis wissen?' : `${selectedCallHistoryIds.length} gesprekken verwijderen?`}
                  description={callHistoryConfirm === 'all'
                    ? 'Je belgeschiedenis wordt definitief verwijderd.'
                    : 'De geselecteerde gesprekken worden definitief verwijderd.'}
                  onClose={() => !callHistoryActionPending && setCallHistoryConfirm(null)}
                  tone="error"
                  actions={[
                    {
                      label: 'Wissen',
                      pendingLabel: 'Bezig...',
                      tone: 'danger',
                      icon: Trash2,
                      onSelect: runCallHistoryDelete,
                      disabled: callHistoryActionPending,
                    },
                  ]}
                />
              )}
            </div>
          )}

          {activeTab === 'calls' && showCallContacts && (
            <div className="conv-list contacts-conv-list calls-contact-list" aria-label="Contacten om te bellen">
              <div className="calls-history-heading calls-contact-picker-heading">
                <button
                  type="button"
                  className="calls-contact-picker-back"
                  aria-label="Terug naar recente oproepen"
                  onClick={() => { setSearchQuery(''); setShowCallContacts(false); }}
                >
                  <PulseBackArrow size={24} aria-hidden="true" />
                </button>
                <div>
                  <h2>Nieuwe oproep</h2>
                  <span>Kies een contact</span>
                </div>
              </div>
              {filteredContacts.map((contact) => {
                const contactName = getContactDisplayName(contact);
                const blocked = parentBlockedUids?.includes(contact.uid)
                  || (blockedContacts || []).some((blockedContact) => blockedContact.uid === contact.uid);
                const audioCallDisabled = !nativeAudioCallingAvailable || callLaunchPending || blocked;
                const videoCallDisabled = !videoCallingAvailable || callLaunchPending || blocked;
                return (
                  <div key={contact.uid} className="sidebar-contact-card sidebar-contact-card--call-log">
                    <div className="sidebar-contact-row sidebar-contact-row--call-log">
                      <div className="avatar-wrap" aria-hidden="true">
                        <UserAvatar photoURL={contact.photoURL} displayName={contact.displayName} decorative />
                        {onlineUsers.has(contact.uid) && <span className={`online-dot${inactiveUsers.has(contact.uid) ? ' inactive' : ''}`} aria-hidden="true" />}
                      </div>
                      <div className="conv-info call-log-picker-copy">
                        <div className="conv-name">{contactName}</div>
                        <div className="conv-preview">{contact.email}</div>
                      </div>
                      <div className="calls-contact-actions">
                        <PulseIconButton
                          Icon={Phone}
                          variant="video"
                          className="calls-contact-call-btn"
                          label={`Bel ${contactName}`}
                          title={nativeAudioCallingAvailable ? `Bel ${contactName}` : 'Bellen is alleen beschikbaar in de Pulse-app'}
                          disabled={audioCallDisabled}
                          onClick={() => onStartAudioCall?.(contact)}
                        />
                        <PulseIconButton
                          Icon={Video}
                          variant="video"
                          className="calls-contact-video-btn"
                          label={`Videobel ${contactName}`}
                          title={videoCallingAvailable ? `Videobel ${contactName}` : 'Videobellen is alleen beschikbaar in de Pulse-app'}
                          disabled={videoCallDisabled}
                          onClick={() => onStartVideoCall?.(contact)}
                        />
                      </div>
                    </div>
                  </div>
                );
              })}
              {contacts.length === 0 && (
                <div className="empty-convs">
                  <p>Nog geen contacten.</p>
                  <p>Voeg iemand toe om te kunnen bellen.</p>
                </div>
              )}
              {contacts.length > 0 && normalizedSearch && filteredContacts.length === 0 && (
                <div className="empty-convs" role="status" aria-live="polite">
                  <p>Geen contacten gevonden.</p>
                </div>
              )}
            </div>
          )}
        </>
      )}

      {convMenu && (() => {
        const { conv, otherUid } = convMenu;
        return (
          <div
            role="menu"
            aria-label={`Acties voor ${conv.name}`}
            data-sidebar-actions-menu
            onClick={e => e.stopPropagation()}
            className="chat-header-menu"
            style={{
              position: 'fixed', zIndex: 3000,
              top: convMenu.top, left: convMenu.left,
              minWidth: 160, gap: 2,
            }}
          >
            {renderConvActions(conv, otherUid, () => setConvMenu(null))}
          </div>
        );
      })()}

      {settingsProfilePageVisible && !showAvatarBuilder ? renderSettingsOverviewSheet() : null}
      {showAvatarBuilder && settingsSheetVisible && (
        <ProfilePageShell
          panelRef={profilePanelRef}
          scrollContent
          className="chat-side-panel contact-profile-panel settings-profile-page avatar-builder-page"
          titleId="avatar-builder-title"
          title="Avatar maken"
          description="Maak en bewerk je profielavatar."
          onBack={() => setShowAvatarBuilder?.(false)}
          backLabel="Terug naar instellingen"
        >
          <AvatarBuilder uid={user.uid} currentOptions={avatarOptions} onSave={onAvatarSaved} />
        </ProfilePageShell>
      )}
      {moreActionsSheetVisible ? renderMoreActionsPage() : null}
      {newChatSheetVisible ? renderNewChatPage() : null}
      {shareContactPageVisible ? renderShareContactPage() : null}
      {addContactSheetVisible ? renderAddContactPage() : null}
      {newGroupSheetVisible ? renderNewGroupPage() : null}
      {requestsSheetVisible ? renderRequestsPage() : null}
      {accountProfilePageVisible ? renderSettingsAccountSheet() : null}
      {historyProfilePageVisible && isParent ? renderSettingsHistorySheet() : null}
      {stylingProfilePageVisible ? renderSettingsStylingSheet() : null}
      {blockedProfilePageVisible ? renderSettingsBlockedSheet() : null}
      {notificationsProfilePageVisible ? renderSettingsNotificationsSheet() : null}
      {accessibilityProfilePageVisible ? renderSettingsAccessibilitySheet() : null}
      {unblockConfirmContact && (
        <PulseConfirmSheet
          title={`Wilt u ${unblockConfirmContact.displayName || unblockConfirmContact.email} deblokkeren?`}
          onClose={() => setUnblockConfirmContact(null)}
          tone="success"
          actions={[{
            label: 'Deblokkeren',
            pendingLabel: 'Deblokkeren…',
            tone: 'primary',
            onSelect: async () => {
              await onUnblockContact?.(unblockConfirmContact.uid);
              setUnblockConfirmContact(null);
            },
          }]}
        />
      )}
      {parentPortalPageVisible ? (
        <ParentDashboard
          user={user}
          panelRef={parentPortalPanelRef}
          parentActivityBadge={parentActivityBadge}
          onActivitiesViewed={onParentActivitiesViewed}
          onClose={dismissParentPortalSheet}
          embeddedPortalView={parentPortalView}
          onEmbeddedPortalViewChange={setParentPortalView}
        />
      ) : null}
      {contactActionsPageVisible && !shareContactPageVisible && !showChatSearch ? renderContactActionsPage() : null}
      {conversationActionsPageVisible ? renderConversationActionsPage() : null}

      {footerClusterMode ? (
        <div
          className={`sidebar-bottom-cluster-backdrop${footerClusterMode ? ` sidebar-bottom-cluster-backdrop--${footerClusterMode}` : ''}${footerClusterMode === 'more' && moreActionsMenuClosing ? ' is-closing' : ''}${footerClusterMode === 'settings' && profileSheetClosing ? ' is-closing' : ''}${footerClusterMode === 'add-contact' && addContactSheetClosing ? ' is-closing' : ''}${footerClusterMode === 'new-chat' && newChatSheetClosing ? ' is-closing' : ''}${footerClusterMode === 'new-group' && newGroupSheetClosing ? ' is-closing' : ''}${footerClusterMode === 'requests' && requestsSheetClosing ? ' is-closing' : ''}${footerClusterMode === 'parent-portal' && parentPortalSheetClosing ? ' is-closing' : ''}`}
          onClick={dismissFooterCluster}
        >
          <div
            className={`sidebar-bottom-cluster${useDetachedFooterCluster ? ' sidebar-bottom-cluster--detached-footer' : ''}${footerClusterMode === 'settings' ? ' sidebar-bottom-cluster--settings-screen' : ''}${footerClusterMode === 'more' && moreActionsMenuClosing ? ' is-closing' : ''}${footerClusterMode === 'settings' && profileSheetClosing ? ' is-closing' : ''}${footerClusterMode === 'add-contact' && addContactSheetClosing ? ' is-closing' : ''}${footerClusterMode === 'new-chat' && newChatSheetClosing ? ' is-closing' : ''}${footerClusterMode === 'new-group' && newGroupSheetClosing ? ' is-closing' : ''}${footerClusterMode === 'requests' && requestsSheetClosing ? ' is-closing' : ''}${footerClusterMode === 'parent-portal' && parentPortalSheetClosing ? ' is-closing' : ''}`}
            data-sidebar-actions-menu
            onClick={(e) => e.stopPropagation()}
          >
            <div
              className={footerClusterSheetClassName}
              role="menu"
              aria-label={footerClusterAriaLabel}
            >
              <div className="pulse-sheet-handle" aria-hidden="true" />
              <div className={`pulse-sheet-header pulse-sheet-header--sidebar-actions${footerClusterMode === 'settings' ? ' pulse-sheet-header--settings-screen' : ''}${footerClusterMode === 'settings' && profileTab === 'overview' ? ' pulse-sheet-header--settings-overview' : ''}${(footerClusterMode === 'parent-portal' && parentPortalView !== 'menu') || (footerClusterMode === 'settings' && profileTab !== 'overview') ? ' has-back-button' : ''}`}>
                {footerClusterMode === 'parent-portal' && parentPortalView !== 'menu' && (
                  <button
                    type="button"
                    className="pulse-sheet-close pulse-sheet-close--sidebar-actions pulse-sheet-back-btn"
                    aria-label="Terug naar ouderportaal"
                    title="Terug"
                    onClick={() => setParentPortalView('menu')}
                  >
                    <PulseBackArrow size={24} aria-hidden="true" />
                  </button>
                )}
                {footerClusterMode === 'settings' && profileTab !== 'overview' && (
                  <button
                    type="button"
                    className="pulse-sheet-close pulse-sheet-close--sidebar-actions pulse-sheet-back-btn profile-modal-back"
                    aria-label="Terug naar instellingen"
                    title="Terug"
                    onClick={() => setProfileTab?.('overview')}
                  >
                    <PulseBackArrow size={24} aria-hidden="true" />
                  </button>
                )}
                {!(footerClusterMode === 'settings' && profileTab === 'overview') && !isLightFooterCluster && (
                  <>
                    <div className={`pulse-sheet-title pulse-sheet-title--sidebar-actions${footerClusterMode === 'settings' ? ' profile-modal-header-title' : ''}`}>
                      {footerClusterTitle}
            </div>
            <button
                      type="button"
                      className={`pulse-sheet-close pulse-sheet-close--sidebar-actions${footerClusterMode === 'settings' ? ' profile-modal-close pulse-sheet-close--settings' : ''}`}
                      aria-label="Sluiten"
                      onClick={dismissFooterCluster}
                    >
                      <XIcon size={20} aria-hidden="true" />
                    </button>
                  </>
                )}
              </div>
              {footerClusterMode === 'settings' ? (
                <div className="profile-modal-body">
                  <div className="profile-content">
                    {profileTab === 'overview' ? (
                      renderSettingsOverviewSheet()
                    ) : profileTab === 'account' ? (
                    <div className="profile-account-scroll">
                      <div className="profile-account-view">
                        <div className="profile-account-card">
                          <div className="profile-account-intro">
                            <h4 className="profile-account-title">Mijn account</h4>
                            <p className="profile-account-subcopy">
                              Werk je naam, avatar en wachtwoord bij in dezelfde compacte Pulse sheet-stijl.
                            </p>
                          </div>
                          <div className="profile-account-hero">
                            <div className="profile-account-hero-stack">
                              <div className="profile-photo-wrap profile-photo-wrap--account">
                                {photoPreview
                                  ? <img src={photoPreview} alt="avatar" className="profile-avatar-big" style={{ objectFit: 'cover' }} loading="lazy" onError={() => { setPhotoPreview?.(null); localStorage.removeItem(`pulse_photo_${user.uid}`); }} />
                                  : <div className="profile-avatar-big">{getInitials(user.displayName || user.email)}</div>
                                }
                                <button
                                  type="button"
                                  className="profile-account-avatar-camera"
                                  aria-label="Profielfoto wijzigen"
                                  title="Profielfoto wijzigen"
                                  onClick={() => photoInputRef?.current?.click()}
                                >
                                  <Camera size={15} aria-hidden="true" />
                                </button>
                              </div>
                              <button type="button" className="profile-account-avatar-btn" onClick={() => setShowAvatarBuilder?.(true)}>
                                🎨 Avatar maken
                              </button>
                            </div>
                            <input ref={photoInputRef} type="file" accept="image/*" style={{ display: 'none' }} onChange={handlePhotoChange} />
                          </div>
                          <div className="profile-account-form">
                            <div className="form-group">
                              <label className="form-label">Weergavenaam</label>
                              <input className="form-input" placeholder="Jouw naam" value={newName} onChange={(e) => setNewName?.(e.target.value)} />
                            </div>
                            {isChildAccount && (
                              <div className="form-group profile-account-section">
                                <label className="form-label">Gebruikersnaam</label>
                                <input
                                  className="form-input"
                                  value={newUsername}
                                  readOnly
                                  disabled
                                  aria-readonly="true"
                                  style={{ opacity: 0.72, cursor: 'not-allowed' }}
                                />
                                <div className="profile-account-helper">
                                  Deze loginnaam is ingesteld door je ouder en kan alleen in het ouderportaal worden gewijzigd.
                                </div>
                              </div>
                            )}
                            {isParent && (
                              <div className="form-group profile-account-section">
                                <label className="form-label">E-mailadres</label>
                                <input className="form-input profile-account-input-disabled" type="email" value={user.email} disabled />
                              </div>
                            )}
                            {!user.email?.endsWith('@pulse.internal') && (
                              <div className="profile-account-section">
                                <label className="form-label profile-account-password-label">Wachtwoord wijzigen</label>
                                <div className="form-group">
                                  <div style={{ position: 'relative' }}>
                                    <input
                                      className="form-input"
                                      type={showNewPassword ? 'text' : 'password'}
                                      placeholder="Nieuw wachtwoord"
                                      aria-label="Nieuw wachtwoord"
                                      value={newPassword}
                                      onChange={(e) => setNewPassword?.(e.target.value)}
                                      style={{ paddingRight: '42px' }}
                                    />
                                    <button
                                      type="button"
                                      aria-label={showNewPassword ? 'Wachtwoord verbergen' : 'Wachtwoord tonen'}
                                      onClick={() => setShowNewPassword?.((prev) => !prev)}
                                      style={{ position: 'absolute', right: '12px', top: '50%', transform: 'translateY(-50%)', background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text3)', padding: 0 }}
                                    >
                                      {showNewPassword ? <EyeOff size={18} /> : <EyeOn size={18} />}
                                    </button>
                                  </div>
                                </div>
                                <div className="form-group">
                                  <input
                                    className="form-input"
                                    type={showNewPassword ? 'text' : 'password'}
                                    placeholder="Bevestig wachtwoord"
                                    aria-label="Bevestig wachtwoord"
                                    value={confirmPassword}
                                    onChange={(e) => setConfirmPassword?.(e.target.value)}
                                  />
                                </div>
                                <button type="button" className="btn-secondary" style={{ width: '100%' }} disabled={passwordLoading || !newPassword} onClick={() => changePassword?.()}>
                                  {passwordLoading ? 'Bezig…' : 'Wachtwoord wijzigen'}
                                </button>
                                {passwordMsg && <div style={{ fontSize: '12px', marginTop: '6px', color: passwordMsg.startsWith('Fout') ? 'var(--danger)' : 'var(--success)' }}>{passwordMsg}</div>}
                              </div>
                            )}
                            <div className="profile-account-section profile-account-save">
                              {profileMsg && <div style={{ fontSize: '12px', marginBottom: '10px', color: profileMsg.startsWith('Fout') ? 'var(--danger)' : 'var(--success)' }}>{profileMsg}</div>}
                              <button type="button" className="btn-primary" style={{ width: '100%' }} disabled={profileLoading} onClick={() => saveProfile?.()}>
                                {profileLoading ? 'Opslaan…' : 'Opslaan →'}
                              </button>
                            </div>
                          </div>
                        </div>
                        {isParent && (
                          <div className="profile-danger-card">
                            <div className="profile-danger-title">Account verwijderen</div>
                            <p className="profile-danger-copy">
                              Als je je account verwijdert worden al je chats, berichten en gegevens permanent verwijderd.
                            </p>
                            <button
                              type="button"
                              className="btn-danger profile-danger-btn"
                              onClick={() => handleDeleteAccount?.()}
                            >
                              <span className="profile-danger-btn-icon" aria-hidden="true"><Trash2 size={16} /></span>
                              <span className="profile-danger-btn-label">Account definitief verwijderen</span>
                              <span className="profile-danger-btn-spacer" aria-hidden="true" />
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                    ) : profileTab === 'geschiedenis' && isParent ? (
                    <div className="profile-account-scroll">
                      <div className="profile-settings-subview">
                        <div className="profile-settings-section-card">
                          <div className="profile-settings-subhero">
                            <h4 className="profile-settings-subtitle">Privacy</h4>
                            <p className="profile-settings-subcopy">
                              Beheer per account hoe lang chatgeschiedenis, belgeschiedenis en videobelgeschiedenis worden bewaard. Zonder wijziging blijft de standaard op 30 dagen.
                            </p>
                          </div>

                          <div className="profile-settings-card-grid">
                            <div className="profile-settings-light-card">
                              <div className="profile-settings-light-card-title">Ouderaccount</div>
                              {historySettingRows.map((row) => (
                                <div key={`parent-${row.key}`} className="profile-settings-field-stack">
                                  <div className="profile-settings-field-label">{row.label}</div>
                                  <SidebarHistorySelect
                                    ariaLabel={`${row.label} ouderaccount`}
                                    value={historyRules?.[row.key] ?? 30}
                                    options={HISTORY_RETENTION_OPTIONS}
                                    onChange={(nextValue) => setHistoryRules?.((prev) => ({ ...normalizeHistoryRules(prev), [row.key]: Number(nextValue) }))}
                                    disabled={historySettingsLoading || historySettingsSavingTarget === 'parent'}
                                    style={historySelectStyle}
                                  />
                                </div>
                              ))}
                              <button type="button" className="btn-primary" onClick={() => saveHistorySettings?.()} disabled={historySettingsLoading || historySettingsSavingTarget === 'parent'}>
                                {historySettingsSavingTarget === 'parent' ? 'Opslaan…' : 'Opslaan'}
                              </button>
                            </div>

                            <div className="profile-settings-light-card">
                              <div className="profile-settings-light-card-title">Kindaccount</div>
                              <SidebarHistorySelect
                                ariaLabel="Kies kindaccount"
                                value={selectedHistoryChildUid}
                                options={
                                  historyChildren.length === 0
                                    ? [{ value: '', label: 'Geen kindaccounts' }]
                                    : historyChildren.map((child) => ({ value: child.uid, label: child.displayName }))
                                }
                                onChange={(nextValue) => setSelectedHistoryChildUid(String(nextValue))}
                                disabled={!historyChildren.length || historySettingsLoading}
                                style={historySelectStyle}
                              />
                              {historySettingRows.map((row) => (
                                <div key={`child-${row.key}`} className="profile-settings-field-stack">
                                  <div className="profile-settings-field-label">{row.label}</div>
                                  <SidebarHistorySelect
                                    ariaLabel={`${row.label} kindaccount`}
                                    value={primaryHistoryRules[row.key]}
                                    options={HISTORY_RETENTION_OPTIONS}
                                    onChange={(nextValue) => {
                                      if (!primaryHistoryChild) return;
                                      setChildHistoryRulesByUid?.((prev) => ({
                                        ...prev,
                                        [primaryHistoryChild.uid]: {
                                          ...normalizeHistoryRules(prev?.[primaryHistoryChild.uid]),
                                          [row.key]: Number(nextValue),
                                        },
                                      }));
                                    }}
                                    disabled={!primaryHistoryChild || !canManagePrimaryHistoryChild || historySettingsLoading || historySettingsSavingTarget === primaryHistoryChild?.uid}
                                    style={historySelectStyle}
                                  />
                                </div>
                              ))}
                              <button
                                type="button"
                                className="btn-primary"
                                onClick={() => primaryHistoryChild && saveChildHistorySettings?.(primaryHistoryChild.uid)}
                                disabled={!primaryHistoryChild || !canManagePrimaryHistoryChild || historySettingsLoading || historySettingsSavingTarget === primaryHistoryChild?.uid}
                              >
                                {historySettingsSavingTarget === primaryHistoryChild?.uid ? 'Opslaan…' : 'Opslaan'}
                              </button>
                              {primaryHistoryChild && !canManagePrimaryHistoryChild && (
                                <div className="profile-settings-helper-copy">
                                  Alleen ouder A kan de bewaartermijn voor dit kindaccount aanpassen.
                                </div>
                              )}
                            </div>
                          </div>

                          {historySettingsMsg && (
                            <div className="profile-settings-inline-message" style={{ color: historySettingsMsg.startsWith('Fout:') ? 'var(--danger)' : 'var(--success)' }}>
                              {historySettingsMsg}
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                    ) : profileTab === 'geblokkeerd' ? (
                    (() => {
                      const selfBlocked = (blockedContacts || []).filter((c) => !parentBlockedUids?.includes(c.uid));
                      const parentBlocked = (blockedContacts || []).filter((c) => parentBlockedUids?.includes(c.uid));
                      return (
                        <div className="profile-account-scroll">
                          <div className="profile-settings-subview">
                            <div className="profile-settings-section-card">
                              <div className="profile-settings-subhero">
                                <h4 className="profile-settings-subtitle">Geblokkeerd</h4>
                                <p className="profile-settings-subcopy">
                                  Beheer welke contacten door jou of door een ouder zijn geblokkeerd.
                                </p>
                              </div>
                              {selfBlocked.length === 0 && parentBlocked.length === 0 && (
                                <div className="profile-settings-empty">
                                  Geen geblokkeerde contacten.
                                </div>
                              )}
                              {selfBlocked.length > 0 && (
                                <div className="profile-settings-light-card profile-settings-light-card--stacked">
                                  <div className="profile-settings-light-card-title">Door jou geblokkeerd</div>
                                  <div className="profile-settings-list-rows">
                                    {selfBlocked.map((c) => (
                                      <div key={c.uid} className="profile-settings-contact-row">
                                        <UserAvatar photoURL={c.photoURL} displayName={c.displayName || c.email} className="sm" decorative style={{ flexShrink: 0 }} />
                                        <div style={{ flex: 1, minWidth: 0 }}>
                                          <div className="blocked-contact-name-responsive profile-settings-contact-name">{c.displayName || c.email}</div>
                                          {c.email && <div className="profile-settings-contact-email">{c.email}</div>}
                                        </div>
                                        <button type="button" className="btn-secondary" style={{ fontSize: '12px', padding: '5px 12px', flexShrink: 0, width: 'auto', marginTop: 0 }} onClick={() => onUnblockContact?.(c.uid)}>Deblokkeren</button>
                                      </div>
                                    ))}
                                  </div>
                                </div>
                              )}
                              {parentBlocked.length > 0 && (
                                <div className="profile-settings-light-card profile-settings-light-card--stacked">
                                  <div className="profile-settings-light-card-title">Geblokkeerd door ouder</div>
                                  <div className="profile-settings-list-rows">
                                    {parentBlocked.map((c) => (
                                      <div key={c.uid} className="profile-settings-contact-row profile-settings-contact-row--danger">
                                        <UserAvatar photoURL={c.photoURL} displayName={c.displayName || c.email} className="sm" decorative style={{ flexShrink: 0 }} />
                                        <div style={{ flex: 1, minWidth: 0 }}>
                                          <div className="blocked-contact-name-responsive profile-settings-contact-name">{c.displayName || c.email}</div>
                                          {c.email && <div className="profile-settings-contact-email">{c.email}</div>}
                                          <div className="profile-settings-contact-note">Geblokkeerd door ouder</div>
                                        </div>
                                      </div>
                                    ))}
                                  </div>
                                </div>
                              )}
                            </div>
                          </div>
                        </div>
                      );
                    })()
                    ) : profileTab === 'styling' ? (
                    <div className="profile-account-scroll">
                      <div className="profile-settings-subview">
                        <div className="profile-settings-section-card">
                          <div className="profile-settings-subhero">
                            <h4 className="profile-settings-subtitle">Vormgeving</h4>
                            <p className="profile-settings-subcopy">
                              Kies een achtergrond die past bij jouw chats.
                            </p>
                          </div>
                          <div className="profile-settings-light-card profile-settings-light-card--stacked">
                            <label className="form-label" style={{ marginBottom: '12px', display: 'block' }}>Chat achtergrond</label>
                            <div className="profile-styling-tabs">
                              {[
                                ['foto', <ImageIcon size={14} />, 'Foto'],
                                ['kleur', <ColorCircle size={14} />, 'Kleur'],
                                ['standaard', <LayoutTemplate size={14} />, 'Standaard'],
                              ].map(([id, icon, label]) => (
                                <button
                                  key={id}
                                  type="button"
                                  onClick={() => {
                                    setChatBgTab?.(id);
                                    if (id === 'kleur' && !pendingColor && chatBg?.type !== 'color') setPendingColor('#000000');
                                  }}
                                  className="profile-styling-tab"
                                  style={{
                                    flex: 1,
                                    padding: '7px 4px',
                                    border: 'none',
                                    borderRadius: '14px',
                                    fontSize: '12px',
                                    fontWeight: 600,
                                    cursor: 'pointer',
                                    transition: 'all .15s',
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    gap: '5px',
                                    background: chatBgTab === id ? 'linear-gradient(135deg,#7c6fff,#a855f7)' : 'transparent',
                                    color: chatBgTab === id ? '#fff' : '#6f6788',
                                  }}
                                >
                                  {icon}{label}
                                </button>
                              ))}
                            </div>
                            <div
                              className="profile-styling-preview"
                              style={{
                                borderRadius: '18px',
                                overflow: 'hidden',
                                marginBottom: '14px',
                                height: '110px',
                                position: 'relative',
                                background: chatBgTab === 'kleur'
                                  ? (pendingColor || (chatBg?.type === 'color' ? chatBg.value : '#000000'))
                                  : chatBgTab === 'foto'
                                    ? (pendingPhoto ? `url(${pendingPhoto.url}) center/cover` : chatBg?.type === 'photo' ? `url(${chatBg.url}) center/cover` : 'var(--bg)')
                                    : `#eeeaf8 url(${chatDefaultPattern}) center top / 180px auto repeat`,
                                border: '1px solid rgba(140, 122, 214, 0.12)',
                              }}
                            >
                              {chatBgTab === 'foto' && (pendingPhoto || chatBg?.type === 'photo') && <div style={{ position: 'absolute', inset: 0, background: 'rgba(0,0,0,.15)' }} />}
                              {chatBgTab === 'foto' && (pendingPhoto || chatBg?.type === 'photo') && (
                                <button
                                  type="button"
                                  disabled={chatBgLoading}
                                  onClick={() => {
                                    if (pendingPhoto?.url) URL.revokeObjectURL(pendingPhoto.url);
                                    if (pendingPhoto) setPendingPhoto(null);
                                    else removeChatBg?.();
                                  }}
                                  style={{ position: 'absolute', top: '8px', right: '8px', width: '26px', height: '26px', borderRadius: '50%', border: 'none', background: 'rgba(0,0,0,0.55)', color: '#fff', fontSize: '14px', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', backdropFilter: 'blur(4px)', zIndex: 1 }}
                                  title="Achtergrond verwijderen"
                                >
                                  ×
                                </button>
                              )}
                              <div style={{ position: 'absolute', bottom: '8px', left: '10px' }}>
                                <div style={{ background: '#f7f2ff', border: '1px solid #e6dcfb', borderRadius: '12px 12px 12px 3px', padding: '6px 12px', fontSize: '12px', color: '#3f3560' }}>Hallo! 👋</div>
                              </div>
                              <div style={{ position: 'absolute', bottom: '8px', right: '10px' }}>
                                <div style={{ background: 'linear-gradient(135deg,#8c7bff 0%, #7160f5 100%)', borderRadius: '12px 12px 3px 12px', padding: '6px 12px', fontSize: '12px', color: '#fff' }}>Hey!</div>
                              </div>
                            </div>
                            {chatBgTab === 'foto' && (
                              <div>
                                {!pendingPhoto && chatBg?.type === 'photo' && <div style={{ fontSize: '12px', color: 'var(--success)', marginBottom: '8px' }}>✓ Foto achtergrond actief</div>}
                                <div style={{ display: 'flex', gap: '8px' }}>
                                  <button type="button" className="btn-secondary" style={{ flex: 1 }} disabled={chatBgLoading} onClick={() => bgInputRef?.current?.click()}>
                                    {chatBg?.type === 'photo' || pendingPhoto ? 'Andere foto kiezen' : 'Foto kiezen'}
                                  </button>
                                  <button
                                    type="button"
                                    className="btn-primary"
                                    style={{ flex: 1 }}
                                    disabled={chatBgLoading || !pendingPhoto}
                                    onClick={() => {
                                      uploadChatBgPhoto?.(pendingPhoto.file);
                                      if (pendingPhoto?.url) URL.revokeObjectURL(pendingPhoto.url);
                                      setPendingPhoto(null);
                                    }}
                                  >
                                    {chatBgLoading ? 'Uploaden…' : 'Opslaan'}
                                  </button>
                                </div>
                                <div style={{ fontSize: '11px', color: 'var(--text3)', marginTop: '6px', textAlign: 'center' }}>JPG, PNG of WEBP · max 5 MB</div>
                                <input
                                  ref={bgInputRef}
                                  type="file"
                                  accept=".jpg,.jpeg,.png,.webp"
                                  style={{ display: 'none' }}
                                  onChange={(e) => {
                                    const f = e.target.files[0];
                                    e.target.value = '';
                                    if (pendingPhoto?.url) URL.revokeObjectURL(pendingPhoto.url);
                                    if (f) setPendingPhoto({ file: f, url: URL.createObjectURL(f) });
                                  }}
                                />
                              </div>
                            )}
                            {chatBgTab === 'kleur' && (
                              <div>
                                <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', justifyContent: 'center', marginBottom: '12px' }}>
                                  {['#1e0a3c', '#051236', '#0a1f0e', '#1f0a10', '#0f1923', '#1a1206', '#000000', '#1c1a18'].map((color) => {
                                    const isActive = (pendingColor ?? (chatBg?.type === 'color' ? chatBg.value : null)) === color;
                                    return (
                                      <button
                                        key={color}
                                        type="button"
                                        disabled={chatBgLoading}
                                        onClick={() => setPendingColor(color)}
                                        style={{
                                          width: '48px',
                                          height: '48px',
                                          borderRadius: '50%',
                                          background: color,
                                          border: '3px solid #fff',
                                          outline: isActive ? '3px solid #7548f5' : '1px solid rgba(45, 30, 86, .48)',
                                          outlineOffset: isActive ? '3px' : '1px',
                                          cursor: 'pointer',
                                          position: 'relative',
                                          transition: 'all .15s',
                                          boxShadow: 'none',
                                        }}
                                      >
                                        {isActive && <span style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#fff', fontSize: '14px' }}>✓</span>}
                                      </button>
                                    );
                                  })}
                                </div>
                                <button
                                  type="button"
                                  className="btn-primary"
                                  style={{ width: '100%' }}
                                  disabled={chatBgLoading || !pendingColor}
                                  onClick={() => {
                                    saveChatBgColor?.(pendingColor);
                                    setPendingColor(null);
                                  }}
                                >
                                  {chatBgLoading ? 'Opslaan…' : 'Opslaan'}
                                </button>
                              </div>
                            )}
                            {chatBgTab === 'standaard' && (
                              chatBg
                                ? <button type="button" className="btn-secondary" style={{ width: '100%' }} disabled={chatBgLoading} onClick={() => removeChatBg?.()}>
                                    {chatBgLoading ? 'Bezig…' : 'Standaard achtergrond herstellen'}
                                  </button>
                                : <div className="profile-settings-helper-copy">Je gebruikt al de standaard Pulse-achtergrond.</div>
                            )}
                            {chatBgMsg && chatBgMsg.startsWith('Fout') && <div style={{ marginTop: '8px', fontSize: '12px', color: 'var(--danger)' }}>{chatBgMsg}</div>}
                          </div>
                        </div>
                      </div>
                    </div>
                    ) : null}
                  </div>
                </div>
              ) : footerClusterMode === 'new-chat' ? (
                <div className="sidebar-settings-sheet-scroll">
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
                          onChange={(e) => setSearchEmail?.(e.target.value)}
                          onKeyDown={(e) => e.key === 'Enter' && searchUser?.()}
                        />
                      </div>
                    </div>

                    {searchErr && <div className="auth-error" style={{ marginBottom: 14 }}>⚠️ {searchErr}</div>}

                    {searchResult && (
                      <div className="new-chat-sheet-section">
                        <div className="new-chat-sheet-kicker">Zoekresultaat</div>
                        <div className="pulse-sheet-list pulse-sheet-list--new-chat">
                          <button type="button" className="search-result new-chat-sheet-result" onClick={() => startConversationWith?.(searchResult)}>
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
                          {filteredNewChatContacts.map((contact) => (
                            <button key={contact.uid} type="button" className="search-result new-chat-sheet-result" onClick={() => startConversationWith?.(contact)}>
                              <UserAvatar photoURL={contact.photoURL} displayName={contact.displayName} className="sm" decorative />
                              <div>
                                <div className="conv-name">{getContactDisplayName(contact)}</div>
                                <div className="conv-preview">{contact.email}</div>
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
                </div>
              ) : footerClusterMode === 'parent-portal' ? (
                <div className="sidebar-parent-portal-scroll">
                  <ParentDashboard
                    user={user}
                    parentActivityBadge={parentActivityBadge}
                    onActivitiesViewed={onParentActivitiesViewed}
                    onClose={dismissParentPortalSheet}
                    embeddedInSidebarCluster
                    embeddedPortalView={parentPortalView}
                    onEmbeddedPortalViewChange={setParentPortalView}
                  />
                </div>
              ) : (
                renderSimpleSidebarActionList([
                  {
                    key: 'new-chat',
                    icon: <ChatDots size={18} aria-hidden="true" />,
                    label: 'Nieuwe chat',
                    onClick: () => { closeProfileOverviewSheet(); closeAddContactSheet(); closeNewGroupSheet(); closeMoreActionsSheet(); setShowNewChat?.(true); },
                  },
                  {
                    key: 'new-call',
                    icon: <Phone size={18} aria-hidden="true" />,
                    label: 'Nieuwe oproep',
                    onClick: openNewCallFromMore,
                  },
                  {
                    key: 'new-contact',
                    icon: <Plus size={18} aria-hidden="true" />,
                    label: 'Nieuw contact',
                    onClick: () => { closeProfileOverviewSheet(); closeNewChatSheet(); closeNewGroupSheet(); closeMoreActionsSheet(); setActiveTab('contacts'); setShowAddContact?.(true); },
                  },
                  {
                    key: 'new-group',
                    icon: <Users size={18} aria-hidden="true" />,
                    label: 'Nieuwe groep',
                    onClick: () => { closeProfileOverviewSheet(); closeAddContactSheet(); closeNewChatSheet(); closeMoreActionsSheet(); setShowNewGroup?.(true); },
                  },
                  {
                    key: 'requests',
                    icon: <Heart size={18} aria-hidden="true" />,
                    label: 'Verzoeken',
                    onClick: () => { setRequestsReturnToSettings(false); closeProfileOverviewSheet(); closeAddContactSheet(); closeNewChatSheet(); closeNewGroupSheet(); closeMoreActionsSheet(); setActiveTab('contacts'); setShowFriendRequestsPanel?.(true); },
                    trailing: friendRequests.length > 0
                      ? <span className="unread-badge" style={{ marginLeft: 'auto', fontSize: 10, padding: '1px 6px' }}>{friendRequests.length > 99 ? '99+' : friendRequests.length}</span>
                      : null,
                  },
                  ...(!selectionMode ? [{
                    key: 'selection',
                    icon: <Checklist size={18} aria-hidden="true" />,
                    label: 'Chats selecteren',
                    onClick: () => { closeMoreActionsSheet(); setActiveTab('chats'); onEnterConversationSelection?.(); },
                  }] : []),
                ])
              )}
            </div>

          </div>
        </div>
      ) : null}
      {footerHost && createPortal(
        <div
          className={`sidebar-footer pulse-shared-footer${((chatsFooterActive || callsFooterActive) && !isSidebarPageMode && !contextPanelVisible && !footerClusterMode) || (newGroupSheetVisible && !contextPanelVisible && !shareContactPageVisible) ? ' pulse-shared-footer--list-zone' : ''}${chatsFooterActive && !isSidebarPageMode && !contextPanelVisible && !footerClusterMode ? ' pulse-shared-footer--chats-overview' : ''}${mainSurfaceOpen && !contextPanelVisible && !isSidebarPageMode ? ' pulse-shared-footer--chat-open' : ''}`}
          ref={sidebarFooterRef}
        >
          {actionConversation && activeTab === 'chats' && !isSidebarPageMode && !contextPanelVisible ? (
            <ConversationActionFooter
              footerRef={sidebarFooterTabbarRef}
              name={getConvName(actionConversation)}
              unread={actionUnread}
              pinned={Boolean(actionPinKey && pinnedContacts.includes(actionPinKey))}
              canRead={conversationReadAvailable}
              canPin={Boolean(actionPinKey)}
              onRead={() => { setActionConversationId(null); if (actionUnread) onMarkConversationRead?.(actionConversation); else onMarkConversationUnread?.(actionConversation); }}
              onPin={() => { setActionConversationId(null); onTogglePin?.(actionPinKey); }}
              onClear={() => { setActionConversationId(null); onClearConversation?.(actionConversation); }}
              onDelete={() => { setActionConversationId(null); onHardDeleteConversation?.(actionConversation); }}
              onDismiss={() => setActionConversationId(null)} photoURL={getConvPhoto(actionConversation)} onProfile={() => { setActionConversationId(null); openConversationProfile(actionConversation, getOtherUid?.(actionConversation)); }}
            />
          ) : footerTabbar}
        </div>,
        footerHost,
      )}
    </aside>
  );
}
