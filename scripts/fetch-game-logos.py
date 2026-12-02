"""Ambil ikon aplikasi/logo game dari Google Play (og:image) untuk 20 game teratas.

Jalankan: python3 scripts/fetch-game-logos.py
Output  : /tmp/game-logos/<key>.png (belum dinormalisasi)
"""

import json
import os
import re
import urllib.parse
import urllib.request

OUT = "/tmp/game-logos"
UA = {"User-Agent": "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/124 Safari/537.36"}

# key -> nama pencarian di Play Store (fallback ke Commons kalau gagal)
GAMES = {
    "mobilelegends": "Mobile Legends Bang Bang",
    "freefire": "Free Fire",
    "honkaistarrail": "Honkai Star Rail",
    "revelation": "Revelation Infinite Journey",
    "valorant": "Valorant",
    "metalslug": "Metal Slug Awakening",
    "psn": "PlayStation App",
    "arenabreakout": "Arena Breakout",
    "steam": "Steam",
    "ragnarokx": "Ragnarok X Next Generation",
    "honkaiimpact": "Honkai Impact 3rd",
    "identityv": "Identity V",
    "zepeto": "ZEPETO",
    "bloodstrike": "Blood Strike",
    "lordsmobile": "Lords Mobile",
    "roblox": "Roblox",
    "deltaforce": "Delta Force",
    "eggyparty": "Eggy Party",
    "leagueoflegends": "League of Legends Wild Rift",
    "dragonheir": "Dragonheir Silent Gods",
    "undawn": "Undawn",
}


def get(url: str) -> str:
    request = urllib.request.Request(url, headers=UA)
    with urllib.request.urlopen(request, timeout=30) as response:
        return response.read().decode("utf-8", errors="ignore")


def first_package(query: str) -> str | None:
    try:
        html = get(f"https://play.google.com/store/search?q={urllib.parse.quote(query)}&c=apps&hl=en")
        matches = re.findall(r"/store/apps/details\?id=([A-Za-z0-9_.]+)", html)
        for package in matches:
            if package.count(".") >= 2:
                return package
    except Exception:
        return None
    return None


def icon_url(package: str) -> str | None:
    try:
        html = get(f"https://play.google.com/store/apps/details?id={package}&hl=en")
        match = re.search(r'<meta[^>]+property="og:image"[^>]+content="([^"]+)"', html)
        return match.group(1) if match else None
    except Exception:
        return None


def main() -> None:
    os.makedirs(OUT, exist_ok=True)
    results = {}
    for key, name in GAMES.items():
        package = first_package(name)
        if not package:
            print(f"{key:16s} SKIP (tidak ditemukan)")
            continue
        url = icon_url(package)
        if not url:
            print(f"{key:16s} SKIP (og:image kosong) · {package}")
            continue
        try:
            request = urllib.request.Request(url, headers=UA)
            with urllib.request.urlopen(request, timeout=30) as response:
                data = response.read()
            path = os.path.join(OUT, f"{key}.png")
            open(path, "wb").write(data)
            results[key] = {"package": package, "bytes": len(data)}
            print(f"{key:16s} OK {package} ({len(data)//1024} KB)")
        except Exception as error:  # noqa: BLE001
            print(f"{key:16s} ERR {error}")

    json.dump(results, open(os.path.join(OUT, "manifest.json"), "w"), indent=2)


if __name__ == "__main__":
    main()
