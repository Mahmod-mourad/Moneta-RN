import { Button } from './Button';
import { StateLayout } from './StateLayout';
import { StateText } from './StateText';

export interface ErrorViewProps {
  title: string;
  message: string;
  retryLabel: string;
  onRetry: () => void;
}

/** Shown when loading failed. Always offers a retry. */
export function ErrorView({ title, message, retryLabel, onRetry }: ErrorViewProps) {
  return (
    <StateLayout>
      <StateText title={title} message={message} />
      <Button title={retryLabel} kind="secondary" onPress={onRetry} />
    </StateLayout>
  );
}
