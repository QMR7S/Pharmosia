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

def button(ar,en,attr=''):
    return t('button',ar,en,'type="button" '+attr)
def link(href,ar,en,cls=''):
    return t('a',ar,en,f'href="{escape(href, quote=True)}"'+(f' class="{cls}"' if cls else ''))
def label(ar,en):
    return f'aria-label="{ar}" data-ar-label="{ar}" data-en-label="{en}"'
def group(id,ar,en,summary=''):
    return f'<div class="section-head">{t("h2",ar,en,f"id={id}")}{summary}</div>'
title = ('فارموسيا | منصة التعليم الجامعي','Pharmosia | University learning platform')
description = ('منصة تعليمية جامعية تجمع الطلاب والأساتذة والمحاضرات والملفات الدراسية.','Explore Pharmosia, a university learning platform connecting students, instructors and course resources.')
icon = '<img src="/site/icon-192.png" alt="" width="40" height="40">'
brand = f'<a class="brand" href="/" aria-label="Pharmosia">{icon}{t("strong","فارموسيا","Pharmosia")}</a>'
navlinks = ''.join(link('/#'+i,ar,en) for i,ar,en in [('explore','استكشف','Explore'),('ecosystem','التخصصات','Disciplines'),('how','كيف تعمل','How it works'),('install','التثبيت','Install'),('policies','المساعدة','Help')])
app = link('/app/','افتح التطبيق','Open app','btn secondary')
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
        <button id="menu-toggle" class="control" type="button" aria-haspopup="dialog" aria-controls="mobile-menu" aria-expanded="false" {label("افتح القائمة","Open menu")}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 8h16M4 16h16"/></svg></button>
      </div>
    </div>
  </header>
  <dialog id="mobile-menu" class="menu glass" {label("التنقل الرئيسي","Primary navigation")}>
    <div class="menu-top">{brand}<form method="dialog">{t("button","إغلاق","Close","class=control value=close")}</form></div>
    <nav class="menu-links" {label("أقسام الموقع","Website sections")}>{navlinks}{app}</nav>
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
        items.append(f'<li><a data-social="{key}" href="{account["url"]}">{icon}{name} <bdi>{account["username"]}</bdi></a></li>')
    return '<ul class="socials">' + ''.join(items) + '</ul>'
official_routes=[
    ('about','عن فارموسيا','About'),('help','المساعدة','Help'),('install','التثبيت','Install'),
    ('privacy','الخصوصية','Privacy'),('terms','الشروط','Terms'),('subscriptions','التفعيل والاشتراكات','Activation & subscriptions'),
    ('instructor-policy','سياسة الأساتذة','Instructor policy'),('content-policy','حقوق المحتوى','Content rights'),
    ('contact','التواصل','Contact'),('accessibility','إمكانية الوصول','Accessibility'),
]
footer = f'''
  <footer class="wrap foot">
    <div class="foot-top"><div>{brand}{t("p","منصة للتعليم الجامعي.","A platform for university learning.")}</div>
      <nav class="foot-links" {label("صفحات فارموسيا","Pharmosia pages")}>{''.join(link("/"+i+"/",ar,en) for i,ar,en in official_routes)}{link("/#explore","استكشف المنصة","Explore the platform")}{link("/#students","الطلاب","Students")}{link("/#instructors","الأساتذة","Instructors")}</nav>
    </div>
    {socials()}
    <div class="foot-base"><span>© <time id="copyright-year">2026</time> Pharmosia | فارموسيا</span>{button("استعادة إعدادات الجهاز","Use device settings","id=device-defaults hidden")}</div>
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
def tile(ar,en,ar2,en2,cls=''):
    return '<article class="tile '+cls+'">'+t('h3',ar,en)+t('p',ar2,en2)+'</article>'
def mock(title_data,rows,modifier=''):
    return f'<div class="mock-ui {modifier}"><div class="mock-top">{icon}<b>Pharmosia</b><i aria-hidden="true"></i></div>{t("strong",*title_data,"class=mock-heading")}<ul>'+''.join('<li>'+t('span',*row)+'</li>' for row in rows)+'</ul></div>'
hero=f'''
  <section class="wrap hero" aria-labelledby="hero-title">
    <div class="hero-copy">
      <p class="overline">{t("span","التعليم الجامعي","University education")}</p>
      <h1 id="hero-title">{t("span","المعرفة بلا حدود.","Knowledge without limits.")} {t("span","مستقبلك يبدأ هنا.","Your academic journey, reimagined.","class=hero-accent")}</h1>
      {t("p","منصة تجمع الطلاب والأساتذة والمحتوى الجامعي ضمن تجربة تعليمية واحدة، صُممت لتواكب طموحك.","A connected learning experience that brings students, instructors and university education together.","class=intro")}
      <div class="actions">{t("a","ثبّت Pharmosia","Install Pharmosia","id=\"install-app\" href=#install class=\"btn primary\" data-install")}{link("#explore","استكشف المنصة","Explore the platform","btn secondary")}{link("/app/","افتح التطبيق","Open app","text-link")}</div>
      {t("p","التسجيل العام مغلق حاليًا. الدخول إلى المعاينة متاح للحسابات المعتمدة.","Public registration is currently closed. Preview access is available to approved accounts.","class=availability")}
    </div>
    <figure class="hero-art">
      <div class="device-stage">
        <div class="device-orbit" aria-hidden="true"></div>
        <div class="device-main glass">{mock(("مقرراتي","My courses"),[("المنهج الدراسي","Course syllabus"),("المحاضرات","Lectures"),("الملفات الدراسية","Study resources")])}</div>
        <div class="device-mini glass">{t("span","المحاضرة","Lecture","class=mini-label")}<div class="mini-screen" aria-hidden="true"><svg viewBox="0 0 16 16"><path d="M4 2.5 13 8l-9 5.5Z" fill="currentColor" stroke="none"/></svg></div>{t("strong","ملفات الدرس","Lesson resources")}</div>
      </div>
      {t("figcaption","تصور توضيحي لواجهة التعلّم","Illustration of the learning interface")}
    </figure>
  </section>'''
tabs=''.join(button(ar,en,f'id="preview-{i}" role="tab" aria-controls="panel-{i}" aria-selected="{str(n==0).lower()}" tabindex="{0 if n==0 else -1}"') for n,(i,ar,en,*_) in enumerate(topics))
panels=''.join(f'<div class="preview-panel" id="panel-{i}" role="tabpanel" tabindex="0" aria-labelledby="preview-{i}"'+(' hidden' if n else '')+'><div class="preview-copy">'+t('h3',a,e)+t('p',p,q)+'</div>'+mock((a,e),rows,i)+'</div>' for n,(i,ar,en,a,e,p,q,rows) in enumerate(topics))
show=f'''
  <section class="wrap section" id="explore" aria-labelledby="explore-title">
    {group("explore-title","جولة داخل فارموسيا","Inside Pharmosia",t("p","تصفّح أمثلة توضيحية لمساحات التعلّم والتدريس.","Browse illustrative examples of the learning and teaching spaces."))}
    <div class="showcase glass" data-tabs data-swipe>
      <div class="preview-controls" role="tablist" {label("معاينات التطبيق","App previews")}>{tabs}</div>
      {panels}
    </div>
  </section>'''
ecosystem=f'''
  <section class="wrap section" id="ecosystem" aria-labelledby="ecosystem-title">
    {group("ecosystem-title","مكان لتخصصك الجامعي","Room for your discipline",t("p","يظهر كل تخصص في دليل التطبيق عند نشر كورسات فيه.","Each discipline appears in the app catalog as its courses are published."))}
    <div class="bento">
      <article class="tile bento-feature">
        <div class="academic-mark" aria-hidden="true"><svg viewBox="0 0 48 48"><path d="M4 19 24 9l20 10-20 10L4 19Zm8 5v10l12 5 12-5V24m8-4v13"/></svg></div>
        {t("h3","دليل التخصصات والكورسات","Course and discipline catalog")}
        {t("p","عرض الكورسات المتاحة يتطلب حسابًا. افتح التطبيق لتصفح ما نُشر لحسابك.","Sign in to browse the courses available to your account.")}
        {app}
      </article>
      {tile("الكورسات المنشورة","Published courses","تتوسع القائمة مع اعتماد الأساتذة ونشر مقرراتهم.","The catalog grows as instructors are approved and courses are published.","bento-violet")}
      {tile("محاضرات وملفات","Lectures and resources","تجد المحاضرات وملفاتها ضمن صفحة الدرس عندما تتاح لك.","Find lectures and their files together when you have access.","bento-gold")}
    </div>
  </section>'''
students=f'''
  <section class="wrap section role-split" id="students" aria-labelledby="students-title">
    <div class="role-copy">
      {t("p","للطلاب","For students","class=overline")}
      {group("students-title","من اختيار الكورس إلى آخر محاضرة","From your first course to the final lecture",t("p","راجع تفاصيل المقرر، فعّل وصولك بالكود، وارجع إلى المحاضرات والملفات من حسابك.","Review course details, redeem your access code and return to lessons and files from your account."))}
      <div class="actions">{link("/app/?view=signup","مسار الطالب","Student entry","btn primary")}{link("/help/#code-help","مساعدة أكواد التفعيل","Activation code help","text-link")}</div>
    </div>
    <div class="role-visual student-visual">{mock(("خطة الدراسة","Study plan"),[("استكشف المقرر","Explore the course"),("فعّل الوصول","Activate access"),("ارجع إلى المحاضرة","Return to a lesson")])}</div>
  </section>'''
instructors=f'''
  <section class="wrap section role-split" id="instructors" aria-labelledby="instructors-title">
    <div class="role-copy">
      {t("p","للأساتذة","For instructors","class=overline")}
      {group("instructors-title","أنشئ تجربتك التعليمية الخاصة","Build your own teaching experience",t("p","ابدأ بطلب الانضمام. بعد المراجعة وتفعيل الحساب، جهّز الكورس وأرسله للمراجعة قبل النشر.","Start with an application. After approval and activation, prepare your course and submit it for publication review."))}
      <div class="actions">{link("/app/?view=signup&role=doctor","مسار الأستاذ","Instructor entry","btn primary")}{link("/instructor-policy/","متطلبات الانضمام","Instructor requirements","text-link")}</div>
    </div>
    <div class="role-visual instructor-visual">{mock(("مساحة الأستاذ","Instructor workspace"),[("مراجعة المؤهلات","Qualification review"),("تهيئة الكورس","Course preparation"),("إدارة أكواد الوصول","Manage access codes")])}</div>
  </section>'''
journeys=[('student','الطالب','Student',[('استكشف المنصة','Explore the platform'),('افتح التطبيق أو ثبّته','Open or install the app'),('أنشئ حسابًا عند فتح التسجيل','Create an account when registration opens'),('اختر الكورس','Choose a course'),('فعّل وصولك بالكود','Redeem your access code'),('ابدأ الدراسة','Start learning')]),('teacher','الأستاذ','Instructor',[('افتح مسار الانضمام','Open the instructor entry'),('استكمل معلومات الطلب','Complete your application'),('انتظر قرار المراجعة','Wait for a review decision'),('فعّل حساب الأستاذ','Activate the instructor account'),('جهّز الكورس للمراجعة','Prepare the course for review'),('أدر المحتوى ووصول الطلاب','Manage content and student access')])]
journey=f'<section class="wrap section" id="how" aria-labelledby="how-title">{group("how-title","كيف تبدأ؟","How do you get started?")}<div class="journey glass" data-tabs><div class="preview-controls" role="tablist" {label("مسارات الاستخدام","User journeys")}>'
for n,(i,a,e,s) in enumerate(journeys):
    journey+=button(a,e,f'id="journey-{i}" role="tab" aria-controls="journey-panel-{i}" aria-selected="{str(not n).lower()}" tabindex="{0 if not n else -1}"')
journey+='</div>'
for n,(i,a,e,s) in enumerate(journeys):
    journey+=f'<div id="journey-panel-{i}" role="tabpanel" tabindex="0" aria-labelledby="journey-{i}"'+(' hidden' if n else '')+'><ol class="steps">'+''.join(t('li',*step) for step in s)+'</ol></div>'
journey+='</div></section>'
trust=f'''
  <section class="wrap section" id="trust" aria-labelledby="trust-title">
    {group("trust-title","وصول واضح إلى حسابك ومحتواك","Clear access to your account and content")}
    <div class="trust-grid">
      {tile("الدخول والخصوصية","Sign-in and privacy","يستخدم التطبيق Google للدخول وتُدار الجلسة بملفات ارتباط.","The app uses Google sign-in and cookies to manage sessions.")}
      {tile("الوصول إلى المقررات","Course access","يُحدّد الوصول بحسب الحساب وصلاحية التفعيل. احتفظ بالكود لنفسك.","Access depends on your account and activation. Keep your codes private.")}
      {tile("مراجعة المحتوى","Content review","تُراجع طلبات الأساتذة والكورسات. تواصل مع الدعم بشأن حقوق المحتوى.","Instructor applications and courses go through review. Contact support with content-rights concerns.")}
    </div>
    <div class="actions">{link("/privacy/","الخصوصية","Privacy","text-link")}{link("/content-policy/","حقوق المحتوى","Content rights","text-link")}</div>
  </section>'''
devices=[
('android','Android','Android','افتح الموقع في Chrome. اختر «تثبيت التطبيق» من قائمة المتصفح إذا ظهر الخيار.','Open this site in Chrome. Choose Install app from the browser menu if available.'),
('ios','iPhone / iPad','iPhone / iPad','افتح الموقع في Safari، ثم اختر المشاركة ← إضافة إلى الشاشة الرئيسية.','Open the site in Safari and choose Share → Add to Home Screen.'),
('desktop','الكمبيوتر','Desktop','في Chrome أو Edge على Windows أو macOS أو Linux، ابحث عن أيقونة التثبيت في شريط العنوان أو القائمة. في Safari على macOS، جرّب «إضافة إلى Dock» عند توفرها.','In Chrome or Edge on Windows, macOS or Linux, look for Install in the address bar or browser menu. On macOS, Safari may offer Add to Dock.'),
('telegram','متصفح Telegram','Telegram browser','افتح رابط الموقع في متصفح الجهاز من قائمة Telegram، ثم اتبع الخطوات المناسبة لجهازك.','Use the Telegram menu to open the link in your device browser, then follow that device’s instructions.')]
options=''.join(f'<option value="{i}" data-ar="{a}" data-en="{e}"'+(' selected' if i=='desktop' else '')+f'>{a}</option>' for i,a,e,_,_ in devices)
hints=''.join(t('p',a,e,f'data-device="{i}"'+(' hidden' if n!=2 else '')) for n,(i,_,__,a,e) in enumerate(devices))
install=f'''
  <section class="wrap section" id="install" aria-labelledby="install-title">
    <div class="install-panel glass">
      <div class="install-brand" aria-hidden="true"><img src="/site/icon-180.png" alt="" width="180" height="180" loading="lazy"></div>
      <div class="install-copy">
        {group("install-title","فارموسيا على شاشتك الرئيسية","Pharmosia on your home screen")}
        <label for="install-device">{t("span","خطوات التثبيت حسب الجهاز","Install instructions by device")}</label>
        <select id="install-device">{options}</select>
        <div class="device-help" aria-live="polite">{hints}</div>
        {t("p","تعذّر فتح نافذة التثبيت. اتبع الخطوات الموضحة لجهازك.","The install prompt could not open. Follow the steps for your device.","data-install-error role=status hidden")}
        {t("p","أنت تستخدم نافذة التطبيق.","You are using the app window.","data-standalone hidden")}
        <div class="actions">{button("ثبّت التطبيق","Install app","data-install-direct hidden class=\"btn primary\"")}{app}</div>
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
    return '<div class="policies">'+''.join(f'<details class="glass" id="{i}" data-category="{c}">'+t('summary',a,e)+t('p',p,q)+'</details>' for i,c,a,e,p,q in data)+'</div>'
homehelp=f'''
  <section class="wrap section" id="policies" aria-labelledby="help-title">
    <span id="help"></span>
    {group("help-title","مركز المساعدة","Help center")}
    {faqs([questions[n] for n in (0,1,4)])}
    <div class="actions help-actions">{link("/help/","كل الأسئلة والإرشادات","Browse all help","btn secondary")}{link("/contact/","تواصل مع الدعم","Contact support","text-link")}</div>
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
cats=[('all','كل المواضيع','All topics'),('install','التثبيت','Installation'),('account','الحساب','Account'),('student','الطلاب','Students'),('instructor','الأساتذة','Instructors'),('code','أكواد التفعيل','Activation codes')]
help_body=f'<div class="filters"><label for="faq-search">{t("span","ابحث في الأسئلة","Search questions")}</label><input id="faq-search" type="search" autocomplete="off"><label for="faq-category">{t("span","الموضوع","Topic")}</label><select id="faq-category">'+''.join(f'<option value="{i}" data-ar="{a}" data-en="{e}">{a}</option>' for i,a,e in cats)+'</select></div>'+faqs(questions)+t('p','لم نعثر على سؤال يطابق بحثك.','No questions match your search.','id=faq-empty role=status hidden')+f'<div class="actions help-actions">{link("/install/","دليل التثبيت","Installation guide","text-link")}{link("/contact/","تواصل مع الدعم","Contact support","text-link")}</div>'+socials(['support'])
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
