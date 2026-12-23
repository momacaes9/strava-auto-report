// Runs on strava.com/athlete/training in your own browser: reads the visible rows and opens the site's Sync with them.
(() => {
  if (!/strava\.com\/athlete\/training/.test(location.href)) { location.href = "https://www.strava.com/athlete/training"; return; }
  const rows = [...document.querySelectorAll("tr")].map((tr) => {
    const a = tr.querySelector("a[href*='/activities/']");
    const id = a && (a.getAttribute("href").match(/activities\/(\d+)/) || [])[1];
    const c = [...tr.querySelectorAll("td")].map((td) => td.innerText.trim().replace(/\s+/g, " "));
    return id && c.length >= 5 ? [id, ...c.slice(0, 6)].join("\t") : null;
  }).filter(Boolean);
  if (!rows.length) { alert("No activities found on this page."); return; }
  const data = btoa(unescape(encodeURIComponent(rows.join("\n"))));
  window.open("https://strava-auto-report.vercel.app/#import=" + data, "_blank");
})();
