<p align="center">
  <img src="media/readme/banner.png" alt="Colorful C: il linguaggio C a colori" width="100%">
</p>

# Colorful C

**Il linguaggio C, a colori.** Colorful C trasforma Visual Studio Code nel posto più bello e comodo dove imparare il C: scegli i colori del codice in una finestra dedicata, compila ed esegui con un tasto, leggi gli errori di gcc **spiegati in italiano** e rinomina tutte le variabili in un colpo solo. E mentre programmi, un gatto ti tiene compagnia. 🐱

> ✨ **Fatta da Manuel Polito**

<p align="center">
  <img src="media/readme/features.png" alt="Le funzioni di Colorful C" width="100%">
</p>

---

## 🎨 Colorful C Studio

Appena installi Colorful C si apre lo **Studio**, la finestra in cui decidi come colorare il tuo codice C.

<p align="center">
  <img src="media/readme/studio.png" alt="Colorful C Studio" width="100%">
</p>

- **9 modelli pronti**: un click e il codice cambia aspetto.
- **12 colori personalizzabili**: parole chiave, tipi, funzioni, variabili, testi, numeri, commenti, direttive `#`, operatori, costanti, segnaposto di `printf` e parentesi. Per ognuno anche **grassetto** e *corsivo*.
- **Anteprima dal vivo**: clicca una parola dell'anteprima e cambi subito il colore di quella categoria.
- **🎲 Sorprendimi** genera una tavolozza a caso, sempre leggibile.
- **💾 I miei modelli**: salva le combinazioni che ti piacciono.
- **Tema completo** (facoltativo): oltre al codice cambiano anche sfondo, barre laterali e terminale.
- I colori valgono **solo per i file C**: gli altri linguaggi restano come prima.
- **↺ Colori originali** rimette tutto com'era, tema compreso.

| Modello | Stile |
|---|---|
| 🌈 **Arcobaleno** | Il modello firma di Colorful C: ogni parte del codice ha il suo colore |
| 🌃 **Neon Notte** | Insegne al neon in una notte di pioggia |
| 🌅 **Tramonto** | Corallo, ambra e pesca |
| 🌊 **Oceano** | Blu profondi, rilassante per le sessioni lunghe |
| 🌲 **Foresta** | Verde bosco, oro e muschio |
| 🌌 **Aurora** | Viola e verde acqua come un'aurora boreale |
| 📟 **Terminale Retrò** | Fosfori verdi e ambra, come i computer di una volta |
| 🍬 **Caramella** | Chiaro e pastello |
| 📜 **Carta e Inchiostro** | Chiaro ed elegante, come un quaderno |

Puoi riaprire lo Studio quando vuoi con **Ctrl+Alt+C**, con l'icona 🎨 in alto a destra nell'editor o dalla barra di stato. Tutti i modelli si trovano anche tra i temi di VS Code (*Colorful C · …*).

## ▶️ Compila & Esegui con un tasto

Premi **F6** (o il pulsante ▶ in alto a destra). Colorful C salva il file, lo compila con `gcc` e avvia il programma in un terminale dedicato, dove puoi anche scrivere l'input per `scanf`. Se il programma di prima è ancora aperto, lo chiude da solo. Alla fine vedi il **codice di uscita** del programma (il valore del `return` del `main`).

## 💡 Errori spiegati in italiano

<p align="center">
  <img src="media/readme/errors.png" alt="Errori di gcc spiegati in italiano" width="100%">
</p>

Se qualcosa non va, la riga sbagliata viene **sottolineata** e passandoci sopra col mouse leggi **cosa** non va e **come** sistemarlo, in parole semplici. Qualche esempio:

| gcc dice… | Colorful C ti spiega… |
|---|---|
| `expected ';' before '}' token` | Manca un punto e virgola `;` (di solito alla fine della riga precedente) |
| `'conta' undeclared` | La variabile `conta` non esiste qui: dichiarala prima di usarla |
| `implicit declaration of function 'printf'` | `printf` si trova in `<stdio.h>`: aggiungi `#include <stdio.h>` (anche con la 💡 correzione rapida) |
| `format '%d' expects argument of type 'int', but argument 2 has type 'double'` | Per i numeri con la virgola usa `%f` |
| `suggest parentheses around assignment used as truth value` | Dentro la condizione hai scritto `=`. Per confrontare si usa `==` |

E i gatti reagiscono: festeggiano quando compila, si preoccupano quando ci sono errori.

## ✏️ Rinomina una variabile ovunque

Metti il cursore su una variabile e premi **Ctrl+Alt+R**: scrivi il nuovo nome e **tutte** le variabili con quel nome cambiano in un colpo solo.

- Cambia solo il **codice**: commenti e testi tra virgolette restano intatti.
- Controlla che il nuovo nome sia valido (niente spazi, niente parole riservate come `int`).
- Ti avvisa se il nuovo nome esiste già.
- Se lo stesso nome compare in altri file `.c`/`.h` del progetto, puoi rinominarlo anche lì.
- Un solo **Ctrl+Z** annulla tutto.

### ⌨️ Modifica tutte insieme

Con **Ctrl+Alt+M** Colorful C mette un cursore su ogni occorrenza della variabile: scrivi una volta e le vedi cambiare tutte insieme, dal vivo.

## 🐞 printf di debug

Cursore su una variabile, **Ctrl+Alt+D**: sotto la riga compare la `printf` giusta, con il segnaposto corretto.

| Variabile | printf inserita |
|---|---|
| `int eta` | `printf("[debug] eta = %d\n", eta);` |
| `float media` | `printf("[debug] media = %f\n", media);` |
| `char nome[20]` | `printf("[debug] nome = \"%s\"\n", nome);` |
| `int voti[5]` | un ciclo `for` che stampa tutti gli elementi |
| `Studente s` (struct) | tutti i campi: `{ nome = "...", eta = ... }` |

Quando hai finito, **Rimuovi tutte le printf di debug** le cancella in un colpo solo (tocca solo le righe marcate `// [debug]`).

## 📚 #include mancanti

Usi `printf`, `sqrt`, `strlen` o `malloc` ma hai dimenticato l'`#include`? **Ctrl+Alt+L** aggiunge `stdio.h`, `math.h`, `string.h`, `stdlib.h`, `ctype.h`, `stdbool.h`, `time.h`… solo quelli che servono davvero.

Funziona anche con le librerie di **Windows**: `Sleep`, `SetConsoleTextAttribute`, `GetStdHandle`, `HANDLE`, `STD_OUTPUT_HANDLE`, `GetAsyncKeyState`, `VK_UP`… aggiungono `<windows.h>`; `getch` e `kbhit` aggiungono `<conio.h>`; `sleep` e `usleep` aggiungono `<unistd.h>`. Se hai già scritto `<Windows.h>` con la W maiuscola, Colorful C lo riconosce.

## 📝 Prototipi delle funzioni

Hai scritto le tue funzioni **sotto** il `main`? **Ctrl+Alt+P** scrive in cima i loro prototipi (`int somma(int a, int b);`), così il compilatore le conosce prima che le usi. Aggiunge solo quelli che mancano, e se gcc si lamenta di una funzione "non dichiarata" trovi la stessa correzione nella lampadina 💡.

## 🔍 Spiegazioni al passaggio del mouse

Passa col mouse su:

- una **funzione della libreria** (`printf`, `strcmp`, `fgets`, `rand`, `Sleep`…): vedi cosa fa, come si scrive, un esempio e se manca l'`#include`;
- un **segnaposto** dentro `printf` o `scanf`: `%.2f` → *numero con 2 cifre dopo la virgola*, `%lf` in `scanf` → *va in un double, con la &*, `%[^\n]` → *legge una riga intera*;
- una sequenza come `\n` o `\t`.

Se gcc trova un errore di battitura, Colorful C ti dice anche il nome giusto: *"'prinft' non esiste: forse volevi scrivere 'printf'?"*.

## 🧹 Sistema indentazione

**Ctrl+Alt+F** rimette in ordine i rientri del codice: graffe, `switch`/`case`, `if` senza graffe e commenti su più righe. Cambia solo gli spazi a inizio riga, mai il codice.

## 📄 I tuoi modelli

Nessun modello pronto: **i modelli li crei tu**. Un modello è il programma da cui parti ogni volta (gli `#include` che usi sempre, il `main`, un commento con nome e data): lo salvi una volta e poi lo riusi con un click.

- All'inizio la vista **I miei modelli** è vuota: premi **➕ Crea il tuo primo modello**, partendo da zero o dal file `.c` che hai aperto.
- Oppure, nell'editor: tasto destro → **🌈 Colorful C → Salva questo file come modello**.
- **Nuovo programma C da modello** crea un nuovo file partendo da uno dei tuoi modelli.
- Con ✏️ e 🗑️ modifichi ed elimini i modelli; un modello si modifica e si salva (Ctrl+S) come un file qualsiasi.

Nei modelli puoi usare dei segnaposto, sostituiti quando crei il file:

| Segnaposto | Diventa |
|---|---|
| `{{nome_file}}` | il nome del nuovo file, es. `esercizio1.c` |
| `{{data}}` | la data di oggi |
| `{{cursore}}` | il punto dove si mette il cursore |

## 📊 Statistiche e variabili

- Nella **barra di stato** vedi sempre quante funzioni, variabili e righe di codice ha il file. Clicca per saltare a una funzione.
- Nella barra laterale **Colorful C** trovi le **Azioni rapide** (tutte le funzioni a un click), **I miei modelli** e la vista **Variabili del file**: tipo, dove è dichiarata, quante volte è usata e il pulsante ✏️ per rinominarla ovunque.

## 🐱 I gatti di Colorful C

<p align="center">
  <img src="media/readme/cats.png" alt="I gatti di Colorful C" width="100%">
</p>

Nella barra **Esplora** c'è la cuccia dei gatti. Premi **Ctrl+Alt+G** (o ➕ sulla vista) per farne apparire uno: ogni gatto ha un nome e un colore (arancione, nero, grigio, bianco, tigrato, calico, siamese… e, raramente, **arcobaleno**).

- Camminano, si siedono, si addormentano.
- **Clicca** un gatto per coccolarlo, **doppio clic** per salutarlo.
- Lancia un **gomitolo** 🧶 e guardali giocare.
- Festeggiano quando il codice compila!

## ⌨️ Scorciatoie

| Scorciatoia | Azione |
|---|---|
| **F6** | Compila & Esegui |
| **Ctrl+Alt+R** | Rinomina variabile ovunque |
| **Ctrl+Alt+M** | Modifica tutte le occorrenze insieme |
| **Ctrl+Alt+D** | Inserisci printf di debug |
| **Ctrl+Alt+L** | Aggiungi #include mancanti |
| **Ctrl+Alt+P** | Aggiungi i prototipi delle funzioni |
| **Ctrl+Alt+F** | Sistema indentazione |
| **Ctrl+Alt+C** | Apri Colorful C Studio |
| **Ctrl+Alt+G** | Fai apparire un gatto |

Tutte le funzioni sono anche nel menu del tasto destro (**🌈 Colorful C**) e nella palette dei comandi (**Ctrl+Shift+P** → *Colorful C*). Le scorciatoie si possono cambiare da *File → Preferenze → Scorciatoie da tastiera*.

## ⚙️ Impostazioni

| Impostazione | Predefinito | Descrizione |
|---|---|---|
| `colorfulC.openStudioOnStartup` | `firstTime` | Quando aprire da solo lo Studio: `firstTime`, `always` o `never` |
| `colorfulC.compiler` | `gcc` | Il compilatore (o il percorso completo di `gcc.exe`) |
| `colorfulC.compilerFlags` | `["-Wall", "-g"]` | Opzioni prima del file `.c` |
| `colorfulC.linkerFlags` | `["-lm"]` | Opzioni dopo il file `.c` |
| `colorfulC.explainErrors` | `true` | Spiega gli errori in italiano |
| `colorfulC.hoverHelp` | `true` | Spiegazioni al passaggio del mouse |
| `colorfulC.showStats` | `true` | Statistiche nella barra di stato |
| `colorfulC.cats.reactToCompile` | `true` | I gatti reagiscono alla compilazione |

## 🛠️ Requisiti: installare gcc

Per **Compila & Esegui** serve un compilatore C sul computer. Tutto il resto funziona anche senza.

- **Windows**: installa [MSYS2](https://www.msys2.org), poi nel terminale *MSYS2 UCRT64* esegui `pacman -S mingw-w64-ucrt-x86_64-gcc` e aggiungi `C:\msys64\ucrt64\bin` alla variabile `PATH`. Guida passo passo: [code.visualstudio.com/docs/cpp/config-mingw](https://code.visualstudio.com/docs/cpp/config-mingw).
- **macOS**: nel Terminale esegui `xcode-select --install`.
- **Linux** (Ubuntu/Debian): `sudo apt install build-essential`.

Se `gcc` non è nel `PATH`, scrivi il percorso completo nell'impostazione `colorfulC.compiler`.

## ❓ Domande frequenti

**Come torno ai colori di prima?** Apri lo Studio e premi **↺ Colori originali**, oppure esegui *Colorful C: Ripristina i colori originali* dalla palette dei comandi.

**I colori cambiano anche negli altri linguaggi?** No: le personalizzazioni valgono solo per i file C. Solo se attivi *Applica anche il tema completo* cambia anche il resto di VS Code (sfondo, barre, terminale).

**Lo Studio si apre ogni volta?** Solo la prima volta. Se lo vuoi sempre, imposta `colorfulC.openStudioOnStartup` su `always`.

**Dove sono salvati i miei modelli?** Sono normali file `.c` nella cartella di Colorful C: valgono in tutti i progetti. Per vederli: vista **I miei modelli** → ⋯ → *Apri la cartella dei modelli*.

**Funziona con l'estensione C/C++ di Microsoft?** Sì: Colorful C colora anche i token "semantici" che quell'estensione aggiunge.

---

<p align="center">
  Fatta con 💜 da <b>Manuel Polito</b> · Licenza MIT<br>
  <a href="https://github.com/sigma0101111/colorful-c">Codice su GitHub</a> · <a href="https://github.com/sigma0101111/colorful-c/issues">Segnala un problema o proponi un'idea</a>
</p>
