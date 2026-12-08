import React from "react";

/* ---------------------------------------------------------------------- */
/* Κοινό δέντρο ταμπλό (build 2026-12-08.03, σχέδιο                        */
/* docs/plan-knockout-b-2026-12-08.md): εισαγόμενα τουρνουά                 */
/* (lib/bracketTree.js) και τουρνουά νοκ-άουτ (lib/knockoutTree.js).        */
/* Παίρνει έτοιμους κόμβους και τους σχεδιάζει (κλάσεις bt-*). Πάτημα σε    */
/* όνομα → onHighlight(key ή null): φωτίζεται η πορεία του παίκτη.          */
/* ---------------------------------------------------------------------- */

const HEAD = 26;

/**
 * columns: [{ key, label }] · nodes: [{ id, col, y (σε σειρές), children,
 * sides: [{ key, label, tag?, tagTitle?, score?, win?, muted? }], status?,
 * no?, title?, caption? }] · rows: πλήθος σειρών (ύψος).
 */
export function BracketTree({ columns, nodes, rows, highlight = null, onHighlight, compact = false }) {
  const COLW = compact ? 180 : 250;
  const BOXW = compact ? 150 : 205;
  const BOXH = 50;
  const ROWH = 62;
  const byId = {};
  nodes.forEach((nd) => { byId[nd.id] = nd; });
  const height = Math.max(rows || 1, 1) * ROWH + 30;
  const width = columns.length * COLW;
  const hl = highlight;
  const has = (nd) => !!hl && nd.sides.some((sd) => sd.key === hl);
  const xOf = (nd) => nd.col * COLW;
  const yOf = (nd) => nd.y * ROWH;
  return (
    <div className={`bt-wrap ${compact ? "compact" : ""}`}>
      <div className="bt-canvas" style={{ width, height: height + HEAD }}>
        {columns.map((c, i) => (
          <div key={c.key} className="bt-col-head" style={{ left: i * COLW, width: BOXW }}>{c.label}</div>
        ))}
        <svg className="bt-lines" width={width} height={height + HEAD}>
          {nodes.flatMap((nd) =>
            nd.children.map((cid, j) => {
              const k = byId[cid];
              if (!k) return null;
              const x1 = xOf(k) + BOXW;
              const y1 = yOf(k) + HEAD + BOXH / 2;
              const x2 = xOf(nd);
              const y2 = yOf(nd) + HEAD + BOXH / 2;
              const mx = (x1 + x2) / 2;
              const on = has(k) && has(nd);
              return <path key={`${nd.id}-${j}`} d={`M${x1},${y1} H${mx} V${y2} H${x2}`} className={on ? "on" : ""} />;
            })
          )}
        </svg>
        {nodes.map((nd) => (
          <React.Fragment key={nd.id}>
            {nd.caption && (
              <div className="bt-caption" style={{ left: xOf(nd), top: yOf(nd) + HEAD - 20, width: BOXW }}>{nd.caption}</div>
            )}
            <div
              className={`bt-box ${has(nd) ? "hl" : ""} ${nd.status === "ready" ? "live" : ""} ${nd.status === "waiting" || nd.status === "void" ? "waiting" : ""}`}
              style={{ left: xOf(nd), top: yOf(nd) + HEAD, width: BOXW, height: BOXH }}
              title={nd.title}
            >
              {nd.sides.map((sd, i) => (
                <div
                  key={i}
                  className={`bt-line ${sd.win ? "win" : ""} ${hl && sd.key === hl ? "me" : ""} ${sd.muted ? "muted" : ""}`}
                  onClick={sd.key && onHighlight ? () => onHighlight(hl === sd.key ? null : sd.key) : undefined}
                >
                  {sd.tag && <span className="bt-tag" title={sd.tagTitle}>{sd.tag}</span>}
                  <span className="bt-name">{sd.label}</span>
                  <span className="bt-score">{sd.score}</span>
                </div>
              ))}
              {nd.no != null && nd.no !== "" && <span className="bt-no">{nd.no}</span>}
            </div>
          </React.Fragment>
        ))}
      </div>
    </div>
  );
}
