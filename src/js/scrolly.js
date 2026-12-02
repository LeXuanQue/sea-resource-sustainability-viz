// Scroll stories for the three story blocks (M10): the chart stays on screen while the text
// steps scroll past it, and each step shows one idea and, where needed, one more chart layer.
//
// How it works:
//   - the stage (chart and text) is sticky, so it stays on screen while the empty
//     .scrolly-trigger elements underneath scroll past;
//   - when a trigger reaches the middle of the window, the article gets data-step="N" and
//     the text of step N fades in in place (no sliding);
//   - the article's data-bars, data-line, data-others, data-median, data-median-label and
//     data-focus attributes give the step from which each chart layer shows; from that step
//     on, the article carries the class show-bars, show-line, ... and style.css reveals the
//     layer (lines draw from left to right, bars grow from 0);
//   - no layer shows before the reader reaches the block, and they hide again when the
//     reader scrolls back above it, so the drawing replays;
//   - marks added here carry data-show="N ..." for the steps they belong to.
// Every number comes from story.json or the chart data; nothing is computed here.
//
// Depends on: D3 v7, chart-utils.js, line-chart.js (drawLineChart returns {chart, x, y}).
// Called from story.js after each story chart is drawn:
//   initLineScrolly(articleEl, drawResult, lineData, plan);
//   initBarScrolly(articleEl, focusCode);

const SCROLLY_LAYERS = ["bars", "line", "others", "median", "median-label", "focus"];

/** Highlighted point with a short label; `show` lists the steps it appears in. */
function scrollyPoint(chart, x, y, d, label, cls, show, place) {
    const g = chart.append("g").attr("class", `scrolly-mark ${cls}`).attr("data-show", show);
    const end = place === "end" || place === "end-below";
    if (end) g.classed("is-end", true);   // waits until the line has been drawn to it
    g.append("circle").attr("cx", x(d.y)).attr("cy", y(d.v)).attr("r", 7);
    g.append("text")
        .attr("x", x(d.y) + (end ? -14 : 14))
        .attr("y", y(d.v) + (place === "below" || place === "end-below" ? 30 : -16))
        .attr("text-anchor", end ? "end" : "start")
        .text(label);
}

/** Vertical marker at a year with a label at the top; `show` lists its steps. */
function scrollyYear(chart, x, h, year, label, show) {
    const g = chart.append("g").attr("class", "scrolly-mark scrolly-year").attr("data-show", show);
    g.append("line").attr("x1", x(year)).attr("x2", x(year)).attr("y1", 0).attr("y2", h);
    g.append("text").attr("x", x(year) - 8).attr("y", 14).attr("text-anchor", "end").text(label);
}

/** Watches the triggers of one article and sets data-step and the layer classes on it. */
function watchSteps(article) {
    const triggers = article.querySelectorAll(".scrolly-trigger");
    const steps = article.querySelectorAll(".step");
    const dots = article.querySelectorAll(".scrolly-progress li");
    const from = {};
    SCROLLY_LAYERS.forEach(layer => {
        const v = article.getAttribute(`data-${layer}`);
        if (v) from[layer] = Number(v);
    });
    const layers = k => Object.entries(from)
        .forEach(([layer, step]) => article.classList.toggle(`show-${layer}`, k >= step));
    const show = n => {
        article.dataset.step = n;
        const k = n === "all" ? Infinity : Number(n);
        steps.forEach(s => s.classList.toggle("is-active", s.dataset.step === n));
        dots.forEach((d, i) => d.classList.toggle("is-done", i < k));
        layers(k);
    };
    if (!("IntersectionObserver" in window)) {
        show("all");   // old browser: the full chart and every step
        return;
    }
    show(article.dataset.step || "1");
    layers(0);   // the first step's text is ready, but nothing is drawn until the block is reached
    const observer = new IntersectionObserver(entries => {
        entries.forEach(entry => {
            if (entry.isIntersecting) show(entry.target.dataset.step);
            // first trigger back below the middle: the reader is above the block again
            else if (entry.target.dataset.step === "1" && entry.boundingClientRect.top > 0) layers(0);
        });
    }, { rootMargin: "-50% 0px -50% 0px" });   // the trigger crossing the middle of the window
    triggers.forEach(t => observer.observe(t));

    // Block fully off screen (also after a jump, e.g. back to the top): hide the layers, so
    // they are drawn again when the reader comes back
    new IntersectionObserver(entries => {
        if (!entries[0].isIntersecting) layers(0);
    }).observe(article);
}

/**
 * Line chart story: Viet Nam's line draws itself in, and marks show at their steps.
 * plan.marks: [year, "vn" | "median", steps, "below" | "above" | "end" | "end-below"]
 * The highest and lowest grey lines get their name where they start, shown with the others.
 * plan.yearLine: { year, label, show } or null
 */
function initLineScrolly(article, drawn, lineData, plan) {
    if (!article || !drawn) return;
    const { chart, x, y } = drawn;
    const h = y.range()[0];
    const at = (rows, year) => rows.find(d => d.y === year && d.v !== null);
    const pct = v => `${formatNumber(v, lineData.indicator)}%`;

    (plan.marks || []).forEach(([year, series, show, place]) => {
        const rows = series === "vn" ? lineData.series[STORY_COUNTRY] : lineData.median;
        const d = rows && at(rows, year);
        if (!d) return;
        const label = series === "vn" ? `${pct(d.v)} in ${year}` : `median ${pct(d.v)}`;
        scrollyPoint(chart, x, y, d, label, series === "vn" ? "scrolly-vn" : "scrolly-median", show, place);
    });
    // Name the top and bottom grey lines (by last value) where they start, the top one above
    // its line and the bottom one below, away from the end labels; no hover needed on touch
    const names = new Map(appData.values.countries.map(c => [c.code, c.name]));
    const ends = Object.entries(lineData.series)
        .filter(([code]) => code !== STORY_COUNTRY)
        .map(([code, rows]) => {
            const valid = rows.filter(r => r.v !== null);
            return { code, first: valid[0], last: valid[valid.length - 1] };
        })
        .filter(o => o.first);
    [[d3.greatest(ends, o => o.last.v), -10], [d3.least(ends, o => o.last.v), 20]].forEach(([o, dy]) => {
        if (!o) return;
        chart.append("text").attr("class", "scrolly-extreme")
            .attr("x", x(o.first.y) + 6).attr("y", y(o.first.v) + dy)
            .text(names.get(o.code) || o.code);
    });

    if (plan.yearLine) scrollyYear(chart, x, h, plan.yearLine.year, plan.yearLine.label, plan.yearLine.show);

    watchSteps(article);
}

/** Bar chart story: the bars grow in, the median shows at its step, and at the focus step
 *  only Viet Nam and the focus country stay strong. */
function initBarScrolly(article, focusCode) {
    if (!article) return;
    if (focusCode) {
        article.querySelectorAll(`.bar-row[data-code="${focusCode}"]`).forEach(r => r.classList.add("is-focus"));
    }
    // Order of the rows, top first, so the bars can grow one after another (style.css)
    article.querySelectorAll(".bar-row").forEach((r, i) => r.style.setProperty("--i", i));
    watchSteps(article);
}
