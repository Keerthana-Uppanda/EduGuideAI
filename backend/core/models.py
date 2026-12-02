"""
Core models for EDUguide AI.

UserProfile extends Django's built-in User model.
Document stores knowledge-base documents for RAG.
ChatSession and ChatMessage persist conversation history.
"""

from django.db import models
from django.contrib.auth.models import User


class UserProfile(models.Model):
    """Extended profile linked one-to-one to Django's User model."""

    ROLE_STUDENT = "student"
    ROLE_PARENT = "parent"
    ROLE_ADMIN = "admin"
    ROLE_CHOICES = [
        (ROLE_STUDENT, "Student"),
        (ROLE_PARENT, "Parent / Guardian"),
        (ROLE_ADMIN, "Administrator"),
    ]
    # Roles a person may pick when registering. Admin is granted only by an administrator.
    SELF_SERVICE_ROLES = [ROLE_STUDENT, ROLE_PARENT]

    user = models.OneToOneField(User, on_delete=models.CASCADE, related_name="profile")
    role = models.CharField(max_length=20, choices=ROLE_CHOICES, default=ROLE_STUDENT)
    school_name = models.CharField(max_length=200, blank=True)
    graduation_year = models.PositiveSmallIntegerField(null=True, blank=True)
    major_interest = models.CharField(max_length=200, blank=True)
    # ── Onboarding (all optional) ────────────────────────────────────────────
    academic_stage = models.CharField(max_length=40, blank=True)
    field_of_study = models.CharField(max_length=200, blank=True)
    current_percentage = models.DecimalField(max_digits=5, decimal_places=2, null=True, blank=True)
    career_interests = models.JSONField(default=list, blank=True)
    learning_style = models.CharField(max_length=40, blank=True)
    skills = models.JSONField(default=list, blank=True)  # [{"name": "Python", "level": 3}]
    target_qualification = models.CharField(max_length=200, blank=True)
    budget_range = models.CharField(max_length=80, blank=True)
    preferred_locations = models.JSONField(default=list, blank=True)
    learning_goals = models.TextField(blank=True)
    accessibility_notes = models.CharField(max_length=300, blank=True)
    language = models.CharField(max_length=5, default="en")
    onboarding_complete = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        verbose_name = "User Profile"
        verbose_name_plural = "User Profiles"

    def __str__(self):
        return f"{self.user.username} ({self.role})"


class Document(models.Model):
    """A knowledge-base document stored for RAG retrieval."""

    CATEGORY_FINANCIAL_AID = "financial_aid"
    CATEGORY_ADMISSIONS = "admissions"
    CATEGORY_CAREER = "career"
    CATEGORY_ACADEMIC = "academic"
    CATEGORY_GENERAL = "general"
    CATEGORY_CHOICES = [
        (CATEGORY_FINANCIAL_AID, "Financial Aid"),
        (CATEGORY_ADMISSIONS, "Admissions"),
        (CATEGORY_CAREER, "Career"),
        (CATEGORY_ACADEMIC, "Academic"),
        (CATEGORY_GENERAL, "General"),
    ]

    title = models.CharField(max_length=500)
    content = models.TextField()
    category = models.CharField(
        max_length=50, choices=CATEGORY_CHOICES, default=CATEGORY_GENERAL
    )
    source_url = models.URLField(blank=True)
    source_type = models.CharField(max_length=20, default="text")  # text | url | upload
    filename = models.CharField(max_length=255, blank=True)
    publisher = models.CharField(max_length=200, blank=True)
    # An uploaded source is NOT verified until an administrator marks it so.
    verification_status = models.CharField(max_length=20, default="unverified")  # unverified | verified | rejected
    last_verified_at = models.DateTimeField(null=True, blank=True)
    ingestion_status = models.CharField(max_length=20, default="pending")  # pending | indexed | failed
    ingestion_error = models.CharField(max_length=500, blank=True)
    # Set to True once the document has been chunked (and embedded when Gemini is configured)
    is_indexed = models.BooleanField(default=False)
    uploaded_by = models.ForeignKey(
        User, null=True, blank=True, on_delete=models.SET_NULL
    )
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-created_at"]

    def __str__(self):
        return self.title


class ChatSession(models.Model):
    """A conversation session between a user and the AI."""

    user = models.ForeignKey(
        User, on_delete=models.CASCADE, related_name="chat_sessions"
    )
    title = models.CharField(max_length=300, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-updated_at"]

    def __str__(self):
        return f"Session {self.pk} – {self.user.username}"


class ChatMessage(models.Model):
    """A single message within a ChatSession."""

    ROLE_USER = "user"
    ROLE_ASSISTANT = "assistant"
    ROLE_CHOICES = [
        (ROLE_USER, "User"),
        (ROLE_ASSISTANT, "Assistant"),
    ]

    session = models.ForeignKey(
        ChatSession, on_delete=models.CASCADE, related_name="messages"
    )
    role = models.CharField(max_length=20, choices=ROLE_CHOICES)
    content = models.TextField()
    # Store retrieved context snippets for transparency / debugging
    rag_context = models.JSONField(default=list, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["created_at"]

    def __str__(self):
        return f"[{self.role}] {self.content[:60]}"


# ═════════════════════════════════════════════════════════════════════════════
# Retrieval store
# ═════════════════════════════════════════════════════════════════════════════

class SourceChunk(models.Model):
    """A text chunk of a Document. `embedding` is filled only when Gemini embeddings succeeded;
    otherwise retrieval falls back to keyword scoring."""

    document = models.ForeignKey(Document, on_delete=models.CASCADE, related_name="chunks")
    index = models.PositiveIntegerField()
    text = models.TextField()
    embedding = models.JSONField(null=True, blank=True)

    class Meta:
        ordering = ["document_id", "index"]
        unique_together = [("document", "index")]


# ═════════════════════════════════════════════════════════════════════════════
# Catalogue (programs, scholarships, careers, resources)
# ═════════════════════════════════════════════════════════════════════════════

class VerifiedMixin(models.Model):
    """Source metadata shared by every catalogue record."""

    UNVERIFIED = "unverified"
    VERIFIED = "verified"
    VERIFICATION_CHOICES = [(UNVERIFIED, "Unverified"), (VERIFIED, "Verified")]

    source_name = models.CharField(max_length=200, blank=True)
    source_url = models.URLField(blank=True)
    verification_status = models.CharField(max_length=20, choices=VERIFICATION_CHOICES, default=UNVERIFIED)
    last_verified_at = models.DateTimeField(null=True, blank=True)
    # True for clearly fictional sample records created by `manage.py seed_demo`
    is_demo = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        abstract = True


class Program(VerifiedMixin):
    DEGREE_CHOICES = [("diploma", "Diploma"), ("ug", "Undergraduate"), ("pg", "Postgraduate"), ("phd", "Doctorate")]

    name = models.CharField(max_length=200)
    institution = models.CharField(max_length=200)
    degree_level = models.CharField(max_length=20, choices=DEGREE_CHOICES, default="ug")
    subject = models.CharField(max_length=120)
    location = models.CharField(max_length=120, blank=True)
    duration_months = models.PositiveSmallIntegerField(null=True, blank=True)
    annual_fee_inr = models.PositiveIntegerField(null=True, blank=True)
    eligibility = models.TextField(blank=True)
    min_percentage = models.DecimalField(max_digits=5, decimal_places=2, null=True, blank=True)
    description = models.TextField(blank=True)

    class Meta:
        ordering = ["name"]

    def __str__(self):
        return f"{self.name} - {self.institution}"


class Scholarship(VerifiedMixin):
    name = models.CharField(max_length=200)
    provider = models.CharField(max_length=200)
    description = models.TextField(blank=True)
    amount_text = models.CharField(max_length=120, blank=True)
    subject = models.CharField(max_length=120, blank=True)
    min_percentage = models.DecimalField(max_digits=5, decimal_places=2, null=True, blank=True)
    eligibility_criteria = models.JSONField(default=list, blank=True)  # checklist items
    documents_required = models.JSONField(default=list, blank=True)
    deadline = models.DateField(null=True, blank=True)
    deadline_verified = models.BooleanField(default=False)
    apply_url = models.URLField(blank=True)

    class Meta:
        ordering = ["name"]

    def __str__(self):
        return self.name


class Career(VerifiedMixin):
    title = models.CharField(max_length=160)
    field = models.CharField(max_length=120, blank=True)
    summary = models.TextField(blank=True)
    responsibilities = models.JSONField(default=list, blank=True)
    required_skills = models.JSONField(default=list, blank=True)
    recommended_skills = models.JSONField(default=list, blank=True)
    degree_pathways = models.JSONField(default=list, blank=True)
    learning_suggestions = models.JSONField(default=list, blank=True)
    next_steps = models.JSONField(default=list, blank=True)

    class Meta:
        ordering = ["title"]

    def __str__(self):
        return self.title


class Resource(VerifiedMixin):
    TYPE_CHOICES = [("article", "Article"), ("video", "Video"), ("course", "Course"),
                    ("tool", "Tool"), ("guide", "Guide"), ("portal", "Portal")]
    DIFFICULTY_CHOICES = [("beginner", "Beginner"), ("intermediate", "Intermediate"), ("advanced", "Advanced")]

    title = models.CharField(max_length=200)
    description = models.TextField(blank=True)
    resource_type = models.CharField(max_length=20, choices=TYPE_CHOICES, default="article")
    subject = models.CharField(max_length=120, blank=True)
    topic = models.CharField(max_length=120, blank=True)
    difficulty = models.CharField(max_length=20, choices=DIFFICULTY_CHOICES, default="beginner")
    url = models.URLField(blank=True)
    publisher = models.CharField(max_length=200, blank=True)

    class Meta:
        ordering = ["title"]

    def __str__(self):
        return self.title


# ═════════════════════════════════════════════════════════════════════════════
# Student workspace
# ═════════════════════════════════════════════════════════════════════════════

class SavedItem(models.Model):
    KIND_CHOICES = [("program", "Program"), ("scholarship", "Scholarship"),
                    ("career", "Career"), ("resource", "Resource")]
    APP_STATUS_CHOICES = [("interested", "Interested"), ("preparing", "Preparing"),
                          ("applied", "Applied"), ("awarded", "Awarded"), ("not_selected", "Not selected")]

    user = models.ForeignKey(User, on_delete=models.CASCADE, related_name="saved_items")
    kind = models.CharField(max_length=20, choices=KIND_CHOICES)
    object_id = models.PositiveIntegerField()
    notes = models.TextField(blank=True)
    app_status = models.CharField(max_length=20, choices=APP_STATUS_CHOICES, default="interested")
    checklist_done = models.JSONField(default=list, blank=True)   # indexes of ticked eligibility items
    documents_done = models.JSONField(default=list, blank=True)   # indexes of ticked documents
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-created_at"]
        constraints = [models.UniqueConstraint(fields=["user", "kind", "object_id"], name="uniq_saved_item")]


class DecisionWorkspace(models.Model):
    user = models.OneToOneField(User, on_delete=models.CASCADE, related_name="decision_workspace")
    criteria = models.JSONField(default=list, blank=True)           # [{"label": "Fees", "weight": 3}]
    open_questions = models.JSONField(default=list, blank=True)     # [{"text": "...", "resolved": false}]
    summary = models.TextField(blank=True)
    updated_at = models.DateTimeField(auto_now=True)


class Roadmap(models.Model):
    user = models.ForeignKey(User, on_delete=models.CASCADE, related_name="roadmaps")
    title = models.CharField(max_length=200)
    goal = models.TextField(blank=True)
    target_date = models.DateField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-created_at"]


class Milestone(models.Model):
    roadmap = models.ForeignKey(Roadmap, on_delete=models.CASCADE, related_name="milestones")
    title = models.CharField(max_length=200)
    description = models.TextField(blank=True)
    target_date = models.DateField(null=True, blank=True)
    order = models.PositiveSmallIntegerField(default=0)
    completed = models.BooleanField(default=False)

    class Meta:
        ordering = ["order", "id"]


class StudyTask(models.Model):
    PRIORITY_CHOICES = [("low", "Low"), ("medium", "Medium"), ("high", "High")]
    STATUS_CHOICES = [("todo", "To do"), ("doing", "In progress"), ("done", "Done")]

    user = models.ForeignKey(User, on_delete=models.CASCADE, related_name="study_tasks")
    milestone = models.ForeignKey(Milestone, null=True, blank=True, on_delete=models.SET_NULL, related_name="tasks")
    title = models.CharField(max_length=200)
    description = models.TextField(blank=True)
    priority = models.CharField(max_length=10, choices=PRIORITY_CHOICES, default="medium")
    status = models.CharField(max_length=10, choices=STATUS_CHOICES, default="todo")
    due_date = models.DateField(null=True, blank=True)
    completed_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["due_date", "-priority", "id"]


class ParentConsent(models.Model):
    """A parent's request to view a student's shared information. Nothing is visible until the
    student accepts, and the student chooses which categories are shared."""

    PENDING, ACTIVE, DECLINED, REVOKED = "pending", "active", "declined", "revoked"
    STATUS_CHOICES = [(PENDING, "Pending"), (ACTIVE, "Active"), (DECLINED, "Declined"), (REVOKED, "Revoked")]

    parent = models.ForeignKey(User, on_delete=models.CASCADE, related_name="consents_as_parent")
    student = models.ForeignKey(User, on_delete=models.CASCADE, related_name="consents_as_student")
    status = models.CharField(max_length=10, choices=STATUS_CHOICES, default=PENDING)
    share_goals = models.BooleanField(default=False)
    share_progress = models.BooleanField(default=False)
    share_saved = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-updated_at"]
        constraints = [
            models.UniqueConstraint(
                fields=["parent", "student"],
                condition=models.Q(status__in=["pending", "active"]),
                name="uniq_open_consent",
            )
        ]


class ResumeAnalysis(models.Model):
    """Stores analysis RESULTS only. The uploaded file and its raw text are never persisted."""

    user = models.ForeignKey(User, on_delete=models.CASCADE, related_name="resume_analyses")
    filename = models.CharField(max_length=255)
    target_role = models.CharField(max_length=160)
    char_count = models.PositiveIntegerField(default=0)
    result = models.JSONField(default=dict)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]


class ErrorEvent(models.Model):
    """Sanitised error records for the admin dashboard. Never stores request bodies or secrets."""

    kind = models.CharField(max_length=40)      # api | ai | ingestion
    path = models.CharField(max_length=200, blank=True)
    message = models.CharField(max_length=300)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]
