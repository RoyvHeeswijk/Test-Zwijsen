# Kloklezen-prototype: verbetering van de gebruikersworkflow

**Project:** OCR-prototype voor het Zwijsen-onderwijsconcept (Fontys ICT, semester 6)  
**Focus van dit document:** hoe de gebruikersworkflow is herontworpen en technisch ondersteund, zodat docenten en leerlingen een duidelijke route volgen van bronmateriaal naar interactieve oefeningen.

---

## 1. Context en probleem

### 1.1 Waar dit prototype voor dient

Het prototype koppelt twee werelden:

- **Scanner / PDF-verwerking:** een werkblad wordt ingelezen (tekst of OCR), opdrachten worden gesegmenteerd en kunnen als “bronopdrachten” worden bewaard.
- **Kloklezen:** op basis van die bron wordt een **interactieve oefenset** gegenereerd, niet alleen platte tekst.

De oorspronkelijke interface stapelde veel schermen en acties verticaal: bron, generatie, instellingen en de oefening zelf verschenen vaak in één lange kolom. Dat leidde tot:

- onduidelijkheid over **wat de volgende stap** is;
- overvolle schermen waarin **navigatie binnen de oefening** (meerdere deelvragen) verdween in de massa;
- **frictie rond AI** (API-keys, providerkeuze) die niet past bij een school- of demo-omgeving.

### 1.2 Doel van de verbetering

Het doel was een workflow die intuïtief volgt: **eerst materiaal kiezen → dan oefenen in vaste, herkenbare opdrachtvormen**, zonder dat eindgebruikers technische drempels moeten beheren.

---

## 2. Gewenste gebruikersreis (na verbetering)

De flow is bewust **kort** gehouden:

| Stap | Wat de gebruiker doet | Wat het systeem doet |
|------|------------------------|----------------------|
| **A. Bronmateriaal** | Opdrachten uit de scanner bekijken, optioneel filteren en selecteren (leeg laten = alles gebruiken). | Toont overzichtelijk kaarten met inhoud; telt geselecteerde items. |
| **B. Oefenen** | Op één duidelijke actie klikken om een nieuwe set te maken. | Genereert **vier vaste opdrachttypes** en opent de interactieve speler met zij-navigatie. |

Optioneel kan de gebruiker terug naar het bronmateriaal of een **nieuwe set** laten genereren zonder de hele flow opnieuw te doorlopen.

---

## 3. Wat er inhoudelijk is veranderd (functioneel)

### 3.1 Van “alles onder elkaar” naar gefaseerde schermen

**Vroeger (probleem):** bronselectie, generatieknop, eventueel key-instellingen en de volledige oefening stonden in één lange pagina. Gebruikers moesten zelf bepalen waar ze “zijn” in het proces.

**Nu:** een **stappenstructuur** (workflow stepper) maakt expliciet wat fase 1 en fase 2 zijn:

1. **Bronmateriaal** — alleen kiezen en beheren van wat uit de scan komt.
2. **Oefenen** — alleen de gegenereerde interactieve opdracht en voortgang.

Dit verlaagt **cognitieve belasting**: per scherm één hoofddoel.

### 3.2 Vaste vier opdrachtversies (didactische spreiding)

In plaats van willekeurig gemixte mini-opdrachten is gekozen voor **vier vaste, benoembare varianten** naast elkaar. Dat maakt de oefening voorspelbaar voor docent én leerling en is goed uit te leggen in een portfolio of demo.

| # | Variant | Korte beschrijving | Waarom dit telt |
|---|---------|-------------------|-----------------|
| 1 | **Lees de klok** | Analoge klok → digitale tijd (of woorden, afhankelijk van item) | Basisvaardigheid: overdragen van analoog → symbolisch. |
| 2 | **Zet de wijzers** | Interactieve klok (slepen + stappen) naar een **doeltijd** | Actieve manipulatie; andere cognitieve route dan alleen lezen. |
| 3 | **Kies de juiste klok** | Een digitale tijd gegeven → de passende analoge klok uit meerdere opties | **Discriminatie** tussen gelijksoortige klokken. |
| 4 | **Vul de zin aan** | Tijd/taal in een zinsverband met invulvelden | Verbinding met taal en context (“half vier”, digitale notatie). |

De linker **opdracht-navigatie** toont deze onderdelen als aparte items met status (open / goed / fout), zodat duidelijk is **wat er allemaal in de set zit** en **wat al af is**.

### 3.3 Geen API-key voor eindgebruikers

Voor portfolio en klaslokaal-demo’s is **account- of sleutelbeheer** onwenselijk. De technische oplossing gebruikt server-side **Pollinations.ai** (open tekst-API zonder persoonlijke sleutel van de gebruiker) met een **lokale fallback**: als de AI niet bereikbaar is of geen geldige structuur teruggeeft, wordt alsnog een complete vier-delige oefening samengesteld op basis van **tijden uit het bronmateriaal** (regex + eenvoudige tijdlogica).

**Verbeterpunt voor de lezer:** dit is een bewuste afweging tussen “altijd één specifieke commerciële LLM” en “altijd werkend voor de gebruiker” — betrouwbaarheid boven vendor lock-in voor dit prototype.

---

## 4. Technische kant (kort, voor portfolio-lezers met ICT-achtergrond)

- **Data:** één “exercise bundle” (`GeneratedInteractiveExercise`) met `title`, `intro`, `visualStyle` en een array `items` met types: `clock`, `set_clock`, `match_clock`, `fill`.
- **Generatie:** prompt vraagt expliciet om **exact vier items** in die volgorde; parsing valideert minimumstructuur; bij falen → `createFourVariantFallback`.
- **UI:** `GeneratedExercisePlayer` toont **één actieve sub-opdracht** tegelijk met vorige/volgende; `ExerciseItemNav` links voor overzicht en status.
- **Interactieve klok:** `InteractiveAnalogClock` — SVG met pointer-events op wijzers en knoppen voor grof/fijn tijdstappen.

Dit scheidt **presentatie** (één item tegelijk) van **data** (volledige set beschikbaar), wat het onderhoud en uitbreiden vergemakkelijkt.

---

## 5. Verbeterpunten samengevat (voor reflectie)

| Thema | Verbetering |
|--------|-------------|
| **Navigatie** | Duidelijke fasering (bron → oefenen) + sub-navigatie per opdracht-deel. |
| **Overzicht** | Geen oneindige scroll met alle vragen tegelijk; focus op één taak per moment. |
| **Didactiek** | Vier expliciet benoemde oefenvormen dekken lezen, zetten, kiezen en taal/context. |
| **Toegankelijkheid / demo** | Geen eindgebruikers-API-key; fallback houdt de flow bruikbaar offline of bij AI-storing. |
| **Portfolio** | Succes is uitlegbaar: probleem → ontwerpkeuze → implementatie → afwegingen. |

---

## 6. Beperkingen en eerlijke kanttekeningen

- **AI-kwaliteit** hangt af van een externe gratis service; inhoud kan variëren. Daarom is de fallback geen “noodoplossing” maar een **volwaardige tweede route** met afgelijnde opdrachten.
- **Validatie van antwoorden** gebruikt normalisatie en alternatieven; uitspraakvarianten in het Nederlands kunnen altijd edge cases hebben.
- Dit document beschrijft de **workflow- en UX-richting**; het vervangt geen formeel testrapport met gebruikers uit het veld.

---

## 7. Mogelijke vervolgvragen (interviews / portfolio)

- *Waarom niet meer stappen?* Minder stappen = minder afhakking; bron + oefenen bleek voldoende na het loskoppelen van “instellingen” vanuit de hoofdflow.
- *Waarom vier varianten vaste volgorde?* Voorspelbaarheid en uitlegbaarheid in de klas; volgorde kan later configurabel zonder de UI-filosofie te breken.
- *Hoe toon je impact?* Voor/na: screenshots of korte side-by-side van “alles onder elkaar” versus “stepper + linker navigatie + één actieve opdracht”.

---

*Document bedoeld als portfolio-ondersteuning bij het OCR/kloklezen-prototype. Inhoud sluit aan bij de stand van de applicatie op het moment van schrijven.*
