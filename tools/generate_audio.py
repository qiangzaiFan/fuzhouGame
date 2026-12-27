#!/usr/bin/env python3
"""原创合成《符符大作战》BGM 与音效（无外部素材/无版权采样）。

输出:
  assets/resources/audio/bgm_home.mp3    大厅/菜单循环 BGM（国风五声音阶，古筝拨弦 + 笛 + 轻鼓）
  assets/resources/audio/bgm_battle.mp3  战斗循环 BGM（更快节奏，鼓点 + 快速拨弦 + 笛/弦律动）
  assets/resources/audio/sfx_*.wav       点击/选卡/拒绝/命中/暴击/击杀/受伤/定符/大招/Boss/波次/奖励/胜利/失败

依赖：Python 3 + numpy + ffmpeg（仅用于将 BGM WAV 转 MP3）；所有旋律与音色为脚本程序化创作。
"""
from __future__ import annotations

import math
import subprocess
import wave
from pathlib import Path

import numpy as np

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "assets" / "resources" / "audio"
TMP = ROOT / "temp" / "audio"
OUT.mkdir(parents=True, exist_ok=True)
TMP.mkdir(parents=True, exist_ok=True)

SR = 44100
SR_SFX = 32000


def write_wav(path: Path, sig: np.ndarray, sr: int = SR, peak_limit: float = 0.92) -> None:
    x = np.asarray(sig, dtype=np.float64)
    peak = float(np.max(np.abs(x))) if x.size else 0.0
    if peak > peak_limit:
        x = x * (peak_limit / peak)
    # tiny global fade to avoid clicks at file boundaries
    fade = min(len(x) // 2, int(sr * 0.008))
    if fade > 0:
        x[:fade] *= np.linspace(0.0, 1.0, fade)
        x[-fade:] *= np.linspace(1.0, 0.0, fade)
    pcm = (np.clip(x, -1.0, 1.0) * 32767.0).astype("<i2")
    with wave.open(str(path), "wb") as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(sr)
        w.writeframes(pcm.tobytes())


def encode_mp3(wav_path: Path, mp3_path: Path, bitrate: str = "64k", sr: int = SR) -> None:
    # estimate input sample rate from wav header to avoid upsampling 32k SFX to 44.1k
    with wave.open(str(wav_path), "rb") as w:
        input_sr = w.getframerate()
    subprocess.run(
        [
            "ffmpeg", "-y", "-loglevel", "error", "-i", str(wav_path),
            "-codec:a", "libmp3lame", "-b:a", bitrate, "-ar", str(input_sr), "-ac", "1", str(mp3_path),
        ],
        check=True,
    )


def note_hz(midi: float) -> float:
    return 440.0 * (2.0 ** ((midi - 69.0) / 12.0))


# note names (MIDI)
N = {
    "C2": 36, "D2": 38, "E2": 40, "G2": 43, "A2": 45, "B2": 47,
    "C3": 48, "D3": 50, "E3": 52, "F#3": 54, "G3": 55, "A3": 57, "B3": 59,
    "C4": 60, "D4": 62, "E4": 64, "F#4": 66, "G4": 67, "A4": 69, "B4": 71,
    "C5": 72, "D5": 74, "E5": 76, "F#5": 78, "G5": 79, "A5": 81, "B5": 83,
    "D6": 86, "E6": 88, "G6": 91, "A6": 93,
}


# ---------------------------------------------------------------------------
# 乐器合成
# ---------------------------------------------------------------------------

def pluck(freq: float, dur: float, amp: float = 0.25, bright: float = 1.0, seed: int = 1, sr: int = SR) -> np.ndarray:
    """古筝/琵琶感拨弦：多谐波指数衰减 + 起音噪声。"""
    n = max(1, int(dur * sr))
    t = np.arange(n) / sr
    out = np.zeros(n)
    rng = np.random.default_rng(seed)
    for k in range(1, 9):
        fk = freq * k * (1.0 + 0.0006 * k * k)
        if fk > sr * 0.45:
            break
        decay = (2.8 + 1.1 * k) / (0.55 + 0.45 * bright)
        out += (1.0 / (k ** 1.25)) * np.sin(2 * np.pi * fk * t + 0.12 * k) * np.exp(-t * decay)
    out += rng.standard_normal(n) * np.exp(-t * 90.0) * 0.22
    env = np.minimum(1.0, t / 0.0035) * np.exp(-t * 1.9)
    return amp * out * env / 1.5


def flute(freq: float, dur: float, amp: float = 0.2, vib: float = 5.0, seed: int = 1, sr: int = SR, breath: float = 0.09) -> np.ndarray:
    """笛/箫：正弦 + 泛音 + 轻微颤音与气声。"""
    n = max(1, int(dur * sr))
    t = np.arange(n) / sr
    rng = np.random.default_rng(seed)
    vib_env = np.minimum(1.0, t / 0.28)
    vibr = 1.0 + 0.0055 * np.sin(2 * np.pi * vib * t + 0.4) * vib_env
    phase = 2 * np.pi * freq * np.cumsum(vibr) / sr
    env = np.minimum(1.0, t / 0.055) * np.minimum(1.0, np.maximum(0.0, (dur - t) / 0.09)) * np.exp(-t * 0.55)
    body = np.sin(phase) + 0.32 * np.sin(2 * phase + 0.3) + 0.11 * np.sin(3 * phase)
    air = rng.standard_normal(n) * 0.5
    air = np.convolve(air, np.ones(18) / 18.0, mode="same")
    return amp * (body * 0.9 + air * breath) * env


def pad(freq: float, dur: float, amp: float = 0.08, sr: int = SR) -> np.ndarray:
    n = max(1, int(dur * sr))
    t = np.arange(n) / sr
    env = np.minimum(1.0, t / 0.45) * np.minimum(1.0, np.maximum(0.0, (dur - t) / 0.55))
    detune = 0.0025
    sig = (
        np.sin(2 * np.pi * freq * (1 - detune) * t)
        + np.sin(2 * np.pi * freq * (1 + detune) * t + 1.1)
        + 0.35 * np.sin(2 * np.pi * freq * 1.5 * t + 0.4)
        + 0.18 * np.sin(2 * np.pi * freq * 2.0 * t + 2.0)
    )
    return amp * sig * env / 2.2


def bass(freq: float, dur: float, amp: float = 0.14, sr: int = SR) -> np.ndarray:
    n = max(1, int(dur * sr))
    t = np.arange(n) / sr
    env = np.minimum(1.0, t / 0.02) * np.exp(-t * 2.1)
    sig = np.sin(2 * np.pi * freq * t) + 0.32 * np.sin(2 * np.pi * freq * 2 * t) + 0.12 * np.sin(2 * np.pi * freq * 3 * t)
    return amp * sig * env / 1.2


def drum(freq: float = 92.0, dur: float = 0.35, amp: float = 0.2, seed: int = 1, sr: int = SR) -> np.ndarray:
    n = max(1, int(dur * sr))
    t = np.arange(n) / sr
    rng = np.random.default_rng(seed)
    f = freq * (0.62 + 0.38 * np.exp(-t * 26.0))
    phase = 2 * np.pi * np.cumsum(f) / sr
    body = np.sin(phase) * np.exp(-t * 10.0)
    skin = rng.standard_normal(n) * np.exp(-t * 55.0) * 0.22
    skin = np.convolve(skin, np.ones(10) / 10.0, mode="same")
    return amp * (body + skin)


def woodblock(freq: float = 880.0, dur: float = 0.09, amp: float = 0.14, sr: int = SR) -> np.ndarray:
    n = max(1, int(dur * sr))
    t = np.arange(n) / sr
    sig = np.sin(2 * np.pi * freq * t) * np.exp(-t * 48) + 0.45 * np.sin(2 * np.pi * freq * 2.04 * t) * np.exp(-t * 80)
    return amp * sig


def shaker(dur: float = 0.075, amp: float = 0.045, seed: int = 1, sr: int = SR) -> np.ndarray:
    n = max(1, int(dur * sr))
    t = np.arange(n) / sr
    rng = np.random.default_rng(seed)
    noise = rng.standard_normal(n)
    noise = np.convolve(np.diff(noise, prepend=0.0), np.ones(4) / 4.0, mode="same")
    env = np.minimum(1.0, t / 0.004) * np.exp(-t * 55.0)
    return amp * noise * env


def bell(freq: float, dur: float, amp: float = 0.16, sr: int = SR) -> np.ndarray:
    n = max(1, int(dur * sr))
    t = np.arange(n) / sr
    out = np.zeros(n)
    for ratio, level, dec in [(1.0, 1.0, 3.2), (2.01, 0.45, 4.2), (2.98, 0.28, 5.5), (4.18, 0.16, 7.0)]:
        if freq * ratio > sr * 0.45:
            continue
        out += level * np.sin(2 * np.pi * freq * ratio * t + 0.2 * ratio) * np.exp(-t * dec)
    env = np.minimum(1.0, t / 0.003)
    return amp * out * env / 1.7


def gong(freq: float, dur: float, amp: float = 0.22, seed: int = 1, sr: int = SR) -> np.ndarray:
    n = max(1, int(dur * sr))
    t = np.arange(n) / sr
    rng = np.random.default_rng(seed)
    out = np.zeros(n)
    for ratio, level, dec in [(1.0, 1.0, 1.8), (1.47, 0.55, 2.0), (2.02, 0.45, 2.4), (2.87, 0.30, 2.9), (3.74, 0.18, 3.4)]:
        f = freq * ratio
        if f > sr * 0.45:
            continue
        wob = 1.0 + 0.006 * np.sin(2 * np.pi * (2.1 + ratio) * t)
        out += level * np.sin(2 * np.pi * np.cumsum(f * wob) / sr) * np.exp(-t * dec)
    shimmer = rng.standard_normal(n) * np.exp(-t * 12.0) * 0.08
    shimmer = np.convolve(shimmer, np.ones(12) / 12.0, mode="same")
    env = np.minimum(1.0, t / 0.008)
    return amp * (out / 2.1 + shimmer) * env


def mix_wrap(buf: np.ndarray, sig: np.ndarray, start: float) -> None:
    """把 sig 混入循环缓冲（超出末尾的尾音回绕到开头，保证无缝循环）。"""
    n = len(buf)
    s = int(round(start)) % n
    idx = (s + np.arange(len(sig))) % n
    np.add.at(buf, idx, sig)


def mix_linear(buf: np.ndarray, sig: np.ndarray, start: float) -> None:
    s = int(round(start))
    if s >= len(buf):
        return
    if s < 0:
        sig = sig[-s:]
        s = 0
    end = min(len(buf), s + len(sig))
    if end > s:
        buf[s:end] += sig[: end - s]


def add_reverb_wrap(buf: np.ndarray, delays_ms=((113, 0.16), (197, 0.10), (331, 0.065))) -> None:
    dry = buf.copy()
    for ms, gain in delays_ms:
        shift = int(SR * ms / 1000.0)
        buf += np.roll(dry, shift) * gain


# ---------------------------------------------------------------------------
# BGM 编曲
# ---------------------------------------------------------------------------

def build_home_bgm() -> np.ndarray:
    bpm = 88.0
    beat = 60.0 / bpm
    bars = 12
    loop_len = int(round(bars * 4 * beat * SR))
    buf = np.zeros(loop_len)

    # 4-bar chord loop repeated 3 times (G - Em - C - D)，最后一遍旋律上扬
    chords = [
        {"bass": "G2", "pad": ["G3", "D4", "B4"], "arp": ["G4", "B4", "D5", "E5", "G5", "D5", "B4", "A4"]},
        {"bass": "E2", "pad": ["E3", "B3", "G4"], "arp": ["E4", "G4", "B4", "D5", "E5", "D5", "B4", "G4"]},
        {"bass": "C3", "pad": ["C3", "G3", "E4"], "arp": ["C4", "E4", "G4", "A4", "C5", "G4", "E4", "D4"]},
        {"bass": "D3", "pad": ["D3", "A3", "E4"], "arp": ["D4", "E4", "A4", "B4", "D5", "A4", "E4", "D4"]},
    ]
    arp_patterns = [
        [0, 1, 2, 3, 4, 3, 2, 1],
        [0, 2, 1, 3, 2, 4, 3, 2],
        [0, 1, 3, 2, 4, 2, 3, 1],
    ]
    # 笛/箫主旋律 (bar, beat, dur_beats, note)
    melody = [
        (1, 1.0, 1.6, "D5"), (1, 2.6, 0.9, "E5"), (1, 3.5, 0.5, "G5"),
        (2, 0.0, 1.8, "A5"), (2, 1.8, 0.7, "G5"), (2, 2.5, 1.4, "E5"),
        (3, 0.5, 1.5, "G5"), (3, 2.0, 1.0, "E5"), (3, 3.0, 1.0, "D5"),
        (4, 0.0, 2.0, "E5"), (4, 2.5, 0.7, "D5"), (4, 3.2, 0.8, "B4"),
        (5, 1.0, 1.5, "G5"), (5, 2.5, 0.8, "A5"), (5, 3.3, 0.6, "B5"),
        (6, 0.0, 1.9, "A5"), (6, 1.9, 0.8, "G5"), (6, 2.7, 1.2, "D5"),
        (7, 0.5, 1.4, "E5"), (7, 1.9, 0.9, "G5"), (7, 2.8, 1.1, "A5"),
        (8, 0.0, 2.1, "G5"), (8, 2.4, 0.8, "E5"), (8, 3.2, 0.7, "D5"),
        (9, 1.0, 1.4, "B5"), (9, 2.4, 0.8, "A5"), (9, 3.2, 0.7, "G5"),
        (10, 0.0, 1.7, "E5"), (10, 1.7, 0.8, "G5"), (10, 2.5, 1.3, "A5"),
        (11, 0.5, 1.2, "G5"), (11, 1.7, 1.0, "E5"), (11, 2.7, 1.2, "D5"),
        (12, 0.0, 1.4, "E5"), (12, 1.4, 1.5, "D5"), (12, 2.9, 0.9, "B4"),
    ]

    rng = np.random.default_rng(11)
    for b in range(bars):
        chord = chords[b % 4]
        bar_start = b * 4 * beat
        pat = arp_patterns[(b // 4) % 3]
        # bass on beat 1 and beat 3
        mix_wrap(buf, bass(note_hz(N[chord["bass"]]), beat * 1.8, amp=0.135), bar_start * SR)
        mix_wrap(buf, bass(note_hz(N[chord["bass"]]), beat * 1.4, amp=0.075), (bar_start + 2 * beat) * SR)
        # pad chord sustain
        for i, nm in enumerate(chord["pad"]):
            mix_wrap(buf, pad(note_hz(N[nm]), 4 * beat * 1.02, amp=0.052), bar_start * SR)
        # guzheng arpeggio (8th notes)
        for i in range(8):
            nm = chord["arp"][pat[i]]
            t0 = bar_start + i * 0.5 * beat
            amp = 0.165 if i % 4 == 0 else 0.115
            mix_wrap(buf, pluck(note_hz(N[nm]), beat * 1.35, amp=amp, bright=0.95, seed=1000 + b * 16 + i), t0 * SR)
        # light percussion
        if b >= 1:
            mix_wrap(buf, drum(88, 0.34, amp=0.085, seed=200 + b), bar_start * SR)
            mix_wrap(buf, drum(82, 0.28, amp=0.06, seed=300 + b), (bar_start + 2 * beat) * SR)
            mix_wrap(buf, woodblock(760, 0.07, amp=0.045), (bar_start + 2.5 * beat) * SR)
            mix_wrap(buf, woodblock(900, 0.06, amp=0.032), (bar_start + 3.5 * beat) * SR)
            for i in range(8):
                mix_wrap(buf, shaker(0.07, amp=0.021, seed=400 + b * 8 + i), (bar_start + i * 0.5 * beat) * SR)
        # bell accent at phrase starts
        if b % 4 == 0:
            mix_wrap(buf, bell(note_hz(N["G5"]), 1.4, amp=0.11), (bar_start + 0.25) * SR)

    # flute melody
    for idx, (bar, bt, dur_beats, nm) in enumerate(melody):
        t0 = (bar * 4 + bt) * beat
        dur = dur_beats * beat
        mix_wrap(buf, flute(note_hz(N[nm]), dur * 0.98, amp=0.165, vib=4.6, seed=500 + idx), t0 * SR)

    add_reverb_wrap(buf)
    # gentle master gain
    buf *= 0.86
    peak = float(np.max(np.abs(buf)))
    if peak > 0:
        buf /= peak / 0.88
    return buf


def build_battle_bgm() -> np.ndarray:
    bpm = 112.0
    beat = 60.0 / bpm
    bars = 8
    loop_len = int(round(bars * 4 * beat * SR))
    buf = np.zeros(loop_len)
    # E minor pentatonic ostinato (E G A B D)
    chord_defs = [
        {"bass": "E2", "pad": ["E3", "B3", "E4"], "arp": ["E4", "G4", "B4", "D5", "E5", "D5", "B4", "A4"]},
        {"bass": "E2", "pad": ["E3", "B3", "G4"], "arp": ["E4", "G4", "A4", "B4", "D5", "B4", "A4", "G4"]},
        {"bass": "G2", "pad": ["G3", "D4", "G4"], "arp": ["G4", "A4", "B4", "D5", "E5", "D5", "B4", "A4"]},
        {"bass": "G2", "pad": ["G3", "D4", "B4"], "arp": ["G4", "B4", "D5", "E5", "G5", "E5", "D5", "B4"]},
        {"bass": "D3", "pad": ["D3", "A3", "E4"], "arp": ["D4", "E4", "A4", "B4", "D5", "B4", "A4", "E4"]},
        {"bass": "D3", "pad": ["D3", "A3", "D4"], "arp": ["D4", "A4", "D5", "E5", "A5", "E5", "D5", "B4"]},
        {"bass": "E2", "pad": ["E3", "B3", "E4"], "arp": ["E4", "G4", "B4", "D5", "E5", "D5", "B4", "G4"]},
        {"bass": "E2", "pad": ["E3", "B3", "D4"], "arp": ["E4", "A4", "B4", "D5", "E5", "G5", "E5", "D5"]},
    ]
    # lead motif (bar, beat, dur, note)
    lead = [
        (0, 2.0, 1.6, "E5"), (1, 0.0, 1.0, "G5"), (1, 1.0, 1.0, "A5"), (1, 2.0, 1.6, "B5"),
        (2, 0.0, 1.2, "A5"), (2, 1.2, 0.8, "G5"), (2, 2.0, 1.6, "E5"),
        (3, 0.0, 2.0, "D5"), (3, 2.0, 0.9, "E5"), (3, 2.9, 0.8, "G5"),
        (4, 0.0, 2.2, "A5"), (4, 2.3, 0.8, "G5"), (4, 3.1, 0.7, "E5"),
        (5, 0.0, 1.5, "D5"), (5, 1.5, 0.8, "B4"), (5, 2.3, 1.4, "A4"),
        (6, 0.0, 1.2, "E5"), (6, 1.2, 0.8, "G5"), (6, 2.0, 1.3, "B5"),
        (7, 0.0, 1.4, "A5"), (7, 1.4, 0.9, "G5"), (7, 2.3, 1.4, "E5"),
    ]
    for b in range(bars):
        ch = chord_defs[b % len(chord_defs)]
        t0bar = b * 4 * beat
        # driving bass
        for i in range(8):
            if i % 2 == 0:
                mix_wrap(buf, bass(note_hz(N[ch["bass"]]), beat * 0.95, amp=0.145), (t0bar + i * 0.5 * beat) * SR)
            else:
                mix_wrap(buf, bass(note_hz(N[ch["bass"]]) * 1.5, beat * 0.45, amp=0.07), (t0bar + i * 0.5 * beat) * SR)
        for nm in ch["pad"]:
            mix_wrap(buf, pad(note_hz(N[nm]), 4 * beat * 1.0, amp=0.042), t0bar * SR)
        # fast 16th pluck ostinato
        seq = [0, 1, 2, 1, 3, 2, 1, 0, 2, 3, 2, 1, 4, 3, 2, 1]
        for i in range(16):
            nm = ch["arp"][seq[i]]
            amp = 0.14 if i % 4 == 0 else 0.085
            mix_wrap(buf, pluck(note_hz(N[nm]), beat * 0.55, amp=amp, bright=1.25, seed=2000 + b * 20 + i), (t0bar + i * 0.25 * beat) * SR)
        # taiko + rim + shaker
        for pos, f, a in [(0.0, 76, 0.22), (1.5, 82, 0.12), (2.0, 74, 0.18), (3.5, 86, 0.13)]:
            mix_wrap(buf, drum(f, 0.36 if a > 0.15 else 0.24, amp=a, seed=3000 + b * 8 + int(pos * 2)), (t0bar + pos * beat) * SR)
        for pos in (1.0, 2.5, 3.0):
            mix_wrap(buf, woodblock(980 if pos != 2.5 else 840, 0.06, amp=0.05), (t0bar + pos * beat) * SR)
        for i in range(16):
            mix_wrap(buf, shaker(0.055, amp=0.028 if i % 4 else 0.038, seed=3500 + b * 16 + i), (t0bar + i * 0.25 * beat) * SR)
        if b in (0, 4):
            mix_wrap(buf, gong(note_hz(N["E3"]), 2.4, amp=0.14, seed=4000 + b), t0bar * SR)
    for idx, (bar, bt, dur_beats, nm) in enumerate(lead):
        t0 = (bar * 4 + bt) * beat
        mix_wrap(buf, flute(note_hz(N[nm]), dur_beats * beat * 0.95, amp=0.165, vib=5.6, seed=4500 + idx, breath=0.12), t0 * SR)
    add_reverb_wrap(buf, delays_ms=((97, 0.12), (173, 0.075)))
    buf *= 0.86
    peak = float(np.max(np.abs(buf)))
    if peak > 0:
        buf /= peak / 0.9
    return buf


# ---------------------------------------------------------------------------
# 音效
# ---------------------------------------------------------------------------

def sfx_click() -> np.ndarray:
    dur = 0.12
    n = int(dur * SR_SFX)
    t = np.arange(n) / SR_SFX
    rng = np.random.default_rng(101)
    sig = (
        0.55 * np.sin(2 * np.pi * 880 * t) * np.exp(-t * 62)
        + 0.28 * np.sin(2 * np.pi * 1760 * t) * np.exp(-t * 95)
        + 0.2 * np.sin(2 * np.pi * 440 * t) * np.exp(-t * 48)
    )
    sig += rng.standard_normal(n) * np.exp(-t * 160) * 0.25
    sig *= np.minimum(1.0, t / 0.002)
    return sig * 0.9


def sfx_pick() -> np.ndarray:
    dur = 0.36
    n = int(dur * SR_SFX)
    t = np.arange(n) / SR_SFX
    rng = np.random.default_rng(102)
    out = np.zeros(n)
    # paper rustle
    noise = rng.standard_normal(n) * np.exp(-t * 22) * 0.16
    noise = np.convolve(noise, np.ones(5) / 5.0, mode="same")
    out += noise
    # two rising chimes
    for i, (f, start) in enumerate([(note_hz(N["E5"]), 0.0), (note_hz(N["A5"]), 0.085), (note_hz(N["D6"]), 0.17)]):
        s = int(start * SR_SFX)
        tt = np.arange(n - s) / SR_SFX
        env = np.minimum(1.0, tt / 0.003) * np.exp(-tt * 9.0)
        out[s:] += (0.3 - i * 0.03) * (np.sin(2 * np.pi * f * tt) + 0.35 * np.sin(2 * np.pi * f * 2.01 * tt)) * env
    return out * 0.9


def sfx_denied() -> np.ndarray:
    dur = 0.24
    n = int(dur * SR_SFX)
    t = np.arange(n) / SR_SFX
    out = np.zeros(n)
    for start, f in [(0.0, 170.0), (0.09, 140.0)]:
        s = int(start * SR_SFX)
        tt = np.arange(n - s) / SR_SFX
        env = np.minimum(1.0, tt / 0.004) * np.exp(-tt * 26)
        out[s:] += 0.65 * (np.sin(2 * np.pi * f * tt) + 0.3 * np.sin(2 * np.pi * f * 2 * tt)) * env
    return out * 0.85


def sfx_hit() -> np.ndarray:
    dur = 0.16
    n = int(dur * SR_SFX)
    t = np.arange(n) / SR_SFX
    rng = np.random.default_rng(103)
    noise = rng.standard_normal(n) * np.exp(-t * 40)
    noise = np.convolve(np.diff(noise, prepend=0.0), np.ones(6) / 6.0, mode="same")
    thud = np.sin(2 * np.pi * 165 * t) * np.exp(-t * 26)
    snap = np.sin(2 * np.pi * 920 * t) * np.exp(-t * 70)
    out = 0.55 * thud + 0.32 * snap + 0.42 * noise
    out *= np.minimum(1.0, t / 0.0015)
    return out * 0.9


def sfx_crit() -> np.ndarray:
    base = sfx_hit()
    dur = 0.24
    n = int(dur * SR_SFX)
    t = np.arange(n) / SR_SFX
    out = np.zeros(n)
    out[: len(base)] += base * 0.85
    ping = np.sin(2 * np.pi * 1568 * t) * np.exp(-t * 16) + 0.4 * np.sin(2 * np.pi * 2349 * t) * np.exp(-t * 22)
    out += ping * 0.35
    rng = np.random.default_rng(104)
    out += rng.standard_normal(n) * np.exp(-t * 60) * 0.18
    return out * 0.95


def sfx_kill() -> np.ndarray:
    dur = 0.32
    n = int(dur * SR_SFX)
    t = np.arange(n) / SR_SFX
    rng = np.random.default_rng(105)
    puff = rng.standard_normal(n) * np.exp(-t * 18) * 0.32
    puff = np.convolve(puff, np.ones(8) / 8.0, mode="same")
    bell_sig = np.zeros(n)
    for ratio, lv, dec in [(1.0, 1.0, 10), (2.01, 0.4, 14), (2.98, 0.22, 18)]:
        bell_sig += lv * np.sin(2 * np.pi * 659 * ratio * t) * np.exp(-t * dec)
    out = puff + 0.3 * bell_sig
    out *= np.minimum(1.0, t / 0.003)
    return out * 0.9


def sfx_kill_big() -> np.ndarray:
    dur = 0.65
    n = int(dur * SR_SFX)
    t = np.arange(n) / SR_SFX
    rng = np.random.default_rng(106)
    puff = rng.standard_normal(n) * np.exp(-t * 14) * 0.32
    puff = np.convolve(puff, np.ones(10) / 10.0, mode="same")
    out = puff + 0.55 * gong(146.8, dur, amp=0.32, seed=6, sr=SR_SFX)
    out[: int(0.28 * SR_SFX)] += bell(783.99, 0.28, amp=0.22, sr=SR_SFX)
    out *= np.minimum(1.0, t / 0.002)
    return out


def sfx_hurt() -> np.ndarray:
    dur = 0.28
    n = int(dur * SR_SFX)
    t = np.arange(n) / SR_SFX
    rng = np.random.default_rng(107)
    f = 115 * (0.62 + 0.38 * np.exp(-t * 18))
    phase = 2 * np.pi * np.cumsum(f) / SR_SFX
    thud = np.sin(phase) * np.exp(-t * 13)
    noise = rng.standard_normal(n) * np.exp(-t * 35) * 0.22
    noise = np.convolve(noise, np.ones(6) / 6.0, mode="same")
    warn = np.sin(2 * np.pi * 466 * t) * np.exp(-t * 15) * 0.2
    out = 0.75 * thud + 0.5 * noise + warn
    out *= np.minimum(1.0, t / 0.002)
    return out * 0.9


def sfx_dingfu() -> np.ndarray:
    dur = 0.5
    n = int(dur * SR_SFX)
    t = np.arange(n) / SR_SFX
    rng = np.random.default_rng(108)
    out = bell(1174.66, dur, amp=0.5, sr=SR_SFX)
    out += 0.36 * bell(1567.98, dur, amp=0.4, sr=SR_SFX) * np.minimum(1.0, t / 0.05)
    shimmer = rng.standard_normal(n) * np.exp(-t * 10) * 0.05
    out += shimmer
    return out


def sfx_ult() -> np.ndarray:
    dur = 1.25
    n = int(dur * SR_SFX)
    t = np.arange(n) / SR_SFX
    rng = np.random.default_rng(109)
    # rising whoosh
    whoosh = rng.standard_normal(n)
    lfo = np.minimum(1.0, t / 0.45) * np.exp(-np.maximum(0.0, t - 0.45) * 6.0)
    whoosh = np.convolve(whoosh, np.ones(14) / 14.0, mode="same") * lfo * 0.28
    out = whoosh.copy()
    # deep gong + shimmer arpeggio
    sig_gong = gong(note_hz(N["D3"]), 1.2, amp=0.4, seed=9, sr=SR_SFX)
    out[: min(n, len(sig_gong))] += 0.62 * sig_gong[: min(n, len(sig_gong))]
    for i, nm in enumerate(["D5", "A5", "D6", "A6"]):
        sig = bell(note_hz(N[nm]), min(0.8, dur - 0.12 - i * 0.08), amp=0.26, sr=SR_SFX)
        overlay(out, sig, 0.12 + i * 0.08)
    out *= np.minimum(1.0, t / 0.03)
    return out


def sfx_boss_phase() -> np.ndarray:
    dur = 1.15
    n = int(dur * SR_SFX)
    t = np.arange(n) / SR_SFX
    rng = np.random.default_rng(110)
    out = gong(110.0, 1.15, amp=0.55, seed=10, sr=SR_SFX)
    out[: int(0.6 * SR_SFX)] += 0.5 * gong(164.8, 0.6, amp=0.28, seed=11, sr=SR_SFX)
    rumble = rng.standard_normal(n) * np.exp(-t * 3.2) * 0.12
    rumble = np.convolve(rumble, np.ones(24) / 24.0, mode="same")
    crack = rng.standard_normal(n) * np.exp(-t * 50) * 0.25
    out += rumble + np.convolve(crack, np.ones(5) / 5.0, mode="same")
    out *= np.minimum(1.0, t / 0.004)
    return out


def sfx_boss_warn() -> np.ndarray:
    dur = 0.95
    n = int(dur * SR_SFX)
    out = gong(146.8, 0.95, amp=0.5, seed=12, sr=SR_SFX).copy()
    overlay(out, drum(72, 0.5, amp=0.3, seed=13, sr=SR_SFX), 0.0)
    return out


def sfx_wave() -> np.ndarray:
    dur = 0.48
    n = int(dur * SR_SFX)
    out = np.zeros(n)
    overlay(out, drum(96, 0.42, amp=0.32, seed=14, sr=SR_SFX), 0.0)
    for i, nm in enumerate(["A4", "E5"]):
        overlay(out, bell(note_hz(N[nm]), 0.36, amp=0.22, sr=SR_SFX), 0.06 + i * 0.1)
    return out


def sfx_reward() -> np.ndarray:
    dur = 1.0
    n = int(dur * SR_SFX)
    out = np.zeros(n)
    for i, nm in enumerate(["G5", "B5", "D6", "G6"]):
        overlay(out, bell(note_hz(N[nm]), 0.65, amp=0.32 - i * 0.02, sr=SR_SFX), i * 0.09)
    return out


def sfx_victory() -> np.ndarray:
    dur = 1.4
    n = int(dur * SR_SFX)
    out = np.zeros(n)
    for i, nm in enumerate(["D5", "E5", "G5", "A5", "D6"]):
        overlay(out, bell(note_hz(N[nm]), 0.85, amp=0.28, sr=SR_SFX), i * 0.11)
    overlay(out, gong(note_hz(N["G3"]), 1.35, amp=0.25, seed=15, sr=SR_SFX), 0.0, 0.35)
    return out


def sfx_defeat() -> np.ndarray:
    dur = 1.35
    n = int(dur * SR_SFX)
    out = np.zeros(n)
    for i, nm in enumerate(["D5", "B4", "A4", "G4"]):
        overlay(out, flute(note_hz(N[nm]), 0.42, amp=0.28, vib=4.2, seed=700 + i, sr=SR_SFX, breath=0.12), i * 0.24)
    overlay(out, drum(62, 0.5, amp=0.25, seed=16, sr=SR_SFX), 0.0)
    return out


SFX_BUILDERS = {
    "sfx_click": sfx_click,
    "sfx_pick": sfx_pick,
    "sfx_denied": sfx_denied,
    "sfx_hit": sfx_hit,
    "sfx_crit": sfx_crit,
    "sfx_kill": sfx_kill,
    "sfx_kill_big": sfx_kill_big,
    "sfx_hurt": sfx_hurt,
    "sfx_dingfu": sfx_dingfu,
    "sfx_ult": sfx_ult,
    "sfx_boss_phase": sfx_boss_phase,
    "sfx_boss_warn": sfx_boss_warn,
    "sfx_wave": sfx_wave,
    "sfx_reward": sfx_reward,
    "sfx_victory": sfx_victory,
    "sfx_defeat": sfx_defeat,
}


def overlay(out: np.ndarray, sig: np.ndarray, start: float = 0.0, gain: float = 1.0, sr: int = SR_SFX) -> None:
    s = int(round(start * sr))
    if s >= len(out):
        return
    if s < 0:
        sig = sig[-s:]
        s = 0
    e = min(len(out), s + len(sig))
    if e > s:
        out[s:e] += gain * np.asarray(sig)[: e - s]


def main() -> None:
    # BGM
    for name, builder, bitrate in [("bgm_home", build_home_bgm, "64k"), ("bgm_battle", build_battle_bgm, "64k")]:
        sig = builder()
        wav = TMP / f"{name}.wav"
        mp3 = OUT / f"{name}.mp3"
        write_wav(wav, sig, SR, peak_limit=0.9)
        encode_mp3(wav, mp3, bitrate)
        print(f"{name}.mp3 {len(sig)/SR:.2f}s {mp3.stat().st_size} bytes")
    # SFX：click/hit 保留 32kHz WAV（最短延迟），其余压成 64kbps MP3 控制主包体积
    wav_keep = {"sfx_click", "sfx_hit"}
    for old in list(OUT.glob("sfx_*.wav")) + list(OUT.glob("sfx_*.mp3")):
        stem = old.stem
        if stem in wav_keep and old.suffix == ".wav":
            continue
        if stem not in wav_keep and old.suffix == ".mp3":
            continue
        old.unlink()
    total = 0
    for name, fn in SFX_BUILDERS.items():
        sig = np.asarray(fn(), dtype=np.float64)
        wav = TMP / f"{name}.wav"
        write_wav(wav, sig, SR_SFX, peak_limit=0.9)
        if name in wav_keep:
            path = OUT / f"{name}.wav"
            write_wav(path, sig, SR_SFX, peak_limit=0.9)
        else:
            path = OUT / f"{name}.mp3"
            encode_mp3(wav, path, "64k")
        total += path.stat().st_size
        print(f"{path.name} {len(sig)/SR_SFX:.2f}s {path.stat().st_size} bytes")
    print(f"sfx total bytes: {total}")


if __name__ == "__main__":
    main()
