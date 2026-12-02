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
const CARD_REP_FADE_MAX = 0.5;   // fade repeated values only when repShare <= 0.5 (data/README.md)

// Short verdict words with a glyph, so the verdict never relies on color; the subtitle above
// the cards says they are against the regional median.
const CARD_VERDICT = {
    better: { glyph: "▲", label: "Better" },
    worse: { glyph: "▼", label: "Worse" },
    level: { glyph: "●", label: "Level" }
};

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

    btn.appendChild(cardEl("span", "country-card-name", ind.name));

    if (hasValue) {
        const value = cardEl("span", "country-card-value", formatNumber(card.v, ind, "kpi"));
        if (card.rep && typeof ind.repShare === "number" && ind.repShare <= CARD_REP_FADE_MAX) {
            value.classList.add("is-rep");
        }
        if (card.rep) {
            const mark = cardEl("span", "country-card-repmark", ` ${CARD_REP_MARK}`);
            mark.setAttribute("aria-label", "same value reported for 3 or more years");
            value.appendChild(mark);
        }
        btn.appendChild(value);
        btn.appendChild(cardEl("span", "country-card-unit",
            card.year !== sliderYear ? `${ind.unit}, ${card.year}` : ind.unit));

        const line = cardEl("span", "country-card-status");
        const verdict = card.verdict && CARD_VERDICT[card.verdict];
        if (verdict) {
            const tag = cardEl("span", "country-card-verdict");
            tag.dataset.verdict = card.verdict;
            tag.appendChild(cardEl("span", "country-card-glyph", verdict.glyph));
            tag.appendChild(document.createTextNode(verdict.label));
            line.appendChild(tag);
        }
        line.appendChild(cardEl("span", "country-card-rank", cardRankText(card)));
        btn.appendChild(line);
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
