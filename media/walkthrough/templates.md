# 📄 I tuoi modelli

Un **modello** è il programma da cui parti ogni volta: gli `#include` che usi sempre, il `main`, un commento con il tuo nome e la data. Lo crei una volta sola e poi lo riusi con un click.

All'inizio non ce n'è nessuno: sono tutti tuoi.

1. Apri un file `.c` fatto come piace a te e scegli **🌈 Colorful C → Salva questo file come modello** (tasto destro nell'editor), oppure premi **➕** nella vista **I miei modelli**.
2. Dagli un nome, per esempio *Esercizio base*.
3. Da ora **Nuovo programma C da modello** crea un nuovo file partendo da lì.

Nei modelli puoi scrivere questi segnaposto, che vengono sostituiti quando crei il file:

| Segnaposto | Diventa |
|---|---|
| `{{nome_file}}` | il nome del nuovo file, es. `esercizio1.c` |
| `{{data}}` | la data di oggi, es. `04/12/2026` |
| `{{cursore}}` | il punto dove si mette il cursore |

```c
// {{nome_file}} - Manuel Polito - {{data}}
#include <stdio.h>

int main(void) {
    {{cursore}}
    return 0;
}
```

Per modificare, rinominare o eliminare un modello usa i pulsanti ✏️ e 🗑️ nella vista **I miei modelli**.
