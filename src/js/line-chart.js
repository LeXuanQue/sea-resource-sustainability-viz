// Trend line chart for <svg id="chart-trend"> (M3, M5, M6, M7, M8).
// Draws only: every number comes from getLineData() in main.js.
//
// data = {
//   indicator,                       // element of values.indicators[]
//   country,                         // selected country code
//   series: { CODE: [{y, v, rep}] }, // one row per year, v is null when missing
//   median: [{y, v, n}],             // v is null when n < 3
//   fadeRep, repShare                // fade repeated values only if repShare <= 0.5
// }
// options = { selected, note, endLabels, year }
//   selected:  selected country code
//   year:      year picked on the slider (explore chart only): a vertical marker at that year,
//              with rings on Viet Nam's and the selected country's lines, links this chart to
//              the ranking of that year. Left out, no marker is drawn (story charts).
//   note:      false leaves #chart-trend-note alone (the story charts pass note: false)
//   endLabels: true writes the name and last value of Viet Nam, the selected country and the
//              median at the end of their lines, instead of relying on the legend (story charts)
//
// Returns { chart, x, y } (the plot group and its scales), or null when there is no data.
//
// Requires d3 v7, chart-utils.js and state.js (DEFAULT_COUNTRY, countryByCode).

/** Display name of a country code. */
function lcName(code) {
    return countryByCode[code] ? countryByCode[code].name : code;
}

/** CSS classes for a country's line and dots. */
function lcClasses(code, selected) {
    if (code === DEFAULT_COUNTRY) return { line: "line line-vn", dot: "dot dot-vn" };
    if (code === selected) return { line: "line line-selected", dot: "dot dot-selected" };
    return { line: "line", dot: "dot" };
}

/**
 * Splits rows into runs of consecutive years that all have a value.
 * A missing year ends the run, so the line breaks there.
 * A run is "faded" when every segment in it joins two repeated values (rep).
 */
function lcRuns(rows, fadeRep) {
    const runs = [];
    let run = null;
    for (let i = 0; i < rows.length - 1; i++) {
        const a = rows[i];
        const b = rows[i + 1];
        if (a.v === null || b.v === null) { run = null; continue; }
        const faded = fadeRep && a.rep === true && b.rep === true;
        if (run && run.faded === faded) {
            run.points.push(b);
        } else {
            run = { faded, points: [a, b] };
            runs.push(run);
        }
    }
    return runs;
}

/** Years with a value whose previous and next years are both missing. */
function lcIsolated(rows) {
    const hasValue = i => i >= 0 && i < rows.length && rows[i].v !== null;
    return new Set(rows.filter((d, i) => d.v !== null && !hasValue(i - 1) && !hasValue(i + 1)));
}

/** General note under the chart when most values of the indicator repeat. */
function lcNote(data) {
    const note = document.getElementById("chart-trend-note");
    if (!note) return;
    note.textContent = data.repShare !== null && !data.fadeRep
        ? "Many values of this indicator repeat for 3 or more years, so they are not drawn lighter."
        : "";
}

function drawLineChart(svgEl, data, options = {}) {
    const ind = data.indicator;
    const selected = options.selected ?? data.country;
    // endLabels (story charts): more room on the right for the labels, and above for the unit.
    // top: room for the unit above the top tick label
    const margin = { top: 48, right: options.endLabels ? 170 : 24, bottom: 40, left: 64 };

    // Previous drawing (chart-utils.js, transitions): its scales and the class of each
    // country's line, so lines move and recolour from where they were instead of jumping.
    const prev = svgEl.__linePrev || null;
    const ms = prev ? chartMotionMs() : 0;
    svgEl.__linePrev = null;

    const { chart, boundedWidth: w, boundedHeight: h } =
        createChartFrame(svgEl, 800, 420, margin);

    if (options.note !== false) lcNote(data);

    // Y domain is fixed over all countries and all years, so it does not change with the selection.
    const values = [];
    Object.values(data.series).forEach(rows => rows.forEach(d => {
        if (d.v !== null) values.push(d.v);
    }));
    data.median.forEach(d => {
        if (d.v !== null) values.push(d.v);
    });

    if (values.length === 0) {
        chart.append("text").attr("x", w / 2).attr("y", h / 2)
            .attr("text-anchor", "middle").text("no data");
        return null;
    }

    const x = d3.scaleLinear().domain(ind.years).range([0, w]);
    let [min, max] = d3.extent(values);
    if (min === max) { min -= 1; max += 1; }
    const y = d3.scaleLinear().domain([min, max]).nice().range([h, 0]);

    // Axes; the unit is written above the y axis. Ticks slide only within the same indicator;
    // a new indicator has another unit and range, so its axes fade in where they belong
    // (sliding from the old scale would drop the new ticks in from far outside the chart).
    const sameIndicator = prev && prev.indicator === ind.id;
    chartAxisFrom(chart.append("g").attr("class", "axis").attr("transform", `translate(0,${h})`),
        sc => d3.axisBottom(sc).tickValues(sc.ticks(8).filter(Number.isInteger)).tickFormat(d3.format("d")),
        sameIndicator ? prev.x : null, x, ms);
    chartAxisFrom(chart.append("g").attr("class", "axis"),
        sc => d3.axisLeft(sc).ticks(5).tickFormat(v => formatNumber(v, ind, "kpi")),   // "2.5M" like the cards
        sameIndicator ? prev.y : null, y, ms);
    chart.append("text").attr("class", "axis-title")
        .attr("x", -margin.left + 8).attr("y", -margin.top + 18)
        .attr("fill", "currentColor")
        .text(ind.unit);

    // defined() skips points without a value, so a path never crosses a gap.
    const line = d3.line()
        .defined(d => d.v !== null)
        .x(d => x(d.y))
        .y(d => y(d.v));

    // Where a point was in the previous drawing: same year, same series, old scales.
    // Series new to this drawing start flat at the bottom.
    const prevPoint = (key, d) => {
        const old = prev && prev.points.get(key);
        const v = old ? old.get(d.y) : undefined;
        return {
            x: prev && prev.x.domain()[0] <= d.y && d.y <= prev.x.domain()[1] ? prev.x(d.y) : x(d.y),
            y: v !== undefined && v !== null ? prev.y(v) : h
        };
    };
    const linePrev = key => (prev ? prev.classes.get(key) : null);
    const points = new Map();    // key -> Map(year -> value), for the next drawing
    const classes = new Map();   // key -> line class, for the next drawing

    /** Draws lines (faded where needed) and one hoverable dot per year with a value. */
    function drawSeries(key, rows, cls, fadeRep, tip) {
        points.set(key, new Map(rows.map(d => [d.y, d.v])));
        classes.set(key, cls.line);
        lcRuns(rows, fadeRep).forEach(run => {
            const lineCls = run.faded ? `${cls.line} line-rep` : cls.line;
            const path = chart.append("path")
                .attr("class", lineCls)
                .attr("fill", "none")
                .attr("d", line(run.points));
            if (ms > 0) {
                const start = d3.line()(run.points.map(d => { const p = prevPoint(key, d); return [p.x, p.y]; }));
                path.attr("d", start)
                  .transition().duration(ms).ease(d3.easeCubicOut)
                    .attr("d", line(run.points));
                const oldCls = linePrev(key);
                if (oldCls) chartSwapClass(path.node(), run.faded ? `${oldCls} line-rep` : oldCls, lineCls);
            }
        });

        const singles = lcIsolated(rows);
        rows.filter(d => d.v !== null).forEach(d => {
            const dot = chart.append("circle")
                .attr("class", singles.has(d) ? `${cls.dot} dot-single` : cls.dot)
                .attr("cx", x(d.y))
                .attr("cy", y(d.v))
                .attr("r", 4)
                .on("mouseover mousemove", event => showTooltip(event, tip(d)))
                .on("mouseout", hideTooltip);
            if (ms > 0) {
                const p = prevPoint(key, d);
                dot.attr("cx", p.x).attr("cy", p.y)
                  .transition().duration(ms).ease(d3.easeCubicOut)
                    .attr("cx", x(d.y)).attr("cy", y(d.v));
            }
        });
    }

    const countryTip = code => d =>
        `<strong>${lcName(code)}</strong><br>${d.y}: ${formatWithUnit(d.v, ind)}` +
        (d.rep ? "<br><em>Repeated value</em>" : "");
    const medianTip = d =>
        `<strong>Regional median</strong><br>${d.y}: ${formatWithUnit(d.v, ind)}` +
        `<br>${d.n} countries reporting`;

    // Draw order: other countries, median, Viet Nam, then the selected country on top.
    const others = Object.keys(data.series)
        .filter(code => code !== DEFAULT_COUNTRY && code !== selected);
    const drawCountry = code =>
        drawSeries(code, data.series[code], lcClasses(code, selected), data.fadeRep, countryTip(code));

    others.forEach(drawCountry);
    drawSeries("median", data.median, { line: "median-line", dot: "dot median-dot" }, false, medianTip);
    drawCountry(DEFAULT_COUNTRY);
    if (selected !== DEFAULT_COUNTRY) drawCountry(selected);

    if (options.endLabels) {
        const labelled = [[DEFAULT_COUNTRY, "end-label-vn", lcName(DEFAULT_COUNTRY), data.series[DEFAULT_COUNTRY]]];
        if (selected !== DEFAULT_COUNTRY) {
            labelled.push([selected, "end-label-selected", lcName(selected), data.series[selected]]);
        }
        labelled.push(["median", "end-label-median", "Regional median", data.median]);
        lcEndLabels(chart, labelled, x, y, ind);
    }

    const year = options.year;
    if (year !== undefined) lcYearMarker(chart, data, selected, year, x, y, h, prev, ms);

    // Snapshot for the next drawing (only the explore chart is redrawn; the story charts
    // are drawn once, so they never have a previous drawing to move from)
    svgEl.__linePrev = { indicator: ind.id, ind, x: x.copy(), y: y.copy(), points, classes, year };

    // The scroll story (scrolly.js) adds its own marks on top, on the same scales.
    return { chart, x, y };
}

/**
 * Year marker: a thin vertical line at the slider year with the year above it, and a ring on
 * the lines of Viet Nam and the selected country at that year. No ring where a country has no
 * value; no marker when the year is outside the indicator's years. The marker ignores the mouse,
 * so the dots under it keep their tooltips. When the year changes within the same indicator,
 * the marker slides from the old year.
 */
function lcYearMarker(chart, data, selected, year, x, y, h, prev, ms) {
    const [y0, y1] = data.indicator.years;
    if (year < y0 || year > y1) return;
    const from = prev && prev.indicator === data.indicator.id && prev.year !== undefined
        && prev.year >= y0 && prev.year <= y1 ? x(prev.year) : x(year);
    const g = chart.append("g").attr("class", "year-marker").attr("pointer-events", "none")
        .attr("transform", `translate(${from},0)`);
    g.append("line").attr("class", "year-marker-line").attr("y1", 0).attr("y2", h);
    // The year sits inside the plot at the top, beside the line (left of it near the right
    // edge), with a white halo, so it never meets the unit written above the y axis.
    const nearEnd = x(year) > x.range()[1] - 80;
    g.append("text").attr("class", "year-marker-label")
        .attr("x", nearEnd ? -6 : 6).attr("y", 18)
        .attr("text-anchor", nearEnd ? "end" : "start").text(year);
    const codes = selected !== DEFAULT_COUNTRY ? [DEFAULT_COUNTRY, selected] : [DEFAULT_COUNTRY];
    codes.forEach(code => {
        const row = (data.series[code] || []).find(d => d.y === year);
        if (!row || row.v === null) return;
        g.append("circle")
            .attr("class", code === DEFAULT_COUNTRY ? "year-ring year-ring-vn" : "year-ring year-ring-selected")
            .attr("cx", 0).attr("cy", y(row.v)).attr("r", 8);
    });
    if (ms > 0 && from !== x(year)) {
        g.transition().duration(ms).ease(d3.easeCubicOut).attr("transform", `translate(${x(year)},0)`);
    } else {
        g.attr("transform", `translate(${x(year)},0)`);
    }
}

/** "47.2%" for % units (the full unit is above the y axis), else the number alone. */
function lcShortValue(v, ind) {
    return formatNumber(v, ind) + (ind.unit.startsWith("%") ? "%" : "");
}

/**
 * Name and last value at the end of each labelled line. Labels closer than one label
 * height are pushed apart, and a short leader joins each label to its point.
 */
function lcEndLabels(chart, labelled, x, y, ind) {
    const LABEL_H = 44;
    const items = labelled
        .map(([key, cls, name, rows]) => {
            const last = rows.filter(d => d.v !== null).pop();
            return last ? { cls, name, d: last, py: y(last.v), ly: y(last.v) } : null;
        })
        .filter(Boolean)
        .sort((a, b) => a.py - b.py);
    for (let i = 1; i < items.length; i++) {
        items[i].ly = Math.max(items[i].ly, items[i - 1].ly + LABEL_H);
    }
    const lx = x.range()[1] + 16;
    items.forEach(it => {
        const g = chart.append("g").attr("class", `end-label ${it.cls}`);
        g.append("line").attr("class", "end-label-leader")
            .attr("x1", x(it.d.y) + 5).attr("y1", it.py)
            .attr("x2", lx - 4).attr("y2", it.ly);
        const text = g.append("text").attr("x", lx).attr("y", it.ly - 4);
        text.append("tspan").attr("class", "end-label-name").text(it.name);
        text.append("tspan").attr("class", "end-label-value")
            .attr("x", lx).attr("dy", 19).text(`${lcShortValue(it.d.v, ind)}, ${it.d.y}`);
    });
}
