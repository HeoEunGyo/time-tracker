import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './styles/tokens.css';
import './styles/global.css';
import './styles/common.css';
import App from './App.jsx';
import DesignSystemPage from './pages/DesignSystemPage.jsx';

// 주소에 따라 페이지 고르기: /design-system → 확인용 페이지, 그 외 → 앱
const isDesignSystem = window.location.pathname.startsWith('/design-system');

createRoot(document.getElementById('root')).render(
  <StrictMode>{isDesignSystem ? <DesignSystemPage /> : <App />}</StrictMode>
);
