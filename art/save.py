"""save.py in.png out: makes the files for the site. The ground's shade fades out at the edges, so that no edge shows on the page."""
import sys
import numpy as np
from PIL import Image

im = Image.open(sys.argv[1]).convert("RGBA")
a = np.asarray(im).astype(np.float32)
h, w = a.shape[:2]
fade = lambda n, part: np.clip(np.minimum(np.arange(n), np.arange(n)[::-1]) / (n * part), 0, 1)
ramp = np.minimum.outer(fade(h, .09), fade(w, .07))
shade = np.clip(1 - a[..., :3].max(axis=2) / 24, 0, 1)  # shade is black, things aren't
soft = np.maximum(a[..., 3] - 9, 0) * 255 / 246  # the faint shade that lies everywhere
a[..., 3] = a[..., 3] * (1 - shade) + soft * ramp * shade
im = Image.fromarray(a.round().astype(np.uint8), "RGBA")
im.save(sys.argv[2] + ".webp", quality=82, method=6, alpha_quality=85)
if w == 1800:
    im.resize((1080, 720), Image.LANCZOS).save(sys.argv[2] + "-small.webp", quality=78, method=6, alpha_quality=80)
