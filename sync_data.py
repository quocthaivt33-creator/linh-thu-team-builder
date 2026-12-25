import os
import re
import urllib.request

BASE_URL = "https://d167nndrwe73cl.cloudfront.net/"
SOURCE_HTML = BASE_URL + "petsinfo_public_2.html"
SAVE_DIR = "."

# Danh sách các file giao diện/dịch thuật riêng của bạn sẽ KHÔNG bị ghi đè
IGNORE_FILES = {"app1.js", "app2.js", "translations.js"}

html = urllib.request.urlopen(SOURCE_HTML).read().decode("utf-8")
js_files = re.findall(r'<script[^>]+src=["\']([^"\']+\.js)["\']', html)

for js_path in js_files:
    if js_path.startswith("http") and not js_path.startswith(BASE_URL):
        continue
    
    full_url = js_path if js_path.startswith("http") else BASE_URL + js_path.lstrip("/")
    file_name = os.path.basename(js_path.split("?")[0])
    
    if file_name in IGNORE_FILES:
        print(f"Bỏ qua file hệ thống/giao diện: {file_name}")
        continue

    save_path = os.path.join(SAVE_DIR, file_name)
    print(f"Đang cập nhật: {full_url} -> {save_path}")
    urllib.request.urlretrieve(full_url, save_path)

print("Hoàn tất đồng bộ dữ liệu!")

