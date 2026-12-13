export default function LiveCard({ game, onOpen }) {
  return (
    <button className={`play-tile tile-${game.id}`} onClick={onOpen} aria-label={`Open ${game.name}`}>
      <span className="tile-art" aria-hidden="true">
        <i className={`toy toy-${game.id}`} />
      </span>
      <span className="tile-info">
        <span><strong>{game.name}</strong>{game.id === 'chat' ? 'Private group chat' : game.id === 'heist' ? '2 players · Co-op' : '2 players'}</span>
        <b aria-hidden="true">→</b>
      </span>
    </button>
  );
}
