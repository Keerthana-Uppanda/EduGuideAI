from django.contrib import admin

from .models import (
    Career, ChatMessage, ChatSession, DecisionWorkspace, Document, ErrorEvent, Milestone, ParentConsent,
    Program, Resource, ResumeAnalysis, Roadmap, SavedItem, Scholarship, SourceChunk, StudyTask, UserProfile,
)


@admin.register(UserProfile)
class UserProfileAdmin(admin.ModelAdmin):
    list_display = ["user", "role", "academic_stage", "onboarding_complete", "created_at"]
    list_filter = ["role", "onboarding_complete"]
    search_fields = ["user__username", "user__email", "school_name"]


@admin.register(Document)
class DocumentAdmin(admin.ModelAdmin):
    list_display = ["title", "category", "verification_status", "ingestion_status", "created_at"]
    list_filter = ["category", "verification_status", "ingestion_status"]
    search_fields = ["title", "content"]


@admin.register(ChatSession)
class ChatSessionAdmin(admin.ModelAdmin):
    list_display = ["pk", "user", "title", "created_at"]
    search_fields = ["user__username", "title"]


@admin.register(ChatMessage)
class ChatMessageAdmin(admin.ModelAdmin):
    list_display = ["pk", "session", "role", "created_at"]
    list_filter = ["role"]
    readonly_fields = ["rag_context"]


for _model in (Program, Scholarship, Career, Resource):
    admin.site.register(_model, type(f"{_model.__name__}Admin", (admin.ModelAdmin,), {
        "list_display": ["__str__", "verification_status", "is_demo", "updated_at"],
        "list_filter": ["verification_status", "is_demo"],
    }))

admin.site.register([SourceChunk, SavedItem, DecisionWorkspace, Roadmap, Milestone, StudyTask,
                     ParentConsent, ResumeAnalysis, ErrorEvent])
