"""URL configuration for the EDUguide AI API (mounted at /api/)."""

from django.urls import include, path
from rest_framework.routers import DefaultRouter

from . import views, views_app as v

router = DefaultRouter()
router.register("programs", v.ProgramViewSet, basename="program")
router.register("scholarships", v.ScholarshipViewSet, basename="scholarship")
router.register("careers", v.CareerViewSet, basename="career")
router.register("resources", v.ResourceViewSet, basename="resource")
router.register("saved", v.SavedItemViewSet, basename="saved")
router.register("tasks", v.StudyTaskViewSet, basename="task")
router.register("roadmaps", v.RoadmapViewSet, basename="roadmap")
router.register("milestones", v.MilestoneViewSet, basename="milestone")

urlpatterns = [
    path("health/", views.health_check, name="health"),
    # auth
    path("auth/register/", views.register),
    path("auth/login/", views.login_view),
    path("auth/logout/", views.logout_view),
    path("auth/me/", views.me),
    path("auth/profile/", views.update_profile),
    # chat
    path("chat/sessions/", views.chat_sessions),
    path("chat/sessions/<int:session_id>/", views.chat_session_detail),
    path("chat/sessions/<int:session_id>/message/", views.send_message),
    # sources / RAG
    path("documents/", views.documents),
    path("documents/<int:doc_id>/", views.document_detail),
    path("documents/<int:doc_id>/index/", views.index_document_view),
    path("documents/<int:doc_id>/verify/", views.verify_document),
    path("rag/stats/", views.rag_stats),
    # student workspace
    path("dashboard/", v.dashboard),
    path("workspace/", v.workspace),
    path("workspace/report/", v.workspace_report),
    path("resume/", v.resume_analyses),
    path("resume/<int:analysis_id>/", v.resume_detail),
    # parent consent
    path("consents/", v.consent_list),
    path("consents/request/", v.consent_request),
    path("consents/<int:consent_id>/respond/", v.consent_respond),
    path("consents/<int:consent_id>/update/", v.consent_update),
    path("consents/<int:consent_id>/revoke/", v.consent_revoke),
    path("parent/students/<int:consent_id>/", v.parent_student_view),
    # admin
    path("admin/users/", v.admin_users),
    path("admin/users/<int:user_id>/", v.admin_user_update),
    path("admin/stats/", v.admin_stats),
    path("admin/ai-health/", v.admin_ai_health),
    path("admin/errors/", v.admin_errors),
    path("admin/evaluation/", v.admin_evaluation),
    path("", include(router.urls)),
]
