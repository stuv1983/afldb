// components | FamilyRecords design dispatcher choosing one of three presentations
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.

import { ClubArchiveFamilyRecords } from '@/components/site-design/club-archive/pages/FamilyRecords';
import { FootyRecordFamilyRecords } from '@/components/site-design/footy-record/pages/FamilyRecords';
import type { FamilyRecordsDesignProps } from '@/components/site-design/pages/types-p4';
import { StatsDeskFamilyRecords } from '@/components/site-design/stats-desk/pages/FamilyRecords';

/** `/records/family` for a non-Classic design (AFLDB-ISSUE-388 P4). Classic is the page's own JSX. */
export function FamilyRecordsDesign(props: FamilyRecordsDesignProps) {
  switch (props.design) {
    case 'footy-record': return <FootyRecordFamilyRecords {...props} />;
    case 'stats-desk': return <StatsDeskFamilyRecords {...props} />;
    case 'club-archive': return <ClubArchiveFamilyRecords {...props} />;
  }
}
