# Médias sources

Placez ici les quatre vrais fichiers avant de générer le flux HLS :

- `video.mp4` — vidéo de référence, avec une image et une durée de référence ;
- `audio-fr.mp3` — voix française ;
- `audio-en.mp3` — voix anglaise ;
- `audio-ar.mp3` — voix arabe.

Les trois pistes audio doivent raconter le même contenu et être préparées pour
la même chronologie. Le script recale leur début à zéro, complète une piste
courte par du silence et coupe une piste longue à la durée vidéo. Il ne modifie
jamais la vitesse des voix. Les fichiers sources et les segments générés ne
sont pas suivis par Git.
