"""Contact sheet of numbered shots: python sheet.py base.jpg count [cols] [width]"""
import sys
from PIL import Image
base, n = sys.argv[1], int(sys.argv[2]); cols = int(sys.argv[3]) if len(sys.argv) > 3 else 2; w = int(sys.argv[4]) if len(sys.argv) > 4 else 760
im = [Image.open(base.replace(".jpg", f"-{i}.jpg")) for i in range(n)]; h = round(w * im[0].height / im[0].width); s = Image.new("RGB", (w * cols, h * ((n + cols - 1) // cols)))
for i, a in enumerate(im): s.paste(a.resize((w, h), Image.LANCZOS), (i % cols * w, i // cols * h))
s.save(base.replace(".jpg", "-sheet.jpg"), quality=88)
