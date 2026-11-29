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
- [ ] Controleer de navigatie op mobiel, tablet en desktop voor Profiel,
  Contacten, Oproepen, Portaal en Meer op echte apparaten.

## 2. Zichtbare actiefeedback

**Status: open**

- [ ] Maak bij berichtselectie altijd direct zichtbaar dat de selectiemodus
  actief is, inclusief een bereikbare actiebalk.
- [ ] Geef na verwijderen, pauzeren, blokkeren en vriendschapsverzoeken een
  duidelijke bevestiging of statusmelding.
- [ ] Maak fouten en netwerkvertraging zichtbaar, zodat een tik nooit zonder
  reactie lijkt te blijven.

## 3. Layout en ruimtegebruik

**Status: bezig**

- [ ] Verwijder resterende loze ruimte onder lijsten en boven de footer.
- [ ] Houd de zwevende footer op ieder scherm boven de Android-systeemnavigatie.
- [ ] Voorkom horizontaal scrollen en zichtbare, overbodige scrollbalken.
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
