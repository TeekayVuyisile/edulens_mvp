import '../../styles/charts.css';

/**
 * A tooltip placed over a chart: `x`, `y` in the container's pixels; it flips to stay
 * inside. Children are plain React text (never HTML strings).
 */
export const ChartTip = ({ x, y, width, title, children }) => {
  const flip = x > width - 190;
  return (
    <div className={`el-chart-tooltip el-chart-tip${flip ? ' is-flipped' : ''}`} style={{ left: x, top: y }} role="presentation">
      {title && <div className="el-chart-tooltip__title">{title}</div>}
      {children}
    </div>
  );
};

/** The same numbers as a table, for screen readers and anyone who can't use the hover. */
export const SrTable = ({ caption, head, rows }) => (
  <div className="visually-hidden">
    <table>
      <caption>{caption}</caption>
      <thead>
        <tr>
          {head.map((h) => (
            <th key={h} scope="col">
              {h}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map((row) => (
          <tr key={row[0]}>
            <th scope="row">{row[0]}</th>
            {row.slice(1).map((cell, i) => (
              <td key={`${head[i + 1]}`}>{cell}</td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  </div>
);
