import { Button } from './Button';
import { StateLayout, type StateLayoutProps } from './StateLayout';
import { StateText } from './StateText';

export interface EmptyViewProps extends Omit<StateLayoutProps, 'children'> {
  title: string;
  message: string;
  action?: { title: string; onPress: () => void };
}

/** Shown when there is nothing to list. Can offer one action. */
export function EmptyView({ title, message, action, ...layout }: EmptyViewProps) {
  return (
    <StateLayout {...layout}>
      <StateText title={title} message={message} />
      {action === undefined ? null : <Button title={action.title} onPress={action.onPress} />}
    </StateLayout>
  );
}
