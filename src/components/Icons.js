// src/components/Icons.js
import { MdReply as MdReplyIcon } from 'react-icons/md';
// Pulse's canonical icon catalog: filled icons for primary actions and
// outlined icons for secondary navigation and utility actions.
export { MdAdd           as Plus }          from 'react-icons/md';
export { MdCall          as Phone }         from 'react-icons/md';
export { MdCallReceived  as PhoneCall }     from 'react-icons/md';
export { MdPhoneForwarded as PhoneOutgoing } from 'react-icons/md';
export { MdPhoneMissed    as PhoneMissed }   from 'react-icons/md';
export { MdCallEnd       as PhoneEnd }      from 'react-icons/md';
export { MdVideocam      as Video }         from 'react-icons/md';
export { MdVideocamOff   as VideoOff }      from 'react-icons/md';
export { MdCameraAlt     as Camera }        from 'react-icons/md';
export { MdCameraswitch  as CameraSwitch }  from 'react-icons/md';
export { MdMic           as Mic }           from 'react-icons/md';
export { MdMicOff        as MicOff }        from 'react-icons/md';
export { MdVolumeUp      as Speaker }       from 'react-icons/md';
export { MdSearch        as Search }        from 'react-icons/md';
export { MdChat          as Message }       from 'react-icons/md';
/* Los Pulse-chatwolkje voor navigatie, zonder de gekleurde logotegel. */
export const ChatDots = ({ size = 24, ...props }) => (
  <svg {...props} width={size} height={size} viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
    <path d="M12 3.2c-5.35 0-9.5 3.2-9.5 7.7 0 2.85 1.65 5.2 4.3 6.52-.04 1.35-.64 2.66-1.6 3.53 2.33-.22 4.08-1.1 5.26-2.36.5.06 1.01.09 1.54.09 5.35 0 9.5-3.2 9.5-7.78S17.35 3.2 12 3.2Z" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
    <circle cx="7.8" cy="10.9" r="1.2" fill="currentColor" />
    <circle cx="12" cy="10.9" r="1.2" fill="currentColor" />
    <circle cx="16.2" cy="10.9" r="1.2" fill="currentColor" />
  </svg>
);
export { MdGroup         as Users }         from 'react-icons/md';
export { MdPerson        as User }          from 'react-icons/md';
export { MdPersonAdd     as UserPlus }      from 'react-icons/md';
export { MdDarkMode      as Moon }          from 'react-icons/md';
export { MdLightMode     as Lightbulb }     from 'react-icons/md';
export { MdSend          as Send }          from 'react-icons/md';
export { MdDone          as Check }         from 'react-icons/md';
export { MdDoneAll       as CheckDouble }   from 'react-icons/md';
export { MdSchedule      as Clock }         from 'react-icons/md';
export { MdDelete        as Delete }        from 'react-icons/md';
export { MdClose         as Cancel }        from 'react-icons/md';
export { MdEdit          as MagicEdit }     from 'react-icons/md';
export { MdLogout        as Logout }        from 'react-icons/md';
export { MdLogin         as Login }         from 'react-icons/md';
export { MdShare         as Share }         from 'react-icons/md';
export { MdPalette       as Palette }       from 'react-icons/md';
export { MdImage         as ImageIcon }     from 'react-icons/md';
export { MdCircle        as ColorCircle }   from 'react-icons/md';
export { MdGridView      as LayoutTemplate } from 'react-icons/md';
export { MdVisibility    as EyeOn }          from 'react-icons/md';
export { MdVisibilityOff as EyeOff }         from 'react-icons/md';
export { MdPersonAddAlt1 as UserCheck }      from 'react-icons/md';
export { MdPersonAdd     as UserPlus2 }      from 'react-icons/md';
export { MdPersonRemove  as UserX }          from 'react-icons/md';
export { FaHandshake     as Handshake }      from 'react-icons/fa';
export { MdChildCare     as Child }          from 'react-icons/md';
export { MdOutlineEscalatorWarning as ParentAndChild } from 'react-icons/md';
export { MdClose         as XIcon }          from 'react-icons/md';
export { MdPauseCircle   as PauseCircle }    from 'react-icons/md';
export { MdPlayCircle    as PlayCircle }     from 'react-icons/md';
export { MdKey           as KeyRound }       from 'react-icons/md';
export { MdDeleteForever as Trash2 }         from 'react-icons/md';
export { MdTimeline      as Activity }       from 'react-icons/md';
export { MdEmail         as Mail }           from 'react-icons/md';
export { MdLock          as Lock }           from 'react-icons/md';
export { MdBlock         as Block }          from 'react-icons/md';
export { MdWifi          as Wifi }           from 'react-icons/md';
export { MdPhone         as PhoneIcon }      from 'react-icons/md';
export { MdSecurity      as Shield }         from 'react-icons/md';
export { MdFavorite      as Heart }          from 'react-icons/md';
export { MdThumbUp       as ThumbUp }        from 'react-icons/md';
export { MdNotifications    as Bell }        from 'react-icons/md';
export { MdNotificationsOff as BellOff }     from 'react-icons/md';
/* A forward action needs a curved arrow pointing right. Material's Reply
   glyph has the right visual weight; mirror it so it cannot be confused
   with the left-facing Beantwoorden action. */
export const Forward = ({ style, ...props }) => (
  <MdReplyIcon
    {...props}
    style={{ ...style, transform: `${style?.transform ? `${style.transform} ` : ''}scaleX(-1)` }}
  />
);
export { MdArrowBack       as ArrowLeft }    from 'react-icons/md';
export { MdOutlineArrowBack as ArrowLeftOutline } from 'react-icons/md';
/* De standaard Material-pijl oogt op sommige Android-WebViews als een
   rechthoekig blok. Deze dunne, eigen Pulse-pijl blijft in iedere ronde
   terugknop optisch gelijk — telefoon, tablet, licht en donker. */
export const PulseBackArrow = ({ size = 24, style, ...props }) => (
  <svg
    {...props}
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2.2"
    strokeLinecap="round"
    strokeLinejoin="round"
    style={style}
  >
    <path d="M15 5 8 12l7 7" />
  </svg>
);
/* Houd de sluitknop even licht en precies als de eigen terugknop.  Material's
   gevulde kruis wordt op sommige Android-WebViews te zwaar en hoekig. */
export const PulseCloseIcon = ({ size = 24, style, ...props }) => (
  <svg
    {...props}
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2.2"
    strokeLinecap="round"
    style={style}
  >
    <path d="m7 7 10 10" />
    <path d="m17 7-10 10" />
  </svg>
);
export { MdChevronRight    as ChevronRight } from 'react-icons/md';
export { MdFormatListBulleted as List }      from 'react-icons/md';
export { MdChecklist as Checklist }         from 'react-icons/md';
export { MdAlternateEmail  as AtSign }       from 'react-icons/md';
export { MdSmartphone      as Smartphone }   from 'react-icons/md';
export { MdOutlinePhone as PhoneOutline } from 'react-icons/md';
export { MdOutlineVideocam as VideoOutline } from 'react-icons/md';
export { MdOutlineSearch as SearchOutline } from 'react-icons/md';
export { MdOutlineChatBubble as MessageOutline } from 'react-icons/md';
export { MdOutlineGroup as UsersOutline } from 'react-icons/md';
export { MdOutlinePerson as UserOutline } from 'react-icons/md';
export { MdArrowForward    as ArrowRight }   from 'react-icons/md';
export { MdAdminPanelSettings as AdminIcon }   from 'react-icons/md';
export { MdSchool             as School }      from 'react-icons/md';
export { MdRefresh            as Refresh }     from 'react-icons/md';
export { MdExpandMore         as ChevronDown } from 'react-icons/md';
export { MdLabel              as Label }       from 'react-icons/md';
export { MdPushPin            as Pin }         from 'react-icons/md';
export { MdInfo               as InfoIcon }    from 'react-icons/md';
export { MdHome               as Home }        from 'react-icons/md';
export { MdEvent              as Calendar }    from 'react-icons/md';
export { MdCampaign           as Campaign }    from 'react-icons/md';
export { MdHistory            as History }     from 'react-icons/md';
export { MdAutoAwesome        as Sparkles }    from 'react-icons/md';
export { MdMoreVert           as MoreHoriz }   from 'react-icons/md';
export { MdReply              as Reply }       from 'react-icons/md';
export { MdContentCopy        as Copy }        from 'react-icons/md';
export { MdInsertEmoticon     as Smile }       from 'react-icons/md';
export { MdAddReaction        as AddReaction } from 'react-icons/md';
export { MdDownload           as Download }    from 'react-icons/md';
export { MdStorage            as Storage }     from 'react-icons/md';
export { MdAccessibilityNew   as Accessibility } from 'react-icons/md';
export { MdStar               as StarFilled }  from 'react-icons/md';
export { MdStarBorder         as StarOutline } from 'react-icons/md';
export { MdError              as ErrorIcon }   from 'react-icons/md';
export { MdWifiOff            as WifiOff }     from 'react-icons/md';
export { FaGlobeAmericas      as BrowserIcon } from 'react-icons/fa';
export { FaApple              as AppleIcon }   from 'react-icons/fa';
export { FaAndroid            as AndroidIcon } from 'react-icons/fa';
export { FaWindows            as WindowsIcon } from 'react-icons/fa';
