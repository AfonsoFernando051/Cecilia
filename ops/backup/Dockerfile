# Cópia diária do banco de produção (ADR-049). Contexto: a raiz do repositório.
# O pg_dump precisa ser da versão do servidor, ou mais novo.
FROM postgres:18-alpine
RUN apk add --no-cache age bash rclone
COPY ops/backup/backup.sh backend/scripts/verify-restore.sh /usr/local/bin/
USER postgres
WORKDIR /tmp
ENTRYPOINT []
CMD ["bash", "/usr/local/bin/backup.sh"]
