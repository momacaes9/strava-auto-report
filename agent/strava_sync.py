"""Daily Strava sync that runs on your own computer.

It opens strava.com/athlete/training in a browser profile where you are logged in,
reads every activity row (sport, date, name, link, time, distance, climb),
uses scikit-learn to flag outliers and predict race times,
and sends everything to your site (the same place the Sync button writes to).

First run:   python3 strava_sync.py --setup     (a window opens: log in to Strava once)
Every day:   python3 strava_sync.py             (headless; install_daily.sh schedules it at 12:00)
"""
import argparse, datetime as dt, getpass, json, math, os, re, stat, sys
from pathlib import Path

import numpy as np
import requests
from playwright.sync_api import sync_playwright

HOME = Path.home() / ".strava-sync"
PROFILE = HOME / "browser"
CONF = HOME / "config.json"
SITE = os.environ.get("SITE_URL", "https://strava-auto-report.vercel.app")
TRAINING = "https://www.strava.com/athlete/training"

SPORT = {"run": "run", "trail run": "run", "virtual run": "run", "ride": "ride", "virtual ride": "ride", "e-bike ride": "ride",
         "mountain bike ride": "ride", "gravel ride": "ride", "swim": "swim", "walk": "walk", "hike": "walk",
         "weight training": "strength", "crossfit": "strength", "workout": "other", "yoga": "other", "pilates": "other"}
DEFAULT = re.compile(r"^(Morning|Afternoon|Evening|Night|Lunch) (Run|Ride|Walk|Hike|Swim)$", re.I)


def secs(t):
    s = 0
    for p in t.split(":"):
        s = s * 60 + int(p)
    return s


def to_km(txt):
    m = re.search(r"([\d.,]+)\s*(km|mi|m|yd)\b", txt or "")
    if not m:
        return 0.0
    n = float(m.group(1).replace(",", ""))
    return {"km": n, "mi": n * 1.609344, "m": n / 1000, "yd": n * 0.0009144}[m.group(2)]


def to_m(txt):
    m = re.search(r"([\d.,]+)\s*(m|ft)\b", txt or "")
    if not m:
        return 0
    n = float(m.group(1).replace(",", ""))
    return round(n * 0.3048 if m.group(2) == "ft" else n)


def parse_row(cells, act_id):
    if len(cells) < 5:
        return None
    sp, date, name, time, dist = [c.strip() for c in cells[:5]]
    elev = cells[5].strip() if len(cells) > 5 else "0 m"
    s = SPORT.get(sp.lower())
    d = re.search(r"(\d{1,2})/(\d{1,2})/(\d{4})", date)
    if not s or not d or not re.fullmatch(r"\d+(:\d+){1,2}", time):
        return None
    day = f"{d.group(3)}-{int(d.group(1)):02d}-{int(d.group(2)):02d}"
    return {"id": int(act_id) if act_id else None, "n": name, "s": s, "d": f"{day}T12:00", "day": day,
            "km": round(to_km(dist), 2), "mt": secs(time), "el": to_m(elev)}


def dedupe(acts):
    """Garmin uploads appear twice: a default-named copy with 0 m climb next to the real one."""
    keep = []
    for a in acts:
        twin = any(b is not a and b["day"] == a["day"] and b["s"] == a["s"] and (b["el"] > 0 or not DEFAULT.match(b["n"])) for b in acts)
        if not (DEFAULT.match(a["n"]) and not a["el"] and twin):
            keep.append(a)
    return keep


def open_browser(p, headless):
    """Use the real Google Chrome when it is installed: Google sign-in refuses Playwright's own Chromium."""
    opts = dict(headless=headless, viewport={"width": 1280, "height": 900},
                args=["--disable-blink-features=AutomationControlled"], ignore_default_args=["--enable-automation"])
    try:
        return p.chromium.launch_persistent_context(str(PROFILE), channel="chrome", **opts)
    except Exception:
        return p.chromium.launch_persistent_context(str(PROFILE), **opts)


def scrape(headless=True, pages=30):
    rows = []
    with sync_playwright() as p:
        ctx = open_browser(p, headless)
        page = ctx.pages[0] if ctx.pages else ctx.new_page()
        page.goto(TRAINING, wait_until="domcontentloaded")
        if "login" in page.url:
            ctx.close()
            sys.exit("Not logged in to Strava. Run:  python3 strava_sync.py --setup")
        for _ in range(pages):
            page.wait_for_selector("tr a[href*='/activities/']", timeout=20000)
            got = page.eval_on_selector_all("tr", """trs => trs.map(tr => {
                const a = tr.querySelector("a[href*='/activities/']");
                return {id: a ? (a.getAttribute('href').match(/activities\\/(\\d+)/) || [])[1] : null,
                        cells: [...tr.querySelectorAll('td')].map(td => td.innerText)};
            })""")
            before = len(rows)
            for g in got:
                r = parse_row(g["cells"], g["id"])
                if r and not any(x["id"] == r["id"] for x in rows):
                    rows.append(r)
            nxt = page.query_selector("button.next_page:not([disabled]), .pagination .next_page a, button[aria-label*='Next']:not([disabled])")
            if not nxt or len(rows) == before:
                break
            nxt.click()
            page.wait_for_timeout(1500)
        ctx.close()
    return dedupe(rows)


def analyze(acts):
    """scikit-learn: flag odd runs (treadmill/GPS errors) and predict race times from the rest."""
    from sklearn.ensemble import IsolationForest
    from sklearn.linear_model import HuberRegressor

    runs = [a for a in acts if a["s"] == "run" and a["km"] >= 1 and a["mt"] > 0]
    if len(runs) < 8:
        return {}
    start = min(dt.date.fromisoformat(a["day"]) for a in runs)
    X = np.array([[math.log(a["km"]), a["el"] / a["km"], (dt.date.fromisoformat(a["day"]) - start).days] for a in runs])
    pace = np.array([a["mt"] / a["km"] for a in runs])

    iso = IsolationForest(contamination=0.15, random_state=7).fit(np.c_[X[:, :2], pace])
    ok = (iso.predict(np.c_[X[:, :2], pace]) == 1) & (pace >= 270) & (pace <= 480)
    for a, good in zip(runs, ok):
        a["outlier"] = not bool(good)

    model = HuberRegressor().fit(X[ok], pace[ok])  # robust to the odd runs that are left
    today = (dt.date.today() - start).days
    def predict(km):
        p = float(model.predict([[math.log(km), 8, today]])[0])
        return {"km": km, "pace": round(p), "time": round(p * km)}
    trend = float(model.coef_[2]) * 30  # seconds per km per month (negative = getting faster)
    return {"at": dt.datetime.now(dt.timezone.utc).isoformat(timespec="seconds"), "runs": int(ok.sum()), "outliers": int((~ok).sum()),
            "trend": round(trend, 1), "predict": [predict(5), predict(10), predict(21.0975)]}


def site_session(conf):
    s = requests.Session()
    r = s.post(f"{SITE}/api/login", json={"password": conf["password"]}, timeout=30)
    if r.status_code != 200:
        sys.exit(f"Site login failed ({r.status_code}). Run --setup again to update the password.")
    return s


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--setup", action="store_true", help="log in to Strava once and save the site password")
    ap.add_argument("--dry", action="store_true", help="scrape and analyze, but do not send")
    args = ap.parse_args()
    HOME.mkdir(exist_ok=True)

    if args.setup:
        with sync_playwright() as p:
            ctx = open_browser(p, False)
            page = ctx.pages[0] if ctx.pages else ctx.new_page()
            page.goto("https://www.strava.com/login")
            print("Log in to Strava in the window that opened.")
            print("If Google blocks the sign-in, use 'Log in with email' instead (Strava > Forgot password creates one for your Google account).")
            input("When you see your Strava dashboard, press Enter here… ")
            ctx.close()
        pw = getpass.getpass("Site password (the one for Edit): ")
        CONF.write_text(json.dumps({"password": pw}))
        CONF.chmod(stat.S_IRUSR | stat.S_IWUSR)
        print("Saved. Now run:  python3 strava_sync.py --dry")
        return

    acts = scrape()
    model = analyze(acts)
    print(f"{len(acts)} activities read from Strava.")
    if model:
        print(f"scikit-learn: {model['runs']} runs used, {model['outliers']} outliers; trend {model['trend']:+} s/km per month")
        for p in model["predict"]:
            print(f"  {p['km']:>7} km  ->  {p['time'] // 3600}:{p['time'] % 3600 // 60:02d}:{p['time'] % 60:02d}  ({p['pace'] // 60}:{p['pace'] % 60:02d}/km)")
    if args.dry:
        return
    conf = json.loads(CONF.read_text())
    s = site_session(conf)
    body = {"acts": [{k: v for k, v in a.items() if k != "day"} for a in acts], "model": model}
    r = s.put(f"{SITE}/api/activities", json=body, timeout=60)
    print("Sent to the site." if r.ok else f"Site refused: {r.status_code} {r.text[:200]}")


if __name__ == "__main__":
    main()
