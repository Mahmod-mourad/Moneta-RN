import { Notice } from '@/design-system';

import { useFlowState } from './transfers-context';
import { useNoticeWords } from './words';

/** What the person has to know about the transfer. It belongs above the button that it is about. */
export function FlowNotices() {
  const { notice } = useFlowState();
  const words = useNoticeWords();
  if (notice === null) return null;
  return <Notice testID={`transfer-notice-${notice.kind}`} message={words(notice)} />;
}
