# Backup prod — Vinyls Addict

Script de backup quotidien : **base de données (pg_dump) + photos (uploads)** →
rétention locale 7 jours → copie sur **Google Drive** via rclone → alerte
healthchecks.io en cas d'échec.

## Installation sur le VPS

### 1. Poser le script

```bash
sudo mkdir -p /opt/vinyls_addict
sudo cp deploy/backup/backup.sh /opt/vinyls_addict/backup.sh
sudo chmod +x /opt/vinyls_addict/backup.sh
```

Ajuster en tête de script si besoin : `COMPOSE_DIR`, `RCLONE_REMOTE`.

### 2. Installer et configurer rclone (Google Drive)

```bash
# install (Debian/Ubuntu)
curl -fsSL https://rclone.org/install.sh | sudo bash

# assistant : choisir "drive" → "Skip full config" → nommer le remote "gdrive"
rclone config
```

Sur un VPS sans navigateur, deux méthodes pour l'authentification Google :

- **Méthode A** : `rclone config` affiche une **URL** → ouvre-la sur ton PC,
  connecte-toi, colle le **code de vérification** dans le terminal du VPS.
- **Méthode B** : sur ton PC avec rclone installé :
  `rclone authorize "drive"` → copie le JSON du token, puis sur le VPS :
  `rclone config` → *Use remote config* → *Edit remote* → coller le JSON.

Vérifier :

```bash
rclone lsd gdrive:            # doit lister les dossiers du Drive
rclone config show gdrive     # token présent
```

### 3. Planifier (cron quotidien 3h)

```bash
crontab -e
```

```cron
0 3 * * * /opt/vinyls_addict/backup.sh >> /var/log/va-backup.log 2>&1
```

### 4. Alerte d'échec (healthchecks.io, gratuit)

1. Créer un compte sur healthchecks.io → *New check* → type **cron**,
   schedule `0 3 * * *`, grace **2 h**.
2. Copier l'URL du check dans `HEALTHCHECK_URL` en tête de `backup.sh`.

Si le script échoue (`set -e`), aucun ping n'est envoyé → email/alerte après
le grace. Vérifier aussi que le cron tourne : `grep backup /var/log/va-backup.log`.

## Test de restore (à faire une fois par mois et après chaque migration)

```bash
gunzip -c /var/backups/vinyls-addict/db-*.dump.gz | \
  docker run --rm -i -e POSTGRES_PASSWORD=test postgres:17-alpine \
  sh -c 'pg_isready && psql -U postgres -c "CREATE DATABASE restore_test" && \
         pg_restore -U postgres -d restore_test --no-owner && \
         psql -U postgres -d restore_test -c "SELECT count(*) FROM \"User\""'
```

Restaurer aussi un extrait des photos :

```bash
tar -tzf /var/backups/vinyls-addict/uploads-*.tar.gz | head
```

## Limites connues

- **Google Drive gratuit = 15 Go** et ~750 Go d'upload/jour. Un dump `pg_dump`
  compressé est petit (quelques Mo) ; les photos pèsent davantage → surveiller
  l'espace (`rclone about gdrive:`).
- Drive est la **seule** copie hors VPS : un compte suspendu = backup perdu.
  En complément possible : 2e remote rclone (Backblaze B2, autre VPS, SMB).
- La CD fait un `docker system prune` (sans `--volumes`) : le volume `db_data`
  n'est jamais supprimé. **Ne jamais ajouter `--volumes`** à cette commande.

## Dépannage

| Symptôme | Cause probable |
|---|---|
| `error: db container not running` | `docker compose ps` — le conteneur `db` est peut-être arrêté |
| `permission denied` sur `docker compose` | lancer le cron avec un user du groupe `docker` |
| Drive vide malgré log OK | `RCLONE_REMOTE` mal nommé → `rclone listremotes` |
| Pas d'alerte malgré un échec | `HEALTHCHECK_URL` vide ou check healthchecks mal réglé |
