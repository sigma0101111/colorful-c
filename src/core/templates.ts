export interface CodeTemplate {
  id: string;
  label: string;
  detail: string;
  fileName: string;
  code: string;
}

export const CODE_TEMPLATES: CodeTemplate[] = [
  {
    id: 'ciao',
    label: '$(rocket) Ciao mondo',
    detail: 'Il primo programma: stampa un messaggio a schermo.',
    fileName: 'ciao.c',
    code: `#include <stdio.h>

int main(void) {
    // printf stampa un testo; \\n va a capo
    printf("Ciao mondo!\\n");

    return 0; // 0 = tutto ok
}
`
  },
  {
    id: 'input',
    label: '$(keyboard) Leggi dalla tastiera',
    detail: 'Chiede un numero e un nome all\'utente con scanf.',
    fileName: 'input.c',
    code: `#include <stdio.h>

int main(void) {
    int eta;
    char nome[50];

    printf("Come ti chiami? ");
    scanf("%49s", nome);          // per le stringhe niente &

    printf("Quanti anni hai? ");
    scanf("%d", &eta);            // per i numeri serve la &

    printf("Ciao %s, tra 10 anni avrai %d anni!\\n", nome, eta + 10);
    return 0;
}
`
  },
  {
    id: 'array',
    label: '$(symbol-array) Array e ciclo for',
    detail: 'Riempie un array, calcola somma, media e massimo.',
    fileName: 'array.c',
    code: `#include <stdio.h>

#define N 5

int main(void) {
    int voti[N] = {7, 8, 6, 9, 10};
    int somma = 0;
    int massimo = voti[0];

    for (int i = 0; i < N; i++) {
        somma += voti[i];
        if (voti[i] > massimo) {
            massimo = voti[i];
        }
    }

    float media = (float)somma / N;
    printf("Somma: %d\\n", somma);
    printf("Media: %.2f\\n", media);
    printf("Voto piu' alto: %d\\n", massimo);
    return 0;
}
`
  },
  {
    id: 'funzioni',
    label: '$(symbol-function) Funzioni',
    detail: 'Una funzione con parametri e valore di ritorno.',
    fileName: 'funzioni.c',
    code: `#include <stdio.h>

// Restituisce il quadrato di un numero
int quadrato(int n) {
    return n * n;
}

// Stampa una riga di asterischi lunga "quanti"
void stampaRiga(int quanti) {
    for (int i = 0; i < quanti; i++) {
        printf("*");
    }
    printf("\\n");
}

int main(void) {
    for (int x = 1; x <= 5; x++) {
        printf("%d al quadrato fa %d\\n", x, quadrato(x));
        stampaRiga(x);
    }
    return 0;
}
`
  },
  {
    id: 'menu',
    label: '$(list-selection) Menu con switch',
    detail: "Un piccolo menu che si ripete finché l'utente non esce.",
    fileName: 'menu.c',
    code: `#include <stdio.h>

int main(void) {
    int scelta;
    int contatore = 0;

    do {
        printf("\\n--- MENU ---\\n");
        printf("1) Aumenta il contatore\\n");
        printf("2) Mostra il contatore\\n");
        printf("0) Esci\\n");
        printf("Scelta: ");
        scanf("%d", &scelta);

        switch (scelta) {
            case 1:
                contatore++;
                printf("Fatto!\\n");
                break;
            case 2:
                printf("Il contatore vale %d\\n", contatore);
                break;
            case 0:
                printf("Ciao!\\n");
                break;
            default:
                printf("Scelta non valida\\n");
        }
    } while (scelta != 0);

    return 0;
}
`
  },
  {
    id: 'struct',
    label: '$(symbol-structure) Struct',
    detail: 'Raggruppa più dati in un solo tipo (uno studente).',
    fileName: 'studenti.c',
    code: `#include <stdio.h>

typedef struct {
    char nome[30];
    int eta;
    float media;
} Studente;

void stampaStudente(Studente s) {
    printf("%s, %d anni, media %.1f\\n", s.nome, s.eta, s.media);
}

int main(void) {
    Studente classe[3] = {
        {"Anna", 16, 8.5f},
        {"Luca", 17, 7.0f},
        {"Sara", 16, 9.2f}
    };

    for (int i = 0; i < 3; i++) {
        stampaStudente(classe[i]);
    }
    return 0;
}
`
  },
  {
    id: 'random',
    label: '$(question) Indovina il numero',
    detail: 'Un gioco con numeri casuali, while e if.',
    fileName: 'indovina.c',
    code: `#include <stdio.h>
#include <stdlib.h>
#include <time.h>

int main(void) {
    srand(time(NULL));             // inizializza i numeri casuali
    int segreto = rand() % 100 + 1;  // numero tra 1 e 100
    int tentativo = 0;
    int tentativi = 0;

    printf("Ho pensato un numero tra 1 e 100. Indovina!\\n");
    while (tentativo != segreto) {
        printf("Il tuo numero: ");
        scanf("%d", &tentativo);
        tentativi++;

        if (tentativo < segreto) {
            printf("Piu' alto!\\n");
        } else if (tentativo > segreto) {
            printf("Piu' basso!\\n");
        }
    }
    printf("Bravo! Indovinato in %d tentativi.\\n", tentativi);
    return 0;
}
`
  }
];
