import os
import re
import urllib.request

BASE_URL = "https://d167nndrwe73cl.cloudfront.net/"
SOURCE_HTML = BASE_URL + "petsinfo_public_2.html"
SAVE_DIR = "."
IGNORE_FILES = {"app1.js", "app2.js", "translations.js"}

html = urllib.request.urlopen(SOURCE_HTML).read().decode("utf-8")

# 1. Tìm tất cả các file .js xuất hiện ở bất kỳ đâu trong mã nguồn HTML
js_files = set(re.findall(r'["\']([^"\']*?\.js)(?:\?[^"\']*)?["\']', html))

# Bổ sung ép tải các file data lõi phòng trường hợp trang nguồn load động
core_files = {"pet-data.js", "card-data.js", "skill-stat-data.js", "image-data.js", "localization.js"}
js_files.update(core_files)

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
        print(f"Đang cập nhật: {full_url} -> {save_path}")
    except Exception as e:
        print(f"Bỏ qua {file_name} (không tồn tại trên nguồn)")

# 2. Dự phòng: Nếu window.DATA nằm thẳng trong HTML thì trích xuất ra pet-data.js
match = re.search(r'(window\.DATA\s*=\s*\{.*?\};)', html, re.DOTALL)
if match:
    with open(os.path.join(SAVE_DIR, "pet-data.js"), "w", encoding="utf-8") as f:
        f.write(match.group(1))
    print("Đã trích xuất trực tiếp window.DATA từ HTML vào pet-data.js")

print("Hoàn tất đồng bộ dữ liệu!")
