# Terminy zgłoszenia incydentu

Podajesz, kiedy organizacja dowiedziała się o incydencie, a narzędzie liczy terminy zgłoszeń z NIS2 i RODO oraz pokazuje, ile czasu zostało.

**[Otwórz aplikację](https://kacpero1406.github.io/incident-timeline/)**

![Lista terminów](docs/screenshot.png)

| Zgłoszenie | Termin | Podstawa |
|---|---|---|
| Wczesne ostrzeżenie | 24 godziny | NIS2, art. 23 ust. 4 lit. a |
| Zgłoszenie incydentu | 72 godziny (dostawcy usług zaufania: 24) | NIS2, art. 23 ust. 4 lit. b |
| Sprawozdanie końcowe | miesiąc od zgłoszenia | NIS2, art. 23 ust. 4 lit. d |
| Naruszenie danych osobowych | 72 godziny | RODO, art. 33 ust. 1 |

Terminy można dodać do kalendarza jako plik `.ics` z przypomnieniem 3 godziny wcześniej.

To narzędzie edukacyjne, a nie porada prawna. Przepisy krajowe mogą doprecyzować obowiązki. Źródło: [dyrektywa (UE) 2022/2555](https://eur-lex.europa.eu/eli/dir/2022/2555/oj).

## Uruchomienie

```bash
npm start
npm test
```

Bez frameworka i bez zewnętrznych bibliotek. Logika jest oddzielona od strony, dlatego testy działają w samym Node.js.
