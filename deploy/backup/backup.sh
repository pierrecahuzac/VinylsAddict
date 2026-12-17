#!/usr/bin/env bash
# =============================================================================
# Vinyls Addict — Backup quotidien (base de données + photos) → Google Drive
# À poser sur le VPS : /opt/vinyls_addict/backup.sh  (chmod +x)
# Cron :  0 3 * * * /opt/vinyls_addict/backup.sh >> /var/log/va-backup.log 2>&1
# =============================================================================
set -euo pipefail

# ─── Configuration ───────────────────────────────────────────────────────────
COMPOSE_DIR="/opt/vinyls_addict"          # dossier du docker-compose.yml
BACKUP_DIR="/var/backups/vinyls-addict"   # stockage local (rétention KEEP_DAYS)
KEEP_DAYS=7                               # rétention locale en jours
RCLONE_REMOTE="gdrive:vinyls-addict-backups"  # remote rclone (Google Drive)
HEALTHCHECK_URL=""                        # URL healthchecks.io (vide = désactivé)

# ─── Préparation ─────────────────────────────────────────────────────────────
cd "$COMPOSE_DIR"
STAMP="$(date +%F_%H%M)"
mkdir -p "$BACKUP_DIR"

# ─── 1. Base de données (pg_dump DANS le conteneur = même version Postgres) ──
# Les variables POSTGRES_USER / POSTGRES_DB existent déjà dans l'environnement
# du conteneur : on ne lit JAMAIS le .env de l'hôte.
docker compose exec -T db sh -c \
  'pg_dump -U "$POSTGRES_USER" "$POSTGRES_DB" -Fc' \
  | gzip > "$BACKUP_DIR/db-$STAMP.dump.gz"

# ─── 2. Photos des vinyles (bind mount ./api:/api → uploads sur l'hôte) ──────
if [ -d "api/uploads" ]; then
  tar -czf "$BACKUP_DIR/uploads-$STAMP.tar.gz" api/uploads
fi

# ─── 3. Rétention locale (7 jours) ───────────────────────────────────────────
find "$BACKUP_DIR" \( -name 'db-*.dump.gz' -o -name 'uploads-*.tar.gz' \) \
  -mtime +"$KEEP_DAYS" -delete

# ─── 4. Copie hors VPS : Google Drive via rclone ─────────────────────────────
if command -v rclone >/dev/null 2>&1 && [ -n "$RCLONE_REMOTE" ]; then
  rclone sync "$BACKUP_DIR" "$RCLONE_REMOTE" \
    --auto-confirm --transfers 4 --checkers 8 --stats-one-line
fi

# ─── 5. Alerte d'échec (healthchecks.io) ─────────────────────────────────────
# Succès = ping envoyé. Échec (set -e) = aucun ping → alarme après le grace.
# Créer un check "cron" sur healthchecks.io avec interval 24h + grace 2h.
if [ -n "$HEALTHCHECK_URL" ]; then
  curl -fsS -m 10 --retry 3 -o /dev/null "$HEALTHCHECK_URL"
fi

echo "[$(date -Is)] OK — db-$STAMP.dump.gz ($(du -h "$BACKUP_DIR/db-$STAMP.dump.gz" | cut -f1)), uploads inclus si présents"
