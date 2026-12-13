import { useRef, memo } from 'react';
import BingoCell from './BingoCell';

/**
 * Computes SVG line coordinates for a completed line index.
 * Line indices:
 *   0–4  → rows
 *   5–9  → columns
 *   10   → main diagonal (top-left → bottom-right)
 *   11   → anti-diagonal (top-right → bottom-left)
 *
 * We use a 100×100 viewBox. Each cell occupies 20 units.
 * Cell center for col/row i = i*20 + 10.
 *
 * @param {number} lineIdx
 * @returns {{ x1,y1,x2,y2 }}
 */
function getLineCoords(lineIdx) {
  const pad = 4; // slight inset from board edge
  const idx = Number(lineIdx);

  if (idx <= 4) {
    // Horizontal row
    const y = idx * 20 + 10;
    return { x1: pad, y1: y, x2: 100 - pad, y2: y };
  }
  if (idx <= 9) {
    // Vertical column
    const x = (idx - 5) * 20 + 10;
    return { x1: x, y1: pad, x2: x, y2: 100 - pad };
  }
  if (idx === 10) {
    // Main diagonal
    return { x1: pad, y1: pad, x2: 100 - pad, y2: 100 - pad };
  }
  // Anti-diagonal
  return { x1: 100 - pad, y1: pad, x2: pad, y2: 100 - pad };
}

function BingoBoard({ board, markedCells, markedNumbers, completedLines = [], isMyTurn, onCellClick }) {
  const boardRef = useRef(null);

  // Loading skeleton
  if (!board || board.length === 0) {
    return (
      <div className="card animate-pulse">
        <div className="grid grid-cols-5 gap-2">
          {Array.from({ length: 25 }).map((_, i) => (
            <div key={i} className="shimmer rounded-xl" style={{ aspectRatio: '1', minHeight: 52 }} />
          ))}
        </div>
      </div>
    );
  }

  const isCellInCompletedLine = (rowIdx, colIdx) => {
    for (const rawLine of completedLines) {
      const line = Number(rawLine);
      if (line <= 4 && line === rowIdx) return true;          // row
      if (line >= 5 && line <= 9 && (line - 5) === colIdx) return true;  // col
      if (line === 10 && rowIdx === colIdx) return true;       // main diag
      if (line === 11 && (rowIdx + colIdx) === 4) return true;  // anti-diag
    }
    return false;
  };

  return (
    <div>
      {/* Board grid + SVG overlay container */}
      <div className="relative" ref={boardRef}>
        {/* Grid */}
        <div className="grid grid-cols-5 gap-1.5 sm:gap-2">
          {board.map((row, r) =>
            row.map((num, c) => (
              <BingoCell
                key={`${r}-${c}`}
                value={num}
                latest={num === markedNumbers.at(-1)}
                marked={markedCells?.[r]?.[c] || markedNumbers.includes(num)}
                completed={isCellInCompletedLine(r, c)}
                isMyTurn={isMyTurn}
                onClick={onCellClick}
              />
            ))
          )}
        </div>

        {/* SVG multi-colored strike-through lines overlay */}
        {completedLines.length > 0 && (
          <svg
            className="absolute inset-0 w-full h-full pointer-events-none z-10"
            viewBox="0 0 100 100"
            preserveAspectRatio="none"
            style={{ zIndex: 10 }}
          >
            <defs>
              <filter id="glow-line" filterUnits="userSpaceOnUse" x="-10" y="-10" width="120" height="120">
                <feGaussianBlur stdDeviation="1.5" result="blur" />
                <feMerge>
                  <feMergeNode in="blur" />
                  <feMergeNode in="SourceGraphic" />
                </feMerge>
              </filter>
            </defs>
            {completedLines.map((lineIdx, i) => {
              const colors = [
                'var(--line-green)', 'var(--line-blue)', 'var(--line-gold)',
                'var(--line-white)', 'var(--line-black)'
              ];
              const strokeColor = colors[i % colors.length];
              const { x1, y1, x2, y2 } = getLineCoords(lineIdx);
              return (
                <line
                  key={lineIdx}
                  x1={x1} y1={y1}
                  x2={x2} y2={y2}
                  stroke={strokeColor}
                  strokeWidth="1.4"
                  strokeLinecap="round"
                  strokeOpacity="0.65"
                  filter="url(#glow-line)"
                  style={{
                    strokeDasharray: 200,
                    strokeDashoffset: 0,
                    animation: `drawLine 0.5s ease-out forwards`,
                  }}
                />
              );
            })}
          </svg>
        )}
      </div>

    </div>
  );
}

export default memo(BingoBoard);
