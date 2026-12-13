# Alerte Rouge — Documentation & Guide d'utilisation

**Alerte Rouge** est une application d'alarme d'urgence Android conçue pour alerter immédiatement, même lorsque le téléphone est en **mode silencieux** ou **Ne pas déranger (NPD)**, et pour être déclenchée automatiquement via **Samsung Modes et Routines**.

> **Merci Papout'**

---

## 1. Télécharger et installer l'APK sur Android

Chaque mise à jour du dépôt compile automatiquement le fichier APK grâce à GitHub Actions :

1. Ouvrez le dépôt GitHub **`ifebo-git/alerte-rouge`** depuis votre navigateur (ordinateur ou téléphone Android).
2. Appuyez sur l'onglet **Actions**.
3. Ouvrez la dernière exécution réussie (coche verte) du workflow **`Compiler APK Android`**.
4. Descendez jusqu'à la section **Artifacts** et téléchargez **`AlerteRouge-APK`**.
5. Décompressez le fichier `.zip` téléchargé et ouvrez **`app-debug.apk`** sur votre téléphone Android.
6. Si demandé, autorisez **« Installer des applications inconnues »** pour votre navigateur ou gestionnaire de fichiers, puis validez l'installation.

---

## 2. Premier lancement et autorisations indispensables

Au premier démarrage sur votre téléphone, accordez ces deux autorisations pour profiter de toutes les fonctions :

- **Caméra** : requise par Android pour piloter le flash LED arrière.
- **Ne pas déranger (NPD) / Mode silencieux** : ouvrez **Comment utiliser alerte** (ou l'onglet **Sirène** dans **Paramètres alarme**) et appuyez sur **« Autoriser Mode Silencieux / NPD »**, puis activez l'interrupteur pour **Alerte Rouge**.

---

## 3. Fonctionnement de l'application

### Affichage principal
- **Icône Alerte Rouge** et nom du profil actif.
- **5 boutons de couleur d'alarme** : `Jaune`, `Orange`, `Rouge`, `Magenta`, `Bleue`. Chaque couleur mémorise ses propres réglages indépendants et colore l'interface et les boutons.
- **Déclencher l'alarme** : lance immédiatement l'alerte plein écran correspondant à la couleur sélectionnée.
- **Paramètres alarme** : ouvre les réglages dédiés à l'alarme sélectionnée.
- **Comment utiliser alerte** : affiche le rappel de configuration pour Samsung Modes et Routines.

### Affichage secondaire : Paramètres de l'alarme
Accessible via **Paramètres alarme**, avec 4 onglets en menus déroulants :

1. **Écran**
   - Activation du clignotement et fréquence (`0.5 Hz` à `20 Hz`).
   - Alternance couleur : *Couleur / Blanc*, *Couleur / Noir* ou *Couleur fixe*.
   - Luminosité maximale forcée (`100%`) et maintien de l'écran allumé.
   - Message affiché personnalisable, orientation du texte (`0°`, `180°`, `-90°`, `+90°`) et ajustement automatique sur **1 ligne** ou **plusieurs lignes sans couper les mots**.
   - Verrouillage provisoire de la rotation automatique pendant toute la durée de l'alerte.
2. **Sirène**
   - Plage configurable de **50 Hz à 7000 Hz** (la fréquence haute reste toujours supérieure à la basse).
   - Durée d'alternance réglable de **0.4 s à 10 s**.
   - 6 formes de signal : *Dent de scie croissante*, *Dent de scie décroissante*, *Triangle*, *Carré*, *Sinusoïdale*, *Aléatoire*.
   - Forçage de tous les volumes à **100 % MAX** + contournement du mode silencieux, puis **restauration automatique des volumes initiaux** dès l'acquittement.
3. **Vibreur**
   - Activation/désactivation et choix du motif (*Continu*, *Pulsations rapides*, *Pulsations lentes*, *SOS*, *Double battement*).
4. **Flash**
   - Activation du flash LED arrière avec fréquence dédiée (`0.5 Hz` à `15 Hz`) ou **synchronisée avec la fréquence de l'écran**.

---

## 4. Acquitter une alarme

Lorsque l'alarme est active, le bouton retour est bloqué afin d'éviter toute coupure involontaire. Appuyez sur **« ACQUITTER L'ALARME »** (ou **« Acquitter et ouvrir les paramètres »**) pour :
- couper instantanément la sirène, le flash, le vibreur et le clignotement ;
- restaurer les volumes et le mode silencieux initiaux du téléphone ;
- déverrouiller la rotation automatique de l'écran.

---

## 5. Automatiser avec Samsung Modes et Routines

Chaque couleur d'alarme dispose de sa propre commande dans Samsung :

1. Ouvrez **Paramètres** > **Modes et routines** > onglet **Routines** > **(+)**.
2. Dans **Si**, choisissez votre déclencheur (ex. : *Notification reçue*, *Message reçu avec un mot-clé*, *Appel entrant*, *Bouton latéral*...).
3. Dans **Alors**, sélectionnez **Applications** > **Ouvrir une application ou exécuter une action d'application**.
4. Choisissez **Alerte Rouge**, puis sélectionnez l'action désirée :
   - `Déclencher alarme Bleue`
   - `Déclencher alarme Orange`
   - `Déclencher alarme Rouge`
   - `Déclencher alarme Magenta`
   - `Déclencher alarme Jaune`

### Liens directs (URI) par alarme

| Alarme | Lien URI |
| :--- | :--- |
| Bleue | `alerte-urgence://trigger?alarm=bleue` |
| Orange | `alerte-urgence://trigger?alarm=orange` |
| Rouge | `alerte-urgence://trigger?alarm=rouge` |
| Magenta | `alerte-urgence://trigger?alarm=magenta` |
| Jaune | `alerte-urgence://trigger?alarm=jaune` |
