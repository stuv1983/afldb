// components | Stats Desk stat group switcher with no client JavaScript
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import { DsStatTable, type DsStatTableProps } from './DsStatTable';
import { dsColumnGroups } from './table-model';

export type StatGroupSwitcherProps<Row> = Omit<
  DsStatTableProps<Row>,
  'pinFirstColumn' | 'groupedHeader' | 'groupOfAttributes'
> & {
  /** Unique per instance on the page: it makes the radio group's `name` and ids unique. */
  id: string;
};

/**
 * The Stats Desk season table with a phone stat-group control (AFLDB-ISSUE-388 3.9,
 * plan 12.3). NO client JavaScript and no storage read: ONE `<table>`, and a
 * server-rendered radio group, the first group `checked`.
 *
 * Markup (hooks): wrapper `.ds-group-switcher[data-ds-switcher]`; control
 * `fieldset[data-ds-groups]` with one `input[type=radio][value=<group>]` per group
 * (`name="ds-groups-<id>"`); a caption span per group `[data-ds-group-caption=<group>]`;
 * every header and body cell of a grouped column carries `data-ds-group-of=<group>`.
 * Columns with no group (Season, Club) carry none and are always visible.
 *
 * Design CSS (worker C) does the hiding, below the tablet breakpoint only:
 *   `.ds-group-switcher:has([data-ds-groups] input[value="<group>"]:checked)
 *      [data-ds-group-of]:not([data-ds-group-of="<group>"]) { display: none }`
 * and shows only the checked group's `[data-ds-group-caption]` (a visible caption
 * naming the group shown). At and above the breakpoint every column shows and the
 * control and captions are `display: none`. Group values are used verbatim in those
 * attribute selectors; give `groupLabels` for display text.
 */
export function StatGroupSwitcher<Row>({ id, groupLabels, ...table }: StatGroupSwitcherProps<Row>) {
  const groups = dsColumnGroups(table.columns);
  const name = `ds-groups-${id}`;
  const label = (group: string) => groupLabels?.[group] ?? group;

  return (
    <div className="ds-group-switcher" data-ds-switcher="">
      {groups.length > 0 ? (
        <>
          <fieldset className="ds-groups" data-ds-groups="">
            <legend className="visually-hidden">Statistic group shown</legend>
            {groups.map((group, index) => (
              <label key={group} className="ds-group-option">
                <input
                  type="radio"
                  name={name}
                  id={`${name}-${index}`}
                  value={group}
                  defaultChecked={index === 0}
                />
                <span className="ds-group-option-label">{label(group)}</span>
              </label>
            ))}
          </fieldset>
          <p className="ds-group-captions" data-ds-group-captions="">
            {groups.map((group) => (
              <span key={group} className="ds-group-caption" data-ds-group-caption={group}>
                Showing: {label(group)}
              </span>
            ))}
          </p>
        </>
      ) : null}
      <DsStatTable {...table} groupLabels={groupLabels} groupOfAttributes />
    </div>
  );
}
