import { Match } from '../components/Match';
import { useCallback } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { useRoomReturnPath } from '../context/SharedRoomContext';
import { useSocket } from '../context/SocketContext';
import { useDotsBoxes } from '../context/DotsBoxesContext';

const ROWS = 7;
const COLS = 7;
const DOT_RADIUS = 8;
const DOT_SPACING = 70;
const PADDING = 20;
const LINE_THICKNESS = 8;
const BOX_SIZE = DOT_SPACING;

const BOARD_WIDTH = PADDING * 2 + (COLS - 1) * DOT_SPACING;
const BOARD_HEIGHT = PADDING * 2 + (ROWS - 1) * DOT_SPACING;

// Player colors
const PLAYER_COLORS = {
  p1Line: 'var(--board-pink)',
  p1Box: 'rgba(255, 72, 134, 0.15)',
  p2Line: 'var(--board-teal)',
  p2Box: 'rgba(0, 161, 138, 0.15)',
  undrawn: 'var(--board-grid)',

};

export default function DotsBoxesGamePage() {
  const navigate = useNavigate();
  const returnPath = useRoomReturnPath('dotsboxes');
  const { socket } = useSocket();
  const { state, dispatch } = useDotsBoxes();
  const {
    roomCode, firstPlayerName,
    horizontalLines, verticalLines, boxes,
    isMyTurn,
    drawnLineCount, totalLines, gameState,
  } = state;

  const getLineColor = (drawnBy) =>
    drawnBy === firstPlayerName ? PLAYER_COLORS.p1Line : PLAYER_COLORS.p2Line;

  const getBoxColor = (owner) => {
    if (!owner) return 'transparent';
    if (owner === firstPlayerName) return PLAYER_COLORS.p1Box;
    return PLAYER_COLORS.p2Box;
  };

  const handleDrawLine = useCallback((lineType, row, col) => {
    if (!isMyTurn || !socket || !roomCode) return;
    socket.emit('db_draw_line', { roomCode, lineType, row, col });
  }, [isMyTurn, socket, roomCode]);

  const handleLeave = () => {
    if (socket && roomCode) {
      socket.emit('db_leave_room', { roomCode });
    }
    dispatch({ type: 'DB_LEAVE_ROOM' });
    navigate(returnPath);
  };

  if (!roomCode || gameState === 'home') {
    return <Navigate to={returnPath} replace />;
  }

  return (
    <Match dots state={state} leave={handleLeave} progress={
      <div className="edge-progress">
        <progress aria-label="Lines drawn" value={drawnLineCount} max={totalLines} />
        {drawnLineCount}/{totalLines} lines
      </div>
    }>
      <svg
        width={BOARD_WIDTH}
        height={BOARD_HEIGHT}
        viewBox={`0 0 ${BOARD_WIDTH} ${BOARD_HEIGHT}`}
        className="db-board-svg"
      >
        {/* Boxes (filled rectangles) */}
        {boxes && boxes.map((row, r) =>
          row.map((owner, c) => (
            <rect
              key={`box-${r}-${c}`}
              x={PADDING + c * DOT_SPACING + LINE_THICKNESS / 2}
              y={PADDING + r * DOT_SPACING + LINE_THICKNESS / 2}
              width={BOX_SIZE - LINE_THICKNESS}
              height={BOX_SIZE - LINE_THICKNESS}
              fill={getBoxColor(owner)}
              stroke={owner ? getLineColor(owner) : undefined}
              strokeWidth={owner ? 1.5 : 0}
              rx={4}
              className={owner ? 'db-box-claimed' : ''}
            />
          ))
        )}

        {/* Box owner initials */}
        {boxes && boxes.map((row, r) =>
          row.map((owner, c) =>
            owner ? (
              <text
                key={`box-text-${r}-${c}`}
                x={PADDING + c * DOT_SPACING + BOX_SIZE / 2}
                y={PADDING + r * DOT_SPACING + BOX_SIZE / 2 + 8}
                textAnchor="middle"
                className="db-box-initial"
                fill={getLineColor(owner)}
                fontSize="24"
                fontWeight="800"
                opacity="1"
              >
                {owner.charAt(0).toUpperCase()}
              </text>
            ) : null
          )
        )}

        {/* Horizontal lines */}
        {horizontalLines && horizontalLines.map((row, r) =>
          row.map((line, c) => {
            const x1 = PADDING + c * DOT_SPACING;
            const y1 = PADDING + r * DOT_SPACING;
            const x2 = PADDING + (c + 1) * DOT_SPACING;
            return (
              <g key={`h-${r}-${c}`}>
                {/* Clickable area (wider for easier clicking) */}
                {!line.drawn && (
                  <rect
                    x={x1 + DOT_RADIUS}
                    y={y1 - 17}
                    width={x2 - x1 - DOT_RADIUS * 2}
                    height={34}
                    fill="transparent"
                    className={`db-line-hitbox ${isMyTurn ? 'db-line-clickable' : ''}`}
                    onClick={() => handleDrawLine('h', r, c)}
                  />
                )}
                {/* Visible line */}
                <line
                  x1={x1 + DOT_RADIUS}
                  y1={y1}
                  x2={x2 - DOT_RADIUS}
                  y2={y1}
                  stroke={line.drawn ? getLineColor(line.drawnBy) : PLAYER_COLORS.undrawn}
                  strokeWidth={line.drawn ? LINE_THICKNESS : 3}
                  strokeDasharray={line.drawn && line.drawnBy !== firstPlayerName ? '8 15' : undefined}
                  strokeLinecap="round"
                  className={`db-line ${line.drawn ? 'db-line-drawn' : ''} ${
                    !line.drawn && isMyTurn ? 'db-line-hover' : ''
                  }`}
                  onClick={() => !line.drawn && handleDrawLine('h', r, c)}
                  style={{ pointerEvents: !line.drawn && isMyTurn ? 'auto' : 'none' }}
                />
              </g>
            );
          })
        )}

        {/* Vertical lines */}
        {verticalLines && verticalLines.map((row, r) =>
          row.map((line, c) => {
            const x1 = PADDING + c * DOT_SPACING;
            const y1 = PADDING + r * DOT_SPACING;
            const y2 = PADDING + (r + 1) * DOT_SPACING;
            return (
              <g key={`v-${r}-${c}`}>
                {/* Clickable area */}
                {!line.drawn && (
                  <rect
                    x={x1 - 17}
                    y={y1 + DOT_RADIUS}
                    width={34}
                    height={y2 - y1 - DOT_RADIUS * 2}
                    fill="transparent"
                    className={`db-line-hitbox ${isMyTurn ? 'db-line-clickable' : ''}`}
                    onClick={() => handleDrawLine('v', r, c)}
                  />
                )}
                {/* Visible line */}
                <line
                  x1={x1}
                  y1={y1 + DOT_RADIUS}
                  x2={x1}
                  y2={y2 - DOT_RADIUS}
                  stroke={line.drawn ? getLineColor(line.drawnBy) : PLAYER_COLORS.undrawn}
                  strokeWidth={line.drawn ? LINE_THICKNESS : 3}
                  strokeDasharray={line.drawn && line.drawnBy !== firstPlayerName ? '8 15' : undefined}
                  strokeLinecap="round"
                  className={`db-line ${line.drawn ? 'db-line-drawn' : ''} ${
                    !line.drawn && isMyTurn ? 'db-line-hover' : ''
                  }`}
                  onClick={() => !line.drawn && handleDrawLine('v', r, c)}
                  style={{ pointerEvents: !line.drawn && isMyTurn ? 'auto' : 'none' }}
                />
              </g>
            );
          })
        )}

        <defs>
          <radialGradient id="peg" cx="35%" cy="25%" r="75%">
            <stop stopColor="white" />
            <stop offset=".52" stopColor="var(--board-dot)" />
            <stop offset="1" stopColor="var(--peg-edge)" />
          </radialGradient>
        </defs>
        {state.lastMove && (
          <circle className="latest-edge" r="5"
            cx={PADDING + (state.lastMove.col + (state.lastMove.lineType === 'h' ? .5 : 0)) * DOT_SPACING}
            cy={PADDING + (state.lastMove.row + (state.lastMove.lineType === 'v' ? .5 : 0)) * DOT_SPACING}
          />
        )}
        {/* Dots */}
        {Array.from({ length: ROWS }).map((_, r) =>
          Array.from({ length: COLS }).map((_, c) => (
            <circle
              key={`dot-${r}-${c}`}
              cx={PADDING + c * DOT_SPACING}
              cy={PADDING + r * DOT_SPACING}
              r={DOT_RADIUS}
              fill="url(#peg)"
              className="db-dot"
            />
          ))
        )}
      </svg>
    </Match>
  );
}
