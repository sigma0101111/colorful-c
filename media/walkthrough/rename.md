# ✏️ Rinomina ovunque

```c
int conta = 0;                 // conta  ->  totale
for (int i = 0; i < 10; i++) {
    conta = conta + i;
}
printf("%d\n", conta);
```

1. Metti il cursore su `conta`.
2. Premi **Ctrl+Alt+R** e scrivi `totale`.
3. Tutte le `conta` del codice diventano `totale`: commenti e testi tra virgolette restano come sono.

Con **Ctrl+Alt+M** invece compare un cursore su ogni `conta`: scrivi una volta e cambiano tutte insieme.

Altre scorciatoie utili:

| Tasti | Cosa fa |
|---|---|
| **Ctrl+Alt+D** | printf di debug della variabile |
| **Ctrl+Alt+L** | aggiunge gli `#include` mancanti |
| **Ctrl+Alt+F** | sistema l'indentazione |
