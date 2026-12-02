"""
Core API views for EDUguide AI: health, auth/profile, chat, knowledge-base sources.

  GET  /api/health/                         service health (public, no secrets)
  POST /api/auth/register/ | login/ | logout/   GET /api/auth/me/   PATCH /api/auth/profile/
  GET/POST /api/chat/sessions/              GET/DELETE /api/chat/sessions/<id>/
  POST /api/chat/sessions/<id>/message/     send a message, get a grounded reply + citations
  GET/POST /api/documents/                  list / add source (admin to add)
  GET/PATCH/DELETE /api/documents/<id>/     POST /api/documents/<id>/index/  POST .../verify/
  GET  /api/rag/stats/
The catalogue, planner, consent, resume and admin endpoints live in views_app.py.
"""

import logging
import platform

import django
from django.conf import settings
from django.contrib.auth import authenticate, login, logout
from django.db import connection
from django.utils import timezone
from django.views.decorators.csrf import ensure_csrf_cookie
from rest_framework import status
from rest_framework.decorators import api_view, parser_classes, permission_classes
from rest_framework.parsers import FormParser, JSONParser, MultiPartParser
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response

from core import ai_service, rag_service
from core.errors import log_error
from core.extract import ExtractionError, extract_text_from_upload, fetch_url_text
from core.models import ChatMessage, ChatSession, Document, UserProfile

from .permissions import IsAdminRole
from .serializers import (
    ChatMessageSerializer, ChatSessionListSerializer, ChatSessionSerializer, DocumentSerializer,
    RegisterSerializer, SendMessageSerializer, UserProfileSerializer, UserSerializer,
)

logger = logging.getLogger(__name__)


# ── Health ────────────────────────────────────────────────────────────────────

@api_view(["GET"])
@permission_classes([AllowAny])
def health_check(request):
    try:
        with connection.cursor() as cur:
            cur.execute("SELECT 1")
        db_ok = True
    except Exception:
        db_ok = False
    configured = ai_service.is_configured()
    embedded = rag_service.get_collection_stats()["embedded_chunks"]
    return Response(
        {
            "status": "ok" if db_ok else "degraded",
            "service": "EDUguide AI Backend",
            "version": "1.0.0",
            "django_version": django.get_version(),
            "python_version": platform.python_version(),
            "debug": settings.DEBUG,
            "database": "ok" if db_ok else "error",
            "gemini_configured": configured,
            "gemini_model": settings.GEMINI_MODEL if configured else None,
            "retrieval_mode": "embeddings" if (configured and embedded) else "keyword",
            "ai_message": None if configured else ai_service.ERROR_MESSAGES["ai_not_configured"],
        }
    )


# ── Authentication ────────────────────────────────────────────────────────────

@api_view(["POST"])
@permission_classes([AllowAny])
def register(request):
    serializer = RegisterSerializer(data=request.data)
    if serializer.is_valid():
        user = serializer.save()
        login(request, user)
        return Response({"message": "Account created successfully.", "user": UserSerializer(user).data},
                        status=status.HTTP_201_CREATED)
    return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)


@api_view(["POST"])
@permission_classes([AllowAny])
def login_view(request):
    username = str(request.data.get("username", "")).strip()
    password = request.data.get("password", "")
    if not username or not password:
        return Response({"detail": "Username and password are required.", "code": "missing_credentials"},
                        status=status.HTTP_400_BAD_REQUEST)
    user = authenticate(request, username=username, password=password)
    if user is None:
        return Response({"detail": "Invalid username or password.", "code": "invalid_credentials"},
                        status=status.HTTP_401_UNAUTHORIZED)
    login(request, user)
    return Response({"message": "Logged in.", "user": UserSerializer(user).data})


@api_view(["POST"])
@permission_classes([IsAuthenticated])
def logout_view(request):
    logout(request)
    return Response({"message": "Logged out."})


@api_view(["GET"])
@permission_classes([IsAuthenticated])
@ensure_csrf_cookie
def me(request):
    return Response(UserSerializer(request.user).data)


@api_view(["GET", "PATCH"])
@permission_classes([IsAuthenticated])
def update_profile(request):
    profile, _ = UserProfile.objects.get_or_create(user=request.user)
    if request.method == "GET":
        return Response(UserProfileSerializer(profile).data)
    serializer = UserProfileSerializer(profile, data=request.data, partial=True)
    if serializer.is_valid():
        serializer.save()
        return Response(serializer.data)
    return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)


# ── Chat ──────────────────────────────────────────────────────────────────────

@api_view(["GET", "POST"])
@permission_classes([IsAuthenticated])
def chat_sessions(request):
    if request.method == "GET":
        return Response(ChatSessionListSerializer(ChatSession.objects.filter(user=request.user), many=True).data)
    title = str(request.data.get("title", "")).strip()[:300] or "New conversation"
    session = ChatSession.objects.create(user=request.user, title=title)
    return Response(ChatSessionSerializer(session).data, status=status.HTTP_201_CREATED)


@api_view(["GET", "DELETE"])
@permission_classes([IsAuthenticated])
def chat_session_detail(request, session_id):
    try:
        session = ChatSession.objects.get(pk=session_id, user=request.user)  # ownership enforced here
    except ChatSession.DoesNotExist:
        return Response({"detail": "Session not found.", "code": "not_found"}, status=status.HTTP_404_NOT_FOUND)
    if request.method == "GET":
        return Response(ChatSessionSerializer(session).data)
    session.delete()
    return Response(status=status.HTTP_204_NO_CONTENT)


@api_view(["POST"])
@permission_classes([IsAuthenticated])
def send_message(request, session_id):
    """Validate -> retrieve evidence -> call Gemini -> save both messages on success only.

    If the AI call fails nothing is saved, so the user can simply retry without duplicates.
    """
    try:
        session = ChatSession.objects.get(pk=session_id, user=request.user)
    except ChatSession.DoesNotExist:
        return Response({"detail": "Session not found.", "code": "not_found"}, status=status.HTTP_404_NOT_FOUND)

    serializer = SendMessageSerializer(data=request.data)
    if not serializer.is_valid():
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)
    user_text = serializer.validated_data["message"].strip()
    category = serializer.validated_data.get("category_filter") or None

    profile, _ = UserProfile.objects.get_or_create(user=request.user)
    language = request.data.get("language") or profile.language or "en"

    rag_context = rag_service.retrieve_context(user_text, category=category)
    history = [
        {"role": "user" if m.role == ChatMessage.ROLE_USER else "model", "parts": [m.content]}
        for m in session.messages.all()
    ]
    try:
        ai = ai_service.chat(user_text, history, rag_context, language=language)
    except ai_service.AIError as exc:
        if exc.code != "ai_not_configured":
            log_error("ai", exc.code, request.path)
        return Response({"detail": exc.message, "code": exc.code}, status=exc.status)

    user_msg = ChatMessage.objects.create(session=session, role=ChatMessage.ROLE_USER, content=user_text)
    assistant_msg = ChatMessage.objects.create(
        session=session, role=ChatMessage.ROLE_ASSISTANT, content=ai["reply"], rag_context=rag_context
    )
    if session.title in ("", "New conversation"):
        session.title = user_text[:80]
    session.save(update_fields=["title", "updated_at"])

    citations = rag_service.build_citations(rag_context)
    return Response(
        {
            "user_message": ChatMessageSerializer(user_msg).data,
            "assistant_message": ChatMessageSerializer(assistant_msg).data,
            "citations": citations,
            "grounded": bool(citations),
            "rag_used": ai["rag_used"],
            "model": ai["model"],
        },
        status=status.HTTP_201_CREATED,
    )


# ── Knowledge-base sources ────────────────────────────────────────────────────

def _admin_only(request):
    return IsAdminRole().has_permission(request, None)


@api_view(["GET", "POST"])
@permission_classes([IsAuthenticated])
@parser_classes([JSONParser, MultiPartParser, FormParser])
def documents(request):
    """GET: list sources (everyone signed in). POST: add a source (administrators only).

    POST accepts one of: a `file` upload (.txt/.md/.pdf/.docx), `ingest_url=true` with `source_url`,
    or plain `content`. Uploaded sources always start as `unverified`.
    """
    if request.method == "GET":
        qs = Document.objects.all()
        if request.query_params.get("category"):
            qs = qs.filter(category=request.query_params["category"])
        return Response(DocumentSerializer(qs, many=True, context={"request": request}).data)

    if not _admin_only(request):
        return Response({"detail": "Only administrators can add sources.", "code": "forbidden"},
                        status=status.HTTP_403_FORBIDDEN)

    data = request.data
    title = str(data.get("title", "")).strip()
    source_type, filename, content = "text", "", str(data.get("content", "")).strip()
    source_url = str(data.get("source_url", "")).strip()
    try:
        upload = request.FILES.get("file")
        if upload:
            content = extract_text_from_upload(upload)
            source_type, filename = "upload", upload.name[:255]
            title = title or upload.name.rsplit(".", 1)[0]
        elif str(data.get("ingest_url", "")).lower() in ("true", "1"):
            if not source_url:
                return Response({"source_url": ["Enter the page URL to ingest."]}, status=400)
            content = fetch_url_text(source_url)
            source_type = "url"
            title = title or source_url[:200]
    except ExtractionError as exc:
        return Response({"detail": str(exc), "code": "ingestion_failed"}, status=status.HTTP_400_BAD_REQUEST)

    if not title:
        return Response({"title": ["A title is required."]}, status=400)
    if len(content) < 20:
        return Response({"content": ["Provide at least a few sentences of text, a file, or a URL to ingest."]}, status=400)

    doc = Document.objects.create(
        title=title[:500], content=content[:500_000], category=data.get("category") or Document.CATEGORY_GENERAL,
        source_url=source_url[:200] if source_url else "", source_type=source_type, filename=filename,
        publisher=str(data.get("publisher", ""))[:200], uploaded_by=request.user,
    )
    rag_service.index_document(doc)
    doc.refresh_from_db()
    return Response(DocumentSerializer(doc, context={"request": request}).data, status=status.HTTP_201_CREATED)


@api_view(["GET", "PATCH", "DELETE"])
@permission_classes([IsAuthenticated])
def document_detail(request, doc_id):
    try:
        doc = Document.objects.get(pk=doc_id)
    except Document.DoesNotExist:
        return Response({"detail": "Document not found.", "code": "not_found"}, status=404)
    if request.method == "GET":
        return Response(DocumentSerializer(doc, context={"request": request}).data)
    if not _admin_only(request):
        return Response({"detail": "Administrator access is required.", "code": "forbidden"}, status=403)
    if request.method == "DELETE":
        doc.delete()  # chunks are removed by CASCADE
        return Response(status=status.HTTP_204_NO_CONTENT)
    ser = DocumentSerializer(doc, data={k: v for k, v in request.data.items() if k in ("title", "category", "publisher", "source_url")},
                             partial=True, context={"request": request})
    if ser.is_valid():
        ser.save()
        return Response(ser.data)
    return Response(ser.errors, status=400)


@api_view(["POST"])
@permission_classes([IsAdminRole])
def index_document_view(request, doc_id):
    """Re-ingest: rebuild chunks (and embeddings if Gemini is configured)."""
    try:
        doc = Document.objects.get(pk=doc_id)
    except Document.DoesNotExist:
        return Response({"detail": "Document not found.", "code": "not_found"}, status=404)
    result = rag_service.index_document(doc)
    doc.refresh_from_db()
    if doc.ingestion_status == "failed":
        log_error("ingestion", doc.ingestion_error, request.path)
    return Response({"message": "Document re-indexed.", "doc_id": doc.pk, **result,
                     "document": DocumentSerializer(doc, context={"request": request}).data})


@api_view(["POST"])
@permission_classes([IsAdminRole])
def verify_document(request, doc_id):
    """Administrators decide whether a source counts as verified. Uploading never does."""
    try:
        doc = Document.objects.get(pk=doc_id)
    except Document.DoesNotExist:
        return Response({"detail": "Document not found.", "code": "not_found"}, status=404)
    new = request.data.get("status")
    if new not in ("verified", "unverified", "rejected"):
        return Response({"status": ["Must be verified, unverified or rejected."]}, status=400)
    doc.verification_status = new
    doc.last_verified_at = timezone.now() if new == "verified" else None
    doc.save(update_fields=["verification_status", "last_verified_at", "updated_at"])
    return Response(DocumentSerializer(doc, context={"request": request}).data)


@api_view(["GET"])
@permission_classes([IsAuthenticated])
def rag_stats(request):
    return Response(rag_service.get_collection_stats())
