#!/usr/bin/env python3
"""Generate the PDF import fixtures used by tests/e2e/import-layout.spec.ts.

They are hand-built (base-14 Helvetica, one page per fixture, media box given
per fixture) so the repo does not depend on a PDF library just to keep a few
small files. All content is invented; no real resume is stored here. Re-run
from the repo root: python3 tests/fixtures/make-pdf-fixtures.py
"""
import os

OUT = os.path.join(os.path.dirname(__file__), "pdf")


def build(pages, width=612, height=792, size=11):
    objects = []
    objects.append("<< /Type /Catalog /Pages 2 0 R >>")
    kids = " ".join(f"{3 + index * 2} 0 R" for index in range(len(pages)))
    objects.append(f"<< /Type /Pages /Kids [{kids}] /Count {len(pages)} >>")
    font_id = 3 + len(pages) * 2
    for index, lines in enumerate(pages):
        page_id = 3 + index * 2
        content_id = page_id + 1
        objects.append(
            f"<< /Type /Page /Parent 2 0 R /MediaBox [0 0 {width} {height}] "
            f"/Resources << /Font << /F1 {font_id} 0 R >> >> /Contents {content_id} 0 R >>"
        )
        stream = "\n".join(
            f"BT /F1 {size} Tf 1 0 0 1 {x} {y} Tm ({text}) Tj ET" for x, y, text in lines
        )
        objects.append(f"<< /Length {len(stream.encode('latin-1'))} >>\nstream\n{stream}\nendstream")
    objects.append("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>")

    out = bytearray(b"%PDF-1.4\n")
    offsets = []
    for number, body in enumerate(objects, start=1):
        offsets.append(len(out))
        out += f"{number} 0 obj\n{body}\nendobj\n".encode("latin-1")
    xref_at = len(out)
    out += f"xref\n0 {len(objects) + 1}\n".encode()
    out += b"0000000000 65535 f \n"
    for offset in offsets:
        out += f"{offset:010d} 00000 n \n".encode()
    out += (
        f"trailer\n<< /Size {len(objects) + 1} /Root 1 0 R >>\nstartxref\n{xref_at}\n%%EOF\n"
    ).encode()
    return bytes(out)


SIDEBAR = [[
        (40, 740, "Jane Doe"),
        (40, 720, "jane@example.com"),
        (40, 700, "Skills"),
        (40, 680, "TypeScript"),
        (40, 660, "React"),
        (40, 640, "Node.js"),
        (40, 620, "Education"),
        (40, 600, "BSc Computer Science"),
        (40, 580, "Languages"),
        (40, 560, "English - Native"),
        (40, 540, "Certifications"),
        (40, 520, "AWS Certified"),
        (300, 690, "Experience"),
        (300, 670, "Senior Engineer - Acme"),
        (300, 650, "2020 - 2024"),
        (300, 630, "Built a design system used by 40 teams"),
        (300, 610, "Led migration to TypeScript"),
        (300, 590, "Projects"),
        (300, 570, "Portfolio analytics dashboard"),
        (300, 550, "Volunteering"),
        (300, 530, "Community mentor"),
        (300, 510, "Awards"),
        (300, 490, "Engineer of the Year"),
]]

UNMATCHED = [
    [
        (180, 740, "Alex Chen"),
        (180, 720, "alex.chen@example.com"),
        (60, 700, "TECHNICAL EXPERTISE"),
        (60, 680, "Distributed systems"),
        (60, 660, "Observability"),
        (60, 640, "Side Projects"),
        (60, 620, "A tiny compiler"),
        (60, 600, "References"),
        (60, 580, "Available on request"),
    ]
]

# Mimics a real export from a document builder: A4 page, a narrow left rail
# whose skill chips each start at their own x, dates printed *below* their
# titles, and a ~55pt gutter between the rail and the body. The old detector
# could never find the gutter because it measured gaps between text starts.
# Everything here is invented.
REAL_WORLD_SIDEBAR = [[
    # Rail (left, x 19-~168) and body (x 224+) share baselines.
    (27, 816, "jordan.lake@example.com"),
    (27, 804, "+61 400 123 456"),
    (27, 792, "Melbourne, Victoria, Australia"),
    (27, 780, "linkedin.com/in/jordan-lake"),
    (27, 768, "github.com/jordanlake"),

    (224, 800, "Jordan Lake"),
    (224, 782, "Platform Engineer"),
    (224, 760, "PROFESSIONAL SUMMARY"),
    (224, 742, "Platform engineer with six years building reliable backend services for"),
    (224, 728, "payment platforms. Comfortable owning a service end to end and pairing"),
    (224, 714, "with product teams on delivery."),
    (224, 700, "Also mentors two engineers and reviews design documents for the wider team."),

    (224, 680, "WORK EXPERIENCE"),
    (224, 662, "Staff Platform Engineer"),
    (495, 662, "Mar 2021 - Present"),
    (224, 648, "Northwind Systems"),
    (224, 634, "Remote"),
    (232, 618, "Owned the ledger import pipeline and cut settlement failures by half."),
    (232, 604, "Introduced schema checks that caught bad upstream data before release."),

    (224, 588, "Projects"),
    (224, 572, "Ledger Import Service - Feb 2024"),
    (224, 558, "Tech: Node.js, PostgreSQL, Queue"),
    (232, 544, "Rebuilt the importer around a queue with retries and dead-letter handling."),
    (232, 530, "Cut replay failures from three percent to point two with idempotent writes."),
    (224, 516, "Queue Dashboard - Mar 2023"),
    (224, 502, "Tech: React, TypeScript, Charts"),
    (232, 488, "Shipped an operator view showing queue depth and stuck messages."),
    (224, 470, "Senior Backend Engineer Apr 2019"),
    (224, 456, "Blue Harbour"),
    (224, 442, "Sydney"),
    (232, 428, "Built the first version of the ledger importer and its reporting jobs."),
    (232, 414, "Supported the migration from cron jobs to the queue-based runner."),
    (224, 398, "Project"),
    (224, 384, "Data Migration Playbook"),
    (224, 370, "Internal runbook for moving legacy exports"),
    (224, 356, "Tech: SQL, Python"),
    (232, 342, "Documented the rollback steps used in three migrations."),
    (224, 326, "Projects"),
    (224, 312, "Metrics Explorer Present"),
    (224, 298, "Personal dashboard for service metrics"),
    (224, 284, "Tech: React, TypeScript"),
    (232, 270, "Rendered charts from the same tracing data the toolkit emits."),

    (19, 700, "EDUCATION"),
    (19, 682, "Master of Software Engineering"),
    (19, 668, "Riverside University"),
    (19, 654, "Melbourne"),
    (19, 640, "Feb 2018 - Nov 2019"),
    (19, 620, "Bachelor of Computer Science"),
    (19, 606, "Northgate University"),
    (19, 592, "Sydney"),
    (19, 578, "Feb 2014 - Nov 2017"),

    (19, 550, "SKILLS"),
    (19, 532, "Languages:"),
    (22, 518, "Python"),
    (66, 518, "Go"),
    (92, 518, "SQL"),
    (124, 518, "advanced"),
    (19, 504, "Frameworks:"),
    (22, 490, "React"),
    (72, 490, "Vue"),
    (110, 490, "Redux"),
    (150, 490, "Vite"),
    (22, 476, "Node.js"),
    (70, 476, "Fastify"),
    (120, 476, "Redis"),
    (19, 462, "Tools & Platforms:"),
    (22, 448, "Docker"),
    (72, 448, "Git"),
    (104, 448, "CI/CD"),

    (19, 420, "CERTIFICATIONS"),
    (19, 402, "Cloud Architect"),
    (19, 388, "Example Cloud"),
    (19, 374, "Mar 2023"),
    (19, 356, "Kubernetes Administrator"),
    (19, 342, "Example Foundation"),
    (19, 328, "Jul 2022"),

    (19, 300, "LANGUAGES"),
    (19, 282, "English"),
    (19, 268, "- Native"),
    (19, 254, "French"),
    (19, 240, "- Conversational"),
]]


def main():
    os.makedirs(OUT, exist_ok=True)
    with open(os.path.join(OUT, "split-sidebar.pdf"), "wb") as handle:
        handle.write(build(SIDEBAR))
    with open(os.path.join(OUT, "unmatched-layout.pdf"), "wb") as handle:
        handle.write(build(UNMATCHED))
    with open(os.path.join(OUT, "real-world-sidebar.pdf"), "wb") as handle:
        handle.write(build(REAL_WORLD_SIDEBAR, width=595.28, height=841.89, size=10))
    print("wrote", OUT)


if __name__ == "__main__":
    main()
