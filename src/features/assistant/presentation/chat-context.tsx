import { createContext, type ReactNode, use, useSyncExternalStore } from 'react';

import type { Conversation } from '../domain/conversation';
import type { Chat } from '../service/chat';

const ChatContext = createContext<Chat | null>(null);

export function AssistantProvider(props: { chat: Chat; children: ReactNode }) {
  return <ChatContext value={props.chat}>{props.children}</ChatContext>;
}

export function useChat(): Chat {
  const chat = use(ChatContext);
  if (chat === null) throw new Error('AssistantProvider is missing above');
  return chat;
}

export function useConversation(): Conversation {
  const chat = useChat();
  return useSyncExternalStore(chat.subscribe, chat.getState);
}
