import { createRoot } from 'react-dom/client';

import { DeleteMatchButton } from '@/app/admin/data-editor/DeleteMatchButton';
import { ClearTelemetryForm } from '@/app/admin/nl-search/ClearTelemetryForm';
import { ResolvePanel } from '@/app/admin/player-links/ResolvePanel';

const trigger = (id: number, name: string) => (
  <button type="button" data-resolve-trigger="" data-target-table="award_winners" data-target-id={id} data-player-name={name} data-link-status="unresolved">
    Resolve {name}
  </button>
);

createRoot(document.getElementById('root')!).render(
  <main className="admin-shell">
    <button type="button">Before</button>
    <section id="clear"><ClearTelemetryForm /></section>
    <section id="delete"><DeleteMatchButton matchId={7} matchDescription="Richmond v Carlton" /></section>
    <section id="resolve">{trigger(1, 'First')}{trigger(2, 'Second')}<ResolvePanel /></section>
    <button type="button">After</button>
  </main>,
);
