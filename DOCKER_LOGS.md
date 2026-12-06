# Rotation des logs Docker (VPS)

> Contexte : le disque du VPS s'est rempli (images + build cache + logs), ce qui a bloqué un déploiement (`no space left on device`).
> Le `docker image prune` / `docker builder prune` est déjà exécuté automatiquement avant chaque déploiement par la CD (`.github/workflows/cd.yml`).
> Il reste à limiter la taille des logs des conteneurs.

## Option A — Globale (recommandé)

Créer (ou compléter) `/etc/docker/daemon.json` sur le VPS :

```json
{
  "log-driver": "json-file",
  "log-opts": {
    "max-size": "10m",
    "max-file": "3"
  }
}
```

Puis redémarrer Docker :

```bash
sudo systemctl restart docker
```

⚠️ Les conteneurs existants doivent être recréés pour prendre les nouvelles options :

```bash
cd /srv/vinyls_addict
docker compose up -d --force-recreate
```

Chaque conteneur est alors limité à 3 fichiers de 10 Mo (30 Mo max par conteneur).

## Option B — Par service (docker-compose)

Dans le `docker-compose.yml` du VPS, sous chaque service concerné (`api`, `app`, `landing`, `caddy`, `db`) :

```yaml
    logging:
      driver: json-file
      options:
        max-size: "10m"
        max-file: "3"
```

Puis `docker compose up -d`.

## Vérifier

```bash
# Taille des logs par conteneur
sudo du -sh /var/lib/docker/containers/*/*-json.log | sort -h | tail -5

# Espace disque
df -h
docker system df
```

## Nettoyage manuel ponctuel (sans risque pour la base)

```bash
docker image prune -af      # images non utilisées
docker builder prune -af    # cache de build
```

⛔ Ne jamais lancer `docker system prune --volumes` : ça supprimerait les volumes, dont les données Postgres.
