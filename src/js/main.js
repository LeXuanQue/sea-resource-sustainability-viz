// Wires data, state, controls and charts together.
// The browser only filters and sorts here. Median, rank, verdict, gap and n
// are read from snapshot.json, never recomputed.

let appData = null;
let rowIndex = new Map(); // "indicator|country|year" -> row

const $ = sel => document.querySelector(sel);

// Repeated values (rep) are drawn lighter only if the indicator's repShare is at most this.
const REP_FADE_MAX = 0.5;

/** Set text on an optional element; do nothing if it is not in the page. */
function setText(sel, text) {
    const el = $(sel);
    if (el) el.textContent = text;
}

// Elements that index.html must contain (HTML/JS contract).
const REQUIRED_IDS = [
    "indicator-select", "year-slider", "year-label", "country-select",
    "chart-title", "chart-note", "chart-region", "chart-trend",
    "tooltip", "btn-back", "source-note",
    "country-title", "country-subtitle", "country-cards-resource", "country-cards-energy",
    "country-note", "hero-kpis", "story"
];

/** Fail with a clear message if index.html is missing a contract element. */
function checkDom() {
    const missing = REQUIRED_IDS.filter(id => !document.getElementById(id));
    if (missing.length > 0) {
        throw new Error("index.html is missing required elements: #" + missing.join(", #"));
    }
}

async function main() {
    checkDom();
    appData = await loadData();
    if (!appData) return; // loadData already showed the error message

    appData.values.rows.forEach(r => rowIndex.set(`${r.i}|${r.c}|${r.y}`, r));

    initState(appData);
    populateControls();
    bindControls();
    subscribe(render);
    render(state);

    // The story section (M10) uses a fixed state, so it is drawn once, not on every change.
    if (typeof renderStory === "function") {
        renderStory(appData);
    } else {
        console.warn("renderStory is not loaded (story.js).");
    }

    fillSourceNote(appData.values.meta);
}

/** Footer: the access date comes from meta.accessed in values.json, never typed by hand. */
function fillSourceNote(meta) {
    const time = $("#data-accessed");
    if (time) {
        time.textContent = meta.accessed;
        time.setAttribute("datetime", meta.accessed);
    }
    const wrap = $("#data-accessed-wrap");
    if (wrap) wrap.hidden = false;
}

function populateControls() {
    const indSel = $("#indicator-select");
    if (indSel.options.length === 0) {
        // index.html has two <optgroup>s; indicators go in by their "group" field.
        const resourceGroup = $("#indicator-group-resource") || indSel;
        const energyGroup = $("#indicator-group-energy") || indSel;
        appData.values.indicators.forEach(ind => {
            const group = ind.group === "resource" ? resourceGroup : energyGroup;
            group.appendChild(new Option(ind.name, ind.id));
        });
    }
    const countrySel = $("#country-select");
    if (countrySel.options.length === 0) {
        appData.values.countries.forEach(c => {
            countrySel.add(new Option(c.name, c.code));
        });
    }
}

function bindControls() {
    $("#indicator-select").addEventListener("change", e => setState({ indicator: e.target.value }));
    $("#year-slider").addEventListener("input", e => setState({ year: +e.target.value }));
    $("#country-select").addEventListener("change", e => setState({ country: e.target.value }));
    $("#btn-back").addEventListener("click", () => setState({ country: DEFAULT_COUNTRY }));
}

/** Keep every control in sync with state (dropdown and bar click do the same thing). */
function syncControls(s, ind) {
    $("#indicator-select").value = s.indicator;
    $("#country-select").value = s.country;

    const slider = $("#year-slider");
    slider.min = ind.years[0];
    slider.max = ind.years[1];
    slider.value = s.year;
    $("#year-label").textContent = s.year;
    setText("#year-min", ind.years[0]);   // optional elements: skipped if absent
    setText("#year-max", ind.years[1]);
    setText("#indicator-unit", ind.unit);

    $("#btn-back").classList.toggle("hidden", s.country === DEFAULT_COUNTRY);
}

/**
 * Note under the shared heading: what holds for both charts (unit, what the dashed line is).
 * The year and how many countries report that year belong to the ranking (regionNote).
 */
function buildNote(ind) {
    return `${ind.unit} · dashed line is the regional median of the countries reporting, Viet Nam included`;
}

/** Line under "The region in YEAR": sort order, and how many countries report that year. */
function regionNote(ind, snap) {
    const n = snap ? snap.n : 0;
    const order = ind.direction === "none"
        ? "Not ranked · largest value at top"
        : `▲ Best at top · ${ind.direction === "lower" ? "lower" : "higher"} is better`;
    let count = "";
    if (n < 3) count = `only ${n} ${n === 1 ? "country" : "countries"} reporting, no median`;
    else if (n < 8) count = `${n} of 8 countries reporting`;
    return { text: [order, count].filter(Boolean).join(" · "), partial: n < 8 };
}

/** Data for the bar chart: one entry per country, already ordered. */
function getBarData(s, ind, snap) {
    const n = snap ? snap.n : 0;
    const items = appData.values.countries.map(c => {
        const row = rowIndex.get(`${s.indicator}|${c.code}|${s.year}`);
        const v = row ? row.v : null;
        const cmp = (snap && snap.countries[c.code]) || {};
        return {
            code: c.code, name: c.name, v, rep: row ? row.rep : false,
            rank: cmp.rank ?? null, verdict: cmp.verdict ?? null, gap: cmp.gap ?? null
        };
    });

    const hasData = d => d.v !== null;
    const ranked = ind.direction !== "none" && n >= 3;
    items.sort((a, b) => {
        if (hasData(a) !== hasData(b)) return hasData(a) ? -1 : 1;   // no data last
        if (!hasData(a)) return a.name.localeCompare(b.name);
        if (ranked && a.rank !== b.rank) return a.rank - b.rank;     // rank 1 at top
        return b.v - a.v || a.name.localeCompare(b.name);            // else value, high to low
    });

    return {
        indicator: ind, year: s.year, n,
        median: snap ? snap.median : null,
        drawMedian: n >= 3,
        ranked,
        countries: items
    };
}

/** Data for the line chart: one series per country plus the median per year. */
function getLineData(s, ind) {
    const [y0, y1] = ind.years;
    const series = {};
    appData.values.countries.forEach(c => {
        series[c.code] = [];
        for (let y = y0; y <= y1; y++) {
            const row = rowIndex.get(`${s.indicator}|${c.code}|${y}`);
            series[c.code].push({ y, v: row ? row.v : null, rep: row ? row.rep : false });
        }
    });

    // Median only for years with n >= 3; other years are left out so the line breaks.
    const snapYears = appData.snapshot[s.indicator].years;
    const median = [];
    for (let y = y0; y <= y1; y++) {
        const sy = snapYears[String(y)];
        median.push({ y, v: sy && sy.n >= 3 ? sy.median : null, n: sy ? sy.n : 0 });
    }

    // repShare <= REP_FADE_MAX (0.5): fade repeated points; above it: one general note instead.
    // repShare is a field of each indicator in values.json (indicators[].repShare).
    const repShare = typeof ind.repShare === "number" ? ind.repShare : null;
    if (repShare === null) {
        console.warn(`getLineData: indicator '${ind.id}' has no repShare in values.json.`);
    }

    return { indicator: ind, country: s.country, series, median, fadeRep: repShare !== null && repShare <= REP_FADE_MAX, repShare };
}

/**
 * Data for the M2 cards: one entry per indicator, for the selected country.
 * Card year = latest year not after the slider year in which the country has a value.
 * If it has none up to the slider year, v is null and noDataBefore is its first year with a value
 * (null if it never has one). Rank, verdict and gap are read from snapshot.json at the card's year.
 */
function getCardData(s) {
    const country = countryByCode[s.country];
    const cards = appData.values.indicators.map(ind => {
        const [y0, y1] = ind.years;
        const hasValue = y => {
            const r = rowIndex.get(`${ind.id}|${s.country}|${y}`);
            return r && r.v !== null;
        };

        let year = null;
        for (let y = Math.min(s.year, y1); y >= y0; y--) {
            if (hasValue(y)) { year = y; break; }
        }

        if (year === null) {
            let noDataBefore = null;
            for (let y = y0; y <= y1; y++) {
                if (hasValue(y)) { noDataBefore = y; break; }
            }
            return {
                indicator: ind, group: ind.group, year: s.year,
                v: null, rep: false, n: 0, median: null,
                rank: null, verdict: null, gap: null,
                noDataBefore, active: ind.id === s.indicator
            };
        }

        const row = rowIndex.get(`${ind.id}|${s.country}|${year}`);
        const snap = appData.snapshot[ind.id].years[String(year)];
        const cmp = (snap && snap.countries[s.country]) || {};
        return {
            indicator: ind, group: ind.group, year,
            v: row.v, rep: row.rep,
            n: snap ? snap.n : 0, median: snap ? snap.median : null,
            rank: cmp.rank ?? null, verdict: cmp.verdict ?? null, gap: cmp.gap ?? null,
            noDataBefore: null, active: ind.id === s.indicator
        };
    });
    return { year: s.year, country, cards };
}

function render(s) {
    const ind = indById[s.indicator];
    const snap = appData.snapshot[s.indicator].years[String(s.year)];

    syncControls(s, ind);

    // The shared heading has no year: the ranking is one year, the trend is all years. Each
    // chart says its own time in its title.
    $("#chart-title").textContent = ind.name;
    $("#chart-note").textContent = buildNote(ind);
    $("#chart-region-title").textContent = `The region in ${s.year}`;
    $("#chart-trend-title").textContent = `Trend, ${ind.years[0]}–${ind.years[1]}`;
    // Sort order of the ranking, said above the chart: best is at the top, which means the
    // smallest values first when lower is better; then how many countries report this year.
    const region = regionNote(ind, snap);
    $("#chart-region-subtitle").textContent = region.text;
    $("#chart-region-subtitle").classList.toggle("chart-note-partial", region.partial);

    if (typeof drawBarChart === "function") {
        drawBarChart($("#chart-region"), getBarData(s, ind, snap), {
            selected: s.country,
            onSelect: code => setState({ country: code })
        });
    } else {
        console.warn("drawBarChart is not loaded yet (bar-chart.js).");
    }

    if (typeof drawLineChart === "function") {
        drawLineChart($("#chart-trend"), getLineData(s, ind), { selected: s.country, year: s.year });
    } else {
        console.warn("drawLineChart is not written yet (line-chart.js).");
    }

    $("#country-title").textContent = `${countryByCode[s.country].name} across all 12 indicators`;
    $("#country-subtitle").textContent =
        `${s.year}, or the latest earlier year when shown · value color and arrow = verdict against the regional median, # = rank among the countries reporting · ${CARD_REP_MARK} = same value reported for 3+ years · click a card to open it`;
    if (typeof drawCountryCards === "function") {
        drawCountryCards(
            { resource: $("#country-cards-resource"), energy: $("#country-cards-energy") },
            getCardData(s),
            { onSelect: id => setState({ indicator: id, year: state.year }) }
        );
    } else {
        console.warn("drawCountryCards is not loaded yet (country-cards.js).");
    }
}

main();
