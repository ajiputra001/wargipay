"""Bangun aset brand Wargipay (mark + lockup + ikon) dari logo sumber.

Sumber: /run/media/ajiputra/Data Ajiputra/LOGO AJIPUTRA/wp.png
Output: public/ (web) dan mobile/assets/brand/ (aplikasi)
"""

from PIL import Image, ImageDraw, ImageFont
import os

SRC = "/run/media/ajiputra/Data Ajiputra/LOGO AJIPUTRA/wp.png"
ROOT = "/run/media/ajiputra/Data Ajiputra/PROJECT VS CODE/PROJECT PPOB/project 2"
WEB = os.path.join(ROOT, "public")
MOBILE = os.path.join(ROOT, "mobile", "assets", "brand")

FONT_BOLD = "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"

BLUE = (36, 104, 247, 255)      # #2468F7 dari logo
INK = (11, 18, 32, 255)         # teks gelap
WHITE = (255, 255, 255, 255)


def load_mark() -> Image.Image:
    img = Image.open(SRC).convert("RGBA")
    img = img.crop(img.getbbox())
    return img


def recolor_white(mark: Image.Image) -> Image.Image:
    """Hitam → putih, biru → biru muda; dipakai pada latar gelap/biru."""
    out = mark.copy()
    px = out.load()
    w, h = out.size
    for y in range(h):
        for x in range(w):
            r, g, b, a = px[x, y]
            if a == 0:
                continue
            # hitam → putih, biru logo → biru muda (tetap terbaca di latar biru)
            if r < 70 and g < 70 and b < 70:
                px[x, y] = (255, 255, 255, a)
            elif b > 140 and b - r > 40:
                px[x, y] = (147, 197, 253, a)
    return out


def fit_height(img: Image.Image, height: int) -> Image.Image:
    ratio = height / img.height
    return img.resize((max(1, round(img.width * ratio)), height), Image.LANCZOS)


def icon_square(mark: Image.Image, size: int, pad_ratio: float, bg=WHITE) -> Image.Image:
    canvas = Image.new("RGBA", (size, size), bg)
    target = round(size * (1 - 2 * pad_ratio))
    m = mark.copy()
    ratio = min(target / m.width, target / m.height)
    m = m.resize((max(1, round(m.width * ratio)), max(1, round(m.height * ratio))), Image.LANCZOS)
    canvas.alpha_composite(m, ((size - m.width) // 2, (size - m.height) // 2))
    return canvas


def draw_tracked(draw, xy, text, font, fill, tracking=0):
    x, y = xy
    for ch in text:
        draw.text((x, y), ch, font=font, fill=fill)
        x += draw.textlength(ch, font=font) + tracking


def tracked_width(draw, text, font, tracking=0):
    return sum(draw.textlength(ch, font=font) + tracking for ch in text) - (tracking if text else 0)


def lockup(mark: Image.Image, dark_bg: bool, W=1917, H=430) -> Image.Image:
    canvas = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    draw = ImageDraw.Draw(canvas)

    mark_h = 320
    m = fit_height(mark, mark_h)

    f_main = ImageFont.truetype(FONT_BOLD, 196)
    f_tag = ImageFont.truetype(FONT_BOLD, 60)

    text_main_ink = WHITE if dark_bg else INK
    pay_color = (147, 197, 253, 255) if dark_bg else BLUE
    tag_color = (226, 232, 240, 255) if dark_bg else (51, 65, 85, 255)

    word1, word2 = "Wargi", "pay"
    tagline = "DISTRIBUTOR DIGITAL"
    tracking = 9

    w1 = draw.textlength(word1, font=f_main)
    w2 = draw.textlength(word2, font=f_main)
    text_w = int(w1 + w2)

    gap = 42
    total_w = int(m.width + gap + text_w)
    start_x = int(max(24, (W - total_w) // 2))

    # baseline blok teks: wordmark di atas, tagline di bawah
    main_bbox = draw.textbbox((0, 0), "Wargipay", font=f_main)
    main_h = main_bbox[3] - main_bbox[1]
    tag_h = 62
    block_h = main_h + 18 + tag_h
    text_top = (H - block_h) // 2
    mark_y = int((H - m.height) // 2)

    canvas.alpha_composite(m, (start_x, mark_y))

    tx = start_x + m.width + gap
    ty = int(text_top - main_bbox[1])

    draw.text((tx, ty), word1, font=f_main, fill=text_main_ink)
    # rapatkan sedikit pasangan "i"+"p" seperti logo asli
    draw.text((int(tx + w1 - 10), ty), word2, font=f_main, fill=pay_color)

    draw_tracked(
        draw,
        (int(tx + 4), int(text_top + main_h + 16)),
        tagline,
        f_tag,
        tag_color,
        tracking=tracking,
    )

    return canvas


def main():
    os.makedirs(WEB, exist_ok=True)
    os.makedirs(MOBILE, exist_ok=True)

    mark = load_mark()
    mark_white = recolor_white(mark)

    # ── Mark transparan (untuk web & app) ─────────────────────────────────
    mark_1024 = icon_square(mark, 1024, pad_ratio=0.06, bg=(255, 255, 255, 0))
    mark_1024.save(os.path.join(WEB, "logo-mark.png"), optimize=True)
    mark_1024.save(os.path.join(MOBILE, "logo-mark.png"), optimize=True)

    # mark putih untuk permukaan gelap/biru (web landing, dsb.)
    mark_1024_white = icon_square(recolor_white(mark), 1024, pad_ratio=0.06, bg=(255, 255, 255, 0))
    mark_1024_white.save(os.path.join(WEB, "logo-mark-white.png"), optimize=True)

    # foreground adaptive icon: mark dengan margin aman
    fg = icon_square(mark, 1024, pad_ratio=0.18, bg=(255, 255, 255, 0))
    fg.save(os.path.join(MOBILE, "logo-mark-foreground.png"), optimize=True)

    # ikon aplikasi (tile putih)
    icon_1024 = icon_square(mark, 1024, pad_ratio=0.16, bg=WHITE)
    icon_1024.save(os.path.join(MOBILE, "app-icon.png"), optimize=True)

    # ── Lockup horizontal ─────────────────────────────────────────────────
    light = lockup(mark, dark_bg=False)
    dark = lockup(mark_white, dark_bg=True)

    light.save(os.path.join(WEB, "logo-wargipay.png"), optimize=True)
    dark.save(os.path.join(WEB, "logo-wargipay-dark.png"), optimize=True)
    light.save(os.path.join(MOBILE, "logo-wargipay.png"), optimize=True)
    dark.save(os.path.join(MOBILE, "logo-wargipay-dark.png"), optimize=True)

    # ── Ikon web / PWA ────────────────────────────────────────────────────
    icon_square(mark, 512, pad_ratio=0.16, bg=WHITE).save(
        os.path.join(WEB, "icon-512.png"), optimize=True
    )
    icon_square(mark, 192, pad_ratio=0.16, bg=WHITE).save(
        os.path.join(WEB, "icon-192.png"), optimize=True
    )
    icon_square(mark, 180, pad_ratio=0.16, bg=WHITE).save(
        os.path.join(WEB, "apple-touch-icon.png"), optimize=True
    )
    ico_sizes = [16, 32, 48, 64]
    icons = [icon_square(mark, s, pad_ratio=0.14, bg=WHITE) for s in ico_sizes]
    icons[-1].save(os.path.join(WEB, "favicon.ico"), sizes=[(s, s) for s in ico_sizes])

    for name in ["logo-mark.png", "logo-wargipay.png", "logo-wargipay-dark.png",
                 "icon-512.png", "icon-192.png", "apple-touch-icon.png", "favicon.ico"]:
        path = os.path.join(WEB, name)
        print(f"{name:26s} {os.path.getsize(path)//1024} KB")

    print("--- mobile ---")
    for name in ["logo-mark.png", "logo-mark-foreground.png", "app-icon.png",
                 "logo-wargipay.png", "logo-wargipay-dark.png"]:
        path = os.path.join(MOBILE, name)
        print(f"{name:26s} {os.path.getsize(path)//1024} KB")


if __name__ == "__main__":
    main()
