"""
Persistencia ligera de SQLite en Google Cloud Storage (solo en producción).
Usa googleapiclient (ya incluido en requirements.txt) sin dependencias nuevas.
"""
import io
import logging
from pathlib import Path
from googleapiclient.discovery import build
from googleapiclient.http import MediaFileUpload, MediaIoBaseDownload
import google.auth
from app.core.config import settings

logger = logging.getLogger(__name__)

GCS_BUCKET_NAME = "reserva-metaquest-tecfluid-data"
GCS_DB_OBJECT = "metaquest.db"


def _is_gcs_enabled() -> bool:
    return settings.ENVIRONMENT.lower() == "production"


def restore_db_from_gcs(db_path: Path) -> None:
    """Descarga metaquest.db desde GCS al iniciar el contenedor en Cloud Run."""
    if not _is_gcs_enabled():
        return
    try:
        creds, _ = google.auth.default()
        service = build("storage", "v1", credentials=creds, cache_discovery=False)
        request = service.objects().get_media(bucket=GCS_BUCKET_NAME, object=GCS_DB_OBJECT)
        db_path.parent.mkdir(parents=True, exist_ok=True)
        fh = io.BytesIO()
        downloader = MediaIoBaseDownload(fh, request)
        done = False
        while not done:
            _, done = downloader.next_chunk()
        db_path.write_bytes(fh.getvalue())
        logger.info("Base de datos restaurada desde gs://%s/%s", GCS_BUCKET_NAME, GCS_DB_OBJECT)
    except Exception as exc:
        logger.warning("No se pudo restaurar BD desde GCS (puede no existir aún): %s", exc)


def backup_db_to_gcs(db_path: Path) -> None:
    """Sube metaquest.db a GCS tras cada cambio en producción."""
    if not _is_gcs_enabled() or not db_path.exists():
        return
    try:
        creds, _ = google.auth.default()
        service = build("storage", "v1", credentials=creds, cache_discovery=False)
        media = MediaFileUpload(str(db_path), mimetype="application/x-sqlite3", resumable=False)
        service.objects().insert(
            bucket=GCS_BUCKET_NAME,
            name=GCS_DB_OBJECT,
            media_body=media,
        ).execute()
        logger.info("Base de datos respaldada en gs://%s/%s", GCS_BUCKET_NAME, GCS_DB_OBJECT)
    except Exception as exc:
        logger.warning("No se pudo respaldar BD en GCS: %s", exc)
