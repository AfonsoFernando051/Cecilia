#!/usr/bin/env bash
# Cópia diária do banco (ADR-049): copia, confere, criptografa e só então envia. A chave privada
# não fica aqui: quem invadir esta máquina ou o armazenamento não lê as cópias.
set -euo pipefail
umask 077

: "${DATABASE_URL:?defina DATABASE_URL}"
: "${BACKUP_PUBLIC_KEY:?defina BACKUP_PUBLIC_KEY}"
: "${BUCKET_NAME:?defina BUCKET_NAME}"
: "${AWS_ACCESS_KEY_ID:?defina AWS_ACCESS_KEY_ID}"
: "${AWS_SECRET_ACCESS_KEY:?defina AWS_SECRET_ACCESS_KEY}"

# O destino "copias" do rclone vem do ambiente, sem arquivo de configuração.
export RCLONE_CONFIG_COPIAS_TYPE=s3 RCLONE_CONFIG_COPIAS_PROVIDER=Other
export RCLONE_CONFIG_COPIAS_ENV_AUTH=true RCLONE_CONFIG_COPIAS_REGION=auto
export RCLONE_CONFIG_COPIAS_ENDPOINT="${AWS_ENDPOINT_URL_S3:-https://fly.storage.tigris.dev}"
export RCLONE_S3_NO_CHECK_BUCKET=true

work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
name="cecilia-$(date -u +%Y%m%dT%H%M%SZ).dump"

# O pg_dump só lê o endereço completo como argumento. A máquina roda apenas esta rotina.
pg_dump --dbname="$DATABASE_URL" --format=custom --no-owner --no-privileges --file="$work/$name"
pg_restore --list "$work/$name" >/dev/null
age --encrypt --recipient "$BACKUP_PUBLIC_KEY" --output "$work/$name.age" "$work/$name"
rclone copyto "$work/$name.age" "copias:$BUCKET_NAME/$name.age"
# Só depois de uma cópia nova: uma rotina parada nunca apaga as que restam.
rclone delete --min-age 30d "copias:$BUCKET_NAME" --include 'cecilia-*.dump.age'
echo "Cópia enviada: $name.age"
