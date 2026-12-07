"""Makes assets/card-deal.wav: one playing card dealt onto poker felt (original, synthesized here).

A soft papery slide that dulls as the card slows, then a gentle landing: a low thump with a crisp little tick.
The app plays it once per card with a small change in pitch and volume, so four in a row don't sound identical.
Run: python tools/make_card_deal_sound.py
"""
import wave

import numpy as np

SR = 44100
rng = np.random.default_rng(7)
T = 0.44
n = int(SR * T)
t = np.arange(n) / SR


def band(x, lo, hi, tilt=0.0):
    """Band-limit noise between lo and hi Hz (soft edges), with a gentle tilt toward lows (tilt < 0)."""
    X = np.fft.rfft(x)
    f = np.fft.rfftfreq(len(x), 1 / SR)
    shape = np.clip((f - lo * 0.6) / (lo * 0.4), 0, 1) * np.clip((hi * 1.6 - f) / (hi * 0.6), 0, 1)
    shape *= (np.maximum(f, 1) / 1000.0) ** tilt
    return np.fft.irfft(X * shape, len(x))


def norm(x):
    return x / np.max(np.abs(x))


# The slide: brighter while the card moves fast, duller as it slows, running right up to the landing.
SLIDE_END = 0.33
noise = rng.standard_normal(n)
bright = band(noise, 2500, 9000, -0.3)
soft = band(noise, 500, 3500, -0.6)
env = np.clip(t / 0.018, 0, 1) * np.clip((SLIDE_END - t) / 0.16, 0, 1) ** 1.2
env *= 0.75 + 0.25 * np.sin(np.pi * np.clip(t / SLIDE_END, 0, 1))
flutter = np.interp(t, np.linspace(0, T, 60), 1 + 0.18 * rng.standard_normal(60))  # the felt's grain
fast = np.clip(1 - t / SLIDE_END, 0, 1)
slide = (bright * fast * 0.9 + soft * (0.55 + 0.45 * (1 - fast))) * env * flutter

# The landing: a soft low thump, a crisp tick, and a short papery flap.
TC = 0.30
k = np.clip(t - TC, 0, None)
on = t >= TC
thump = np.sin(2 * np.pi * (170 * k - 1200 * k * k)) * np.exp(-k / 0.022) * on
tick = band(rng.standard_normal(n), 3000, 11000) * np.exp(-k / 0.0045) * on
flap = band(rng.standard_normal(n), 800, 4000, -0.4) * np.exp(-k / 0.03) * on

y = 0.62 * norm(slide) + 0.38 * norm(thump) + 0.30 * norm(tick) + 0.22 * norm(flap)
y *= np.clip((T - t) / 0.03, 0, 1)
y = norm(y) * 0.6

with wave.open('assets/card-deal.wav', 'wb') as w:
    w.setnchannels(1)
    w.setsampwidth(2)
    w.setframerate(SR)
    w.writeframes((y * 32767).astype('<i2').tobytes())
