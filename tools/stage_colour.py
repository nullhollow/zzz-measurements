"""Derive the stage ink from the existing face crop and full portrait at build time."""
from colorsys import hls_to_rgb, rgb_to_hls, rgb_to_hsv

from PIL import Image


SAMPLE = 32
BINS = 36


def _votes(image, face_window=None):
    box = None
    if face_window:
        # Picker crops put the eyes at (50%, 42%). Include hair and the collar.
        side = min(image.width, 1.22 * face_window)
        x = (image.width - side) / 2
        y = max(0, image.height * .42 - side / 2)
        box = (x, y, x + side, y + side)
    sample = image.resize((SAMPLE, SAMPLE), Image.Resampling.BOX, box=box).convert('RGBA')
    pixels = sample.load()
    bins = [[0., 0., 0., 0.] for _ in range(BINS)]
    for y in range(SAMPLE):
        for x in range(SAMPLE):
            r, g, b, alpha = pixels[x, y]
            peak = max(r, g, b)
            chroma = peak - min(r, g, b)
            if alpha < 128 or chroma < 11 or peak < 45:
                continue
            hue, saturation, _ = rgb_to_hsv(r / 255, g / 255, b / 255)
            weight = min(chroma, 145) ** 1.35
            # Reduce the influence of peach shading and the centre of the face.
            if 6 < hue * 360 < 34 and saturation < .46 and peak > 115:
                weight *= .06
            if face_window and abs(x / SAMPLE - .5) < .175 and .4 < y / SAMPLE < .68:
                weight *= .15
            bucket = bins[round(hue * BINS) % BINS]
            bucket[0] += weight
            bucket[1] += weight * r
            bucket[2] += weight * g
            bucket[3] += weight * b
    return bins


def _ink(rgb):
    hue, lightness, saturation = rgb_to_hls(*rgb)
    # Print darker colours more brightly, retaining the hue and pastel highlights.
    lightness = min(.8, max(.55, .25 + .68 * lightness))
    if saturation:
        saturation = min(.92, .35 + .85 * saturation)
    # A .23 luminance floor keeps the hover label legible on #19191b.
    while True:
        channels = hls_to_rgb(hue, lightness, saturation)
        linear = [c / 12.92 if c <= .04045 else ((c + .055) / 1.055) ** 2.4 for c in channels]
        if sum(c * k for c, k in zip(linear, (.2126, .7152, .0722))) >= .23:
            return '#' + ''.join(f'{round(c * 255):02x}' for c in channels)
        lightness += .02


def stage_colour(portrait, face, face_window):
    # Equalise the two views so transparent margins don't change their influence.
    mix = [[0., 0., 0., 0.] for _ in range(BINS)]
    for histogram in (_votes(portrait), _votes(face, face_window)):
        total = sum(row[0] for row in histogram)
        if total:
            for combined, row in zip(mix, histogram):
                for i, value in enumerate(row):
                    combined[i] += value / total

    # The five-bin 1:2:3:2:1 window wraps across red at 0° and 360°.
    def nearby(index, channel):
        return sum((3 - abs(j)) * mix[(index + j) % BINS][channel] for j in range(-2, 3))

    winner = max(range(BINS), key=lambda i: nearby(i, 0))
    weight = nearby(winner, 0)
    if not weight:
        grey = face.resize((1, 1), Image.Resampling.BOX).convert('L').getpixel((0, 0)) / 255
        return _ink((grey, grey, grey))
    return _ink(nearby(winner, i) / (255 * weight) for i in (1, 2, 3))
