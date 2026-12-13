export default function BingoProgress({ bingoLetters, completedCount }) {
  return (
    <div className="letter-track">
      {Array.from('BINGO', (letter, i) => <b key={letter} data-done={bingoLetters[i]}>{letter}</b>)}
      <span aria-live="polite">{completedCount}/5 lines</span>
    </div>
  );
}
