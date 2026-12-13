import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import './index.css';

// Google Maps Platform Runtime Auth / Quota Defense & Automatic Map Fallback
(window as unknown as { gm_authFailure?: () => void }).gm_authFailure = () => {
  window.dispatchEvent(new CustomEvent('gmp-map-fallback'));
};

const origConsoleError = console.error;
console.error = (...args: unknown[]) => {
  origConsoleError.apply(console, args);
  const msg = args.map((a) => String(a)).join(' ');
  if (
    msg.includes('InvalidKeyMapError') ||
    msg.includes('RefererNotAllowedMapError') ||
    msg.includes('ApiNotActivatedMapError') ||
    msg.includes('ApiProjectMapError') ||
    msg.includes('ApiTargetBlockedMapError') ||
    msg.includes('BillingNotEnabledMapError') ||
    msg.includes('MissingKeyMapError') ||
    msg.includes('RetiredVersion')
  ) {
    window.dispatchEvent(new CustomEvent('gmp-map-fallback'));
  }
  if (msg.includes('OverQuotaMapError') || msg.includes('QuotaExceededError')) {
    window.dispatchEvent(new CustomEvent('gmp-map-fallback'));
    window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
  }
};

createRoot(document.getElementById('root')!).render(<App />);
