import apiClient from './client';

export interface LearningDocument {
  id: number;
  name: string;
  file_size: number | null;
  uploaded_at: string | null;
  has_text: boolean;
}

export interface LearningMessage {
  id: number;
  role: 'user' | 'assistant' | 'system';
  content: string;
  source?: string | null;
  created_at: string | null;
}

export type LearningLanguage = 'en' | 'de';

export interface LearningSession {
  id: number;
  title: string;
  topic_focus?: string | null;
  understanding_level?: string;
  understanding_label?: string;
  language?: LearningLanguage | string;
  language_label?: string;
  voice_locale?: string;
  created_at: string | null;
  updated_at: string | null;
  documents: LearningDocument[];
  document_count: number;
  message_count: number;
  messages?: LearningMessage[];
}

export interface LearningHealth {
  status: string;
  provider: string;
  model: string;
  host: string;
  is_cloud: boolean;
  ollama: {
    reachable: boolean;
    model_available: boolean | null;
    error?: string | null;
    api_key_configured?: boolean;
  };
  docs: string;
}

export interface ChatResponse {
  user_message: LearningMessage;
  assistant_message: LearningMessage;
  model: string;
  documents_loaded: number;
  understanding_level?: string;
  understanding_label?: string;
  mode_changed?: boolean;
  language?: LearningLanguage | string;
  language_label?: string;
  voice_locale?: string;
  language_changed?: boolean;
}

export interface LearningLibraryDocument {
  id: string;
  name: string;
  file_size: number;
}

export const learningApi = {
  getHealth: async (): Promise<LearningHealth> => {
    const { data } = await apiClient.get('/learning/health');
    return data;
  },

  getConfig: async () => {
    const { data } = await apiClient.get('/learning/config');
    return data;
  },

  listLibrary: async (): Promise<LearningLibraryDocument[]> => {
    const { data } = await apiClient.get('/learning/library');
    return data.documents || [];
  },

  listSessions: async (): Promise<LearningSession[]> => {
    const { data } = await apiClient.get('/learning/sessions');
    return data;
  },

  createSession: async (payload: {
    title?: string;
    topic_focus?: string;
    language?: LearningLanguage | string;
  }): Promise<LearningSession> => {
    const { data } = await apiClient.post('/learning/sessions', payload);
    return data;
  },

  getSession: async (sessionId: number): Promise<LearningSession> => {
    const { data } = await apiClient.get(`/learning/sessions/${sessionId}`);
    return data;
  },

  deleteSession: async (sessionId: number): Promise<void> => {
    await apiClient.delete(`/learning/sessions/${sessionId}`);
  },

  attachLibraryDocuments: async (
    sessionId: number,
    payload: { filenames?: string[]; select_all?: boolean }
  ): Promise<{
    documents: LearningDocument[];
    skipped: string[];
    errors: string[];
  }> => {
    const { data } = await apiClient.post(
      `/learning/sessions/${sessionId}/library-documents`,
      payload,
      { timeout: 600000 }
    );
    return data;
  },

  chat: async (
    sessionId: number,
    message: string,
    source: 'text' | 'voice' = 'text',
    language?: LearningLanguage | string
  ): Promise<ChatResponse> => {
    const { data } = await apiClient.post(
      `/learning/sessions/${sessionId}/chat`,
      { message, source, language },
      { timeout: 180000 }
    );
    return data;
  },
};
