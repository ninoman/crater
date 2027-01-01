import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { injectStyles } from '../ui';
import { StreamAccess } from './StreamAccess';
import css from './StreamAccess.css?inline';

injectStyles(document, css);

const container = document.getElementById('root');
if (!container) throw new Error('streamAccess: #root missing');
container.className = 'dh-root';
createRoot(container).render(
  <StrictMode>
    <StreamAccess />
  </StrictMode>,
);
