"""Генерация PDF договора аренды (структура повторяет docs/templates/contract_template.md)."""
from typing import List
from io import BytesIO
from pathlib import Path
from xml.sax.saxutils import escape

from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle
from reportlab.lib.units import mm
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.platypus import KeepTogether, Paragraph, SimpleDocTemplate, Spacer, Table, TableStyle

from app.config import settings
from app.enums import (
    METER_UNITS, SERVICE_PACKAGE_NAMES, TEMP_MODE_LABELS, ServicePackage,
)
from app.models import Contract, Meter

_FONT_CANDIDATES = [
    ("/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf", "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"),
    ("/usr/share/fonts/dejavu/DejaVuSans.ttf", "/usr/share/fonts/dejavu/DejaVuSans-Bold.ttf"),
    ("C:/Windows/Fonts/arial.ttf", "C:/Windows/Fonts/arialbd.ttf"),
    ("/Library/Fonts/Arial.ttf", "/Library/Fonts/Arial Bold.ttf"),
]
_registered = False


def _register_fonts() -> None:
    global _registered
    if _registered:
        return
    candidates = list(_FONT_CANDIDATES)
    if settings.pdf_font_path:
        regular = settings.pdf_font_path
        bold = regular.replace("Sans.ttf", "Sans-Bold.ttf")
        candidates.insert(0, (regular, bold if Path(bold).exists() else regular))
    for regular, bold in candidates:
        if Path(regular).exists():
            pdfmetrics.registerFont(TTFont("Body", regular))
            pdfmetrics.registerFont(TTFont("Body-Bold", bold if Path(bold).exists() else regular))
            pdfmetrics.registerFontFamily(
                "Body", normal="Body", bold="Body-Bold", italic="Body", boldItalic="Body-Bold"
            )
            _registered = True
            return
    raise RuntimeError(
        "Не найден TTF-шрифт с кириллицей для PDF. Установите fonts-dejavu-core "
        "или укажите PDF_FONT_PATH в .env"
    )


PACKAGE_TEXT = {
    ServicePackage.BASIC: (
        "предоставляется исключительно аренда складского бокса. Уборка помещения, расчистка "
        "подъездных путей, вывоз мусора и мелкий ремонт внутри бокса заказываются через систему "
        "«СкладCRM» за дополнительную плату. Базовый срок реакции на заявки (SLA): до 48 часов."
    ),
    ServicePackage.COMFORT: (
        "в арендную ставку включено регулярное техническое обслуживание инженерных сетей, ворот "
        "и пандусов, а также зимняя расчистка снега у въездной зоны. Аварийный выезд: до 4 часов. "
        "Внутренний клининг и санобработка оплачиваются отдельно."
    ),
    ServicePackage.SERVICE_360: (
        "полное эксплуатационное сопровождение «под ключ». В ставку включены: техническое "
        "обслуживание инженерии и ворот, уборка снега, регулярный внутренний клининг бокса, вывоз "
        "паллет и мусора, плановая санобработка. Приоритетный аварийный выезд (SLA): до 2 часов."
    ),
}


def _money(value) -> str:
    return f"{float(value):,.2f}".replace(",", " ").replace(".", ",")


def build_contract_pdf(contract: Contract, meters: List[Meter]) -> bytes:
    _register_fonts()
    p = contract.premises
    b = p.building
    cx = b.complex
    t = contract.tenant

    base = ParagraphStyle("base", fontName="Body", fontSize=9.5, leading=13)
    h1 = ParagraphStyle("h1", parent=base, fontName="Body-Bold", fontSize=14, leading=18, spaceAfter=6)
    h2 = ParagraphStyle("h2", parent=base, fontName="Body-Bold", fontSize=11, spaceBefore=10, spaceAfter=4)

    def para(text: str, style=base) -> Paragraph:
        return Paragraph(text, style)

    # Пользовательские данные экранируем: Paragraph понимает XML-разметку (&, <, >).
    e = escape

    kpp = f", КПП {e(t.kpp)}" if t.kpp else ""
    story = [
        para(f"ДОГОВОР АРЕНДЫ СКЛАДСКОГО ПОМЕЩЕНИЯ № {e(contract.number)}", h1),
        para(f"Дата составления: {contract.date_from:%d.%m.%Y}"),
        para("1. СТОРОНЫ ДОГОВОРА", h2),
        para(
            f"<b>Арендодатель:</b> Управляющая компания комплекса {e(cx.name)} "
            f"(адрес объекта: {e(cx.address or 'не указан')}), в лице уполномоченного представителя."
        ),
        Spacer(1, 3),
        para(
            f"<b>Арендатор:</b> {e(t.name)} (ИНН {e(t.inn or '-')}{kpp}), юридический адрес: "
            f"{e(t.legal_address or '-')}, в лице представителя {e(t.contact_name or '-')} "
            f"(тел.: {e(t.phone or '-')}, e-mail: {e(t.email or '-')})."
        ),
        para("2. ПРЕДМЕТ ДОГОВОРА (ТЕХНИЧЕСКИЕ ХАРАКТЕРИСТИКИ ОБЪЕКТА)", h2),
        para(
            "Арендодатель передаёт, а Арендатор принимает во временное владение и пользование "
            "нежилое складское помещение:"
        ),
        para(f"• <b>Объект:</b> {e(cx.name)}, {e(b.name)}, помещение <b>{e(p.number)}</b>"),
        para(f"• <b>Общая площадь:</b> {float(p.area):g} кв. м"),
        para(f"• <b>Высота потолков / ворот:</b> {float(p.ceiling_height):g} м / {float(p.gate_height):g} м"),
        para(f"• <b>Допустимая нагрузка на пол:</b> {float(p.floor_load):g} т/кв. м"),
        para(
            f"• <b>Температурный режим:</b> {TEMP_MODE_LABELS[p.temp_mode]}"
            + (f", целевая температура {float(p.target_temp_c):+g} °C" if p.target_temp_c is not None else "")
        ),
    ]
    if meters:
        story.append(para("<b>Установленные приборы учёта:</b>"))
        for m in meters:
            story.append(para(f"• {m.type.value} (серийный № {e(m.serial_number)}, ед. изм.: {METER_UNITS[m.type]})"))

    story += [
        para("3. СРОК АРЕНДЫ И ФИНАНСОВЫЕ УСЛОВИЯ", h2),
        para(f"• <b>Срок действия аренды:</b> с {contract.date_from:%d.%m.%Y} по {contract.date_to:%d.%m.%Y}"),
        para(f"• <b>Ежемесячная арендная ставка:</b> {_money(contract.rate_rub_month)} руб. в месяц"),
        para(
            "• <b>Оплата коммунальных услуг:</b> производится Арендатором по показаниям приборов "
            "учёта, передаваемым ежемесячно через личный кабинет «СкладCRM» с фотофиксацией."
        ),
        para(f"4. ВЫБРАННЫЙ ПАКЕТ ОБСЛУЖИВАНИЯ: «{SERVICE_PACKAGE_NAMES[contract.service_package]}»", h2),
        para(f"Пакет «{SERVICE_PACKAGE_NAMES[contract.service_package]}»: {PACKAGE_TEXT[contract.service_package]}"),
        para("5. ПОРЯДОК ПОДПИСАНИЯ И ОЧНАЯ ПЕРЕДАЧА", h2),
        para(
            "Договор вступает в силу с момента очного подписания сторонами на бумажном носителе и "
            "загрузки скан-копии с подписями и печатями в систему «СкладCRM»."
        ),
        para(
            "• <b>Согласованная дата очной встречи:</b> "
            + (f"{contract.meeting_date:%d.%m.%Y %H:%M}" if contract.meeting_date else "не назначена")
        ),
    ]

    sign = Table(
        [
            [para("<b>АРЕНДОДАТЕЛЬ</b>"), para("<b>АРЕНДАТОР</b>")],
            [para(f"УК {e(cx.name)}"), para(e(t.name))],
            [para("Представитель: ____________ / ____________ /"),
             para(f"Представитель: ____________ / {e(t.contact_name or '____________')} /")],
            [para("М.П. (место печати)"), para("М.П. (место печати)")],
        ],
        colWidths=[85 * mm, 85 * mm],
    )
    sign.setStyle(TableStyle([
        ("GRID", (0, 0), (-1, -1), 0.5, colors.grey),
        ("VALIGN", (0, 0), (-1, -1), "TOP"),
        ("TOPPADDING", (0, 0), (-1, -1), 6),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 8),
    ]))
    story.append(KeepTogether([para("6. ПОДПИСИ И РЕКВИЗИТЫ СТОРОН", h2), sign]))

    buf = BytesIO()
    SimpleDocTemplate(
        buf, pagesize=A4, leftMargin=20 * mm, rightMargin=20 * mm, topMargin=18 * mm,
        bottomMargin=18 * mm, title=f"Договор {contract.number}",
    ).build(story)
    return buf.getvalue()



def build_report_pdf(report: dict) -> bytes:
    """Сформировать сводный PDF-отчёт по эксплуатации складских помещений."""
    _register_fonts()
    base = ParagraphStyle("report_base", fontName="Body", fontSize=8.5, leading=11)
    title = ParagraphStyle("report_title", parent=base, fontName="Body-Bold", fontSize=14, leading=18, spaceAfter=8)
    section = ParagraphStyle("report_section", parent=base, fontName="Body-Bold", fontSize=10.5,
                             leading=14, spaceBefore=9, spaceAfter=5)
    small = ParagraphStyle("report_small", parent=base, fontSize=7.2, leading=9)

    def p(value, style=base):
        return Paragraph(escape(str(value if value is not None else "—")), style)

    stats = report["stats"]
    pnl = report["pnl"]
    req = report["req"]
    story = [
        p("РЕГЛАМЕНТНЫЙ ОТЧЁТ ПО ЭКСПЛУАТАЦИИ СКЛАДСКИХ ПОМЕЩЕНИЙ", title),
        p(f"Дата и время формирования: {report['generated_at']}"),
        p(f"Отчётный период: {report['period']}"),
        p(f"Объект отчётности: {report['complex_name']}"),
        p("1. СВОДНЫЕ ПОКАЗАТЕЛИ ФОНДА И ЭКОНОМИКИ (P&L)", section),
        p(f"Всего помещений в учёте: {stats['total_count']} (общая площадь: {stats['total_area']:g} м²)"),
        p(f"Занято (сдано в аренду): {stats['occupied_count']} ({stats['occupancy_percent']}%)"),
        p(f"Свободно: {stats['free_count']} | На ремонте: {stats['repair_count']}"),
        p(f"Доходы по активным договорам за период: {_money(pnl['income'])} руб."),
        p(f"Расходы на эксплуатацию и ремонты (по заявкам): {_money(pnl['expenses'])} руб."),
        p(f"Чистый операционный результат (Прибыль): {_money(pnl['profit'])} руб."),
        p("2. РЕЕСТР ПОМЕЩЕНИЙ И ТЕКУЩЕГО СОСТОЯНИЯ", section),
    ]

    table_data = [[p("Бокс", small), p("Корпус", small), p("Площадь (м²)", small),
                   p("Статус", small), p("Арендатор", small), p("Пакет аренды", small),
                   p("Ставка (руб/мес)", small)]]
    for row in report["premises_rows"]:
        table_data.append([p(row["number"], small), p(row["building"], small), p(row["area_m2"], small),
                           p(row["status"], small), p(row["tenant_name"], small), p(row["package"], small),
                           p(row["rate"], small)])
    table = Table(table_data, repeatRows=1, colWidths=[22*mm, 23*mm, 18*mm, 20*mm, 32*mm, 30*mm, 25*mm])
    table.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#E8EDF3")),
        ("GRID", (0, 0), (-1, -1), 0.35, colors.grey),
        ("VALIGN", (0, 0), (-1, -1), "TOP"),
        ("LEFTPADDING", (0, 0), (-1, -1), 3),
        ("RIGHTPADDING", (0, 0), (-1, -1), 3),
        ("TOPPADDING", (0, 0), (-1, -1), 4),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 4),
    ]))
    story.extend([
        table,
        p("3. СТАТИСТИКА ПО СЕРВИСНЫМ ЗАЯВКАМ И КАЧЕСТВУ РАБОТ", section),
        p(f"Всего заявок за период: {req['total']} (Выполнено: {req['done']}, В работе: {req['in_progress']})"),
        p(f"Аварийных обращений (SLA 2ч): {req['emergency_count']}"),
        p(f"Средняя оценка качества работы исполнителей: {req['avg_rating']} / 5.0 ★"),
        Spacer(1, 8),
        p(f"Отчёт сформировал: {report['manager_name']}"),
        p("Подпись: _____________________"),
    ])
    buf = BytesIO()
    SimpleDocTemplate(
        buf, pagesize=A4, leftMargin=12*mm, rightMargin=12*mm, topMargin=14*mm, bottomMargin=14*mm,
        title=f"Сводный отчёт {report['period']}",
    ).build(story)
    return buf.getvalue()
