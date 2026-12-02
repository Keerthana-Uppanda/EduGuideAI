"""Create clearly labelled SAMPLE data so the app is usable on a fresh database.

  python manage.py seed_demo          # add sample records (idempotent)
  python manage.py seed_demo --reset  # delete previous sample records first

Programs and scholarships are FICTIONAL (is_demo=True, shown with a "Sample data" badge).
Careers are general guidance. Resources point to well-known public sites but are left
UNVERIFIED until an administrator checks them.
"""

import datetime as dt

from django.core.management.base import BaseCommand
from django.utils import timezone

from core import rag_service
from core.models import Career, Document, Program, Resource, Scholarship

DEMO_NOTE = "Sample record created by seed_demo - not real."

PROGRAMS = [
    ("B.Tech Computer Science (Sample)", "Sample Institute of Technology (fictional)", "ug", "Computer Science", "Sampleville", 48, 150000, 60,
     "Completed 12th with Maths and Physics; minimum 60% (sample rule)."),
    ("BBA Business Analytics (Sample)", "Example School of Management (fictional)", "ug", "Business", "Exampleton", 36, 120000, 55,
     "Completed 12th in any stream; minimum 55% (sample rule)."),
    ("B.Sc Data Science (Sample)", "Demo College of Sciences (fictional)", "ug", "Data Science", "Sampleville", 36, 90000, 50,
     "Completed 12th with Maths; minimum 50% (sample rule)."),
    ("M.Tech Artificial Intelligence (Sample)", "Sample Institute of Technology (fictional)", "pg", "Computer Science", "Sampleville", 24, 180000, 65,
     "B.Tech/BE in a related field with minimum 65% (sample rule)."),
    ("Diploma in Web Development (Sample)", "Example Polytechnic (fictional)", "diploma", "Computer Science", "Demoburg", 18, 45000, None,
     "10th pass (sample rule)."),
    ("B.Com Accounting & Finance (Sample)", "Demo College of Commerce (fictional)", "ug", "Commerce", "Demoburg", 36, 60000, 50,
     "Completed 12th; minimum 50% (sample rule)."),
    ("MBA General Management (Sample)", "Example School of Management (fictional)", "pg", "Business", "Exampleton", 24, 250000, 60,
     "Bachelor's degree with minimum 60% (sample rule)."),
    ("B.Des User Experience (Sample)", "Sample Design Academy (fictional)", "ug", "Design", "Sampleville", 48, 200000, 55,
     "Completed 12th; portfolio review (sample rule)."),
]

SCHOLARSHIPS = [
    ("First-Generation Learners Award (Sample)", "Sample Education Foundation (fictional)", "Up to INR 50,000 per year (sample)", "", 60,
     ["First member of the family to attend college", "Minimum 60% in the last qualifying exam", "Enrolled in a full-time degree"],
     ["Marksheet", "Identity proof", "Enrolment letter"], 45),
    ("STEM Merit Scholarship (Sample)", "Example Science Trust (fictional)", "INR 30,000 one-time (sample)", "Computer Science", 75,
     ["Studying a STEM subject", "Minimum 75% marks"], ["Marksheet", "Statement of purpose"], 70),
    ("Women in Technology Grant (Sample)", "Demo Tech Alliance (fictional)", "INR 40,000 per year (sample)", "Computer Science", 65,
     ["Identify as a woman", "Studying computing or a related field", "Minimum 65% marks"], ["Marksheet", "Resume", "Reference letter"], None),
    ("Rural Student Support Fund (Sample)", "Sample Community Trust (fictional)", "Tuition support (sample)", "", None,
     ["Permanent address in a rural area", "Admission offer from a recognised institution"], ["Address proof", "Admission letter"], None),
]

CAREERS = [
    ("Software Developer", "Technology", "Designs, builds, tests and maintains software applications.",
     ["Write and review code", "Fix bugs and improve performance", "Work with teammates on features", "Write tests and documentation"],
     ["Programming", "Data structures", "Git", "Problem solving"], ["SQL", "Testing", "System design basics", "Communication"],
     ["B.Tech/BE in Computer Science or IT", "BCA + MCA", "B.Sc Computer Science", "Self-taught with a strong project portfolio"],
     ["Practise problems regularly", "Build 2-3 small projects and publish them on GitHub", "Learn Git and basic SQL"],
     ["Apply for internships in your 3rd year", "Contribute to a small open-source project", "Prepare a one-page resume"]),
    ("Data Analyst", "Technology", "Collects, cleans and interprets data to help organisations make decisions.",
     ["Clean and organise data", "Build dashboards and reports", "Explain findings to non-technical people"],
     ["Excel", "SQL", "Statistics", "Data visualisation"], ["Python", "Communication", "Critical thinking"],
     ["B.Sc Statistics/Maths/Data Science", "B.Com/BBA with analytics skills", "B.Tech in any branch + data upskilling"],
     ["Learn SQL and spreadsheets first", "Practise on public datasets", "Build a small portfolio of analyses"],
     ["Complete one end-to-end analysis project", "Write short summaries of your findings"]),
    ("UX Designer", "Design", "Researches user needs and designs easy-to-use digital products.",
     ["Interview users and map their problems", "Sketch and prototype screens", "Test designs and iterate"],
     ["User research", "Wireframing", "Prototyping", "Visual design basics"], ["Communication", "Accessibility", "HTML/CSS basics"],
     ["B.Des", "Any degree + design portfolio", "Short courses in UX"],
     ["Redesign an app you use and explain your decisions", "Learn a prototyping tool"],
     ["Build a 2-3 case-study portfolio", "Ask for feedback from real users"]),
    ("Accountant / Finance Associate", "Finance", "Maintains financial records, prepares statements, and supports audits and taxation.",
     ["Record and reconcile transactions", "Prepare reports", "Support audits and filings"],
     ["Accounting basics", "Excel", "Attention to detail"], ["Taxation basics", "Communication", "Accounting software"],
     ["B.Com", "BBA Finance", "Professional courses such as CA/CMA (long-term)"],
     ["Strengthen Excel skills", "Learn double-entry accounting thoroughly"],
     ["Find an internship at an accounting firm", "Learn one accounting software package"]),
]

RESOURCES = [
    ("Khan Academy", "Free lessons in maths, science and more, with practice exercises.", "portal", "General", "Foundations", "beginner", "https://www.khanacademy.org", "Khan Academy"),
    ("NPTEL", "Free university-level engineering and science courses from Indian institutes.", "course", "Engineering", "University courses", "intermediate", "https://nptel.ac.in", "NPTEL"),
    ("SWAYAM", "Government of India platform for free online courses.", "course", "General", "Online courses", "beginner", "https://swayam.gov.in", "SWAYAM"),
    ("National Scholarship Portal", "Official portal listing Government of India scholarship schemes. Always check current details there.", "portal", "Scholarships", "Financial aid", "beginner", "https://scholarships.gov.in", "Government of India"),
    ("freeCodeCamp", "Free coding lessons and projects for web development and data skills.", "course", "Computer Science", "Programming", "beginner", "https://www.freecodecamp.org", "freeCodeCamp"),
    ("MIT OpenCourseWare", "Free course materials from MIT across many subjects.", "course", "General", "University courses", "advanced", "https://ocw.mit.edu", "MIT"),
]

DOCS = [
    ("[Demo] How to ask a counsellor good questions", "career", "Before meeting an academic counsellor, write down your marks, your interests and your budget. Ask which programs fit your marks, what the total yearly cost is including hostel and books, which entrance exams or deadlines apply, and what support exists for first-generation students. Ask the counsellor to show you where each fact is written on the institution's official website or prospectus, and note the date you checked. Bring a parent or guardian if you can, and ask for answers in writing."),
    ("[Demo] Study planning basics for new college students", "academic", "A weekly plan works better than a daily plan because it can absorb a bad day. Choose two or three focus subjects per week, block fixed study hours at the same time each day, and keep one half-day free. Review notes within 24 hours of a lecture, test yourself instead of rereading, and break big assignments into tasks with their own dates. If you fall behind, shrink the plan instead of abandoning it."),
]


class Command(BaseCommand):
    help = "Create clearly labelled sample data."

    def add_arguments(self, parser):
        parser.add_argument("--reset", action="store_true", help="Delete earlier sample records first.")

    def handle(self, *args, **opts):
        if opts["reset"]:
            for m in (Program, Scholarship, Career, Resource):
                m.objects.filter(is_demo=True).delete()
            Document.objects.filter(title__startswith="[Demo]").delete()
        today = timezone.localdate()

        for name, inst, lvl, subj, loc, dur, fee, pct, elig in PROGRAMS:
            Program.objects.get_or_create(name=name, institution=inst, defaults=dict(
                degree_level=lvl, subject=subj, location=loc, duration_months=dur, annual_fee_inr=fee,
                min_percentage=pct, eligibility=elig, description=f"{DEMO_NOTE} A fictional program for trying out search, filters and comparison.",
                source_name="Sample data", is_demo=True))
        for name, prov, amt, subj, pct, crit, docs, days in SCHOLARSHIPS:
            Scholarship.objects.get_or_create(name=name, defaults=dict(
                provider=prov, amount_text=amt, subject=subj, min_percentage=pct, eligibility_criteria=crit,
                documents_required=docs, deadline=(today + dt.timedelta(days=days)) if days else None,
                deadline_verified=False, description=f"{DEMO_NOTE} Fictional scholarship for demonstration.",
                source_name="Sample data", is_demo=True))
        for title, field, summ, resp, req, rec, paths, learn, nxt in CAREERS:
            Career.objects.get_or_create(title=title, defaults=dict(
                field=field, summary=summ, responsibilities=resp, required_skills=req, recommended_skills=rec,
                degree_pathways=paths, learning_suggestions=learn, next_steps=nxt,
                source_name="General guidance (not employer-specific)", is_demo=True))
        for title, desc, typ, subj, topic, diff, url, pub in RESOURCES:
            Resource.objects.get_or_create(title=title, defaults=dict(
                description=desc, resource_type=typ, subject=subj, topic=topic, difficulty=diff, url=url,
                publisher=pub, source_name=pub, is_demo=False))
        for title, cat, content in DOCS:
            doc, created = Document.objects.get_or_create(title=title, defaults=dict(content=content, category=cat, publisher="EDUguide demo"))
            if created:
                rag_service.index_document(doc)
        self.stdout.write(self.style.SUCCESS("Sample data ready. Programs/scholarships are fictional; remember to verify real records before relying on them."))
