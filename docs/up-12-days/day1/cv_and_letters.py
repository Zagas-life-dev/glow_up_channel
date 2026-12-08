"""Day 1 Word documents: CV templates and cover letters, free or paid tier.

    python cv_and_letters.py <free|paid> "<out>.docx"

Which document is built is decided by the output name ("CV" or "Cover").
CVs are single-column, plain headings, no tables or text boxes, so they read
cleanly through applicant tracking systems (ATS).
"""
import sys
from docx import Document
from docx.enum.text import WD_BREAK
from docx.oxml import OxmlElement
from docx.oxml.ns import qn
from docx.shared import Pt, RGBColor, Cm

ORANGE = RGBColor(0xFF, 0x6A, 0x00)
NAVY = RGBColor(0x0B, 0x12, 0x33)
GREY = RGBColor(0x5B, 0x62, 0x80)

import json, os
tier, out = sys.argv[1], sys.argv[2]
CONFIG = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'build', 'config.json'), encoding='utf-8'))
SELAR = CONFIG['selarUrl']
PAID = tier == 'paid'


def new_doc():
    d = Document()
    for s in d.sections:
        s.top_margin = s.bottom_margin = Cm(1.8)
        s.left_margin = s.right_margin = Cm(2)
    st = d.styles['Normal']
    st.font.name = 'Calibri'
    st.element.rPr.rFonts.set(qn('w:eastAsia'), 'Calibri')
    st.font.size = Pt(10.5)
    st.paragraph_format.space_after = Pt(3)
    for name, size in (('Heading 1', 18), ('Heading 2', 13), ('Heading 3', 11)):
        h = d.styles[name]
        h.font.name = 'Calibri'
        h.font.size = Pt(size)
        h.font.bold = True
        h.font.color.rgb = NAVY
        h.paragraph_format.space_before = Pt(10)
        h.paragraph_format.space_after = Pt(3)
    return d


def runs(p, text, size=None, color=None, bold=None, italic=None):
    """Text with [placeholders] coloured orange so they are easy to replace."""
    import re
    for part in re.split(r'(\[[^\]]+\])', text):
        if not part:
            continue
        r = p.add_run(part)
        if size: r.font.size = Pt(size)
        if bold is not None: r.bold = bold
        if italic: r.italic = True
        if part.startswith('['):
            r.font.color.rgb = ORANGE
        elif color is not None:
            r.font.color.rgb = color
    return p


def para(d, text='', **kw):
    return runs(d.add_paragraph(), text, **kw)


def bullet(d, text):
    return runs(d.add_paragraph(style='List Bullet'), text)


def rule(p):
    """Thin navy line under a CV section heading."""
    pPr = p._p.get_or_add_pPr()
    bdr = OxmlElement('w:pBdr')
    b = OxmlElement('w:bottom')
    for k, v in (('w:val', 'single'), ('w:sz', '6'), ('w:space', '1'), ('w:color', '0B1233')):
        b.set(qn(k), v)
    bdr.append(b)
    pPr.append(bdr)


def cv_head(d, text):
    p = d.add_paragraph()
    r = p.add_run(text.upper())
    r.bold = True
    r.font.size = Pt(11)
    r.font.color.rgb = NAVY
    p.paragraph_format.space_before = Pt(9)
    p.paragraph_format.space_after = Pt(3)
    rule(p)


def page_break(d):
    d.add_paragraph().add_run().add_break(WD_BREAK.PAGE)


BUILD = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'build')


def shade(cell, hex_fill):
    tcPr = cell._tc.get_or_add_tcPr()
    shd = OxmlElement('w:shd')
    shd.set(qn('w:val'), 'clear'); shd.set(qn('w:color'), 'auto'); shd.set(qn('w:fill'), hex_fill)
    tcPr.append(shd)


def no_borders(table):
    tblPr = table._tbl.tblPr
    b = OxmlElement('w:tblBorders')
    for edge in ('top', 'left', 'bottom', 'right', 'insideH', 'insideV'):
        e = OxmlElement('w:' + edge); e.set(qn('w:val'), 'nil'); b.append(e)
    tblPr.append(b)


def cell_para(cell, text='', size=None, color=None, bold=False, first=False, space_after=4):
    p = cell.paragraphs[0] if first else cell.add_paragraph()
    p.paragraph_format.space_after = Pt(space_after)
    if text:
        r = p.add_run(text); r.bold = bold
        if size: r.font.size = Pt(size)
        if color is not None: r.font.color.rgb = color
    return p


def header_footer(d, doc_name):
    """Running header + footer on every page except the cover."""
    sec = d.sections[0]
    sec.different_first_page_header_footer = True
    hp = sec.header.paragraphs[0]
    r = hp.add_run('UP'); r.bold = True; r.font.size = Pt(9); r.font.color.rgb = ORANGE
    r = hp.add_run('  ·  First Job Pack  ·  ' + doc_name); r.font.size = Pt(8.5); r.font.color.rgb = GREY
    fp = sec.footer.paragraphs[0]
    r = fp.add_run('glowupchannel.com  ·  UP, a product by Outsidee Solutions  ·  page ')
    r.font.size = Pt(8); r.font.color.rgb = GREY
    run = fp.add_run(); run.font.size = Pt(8); run.font.color.rgb = GREY
    for tag, txt in (('begin', None), (None, 'PAGE'), ('end', None)):
        if tag:
            el = OxmlElement('w:fldChar'); el.set(qn('w:fldCharType'), tag)
        else:
            el = OxmlElement('w:instrText'); el.set(qn('xml:space'), 'preserve'); el.text = txt
        run._r.append(el)


def guide_banner(d, title, accent, sub, mascot="hero", inside=()):
    """Navy UP cover page, then a page break. Templates after it stay plain and ATS-safe."""
    from docx.shared import RGBColor as C
    from docx.enum.table import WD_ROW_HEIGHT_RULE
    WHITE, SOFT = C(0xFF, 0xFF, 0xFF), C(0xC9, 0xCD, 0xDD)
    header_footer(d, title + (' ' + accent if accent else ''))
    t = d.add_table(rows=1, cols=1)
    no_borders(t)
    row = t.rows[0]
    row.height = Cm(24.5); row.height_rule = WD_ROW_HEIGHT_RULE.EXACTLY
    c = row.cells[0]
    c.width = Cm(17)
    shade(c, '0B1233')
    p = cell_para(c, first=True, space_after=10)
    p.paragraph_format.space_before = Pt(14)
    p.add_run().add_picture(os.path.join(BUILD, 'up-logo-dark.png'), height=Cm(1.1))
    cell_para(c, 'UP 12 DAYS  ·  DAY 1  ·  ' + ('FULL VERSION' if PAID else 'FREE VERSION'), size=9, color=ORANGE, bold=True, space_after=18)
    p = cell_para(c, space_after=6)
    r = p.add_run(title + (' ' if accent else '')); r.bold = True; r.font.size = Pt(38); r.font.color.rgb = WHITE
    if accent:
        r = p.add_run(accent); r.bold = True; r.font.size = Pt(38); r.font.color.rgb = ORANGE
    cell_para(c, sub, size=12, color=SOFT, space_after=14)
    if inside:
        cell_para(c, 'INSIDE', size=8.5, color=ORANGE, bold=True, space_after=2)
        for item in inside:
            cell_para(c, '•  ' + item, size=10.5, color=WHITE, space_after=1)
    p = cell_para(c, space_after=0)
    p.paragraph_format.space_before = Pt(16)
    p.alignment = 2  # right
    p.add_run().add_picture(os.path.join(BUILD, 'mascot', f'up-mascot-{mascot}.png'), height=Cm(8))
    cell_para(c, 'File 0' + ('2  ·  CV Templates' if 'CV' in title else '3  ·  Cover Letters & Emails') + '      glowupchannel.com', size=8.5, color=SOFT, space_after=0)
    page_break(d)


# --------------------------------------------------------------------- CV ---
def cv(d, *, name, contact, summary, skills, sections, label):
    p = d.add_paragraph()
    r = p.add_run(label)
    r.italic = True; r.font.size = Pt(8.5); r.font.color.rgb = GREY
    p = d.add_paragraph()
    runs(p, name, size=20, bold=True, color=NAVY)
    p.paragraph_format.space_after = Pt(0)
    para(d, contact, size=9.5, color=GREY)
    cv_head(d, 'Profile')
    para(d, summary)
    cv_head(d, 'Key skills')
    para(d, '  •  '.join(skills))
    for title, entries in sections:
        cv_head(d, title)
        for e in entries:
            if isinstance(e, str):
                bullet(d, e)
                continue
            head, meta, points = e
            p = d.add_paragraph()
            runs(p, head, bold=True)
            p.paragraph_format.space_after = Pt(0)
            if meta:
                para(d, meta, size=9.5, color=GREY, italic=True)
            for pt in points:
                bullet(d, pt)


def build_cvs():
    d = new_doc()
    guide_banner(d, 'CV', 'Templates', 'Skills-first CVs for people starting out. Replace everything in orange [brackets].', mascot='three-quarter-right',
                 inside=(['6 ATS-safe CV templates', 'Blank, fresh graduate, NYSC, career switcher, technical, admin', '100-line CV phrase bank', '10 mistakes that get CVs rejected'] if PAID else ['2 ATS-safe CV templates', 'Blank skills-first CV + a filled-in fresh graduate CV', 'How-to-use checklist'])
                 )
    d.add_heading('How to use these templates', level=2)
    for t in [
        'Save a copy first ("Your Name – CV – Role.docx"), then replace every orange [bracket].',
        'Keep it to 1 page, 2 at most. Recruiters often decide in under a minute.',
        'Profile and Key Skills go first because you are selling skills and proof, not years.',
        'Every bullet follows the proof formula: action verb + what you did + result or number.',
        'Copy the exact skill words from the job advert. Many companies screen CVs with software (ATS) that looks for those words.',
        'This layout is ATS-safe: one column, plain headings, no photos, tables or text boxes. Keep it that way.',
        'Send as PDF unless the advert asks for Word. Name the file with your name, not "CV final final.pdf".',
        'Leave out: age, religion, state of origin, marital status, a photo and "References available on request". These are not needed and can lead to bias.',
    ]:
        bullet(d, t)
    page_break(d)

    # --- Template 1: blank skills-first --------------------------------------
    cv(d, label='Template 1 · Skills-first CV (blank)',
       name='[YOUR FULL NAME]',
       contact='[City, State]  |  [phone]  |  [professional email]  |  [linkedin.com/in/yourname]  |  Portfolio: [link]',
       summary='[Degree / background] with hands-on experience in [skill 1] and [skill 2] from [NYSC / SIWES / projects / volunteering]. [One proof with a number]. Looking to bring [value] to a [target role] role at [company type].',
       skills=['[Skill from advert]', '[Skill from advert]', '[Tool, e.g. Microsoft Excel]', '[Tool]', '[Soft skill with proof]', '[Language]'],
       sections=[
           ('Projects & proof', [
               ('[Project name] · [Personal / School / Freelance]', '[Month Year] – [Month Year]', [
                   '[Action verb] [what you did] [result or number] [using tool].',
                   '[Action verb] [what you did] [result or number].',
               ]),
           ]),
           ('Experience (NYSC, SIWES, volunteer, part-time)', [
               ('[Role] · [Organisation], [City]', '[Month Year] – [Month Year]', [
                   '[Action verb] [what you did] [result or number].',
                   '[Action verb] [what you did] [result or number].',
                   '[Action verb] [what you did] [result or number].',
               ]),
               ('[Role] · [Organisation], [City]', '[Month Year] – [Month Year]', [
                   '[Action verb] [what you did] [result or number].',
                   '[Action verb] [what you did] [result or number].',
               ]),
           ]),
           ('Education', [
               ('[Degree, Course] · [University]', '[Year]  |  [Class of degree, if 2:1 or above]', [
                   'Final year project: [title and one-line result].',
               ]),
           ]),
           ('Certifications & training', ['[Course name] · [Provider] · [Year] (output: [what you built with it])']),
           ('Leadership & activities', ['[Role] · [Group] · [one result]']),
       ])
    page_break(d)

    # --- Template 2: filled fresh graduate -----------------------------------
    cv(d, label='Template 2 · Fresh graduate, filled in (fictional person; use your own true details)',
       name='Adaeze Okafor',
       contact='Yaba, Lagos  |  0803 000 0000  |  adaeze.okafor@email.com  |  linkedin.com/in/adaeze-okafor  |  Portfolio: drive.google.com/…',
       summary='Business Administration graduate with practical experience in customer service, record-keeping and sales from a 6-month bank SIWES placement and a year running an online store. Handled 300+ customer orders with a 4.8/5 rating. Looking to grow as a Customer Service Officer in financial services.',
       skills=['Customer service', 'Microsoft Excel', 'Google Sheets', 'Record-keeping', 'Sales', 'Canva', 'Clear written English', 'Igbo'],
       sections=[
           ('Projects & proof', [
               ('Thrift by Ada · Instagram store (founder)', 'Jan 2025 – Feb 2026', [
                   'Sourced stock and handled 300+ orders and deliveries across Lagos with a 4.8/5 customer rating.',
                   'Built a Google Sheets tracker for stock, orders and profit, cutting weekly admin from 3 hours to 1.',
               ]),
               ('Customer satisfaction study · Final year project', '2025', [
                   'Surveyed 210 bank customers; found long queues drove 62% of complaints and presented 3 fixes to a branch manager.',
               ]),
           ]),
           ('Experience', [
               ('Operations Intern (SIWES) · First Example Bank, Ikeja', 'Jun 2024 – Nov 2024', [
                   'Supported account opening for about 15 customers a day, checking documents against KYC requirements.',
                   'Reorganised the branch filing cabinet by date and account type; retrieval time dropped from minutes to seconds.',
                   'Answered customer enquiries in the banking hall during peak month-end periods.',
               ]),
           ]),
           ('Education', [
               ('B.Sc. Business Administration · University of Lagos', '2025  |  Second Class Upper', []),
           ]),
           ('Certifications & training', [
               'Jobberman Soft Skills Training · 2025',
               'Google Sheets for Business (online course) · 2025 · used to build the store tracker above',
           ]),
           ('Leadership & activities', [
               'Class representative, 180 students: ran the class dues account with monthly reports.',
           ]),
       ])

    if PAID:
        page_break(d)
        cv(d, label='Template 3 · NYSC corps member / just finished NYSC (fictional example)',
           name='Ibrahim Musa',
           contact='Kaduna  |  0806 000 0000  |  ibrahim.musa@email.com  |  linkedin.com/in/ibrahim-musa',
           summary='Mathematics Education graduate finishing NYSC as a secondary school teacher, where I lifted my classes\' mock exam pass rate from 41% to 63%. Organised a CDS literacy project reaching 400 pupils. Looking for a Training or Programme Assistant role.',
           skills=['Training & facilitation', 'Lesson and programme planning', 'Microsoft Excel', 'Data collection', 'Public speaking', 'Hausa', 'English'],
           sections=[
               ('Experience', [
                   ('Mathematics Teacher (NYSC PPA) · Government Secondary School, Kaduna', 'Mar 2025 – Feb 2026', [
                       'Taught 3 SS2 classes (140 students); weekly quizzes raised the mock exam pass rate from 41% to 63%.',
                       'Tracked scores in Excel and shared monthly progress summaries with the principal.',
                   ]),
                   ('CDS Project Lead · Literacy Group, Kaduna North', 'Jun 2025 – Jan 2026', [
                       'Led 12 corps members to run reading clubs in 4 primary schools, reaching 400 pupils.',
                       'Raised ₦350,000 in books and materials from 6 local sponsors.',
                   ]),
               ]),
               ('Education', [('B.Ed. Mathematics Education · Ahmadu Bello University', '2024', [])]),
               ('Certifications', ['Google Project Management (online) · 2025']),
           ])
        page_break(d)
        cv(d, label='Template 4 · Career switcher (fictional example)',
           name='Chinedu Eze',
           contact='Port Harcourt  |  0809 000 0000  |  chinedu.eze@email.com  |  Portfolio: github.com/…',
           summary='Former retail branch supervisor moving into data analysis. 4 years managing stock and sales for a 12-staff store, now applying Excel, SQL and Power BI to business data. Built a sales dashboard that found ₦2.1m in slow-moving stock.',
           skills=['Microsoft Excel (pivot tables, XLOOKUP)', 'SQL', 'Power BI', 'Stock control', 'Team supervision', 'Reporting'],
           sections=[
               ('Data projects', [
                   ('Retail sales dashboard · Personal project', '2026', [
                       'Analysed 18 months of sales (24,000 rows) in Power BI; identified ₦2.1m of slow-moving stock.',
                   ]),
                   ('Inflation explainer · Public data project', '2026', [
                       'Cleaned NBS food price data and built 3 charts explaining which items rose fastest.',
                   ]),
               ]),
               ('Experience', [
                   ('Branch Supervisor · Example Stores, Port Harcourt', '2021 – 2025', [
                       'Supervised 12 staff and weekly stock counts; reduced stock losses by about 30% in a year.',
                       'Built the store\'s first weekly Excel sales report, used by the area manager.',
                   ]),
               ]),
               ('Education & training', [
                   'Google Data Analytics Certificate · 2026',
                   'HND Business Administration · Rivers State Polytechnic · 2020',
               ]),
           ])
        page_break(d)
        cv(d, label='Template 5 · Technical / engineering graduate (fictional example)',
           name='Tolulope Adeyemi',
           contact='Ibadan  |  0810 000 0000  |  tolu.adeyemi@email.com  |  linkedin.com/in/tolu-adeyemi',
           summary='Civil Engineering graduate with site and design experience from a 6-month SIWES placement. Drafted 15 inspection reports in AutoCAD and Excel. Working towards COREN registration. Seeking a Graduate Site Engineer role.',
           skills=['AutoCAD', 'Microsoft Excel', 'Site inspection', 'Quantity take-off', 'Health & safety', 'Technical report writing'],
           sections=[
               ('Experience', [
                   ('Engineering Intern (SIWES) · Example Construction Ltd, Ibadan', 'Jan 2024 – Jun 2024', [
                       'Drafted 15 site inspection reports; supervisor kept my template for later interns.',
                       'Assisted with quantity take-offs for a 2-storey building, checking against drawings.',
                       'Logged daily safety checks for a site with 40 workers.',
                   ]),
               ]),
               ('Projects', [
                   ('Final year project · Drainage design for a flood-prone street', '2025', [
                       'Measured run-off for a 600m street and designed a drain that would carry a 10-year storm.',
                   ]),
               ]),
               ('Education', [('B.Sc. Civil Engineering · University of Ibadan', '2025  |  Second Class Upper', [])]),
           ])
        page_break(d)
        cv(d, label='Template 6 · Admin / customer support (fictional example)',
           name='Blessing Etim',
           contact='Abuja  |  0812 000 0000  |  blessing.etim@email.com',
           summary='Organised, friendly administrator with experience running records and front desk duties from NYSC and church volunteering. Set up a Google Sheets register that cut attendance checks from 40 minutes to 5. Looking for an Admin Assistant or Front Desk role.',
           skills=['Front desk & reception', 'Records management', 'Google Workspace', 'Microsoft Office', 'Scheduling', 'Customer care'],
           sections=[
               ('Experience', [
                   ('Admin Assistant (NYSC PPA) · Example Local Government Office, Abuja', '2025 – 2026', [
                       'Managed visitor log and appointment diary for 3 officials, handling about 30 visitors a day.',
                       'Digitised 5 years of paper records into a searchable spreadsheet.',
                   ]),
                   ('Volunteer Coordinator · Grace Chapel Welfare Team', '2023 – present', [
                       'Coordinate 20 volunteers and a monthly food drive serving 150 families.',
                   ]),
               ]),
               ('Education', [('B.A. English · University of Calabar', '2024', [])]),
           ])

        page_break(d)
        d.add_heading('CV phrase bank: 100 proof lines', level=2)
        para(d, 'Adapt these, then replace the numbers with your own true ones. Every line starts with an action verb.', color=GREY)
        bank = {
            'Customer service & sales': [
                'Served [number] customers a day in a busy banking hall, keeping waiting times under [minutes].',
                'Resolved [number] customer complaints a week, most on the first contact.',
                'Sold [number] units in [time], beating my target by [percent].',
                'Grew repeat customers to [percent] of sales by following up after every order.',
                'Answered [number] WhatsApp and phone enquiries a day for a [type] business.',
                'Kept a [rating]/5 customer rating across [number] orders.',
                'Handled cash and POS payments of up to ₦[amount] a day with zero shortages.',
                'Upsold [product] to [percent] of customers by recommending it at checkout.',
                'Trained [number] new staff on greeting, complaints and closing a sale.',
                'Built a simple customer list of [number] contacts and used it for monthly offers.',
                'Turned [number] walk-in enquiries into paying customers in [time].',
                'Collected feedback from [number] customers and suggested [number] changes that were adopted.',
                'Managed online orders and deliveries across [number] areas of [city].',
                'Recovered ₦[amount] in overdue payments by following up politely and consistently.',
                'Represented [company] at [number] events and fairs, collecting [number] leads.',
                'Explained [product/service] to customers with little banking or tech knowledge.',
                'Handled peak month-end traffic of [number] customers without errors.',
                'Kept customer records accurate and up to date in [tool].',
                'Wrote product descriptions that helped lift online sales by [percent].',
                'Stayed calm with angry customers and turned [number] complaints into repeat buyers.',
            ],
            'Admin & organisation': [
                'Organised [number] files by date and type so any record could be found in seconds.',
                'Digitised [number] years of paper records into a searchable spreadsheet.',
                'Managed the diary and appointments for [number] managers.',
                'Prepared and filed [number] letters, memos and reports a week.',
                'Set up a Google Sheets register that cut [task] from [time] to [time].',
                'Coordinated logistics for a [number]-person event: venue, vendors, programme.',
                'Tracked office supplies and cut monthly stationery costs by [percent].',
                'Took minutes at [number] meetings and followed up on action points.',
                'Processed [number] forms or applications a day accurately.',
                'Handled visitor reception for about [number] visitors a day.',
                'Created a filing guide that new staff still use.',
                'Booked travel and accommodation for [number] staff trips.',
                'Reconciled petty cash of ₦[amount] monthly with full receipts.',
                'Planned and ran a weekly schedule for [number] volunteers.',
                'Managed a WhatsApp group of [number] members with clear rules and updates.',
                'Reduced document errors by creating a checklist used before submission.',
                'Prepared monthly attendance and activity reports for [manager/organisation].',
                'Supported HR with onboarding [number] new staff.',
                'Maintained confidential records in line with company policy.',
                'Arranged [number] interviews, handling invitations and confirmations.',
            ],
            'Data, tech & digital': [
                'Built a [tool] dashboard that showed [insight] from [number] rows of data.',
                'Cleaned and analysed [dataset] to answer [number] business questions.',
                'Automated [task] with Google Forms and Sheets, saving [time] a week.',
                'Built a 1-page website for [business] using [tool]; it now gets [number] visits a month.',
                'Tested [app/website] and logged [number] bugs with clear steps to reproduce.',
                'Wrote SQL queries to pull [information] from a [number]-table database.',
                'Created [number] Canva designs for social media campaigns.',
                'Grew an Instagram page from [number] to [number] followers in [time].',
                'Ran a 2-week content plan that lifted engagement by [percent].',
                'Used Excel pivot tables and XLOOKUP to build a monthly sales report.',
                'Set up and managed live streaming for [number] weekly viewers.',
                'Taught [number] colleagues how to use [tool].',
                'Wrote a step-by-step guide for [process] used by [team].',
                'Collected and entered survey data from [number] respondents.',
                'Built a Python script that [does task] in [time] instead of [time].',
                'Kept [number] devices and accounts updated and secure.',
                'Edited [number] short videos for [platform] with [result].',
                'Compared [number] tools and recommended one that saved ₦[amount].',
                'Presented data findings to [audience] in plain, simple charts.',
                'Earned [certificate] and used it to build [project].',
            ],
            'Leadership & teamwork': [
                'Elected [role] by [number] students; represented them to the department.',
                'Led a team of [number] to deliver [project] on time.',
                'Raised ₦[amount] from [number] sponsors for [cause].',
                'Organised a CDS project reaching [number] people in [community].',
                'Mentored [number] juniors in [subject or skill].',
                'Chaired [number] meetings and kept decisions recorded and followed up.',
                'Settled a disagreement in my project group so we submitted on time.',
                'Started [club/initiative] that grew to [number] members.',
                'Managed a budget of ₦[amount] with monthly reports to members.',
                'Recruited and trained [number] volunteers for [activity].',
                'Represented my school at [competition], finishing [position].',
                'Coordinated [number] people across [number] locations.',
                'Stepped in to lead [activity] when the leader was absent.',
                'Planned a [number]-week programme and tracked attendance.',
                'Introduced [new practice] that the group kept after I left.',
                'Worked with [number] teams to deliver [event].',
                'Built partnerships with [number] local businesses for [project].',
                'Delegated tasks clearly and checked progress weekly.',
                'Collected and acted on feedback from [number] members.',
                'Received [award/recognition] for [achievement].',
            ],
            'Teaching, research & reporting': [
                'Taught [subject] to [number] students; pass rate rose from [percent] to [percent].',
                'Designed [number] lesson plans and weekly assessments.',
                'Surveyed [number] respondents and presented findings to [audience].',
                'Wrote a [number]-page report on [topic] for [organisation].',
                'Summarised [number] research papers into a 2-page brief.',
                'Collected field data on [topic] across [number] sites.',
                'Prepared [number] site or inspection reports.',
                'Presented my final year project to a panel and scored [grade].',
                'Created a revision guide used by [number] students.',
                'Ran [number] workshops on [topic] for [audience].',
                'Measured [process] and suggested [number] improvements.',
                'Kept accurate lab or field records for [number] experiments.',
                'Translated technical information into simple language for [audience].',
                'Interviewed [number] people for [research project].',
                'Compiled monthly progress reports for [supervisor/principal].',
                'Assisted a lecturer with [research task] on [topic].',
                'Built a database of [number] [items] for [project].',
                'Checked [documents/data] for accuracy before submission.',
                'Wrote [number] articles or posts on [topic] reaching [number] readers.',
                'Peer-reviewed classmates\' work and gave structured feedback.',
            ],
        }
        n = 1
        for group, lines in bank.items():
            d.add_heading(group, level=3)
            for line in lines:
                runs(d.add_paragraph(), f'{n}. {line}')
                n += 1

        page_break(d)
        d.add_heading('10 mistakes that get a CV thrown out', level=2)
        for t in [
            'Typos and grammar errors. Read it aloud, then ask someone else to check.',
            'A generic "objective" like "seeking a challenging role in a reputable organisation". Use a profile with proof instead.',
            'Duties instead of results: "Responsible for…" says nothing. Use action + result.',
            'Too long: 4 pages for a first job. Keep it to 1, 2 at most.',
            'An unprofessional email address or a phone number that is switched off.',
            'Fancy designs, columns, tables or photos that ATS software cannot read.',
            'Personal details that are not needed: age, religion, state of origin, marital status.',
            'The same CV for every job. Change the profile and skills for each advert.',
            'Lying or exaggerating. Background checks and interviews catch it.',
            'A wrong file name or format: send "Adaeze Okafor – CV.pdf", not "cv (2) final.docx".',
        ]:
            runs(d.add_paragraph(style='List Number'), t)
    else:
        page_break(d)
        d.add_heading('Want more templates?', level=2)
        para(d, 'The full version includes 4 more CVs (NYSC, career switcher, technical, admin/support), a 100-line CV phrase bank and a checklist of the 10 mistakes that get CVs rejected. Get it at a gift price on Selar: ' + SELAR, color=GREY)

    foot(d)
    d.save(out)


# ---------------------------------------------------------------- LETTERS ---
def letter(d, title, when, body):
    d.add_heading(title, level=2)
    para(d, 'Use when: ' + when, color=GREY, italic=True)
    for line in body:
        if line == '':
            d.add_paragraph()
        else:
            para(d, line)


def build_letters():
    d = new_doc()
    guide_banner(d, 'Cover Letters', '& Emails', 'Ready-to-adapt letters. Replace everything in orange [brackets].', mascot='jump',
                 inside=(['8 letters and emails', 'Follow-ups and thank-you notes', 'LinkedIn and referral messages', '2 bonus scripts: accept or decline an offer'] if PAID else ['The 3-part rule', 'Reply to a job advert', 'Cold email to a company', 'Internship, SIWES or NYSC request'])
                 )
    d.add_heading('The 3-part rule', level=2)
    for t in [
        'Hook: say the role and one strong reason you fit, in the first 2 lines. No "I humbly write to apply…".',
        'Proof: 2 or 3 short examples matched to what the advert asks for.',
        'Close: why this company, then a clear next step. Keep it under 300 words.',
        'Save your best version. For each new job, change only 3 parts: company name, the role, and the proof you lead with.',
        'If you send it by email, paste the letter into the email body and attach your CV as a PDF.',
    ]:
        bullet(d, t)

    page_break(d)
    letter(d, '1. Reply to a job advert', 'you are applying for an advertised role.', [
        'Subject: Application for [Job Title] – [Your Name]',
        '',
        'Dear [Hiring Manager\'s name / Hiring Manager],',
        '',
        'I am applying for the [Job Title] role advertised on [where you saw it]. I recently [strongest proof with a number], and I would like to bring the same [skill] to [Company].',
        '',
        'Your advert asks for [requirement 1], [requirement 2] and [requirement 3]. In my [SIWES / NYSC / project / volunteer role] at [organisation], I [proof for requirement 1]. I also [proof for requirement 2], and I am comfortable with [tool/skill for requirement 3], which I used to [short example].',
        '',
        'I am drawn to [Company] because [specific reason: product, value, recent news]. I would welcome the chance to discuss how I can help your team. My CV is attached, and you can see examples of my work here: [portfolio link].',
        '',
        'Thank you for your time.',
        '',
        'Yours sincerely,',
        '[Your Name]',
        '[Phone]  |  [Email]  |  [LinkedIn]',
    ])
    page_break(d)
    letter(d, '2. Cold email to a company (no advert)', 'you want to work somewhere that has not advertised a role.', [
        'Subject: [Your skill] graduate interested in [team/area] at [Company]',
        '',
        'Dear [Name],',
        '',
        'I follow [Company]\'s work on [specific thing], and I am writing to ask whether you have, or expect to have, any entry-level openings in [team/area].',
        '',
        'I am a [degree] graduate who [proof 1]. Recently I [proof 2], which I think is relevant to [something the company does].',
        '',
        'I have attached my CV. If there is nothing open now, I would be grateful if you could keep it on file or point me to the right person. I would also value 10 minutes of your advice on starting out in [field].',
        '',
        'Thank you,',
        '[Your Name]',
        '[Phone]  |  [Email]  |  [Portfolio link]',
    ])
    page_break(d)
    letter(d, '3. Internship, SIWES or NYSC placement request', 'you need an internship, an IT/SIWES placement or a Place of Primary Assignment.', [
        'Subject: Request for [Internship / SIWES placement / NYSC PPA] – [Your Name], [Course]',
        '',
        'Dear [Name / Head of HR],',
        '',
        'I am a [year/level] [course] student at [institution] (or: a corps member posted to [state], batch [X]) and I am seeking a [length]-[internship / SIWES placement / PPA] from [start date].',
        '',
        'I am particularly interested in [Company] because [reason]. I have already [proof: project, skill, volunteer work], and I am keen to learn [what you want to learn] while contributing to [team/task].',
        '',
        'I can provide my [school letter / NYSC call-up letter] and CV, and I am available for an interview at your convenience.',
        '',
        'Thank you for considering my request.',
        '',
        'Yours faithfully,',
        '[Your Name]',
        '[Phone]  |  [Email]',
    ])

    if PAID:
        page_break(d)
        letter(d, '4. Follow-up after applying', '7 to 10 working days after applying with no reply.', [
            'Subject: Following up – [Job Title] application, [Your Name]',
            '',
            'Dear [Name],',
            '',
            'I applied for the [Job Title] role on [date] and wanted to confirm that my application was received. I remain very interested in the role, especially [one thing about it].',
            '',
            'Since applying, I have [new small proof, if any]. I have attached my CV again for convenience.',
            '',
            'Thank you, and I look forward to hearing from you.',
            '[Your Name]',
        ])
        letter(d, '5. Thank-you after an interview', 'within 24 hours of any interview.', [
            'Subject: Thank you – [Job Title] interview',
            '',
            'Dear [Interviewer\'s name],',
            '',
            'Thank you for speaking with me today about the [Job Title] role. I enjoyed learning about [something specific they said].',
            '',
            'Our conversation confirmed my interest. I am especially excited about [part of the role], and I am confident my experience with [proof] would help the team [goal they mentioned].',
            '',
            'Please let me know if you need anything else from me.',
            '',
            'Best regards,',
            '[Your Name]',
        ])
        page_break(d)
        letter(d, '6. Follow-up after an interview', 'when the date they gave for a decision has passed.', [
            'Subject: [Job Title] – update request',
            '',
            'Dear [Name],',
            '',
            'I hope you are well. I interviewed for the [Job Title] role on [date] and wanted to ask whether there is an update on the next steps.',
            '',
            'I am still very keen on the role and happy to provide anything else you need.',
            '',
            'Thank you,',
            '[Your Name]',
        ])
        letter(d, '7. LinkedIn connection note (under 300 characters)', 'connecting with someone you don\'t know.', [
            'Hi [Name], I\'m a [school/course] graduate starting out in [field]. I enjoyed your post on [topic] and would love to connect and learn from your journey.',
            '',
            'Alternative (recruiter): Hi [Name], I\'m an entry-level [role] with experience in [skill/proof]. I\'d love to connect in case [Company] has openings in [area].',
        ])
        page_break(d)
        letter(d, '8. Asking someone you know for a referral', 'a friend, alumnus or family contact works at the company.', [
            'Hi [Name],',
            '',
            'I hope you\'re doing well. I saw that [Company] is hiring a [Job Title] ([link]). I\'m very interested, and I think my experience with [proof 1] and [proof 2] fits what they\'re looking for.',
            '',
            'Would you be comfortable referring me, or telling me who the hiring manager is? I\'ve attached my CV and a short note you can forward, so it takes you less than a minute.',
            '',
            'No pressure at all if it\'s not possible. Thank you either way!',
            '[Your Name]',
            '',
            'Note to forward: "[Your Name] is a [degree] graduate who [proof]. [He/She/They] is applying for the [Job Title] role and would be a strong fit because [reason]."',
        ])
        d.add_heading('Bonus scripts: accepting or declining an offer', level=2)
        para(d, 'Accept: "Thank you for the offer of [Job Title]. I am delighted to accept and confirm my start date of [date]. Please let me know what you need from me before then."')
        para(d, 'Decline: "Thank you for the offer of [Job Title]. After careful thought, I have decided to accept another role that fits my current goals. I really appreciated meeting the team and hope our paths cross again."')
    else:
        page_break(d)
        d.add_heading('Want 5 more letters and 2 offer scripts?', level=2)
        para(d, 'The full version adds 5 letters (follow-up after applying, thank-you after an interview, follow-up after an interview, a LinkedIn connection note and a referral request) plus 2 scripts for accepting or declining an offer. Get it at a gift price on Selar: ' + SELAR, color=GREY)

    foot(d)
    d.save(out)


def foot(d):
    d.add_paragraph()
    para(d, '© ' + str(CONFIG['copyrightYear']) + ' UP, a product by Outsidee Solutions. For your personal use. Please do not resell or share this file. Example people and companies are fictional.', size=8, color=GREY)


name = out.lower()
if 'cv' in name.split('\\')[-1].split('/')[-1]:
    build_cvs()
elif 'cover' in name:
    build_letters()
else:
    raise SystemExit(f'cannot tell which document to build from {out!r}')
