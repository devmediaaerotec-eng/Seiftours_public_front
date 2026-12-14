import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import './index.css';

function initializeApp() {
  
  if (
    document
      .querySelector('meta[name="prerender-static-page"]')
      ?.getAttribute('content') === 'blog'
  ) {
    return;
  }

 
  createRoot(document.getElementById('root')!).render(<App />);
}

 
initializeApp();
