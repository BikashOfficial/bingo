import { toast } from 'react-hot-toast';
import { roomInvitePath } from '../utils/roomInvites';

export default function RoomInviteButton({ section, roomCode, className }) {
  const copyInvite = async () => {
    const url = new URL(roomInvitePath(section, roomCode), window.location.origin);

    try {
      await navigator.clipboard.writeText(url.href);
      toast.success('Invite link copied!');
    } catch {
      window.prompt('Copy this invite link', url.href);
    }
  };

  return (
    <button type="button" className={className} onClick={copyInvite}>
      Copy invite link
    </button>
  );
}
