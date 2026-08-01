import { Link } from 'react-router-dom';

// Always-present brand mark, fixed to the top-left on every screen. Clicking it goes home
// (which also leaves any room you're in, via the route unmount).
export const BrandLogo = () => (
  <Link className="logo" to="/" aria-label="Red Tetris — home">
    <span className="logo-mark" aria-hidden="true">
      <span />
      <span />
      <span />
      <span />
    </span>
    <span className="logo-text">Red Tetris</span>
  </Link>
);
