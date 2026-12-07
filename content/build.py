"""Build Xiu content JSON from the HSK 1-2 draft dataset.

Inputs (content/source):
  characters_hsk1-2.csv, words_hsk1-2.csv, components_hsk1-2.csv  (from the Khảo data pipeline v1)
  sound_system_v1.txt  (plain-text export of the "Sound system v1" spec tab)
  makemeahanzi graphics.txt (path given by MAKEMEAHANZI env var, optional; adds stroke paths)

Outputs (content/out):
  characters.json, words.json, components.json, sound.json, strokes.json

Run: python3 content/build.py
All content is DRAFT until Michael marks it reviewed.
"""
import csv
import json
import os
import re
import sys
import unicodedata

HERE = os.path.dirname(os.path.abspath(__file__))
SRC = os.path.join(HERE, "source")
OUT = os.path.join(HERE, "out")
os.makedirs(OUT, exist_ok=True)


def read_csv(name):
    with open(os.path.join(SRC, name), encoding="utf-8") as f:
        return list(csv.DictReader(f))


# ---------- sound system ----------
def parse_sound():
    text = open(os.path.join(SRC, "sound_system_v1.txt"), encoding="utf-8").read()
    rows = [[c.strip() for c in line.split("|") if c.strip()] for line in text.split("\n")]
    tones, initials, finals = [], [], []
    for r in rows:
        if len(r) >= 4 and r[0] in ("1", "2", "3", "4", "Neutral"):
            tones.append({"tone": 5 if r[0] == "Neutral" else int(r[0]), "spot": r[1], "contour": r[2], "tip": r[3]})
        elif len(r) >= 5 and r[0] in ("Môi", "Đầu lưỡi", "Cuống họng", "Cười", "Uốn lưỡi", "Lưỡi phẳng", "Không"):
            initials.append({"house": r[0], "initial": "" if r[1] == "none" else r[1], "person": r[2], "picture": r[3], "tip": r[4]})
        elif len(r) >= 4 and r[0] in ("Trong làng", "Ngoài đồng", "Trên sông", "Trên núi"):
            finals.append({"region": r[0], "final": r[1], "place": r[2], "tip": r[3]})
    return {"tones": tones, "initials": initials, "finals": finals, "status": "draft"}


INITIALS = ["zh", "ch", "sh", "b", "p", "m", "f", "d", "t", "n", "l", "g", "k", "h", "j", "q", "x", "r", "z", "c", "s"]


def split_syllable(num):
    """'kao3' -> ('k', 'ao', 3). Handles y/w spellings and ü (v / u after j q x)."""
    m = re.match(r"^([a-zü:]+)([1-5])?$", num.lower())
    if not m:
        return None
    syl, tone = m.group(1).replace("u:", "ü").replace("v", "ü"), int(m.group(2) or 5)
    ini = ""
    for i in INITIALS:
        if syl.startswith(i):
            ini = i
            break
    fin = syl[len(ini):]
    if not ini:
        # zero-initial spellings
        if syl.startswith("yu"):
            fin = "ü" + syl[2:]
        elif syl.startswith("yi"):
            fin = syl[1:]
        elif syl.startswith("y"):
            fin = "i" + syl[1:]
        elif syl.startswith("wu"):
            fin = syl[1:]
        elif syl.startswith("w"):
            fin = "u" + syl[1:]
    if ini in ("j", "q", "x") and fin.startswith("u"):
        fin = "ü" + fin[1:]
    fin = {"iou": "iu", "uei": "ui", "uen": "un", "ü": "ü"}.get(fin, fin)
    if fin == "i" and ini in ("z", "c", "s"):
        fin = "-i sau z c s"
    elif fin == "i" and ini in ("zh", "ch", "sh", "r"):
        fin = "-i sau zh ch sh r"
    return ini, fin, tone


TONE_MARKS = {"āáǎà": "a", "ēéěè": "e", "īíǐì": "i", "ōóǒò": "o", "ūúǔù": "u", "ǖǘǚǜ": "ü"}


def marked_to_num(py):
    """'shéi' -> 'shei2' (first syllable only)."""
    py = py.split()[0].split("/")[0].lower()
    tone, out = 5, ""
    for ch in py:
        for marks, base in TONE_MARKS.items():
            if ch in marks:
                tone = marks.index(ch) + 1
                ch = base
        out += ch
    return re.sub(r"[^a-zü]", "", out) + str(tone)


def scene_for(num, sound, marked=None):
    parts = split_syllable(num.split()[0]) if num else None
    if marked and (not parts or not any(f["final"] == parts[1] for f in sound["finals"])):
        parts = split_syllable(marked_to_num(marked))
    if not parts:
        return None
    ini, fin, tone = parts
    person = next((x for x in sound["initials"] if x["initial"] == ini), None)
    place = next((x for x in sound["finals"] if x["final"] == fin), None)
    spot = next((x for x in sound["tones"] if x["tone"] == tone), None)
    return {
        "initial": ini, "final": fin, "tone": tone,
        "person": person["person"] if person else None,
        "place": place["place"] if place else None,
        "spot": spot["spot"] if spot else None,
    }


def main():
    sound = parse_sound()
    json.dump(sound, open(os.path.join(OUT, "sound.json"), "w"), ensure_ascii=False, indent=1)

    comps = read_csv("components_hsk1-2.csv")
    comp_out = [{
        "glyph": c["component"], "name": c["picture_name"], "hanviet": c["hanviet"],
        "meaning": c["vi_meaning"], "uses": int(c["uses_in_hsk12"] or 0), "examples": c["examples"],
        "status": "draft",
    } for c in comps]
    json.dump(comp_out, open(os.path.join(OUT, "components.json"), "w"), ensure_ascii=False, indent=1)
    comp_names = {c["glyph"]: c["name"] for c in comp_out}

    chars = read_csv("characters_hsk1-2.csv")
    words = read_csv("words_hsk1-2.csv")
    char_out = []
    missing_scene = 0
    for i, c in enumerate(chars):
        sc = scene_for(c["pinyin_num"], sound, c["pinyin"])
        if not sc or not sc["person"] or not sc["place"]:
            missing_scene += 1
        comps_list = [g for g in (c["components"] or "").split() if g]
        char_out.append({
            "hanzi": c["char"], "level": int(c["level"]), "order": i + 1,
            "pinyin": c["pinyin"], "pinyinNum": c["pinyin_num"], "hanviet": c["hanviet"],
            "meaning": c["vi_meaning"], "en": c["en_hint"], "traditional": c["traditional"] or None,
            "components": [{"glyph": g, "name": comp_names.get(g)} for g in comps_list],
            "radical": c["radical"], "strokes": int(c["strokes"] or 0), "scene": sc,
            "examples": [w["word"] for w in words if c["char"] in w["word"] and w["word"] != c["char"]][:4],
            "status": "draft",
        })
    json.dump(char_out, open(os.path.join(OUT, "characters.json"), "w"), ensure_ascii=False, indent=1)

    word_out = [{
        "word": w["word"], "level": int(w["level"]), "pinyin": w["pinyin"], "hanviet": w["hanviet"],
        "meaning": w["vi_meaning"], "transfer": w["transfer"], "transferNote": w["transfer_note"] or None,
        "pos": w["pos"], "status": "draft",
    } for w in words]
    json.dump(word_out, open(os.path.join(OUT, "words.json"), "w"), ensure_ascii=False, indent=1)

    g = os.environ.get("MAKEMEAHANZI")
    if g and os.path.exists(g):
        want = {c["hanzi"] for c in char_out}
        strokes = {}
        for line in open(g, encoding="utf-8"):
            d = json.loads(line)
            if d["character"] in want:
                strokes[d["character"]] = {"strokes": d["strokes"], "medians": d["medians"]}
        json.dump(strokes, open(os.path.join(OUT, "strokes.json"), "w"), ensure_ascii=False, separators=(",", ":"))
        print("strokes", len(strokes))

    print("characters", len(char_out), "words", len(word_out), "components", len(comp_out),
          "tones", len(sound["tones"]), "initials", len(sound["initials"]), "finals", len(sound["finals"]),
          "chars without full scene", missing_scene)


if __name__ == "__main__":
    sys.exit(main())
