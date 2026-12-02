"""Catalogue, saved items, planner, dashboard, parent consent, resume and admin endpoints."""

import datetime as dt
import logging

from django.contrib.auth.models import User
from django.db.models import Count, Q
from django.utils import timezone
from rest_framework import status, viewsets
from rest_framework.decorators import action, api_view, parser_classes, permission_classes
from rest_framework.parsers import FormParser, MultiPartParser
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response

from core import ai_service, rag_service, resume_service
from core.errors import log_error
from core.extract import ALLOWED_RESUME_EXTENSIONS, ExtractionError, extract_text_from_upload
from core.models import (
    ChatMessage, Career, DecisionWorkspace, Document, ErrorEvent, Milestone, ParentConsent, Program,
    Resource, Roadmap, ResumeAnalysis, SavedItem, Scholarship, StudyTask, UserProfile,
)

from .permissions import IsAdminRole, IsParent, IsStudent, ReadAuthenticatedWriteAdmin, user_role
from .serializers import (
    CATALOG_MODELS, CareerSerializer, ConsentSerializer, DecisionWorkspaceSerializer, MilestoneSerializer,
    ProgramSerializer, ResourceSerializer, ResumeAnalysisSerializer, RoadmapSerializer, SavedItemSerializer,
    ScholarshipSerializer, StudyTaskSerializer, UserSerializer, describe_item,
)

logger = logging.getLogger(__name__)


def _profile(user):
    profile, _ = UserProfile.objects.get_or_create(user=user)
    return profile


# ═════════════════════════════════════════════════════════════════════════════
# Catalogue
# ═════════════════════════════════════════════════════════════════════════════

class CatalogViewSet(viewsets.ModelViewSet):
    """Read for any signed-in user; create/update/delete/verify for administrators only."""

    permission_classes = [ReadAuthenticatedWriteAdmin]
    model = None
    kind = ""
    search_fields: list[str] = []
    filter_fields: list[str] = []
    ordering_fields: list[str] = []

    def extra_filter(self, qs, params):
        return qs

    def get_queryset(self):
        qs = self.model.objects.all()
        p = self.request.query_params
        q = p.get("q", "").strip()
        if q:
            cond = Q()
            for f in self.search_fields:
                cond |= Q(**{f"{f}__icontains": q})
            qs = qs.filter(cond)
        for f in self.filter_fields + ["verification_status"]:
            if p.get(f):
                qs = qs.filter(**{f"{f}__iexact": p[f]})
        if p.get("demo") in ("0", "1"):
            qs = qs.filter(is_demo=p["demo"] == "1")
        qs = self.extra_filter(qs, p)
        ordering = p.get("ordering", "")
        if ordering.lstrip("-") in self.ordering_fields:
            qs = qs.order_by(ordering)
        return qs

    def get_serializer_context(self):
        ctx = super().get_serializer_context()
        user = self.request.user
        if user.is_authenticated:
            ctx["profile"] = _profile(user)
            ctx["saved_map"] = {(s.kind, s.object_id): s.id for s in SavedItem.objects.filter(user=user, kind=self.kind)}
        return ctx

    @action(detail=False, methods=["get"])
    def compare(self, request):
        try:
            ids = [int(i) for i in request.query_params.get("ids", "").split(",") if i][:4]
        except ValueError:
            return Response({"detail": "ids must be numbers.", "code": "bad_request"}, status=400)
        if len(ids) < 2:
            return Response({"detail": "Choose at least two items to compare.", "code": "bad_request"}, status=400)
        items = self.model.objects.filter(pk__in=ids)
        return Response(self.get_serializer(items, many=True).data)

    @action(detail=False, methods=["get"])
    def facets(self, request):
        out = {}
        for f in self.filter_fields:
            vals = self.model.objects.exclude(**{f: ""}).values_list(f, flat=True).distinct().order_by(f)
            out[f] = [v for v in vals if v]
        return Response(out)

    @action(detail=True, methods=["post"], permission_classes=[IsAdminRole])
    def verify(self, request, pk=None):
        obj = self.get_object()
        new = request.data.get("status", "verified")
        if new not in ("verified", "unverified"):
            return Response({"status": ["Must be verified or unverified."]}, status=400)
        obj.verification_status = new
        obj.last_verified_at = timezone.now() if new == "verified" else None
        obj.save(update_fields=["verification_status", "last_verified_at", "updated_at"])
        return Response(self.get_serializer(obj).data)


class ProgramViewSet(CatalogViewSet):
    model, kind, serializer_class = Program, "program", ProgramSerializer
    search_fields = ["name", "institution", "subject", "description"]
    filter_fields = ["subject", "degree_level", "location"]
    ordering_fields = ["name", "annual_fee_inr", "duration_months", "last_verified_at"]

    def extra_filter(self, qs, p):
        try:
            if p.get("max_fee"):
                qs = qs.filter(annual_fee_inr__lte=int(p["max_fee"]))
            if p.get("max_duration"):
                qs = qs.filter(duration_months__lte=int(p["max_duration"]))
        except ValueError:
            pass
        if p.get("eligible") == "1":
            pct = _profile(self.request.user).current_percentage
            if pct is not None:
                qs = qs.filter(Q(min_percentage__isnull=True) | Q(min_percentage__lte=pct))
        return qs


class ScholarshipViewSet(CatalogViewSet):
    model, kind, serializer_class = Scholarship, "scholarship", ScholarshipSerializer
    search_fields = ["name", "provider", "description", "subject"]
    filter_fields = ["subject", "provider"]
    ordering_fields = ["name", "deadline", "last_verified_at"]

    def extra_filter(self, qs, p):
        if p.get("upcoming") == "1":
            qs = qs.filter(deadline__gte=timezone.localdate())
        if p.get("eligible") == "1":
            pct = _profile(self.request.user).current_percentage
            if pct is not None:
                qs = qs.filter(Q(min_percentage__isnull=True) | Q(min_percentage__lte=pct))
        return qs


class CareerViewSet(CatalogViewSet):
    model, kind, serializer_class = Career, "career", CareerSerializer
    search_fields = ["title", "field", "summary"]
    filter_fields = ["field"]
    ordering_fields = ["title"]

    @action(detail=True, methods=["get"], url_path="skill-gap")
    def skill_gap(self, request, pk=None):
        career = self.get_object()
        levels = {s["name"].lower(): s["level"] for s in _profile(request.user).skills}
        rows = []
        for skills, kind, target in ((career.required_skills, "required", 3), (career.recommended_skills, "recommended", 2)):
            for name in skills:
                level = levels.get(name.lower(), 0)
                rows.append({"skill": name, "kind": kind, "level": level, "target": target,
                             "gap": max(0, target - level)})
        total = sum(r["target"] for r in rows)
        have = sum(min(r["level"], r["target"]) for r in rows)
        return Response({
            "career": career.title,
            "readiness": round(100 * have / total) if total else 0,
            "skills": rows,
            "next_steps": career.next_steps,
            "learning_suggestions": career.learning_suggestions,
            "note": "Levels come from the skills you entered on your profile (0-5). Targets are general guidance, not employer requirements.",
        })


class ResourceViewSet(CatalogViewSet):
    model, kind, serializer_class = Resource, "resource", ResourceSerializer
    search_fields = ["title", "description", "topic", "subject", "publisher"]
    filter_fields = ["subject", "resource_type", "difficulty", "topic"]
    ordering_fields = ["title", "last_verified_at"]


# ═════════════════════════════════════════════════════════════════════════════
# Saved items & decision workspace (students only, owner-scoped)
# ═════════════════════════════════════════════════════════════════════════════

class SavedItemViewSet(viewsets.ModelViewSet):
    permission_classes = [IsStudent]
    serializer_class = SavedItemSerializer
    pagination_class = None
    http_method_names = ["get", "post", "patch", "delete", "head", "options"]

    def get_queryset(self):
        qs = SavedItem.objects.filter(user=self.request.user)
        if self.request.query_params.get("kind"):
            qs = qs.filter(kind=self.request.query_params["kind"])
        return qs

    def create(self, request, *args, **kwargs):
        ser = self.get_serializer(data=request.data)
        ser.is_valid(raise_exception=True)
        obj, created = SavedItem.objects.get_or_create(
            user=request.user, kind=ser.validated_data["kind"], object_id=ser.validated_data["object_id"]
        )
        return Response(self.get_serializer(obj).data, status=201 if created else 200)


@api_view(["GET", "PATCH"])
@permission_classes([IsStudent])
def workspace(request):
    ws, _ = DecisionWorkspace.objects.get_or_create(user=request.user)
    if request.method == "PATCH":
        ser = DecisionWorkspaceSerializer(ws, data=request.data, partial=True)
        ser.is_valid(raise_exception=True)
        ser.save()
    return Response(DecisionWorkspaceSerializer(ws).data)


@api_view(["GET"])
@permission_classes([IsStudent])
def workspace_report(request):
    ws, _ = DecisionWorkspace.objects.get_or_create(user=request.user)
    lines = ["# My decision summary", f"_Generated {timezone.localdate().isoformat()}_", ""]
    if ws.summary:
        lines += [ws.summary, ""]
    for kind, label in (("program", "Programs"), ("scholarship", "Scholarships"), ("career", "Careers"), ("resource", "Resources")):
        items = SavedItem.objects.filter(user=request.user, kind=kind)
        if not items:
            continue
        lines.append(f"## {label}")
        for s in items:
            obj = CATALOG_MODELS[kind].objects.filter(pk=s.object_id).first()
            if not obj:
                continue
            d = describe_item(kind, obj)
            extra = f" - status: {s.app_status}" if kind == "scholarship" else ""
            if d.get("deadline"):
                extra += f" - deadline: {d['deadline']}{'' if d.get('deadline_verified') else ' (unverified)'}"
            lines.append(f"- **{d['title']}** ({d['subtitle']}){extra}")
            if s.notes:
                lines.append(f"  - Notes: {s.notes}")
        lines.append("")
    if ws.criteria:
        lines += ["## Decision criteria"] + [f"- {c['label']} (importance {c['weight']}/5)" for c in ws.criteria] + [""]
    open_q = [q for q in ws.open_questions if not q.get("resolved")]
    if open_q:
        lines += ["## Unanswered questions"] + [f"- {q['text']}" for q in open_q]
    return Response({"markdown": "\n".join(lines)})


# ═════════════════════════════════════════════════════════════════════════════
# Planner
# ═════════════════════════════════════════════════════════════════════════════

class StudyTaskViewSet(viewsets.ModelViewSet):
    permission_classes = [IsStudent]
    serializer_class = StudyTaskSerializer
    pagination_class = None

    def get_queryset(self):
        qs = StudyTask.objects.filter(user=self.request.user)
        p = self.request.query_params
        if p.get("status"):
            qs = qs.filter(status=p["status"])
        if p.get("from"):
            qs = qs.filter(due_date__gte=p["from"])
        if p.get("to"):
            qs = qs.filter(due_date__lte=p["to"])
        return qs

    def _apply_done(self, serializer):
        inst = serializer.save(user=self.request.user)
        done_at = timezone.now() if inst.status == "done" else None
        if inst.completed_at != done_at and (done_at is None or inst.completed_at is None):
            inst.completed_at = done_at
            inst.save(update_fields=["completed_at"])

    def perform_create(self, serializer):
        self._apply_done(serializer)

    def perform_update(self, serializer):
        self._apply_done(serializer)


class RoadmapViewSet(viewsets.ModelViewSet):
    permission_classes = [IsStudent]
    serializer_class = RoadmapSerializer
    pagination_class = None

    def get_queryset(self):
        return Roadmap.objects.filter(user=self.request.user).prefetch_related("milestones")

    def perform_create(self, serializer):
        serializer.save(user=self.request.user)

    @action(detail=False, methods=["post"], url_path="from-career")
    def from_career(self, request):
        career = Career.objects.filter(pk=request.data.get("career_id")).first()
        if not career:
            return Response({"detail": "Choose a career.", "code": "bad_request"}, status=400)
        target = request.data.get("target_date")
        try:
            end = dt.date.fromisoformat(target) if target else timezone.localdate() + dt.timedelta(weeks=24)
        except ValueError:
            return Response({"target_date": ["Use YYYY-MM-DD."]}, status=400)
        skills = list(career.required_skills) + list(career.recommended_skills)
        road = Roadmap.objects.create(user=request.user, title=f"Become a {career.title}", target_date=end,
                                      goal=f"Build the core skills for {career.title}. (General guidance, adjust to your needs.)")
        start = timezone.localdate()
        span = max((end - start).days, 7)
        for i, skill in enumerate(skills):
            Milestone.objects.create(
                roadmap=road, title=f"Learn / practise {skill}", order=i,
                target_date=start + dt.timedelta(days=round(span * (i + 1) / max(len(skills), 1))),
                description="Pick one resource, practise with a small project, then mark this done.",
            )
        return Response(RoadmapSerializer(road).data, status=201)


class MilestoneViewSet(viewsets.ModelViewSet):
    permission_classes = [IsStudent]
    serializer_class = MilestoneSerializer
    pagination_class = None

    def get_queryset(self):
        return Milestone.objects.filter(roadmap__user=self.request.user)


@api_view(["GET"])
@permission_classes([IsStudent])
def dashboard(request):
    user, today = request.user, timezone.localdate()
    profile = _profile(user)
    tasks = StudyTask.objects.filter(user=user)
    open_tasks = tasks.exclude(status="done")
    soon = open_tasks.filter(due_date__gte=today, due_date__lte=today + dt.timedelta(days=7)).order_by("due_date")[:6]
    overdue = open_tasks.filter(due_date__lt=today).order_by("due_date")[:6]
    scholarship_deadlines = []
    for s in SavedItem.objects.filter(user=user, kind="scholarship"):
        sch = Scholarship.objects.filter(pk=s.object_id, deadline__gte=today).first()
        if sch:
            scholarship_deadlines.append({"id": sch.pk, "name": sch.name, "deadline": sch.deadline,
                                          "verified": sch.deadline_verified, "is_demo": sch.is_demo})
    roadmaps = [{"id": r.id, "title": r.title, "progress": RoadmapSerializer(r).data["progress"]}
                for r in Roadmap.objects.filter(user=user).prefetch_related("milestones")[:4]]
    levels = sorted(profile.skills, key=lambda s: -s["level"])[:6]
    saved = SavedItem.objects.filter(user=user)
    recent_resources = []
    for s in saved.filter(kind="resource")[:4]:
        r = Resource.objects.filter(pk=s.object_id).first()
        if r:
            recent_resources.append({"id": r.pk, "title": r.title, "url": r.url, "resource_type": r.resource_type})

    actions = []
    if not profile.onboarding_complete:
        actions.append({"key": "onboarding", "text": "Finish your profile so recommendations fit you.", "to": "/profile"})
    if not profile.skills:
        actions.append({"key": "skills", "text": "Add your skills to see how ready you are for a career.", "to": "/profile"})
    if not Roadmap.objects.filter(user=user).exists():
        actions.append({"key": "roadmap", "text": "Create a learning roadmap from a career you like.", "to": "/planner"})
    if not saved.filter(kind="scholarship").exists():
        actions.append({"key": "sch", "text": "Browse scholarships and save the ones you qualify for.", "to": "/scholarships"})
    if overdue:
        actions.insert(0, {"key": "overdue", "text": f"You have {len(overdue)} overdue task(s).", "to": "/planner"})

    return Response({
        "profile": {"name": user.first_name or user.username, "academic_stage": profile.academic_stage,
                    "field_of_study": profile.field_of_study, "career_interests": profile.career_interests,
                    "learning_goals": profile.learning_goals, "onboarding_complete": profile.onboarding_complete},
        "counts": {"saved_programs": saved.filter(kind="program").count(),
                   "saved_scholarships": saved.filter(kind="scholarship").count(),
                   "saved_careers": saved.filter(kind="career").count(),
                   "tasks_open": open_tasks.count(), "tasks_done": tasks.filter(status="done").count()},
        "upcoming_tasks": StudyTaskSerializer(soon, many=True, context={"request": request}).data,
        "overdue_tasks": StudyTaskSerializer(overdue, many=True, context={"request": request}).data,
        "scholarship_deadlines": sorted(scholarship_deadlines, key=lambda d: d["deadline"])[:5],
        "roadmaps": roadmaps,
        "skills": levels,
        "recent_resources": recent_resources,
        "recommended_actions": actions[:4],
    })


# ═════════════════════════════════════════════════════════════════════════════
# Parent / guardian consent
# ═════════════════════════════════════════════════════════════════════════════

@api_view(["POST"])
@permission_classes([IsParent])
def consent_request(request):
    """Parent asks to link with a student by username or email. The reply never reveals whether
    the student exists (prevents account enumeration)."""
    ident = str(request.data.get("student", "")).strip()
    if not ident:
        return Response({"student": ["Enter the student's username or email."]}, status=400)
    student = (User.objects.filter(Q(username__iexact=ident) | Q(email__iexact=ident), is_staff=False,
                                   profile__role=UserProfile.ROLE_STUDENT).first())
    if student:
        ParentConsent.objects.get_or_create(parent=request.user, student=student,
                                            status__in=[ParentConsent.PENDING, ParentConsent.ACTIVE],
                                            defaults={"status": ParentConsent.PENDING})
    return Response({"message": "If that student account exists, they will see your request and can choose whether to accept it."},
                    status=202)


@api_view(["GET"])
@permission_classes([IsAuthenticated])
def consent_list(request):
    role = user_role(request.user)
    if role == UserProfile.ROLE_STUDENT:
        qs = ParentConsent.objects.filter(student=request.user)
    elif role == UserProfile.ROLE_PARENT:
        qs = ParentConsent.objects.filter(parent=request.user)
    else:
        qs = ParentConsent.objects.none()
    return Response(ConsentSerializer(qs, many=True).data)


@api_view(["POST"])
@permission_classes([IsStudent])
def consent_respond(request, consent_id):
    """Student accepts (choosing exactly what to share) or declines a pending request."""
    c = ParentConsent.objects.filter(pk=consent_id, student=request.user, status=ParentConsent.PENDING).first()
    if not c:
        return Response({"detail": "Request not found.", "code": "not_found"}, status=404)
    if request.data.get("accept") is True:
        c.status = ParentConsent.ACTIVE
        for f in ("share_goals", "share_progress", "share_saved"):
            setattr(c, f, bool(request.data.get(f, False)))
    else:
        c.status = ParentConsent.DECLINED
    c.save()
    return Response(ConsentSerializer(c).data)


@api_view(["PATCH"])
@permission_classes([IsStudent])
def consent_update(request, consent_id):
    c = ParentConsent.objects.filter(pk=consent_id, student=request.user, status=ParentConsent.ACTIVE).first()
    if not c:
        return Response({"detail": "Active link not found.", "code": "not_found"}, status=404)
    for f in ("share_goals", "share_progress", "share_saved"):
        if f in request.data:
            setattr(c, f, bool(request.data[f]))
    c.save()
    return Response(ConsentSerializer(c).data)


@api_view(["POST"])
@permission_classes([IsAuthenticated])
def consent_revoke(request, consent_id):
    """Either side can end a link at any time; access stops immediately."""
    c = ParentConsent.objects.filter(Q(student=request.user) | Q(parent=request.user), pk=consent_id,
                                     status__in=[ParentConsent.ACTIVE, ParentConsent.PENDING]).first()
    if not c:
        return Response({"detail": "Link not found.", "code": "not_found"}, status=404)
    c.status = ParentConsent.REVOKED
    c.share_goals = c.share_progress = c.share_saved = False
    c.save()
    return Response(ConsentSerializer(c).data)


@api_view(["GET"])
@permission_classes([IsParent])
def parent_student_view(request, consent_id):
    """ONLY the categories the student ticked. Never chat history, resumes or contact details."""
    c = ParentConsent.objects.filter(pk=consent_id, parent=request.user, status=ParentConsent.ACTIVE).select_related("student").first()
    if not c:
        return Response({"detail": "You do not have access to this student's information.", "code": "forbidden"}, status=403)
    st, profile = c.student, _profile(c.student)
    out = {"consent": ConsentSerializer(c).data, "student_name": ConsentSerializer._name(st), "shared": {}}
    if c.share_goals:
        out["shared"]["goals"] = {"academic_stage": profile.academic_stage, "field_of_study": profile.field_of_study,
                                  "career_interests": profile.career_interests, "target_qualification": profile.target_qualification,
                                  "learning_goals": profile.learning_goals}
    if c.share_progress:
        tasks = StudyTask.objects.filter(user=st)
        ms = Milestone.objects.filter(roadmap__user=st)
        out["shared"]["progress"] = {"tasks_total": tasks.count(), "tasks_done": tasks.filter(status="done").count(),
                                     "milestones_total": ms.count(), "milestones_done": ms.filter(completed=True).count()}
    if c.share_saved:
        out["shared"]["saved"] = [
            {"kind": s.kind, **{k: v for k, v in describe_item(s.kind, CATALOG_MODELS[s.kind].objects.get(pk=s.object_id)).items() if k in ("title", "subtitle")}}
            for s in SavedItem.objects.filter(user=st, kind__in=["program", "scholarship", "career"])
            if CATALOG_MODELS[s.kind].objects.filter(pk=s.object_id).exists()
        ]
    return Response(out)


# ═════════════════════════════════════════════════════════════════════════════
# Resume analysis
# ═════════════════════════════════════════════════════════════════════════════

@api_view(["GET", "POST"])
@permission_classes([IsStudent])
@parser_classes([MultiPartParser, FormParser])
def resume_analyses(request):
    if request.method == "GET":
        return Response(ResumeAnalysisSerializer(ResumeAnalysis.objects.filter(user=request.user), many=True).data)
    upload = request.FILES.get("file")
    role = str(request.data.get("target_role", "")).strip()[:160]
    if not upload:
        return Response({"file": ["Choose a PDF or DOCX resume."]}, status=400)
    if not role:
        return Response({"target_role": ["Enter the role you are targeting."]}, status=400)
    try:
        text = extract_text_from_upload(upload, allowed=ALLOWED_RESUME_EXTENSIONS)
    except ExtractionError as exc:
        return Response({"detail": str(exc), "code": "extraction_failed"}, status=400)
    if len(text) < 80:
        return Response({"detail": "The resume has too little text to analyse.", "code": "extraction_failed"}, status=400)
    result = resume_service.analyse(text, role)
    result = resume_service.add_ai_feedback(result, text, _profile(request.user).language)
    obj = ResumeAnalysis.objects.create(user=request.user, filename=upload.name[:255], target_role=role,
                                        char_count=len(text), result=result)  # raw text is NOT stored
    return Response(ResumeAnalysisSerializer(obj).data, status=201)


@api_view(["GET", "DELETE"])
@permission_classes([IsStudent])
def resume_detail(request, analysis_id):
    obj = ResumeAnalysis.objects.filter(pk=analysis_id, user=request.user).first()
    if not obj:
        return Response({"detail": "Analysis not found.", "code": "not_found"}, status=404)
    if request.method == "DELETE":
        obj.delete()
        return Response(status=204)
    return Response(ResumeAnalysisSerializer(obj).data)


# ═════════════════════════════════════════════════════════════════════════════
# Administration
# ═════════════════════════════════════════════════════════════════════════════

@api_view(["GET"])
@permission_classes([IsAdminRole])
def admin_users(request):
    q = request.query_params.get("q", "").strip()
    qs = User.objects.all().order_by("-date_joined")
    if q:
        qs = qs.filter(Q(username__icontains=q) | Q(email__icontains=q))
    return Response([{**UserSerializer(u).data, "is_active": u.is_active, "is_staff": u.is_staff} for u in qs[:200]])


@api_view(["PATCH"])
@permission_classes([IsAdminRole])
def admin_user_update(request, user_id):
    u = User.objects.filter(pk=user_id).first()
    if not u:
        return Response({"detail": "User not found.", "code": "not_found"}, status=404)
    if u.pk == request.user.pk:
        return Response({"detail": "You cannot change your own role or active status.", "code": "forbidden"}, status=400)
    profile = _profile(u)
    if "is_active" in request.data:
        u.is_active = bool(request.data["is_active"])
    if "role" in request.data:
        role = request.data["role"]
        if role not in (UserProfile.ROLE_STUDENT, UserProfile.ROLE_PARENT, UserProfile.ROLE_ADMIN):
            return Response({"role": ["Invalid role."]}, status=400)
        u.is_staff = role == UserProfile.ROLE_ADMIN
        profile.role = role
        profile.save(update_fields=["role"])
    u.save()
    return Response({**UserSerializer(u).data, "is_active": u.is_active, "is_staff": u.is_staff})


@api_view(["GET"])
@permission_classes([IsAdminRole])
def admin_stats(request):
    week_ago = timezone.now() - dt.timedelta(days=7)
    roles = dict(UserProfile.objects.values_list("role").annotate(n=Count("id")))
    return Response({
        "users": {"total": User.objects.count(), "students": roles.get("student", 0), "parents": roles.get("parent", 0),
                  "admins": User.objects.filter(is_staff=True).count(), "new_this_week": User.objects.filter(date_joined__gte=week_ago).count()},
        "sources": {"total": Document.objects.count(), "verified": Document.objects.filter(verification_status="verified").count(),
                    "indexed": Document.objects.filter(is_indexed=True).count(), "failed": Document.objects.filter(ingestion_status="failed").count()},
        "catalogue": {"programs": Program.objects.count(), "scholarships": Scholarship.objects.count(),
                      "careers": Career.objects.count(), "resources": Resource.objects.count(),
                      "unverified": sum(m.objects.filter(verification_status="unverified").count() for m in (Program, Scholarship, Career, Resource))},
        "activity": {"chat_messages": ChatMessage.objects.count(), "resume_analyses": ResumeAnalysis.objects.count(),
                     "study_tasks": StudyTask.objects.count(), "active_consents": ParentConsent.objects.filter(status="active").count()},
    })


@api_view(["GET"])
@permission_classes([IsAdminRole])
def admin_ai_health(request):
    from django.conf import settings
    data = {"configured": ai_service.is_configured(), "model": settings.GEMINI_MODEL,
            "embedding_model": settings.GEMINI_EMBEDDING_MODEL, "retrieval": rag_service.get_collection_stats(),
            "live_check": None}
    if request.query_params.get("live") == "1":
        try:
            ai_service.generate_text("Reply with the single word OK.", "Reply briefly.")
            data["live_check"] = {"ok": True}
        except ai_service.AIError as exc:
            data["live_check"] = {"ok": False, "code": exc.code, "message": exc.message}
    return Response(data)


@api_view(["GET"])
@permission_classes([IsAdminRole])
def admin_errors(request):
    day_ago = timezone.now() - dt.timedelta(days=1)
    by_kind = dict(ErrorEvent.objects.filter(created_at__gte=day_ago).values_list("kind").annotate(n=Count("id")))
    recent = list(ErrorEvent.objects.values("id", "kind", "path", "message", "created_at")[:30])
    return Response({"last_24h": by_kind, "recent": recent})


@api_view(["GET"])
@permission_classes([IsAdminRole])
def admin_evaluation(request):
    """Retrieval-quality signals computed from real chats (no message text is returned)."""
    answers = ChatMessage.objects.filter(role=ChatMessage.ROLE_ASSISTANT)
    total = answers.count()
    grounded = answers.exclude(rag_context=[]).count()
    return Response({
        "assistant_answers": total, "answers_with_sources": grounded,
        "grounded_rate": round(100 * grounded / total) if total else None,
        "verified_sources": Document.objects.filter(verification_status="verified").count(),
        "note": "Grounded rate = share of answers where at least one source passage was retrieved. It does not measure factual accuracy.",
    })
