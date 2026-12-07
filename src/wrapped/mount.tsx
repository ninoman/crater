import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { injectStyles, PortalContainerProvider } from '../ui';
import slidesCss from './slides.css?inline';
import storyCss from './story.css?inline';
import tokensCss from './tokens.css?inline';
import { WrappedApp } from './WrappedApp';

export function mount(): void {
  injectStyles(document, tokensCss + storyCss + slidesCss);
  const container = document.getElementById('root');
  if (!container) throw new Error('wrapped: #root missing');
  container.className = 'dh-root wr-root';
  createRoot(container).render(
    <StrictMode>
      <PortalContainerProvider container={container}>
        <WrappedApp />
      </PortalContainerProvider>
    </StrictMode>,
  );
}
