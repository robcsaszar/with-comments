(() => {
  const runs = window.WITH_COMMENTS_GAINS?.runs ?? [];
  const CATEGORIES = [
    ["tautology", "Tautology", "--series-1"],
    ["stale", "Stale", "--series-2"],
    ["excuse", "Excuse", "--series-3"],
    ["decision", "Decision record", "--series-4"],
  ];
  const fmt = (n) => n.toLocaleString("en-US");
  const sum = (key) => runs.reduce((total, run) => total + (run[key] ?? 0), 0);
  const $ = (id) => document.getElementById(id);
  const svg = (tag, attrs = {}, text) => {
    const el = document.createElementNS("http://www.w3.org/2000/svg", tag);
    for (const [key, value] of Object.entries(attrs)) el.setAttribute(key, value);
    if (text !== undefined) el.textContent = text;
    return el;
  };
  const tooltip = $("tooltip");
  const hover = (el, text) => {
    el.addEventListener("pointermove", (event) => {
      tooltip.textContent = text;
      tooltip.hidden = false;
      tooltip.style.left = `${Math.min(event.clientX + 14, innerWidth - tooltip.offsetWidth - 8)}px`;
      tooltip.style.top = `${event.clientY + 14}px`;
    });
    el.addEventListener("pointerleave", () => {
      tooltip.hidden = true;
    });
  };
  const niceMax = (value) => {
    const step = 10 ** Math.floor(Math.log10(Math.max(value, 1)));
    return Math.ceil(value / step) * step;
  };

  if (runs.length === 0) {
    $("subtitle").textContent = "No run is recorded yet.";
    return;
  }

  const first = runs[0];
  const last = runs[runs.length - 1];
  const removed = first.commentsBefore - last.commentsAfter;
  const share = Math.round((removed / first.commentsBefore) * 100);
  $("subtitle").textContent =
    `${runs.length} ${runs.length === 1 ? "run" : "runs"}, ${first.date} to ${last.date}.`;

  const tiles = [
    ["Comments removed", fmt(removed), `${share}% of ${fmt(first.commentsBefore)} at the start`],
    ["Lines of code shed", fmt(sum("linesRemoved")), `in ${fmt(sum("files"))} files`],
    ["Comments left", fmt(last.commentsAfter), "held by the ratchet"],
    ["Decisions moved to records", fmt(sum("decision")), "each behind a WHY pointer"],
    ["Issues filed", fmt(sum("issues")), `for ${fmt(sum("excuse"))} excused hacks`],
  ];
  for (const [label, value, detail] of tiles) {
    const tile = document.createElement("div");
    tile.className = "tile";
    for (const [cls, text] of [["label", label], ["value", value], ["detail", detail]]) {
      const part = document.createElement("div");
      part.className = cls;
      part.textContent = text;
      tile.append(part);
    }
    $("tiles").append(tile);
  }

  const W = 880;
  const H = 240;
  const pad = { top: 16, right: 24, bottom: 28, left: 52 };
  const plotW = W - pad.left - pad.right;
  const plotH = H - pad.top - pad.bottom;
  const frame = (max) => {
    const root = svg("svg", { viewBox: `0 0 ${W} ${H}`, role: "img" });
    for (let tick = 0; tick <= 4; tick += 1) {
      const y = pad.top + plotH - (plotH * tick) / 4;
      root.append(svg("line", { class: "grid", x1: pad.left, x2: W - pad.right, y1: y, y2: y }));
      root.append(svg("text", { x: pad.left - 8, y: y + 4, "text-anchor": "end" }, fmt((max * tick) / 4)));
    }
    return root;
  };

  {
    const points = [
      { label: "Start", value: first.commentsBefore },
      ...runs.map((run, index) => ({ label: `Run ${index + 1}`, value: run.commentsAfter, run })),
    ];
    const max = niceMax(first.commentsBefore);
    const root = frame(max);
    root.setAttribute("aria-label", "Comments left after each run");
    const x = (index) => pad.left + (plotW * index) / (points.length - 1);
    const y = (value) => pad.top + plotH - (plotH * value) / max;
    root.append(svg("path", { class: "line", d: points.map((p, i) => `${i ? "L" : "M"}${x(i)},${y(p.value)}`).join("") }));
    points.forEach((point, index) => {
      const labelled = index === 0 || index === points.length - 1;
      const hit = svg("circle", { class: "hit", cx: x(index), cy: y(point.value), r: 16 });
      const dot = svg("circle", { class: "dot mark", cx: x(index), cy: y(point.value), r: 4.5 });
      const text = point.run
        ? `${point.label} · ${point.run.date}\n${point.run.scope}\n${fmt(point.value)} comments left`
        : `Start\n${fmt(point.value)} comments`;
      hover(hit, text);
      hover(dot, text);
      root.append(hit, dot);
      if (labelled) {
        const anchor = index === 0 ? "start" : "end";
        root.append(svg("text", { class: "value-label", x: x(index), y: y(point.value) - 12, "text-anchor": anchor }, fmt(point.value)));
      }
      if (labelled || points.length <= 12) {
        root.append(svg("text", { x: x(index), y: H - 8, "text-anchor": index === 0 ? "start" : index === points.length - 1 ? "end" : "middle" }, point.label));
      }
    });
    $("burndown").append(root);
  }

  {
    for (const [, label, color] of CATEGORIES) {
      const item = document.createElement("li");
      const swatch = document.createElement("i");
      swatch.style.background = `var(${color})`;
      item.append(swatch, label);
      $("legend").append(item);
    }
    const totals = runs.map((run) => CATEGORIES.reduce((total, [key]) => total + run[key], 0));
    const max = niceMax(Math.max(...totals));
    const root = frame(max);
    root.setAttribute("aria-label", "Comment units removed per run, by category");
    const slot = plotW / runs.length;
    const barW = Math.min(64, slot * 0.6);
    runs.forEach((run, index) => {
      const left = pad.left + slot * index + (slot - barW) / 2;
      let base = pad.top + plotH;
      CATEGORIES.forEach(([key, label, color]) => {
        const height = (plotH * run[key]) / max;
        if (height <= 0) return;
        const drawn = Math.max(height - 2, 1);
        const rect = svg("rect", { class: "mark", x: left, y: base - height + 2, width: barW, height: drawn, rx: 2, fill: `var(${color})` });
        hover(rect, `Run ${index + 1} · ${run.date}\n${label}: ${fmt(run[key])} of ${fmt(totals[index])}`);
        root.append(rect);
        base -= height;
      });
      root.append(svg("text", { class: "value-label", x: left + barW / 2, y: base - 6, "text-anchor": "middle" }, fmt(totals[index])));
      root.append(svg("text", { x: left + barW / 2, y: H - 8, "text-anchor": "middle" }, `Run ${index + 1}`));
    });
    $("categories").append(root);
  }

  {
    const columns = [
      ["Run", (run, index) => index + 1],
      ["Scope", (run) => `${run.date} · ${run.scope}`],
      ["Files", (run) => fmt(run.files)],
      ...CATEGORIES.map(([key, label]) => [label, (run) => fmt(run[key])]),
      ["Kept", (run) => fmt(run.kept)],
      ["Lines shed", (run) => fmt(run.linesRemoved)],
      ["Comments left", (run) => fmt(run.commentsAfter)],
      ["Issues", (run) => fmt(run.issues)],
    ];
    const row = (tag, cells) => {
      const tr = document.createElement("tr");
      for (const cell of cells) {
        const el = document.createElement(tag);
        el.textContent = cell;
        tr.append(el);
      }
      return tr;
    };
    $("runs").append(row("th", columns.map(([label]) => label)));
    runs.forEach((run, index) => $("runs").append(row("td", columns.map(([, value]) => value(run, index)))));
  }
})();
