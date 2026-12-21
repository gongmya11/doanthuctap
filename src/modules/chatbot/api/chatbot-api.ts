import { apiClient } from '@/core/api/client';
import type { ChatApiResponse, ChatHistoryItem } from '../types/chatbot';

export async function sendChatMessageApi(payload: {
  session_id: string;
  message: string;
  page_context: string;
  history: ChatHistoryItem[];
}): Promise<ChatApiResponse> {
  const res = await apiClient.post('/chat', payload);
  return res as unknown as ChatApiResponse;
}
