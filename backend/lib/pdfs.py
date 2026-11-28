"""ReportLab PDF builders: teaching report and annual CME certificate."""

from datetime import date
from io import BytesIO

from reportlab.graphics.charts.legends import Legend
from reportlab.graphics.charts.piecharts import Pie
from reportlab.graphics.shapes import Drawing, Rect, String
from reportlab.lib import colors
from reportlab.lib.enums import TA_CENTER
from reportlab.lib.pagesizes import A4, landscape
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.lib.units import mm
from reportlab.platypus import PageBreak, Paragraph, SimpleDocTemplate, Spacer, Table, TableStyle

BRAND = "Nelson ED"
NAVY = colors.HexColor("#0F172A")
ACCENT = colors.HexColor("#0284C7")
GOLD = colors.HexColor("#B45309")
MUTED = colors.HexColor("#64748B")
LINE = colors.HexColor("#E2E8F0")
PALETTE = [colors.HexColor(c) for c in [
    "#0284C7", "#0F766E", "#B45309", "#7E22CE", "#BE123C", "#15803D", "#1D4ED8", "#9D174D",
    "#334155", "#CA8A04", "#0891B2", "#65A30D",
]]

_ss = getSampleStyleSheet()
H1 = ParagraphStyle("h1", parent=_ss["Heading1"], fontName="Helvetica-Bold", fontSize=18, textColor=NAVY, spaceAfter=4)
H2 = ParagraphStyle("h2", parent=_ss["Heading2"], fontName="Helvetica-Bold", fontSize=13, textColor=NAVY, spaceBefore=10, spaceAfter=6)
BODY = ParagraphStyle("body", parent=_ss["BodyText"], fontName="Helvetica", fontSize=9.5, textColor=colors.HexColor("#334155"), leading=13)
SMALL = ParagraphStyle("small", parent=BODY, fontSize=8, textColor=MUTED)


def _fmt(d: str) -> str:
    return date.fromisoformat(d).strftime("%d %b %Y")


def _table(rows: list[list], widths: list[float], header_bg=NAVY) -> Table:
    t = Table(rows, colWidths=widths, repeatRows=1)
    t.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, 0), header_bg),
        ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
        ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
        ("FONTSIZE", (0, 0), (-1, -1), 8.5),
        ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.white, colors.HexColor("#F8FAFC")]),
        ("LINEBELOW", (0, 0), (-1, -1), 0.4, LINE),
        ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
        ("TOPPADDING", (0, 0), (-1, -1), 4),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 4),
    ]))
    return t


def _pie(items: list[dict], title: str, width=170 * mm, height=70 * mm) -> Drawing:
    d = Drawing(width, height)
    d.add(String(0, height - 10, title, fontName="Helvetica-Bold", fontSize=10, fillColor=NAVY))
    if not items:
        d.add(String(0, height / 2, "No sessions in this period", fontName="Helvetica", fontSize=9, fillColor=MUTED))
        return d
    pie = Pie()
    pie.x, pie.y, pie.width, pie.height = 10, 5, height - 25, height - 25
    pie.data = [i["count"] for i in items]
    pie.labels = None
    pie.slices.strokeColor = colors.white
    pie.slices.strokeWidth = 1
    pal = [colors.HexColor(i["color"]) if i.get("color") else PALETTE[n % len(PALETTE)] for n, i in enumerate(items)]
    for idx in range(len(items)):
        pie.slices[idx].fillColor = pal[idx]
    d.add(pie)
    lg = Legend()
    lg.x, lg.y = height + 10, height - 22
    lg.alignment = "right"
    lg.fontName, lg.fontSize = "Helvetica", 8
    lg.dy, lg.deltay = 6, 11
    lg.columnMaximum = 12
    lg.colorNamePairs = [(pal[i], f"{it['name']} - {it['pct']}% ({it['count']})") for i, it in enumerate(items)]
    d.add(lg)
    return d


def _footer(canvas, doc):
    canvas.saveState()
    canvas.setFont("Helvetica", 7.5)
    canvas.setFillColor(MUTED)
    canvas.drawString(15 * mm, 10 * mm, f"{BRAND} Teaching Roster")
    canvas.drawRightString(doc.pagesize[0] - 15 * mm, 10 * mm, f"Page {doc.page}")
    canvas.restoreState()


def report_pdf(r: dict) -> bytes:
    buf = BytesIO()
    doc = SimpleDocTemplate(buf, pagesize=A4, leftMargin=15 * mm, rightMargin=15 * mm, topMargin=15 * mm, bottomMargin=18 * mm,
                            title=f"{BRAND} Teaching Report")
    s = [
        Paragraph(f"{BRAND} - Teaching Report", H1),
        Paragraph(f"{_fmt(r['start'])} to {_fmt(r['end'])}", SMALL),
        Spacer(1, 6),
        _table([["Sessions", "Delivered", "Rostered hours delivered", "Paediatric component"],
                [r["total_sessions"], r["past_sessions"], f"{r['total_rostered_hours']} h", f"{r['paeds']['pct']}%"]],
               [45 * mm] * 4, header_bg=ACCENT),
        Paragraph("Attendance by professional group", H2),
        Paragraph("Percentage of rostered teaching hours (delivered sessions) attended or presented.", SMALL),
        Spacer(1, 4),
    ]
    rows = [["Group", "Name", "Sessions", "Hours", "% attended"]]
    for g in r["attendance"]:
        rows.append([g["group"], f"Group average", "", "", f"{g['average_pct']}%"])
        for u in g["users"]:
            rows.append(["", u["name"], u["sessions_attended"], f"{u['attended_hours']}", f"{u['pct']}%"])
    t = _table(rows, [22 * mm, 75 * mm, 25 * mm, 25 * mm, 33 * mm])
    for i, row in enumerate(rows):
        if i and row[0]:
            t.setStyle(TableStyle([("BACKGROUND", (0, i), (-1, i), colors.HexColor("#E0F2FE")), ("FONTNAME", (0, i), (-1, i), "Helvetica-Bold")]))
    s += [t if len(rows) > 1 else Paragraph("No users yet.", BODY), PageBreak()]
    s += [Paragraph("Curriculum coverage (ACEM 2022 domains)", H2), _pie(r["coverage"], "Sessions by domain")]
    if r["me_coverage"]:
        s += [Spacer(1, 6), Paragraph("Medical Expertise areas", H2),
              _table([["Area", "Sessions", "%"]] + [[c["name"], c["count"], f"{c['pct']}%"] for c in r["me_coverage"]],
                     [120 * mm, 25 * mm, 35 * mm])]
    p = r["paeds"]
    s += [Spacer(1, 6), _pie(
        [x for x in [{"name": "Paediatric component", "count": p["paeds_count"], "pct": p["pct"], "color": "#DB2777"},
                     {"name": "No paediatric component", "count": p["total"] - p["paeds_count"], "pct": round(100 - p["pct"], 1) if p["total"] else 0, "color": "#CBD5E1"}] if x["count"]],
        "Sessions with a paediatric component", height=55 * mm)]
    s += [Paragraph("Suggested areas lacking recent sessions", H2),
          Paragraph("Domains and clinical-management areas with no session in the last 90 days.", SMALL), Spacer(1, 4)]
    if r["gaps"]:
        s.append(_table([["Area", "Type", "Last session"]] + [
            [g["area"], "Domain" if g["kind"] == "domain" else "Medical Expertise",
             f"{_fmt(g['last_date'])} ({g['days_since']} days ago)" if g["last_date"] else "Never"] for g in r["gaps"]],
            [100 * mm, 35 * mm, 45 * mm]))
    else:
        s.append(Paragraph("All areas have been covered recently.", BODY))
    doc.build(s, onFirstPage=_footer, onLaterPages=_footer)
    return buf.getvalue()


def _stars(n: int) -> str:
    return f'<font color="#D97706">{"&#9733;" * n}</font><font color="#CBD5E1">{"&#9733;" * (5 - n)}</font>'


def feedback_pdf(items: list[dict], subtitle: str) -> bytes:
    """Anonymous feedback report: per session rating summary, distribution and comments."""
    buf = BytesIO()
    doc = SimpleDocTemplate(buf, pagesize=A4, leftMargin=15 * mm, rightMargin=15 * mm, topMargin=15 * mm, bottomMargin=18 * mm,
                            title=f"{BRAND} Session Feedback")
    rated = [i for i in items if i["count"]]
    total = sum(i["count"] for i in items)
    overall = round(sum(i["avg_rating"] * i["count"] for i in rated) / total, 2) if total else None
    s = [
        Paragraph(f"{BRAND} - Session Feedback", H1),
        Paragraph(subtitle, SMALL),
        Paragraph("Feedback is anonymous. Ratings: 1 (poor) to 5 (excellent).", SMALL),
        Spacer(1, 6),
        _table([["Sessions", "Responses", "Overall average", "Comments"],
                [len(items), total, f"{overall} / 5" if overall else "-", sum(len(i["comments"]) for i in items)]],
               [45 * mm] * 4, header_bg=ACCENT),
    ]
    if not items:
        s.append(Paragraph("No delivered sessions in this period.", BODY))
    for it in items:
        s += [Spacer(1, 8), Paragraph(it["title"], H2),
              Paragraph(f"{_fmt(it['date'])} &middot; {it['start']}-{it['end']} &middot; {it['room']} &middot; "
                        f"Presenter(s): {', '.join(it['presenters'])}", SMALL), Spacer(1, 4)]
        if not it["count"]:
            s.append(Paragraph("No feedback recorded.", BODY))
            continue
        dist = it["distribution"]
        bar_w = 70 * mm
        mx = max(dist) or 1
        summary = Table([[Paragraph(f'<font size="20"><b>{it["avg_rating"]}</b></font><font color="#64748B"> / 5</font>', BODY)],
                         [Paragraph(f"{it['count']} response{'s' if it['count'] != 1 else ''}", SMALL)]], colWidths=[40 * mm])
        bars = Drawing(bar_w, 5 * 12)
        for idx, n in enumerate(range(5, 0, -1)):
            y = (4 - idx) * 12 + 2
            bars.add(Rect(0, y, bar_w, 7, fillColor=colors.HexColor("#F1F5F9"), strokeColor=None))
            if dist[n - 1]:
                bars.add(Rect(0, y, bar_w * dist[n - 1] / mx, 7, fillColor=colors.HexColor("#D97706"), strokeColor=None))
        tiny = TableStyle([("FONTSIZE", (0, 0), (-1, -1), 8), ("TEXTCOLOR", (0, 0), (-1, -1), MUTED),
                           ("TOPPADDING", (0, 0), (-1, -1), 0), ("BOTTOMPADDING", (0, 0), (-1, -1), 0)])
        labels = Table([[f"{n}"] for n in range(5, 0, -1)], rowHeights=[12] * 5, colWidths=[8 * mm], style=tiny)
        counts = Table([[str(dist[n - 1])] for n in range(5, 0, -1)], rowHeights=[12] * 5, colWidths=[12 * mm], style=tiny)
        block = Table([[summary, labels, bars, counts]], colWidths=[45 * mm, 9 * mm, bar_w + 2 * mm, 14 * mm])
        block.setStyle(TableStyle([("VALIGN", (0, 0), (-1, -1), "MIDDLE"), ("BOX", (0, 0), (-1, -1), 0.4, LINE),
                                   ("BACKGROUND", (0, 0), (0, 0), colors.HexColor("#F8FAFC")),
                                   ("TOPPADDING", (0, 0), (-1, -1), 6), ("BOTTOMPADDING", (0, 0), (-1, -1), 6)]))
        s += [block, Spacer(1, 6)]
        if it["comments"]:
            s.append(_table([["Rating", "Comment"]] + [
                [Paragraph(_stars(c["rating"]), BODY), Paragraph(_esc(c["comment"]), BODY)] for c in it["comments"]],
                [28 * mm, 152 * mm]))
        else:
            s.append(Paragraph("No written comments.", SMALL))
    doc.build(s, onFirstPage=_footer, onLaterPages=_footer)
    return buf.getvalue()


def _esc(t: str) -> str:
    return t.replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;").replace("\n", "<br/>")


def certificate_pdf(c: dict, issued: str) -> bytes:
    buf = BytesIO()
    size = landscape(A4)
    w, h = size

    def frame(canvas, doc):
        canvas.saveState()
        canvas.setStrokeColor(NAVY)
        canvas.setLineWidth(3)
        canvas.rect(10 * mm, 10 * mm, w - 20 * mm, h - 20 * mm)
        canvas.setStrokeColor(GOLD)
        canvas.setLineWidth(0.8)
        canvas.rect(13 * mm, 13 * mm, w - 26 * mm, h - 26 * mm)
        canvas.restoreState()

    doc = SimpleDocTemplate(buf, pagesize=size, leftMargin=25 * mm, rightMargin=25 * mm, topMargin=22 * mm, bottomMargin=20 * mm,
                            title=f"CME Certificate {c['year']}")
    center = lambda name, **kw: ParagraphStyle(name, parent=BODY, alignment=TA_CENTER, **kw)  # noqa: E731
    s = [
        Paragraph(BRAND.upper() + " - EMERGENCY DEPARTMENT", center("brand", fontName="Helvetica-Bold", fontSize=11, textColor=GOLD, leading=14)),
        Spacer(1, 6),
        Paragraph("Certificate of Continuing Medical Education", center("title", fontName="Helvetica-Bold", fontSize=26, textColor=NAVY, leading=32)),
        Spacer(1, 10),
        Paragraph("This is to certify that", center("lead", fontSize=11)),
        Spacer(1, 6),
        Paragraph(c["name"], center("name", fontName="Helvetica-Bold", fontSize=22, textColor=NAVY, leading=28)),
        Paragraph(f"Professional group: {c['group']}", center("grp", fontSize=10, textColor=MUTED)),
        Spacer(1, 8),
        Paragraph(f"participated in the {BRAND} clinical teaching programme during the calendar year {c['year']}, as recorded on the departmental teaching roster.",
                  center("txt", fontSize=11, leading=15)),
        Spacer(1, 12),
    ]
    summary = Table(
        [["", "Sessions", "Hours"],
         ["Sessions presented", c["presented_count"], f"{c['presented_hours']}"],
         ["Sessions attended", c["attended_count"], f"{c['attended_hours']}"],
         ["Total", c["presented_count"] + c["attended_count"], f"{round(c['presented_hours'] + c['attended_hours'], 2)}"]],
        colWidths=[70 * mm, 35 * mm, 35 * mm],
    )
    summary.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, 0), NAVY), ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
        ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"), ("FONTNAME", (0, -1), (-1, -1), "Helvetica-Bold"),
        ("ALIGN", (1, 0), (-1, -1), "CENTER"), ("FONTSIZE", (0, 0), (-1, -1), 10.5),
        ("LINEBELOW", (0, 0), (-1, -1), 0.5, LINE), ("TOPPADDING", (0, 0), (-1, -1), 6), ("BOTTOMPADDING", (0, 0), (-1, -1), 6),
    ]))
    s += [summary, Spacer(1, 22)]
    sig = Table([["______________________________", "______________________________"],
                 ["Director of Emergency Medicine Training", f"Date of issue: {issued}"]], colWidths=[110 * mm, 110 * mm])
    sig.setStyle(TableStyle([("ALIGN", (0, 0), (-1, -1), "CENTER"), ("FONTSIZE", (0, 0), (-1, -1), 9), ("TEXTCOLOR", (0, 1), (-1, 1), MUTED)]))
    s.append(sig)

    if c["presented"] or c["attended"]:
        s += [PageBreak(), Paragraph(f"Session log - {c['year']}", H1), Paragraph(c["name"], SMALL)]
        for label, rows in (("Sessions presented", c["presented"]), ("Sessions attended", c["attended"])):
            s.append(Paragraph(label, H2))
            if rows:
                s.append(_table([["Date", "Time", "Presentation", "Room", "Hours"]] + [
                    [_fmt(r["date"]), f"{r['start']}-{r['end']}", Paragraph(r["title"], BODY), r["room"], r["hours"]] for r in rows],
                    [30 * mm, 28 * mm, 120 * mm, 45 * mm, 20 * mm]))
            else:
                s.append(Paragraph("None recorded.", BODY))
    doc.build(s, onFirstPage=frame, onLaterPages=frame)
    return buf.getvalue()
