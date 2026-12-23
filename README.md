# 🏛️ The Endurance Freak — Monica Macaes

**Live dashboard → [strava-auto-report.vercel.app](https://strava-auto-report.vercel.app)**

A training log built on one idea: **show up every day.** Swim, bike, run — synced from Strava automatically at noon, analyzed with machine learning, and tracked toward two goals.

## 🎯 Goals
- **Sydney Half Marathon** — May 2027
- **Ironman 70.3** — before turning 20

## 📈 The consistency
- **100+ activities** since June 2026
- From a first 1 km run to **15 km long runs**
- Training across 🇧🇷 São Paulo, Campos do Jordão, Ilhabela and 🇺🇸 Chapel Hill, Durham, Memphis
- Every week logged, every run measured, nothing skipped in the data

## ⚙️ How it works
| | |
|---|---|
| **Daily sync** | A Mac agent reads my Strava every day at 12:00 (AppleScript + Safari) |
| **ML** | scikit-learn flags outliers (treadmill / GPS errors) and predicts 5k, 10k and half times |
| **Dashboard** | Static site on Vercel — weekly/monthly volume, heart rate, records, map, photos |
| **Coach** | Weekly schedule with AI adjustments (editor only) |

Built with JavaScript, Python, scikit-learn, Leaflet and Vercel.

> *Discipline is choosing what you want most over what you want now.*

<sub>Setup notes (PT): [docs/SETUP-pt.md](docs/SETUP-pt.md)</sub>
