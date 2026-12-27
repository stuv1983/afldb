'use client';

import { useActionState, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';

import { postPublicRevalidate } from '@/app/admin/player-links/post-public-revalidate';

import { confirmAflApiDebutants, type AflApiDebutantActionState } from './actions';

const INITIAL: AflApiDebutantActionState = {};

export type DebutantChoice = {
  providerId: string;
  group: 'link' | 'register';
  targetId: number;
  fingerprint: string;
  name: string;
  club: string;
  jumper: string;
  target: string;
  targetHref: string | null;
  because: string;
};

/**
 * AFLDB-ISSUE-332. The rows that meet the documented rule, each ticked by a person. Nothing is ticked
 * on arrival and there is no "select all": the evidence is beside each box to be read.
 */
export function DebutantConfirmForm({ choices }: { choices: readonly DebutantChoice[] }) {
  const router = useRouter();
  const [ticked, setTicked] = useState<ReadonlySet<string>>(new Set());
  const [note, setNote] = useState('');
  const [state, action, pending] = useActionState<AflApiDebutantActionState, FormData>(confirmAflApiDebutants, INITIAL);

  useEffect(() => {
    if (!state.results) return;
    if (state.results.some((result) => result.registered)) void postPublicRevalidate();
    router.refresh();
  }, [state, router]);

  const chosen = choices.filter((choice) => ticked.has(choice.providerId));
  const short = 20 - note.trim().length;

  return (
    <>
      {state.error && <p role="alert" className="badge badge-warn">{state.error}</p>}
      {state.warning && <p role="alert" className="badge badge-warn">{state.warning}</p>}
      {state.results && (
        <ul role="status">
          {state.results.map((result) => (
            <li key={result.providerId}>
              {result.name}: {result.error === null
                ? `${result.registered ? 'registered and linked' : 'linked'}, waiting for the next settle`
                : `${result.registered ? 'registered, but not linked' : 'not changed'}. ${result.error}`}
            </li>
          ))}
        </ul>
      )}
      {choices.length > 0 && (
        <form action={action} style={{ display: 'grid', gap: '0.75rem' }}>
          <input type="hidden" name="confirmations" value={JSON.stringify(
            chosen.map(({ providerId, group, targetId, fingerprint }) => ({ providerId, group, targetId, fingerprint })),
          )} />
          <div className="table-wrap" tabIndex={0} role="region" aria-label="Players ready to confirm">
            <table>
              <thead>
                <tr>
                  <th scope="col">Confirm</th>
                  <th scope="col">AFL API player</th>
                  <th scope="col">Match and evidence</th>
                </tr>
              </thead>
              <tbody>
                {choices.map((choice) => (
                  <tr key={choice.providerId}>
                    <td>
                      <input
                        type="checkbox" checked={ticked.has(choice.providerId)}
                        aria-label={`Confirm ${choice.name}, ${choice.club}`}
                        onChange={(event) => {
                          const next = new Set(ticked);
                          if (event.target.checked) next.add(choice.providerId); else next.delete(choice.providerId);
                          setTicked(next);
                        }}
                      />
                    </td>
                    <td style={{ whiteSpace: 'normal' }}>
                      <a href={`/admin/player-links/afl-api/${choice.providerId}`}>{choice.name}</a>
                      {choice.jumper && ` (#${choice.jumper})`}
                      <div className="muted">{choice.club}</div>
                    </td>
                    {/* Wraps, so the evidence is always in view beside the box it belongs to. */}
                    <td style={{ whiteSpace: 'normal' }}>
                      {choice.group === 'link' ? 'Linked to ' : 'Registered from '}
                      {choice.targetHref ? <a href={choice.targetHref}>{choice.target}</a> : choice.target}
                      <div className="muted">{choice.because}</div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div>
            <label htmlFor="debutant-note" style={{ display: 'block', marginBottom: '0.2rem' }}>
              Note for every ticked player (at least 20 characters): what you checked
            </label>
            <textarea
              id="debutant-note" name="note" rows={3} maxLength={1000} required value={note}
              onChange={(event) => setNote(event.target.value)}
              style={{
                width: '100%', padding: '0.5rem', color: 'var(--text)', background: 'var(--bg-raised)',
                border: '1px solid color-mix(in srgb, var(--border-strong), var(--text) 45%)',
              }}
            />
          </div>
          <div>
            <button type="submit" className="btn btn-primary" disabled={pending || chosen.length === 0 || short > 0}>
              {pending ? 'Confirming…' : `Confirm ${chosen.length} ${chosen.length === 1 ? 'player' : 'players'}`}
            </button>
          </div>
        </form>
      )}
    </>
  );
}
