import json
import os
import re
import sys
import urllib.parse

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
errors = []


def load_json(path):
    with open(path, encoding="utf-8") as handle:
        return json.load(handle)


def check_i18n():
    for app in ("extension", "dashboard", "landing"):
        base = os.path.join(ROOT, app, "src", "i18n")
        es_path = os.path.join(base, "es.json")
        en_path = os.path.join(base, "en.json")
        if not os.path.exists(es_path) or not os.path.exists(en_path):
            errors.append(f"{app}: missing i18n dictionary")
            continue
        try:
            es = load_json(es_path)
            en = load_json(en_path)
        except Exception as exc:
            errors.append(f"{app}: invalid i18n JSON: {exc}")
            continue
        if set(es) != set(en):
            only_es = sorted(set(es) - set(en))
            only_en = sorted(set(en) - set(es))
            errors.append(f"{app}: i18n key mismatch only_es={only_es} only_en={only_en}")
        else:
            print(f"i18n {app}: OK ({len(es)} keys, es/en parity)")


def check_markdown_links():
    link_re = re.compile(r"!?\[[^\]]*\]\(([^)]+)\)")
    count = 0
    for dirpath, _, filenames in os.walk(ROOT):
        if "node_modules" in dirpath.split(os.sep):
            continue
        for filename in filenames:
            if not filename.endswith(".md"):
                continue
            count += 1
            path = os.path.join(dirpath, filename)
            with open(path, encoding="utf-8") as handle:
                text = handle.read()
            for match in link_re.finditer(text):
                target = match.group(1).strip().strip("<>")
                if target.startswith(("http://", "https://", "mailto:", "#")):
                    continue
                target = target.split("#", 1)[0]
                if not target:
                    continue
                target = urllib.parse.unquote(target)
                destination = os.path.normpath(os.path.join(dirpath, target))
                if not os.path.exists(destination):
                    rel = os.path.relpath(path, ROOT)
                    errors.append(f"broken link in {rel}: {match.group(1)}")
    print(f"markdown files: {count}")


def check_content_patterns():
    bad_patterns = [r"\u63a5\u89e6", r"BLOOD_", r"\bblood\b", r"\be fiabilidad\b"]
    for dirpath, _, filenames in os.walk(ROOT):
        if "node_modules" in dirpath.split(os.sep):
            continue
        for filename in filenames:
            if not filename.endswith((".md", ".json", ".sql", ".example")):
                continue
            path = os.path.join(dirpath, filename)
            with open(path, encoding="utf-8", errors="ignore") as handle:
                text = handle.read()
            for pattern in bad_patterns:
                if re.search(pattern, text):
                    rel = os.path.relpath(path, ROOT)
                    errors.append(f"suspicious pattern {pattern!r} in {rel}")


def check_sql_migration():
    folder = os.path.join(ROOT, "supabase", "migrations")
    sql = ""
    for name in sorted(os.listdir(folder)):
        if name.endswith(".sql"):
            with open(os.path.join(folder, name), encoding="utf-8") as handle:
                sql += handle.read().lower()
    required = [
        "create table public.users",
        "create table public.monitors",
        "create table public.history",
        "create table public.webhook_events",
        "enable row level security",
        "handle_new_user",
        "enforce_monitor_plan_limits",
        "create_monitor",
        "apply_subscription_event",
    ]
    for token in required:
        if token not in sql:
            errors.append(f"SQL migration missing: {token}")
    if not errors:
        print("sql migration: OK")


def check_source_pdf():
    source_dir = os.path.join(ROOT, "docs", "fuente")
    if not os.path.isdir(source_dir):
        errors.append("missing docs/fuente directory")
        return
    pdfs = [name for name in os.listdir(source_dir) if name.lower().endswith(".pdf")]
    if not pdfs:
        errors.append("missing source PDF in docs/fuente")
    else:
        print(f"source PDF: OK ({pdfs[0]})")


check_i18n()
check_markdown_links()
check_content_patterns()
check_sql_migration()
check_source_pdf()

if errors:
    print("\nERRORS:")
    for error in errors:
        print(" -", error)
    sys.exit(1)
print("\nALL CHECKS PASSED")
