export default function BingoCell({ value, latest, marked, completed, isMyTurn, onClick }) {
  return (
    <button className="number-tile" disabled={marked || !isMyTurn} aria-pressed={marked}
      data-latest={latest} data-complete={completed} onClick={() => onClick(value)}>
      {value}
    </button>
  );
}
