# SEA Resource & Energy Sustainability: Viet Nam's 30-Year Trajectory

An interactive web page comparing Viet Nam with Indonesia, Thailand, Malaysia, the Philippines, Cambodia, Laos and Myanmar on 12 natural-resource and energy indicators from the World Bank Sovereign ESG data, 1990 to 2023.

**Live page:** https://lexuanque.github.io/sea-resource-sustainability-viz/

It answers three questions:

- **RQ1:** How have Viet Nam's 12 indicators changed over time?
- **RQ2:** How does Viet Nam compare with the seven other countries?
- **RQ3:** How does the gap between Viet Nam and the regional median change over time?

The page is static (HTML, CSS, JavaScript and D3.js v7, no backend) and runs on GitHub Pages.

## How the page is organised

The page follows a "story first, then explore" design (proposal section 5.1, Design A):

1. **Hero:** the page title, a one-sentence headline with the finding and three headline numbers.
2. **Three story blocks**, readable without any interaction: forest area, renewable energy, protected areas. Each has a short text and a chart.
3. **Explore section**, driven by three shared controls (indicator, country, year):
   - a ranked bar chart of the 8 countries for one year, with the regional median;
   - a trend line chart of the 8 countries over time, with the regional median;
   - 12 cards with every indicator for the selected country: value, year, rank and verdict (arrow and color).

Clicking a bar selects that country; "Back to Viet Nam" returns. Clicking a card opens that indicator.

| Feature (proposal section 6) | Where |
|---|---|
| M1 Region level | Ranked bar chart |
| M2 Country level | 12 indicator cards |
| M3 Indicator level | Trend line chart |
| M4 Shared controls | Indicator, country and year controls |
| M5 Drill-down | Click a bar; "Back to Viet Nam" |
| M6 Tooltips | Every bar and every point of the line charts |
| M7 Missing data | "no data", broken lines, never drawn as zero |
| M8 Provenance | Units on every chart; sources in the footer and under each story |
| M9 Delivery | GitHub Pages |
| M10 Story section | Hero and three story blocks |

## Data rules

All numbers are computed once by Python scripts and stored as JSON in `data/`. The browser only reads, filters and draws; it never computes medians, ranks, verdicts or gaps, and never re-rounds. The full rules are in [data/README.md](data/README.md) and [docs/data-notes.md](docs/data-notes.md).

- **Regional median** of the countries reporting that year, Viet Nam included; no median and no comparison when fewer than 3 countries report.
- **Rank 1 is always best** for the indicator's direction. Tree cover loss and energy use per person have no agreed direction, so they are not ranked.
- **Verdict** (better, worse, level) against the median. A country is level when its gap is within the larger of 3% of the median and a floor (1 point for % shares, 0.5 for % of GNI); energy intensity uses 3% with no floor.
- **Missing values** are stored as `null` and shown as "no data", never as 0.
- **Repeated estimates** (the same non-zero value for 3+ years) are drawn lighter when they are a small share of an indicator.
- **Rounding** is half-up, done once in the scripts.

### Changes from the proposal

| Proposal | Built | Reason |
|---|---|---|
| Level within 3% | 3% of the median or a floor, whichever is larger | With 3% alone, indicators with a small median are almost never level |
| Orientation map | Not built | Listed as optional ("if time allows") in proposal section 7 |
| "Regional median" | "median of the n countries reporting, Viet Nam included" | Avoids reading it as the median of the other seven |
| M2 as a dot plot | 12 indicator cards | Cards show the value, year, rank and verdict, not only a position |
| Only energy use per person unranked | Tree cover loss also unranked | Hectares favour small countries (proposal limitations) |

## Data source

World Bank Sovereign ESG Data Framework, downloaded once as a CSV (access date in `data/values.json`, `meta.accessed`). Story block 2 also cites ERIA (2019), Chapter 15 "[Sustainable Energy Supply](https://www.eria.org/uploads/19_ch_15-Sustainable-Energy-Supply.pdf)".

| Group | Indicator | World Bank code | Unit | Years |
|---|---|---|---|---|
| Natural resources | Forest area | AG.LND.FRST.ZS | % of land area | 1990–2022 |
| Natural resources | Tree cover loss | AG.LND.FRLS.HA | hectares | 2002–2021 |
| Natural resources | Protected areas, land and marine | ER.PTD.TOTL.ZS | % of territory | 2013–2023 |
| Natural resources | Natural resources depletion | NY.ADJ.DRES.GN.ZS | % of GNI | 1990–2021 |
| Natural resources | Net forest depletion | NY.ADJ.DFOR.GN.ZS | % of GNI | 1990–2021 |
| Natural resources | Annual freshwater withdrawals | ER.H2O.FWTL.ZS | % of internal resources | 1990–2021 |
| Energy | Energy intensity of primary energy | EG.EGY.PRIM.PP.KD | MJ per $2017 PPP GDP | 2000–2021 |
| Energy | Renewable energy consumption | EG.FEC.RNEW.ZS | % of final energy | 1990–2021 |
| Energy | Renewable electricity output | EG.ELC.RNEW.ZS | % of electricity | 1990–2021 |
| Energy | Energy use per person | EG.USE.PCAP.KG.OE | kg of oil equivalent | 1990–2022 |
| Energy | Fossil fuel energy consumption | EG.USE.COMM.FO.ZS | % of total energy | 1990–2022 |
| Energy | Electricity from coal | EG.ELC.COAL.ZS | % of electricity | 1990–2022 |

## Rebuild the data

```
python3 scripts/build_data.py --csv path/to/WB_ESG.csv   # values.json, snapshot.json, coverage.json
python3 scripts/verify_data.py --csv path/to/WB_ESG.csv  # independent check of every number
python3 scripts/build_story.py                           # story.json for the hero and story text
```

## Run locally

```
python3 -m http.server 8000
```

Open http://localhost:8000 (the root page redirects to `src/index.html`). Opening the HTML file directly cannot load the JSON.

## Folder structure

```
data/     JSON files and their schema (data/README.md)
scripts/  data processing, independent check, story numbers
src/      index.html, css/style.css, js/ (one file per chart, plus data, state, story and main)
docs/     proposal, sketches, data notes, acceptance checklist, original 10-week plan
```

## Team

| Member | Student ID | Role |
|---|---|---|
| Trần Nguyễn Lê Quân (leader) | ITDSIU25033 | Data: processing, checking, exporting JSON |
| Huỳnh Ngọc Trúc Phương | ITDSIU25031 | UI/UX: display specification, story text, colors |
| Lê Xuân Quế | ITDSIU25036 | Frontend: HTML/CSS, bar chart, indicator cards |
| Đặng Hoàng Quân | ITDSIU25035 | Frontend: JavaScript state, line chart, interactions |
