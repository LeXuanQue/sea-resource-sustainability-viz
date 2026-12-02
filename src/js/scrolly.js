// Scroll story for the story blocks (M10): the chart stays on screen while the text steps
// scroll past it, and each step shows one more piece of the chart.
//
// How it works:
//   - the stage (chart and text) is sticky, so it stays on screen while the empty
//     .scrolly-trigger elements underneath scroll past;
//   - elements with data-reveal="N" get .is-shown from step N on (the hero builds up this way);
//   - when a trigger reaches the middle of the window, the article gets data-step="N";
//   - style.css fades in the text of step N in place (no sliding) and shows or hides the
//     chart layers from that attribute; marks added here carry data-show="N ..." for the
//     steps they belong to.
// Every number comes from story.json (passed in as keys); nothing is computed here.
//
// Depends on: D3 v7, chart-utils.js, line-chart.js (drawLineChart returns {chart, x, y}).
// Called from story.js after the story chart is drawn:
//   initForestScrolly(articleEl, drawResult, lineData, keys);

/** Highlighted point with a short label; `show` lists the steps it appears in. */
function scrollyPoint(chart, x, y, d, label, cls, show, anchor = "start", below = false) {
    const g = chart.append("g").attr("class", `scrolly-mark ${cls}`).attr("data-show", show);
    g.append("circle").attr("cx", x(d.y)).attr("cy", y(d.v)).attr("r", 7);
    g.append("text")
        .attr("x", x(d.y) + (anchor === "start" ? 14 : -14))
        .attr("y", y(d.v) + (below ? 30 : -16))
        .attr("text-anchor", anchor)
        .text(label);
}

/** Vertical marker at a year with a label at the top; `show` lists its steps. */
function scrollyYear(chart, x, h, year, label, show, labelY = 14) {
    const g = chart.append("g").attr("class", "scrolly-mark scrolly-year").attr("data-show", show);
    g.append("line").attr("x1", x(year)).attr("x2", x(year)).attr("y1", 0).attr("y2", h);
    g.append("text").attr("x", x(year) - 8).attr("y", labelY).attr("text-anchor", "end").text(label);
}

/** Watches the triggers of one article and sets data-step on it. */
function watchSteps(article) {
    const triggers = article.querySelectorAll(".scrolly-trigger");
    const steps = article.querySelectorAll(".step");
    const dots = article.querySelectorAll(".scrolly-progress li");
    const reveals = article.querySelectorAll("[data-reveal]");   // shown from their step onward
    const show = n => {
        article.dataset.step = n;
        reveals.forEach(r => r.classList.toggle("is-shown", Number(r.dataset.reveal) <= Number(n)));
        steps.forEach(s => s.classList.toggle("is-active", s.dataset.step === n));
        dots.forEach((d, i) => d.classList.toggle("is-done", i < Number(n)));
    };
    show(article.dataset.step || "1");
    if (!("IntersectionObserver" in window)) {
        article.dataset.step = "all";   // old browser: show the full chart and all steps
        reveals.forEach(r => r.classList.add("is-shown"));
        return;
    }
    const observer = new IntersectionObserver(entries => {
        entries.forEach(entry => {
            if (entry.isIntersecting) show(entry.target.dataset.step);
        });
    }, { rootMargin: "-50% 0px -50% 0px" });   // the trigger crossing the middle of the window
    triggers.forEach(t => observer.observe(t));
}

/**
 * Block 1, forest area. Steps:
 *   1 Viet Nam alone, 1990 value   2 Viet Nam's line draws to 2022   3 the other countries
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

    // pathLength=1 lets style.css draw the line in with a dash offset from 1 to 0
    chart.selectAll(".line-vn").attr("pathLength", 1);

    if (vn1990) scrollyPoint(chart, x, y, vn1990, `${formatNumber(vn1990.v, lineData.indicator)}${unit} in 1990`, "scrolly-vn", "1 2", "start", true);
    if (vn2022) scrollyPoint(chart, x, y, vn2022, `${formatNumber(vn2022.v, lineData.indicator)}${unit} in 2022`, "scrolly-vn", "2", "end");
    if (med1990) scrollyPoint(chart, x, y, med1990, `median ${formatNumber(med1990.v, lineData.indicator)}${unit}`, "scrolly-median", "4");
    if (keys.forest_level_year) scrollyYear(chart, x, h, keys.forest_level_year, `level from ${keys.forest_level_year}`, "5");
    if (keys.forest_cross_year) scrollyYear(chart, x, h, keys.forest_cross_year, `above from ${keys.forest_cross_year}`, "5", 40);

    watchSteps(article);
}

// The hero needs no chart, so it starts watching as soon as this file loads.
const heroScrolly = document.querySelector(".hero-scrolly");
if (heroScrolly) watchSteps(heroScrolly);
