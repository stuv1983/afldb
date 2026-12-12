// components | stats-desk PlayersCompare presentation for the P5 route
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import type { ReactElement } from 'react';

import type { PlayersCompareDesignProps } from '@/components/site-design/pages/types-p5';
import { SdHead } from '@/components/site-design/stats-desk/pages/sd-p4-parts';
import { CompareBody, CompareForm } from '@/components/site-design/stats-desk/pages/sd-p5-compare';

/**
 * `/players/compare` in Stats Desk (AFLDB-ISSUE-388 P5): one frame for the three states the dispatcher's `state` names.
 * Every state keeps Classic's `h1`, subtitle and the picker form (`PlayerPicker` reused whole, `rel` and `basis` carried).
 * `pick` adds Classic's one-line prompt, `same` its notice, and `comparison` the strips, the career and statistics
 * tables, the era-gap note, the honours and the shared matches, each value exactly as the page derived it.
 */
export const StatsDeskPlayersCompare: (props: PlayersCompareDesignProps) => ReactElement = (props) => (
  <div className="ds-page" data-ds-page="players-compare">
    <SdHead
      title="Compare players"
      subline="Pick two players from any club or era to compare their careers and see every match they shared, as teammates or opponents."
    />
    <div className="ds-board">
      <CompareForm aPlayer={props.aPlayer} bPlayer={props.bPlayer} rel={props.rel} basis={props.basis} />
      {props.state === 'pick' && <p className="ds-section-note">Pick a player on each side to compare them.</p>}
      {props.state === 'same' && <p className="ds-notice">Pick two different players.</p>}
      {props.state === 'comparison' && <CompareBody {...props} />}
    </div>
  </div>
);
