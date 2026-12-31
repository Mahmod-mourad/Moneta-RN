/** The only file of the assistant that the rest of the app may import. */
import { type AssistantSources, createRemoteAssistant } from './data/remote-assistant';
import { Chat } from './service/chat';

export { AssistantScreen } from './presentation/AssistantScreen';
export { AssistantProvider } from './presentation/chat-context';

export type AssistantChat = Chat;

export const createAssistant = (sources: AssistantSources): AssistantChat =>
  new Chat(createRemoteAssistant(sources));
