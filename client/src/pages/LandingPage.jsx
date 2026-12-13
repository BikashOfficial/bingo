import { useNavigate } from "react-router-dom";
import { toast } from "react-hot-toast";
import LiveCard from "../components/LiveCard";
import ThemeToggle from "../components/ThemeToggle";
import "../arcade.css";
import CharacterPicker from "../components/CharacterPicker";
import SharedRoomPanel from "../components/SharedRoomPanel";
import { useSharedRoom } from "../context/SharedRoomContext";
import { useSocket } from "../context/SocketContext";
import { LIVE_GAMES, SOON_GAMES } from "../utils/gameData";

export default function LandingPage() {
  const navigate = useNavigate();
  const { session, connected, character } = useSharedRoom();
  const { socket, connected: online } = useSocket();

  const openActivity = (game) => {
    if (!session) {
      document.getElementById('shared-room')?.scrollIntoView({ block: 'center' });
      document.querySelector('#shared-room input#shared-code, #shared-room button')?.focus({ preventScroll: true });
      return;
    }
    if (!connected) {
      toast.error('The room is reconnecting. Try again in a moment.');
      return;
    }
    if (game.id === 'chat' || game.id === 'heist') navigate(game.path);
    else socket.emit(`shared_open_${game.path.slice(1)}`);
  };

  return (
    <main className="arcade home">
      <header className="club-nav">
        <strong><i className="face" aria-hidden="true" /> PlaySpace</strong>
        <div className="club-tools">
          <span className="presence" data-online={online}>{online ? 'Online' : 'Connecting…'}</span>
          <a href="#games">Games ↓</a>
          <ThemeToggle />
        </div>
      </header>
      <section className="club-hero">
        <div className="hero-copy">
          <h1>{session ? <>Pick a <em>game!</em></> : <>Play with <em>friends.</em></>}</h1>
          {!session && <p>One room for games and group chat.</p>}
          <SharedRoomPanel />
          <CharacterPicker />
        </div>
        <div className="hero-toy" aria-hidden="true"><i className="character" data-character={character} /></div>
      </section>
      <section id="games">
        <h2>Play now</h2>
        <div className="game-shelf">
          {LIVE_GAMES.map(game => <LiveCard key={game.id} game={game} onOpen={() => openActivity(game)} />)}
        </div>
      </section>
      <section className="upcoming">
        <h2>Coming soon</h2>
        <div>{SOON_GAMES.map(game => <span key={game.name}>{game.emoji} {game.name}</span>)}</div>
      </section>
    </main>
  );
}
