import { createRoot } from 'react-dom/client'; import { App } from './ui/App'; import './ui/style.css'; import './ui/kit/kit.css'; import './ui/kit/legacy.css'; import { applyMode } from './ui/kit/theme';
applyMode();
createRoot(document.getElementById('root')!).render(<App />);
