#!/usr/bin/env python3
"""Writes the slot machine's sounds (apps/mobile/assets/sounds/*.wav), all made from scratch.

Run from the repository root: python3 scripts/make-machine-sounds.py
"""
import math
import random
import struct
import wave

RATE = 22050
OUT = 'apps/mobile/assets/sounds'


def write(name, samples):
    with wave.open(f'{OUT}/{name}.wav', 'wb') as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(RATE)
        w.writeframes(
            b''.join(struct.pack('<h', int(max(-1, min(1, x)) * 30000)) for x in samples)
        )


random.seed(7)

# Tick: a cassette spine clicking past, a short bright click.
n = int(RATE * 0.03)
write('tick', [
    (random.uniform(-1, 1) * 0.5 + math.sin(2 * math.pi * 1900 * i / RATE) * 0.6)
    * math.exp(-i / (RATE * 0.004))
    for i in range(n)
])

# Clunk: the VCR catching the tape, a low thump with a little rattle.
n = int(RATE * 0.22)
write('clunk', [
    math.sin(2 * math.pi * (95 - 40 * i / n) * i / RATE) * 0.9 * math.exp(-i / (RATE * 0.05))
    + random.uniform(-1, 1) * 0.25 * math.exp(-i / (RATE * 0.012))
    for i in range(n)
])

# Fanfare: a short bright arpeggio (C, E, G, C), soft square waves.
out = []
for freq, length in [(523.25, 0.11), (659.25, 0.11), (783.99, 0.11), (1046.5, 0.42)]:
    for i in range(int(RATE * length)):
        t = i / RATE
        env = min(1, i / (RATE * 0.008)) * math.exp(-t / (length * 0.9 if length < 0.3 else 0.35))
        out.append(sum(math.sin(2 * math.pi * freq * k * t) / k for k in (1, 3, 5)) * 0.55 * env * 0.8)
write('fanfare', out)
