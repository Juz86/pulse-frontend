# Pulse Openstaande Verbeterpunten

Dit is het vaste werkdocument voor gebruikersvriendelijkheid in Pulse. Gebruik
dit document als startpunt voor vervolgwerk totdat alle punten zijn afgerond.

## Werkwijze

- Werk verbeterpunten van boven naar beneden af, tenzij een probleem ernstiger is.
- Werk een onderdeel pas af nadat het is gecontroleerd met lint/tests en, waar
  relevant, op een echt Android-apparaat.
- Zet na elke afgeronde verbetering de status bij en benoem vervolgens het
  eerstvolgende openstaande onderdeel.

## 1. Consistente navigatie per schermformaat

**Status: bezig**

- [x] Berichtselectie vanuit Profiel volgt een schermafhankelijke route:
  mobiel opent het gesprek; tablet/desktop behoudt het zijpaneel naast de chat.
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
- [~] Footerroute gecontroleerd op een echte Android-tablet. De zwevende
  Profiel-footer gebruikt nu dezelfde Android-onderruimte als Chats en moet
  nog na de volgende AAB worden gecontroleerd in staande en liggende stand.
- [ ] Controleer na de volgende AAB op de tablet in liggende stand dat Chats,
  gesprekken en alle schermen vanuit Oproepen, Portaal en Meer steeds het
  volledige scherm vullen.
- [~] Desktopcontrole voor Profiel, Contacten, Oproepen, Portaal en Meer is
  bewust overgeslagen op verzoek van de gebruiker.

## 2. Zichtbare actiefeedback

**Status: open**

- [~] Berichtselectie toont nu direct een instructie, een live geselecteerd-
  teller en een bereikbare actiebalk. Controleer de weergave nog op een echt
  apparaat na de volgende AAB.
- [~] Verwijderen, pauzeren/hervatten, blokkeren/deblokkeren en
  vriendschapsverzoeken geven na een bevestigde backendreactie een duidelijke
  succes- of foutmelding. Controleer de weergave nog op een echt apparaat na
  de volgende AAB.
- [~] Bevestigingsvensters tonen tijdens netwerkacties `Bezig...`, blokkeren
  dubbel tikken en blijven open tot de actie is afgerond. Controleer dit nog
  op een echt apparaat na de volgende AAB.

## 3. Layout en ruimtegebruik

**Status: bezig**

- [~] Lijstonderruimte is gedeeld en bewust beperkt tot de ruimte die nodig is om de laatste rij achter de zwevende footer bereikbaar te houden. In tablet-ligstand gebruiken ook onderliggende Portaal- en Meer-schermen nu de volledige breedte. Controleer dit nog op een echt apparaat.
- [~] De vaste, zwevende en in een paneel ingebedde footer gebruiken nu dezelfde Android-onderruimte. Controleer de positie nog op telefoon en tablet met de systeemnavigatie zichtbaar.
- [~] De Pulse-appshell blokkeert horizontale overscroll; browser- en WebView-scrollbalken blijven binnen de app verborgen. Bewuste horizontale bedieningslijsten, zoals filters, blijven bruikbaar. Controleer dit nog op telefoon en tablet.
- [ ] Controleer deze punten op telefoon en tablet, staand en liggend.

## 4. Invoerervaring

**Status: open**

- [x] Invoervelden krijgen niet meer automatisch focus bij het openen van een
  scherm.
- [ ] Controleer dit opnieuw op alle formulieren en zoekvelden op echte apparaten.
- [ ] Houd plaatsaanduidingen en labels kort, concreet en volledig zichtbaar.
- [ ] Gebruik voor formulieren dezelfde opbouw en knoppenstijl.

## 5. Contacten en gesprekken

**Status: bezig**

- [x] Nieuwe chat en Nieuwe groep gebruiken dezelfde lijstbreedte en
  footeronderruimte als Contacten.
- [ ] Controleer het scrollgedrag op telefoon en tablet.
- [x] Vernieuw contacten en gesprekken direct na een kindaccount-verwijdering.
- [ ] Controleer de volledige kindaccount-verwijdering tegen de live backend.
- [ ] Maak bij elke verwijderactie duidelijk wat alleen lokaal verdwijnt en wat
  voor alle deelnemers wordt verwijderd.

## 6. Testdekking op echte apparaten

**Status: open**

- [ ] Test de belangrijkste stromen op telefoon en tablet, staand en liggend.
- [ ] Test toetsenbord open/dicht, footerpositie, profielpanelen,
  berichtselectie en ouderfuncties.
- [ ] Leg gevonden afwijkingen direct vast in dit document voordat ze worden
  opgelost.
