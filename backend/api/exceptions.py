"""Consistent JSON errors: {"detail": "...", "code": "..."} (field errors keep their DRF shape)."""

import logging

from django.http import Http404
from rest_framework import status
from rest_framework.response import Response
from rest_framework.views import exception_handler

from core.errors import log_error

logger = logging.getLogger(__name__)


def api_exception_handler(exc, context):
    response = exception_handler(exc, context)
    if response is None:
        request = context.get("request")
        logger.exception("Unhandled API error")
        log_error("api", f"{type(exc).__name__}", getattr(request, "path", ""))
        return Response(
            {"detail": "Something went wrong on the server. Please try again.", "code": "server_error"},
            status=status.HTTP_500_INTERNAL_SERVER_ERROR,
        )
    if isinstance(response.data, dict) and "detail" in response.data and "code" not in response.data:
        codes = {401: "not_authenticated", 403: "forbidden", 404: "not_found", 405: "method_not_allowed",
                 429: "throttled"}
        response.data["code"] = codes.get(response.status_code, "error")
    return response
