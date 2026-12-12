// components | footy-record PlayersCompare presentation for the P5 route
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import type { ReactElement } from 'react';

import type { PlayersCompareDesignProps } from '@/components/site-design/pages/types-p5';

import { FrP4Masthead } from './fr-p4-parts';
import { FrCompareBody, FrCompareForm } from './fr-p5-compare';
import { FrP5Prompt } from './fr-p5-parts';

/**
 * `/players/compare` in Footy Record (AFLDB-ISSUE-388 P5): the two players set across from each other. One frame for
 * the three states the dispatcher names. `pick`: the pickers (Classic's `PlayerPicker`, reused unchanged, with `a`,
 * `b`, `rel` and `basis`) and Classic's one-line prompt. `same`: the pickers and Classic's notice. `comparison`: the
 * pickers, then the comparison (`FrCompareBody`). The `h1` is Classic's in every state.
 */
export const FootyRecordPlayersCompare = (props: PlayersCompareDesignProps): ReactElement => (
  <div className="ds-page ds-fr-p5-page" data-ds-page="players-compare">
    <FrP4Masthead kicker="Side by side" title="Compare players">
      <p className="ds-fr-lede">
        Pick two players from any club or era to compare their careers and see every match
        they shared, as teammates or opponents.
      </p>
    </FrP4Masthead>

    <FrCompareForm aPlayer={props.aPlayer} bPlayer={props.bPlayer} rel={props.rel} basis={props.basis} />

    {props.state === 'pick' && <FrP5Prompt>Pick a player on each side to compare them.</FrP5Prompt>}
    {props.state === 'same' && <p className="ds-fr-notice">Pick two different players.</p>}
    {props.state === 'comparison' && <FrCompareBody {...props} />}
  </div>
);
