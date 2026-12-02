"""Sanitised error logging for the admin dashboard (no request bodies, secrets, or private text)."""

import logging

logger = logging.getLogger(__name__)


def log_error(kind: str, message: str, path: str = "") -> None:
    from .models import ErrorEvent

    try:
        ErrorEvent.objects.create(kind=kind[:40], path=path[:200], message=str(message)[:300])
    except Exception:  # never let logging break a request
        logger.exception("Could not record ErrorEvent")
