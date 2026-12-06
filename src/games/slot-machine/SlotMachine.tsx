import { Link } from 'react-router';

export function SlotMachine() {
  return (
    <section className="slot">
      <div className="slot__header">
        <Link to="/">Back to Lobby</Link>
        <h1>Slot Machine</h1>
      </div>
    </section>
  );
}
