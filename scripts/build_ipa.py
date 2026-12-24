"""Convert an official CMUdict .dict file into the site's broad US IPA lookup."""
import json
import re
import sys
from pathlib import Path

PHONES = dict(zip(
    'AA AE AH AO AW AY B CH D DH EH ER EY F G HH IH IY JH K L M N NG OW OY P R S SH T TH UH UW V W Y Z ZH'.split(),
    'ɑ æ ʌ ɔ aʊ aɪ b tʃ d ð ɛ ɝ eɪ f ɡ h ɪ i dʒ k l m n ŋ oʊ ɔɪ p ɹ s ʃ t θ ʊ u v w j z ʒ'.split(),
))
ONSETS = set('bl br by dr dw fl fr fy gl gr kl kr kw pl pr py sk sl sm sn sp st sw tr tw θr stɹ spl spr str skr skw'.split())
ONSETS.update({'θr', 'thr', 'shr', 'shw', 'vy', 'my', 'ny', 'ty', 'ky', 'gy'})

def to_ipa(symbols):
    phones = [symbol.rstrip('012') for symbol in symbols]
    vowels = [i for i, symbol in enumerate(symbols) if symbol[-1] in '012']
    if not vowels:
        return ''
    rendered = [
        {'AH': 'ə', 'ER': 'ɚ'}.get(phone, PHONES[phone]) if symbol.endswith('0') else PHONES[phone]
        for phone, symbol in zip(phones, symbols)
    ]
    if len(vowels) > 1:
        for position, vowel in enumerate(vowels):
            stress = symbols[vowel][-1]
            if stress == '0':
                continue
            if position == 0:
                start = 0
            else:
                previous = vowels[position - 1]
                start = vowel
                for length in range(min(3, vowel - previous - 1), 0, -1):
                    onset = ''.join(rendered[vowel-length:vowel]).replace('ɹ', 'r').replace('ɡ', 'g')
                    if onset in ONSETS or length == 1 and onset != 'ŋ':
                        start = vowel - length
                        break
            rendered[start] = ('ˈ' if stress == '1' else 'ˌ') + rendered[start]
    return ''.join(rendered)

def build(source):
    entries = {}
    for line in source.read_text(encoding='utf-8').splitlines():
        parts = line.split(' #', 1)[0].split()
        if len(parts) < 2 or not re.fullmatch("[a-z]+(?:'[a-z]+)*", parts[0]):
            continue
        try:
            ipa = to_ipa(parts[1:])
        except KeyError:
            continue
        if ipa:
            entries[parts[0]] = ipa
    return entries

if __name__ == '__main__':
    target = Path(__file__).resolve().parents[1] / 'ipa-dictionary.json'
    target.write_text(json.dumps(build(Path(sys.argv[1])), ensure_ascii=False, separators=(',', ':')) + '\n', encoding='utf-8')
