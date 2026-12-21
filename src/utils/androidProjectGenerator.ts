import JSZip from 'jszip';
import { AlarmConfig } from '../types/alarm';

import manifestXml from '../../android/app/src/main/AndroidManifest.xml?raw';
import alarmSettingsKt from '../../android/app/src/main/java/com/alerte/urgence/AlarmSettings.kt?raw';
import alarmCodecKt from '../../android/app/src/main/java/com/alerte/urgence/AlarmCodec.kt?raw';
import volumeOverrideManagerKt from '../../android/app/src/main/java/com/alerte/urgence/VolumeOverrideManager.kt?raw';
import sirenAudioEngineKt from '../../android/app/src/main/java/com/alerte/urgence/SirenAudioEngine.kt?raw';
import torchStrobeControllerKt from '../../android/app/src/main/java/com/alerte/urgence/TorchStrobeController.kt?raw';
import vibrationControllerKt from '../../android/app/src/main/java/com/alerte/urgence/VibrationController.kt?raw';
import alarmActivityKt from '../../android/app/src/main/java/com/alerte/urgence/AlarmActivity.kt?raw';
import routineTriggerActivityKt from '../../android/app/src/main/java/com/alerte/urgence/RoutineTriggerActivity.kt?raw';
import mainActivityKt from '../../android/app/src/main/java/com/alerte/urgence/MainActivity.kt?raw';
import morseCodecKt from '../../android/app/src/main/java/com/alerte/urgence/MorseCodec.kt?raw';
import morseDecoderActivityKt from '../../android/app/src/main/java/com/alerte/urgence/MorseDecoderActivity.kt?raw';
import icAlarmExclamationXml from '../../android/app/src/main/res/drawable/ic_alarm_exclamation.xml?raw';
import icArrowDropDownXml from '../../android/app/src/main/res/drawable/ic_arrow_drop_down.xml?raw';
import bgSpinnerDropdownXml from '../../android/app/src/main/res/drawable/bg_spinner_dropdown.xml?raw';
import bgPanelCardXml from '../../android/app/src/main/res/drawable/bg_panel_card.xml?raw';
import icLauncherXml from '../../android/app/src/main/res/mipmap-anydpi-v26/ic_launcher.xml?raw';
import icLauncherRoundXml from '../../android/app/src/main/res/mipmap-anydpi-v26/ic_launcher_round.xml?raw';
import activityAlarmXml from '../../android/app/src/main/res/layout/activity_alarm.xml?raw';
import activityMainXml from '../../android/app/src/main/res/layout/activity_main.xml?raw';
import activityMorseDecoderXml from '../../android/app/src/main/res/layout/activity_morse_decoder.xml?raw';
import spinnerItemXml from '../../android/app/src/main/res/layout/spinner_item.xml?raw';
import spinnerDropdownItemXml from '../../android/app/src/main/res/layout/spinner_dropdown_item.xml?raw';
import shortcutsXml from '../../android/app/src/main/res/xml/shortcuts.xml?raw';
import stringsXml from '../../android/app/src/main/res/values/strings.xml?raw';
import themesXml from '../../android/app/src/main/res/values/themes.xml?raw';
import appBuildGradleKts from '../../android/app/build.gradle.kts?raw';
import rootBuildGradleKts from '../../android/build.gradle.kts?raw';
import settingsGradleKts from '../../android/settings.gradle.kts?raw';
import gradleProperties from '../../android/gradle.properties?raw';

export interface AndroidSourceFile {
  path: string;
  language: 'kotlin' | 'xml' | 'gradle' | 'markdown';
  description: string;
  content: string;
}

export function generateAndroidProjectFiles(config: AlarmConfig): AndroidSourceFile[] {
  const effectiveTorchHz = config.syncTorchWithScreen ? config.screenFlashHz : config.torchFlashHz;

  return [
    {
      path: 'app/src/main/AndroidManifest.xml',
      language: 'xml',
      description: 'Permissions (Caméra, Audio, NPD, Vibreur) et déclarations Samsung Routines.',
      content: manifestXml,
    },
    {
      path: 'app/src/main/res/xml/shortcuts.xml',
      language: 'xml',
      description: '5 commandes Samsung Modes et Routines : Bleue, Orange, Rouge, Magenta, Jaune.',
      content: shortcutsXml,
    },
    {
      path: 'app/src/main/java/com/alerte/urgence/MainActivity.kt',
      language: 'kotlin',
      description: 'Écran principal avec sélecteur de 5 alarmes, menus déroulants et thèmes dynamiques.',
      content: mainActivityKt,
    },
    {
      path: 'app/src/main/java/com/alerte/urgence/AlarmActivity.kt',
      language: 'kotlin',
      description: 'Écran plein alarme : flash, texte orientable/ajusté, vibreur, sirène et acquittement.',
      content: alarmActivityKt,
    },
    {
      path: 'app/src/main/java/com/alerte/urgence/RoutineTriggerActivity.kt',
      language: 'kotlin',
      description: 'Point d’entrée Samsung Routines déclenchant l’alarme demandée (Bleue/Orange/Rouge/Magenta/Jaune).',
      content: routineTriggerActivityKt,
    },
    {
      path: 'app/src/main/java/com/alerte/urgence/AlarmSettings.kt',
      language: 'kotlin',
      description: 'Stockage indépendant des 10 profils d’alarme via SharedPreferences.',
      content: alarmSettingsKt,
    },
    {
      path: 'app/src/main/java/com/alerte/urgence/AlarmCodec.kt',
      language: 'kotlin',
      description: 'Encodeur/décodeur ultra-court (14 car. A-Z0-9) compatible code Morse pour import/export et Routines.',
      content: alarmCodecKt,
    },
    {
      path: 'app/src/main/java/com/alerte/urgence/SirenAudioEngine.kt',
      language: 'kotlin',
      description: 'Synthèse audio PCM 50–7000 Hz, 0.4–10s et 6 formes d’onde (dont aléatoire).',
      content: sirenAudioEngineKt,
    },
    {
      path: 'app/src/main/java/com/alerte/urgence/VibrationController.kt',
      language: 'kotlin',
      description: 'Gestion du vibreur matériel (Continu, Pulsations, SOS, Double battement).',
      content: vibrationControllerKt,
    },
    {
      path: 'app/src/main/java/com/alerte/urgence/TorchStrobeController.kt',
      language: 'kotlin',
      description: 'Contrôle du flash LED arrière via CameraManager.',
      content: torchStrobeControllerKt,
    },
    {
      path: 'app/src/main/java/com/alerte/urgence/VolumeOverrideManager.kt',
      language: 'kotlin',
      description: 'Sauvegarde, forçage à 100% (contournement silencieux) et restauration des volumes.',
      content: volumeOverrideManagerKt,
    },
    {
      path: 'app/src/main/java/com/alerte/urgence/MorseCodec.kt',
      language: 'kotlin',
      description: 'Encodeur et décodeur optique de code Morse (flash ↔ lettres).',
      content: morseCodecKt,
    },
    {
      path: 'app/src/main/java/com/alerte/urgence/MorseDecoderActivity.kt',
      language: 'kotlin',
      description: 'Activité caméra arrière détectant les flashs lumineux et affichant les lettres Morse.',
      content: morseDecoderActivityKt,
    },
    {
      path: 'app/src/main/res/layout/activity_main.xml',
      language: 'xml',
      description: 'Mise en page complète à menus déroulants + guide Samsung Routines & « Merci Papout\' ».',
      content: activityMainXml,
    },
    {
      path: 'app/src/main/res/layout/activity_alarm.xml',
      language: 'xml',
      description: 'Interface plein écran avec texte adaptatif orientable et bouton ACQUITTER.',
      content: activityAlarmXml,
    },
    {
      path: 'app/src/main/res/layout/activity_morse_decoder.xml',
      language: 'xml',
      description: 'Interface du décodeur lumineux Morse via la caméra.',
      content: activityMorseDecoderXml,
    },
    {
      path: 'app/src/main/res/layout/spinner_item.xml',
      language: 'xml',
      description: 'Style sombre des menus déroulants.',
      content: spinnerItemXml,
    },
    {
      path: 'app/src/main/res/layout/spinner_dropdown_item.xml',
      language: 'xml',
      description: 'Style sombre des options déroulantes.',
      content: spinnerDropdownItemXml,
    },
    {
      path: 'app/src/main/res/drawable/ic_alarm_exclamation.xml',
      language: 'xml',
      description: 'Logo vectoriel point d’exclamation alarme.',
      content: icAlarmExclamationXml,
    },
    {
      path: 'app/src/main/res/drawable/ic_arrow_drop_down.xml',
      language: 'xml',
      description: 'Flèche bas des menus déroulants.',
      content: icArrowDropDownXml,
    },
    {
      path: 'app/src/main/res/drawable/bg_spinner_dropdown.xml',
      language: 'xml',
      description: 'Style bordé avec flèche pour tous les menus déroulants Spinner.',
      content: bgSpinnerDropdownXml,
    },
    {
      path: 'app/src/main/res/drawable/bg_panel_card.xml',
      language: 'xml',
      description: 'Fond de carte sombre arrondi.',
      content: bgPanelCardXml,
    },
    {
      path: 'app/src/main/res/mipmap-anydpi-v26/ic_launcher.xml',
      language: 'xml',
      description: 'Icône adaptative Android.',
      content: icLauncherXml,
    },
    {
      path: 'app/src/main/res/mipmap-anydpi-v26/ic_launcher_round.xml',
      language: 'xml',
      description: 'Icône adaptative ronde Android.',
      content: icLauncherRoundXml,
    },
    {
      path: 'app/src/main/res/values/strings.xml',
      language: 'xml',
      description: 'Libellés des raccourcis Samsung Routines.',
      content: stringsXml,
    },
    {
      path: 'app/src/main/res/values/themes.xml',
      language: 'xml',
      description: 'Thèmes Material & plein écran.',
      content: themesXml,
    },
    {
      path: 'app/build.gradle.kts',
      language: 'gradle',
      description: 'Configuration Gradle du module app.',
      content: appBuildGradleKts,
    },
    {
      path: 'build.gradle.kts',
      language: 'gradle',
      description: 'Fichier Gradle racine.',
      content: rootBuildGradleKts,
    },
    {
      path: 'settings.gradle.kts',
      language: 'gradle',
      description: 'Configuration des dépôts Gradle.',
      content: settingsGradleKts,
    },
    {
      path: 'gradle.properties',
      language: 'gradle',
      description: 'Options Gradle & AndroidX.',
      content: gradleProperties,
    },
    {
      path: 'README.md',
      language: 'markdown',
      description: 'Guide rapide Android Studio & Samsung Modes et Routines.',
      content: `# Alerte Rouge — Application Android Native

## Fonctionnalités
- **5 profils d'alarme** : Jaune, Orange, Rouge, Magenta, Bleue (réglages indépendants et thèmes de boutons dynamiques).
- **Écran** : clignotement configurable, couleur/blanc ou couleur/noir, message personnalisable, orientation (0°/180°/-90°/+90°), texte 1 ligne ou multi-lignes sans scission de mot.
- **Sirène** : 50 Hz à 7000 Hz, alternance 0.4s à 10s, 6 formes (dent de scie croissante/décroissante, triangle, carré, sinusoïdale, aléatoire).
- **Vibreur** : activable avec 5 motifs (Continu, Pulsations rapides/lentes, SOS, Double battement).
- **Flash caméra** : fréquence dédiée ou synchronisée avec l'écran (${effectiveTorchHz} Hz actuellement).
- **Samsung Modes et Routines** : commandes *Déclencher alarme Bleue / Orange / Rouge / Magenta / Jaune*.

Merci Papout'
`,
    },
  ];
}

export async function downloadAndroidProjectZip(config: AlarmConfig): Promise<void> {
  const zip = new JSZip();
  const files = generateAndroidProjectFiles(config);

  for (const file of files) {
    zip.file(file.path, file.content);
  }

  const blob = await zip.generateAsync({ type: 'blob' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = 'AlerteRouge-AndroidStudio.zip';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
