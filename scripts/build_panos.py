"""Convert the source 360 strips into web-ready WebP files.

Usage: python3 scripts/build_panos.py <source-dir> <out-dir>
Each source file is mapped to a scene id below. Outputs <id>-8k.webp, <id>-4k.webp, <id>-thumb.webp.
"""
import os, sys, json
from PIL import Image, ImageOps

Image.MAX_IMAGE_PIXELS = None

SCENES = {
    "plaza":      "4F2BD2A2-366D-4976-8444-1D6CE97E64E1.JPG",
    "west-lot":   "F492FB9E-5DD3-490D-899D-5B56864B67FC.JPG",
    "tracks":     "1D1A153A-1021-4D1B-895C-99ED552CF699.JPG",
    "north-door": "D79C1F6E-ED2C-4EF0-A90C-18EC7F5433A3.JPG",
    "baggage":    "039406CD-81E6-4F0F-8B70-ACAF81127C07.JPG",
    "portico":    "08A404A4-B6B2-408A-9D51-B6F9AE3ECFD7.JPG",
    "vestibule":  "C00CC06B-5E8C-4858-82FA-5CBFAB33F254.JPG",
    "hall-south": "3383B863-3639-410C-A03D-383EC3B6BF98.JPG",
    "hall":       "55463AF8-BA7A-4521-BA95-9BBD18A16A9A.JPG",
    "mural":      "A64DA6F0-62CA-4BBE-B23C-D99683118459.JPG",
    "hall-north": "66DF2BBC-E3C3-4C29-A3D9-4A85396A4FA2.JPG",
    "lunchroom":  "9C82A2EF-0BAA-4C2A-AAD7-809BF578BC71.JPG",
}

def main(src, out):
    os.makedirs(out, exist_ok=True)
    meta = {}
    for sid, fn in SCENES.items():
        im = ImageOps.exif_transpose(Image.open(os.path.join(src, fn))).convert("RGB")
        w, h = im.size
        meta[sid] = {"w": w, "h": h, "aspect": round(w / h, 4)}
        for tag, tw, q in (("8k", 8192, 80), ("4k", 4096, 78), ("thumb", 768, 60)):
            th = round(h * tw / w)
            im.resize((tw, th), Image.LANCZOS).save(os.path.join(out, f"{sid}-{tag}.webp"), "WEBP", quality=q, method=6)
        print(sid, w, h, flush=True)
    with open(os.path.join(out, "meta.json"), "w") as f:
        json.dump(meta, f, indent=1)

if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2])
