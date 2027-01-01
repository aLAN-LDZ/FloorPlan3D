[![Home Assistant Marketplace](https://img.shields.io/badge/Home%20Assistant-Marketplace-41BDF5?logo=homeassistant&logoColor=white&style=for-the-badge)](#1-zainstaluj)
[![Pobrania](https://img.shields.io/github/downloads/aLAN-LDZ/FloorPlan3D/total?label=pobrania&style=for-the-badge)](https://github.com/aLAN-LDZ/FloorPlan3D/releases)
[![Najnowsza wersja](https://img.shields.io/github/v/release/aLAN-LDZ/FloorPlan3D?label=wersja&style=for-the-badge)](https://github.com/aLAN-LDZ/FloorPlan3D/releases)
[![Data wydania](https://img.shields.io/github/release-date/aLAN-LDZ/FloorPlan3D?label=wydana&style=for-the-badge)](https://github.com/aLAN-LDZ/FloorPlan3D/releases)

[![Gwiazdki](https://img.shields.io/github/stars/aLAN-LDZ/FloorPlan3D?label=gwiazdki&style=for-the-badge)](https://github.com/aLAN-LDZ/FloorPlan3D/stargazers)
[![Zgłoszenia](https://img.shields.io/github/issues/aLAN-LDZ/FloorPlan3D?label=zg%C5%82oszenia&style=for-the-badge)](https://github.com/aLAN-LDZ/FloorPlan3D/issues)
[![Licencja](https://img.shields.io/github/license/aLAN-LDZ/FloorPlan3D?label=licencja&style=for-the-badge)](./LICENSE)
[![Ostatnia zmiana](https://img.shields.io/github/last-commit/aLAN-LDZ/FloorPlan3D?label=ostatnia%20zmiana&style=for-the-badge)](https://github.com/aLAN-LDZ/FloorPlan3D/commits)

# FloorPlan3D

Twój dom w 3D w Home Assistancie. Rysujesz go w przeglądarce, stawiasz w nim przedmioty i podpinasz swoje światła, bramy i czujniki. Dom pokazuje na żywo, co się w nim dzieje, i da się nim sterować.

Nie trzeba nic programować. Wszystko robisz w Home Assistancie.

> Projekt jest w budowie. Kreator działa po polsku i angielsku, a karta na razie tylko po polsku.

**Zacznij tutaj:** [1. Zainstaluj](#1-zainstaluj) → [2. Narysuj dom](#2-narysuj-dom) → [3. Pokaż go na ekranie](#3-pokaż-go-na-ekranie) → [4. Podepnij urządzenia](#4-podepnij-urządzenia)

Chcesz robić własne przedmioty albo zmieniać kod? Przejdź do części [Dla twórców](#dla-twórców).

## 1. Zainstaluj

FloorPlan3D instaluje się z **Marketplace**, czyli wbudowanego w Home Assistanta sklepu z dodatkami społeczności. Jest w Home Assistancie od wersji 2026.11. Potrzebujesz konta administratora i darmowego konta na [GitHubie](https://github.com).

1. Wejdź w **Ustawienia → Marketplace**. Za pierwszym razem przeczytaj ostrzeżenie, zaznacz zgodę i kliknij **Kontynuuj**.
2. Kliknij **Dodaj z linku** w prawym górnym rogu.
3. Wklej adres `https://github.com/aLAN-LDZ/FloorPlan3D` i kliknij **Utwórz**. Jeśli Home Assistant poprosi o połączenie z GitHubem, zrób to. Gdy zapyta o typ, wybierz **Integracja**.
4. Otwórz **FloorPlan3D** na liście i kliknij **Zainstaluj**.
5. Jeśli Home Assistant poprosi o ponowne uruchomienie, zgódź się.
6. Wejdź w **Ustawienia → Urządzenia oraz usługi → Dodaj integrację** i wybierz **FloorPlan3D**.
7. Odśwież stronę. W menu bocznym pojawi się **FloorPlan3D**.

**Aktualizacja:** gdy wyjdzie nowa wersja, Home Assistant o niej powie. Twój dom i ustawienia karty zostaną. Dom zapisany w starszej wersji otworzy się sam, a przed pierwszą zmianą powstanie jego kopia.

**Masz starszego Home Assistanta?** Najlepiej go zaktualizuj. Jeśli nie możesz, dodaj ten sam adres w [HACS](https://hacs.xyz), poprzedniku Marketplace: **⋮ → Custom repositories**, typ **Integration**.

## 2. Narysuj dom

Otwórz **FloorPlan3D** z menu bocznego. To kreator, widzą go tylko administratorzy. Na start wybierz dom albo mieszkanie, przy domu garaż, a potem pustą kartkę albo przykład. Ulica jest zawsze na dole planu, a ogród na górze.

Najłatwiej rysuje się po rzucie domu. Przygotuj go jako obrazek PNG, JPG albo WebP. Możesz też rysować bez niego.

1. **Rzut pod spodem.** Wgraj obrazek i kliknij „Ustaw skalę”. Zaznacz dwa końce wymiaru, który znasz, i wpisz jego długość w centymetrach. Rzut z PDF zapisz najpierw jako obrazek, na przykład zrzutem ekranu.
2. **Budowa.** Tu są ściany, podciągi, belki, słupy i tarasy. Najpierw narysuj obrys budynku, czyli ściany zewnętrzne dookoła, a dopiero potem wewnętrzne. Gdy obrys się zamknie, na planie pojawi się działka, dopasowana do wielkości domu. Kliknij początek i koniec. Długość możesz wpisać z klawiatury i zatwierdzić Enterem.
   - **Podciąg** jest betonowy i gruby jak ściana. Tak samo go rysujesz, a on sam zawisa pod stropem, między parterem i piętrem.
   - **Belka** to cienki, antracytowy ozdobnik z metalu, na przykład między podciągiem a ścianą. Kliknij początek i koniec, a potem wpisz, ile takich samych ma leżeć obok siebie i co ile centymetrów.
   - **Słup** też jest metalową ozdobą. Stawiasz go kliknięciem, a sam sięga od ziemi do podciągu, tarasu albo sufitu.
   - **Taras** rysujesz tak jak ściany, narożnik po narożniku, więc może mieć dowolny kształt o prostych kątach. Powstaje, gdy linia wróci do początku albo dojdzie do ściany domu. Na parterze jest samym podłożem z płyt albo desek. Na piętrze może wisieć w powietrzu i ma na wolnych bokach balustradę: szklaną, metalową albo żadną.
3. **Okna i drzwi.** Wybierz rodzaj i kliknij ścianę. Potem możesz je przeciągnąć, a złapane za bok rozciągnąć na inną szerokość. Okno przeciągnięte za róg domu robi się narożne, z samym słupkiem na załamaniu. Łuk przy drzwiach pokazuje, w którą stronę się otwierają. Zawias i kierunek zmienisz po kliknięciu drzwi, a wewnętrzne mogą być też przesuwne: po ścianie albo chowane w ścianę. Drzwi tarasowe mogą się przesuwać albo otwierać jak balkonowe, z jednym lub dwoma skrzydłami. Drzwi wejściowych może być kilka. Pierwsze są główne i razem z bramą garażową muszą być w ścianie od ulicy, a pozostałe, na przykład tylne, mogą być w dowolnej. Bram garażowych też może być kilka, a każda ma swój napęd.
4. **Pokój.** Kliknij w środku zamkniętych ścian. Otwarty salon z kuchnią rozdzielisz narzędziem **Podziel pokój**, pionowo albo poziomo, a linia kończy się na ścianach.
5. **Piętro i schody.** Kliknij „Dodaj piętro” u góry i narysuj jego obrys. Może zajmować tylko część domu, a jeśli jest takie samo jak parter, wybierz **Skopiuj obrys parteru**. W 3D piętro pojawi się, gdy obrys się zamknie. Schody przeciągnij na parterze.
6. **Działka.** Tu jest wszystko, co leży wokół domu:
   - **Granice.** Klikaj narożniki po kolei, także na skos, a długość boku możesz wpisać z klawiatury. Działkę zamyka kliknięcie pierwszego narożnika. Potem możesz przeciągać narożniki, dodawać nowe na środku boku i wybrać ogrodzenie: metalowe, drewniane albo żywopłot. Karta nadal pokazuje okolicę domu, a przycisk z chorągiewką całą działkę. Bez rysowania zostaje samo koło wokół domu.
   - **Podjazd i kostka.** Obrysuj kostkę tak samo jak działkę, w dowolnym kształcie i w kilku kawałkach. Bez rysowania podjazd stanie przed garażem. Dom bez garażu nie ma podjazdu, dopóki go nie narysujesz albo nie dodasz auta lub bramy wjazdowej.
   - **Strefa.** Obrysuj kawałek działki, na przykład podjazd albo ogród za domem, nazwij go i przypnij czujniki ruchu. Strefa niczego nie buduje: służy mapom i pokazuje ruch na zewnątrz.
   - **Brama.** Staje sama tam, gdzie kostka dochodzi do ulicy. Możesz ją przesunąć wzdłuż granicy, zmienić jej szerokość i dodać następne, każdą z własną encją.
   - **Ścieżka do furtki.** Złóż ją z jednego albo kilku prostokątów. Bez rysowania pobiegnie prosto od drzwi.
   - **Garaż.** To garaż wolnostojący: ustawisz mu rozmiar, obrót, dach płaski albo dwuspadowy, kolory, liczbę bram i encję każdej z nich. Auto postawione w środku samo stanie przodem do bramy.
   - **Inne rośliny.** Drzewa i krzewy losują się same w wolnych miejscach, a ten przycisk losuje je od nowa.
   - **Plan działki pod spodem** ułatwia rysowanie, ale nie jest potrzebny. Wgraj mapkę albo projekt zagospodarowania, ustaw skalę tak jak przy rzucie domu (tu w metrach), a potem przesuń i obróć plan, aż dom na nim trafi pod Twój. Wtedy wystarczy obrysować granice.
7. **Kuchnia.** Wybierz blat z szafkami, wyspę albo wysoką zabudowę i przeciągnij prostokąt w pokoju. Kuchnię w kształcie litery L zrobisz z dwóch blatów. Po prawej ustawisz wymiary, fronty i blat, dołożysz zlew, płytę z piekarnikiem i szafki wiszące, które omijają okna, a w wysokiej zabudowie lodówkę albo piekarnik. Rozmiar zmienisz też na planie: narzędziem **Zaznacz** złap za bok.
8. **Meble.** Przeciągnij je na plan. Mogą stać w pokojach i na zewnątrz, na całej działce. Nie musisz robić tego sam:
   - **Umebluj z AI** urządza od razu cały dom na podstawie Twojego planu i zdjęć. Opisz, co jest na którym zdjęciu, skopiuj tekst i wklej go do swojego AI, na przykład [Claude](https://claude.ai), razem ze zdjęciami i rysunkiem planu, który pobierzesz obok. AI samo projektuje meble na wzór prawdziwych. Wklej jego odpowiedź, a kreator pokaże podgląd i nie wstawi tego, co wystaje, zastawia drzwi albo zasłania okno. Bez zdjęć też działa, wystarczy opisać styl.
   - **Zaprojektuj z AI** robi nowy mebel, urządzenie albo auto z opisu lub zdjęć. Zostaje w bibliotece pod **Moje**, a auta i urządzenia w **Urządzeniach**.
   - Kreator sam niczego nie wysyła. W kopiowanym tekście jest plan z nazwami pokoi, bez nazwy domu i bez encji.
9. **Światła i Urządzenia.** Lampy, kamery, domofon, bramy, czujniki, telewizor i wszystko, co masz w Home Assistancie. Nowy dom nie ma żadnych urządzeń: auta, ładowarkę, pompę ciepła, falownik, baterię, skrzynkę z prądem, licznik wody, szambo i stację pogodową dodajesz tylko wtedy, gdy je masz. Potem przesuniesz je na planie. Opis jest w części [Podepnij urządzenia](#4-podepnij-urządzenia).
10. **Ludzie.** Dodaj domowników (najwyżej 8), nadaj im imiona i ustaw wiek, sylwetkę, fryzurę oraz kolory. Chodzą koło domu, koszą trawę (gdy jest garaż, bo tam stoi kosiarka) i wyprowadzają psa, a dzieci bawią się w ogrodzie. Podepnij encję osoby, a karta pokaże, kto jest w domu, i baterię telefonu. Awatar na karcie rysuje się sam z wyglądu. Możesz też wgrać obrazek albo użyć **Zrób awatar z AI**: AI przerobi zdjęcie na postać z czterema minami, a kreator złoży z nich ruchomy awatar.
11. **Dach.** Wybierz liczbę spadków i kolor, a potem kliknij część domu, którą ma przykryć. Każda część może mieć inny dach, na przykład dom czterospadowy, a garaż płaski. Zadaszenie tarasu narysujesz, przeciągając prostokąt. Po kliknięciu dachu zmienisz nachylenie i okap. **Panele słoneczne** układasz sam: wybierz je w tym samym menu i przeciągnij prostokąt po dachu, a wypełni się panelami, albo klikaj po jednym. Panel położony obok innych sam wskakuje do ich siatki, a klawisz Alt to wyłącza. Potem zmienisz ich liczbę i ułożenie, a na płaskim dachu także stronę, w którą patrzą.
12. **Dom.** Nazwa, wysokości i numer domu. Puste pole numeru oznacza dom bez numeru.

W prawym dolnym rogu widać, czego jeszcze brakuje, aż do napisu „Dom jest gotowy”. Przyciski **Rzut**, **Rzut i 3D** i **3D** przełączają podgląd, a drzewa na górze pokazują całą działkę. Podgląd 3D to ta sama karta, którą zobaczysz na dashboardzie, z Twoimi urządzeniami. Przycisk **Warunki** pozwala w nim obejrzeć inną porę dnia, roku i pogodę. **Kliknięcie w podglądzie naprawdę włącza światło i rusza bramę.** Zmiany z planu pojawiają się w nim same po chwili.

| Klawisz | Działanie |
|---|---|
| R | obraca przedmiot |
| Delete | usuwa zaznaczone |
| Esc | kończy rysowanie ściany, podciągu albo tarasu |
| Alt | wyłącza przyciąganie, dopóki go trzymasz |
| Ctrl+Z, Ctrl+Y | cofa i ponawia |
| kółko myszy | przybliża |

Kreator zapisuje sam. Dom zostaje w Twoim Home Assistancie, w folderze `config/floorplan3d/`, i trafia do jego kopii zapasowych. Przycisk **Pobierz dom** zapisuje go do pliku (razem z nazwami podpiętych encji), a **Otwórz dom z pliku** na ekranie startowym wczytuje go z powrotem.

## 3. Pokaż go na ekranie

Dom na żywo pokazuje karta. Najlepiej wygląda na własnym panelu, na cały ekran:

1. Wejdź w **Ustawienia → Panele** (w starszych wersjach **Dashboardy**) i kliknij **Dodaj panel → Nowy panel od podstaw**.
2. Wpisz tytuł, na przykład `Dom 3D`, i kliknij **Utwórz**. Panel pojawi się w menu bocznym.
3. Otwórz go i kliknij ołówek w prawym górnym rogu, a potem **⋮ → Edytor konfiguracji YAML**.
4. Usuń całą zawartość i wklej ten tekst. Skopiujesz go też w kreatorze przyciskiem **Karta do HA**:

   ```yaml
   views:
     - title: Dom
       type: panel
       cards:
         - type: custom:floorplan3d-card
   ```

5. Kliknij **Zapisz** i zamknij edytor krzyżykiem. Dom jest na ekranie, na razie z danymi pokazowymi.

Uwaga: `custom:` przed nazwą karty jest konieczne. W Zasobach niczego nie trzeba wpisywać.

Masz już swój panel? Kartę znajdziesz też na liście kart pod nazwą **FloorPlan3D**. Żeby zajęła cały ekran, ustaw układ widoku na **Panel (pojedyncza karta)**.

Gdy zmienisz coś w kreatorze, otwarta karta sama wczyta nowy dom po kilkunastu sekundach.

## 4. Podepnij urządzenia

Wszystko podpinasz w kreatorze: klikasz rzecz na planie i wyszukujesz encję po nazwie. Nic nie jest obowiązkowe: bez encji dana rzecz nie działa albo jej nie widać.

**Światło.** Wybierz narzędzie **Światła**, kliknij miejsce lampy i wskaż encję: `light` albo przekaźnik `switch`. Lampa od razu dostaje przycisk. Poza domem przycisk zapala lampy przed wejściem, w ogrodzie albo na tarasie.

**Urządzenie.** Wybierz narzędzie **Urządzenia**, typ, na przykład „Kamery i domofon”, a potem konkretną rzecz, i kliknij miejsce na planie. Auta, pompa ciepła, szambo i liczniki już na nim stoją, więc kreator od razu je zaznaczy. Zapyta tylko o pasujące encje:

| Rodzaj | O co zapyta |
|---|---|
| Kamera | obraz |
| Domofon | obraz i dzwonek |
| Brama wjazdowa | stan i czym ją otwierać |
| Brama garażowa | napęd bramy |
| Furtka | czym ją otwierać i czujnik |
| Czujnik lub termometr | co pokazywać |
| Inne | dowolna encja, na przykład włącznik, roleta albo scena |

W karcie urządzenie ma okrągłą ikonę. Gdy jest tylko co przełączyć, kliknięcie działa od razu. Gdy jest co oglądać albo ustawiać, otwiera się panel: obraz z kamery, wykres czujnika, termostat. Ikona dobiera się sama, ale możesz wybrać inną.

Gdy piętro widać z daleka, lampy z jednego pokoju łączą się w jedną żarówkę z menu, a mniej ważne ikony się chowają. Po przybliżeniu każdy jest osobno.

Ikony przeciągniesz na planie i w podglądzie 3D. Wysokość zmienia niebieska strzałka nad ikoną w podglądzie albo pole **Wysokość nad podłogą**.

**Model** z podpiętą encją, na przykład telewizor albo rekuperator, jest klikalny cały i otwiera swój panel. Encji może być kilka, na przykład włącznik i czujniki rekuperatora.

| Co kliknąć w kreatorze | Co podepniesz |
|---|---|
| pokój | termometr, termostat, czujniki ruchu, inne urządzenia i **menu pokoju**, czyli co jest w jego panelu i w jakiej kolejności. Pokój bez termometru bierze na mapie temperaturę z otwartej strefy, a inny pokój wybierzesz w **Temperatura na mapie** |
| drzwi, brama garażowa | czujnik otwarcia albo napęd: w karcie otwierają się tak jak prawdziwe |
| auto, ładowarka | moc ładowania, podłączony kabel, czy auto jest w domu |
| pompa ciepła, licznik wody, szambo, stacja pogodowa, falownik, bateria, panele | ich czujniki |
| narzędzie **Ludzie** | po czym widać, że ktoś jest w domu, i bateria jego telefonu |
| narzędzie **Ustawienia** | energia, pogoda, kalendarz, wywóz śmieci, sceny i skrypty na pasek karty (jedno dotknięcie uruchamia scenę, a światła w domku płynnie się zmieniają), świąteczne ozdoby oraz to, czy do pokoi wchodzi się w 3D i czy na karcie widać licznik FPS i przycisk „Warunki” |

**Odkurzacz.** Wejdź w **Urządzenia → Sprzęt domowy → Odkurzacz**, wybierz robota i kliknij **Ustaw wszystko samo**. Kreator pobierze mapy i dopasuje je do pokoi, a Ty tylko sprawdź, czy się zgadzają. Jeśli nie, przesuń mapę na planie albo ją obróć. Na karcie zobaczysz, gdzie robot jest, czy odkurza, czy mopuje, i ile ma baterii. Możesz go też uruchomić, zatrzymać i odesłać do stacji. Z integracją Dreame Vacuum wybierzesz także, czy ma odkurzać, czy mopować, oraz które pokoje ma posprzątać i w jakiej kolejności. Potrzebna jest integracja, która daje w Home Assistancie kamerę z mapą robota. Sprawdzone na odkurzaczu Dreame, inne marki mogą nie działać.

**Pole widzenia kamery.** Zaznacz kamerę na planie i wybierz **Pole widzenia**: zwykła kamera albo 360°. Białym kółkiem obrócisz ją i ustawisz zasięg, a ściany same zasłonią resztę. Przypnij jej czujniki ruchu (osoba, auto, zwierzę): gdy coś zobaczy, jej pole widzenia pulsuje, a mapa obecności liczy ruch także dla niej.

**Mapy domu.** Po prawej stronie karty, pod ikoną warstw, są mapy, które pojawiają się, gdy jest z czego je zrobić:

- **Obecność:** w których pokojach był największy ruch, według czujników ruchu. W widoku z zewnątrz pokazuje to samo dla stref na działce.
- **Odkurzacz:** gdzie robot sprzątał. Pasy to odkurzanie, a niebieski to mopowanie.
- **Temperatura:** kolory od najzimniejszego do najcieplejszego pokoju.

Mapy działają też po cofnięciu czasu: obecność liczy się wtedy do wybranej chwili, a temperatura jest z tej chwili. Mapa odkurzacza pokazuje sprzątanie z tej chwili i robota tam, gdzie wtedy był. Gdy czujnik ruchu w strefie na działce kogoś widzi, strefa pulsuje w widoku z zewnątrz.

Jeśli dom pokazuje pobór prądu odwrotnie, włącz w **Ustawieniach** „Odwróć znak sieci” albo „Odwróć znak baterii”.

W ustawieniach samej karty zostaje tylko to, co dotyczy ekranu, na którym wisi: bateria tabletu, przyciemnianie, głośność dzwonka i wysokość.

**Masz starszą wersję z encjami w ustawieniach karty?** Otwórz raz kreator, a sam zrobi kopię domu i przeniesie je do niego. Do tego czasu karta działa po staremu. Jeśli masz kilka kart, bierze ustawienia z pierwszej.

## Tablet na ścianie

W aplikacji Fully Kiosk karta potrafi sama przyciemniać ekran i rozjaśniać go po dotknięciu:

1. W Fully włącz **Advanced Web Settings → Enable JavaScript Interface** (wersja PLUS).
2. W ustawieniach Androida zezwól Fully na **modyfikowanie ustawień systemowych**.
3. W Fully ustaw Screensaver Timer i Screen Off Timer na 0, a **Keep Screen On** zostaw włączone.

Czas i jasność ustawisz w karcie, w części „Tablet”.

## Gdy coś nie działa

- **Nie ma FloorPlan3D na liście integracji:** uruchom Home Assistanta ponownie i odśwież stronę.
- **Nie ma FloorPlan3D w menu bocznym:** sprawdź, czy integracja jest dodana w **Urządzenia oraz usługi**. Kreator widzi tylko administrator.
- **„Custom element doesn't exist”:** odśwież stronę bez pamięci podręcznej (Ctrl+F5). W aplikacji na telefonie: **Ustawienia → Aplikacja towarzysząca → Rozwiązywanie problemów → Wyczyść pamięć podręczną**.
- **Błąd karty zaraz po wklejeniu YAML:** sprawdź, czy jest `type: custom:floorplan3d-card`, a nie samo `floorplan3d-card`.
- **„Nie ma jeszcze domu”:** karta działa, tylko trzeba narysować dom w kreatorze.

Nie pomogło? Opisz problem w [zgłoszeniach](https://github.com/aLAN-LDZ/FloorPlan3D/issues).

## Czego jeszcze nie ma

- ścian pod skosem: na razie tylko proste kąty,
- więcej niż parteru i jednego piętra,
- wczytywania rzutów z PDF,
- więcej niż dwóch aut,
- robota koszącego: nie pokazuje się na działce i nie ma swojej mapy,
- karty po angielsku.

---

# Dla twórców

Ta część jest dla osób, które chcą robić własne przedmioty albo zmieniać kod. Do zwykłego używania nie jest potrzebna.

## Uruchom na swoim komputerze

Potrzebujesz Linuksa albo macOS i [Node.js](https://nodejs.org) 20 lub 22. Na Windowsie użyj WSL, bo bez niego nikt tego jeszcze nie sprawdzał. Home Assistant nie jest potrzebny.

```bash
git clone https://github.com/aLAN-LDZ/FloorPlan3D.git
cd FloorPlan3D
npm install
npm start       # kreator: http://localhost:5190
```

W drugim terminalu:

```bash
npm run build   # buduje kartę i kreator
npm run demo    # karta na danych pokazowych: http://localhost:5180
```

| Komenda | Co robi |
|---|---|
| `npm start` | uruchamia kreator na Twoim domu z `my-house/`, z udawanym Home Assistantem: w widoku 3D zapalisz i zgasisz światła, uruchomisz sceny |
| `npm run dev` | kreator i karta z udawanym Home Assistantem, sam odświeża się po zmianie kodu |
| `npm run build` | buduje integrację w `custom_components/floorplan3d/` |
| `npm run demo` | pokazuje zbudowaną kartę na danych pokazowych |
| `npm run check:house` | sprawdza pliki domów, przedmiotów i tłumaczeń i mówi, co poprawić |
| `npm run check` | to samo i dodatkowo kod karty |

```bash
npm start -- --host                          # kreator dostępny z innych urządzeń w domu
HOUSE=examples/bungalow.json npm run demo    # podgląd z innym domem niż Twój
```

Z `--host` Twój dom może zmienić każdy, kto jest w tej samej sieci. `npm run demo` zawsze widać w sieci domowej, więc podgląd otworzysz też na tablecie.

`npm run dev` otwiera http://localhost:5191/dev.html. Ma pokazowe encje i sam wymyśla stan tych, które są w Twoim domu, więc bez Home Assistanta sprawdzisz cały kreator i kartę w podglądzie. Pracuje na kopii domu w `.cache/dev/house`. Nową kopię zrobi `npm run dev -- --fresh`. Dom pobrany z Home Assistanta wczytasz przez **Nowy dom**.

Poza `npm run dev` dom zapisuje się w folderze `my-house/`: `house.json` to dom, `plans/` rzuty, `backup/` poprzednie wersje, a `library/` Twoje własne przedmioty. Git pomija ten folder, więc sam zrób jego kopię.

W Home Assistancie dom leży w folderze `config/floorplan3d/`. W `house.json` jest wpisana wersja, która go zapisała. Starsza wersja takiego domu nie otworzy ani nie zmieni, tylko poprosi o aktualizację. Gdy uruchomisz nowszą, najpierw robi ona kopię, a dopiero potem zmienia plik. Gdy coś pójdzie nie tak, zainstaluj wersję z nazwy folderu z kopią, przenieś z niego pliki do `config/floorplan3d/` i uruchom Home Assistanta ponownie.

Wszystkie kopie są w folderze `backup/`, każda w swoim, na przykład `2026-12-29_23-30-05_0.1.0` (data, godzina i wersja). Kopia powstaje najwyżej raz na dobę przy zmianach w kreatorze, a od razu przy nowszej wersji i przy **Nowy dom**. Zostaje 20 ostatnich i po jednej z każdej wersji.

## Własny przedmiot

Najprościej zrobić go przyciskiem **Zaprojektuj z AI** w kreatorze. Zaznacz go potem na planie i wybierz **Wyślij do katalogu**, a otworzy się GitHub z gotowym plikiem. Gdy ktoś go sprawdzi, przedmiot dostaną wszyscy.

Możesz też napisać go ręcznie. Przedmiot to jeden plik z opisem brył, bez programowania:

1. Skopiuj folder podobnego przedmiotu z `library/` do `my-house/library/<nazwa>/`.
2. Zmień plik `item.json`. Wszystkie pola opisuje [item.ts](src/utils/house-scene/house/item.ts).
3. Odśwież kreator. Przedmiot jest w bibliotece.
4. `npm run check:house` powie, jeśli coś jest nie tak.

W Home Assistancie własne przedmioty działają tak samo, w folderze `config/floorplan3d/library/<nazwa>/`.

## Wgraj własną wersję do Home Assistanta

1. `npm run build`
2. Skopiuj folder `custom_components/floorplan3d/` do `config/custom_components/`, na przykład dodatkiem Samba.
3. Uruchom Home Assistanta ponownie i dodaj integrację, jak w części [Zainstaluj](#1-zainstaluj), od kroku 6.

## Co gdzie leży

| Folder | Co w nim jest |
|---|---|
| `creator/` | kreator domu |
| `src/` | silnik 3D i widok domku |
| `custom_components/` | integracja Home Assistanta |
| `card/`, `app/` | karta i strona, którą pokazuje |
| `library/` | przedmioty; każdy to jeden plik `item.json`, bez kodu |
| `examples/` | domy przykładowe |
| `locales/` | teksty kreatora |
| `tools/`, `tests/`, `demo/` | sprawdzanie plików, testy i podgląd |

- **Plik domu** możesz też poprawiać ręcznie. Wymiary są w centymetrach, a pola opisuje [format.ts](src/utils/house-scene/house/format.ts).
- **Nowy język kreatora:** skopiuj `locales/en.json`, przetłumacz go i dopisz w `creator/i18n.ts`.

## Ustawienia karty w YAML

<details>
<summary>Przykład w YAML</summary>

Wszystkie pola są nieobowiązkowe i dotyczą tylko ekranu, na którym wisi karta. Encje domu podpina się w kreatorze. Opis pól: [card/types.ts](card/types.ts).

```yaml
type: custom:floorplan3d-card
height: 600px                             # bez tego cały ekran
tablet_battery: sensor.tablet_bateria
tablet_charging: binary_sensor.tablet_laduje
dim_after: 5                              # minuty, 0 = nigdy
dim_brightness: 10                        # procent
doorbell_volume: 80
doorbell_quiet_from: "22:00"
doorbell_quiet_to: "07:00"
```

</details>

## Licencja

Kod jest na licencji MIT: możesz go używać, zmieniać i rozpowszechniać, także komercyjnie, byle z zachowaniem informacji o autorze i licencji. Przedmioty w `library/` są na CC0, czyli można je brać bez żadnych warunków. Ikona odkurzacza pochodzi z [Material Design Icons](https://pictogrammers.com/library/mdi/) (Apache 2.0).
