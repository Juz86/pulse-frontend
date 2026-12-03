# Pulse Openstaande Verbeterpunten

Dit is het vaste werkdocument voor gebruikersvriendelijkheid in Pulse. Gebruik
dit document als startpunt voor vervolgwerk totdat alle punten zijn afgerond.

## Werkwijze

- Werk verbeterpunten van boven naar beneden af, tenzij een probleem ernstiger is.
- Werk een onderdeel pas af nadat het is gecontroleerd met lint/tests en, waar
  relevant, op een echt Android-apparaat.
- Zet na elke afgeronde verbetering de status bij en benoem vervolgens het
  eerstvolgende openstaande onderdeel.

## Voorbereidingsronde voor de volgende appbuild

Deze ronde wordt volledig in broncode, automatische controles en documentatie
voorbereid. Een nieuwe AAB wordt pas gemaakt nadat deze zeven stappen klaar
zijn. De apparaatcontroles blijven daarna bewust openstaan: zij kunnen pas
worden afgevinkt met die nieuwe appversie op telefoon en tablet.

1. [~] **Navigatie per schermformaat.** De route voor berichtselectie vanuit
   Profiel sluit nu op telefoon en staande tablet het profiel en opent het
   gesprek; alleen brede ligstand houdt het profiel naast de chat. Automatische
   controle is groen; live controle wacht op de volgende appbuild.
2. [~] **Zichtbare actiefeedback.** Bevestigingsvensters blijven open tijdens
   netwerkacties, tonen `Bezig...` en voorkomen dubbel tikken. Mislukte
   berichtverwijderingen, vriendschapsverzoeken en deblokkeren geven feedback;
   een geweigerd vriendschapsverzoek blijft zichtbaar. Live controle wacht op
   de volgende appbuild.
3. [~] **Layout en ruimtegebruik.** Footeronderruimte, lijstonderruimte en
   verborgen scrollbalken zijn centraal gecontroleerd in de CSS. Controleer
   nog op telefoon en tablet, staand en liggend.
4. [~] **Invoerervaring.** Broncodecontrole bevestigt dat invoervelden geen
   `autoFocus` gebruiken; de liggende-tabletstijl voor Nieuw contact is
   compacter. Controleer alle formulieren en zoekvelden nog op apparaten.
5. [~] **Contacten en gesprekken.** Nieuwe chat en Nieuwe groep delen de
   lijst- en footerregels van Contacten. Verwijderkeuzes maken nu expliciet
   onderscheid tussen `Voor mezelf` en `Voor iedereen`; controleer de
   kindaccount-verwijdering nog tegen de live backend.
6. [ ] **Apparaatchecklist.** Test na de nieuwe appbuild op telefoon en tablet
   in staande en liggende stand: footer, toetsenbord, profielpanelen,
   berichtselectie, verwijderen, pauzeren, blokkeren en
   vriendschapsverzoeken.
7. [ ] **Registratie en releasebesluit.** Leg iedere afwijking in dit document
   vast. Maak pas daarna, en alleen met toestemming, een AAB voor verspreiding.

## Release-infrastructuur

**Status: geblokkeerd**

- [ ] **GitHub Actions-facturering herstellen.** De ondertekeningssecrets en
  workflow `Build Android Release AAB` zijn ingericht, maar de run van
  3 december 2026 kreeg vóór de eerste buildstap geen GitHub-runner toegewezen:
  `The job was not started because your account is locked due to a billing issue.`
  Herstel dit in GitHub via **Settings → Billing and licensing → Payment
  information**. Start daarna de workflow opnieuw en controleer dat het
  artifact `pulse-release-aab-*` beschikbaar komt.

## E2EE apparaatkoppeling

- [~] **Veilige lokale herstelroute.** Als Android de lokale beveiligde
  apparaatkoppeling niet kan openen, stopt Pulse nog steeds veilig met E2EE.
  De gebruiker krijgt nu een expliciete herstelkeuze: alleen na bevestiging
  worden lokale E2EE-sleutels en versleutelde berichtgegevens op dat apparaat
  verwijderd en wordt een nieuwe apparaatbinding aangemaakt. Andere apparaten
  en hun gegevens blijven ongemoeid. Controleer dit met een bewust ongeldige
  lokale binding op een testapparaat; wis nooit automatisch E2EE-opslag na een
  appupdate.

## 1. Consistente navigatie per schermformaat

**Status: bezig**

- [~] Berichtselectie vanuit Profiel volgt een schermafhankelijke route:
  alleen brede ligstand behoudt het zijpaneel naast de chat; telefoon en
  staande tablet openen het gesprek volledig. Tijdens de live controle op
  Lenovo TB330FU bleek de geïnstalleerde app nog de oude route te gebruiken:
  de knop veranderde naar `Bericht selecteren stoppen`, zonder het gesprek te
  tonen. De broncode is gecorrigeerd; controleer dit na een volgende appbuild.
  Op 1 december 2026 is brede ligstand met versie 1.0.51-e2ee-general
  gecontroleerd: Profiel bleef links open, het gesprek bleef zichtbaar en de
  selectiemodus toonde een instructiebalk. Staande tabletstand is eveneens
  geslaagd: Profiel sloot, het gesprek vulde het scherm en de selectiebalk
  met teller was bereikbaar. Alleen telefoon staat nog open.
- [x] Berichtselectie vanuit Contacten en Meer acties volgt dezelfde route.
- [x] Berichtselectie is beschikbaar voor één-op-één- en groepsgesprekken.
- [x] Gebruik Android-vensterklassen voor chatnavigatie: compact onder 600px,
  medium van 600px tot 840px en ruim vanaf 840px. Lage telefoonlandscape
  blijft bewust één scherm tonen.
- [x] Footerknoppen gebruiken één gedeelde opruimroute voor tijdelijke panelen
  voordat zij de bedoelde hoofdweergave openen.
- [x] Ouderportaal opent vanuit Chats, zodat sluiten of teruggaan niet naar
  Oproepen springt.
- [x] Footerroute gecontroleerd op een echte Android-telefoon: Jij,
  Chats, Oproepen, Portaal en Meer openen elk de juiste hoofdweergave.
- [x] Footerroute gecontroleerd op een echte Android-tablet in staande en
  liggende stand: Jij, Chats, Oproepen, Portaal en Meer openen de juiste
  hoofdweergave; de footer blijft volledig boven de systeemnavigatie.
- [x] Onderliggende schermen vanuit Oproepen, Portaal en Meer gecontroleerd
  op Lenovo TB330FU: `Mijn kinderen`, `Nieuwe oproep`, `Nieuwe groep`,
  Contacten, Locatie en Activiteiten openen in staande en liggende stand
  volgens de bedoelde schermverdeling. De afgekapt weergegeven
  plaatsaanduiding bij `Nieuw contact` blijft afzonderlijk geregistreerd
  onder Invoerervaring.
- [~] Desktopcontrole voor Profiel, Contacten, Oproepen, Portaal en Meer is
  bewust overgeslagen op verzoek van de gebruiker.

## 2. Zichtbare actiefeedback

**Status: open**

- [~] Berichtselectie toont op Lenovo TB330FU versie 1.0.51-e2ee-general een
  live teller en bereikbare actiebalk. De verwijderbevestiging legt het
  verschil tussen `Voor mezelf` en `Voor iedereen` duidelijk uit. Getest
  zonder een bericht te verwijderen. Controle op telefoon en de
  netwerkstatus tijdens een echte actie staat nog open. Op 1 december 2026
  opnieuw bevestigd in versie 1.0.52 op brede tablet-ligstand: Profiel bleef
  links naast het gesprek, de selectiecirkels waren zichtbaar en de teller
  `1 geselecteerd` met verwijderactie en sluitknop bleef volledig bereikbaar.
  Telefoon- en echte-netwerkactiecontrole staan nog open.
- [~] Verwijderen, pauzeren/hervatten, blokkeren/deblokkeren en
  vriendschapsverzoeken geven na een bevestigde backendreactie een duidelijke
  succes- of foutmelding. Ook netwerk- en serverfouten bij het versturen of
  accepteren van een vriendschapsverzoek krijgen nu feedback. Controleer de
  weergave nog op een echt apparaat na de volgende appbuild. De
  verwijder- en blokkeringbevestiging zijn op Lenovo TB330FU versie
  1.0.51-e2ee-general gecontroleerd en duidelijk zichtbaar; de acties zijn
  bewust geannuleerd. Een echte, omkeerbare pauze/hervat-test voor `Kind1`
  toonde direct de groene succesmelding en de bijgewerkte knopstatus. Fout-
  feedback is eveneens op Lenovo gecontroleerd door wifi tijdelijk uit te
  schakelen: de actie bleef terecht ongewijzigd, maar versie
  1.0.51-e2ee-general toonde de technische Engelse tekst `Failed to fetch`.
  De broncode vertaalt dit nu naar een heldere Nederlandse netwerkmelding en
  toont tijdens de actie `Bezig...`; verifieer dit na een volgende appbuild.
- [~] Broncode-audit afgerond voor blokkeren/deblokkeren en
  vriendschapsverzoeken: technische netwerkfouten worden vertaald naar een
  begrijpelijke Pulse-melding. Accepteren en weigeren van een
  vriendschapsverzoek blokkeren nu dubbel tikken en tonen op de actieve knop
  een bezigstatus. Automatische regressietest voor de foutvertaling is groen;
  controleer de weergave na de volgende appbuild.
- [~] Bevestigingsvensters tonen tijdens netwerkacties `Bezig...`, blokkeren
  dubbel tikken en blijven open tot de actie is afgerond. Controleer dit nog
  op een echt apparaat na de volgende AAB.
  Op 2 december 2026 is pauzeren en hervatten live gecontroleerd op Lenovo
  TB330FU versie 1.0.52 met Tahira: beide acties toonden direct een groene
  succesmelding en de knopstatus veranderde mee. De actie is na de test
  hersteld. Blokkeren en deblokkeren zijn daarna met Mehdi gecontroleerd:
  beide acties werkten en de oorspronkelijke, niet-geblokkeerde status is
  hersteld. De korte `Bezig...`-status was niet betrouwbaar vast te leggen.
  Bij een offline blokkeeractie op dezelfde tablet bleek de foutmelding achter
  de open bevestigingssheet te vallen. De broncode sluit die sheet nu eerst,
  zodat de foutmelding zichtbaar wordt; controleer dit na een volgende
  appbuild. Vriendschapsverzoeken en de bezigstatus tijdens een vertraagde
  netwerkactie blijven open.
- [~] Bij het inloggen toont een nieuw binnengekomen vriendschapsverzoek nu
  direct de acties `Weigeren` en `Accepteren` in de Pulse-melding. De melding
  sluit alleen na een geslaagde actie; tijdens de aanvraag wordt dubbel tikken
  geblokkeerd. De native Android-push behoudt zijn bestaande acties. Lint en
  alle 342 tests zijn groen; controleer deze inlogmelding na de volgende
  appbuild met een afzonderlijk testaccount.

## 3. Layout en ruimtegebruik

**Status: bezig**

- [~] Lijstonderruimte is gedeeld en bewust beperkt tot de ruimte die nodig is om de laatste rij achter de zwevende footer bereikbaar te houden. In tablet-ligstand gebruiken ook onderliggende Portaal- en Meer-schermen nu de volledige breedte. Controleer dit nog op een echt apparaat.
- [~] De vaste, zwevende en in een paneel ingebedde footer gebruiken nu dezelfde Android-onderruimte. Controleer de positie nog op telefoon en tablet met de systeemnavigatie zichtbaar.
- [~] De Pulse-appshell blokkeert horizontale overscroll; browser- en WebView-scrollbalken blijven binnen de app verborgen. Bewuste horizontale bedieningslijsten, zoals filters, blijven bruikbaar. Controleer dit nog op telefoon en tablet.
- [~] Lenovo TB330FU versie 1.0.51-e2ee-general gecontroleerd in staande en
  liggende stand: de footer bleef boven de systeemnavigatie, lijsten bleven
  onder de zwevende footer bereikbaar en er was geen onbedoelde horizontale
  scrollbalk. Telefooncontrole staat nog open. Op 2 december 2026 is in de
  reguliere Pulse-app 1.0.52 opnieuw bevestigd dat Nieuwe chat en Nieuwe
  groep zonder zichtbare scrollbalk zelfstandig onder de footer scrollen.

## 4. Invoerervaring

**Status: open**

- [x] Invoervelden krijgen niet meer automatisch focus bij het openen van een
  scherm. Gecontroleerd op Lenovo TB330FU versie 1.0.51-e2ee-general: Nieuw
  contact opent zonder toetsenbord; het toetsenbord verschijnt pas na een tik
  in het e-mailveld.
- [~] Nieuw contact en Nieuwe groep op Lenovo TB330FU gecontroleerd: geen
  veld krijgt focus of opent het toetsenbord bij binnenkomst. Controleer de
  overige formulieren en zoekvelden, plus telefoon, nog op echte apparaten.
- [ ] Houd plaatsaanduidingen en labels kort, concreet en volledig zichtbaar.
  Gevonden op Lenovo TB330FU in liggende stand: de plaatsaanduiding van
  `Nieuw contact` werd rechts afgekapt. De liggende-tabletstijl is lokaal
  compacter gemaakt; controleer dit na een volgende appbuild. Op versie
  1.0.51-e2ee-general is de invoer nog steeds rechts afgekapt
  (`naam@voorbeeld.nl of kind@pulse.intern...`); dit is een open layoutfout.
  Op 1 december 2026 opnieuw gecontroleerd op Lenovo TB330FU met versie
  1.0.52: de placeholder is nog steeds rechts afgekapt in tablet-ligstand.
  Bij een tik opent het toetsenbord correct, maar schuift het invoerveld te
  hoog onder de kopbalk. De CSS-correctie is op 2 december 2026 lokaal
  voorbereid en lint/tests zijn groen. De placeholder gebruikt nu een vaste
  compactere lettergrootte in de smalle tabletkolom; beide punten wachten op
  hercontrole in de volgende appbuild.
- [ ] Gebruik voor formulieren dezelfde opbouw en knoppenstijl.

## 5. Contacten en gesprekken

**Status: bezig**

- [x] Nieuwe chat en Nieuwe groep gebruiken dezelfde lijstbreedte en
  footeronderruimte als Contacten.
- [~] Scrollgedrag gecontroleerd op Lenovo TB330FU in staande en liggende
  stand: Nieuwe chat en Nieuwe groep hebben een even brede lijst, een vaste
  zoekbalk en een bereikbare laatste rij boven de zwevende footer.
  Telefooncontrole staat nog open. Op 1 december 2026 opnieuw bevestigd op
  versie 1.0.52 in liggende stand: ook de laatste rij van Nieuwe groep blijft
  volledig bereikbaar boven de footer. Op 2 december 2026 opnieuw bevestigd
  in de reguliere Pulse-app 1.0.52: beide lijsten scrollen zelfstandig,
  zonder zichtbare scrollbar of horizontale verschuiving. Telefooncontrole
  blijft open.
- [x] Vernieuw contacten en gesprekken direct na een kindaccount-verwijdering.
- [x] Volledige kindaccount-verwijdering gecontroleerd tegen de live backend
  op 1 december 2026 met het expliciet aangewezen testaccount
  `hassan@pulse.internal`: het account verdween direct uit Mijn kinderen,
  de chatlijst en de contactenlijst. De groep `broers` bleef bestaan met zes
  overige deelnemers; Hassan ontbrak uit Alle deelnemers.
- [~] De berichtdialoog maakt `Voor mezelf` en `Voor iedereen` expliciet
  onderscheidbaar. De kindaccountdialoog licht nu toe dat privéchats en
  oproepgeschiedenis met de ouder verdwijnen en dat groepsgesprekken van
  andere deelnemers behouden blijven. Op 2 december 2026 is deze uitleg live
  gecontroleerd op Lenovo TB330FU met Tahira, zonder de verwijdering te
  bevestigen. De berichtdialoog gebruikt dezelfde tekst in de broncode; de
  veilige live-opening daarvan staat nog open.

## 6. Testdekking op echte apparaten

**Status: open**

- [ ] Test de belangrijkste stromen op telefoon en tablet, staand en liggend.
- [ ] Test toetsenbord open/dicht, footerpositie, profielpanelen,
  berichtselectie en ouderfuncties.
- [ ] Leg gevonden afwijkingen direct vast in dit document voordat ze worden
  opgelost.
