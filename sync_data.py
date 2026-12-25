import os
import re
import shutil
import urllib.request

BASE_URL = "https://d167nndrwe73cl.cloudfront.net/"
SOURCE_PAGES = [
    BASE_URL + "petsinfo_public_2.html",
    BASE_URL + "skillcard_public.html"
]
SAVE_DIR = "."
IGNORE_FILES = {"app1.js", "app2.js", "translations.js", "nature-icons.js", "talent-addon.js"}

js_files = {
    "pet-data.js", "pet-info-data.js",
    "card-data.js", "card-ids.js",
    "card-catalogue-data.js", "card-catalogue.js",
    "skill-stat-data.js", "reader-skill-stats.js",
    "image-data.js", "reader-images.js", "reader-images-data.js",
    "localization.js", "pet3d-data.js", "reader-pet3d.js"
}

for page_url in SOURCE_PAGES:
    try:
        html = urllib.request.urlopen(page_url).read().decode("utf-8")
        found = re.findall(r'["\']([^"\']*?\.js)(?:\?[^"\']*)?["\']', html)
        js_files.update(found)
    except Exception as e:
        print(f"Không đọc được {page_url}: {e}")

for js_path in js_files:
    if js_path.startswith("http") and not js_path.startswith(BASE_URL):
        continue
    full_url = js_path if js_path.startswith("http") else BASE_URL + js_path.lstrip("/")
    file_name = os.path.basename(js_path.split("?")[0])
    
    if not file_name or file_name in IGNORE_FILES:
        continue

    save_path = os.path.join(SAVE_DIR, file_name)
    try:
        urllib.request.urlretrieve(full_url, save_path)
        print(f"Đã cập nhật: {file_name}")
    except Exception:
        pass

# Đồng bộ tên file giữa CloudFront và web của bạn
if os.path.exists("pet-data.js"):
    shutil.copyfile("pet-data.js", "pet-info-data.js")
    print("Đã đồng bộ pet-data.js -> pet-info-data.js")

if os.path.exists("reader-images.js"):
    shutil.copyfile("reader-images.js", "reader-images-data.js")
    print("Đã đồng bộ reader-images.js -> reader-images-data.js")

# Tải từ điển gốc mới nhất về để bổ sung từ mới
try:
    urllib.request.urlretrieve(BASE_URL + "translations.js", "translations-cn.js")
    print("Đã tải translations-cn.js")
except Exception:
    pass

print("Hoàn tất đồng bộ 100%!")
