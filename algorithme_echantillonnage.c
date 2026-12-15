// ============================================================================
// ALGORITHME D'ECHANTILLONNAGE STRATIFIE PROPORTIONNEL - ENSETP 2025-2026
// Chaque ligne de code est suivie d'un commentaire (// ...) qui explique ce qu'elle fait.
// Compiler : gcc algorithme_echantillonnage.c -o echantillon -lm
// Lancer   : ./echantillon
// Etapes   : 1 lire les donnees, 2 controler, 3 calculer n, 4 effectif theorique par strate,
//            5 arrondir (plus forts restes), 6 tirer au hasard, 7 estimer (apres la collecte)
// ============================================================================
#include <stdio.h>                                   // bibliotheque pour afficher (printf)
#include <stdlib.h>                                  // bibliotheque pour la memoire (malloc, free)
#include <math.h>                                    // bibliotheque mathematique (ceil, floor, fabs, sqrt)

#define H_MAX 200                                    // nombre maximal de strates que le programme accepte

typedef struct {                                     // on definit un "type" Strate qui regroupe plusieurs informations
    char   id[8];                                    // identifiant de la strate : S01, S02, ...
    char   libelle[48];                              // description : diplome, departement, statut, sexe
    double Nh;                                       // effectif de la strate dans la population (nombre decimal)
    double theo;                                     // effectif theorique dans l'echantillon : Nh * n / N
    int    nh;                                       // quota entier retenu pour l'echantillon (nombre entier)
    double reste;                                    // partie decimale de theo, utilisee pour l'arrondi
} Strate;                                            // fin de la definition : le type s'appelle Strate

static Strate strates[] = {                          // tableau des strates du Projet 1 (une ligne = une strate)
    {"S01", "CAEMTP TI Etudiant Homme", 32.73, 0, 0, 0},   // strate S01 : effectif Nh = 32.73 ; theo, nh et reste valent 0 au depart
    {"S02", "CAEMTP TI Etudiant Femme", 20.57, 0, 0, 0},   // strate S02 : effectif Nh = 20.57 ; theo, nh et reste valent 0 au depart
    {"S03", "CAEMTP TI Professionnel Homme", 2.96, 0, 0, 0},   // strate S03 : effectif Nh = 2.96 ; theo, nh et reste valent 0 au depart
    {"S04", "CAEMTP TI Professionnel Femme", 1.07, 0, 0, 0},   // strate S04 : effectif Nh = 1.07 ; theo, nh et reste valent 0 au depart
    {"S05", "CAEMTP EF Etudiant Homme", 4.88, 0, 0, 0},   // strate S05 : effectif Nh = 4.88 ; theo, nh et reste valent 0 au depart
    {"S06", "CAEMTP EF Etudiant Femme", 13.18, 0, 0, 0},   // strate S06 : effectif Nh = 13.18 ; theo, nh et reste valent 0 au depart
    {"S07", "CAEMTP EF Professionnel Homme", 0.44, 0, 0, 0},   // strate S07 : effectif Nh = 0.44 ; theo, nh et reste valent 0 au depart
    {"S08", "CAEMTP EF Professionnel Femme", 0.68, 0, 0, 0},   // strate S08 : effectif Nh = 0.68 ; theo, nh et reste valent 0 au depart
    {"S09", "CAEMTP TEG Etudiant Homme", 11.23, 0, 0, 0},   // strate S09 : effectif Nh = 11.23 ; theo, nh et reste valent 0 au depart
    {"S10", "CAEMTP TEG Etudiant Femme", 6.75, 0, 0, 0},   // strate S10 : effectif Nh = 6.75 ; theo, nh et reste valent 0 au depart
    {"S11", "CAEMTP TEG Professionnel Homme", 1.01, 0, 0, 0},   // strate S11 : effectif Nh = 1.01 ; theo, nh et reste valent 0 au depart
    {"S12", "CAEMTP TEG Professionnel Femme", 0.35, 0, 0, 0},   // strate S12 : effectif Nh = 0.35 ; theo, nh et reste valent 0 au depart
    {"S13", "CAEMTP IS Etudiant Homme", 1.63, 0, 0, 0},   // strate S13 : effectif Nh = 1.63 ; theo, nh et reste valent 0 au depart
    {"S14", "CAEMTP IS Etudiant Femme", 0.96, 0, 0, 0},   // strate S14 : effectif Nh = 0.96 ; theo, nh et reste valent 0 au depart
    {"S15", "CAEMTP IS Professionnel Homme", 0.15, 0, 0, 0},   // strate S15 : effectif Nh = 0.15 ; theo, nh et reste valent 0 au depart
    {"S16", "CAEMTP IS Professionnel Femme", 0.05, 0, 0, 0},   // strate S16 : effectif Nh = 0.05 ; theo, nh et reste valent 0 au depart
    {"S17", "CAEMTP PC Etudiant Homme", 4.56, 0, 0, 0},   // strate S17 : effectif Nh = 4.56 ; theo, nh et reste valent 0 au depart
    {"S18", "CAEMTP PC Etudiant Femme", 4.18, 0, 0, 0},   // strate S18 : effectif Nh = 4.18 ; theo, nh et reste valent 0 au depart
    {"S19", "CAEMTP PC Professionnel Homme", 0.41, 0, 0, 0},   // strate S19 : effectif Nh = 0.41 ; theo, nh et reste valent 0 au depart
    {"S20", "CAEMTP PC Professionnel Femme", 0.22, 0, 0, 0},   // strate S20 : effectif Nh = 0.22 ; theo, nh et reste valent 0 au depart
    {"S21", "CAESTP TI Etudiant Homme", 77.45, 0, 0, 0},   // strate S21 : effectif Nh = 77.45 ; theo, nh et reste valent 0 au depart
    {"S22", "CAESTP TI Etudiant Femme", 18.00, 0, 0, 0},   // strate S22 : effectif Nh = 18.00 ; theo, nh et reste valent 0 au depart
    {"S23", "CAESTP TI Professionnel Homme", 7.00, 0, 0, 0},   // strate S23 : effectif Nh = 7.00 ; theo, nh et reste valent 0 au depart
    {"S24", "CAESTP TI Professionnel Femme", 0.93, 0, 0, 0},   // strate S24 : effectif Nh = 0.93 ; theo, nh et reste valent 0 au depart
    {"S25", "CAESTP EF Etudiant Homme", 11.56, 0, 0, 0},   // strate S25 : effectif Nh = 11.56 ; theo, nh et reste valent 0 au depart
    {"S26", "CAESTP EF Etudiant Femme", 11.53, 0, 0, 0},   // strate S26 : effectif Nh = 11.53 ; theo, nh et reste valent 0 au depart
    {"S27", "CAESTP EF Professionnel Homme", 1.04, 0, 0, 0},   // strate S27 : effectif Nh = 1.04 ; theo, nh et reste valent 0 au depart
    {"S28", "CAESTP EF Professionnel Femme", 0.60, 0, 0, 0},   // strate S28 : effectif Nh = 0.60 ; theo, nh et reste valent 0 au depart
    {"S29", "CAESTP TEG Etudiant Homme", 26.59, 0, 0, 0},   // strate S29 : effectif Nh = 26.59 ; theo, nh et reste valent 0 au depart
    {"S30", "CAESTP TEG Etudiant Femme", 5.90, 0, 0, 0},   // strate S30 : effectif Nh = 5.90 ; theo, nh et reste valent 0 au depart
    {"S31", "CAESTP TEG Professionnel Homme", 2.40, 0, 0, 0},   // strate S31 : effectif Nh = 2.40 ; theo, nh et reste valent 0 au depart
    {"S32", "CAESTP TEG Professionnel Femme", 0.31, 0, 0, 0},   // strate S32 : effectif Nh = 0.31 ; theo, nh et reste valent 0 au depart
    {"S33", "CAESTP IS Etudiant Homme", 3.85, 0, 0, 0},   // strate S33 : effectif Nh = 3.85 ; theo, nh et reste valent 0 au depart
    {"S34", "CAESTP IS Etudiant Femme", 0.84, 0, 0, 0},   // strate S34 : effectif Nh = 0.84 ; theo, nh et reste valent 0 au depart
    {"S35", "CAESTP IS Professionnel Homme", 0.35, 0, 0, 0},   // strate S35 : effectif Nh = 0.35 ; theo, nh et reste valent 0 au depart
    {"S36", "CAESTP IS Professionnel Femme", 0.04, 0, 0, 0},   // strate S36 : effectif Nh = 0.04 ; theo, nh et reste valent 0 au depart
    {"S37", "CAESTP PC Etudiant Homme", 10.79, 0, 0, 0},   // strate S37 : effectif Nh = 10.79 ; theo, nh et reste valent 0 au depart
    {"S38", "CAESTP PC Etudiant Femme", 3.66, 0, 0, 0},   // strate S38 : effectif Nh = 3.66 ; theo, nh et reste valent 0 au depart
    {"S39", "CAESTP PC Professionnel Homme", 0.97, 0, 0, 0},   // strate S39 : effectif Nh = 0.97 ; theo, nh et reste valent 0 au depart
    {"S40", "CAESTP PC Professionnel Femme", 0.19, 0, 0, 0},   // strate S40 : effectif Nh = 0.19 ; theo, nh et reste valent 0 au depart
    {"S41", "Autres TI Etudiant Homme", 74.18, 0, 0, 0},   // strate S41 : effectif Nh = 74.18 ; theo, nh et reste valent 0 au depart
    {"S42", "Autres TI Etudiant Femme", 22.28, 0, 0, 0},   // strate S42 : effectif Nh = 22.28 ; theo, nh et reste valent 0 au depart
    {"S43", "Autres TI Professionnel Homme", 6.70, 0, 0, 0},   // strate S43 : effectif Nh = 6.70 ; theo, nh et reste valent 0 au depart
    {"S44", "Autres TI Professionnel Femme", 1.16, 0, 0, 0},   // strate S44 : effectif Nh = 1.16 ; theo, nh et reste valent 0 au depart
    {"S45", "Autres EF Etudiant Homme", 11.07, 0, 0, 0},   // strate S45 : effectif Nh = 11.07 ; theo, nh et reste valent 0 au depart
    {"S46", "Autres EF Etudiant Femme", 14.27, 0, 0, 0},   // strate S46 : effectif Nh = 14.27 ; theo, nh et reste valent 0 au depart
    {"S47", "Autres EF Professionnel Homme", 1.00, 0, 0, 0},   // strate S47 : effectif Nh = 1.00 ; theo, nh et reste valent 0 au depart
    {"S48", "Autres EF Professionnel Femme", 0.74, 0, 0, 0},   // strate S48 : effectif Nh = 0.74 ; theo, nh et reste valent 0 au depart
    {"S49", "Autres TEG Etudiant Homme", 25.47, 0, 0, 0},   // strate S49 : effectif Nh = 25.47 ; theo, nh et reste valent 0 au depart
    {"S50", "Autres TEG Etudiant Femme", 7.31, 0, 0, 0},   // strate S50 : effectif Nh = 7.31 ; theo, nh et reste valent 0 au depart
    {"S51", "Autres TEG Professionnel Homme", 2.30, 0, 0, 0},   // strate S51 : effectif Nh = 2.30 ; theo, nh et reste valent 0 au depart
    {"S52", "Autres TEG Professionnel Femme", 0.38, 0, 0, 0},   // strate S52 : effectif Nh = 0.38 ; theo, nh et reste valent 0 au depart
    {"S53", "Autres IS Etudiant Homme", 3.69, 0, 0, 0},   // strate S53 : effectif Nh = 3.69 ; theo, nh et reste valent 0 au depart
    {"S54", "Autres IS Etudiant Femme", 1.04, 0, 0, 0},   // strate S54 : effectif Nh = 1.04 ; theo, nh et reste valent 0 au depart
    {"S55", "Autres IS Professionnel Homme", 0.33, 0, 0, 0},   // strate S55 : effectif Nh = 0.33 ; theo, nh et reste valent 0 au depart
    {"S56", "Autres IS Professionnel Femme", 0.05, 0, 0, 0},   // strate S56 : effectif Nh = 0.05 ; theo, nh et reste valent 0 au depart
    {"S57", "Autres PC Etudiant Homme", 10.33, 0, 0, 0},   // strate S57 : effectif Nh = 10.33 ; theo, nh et reste valent 0 au depart
    {"S58", "Autres PC Etudiant Femme", 4.53, 0, 0, 0},   // strate S58 : effectif Nh = 4.53 ; theo, nh et reste valent 0 au depart
    {"S59", "Autres PC Professionnel Homme", 0.93, 0, 0, 0},   // strate S59 : effectif Nh = 0.93 ; theo, nh et reste valent 0 au depart
    {"S60", "Autres PC Professionnel Femme", 0.23, 0, 0, 0},   // strate S60 : effectif Nh = 0.23 ; theo, nh et reste valent 0 au depart
};                                                   // fin du tableau des strates

double calcul_n0(double z, double p, double e) {     // Etape 3a : taille pour une population infinie
    double q = 1.0 - p;                              // q est le complement de p (p = 0,5 donne q = 0,5)
    return (z * z * p * q) / (e * e);                // formule n0 = z carre x p x q / e carre
}                                                    // fin de la fonction calcul_n0

int taille_echantillon(double n0, double N) {        // Etape 3b : correction pour population finie
    double n = n0 / (1.0 + (n0 - 1.0) / N);          // formule n = n0 / [1 + (n0 - 1) / N]
    return (int)ceil(n - 1e-9);                      // arrondi a l'entier superieur (1e-9 evite les erreurs de calcul)
}                                                    // fin de la fonction taille_echantillon

void allocation(Strate s[], int H, double N, int n) {   // Etapes 4 et 5 : repartir n entre les H strates
    int h, somme = 0, manque;                        // h = compteur de strates ; somme = total des parties entieres ; manque = unites restantes
    for (h = 0; h < H; h++) {                        // boucle sur toutes les strates, de 0 a H-1
        s[h].theo  = s[h].Nh * n / N;                // effectif theorique = Nh x n / N
        s[h].nh    = (int)floor(s[h].theo + 1e-9);   // on garde d'abord la partie entiere
        s[h].reste = s[h].theo - s[h].nh;            // la partie decimale perdue est memorisee
        somme += s[h].nh;                            // on additionne les parties entieres
    }                                                // fin de la boucle sur les strates
    manque = n - somme;                              // nombre d'unites a redistribuer pour atteindre n
    while (manque > 0) {                             // tant qu'il manque des unites, on continue
        int best = -1;                               // best = strate choisie ; -1 signifie "aucune pour l'instant"
        for (h = 0; h < H; h++) {                    // on parcourt les strates pour trouver la meilleure
            if (s[h].reste < 0) continue;            // si la strate a deja ete servie (reste negatif), on la saute
            if (best < 0 ||                          // si aucune strate n'est encore retenue, celle-ci est retenue
                s[h].reste > s[best].reste + 1e-12 ||   // ou si sa partie decimale est plus grande que celle de best
                (fabs(s[h].reste - s[best].reste) <= 1e-12 &&   // ou si les parties decimales sont egales
                 s[h].theo > s[best].theo + 1e-12))  // et que son effectif theorique est plus grand (departage)
                best = h;                            // alors cette strate devient la meilleure
        }                                            // fin de la recherche de la meilleure strate
        if (best < 0) break;                         // securite : si toutes sont servies, on arrete
        s[best].nh++;                                // on ajoute 1 au quota de la strate choisie
        s[best].reste = -1.0;                        // on la marque comme servie pour ne pas la reprendre
        manque--;                                    // il manque maintenant une unite de moins
    }                                                // fin de la boucle tant que
}                                                    // fin de la fonction allocation

static unsigned int graine_courante;                 // memoire du generateur aleatoire (la "graine")

unsigned int aleatoire(void) {                       // Etape 6a : generateur de nombres pseudo-aleatoires (xorshift)
    graine_courante ^= graine_courante << 13;       // premier melange des bits de la graine
    graine_courante ^= graine_courante >> 17;       // deuxieme melange
    graine_courante ^= graine_courante << 5;        // troisieme melange
    return graine_courante;                          // renvoie le nombre obtenu (meme graine au depart = memes nombres)
}                                                    // fin de la fonction aleatoire

void tirage_sans_remise(int M, int k, int tirage[]) {   // Etape 6b : tirer k numeros differents parmi 1..M
    int *liste = (int *)malloc(M * sizeof(int));     // reserve la memoire pour la liste de sondage de M numeros
    int i, j, tmp;                                   // i = position ; j = position tiree au hasard ; tmp = variable d'echange
    for (i = 0; i < M; i++) liste[i] = i + 1;        // remplit la liste avec les numeros 1, 2, ..., M
    for (i = 0; i < k; i++) {                        // on tire k numeros, un par un
        j = i + (int)(aleatoire() % (unsigned int)(M - i));   // choisit au hasard une position entre i et M-1
        tmp = liste[i];                              // on garde la valeur de la position i
        liste[i] = liste[j];                         // on met en position i le numero tire
        liste[j] = tmp;                              // on place l'ancienne valeur a la position j (echange)
        tirage[i] = liste[i];                        // on enregistre le numero tire dans le resultat
    }                                                // fin de la boucle de tirage
    free(liste);                                     // libere la memoire reservee
}                                                    // fin de la fonction tirage_sans_remise

double estimation_stratifiee(Strate s[], int H, double N, const double ph[], double *V) {   // Etape 7 : proportion estimee P
    double P = 0.0, var = 0.0, Nu = 0.0;             // P = proportion ; var = variance ; Nu = effectif des strates echantillonnees
    int h;                                           // compteur de strates
    for (h = 0; h < H; h++) if (s[h].nh > 0) Nu += s[h].Nh;   // additionne les Nh des strates qui ont au moins 1 enquete
    (void)N;                                         // N n'est pas utilise ici ; cette ligne evite un avertissement
    for (h = 0; h < H; h++) {                        // boucle sur les strates
        if (s[h].nh <= 0) continue;                  // une strate sans enquete est ignoree
        double w = s[h].Nh / Nu;                     // poids de la strate : Nh / N
        double fpc = (s[h].Nh > 1.0) ? (s[h].Nh - s[h].nh) / (s[h].Nh - 1.0) : 0.0;   // facteur (Nh - nh) / (Nh - 1)
        P   += w * ph[h];                            // P = somme de (Nh / N) x ph
        var += w * w * fpc * (ph[h] * (1.0 - ph[h])) / s[h].nh;   // variance = somme de w^2 x fpc x ph x qh / nh
    }                                                // fin de la boucle sur les strates
    *V = var;                                        // renvoie la variance a l'appelant
    return P;                                        // renvoie la proportion estimee
}                                                    // fin de la fonction estimation_stratifiee

int main(void) {                                     // point de depart du programme
    const double N = 480.0, z = 1.96, p = 0.50, e = 0.05;   // Etape 1 : population, confiance 95 %, proportion, marge d'erreur
    const unsigned int GRAINE = 2026;                // graine du tirage : la changer donne un autre tirage
    int H = (int)(sizeof(strates) / sizeof(strates[0]));   // nombre de strates = taille du tableau / taille d'une strate
    int h, n, total = 0;                             // h = compteur ; n = taille de l'echantillon ; total = somme des nh
    double somme_Nh = 0.0, n0, f;                    // somme des Nh ; n0 ; f = taux de sondage
    double ph[H_MAX], V, P;                          // ph = proportions observees par strate ; V = variance ; P = proportion estimee

    for (h = 0; h < H; h++) somme_Nh += strates[h].Nh;   // Etape 2 : additionne les effectifs de toutes les strates
    if (fabs(somme_Nh - N) > 1.0) {                  // si la somme s'ecarte de N de plus de 1, il y a une erreur
        printf("Erreur : somme des Nh = %.2f different de N = %.0f\n", somme_Nh, N);   // message d'erreur
        return 1;                                    // on arrete le programme avec un code d'erreur
    }                                                // fin du controle

    n0 = calcul_n0(z, p, e);                         // Etape 3 : calcule n0 (384,16)
    n  = taille_echantillon(n0, N);                  // calcule n avec la correction population finie (214)
    f  = n / N;                                      // taux de sondage f = n / N
    printf("n0 = %.2f ; n = %d ; f = %.5f (%.2f %%)\n\n", n0, n, f, f * 100.0);   // affiche n0, n et f

    allocation(strates, H, N, n);                    // Etapes 4 et 5 : calcule le quota nh de chaque strate
    printf("%-6s %-34s %8s %8s %4s\n", "Strate", "Description", "Nh", "Theo.", "nh");   // affiche les titres du tableau
    for (h = 0; h < H; h++) {                        // boucle sur les strates pour les afficher
        printf("%-6s %-34s %8.2f %8.2f %4d\n", strates[h].id, strates[h].libelle,   // affiche l'identifiant et la description
               strates[h].Nh, strates[h].theo, strates[h].nh);   // puis Nh, l'effectif theorique et le quota nh
        total += strates[h].nh;                      // additionne les quotas pour verifier le total
    }                                                // fin de l'affichage
    printf("\nSomme des nh = %d (doit valoir n = %d)\n\n", total, n);   // controle : la somme des quotas doit valoir n

    graine_courante = GRAINE;                        // Etape 6 : initialise le generateur avec la graine
    for (h = 0; h < 3; h++) {                        // exemple de tirage sur les 3 premieres strates
        int M = (int)floor(strates[h].Nh + 0.5);     // effectif entier de la liste de sondage (arrondi)
        int k = strates[h].nh;                       // nombre d'individus a tirer dans cette strate
        int tirage[H_MAX];                           // tableau qui recevra les numeros tires
        if (M < k) M = k;                            // securite : la liste ne peut pas etre plus petite que le quota
        tirage_sans_remise(M, k, tirage);            // tire k numeros differents parmi 1..M
        printf("Strate %s : %d numeros tires parmi 1..%d :", strates[h].id, k, M);   // affiche l'entete du tirage
        for (int i = 0; i < k; i++) printf(" %d", tirage[i]);   // affiche chaque numero tire
        printf("\n");                                // passe a la ligne suivante
    }                                                // fin de l'exemple de tirage

    for (h = 0; h < H; h++) ph[h] = 0.50;            // Etape 7 : exemple, on suppose 50 % de reponses positives dans chaque strate
    P = estimation_stratifiee(strates, H, N, ph, &V);   // calcule la proportion estimee et sa variance
    printf("\nExemple d'estimation : P = %.4f ; IC95 = [%.4f ; %.4f]\n",   // affiche P et l'intervalle de confiance a 95 %
           P, P - z * sqrt(V), P + z * sqrt(V));     // bornes : P moins et plus z x racine de la variance
    return 0;                                        // fin normale du programme
}                                                    // fin de la fonction main
