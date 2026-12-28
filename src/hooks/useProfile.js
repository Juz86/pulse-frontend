// src/hooks/useProfile.js
import { useState, useEffect, useRef } from 'react';
import { signOut, updateProfile as fbUpdateProfile, updatePassword } from 'firebase/auth';
import { auth, db, storage } from '../firebase';
import { doc, getDoc, updateDoc } from 'firebase/firestore';
import { ref as storageRef, uploadBytes, getDownloadURL, deleteObject } from 'firebase/storage';
import { getSocket, BACKEND_URL } from '../services/socket';
import { clearPulseUserStorage, normalizeHistoryRules, writeStoredHistoryRules } from '../utils';

export default function useProfile({ user, activeConv, setActiveConv, setConversations, showErrToast, setConfirmDialog, isParent = false }) {
  const socket = getSocket();

  async function authFetch(url, options = {}) {
    const token = await user.getIdToken();
    return fetch(url, { ...options, headers: { ...(options.headers || {}), 'Authorization': `Bearer ${token}` } });
  }

  // ── Profiel state ─────────────────────────────────────────────────────────
  const [profileTab,     setProfileTab]     = useState('overview');
  const [newName,        setNewName]        = useState(user.displayName || '');
  const [photoFile,      setPhotoFile]      = useState(null);
  const [photoPreview,   setPhotoPreview]   = useState(localStorage.getItem(`pulse_photo_${user.uid}`) || user.photoURL || null);
  const [profileLoading, setProfileLoading] = useState(false);
  const [profileMsg,     setProfileMsg]     = useState('');

  const [newUsername,      setNewUsername]      = useState('');

  const [newPassword,      setNewPassword]      = useState('');
  const [confirmPassword,  setConfirmPassword]  = useState('');
  const [showNewPassword,  setShowNewPassword]  = useState(false);
  const [passwordLoading,  setPasswordLoading]  = useState(false);
  const [passwordMsg,      setPasswordMsg]      = useState('');

  const [chatBg,        setChatBg]        = useState(null);
  const [chatBgLoading, setChatBgLoading] = useState(false);
  const [chatBgTab,     setChatBgTab]     = useState('foto');
  const [chatBgMsg,     setChatBgMsg]     = useState('');

  const [showAvatarBuilder, setShowAvatarBuilder] = useState(false);
  const [avatarOptions,     setAvatarOptions]     = useState(null);

  const [groupPhotoLoading, setGroupPhotoLoading] = useState(false);
  const [historyRules, setHistoryRules] = useState(() => normalizeHistoryRules());
  const [childHistoryRulesByUid, setChildHistoryRulesByUid] = useState({});
  const [historyChildren, setHistoryChildren] = useState([]);
  const [historySettingsLoading, setHistorySettingsLoading] = useState(false);
  const [historySettingsSavingTarget, setHistorySettingsSavingTarget] = useState('');
  const [historySettingsMsg, setHistorySettingsMsg] = useState('');

  const photoInputRef = useRef(null);
  const bgInputRef    = useRef(null);
  const blobUrlRef    = useRef(null);

  // Ruim blob URL op bij unmount
  useEffect(() => {
    return () => { if (blobUrlRef.current) URL.revokeObjectURL(blobUrlRef.current); };
  }, []);

  // ── Herstel profielfoto + laad chat achtergrond bij mount ────────────────
  useEffect(() => {
    if (!localStorage.getItem(`pulse_photo_${user.uid}`)) {
      getDoc(doc(db, 'users', user.uid)).then(d => {
        if (d.exists() && d.data().photoURL) {
          localStorage.setItem(`pulse_photo_${user.uid}`, d.data().photoURL);
          setPhotoPreview(d.data().photoURL);
        }
      }).catch(e => { console.warn('[Pulse] Fout:', e.message); });
    }
  }, [user.uid]);

  useEffect(() => {
    getDoc(doc(db, 'users', user.uid)).then(d => {
      if (!d.exists()) return;
      const { chatBackgroundURL, chatBackgroundColor, username } = d.data();
      if (chatBackgroundURL)        setChatBg({ type: 'photo', url: chatBackgroundURL });
      else if (chatBackgroundColor) setChatBg({ type: 'color', value: chatBackgroundColor });
      if (username) setNewUsername(username);
    }).catch(e => { console.warn('[Pulse] Fout:', e.message); });
  }, [user.uid]);

  // ── Helpers ───────────────────────────────────────────────────────────────
  function dataURLtoBlob(dataURL) {
    const [header, data] = dataURL.split(',');
    const mime  = (header.match(/:(.*?);/) || [])[1] || 'image/jpeg';
    const bstr  = atob(data);
    const u8arr = new Uint8Array(bstr.length);
    for (let i = 0; i < bstr.length; i++) u8arr[i] = bstr.charCodeAt(i);
    return new Blob([u8arr], { type: mime });
  }

  function resizeImageToBase64(file, size = 200) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      const url = URL.createObjectURL(file);
      img.onload = () => {
        const canvas = document.createElement('canvas');
        canvas.width = size; canvas.height = size;
        const ctx = canvas.getContext('2d');
        const min = Math.min(img.width, img.height);
        const sx  = (img.width  - min) / 2;
        const sy  = (img.height - min) / 2;
        ctx.drawImage(img, sx, sy, min, min, 0, 0, size, size);
        URL.revokeObjectURL(url);
        resolve(canvas.toDataURL('image/jpeg', 0.8));
      };
      img.onerror = reject;
      img.src = url;
    });
  }

  function handlePhotoChange(e) {
    const file = e.target.files[0];
    if (!file) return;
    setPhotoFile(file);
    if (blobUrlRef.current) URL.revokeObjectURL(blobUrlRef.current);
    blobUrlRef.current = URL.createObjectURL(file);
    setPhotoPreview(blobUrlRef.current);
    e.target.value = '';
  }

  // ── Profiel opslaan ───────────────────────────────────────────────────────
  async function saveProfile(e, { name = newName, includePhoto = true } = {}) {
    e?.preventDefault();
    const displayName = name.trim();
    if (!displayName) return false;
    setProfileLoading(true); setProfileMsg('');
    const hadPhoto = includePhoto && !!photoFile;
    try {
      let photoURL = localStorage.getItem(`pulse_photo_${user.uid}`) || user.photoURL || null;
      if (hadPhoto) {
        try { await deleteObject(storageRef(storage, `users/${user.uid}/profilePhoto`)); } catch (e) { console.warn('[Pulse] Fout:', e.message); }
        const ref    = storageRef(storage, `users/${user.uid}/profilePhoto`);
        const resized = await resizeImageToBase64(photoFile, 200);
        const blob   = dataURLtoBlob(resized);
        await uploadBytes(ref, blob, { contentType: 'image/jpeg' });
        photoURL = await getDownloadURL(ref);
        localStorage.setItem(`pulse_photo_${user.uid}`, photoURL);
      }
      await fbUpdateProfile(auth.currentUser, { displayName, photoURL: photoURL || null });
      if (hadPhoto) {
        await updateDoc(doc(db, 'users', user.uid), { photoURL: photoURL || null, avatarOptions: null });
      }
      authFetch(`${BACKEND_URL}/api/users`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ uid: user.uid, displayName, email: user.email, photoURL: photoURL || '' }),
      }).catch(e => { console.warn('[Pulse] Fout:', e.message); });
      socket?.emit('user:updated', { uid: user.uid, displayName, photoURL: photoURL || '' });
      if (hadPhoto) { setPhotoFile(null); setPhotoPreview(photoURL); }
      setNewName(displayName);
      setProfileMsg(hadPhoto ? 'Profielfoto opgeslagen!' : 'Opgeslagen!');
      return true;
    } catch (err) { setProfileMsg('Fout bij opslaan: ' + (err.message || err.code)); return false; }
    finally { setProfileLoading(false); }
  }

  // ── Wachtwoord wijzigen ───────────────────────────────────────────────────
  async function changePassword() {
    if (newPassword.length < 6)          { setPasswordMsg('Fout: Minimaal 6 tekens.'); return; }
    if (newPassword !== confirmPassword) { setPasswordMsg('Fout: Wachtwoorden komen niet overeen.'); return; }
    setPasswordLoading(true); setPasswordMsg('');
    try {
      await updatePassword(auth.currentUser, newPassword);
      setNewPassword(''); setConfirmPassword('');
      setPasswordMsg('Wachtwoord gewijzigd!');
    } catch (err) {
      if (err.code === 'auth/requires-recent-login') setPasswordMsg('Fout: Log opnieuw in om je wachtwoord te wijzigen.');
      else setPasswordMsg('Fout: ' + err.message);
    } finally { setPasswordLoading(false); }
  }

  // ── Chat achtergrond ──────────────────────────────────────────────────────
  async function uploadChatBgPhoto(file) {
    const ALLOWED = ['image/jpeg', 'image/png', 'image/webp'];
    if (!ALLOWED.includes(file.type)) { setChatBgMsg('Fout: alleen JPG, PNG of WEBP toegestaan.'); return; }
    if (file.size > 5 * 1024 * 1024)  { setChatBgMsg('Fout: bestand te groot (max 5 MB).'); return; }
    setChatBgLoading(true); setChatBgMsg('');
    try {
      await deleteObject(storageRef(storage, `users/${user.uid}/chatBackground`)).catch(e => { console.warn('[Pulse] Fout:', e.message); });
      const ref = storageRef(storage, `users/${user.uid}/chatBackground`);
      await uploadBytes(ref, file);
      const url = await getDownloadURL(ref);
      await updateDoc(doc(db, 'users', user.uid), { chatBackgroundURL: url, chatBackgroundColor: null });
      setChatBg({ type: 'photo', url });
      setChatBgMsg('Achtergrond opgeslagen!');
    } catch (err) { setChatBgMsg('Fout bij uploaden: ' + err.message); }
    finally { setChatBgLoading(false); }
  }

  async function saveChatBgColor(color) {
    setChatBgLoading(true); setChatBgMsg('');
    try {
      await deleteObject(storageRef(storage, `users/${user.uid}/chatBackground`)).catch(e => { console.warn('[Pulse] Fout:', e.message); });
      await updateDoc(doc(db, 'users', user.uid), { chatBackgroundURL: null, chatBackgroundColor: color });
      setChatBg({ type: 'color', value: color });
    } catch (err) { setChatBgMsg('Fout bij opslaan: ' + err.message); }
    finally { setChatBgLoading(false); }
  }

  async function removeChatBg() {
    setChatBgLoading(true); setChatBgMsg('');
    try {
      await deleteObject(storageRef(storage, `users/${user.uid}/chatBackground`)).catch(e => { console.warn('[Pulse] Fout:', e.message); });
      await updateDoc(doc(db, 'users', user.uid), { chatBackgroundURL: null, chatBackgroundColor: null });
      setChatBg(null);
    } catch (err) { setChatBgMsg('Fout bij verwijderen: ' + err.message); }
    finally { setChatBgLoading(false); }
  }

  // ── Groepsfoto uploaden ───────────────────────────────────────────────────
  async function uploadGroupPhoto(file) {
    if (!file || !activeConv?.id) return;
    if (!file.type.startsWith('image/')) {
      showErrToast('Alleen afbeeldingsbestanden zijn toegestaan');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      showErrToast('Groepsfoto mag maximaal 5 MB zijn');
      return;
    }
    setGroupPhotoLoading(true);
    try {
      const ref = storageRef(storage, `groups/${activeConv.id}/photo`);
      await uploadBytes(ref, file, { contentType: file.type });
      const url = await getDownloadURL(ref);
      await updateDoc(doc(db, 'conversations', activeConv.id), { photoURL: url });
      setActiveConv(prev => ({ ...prev, photoURL: url }));
      setConversations(prev => prev.map(c => c.id === activeConv.id ? { ...c, photoURL: url } : c));
    } catch { showErrToast('Foto uploaden mislukt'); }
    finally { setGroupPhotoLoading(false); }
  }

  // ── Account verwijderen ───────────────────────────────────────────────────
  function handleDeleteAccount() {
    if (!isParent) {
      showErrToast('Een kindaccount kan niet zelf worden verwijderd. Vraag een ouder om dit te regelen.');
      return;
    }

    setConfirmDialog({
      title: 'Account verwijderen',
      message: 'Weet je zeker dat je je account wilt verwijderen? Al je chats en gegevens worden permanent verwijderd.',
      confirmLabel: 'Account verwijderen',
      confirmIcon: 'trash',
      hideCancel: true,
      onConfirm: async () => {
        try {
          await authFetch(`${BACKEND_URL}/api/account/${user.uid}`, { method: 'DELETE' });
          clearPulseUserStorage(user.uid);
          await signOut(auth);
        } catch (err) { showErrToast('Verwijderen mislukt: ' + err.message); }
      },
    });
  }

  function openProfile() {
    setProfileMsg('');
    setNewName(user.displayName || '');
    setPhotoPreview(localStorage.getItem(`pulse_photo_${user.uid}`) || user.photoURL || null);
    setPhotoFile(null);
    getDoc(doc(db, 'users', user.uid)).then(snap => {
      if (!snap.exists()) return;
      const { photoURL, avatarOptions } = snap.data();
      if (avatarOptions) setAvatarOptions(avatarOptions);
      if (photoURL) {
        setPhotoPreview(photoURL);
        localStorage.setItem(`pulse_photo_${user.uid}`, photoURL);
      } else {
        setPhotoPreview(null);
        localStorage.removeItem(`pulse_photo_${user.uid}`);
      }
    }).catch(e => { console.warn('[Pulse] Fout:', e.message); });

    if (isParent) {
      authFetch(`${BACKEND_URL}/api/parent/settings`).then(async (res) => {
        if (!res.ok) return null;
        const data = await res.json().catch(() => ({}));
        const nextRules = normalizeHistoryRules(data?.historyRules);
        const nextChildDays = Object.fromEntries(
          (Array.isArray(data?.childHistoryRules) ? data.childHistoryRules : []).map((rule) => [
            rule.childUid,
            normalizeHistoryRules(rule),
          ])
        );
        setHistoryRules(nextRules);
        setChildHistoryRulesByUid(nextChildDays);
        setHistorySettingsMsg('');
        writeStoredHistoryRules(user.uid, nextRules);
      }).catch(() => {});

      authFetch(`${BACKEND_URL}/api/parent/children`).then(async (res) => {
        if (!res.ok) return null;
        const data = await res.json().catch(() => ([]));
        setHistoryChildren(Array.isArray(data) ? data : []);
      }).catch(() => {});
    }
  }

  async function loadHistorySettings() {
    if (!isParent) return;
    setHistorySettingsLoading(true);
    setHistorySettingsMsg('');
    try {
      const [settingsRes, childrenRes] = await Promise.all([
        authFetch(`${BACKEND_URL}/api/parent/settings`),
        authFetch(`${BACKEND_URL}/api/parent/children`),
      ]);
      const settingsData = await settingsRes.json().catch(() => ({}));
      const childrenData = await childrenRes.json().catch(() => ([]));
      if (!settingsRes.ok) throw new Error(settingsData.error || 'Geschiedenisinstellingen laden mislukt.');
      const nextRules = normalizeHistoryRules(settingsData?.historyRules);
      const nextChildDays = Object.fromEntries(
        (Array.isArray(settingsData?.childHistoryRules) ? settingsData.childHistoryRules : []).map((rule) => [
          rule.childUid,
          normalizeHistoryRules(rule),
        ])
      );
      setHistoryRules(nextRules);
      setChildHistoryRulesByUid(nextChildDays);
      setHistoryChildren(Array.isArray(childrenData) ? childrenData : []);
      writeStoredHistoryRules(user.uid, nextRules);
    } catch (err) {
      setHistorySettingsMsg(`Fout: ${err.message}`);
    } finally {
      setHistorySettingsLoading(false);
    }
  }

  async function saveHistorySettings() {
    if (!isParent) return;
    setHistorySettingsSavingTarget('parent');
    setHistorySettingsMsg('');
    try {
      const res = await authFetch(`${BACKEND_URL}/api/parent/settings/history`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(historyRules),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Geschiedenisinstellingen opslaan mislukt.');
      const nextRules = normalizeHistoryRules(data?.historyRules || historyRules);
      setHistoryRules(nextRules);
      writeStoredHistoryRules(user.uid, nextRules);
      window.dispatchEvent(new CustomEvent('pulse:history-retention-updated', {
        detail: { uid: user.uid, historyRules: nextRules },
      }));
      setHistorySettingsMsg('Geschiedenis van ouderaccount opgeslagen.');
    } catch (err) {
      setHistorySettingsMsg(`Fout: ${err.message}`);
    } finally {
      setHistorySettingsSavingTarget('');
    }
  }

  async function saveChildHistorySettings(childUid) {
    if (!isParent) return;
    const nextRules = normalizeHistoryRules(childHistoryRulesByUid[childUid]);
    setHistorySettingsSavingTarget(childUid);
    setHistorySettingsMsg('');
    try {
      const res = await authFetch(`${BACKEND_URL}/api/parent/child/${childUid}/settings/history`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(nextRules),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Geschiedenisinstellingen voor kind opslaan mislukt.');
      const savedRules = normalizeHistoryRules(data?.historyRules || nextRules);
      setChildHistoryRulesByUid((prev) => ({ ...prev, [childUid]: savedRules }));
      setHistorySettingsMsg('Geschiedenis van kindaccount opgeslagen.');
    } catch (err) {
      setHistorySettingsMsg(`Fout: ${err.message}`);
    } finally {
      setHistorySettingsSavingTarget('');
    }
  }

  return {
    // state
    profileTab, setProfileTab,
    newName, setNewName,
    photoPreview, setPhotoPreview,
    profileLoading, profileMsg, setProfileMsg,
    newUsername,
    newPassword, setNewPassword,
    confirmPassword, setConfirmPassword,
    showNewPassword, setShowNewPassword,
    passwordLoading, passwordMsg,
    chatBg, chatBgLoading, chatBgTab, setChatBgTab, chatBgMsg,
    showAvatarBuilder, setShowAvatarBuilder,
    avatarOptions, setAvatarOptions,
    groupPhotoLoading,
    historyRules, setHistoryRules,
    childHistoryRulesByUid, setChildHistoryRulesByUid,
    historyChildren,
    historySettingsLoading,
    historySettingsSavingTarget,
    historySettingsMsg,
    // refs
    photoInputRef, bgInputRef,
    // functions
    openProfile,
    handlePhotoChange, saveProfile, changePassword,
    uploadChatBgPhoto, saveChatBgColor, removeChatBg,
    uploadGroupPhoto, handleDeleteAccount,
    loadHistorySettings, saveHistorySettings, saveChildHistorySettings,
  };
}
