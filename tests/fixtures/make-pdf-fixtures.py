#!/usr/bin/env python3
"""Generate the two PDF import fixtures used by tests/e2e/import-layout.spec.ts.

They are hand-built (base-14 Helvetica, one page, A4 media box) so the repo
does not depend on a PDF library just to keep two small files. Re-run from the
repo root: python3 tests/fixtures/make-pdf-fixtures.py
"""
import os

OUT = os.path.join(os.path.dirname(__file__), "pdf")


def build(pages):
    objects = []
    objects.append("<< /Type /Catalog /Pages 2 0 R >>")
    kids = " ".join(f"{3 + index * 2} 0 R" for index in range(len(pages)))
    objects.append(f"<< /Type /Pages /Kids [{kids}] /Count {len(pages)} >>")
    font_id = 3 + len(pages) * 2
    for index, lines in enumerate(pages):
        page_id = 3 + index * 2
        content_id = page_id + 1
        objects.append(
            f"<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] "
            f"/Resources << /Font << /F1 {font_id} 0 R >> >> /Contents {content_id} 0 R >>"
        )
        stream = "\n".join(
            f"BT /F1 11 Tf 1 0 0 1 {x} {y} Tm ({text}) Tj ET" for x, y, text in lines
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


def main():
    os.makedirs(OUT, exist_ok=True)
    with open(os.path.join(OUT, "split-sidebar.pdf"), "wb") as handle:
        handle.write(build(SIDEBAR))
    with open(os.path.join(OUT, "unmatched-layout.pdf"), "wb") as handle:
        handle.write(build(UNMATCHED))
    print("wrote", OUT)


if __name__ == "__main__":
    main()
