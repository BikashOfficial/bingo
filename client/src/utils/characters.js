export const characters = [
  { id: 'pippa', name: 'Pippa', title: 'Lucky cat' },
  { id: 'vio', name: 'Vio', title: 'Pocket dragon' },
  { id: 'pixel', name: 'Pixel', title: 'Turbo kitty' },
  { id: 'bolt', name: 'Bolt', title: 'Robo bunny' },
  { id: 'remix', name: 'Remix', title: 'Panda DJ' },
  { id: 'finn', name: 'Finn', title: 'Reef racer' },
  { id: 'hop', name: 'Hop', title: 'Sky pilot' },
  { id: 'roy', name: 'Roy', title: 'Lion king' },
];

export function savedCharacter() {
  try {
    const id = localStorage.getItem('playspace-character');
    return characters.find(c => c.id === id)?.id ?? characters[0].id;
  } catch {
    return characters[0].id;
  }
}
