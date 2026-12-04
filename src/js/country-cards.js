// M2 Country level: one card per indicator for the selected country and year.
//
// Called from main.js render():
//   drawCountryCards(
//       { resource: $("#country-cards-resource"), energy: $("#country-cards-energy") },
//       getCardData(s),
//       { onSelect: id => setState({ indicator: id }) }
//   );
//
// data = { year, country: {code, name}, cards: [{ indicator, group, year, v, rep, n, median,
//          rank, verdict, gap, noDataBefore, active }] }
//        year is the card's own year (latest year with a value up to the slider year).
//        When v is null, noDataBefore is the country's first year with a value (null if none).
//        This is the shape getCardData() builds in main.js. median, rank, verdict and gap come
//        from snapshot.json and are shown as given, never recomputed here.
// options = { onSelect: function(indicatorId) }
//
// Depends on: formatNumber from chart-utils.js and D3 v7 (d3.format). Load this file after
// chart-utils.js and before main.js.

const CARD_VN_CODE = "VNM";

// Short verdict words with a glyph, so the verdict never relies on color; the subtitle above
// the cards says they are against the regional median.
const CARD_VERDICT = {
    better: { glyph: "▲", label: "Better" },
    worse: { glyph: "▼", label: "Worse" },
    level: { glyph: "●", label: "Level" }
};

// Short card labels, so every name fits on one line and the values line up across a row.
// The full team name stays in the tooltip, the screen-reader label and the chart titles.
const CARD_SHORT_NAME = {
    protected_areas: "Protected areas",
    resource_depletion: "Resource depletion",
    freshwater_withdrawals: "Freshwater withdrawals",
    energy_intensity: "Energy intensity",
    renewable_energy: "Renewable energy",
    renewable_electricity: "Renewable electricity",
    fossil_fuel: "Fossil fuel use"
};

/** Card header: short name, and the indicator's line icon when card-icons.js is loaded. */
function cardHeader(ind) {
    const head = cardEl("span", "country-card-head");
    head.appendChild(cardEl("span", "country-card-name", CARD_SHORT_NAME[ind.id] || ind.name));
    if (typeof CARD_ICONS !== "undefined" && CARD_ICONS[ind.id]) {
        const svgNS = "http://www.w3.org/2000/svg";
        const svg = document.createElementNS(svgNS, "svg");
        svg.setAttribute("class", "country-card-icon");
        svg.setAttribute("viewBox", "0 0 24 24");
        svg.setAttribute("aria-hidden", "true");
        svg.innerHTML = CARD_ICONS[ind.id];
        head.appendChild(svg);
    }
    return head;
}

// Marks a value that repeats for 3+ years; explained once in the subtitle above the cards.
const CARD_REP_MARK = "○";

/** Build one element with a class and optional text. */
function cardEl(tag, className, text) {
    const el = document.createElement(tag);
    el.className = className;
    if (text !== undefined) el.textContent = text;
    return el;
}

/** "#4 of 8", or the reason there is no rank. */
function cardRankText(card) {
    if (card.v === null) return "";
    if (card.indicator.direction === "none") return "Not ranked";
    if (card.rank === null) return `Too few countries (${card.n}) to rank`;
    return `#${card.rank} of ${card.n}`;
}

/**
 * One compact card: name; value (○ when it repeats); unit, with the year only when it is
 * not the year picked on the slider; verdict and rank on one line.
 */
function buildCountryCard(card, countryCode, onSelect, sliderYear) {
    const ind = card.indicator;
    const hasValue = card.v !== null;

    const item = cardEl("li", "country-card-item");
    const btn = cardEl("button", "country-card");
    btn.type = "button";
    btn.dataset.indicator = ind.id;
    btn.dataset.country = countryCode;
    btn.dataset.verdict = card.verdict || "none";
    btn.setAttribute("aria-pressed", card.active ? "true" : "false");
    if (!hasValue) btn.classList.add("country-card-nodata");

    btn.title = ind.name;
    btn.appendChild(cardHeader(ind));

    if (hasValue) {
        // The value starts with the verdict glyph and is green when better, orange when worse
        // (black when level or not ranked), so the verdict is read from the shape as well as
        // the color (key above the cards). A repeated value keeps full strength on the card;
        // the ○ mark after it says it repeats.
        const verdict = card.verdict && CARD_VERDICT[card.verdict];
        const value = cardEl("span", "country-card-value");
        if (verdict) {
            value.dataset.verdict = card.verdict;
            const glyph = cardEl("span", "country-card-glyph", verdict.glyph);
            glyph.setAttribute("aria-hidden", "true");
            value.appendChild(glyph);
            btn.setAttribute("aria-description", card.verdict === "level"
                ? "Level with the regional median" : `${verdict.label} than the regional median`);
        }
        value.appendChild(document.createTextNode(formatNumber(card.v, ind, "kpi")));
        if (card.rep) {
            const mark = cardEl("span", "country-card-repmark", ` ${CARD_REP_MARK}`);
            mark.setAttribute("aria-label", "same value reported for 3 or more years");
            value.appendChild(mark);
        }
        // Value and rank share one line: the rank sits at the right end
        const row = cardEl("span", "country-card-row");
        row.appendChild(value);
        row.appendChild(cardEl("span", "country-card-rank", cardRankText(card)));
        btn.appendChild(row);
        const unit = card.year !== sliderYear ? `${ind.unit}, ${card.year}` : ind.unit;
        btn.appendChild(cardEl("span", "country-card-unit", unit));
    } else {
        btn.appendChild(cardEl("span", "country-card-value", "no data"));
        btn.appendChild(cardEl("span", "country-card-unit",
            card.noDataBefore ? `before ${card.noDataBefore}` : "for this country"));
    }

    btn.addEventListener("click", () => onSelect(ind.id));
    item.appendChild(btn);
    return item;
}

/**
 * Redraws both card lists from scratch.
 * @param {{resource: Element, energy: Element}} lists
 * @param {object} data - see the header of this file
 * @param {{onSelect: function(string)}} options
 */
function drawCountryCards(lists, data, options) {
    const onSelect = (options && options.onSelect) || (() => {});
    lists.resource.replaceChildren();
    lists.energy.replaceChildren();

    data.cards.forEach(card => {
        const list = card.group === "resource" ? lists.resource : lists.energy;
        list.appendChild(buildCountryCard(card, data.country.code, onSelect, data.year));
    });
}
