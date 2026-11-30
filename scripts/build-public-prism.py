from pathlib import Path
from html import escape
import json
import sys

out = Path(__file__).resolve().parents[1] / 'public'

def write(path, content):
    if '--check' in sys.argv:
        if path.read_text() != content:
            raise SystemExit(f'Stale generated public page: {path}')
    else:
        path.parent.mkdir(exist_ok=True)
        path.write_text(content)
def t(tag, ar, en, attr=''):
    attrs = f' {attr}' if attr else ''
    if tag == 'title':
        return f'<title data-ar="{escape(ar, quote=True)}" data-en="{escape(en, quote=True)}">{escape(ar)}</title>'
    return (f'<{tag}{attrs}><span class="locale-ar">{escape(ar)}</span>'
            f'<span class="locale-en">{escape(en)}</span></{tag}>')

glyphs = {
    'home': 'M3 10l9-7 9 7M5 9v11h14V9M10 20v-6h4v6',
    'compass': 'M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20ZM16 8l-2 6-6 2 2-6 6-2Z',
    'grid': 'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
    'route': 'M5 6h14M5 12h10m-10 6h6M3 6h.01M3 12h.01M3 18h.01',
    'graduate': 'M2 10l10-5 10 5-10 5-10-5ZM6 12v5l6 3 6-3v-5m4-2v7',
    'user': 'M16 8a4 4 0 1 1-8 0 4 4 0 0 1 8 0ZM4 21v-2a5 5 0 0 1 5-5h6a5 5 0 0 1 5 5v2',
    'phone': 'M7 2h10a2 2 0 0 1 2 2v16a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2Zm4 16h2',
    'desktop': 'M3 4h18v12H3zM12 16v4M8 20h8',
    'download': 'M12 3v12m-4-4 4 4 4-4M4 16v4h16v-4',
    'help': 'M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20ZM9 9a3 3 0 0 1 6 0c0 2-3 2-3 4m0 4h.01',
    'chat': 'M3 4h18v13H9l-6 4V4Zm5 5h8m-8 4h5',
    'enter': 'M15 4h5v16h-5m-12-8h12m-4-4 4 4-4 4',
    'book': 'M3 5h6a3 3 0 0 1 3 3v12a4 4 0 0 0-3-1H3V5Zm18 0h-6a3 3 0 0 0-3 3v12a4 4 0 0 1 3-1h6V5Z',
    'search': 'M16 10a6 6 0 1 1-12 0 6 6 0 0 1 12 0Zm-2 4 6 6',
    'play': 'M4 5h16v14H4zM10 9l5 3-5 3V9Z',
    'file': 'M6 3h8l4 4v14H6zM14 3v5h4m-9 4h6m-6 4h6',
    'chart': 'M4 4v16h16M8 16v-4m4 4V8m4 8V5',
    'studio': 'M3 6h18v13H3zM8 6V3h8v3m-13 5h18',
    'key': 'M15 4a5 5 0 1 1-4 8L4 19H2v-3l7-7a5 5 0 0 1 6-5Zm1 4h.01',
    'shield': 'M12 3l8 3v6c0 4-4 7-8 9-4-2-8-5-8-9V6l8-3Zm-3 9 2 2 4-4',
    'lock': 'M5 10h14v11H5zM8 10V7a4 4 0 0 1 8 0v3m-4 5v2',
    'arrow': 'M5 12h14m-5-5 5 5-5 5',
    'chevron': 'm6 9 6 6 6-6',
    'check': 'm5 12 4 4L19 6',
    'external': 'M13 4h7v7m0-7-9 9m8 0v7H4V5h7',
    'menu': 'M4 7h16M4 12h16M4 17h16',
    'close': 'm6 6 12 12M18 6 6 18',
}
def svg(name, cls=''):
    extra = f' class="{cls}"' if cls else ''
    return f'<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"{extra}><path d="{glyphs[name]}"/></svg>'
def button(ar,en,attr='',glyph=None):
    return f'<button type="button" {attr}>'+ (svg(glyph) if glyph else '') + t('span',ar,en) + '</button>'
def link(href,ar,en,cls='',glyph=None,attr=''):
    style = f' class="{cls}"' if cls else ''
    return f'<a href="{escape(href, quote=True)}"{style} {attr}>'+(svg(glyph) if glyph else '')+t('span',ar,en)+'</a>'
def label(ar,en):
    return f'aria-label="{ar}" data-ar-label="{ar}" data-en-label="{en}"'
def group(id,ar,en,summary=''):
    return f'<div class="section-head">{t("h2",ar,en,f"id={id}")}{summary}</div>'
title = ('فارموسيا | منصة التعليم الجامعي','Pharmosia | University learning platform')
description = ('منصة تعليمية جامعية تجمع الطلاب والأساتذة والمحاضرات والملفات الدراسية.','Explore Pharmosia, a university learning platform connecting students, instructors and course resources.')
icon = '<img src="/site/icon-192.png" alt="" width="40" height="40">'
brand = f'<a class="brand" href="/" aria-label="Pharmosia">{icon}{t("strong","فارموسيا","Pharmosia")}</a>'
explore_links = [
    ('/#explore','استكشف فارموسيا','Explore Pharmosia','compass'),
    ('/#ecosystem','التخصصات','Disciplines','grid'),
    ('/#how','كيف تعمل','How it works','route'),
]
user_links = [('/#students','الطلاب','Students','graduate'),('/#instructors','الأساتذة','Instructors','studio')]
resource_links = [('/#install','التثبيت','Install','download'),('/#policies','المساعدة','Help','help'),('/contact/','التواصل والدعم','Contact & support','chat')]
navlinks = ''.join(link(href,ar,en) for href,ar,en,_ in explore_links + resource_links[:2])
app = link('/app/','افتح التطبيق','Open app','btn secondary','enter')
def nav_group(ar,en,links):
    return '<div class="menu-group">'+t('p',ar,en)+''.join(link(*item[:3],glyph=item[3]) for item in links)+'</div>'
menu_groups = (
    nav_group('استكشف','Explore',[('/','الرئيسية','Home','home')]+explore_links)
    +nav_group('المستخدمون','For users',user_links)
    +nav_group('الموارد','Resources',resource_links)
)
header = f'''
  {link("#main","انتقل إلى المحتوى","Skip to content","skip")}
  <header class="top wrap">
    <div class="bar glass">
      {brand}
      <nav class="nav" {label("التنقل الرئيسي","Primary navigation")}>{navlinks}</nav>
      <div class="preferences">
        {button("EN","ع","id=language class=control")}
        <button id="appearance" class="control" type="button" aria-label="تبديل المظهر">
          <svg viewBox="0 0 24 24" aria-hidden="true" class="moon"><path d="M21 13a9 9 0 1 1-10-10 7.2 7.2 0 0 0 10 10Z"/></svg>
          <svg viewBox="0 0 24 24" aria-hidden="true" class="sun"><circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.4 1.4m11.2 11.2L19 19M5 19l1.4-1.4M17.6 6.4 19 5"/></svg>
        </button>
        <button id="menu-toggle" class="control" type="button" aria-haspopup="dialog" aria-controls="mobile-menu" aria-expanded="false" {label("افتح القائمة","Open menu")}>{svg("menu")}</button>
      </div>
    </div>
  </header>
  <dialog id="mobile-menu" class="menu glass" {label("التنقل الرئيسي","Primary navigation")}>
    <div class="menu-top">{t("strong","التنقل","Navigation")}<div class="preferences">{button("EN","ع",'class="control" data-menu-language')}{button("المظهر","Theme",'class="control" data-menu-theme')}{button("إغلاق","Close",'class="control" data-menu-close', "close")}</div></div>
    <nav class="menu-links" {label("أقسام الموقع","Website sections")}>{menu_groups}</nav>
    <div class="menu-action">{app}</div>
  </dialog>'''
official = json.loads((Path(__file__).parents[1] / 'config/pharmosia-official-links.json').read_text())
platform_icons = {
    'telegram': '<path d="M20.8 4.9 3.1 11.7c-1.2.5-1.2 1.2-.2 1.5l4.5 1.4 1.7 5.2c.2.6.1.9.8.9.5 0 .7-.2 1-.5l2.2-2.1 4.6 3.4c.8.4 1.4.2 1.6-.8l3-14.4c.3-1.2-.5-1.7-1.5-1.4ZM9.2 14.3l10-6.3c.5-.3.9-.1.5.3l-8.3 7.5-.3 3-1.9-4.5Z" fill="currentColor" stroke="none"/>',
    'instagram': '<rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><path d="M17.5 6.5h.01" stroke-width="2.8"/>',
    'youtube': '<path d="M3.7 6.2C5.2 5 18.8 5 20.3 6.2c1.4 1.2 1.4 10.4 0 11.6C18.8 19 5.2 19 3.7 17.8c-1.4-1.2-1.4-10.4 0-11.6Z"/><path d="m10 9 5 3-5 3Z" fill="currentColor" stroke="none"/>',
}
def socials(keys=None):
    items = []
    for key, account in official.items():
        if keys is not None and key not in keys:
            continue
        markup = platform_icons[account['platform']]
        icon = f'<svg viewBox="0 0 24 24" aria-hidden="true">{markup}</svg>'
        name = t('span', account['ar'], account['en'])
        items.append(f'<li><a data-social="{key}" href="{account["url"]}"><span class="social-icon">{icon}</span><span>{name}<bdi>{account["username"]}</bdi></span>{svg("external","social-arrow")}</a></li>')
    return '<ul class="socials">' + ''.join(items) + '</ul>'
official_routes=[
    ('about','عن فارموسيا','About'),('help','المساعدة','Help'),('install','التثبيت','Install'),
    ('privacy','الخصوصية','Privacy'),('terms','الشروط','Terms'),('subscriptions','التفعيل والاشتراكات','Activation & subscriptions'),
    ('instructor-policy','سياسة الأساتذة','Instructor policy'),('content-policy','حقوق المحتوى','Content rights'),
    ('contact','التواصل','Contact'),('accessibility','إمكانية الوصول','Accessibility'),
]
legal_links = [('/'+key+'/',ar,en,'file') for key,ar,en in official_routes if key in ('privacy','terms','subscriptions','instructor-policy','content-policy')]
footer_groups = (
    nav_group('المنصة','Platform',explore_links[:2]+user_links+resource_links[:1])
    +nav_group('المساعدة والدعم','Help & support',[
        ('/help/','مركز المساعدة','Help center','help'),
        ('/help/#code-help','مساعدة التفعيل','Activation help','key'),
        ('/accessibility/','إمكانية الوصول','Accessibility','user'),
        ('/contact/','التواصل','Contact','chat'),
    ])
    +nav_group('السياسات','Legal',legal_links)
)
footer = f'''
  <footer class="wrap foot">
    <div class="foot-top"><div class="foot-brand">{brand}{t("p","منصة للتعليم الجامعي.","A platform for university learning.")}{link("/about/","عن فارموسيا","About Pharmosia","text-link","arrow")}</div>
      <nav class="foot-links" {label("صفحات فارموسيا","Pharmosia pages")}>{footer_groups}</nav>
    </div>
    {t("h2","حساباتنا الرسمية","Official community","class=foot-community")}{socials()}
    <div class="foot-base"><span>© <time id="copyright-year">2026</time> Pharmosia | فارموسيا</span>{button("استعادة إعدادات الجهاز","Use device settings","id=device-defaults hidden","route")}</div>
  </footer>'''
def layout(content, page_title=title, desc=description):
    ar,en=page_title
    def localized_meta(attribute, key, values):
        arabic, english = (escape(value, quote=True) for value in values)
        return f'<meta {attribute}="{key}" content="{arabic}" data-ar-content="{arabic}" data-en-content="{english}">'
    markup = f'''<!doctype html>
<!-- Generated by scripts/build-public-prism.py. -->
<html lang="ar" dir="rtl" data-theme="system">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
  <meta name="color-scheme" content="light dark">
  <meta name="theme-color" media="(prefers-color-scheme: light)" content="#F5F7FC">
  <meta name="theme-color" media="(prefers-color-scheme: dark)" content="#080E1D">
  <meta name="robots" content="noindex, nofollow">
  {localized_meta("name", "description", desc)}
  <meta property="og:type" content="website">
  <meta property="og:site_name" content="Pharmosia | فارموسيا">
  {localized_meta("property", "og:title", page_title)}
  {localized_meta("property", "og:description", desc)}
  {localized_meta("property", "og:locale", ("ar_IQ", "en_US"))}
  <meta property="og:image" content="/site/social-preview.webp">
  <meta property="og:image:width" content="1200">
  <meta property="og:image:height" content="630">
  {localized_meta("property", "og:image:alt", ("هوية فارموسيا للتعليم الجامعي", "Pharmosia university learning brand"))}
  <meta name="twitter:card" content="summary_large_image">
  {t("title",ar,en)}
  <link rel="icon" href="/site/icon-64.png" type="image/png">
  <link rel="apple-touch-icon" href="/site/icon-180.png">
  <link rel="manifest" href="/manifest.webmanifest">
  <script src="/site/preferences.js"></script>
  <link rel="stylesheet" href="/app/fonts.css">
  <link rel="stylesheet" href="/site.css">
  <script src="/app.js" type="module"></script>
</head>
<body>
  {header}
  <main id="main"{' tabindex="-1"'}>
    {content}
  </main>
  {footer}
</body>
</html>
'''
    return '\n'.join(line.rstrip() for line in markup.split('\n'))

topics = [
 ('courses','الكورسات','Courses','استكشف الكورسات','Explore courses','يظهر المحتوى المنشور بحسب التخصص.','Published courses appear by discipline.',[('التخصصات الجامعية','University disciplines'),('الكورسات المنشورة','Published courses'),('تفاصيل المقرر','Course details')]),
 ('disciplines','التخصصات','Disciplines','ابدأ من تخصصك','Start with your discipline','تظهر التخصصات عند نشر كورسات فيها.','Disciplines appear as courses are published.',[('اختر تخصصًا','Choose a discipline'),('تصفح الكورسات','Browse courses'),('افتح تفاصيل المقرر','View course details')]),
 ('course','صفحة الكورس','Course page','راجع تفاصيل المقرر','Review a course','تعرف على المنهج والمحاضرات وطريقة التفعيل.','See the syllabus, lessons and activation guidance.',[('نظرة عامة','Overview'),('المنهج','Syllabus'),('طريقة التفعيل','Activation')]),
 ('teacher','الأستاذ','Instructor','تعرّف على الأستاذ','Meet the instructor','استعرض معلومات الأستاذ والمقررات التي ينشرها.','Explore instructor information and published courses.',[('نبذة تعريفية','Profile'),('التخصص','Discipline'),('المقررات المنشورة','Published courses')]),
 ('study','المحاضرات','Lectures','تابع المحاضرة','Follow the lecture','تُعرض المحاضرات المصرح بها من صفحة الدرس.','Authorized lectures open from the lesson page.',[('عنوان المحاضرة','Lecture title'),('المحاضرة التالية','Next lecture'),('ملفات الدرس','Lesson resources')]),
 ('files','الملفات','Files','ارجع إلى ملفات الدرس','Find lesson resources','يمكن الوصول إلى الملفات المرتبطة بالمحاضرة بحسب الصلاحية.','Lesson resources are shown according to your access.',[('ملاحظات المحاضرة','Lecture notes'),('المراجع','References'),('المرفقات','Attachments')]),
 ('progress','التقدم','Progress','نظّم خطتك الدراسية','Organize your study','اطّلع على تصور لما يمكن أن تبدو عليه متابعة المحاضرات.','See an example of how lesson progress could be presented.',[('المنهج','Syllabus'),('المحاضرات المكتملة','Completed lessons'),('تابع الدراسة','Continue studying')]),
 ('instructor','مساحة الأستاذ','Workspace','جهّز كورسك للمراجعة','Prepare a course for review','تبدأ الرحلة بطلب الأستاذ ثم الاعتماد والتفعيل.','The instructor journey starts with an application, review and activation.',[('طلب الانضمام','Application'),('ترخيص الأستاذ','Instructor license'),('إدارة الكورس','Course management')]),
 ('codes','أكواد التفعيل','Activation codes','فعّل الوصول','Activate access','يُدخل الطالب الكود في حسابه وفق تعليمات المقرر.','Students redeem a code from their own account according to course instructions.',[('حساب الطالب','Student account'),('كود المقرر','Course code'),('صلاحية الوصول','Access period')]),
]
def tile(ar,en,ar2,en2,cls='',glyph='book'):
    return '<article class="tile '+cls+'"><span class="feature-icon">'+svg(glyph)+'</span>'+t('h3',ar,en)+t('p',ar2,en2)+'</article>'
topic_icons = dict(zip((topic[0] for topic in topics), ('search','grid','book','user','play','file','chart','studio','key')))
def feature_rows(rows, symbols, cls=''):
    return '<ul class="feature-rows '+cls+'">'+''.join(f'<li>{svg(symbol)}{t("span",*row)}</li>' for row,symbol in zip(rows,symbols))+'</ul>'
def preview_canvas(key, title, rows):
    symbol = topic_icons[key]
    heading = '<div class="canvas-heading">'+svg(symbol)+t('strong',*title)+'</div>'
    if key == 'courses':
        body = '<div class="mock-search">'+svg('search')+t('span','ابحث عن مقرر','Find a course')+'</div>'+feature_rows(rows,('grid','book','arrow'),'canvas-cards')
    elif key == 'disciplines':
        body = feature_rows(rows,('graduate','search','book'),'canvas-grid')
    elif key == 'course':
        body = '<div class="canvas-cover">'+svg('book')+'</div>'+feature_rows(rows,('route','file','key'),'canvas-pills')
    elif key == 'teacher':
        body = '<div class="canvas-profile">'+svg('user')+t('strong','ملف الأستاذ','Instructor profile')+'</div>'+feature_rows(rows,('user','graduate','book'))
    elif key == 'study':
        body = '<div class="canvas-player">'+svg('play')+'<i aria-hidden="true"></i></div>'+feature_rows(rows[1:],('play','file'),'canvas-pills')
    elif key == 'files':
        body = feature_rows(rows,('file','book','download'),'canvas-files')
    elif key == 'progress':
        body = '<div class="canvas-bars" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></div>'+feature_rows(rows,('route','check','play'),'canvas-pills')
    elif key == 'instructor':
        body = feature_rows(rows,('user','shield','studio'),'canvas-studio')
    else:
        body = '<div class="canvas-code" aria-hidden="true"><i></i><i></i><i></i><i></i></div>'+feature_rows(rows,('user','key','lock'),'canvas-pills')
    return f'<div class="product-canvas canvas-{key}">{heading}{body}</div>'
hero=f'''
  <section class="wrap hero" aria-labelledby="hero-title">
    <div class="hero-copy">
      <p class="overline">{t("span","التعليم الجامعي","University education")}</p>
      <h1 id="hero-title">{t("span","المعرفة بلا حدود.","Knowledge without limits.")} {t("span","مستقبلك يبدأ هنا.","Your academic journey, reimagined.","class=hero-accent")}</h1>
      {t("p","منصة تجمع الطلاب والأساتذة والمحتوى الجامعي ضمن تجربة تعليمية واحدة، صُممت لتواكب طموحك.","A connected learning experience that brings students, instructors and university education together.","class=intro")}
    </div>
    <figure class="hero-art">
      <div class="device-stage">
        <div class="device-orbit" aria-hidden="true"></div>
        <div class="device-main glass">
          <div class="mock-top">{icon}<b>Pharmosia</b></div>
          <div class="hero-screen">{svg("graduate")}{t("strong","مساحتي الدراسية","My learning space")}</div>
          {feature_rows([("المقررات","Courses"),("الملفات","Resources")],("book","file"),"hero-screen-tools")}
        </div>
        <div class="device-mini glass">{t("span","المحاضرة","Lecture","class=mini-label")}<div class="mini-screen" aria-hidden="true"><svg viewBox="0 0 16 16"><path d="M4 2.5 13 8l-9 5.5Z" fill="currentColor" stroke="none"/></svg></div>{t("strong","ملفات الدرس","Lesson resources")}</div>
      </div>
      {t("figcaption","تصور توضيحي لواجهة التعلّم","Illustration of the learning interface")}
    </figure>
    <div class="hero-actions">
      <div class="actions">{link("#install","ثبّت فارموسيا","Install Pharmosia","btn primary","download",'id="install-app" data-install')}{link("#explore","استكشف المنصة","Explore the platform","btn secondary","compass")}{link("/app/","افتح التطبيق","Open app","text-link","enter")}</div>
      <div class="availability">{svg("lock")}<div>{t("strong","التسجيل العام مغلق","Public registration closed")}{t("p","الدخول للحسابات المعتمدة.","Access for approved accounts.")}</div>{link("/help/#account-help","التفاصيل","Details","text-link","help")}</div>
    </div>
  </section>'''
tabs=''.join(button(ar,en,f'id="preview-{i}" role="tab" aria-controls="panel-{i}" aria-selected="{str(n==0).lower()}" tabindex="{0 if n==0 else -1}"',topic_icons[i]) for n,(i,ar,en,*_) in enumerate(topics))
panels=''.join(f'<div class="preview-panel" id="panel-{i}" role="tabpanel" tabindex="0" aria-labelledby="preview-{i}"'+(' hidden' if n else '')+'><div class="preview-copy">'+t('h3',a,e)+t('p',p,q)+'</div>'+preview_canvas(i,(a,e),rows)+'</div>' for n,(i,ar,en,a,e,p,q,rows) in enumerate(topics))
show=f'''
  <section class="wrap section" id="explore" aria-labelledby="explore-title">
    {group("explore-title","جولة داخل فارموسيا","Inside Pharmosia",t("p","تصفّح أمثلة توضيحية لمساحات التعلّم والتدريس.","Browse illustrative examples of the learning and teaching spaces."))}
    <div class="showcase glass" data-tabs data-swipe>
      <div class="preview-controls" role="tablist" {label("معاينات التطبيق","App previews")}>{tabs}</div>
      {panels}
      <div class="preview-actions">
        {button("السابق","Previous",'class="btn secondary" data-tab-step="-1"',"arrow")}
        <span class="preview-index" data-tab-index aria-hidden="true">1 / 9</span>
        {button("التالي","Next",'class="btn secondary" data-tab-step="1"',"arrow")}
      </div>
    </div>
  </section>'''
ecosystem=f'''
  <section class="wrap section" id="ecosystem" aria-labelledby="ecosystem-title">
    {group("ecosystem-title","مكان لتخصصك الجامعي","Room for your discipline",t("p","يظهر كل تخصص في دليل التطبيق عند نشر كورسات فيه.","Each discipline appears in the app catalog as its courses are published."))}
    <div class="bento">
      <article class="tile bento-feature">
        <div class="academic-mark">{svg("graduate")}</div>
        {t("h3","دليل التخصصات والكورسات","Course and discipline catalog")}
        {t("p","عرض الكورسات المتاحة يتطلب حسابًا. افتح التطبيق لتصفح ما نُشر لحسابك.","Sign in to browse the courses available to your account.")}
        <div class="catalog-state">{svg("lock")}{t("span","دليل الكورسات داخل التطبيق","Catalog available in the app")}</div>{app}
      </article>
      {tile("الكورسات المنشورة","Published courses","تتوسع القائمة مع اعتماد الأساتذة ونشر مقرراتهم.","The catalog grows as instructors are approved and courses are published.","bento-violet")}
      {tile("محاضرات وملفات","Lectures and resources","تجد المحاضرات وملفاتها ضمن صفحة الدرس عندما تتاح لك.","Find lectures and their files together when you have access.","bento-gold","file")}
    </div>
  </section>'''
students=f'''
  <section class="wrap section role-split" id="students" aria-labelledby="students-title">
    <div class="role-copy">
      {t("p","للطلاب","For students","class=overline")}
      {group("students-title","من اختيار الكورس إلى آخر محاضرة","From your first course to the final lecture",t("p","راجع تفاصيل المقرر، فعّل وصولك بالكود، وارجع إلى المحاضرات والملفات من حسابك.","Review course details, redeem your access code and return to lessons and files from your account."))}
      <div class="actions">{link("/app/?view=signup","مسار الطالب","Student entry","btn primary","graduate")}{link("/help/#code-help","مساعدة أكواد التفعيل","Activation code help","btn secondary","key")}</div>
    </div>
    <div class="role-visual student-visual">
      <div class="product-canvas student-path"><div class="canvas-heading">{svg("graduate")}{t("strong","خطة الدراسة","Study plan")}</div>
        {feature_rows([("استكشف المقرر","Explore the course"),("فعّل الوصول","Activate access"),("ارجع إلى المحاضرة","Return to a lesson")],("search","key","play"),"role-path")}
      </div>
    </div>
  </section>'''
instructors=f'''
  <section class="wrap section role-split" id="instructors" aria-labelledby="instructors-title">
    <div class="role-copy">
      {t("p","للأساتذة","For instructors","class=overline")}
      {group("instructors-title","أنشئ تجربتك التعليمية الخاصة","Build your own teaching experience",t("p","ابدأ بطلب الانضمام. بعد المراجعة وتفعيل الحساب، جهّز الكورس وأرسله للمراجعة قبل النشر.","Start with an application. After approval and activation, prepare your course and submit it for publication review."))}
      <div class="actions">{link("/app/?view=signup&role=doctor","مسار الأستاذ","Instructor entry","btn primary","studio")}{link("/instructor-policy/","متطلبات الانضمام","Instructor requirements","btn secondary","file")}</div>
    </div>
    <div class="role-visual instructor-visual">
      <div class="product-canvas studio-path"><div class="canvas-heading">{svg("studio")}{t("strong","مساحة الأستاذ","Instructor workspace")}</div>
        {feature_rows([("طلب ومراجعة المؤهلات","Application and qualification review"),("إعداد المحتوى","Prepare materials"),("إرسال للمراجعة قبل النشر","Submit for publication review")],("shield","file","check"),"role-path")}
      </div>
    </div>
  </section>'''
journeys=[('student','الطالب','Student',[('استكشف المنصة','Explore the platform'),('افتح التطبيق أو ثبّته','Open or install the app'),('أنشئ حسابًا عند فتح التسجيل','Create an account when registration opens'),('اختر الكورس','Choose a course'),('فعّل وصولك بالكود','Redeem your access code'),('ابدأ الدراسة','Start learning')]),('teacher','الأستاذ','Instructor',[('افتح مسار الانضمام','Open the instructor entry'),('استكمل معلومات الطلب','Complete your application'),('انتظر قرار المراجعة','Wait for a review decision'),('فعّل حساب الأستاذ','Activate the instructor account'),('جهّز الكورس للمراجعة','Prepare the course for review'),('أدر المحتوى ووصول الطلاب','Manage content and student access')])]
journey=f'<section class="wrap section" id="how" aria-labelledby="how-title">{group("how-title","كيف تبدأ؟","How do you get started?")}<div class="journey glass" data-tabs><div class="preview-controls" role="tablist" {label("مسارات الاستخدام","User journeys")}>'
for n,(i,a,e,s) in enumerate(journeys):
    journey+=button(a,e,f'id="journey-{i}" role="tab" aria-controls="journey-panel-{i}" aria-selected="{str(not n).lower()}" tabindex="{0 if not n else -1}"')
journey+='</div>'
for n,(i,a,e,s) in enumerate(journeys):
    symbols = ('compass','download','user','book','key','play') if n == 0 else ('studio','file','shield','key','book','grid')
    journey+=f'<div id="journey-panel-{i}" role="tabpanel" tabindex="0" aria-labelledby="journey-{i}"'+(' hidden' if n else '')+'><ol class="steps">'+''.join(f'<li>{svg(symbol)}{t("span",*step)}</li>' for step,symbol in zip(s,symbols))+'</ol></div>'
journey+='</div></section>'
trust=f'''
  <section class="wrap section" id="trust" aria-labelledby="trust-title">
    {group("trust-title","وصول واضح إلى حسابك ومحتواك","Clear access to your account and content")}
    <div class="trust-grid">
      {tile("الدخول والخصوصية","Sign-in and privacy","يستخدم التطبيق Google للدخول وتُدار الجلسة بملفات ارتباط.","The app uses Google sign-in and cookies to manage sessions.","","shield")}
      {tile("الوصول إلى المقررات","Course access","يُحدّد الوصول بحسب الحساب وصلاحية التفعيل. احتفظ بالكود لنفسك.","Access depends on your account and activation. Keep your codes private.","","key")}
      {tile("مراجعة المحتوى","Content review","تُراجع طلبات الأساتذة والكورسات. تواصل مع الدعم بشأن حقوق المحتوى.","Instructor applications and courses go through review. Contact support with content-rights concerns.","","file")}
    </div>
    <div class="actions">{link("/privacy/","الخصوصية","Privacy","btn secondary","lock")}{link("/content-policy/","حقوق المحتوى","Content rights","btn secondary","shield")}{link("/contact/","الدعم","Support","text-link","chat")}</div>
  </section>'''
device_steps = {
    'android': [('افتح الموقع في Chrome.','Open this site in Chrome.'),('من القائمة اختر تثبيت التطبيق عند توفره.','Choose Install app from the menu if available.')],
    'ios': [('افتح الموقع في Safari.','Open the site in Safari.'),('اختر المشاركة ثم إضافة إلى الشاشة الرئيسية.','Choose Share, then Add to Home Screen.')],
    'ipad': [('افتح الموقع في Safari على iPad.','Open the site in Safari on your iPad.'),('اختر المشاركة ثم إضافة إلى الشاشة الرئيسية.','Choose Share, then Add to Home Screen.')],
    'windows': [('افتح الموقع في Edge أو Chrome.','Open the site in Edge or Chrome.'),('ابحث عن التثبيت في شريط العنوان أو قائمة المتصفح.','Look for Install in the address bar or browser menu.')],
    'desktop': [('افتح الموقع في متصفح جهازك.','Open the site in your desktop browser.'),('ابحث عن تثبيت التطبيق أو إضافة إلى Dock في Safari عند توفره.','Look for Install app or Add to Dock in Safari, where available.')],
    'telegram': [('اختر فتح في المتصفح من قائمة Telegram.','Choose Open in browser from the Telegram menu.'),('اتبع خطوات المتصفح الخاص بجهازك.','Follow the instructions for your device browser.')],
}
def dropdown(ident, ar, en, items, selected):
    options = ''.join(f'<option value="{i}" data-ar="{escape(a,quote=True)}" data-en="{escape(e,quote=True)}"'+(' selected' if i==selected else '')+f'>{escape(a)}</option>' for i,a,e,_ in items)
    choices = ''.join(f'<button type="button" role="option" tabindex="-1" data-value="{i}" aria-selected="{str(i==selected).lower()}">{svg(symbol)}{t("span",a,e,"class=option-label")}{svg("check","option-check")}</button>' for i,a,e,symbol in items)
    origin = next(x for x in items if x[0]==selected)
    return f'''<div class="picker" data-picker>
      {t("label",ar,en,f'id="{ident}-label" for="{ident}"')}
      <select id="{ident}">{options}</select>
      <button type="button" class="control picker-trigger" id="{ident}-trigger" aria-haspopup="listbox" aria-expanded="false" aria-controls="{ident}-choices" aria-labelledby="{ident}-label {ident}-value" hidden>
        <span class="picker-icon">{svg(origin[3])}</span>{t("span",origin[1],origin[2],f'id="{ident}-value"')}{svg("chevron","picker-chevron")}
      </button>
      <div id="{ident}-choices" class="picker-options" role="listbox" aria-labelledby="{ident}-label" hidden>{choices}</div>
    </div>'''
devices = [('android','Android','Android','phone'),('ios','iPhone','iPhone','phone'),('ipad','iPad','iPad','phone'),
           ('windows','Windows','Windows','desktop'),('desktop','الكمبيوتر','Desktop','desktop'),('telegram','متصفح Telegram','Telegram browser','chat')]
hints = ''.join(f'<div data-device="{i}"'+(' hidden' if i!='desktop' else '')+'>'+feature_rows(device_steps[i],(symbol,'download'),'installation-steps')+'</div>' for i,_,_,symbol in devices)
install=f'''
  <section class="wrap section" id="install" aria-labelledby="install-title">
    <div class="install-panel glass">
      <div class="install-brand" aria-hidden="true"><div class="install-device-art"><img src="/site/icon-180.png" alt="" width="180" height="180" loading="lazy"><b>Pharmosia</b><span>{svg("phone")}{svg("desktop")}</span></div></div>
      <div class="install-copy">
        {group("install-title","فارموسيا على شاشتك الرئيسية","Pharmosia on your home screen")}
        {dropdown("install-device","خطوات التثبيت حسب الجهاز","Install instructions by device",devices,"desktop")}
        <div class="device-help" aria-live="polite">{hints}</div>
        {t("p","تعذّر فتح نافذة التثبيت. اتبع الخطوات الموضحة لجهازك.","The install prompt could not open. Follow the steps for your device.","data-install-error role=status hidden")}
        {t("p","أنت تستخدم نافذة التطبيق.","You are using the app window.","data-standalone hidden")}
        {t("p","أُلغي التثبيت. يمكنك استخدام خطوات جهازك.","Installation was dismissed. You can use your device instructions.","data-install-dismissed role=status hidden")}
        {t("p","أنت دون اتصال. افتح التطبيق بعد استعادة الاتصال.","You’re offline. Reconnect to open the app.","data-install-offline role=status hidden")}
        <div class="actions">{button("ثبّت التطبيق","Install app","data-install-direct hidden class=\"btn primary\"","download")}{app}{link("/help/#install-help","مساعدة التثبيت","Install help","text-link","help")}</div>
      </div>
    </div>
  </section>'''
questions=[
('install-help','install','كيف أثبّت التطبيق؟','How do I install the app?','افتح دليل التثبيت واختر جهازك. إذا فتحت الرابط من تطبيق مراسلة، انتقل إلى متصفح الجهاز أولًا.','Open the installation guide and choose your device. If you opened the link in a messaging app, switch to your device browser first.'),
('account-help','account','لماذا لا أستطيع إنشاء حساب؟','Why can’t I create an account?','التسجيل العام مغلق حاليًا. الدخول إلى المعاينة متاح للحسابات المعتمدة.','Public registration is currently closed. Preview access is available to approved accounts.'),
('content-help','student','لماذا لا يظهر المقرر في حسابي؟','Why is a course missing from my account?','تحقق من نشر المقرر وصلاحية وصولك، وتأكد من استخدام حساب الطالب الذي استُخدم للتفعيل.','Check whether the course has been published and your access is active. Sign in with the student account used to redeem it.'),
('instructor-guide','instructor','ما الذي أجهّزه لطلب الانضمام؟','What should I prepare to apply?','جهّز معلومات تخصصك ومؤهلاتك وعينة شرح، وتأكد من حقك في مشاركة مواد المراجعة.','Prepare your discipline, qualifications and a sample lesson. Make sure you can share the material for review.'),
('code-help','code','ماذا أفعل إذا تعذّر تفعيل الكود؟','What if my activation code does not work?','تحقق من الحساب والمقرر. إذا استمر الخطأ، أرسل للدعم اسم المقرر ونص الخطأ من دون مشاركة الكود.','Check the account and course. If the error persists, send support the course name and error message without sharing the code.'),
('signin-help','account','ماذا أفعل إذا تعذّر تسجيل الدخول؟','What if I cannot sign in?','افتح التطبيق من متصفح جهازك. إذا استمر الخطأ، أرسل للدعم اسم المتصفح والرسالة الظاهرة وأخفِ بياناتك الشخصية.','Open the app in your device browser. If the error persists, share the browser name and error message with support and hide personal details.'),
('lesson-help','student','ماذا أفعل إذا تعذر فتح المحاضرة أو الملف؟','What if a lecture or file won’t open?','تحقق من الاتصال وصلاحية وصولك. إذا استمر الخطأ، شارك اسم المقرر والمحاضرة مع الدعم.','Check your connection and course access. If the issue continues, tell support which course and lesson are affected.')
]
def faqs(data):
    return '<div class="policies">'+''.join(f'<details class="glass" id="{i}" data-category="{c}"><summary>{svg("help")}{t("span",a,e)}{svg("chevron","faq-chevron")}</summary><div class="faq-answer">{t("p",p,q)}</div></details>' for i,c,a,e,p,q in data)+'</div>'
homehelp=f'''
  <section class="wrap section" id="policies" aria-labelledby="help-title">
    <span id="help"></span>
    {group("help-title","مركز المساعدة","Help center")}
    {faqs([questions[n] for n in (0,1,4)])}
    <div class="actions help-actions">{link("/help/","كل الأسئلة والإرشادات","Browse all help","btn secondary","route")}{link("/contact/","تواصل مع الدعم","Contact support","text-link","chat")}</div>
  </section>'''
# Retain historical fragments with links to the relocated information.
legacy_links = [(i, f'/{i}/', a, e) for i,a,e in official_routes if i in ('privacy','terms','subscriptions')]
legacy_links.extend([
    ('activation-help','/help/#code-help','مساعدة التفعيل','Activation help'),
    ('instructor-guide','/help/#instructor-guide','دليل الأستاذ','Instructor guide'),
])
legacy = ''.join(f'<aside class="wrap legacy-link" id="{i}">{link(path,a,e,"btn secondary")}</aside>'
                 for i,path,a,e in legacy_links)
write(out/'index.html',layout(hero+show+ecosystem+students+instructors+journey+trust+install+homehelp+legacy))
cats=[('all','كل المواضيع','All topics','grid'),('install','التثبيت','Installation','download'),('account','الحساب والتسجيل','Accounts and registration','user'),('student','الكورسات والطلاب','Courses and students','graduate'),('instructor','الأساتذة','Instructors','studio'),('code','أكواد التفعيل','Activation codes','key')]
help_body=f'<div class="filters"><div class="search-field"><label for="faq-search">{t("span","ابحث في الأسئلة","Search questions")}</label><div>{svg("search")}<input id="faq-search" type="search" autocomplete="off"></div></div>{dropdown("faq-category","الموضوع","Topic",cats,"all")}</div>'+faqs(questions)+t('p','لم نعثر على سؤال يطابق بحثك.','No questions match your search.','id=faq-empty role=status hidden')+f'<div class="actions help-actions">{link("/install/","دليل التثبيت","Installation guide","btn secondary","download")}{link("/contact/","تواصل مع الدعم","Contact support","btn secondary","chat")}</div>'+socials(['support'])
content={
'about':[('فارموسيا منصة تعليمية جامعية تربط الطلاب والأساتذة. تتوسع التخصصات مع نشر مقررات جديدة ضمن المنصة.','Pharmosia connects university students and instructors. More disciplines become visible as courses are published.')],
'privacy':[('يستخدم التطبيق Google لتسجيل الدخول وملفات الارتباط لإدارة الجلسة. تُحفظ تفضيلات اللغة والمظهر في متصفحك.','The app uses Google for sign-in and cookies to manage sessions. Your language and appearance preferences are saved in your browser.'),('للاستفسار عن بيانات حسابك، تواصل مع الدعم من دون إرسال كلمة مرور أو رمز تحقق.','For account data questions, contact support without sharing passwords or verification codes.')],
'terms':[('الدخول إلى المعاينة مخصص للحسابات المعتمدة. استخدم حسابك الشخصي واحتفظ بأكواد الوصول لنفسك.','Preview access is limited to approved accounts. Use your own account and keep access codes private.'),('تخضع طلبات الأساتذة والكورسات للمراجعة. المحتوى مخصص للتعلّم الجامعي.','Instructor applications and courses are reviewed. Content is for university learning.')],
'subscriptions':[('تستخدم المنصة أكواد تفعيل للوصول بحسب صلاحية الحساب والكورس. الدفع داخل الموقع غير متاح حاليًا.','Pharmosia uses activation codes according to account and course eligibility. In-app payment is currently unavailable.'),('إذا تعذّر التفعيل، تواصل مع الدعم مع اسم المقرر ونص الخطأ.','If activation fails, contact support with the course name and error message.')],
'instructor-policy':[('يبدأ الأستاذ بتقديم طلب يتضمن معلوماته وعينة شرح للمراجعة. بعد الموافقة وتفعيل الحساب، يجهّز المقرر للمراجعة قبل نشره.','Instructors apply with their details and a teaching sample. After approval and account activation, they prepare the course for publication review.')],
'content-policy':[('شارك المواد التي تملك حقوق نشرها أو لديك إذن بمشاركتها. أزل بيانات المرضى من الحالات المستخدمة في التعليم.','Share materials you own or have permission to publish. Remove patient identifiers from cases used in teaching.')],
'contact':[('للمساعدة في التثبيت أو الدخول، شارك نوع الجهاز والمتصفح ونص الرسالة. أخفِ المعلومات الشخصية من لقطات الشاشة.','For installation or sign-in help, include your device, browser and the error message. Hide your personal information in screenshots.')],
'accessibility':[('يدعم الموقع التنقل بلوحة المفاتيح وتغيير اللغة والمظهر وتقليل الحركة حسب إعداد الجهاز.','The website supports keyboard navigation, language and appearance controls, and your device’s reduced motion setting.'),('عند صعوبة الوصول إلى صفحة أو وظيفة، أرسل رابط الصفحة ووصف المشكلة إلى الدعم.','If you have trouble accessing a page or feature, send support the page URL and a description of the issue.')],
}
page_desc = {
    'help': ('ابحث في إرشادات الحسابات والتثبيت والدراسة والتدريس وأكواد التفعيل في فارموسيا.',
             'Find Pharmosia help for accounts, installation, courses, teaching and activation codes.'),
    'install': ('اطّلع على خطوات تثبيت فارموسيا على هاتفك أو حاسوبك.',
                'Find installation instructions for Pharmosia on your phone or computer.'),
}
for i,ar,en in official_routes:
    if i=='install':
        body=install.replace('<h2 id=install-title', '<h1 id=install-title').replace('</h2>', '</h1>')
    else:
        body=help_body if i=='help' else ''.join(t('p',*item) for item in content[i])
        if i=='contact': body+=socials()
        elif i!='help': body+=link('/contact/','تواصل مع الدعم','Contact support','btn secondary')
        body=f'<section class="wrap section info-page"><div class="section-head">{t("h1",ar,en)}</div>{body}</section>'
    target=out/i/'index.html'
    desc = page_desc[i] if i in page_desc else content[i][0]
    write(target, layout(body,(ar+' | Pharmosia',en+' | Pharmosia'),desc))

# This guide is checked into docs, outside the Worker public assets.
review = f'''<!doctype html>
<html lang="en" dir="ltr" data-color="dark">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex, nofollow">
<title>Pharmosia Prism component review</title>
<link rel="stylesheet" href="../public/site.css">
<main class="wrap section">
  <h1>Prism V2.1 component review</h1>
  <section class="section" aria-labelledby="buttons-review">
    {group("buttons-review","الأزرار","Buttons")}
    <div class="actions">{button("تثبيت","Primary install","class='btn primary'","download")}{button("استكشف","Secondary explore","class='btn secondary'","compass")}{button("مساعدة","Help","class='btn text-link'","help")}{button("غير متاح","Disabled","class='btn secondary' disabled","lock")}</div>
  </section>
  <section class="section" aria-labelledby="glass-review">
    {group("glass-review","الأسطح","Glass and content surfaces")}
    <div class="bento">{tile("دليل الكورسات","Course catalog","متاح بعد تسجيل الدخول.","Available in the application.","bento-feature","book")}{tile("الموارد","Resources","ملفات الدراسة.","Study files.","bento-violet","file")}{tile("الوصول","Access","خيارات الوصول.","Access options.","bento-gold","key")}</div>
  </section>
  <section class="section" aria-labelledby="product-review">
    {group("product-review","المعاينات","Illustrative product canvas")}
    {preview_canvas("files",("ملفات المحاضرة","Lecture resources"),[("الملاحظات","Notes"),("المراجع","References"),("الملفات","Files")])}
  </section>
  <section class="section" aria-labelledby="help-review">
    {group("help-review","الأسئلة","Question disclosure")}
    {faqs([questions[0]])}
  </section>
</main>
</html>
'''
write(out.parent/'docs'/'PHARMOSIA_PRISM_COMPONENT_REVIEW.html',review)
