"""Siapkan logo operator & brand (provider) untuk aplikasi.

Sumber:
  - Wikimedia Commons (logo resmi berlisensi merek, dipakai sebagai penanda layanan)
  - Google Play (ikon aplikasi Bstation)
  - Tri: gambar publik "3 (Tri)" dari hasil pencarian pengguna

Jalankan: python3 scripts/build-provider-logos.py
Output  : mobile/assets/brand/providers/<id>.png
"""

from __future__ import annotations

import json
import os
import urllib.parse
import urllib.request

from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "mobile", "assets", "brand", "providers")
CACHE = "/tmp/brand-source-logos"

UA = {"User-Agent": "WargipayAssets/1.0 (admin@wargipay.id)"}

COMMONS = {
    "telkomsel": "File:Telkomsel (2021).svg",
    "indosat": "File:Indosat Ooredoo Hutchison.svg",
    "axis": "File:Axis logo 2015.svg",
    "xl": "File:XL Axiata 2014.svg",
    "smartfren": "File:Smartfren (2019).svg",
    "netflix": "File:Netflix 2015 logo.svg",
    "disney": "File:Disney+ Hotstar 2024.svg",
    "iqiyi": "File:IQIYI logo (2022).svg",
    "prime": "File:Prime Video logo (2024).svg",
    "spotify": "File:Spotify New Full Logo RGB Green.png",
    "vidio": "File:Vidio logo.svg",
    "viu": "File:Viu logo.svg",
    "wetv": "File:Wetv-july-2024-logo.svg",
    "youtube": "File:YouTube Logo 2017.svg",
    "dana": "File:Logo dana blue.svg",
    "gopay": "File:GoPay logo.svg",
    "ovo": "File:Logo ovo purple.svg",
    "perplexity": "File:Perplexity AI logo.svg",
    "gemini": "File:Google Gemini icon 2025.svg",
}

DIRECT = {
    # logo "3" (Tri) — sumber gambar publik
    "tri": "https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcQl_ZpDmZXm4k9XQXvhIsuH7uqi4r8jQCySO5umpB4hRA&s=10",
    # ikon aplikasi Bstation dari Google Play
    "bstation": "https://play-lh.googleusercontent.com/GRaGILWLQ783himRR36yRjD2mKo1nyHkMCuBuVMTM1UIqlcwzWns54KVGi8w6I4Ea52Oh2yCBF6cbRpPex66zQ=s0-br30",
    # Aplikasi premium
    "chatgpt": "https://img.icons8.com/color/512/chatgpt.png",
    "telegram": "https://img.icons8.com/color/512/telegram-app.png",
    "picsart": "https://img.icons8.com/color/512/picsart.png",
    "canva": "https://uxwing.com/wp-content/themes/uxwing/download/brands-and-social-media/canva-icon.png",
    "capcut": "https://www.icosix.com/uploads/icons/2026/03/capcut.png",
    # ikon aplikasi ShopeePay dari Google Play
    "shopeepay": "https://play-lh.googleusercontent.com/TwrKtwhbq3qgO8ydyTYEmY-eNsjgZ4WODS-MrheYWext4EHon7u5ZuDLrm826tG6Wk6pL40j3hkiDHdmAXrt=s0-br30",
}


def commons_thumb(title: str, width: int = 720) -> str | None:
    url = (
        "https://commons.wikimedia.org/w/api.php?action=query&format=json"
        "&prop=imageinfo&iiprop=url"
        f"&iiurlwidth={width}&titles={urllib.parse.quote(title)}"
    )
    req = urllib.request.Request(url, headers=UA)
    data = json.load(urllib.request.urlopen(req, timeout=25))
    for _, page in data.get("query", {}).get("pages", {}).items():
        info = page.get("imageinfo", [{}])[0]
        return info.get("thumburl") or info.get("url")
    return None


def download(url: str, dest: str) -> None:
    if os.path.exists(dest) and os.path.getsize(dest) > 0:
        return
    req = urllib.request.Request(url, headers=UA)
    with urllib.request.urlopen(req, timeout=60) as response, open(dest, "wb") as handle:
        handle.write(response.read())


def trim(img: Image.Image) -> Image.Image:
    img = img.convert("RGBA")
    alpha = img.getchannel("A")
    if alpha.getextrema() == (255, 255):
        # latar putih penuh: potong margin putih
        rgb = img.convert("RGB")
        bg = Image.new("RGB", img.size, (255, 255, 255))
        from PIL import ImageChops

        diff = ImageChops.difference(rgb, bg)
        box = diff.getbbox()
        return img.crop(box) if box else img
    box = alpha.getbbox()
    return img.crop(box) if box else img


def normalize(img: Image.Image, max_w=520, max_h=260, pad_ratio=0.06) -> Image.Image:
    img = trim(img)
    w, h = img.size
    scale = min(max_w / w, max_h / h, 1.0)
    if scale < 1.0:
        img = img.resize((max(1, round(w * scale)), max(1, round(h * scale))), Image.LANCZOS)
    pad = round(max(img.width, img.height) * pad_ratio)
    canvas = Image.new("RGBA", (img.width + pad * 2, img.height + pad * 2), (0, 0, 0, 0))
    canvas.alpha_composite(img, (pad, pad))
    return canvas


def main() -> None:
    os.makedirs(OUT, exist_ok=True)
    os.makedirs(CACHE, exist_ok=True)

    for key, title in COMMONS.items():
        dest = os.path.join(CACHE, f"{key}.png")
        try:
            url = commons_thumb(title)
            if not url:
                print(f"!! {key}: URL tidak ditemukan")
                continue
            download(url, dest)
        except Exception as error:  # noqa: BLE001
            print(f"!! {key}: {error}")

    for key, url in DIRECT.items():
        dest = os.path.join(CACHE, f"{key}.png")
        try:
            download(url, dest)
        except Exception as error:  # noqa: BLE001
            print(f"!! {key}: {error}")

    for name in sorted(os.listdir(CACHE)):
        if not name.endswith(".png"):
            continue
        key = name[:-4]
        try:
            img = Image.open(os.path.join(CACHE, name))
            out = normalize(img)
            target = os.path.join(OUT, f"{key}.png")
            out.save(target, optimize=True)
            print(f"{key:12s} {out.size[0]}x{out.size[1]}  {os.path.getsize(target)//1024} KB")
        except Exception as error:  # noqa: BLE001
            print(f"!! {key}: {error}")


if __name__ == "__main__":
    main()
