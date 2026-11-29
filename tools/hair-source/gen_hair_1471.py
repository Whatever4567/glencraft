"""GLX-MDLHAIR strand textures, generated procedurally (no source images).
Original work for Glencraft, dedicated to the public domain under CC0 1.0
(https://creativecommons.org/publicdomain/zero/1.0/).
Output: assets/tex/hair-strand-1471.webp (1024, base colour, sRGB) and hair-strand-1471-n.webp (512) (tangent-space normal).
Strands run along V (the lock direction of the scottish-base-v2 hair UVs); both textures tile in U and V."""
import numpy as np, sys
from PIL import Image
N = 1024; rng = np.random.default_rng(1471)
def periodic_noise_1d(n, fmin, fmax, slope):
    f = np.fft.rfftfreq(n, 1 / n); amp = np.where((f >= fmin) & (f <= fmax), 1 / np.maximum(f, 1) ** slope, 0)
    spec = amp * np.exp(2j * np.pi * rng.random(len(f))); x = np.fft.irfft(spec, n); return x / (np.abs(x).max() + 1e-9)
def periodic_noise_2d(n, fmax):
    fy = np.fft.fftfreq(n, 1 / n)[:, None]; fx = np.fft.rfftfreq(n, 1 / n)[None, :]; r = np.hypot(fx, fy)
    spec = np.where((r > 0) & (r <= fmax), 1 / np.maximum(r, 1) ** 1.6, 0) * np.exp(2j * np.pi * rng.random(r.shape))
    x = np.fft.irfft2(spec, (n, n)); return x / (np.abs(x).max() + 1e-9)
u = np.arange(N) / N; v = np.arange(N)[:, None] / N
# strands wander a little along their length (so they never read as ruled stripes)
wander = 0.0035 * np.sin(2 * np.pi * (v + 0.13)) + 0.003 * periodic_noise_2d(N, 4)[:, :1]
def sample(sig, shift):  # sig is 1-D periodic over u; read it at u + shift (per row)
    x = (u[None, :] + shift) * N; i0 = np.floor(x).astype(int) % N; t = x - np.floor(x); return sig[i0] * (1 - t) + sig[(i0 + 1) % N] * t
clump = sample(periodic_noise_1d(N, 5, 9, 0.5), wander * 0.5)          # 5-9 soft locks per tile
fine = sample(periodic_noise_1d(N, 60, 220, 0.6), wander)             # strand groups
hair = sample(periodic_noise_1d(N, 220, 480, 0.3), wander * 1.3)      # single fibres
along = periodic_noise_2d(N, 12)                                      # slow tone change along the lock
h = 0.50 + 0.17 * clump + 0.20 * fine + 0.11 * hair + 0.05 * along
h = np.clip(h, 0, 1)
# medium brown (Steve-like, no ginger): deep root brown -> warm mid brown highlight
dark = np.array([34, 23, 15]) / 255; mid = np.array([74, 52, 35]) / 255; light = np.array([118, 86, 60]) / 255
t = h[..., None]; col = np.where(t < 0.5, dark + (mid - dark) * (t / 0.5), mid + (light - mid) * ((t - 0.5) / 0.5))
Image.fromarray((np.clip(col, 0, 1) * 255 + 0.5).astype(np.uint8)).save(sys.argv[1] + '/hair-strand-1471.jpg', quality=88, optimize=True)
# normal map: fibres are round in U, smooth along V, kept gentle so phones do not sparkle
height = 0.6 * fine + 0.4 * hair + 0.3 * clump
dx = (np.roll(height, -1, 1) - np.roll(height, 1, 1)) * 0.5 * 18; dy = (np.roll(height, -1, 0) - np.roll(height, 1, 0)) * 0.5 * 4
n = np.dstack([-dx, -dy, np.ones_like(dx)]); n /= np.linalg.norm(n, axis=2, keepdims=True)
Image.fromarray(((n * 0.5 + 0.5) * 255 + 0.5).astype(np.uint8)).save(sys.argv[1] + '/hair-strand-1471-n.jpg', quality=90, optimize=True)
print('ok')
