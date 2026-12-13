import { Link, useParams } from 'react-router-dom';
import BingoHomePage from './BingoHomePage';
import ChatEntryPage from './ChatEntryPage';
import DotsBoxesHomePage from './DotsBoxesHomePage';
import { normalizeRoomCode } from '../utils/roomInvites';
import ThemeToggle from '../components/ThemeToggle';
import '../arcade.css';

export default function JoinRoomPage() {
  const { section, roomCode } = useParams();
  const inviteCode = normalizeRoomCode(roomCode);

  if (inviteCode) {
    switch (section) {
      case 'bingo': return <BingoHomePage key={inviteCode} inviteCode={inviteCode} />;
      case 'chat': return <ChatEntryPage key={inviteCode} inviteCode={inviteCode} />;
      case 'dotsboxes': return <DotsBoxesHomePage key={inviteCode} inviteCode={inviteCode} />;
    }
  }

  return (
    <main className="arcade intermission">
      <div className="theme-tools"><ThemeToggle /></div>
      <div className="round-panel">
        <h1>Invalid invite link</h1>
        <p>Ask your host for a new invite link or enter the room code from the main menu.</p>
        <Link className="btn-secondary inline-block" to="/">Back to menu</Link>
      </div>
    </main>
  );
}
