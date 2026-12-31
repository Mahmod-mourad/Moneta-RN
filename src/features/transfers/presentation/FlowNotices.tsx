import { Notice } from '@/design-system';

import { useFlowState } from './transfers-context';
import { useNoticeWords } from './words';

/** What the person has to know about the transfer, above what is on the screen. */
export function FlowNotices() {
  const { notice } = useFlowState();
  const words = useNoticeWords();
  if (notice === null) return null;
  return <Notice testID={`transfer-notice-${notice.kind}`} message={words(notice)} />;
}
