"""Makes assets/card-deal.wav: the sound of a card dealt onto the felt (original, synthesized here).

Soft and easy on the ears, like turning the page of a book: a short airy whoosh that swells and fades, with a
gentle flutter as the card passes and nothing sharp or clicky. The app plays it once per card with a small
change in pitch and volume, so four in a row don't sound identical.
Run: python tools/make_card_deal_sound.py
"""
import wave

import numpy as np

SR = 44100
rng = np.random.default_rng(11)
T = 0.36
n = int(SR * T)
t = np.arange(n) / SR


def band(x, lo, hi, tilt=0.0):
    """Band-limit noise between lo and hi Hz (soft edges), tilted toward the lows when tilt < 0."""
    X = np.fft.rfft(x)
    f = np.fft.rfftfreq(len(x), 1 / SR)
    shape = np.clip((f - lo * 0.6) / (lo * 0.4), 0, 1) * np.clip((hi * 1.6 - f) / (hi * 0.6), 0, 1)
    shape *= (np.maximum(f, 1) / 1000.0) ** tilt
    return np.fft.irfft(X * shape, len(x))


def norm(x):
    return x / np.max(np.abs(x))


noise = rng.standard_normal(n)
air = norm(band(noise, 700, 4200, -1.1))   # the papery whisper
body = norm(band(noise, 250, 1400, -0.5))  # a little warmth underneath

# A smooth swell and fade (no sharp start or end): up over 90 ms, then a long soft tail.
PEAK = 0.09
rise = 0.5 - 0.5 * np.cos(np.pi * np.clip(t / PEAK, 0, 1))
fall = np.exp(-np.clip(t - PEAK, 0, None) / 0.075)
env = rise * fall
# The page's flutter as it passes: a gentle wobble that dies away.
flutter = 1 + 0.22 * np.sin(2 * np.pi * 17 * t) * np.exp(-t / 0.12)
# Brighter as it starts, warmer as it settles.
bright = np.exp(-t / 0.14)

y = (air * (0.45 + 0.55 * bright) + body * 0.7) * env * flutter
y *= np.clip((T - t) / 0.04, 0, 1)
y = norm(y) * 0.38

with wave.open('assets/card-deal.wav', 'wb') as w:
    w.setnchannels(1)
    w.setsampwidth(2)
    w.setframerate(SR)
    w.writeframes((y * 32767).astype('<i2').tobytes())
