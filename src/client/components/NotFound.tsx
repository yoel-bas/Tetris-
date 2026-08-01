import { Link } from 'react-router-dom';

export const NotFound = () => (
  <div className="screen">
    <div className="panel">
      <h1 className="brand">404</h1>
      <p className="muted">No such page.</p>
      <Link className="btn" to="/">
        Home
      </Link>
    </div>
  </div>
);
