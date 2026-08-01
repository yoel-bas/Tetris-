import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { BrandLogo } from './components/BrandLogo';
import { GameRoute } from './components/GameRoute';
import { JoinForm } from './components/JoinForm';
import { NotFound } from './components/NotFound';

export const App = () => (
  <BrowserRouter>
    <BrandLogo />
    <Routes>
      <Route path="/" element={<JoinForm />} />
      <Route path="/:room/:playerName" element={<GameRoute />} />
      <Route path="*" element={<NotFound />} />
    </Routes>
  </BrowserRouter>
);
