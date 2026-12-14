# Entraînement 🌸

L'app d'entraînement de Farahti : 4 séances par semaine (lundi, mardi, jeudi, vendredi à 20h),
4 exercices par séance, thème Sakura.

Adresse : https://yosriraboudi.github.io/fullbody-app/farah/

Rappels : tâche GitHub « Rappels de Farahti » (`.github/workflows/rappels-farah.yml`), secret `PUSH_CONFIG_FARAH`,
lancée par cron-job.org à 12h00 et 19h30 (lun, mar, jeu, ven), avec `{"ref":"main","inputs":{"kind":"midi"}}` ou `"evening"`.

À chaque mise à jour : augmenter `?v=N` dans index.html et dans `FILES` + `CACHE` de sw.js.
