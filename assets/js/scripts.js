// scripts.js — Marcus Webb portfolio
// D3 Radar Chart + 52-week Activity Heatmap
// Degrades gracefully if D3 CDN fails (typeof check)

(function () {
  'use strict';

  // ── Guard: only run if D3 loaded successfully ──────────────────────────────
  if (typeof d3 === 'undefined') {
    console.warn('D3 not available — charts will not render.');
    return;
  }

  // ── Respect reduced motion ─────────────────────────────────────────────────
  const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // ==========================================================================
  // SHARED TOOLTIP
  // ==========================================================================
  const tooltip = d3.select('body')
    .append('div')
    .attr('class', 'd3-tooltip')
    .attr('role', 'tooltip')
    .attr('aria-live', 'polite');

  function showTooltip(evt, html) {
    tooltip.html(html).classed('visible', true);
    moveTooltip(evt);
  }

  function moveTooltip(evt) {
    const pad = 14;
    const tw = tooltip.node().offsetWidth;
    const th = tooltip.node().offsetHeight;
    let x = evt.clientX + pad;
    let y = evt.clientY - th - pad;

    if (x + tw > window.innerWidth) x = evt.clientX - tw - pad;
    if (y < 0) y = evt.clientY + pad;

    tooltip.style('left', x + 'px').style('top', y + 'px');
  }

  function hideTooltip() {
    tooltip.classed('visible', false);
  }


  // ==========================================================================
  // RADAR CHART
  // ==========================================================================
  (function buildRadar() {
    const skills = [
      { axis: 'SQL',        value: 9 },
      { axis: 'Python',     value: 8 },
      { axis: 'dbt',        value: 7 },
      { axis: 'Tableau',    value: 8 },
      { axis: 'Statistics', value: 6 },
    ];

    const maxValue   = 10;
    const levels     = 5;       // concentric rings
    const svgSize    = 200;
    const margin     = 42;
    const radius     = (svgSize / 2) - margin;
    const total      = skills.length;
    const angleSlice = (Math.PI * 2) / total;

    // Radial scale
    const rScale = d3.scaleLinear()
      .domain([0, maxValue])
      .range([0, radius]);

    const container = d3.select('#radar-chart');

    const svg = container.append('svg')
      .attr('viewBox', `0 0 ${svgSize} ${svgSize}`)
      .attr('preserveAspectRatio', 'xMidYMid meet')
      .attr('role', 'img')
      .attr('aria-label', 'Skills radar chart');

    const g = svg.append('g')
      .attr('transform', `translate(${svgSize / 2}, ${svgSize / 2})`);

    // ── Grid circles ──────────────────────────────────────────────────────────
    for (let lvl = 1; lvl <= levels; lvl++) {
      g.append('circle')
        .attr('class', 'radar-grid-circle')
        .attr('r', radius * (lvl / levels));
    }

    // ── Axis lines ────────────────────────────────────────────────────────────
    skills.forEach(function (d, i) {
      const angle = angleSlice * i - Math.PI / 2;
      const x = rScale(maxValue) * Math.cos(angle);
      const y = rScale(maxValue) * Math.sin(angle);

      g.append('line')
        .attr('class', 'radar-grid-line')
        .attr('x1', 0).attr('y1', 0)
        .attr('x2', x).attr('y2', y);
    });

    // ── Axis labels ───────────────────────────────────────────────────────────
    const labelRadius = radius + 18;
    skills.forEach(function (d, i) {
      const angle = angleSlice * i - Math.PI / 2;
      const lx = labelRadius * Math.cos(angle);
      const ly = labelRadius * Math.sin(angle);

      g.append('text')
        .attr('class', 'radar-axis-label')
        .attr('x', lx)
        .attr('y', ly)
        .text(d.axis);
    });

    // ── Radar area path ───────────────────────────────────────────────────────
    const radarLine = d3.lineRadial()
      .radius(function (d) { return rScale(d.value); })
      .angle(function (d, i) { return angleSlice * i; })
      .curve(d3.curveLinearClosed);

    // Build points array rotated so first axis is at top (−π/2)
    const pointsForLine = skills.map(function (d, i) {
      return { value: d.value, i: i };
    });

    // Use a polygon path for the filled area
    function getRadarPath(data) {
      const pts = data.map(function (d, i) {
        const angle = angleSlice * i - Math.PI / 2;
        return [
          rScale(d.value) * Math.cos(angle),
          rScale(d.value) * Math.sin(angle),
        ];
      });
      return 'M' + pts.map(function (p) { return p[0] + ',' + p[1]; }).join('L') + 'Z';
    }

    const radarPath = g.append('path')
      .attr('class', 'radar-area')
      .attr('d', getRadarPath(skills));

    // ── Animate path on load ──────────────────────────────────────────────────
    if (!prefersReduced) {
      // Animate from zero to full values
      const zeroSkills = skills.map(function (d) {
        return { axis: d.axis, value: 0 };
      });

      radarPath
        .attr('d', getRadarPath(zeroSkills))
        .transition()
        .duration(900)
        .ease(d3.easeCubicOut)
        .attrTween('d', function () {
          return function (t) {
            const interpolated = skills.map(function (d) {
              return { axis: d.axis, value: d.value * t };
            });
            return getRadarPath(interpolated);
          };
        });
    }

    // ── Data points (dots) ────────────────────────────────────────────────────
    skills.forEach(function (d, i) {
      const angle = angleSlice * i - Math.PI / 2;
      const cx = rScale(d.value) * Math.cos(angle);
      const cy = rScale(d.value) * Math.sin(angle);

      const dot = g.append('circle')
        .attr('class', 'radar-dot')
        .attr('r', 3.5)
        .attr('cx', cx)
        .attr('cy', cy);

      if (!prefersReduced) {
        dot.attr('r', 0)
          .transition()
          .delay(700)
          .duration(300)
          .attr('r', 3.5);
      }

      // Tooltip interaction on dots
      dot.on('mouseenter', function (evt) {
          showTooltip(evt, '<strong>' + d.axis + '</strong> — ' + d.value + '/10');
        })
        .on('mousemove', moveTooltip)
        .on('mouseleave', hideTooltip)
        .style('cursor', 'default');
    });

  }()); // end buildRadar


  // ==========================================================================
  // 52-WEEK ACTIVITY HEATMAP
  // ==========================================================================
  (function buildHeatmap() {

    // ── Seeded pseudo-random activity data (realistic weekly pattern) ─────────
    // Using a simple mulberry32 PRNG for reproducibility
    function mulberry32(seed) {
      return function () {
        seed |= 0; seed = seed + 0x6D2B79F5 | 0;
        var t = Math.imul(seed ^ seed >>> 15, 1 | seed);
        t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
        return ((t ^ t >>> 14) >>> 0) / 4294967296;
      };
    }

    const rand = mulberry32(0xA3F1B2C4);

    // Build 52 × 7 = 364 day cells
    // Realistic pattern: weekdays (Mon–Fri) more active than weekends
    const dayWeights = [0.15, 0.85, 0.90, 0.88, 0.80, 0.70, 0.20]; // Sun–Sat

    const data = [];
    for (let week = 0; week < 52; week++) {
      for (let day = 0; day < 7; day++) {
        const r = rand();
        const weight = dayWeights[day];
        let level = 0;

        // Map weighted random to levels 0–4
        if (r < (1 - weight) * 0.6) {
          level = 0;
        } else if (r < 0.40) {
          level = 1;
        } else if (r < 0.65) {
          level = 2;
        } else if (r < 0.85) {
          level = 3;
        } else {
          level = 4;
        }

        // Extra sparsity on weekends
        if ((day === 0 || day === 6) && r > 0.55) level = Math.max(0, level - 2);

        data.push({ week: week, day: day, level: level });
      }
    }

    // ── Dimensions ────────────────────────────────────────────────────────────
    const cellSize  = 11;
    const cellGap   = 2;
    const step      = cellSize + cellGap;
    const padLeft   = 22;  // room for day labels
    const padTop    = 18;  // room for month labels
    const padRight  = 6;
    const padBottom = 4;

    const svgW = padLeft + 52 * step + padRight;
    const svgH = padTop  + 7  * step + padBottom;

    // Colour scale
    const heatColors = [
      getComputedStyle(document.documentElement).getPropertyValue('--heat-0').trim() || '#ebebec',
      getComputedStyle(document.documentElement).getPropertyValue('--heat-1').trim() || '#c4c2f5',
      getComputedStyle(document.documentElement).getPropertyValue('--heat-2').trim() || '#9d9af0',
      getComputedStyle(document.documentElement).getPropertyValue('--heat-3').trim() || '#7470e8',
      getComputedStyle(document.documentElement).getPropertyValue('--heat-4').trim() || '#4f46e5',
    ];

    const colorScale = d3.scaleOrdinal()
      .domain([0, 1, 2, 3, 4])
      .range(heatColors);

    const container = d3.select('#heatmap');

    const svg = container.append('svg')
      .attr('viewBox', `0 0 ${svgW} ${svgH}`)
      .attr('width', svgW)
      .attr('height', svgH)
      .attr('role', 'img')
      .attr('aria-label', '52-week activity heatmap');

    const g = svg.append('g')
      .attr('transform', `translate(${padLeft}, ${padTop})`);

    // ── Day-of-week labels (Mon, Wed, Fri) ────────────────────────────────────
    const dayLabels = ['', 'Mon', '', 'Wed', '', 'Fri', ''];
    dayLabels.forEach(function (label, i) {
      if (!label) return;
      g.append('text')
        .attr('x', -4)
        .attr('y', i * step + cellSize / 2)
        .attr('text-anchor', 'end')
        .attr('dominant-baseline', 'central')
        .style('font-family', 'var(--font-mono)')
        .style('font-size', '8px')
        .style('fill', 'var(--color-muted)')
        .text(label);
    });

    // ── Month labels with collision prevention ────────────────────────────────
    const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
                        'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const today = new Date();
    let monthBoundaries = [];
    let lastMonth = -1;

    // Collect all month boundary weeks
    for (let w = 0; w < 52; w++) {
      const d = new Date(today);
      d.setDate(d.getDate() - (51 - w) * 7);
      const m = d.getMonth();
      if (m !== lastMonth) {
        monthBoundaries.push({ week: w, month: m, label: monthNames[m] });
        lastMonth = m;
      }
    }

    // Filter to prevent label collision (minimum 35px gap ≈ 3+ weeks)
    const minPixelGap = 35;
    const minWeekGap = Math.ceil(minPixelGap / step);
    const monthPlacements = [];

    if (monthBoundaries.length > 0) {
      monthPlacements.push(monthBoundaries[0]);
      for (let i = 1; i < monthBoundaries.length; i++) {
        const prev = monthPlacements[monthPlacements.length - 1];
        if (monthBoundaries[i].week - prev.week >= minWeekGap) {
          monthPlacements.push(monthBoundaries[i]);
        }
      }
    }

    // Render filtered month labels
    monthPlacements.forEach(function (mp) {
      g.append('text')
        .attr('x', mp.week * step)
        .attr('y', -5)
        .style('font-family', 'var(--font-mono)')
        .style('font-size', '8px')
        .style('fill', 'var(--color-muted)')
        .text(mp.label);
    });

    // ── Cells ─────────────────────────────────────────────────────────────────
    const cells = g.selectAll('rect.heat-cell')
      .data(data)
      .enter()
      .append('rect')
      .attr('class', 'heat-cell')
      .attr('x', function (d) { return d.week * step; })
      .attr('y', function (d) { return d.day  * step; })
      .attr('width',  cellSize)
      .attr('height', cellSize)
      .attr('rx', 2)
      .attr('ry', 2)
      .attr('fill', function (d) { return colorScale(d.level); });

    // ── Animate cells in on load ──────────────────────────────────────────────
    if (!prefersReduced) {
      cells
        .attr('opacity', 0)
        .transition()
        .duration(400)
        .delay(function (d) {
          // Stagger by week column, left to right
          return d.week * 8 + d.day * 2;
        })
        .attr('opacity', 1);
    }

    // ── Tooltip on cells ──────────────────────────────────────────────────────
    const levelLabels = ['no activity', 'light activity', 'moderate activity', 'good activity', 'high activity'];

    // Build approximate dates for tooltip labels
    function approxDate(weekIndex, dayIndex) {
      const d = new Date(today);
      const daysBack = (51 - weekIndex) * 7 + (today.getDay() - dayIndex);
      d.setDate(d.getDate() - daysBack);
      return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
    }

    cells
      .on('mouseenter', function (evt, d) {
        const dateStr = approxDate(d.week, d.day);
        showTooltip(evt, dateStr + ' &mdash; ' + levelLabels[d.level]);
      })
      .on('mousemove', moveTooltip)
      .on('mouseleave', hideTooltip);

  }()); // end buildHeatmap

}());