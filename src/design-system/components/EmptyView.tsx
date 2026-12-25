import { Button } from './Button';
import { StateLayout } from './StateLayout';
import { StateText } from './StateText';

export interface EmptyViewProps {
  title: string;
  message: string;
  action?: { title: string; onPress: () => void };
}

/** Shown when there is nothing to list yet. Can offer one action. */
export function EmptyView({ title, message, action }: EmptyViewProps) {
  return (
    <StateLayout>
      <StateText title={title} message={message} />
      {action === undefined ? null : <Button title={action.title} onPress={action.onPress} />}
    </StateLayout>
  );
}
