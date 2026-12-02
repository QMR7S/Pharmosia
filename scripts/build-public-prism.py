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
    # One localized text node keeps the DOM smaller; app.js swaps it on language changes.
    return (f'<{tag}{attrs} data-ar="{escape(ar, quote=True)}" '
            f'data-en="{escape(en, quote=True)}">{escape(ar)}</{tag}>')

glyphs = {
    'home': 'M3 10l9-7 9 7M5 9v11h14V9M10 20v-6h4v6',
    'compass': 'M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20ZM16 8l-2 6-6 2 2-6 6-2Z',
    'grid': 'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z',
    'route': 'M5 6h14M5 12h10m-10 6h6M3 6h.01M3 12h.01M3 18h.01',
    'graduate': 'M2 9l10-5 10 5-10 5z M6 11v5l6 3 6-3v-5m4-2v8',
    'user': 'M16 8a4 4 0 1 1-8 0 4 4 0 0 1 8 0z M4 21v-2a5 5 0 0 1 5-5h6a5 5 0 0 1 5 5v2',
    'phone': 'M7 2h10a2 2 0 0 1 2 2v16a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2Zm4 16h2',
    'desktop': 'M3 4h18v12H3zM12 16v4M8 20h8',
    'download': 'M12 3v12m-5-5 5 5 5-5 M4 17v4h16v-4',
    'help': 'M4 13v-2a8 8 0 0 1 16 0v2 M4 12h3v6H4a2 2 0 0 1-2-2v-2a2 2 0 0 1 2-2z M20 12h-3v6h3a2 2 0 0 0 2-2v-2a2 2 0 0 0-2-2z M20 18a4 4 0 0 1-4 4h-3',
    'chat': 'M3 4h18v13H9l-6 4V4Zm5 5h8m-8 4h5',
    'enter': 'M15 4h5v16h-5m-12-8h12m-4-4 4 4-4 4',
    'book': 'M3 5h5a4 4 0 0 1 4 4v11a5 5 0 0 0-4-2H3z M21 5h-5a4 4 0 0 0-4 4v11a5 5 0 0 1 4-2h5z',
    'search': 'M16 10a6 6 0 1 1-12 0 6 6 0 0 1 12 0z M14.5 14.5 21 21',
    'play': 'M3 5h18v14H3z M10 9l5 3-5 3z',
    'file': 'M6 3h8l4 4v14H6z M14 3v5h4 M9 12h6m-6 4h6',
    'chart': 'M4 4v16h16 M8 16v-4m4 4V8m4 8V5',
    'studio': 'M9 3h12v11H9 M12 6h6m-6 3h4 M5 7a2 2 0 1 1-4 0 2 2 0 0 1 4 0z M1 21v-7a3 3 0 0 1 6 0v7 M7 14l5-3 M15 14v7m-3 0 3-3 3 3',
    'key': 'M16 3a5 5 0 1 1-3 9L5 20H2v-3l9-9a5 5 0 0 1 5-5z M16 7h.01',
    'shield': 'M12 3l8 3v6c0 4-4 7-8 9-4-2-8-5-8-9V6z M8.5 12l2.5 2.5 4.5-5',
    'lock': 'M5 10h14v11H5z M8 10V7a4 4 0 0 1 8 0v3 M12 14v3',
    'arrow': 'M4 12h16m-6-6 6 6-6 6',
    'chevron': 'M6 9l6 6 6-6',
    'check': 'M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20z M7 12l3 3 7-7',
    'external': 'M13 3h8v8m0-8L10 14 M10 5H4v15h15v-6',
    'menu': 'M4 6h16M4 12h16M4 18h16',
    'close': 'M6 6l12 12M18 6 6 18',
    'ticket-check': 'M3 6h18v4a2 2 0 0 0 0 4v4H3v-4a2 2 0 0 0 0-4z M8.5 12l2.5 2.5 5-5',
    'ticket': 'M3 6h18v4a2 2 0 0 0 0 4v4H3v-4a2 2 0 0 0 0-4z M9 7v2m0 3v1m0 3v1',
    'list': 'M8 5h12M8 12h12M8 19h12 M2 5l1 1 2-2m-3 8 1 1 2-2m-3 8 1 1 2-2',
    'info': 'M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20z M12 11v6 M12 7h.01',
    'warning': 'M12 3l10 18H2z M12 9v5m0 3h.01',
    'error': 'M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20z M8 8l8 8m0-8-8 8',
    'copy': 'M8 8h13v13H8z M16 8V3H3v13h5',
    'share': 'M12 16V3m-5 5 5-5 5 5 M4 12v9h16v-9',
}
# Verified Lucide 0.456.0 geometry (ISC); unmapped legacy glyphs retain their original paths.
lucide_root = Path(__file__).resolve().parents[1] / 'assets' / 'lucide'
lucide_glyphs = {}
for geometry_file in ('geometry-a.json', 'geometry-b.json'):
    lucide_glyphs.update(json.loads((lucide_root / geometry_file).read_text()))

def svg(name, cls=''):
    classes = ' '.join(filter(None, (cls, 'directional' if name == 'arrow' else '')))
    extra = f' class="{classes}"' if classes else ''
    if name in lucide_glyphs:
        geometry = lucide_glyphs[name]
        return (f'<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"{extra} '
                f'fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">'
                f'{geometry}</svg>')
    return f'<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"{extra}><path d="{glyphs[name]}"/></svg>'
def prism_icon(name, variant='line'):
    return (f'<svg class="prism-icon prism-icon-{variant}" aria-hidden="true" focusable="false">'
            f'<use href="/site/prism-icons.svg#{name}-{variant}"/></svg>')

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
quick_links = [
    ('/#quick-activation','تفعيل كود','Activate a code','ticket-check'),
    ('/#quick-instructor','إرشادات الأستاذ','Instructor guidance','studio'),
    ('/#quick-install','خيارات التثبيت','Install options','download'),
    ('/#quick-support','إرشادات الدعم','Support guidance','help'),
    ('/#quick-share','مشاركة القناة','Share the channel','share'),
]
resource_links = [('/#install','التثبيت','Install','download'),('/#policies','المساعدة','Help','help'),('/contact/','التواصل والدعم','Contact & support','chat')]
navlinks = ''.join(link(href,ar,en) for href,ar,en,_ in explore_links + resource_links[:2])
app = link('/app/','افتح التطبيق','Open app','btn secondary','enter')
def nav_group(ar,en,links):
    return '<div class="menu-group">'+t('p',ar,en)+''.join(link(*item[:3],glyph=item[3]) for item in links)+'</div>'

def link_dropdown(ident, ar, en, glyph, links):
    return f'''<div class="link-picker" data-link-picker>
      <button type="button" id="{ident}-trigger" class="control picker-trigger" aria-expanded="false" aria-controls="{ident}-links" hidden>{svg(glyph)}{t('span',ar,en)}{svg('chevron','picker-chevron')}</button>
      {t("strong",ar,en,"data-link-fallback")}
      <div id="{ident}-links" class="link-options">
        {''.join(link(*item[:3],glyph=item[3]) for item in links)}
      </div>
    </div>'''

desktop_nav = (
    link_dropdown('nav-explore','استكشف الموقع','Explore website','compass',explore_links)
    +link_dropdown('nav-journeys','مسارات التعلّم','Learning journeys','route',user_links)
    +link_dropdown('nav-resources','المساعدة والتثبيت','Help and installation','help',resource_links)
)
menu_groups = (
    nav_group('استكشف','Explore',[('/','الرئيسية','Home','home')]+explore_links)
    +nav_group('المستخدمون','For users',user_links)
    +nav_group('الموارد','Resources',resource_links)
    +nav_group('إجراءات سريعة','Quick actions',quick_links)
)
header = f'''
  {link("#main","انتقل إلى المحتوى","Skip to content","skip")}
  <header class="top wrap">
    <div class="bar glass">
      {brand}
      <nav class="nav" {label("التنقل الرئيسي","Primary navigation")}>{desktop_nav}</nav>
      <div class="preferences">
        {button("EN","ع","id=language class=control")}
        <button id="appearance" class="control" type="button" aria-label="تبديل المظهر">
          <svg viewBox="0 0 24 24" aria-hidden="true" class="moon"><path d="M21 13a9 9 0 1 1-10-10 7.2 7.2 0 0 0 10 10Z"/></svg>
          <svg viewBox="0 0 24 24" aria-hidden="true" class="sun"><circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.4 1.4m11.2 11.2L19 19M5 19l1.4-1.4M17.6 6.4 19 5"/></svg>
        </button>
        <button id="menu-toggle" class="control" type="button" aria-controls="mobile-menu" aria-expanded="false" {label("افتح القائمة","Open menu")}>{svg("menu")}</button>
      </div>
    </div>
    <div id="mobile-menu" class="menu glass prism-inline-menu" hidden>
    <div class="menu-top">{brand}{button("إغلاق","Close",'class="control" data-menu-close', "close")}</div>
    <nav class="menu-links" {label("أقسام الموقع","Website sections")}>{menu_groups}</nav>
    <div class="menu-action">{app}
      {button("اختصر القائمة","Compact navigation",'class="btn secondary" data-menu-rail aria-pressed="false"',"menu")}
      {button("استعادة إعدادات الجهاز","Use device settings",'class="btn secondary" data-device-defaults hidden',"route")}
    </div>
    </div>
  </header>
  <noscript><nav class="wrap fallback-nav" {label("التنقل","Navigation")}>{navlinks}{app}</nav></noscript>'''
official = json.loads((Path(__file__).parents[1] / 'config/pharmosia-official-links.json').read_text())
# Brand paths from Simple Icons 15.22.0 (CC0-1.0; brand marks retain their trademark terms).
platform_icons = {
    'telegram': '<path fill="currentColor" stroke="none" d="M11.944 0A12 12 0 0 0 0 12a12 12 0 0 0 12 12 12 12 0 0 0 12-12A12 12 0 0 0 12 0a12 12 0 0 0-.056 0zm4.962 7.224c.1-.002.321.023.465.14a.506.506 0 0 1 .171.325c.016.093.036.306.02.472-.18 1.898-.962 6.502-1.36 8.627-.168.9-.499 1.201-.82 1.23-.696.065-1.225-.46-1.9-.902-1.056-.693-1.653-1.124-2.678-1.8-1.185-.78-.417-1.21.258-1.91.177-.184 3.247-2.977 3.307-3.23.007-.032.014-.15-.056-.212s-.174-.041-.249-.024c-.106.024-1.793 1.14-5.061 3.345-.48.33-.913.49-1.302.48-.428-.008-1.252-.241-1.865-.44-.752-.245-1.349-.374-1.297-.789.027-.216.325-.437.893-.663 3.498-1.524 5.83-2.529 6.998-3.014 3.332-1.386 4.025-1.627 4.476-1.635z"/>',
    'instagram': '<path fill="currentColor" stroke="none" d="M7.0301.084c-1.2768.0602-2.1487.264-2.911.5634-.7888.3075-1.4575.72-2.1228 1.3877-.6652.6677-1.075 1.3368-1.3802 2.127-.2954.7638-.4956 1.6365-.552 2.914-.0564 1.2775-.0689 1.6882-.0626 4.947.0062 3.2586.0206 3.6671.0825 4.9473.061 1.2765.264 2.1482.5635 2.9107.308.7889.72 1.4573 1.388 2.1228.6679.6655 1.3365 1.0743 2.1285 1.38.7632.295 1.6361.4961 2.9134.552 1.2773.056 1.6884.069 4.9462.0627 3.2578-.0062 3.668-.0207 4.9478-.0814 1.28-.0607 2.147-.2652 2.9098-.5633.7889-.3086 1.4578-.72 2.1228-1.3881.665-.6682 1.0745-1.3378 1.3795-2.1284.2957-.7632.4966-1.636.552-2.9124.056-1.2809.0692-1.6898.063-4.948-.0063-3.2583-.021-3.6668-.0817-4.9465-.0607-1.2797-.264-2.1487-.5633-2.9117-.3084-.7889-.72-1.4568-1.3876-2.1228C21.2982 1.33 20.628.9208 19.8378.6165 19.074.321 18.2017.1197 16.9244.0645 15.6471.0093 15.236-.005 11.977.0014 8.718.0076 8.31.0215 7.0301.0839m.1402 21.6932c-1.17-.0509-1.8053-.2453-2.2287-.408-.5606-.216-.96-.4771-1.3819-.895-.422-.4178-.6811-.8186-.9-1.378-.1644-.4234-.3624-1.058-.4171-2.228-.0595-1.2645-.072-1.6442-.079-4.848-.007-3.2037.0053-3.583.0607-4.848.05-1.169.2456-1.805.408-2.2282.216-.5613.4762-.96.895-1.3816.4188-.4217.8184-.6814 1.3783-.9003.423-.1651 1.0575-.3614 2.227-.4171 1.2655-.06 1.6447-.072 4.848-.079 3.2033-.007 3.5835.005 4.8495.0608 1.169.0508 1.8053.2445 2.228.408.5608.216.96.4754 1.3816.895.4217.4194.6816.8176.9005 1.3787.1653.4217.3617 1.056.4169 2.2263.0602 1.2655.0739 1.645.0796 4.848.0058 3.203-.0055 3.5834-.061 4.848-.051 1.17-.245 1.8055-.408 2.2294-.216.5604-.4763.96-.8954 1.3814-.419.4215-.8181.6811-1.3783.9-.4224.1649-1.0577.3617-2.2262.4174-1.2656.0595-1.6448.072-4.8493.079-3.2045.007-3.5825-.006-4.848-.0608M16.953 5.5864A1.44 1.44 0 1 0 18.39 4.144a1.44 1.44 0 0 0-1.437 1.4424M5.8385 12.012c.0067 3.4032 2.7706 6.1557 6.173 6.1493 3.4026-.0065 6.157-2.7701 6.1506-6.1733-.0065-3.4032-2.771-6.1565-6.174-6.1498-3.403.0067-6.156 2.771-6.1496 6.1738M8 12.0077a4 4 0 1 1 4.008 3.9921A3.9996 3.9996 0 0 1 8 12.0077"/>',
    'youtube': '<path fill="currentColor" stroke="none" d="M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z"/>',
}
def share_controls(url, share_title):
    return f'''<div class="share-controls" data-share-controls data-share-title="{escape(share_title, quote=True)}" hidden>
      <div class="actions">
        {button("نسخ الرابط","Copy link",'class="btn secondary" data-copy',"copy")}
        {button("مشاركة","Share",'class="btn secondary" data-share',"share")}
      </div>
      {t("p","تم نسخ الرابط.","Link copied.","data-share-status=copied role=status hidden")}
      {t("p","اكتملت نافذة المشاركة.","Share sheet completed.","data-share-status=shared role=status hidden")}
      {t("p","أُلغيت المشاركة.","Sharing cancelled.","data-share-status=cancelled role=status hidden")}
      {t("p","انسخ الرابط يدويًا.","Copy the link manually.","data-share-status=manual role=status hidden")}
      <input class="share-url" type="url" readonly dir="ltr" value="{escape(url, quote=True)}" {label("الرابط الرسمي","Official URL")} hidden>
    </div>'''

social_descriptions = {
    'telegram': ('أخبار المنصة وتحديثاتها.', 'Platform news and updates.'),
    'support': ('مساعدة في التثبيت والدخول والتفعيل.', 'Help with installation, sign-in and activation.'),
    'instagram': ('مواد مرئية من فارموسيا.', 'Visual updates from Pharmosia.'),
    'youtube': ('شروحات فارموسيا المرئية.', 'Video guides from Pharmosia.'),
}

def socials(keys=None):
    items = []
    for key, account in official.items():
        if keys is not None and key not in keys:
            continue
        markup = platform_icons[account['platform']]
        icon = f'<svg viewBox="0 0 24 24" aria-hidden="true">{markup}</svg>'
        name = t('span', account['ar'], account['en'])
        url = escape(account['url'], quote=True)
        items.append(f'''<li class="social-card social-{key}">
          <a data-social="{key}" href="{url}" target="_blank" rel="noopener noreferrer">
            <span class="social-icon">{icon}</span><span>{name}<bdi>{escape(account["username"])}</bdi></span>{svg("external","social-arrow")}
          </a>
          {t('p',*social_descriptions[key])}
          {share_controls(account["url"], account["en"])}
        </li>''')
    return '<ul class="socials">' + ''.join(items) + '</ul>'
official_routes=[
    ('about','عن فارموسيا','About'),('help','المساعدة','Help'),('install','التثبيت','Install'),
    ('privacy','الخصوصية','Privacy'),('terms','الشروط','Terms'),('subscriptions','التفعيل والاشتراكات','Activation & subscriptions'),
    ('instructor-policy','سياسة الأساتذة','Instructor policy'),('content-policy','حقوق المحتوى','Content rights'),
    ('contact','التواصل','Contact'),('accessibility','إمكانية الوصول','Accessibility'),
]
legal_links = [('/'+key+'/',ar,en,'file') for key,ar,en in official_routes if key in ('privacy','terms','subscriptions','instructor-policy','content-policy')]
footer_groups = (
    link_dropdown('footer-directory','دليل الموقع','Website directory','menu',
        [('/','الرئيسية','Home','home')]+explore_links+user_links+[
            ('/#quick-activation','إرشادات التفعيل','Activation guide','ticket-check'),
            ('/install/','تثبيت التطبيق','Install app','download'),
            ('/#community','حساباتنا الرسمية','Official community','chat'),
            ('/help/','المساعدة','Help','help'),
            ('/contact/','التواصل','Contact','chat'),
            ('/accessibility/','إمكانية الوصول','Accessibility','user'),
        ])
    +link_dropdown('footer-policy','السياسات','Policies','shield',legal_links)
)

footer = f'''
  <footer class="wrap foot" id="public-pages">
    <div class="foot-top"><div class="foot-brand">{brand}{t("p","منصة للتعليم الجامعي.","A platform for university learning.")}{link("/about/","عن فارموسيا","About Pharmosia","text-link","arrow")}</div>
      <nav class="foot-links" {label("صفحات فارموسيا","Pharmosia pages")}>{footer_groups}<a class="btn secondary" data-prism-admin hidden>{prism_icon("admin")}{t("span","لوحة الإدارة","Admin Studio")}</a></nav>
    </div>
    <div class="foot-base"><span>© <time id="copyright-year">2026</time> Pharmosia | فارموسيا</span>{button("استعادة إعدادات الجهاز","Use device settings","id=device-defaults data-device-defaults hidden","route")}</div>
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
  <meta name="theme-color" media="(prefers-color-scheme: light)" content="#E5EBF2">
  <meta name="theme-color" media="(prefers-color-scheme: dark)" content="#0B1420">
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
  <link rel="preload" href="/app/space-2.woff2" as="font" type="font/woff2" crossorigin>
  <script src="/site/preferences.js"></script>
  <link rel="stylesheet" href="/app/fonts.css">
  <link rel="stylesheet" href="/site.css">
  <link rel="stylesheet" href="/site/prism.css">
  <script src="/app.js" type="module"></script>
  <script src="/site/prism-content.js" type="module"></script>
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
topic_icons = dict(zip((topic[0] for topic in topics), ('search','grid','book','user','play','file','chart','studio','ticket-check')))
def feature_rows(rows, symbols, cls=''):
    return '<ul class="feature-rows '+cls+'">'+''.join(f'<li>{svg(symbol)}{t("span",*row)}</li>' for row,symbol in zip(rows,symbols))+'</ul>'
def showcase_filter(key, ar, en, options):
    options = [('all','الكل','All'), *options]
    items = ''.join(f'<option value="{value}" data-ar="{a}" data-en="{e}">{a}</option>' for value,a,e in options)
    return t('label',ar,en,f'for="sample-{key}"')+f'<select id="sample-{key}" data-demo-filter>{items}</select>'

def preview_canvas(key, title, rows):
    heading = '<div class="canvas-heading">'+svg(topic_icons[key])+t('strong',*title)+'</div>'
    if key == 'courses':
        body = t('label','ابحث عن نوع محتوى','Find a content type','for=sample-search')
        body += '<input id="sample-search" type="search" autocomplete="off">'
        body += feature_rows(rows,('grid','book','arrow'),'canvas-cards')
        body += t('p','لا توجد نتائج مطابقة.','No matching results.','data-demo-empty role=status hidden')
    elif key in ('disciplines', 'files'):
        if key == 'disciplines':
            categories = [('health','صحية','Health'),('science','علمية','Science'),('humanities','إنسانية','Humanities')]
            body = showcase_filter(key,'اختر مجموعة','Choose a group',categories)
        else:
            categories = [('notes','ملاحظات','Notes'),('reference','مراجع','References'),('attachment','مرفقات','Attachments')]
            body = showcase_filter(key,'نوع المورد','Resource type',categories)
        body += '<ul class="sample-list">'+''.join(
            f'<li data-kind="{category}">{t("span",ar,en)}</li>'
            for (category, _, _), (ar,en) in zip(categories, rows if key == 'files' else [x[1:] for x in categories])
        )+'</ul>'
    elif key in ('course', 'teacher'):
        explanations = (
            [('تعرّف على محتوى المقرر.','Review what the course covers.'),('تظهر المحاضرات والملفات وفق وصول حسابك.','Your account access determines available lessons and resources.'),('فعّل الوصول داخل التطبيق بعد اختيار المقرر.','Redeem access in the app after choosing the course.')]
            if key=='course' else
            [('تعرض الصفحة نبذة الأستاذ عند توفرها.','The profile presents the instructor’s bio when available.'),('يرتبط التخصص بالمحتوى الذي ينشره الأستاذ.','The discipline relates to the instructor’s published work.'),('اعرض المقررات المتاحة لحسابك داخل التطبيق.','Browse the courses available to your account in the app.')]
        )
        body = ''.join(f'<details class="sample-details">{t("summary",a,e)}{t("p",b,f)}</details>'
                       for (a,e),(b,f) in zip(rows,explanations))
    elif key == 'study':
        body = '<div class="canvas-player" aria-hidden="true">'+svg('play')+'</div>'
        body += t('label','موضع المحاضرة في المعاينة','Lecture position in this preview','for=sample-seek')
        body += '<input id="sample-seek" type="range" min="0" max="100" value="0"><output for="sample-seek">0%</output>'
    elif key == 'progress':
        labels = [('مراجعة الخطة','Review the syllabus'),('متابعة المحاضرة','Follow a lesson'),('مراجعة الموارد','Review resources')]
        body = '<ul class="ready-list">'+''.join(f'<li><label><input type="checkbox" data-sample-progress>{t("span",a,e)}</label></li>' for a,e in labels)+'</ul>'
        body += f'<progress value="0" max="3" {label("تقدم المعاينة","Preview progress")}></progress><output aria-live="polite">0 / 3</output>'
    elif key == 'instructor':
        body = '<ol class="sample-list">'+''.join(
            f'<li{" aria-current=step" if n==0 else ""}>{t("span",a,e)}</li>' for n,(a,e) in enumerate(rows)
        )+'</ol>'+button('الخطوة التالية','Next step','class="btn secondary" data-studio-next','arrow')
    else:
        body = feature_rows(rows,('user','ticket','lock'),'canvas-pills')
        body += link('#quick-activation','إرشادات التفعيل','Activation guidance','text-link','ticket-check')
    return f'<div class="product-canvas canvas-{key}">{heading}{body}</div>'
install_disclosure = f'''<section id="install-guide-inline" class="prism-install-guide glass" aria-labelledby="install-guide-title" hidden>
  <div class="prism-install-head">{t("h2","ثبّت فارموسيا","Install Pharmosia","id=install-guide-title tabindex=-1")}
    {button("إغلاق","Close",'class="control" data-guide-close',"close")}</div>
  <div data-install-guide-body></div>
  {link("/install/","صفحة التثبيت","Installation page","text-link","download","data-prism-install-link")}
</section>'''

hero=f'''
  <section class="wrap hero" aria-labelledby="hero-title">
    <div class="hero-copy">
      <p class="overline">{t("span","التعليم الجامعي","University education")}</p>
      <h1 id="hero-title">{t("span","المعرفة بلا حدود.","Knowledge without limits.")} {t("span","مستقبلك يبدأ هنا.","Your academic journey, reimagined.","class=hero-accent")}</h1>
      {t("p","منصة تجمع الطلاب والأساتذة والمحتوى الجامعي ضمن تجربة تعليمية واحدة، صُممت لتواكب طموحك.","A connected learning experience that brings students, instructors and university education together.","class=intro")}
    </div>
    <div class="hero-actions">
      <div class="actions">{link("/app/","افتح التطبيق","Open app","btn primary","enter","data-prism-open")}{link("/install/","ثبّت التطبيق","Install app","btn secondary","download",'data-install data-install-guide data-prism-install-link')}{link("#explore","استكشف المنصة","Explore the platform","text-link","compass")}</div>
      {install_disclosure}
      <div class="availability">{svg("lock")}<div>{t("strong","التسجيل العام مغلق","Public registration closed")}{t("p","الدخول للحسابات المعتمدة.","Access for approved accounts.")}</div>{link("/help/#account-help","التفاصيل","Details","text-link","help")}</div>
    </div>
    <figure class="hero-art">
      <div class="device-stage">
        <div class="device-orbit" aria-hidden="true"></div>
        <div class="device-main glass">
          <div class="mock-top">{icon}<b>Pharmosia</b><span class="mock-prism" aria-hidden="true">PRISM</span></div>
          <div class="hero-screen">{svg("graduate")}{t("strong","مساحتي الدراسية","My learning space")}</div>
          {feature_rows([("المقررات","Courses"),("الملفات","Resources"),("المحاضرات","Lectures"),("التقدم","Progress")],("book","file","play","chart"),"hero-screen-tools")}
        </div>
        <div class="device-mini glass">{t("span","المحاضرة","Lecture","class=mini-label")}<div class="mini-screen" aria-hidden="true"><svg viewBox="0 0 16 16"><path d="M4 2.5 13 8l-9 5.5Z" fill="currentColor" stroke="none"/></svg></div>{t("strong","ملفات الدرس","Lesson resources")}</div>
      </div>
      {t("figcaption","تصور توضيحي لواجهة التعلّم","Illustration of the learning interface")}
    </figure>
  </section>
  <ul class="wrap hero-highlights glass" aria-label="Pharmosia">
    <li>{link('#ecosystem','تخصصات جامعية','University disciplines','text-link','graduate')}</li>
    <li>{link('#explore','محاضرات وملفات','Lectures and resources','text-link','file')}</li>
    <li>{link('#trust','وصول حسب الحساب','Account-based access','text-link','shield')}</li>
  </ul>'''
tabs=''.join(button(ar,en,f'id="preview-{i}" role="tab" aria-controls="panel-{i}" aria-selected="{str(n==0).lower()}" tabindex="{0 if n==0 else -1}"',topic_icons[i]) for n,(i,ar,en,*_) in enumerate(topics))
panels=''.join(f'<div class="preview-panel" id="panel-{i}" role="tabpanel" tabindex="0" aria-labelledby="preview-{i}"'+(' hidden' if n else '')+'><div class="preview-copy">'+t('h3',a,e)+t('p',p,q)+'</div>'+preview_canvas(i,(a,e),rows)+'</div>' for n,(i,ar,en,a,e,p,q,rows) in enumerate(topics))
show=f'''
  <section class="wrap section" id="explore" aria-labelledby="explore-title">
    {group("explore-title","جولة داخل فارموسيا","Inside Pharmosia",t("p","تصفّح أمثلة توضيحية لمساحات التعلّم والتدريس.","Browse illustrative examples of the learning and teaching spaces."))}
    <div class="showcase glass" data-tabs data-swipe>
      <div class="preview-controls" role="tablist" {label("معاينات التطبيق","App previews")}>{tabs}</div>
      <div id="showcase-panels">{panels}</div>
      <div class="preview-actions">
        {button("السابق","Previous",'class="btn secondary" data-tab-step="-1" disabled',"arrow")}
        <span class="preview-index" data-tab-index aria-hidden="true">1 / 9</span>
        {button("التالي","Next",'class="btn secondary" data-tab-step="1"',"arrow")}
      </div>
      <button type="button" class="btn secondary" id="showcase-expand" aria-expanded="false" aria-controls="showcase-panels">
        {t("span","وسّع المعاينة","Expand preview","data-expand-label")}
        {t("span","قلّص المعاينة","Collapse preview","data-collapse-label hidden")}
      </button>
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
      <div class="actions">{link("/app/?view=signup","مسار الطالب","Student entry","btn primary","graduate")}{link("#quick-activation","إرشادات التفعيل","Activation guidance","btn secondary","ticket-check")}</div>
    </div>
    <div class="role-visual student-visual">
      <div class="product-canvas student-path"><div class="canvas-heading">{svg("graduate")}{t("strong","خطة الدراسة","Study plan")}</div>
        {feature_rows([("استكشف المقرر","Explore the course"),("فعّل الوصول","Activate access"),("ارجع إلى المحاضرة","Return to a lesson")],("search","ticket-check","play"),"role-path")}
      </div>
    </div>
  </section>'''
instructors=f'''
  <section class="wrap section role-split" id="instructors" aria-labelledby="instructors-title">
    <div class="role-copy">
      {t("p","للأساتذة","For instructors","class=overline")}
      {group("instructors-title","أنشئ تجربتك التعليمية الخاصة","Build your own teaching experience",t("p","ابدأ بطلب الانضمام. بعد المراجعة وتفعيل الحساب، جهّز الكورس وأرسله للمراجعة قبل النشر.","Start with an application. After approval and activation, prepare your course and submit it for publication review."))}
      <div class="actions">{link("/app/?view=signup&role=doctor","مسار الأستاذ","Instructor entry","btn primary","studio")}{link("#quick-instructor","إرشادات الأستاذ","Instructor guidance","btn secondary","studio")}</div>
    </div>
    <div class="role-visual instructor-visual">
      <div class="product-canvas studio-path"><div class="canvas-heading">{svg("studio")}{t("strong","مساحة الأستاذ","Instructor workspace")}</div>
        {feature_rows([("طلب ومراجعة المؤهلات","Application and qualification review"),("إعداد المحتوى","Prepare materials"),("إرسال للمراجعة قبل النشر","Submit for publication review")],("shield","file","check"),"role-path")}
      </div>
    </div>
  </section>'''
journeys = [
    ('student','الطالب','Student',[
        ('استكشف المنصة','Explore the platform','تعرّف على مساحات التعلّم والموارد.','Explore the learning spaces and resources.','#explore','compass'),
        ('افتح التطبيق أو ثبّته','Open or install the app','الدخول للحسابات المعتمدة. أنشئ حسابًا عند فتح التسجيل العام.','Access is for approved accounts. Create an account when public registration opens.','#install','download'),
        ('اختر كورسًا متاحًا لحسابك','Choose an eligible course','راجع تفاصيل المقررات المنشورة داخل حسابك.','Review courses published for your account.','#ecosystem','book'),
        ('فعّل وصولك بالكود','Redeem your access code','التفعيل يجري داخل حساب الطالب.','Redeem your code from your student account.','#quick-activation','ticket-check'),
        ('ابدأ الدراسة','Start learning','ارجع إلى المحاضرات والملفات المتاحة لك.','Return to the lessons and files available to you.','/app/','play'),
    ]),
    ('teacher','الأستاذ','Instructor',[
        ('جهّز مؤهلاتك وعينة شرح','Prepare your qualifications and sample','راجع قائمة التجهيز قبل أن تبدأ.','Review the preparation checklist before you start.','#quick-instructor','studio'),
        ('راجع المتطلبات ومسار الانضمام','Review requirements and entry','استكمل الطلب داخل التطبيق عندما يصبح متاحًا.','Complete the application in the app when it becomes available.','/instructor-policy/','file'),
        ('انتظر قرار المراجعة','Wait for the review decision','تُراجع المؤهلات وعينة الشرح ضمن الطلب.','Your qualifications and sample are reviewed with the application.','#quick-instructor','shield'),
        ('فعّل حساب الأستاذ بعد الاعتماد','Activate the instructor account after approval','اتبع الإرشادات الخاصة بحسابك المعتمد.','Follow the instructions for your approved account.','/app/?view=signup&role=doctor','ticket-check'),
        ('جهّز المقرر للمراجعة والنشر','Prepare the course for review and publication','بعد النشر، أدر المحتوى ووصول الطلاب من مساحة الأستاذ.','After publication, manage content and student access in your workspace.','/instructor-policy/','book'),
    ]),
]
def journey_markup():
    controls = dropdown('journey-role','المسار','Journey',[
        ('student','رحلة الطالب','Student journey','graduate'),
        ('teacher','رحلة الأستاذ','Instructor journey','studio'),
    ],'student')
    selectors = dropdown('journey-step','الخطوة','Step',[
        (str(step), f'{step} / 5', f'{step} / 5', 'route') for step in range(1,6)
    ],'1', show_choice_icon=False)
    nodes = ''.join(
        f'<li><button type="button" class="control" {label(f"الخطوة {step}",f"Step {step}")} data-journey-node="{step}">{step}</button></li>'
        for step in range(1,6))
    panels = ''
    for key, ar, en, steps in journeys:
        panels += f'<div id="journey-panel-{key}" data-journey-role="{key}"><ol class="steps">'
        panels += ''.join(
            f'<li value="{number}" data-journey-step>{svg(glyph)}<div>{t("h3",ar,en)}{t("p",desc_ar,desc_en)}{link(href,"افتح الإرشادات","Open guidance","text-link","arrow")}</div></li>'
            for number,(ar,en,desc_ar,desc_en,href,glyph) in enumerate(steps, 1)
        )
        panels += '</ol></div>'
    return f'''<section class="wrap section" id="how" aria-labelledby="how-title">
      {group("how-title","كيف تبدأ؟","How do you get started?")}
      <div class="journey glass" data-journey>
        <div class="journey-selectors" hidden>{controls}{selectors}</div>
        <ol class="journey-track" hidden {label("خطوات الرحلة","Journey steps")}>{nodes}</ol>
        <div aria-live="polite">{panels}</div>
        <div class="journey-actions actions" hidden>
          {button("السابق","Previous",'class="btn secondary" data-journey-prev',"arrow")}
          <output data-journey-count hidden>1 / 5</output>
          {button("التالي","Next",'class="btn primary" data-journey-next',"arrow")}
          {button("ابدأ من جديد","Start over",'class="text-link" data-journey-reset',"route")}
        </div>
      </div>
    </section>'''

trust=f'''
  <section class="wrap section" id="trust" aria-labelledby="trust-title">
    {group("trust-title","وصول واضح إلى حسابك ومحتواك","Clear access to your account and content")}
    <div class="trust-grid">
      {tile("الدخول والخصوصية","Sign-in and privacy","يستخدم التطبيق Google للدخول وتُدار الجلسة بملفات ارتباط.","The app uses Google sign-in and cookies to manage sessions.","","shield")}
      {tile("الوصول إلى المقررات","Course access","يُحدّد الوصول بحسب الحساب وصلاحية التفعيل. احتفظ بالكود لنفسك.","Access depends on your account and activation. Keep your codes private.","","ticket")}
      {tile("مراجعة المحتوى","Content review","تُراجع طلبات الأساتذة والكورسات. تواصل مع الدعم بشأن حقوق المحتوى.","Instructor applications and courses go through review. Contact support with content-rights concerns.","","file")}
    </div>
    <div class="actions">{link("/privacy/","الخصوصية","Privacy","btn secondary","lock")}{link("/content-policy/","حقوق المحتوى","Content rights","btn secondary","shield")}{link("/contact/","الدعم","Support","text-link","chat")}</div>
  </section>'''
device_steps = {
    'android': [('افتح الموقع في Chrome.','Open this site in Chrome.'),('من القائمة اختر تثبيت التطبيق عند توفره.','Choose Install app from the menu if available.')],
    'ios': [('افتح الموقع في Safari.','Open the site in Safari.'),('اختر المشاركة ثم إضافة إلى الشاشة الرئيسية.','Choose Share, then Add to Home Screen.')],
    'ipad': [('افتح الموقع في Safari على iPad.','Open the site in Safari on your iPad.'),('اختر المشاركة ثم إضافة إلى الشاشة الرئيسية.','Choose Share, then Add to Home Screen.')],
    'windows': [('افتح الموقع في Edge أو Chrome.','Open the site in Edge or Chrome.'),('ابحث عن التثبيت في شريط العنوان أو قائمة المتصفح.','Look for Install in the address bar or browser menu.')],
    'macos': [('افتح الموقع في Safari أو Chrome على Mac.','Open this site in Safari or Chrome on your Mac.'),('في Safari ابحث عن إضافة إلى Dock، أو استخدم خيار التثبيت في Chrome إن ظهر.','In Safari look for Add to Dock, or use the Chrome install option if it appears.')],
    'desktop': [('افتح الموقع في متصفح جهازك.','Open the site in your desktop browser.'),('ابحث عن تثبيت التطبيق أو إضافة إلى Dock في Safari عند توفره.','Look for Install app or Add to Dock in Safari, where available.')],
    'telegram': [('اختر فتح في المتصفح من قائمة Telegram.','Choose Open in browser from the Telegram menu.'),('اتبع خطوات المتصفح الخاص بجهازك.','Follow the instructions for your device browser.')],
}
def dropdown(ident, ar, en, items, selected, show_choice_icon=True):
    options = ''.join(f'<option value="{i}" data-ar="{escape(a,quote=True)}" data-en="{escape(e,quote=True)}"'+(' selected' if i==selected else '')+f'>{escape(a)}</option>' for i,a,e,_ in items)
    choices = ''.join(f'<button type="button" role="option" tabindex="-1" data-value="{i}" aria-selected="{str(i==selected).lower()}">{svg(symbol) if show_choice_icon else ""}{t("span",a,e,"class=option-label")}{svg("check","option-check")}</button>' for i,a,e,symbol in items)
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
           ('windows','Windows','Windows','desktop'),('macos','macOS','macOS','desktop'),('desktop','الكمبيوتر','Desktop','desktop'),('telegram','متصفح Telegram','Telegram browser','chat')]
hints = ''.join(f'<div data-device="{i}"'+(' hidden' if i!='desktop' else '')+'>'+feature_rows(device_steps[i],(symbol,'download'),'installation-steps')+'</div>' for i,_,_,symbol in devices)
install=f'''
  <section class="wrap section" id="install" aria-labelledby="install-title">
    <div class="install-panel glass">
      <div class="install-brand" aria-hidden="true"><div class="install-device-art"><img src="/site/icon-180.png" alt="" width="180" height="180" loading="lazy"><b>Pharmosia</b><span>{svg("phone")}{svg("desktop")}</span></div></div>
      <div class="install-copy">
        {group("install-title","فارموسيا على شاشتك الرئيسية","Pharmosia on your home screen")}
        <div data-install-home><div data-install-content>
        {dropdown("install-device","خطوات التثبيت حسب الجهاز","Install instructions by device",devices,"desktop")}
        <div class="device-help" aria-live="polite">{hints}</div>
        <div class="liquid-progress" data-install-progress role="status" hidden>
          <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9" pathLength="100"/><circle cx="12" cy="12" r="9" pathLength="100" class="liquid-progress-arc"/></svg>
          {t("span","بانتظار اختيارك في نافذة المتصفح","Waiting for your choice in the browser")}
        </div>
        {t("p","تعذّر فتح نافذة التثبيت. اتبع الخطوات الموضحة لجهازك.","The install prompt could not open. Follow the steps for your device.","data-install-error role=status hidden")}
        {t("p","أنت تستخدم نافذة التطبيق.","You are using the app window.","data-standalone hidden")}
        {t("p","أُلغي التثبيت. يمكنك استخدام خطوات جهازك.","Installation was dismissed. You can use your device instructions.","data-install-dismissed role=status hidden")}
        {t("p","أنت دون اتصال. افتح التطبيق بعد استعادة الاتصال.","You’re offline. Reconnect to open the app.","data-install-offline role=status hidden")}
        <div class="actions">{button("ثبّت التطبيق","Install app","data-install-direct hidden class=\"btn primary\"","download")}{app}{link("/help/#install-help","مساعدة التثبيت","Install help","text-link","help")}</div>
        </div></div>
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
def quick_panel(key, ar, en, glyph, body):
    return f'''<details class="quick-panel" id="{key}" name="public-guidance">
      <summary>{svg(glyph)}{t("span",ar,en)}{svg("chevron","faq-chevron")}</summary>
      <div class="quick-body">{body}</div>
    </details>'''

activation_roles = dropdown('activation-role','نوع الحساب','Account type',[
    ('student','الطالب','Student','graduate'),
    ('teacher','الأستاذ','Instructor','studio'),
],'student')
activation_instructions = (
    '<div data-activation-role="student">'
    + t('p','أدخل كود التفعيل داخل حسابك في التطبيق بعد اختيار المقرر. راجع الحساب والمقرر إذا تعذّر التفعيل، ولا تشارك الكود مع أي شخص.',
        'Redeem your code from your account in the app after choosing the course. If it fails, check the account and course. Keep your code private.')
    + link('/help/#code-help','مساعدة التفعيل','Activation help','text-link','help')
    + '</div><div data-activation-role="teacher">'
    + t('p','بعد اعتماد الطلب، اتبع تعليمات تفعيل حساب الأستاذ قبل تجهيز المقرر للمراجعة.',
        'After your application is approved, follow the instructions for activating your instructor account before preparing your course for review.')
    + link('/instructor-policy/','سياسة الأساتذة','Instructor policy','text-link','file')
    + '</div>'
)
checklist = [
    ('معلومات التخصص والمؤهلات','Discipline and qualifications'),
    ('عينة شرح للمراجعة','Teaching sample for review'),
    ('حق مشاركة المواد التعليمية','Permission to share teaching materials'),
    ('خطة المقرر والمحاضرات','Course and lesson plan'),
]
ready = ''.join('<li><label><input type="checkbox" data-ready>'+t('span',ar,en)+'</label></li>' for ar,en in checklist)
quick_panels = [
    quick_panel('quick-activation','تفعيل كود','Activate a code','key',
        activation_roles + activation_instructions + app),
    quick_panel('quick-instructor','تجهيز طلب الأستاذ','Prepare an instructor application','studio',
        t('p','استخدم القائمة للتحضير حين يتاح تقديم الطلب. تُراجع المؤهلات وعينة الشرح، ويُراجع المقرر قبل النشر.',
          'Use this checklist to prepare for when applications are available. Qualifications and teaching samples are reviewed, and courses are reviewed before publication.')
        + f'<ul class="ready-list">{ready}</ul>'
        + f'<progress id="ready-progress" value="0" max="{len(checklist)}" {label("تقدم التجهيز","Preparation progress")}></progress>'
        + '<output id="ready-count" for="ready-progress" aria-live="polite">0 / 4</output>'
        + button('مسح التحديد','Clear checklist','class="btn secondary" id="ready-reset" hidden')
        + link('/instructor-policy/','سياسة الأساتذة','Instructor policy','text-link','file')),
    quick_panel('quick-install','خيارات التثبيت','Install options','download',
        t('p','اختر جهازك للحصول على الخطوات. تظهر نافذة التثبيت الأصلية عندما يتيحها المتصفح.',
          'Choose your device for instructions. The native install option appears when your browser offers it.')
        + link('#install','افتح دليل التثبيت','Open install guide','text-link','download','id="install-app" data-install')),
    quick_panel('quick-support','إرشادات الدعم','Support guidance','help',
        faqs([questions[n] for n in (1,5,6)]).replace('id="account-help"','id="inline-account-help"')
        + link('/help/','كل الأسئلة','All help topics','text-link','help')),
    quick_panel('quick-share','مشاركة القناة الرسمية','Share the official channel','share',
        link(official['telegram']['url'],'افتح قناة فارموسيا','Open the Pharmosia channel','text-link','external','target="_blank" rel="noopener noreferrer"')
        + share_controls(official['telegram']['url'], official['telegram']['en'])),
]
guidance = f'<section class="wrap section" id="guidance" aria-labelledby="guidance-title">{group("guidance-title","إرشادات سريعة","Quick guidance")}<div class="quick-list">{"".join(quick_panels)}</div></section>'
community = f'<section class="wrap section" id="community" aria-labelledby="community-title">{group("community-title","حسابات فارموسيا الرسمية","Pharmosia’s official accounts")}{socials()}</section>'

guide_items = [
    ('#quick-activation','تفعيل الكود','Activation help','ticket-check','أكواد code redeem'),
    ('#install','دليل التثبيت','Install guide','download','pwa android ios iphone ipad windows'),
    ('/help/','مركز المساعدة','Help center','help','دعم faq support'),
    ('#community','الحسابات الرسمية','Official accounts','chat','telegram instagram youtube قناة'),
    ('#explore','معاينات التطبيق','App previews','compass','استكشف demo product showcase'),
    ('#ecosystem','التخصصات الجامعية','University disciplines','grid','كورسات catalog courses'),
    ('#students','مسار الطالب','Student entry','graduate','طالب دراسة study'),
    ('#instructors','مسار الأستاذ','Instructor entry','studio','تدريس مؤهلات application teacher'),
    ('#how','رحلة الاستخدام','User journey','route','خطوات start'),
    ('#trust','الثقة والخصوصية','Trust and privacy','shield','account security'),
    ('#public-pages','صفحات الموقع','Public pages','info','terms شروط السياسات accessibility'),
]
guide_results = ''.join(f'<li data-keywords="{escape(keywords, quote=True)}">{link(url,ar,en,"text-link",glyph)}</li>'
                        for url,ar,en,glyph,keywords in guide_items)
guide = f'''<section class="wrap section" id="site-guide" aria-labelledby="guide-title" hidden>
  {group("guide-title","دليل الموقع","Site guide")}
  <label for="guide-query">{t("span","ابحث عن قسم أو إرشاد","Find a section or help topic")}</label>
  <div class="guide-search"><input type="search" autocomplete="off" id="guide-query">
    {button("مسح البحث","Clear search",'class="btn secondary" id="guide-clear"')}
  </div>
  {link_dropdown("guide-actions","خيارات سريعة","Quick options","menu",[
      ("/#quick-activation","إرشادات التفعيل","Activation guidance","ticket-check"),
      ("/#quick-install","تثبيت التطبيق","Install app","download"),
      ("/#quick-support","التواصل والدعم","Contact & support","help"),
  ])}
  <ul id="guide-results">{guide_results}</ul>
  {t("p","لا توجد نتائج مطابقة.","No matching results.","id=guide-empty role=status hidden")}
  <button type="button" class="btn secondary" id="guide-more" aria-expanded="false" aria-controls="guide-results">
    {t("span","عرض جميع الأقسام (11)","Show all sections (11)","data-guide-expand")}
    {t("span","عرض الاختصارات فقط","Show shortcuts only","data-guide-collapse hidden")}
  </button>
</section>'''
# Retain historical fragments with links to the relocated information.
legacy_links = [(i, f'/{i}/', a, e) for i,a,e in official_routes if i in ('privacy','terms','subscriptions')]
legacy_links.extend([
    ('activation-help','/help/#code-help','مساعدة التفعيل','Activation help'),
    ('instructor-guide','/help/#instructor-guide','دليل الأستاذ','Instructor guide'),
])
legacy = ''.join(f'<aside class="wrap legacy-link" id="{i}">{link(path,a,e,"btn secondary")}</aside>'
                 for i,path,a,e in legacy_links)
content_types = (
    ('all','كل المحتوى','All content'),('feature','المميزات','Features'),
    ('release','التحديثات','Release notes'),('announcement','الإعلانات','Announcements'),
    ('guide','الإرشادات','Guides'),('faq','الأسئلة الشائعة','FAQ'),
    ('legal','السياسات','Policies'),('roadmap','خارطة الطريق','Roadmap'),
)
content_center = f'''<section class="wrap section prism-content" id="prism-content" aria-labelledby="prism-content-title" data-prism-content hidden>
  {group("prism-content-title", "تحديثات وإرشادات فارموسيا", "Pharmosia updates and guides")}
  <div class="prism-content-filters">
    <label>{t("span","ابحث في المحتوى","Search content")}<input type="search" data-prism-search maxlength="120"></label>
    <fieldset><legend>{t("span","الفئة","Category")}</legend><div class="actions">
      {''.join(button(ar,en,f'class="btn secondary" data-prism-category="{kind}" aria-pressed="{str(kind=="all").lower()}"') for kind,ar,en in content_types)}
    </div></fieldset>
  </div>
  <div data-prism-items></div>
  {t("p","لا توجد نتائج مطابقة.","No matching content.","data-prism-empty role=status hidden")}
</section>'''

home_announcements = f'''<section class="wrap section" data-prism-announcements aria-labelledby="prism-announcements-title" hidden>
  {group("prism-announcements-title","إعلانات فارموسيا","Pharmosia announcements")}<div data-prism-announcement-items></div>
</section>'''
write(out/'index.html',layout(hero+home_announcements+show+ecosystem+content_center+students+instructors+journey_markup()+trust+guidance+install+homehelp+community+guide+legacy))
cats=[('all','كل المواضيع','All topics','grid'),('install','التثبيت','Installation','download'),('account','الحساب والتسجيل','Accounts and registration','user'),('student','الكورسات والطلاب','Courses and students','graduate'),('instructor','الأساتذة','Instructors','studio'),('code','أكواد التفعيل','Activation codes','ticket')]
help_body=f'<div class="filters"><div class="search-field"><label for="faq-search">{t("span","ابحث في الأسئلة","Search questions")}</label><div>{svg("search")}<input id="faq-search" type="search" autocomplete="off"></div></div>{dropdown("faq-category","الموضوع","Topic",cats,"all")}{button("مسح البحث والتصفية","Clear search and filters",'class="btn secondary" id="faq-reset" hidden')}</div>'+faqs(questions)+t('p','لم نعثر على سؤال يطابق بحثك.','No questions match your search.','id=faq-empty role=status hidden')+f'<div class="actions help-actions">{link("/install/","دليل التثبيت","Installation guide","btn secondary","download")}{link("/contact/","تواصل مع الدعم","Contact support","btn secondary","chat")}</div>'+socials(['support'])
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
    breadcrumb = f'<nav class="breadcrumbs" {label("مسار الصفحة","Breadcrumb")}>{link("/","الرئيسية","Home")}<span aria-current="page">{t("span",ar,en)}</span></nav>'
    if i=='install':
        body=install.replace('<h2 id=install-title', '<h1 id=install-title').replace('</h2>', '</h1>')
        body=body.replace('<div class="install-panel glass">', breadcrumb+'<div class="install-panel glass">',1)
    else:
        body=help_body if i=='help' else ''.join(t('p',*item) for item in content[i])
        if i=='contact': body+=socials()
        elif i!='help': body+=link('/contact/','تواصل مع الدعم','Contact support','btn secondary')
        body=f'<section class="wrap section info-page">{breadcrumb}<div class="section-head">{t("h1",ar,en)}</div>{body}</section>'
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
