import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import { AppRouterProvider } from './router.tsx';
import './index.css';

createRoot(document.getElementById('root')!).render(
  <AppRouterProvider>
    <App />
  </AppRouterProvider>
);
