# Rejestr incydentów

Pilnuje terminów zgłoszeń z NIS2 i RODO, prowadzi dziennik zdarzeń i przygotowuje szkic zgłoszenia.

**[Otwórz aplikację](https://kacpero1406.github.io/incident-timeline/)**

![Rejestr z dwoma incydentami](docs/screenshot.png)

## Funkcje

- wiele incydentów naraz, każdy z najbliższym terminem i oznaczeniem spóźnień
- dziennik zdarzeń, który trafia do sprawozdania końcowego
- szkic każdego zgłoszenia z listą brakujących informacji
- terminy w pliku `.ics` z przypomnieniem 3 godziny wcześniej
- kopia danych w pliku JSON

| Zgłoszenie | Termin | Podstawa |
|---|---|---|
| Wczesne ostrzeżenie | 24 godziny | NIS2, art. 23 ust. 4 lit. a |
| Zgłoszenie incydentu | 72 godziny (dostawcy usług zaufania: 24) | NIS2, art. 23 ust. 4 lit. b |
| Sprawozdanie końcowe | miesiąc od zgłoszenia | NIS2, art. 23 ust. 4 lit. d |
| Naruszenie danych osobowych | 72 godziny | RODO, art. 33 |

## Uruchomienie

```bash
npm start      # serwer lokalny, potrzebny Node.js
```

## Jak to działa

- Termin sprawozdania liczy się od daty wysłania zgłoszenia, a do tego czasu aplikacja pokazuje najpóźniejszą możliwą datę.
- Dane zostają w przeglądarce, a polityka CSP blokuje połączenia z innymi serwerami.
- Wczytywany plik jest sprawdzany pole po polu.
- `logic.js` nie dotyka strony, dlatego terminy i szkice można testować osobno.

## Ograniczenia

To narzędzie edukacyjne, a nie porada prawna. Przepisy krajowe mogą doprecyzować obowiązki. Źródło: [dyrektywa (UE) 2022/2555](https://eur-lex.europa.eu/eli/dir/2022/2555/oj).

## Testy

```bash
npm test
```

## Technologie

JavaScript bez frameworka i zewnętrznych bibliotek, moduły ES, testy `node:test`, GitHub Actions, GitHub Pages.

---

[Więcej moich projektów](https://github.com/Kacpero1406)
