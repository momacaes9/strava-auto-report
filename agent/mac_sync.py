"""Daily Strava sync through YOUR Google Chrome on this Mac (already logged in). No new login, no robot browser.

Needs once: Chrome > View > Developer > "Allow JavaScript from Apple Events".
Run:  python3 mac_sync.py --setup   (saves the site password)
      python3 mac_sync.py --dry     (reads + scikit-learn, sends nothing)
      ./install_daily.sh mac        (every day at 12:00)
"""
import argparse, getpass, json, stat, subprocess, sys, time
import requests
from strava_sync import parse_row, dedupe, analyze, HOME, CONF, SITE, TRAINING

JS = r"""JSON.stringify({next: !!document.querySelector("button.next_page:not([disabled]), .pagination .next_page a"),
 rows: [...document.querySelectorAll('tr')].map(tr => { const a = tr.querySelector("a[href*='/activities/']");
  return {id: a ? (a.getAttribute('href').match(/activities\/(\d+)/) || [])[1] : null, cells: [...tr.querySelectorAll('td')].map(td => td.innerText)}; })})"""
CLICK = "(document.querySelector(\"button.next_page:not([disabled]), .pagination .next_page a\")||{click(){}}).click()"


def osa(script):
    r = subprocess.run(["osascript", "-e", script], capture_output=True, text=True)
    if r.returncode:
        msg = r.stderr.strip()
        if "JavaScript" in msg and "Apple Events" in msg or "-1743" in msg or "not allowed" in msg.lower():
            sys.exit("Safari: Settings > Advanced > Show features for web developers, then Develop > Developer Settings > Allow JavaScript from Apple Events. (Chrome: View > Developer > Allow JavaScript from Apple Events.) Also allow Terminal in System Settings > Privacy > Automation.")
        sys.exit("Chrome automation failed: " + msg)
    return r.stdout.strip()


import os
SAFARI = os.environ.get("BROWSER", "safari").lower() == "safari"


def js(code):
    code = code.replace("\\", "\\\\").replace('"', '\\"')
    if SAFARI:
        return osa(f'tell application "Safari" to do JavaScript "{code}" in current tab of window 1')
    return osa(f'tell application "Google Chrome" to tell active tab of window 1 to execute javascript "{code}"')


def scrape(pages=30):
    if SAFARI:
        osa(f'tell application "Safari"\nactivate\nif (count of windows) = 0 then make new document\nset URL of current tab of window 1 to "{TRAINING}"\nend tell')
    else:
        osa(f'tell application "Google Chrome"\nif (count of windows) = 0 then make new window\nset URL of active tab of window 1 to "{TRAINING}"\nend tell')
    rows = []
    for _ in range(pages):
        for _ in range(30):
            time.sleep(1)
            if "login" in js("location.href"):
                sys.exit("Chrome is not logged in to Strava. Open strava.com in Chrome and log in with Google once.")
            data = json.loads(js(JS) or "{}")
            if any(r["id"] for r in data.get("rows", [])):
                break
        before = len(rows)
        for g in data.get("rows", []):
            r = parse_row(g["cells"], g["id"])
            if r and not any(x["id"] == r["id"] for x in rows):
                rows.append(r)
        if not data.get("next") or len(rows) == before:
            break
        js(CLICK)
        time.sleep(2)
    return dedupe(rows)


def main():
    ap = argparse.ArgumentParser(); ap.add_argument("--setup", action="store_true"); ap.add_argument("--dry", action="store_true")
    a = ap.parse_args(); HOME.mkdir(exist_ok=True)
    if a.setup:
        CONF.write_text(json.dumps({"password": getpass.getpass("Site password (the one for Edit): ")})); CONF.chmod(stat.S_IRUSR | stat.S_IWUSR)
        print("Saved. Now: python3 mac_sync.py --dry"); return
    acts = scrape(); model = analyze(acts)
    print(f"{len(acts)} activities read from the browser.")
    if model:
        print(f"scikit-learn: {model['runs']} runs, {model['outliers']} outliers, trend {model['trend']:+} s/km/month")
        for p in model["predict"]:
            t = p["time"]; print(f"  {p['km']:>7} km -> {t//3600}:{t%3600//60:02d}:{t%60:02d}")
    if a.dry: return
    s = requests.Session()
    if s.post(f"{SITE}/api/login", json=json.loads(CONF.read_text()), timeout=30).status_code != 200:
        sys.exit("Site login failed. Run --setup again.")
    r = s.put(f"{SITE}/api/activities", json={"acts": [{k: v for k, v in x.items() if k != "day"} for x in acts], "model": model}, timeout=60)
    print("Sent to the site." if r.ok else f"Site refused: {r.status_code}")


if __name__ == "__main__":
    main()
