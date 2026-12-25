// src/screens/ParentDashboard.js
import React, { useState, useEffect, useCallback, useRef } from 'react';
import { createPortal } from 'react-dom';
import { doc, getDocFromServer, onSnapshot } from 'firebase/firestore';
import { getInitials, getPulseActionErrorMessage, timeAgo, toMs } from '../utils';
import { UserCheck, UserPlus2, UserX, PauseCircle, KeyRound, Trash2, Block, Activity, Users, UserPlus, EyeOn, EyeOff, Message, Phone, Video, ChevronDown, Check, Cancel, MagicEdit, Search, ArrowRight, PulseCloseIcon } from '../components/Icons';
import { BACKEND_URL as BACKEND } from '../services/socket';
import { db } from '../firebase';
import { ProfilePageShell } from '../components/ProfilePageShell';
import UserAvatar from '../components/UserAvatar';
import PulseConfirmSheet from '../components/PulseConfirmSheet';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const INTERNAL_ACCOUNT_EMAIL_RE = /@(kind\.pulse\.local|pulse\.internal)$/i;
const LOCATION_STALE_AFTER_MS = 2 * 60 * 1000;
const LOCATION_OLD_AFTER_MS = 15 * 60 * 1000;

function getInviteContactName(contact) {
  const email = String(contact?.email || '');
  const preferredName = [contact?.displayName, contact?.name, contact?.nickname, contact?.username]
    .map(value => String(value || '').trim())
    .find(value => value && value.toLowerCase() !== email.toLowerCase());

  return preferredName || email.split('@')[0] || 'Contact';
}

function formatLocationLastSeen(updatedAtMs) {
  if (!updatedAtMs) return 'Nog niet gedeeld';
  const diffMs = Math.max(0, Date.now() - updatedAtMs);
  if (diffMs < 60_000) return 'Zojuist bijgewerkt';
  if (diffMs < 3_600_000) return `${Math.floor(diffMs / 60_000)} min geleden`;
  const date = new Date(updatedAtMs);
  return date.toLocaleTimeString('nl-NL', { hour: '2-digit', minute: '2-digit' });
}

function normalizeLiveLocation(data = {}) {
  const source = data.liveLocation || {};
  const lat = Number(source.lat ?? source.latitude);
  const lng = Number(source.lng ?? source.longitude ?? source.lon);
  const accuracy = Number(source.accuracy);
  const updatedAtMs = Number(source.updatedAtMs || 0) || toMs(data.liveLocationUpdatedAt);

  return {
    hasFix: Number.isFinite(lat) && Number.isFinite(lng),
    lat: Number.isFinite(lat) ? lat : null,
    lng: Number.isFinite(lng) ? lng : null,
    accuracy: Number.isFinite(accuracy) ? accuracy : null,
    updatedAtMs,
    sharing: data.liveLocationSharing !== false,
    errorCode: data.liveLocationErrorCode || null,
    errorMessage: data.liveLocationErrorMessage || '',
  };
}

function getOsmTiles(lat, lng, zoom = 16) {
  const tileCount = 2 ** zoom;
  const latitude = Math.max(-85.05112878, Math.min(85.05112878, lat));
  const x = ((lng + 180) / 360) * tileCount;
  const latRadians = (latitude * Math.PI) / 180;
  const y = ((1 - Math.asinh(Math.tan(latRadians)) / Math.PI) / 2) * tileCount;
  const tiles = [];

  for (let row = -1; row <= 1; row += 1) {
    for (let column = -1; column <= 1; column += 1) {
      const tileX = ((Math.floor(x) + column) % tileCount + tileCount) % tileCount;
      const tileY = Math.max(0, Math.min(tileCount - 1, Math.floor(y) + row));
      tiles.push({
        key: `${tileX}-${tileY}`,
        url: `https://tile.openstreetmap.org/${zoom}/${tileX}/${tileY}.png`,
        left: (column - (x - Math.floor(x))) * 256 + 128,
        top: (row - (y - Math.floor(y))) * 256 + 128,
      });
    }
  }

  return tiles;
}

function LocationMapPreview({ lat, lng, accuracy }) {
  const tiles = getOsmTiles(lat, lng);
  const metersPerPixel = (156543.03392 * Math.cos((lat * Math.PI) / 180)) / (2 ** 16);
  const accuracyRadius = Number.isFinite(accuracy)
    ? Math.max(8, Math.min(70, accuracy / metersPerPixel))
    : 0;

  return (
    <div className="pd-location-map" aria-label={`Kaart met locatie op ${lat.toFixed(5)}, ${lng.toFixed(5)}`}>
      <div className="pd-location-map-tiles" aria-hidden="true">
        {tiles.map((tile) => (
          <img
            key={tile.key}
            className="pd-location-map-tile"
            src={tile.url}
            alt=""
            loading="lazy"
            style={{ left: `calc(50% + ${tile.left}px)`, top: `calc(50% + ${tile.top}px)` }}
          />
        ))}
      </div>
      {accuracyRadius > 0 && (
        <span
          className="pd-location-accuracy-circle"
          aria-label={`GPS-marge van ongeveer ${Math.round(accuracy)} meter`}
          style={{ width: accuracyRadius * 2, height: accuracyRadius * 2 }}
        />
      )}
      <span className="pd-location-pin" aria-hidden="true" />
      <a
        className="pd-location-map-attribution"
        href="https://www.openstreetmap.org/copyright"
        target="_blank"
        rel="noreferrer"
      >
        OpenStreetMap
      </a>
    </div>
  );
}

export default function ParentDashboard({
  user,
  onClose,
  panelRef = null,
  parentActivityBadge = 0,
  onActivitiesViewed,
  embeddedInSidebarCluster = false,
  embeddedPortalView = null,
  onEmbeddedPortalViewChange,
}) {
  const [portalViewState, setPortalViewState] = useState('menu');
  const [activeTab,      setActiveTab]      = useState('add');
  const [children,       setChildren]       = useState([]);
  const [loading,        setLoading]        = useState(true);
  const [activities,     setActivities]     = useState([]);
  const [unreadActivityCount, setUnreadActivityCount] = useState(0);
  const [unreadActivitiesByChildUid, setUnreadActivitiesByChildUid] = useState({});
  const onActivitiesViewedRef = useRef(onActivitiesViewed);
  onActivitiesViewedRef.current = onActivitiesViewed;
  const activitiesOpenRef = useRef(false);

  // Kindaccount aanmaken
  const [childName,      setChildName]      = useState('');
  const [childUsername,  setChildUsername]  = useState('');
  const [childPassword,  setChildPassword]  = useState('');
  const [createError,    setCreateError]    = useState('');
  const [createSuccess,  setCreateSuccess]  = useState('');
  const [createLoading,  setCreateLoading]  = useState(false);
  const [showCreatePw,   setShowCreatePw]   = useState(false);
  const [createUsernameStatus,  setCreateUsernameStatus]  = useState('');
  const [createUsernameLoading, setCreateUsernameLoading] = useState(false);

  // Wachtwoord wijzigen per kind
  const [changingPwUid,  setChangingPwUid]  = useState(null);
  const [newPassword,    setNewPassword]    = useState('');
  const [pwError,        setPwError]        = useState('');
  const [pwSuccess,      setPwSuccess]      = useState('');
  const [pwLoading,      setPwLoading]      = useState(false);
  const [showNewPw,      setShowNewPw]      = useState(false);
  const [editingUsernameUid, setEditingUsernameUid] = useState(null);
  const [editingUsername,    setEditingUsername]    = useState('');
  const [usernameError,      setUsernameError]      = useState('');
  const [usernameSuccess,    setUsernameSuccess]    = useState('');
  const [usernameSaving,     setUsernameSaving]     = useState(false);

  // Inline fouten voor pauzeren/hervatten/verwijderen
  const [childError,     setChildError]     = useState(''); // { uid, msg }
  const [childSuccess,   setChildSuccess]   = useState('');
  const [childAction,    setChildAction]    = useState(null);

  // Inline editor en submenu voor pauzeren/hervatten
  const [pauseEditorUid, setPauseEditorUid] = useState(null);

  // Kind verwijderen
  const [confirmDelete,  setConfirmDelete]  = useState(null); // { uid, displayName }
  const [deleteError,    setDeleteError]    = useState('');

  // Co-ouder uitnodiging
  const [inviteModal,    setInviteModal]    = useState(null); // { uid, displayName }
  const [inviteEmail,    setInviteEmail]    = useState('');
  const [inviteLoading,  setInviteLoading]  = useState(false);
  const [inviteError,    setInviteError]    = useState('');
  const [inviteSuccess,  setInviteSuccess]  = useState('');
  const [inviteContacts, setInviteContacts] = useState([]);
  const [inviteContactSearch, setInviteContactSearch] = useState('');
  const [inviteContactsLoading, setInviteContactsLoading] = useState(false);

  // Co-ouder uitnodigingen ontvangen (Ouder B)
  const [coparentInvitations,    setCoparentInvitations]    = useState([]);
  const [invitationActionId,     setInvitationActionId]     = useState(null);
  const [invitationError,        setInvitationError]        = useState('');
  const [coparentInviteDialogOpen, setCoparentInviteDialogOpen] = useState(true);

  // Contacten tab
  const [contactsChildUid,    setContactsChildUid]    = useState(null);
  const [childContacts,       setChildContacts]       = useState([]);
  const [contactsLoading,     setContactsLoading]     = useState(false);
  const [contactsError,       setContactsError]       = useState('');
  const [contactActionUid,    setContactActionUid]    = useState(null); // uid bezig met actie
  const [confirmRemoveContact, setConfirmRemoveContact] = useState(null);

  // Analytics rapportage
  const [selectedChildUid, setSelectedChildUid] = useState(null);
  const [analytics,        setAnalytics]        = useState(null);
  const [analyticsLoading, setAnalyticsLoading] = useState(false);
  const [analyticsError,   setAnalyticsError]   = useState('');
  const [activityContactFilter, setActivityContactFilter] = useState('all');
  const [contactOverviewExpanded, setContactOverviewExpanded] = useState(false);
  const [activityLogExpanded, setActivityLogExpanded] = useState(false);
  const [childDropdownOpen, setChildDropdownOpen] = useState(false);
  const [childPickerPosition, setChildPickerPosition] = useState(null);
  const [childPickerTarget, setChildPickerTarget] = useState(null);
  const [locationByChildUid, setLocationByChildUid] = useState({});
  const [locationStreamReady, setLocationStreamReady] = useState(false);
  const [locationError, setLocationError] = useState('');
  const [locationRefreshByChildUid, setLocationRefreshByChildUid] = useState({});

  const USERNAME_RE = /^[a-z0-9_]{3,20}$/;

  const authFetch = useCallback(async (url, options = {}) => {
    const token = await user.getIdToken();
    return fetch(url, { ...options, headers: { ...(options.headers || {}), 'Authorization': `Bearer ${token}`, 'Content-Type': 'application/json' } });
  }, [user]);

  async function checkUsernameAvailability(username, excludeUsername = null) {
    const clean = username.trim().toLowerCase();
    if (!clean) return { ok: false, message: 'Gebruikersnaam is verplicht.' };
    if (!USERNAME_RE.test(clean)) {
      return { ok: false, message: 'Gebruik 3–20 tekens met alleen letters, cijfers en _.' };
    }
    if (excludeUsername && clean === excludeUsername.trim().toLowerCase()) {
      return { ok: true, clean };
    }
    const availabilityUrl = `${BACKEND}/api/users/check-username?username=${encodeURIComponent(clean)}`;
    const res = await fetch(availabilityUrl);
    if (res.ok) {
      const data = await res.json().catch(() => ({}));
      if (data.available) return { ok: true, clean };
      return { ok: false, message: 'Deze gebruikersnaam is al in gebruik.' };
    }

    // Backward-compatible fallback for older live backends that only expose
    // lookup-username. In that shape, 404 means "available" and 200 means
    // "already taken".
    if (res.status === 404) {
      const lookupUrl = `${BACKEND}/api/users/lookup-username?username=${encodeURIComponent(clean)}`;
      const lookupRes = await fetch(lookupUrl);
      if (lookupRes.status === 404) {
        return { ok: true, clean };
      }
      if (lookupRes.ok) {
        return { ok: false, message: 'Deze gebruikersnaam is al in gebruik.' };
      }
    }

    const data = await res.json().catch(() => ({}));
    return { ok: false, message: data.error || 'Controleren van gebruikersnaam mislukt.' };
  }

  const loadChildren = useCallback(async () => {
    try {
      const res = await authFetch(`${BACKEND}/api/parent/children`);
      const data = await res.json();
      const list = Array.isArray(data) ? data : [];
      setChildren(list);
      setSelectedChildUid(prev => list.some((child) => child.uid === prev) ? prev : (list[0]?.uid ?? null));
      setContactsChildUid(prev => prev || (list[0]?.uid ?? null));
    } catch (e) { console.warn('[Pulse] Fout:', e.message); }
    setLoading(false);
  }, [authFetch]);

  const loadChildContacts = useCallback(async (childUid) => {
    if (!childUid) return;
    setContactsLoading(true); setContactsError('');
    try {
      const res  = await authFetch(`${BACKEND}/api/parent/child/${childUid}/contacts`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Ophalen mislukt.');
      const contacts = Array.isArray(data) ? data : [];
      // De oudercontactroute levert niet bij elke account een avatar mee.
      // Vul een ontbrekende foto daarom stil aan vanuit het bestaande
      // gebruikersprofiel; bij een mislukte profielopvraag blijft de veilige
      // initialen-avatar zichtbaar.
      const contactsWithAvatars = await Promise.all(contacts.map(async (contact) => {
        if (contact.photoURL || contact.photoUrl || !contact.uid) return contact;
        try {
          const profileSnapshot = await getDocFromServer(doc(db, 'users', contact.uid));
          const profile = profileSnapshot.data() || {};
          return {
            ...contact,
            photoURL: profile.photoURL || profile.photoUrl || null,
          };
        } catch {
          return contact;
        }
      }));
      setChildContacts(contactsWithAvatars);
    } catch (err) { setContactsError(err.message); setChildContacts([]); }
    setContactsLoading(false);
  }, [authFetch]);

  const closeInviteModal = useCallback(() => {
    setInviteModal(null);
    setInviteEmail('');
    setInviteError('');
    setInviteSuccess('');
    setInviteContactSearch('');
    setInviteContacts([]);
  }, []);

  const loadInviteContacts = useCallback(async () => {
    setInviteContactsLoading(true);
    try {
      const res = await authFetch(`${BACKEND}/api/contacts/${user.uid}`);
      const data = await res.json().catch(() => []);
      if (!res.ok) throw new Error(data.error || 'Contacten ophalen mislukt.');
      setInviteContacts(Array.isArray(data) ? data : []);
    } catch {
      setInviteContacts([]);
    } finally {
      setInviteContactsLoading(false);
    }
  }, [authFetch, user.uid]);

  async function parentBlockContact(childUid, targetUid) {
    setContactActionUid(targetUid);
    try {
      const res = await authFetch(`${BACKEND}/api/parent/child/${childUid}/block-contact`, {
        method: 'POST', body: JSON.stringify({ targetUid }),
      });
      if (!res.ok) { const d = await res.json(); throw new Error(d.error); }
      setChildContacts(prev => prev.map(c => c.uid === targetUid ? { ...c, isBlocked: true, isBlockedByParent: true } : c));
    } catch (err) { setContactsError(getPulseActionErrorMessage(err, 'Contact blokkeren mislukt.')); }
    setContactActionUid(null);
  }

  async function parentUnblockContact(childUid, targetUid) {
    setContactActionUid(targetUid);
    try {
      const res = await authFetch(`${BACKEND}/api/parent/child/${childUid}/unblock-contact`, {
        method: 'POST', body: JSON.stringify({ targetUid }),
      });
      if (!res.ok) { const d = await res.json(); throw new Error(d.error); }
      setChildContacts(prev => prev.map(c => c.uid === targetUid ? { ...c, isBlocked: false, isBlockedByParent: false } : c));
    } catch (err) { setContactsError(getPulseActionErrorMessage(err, 'Contact deblokkeren mislukt.')); }
    setContactActionUid(null);
  }

  async function parentRemoveContact(childUid, targetUid) {
    setConfirmRemoveContact(null);
    setContactActionUid(targetUid);
    try {
      const res = await authFetch(`${BACKEND}/api/parent/child/${childUid}/remove-contact`, {
        method: 'POST', body: JSON.stringify({ targetUid }),
      });
      if (!res.ok) { const d = await res.json(); throw new Error(d.error); }
      setChildContacts(prev => prev.filter(c => c.uid !== targetUid));
    } catch (err) { setContactsError(getPulseActionErrorMessage(err, 'Contact verwijderen mislukt.')); }
    setContactActionUid(null);
  }

  const activitySeenStorageKey = `pulse_parent_activities_seen_${user.uid}`;

  const loadActivities = useCallback(async (markOverviewViewed = false) => {
    try {
      const res = await authFetch(`${BACKEND}/api/parent/activities`);
      if (!res.ok) throw new Error('Activiteiten ophalen mislukt');
      const data = await res.json();
      if (!Array.isArray(data)) throw new Error('Ongeldig activiteitenoverzicht');
      const nextActivities = (Array.isArray(data) ? data : [])
        .slice()
        .sort((a, b) => toMs(b?.createdAt) - toMs(a?.createdAt));
      let lastSeenAt = Number(localStorage.getItem(activitySeenStorageKey) || 0);
      if (!lastSeenAt) {
        lastSeenAt = Date.now();
        localStorage.setItem(activitySeenStorageKey, String(lastSeenAt));
      }
      setActivities(nextActivities);
      setUnreadActivityCount(lastSeenAt > 0
        ? nextActivities.filter((activity) => toMs(activity.createdAt) > lastSeenAt).length
        : 0);

      // Bewaar ongelezen activiteit per kind. Een oudere globale markering
      // blijft de veilige terugval voor bestaande installaties; na het
      // bekijken van één kind krijgt dat kind zijn eigen leesmoment.
      const byChildUid = {};
      if (lastSeenAt > 0) {
        nextActivities.forEach((activity) => {
          const childUid = activity?.childUid;
          if (!childUid) return;
          const childSeenAt = Number(localStorage.getItem(`${activitySeenStorageKey}_${childUid}`) || lastSeenAt);
          if (toMs(activity.createdAt) > childSeenAt) {
            byChildUid[childUid] = (byChildUid[childUid] || 0) + 1;
          }
        });
      }
      setUnreadActivitiesByChildUid(byChildUid);
      if (markOverviewViewed) {
        // Bewaar het oude leesmoment per kind voordat het algemene leesmoment
        // opschuift, zodat hun afzonderlijke tellers behouden blijven.
        nextActivities.forEach(({ childUid }) => {
          if (!childUid) return;
          const childKey = `${activitySeenStorageKey}_${childUid}`;
          if (!localStorage.getItem(childKey)) localStorage.setItem(childKey, String(lastSeenAt));
        });
        localStorage.setItem(activitySeenStorageKey, String(Date.now()));
        setUnreadActivityCount(0);
        onActivitiesViewedRef.current?.();
      }
      return true;
    } catch (e) { console.warn('[Pulse] Fout:', e.message); return false; }
  }, [activitySeenStorageKey, authFetch]);

  const loadAnalytics = useCallback(async (childUid) => {
    if (!childUid) { setAnalytics(null); setSelectedChildUid(null); return; }
    setSelectedChildUid(childUid);
    setAnalyticsLoading(true);
    setAnalyticsError('');
    try {
      const res = await authFetch(`${BACKEND}/api/parent/analytics/${childUid}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Ophalen mislukt.');
      setAnalytics(data);
    } catch (err) { setAnalyticsError(err.message); setAnalytics(null); }
    setAnalyticsLoading(false);
  }, [authFetch]);

  const loadCoparentInvitations = useCallback(async () => {
    try {
      const res = await authFetch(`${BACKEND}/api/parent/coparent-invitations`);
      const data = await res.json();
      setCoparentInvitations(Array.isArray(data) ? data : []);
    } catch { setCoparentInvitations([]); }
  }, [authFetch]);

  useEffect(() => { loadChildren(); loadActivities(); loadCoparentInvitations(); }, [loadChildren, loadActivities, loadCoparentInvitations]);

  useEffect(() => {
    if (!childDropdownOpen) return;
    const close = () => {
      setChildDropdownOpen(false);
      setChildPickerPosition(null);
      setChildPickerTarget(null);
    };
    document.addEventListener('click', close);
    return () => document.removeEventListener('click', close);
  }, [childDropdownOpen]);

  useEffect(() => { if (selectedChildUid) loadAnalytics(selectedChildUid); }, [selectedChildUid, loadAnalytics]);

  useEffect(() => {
    setCreateSuccess('');
    setCreateError('');
  }, [activeTab]);

  useEffect(() => {
    if (activeTab === 'activities' && parentActivityBadge > 0) loadActivities();
  }, [activeTab, parentActivityBadge, loadActivities]);

  useEffect(() => {
    setActivityContactFilter('all');
  }, [selectedChildUid]);

  // Auto-refresh analytics elke 30 seconden als Activiteiten-tab open is
  useEffect(() => {
    if (activeTab !== 'activities' || !selectedChildUid) return;
    const interval = setInterval(() => loadAnalytics(selectedChildUid), 30000);
    return () => clearInterval(interval);
  }, [activeTab, selectedChildUid, loadAnalytics]);

  useEffect(() => {
    if (activeTab === 'contacts' && contactsChildUid) loadChildContacts(contactsChildUid);
  }, [activeTab, contactsChildUid, loadChildContacts]);

  useEffect(() => {
    if (inviteModal) loadInviteContacts();
  }, [inviteModal, loadInviteContacts]);

  useEffect(() => {
    if (activeTab !== 'location') return undefined;
    if (!children.length) {
      setLocationByChildUid({});
      setLocationStreamReady(true);
      return undefined;
    }

    setLocationStreamReady(false);
    setLocationError('');
    const unsubscribers = children.map((child) => onSnapshot(
      doc(db, 'users', child.uid),
      (snapshot) => {
        setLocationByChildUid((prev) => ({
          ...prev,
          [child.uid]: normalizeLiveLocation(snapshot.data() || {}),
        }));
        setLocationStreamReady(true);
      },
      (error) => {
        console.warn('[Pulse] Locatie-stream mislukt:', error.message);
        setLocationError('Realtime locatie kon niet worden geladen. Probeer opnieuw.');
        setLocationStreamReady(true);
      },
    ));

    return () => {
      unsubscribers.forEach((unsubscribe) => unsubscribe());
    };
  }, [activeTab, children]);

  const refreshChildLocation = useCallback(async (childUid) => {
    setLocationRefreshByChildUid((prev) => ({ ...prev, [childUid]: { loading: true, message: '' } }));
    try {
      const snapshot = await getDocFromServer(doc(db, 'users', childUid));
      setLocationByChildUid((prev) => ({
        ...prev,
        [childUid]: normalizeLiveLocation(snapshot.data() || {}),
      }));
      setLocationRefreshByChildUid((prev) => ({
        ...prev,
        [childUid]: { loading: false, message: 'Locatiegegevens bijgewerkt.' },
      }));
    } catch (error) {
      console.warn('[Pulse] Locatie vernieuwen mislukt:', error.message);
      setLocationRefreshByChildUid((prev) => ({
        ...prev,
        [childUid]: { loading: false, message: 'Locatie kon niet worden vernieuwd.' },
      }));
    }
  }, []);

  async function createChild(e) {
    e.preventDefault();
    setCreateError(''); setCreateSuccess(''); setCreateLoading(true);
    try {
      const check = await checkUsernameAvailability(childUsername);
      if (!check.ok) throw new Error(check.message);
      const res = await authFetch(`${BACKEND}/api/parent/create-child`, {
        method: 'POST',
        body: JSON.stringify({ name: childName.trim(), username: check.clean, password: childPassword }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Aanmaken mislukt.');
      setChildren(prev => [...prev, { uid: data.uid, displayName: data.displayName, username: data.username, online: false, pausedFeatures: { chat: false, call: false, video: false } }]);
      setCreateSuccess(`Account voor ${data.displayName} aangemaakt.`);
      setChildName(''); setChildUsername(''); setChildPassword('');
      setCreateUsernameStatus('');
      window.dispatchEvent(new CustomEvent('pulse:child-added'));
    } catch (err) { setCreateError(err.message); }
    setCreateLoading(false);
  }

  async function validateCreateUsername(value = childUsername) {
    setCreateUsernameStatus('');
    const clean = value.trim().toLowerCase();
    if (!clean) return;
    setCreateUsernameLoading(true);
    try {
      const result = await checkUsernameAvailability(clean);
      setCreateUsernameStatus(result.ok ? 'Beschikbaar' : result.message);
    } catch {
      setCreateUsernameStatus('Controleren van gebruikersnaam mislukt.');
    } finally {
      setCreateUsernameLoading(false);
    }
  }

  async function pauseChild(childUid, feature) {
    setChildError('');
    setChildSuccess('');
    setChildAction({ childUid, feature });
    try {
      const res = await authFetch(`${BACKEND}/api/parent/pause/${childUid}`, {
        method: 'POST',
        body: JSON.stringify({ feature }),
      });
      if (!res.ok) { const d = await res.json(); throw new Error(d.error || 'Pauzeren mislukt.'); }
      const data = await res.json();
      setChildren(prev => prev.map(c => c.uid === childUid ? { ...c, pausedFeatures: data.pausedFeatures } : c));
      const childName = children.find((child) => child.uid === childUid)?.displayName || 'Dit kind';
      const featureName = feature === 'chat' ? 'Chatten' : feature === 'call' ? 'Bellen' : 'Video';
      setChildSuccess(`${featureName} is gepauzeerd voor ${childName}.`);
    } catch (err) { setChildError(getPulseActionErrorMessage(err, 'Pauzeren mislukt.')); }
    finally { setChildAction(null); }
  }

  async function resumeChild(childUid, feature) {
    setChildError('');
    setChildSuccess('');
    setChildAction({ childUid, feature });
    try {
      const res = await authFetch(`${BACKEND}/api/parent/resume/${childUid}`, {
        method: 'POST',
        body: JSON.stringify({ feature }),
      });
      if (!res.ok) { const d = await res.json(); throw new Error(d.error || 'Hervatten mislukt.'); }
      const data = await res.json();
      setChildren(prev => prev.map(c => c.uid === childUid ? { ...c, pausedFeatures: data.pausedFeatures } : c));
      const childName = children.find((child) => child.uid === childUid)?.displayName || 'Dit kind';
      const featureName = feature === 'chat' ? 'Chatten' : feature === 'call' ? 'Bellen' : 'Video';
      setChildSuccess(`${featureName} is hervat voor ${childName}.`);
    } catch (err) { setChildError(getPulseActionErrorMessage(err, 'Hervatten mislukt.')); }
    finally { setChildAction(null); }
  }

  async function changePassword(childUid) {
    if (!childUid) {
      setPwError('Geen kind geselecteerd.');
      return;
    }
    if (newPassword.length < 6) {
      setPwSuccess('');
      setPwError('Wachtwoord moet minimaal 6 tekens bevatten.');
      return;
    }
    setPwError('');
    setPwSuccess('');
    setPwLoading(true);
    try {
      const res = await authFetch(`${BACKEND}/api/parent/change-child-password/${childUid}`, {
        method: 'POST',
        body: JSON.stringify({ password: newPassword }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Wijzigen mislukt.');
      setPwSuccess('Wachtwoord succesvol gewijzigd.');
      setChangingPwUid(null); setNewPassword(''); setShowNewPw(false);
    } catch (err) { setPwError(err.message); }
    setPwLoading(false);
  }

  async function changeChildUsername(childUid) {
    setUsernameError(''); setUsernameSuccess(''); setUsernameSaving(true);
    try {
      const currentChild = children.find(c => c.uid === childUid);
      const check = await checkUsernameAvailability(editingUsername, currentChild?.username || '');
      if (!check.ok) throw new Error(check.message);
      const res = await authFetch(`${BACKEND}/api/parent/change-child-username/${childUid}`, {
        method: 'POST',
        body: JSON.stringify({ username: check.clean }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Wijzigen mislukt.');
      setChildren(prev => prev.map(c => c.uid === childUid ? { ...c, username: data.username, email: data.email || c.email } : c));
      setUsernameSuccess('Gebruikersnaam bijgewerkt.');
      setEditingUsernameUid(null);
      setEditingUsername('');
    } catch (err) {
      setUsernameError(err.message);
    } finally {
      setUsernameSaving(false);
    }
  }

  async function deleteChild(childUid) {
    setDeleteError('');
    try {
      const res = await authFetch(`${BACKEND}/api/parent/delete-child/${childUid}`, { method: 'DELETE' });
      if (!res.ok) { const d = await res.json(); throw new Error(d.error || 'Verwijderen mislukt.'); }
      setChildren(prev => prev.filter(c => c.uid !== childUid));
      setConfirmDelete(null);
      window.dispatchEvent(new CustomEvent('pulse:child-removed', { detail: { childUid } }));
      // Haal de ouderlijst opnieuw op, zodat dropdowns en andere portaalweergaven
      // uitsluitend de serverbevestigde kindaccounts tonen.
      await loadChildren();
    } catch (err) { setDeleteError(err.message); }
  }


  async function sendCoparentInvite() {
    setInviteError(''); setInviteSuccess('');
    if (!inviteModal) return;
    const clean = inviteEmail.trim().toLowerCase();
    if (!EMAIL_RE.test(clean)) { setInviteError('Kies eerst een ouderaccount uit je contacten.'); return; }
    setInviteLoading(true);
    try {
      const res = await authFetch(`${BACKEND}/api/parent/invite-coparent`, {
        method: 'POST',
        body: JSON.stringify({ childUid: inviteModal.uid, toEmail: clean }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Versturen mislukt.');
      setInviteSuccess(`Uitnodiging verstuurd naar ${clean}.`);
      setInviteEmail('');
    } catch (err) { setInviteError(err.message); }
    setInviteLoading(false);
  }

  async function acceptCoparentInvitation(inviteId) {
    setInvitationError('');
    setInvitationActionId(inviteId);
    try {
      const res = await authFetch(`${BACKEND}/api/parent/coparent-invitations/${inviteId}/accept`, { method: 'POST' });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Accepteren mislukt.');
      setCoparentInvitations(prev => prev.filter(i => i.id !== inviteId));
      loadChildren();
      window.dispatchEvent(new CustomEvent('pulse:child-added'));
    } catch (err) { setInvitationError(err.message); }
    setInvitationActionId(null);
  }

  async function declineCoparentInvitation(inviteId) {
    setInvitationError('');
    setInvitationActionId(inviteId);
    try {
      const res = await authFetch(`${BACKEND}/api/parent/coparent-invitations/${inviteId}/decline`, { method: 'POST' });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Weigeren mislukt.');
      setCoparentInvitations(prev => prev.filter(i => i.id !== inviteId));
    } catch (err) { setInvitationError(err.message); }
    setInvitationActionId(null);
  }

  const activityBadgeCount = Math.max(parentActivityBadge, unreadActivityCount);
  const activityTabBadge = activityBadgeCount > 9 ? '9+' : activityBadgeCount;
  const googleMapsTabIcon = (
    <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true">
      <path d="M12 2.2c-4.08 0-7.4 3.31-7.4 7.4 0 5.3 6.57 11.68 7.02 12.1a.54.54 0 0 0 .76 0c.45-.42 7.02-6.8 7.02-12.1 0-4.09-3.32-7.4-7.4-7.4z" fill="currentColor"/>
      <circle cx="12" cy="9.6" r="2.2" fill="rgba(38,30,73,.9)"/>
    </svg>
  );

  const TABS = [
    { id: 'add',        icon: <UserPlus  size={16} aria-hidden="true" />, label: 'Kind toevoegen'  },
    { id: 'children',   icon: <Users     size={16} aria-hidden="true" />, label: 'Mijn kinderen'   },
    { id: 'contacts',   icon: <UserCheck size={16} aria-hidden="true" />, label: 'Contacten'       },
    { id: 'location',   icon: googleMapsTabIcon, label: 'Locatie' },
    { id: 'activities', icon: <Activity  size={16} aria-hidden="true" />, label: 'Activiteiten', badge: activityBadgeCount > 0 ? activityTabBadge : null },
  ];

  const createUsernameReady = createUsernameStatus === 'Beschikbaar';
  const canCreateChild = !createLoading && !!childName.trim() && !!childPassword && childPassword.length >= 6 && createUsernameReady;
  const inviteSearch = inviteContactSearch.trim().toLowerCase();
  const filteredInviteContacts = inviteContacts
    .filter(contact => {
      const email = String(contact.email || '').toLowerCase();
      return contact.uid !== inviteModal?.uid && contact.uid !== user.uid && EMAIL_RE.test(email) && !INTERNAL_ACCOUNT_EMAIL_RE.test(email);
    })
    .filter(contact => {
      if (!inviteSearch) return true;
      return [
        getInviteContactName(contact),
        contact.email,
        contact.username,
        contact.nickname,
      ].some(value => String(value || '').toLowerCase().includes(inviteSearch));
    });
  const filteredActivities = (selectedChildUid
    ? activities.filter(a => a.childUid === selectedChildUid)
    : activities
  ).slice().sort((a, b) => toMs(b?.createdAt) - toMs(a?.createdAt));
  const visibleActivities = activityLogExpanded ? filteredActivities : filteredActivities.slice(0, 3);

  const selectActivityChild = useCallback((childUid) => {
    setSelectedChildUid(childUid);
    if (activeTab !== 'activities') return;

    const seenAt = Date.now();
    localStorage.setItem(`${activitySeenStorageKey}_${childUid}`, String(seenAt));
    setUnreadActivitiesByChildUid((current) => ({ ...current, [childUid]: 0 }));
  }, [activeTab, activitySeenStorageKey]);

  const toggleChildPicker = useCallback((event, target) => {
    event.stopPropagation();
    if (childDropdownOpen) {
      setChildDropdownOpen(false);
      setChildPickerPosition(null);
      setChildPickerTarget(null);
      return;
    }

    const rect = event.currentTarget.getBoundingClientRect();
    const menuWidth = Math.max(rect.width, 190);
    const left = Math.max(12, Math.min(rect.right - menuWidth, window.innerWidth - menuWidth - 12));
    setChildPickerTarget(target);
    setChildPickerPosition({ left, top: rect.bottom + 6, width: menuWidth });
    setChildDropdownOpen(true);
  }, [childDropdownOpen]);

  const renderChildPickerMenu = () => {
    if (!childDropdownOpen || !childPickerPosition || !childPickerTarget || typeof document === 'undefined') return null;
    const { selectedUid, onSelect } = childPickerTarget;

    return createPortal(
      <div
        role="listbox"
        aria-label="Kies een kind"
        data-parent-portal-overlay="true"
        className="parent-portal-picker-menu parent-portal-picker-menu--floating"
        style={childPickerPosition}
        onPointerDown={(event) => event.stopPropagation()}
        onMouseDown={(event) => event.stopPropagation()}
        onTouchStart={(event) => event.stopPropagation()}
        onClick={(event) => event.stopPropagation()}
      >
        {children.map((child) => {
          const badgeCount = activeTab === 'activities' ? (unreadActivitiesByChildUid[child.uid] || 0) : 0;
          return (
          <button
            key={child.uid}
            type="button"
            role="option"
            aria-selected={child.uid === selectedUid}
            className={`parent-portal-picker-option${child.uid === selectedUid ? ' active' : ''}`}
            onPointerDown={(event) => {
              event.stopPropagation();
            }}
            onMouseDown={(event) => event.stopPropagation()}
            onTouchStart={(event) => event.stopPropagation()}
            onClick={(event) => {
              event.preventDefault();
              event.stopPropagation();
              onSelect(child.uid);
              setChildDropdownOpen(false);
              setChildPickerPosition(null);
              setChildPickerTarget(null);
            }}
          >
            <span>{child.displayName}</span>
            {badgeCount > 0 && (
              <span className="parent-portal-picker-badge" aria-label={`${badgeCount} nieuwe activite${badgeCount === 1 ? 'it' : 'iten'}`}>
                {badgeCount > 9 ? '9+' : badgeCount}
              </span>
            )}
          </button>
          );
        })}
      </div>,
      document.body,
    );
  };
  const portalView = embeddedPortalView !== null
    ? embeddedPortalView
    : portalViewState;
  useEffect(() => {
    const isOpen = portalView !== 'menu' && activeTab === 'activities';
    if (isOpen && !activitiesOpenRef.current) loadActivities(true);
    activitiesOpenRef.current = isOpen;
  }, [portalView, activeTab, loadActivities]);
  const setPortalView = useCallback((nextView) => {
    if (onEmbeddedPortalViewChange) {
      onEmbeddedPortalViewChange(nextView);
      return;
    }
    setPortalViewState(nextView);
  }, [onEmbeddedPortalViewChange]);
  const swallowChildActionEvent = useCallback((event) => {
    event.preventDefault();
    event.stopPropagation();
  }, []);
  const activeTabMeta = TABS.find((tab) => tab.id === activeTab) || TABS[0];
  const showingMenu = portalView === 'menu';
  const returnToPreviousPortalScreen = () => {
    if (showingMenu) onClose?.();
    else setPortalView('menu');
  };
  const renderPortalChildPicker = ({ selectedUid = selectedChildUid, onSelect = setSelectedChildUid, placeholder = 'Kind' } = {}) => children.length > 0 ? (
    <div className="parent-portal-picker">
      <button
        type="button"
        className="parent-btn-outline parent-btn-outline--compact parent-btn-outline--picker"
        aria-label="Kies kind"
        aria-haspopup="listbox"
        aria-expanded={childDropdownOpen}
        onClick={(event) => toggleChildPicker(event, { selectedUid, onSelect })}
      >
        <span className="parent-child-picker-label">
          {children.find(c => c.uid === selectedUid)?.displayName || placeholder}
        </span>
        <ChevronDown size={16} aria-hidden="true" />
      </button>
    </div>
  ) : null;
  const renderPortalContent = () => (
    <>

            {/* Tab 1 — Kind toevoegen */}
            {activeTab === 'add' && (
              <div className="parent-portal-view parent-portal-view--add">
                <form onSubmit={createChild} className="parent-portal-form parent-portal-form-card">
                  <p className="parent-portal-form-intro">
                    Maak een account aan voor uw kind. Het kind logt in met gebruikersnaam en wachtwoord.
                  </p>
                  <div className="parent-portal-form-field">
                    <label className="parent-portal-form-label" htmlFor="child-name">Naam</label>
                    <input
                      id="child-name"
                      name="childName"
                      className="parent-input"
                      type="text"
                      placeholder="Naam van het kind"
                      aria-label="Naam van het kind"
                      autoComplete="off"
                      value={childName}
                      onChange={e => setChildName(e.target.value)}
                      required
                    />
                  </div>
                  <div className="parent-portal-form-field">
                    <label className="parent-portal-form-label" htmlFor="child-username">Gebruikersnaam</label>
                    <div className="parent-portal-username-field">
                      <input
                        id="child-username"
                        name="childUsername"
                        className="parent-input"
                        type="text"
                        placeholder="Gebruikersnaam (bijv. jan_2014)"
                        aria-label="Gebruikersnaam"
                        autoComplete="off"
                        value={childUsername}
                        onChange={e => {
                          setChildUsername(e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, ''));
                          setCreateUsernameStatus('');
                          setCreateError('');
                        }}
                        onBlur={() => validateCreateUsername()}
                        autoCapitalize="none"
                        autoCorrect="off"
                        required
                        minLength={3}
                        maxLength={20}
                      />
                      {createUsernameReady && (
                        <span className="parent-portal-username-ready" title="Gebruikersnaam beschikbaar" aria-label="Gebruikersnaam beschikbaar">
                          <Check />
                        </span>
                      )}
                    </div>
                  </div>
                  {createUsernameStatus !== 'Beschikbaar' && (
                    <div
                      className={`parent-portal-helper-text${createUsernameStatus ? ' is-error' : ''}`}
                    >
                      {createUsernameLoading
                        ? 'Gebruikersnaam controleren…'
                        : createUsernameStatus || '3–20 tekens · alleen letters, cijfers en _. Deze loginnaam is uniek binnen Pulse.'}
                    </div>
                  )}
                  <div className="parent-portal-form-field">
                    <label className="parent-portal-form-label" htmlFor="child-password">Wachtwoord</label>
                    <div className="parent-portal-password-field">
                      <input
                        id="child-password"
                        name="childPassword"
                        className="parent-input"
                        type={showCreatePw ? 'text' : 'password'}
                        placeholder="Wachtwoord (minimaal 6 tekens)"
                        aria-label="Wachtwoord"
                        autoComplete="new-password"
                        value={childPassword}
                        onChange={e => setChildPassword(e.target.value)}
                        required
                        minLength={6}
                      />
                      <button
                        type="button"
                        className="parent-portal-password-toggle"
                        aria-label={showCreatePw ? 'Wachtwoord verbergen' : 'Wachtwoord tonen'}
                        onClick={() => setShowCreatePw(p => !p)}
                      >
                        {showCreatePw ? <EyeOff size={18} aria-hidden="true" /> : <EyeOn size={18} aria-hidden="true" />}
                      </button>
                    </div>
                  </div>
                  <button className="parent-btn-primary" type="submit" disabled={!canCreateChild}>
                    {createLoading ? 'Aanmaken…' : 'Kindaccount aanmaken →'}
                  </button>
                </form>
                {createError && <div className="parent-error" role="alert" aria-live="assertive"><span aria-hidden="true">⚠️ </span>{createError}</div>}
              </div>
            )}

            {/* Tab 2 — Mijn kinderen */}
            {activeTab === 'children' && (
                <div className="parent-portal-view parent-portal-view--children">
                {childError && <div className="parent-error" role="alert" aria-live="assertive"><span aria-hidden="true">⚠️ </span>{childError}</div>}
                {childSuccess && <div className="parent-success" role="status" aria-live="polite">{childSuccess}</div>}

                {loading ? (
                  <div className="parent-portal-empty-state">Laden…</div>
                ) : children.length === 0 ? (
                  <div className="parent-portal-empty-state" role="status" aria-live="polite">
                    <Users size={40} color="#ccc" style={{ marginBottom: 8 }} aria-hidden="true" />
                    <p>Nog geen kinderen toegevoegd.</p>
                    <p className="parent-portal-inline-sub">Voeg een kind toe via het tabblad "Kind toevoegen".</p>
                  </div>
                ) : children.filter((child) => !selectedChildUid || child.uid === selectedChildUid).map(child => (
                  <div
                    key={child.uid}
                    className={`parent-portal-stack${changingPwUid === child.uid || editingUsernameUid === child.uid || pauseEditorUid === child.uid ? ' parent-portal-stack--editing' : ''}`}
                  >
                    {(() => {
                      const pf = child.pausedFeatures || { chat: false, call: false, video: false };
                      const anyPaused = pf.chat || pf.call || pf.video;
                      return (
                    <div className={`parent-child-row${anyPaused ? ' paused' : ''}`}>
                      {/* Rij 1: Avatar + naam */}
                      <div className="pd-child-head" style={{ display:'flex', alignItems:'flex-start', gap:12 }}>
                        <div className="parent-child-avatar" style={{ flexShrink:0 }}>
                          {child.photoURL
                            ? <img src={child.photoURL} alt={child.displayName} style={{ width:'100%', height:'100%', borderRadius:'999px', objectFit:'cover' }} />
                            : getInitials(child.displayName)}
                        </div>
                        <div className="parent-child-copy">
                          <div className="parent-child-header-row">
                            <div className="parent-child-title-group">
                              <div className="parent-child-name">{child.displayName}</div>
                              {child.username && <div className="parent-child-username">@{child.username}</div>}
                            </div>
                          </div>
                        </div>
                      </div>

                      {/* Rij 2: Knoppen uitgelijnd met avatar */}
                      <div
                        className="pd-child-control-row"
                        onClick={(e) => e.stopPropagation()}
                        onMouseDown={swallowChildActionEvent}
                        onPointerDown={swallowChildActionEvent}
                        onTouchStart={swallowChildActionEvent}
                      >
                        <div className="pd-child-top-actions pd-child-top-actions--inline">
                          {child.canInviteCoparent && (
                            <button type="button" className="parent-btn-outline pd-child-top-action pd-child-top-action--assign" aria-label={`Wijs ${child.displayName} toe aan andere ouder`} title="Kind toewijzen" style={{ padding:'4px 6px', fontSize: 11, display:'flex', alignItems:'center', gap:6 }}
                              onMouseDown={swallowChildActionEvent}
                              onPointerDown={swallowChildActionEvent}
                              onTouchStart={swallowChildActionEvent}
                              onClick={(e) => { e.preventDefault(); e.stopPropagation(); setPauseEditorUid(null); setInviteModal({ uid: child.uid, displayName: child.displayName }); setInviteEmail(''); setInviteError(''); setInviteSuccess(''); }}>
                              <UserPlus2 size={14} aria-hidden="true" />
                            </button>
                          )}
                          <button type="button" className="parent-btn-outline pd-child-top-action" aria-label={`Wijzig wachtwoord voor ${child.displayName}`} title="Wachtwoord wijzigen"
                            onMouseDown={swallowChildActionEvent}
                            onPointerDown={swallowChildActionEvent}
                            onTouchStart={swallowChildActionEvent}
                            onClick={(e) => { e.preventDefault(); e.stopPropagation(); setPauseEditorUid(null); setChangingPwUid(child.uid); setNewPassword(''); setPwError(''); setPwSuccess(''); setShowNewPw(false); }}
                            style={{ padding:'4px 6px' }}>
                            <KeyRound size={15} aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            className="parent-btn-outline pd-child-top-action"
                            aria-label={`Beheer gebruikersnaam voor ${child.displayName}`}
                            title="Gebruikersnaam beheren"
                            onMouseDown={swallowChildActionEvent}
                            onPointerDown={swallowChildActionEvent}
                            onTouchStart={swallowChildActionEvent}
                            onClick={(e) => {
                              e.preventDefault();
                              e.stopPropagation();
                              setPauseEditorUid(null);
                              setEditingUsernameUid(child.uid);
                              setEditingUsername(child.username || '');
                              setUsernameError('');
                              setUsernameSuccess('');
                            }}
                            style={{ padding:'4px 6px' }}
                          >
                            <MagicEdit size={15} aria-hidden="true" />
                          </button>
                          <button
                              type="button"
                              className="parent-btn-orange pd-child-top-action pd-child-pause-trigger"
                              aria-label={`Kies functies om te pauzeren voor ${child.displayName}`}
                              title="Pauzeren"
                              aria-expanded={pauseEditorUid === child.uid}
                              onMouseDown={swallowChildActionEvent}
                              onPointerDown={swallowChildActionEvent}
                              onTouchStart={swallowChildActionEvent}
                              onClick={e => { e.preventDefault(); e.stopPropagation(); setChangingPwUid(null); setEditingUsernameUid(null); setPauseEditorUid(current => current === child.uid ? null : child.uid); }}
                            >
                              <PauseCircle size={18} aria-hidden="true" />
                          </button>
                          <button type="button" className="parent-btn-outline pd-child-top-action" aria-label={`Verwijder account van ${child.displayName}`} style={{ color:'#ef4444', borderColor:'#ef4444', padding:'4px 6px' }}
                            onMouseDown={swallowChildActionEvent}
                            onPointerDown={swallowChildActionEvent}
                            onTouchStart={swallowChildActionEvent}
                            onClick={(e) => { e.preventDefault(); e.stopPropagation(); setPauseEditorUid(null); setConfirmDelete({ uid: child.uid, displayName: child.displayName }); }}>
                            <Trash2 size={15} color="#ef4444" aria-hidden="true" />
                          </button>
                        </div>
                      </div>
                    </div>
                      );
                    })()}

                    {/* Wachtwoord wijzigen inline */}
                    {editingUsernameUid === child.uid && (
                      <div className="parent-child-inline-editor">
                        <p className="parent-child-inline-editor__copy">
                          Gebruikersnaam voor <strong>{child.displayName}</strong>. Deze loginnaam is uniek binnen Pulse en alleen door de ouder te wijzigen.
                        </p>
                        <div className="parent-child-inline-editor__actions">
                          <input
                            className="parent-input"
                            type="text"
                            placeholder="Gebruikersnaam"
                            aria-label="Gebruikersnaam van kind"
                            value={editingUsername}
                            onChange={e => {
                              setEditingUsername(e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, ''));
                              setUsernameError('');
                              setUsernameSuccess('');
                            }}
                            minLength={3}
                            maxLength={20}
                            autoCapitalize="none"
                            autoCorrect="off"
                          />
                            <button
                            type="button"
                            className="parent-child-inline-editor__icon-btn parent-child-inline-editor__icon-btn--confirm"
                            aria-label={`Sla gebruikersnaam op voor ${child.displayName}`}
                            onClick={() => changeChildUsername(child.uid)}
                            disabled={usernameSaving || !editingUsername.trim()}
                            title="Gebruikersnaam opslaan">
                            <Check size={22} aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            className="parent-child-inline-editor__icon-btn parent-child-inline-editor__icon-btn--cancel"
                            aria-label={`Annuleer gebruikersnaambewerking voor ${child.displayName}`}
                            onClick={() => { setEditingUsernameUid(null); setEditingUsername(''); setUsernameError(''); setUsernameSuccess(''); }}
                            title="Annuleren">
                            <Cancel size={22} aria-hidden="true" />
                          </button>
                        </div>
                        <div className="parent-child-inline-editor__hint">3–20 tekens · alleen letters, cijfers en _</div>
                        {usernameError && <div className="parent-error" role="alert" aria-live="assertive"><span aria-hidden="true">⚠️ </span>{usernameError}</div>}
                        {usernameSuccess && <div className="parent-success" role="status" aria-live="polite"><span aria-hidden="true">✓ </span>{usernameSuccess}</div>}
                      </div>
                    )}

                    {changingPwUid === child.uid && (
                      <div className="parent-child-inline-editor">
                        <p className="parent-child-inline-editor__copy">Nieuw wachtwoord voor <strong>{child.displayName}</strong>:</p>
                        <div className="parent-child-inline-editor__actions">
                          <div className="parent-portal-password-field parent-portal-password-field--inline">
                            <input
                              className="parent-input"
                              type={showNewPw ? 'text' : 'password'}
                              placeholder="Minimaal 6 tekens"
                              aria-label="Nieuw wachtwoord"
                              value={newPassword}
                              onChange={e => setNewPassword(e.target.value)}
                              minLength={6}
                            />
                            <button
                              type="button"
                              className="parent-portal-password-toggle"
                              aria-label={showNewPw ? 'Wachtwoord verbergen' : 'Wachtwoord tonen'}
                              onClick={() => setShowNewPw(p => !p)}
                            >
                              {showNewPw ? <EyeOff size={16} aria-hidden="true" /> : <EyeOn size={16} aria-hidden="true" />}
                            </button>
                          </div>
                          <button
                            type="button"
                            className="parent-child-inline-editor__icon-btn parent-child-inline-editor__icon-btn--confirm"
                            aria-label={`Sla nieuw wachtwoord op voor ${child.displayName}`}
                            onClick={() => changePassword(child.uid)} disabled={pwLoading || newPassword.length < 6}
                            title="Opslaan">
                            <Check size={22} aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            className="parent-child-inline-editor__icon-btn parent-child-inline-editor__icon-btn--cancel"
                            aria-label={`Annuleer wachtwoordwijziging voor ${child.displayName}`}
                            onClick={() => { setChangingPwUid(null); setNewPassword(''); setPwError(''); setPwSuccess(''); }}
                            title="Annuleren">
                            <Cancel size={22} aria-hidden="true" />
                          </button>
                        </div>
                        {pwError && <div className="parent-error" role="alert" aria-live="assertive"><span aria-hidden="true">⚠️ </span>{pwError}</div>}
                        {pwSuccess && <div className="parent-success" role="status" aria-live="polite"><span aria-hidden="true">✓ </span>{pwSuccess}</div>}
                      </div>
                    )}

                    {pauseEditorUid === child.uid && (
                      <div className="parent-child-inline-editor parent-child-pause-editor">
                        <p className="parent-child-inline-editor__copy">Welke functies wil je pauzeren?</p>
                        <div className="parent-child-pause-options" role="group" aria-label={`Functies pauzeren voor ${child.displayName}`}>
                          {[
                            { id: 'chat', label: 'Chatten', icon: Message },
                            { id: 'call', label: 'Bellen', icon: Phone },
                            { id: 'video', label: 'Video', icon: Video },
                          ].map(({ id, label, icon: Icon }) => {
                            const paused = Boolean(child.pausedFeatures?.[id]);
                            const isPending = childAction?.childUid === child.uid && childAction.feature === id;
                            return (
                              <button
                                key={id}
                                type="button"
                                className={`parent-child-pause-option${paused ? ' is-paused' : ''}`}
                                aria-pressed={paused}
                                aria-busy={isPending || undefined}
                                disabled={Boolean(childAction)}
                                onClick={() => (paused ? resumeChild(child.uid, id) : pauseChild(child.uid, id))}
                              >
                                <Icon size={17} aria-hidden="true" />
                                {isPending ? 'Bezig…' : label}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}

            {/* Tab 3 — Contacten van kind */}
            {activeTab === 'contacts' && (
              <div className="parent-portal-view parent-portal-view--contacts">
                <p className="parent-section-sub parent-portal-inline-sub">Bekijk en beheer de contacten van uw kind. U kunt contacten blokkeren of verwijderen.</p>

                {contactsError && <div className="parent-error" role="alert"><span aria-hidden="true">⚠️ </span>{contactsError}</div>}

                {contactsLoading ? (
                  <div className="parent-portal-empty-state">Contacten laden…</div>
                ) : childContacts.length === 0 ? (
                  <div className="parent-portal-empty-state">
                    <Users size={32} color="#ccc" style={{ marginBottom: 8 }} aria-hidden="true" />
                    <p className="parent-portal-inline-sub">Dit kind heeft nog geen contacten.</p>
                  </div>
                ) : (
                  <div className="pd-contacts-list">
                    {childContacts.map(contact => (
                      <div key={contact.uid} className="pd-contact-row">
                        <UserAvatar
                          photoURL={contact.photoURL || contact.photoUrl || null}
                          displayName={contact.displayName}
                          className="pd-contact-avatar"
                          decorative
                        />
                        <div className="pd-contact-info">
                          <div className="pd-contact-name">{contact.displayName}</div>
                          <div className="pd-contact-sub">{contact.email || (contact.username ? `@${contact.username}` : '')}</div>
                        </div>
                        <div className="pd-contact-side">
                          {contact.isParentContact && (
                            <span className="pd-contact-status protected">Co-ouder</span>
                          )}
                          <div className="pd-contact-actions">
                            {contact.isParentContact ? (
                              <span className="pd-contact-protected-note">Beveiligd</span>
                            ) : (
                              <>
                                <button
                                  type="button"
                                  className="parent-btn-outline pd-contact-icon-action"
                                  style={{ color: contact.isBlocked ? '#22c55e' : '#f97316', borderColor: contact.isBlocked ? '#22c55e' : '#f97316', opacity: contactActionUid === contact.uid ? 0.6 : 1 }}
                                  disabled={contactActionUid === contact.uid}
                                  aria-label={contact.isBlocked ? 'Deblokkeren' : 'Blokkeren'}
                                  title={contact.isBlocked ? 'Deblokkeren' : 'Blokkeren'}
                                  onClick={() => contact.isBlocked
                                    ? parentUnblockContact(contactsChildUid, contact.uid)
                                    : parentBlockContact(contactsChildUid, contact.uid)
                                  }
                                >
                                  <Block size={17} aria-hidden="true" />
                                </button>
                                <button
                                  type="button"
                                  className="parent-btn-outline pd-contact-icon-action"
                                  style={{ color: '#ef4444', borderColor: '#ef4444', opacity: contactActionUid === contact.uid ? 0.6 : 1 }}
                                  disabled={contactActionUid === contact.uid}
                                  aria-label="Verwijderen"
                                  title="Verwijderen"
                                  onClick={() => setConfirmRemoveContact({
                                    childUid: contactsChildUid,
                                    targetUid: contact.uid,
                                    displayName: contact.displayName || contact.email || 'dit contact',
                                  })}
                                >
                                  <Trash2 size={17} aria-hidden="true" />
                                </button>
                              </>
                            )}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Tab 4 — Realtime locatie */}
            {activeTab === 'location' && (
              <div className="parent-portal-view parent-portal-view--location">
                <p className="parent-section-sub parent-portal-inline-sub">
                  Bekijk de laatst gedeelde live locatie van uw kinderen in ouderlijk toezicht.
                </p>

                {locationError && (
                  <div className="parent-error" role="alert">
                    <span aria-hidden="true">⚠️ </span>{locationError}
                  </div>
                )}

                {!locationStreamReady ? (
                  <div className="parent-portal-empty-state" role="status" aria-live="polite">
                    Locatie laden…
                  </div>
                ) : children.length === 0 ? (
                  <div className="parent-portal-empty-state" role="status" aria-live="polite">
                    <Users size={32} color="#ccc" style={{ marginBottom: 8 }} aria-hidden="true" />
                    <p className="parent-portal-inline-sub">Nog geen kinderen toegevoegd.</p>
                  </div>
                ) : (
                  <div className="pd-location-list">
                    {(selectedChildUid ? children.filter((child) => child.uid === selectedChildUid) : children).map((child) => {
                      const location = locationByChildUid[child.uid] || null;
                      const locationRefresh = locationRefreshByChildUid[child.uid] || {};
                      const hasFix = Boolean(location?.hasFix);
                      const ageMs = location?.updatedAtMs ? Math.max(0, Date.now() - location.updatedAtMs) : Infinity;
                      const statusClass = hasFix
                        ? (ageMs <= LOCATION_STALE_AFTER_MS ? 'live' : (ageMs <= LOCATION_OLD_AFTER_MS ? 'recent' : 'stale'))
                        : 'missing';
                      const statusLabel = hasFix
                        ? (ageMs <= LOCATION_STALE_AFTER_MS ? 'Live' : (ageMs <= LOCATION_OLD_AFTER_MS ? 'Recent' : 'Niet recent'))
                        : (location?.errorCode === 'PERMISSION_DENIED' ? 'Toestemming uit' : 'Geen locatie');
                      const mapsUrl = hasFix ? `https://www.google.com/maps?q=${location.lat},${location.lng}` : null;

                      return (
                        <article key={child.uid} className="pd-location-card">
                          <div className="pd-location-top">
                            <div className="pd-location-user">
                              <div className="pd-location-avatar" aria-hidden="true">
                                {child.photoURL
                                  ? <img src={child.photoURL} alt={child.displayName} className="pd-location-avatar-photo" />
                                  : getInitials(child.displayName)}
                              </div>
                              <div className="pd-location-meta">
                                <strong>{child.displayName}</strong>
                                <span>{formatLocationLastSeen(location?.updatedAtMs || 0)}</span>
                              </div>
                            </div>
                            <span className={`pd-location-status ${statusClass}`}>{statusLabel}</span>
                          </div>

                          {hasFix ? (
                            <div className="pd-location-body">
                              <LocationMapPreview
                                lat={location.lat}
                                lng={location.lng}
                                accuracy={location.accuracy}
                              />
                              <div className="pd-location-coords">
                                {location.lat.toFixed(5)}, {location.lng.toFixed(5)}
                              </div>
                              <div className="pd-location-details">
                                Nauwkeurigheid: {location.accuracy ? `±${Math.round(location.accuracy)} m` : 'onbekend'}
                              </div>
                              <div className="pd-location-actions">
                                <button
                                  type="button"
                                  className="parent-btn-outline pd-location-refresh"
                                  onClick={() => refreshChildLocation(child.uid)}
                                  disabled={locationRefresh.loading}
                                >
                                  {locationRefresh.loading ? 'Vernieuwen…' : 'Vernieuwen'}
                                </button>
                                <a className="parent-btn-outline pd-location-open-map" href={mapsUrl} target="_blank" rel="noreferrer">
                                  Open kaart
                                </a>
                              </div>
                              {locationRefresh.message && (
                                <p
                                  className={`pd-location-refresh-status${locationRefresh.message.includes('niet') ? ' is-error' : ''}`}
                                  role="status"
                                  aria-live="polite"
                                >
                                  {locationRefresh.message}
                                </p>
                              )}
                            </div>
                          ) : (
                            <div className="pd-location-empty">
                              {location?.errorCode === 'PERMISSION_DENIED'
                                ? 'Locatie-toestemming staat uit op het apparaat van dit kind.'
                                : (location?.errorMessage || 'Nog geen locatie van dit kind ontvangen.')}
                            </div>
                          )}
                        </article>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {/* Tab 5 — Activiteiten */}
            {activeTab === 'activities' && (
              <div className="parent-portal-view parent-portal-view--activities">
                {/* Compact activiteitenoverzicht voor geselecteerd kind */}
                {selectedChildUid && (
                  <div className="parent-portal-analytics-block">
                    {analyticsLoading && <div className="parent-portal-empty-state" role="status" aria-live="polite">Rapport laden…</div>}
                    {analyticsError && <div className="parent-error" role="alert" aria-live="assertive"><span aria-hidden="true">⚠️ </span>{analyticsError}</div>}
                    {analytics && !analyticsLoading && (() => {
                      const { profile, contacts, sessions, messaging } = analytics;
                      if (!profile || !sessions?.daily || !messaging || !contacts) return null;
                      const fmtSecs = s => { if (!s) return '0m'; const h = Math.floor(s/3600), m = Math.floor((s%3600)/60); return h > 0 ? `${h}u ${m}m` : `${m}m`; };
                      const getRelationLabel = (relation) => {
                        if (relation === 'familie') return 'Familie';
                        if (relation === 'vrienden') return 'Vriend';
                        return 'Contact';
                      };
                      const todayKey = new Date().toISOString().slice(0, 10);
                      const todaySession = sessions.daily.find(d => d.date === todayKey);
                      const analyticsContacts = Array.isArray(contacts.list) ? contacts.list : [];
                      const contactCounts = {
                        all: analyticsContacts.length,
                        familie: analyticsContacts.filter((contact) => (contact.relation || '').toLowerCase() === 'familie').length,
                        vrienden: analyticsContacts.filter((contact) => (contact.relation || '').toLowerCase() === 'vrienden').length,
                      };
                      const filteredContacts = (activityContactFilter === 'all'
                        ? analyticsContacts
                        : analyticsContacts.filter((contact) => (contact.relation || '').toLowerCase() === activityContactFilter)
                      ).slice().sort((a, b) => {
                        const relationOrder = { familie: 0, vrienden: 1 };
                        const relationDiff = (relationOrder[a.relation] ?? 9) - (relationOrder[b.relation] ?? 9);
                        if (relationDiff !== 0) return relationDiff;
                        return String(a.displayName || a.email || a.uid).localeCompare(String(b.displayName || b.email || b.uid), 'nl');
                      });
                      const visibleContacts = contactOverviewExpanded ? filteredContacts : filteredContacts.slice(0, 3);
                      const topContactCandidates = Array.isArray(messaging.topContacts) ? messaging.topContacts.filter((contact) => !contact.isGroup) : [];
                      const buildTopList = (metricKey) => topContactCandidates
                        .filter((contact) => Number(contact[metricKey] || 0) > 0)
                        .sort((a, b) => Number(b[metricKey] || 0) - Number(a[metricKey] || 0))
                        .slice(0, 3);
                      const topChatContacts = buildTopList('messagesSent');
                      const statusDot = profile.online
                        ? { background: '#22c55e', boxShadow: '0 0 0 2px #dcfce7' }
                        : { background: '#9ca3af' };
                      const usageCards = [
                        {
                          label: 'Schermtijd vandaag',
                          value: fmtSecs(todaySession?.seconds || 0),
                        },
                        {
                          label: 'Berichten',
                          value: messaging.totalMessagesSent || 0,
                        },
                        {
                          label: 'Contacten',
                          value: contacts.total || 0,
                        },
                      ];
                      return (
                        <div className="parent-activity-overview">
                          <div className="analytics-profile-card">
                            <div className="analytics-profile-avatar-shell">
                              <UserAvatar
                                photoURL={profile.photoURL || null}
                                displayName={profile.displayName}
                                className="analytics-profile-avatar"
                              />
                              <span className={`analytics-profile-status-dot${profile.online ? ' online' : ' offline'}`} style={statusDot} />
                            </div>
                            <div className="analytics-profile-main">
                              <div className="analytics-profile-info">
                                <div className="analytics-profile-heading">
                                  <span className="analytics-profile-name">{profile.displayName}</span>
                                  {profile.username && <span className="analytics-profile-username">@{profile.username}</span>}
                                </div>
                                <div className={`analytics-profile-status${profile.online ? ' analytics-profile-status--online' : ' analytics-profile-status--offline'}`}>
                                  {profile.online ? <><span aria-hidden="true">● </span>Online</> : `Offline · ${timeAgo(profile.lastSeen, 'Onbekend')}`}
                                </div>
                              </div>
                              <div className="analytics-profile-summary">
                                <div className="analytics-profile-summary-item">
                                  <strong>{contacts.total || 0}</strong>
                                  <span>contacten</span>
                                </div>
                                <div className="analytics-profile-summary-item">
                                  <strong>{messaging.totalMessagesSent || 0}</strong>
                                  <span>berichten</span>
                                </div>
                                <div className="analytics-profile-summary-item">
                                  <strong>{sessions.daily.filter(d => d.seconds > 0).length}</strong>
                                  <span>actieve dagen</span>
                                </div>
                              </div>
                            </div>
                          </div>

                          <div className="parent-usage-card analytics-section">
                            <div className="analytics-section-title"><Activity size={15} aria-hidden="true" /> Gebruik vandaag</div>
                            <div className="parent-usage-grid">
                              {usageCards.map(card => (
                                <div key={card.label} className="parent-usage-stat">
                                  <div className="parent-usage-value">{card.value}</div>
                                  <div className="parent-usage-label">{card.label}</div>
                                </div>
                              ))}
                            </div>
                          </div>

                          <div className="analytics-section parent-top-contacts-card">
                            <div className="analytics-section-title"><Users size={15} aria-hidden="true" /> Contactoverzicht</div>
                            <div className="parent-activity-filter-row" role="group" aria-label="Filter contacten">
                              {[
                                { id: 'all', label: 'Alle' },
                                { id: 'familie', label: 'Familie' },
                                { id: 'vrienden', label: 'Vrienden' },
                              ].map((filter) => (
                                <button
                                  key={filter.id}
                                  type="button"
                                  className={`parent-activity-filter-chip${activityContactFilter === filter.id ? ' active' : ''}`}
                                  aria-pressed={activityContactFilter === filter.id}
                                  onClick={() => {
                                    setActivityContactFilter(filter.id);
                                    setContactOverviewExpanded(false);
                                  }}
                                >
                                  {filter.label} <span className="parent-activity-filter-count">{contactCounts[filter.id]}</span>
                                </button>
                              ))}
                            </div>
                            {filteredContacts.length === 0 ? (
                              <div className="parent-top-contacts-empty">Geen contacten in deze filter.</div>
                            ) : (
                              <div className="parent-activity-contacts-list">
                                {visibleContacts.map((contact) => (
                                  <div key={contact.uid} className="parent-activity-contact-row">
                                    <UserAvatar
                                      photoURL={contact.photoURL || null}
                                      displayName={contact.displayName || contact.email || contact.uid}
                                      className="parent-top-contact-avatar"
                                      decorative
                                    />
                                    <div className="parent-top-contact-copy">
                                      <strong>{contact.displayName || contact.email || contact.uid}</strong>
                                      <span>
                                        {contact.username ? `@${contact.username}` : contact.email || getRelationLabel(contact.relation)}
                                      </span>
                                    </div>
                                    <span className="parent-activity-contact-tag">
                                      {getRelationLabel(contact.relation)}
                                    </span>
                                  </div>
                                ))}
                              </div>
                            )}
                            {filteredContacts.length > 3 && (
                              <button
                                type="button"
                                className="parent-contact-overview-more"
                                aria-expanded={contactOverviewExpanded}
                                onClick={() => setContactOverviewExpanded((expanded) => !expanded)}
                              >
                                {contactOverviewExpanded ? 'Minder tonen' : `Meer (${filteredContacts.length - 3})`}
                              </button>
                            )}
                          </div>

                          <div className="analytics-section parent-top-contacts-card">
                            <div className="analytics-section-title"><Users size={15} aria-hidden="true" /> Top 3 contacten</div>
                            <div className="parent-top-contacts-grid">
                              {[
                                { id: 'chat', title: 'Meest chat mee', items: topChatContacts, metric: (contact) => `${contact.messagesSent || 0} chats` },
                              ].map((section) => (
                                <div key={section.title} className="parent-top-contacts-column">
                                  <div className="parent-top-contacts-column-title">{section.title}</div>
                                  {section.items.length === 0 ? (
                                    <div className="parent-top-contacts-empty">Nog geen data.</div>
                                  ) : (
                                    <div className="parent-top-contacts-list">
                                      {section.items.map((contact, index) => (
                                        <div key={`${section.title}-${contact.uid || index}`} className="parent-top-contact-pill">
                                          <div className="parent-top-contact-rank" aria-hidden="true">{index + 1}</div>
                                          <UserAvatar
                                            photoURL={contact.photoURL || null}
                                            displayName={contact.name}
                                            className="parent-top-contact-avatar"
                                            decorative
                                          />
                                          <div className="parent-top-contact-copy">
                                            <strong>{contact.name}</strong>
                                            <span>{section.metric(contact)}</span>
                                          </div>
                                        </div>
                                      ))}
                                    </div>
                                  )}
                                </div>
                              ))}
                            </div>
                          </div>
                        </div>
                      );
                    })()}
                  </div>
                )}

                {/* Activiteitenlogboek */}
                <div className={`analytics-section parent-activity-log-card${activityLogExpanded ? ' is-expanded' : ''}`}>
                  <div className="analytics-section-title"><Activity size={15} aria-hidden="true" /> Activiteitenlog</div>
                  {filteredActivities.length === 0 ? (
                    <div className="parent-portal-empty-state" role="status" aria-live="polite">
                      <Activity size={32} color="#ccc" style={{ marginBottom: 8 }} aria-hidden="true" />
                      <p className="parent-portal-inline-sub">Nog geen activiteiten voor dit kind.</p>
                    </div>
                  ) : visibleActivities.map(a => (
                    <div key={a.id} className="parent-activity-row">
                      <div className="parent-activity-icon" aria-hidden="true">
                        {a.type === 'friend_request_sent'     && <UserPlus2 size={18} color="#3b82f6" aria-hidden="true" />}
                        {a.type === 'friend_request_accepted' && <UserCheck size={18} color="#22c55e" aria-hidden="true" />}
                        {a.type === 'friend_request_rejected' && <UserX     size={18} color="#ef4444" aria-hidden="true" />}
                        {a.type !== 'friend_request_sent' && a.type !== 'friend_request_accepted' && a.type !== 'friend_request_rejected' && <UserCheck size={18} color="#22c55e" aria-hidden="true" />}
                      </div>
                      <div style={{ flex: 1 }}>
                        <div className="parent-activity-text">{a.description}</div>
                        <div className="parent-activity-time">{timeAgo(a.createdAt)}</div>
                      </div>
                    </div>
                  ))}
                  {filteredActivities.length > 3 && (
                    <button
                      type="button"
                      className="parent-contact-overview-more"
                      aria-expanded={activityLogExpanded}
                      onClick={() => setActivityLogExpanded((expanded) => !expanded)}
                    >
                      {activityLogExpanded ? 'Minder tonen' : `Meer (${filteredActivities.length - 3})`}
                    </button>
                  )}
                </div>
              </div>
            )}
    </>
  );

  const renderPortalMenuRows = () => (
    <section className="contact-profile-card contact-profile-card--profile-actions contact-profile-card--parent-actions">
      {TABS.map((tab) => (
        <button
          type="button"
          key={tab.id}
          className="contact-profile-row-button"
          aria-label={tab.badge ? `${tab.label}, ${tab.badge} nieuwe activiteiten` : tab.label}
          onMouseDown={(event) => {
            event.stopPropagation();
          }}
          onClick={(event) => {
            event.preventDefault();
            event.stopPropagation();
            setActiveTab(tab.id);
            setPortalView('content');
          }}
        >
          <span className="contact-profile-row-icon parent-badge-anchor" aria-hidden="true">
            {tab.icon}
            {tab.badge && <span className="parent-badge parent-badge--inline">{tab.badge}</span>}
          </span>
          <span className="contact-profile-row-copy">
            <span className="contact-profile-row-title">{tab.label}</span>
          </span>
          <ArrowRight className="contact-profile-row-arrow" size={18} aria-hidden="true" />
        </button>
      ))}
    </section>
  );

  const renderInvitePage = () => {
    if (!inviteModal) return null;
    const closeOrSend = inviteSuccess ? closeInviteModal : sendCoparentInvite;
    const headerLabel = inviteSuccess
      ? 'Sluiten'
      : `Toewijzen${inviteEmail ? ' (1)' : ''}`;

    return (
      <ProfilePageShell
        panelRef={panelRef}
        scrollContent
        titleId="coparent-invite-title"
        title="Kind toewijzen"
        description={`Geef een andere ouder toegang tot ${inviteModal.displayName}.`}
        onBack={closeInviteModal}
        backLabel="Terug naar mijn kinderen"
        className="chat-side-panel contact-profile-panel parent-dashboard-panel coparent-invite-page-panel"
        headerAction={(
          <button
            type="button"
            className="contact-profile-edit-btn new-group-create-header-btn parent-invite-header-btn"
            disabled={!inviteSuccess && (inviteLoading || !inviteEmail.trim())}
            onClick={closeOrSend}
          >
            {inviteLoading ? 'Versturen…' : headerLabel}
          </button>
        )}
      >
        <section className="parent-portal-view parent-portal-view--invite">
          <p className="parent-section-sub">
            Geef een andere ouder toegang tot <strong>{inviteModal.displayName}</strong>. Zij ontvangen een uitnodiging per e-mail en kunnen daarna ook dit kind beheren.
          </p>

          {!inviteSuccess ? (
            <>
              <div className="contact-profile-field-label">Zoeken in mijn contacten</div>
              <label className="sr-only" htmlFor="coparent-contact-search">Zoeken in mijn contacten</label>
              <div className="new-group-page-search parent-invite-search-wrap">
                <Search size={20} aria-hidden="true" />
                <input
                  id="coparent-contact-search"
                  type="search"
                  placeholder="Zoek op naam, e-mail of gebruikersnaam"
                  value={inviteContactSearch}
                  onChange={e => setInviteContactSearch(e.target.value)}
                />
              </div>
              <div className="coparent-contact-results parent-invite-contact-list" aria-live="polite">
                {inviteContactsLoading ? (
                  <div className="coparent-contact-empty">Contacten laden…</div>
                ) : filteredInviteContacts.length > 0 ? (
                  filteredInviteContacts.map(contact => {
                    const email = contact.email || '';
                    const selected = inviteEmail === email;
                    const displayName = getInviteContactName(contact);

                    return (
                      <button
                        key={contact.uid || contact.id || email}
                        type="button"
                        className={`coparent-contact-option${selected ? ' selected' : ''}`}
                        aria-pressed={selected}
                        onClick={() => {
                          setInviteEmail(selected ? '' : email);
                          setInviteError('');
                        }}
                      >
                        <UserAvatar photoURL={contact.photoURL} displayName={displayName} className="sm" decorative />
                        <span className="coparent-contact-copy">
                          <strong>{displayName}</strong>
                          <span>{email}</span>
                        </span>
                        <span className="share-contact-page-selection" aria-hidden="true">
                          {selected && <Check size={18} className="share-contact-page-check" />}
                        </span>
                      </button>
                    );
                  })
                ) : (
                  <div className="coparent-contact-empty">Geen ouderaccount in je contacten gevonden. Voeg de ouder eerst toe als contact en probeer het daarna opnieuw.</div>
                )}
              </div>
              {inviteError && <div className="parent-error" role="alert" aria-live="assertive"><span aria-hidden="true">⚠️ </span>{inviteError}</div>}
            </>
          ) : (
            <div className="parent-success parent-invite-success" role="status" aria-live="polite">✓ {inviteSuccess}</div>
          )}
        </section>
      </ProfilePageShell>
    );
  };

  const parentOverlays = (
    <>
      {createSuccess && (
        <PulseConfirmSheet
          title="Account aangemaakt"
          description={createSuccess}
          tone="success"
          onClose={() => setCreateSuccess('')}
          actions={[
            { label: 'Klaar', tone: 'primary', icon: Check, onSelect: () => setCreateSuccess('') },
          ]}
        />
      )}

      {confirmDelete && (
        <PulseConfirmSheet
          title="Account verwijderen"
          description={`Weet u zeker dat u het account van ${confirmDelete.displayName} wilt verwijderen?`}
          onClose={() => {
            setConfirmDelete(null);
            setDeleteError('');
            setActiveTab('children');
            setPortalView('content');
          }}
          actions={[
            { label: 'Verwijderen', tone: 'danger', icon: Trash2, onSelect: () => deleteChild(confirmDelete.uid) },
          ]}
        >
          {deleteError && <div className="parent-error" role="alert" aria-live="assertive"><span aria-hidden="true">⚠️ </span>{deleteError}</div>}
        </PulseConfirmSheet>
      )}

      {confirmRemoveContact && (
        <PulseConfirmSheet
          title="Contact verwijderen"
          description={`Weet je zeker dat je ${confirmRemoveContact.displayName} wilt verwijderen?`}
          onClose={() => setConfirmRemoveContact(null)}
          actions={[
            {
              label: 'Contact verwijderen',
              tone: 'danger',
              icon: Trash2,
              onSelect: () => parentRemoveContact(confirmRemoveContact.childUid, confirmRemoveContact.targetUid),
            },
          ]}
        />
      )}

      {coparentInvitations.length > 0 && coparentInviteDialogOpen && (() => {
        const invitation = coparentInvitations[0];
        const isProcessing = invitationActionId === invitation.id;
        return (
          <PulseConfirmSheet
            title="Uitnodiging"
            description={(
              <>Wordt mede-ouder van {invitation.childName}. Uitgenodigd door: {invitation.fromParentName} ({invitation.fromParentEmail}).</>
            )}
            tone="info"
            onClose={() => setCoparentInviteDialogOpen(false)}
          >
            {invitationError && (
              <div className="parent-error" role="alert" aria-live="assertive">
                <span aria-hidden="true">⚠️ </span>{invitationError}
              </div>
            )}
            <div className="coparent-invitation-actions">
              <button
                type="button"
                className="coparent-invitation-action coparent-invitation-action--accept"
                disabled={isProcessing}
                onClick={() => acceptCoparentInvitation(invitation.id)}
              >
                {isProcessing ? 'Verwerken…' : 'Accepteren'}
              </button>
              <button
                type="button"
                className="coparent-invitation-action coparent-invitation-action--decline"
                disabled={isProcessing}
                onClick={() => declineCoparentInvitation(invitation.id)}
              >
                Weigeren
              </button>
            </div>
          </PulseConfirmSheet>
        );
      })()}
    </>
  );

  if (inviteModal) {
    return (
      <>
        {renderInvitePage()}
        {typeof document !== 'undefined' ? createPortal(parentOverlays, document.body) : null}
        {renderChildPickerMenu()}
      </>
    );
  }

  if (!embeddedInSidebarCluster) {
    return (
      <>
        <ProfilePageShell
          panelRef={panelRef}
          scrollContent
          titleId="parent-portal-title"
          title={showingMenu ? 'Ouderportaal' : activeTabMeta.label}
          description="Beheer kinderen, contacten, locatie en activiteiten vanuit dezelfde profielopbouw."
          onBack={returnToPreviousPortalScreen}
          backLabel={showingMenu ? 'Ouderportaal sluiten' : 'Terug naar ouderportaal overzicht'}
          headerAction={!showingMenu && activeTab === 'contacts'
            ? renderPortalChildPicker({ selectedUid: contactsChildUid, onSelect: setContactsChildUid, placeholder: 'Selecteer kind' })
            : !showingMenu && (activeTab === 'activities' || activeTab === 'children' || activeTab === 'location') ? renderPortalChildPicker({ onSelect: activeTab === 'activities' ? selectActivityChild : setSelectedChildUid }) : onClose ? (
            <button
              type="button"
              className="contact-profile-nav-btn contact-profile-close-btn"
              aria-label="Ouderdashboard sluiten"
              title="Sluiten"
              onClick={returnToPreviousPortalScreen}
            >
              <PulseCloseIcon size={22} aria-hidden="true" />
            </button>
          ) : null}
          className="chat-side-panel contact-profile-panel parent-dashboard-panel"
        >
          {showingMenu ? (
            <>
              {renderPortalMenuRows()}
            </>
          ) : (
            <>
              <section className={`contact-profile-card parent-dashboard-content-card parent-dashboard-content-card--${activeTab}`}>
                <div className="pd-layout pd-layout--sheet parent-dashboard-layout">
                  <div className={`pd-content pd-content--sheet parent-dashboard-content${activeTab === 'contacts' ? ' pd-content--contacts' : ''}`}>
                    {renderPortalContent()}
                  </div>
                </div>
              </section>
            </>
          )}
        </ProfilePageShell>
        {typeof document !== 'undefined' ? createPortal(parentOverlays, document.body) : null}
        {renderChildPickerMenu()}
      </>
    );
  }

  if (showingMenu) {
    return (
      <div className="pulse-sheet-list pulse-sheet-list--sidebar-actions parent-actions-list parent-actions-list--embedded" role="tablist" aria-label="Ouderportaal onderdelen">
        {TABS.map((t) => (
          <button
            type="button"
            key={t.id}
            className="chat-header-menu-item parent-actions-item parent-actions-item--embedded"
            aria-label={t.badge ? `${t.label}, ${t.badge} nieuwe activiteiten` : t.label}
            onMouseDown={(event) => {
              event.stopPropagation();
            }}
            onClick={(event) => {
              event.preventDefault();
              event.stopPropagation();
              setActiveTab(t.id);
              setPortalView('content');
            }}
          >
            <span className="parent-actions-icon" aria-hidden="true">
              {t.icon}
              {t.badge && <span className="parent-badge parent-badge--inline">{t.badge}</span>}
            </span>
            <span className="parent-actions-label">{t.label}</span>
          </button>
        ))}
      </div>
    );
  }

  return (
    <>
      <div className="parent-root parent-root--embedded">
        <div className="parent-container parent-container--embedded">
          <div className="parent-sheet-shell parent-sheet-shell--embedded">
            <div className="pd-layout pd-layout--sheet pd-layout--embedded">
              <div className="parent-embedded-content-shell">
                <div className={`pd-content pd-content--sheet pd-content--embedded${activeTab === 'contacts' ? ' pd-content--contacts' : ''}`}>
                  {renderPortalContent()}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
      {typeof document !== 'undefined' ? createPortal(parentOverlays, document.body) : null}
      {renderChildPickerMenu()}
    </>
  );
}
