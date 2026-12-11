# Multi-Language Video Player Demo

Prototype technique montrant une seule vidéo HLS accompagnée de plusieurs pistes
audio alternatives sélectionnables dans un même lecteur. Le projet utilise
React, TypeScript, Vite, HLS.js et FFmpeg.

## Objectif

Le lecteur ne remplace pas la vidéo lorsqu'une langue change. Une playlist HLS
maître référence une playlist vidéo unique et trois playlists audio séparées
(français, anglais et arabe). HLS.js sélectionne la piste du flux actuellement
chargé ; Safari peut lire le HLS nativement et expose ses pistes audio si le
navigateur le permet.

## Architecture

```text
public/media/
├── source/                     # Médias originaux locaux (non suivis par Git)
└── hls/                        # Sortie générée (non suivie par Git)
    ├── master.m3u8
    ├── video/playlist.m3u8
    └── audio/{fr,en,ar}/playlist.m3u8
scripts/
├── generate-hls.ps1            # Génération Windows PowerShell
└── generate-hls.sh             # Génération Bash
src/
├── components/                 # En-tête, lecteur, sélecteur, schéma
├── hooks/useHlsPlayer.ts       # Cycle de vie HLS.js et sélection de piste
├── data/demo.ts                # Métadonnées de démonstration
├── types/media.ts
└── styles/global.css
```

## Prérequis

- Windows 10/11 et PowerShell 5.1 ou ultérieur.
- Node.js LTS (npm est inclus). Vérification : `node --version` et `npm --version`.
- FFmpeg et FFprobe accessibles dans `PATH` pour générer les médias.
- Quatre médias sources réels (voir ci-dessous).

### Installer Node.js sous Windows

Téléchargez et installez la version LTS depuis [nodejs.org](https://nodejs.org/),
puis ouvrez une nouvelle fenêtre PowerShell et vérifiez :

```powershell
node --version
npm --version
```

### Installer FFmpeg sous Windows

Avec `winget` :

```powershell
winget install --id Gyan.FFmpeg.Shared --exact
```

Fermez puis rouvrez PowerShell et vérifiez :

```powershell
ffmpeg -version
ffprobe -version
```

L'installation de FFmpeg est nécessaire pour fabriquer le flux HLS, mais pas
pour installer ou lancer l'interface.

## Installation et lancement

Depuis le dossier du projet :

```powershell
npm install
npm run dev
```

Ouvrez l'adresse locale affichée par Vite (habituellement
`http://localhost:5173`). Pour vérifier la compilation de production :

```powershell
npm run build
npm run preview
```

Sans les médias générés, la page reste utilisable et le lecteur affiche un
message expliquant comment préparer le flux. Aucune langue n'est présentée
comme disponible avant le chargement effectif des pistes annoncées par HLS.

## Préparer les médias et générer HLS

Placez vos fichiers originaux dans `public/media/source/` avec ces noms exacts :

```text
video.mp4
audio-fr.mp3
audio-en.mp3
audio-ar.mp3
```

Chaque piste doit être une vraie traduction ou version doublée, et non une
copie renommée. Préparez idéalement les trois pistes avec le même point de
départ, la même durée et des pauses synchronisées avec l'image.

Dans PowerShell, depuis la racine du projet :

```powershell
.\scripts\generate-hls.ps1
```

Le script vérifie FFmpeg/FFprobe, les quatre fichiers et leurs flux vidéo/audio,
puis génère la vidéo H.264 et les trois audios MP3 indépendants en segments
MPEG-TS. Le format MPEG Audio permet aussi le test HLS.js dans les navigateurs
qui n'exposent pas AAC via Media Source Extensions. Il crée ensuite le master
playlist. Les sorties sont conservées sous `public/media/hls/`.

Option Bash (Git Bash, WSL ou environnement Unix avec FFmpeg) :

```bash
bash ./scripts/generate-hls.sh
```

Les deux scripts acceptent en option un dossier source puis un dossier de
sortie. Le script PowerShell accepte également `-SourceDirectory` et
`-OutputDirectory`.

### Synchronisation et durées

Les pistes audio sont recalées à zéro (`asetpts`) et encodées sans changement
de vitesse. Si un audio est plus court que la vidéo, FFmpeg ajoute du silence
après la piste complète jusqu'à la durée vidéo ; le terminal signale l'écart.
Cela ne reconstitue pas les dialogues absents ni ne corrige un décalage interne.
Si un audio est plus long, son intégralité est conservée dans sa playlist HLS
et l'écart est signalé ; la lecture peut cependant se terminer avec la vidéo
avant que cette piste audio plus longue ne soit terminée. Les fichiers sources
ne sont jamais modifiés.

## Changement de langue

Le lecteur charge `/media/hls/master.m3u8`. HLS.js fournit les pistes réellement
déclarées par le flux (`AUDIO_TRACKS_UPDATED`), la piste active, et permet de
changer `audioTrack` sans changer la source vidéo. L'événement
`AUDIO_TRACK_SWITCHED` met à jour la langue affichée. La position de lecture
est conservée. Les erreurs fatales de réseau ou de décodage sont affichées
dans le lecteur.

Safari peut utiliser son lecteur HLS natif. Quand l'API native
`HTMLMediaElement.audioTracks` est disponible, le lecteur y active la piste
choisie. Certains navigateurs masquent cette API : dans ce cas la sélection
native n'est pas disponible et le lecteur indique la limitation ; essayez un
navigateur avec prise en charge HLS.js.

## Le master playlist

Le script génère notamment :

```m3u8
#EXT-X-MEDIA:TYPE=AUDIO,GROUP-ID="audio",NAME="Français",LANGUAGE="fr",DEFAULT=YES,AUTOSELECT=YES,URI="audio/fr/playlist.m3u8"
#EXT-X-MEDIA:TYPE=AUDIO,GROUP-ID="audio",NAME="English",LANGUAGE="en",DEFAULT=NO,AUTOSELECT=YES,URI="audio/en/playlist.m3u8"
#EXT-X-MEDIA:TYPE=AUDIO,GROUP-ID="audio",NAME="العربية",LANGUAGE="ar",DEFAULT=NO,AUTOSELECT=YES,URI="audio/ar/playlist.m3u8"
#EXT-X-STREAM-INF:BANDWIDTH=5000000,RESOLUTION=1920x1080,AUDIO="audio"
video/playlist.m3u8
```

Les URI sont relatives au master. `AUDIO="audio"` relie la variante vidéo au
groupe de renditions alternatives ; le français est la sélection par défaut.
La résolution est calculée depuis le fichier vidéo source.

## Limites du prototype

- Les médias de démonstration ne sont pas fournis : ajoutez vos quatre fichiers
  avant d'essayer la lecture réelle.
- Le pipeline sort une rendition vidéo unique, sans adaptation multi-débit.
- Le script suppose qu'une seule piste vidéo et une seule piste audio par
  fichier source sont à utiliser.
- Le padding/coupage aligne les durées, mais ne répare pas les écarts de
  synchronisation de voix internes.
- Les fichiers audio/vidéo générés peuvent être volumineux ; ils sont ignorés
  par Git et ne sont pas inclus au dépôt.

## Évolutions possibles vers Daki Farm

- Stocker plusieurs renditions vidéo adaptatives et les différentes langues
  dans un pipeline d'encodage de production.
- Gérer les sous-titres, les métadonnées éditoriales et les langues par contenu.
- Héberger les flux derrière un CDN, avec contrôle d'accès, observabilité et
  stratégie de cache adaptés à l'infrastructure Daki Farm.
- Ajouter des validations automatisées de synchronisation et de conformité
  HLS avant publication.
