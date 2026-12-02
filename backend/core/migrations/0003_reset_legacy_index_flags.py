from django.db import migrations


def reset_flags(apps, schema_editor):
    """Older versions stored vectors in ChromaDB. Chunks now live in SQLite, so previously
    'indexed' documents must be re-ingested (admin: Sources -> Re-index)."""
    Document = apps.get_model("core", "Document")
    Document.objects.filter(is_indexed=True, chunks__isnull=True).update(is_indexed=False, ingestion_status="pending")


class Migration(migrations.Migration):
    dependencies = [("core", "0002_career_errorevent_program_resource_scholarship_and_more")]
    operations = [migrations.RunPython(reset_flags, migrations.RunPython.noop)]
