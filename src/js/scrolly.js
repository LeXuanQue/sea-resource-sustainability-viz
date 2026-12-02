// Scroll story for the story blocks (M10): the chart stays on screen while the text steps
// scroll past it, and each step shows one more piece of the chart.
//
// How it works:
//   - each step is <div class="step" data-step="N"> inside <article class="scrolly">;
//   - when a step reaches the middle of the window, the article gets data-step="N";
//   - style.css shows or hides chart parts from that attribute, and the marks added here
//     carry data-show="N ..." for the steps they belong to.
// Every number comes from story.json (passed in as keys); nothing is computed here.
//
// Depends on: D3 v7, chart-utils.js, line-chart.js (drawLineChart returns {chart, x, y}).
// Called from story.js after the story chart is drawn:
//   initForestScrolly(articleEl, drawResult, lineData, keys);

/** Highlighted point with a short label; `show` lists the steps it appears in. */
function scrollyPoint(chart, x, y, d, label, cls, show, anchor = "start") {
    const g = chart.append("g").attr("class", `scrolly-mark ${cls}`).attr("data-show", show);
    g.append("circle").attr("cx", x(d.y)).attr("cy", y(d.v)).attr("r", 7);
    g.append("text")
        .attr("x", x(d.y) + (anchor === "start" ? 12 : -12))
        .attr("y", y(d.v) - 12)
        .attr("text-anchor", anchor)
        .text(label);
}

/** Vertical marker at a year with a label at the top; `show` lists its steps. */
function scrollyYear(chart, x, h, year, label, show, labelY = 14) {
    const g = chart.append("g").attr("class", "scrolly-mark scrolly-year").attr("data-show", show);
    g.append("line").attr("x1", x(year)).attr("x2", x(year)).attr("y1", 0).attr("y2", h);
    g.append("text").attr("x", x(year) - 8).attr("y", labelY).attr("text-anchor", "end").text(label);
}

/** Watches the steps of one article and sets data-step on it. */
function watchSteps(article) {
    const steps = article.querySelectorAll(".step");
    if (!("IntersectionObserver" in window)) {
        article.dataset.step = "all";   // old browser: show the full chart and all steps
        return;
    }
    const observer = new IntersectionObserver(entries => {
        entries.forEach(entry => {
            if (!entry.isIntersecting) return;
            article.dataset.step = entry.target.dataset.step;
            steps.forEach(s => s.classList.toggle("is-active", s === entry.target));
        });
    }, { rootMargin: "-45% 0px -45% 0px" });   // a step is "current" while it crosses the middle
    steps.forEach(step => observer.observe(step));
}

/**
 * Block 1, forest area. Steps:
 *   1 Viet Nam alone, 1990 value   2 Viet Nam in 2022   3 the other countries
 *   4 the median, 1990 value       5 the years Viet Nam caught up and passed the median
 */
function initForestScrolly(article, drawn, lineData, keys) {
    if (!article || !drawn) return;
    const { chart, x, y } = drawn;
    const h = y.range()[0];
    const vn = lineData.series.VNM;
    const at = (rows, year) => rows.find(d => d.y === year && d.v !== null);

    const vn1990 = at(vn, 1990);
    const vn2022 = at(vn, 2022);
    const med1990 = at(lineData.median, 1990);
    const unit = "%";

    if (vn1990) scrollyPoint(chart, x, y, vn1990, `${formatNumber(vn1990.v, lineData.indicator)}${unit} in 1990`, "scrolly-vn", "1 2");
    if (vn2022) scrollyPoint(chart, x, y, vn2022, `${formatNumber(vn2022.v, lineData.indicator)}${unit} in 2022`, "scrolly-vn", "2", "end");
    if (med1990) scrollyPoint(chart, x, y, med1990, `median ${formatNumber(med1990.v, lineData.indicator)}${unit}`, "scrolly-median", "4");
    if (keys.forest_level_year) scrollyYear(chart, x, h, keys.forest_level_year, `level from ${keys.forest_level_year}`, "5");
    if (keys.forest_cross_year) scrollyYear(chart, x, h, keys.forest_cross_year, `above from ${keys.forest_cross_year}`, "5", 40);

    watchSteps(article);
}
