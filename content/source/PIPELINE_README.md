# Khảo data pipeline (HSK 1-2, draft v1)

Builds the Khảo learning data from open sources.

## Run
1. Clone sources into raw/: harukicoder/hsk30, skishore/makemeahanzi, ph0ngp/hanviet-pinyin-wordlist, ph0ngp/CVDICT, unicode-org/unihan-database
2. python3 src/build.py raw out 2        (2 = up to HSK level 2; use 9 for everything)
3. python3 src/components.py out
4. python3 src/to_xlsx.py out "out/Khao HSK 1-2 dataset v1.xlsx"

## Files
- src/build.py: characters, words, components (pinyin, Hán Việt by pinyin, Vietnamese meaning, decomposition)
- src/labels.py: hand-drafted transfer labels (Giống, Gần giống, Bẫy, Không gợi ý)
- src/components.py: Vietnamese picture names for components
- out/*.csv: the dataset; out/stats.json: coverage counts

## Licences
- HSK 2025 syllabus extraction: MIT (harukicoder/hsk30)
- Hán Việt: MIT (ph0ngp/hanviet-pinyin-wordlist)
- Vietnamese meanings: CC BY-SA 4.0 (ph0ngp/CVDICT). Shipping these meanings verbatim means the meaning data must stay CC BY-SA with attribution.
- Decomposition and strokes: LGPL / Arphic (makemeahanzi)
