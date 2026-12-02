"""
WSGI config for eduguide_backend project.
"""

import os
from django.core.wsgi import get_wsgi_application

os.environ.setdefault("DJANGO_SETTINGS_MODULE", "eduguide_backend.settings")
application = get_wsgi_application()
