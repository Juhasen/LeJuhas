import { Link } from 'react-router';

export function NotFound() {
  return (
    <>
      <h1>Not found</h1>
      <p>This page or game does not exist.</p>
      <Link to="/">Back to Lobby</Link>
    </>
  );
}
