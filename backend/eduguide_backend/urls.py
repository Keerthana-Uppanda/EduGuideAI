"""
URL configuration for eduguide_backend.

  /api/    JSON API (this Django server, port 8000)
  /admin/  Django admin site
  /        small notice page - the React app runs separately on http://localhost:5173
"""

from django.contrib import admin
from django.http import HttpResponse
from django.urls import include, path


def root_notice(request):
    return HttpResponse(
        "<h1>EDUguide AI - API server</h1>"
        "<p>This is the Django backend. Open the web app at "
        "<a href='http://localhost:5173/'>http://localhost:5173/</a>.</p>"
        "<p><a href='/api/health/'>/api/health/</a> &middot; <a href='/admin/'>/admin/</a></p>"
    )


urlpatterns = [
    path("", root_notice),
    path("admin/", admin.site.urls),
    path("api/", include("api.urls")),
]
