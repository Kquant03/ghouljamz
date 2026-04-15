/**
 * GhoulJamz — Root Application
 * Mounts Lenia simulation + PerformanceUI overlay.
 * All state management happens in PerformanceUI via refs/callbacks.
 */
import { Suspense, lazy } from 'react';
const Lenia = lazy(() => import('./simulations/Lenia'));
import { PerformanceUI } from './components/PerformanceUI';

export default function App() {
  return (
    <div style={{ width: '100vw', height: '100vh', background: '#000', overflow: 'hidden' }}>
      <Suspense fallback={
        <div style={{ color: '#4a3060', fontFamily: 'monospace', padding: 20, fontSize: 12 }}>
          Initializing Ghost field...
        </div>
      }>
        <Lenia />
      </Suspense>
      <PerformanceUI />
    </div>
  );
}
