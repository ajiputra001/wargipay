"""Cek ketersediaan layanan SMM (suntik sosmed) di VIP Reseller & Digiflazz.

Dijalankan di server: python3 /tmp/check-sosmed.py
"""

import hashlib
import json
import re
import urllib.parse
import urllib.request

ENV = "/opt/wargipay/.env"

SOSMED_RE = re.compile(
    r"sosmed|smm|instagram|tiktok|tiktok|facebook|youtube|twitter|telegram|"
    r"follower|followers|likes|views|viewer|subscriber|subscribers|boost|"
    r"jasa|promote|share|komentar|comment",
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


def post_json(url, body, headers=None):
    data = json.dumps(body).encode()
    request = urllib.request.Request(
        url,
        data=data,
        headers={"Content-Type": "application/json", **(headers or {})},
    )
    with urllib.request.urlopen(request, timeout=90) as response:
        return json.loads(response.read().decode())


def check_vip(env):
    api_id = env.get("VIPAYMENT_API_ID", "").strip()
    api_key = env.get("VIPAYMENT_API_KEY", "").strip()
    base = env.get("VIPAYMENT_BASE_URL", "https://vip-reseller.co.id/api").rstrip("/")
    if not api_id or not api_key:
        print("VIP: kredensial kosong")
        return
    sign = hashlib.md5((api_id + api_key).encode()).hexdigest()
    for path in ["/prepaid", "/game-feature"]:
        try:
            data = urllib.parse.urlencode(
                {"key": api_key, "sign": sign, "type": "services"}
            ).encode()
            request = urllib.request.Request(
                base + path,
                data=data,
                headers={"Content-Type": "application/x-www-form-urlencoded"},
            )
            with urllib.request.urlopen(request, timeout=120) as response:
                payload = json.loads(response.read().decode())
            rows = payload.get("data") or []
            hits = [
                row
                for row in rows
                if SOSMED_RE.search(f"{row.get('category', '')} {row.get('name', '')}")
            ]
            print(f"\nVIP {path}: {len(rows)} item · hit sosmed: {len(hits)}")
            for hit in hits[:10]:
                print("   -", hit.get("name"), "|", hit.get("price"))
        except Exception as error:  # noqa: BLE001
            print(f"VIP {path} ERR: {error}")


def check_digiflazz(env):
    username = env.get("DIGIFLAZZ_USERNAME", "").strip()
    api_key = env.get("DIGIFLAZZ_API_KEY", "").strip()
    base = env.get("DIGIFLAZZ_BASE_URL", "https://api.digiflazz.com/v1").rstrip("/")
    if not username or not api_key:
        print("\nDIGIFLAZZ: kredensial kosong")
        return
    sign = hashlib.md5((username + api_key + "pricelist").encode()).hexdigest()
    body = {"cmd": "prepaid", "username": username, "sign": sign}
    testing = env.get("DIGIFLAZZ_TESTING", "").strip().lower()
    if testing in ("1", "true"):
        body["testing"] = True
    try:
        payload = post_json(f"{base}/price-list", body)
        rows = payload.get("data")
        if not isinstance(rows, list):
            print("\nDIGIFLAZZ: respons tidak valid:", str(payload)[:200])
            return
        categories = {}
        hits = []
        for row in rows:
            category = str(row.get("category") or "").strip()
            categories[category] = categories.get(category, 0) + 1
            if SOSMED_RE.search(f"{category} {row.get('brand', '')} {row.get('product_name', '')}"):
                hits.append(row)
        print(f"\nDIGIFLAZZ: {len(rows)} item")
        print("  kategori:", sorted(categories.items(), key=lambda item: -item[1])[:20])
        print("  hit sosmed:", len(hits))
        for hit in hits[:10]:
            print("   -", hit.get("product_name"), "|", hit.get("price"))
    except Exception as error:  # noqa: BLE001
        print("\nDIGIFLAZZ ERR:", error)


def main():
    env = load_env(ENV)
    check_vip(env)
    check_digiflazz(env)


if __name__ == "__main__":
    main()
