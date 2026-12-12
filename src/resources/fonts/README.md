# Local fonts

Development and production builds read these files locally. The PDF renderer embeds the glyphs used in each document.

## Geist

The [Geist source revision](https://github.com/vercel/geist-font/tree/10dc7658f13c38a474cde201bb09a4617267545b) supplied these unmodified files. The two variable web fonts support weights 100–900. All three Geist files use the [SIL Open Font License 1.1](OFL.txt).

- `Geist-Variable.woff2` from `fonts/Geist/webfonts/Geist[wght].woff2`
- `GeistMono-Variable.woff2` from `fonts/GeistMono/webfonts/GeistMono[wght].woff2`
- `Geist-Regular.ttf` from `fonts/Geist/ttf/Geist-Regular.ttf` for PDFs and Open Graph images

## Invoice fallback fonts

The unmodified variable TrueType files below come from [Google Fonts](https://github.com/google/fonts/tree/main/ofl). The table pairs each font with its own notice.

| File | Upstream path under `ofl/` | License |
|---|---|---|
| `notosansarabic.ttf` | `notosansarabic/NotoSansArabic[wdth,wght].ttf` | [Arabic](notosansarabic-OFL.txt) |
| `notosanssc.ttf` | `notosanssc/NotoSansSC[wght].ttf` | [Simplified Chinese](notosanssc-OFL.txt) |
| `notoemoji.ttf` | `notoemoji/NotoEmoji[wght].ttf` | [Emoji](notoemoji-OFL.txt) |

The original Noto download revisions were not recorded. At the next refresh, record the exact upstream commit for each file, keep the matching notices and check multilingual invoice output.
