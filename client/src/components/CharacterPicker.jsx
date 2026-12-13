import { useRef } from 'react';
import { useSharedRoom } from '../context/SharedRoomContext';
import { characters } from '../utils/characters';
import '../characters.css';

export default function CharacterPicker() {
  const { character, chooseCharacter } = useSharedRoom();
  const dialog = useRef(null);
  const current = characters.find(c => c.id === character);
  return (
    <>
      <button type="button" className="profile-button" aria-haspopup="dialog"
        onClick={() => dialog.current.showModal()}>
        <i className="character" data-character={character} aria-hidden="true" />
        <strong>{current.name}</strong>
        <span>Change character</span>
      </button>
      <dialog ref={dialog} className="character-picker" aria-labelledby="pick-title">
        <header>
          <h2 id="pick-title">Pick your character</h2>
          <button type="button" aria-label="Close" onClick={() => dialog.current.close()}>×</button>
        </header>
        <div className="character-list">
          {characters.map(({ id, name, title }) => (
            <button type="button" key={id} aria-pressed={id === character}
              onClick={() => { chooseCharacter(id); dialog.current.close(); }}>
              <i className="character" data-character={id} aria-hidden="true" />
              <strong>{name}</strong>
              <small>{title}</small>
            </button>
          ))}
        </div>
      </dialog>
    </>
  );
}
