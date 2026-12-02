"""Cek katalog VIP Reseller: apakah ada aplikasi drama pendek (Melolo, Loklok, dll).

Dijalankan di server: python3 /tmp/check-vip-drama.py
"""

import hashlib
import json
import re
import urllib.parse
import urllib.request

ENV = "/opt/wargipay/.env"

DRAMA_RE = re.compile(
    r"melolo|loklok|dracin|drama|reelshort|dramabox|shortmax|goodshort|moboreels|"
    r"dreame|flextv|playlet|kalos|youku|viki|wetv|iqiyi|bstation|short",
    re.I,
)


def load_env(path):
    env = {}
    for line in open(path):
        line = line.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        key, value = line.split("=", 1)
        env[key.strip()] = value.strip().strip('"')
    return env


def main():
    env = load_env(ENV)
    api_id = env.get("VIPAYMENT_API_ID", "").strip()
    api_key = env.get("VIPAYMENT_API_KEY", "").strip()
    base = env.get("VIPAYMENT_BASE_URL", "https://vip-reseller.co.id/api").rstrip("/")
    sign = hashlib.md5((api_id + api_key).encode()).hexdigest()
    print("id:", bool(api_id), "key:", bool(api_key), "base:", base)

    for path in ["/prepaid", "/game-feature"]:
        try:
            data = urllib.parse.urlencode(
                {"key": api_key, "sign": sign, "type": "services"}
            ).encode()
            req = urllib.request.Request(
                base + path,
                data=data,
                headers={"Content-Type": "application/x-www-form-urlencoded"},
            )
            with urllib.request.urlopen(req, timeout=120) as response:
                payload = json.loads(response.read().decode())

            rows = payload.get("data") or []
            print(f"\n{path} result={payload.get('result')} count={len(rows)}")

            if not rows:
                print("  message:", str(payload.get("message"))[:120])
                continue

            categories = {}
            hits = []
            for row in rows:
                category = str(row.get("category") or "").strip()
                categories[category] = categories.get(category, 0) + 1
                text = f"{row.get('brand', '')} {row.get('name', '')}"
                if DRAMA_RE.search(text):
                    hits.append(
                        (
                            row.get("brand"),
                            row.get("name"),
                            row.get("price"),
                            row.get("status"),
                        )
                    )

            top = sorted(categories.items(), key=lambda item: -item[1])[:20]
            print("  kategori:", top)
            print("  hit dracin:", len(hits))
            for hit in hits[:20]:
                print("   -", hit)
        except Exception as error:  # noqa: BLE001
            print(f"{path} ERR: {error}")


if __name__ == "__main__":
    main()
