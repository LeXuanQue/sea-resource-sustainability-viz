# Acceptance checklist

Based on the prototype checklist by Trúc Phương (display specification doc, section III), with steps added for M2 (indicator cards) and M10 (hero and story blocks).

Run every step on the GitHub Pages link in Chrome, with the developer console open:
https://lexuanque.github.io/sea-resource-sustainability-viz/

## 1. General and UI checks

- [ ] **Console:** no red errors and no warnings after the page loads and after every step below.
- [ ] **Indicator switching:** select each of the 12 indicators; the charts update with the right unit and year range.
- [ ] **Year slider:** drag the slider across the whole range; missing values show "no data" and are never drawn as zero.
- [ ] **Median lines:** the dashed regional median appears on the bar chart and the line chart only when at least 3 countries report.
- [ ] **Drill-down:** click a country row on the bar chart; the row is highlighted, its line stands out on the line chart, the cards switch to that country and "Back to Viet Nam" appears. "Back to Viet Nam" returns to Viet Nam.
- [ ] **Tooltips:** hover bars and line points; each tooltip shows country, year, value and unit.
- [ ] **Footer:** shows the World Bank Sovereign ESG source with the access date, and the ERIA source.
- [ ] **Data check:** pick 10 values on the page at random and compare them with `data/values.json`; all 10 match.
- [ ] **Unranked indicators:** Tree cover loss and Energy use per person show no rank and no verdict ("not ranked").
- [ ] **Deployment:** everything above works on the GitHub Pages link, not only on localhost.

## 2. Indicator-specific and edge cases

- [ ] **Fewer than 3 countries reporting:** values are shown, but rank, verdict and the median line are hidden, with a note.
- [ ] **Repeated estimates:** Freshwater withdrawals (Viet Nam, 2005 to 2021) is drawn lighter; Protected areas is not faded and shows the general note under the line chart.
- [ ] **Gaps in lines:** missing years break the line; a year with no neighbours is a single dot (Laos, Renewable electricity).

## 3. M2: indicator cards

- [ ] 12 cards in two groups (Natural resources, Energy), side by side on wide screens; each card shows a short name with a line icon, the value with its rank, and the unit (with the year when it is not the slider year). Hovering a card shows the full indicator name.
- [ ] Year 2022, Viet Nam: Energy intensity and Renewable energy show their 2021 values, not "no data".
- [ ] Year 1995, Viet Nam: Protected areas shows "no data before 2013"; Tree cover loss "no data before 2002"; Energy intensity "no data before 2000".
- [ ] Clicking a card switches the indicator of the bar and line charts; the active card is outlined.
- [ ] Each ranked value starts with its verdict glyph (▲ better, ▼ worse, ● level) and is green when better and orange when worse; the key under the subtitle names the glyphs, so the verdict is readable without color.
- [ ] The sentence under the cards states the level threshold with numbers filled in (3%, 1 point, 0.5, 3%).

## 4. M10: hero and story blocks

- [ ] The page title, the headline and the three KPI cards are visible without scrolling on a laptop screen.
- [ ] KPI cards read 47.2% (better, 2022, up from 28.8% in 1990), 24.2% (worse, 2021, down from 75.9% in 1990), 2.9% (worse, 2023).
- [ ] Every number in the story text is filled (no empty gaps) and matches `data/story.json`.
- [ ] The three story charts are drawn (forest line chart, renewable energy line chart, protected areas bar chart for 2023) and do not react to clicks.
- [ ] Changing the controls in the explore section does not change the story charts or the story text.
- [ ] Each story block shows its source; block 2 links the ERIA chapter.

## 5. Results

| Date | Where | Result | By |
|---|---|---|---|
| 2026-12-02 | Local, headless Chrome and jsdom with the real `data/` files | Sections 1 to 4 pass, except the deployment step, which needs the GitHub Pages link after merge. | Lê Quân |
