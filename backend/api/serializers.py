"""
DRF serializers for EDUguide AI API.
"""

from django.contrib.auth.models import User
from rest_framework import serializers
from core.models import (
    UserProfile, Document, ChatSession, ChatMessage, Program, Scholarship, Career, Resource,
    SavedItem, DecisionWorkspace, Roadmap, Milestone, StudyTask, ParentConsent, ResumeAnalysis,
)
from .permissions import user_role


# ── Auth ──────────────────────────────────────────────────────────────────────

class RegisterSerializer(serializers.ModelSerializer):
    """Create a new user + profile in one request."""

    password = serializers.CharField(write_only=True, min_length=8)
    role = serializers.ChoiceField(
        choices=[(r, r) for r in UserProfile.SELF_SERVICE_ROLES],
        default=UserProfile.ROLE_STUDENT,
        write_only=True,
    )

    class Meta:
        model = User
        fields = ["username", "email", "password", "first_name", "last_name", "role"]
        extra_kwargs = {
            "email": {"required": True},
        }

    def validate_email(self, value):
        if User.objects.filter(email__iexact=value).exists():
            raise serializers.ValidationError("An account with this email already exists.")
        return value

    def validate(self, attrs):
        from django.contrib.auth.password_validation import validate_password
        from django.core.exceptions import ValidationError as DjangoValidationError

        probe = User(username=attrs.get("username", ""), email=attrs.get("email", ""),
                     first_name=attrs.get("first_name", ""), last_name=attrs.get("last_name", ""))
        try:
            validate_password(attrs["password"], probe)
        except DjangoValidationError as exc:
            raise serializers.ValidationError({"password": list(exc.messages)})
        return attrs

    def create(self, validated_data):
        role = validated_data.pop("role", UserProfile.ROLE_STUDENT)
        user = User.objects.create_user(**validated_data)
        UserProfile.objects.create(user=user, role=role)
        return user


class UserSerializer(serializers.ModelSerializer):
    role = serializers.SerializerMethodField()
    school_name = serializers.SerializerMethodField()
    language = serializers.SerializerMethodField()
    onboarding_complete = serializers.SerializerMethodField()

    class Meta:
        model = User
        fields = [
            "id", "username", "email", "first_name", "last_name",
            "role", "school_name", "language", "onboarding_complete", "date_joined",
        ]

    def _profile(self, obj):
        profile, _ = UserProfile.objects.get_or_create(user=obj)
        return profile

    def get_role(self, obj):
        return user_role(obj)

    def get_school_name(self, obj):
        return self._profile(obj).school_name

    def get_language(self, obj):
        return self._profile(obj).language

    def get_onboarding_complete(self, obj):
        return self._profile(obj).onboarding_complete


class UserProfileSerializer(serializers.ModelSerializer):
    username = serializers.CharField(source="user.username", read_only=True)
    email = serializers.EmailField(source="user.email", read_only=True)
    first_name = serializers.CharField(source="user.first_name", required=False, allow_blank=True)
    last_name = serializers.CharField(source="user.last_name", required=False, allow_blank=True)
    role = serializers.SerializerMethodField()

    class Meta:
        model = UserProfile
        fields = [
            "id", "username", "email", "first_name", "last_name", "role",
            "school_name", "graduation_year", "major_interest",
            "academic_stage", "field_of_study", "current_percentage", "career_interests", "learning_style",
            "skills", "target_qualification", "budget_range", "preferred_locations", "learning_goals",
            "accessibility_notes", "language", "onboarding_complete", "created_at", "updated_at",
        ]
        read_only_fields = ["id", "created_at", "updated_at"]

    def get_role(self, obj):
        return user_role(obj.user)
    
    def validate_language(self, v):
        if v not in ("en", "hi", "kn", "te", "ta", "ml"):
            raise serializers.ValidationError("Choose English, Hindi, Kannada, Telugu, Tamil, or Malayalam.")
        return v

    def validate_current_percentage(self, v):
        if v is not None and not (0 <= v <= 100):
            raise serializers.ValidationError("Enter a percentage between 0 and 100.")
        return v

    def validate_skills(self, v):
        if not isinstance(v, list) or len(v) > 40:
            raise serializers.ValidationError("Provide a list of up to 40 skills.")
        clean = []
        for item in v:
            if isinstance(item, str):
                item = {"name": item, "level": 1}
            name = str(item.get("name", "")).strip()[:60]
            try:
                level = max(0, min(5, int(item.get("level", 1))))
            except (TypeError, ValueError):
                raise serializers.ValidationError("Skill level must be a number from 0 to 5.")
            if name:
                clean.append({"name": name, "level": level})
        return clean

    def _list_of_text(self, v, label):
        if not isinstance(v, list) or len(v) > 30 or any(not isinstance(x, str) or len(x) > 80 for x in v):
            raise serializers.ValidationError(f"{label} must be a short list of text values.")
        return [x.strip() for x in v if x.strip()]

    def validate_career_interests(self, v):
        return self._list_of_text(v, "Career interests")

    def validate_preferred_locations(self, v):
        return self._list_of_text(v, "Preferred locations")

    def update(self, instance, validated_data):
        user_data = validated_data.pop("user", {})
        for k, val in user_data.items():
            setattr(instance.user, k, val)
        if user_data:
            instance.user.save(update_fields=list(user_data))
        return super().update(instance, validated_data)


# ── Documents ─────────────────────────────────────────────────────────────────

class DocumentSerializer(serializers.ModelSerializer):
    uploaded_by_username = serializers.CharField(source="uploaded_by.username", read_only=True, default=None)
    chunk_count = serializers.IntegerField(source="chunks.count", read_only=True)

    class Meta:
        model = Document
        fields = [
            "id", "title", "content", "category", "source_url", "source_type", "filename", "publisher",
            "verification_status", "last_verified_at", "ingestion_status", "ingestion_error",
            "is_indexed", "chunk_count", "uploaded_by_username", "created_at", "updated_at",
        ]
        read_only_fields = [
            "id", "source_type", "filename", "verification_status", "last_verified_at", "ingestion_status",
            "ingestion_error", "is_indexed", "created_at", "updated_at",
        ]

    def to_representation(self, instance):
        data = super().to_representation(instance)
        request = self.context.get("request")
        if not (request and request.user.is_authenticated and user_role(request.user) == "admin"):
            data.pop("content", None)
        return data


# ── Chat ──────────────────────────────────────────────────────────────────────

class ChatMessageSerializer(serializers.ModelSerializer):
    class Meta:
        model = ChatMessage
        fields = ["id", "role", "content", "rag_context", "created_at"]
        read_only_fields = ["id", "role", "rag_context", "created_at"]


class ChatSessionSerializer(serializers.ModelSerializer):
    messages = ChatMessageSerializer(many=True, read_only=True)
    message_count = serializers.IntegerField(
        source="messages.count", read_only=True
    )

    class Meta:
        model = ChatSession
        fields = ["id", "title", "message_count", "messages", "created_at", "updated_at"]
        read_only_fields = ["id", "created_at", "updated_at"]


class ChatSessionListSerializer(serializers.ModelSerializer):
    """Lightweight serializer for listing sessions (no messages)."""
    message_count = serializers.IntegerField(source="messages.count", read_only=True)

    class Meta:
        model = ChatSession
        fields = ["id", "title", "message_count", "created_at", "updated_at"]


class SendMessageSerializer(serializers.Serializer):
    """Incoming payload for POST /api/chat/<session_id>/message/"""
    message = serializers.CharField(min_length=1, max_length=4000)
    category_filter = serializers.ChoiceField(
        choices=[("", "All")] + Document.CATEGORY_CHOICES,
        default="",
        required=False,
    )


# ── Catalogue ─────────────────────────────────────────────────────────────────

def _eligibility(min_pct, profile):
    if min_pct is None:
        return "unknown"
    if profile is None or profile.current_percentage is None:
        return "unknown"
    return "eligible" if profile.current_percentage >= min_pct else "below_minimum"


class CatalogSerializer(serializers.ModelSerializer):
    saved_id = serializers.SerializerMethodField()
    eligibility_indicator = serializers.SerializerMethodField()

    kind = None  # set on subclasses

    def get_saved_id(self, obj):
        return self.context.get("saved_map", {}).get((self.kind, obj.pk))

    def get_eligibility_indicator(self, obj):
        min_pct = getattr(obj, "min_percentage", None)
        return _eligibility(min_pct, self.context.get("profile"))


class ProgramSerializer(CatalogSerializer):
    kind = "program"

    class Meta:
        model = Program
        fields = "__all__"
        read_only_fields = ["created_at", "updated_at"]


class ScholarshipSerializer(CatalogSerializer):
    kind = "scholarship"

    class Meta:
        model = Scholarship
        fields = "__all__"
        read_only_fields = ["created_at", "updated_at"]


class CareerSerializer(CatalogSerializer):
    kind = "career"

    class Meta:
        model = Career
        fields = "__all__"
        read_only_fields = ["created_at", "updated_at"]


class ResourceSerializer(CatalogSerializer):
    kind = "resource"

    class Meta:
        model = Resource
        fields = "__all__"
        read_only_fields = ["created_at", "updated_at"]


CATALOG_MODELS = {"program": Program, "scholarship": Scholarship, "career": Career, "resource": Resource}


def describe_item(kind, obj):
    """Compact, kind-independent description used by saved items and parent summaries."""
    if kind == "program":
        return {"title": obj.name, "subtitle": obj.institution, "deadline": None, "url": obj.source_url}
    if kind == "scholarship":
        return {"title": obj.name, "subtitle": obj.provider, "deadline": obj.deadline,
                "deadline_verified": obj.deadline_verified, "url": obj.apply_url or obj.source_url}
    if kind == "career":
        return {"title": obj.title, "subtitle": obj.field, "deadline": None, "url": obj.source_url}
    return {"title": obj.title, "subtitle": obj.publisher, "deadline": None, "url": obj.url}


class SavedItemSerializer(serializers.ModelSerializer):
    item = serializers.SerializerMethodField()
    detail = serializers.SerializerMethodField()

    class Meta:
        model = SavedItem
        fields = ["id", "kind", "object_id", "notes", "app_status", "checklist_done", "documents_done",
                  "item", "detail", "created_at", "updated_at"]
        read_only_fields = ["id", "created_at", "updated_at", "item", "detail"]

    def _obj(self, obj):
        return CATALOG_MODELS[obj.kind].objects.filter(pk=obj.object_id).first()

    def get_item(self, obj):
        target = self._obj(obj)
        if not target:
            return {"title": "(removed item)", "subtitle": "", "deadline": None, "url": ""}
        return describe_item(obj.kind, target)

    def get_detail(self, obj):
        """Extra fields needed for scholarship checklists."""
        target = self._obj(obj)
        if target and obj.kind == "scholarship":
            return {"eligibility_criteria": target.eligibility_criteria,
                    "documents_required": target.documents_required}
        return {}

    def validate(self, attrs):
        kind = attrs.get("kind", getattr(self.instance, "kind", None))
        oid = attrs.get("object_id", getattr(self.instance, "object_id", None))
        if self.instance is None:
            if kind not in CATALOG_MODELS or not CATALOG_MODELS[kind].objects.filter(pk=oid).exists():
                raise serializers.ValidationError({"object_id": "That item does not exist."})
        for f in ("checklist_done", "documents_done"):
            if f in attrs and (not isinstance(attrs[f], list) or any(not isinstance(i, int) for i in attrs[f])):
                raise serializers.ValidationError({f: "Must be a list of numbers."})
        return attrs


class DecisionWorkspaceSerializer(serializers.ModelSerializer):
    class Meta:
        model = DecisionWorkspace
        fields = ["criteria", "open_questions", "summary", "updated_at"]
        read_only_fields = ["updated_at"]

    def validate_criteria(self, v):
        if not isinstance(v, list) or len(v) > 20:
            raise serializers.ValidationError("Provide up to 20 criteria.")
        return [{"label": str(c.get("label", ""))[:80], "weight": max(1, min(5, int(c.get("weight", 3))))}
                for c in v if isinstance(c, dict) and str(c.get("label", "")).strip()]

    def validate_open_questions(self, v):
        if not isinstance(v, list) or len(v) > 40:
            raise serializers.ValidationError("Provide up to 40 questions.")
        return [{"text": str(q.get("text", ""))[:300], "resolved": bool(q.get("resolved", False))}
                for q in v if isinstance(q, dict) and str(q.get("text", "")).strip()]


# ── Planner ───────────────────────────────────────────────────────────────────

class StudyTaskSerializer(serializers.ModelSerializer):
    is_overdue = serializers.SerializerMethodField()

    class Meta:
        model = StudyTask
        fields = ["id", "title", "description", "priority", "status", "due_date", "milestone",
                  "completed_at", "is_overdue", "created_at"]
        read_only_fields = ["id", "completed_at", "created_at"]

    def get_is_overdue(self, obj):
        from django.utils import timezone
        return bool(obj.due_date and obj.status != "done" and obj.due_date < timezone.localdate())

    def validate_milestone(self, m):
        if m and m.roadmap.user_id != self.context["request"].user.id:
            raise serializers.ValidationError("Invalid milestone.")
        return m


class MilestoneSerializer(serializers.ModelSerializer):
    class Meta:
        model = Milestone
        fields = ["id", "roadmap", "title", "description", "target_date", "order", "completed"]
        read_only_fields = ["id"]

    def validate_roadmap(self, r):
        if r.user_id != self.context["request"].user.id:
            raise serializers.ValidationError("Invalid roadmap.")
        return r


class RoadmapSerializer(serializers.ModelSerializer):
    milestones = MilestoneSerializer(many=True, read_only=True)
    progress = serializers.SerializerMethodField()

    class Meta:
        model = Roadmap
        fields = ["id", "title", "goal", "target_date", "milestones", "progress", "created_at"]
        read_only_fields = ["id", "created_at"]

    def get_progress(self, obj):
        ms = list(obj.milestones.all())
        return round(100 * sum(m.completed for m in ms) / len(ms)) if ms else 0


# ── Consent / resume ──────────────────────────────────────────────────────────

class ConsentSerializer(serializers.ModelSerializer):
    parent_name = serializers.SerializerMethodField()
    student_name = serializers.SerializerMethodField()

    class Meta:
        model = ParentConsent
        fields = ["id", "status", "share_goals", "share_progress", "share_saved",
                  "parent_name", "student_name", "created_at", "updated_at"]

    @staticmethod
    def _name(u):
        return (f"{u.first_name} {u.last_name}").strip() or u.username

    def get_parent_name(self, obj):
        return self._name(obj.parent)

    def get_student_name(self, obj):
        return self._name(obj.student)


class ResumeAnalysisSerializer(serializers.ModelSerializer):
    class Meta:
        model = ResumeAnalysis
        fields = ["id", "filename", "target_role", "char_count", "result", "created_at"]
