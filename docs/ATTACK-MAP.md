# Live attack map

`/attack-map/` shows a live sample of attacks on decoy servers (honeypots): where they come from, where they land, what they are after and what to do about it. Nothing on it is simulated.

## Files

| File | What it is |
| --- | --- |
| `attack-map/index.html`, `attack-map.css`, `attack-map.js` | The page. No inline script or style, and no request to another site. |
| `api/attackmap/`, `api/shared/attackmap.js` | The feed, `/api/attackmap`. It asks the sources, cuts their answers down and caches them. |
| `api/shared/_attackmap.test.js` | The feed's tests. |
| `data/attack-map-world.json` | Country outlines, names and positions. Built by `scripts/build_attack_map_world.mjs`. |
| `tools/e2e-attack-map.js` | Browser checks. |

## Where the figures come from

| Source | Used for | How often each copy of the function asks | Terms |
| --- | --- | --- | --- |
| Deutsche Telekom Security, [Sicherheitstacho](https://www.sicherheitstacho.eu) | Everything on the page except "Real websites" | While a visible tab is playing: one alerts call and one counters call every 20 seconds, services every 30 seconds, the rest every 15 minutes. Telekom returns at most 35 alerts in that one call. A hidden tab, Pause, or five minutes without activity stops the page asking. | A public page needs Telekom's permission. Keep it on file. |
| Cloudflare Radar | "Real websites": attacks Cloudflare blocked for its customers, added up over 7 days | Four calls an hour, and none without a token | CC BY-NC 4.0: credit on the page, no commercial use. Check before any sponsored use. |
| Natural Earth, `mledoze/countries` | Outlines; country names and positions | Never, the file is built once | Public domain; Open Database License 1.0 (credit, and share changes to the data under the same licence) |

## Settings

All are optional. They are application settings on the Static Web App. Never put a token in the repository or in a workflow file.

- `ATTACKMAP_RADAR_TOKEN` switches on "Real websites". In the Cloudflare dashboard create a custom API token with the single permission Account > Radar > Read. Without it the view stays hidden, no call is made to Cloudflare, and the rest of the page is unaffected. A mistyped token also just leaves the view off.
- `ATTACKMAP_UPSTREAM` replaces the address of Telekom's API.
- `ATTACKMAP_RADAR_UPSTREAM` is for tests and is ignored unless its host is `localhost`, `127.0.0.1` or `[::1]`.

## Rules that keep it honest

- Countries only. No IP address leaves the function. Neither does the alert text (`requestString`), which can hold usernames and passwords that attackers tried: the function reads a port number from it and nothing else.
- A target is where a decoy server sits, not a victim. A source is the country of the last machine used, not who is behind it. If a country is not known it stays "Unknown", and the map marks only the end it knows.
- The page says how far behind the feed is. It says "Feed delayed" after 50 seconds without a new batch, and "Feed unavailable" when there is nothing to show.
- The page asks for the feed every 20 seconds while it is visible and in use. It plays each batch of up to 35 real alerts out across those 20 seconds. Each arc travels slowly and leaves a longer glow, so several stay visible at once. Nothing is invented, and an alert is not replayed as if it were new. Counters roll from the previous real reading to the new one, and never invent a figure. After five minutes without a tap, click, key or scroll, the page pauses, stops asking, and shows "Tap to resume" in place of Pause. That control works with the keyboard and a screen reader. Resuming asks for the live feed again.
- A hidden tab does not poll. Pause also stops polling.
- The function answers 502 only when alerts or counters have no usable copy. If another part of Telekom's API stops answering, an older copy stands in (10 minutes for counters and services, an hour for "What changed today", 6 hours for the rest), the part is named in `stale`, and the page says which figures may be out of date.
- "Web paths being probed" are strings chosen by attackers. Only letters, digits and `. _ - /` pass, up to 49 characters, and they are shown as plain text, never as links.

## What the feed sends (schema 1)

```
schema 1 · recorded false · capturedAt · source · lagSeconds · pollSeconds
stale    [names of the parts that could not be refreshed]      (only when there are any)
stats    {minute, fiveMinutes, hour, day}
types    {service: alerts in the last minute}
month    {label "YYYY-MM", sources [[country, n]], targets [[country, n]]}
ports    {days 7, top [[port, n]]}
urls     {days 1, top [[path, n]]}
trend    {from, stepHours 1, series {service: [24 numbers]}}
changes  {hours 24, rows [[port, last 24 hours, average day this week]]}
batches  [{t "HH:MM:SS", alerts [[source, target, service, port]]}]
radar    {source, days 7, from, to, pairs, origins, ddosTargets, ukSources}      (only with a token)
```

The page follows `pollSeconds`. If traffic grows, raise `POLL_SECONDS` in `api/shared/attackmap.js`. Only a visible tab that is in use asks, and only that often.

## What changed today

The last 24 hours for each port, against an average day this week. A rise is named at 1.5 times the average day or more, a fall at two thirds or less, three of each at most, and only for ports with 250,000 alerts or more on one side. The limits are `CHANGE_UP`, `CHANGE_DOWN`, `CHANGE_SHOWN` and `CHANGE_FLOOR` in `attack-map.js`. A port that is new to the list this week has nothing to be compared with, so it is left out.

## Does this affect you?

Fixed text in `attack-map/index.html`. The standards are GOV Assured's own reading. The page says so, and that taking these steps does not mean you meet either standard.

| Card | Cyber Essentials v3.3 | CAF v4.0 |
| --- | --- | --- |
| Phone systems | Firewalls, Secure Configuration | B4.b |
| Remote login | Firewalls, User Access Control | B2.a |
| Databases and file shares | Firewalls | B4.a |
| Websites | Security Update Management, Secure Configuration | B4.d |
| Web floods (DDoS) | Not covered | B5.b, D1.a |

Nothing checks this text automatically. Read it again when NCSC changes one of the linked pages, when Cyber Essentials or the CAF gets a new version, and when the next Cyber security breaches survey comes out (the phishing figures are from 2025/26).

## Checks

```bash
node api/shared/_attackmap.test.js
cd tools && B=<site> node e2e-attack-map.js           # made-up feed, no outside calls
cd tools && B=<site> LIVE=1 node e2e-attack-map.js    # after publishing: also asks the site's own feed
```
