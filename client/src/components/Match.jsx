import { useState } from 'react';
import { toast } from 'react-hot-toast';
import Confetti from './Confetti';
import RoomInviteButton from './RoomInviteButton';
import ThemeToggle from './ThemeToggle';
import CharacterPicker from './CharacterPicker';
import '../arcade.css';
import { useSharedRoom } from '../context/SharedRoomContext';
import '../match.css';
import '../characters.css';

function Rival({ name, score, local, active, dots, second, avatar }) {
  return (
    <aside className="rival" data-second={second} data-active={active}>
      <div className="rival-art character" data-character={avatar} aria-hidden="true" />
      <div className="score-deck">
        <small>{local ? 'You' : 'Rival'}</small>
        <strong title={name}>{name}</strong>
        <div className="points"><b key={score}>{score}</b> {dots ? 'Boxes' : 'Wins'}</div>
      </div>
    </aside>
  );
}

export function Match({ dots, state, leave, chat, children, progress }) {
  const { playerName, opponentName, roomCode, disconnectMessage, isMyTurn, myScore } = state;
  const { character, profiles } = useSharedRoom();
  const opponent = roomCode.startsWith('SHARED-') && profiles.find(p => p.name === opponentName);
  const otherScore = dots ? state.opponentScore : state.opponentScoreSession;
  const second = !!dots && playerName !== state.firstPlayerName;
  const player = { avatar: character, name: playerName, score: myScore, local: true, active: isMyTurn };
  const rival = { avatar: opponent?.character || (dots ? "bolt" : "vio"), name: opponentName, score: otherScore, local: false, active: !isMyTurn };
  const turn = isMyTurn ? 'Your turn' : `${opponentName}’s turn`;
  const extra = state.lastMove?.extraTurn;
  const calls = state.markedNumbers;
  return (
    <main className={dots ? "arcade match tile-dots" : "arcade match tile-bingo"}>
      <header className="club-nav">
        <button onClick={leave} title="Leave game">← Leave</button>
        <strong><i aria-hidden="true" className={dots ? "toy toy-dots" : "toy toy-bingo"} />{dots ? 'Dots & Boxes' : 'Bingo'}</strong>
        <div className="club-tools">
          {chat || <span className="match-room-code" title="Room code">{roomCode.split('-').at(-1)}</span>}
          <ThemeToggle />
        </div>
      </header>
      <div className="arena">
        <Rival {...(second ? rival : player)} dots={dots} second={false} />
        <Rival {...(second ? player : rival)} dots={dots} second />
        <section className="console">
          <div className="signal" data-active={isMyTurn && !disconnectMessage} role="status">
            {disconnectMessage || (extra ? `+${state.lastMove.completedBoxes.length} · ${isMyTurn ? 'Play again' : 'Extra turn'}` : turn)}
          </div>
          <div className="tabletop">
            {!dots && progress}
            {children}
          </div>
          {dots ? progress : (
            <details className="called">
              <summary>
                Called ({calls.length})
                {calls.slice(-5).map(n => <b key={n}>{n}</b>)}
              </summary>
              {calls.join(' · ')}
            </details>
          )}
          <p className="match-tip">{dots ? 'Close a box to score and play again.' : 'Complete 5 lines to win. Diagonals count!'}</p>
        </section>
      </div>
    </main>
  );
}

export function RoundPanel({ dots, state, leave, rematch }) {
  const { character } = useSharedRoom();
  const [pending, setPending] = useState(false);
  const { roomCode, playerName, opponentName, isWinner, isDraw, winner, totalGames } = state;
  const shared = roomCode.startsWith('SHARED-');
  const title = dots ? 'Dots & Boxes' : 'Bingo';
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(roomCode);
      toast.success('Room code copied!');
    } catch {
      window.prompt('Copy room code', roomCode);
    }
  };
  return (
    <main className="arcade intermission">
      <div className="theme-tools"><ThemeToggle /></div>
      {rematch && isWinner && <Confetti />}
      <section className="round-panel">
        <i className="character round-character" data-character={character} aria-hidden="true" />
        <strong>{title}</strong>
        {rematch ? (
          <>
            <h1>{isDraw ? 'A draw!' : isWinner ? 'You won!' : `${winner} wins!`}</h1>
            <p>{dots ? 'Boxes claimed' : 'Session wins'} · Round {totalGames}</p>
            <div className="duel">
              <div><small>You · {playerName}</small><b>{state.myScore}</b></div>
              <span>vs</span>
              <div><small>{opponentName}</small><b>{dots ? state.opponentScore : state.opponentScoreSession}</b></div>
            </div>
            {dots && <p>Total boxes this session · {state.mySessionScore} – {state.opponentSessionScore}</p>}
            <button id="play-again-btn" className="btn-primary" disabled={pending} onClick={() => { setPending(true); rematch(); }}>
              {pending ? 'Waiting for opponent…' : 'Play again ↻'}
            </button>
          </>
        ) : (
          <>
            <h1>Waiting for a friend…</h1>
            <p>Playing as <b>{playerName}</b></p>
            {shared && <div className="waiting-profile"><CharacterPicker /></div>}
            {shared ? <p>Ask a friend in your shared room to open {title}.</p> : (
              <>
                <button className="code-copy" onClick={copy} title="Copy room code">{roomCode} ⧉</button>
                <RoomInviteButton section={dots ? 'dotsboxes' : 'bingo'} roomCode={roomCode} className="btn-primary" />
              </>
            )}
          </>
        )}
        <button className="btn-secondary" onClick={leave}>{shared ? 'Back to lobby' : 'Leave room'}</button>
      </section>
    </main>
  );
}
