"""Text normalisation for comparing what a clip should say with what a speech recogniser heard.

Both sides go through the same steps, so the only differences left are real ones:
  * Whisper's own English normaliser (lower case, no punctuation, number words as digits, British spellings as
    American ones, "Mr" as "mister", "twenty per cent" as "20%", "oh seven seven double oh" as "07700"),
  * a few fixes on top of it: leading zeros kept ("07700" stays 07700), "first"/"9th" as 1/9, "1850s" as 1850,
    "double L" as "ll", a letter O between spelled letters kept as a letter,
  * runs of digits joined ("07700 900 146" -> 07700900146, "6 30" -> 630) and runs of spelled letters joined
    ("d e v e r e double l" -> deverell), so how a recogniser happens to space them does not count as an error.

`compact` drops every space, for looking up answers and spelled names inside a clip.
"""
from __future__ import annotations

import re
from functools import lru_cache
from typing import List, Sequence, Tuple

ORDINALS = {
    "first": "1", "second": "2", "third": "3", "fourth": "4", "fifth": "5", "sixth": "6", "seventh": "7",
    "eighth": "8", "ninth": "9", "tenth": "10", "eleventh": "11", "twelfth": "12", "thirteenth": "13",
    "fourteenth": "14", "fifteenth": "15", "sixteenth": "16", "seventeenth": "17", "eighteenth": "18",
    "nineteenth": "19", "twentieth": "20", "thirtieth": "30",
}
ROMAN = {"ii": "2", "iii": "3", "iv": "4", "vi": "6", "vii": "7", "viii": "8", "ix": "9", "xi": "11", "xii": "12",
         "xiii": "13", "xiv": "14", "xv": "15", "xvi": "16"}  # "Napoleon III", "Louis XV"
# Spoken-form words that mean nothing on paper (a price said "96 pounds" is written "£96").
MONTHS = {"january", "february", "march", "april", "may", "june", "july", "august", "september", "october", "november", "december"}
FILLER = {"pounds", "pound", "pence", "dollars", "dollar", "euros", "euro", "cents", "percent"}


@lru_cache(maxsize=1)
def _whisper():
    from whisper_normalizer.english import EnglishTextNormalizer  # noqa: PLC0415 - optional until used

    return EnglishTextNormalizer()


def _pre(text: str) -> str:
    t = text.replace("’", "'").replace("‘", "'")
    # Raw phonemes in a clip's text (scripts/audio/speakable.ts): the spelled V, "[[vvˈiː,]]", is the letter V.
    t = re.sub(r"\[\[\s*v+ː?ˈiː\s*([,.?!]?)\s*\]\]", r" V\1 ", t)
    t = re.sub(r"\[\[[^\]]*\]\]", " ", t)
    # "CB2" -> "CB 2", "1TN" -> "1 TN" (but "21st", "1850s", "3D" stay readable: suffixes are handled later).
    t = re.sub(r"(?<=[A-Za-z])(?=\d)", " ", t)
    t = re.sub(r"(?<=\d)(?=[A-Za-z]{2,}\b)(?!(?:st|nd|rd|th|s)\b)", " ", t)
    # Leading zeros survive the number parser only as "oh": "07700" -> "oh 7700", "007" -> "oh oh 7".
    t = re.sub(r"\b(0+)(\d+)\b", lambda m: "oh " * len(m.group(1)) + m.group(2), t)
    # "8 o'clock" is 8:00 (the normaliser would make "o" a zero: "80 clock").
    t = re.sub(r"\bo'?\s?clock\b", " oclock ", t, flags=re.I)
    # Web and email addresses as they are said: "hilltopmail.com" -> "hilltopmail dot com", "@" -> "at".
    t = re.sub(r"(?<=\w)\.(?=(?:com|org|net|co|uk|ac|edu|gov)\b)", " dot ", t, flags=re.I)
    t = t.replace("@", " at ")
    # A range written with a hyphen is said with "to": "6-12 months" is "six to twelve months", not 612.
    # (Not inside a spelled run such as "B-A-2-7-R-M".)
    t = re.sub(r"(?<![\w-])(\d+)\s?[-\u2013]\s?(\d+)(?![\w-])", r"\1 to \2", t)
    # Spelled letters written with hyphens ("Y-A-double R-O-W") read as separate letters.
    t = re.sub(r"(?<=\b[A-Za-z])-(?=(?:double |triple )?[A-Za-z]\b)", " ", t)
    return t


def _is_letter(tok: str) -> bool:
    return len(tok) == 1 and tok.isalpha()


def tokens(text: str) -> List[str]:
    """Normalised words of `text` (see the module docstring)."""
    return [t for t, _ in tagged(text)]


def tagged(text: str) -> List[Tuple[str, str]]:
    """Normalised words with what they are: "number", "spelled" (letters said one by one) or "word"."""
    if not text:
        return []
    raw = _whisper()(_pre(text)).split()
    words: List[str] = []
    for tok in raw:
        tok = re.sub(r"[^a-z0-9]", "", tok.lower())
        if not tok or tok in FILLER:
            continue
        tok = ROMAN.get(tok, tok)
        tok = re.sub(r"^(\d+)(?:st|nd|rd|th|s)$", r"\1", tok)
        words.append(tok)
    out: List[str] = []
    for k, tok in enumerate(words):
        prev = words[k - 1] if k else ""
        prev2 = words[k - 2] if k > 1 else ""
        nxt = words[k + 1] if k + 1 < len(words) else ""
        nxt2 = words[k + 2] if k + 2 < len(words) else ""
        if tok in ORDINALS and (nxt in MONTHS or (nxt == "of" and nxt2 in MONTHS) or prev in MONTHS or (prev == "the" and prev2 in MONTHS)):
            tok = ORDINALS[tok]  # a date: "the ninth of May" is "9 May" ("a second language" stays a word)
        elif tok == "oclock" and prev.isdigit():
            out[-1] = prev + "00" if len(prev) <= 2 else prev
            continue
        elif tok == "one" and (prev.isdigit() or nxt.isdigit()):
            tok = "1"  # Whisper's normaliser leaves a lone 1 as "one"; inside a number it is a digit
        out.append(tok)
    # "double l" -> "ll", "triple 0" -> "000".
    doubled: List[Tuple[str, bool]] = []  # (token, came from a spelling)
    i = 0
    while i < len(out):
        tok = out[i]
        if tok in ("double", "triple") and i + 1 < len(out) and len(out[i + 1]) == 1:
            doubled.append((out[i + 1] * (2 if tok == "double" else 3), True))
            i += 2
            continue
        doubled.append((tok, _is_letter(tok)))
        i += 1
    # A "0" next to a spelled letter is the letter O (the normaliser reads "O" in "R, O, W" as zero).
    fixed: List[Tuple[str, bool]] = []
    for k, (tok, spelled) in enumerate(doubled):
        if tok.strip("0") == "" and 1 <= len(tok) <= 3:
            near = [doubled[j] for j in (k - 1, k + 1) if 0 <= j < len(doubled)]
            if any(s and t.isalpha() for t, s in near):
                fixed.append(("o" * len(tok), True))
                continue
        fixed.append((tok, spelled))
    joined = _join_runs(fixed)
    # A lone 0 is the word "oh" ("Oh, you're right"), not a number.
    joined = [("oh", "word") if (t, k) == ("0", "number") else (t, k) for t, k in joined]
    return _dates(joined)


def _dates(toks: List[Tuple[str, str]]) -> List[Tuple[str, str]]:
    """"2 of december" and "december the 2" as "2 december" / "december 2", the way answers are written."""
    out: List[Tuple[str, str]] = []
    for k, (tok, kind) in enumerate(toks):
        nxt = toks[k + 1][0] if k + 1 < len(toks) else ""
        prev = out[-1][0] if out else ""
        if tok == "of" and prev.isdigit() and nxt in MONTHS:
            continue
        if tok == "the" and prev in MONTHS and nxt.isdigit():
            continue
        out.append((tok, kind))
    return out


def _join_runs(items: Sequence[Tuple[str, bool]]) -> List[Tuple[str, str]]:
    out: List[Tuple[str, str]] = []
    i = 0
    while i < len(items):
        tok, spelled = items[i]
        if tok.isdigit():
            j = i
            while j < len(items) and items[j][0].isdigit():
                j += 1
            out.append(("".join(t for t, _ in items[i:j]), "number"))
            i = j
            continue
        if spelled:
            j = i
            while j < len(items) and items[j][1] and items[j][0].isalpha():
                j += 1
            run = [t for t, _ in items[i:j]]
            # Two lone letters may just be words ("a", "i"); a spelling has three or more, or a doubled letter.
            if len(run) >= 3 or (len(run) == 2 and not set(run) & {"a", "i"}) or any(len(t) > 1 for t in run):
                out.append(("".join(run), "spelled"))
            else:
                out.extend((t, "word") for t in run)
            i = j
            continue
        out.append((tok, "word"))
        i += 1
    return out


def compact(text_or_tokens) -> str:
    """All normalised words run together (so a name spelled "devere ll" still reads deverell)."""
    toks = tokens(text_or_tokens) if isinstance(text_or_tokens, str) else list(text_or_tokens)
    return "".join(toks)


def count_in(key: str, haystack: str) -> int:
    """How often `key` (compact) occurs in `haystack` (compact); digits must not run on into other digits."""
    if not key:
        return 0
    lead = r"(?<![0-9])" if key[0].isdigit() else ""
    tail = r"(?![0-9])" if key[-1].isdigit() else ""
    return len(re.findall(lead + re.escape(key) + tail, haystack))


def edit_ops(ref: Sequence[str], hyp: Sequence[str]) -> Tuple[int, List[Tuple[str, str, str]]]:
    """Word-level Levenshtein distance and the alignment as (op, ref word, hyp word), op in = S D I."""
    n, m = len(ref), len(hyp)
    d = [[0] * (m + 1) for _ in range(n + 1)]
    for i in range(n + 1):
        d[i][0] = i
    for j in range(m + 1):
        d[0][j] = j
    for i in range(1, n + 1):
        for j in range(1, m + 1):
            cost = 0 if ref[i - 1] == hyp[j - 1] else 1
            d[i][j] = min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + cost)
    ops: List[Tuple[str, str, str]] = []
    i, j = n, m
    while i > 0 or j > 0:
        if i > 0 and j > 0 and d[i][j] == d[i - 1][j - 1] + (0 if ref[i - 1] == hyp[j - 1] else 1):
            ops.append(("=" if ref[i - 1] == hyp[j - 1] else "S", ref[i - 1], hyp[j - 1]))
            i, j = i - 1, j - 1
        elif i > 0 and d[i][j] == d[i - 1][j] + 1:
            ops.append(("D", ref[i - 1], ""))
            i -= 1
        else:
            ops.append(("I", "", hyp[j - 1]))
            j -= 1
    ops.reverse()
    return d[n][m], ops


def similarity(a: str, b: str) -> float:
    """1 - normalised character edit distance."""
    if not a and not b:
        return 1.0
    n, m = len(a), len(b)
    prev = list(range(m + 1))
    for i in range(1, n + 1):
        cur = [i] + [0] * m
        for j in range(1, m + 1):
            cur[j] = min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] != b[j - 1]))
        prev = cur
    return 1 - prev[m] / max(n, m)
