#!/usr/bin/env python3
"""Generate the clinical figures used by the cases (pure SVG, no dependencies).
Run: python3 qbank/tools/figures.py   → writes qbank/figures/*.svg
Every figure is drawn from explicit numbers below, so it can be checked and regenerated exactly."""
import math, pathlib, random

OUT = pathlib.Path(__file__).resolve().parent.parent / "figures"
OUT.mkdir(exist_ok=True)
FONT = "font-family='Inter,Segoe UI,Arial,sans-serif'"


def save(name, svg):
    (OUT / f"{name}.svg").write_text(svg.strip() + "\n", encoding="utf-8")
    print("wrote", name)


# ---------------------------------------------------------------- ECG helpers
# 25 mm/s, 10 mm/mV. 1 mm = 4 px  → 1 s = 100 px, 1 mV = 40 px.
MM = 4


def ecg_grid(w, h):
    small, big = MM, 5 * MM
    return (f"<defs><pattern id='g1' width='{small}' height='{small}' patternUnits='userSpaceOnUse'><path d='M{small} 0H0V{small}' fill='none' stroke='#f6c9c9' stroke-width='0.5'/></pattern>"
            f"<pattern id='g5' width='{big}' height='{big}' patternUnits='userSpaceOnUse'><rect width='{big}' height='{big}' fill='url(#g1)'/><path d='M{big} 0H0V{big}' fill='none' stroke='#eea4a4' stroke-width='1.1'/></pattern></defs>"
            f"<rect width='{w}' height='{h}' fill='#fff7f7'/><rect width='{w}' height='{h}' fill='url(#g5)'/>")


def gauss(t, mu, sd, amp):
    return amp * math.exp(-((t - mu) ** 2) / (2 * sd ** 2))


def beat(t, p=True, st=0.0, sag=False, wide=False, t_amp=0.3):
    """Voltage (mV) of one complex at time t (s) after its onset; QRS centred at 0.20 s."""
    v = 0.0
    if p:
        v += gauss(t, 0.08, 0.025, 0.15)
    if wide:  # ventricular ectopic: broad, bizarre, discordant T
        v += gauss(t, 0.19, 0.045, 1.15) - gauss(t, 0.29, 0.04, 0.55) - gauss(t, 0.50, 0.08, 0.5)
        return v
    v += -gauss(t, 0.175, 0.008, 0.12) + gauss(t, 0.20, 0.011, 1.25) - gauss(t, 0.225, 0.010, 0.30)
    if sag:  # digoxin effect: down-sloping 'reverse tick' ST segment merging into a flat/low T
        v += -0.32 * max(0.0, min(1.0, (t - 0.25) / 0.06)) * (1 - max(0.0, min(1.0, (t - 0.42) / 0.12)))
        v += gauss(t, 0.47, 0.05, 0.10)
    else:
        v += gauss(t, 0.44, 0.06, t_amp) + st * (0.25 < t < 0.38)
    return v


def strip(beats, seconds, title, sub, fib=0.0, seed=1, height_mv=3.0):
    """beats: list of (onset_s, kwargs). Returns the SVG of a lead II rhythm strip."""
    rnd = random.Random(seed)
    w, h = int(seconds * 100), int(height_mv * 40) + 2 * MM * 5
    base = h * 0.62
    pts = []
    phases = [rnd.uniform(0, 6.28) for _ in range(4)]
    for i in range(int(seconds * 250) + 1):
        t = i / 250
        v = 0.0
        for onset, kw in beats:
            if -0.05 <= t - onset < 0.75:
                v += beat(t - onset, **kw)
        if fib:
            v += fib * (math.sin(2 * math.pi * 6.3 * t + phases[0]) * 0.6 + math.sin(2 * math.pi * 8.9 * t + phases[1]) * 0.4
                        + math.sin(2 * math.pi * 5.1 * t + phases[2]) * 0.3) + rnd.uniform(-0.012, 0.012)
        pts.append(f"{t * 100:.1f},{base - v * 40:.1f}")
    cal = f"<path d='M8,{base} h8 v-40 h20 v40 h8' fill='none' stroke='#0c1928' stroke-width='1.6'/>"
    return (f"<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 {w} {h + 34}' role='img' aria-label='{title}'>"
            f"<g transform='translate(0,34)'>{ecg_grid(w, h)}{cal}<polyline points='{' '.join(pts)}' fill='none' stroke='#0c1928' stroke-width='1.7' stroke-linejoin='round'/></g>"
            f"<text x='4' y='15' {FONT} font-size='14' font-weight='700' fill='#0c1928'>{title}</text>"
            f"<text x='4' y='29' {FONT} font-size='11.5' fill='#4e6377'>{sub}</text></svg>")


def ecg_af():
    rr = [0.38, 0.55, 0.33, 0.47, 0.62, 0.36, 0.43, 0.52, 0.31, 0.58, 0.40, 0.46, 0.35, 0.50, 0.42, 0.60, 0.34, 0.48, 0.39, 0.56, 0.37, 0.45, 0.53, 0.41]
    t, beats = 0.5, []
    for d in rr:
        if t > 9.6: break
        beats.append((t, {"p": False}))
        t += d
    save("ecg-af", strip(beats, 10, "Lead II rhythm strip — 25 mm/s, 10 mm/mV",
                         "Patient: 68 y, palpitations. Irregularly irregular R–R intervals; no discernible P waves; fibrillatory baseline. Mean ventricular rate ≈ 130/min.",
                         fib=0.055, seed=4))


def ecg_sinus():
    beats = [(0.25 + i * 0.8, {"p": True}) for i in range(13) if 0.25 + i * 0.8 < 9.6]
    save("ecg-sinus", strip(beats, 10, "Lead II — normal sinus rhythm (for comparison)",
                            "Regular R–R intervals (0.80 s = 75/min); every QRS preceded by an upright P wave; PR 0.16 s.", seed=2))


def ecg_dig():
    # AF background (no P waves) with ventricular bigeminy and 'reverse tick' ST depression in conducted beats
    beats, t = [], 0.5
    while t < 9.2:
        beats.append((t, {"p": False, "sag": True}))
        beats.append((t + 0.62, {"p": False, "wide": True}))
        t += 0.62 + 0.98
    save("ecg-digoxin", strip(beats, 10, "Lead II rhythm strip — 25 mm/s, 10 mm/mV",
                              "Patient on digoxin: no P waves (AF), ventricular bigeminy (every other beat broad and bizarre), down-sloping 'reverse tick' ST depression in conducted beats.",
                              fib=0.03, seed=7))


# ---------------------------------------------------------------- charts
def axes_frame(x0, y0, w, h):
    return f"<rect x='{x0}' y='{y0}' width='{w}' height='{h}' fill='#ffffff' stroke='#9fb1c3'/>"


def paracetamol_nomogram():
    W, H, x0, y0, w, h = 760, 470, 70, 40, 660, 360
    tmin, tmax = 0, 24
    ymin, ymax = math.log10(3), math.log10(300)
    X = lambda t: x0 + (t - tmin) / (tmax - tmin) * w
    Y = lambda c: y0 + h - (math.log10(c) - ymin) / (ymax - ymin) * h
    s = [f"<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 {W} {H}' role='img' aria-label='Paracetamol treatment nomogram'>",
         f"<text x='{x0}' y='22' {FONT} font-size='15' font-weight='700' fill='#0c1928'>Paracetamol overdose treatment nomogram (UK, single treatment line)</text>",
         axes_frame(x0, y0, w, h)]
    for c in (3, 5, 10, 20, 30, 50, 100, 150, 200, 300):
        s.append(f"<line x1='{x0}' x2='{x0 + w}' y1='{Y(c):.1f}' y2='{Y(c):.1f}' stroke='#e3e9ef'/><text x='{x0 - 8}' y='{Y(c) + 4:.1f}' text-anchor='end' {FONT} font-size='12' fill='#4e6377'>{c}</text>")
    for t in range(0, 25, 2):
        s.append(f"<line y1='{y0}' y2='{y0 + h}' x1='{X(t):.1f}' x2='{X(t):.1f}' stroke='#eef2f6'/><text x='{X(t):.1f}' y='{y0 + h + 18}' text-anchor='middle' {FONT} font-size='12' fill='#4e6377'>{t}</text>")
    s.append(f"<rect x='{X(0):.1f}' y='{y0}' width='{X(4) - X(0):.1f}' height='{h}' fill='#e9eef3' opacity='.85'/>")
    s.append(f"<text x='{X(2):.1f}' y='{y0 + h / 2:.1f}' text-anchor='middle' {FONT} font-size='11' fill='#4e6377' transform='rotate(-90 {X(2):.1f} {y0 + h / 2:.1f})'>Levels before 4 h are uninterpretable</text>")
    # treatment line: 100 mg/L at 4 h, falling with a 4 h half-life, drawn to 24 h
    pts = " ".join(f"{X(t):.1f},{Y(100 * 0.5 ** ((t - 4) / 4)):.1f}" for t in [4 + i * 0.25 for i in range(81)])
    s.append(f"<polyline points='{pts}' fill='none' stroke='#cf2338' stroke-width='3'/>")
    s.append(f"<text x='{X(12.5):.1f}' y='{Y(62):.1f}' {FONT} font-size='13' font-weight='700' fill='#cf2338'>Treatment line</text>")
    s.append(f"<text x='{X(12.5):.1f}' y='{Y(52):.1f}' {FONT} font-size='11.5' fill='#cf2338'>100 mg/L at 4 h (half-life 4 h)</text>")
    # patient point: 90 mg/L at 6 h (line value at 6 h = 70.7 mg/L)
    px, py = X(6), Y(90)
    s.append(f"<circle cx='{px:.1f}' cy='{py:.1f}' r='7' fill='#0a84ad' stroke='#fff' stroke-width='2'/>")
    s.append(f"<line x1='{px:.1f}' y1='{py:.1f}' x2='{px + 60:.1f}' y2='{py - 40:.1f}' stroke='#0a84ad' stroke-width='1.5'/>")
    s.append(f"<text x='{px + 64:.1f}' y='{py - 44:.1f}' {FONT} font-size='13' font-weight='700' fill='#0a84ad'>Patient: 90 mg/L at 6 h</text>")
    s.append(f"<text x='{x0 + w / 2}' y='{H - 18}' text-anchor='middle' {FONT} font-size='13' fill='#0c1928'>Time since ingestion (hours)</text>")
    s.append(f"<text x='18' y='{y0 + h / 2}' text-anchor='middle' {FONT} font-size='13' fill='#0c1928' transform='rotate(-90 18 {y0 + h / 2})'>Plasma paracetamol (mg/L, log scale)</text>")
    s.append("</svg>")
    save("paracetamol-nomogram", "".join(s))


def inr_chart():
    days = list(range(0, 43, 3))
    inr = [2.4, 2.6, 2.3, 2.5, 2.7, 2.4, 2.6, 2.5, 3.1, 5.4, 9.2, None, None, None, None]
    W, H, x0, y0, w, h = 760, 380, 60, 40, 670, 270
    X = lambda d: x0 + d / 42 * w
    Y = lambda v: y0 + h - v / 10 * h
    s = [f"<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 {W} {H}' role='img' aria-label='INR record'>",
         f"<text x='{x0}' y='22' {FONT} font-size='15' font-weight='700' fill='#0c1928'>Anticoagulation clinic record — INR (target 2.0–3.0)</text>", axes_frame(x0, y0, w, h),
         f"<rect x='{x0}' y='{Y(3):.1f}' width='{w}' height='{Y(2) - Y(3):.1f}' fill='#0e9f86' opacity='.14'/>",
         f"<text x='{x0 + w - 6}' y='{Y(3) - 5:.1f}' text-anchor='end' {FONT} font-size='11.5' fill='#0f7f70'>Target range</text>"]
    for v in range(0, 11, 2):
        s.append(f"<line x1='{x0}' x2='{x0 + w}' y1='{Y(v):.1f}' y2='{Y(v):.1f}' stroke='#eef2f6'/><text x='{x0 - 8}' y='{Y(v) + 4:.1f}' text-anchor='end' {FONT} font-size='12' fill='#4e6377'>{v}</text>")
    for d in range(0, 43, 6):
        s.append(f"<text x='{X(d):.1f}' y='{y0 + h + 18}' text-anchor='middle' {FONT} font-size='12' fill='#4e6377'>Day {d}</text>")
    # antibiotic/antifungal course: day 22-29
    s.append(f"<rect x='{X(22):.1f}' y='{y0}' width='{X(29) - X(22):.1f}' height='{h}' fill='#d8b477' opacity='.22'/>")
    for k, line in enumerate(("Fluconazole 50 mg", "daily, days 22–29")):
        s.append(f"<text x='{X(25.5):.1f}' y='{y0 + 18 + k * 15}' text-anchor='middle' {FONT} font-size='11.5' font-weight='700' fill='#9a7228'>{line}</text>")
    pts = [(d, v) for d, v in zip(days, inr) if v is not None]
    s.append(f"<polyline points='{' '.join(f'{X(d):.1f},{Y(v):.1f}' for d, v in pts)}' fill='none' stroke='#0c1928' stroke-width='2.4'/>")
    for d, v in pts:
        col = "#cf2338" if v > 3 else "#0c1928"
        s.append(f"<circle cx='{X(d):.1f}' cy='{Y(v):.1f}' r='4.5' fill='{col}'/>")
    s.append(f"<text x='{X(30) + 8:.1f}' y='{Y(9.2) + 4:.1f}' {FONT} font-size='13' font-weight='700' fill='#cf2338'>9.2 (today)</text>")
    s.append(f"<text x='{x0 + w / 2}' y='{H - 16}' text-anchor='middle' {FONT} font-size='12.5' fill='#0c1928'>Warfarin dose unchanged throughout: 5 mg daily</text>")
    s.append("</svg>")
    save("inr-chart", "".join(s))


def pef_chart():
    # 10-day diary, morning (am) and evening (pm) PEF in L/min; best 450 L/min
    am = [380, 370, 350, 360, 330, 300, 280, 260, 230, 180]
    pm = [440, 430, 420, 430, 410, 380, 360, 340, 300, 240]
    W, H, x0, y0, w, h = 760, 380, 60, 40, 670, 270
    X = lambda i: x0 + 20 + i * (w - 40) / 9
    Y = lambda v: y0 + h - (v - 100) / 400 * h
    s = [f"<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 {W} {H}' role='img' aria-label='Peak flow diary'>",
         f"<text x='{x0}' y='22' {FONT} font-size='15' font-weight='700' fill='#0c1928'>Peak expiratory flow diary (best = 450 L/min)</text>", axes_frame(x0, y0, w, h)]
    for v in range(100, 501, 50):
        s.append(f"<line x1='{x0}' x2='{x0 + w}' y1='{Y(v):.1f}' y2='{Y(v):.1f}' stroke='#eef2f6'/><text x='{x0 - 8}' y='{Y(v) + 4:.1f}' text-anchor='end' {FONT} font-size='12' fill='#4e6377'>{v}</text>")
    for pc, col in ((0.75, "#a86400"), (0.5, "#cf2338"), (0.33, "#7a0d1c")):
        s.append(f"<line x1='{x0}' x2='{x0 + w}' y1='{Y(450 * pc):.1f}' y2='{Y(450 * pc):.1f}' stroke='{col}' stroke-dasharray='6 5'/>"
                 f"<text x='{x0 + 8}' y='{Y(450 * pc) - 5:.1f}' {FONT} font-size='11.5' fill='{col}'>{int(pc * 100)}% of best ({450 * pc:.0f})</text>")
    for i in range(10):
        s.append(f"<text x='{X(i):.1f}' y='{y0 + h + 18}' text-anchor='middle' {FONT} font-size='12' fill='#4e6377'>D{i + 1}</text>")
    for data, col, lab in ((pm, "#0a84ad", "Evening"), (am, "#0c1928", "Morning")):
        s.append(f"<polyline points='{' '.join(f'{X(i):.1f},{Y(v):.1f}' for i, v in enumerate(data))}' fill='none' stroke='{col}' stroke-width='2.4'/>")
        s += [f"<circle cx='{X(i):.1f}' cy='{Y(v):.1f}' r='4' fill='{col}'/>" for i, v in enumerate(data)]
    s.append(f"<text x='{X(9) - 4:.1f}' y='{Y(118):.1f}' text-anchor='end' {FONT} font-size='12.5' font-weight='700' fill='#cf2338'>Today (D10 am): 180 L/min = 40% of best</text>")
    s.append(f"<g {FONT} font-size='12'><rect x='{x0 + w - 190}' y='{y0 + 12}' width='12' height='3' fill='#0c1928'/><text x='{x0 + w - 172}' y='{y0 + 17}'>Morning</text>"
             f"<rect x='{x0 + w - 104}' y='{y0 + 12}' width='12' height='3' fill='#0a84ad'/><text x='{x0 + w - 86}' y='{y0 + 17}'>Evening</text></g>")
    s.append(f"<text x='{x0 + w / 2}' y='{H - 16}' text-anchor='middle' {FONT} font-size='12.5' fill='#0c1928'>Day of diary (upper respiratory infection began on day 5)</text></svg>")
    save("pef-chart", "".join(s))


def prescription():
    W, H = 640, 470
    rows = [
        ("1.", "Amoxicillin oral suspension 250 mg/5 mL", "Give 5 mL (250 mg) three times daily", "for 5 days"),
        ("2.", "Paracetamol oral suspension 120 mg/5 mL", "Give 15 mL every 4–6 hours when required", "max 4 doses in 24 h"),
        ("3.", "Ibuprofen oral suspension 100 mg/5 mL", "Give 5 mL (100 mg) three times daily", "with or after food"),
    ]
    s = [f"<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 {W} {H}' role='img' aria-label='Prescription'>",
         f"<rect x='1' y='1' width='{W - 2}' height='{H - 2}' rx='14' fill='#fbfdff' stroke='#8ea3b7' stroke-width='1.5'/>",
         f"<rect x='1' y='1' width='{W - 2}' height='58' rx='14' fill='#0c1928'/><rect x='1' y='40' width='{W - 2}' height='20' fill='#0c1928'/>",
         f"<text x='24' y='37' {FONT} font-size='19' font-weight='800' fill='#52e5c5'>℞</text>",
         f"<text x='50' y='36' {FONT} font-size='16' font-weight='700' fill='#ffffff'>Paediatric outpatient prescription</text>",
         f"<text x='{W - 22}' y='36' text-anchor='end' {FONT} font-size='12' fill='#9fb1c3'>Teaching example</text>",
         f"<g {FONT} font-size='13' fill='#0c1928'>",
         "<text x='24' y='92'><tspan font-weight='700'>Patient:</tspan> Child A. (male)</text>",
         "<text x='330' y='92'><tspan font-weight='700'>Age:</tspan> 3 years</text>",
         "<text x='24' y='116'><tspan font-weight='700'>Weight:</tspan> 14 kg</text>",
         "<text x='330' y='116'><tspan font-weight='700'>Allergies:</tspan> none known</text>",
         "<text x='24' y='140'><tspan font-weight='700'>Diagnosis:</tspan> acute otitis media (day 4, fever 38.9 °C)</text></g>",
         "<line x1='24' x2='616' y1='156' y2='156' stroke='#d5dee7'/>"]
    y = 186
    for n, drug, direc, extra in rows:
        s.append(f"<g {FONT} fill='#0c1928'><text x='24' y='{y}' font-size='14' font-weight='700'>{n}</text>"
                 f"<text x='48' y='{y}' font-size='14.5' font-weight='700'>{drug}</text>"
                 f"<text x='48' y='{y + 22}' font-size='13.5' font-style='italic' fill='#24384c'>{direc}</text>"
                 f"<text x='48' y='{y + 42}' font-size='12.5' fill='#4e6377'>{extra}</text></g>")
        y += 76
    s.append(f"<line x1='24' x2='616' y1='{y - 8}' y2='{y - 8}' stroke='#d5dee7'/>")
    s.append(f"<g {FONT} font-size='12.5' fill='#4e6377'><text x='24' y='{y + 18}'>Prescriber signature: ____________</text><text x='616' y='{y + 18}' text-anchor='end'>Date: today</text></g></svg>")
    save("prescription-paeds", "".join(s))


def chads_table():
    rows = [("C", "Congestive heart failure / LV dysfunction", 1), ("H", "Hypertension", 1), ("A₂", "Age ≥ 75 years", 2),
            ("D", "Diabetes mellitus", 1), ("S₂", "Stroke / TIA / thromboembolism", 2), ("V", "Vascular disease (MI, PAD, aortic plaque)", 1),
            ("A", "Age 65–74 years", 1), ("Sc", "Sex category: female", 1)]
    W, H = 640, 60 + 34 * len(rows) + 16
    s = [f"<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 {W} {H}' role='img' aria-label='CHA2DS2-VASc score'>",
         f"<text x='16' y='26' {FONT} font-size='15' font-weight='700' fill='#0c1928'>CHA₂DS₂-VASc stroke-risk score (non-valvular AF)</text>",
         f"<rect x='16' y='40' width='{W - 32}' height='30' fill='#0c1928' rx='6'/>",
         f"<g {FONT} font-size='12.5' font-weight='700' fill='#fff'><text x='30' y='60'>Letter</text><text x='100' y='60'>Risk factor</text><text x='{W - 30}' y='60' text-anchor='end'>Points</text></g>"]
    for i, (k, t, p) in enumerate(rows):
        y = 70 + i * 34
        s.append(f"<rect x='16' y='{y}' width='{W - 32}' height='34' fill='{'#f5f8fb' if i % 2 else '#ffffff'}'/>"
                 f"<g {FONT} fill='#0c1928'><text x='30' y='{y + 22}' font-size='14' font-weight='800'>{k}</text><text x='100' y='{y + 22}' font-size='13.5'>{t}</text>"
                 f"<text x='{W - 30}' y='{y + 22}' text-anchor='end' font-size='14' font-weight='800'>{p}</text></g>")
    s.append("</svg>")
    save("chads-vasc", "".join(s))


if __name__ == "__main__":
    ecg_af(); ecg_sinus(); ecg_dig(); paracetamol_nomogram(); inr_chart(); pef_chart(); prescription(); chads_table()
