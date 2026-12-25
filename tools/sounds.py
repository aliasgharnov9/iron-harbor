# Cuts single shots out of the Free Firearm Sound Library recordings. Use: python -I tools/sounds.py <recordings folder> <output folder>
import struct, sys, os, wave, numpy as np
from scipy.signal import resample_poly, butter, sosfilt
def read(p):
    b = open(p, 'rb').read(); i = 12
    while i + 8 <= len(b):
        k, n = b[i:i+4], struct.unpack('<I', b[i+4:i+8])[0]
        if k == b'fmt ': f = struct.unpack('<HHIIHH', b[i+8:i+24])
        elif k == b'data': d = b[i+8:i+8+n]
        i += 8 + n + (n & 1)
    assert f[5] == 24; c = f[1]; d = d[:len(d) // (3 * c) * 3 * c]; a = np.frombuffer(d, 'u1').reshape(-1, 3).astype('i4')
    return f[2], (((a[:, 0] << 8 | a[:, 1] << 16 | a[:, 2] << 24) >> 8) / 8388608.).reshape(-1, c).mean(1)
CUT = {'ak': ('C_29P', [1.33, 5.78], 1.4), 'ar': ('D_24P', [.57, 3.93], 1.3), 'mosin': ('M_26P', [1.13, 6.09], 2.0), 'tikka': ('W_24P', [.765, 5.395], 2.0), 'mossberg': ('N_30P', [1.69, 4.95], 1.5), 'nova': ('O_17P', [.68, 3.70], 1.4), 'ppq': ('X_31P', [1.07, 5.23], 1.0), 'm1911': ('A_42P', [.93, 4.99], 1.2), 'ppsh': ('P_22P', [1.625], 1.1), 'm45': ('G_24P', [1.085], 1.1)}
total = 0
for name, (f, at, sec) in CUT.items():
    sr, x = read(os.path.join(sys.argv[1], f + '.wav')); x = sosfilt(butter(2, 32, 'high', fs=sr, output='sos'), x)
    for n, a in enumerate(at):
        s = x[int(a * sr):int((a + .05) * sr)]; o = int(a * sr) + int(np.argmax(np.abs(s) > .35 * np.abs(s).max())) - int(.0012 * sr); y = x[o:o + int(sec * sr)].copy()
        y = resample_poly(y, 147, 320); q = 44100; y /= np.abs(y).max(); lo, hi = 1., 12. # the peaks are very short: soft limiting lets the body of the shot be heard, equally loud for every gun
        for _ in range(24):
            g = (lo + hi) / 2; z = np.tanh(y * g); r = np.sqrt(np.mean(z[:int(.12 * q)] ** 2)); lo, hi = (g, hi) if r < .30 else (lo, g)
        z = np.tanh(y * lo) / np.tanh(lo) * .92; k = int(.0008 * q); z[:k] *= np.linspace(0, 1, k); k = int(.35 * q); z[-k:] *= np.linspace(1, 0, k) ** 2
        p = os.path.join(sys.argv[2], f'{name}{n + 1}.wav'); w = wave.open(p, 'wb'); w.setparams((1, 2, q, 0, 'NONE', '')); w.writeframes((z * 32767).astype('<i2').tobytes()); w.close(); total += os.path.getsize(p)
        e = [round(20 * np.log10(np.sqrt(np.mean(z[int(t * q):int((t + .05) * q)] ** 2)) + 1e-6)) for t in (0, .05, .1, .2, .4, .7)]; print(name, n + 1, 'start %.3f' % (o / sr), 'drive %.1f' % lo, 'dB', e)
print('total MB', round(total / 1e6, 2))
