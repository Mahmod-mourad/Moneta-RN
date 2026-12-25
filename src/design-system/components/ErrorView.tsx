import { useAnnounce } from '../use-announce';
import { Button } from './Button';
import { StateLayout } from './StateLayout';
import { StateText } from './StateText';

export interface ErrorViewProps {
  title: string;
  message: string;
  retryLabel: string;
  onRetry: () => void;
}

/** Shown when loading failed. Always offers a retry. Says so, because nobody has the focus on it. */
export function ErrorView({ title, message, retryLabel, onRetry }: ErrorViewProps) {
  useAnnounce(title);
  return (
    <StateLayout>
      <StateText title={title} message={message} />
      <Button title={retryLabel} kind="secondary" onPress={onRetry} />
    </StateLayout>
  );
}
