import apiClient from './client';

export interface QuizGenerationRequest {
  num_questions?: number;
  difficulty: string;
  project_id: number;
  content_id?: number;
}

export interface FlashcardGenerationRequest {
  num_cards: number;
  project_id: number;
  content_id?: number;
}

export interface EssayGenerationRequest {
  num_questions: number;
  difficulty: string;
  project_id: number;
  content_id?: number;
}

/** Sync generation helpers used by the Courses workspace. */
export const generationApi = {
  generateQuiz: async (request: QuizGenerationRequest): Promise<any> => {
    const formData = new FormData();
    formData.append('difficulty', request.difficulty);
    formData.append('project_id', request.project_id.toString());
    if (request.num_questions) {
      formData.append('num_questions', request.num_questions.toString());
    }
    if (request.content_id) {
      formData.append('content_id', request.content_id.toString());
    }
    const response = await apiClient.post('/generate-quiz-from-pdf', formData);
    return response.data;
  },

  generateFlashcards: async (request: FlashcardGenerationRequest): Promise<any> => {
    const formData = new FormData();
    formData.append('num_cards', request.num_cards.toString());
    formData.append('project_id', request.project_id.toString());
    if (request.content_id) {
      formData.append('content_id', request.content_id.toString());
    }
    const response = await apiClient.post('/generate-flashcards-from-pdf', formData);
    return response.data;
  },

  generateEssays: async (request: EssayGenerationRequest): Promise<any> => {
    const formData = new FormData();
    formData.append('num_questions', request.num_questions.toString());
    formData.append('difficulty', request.difficulty);
    formData.append('project_id', request.project_id.toString());
    if (request.content_id) {
      formData.append('content_id', request.content_id.toString());
    }
    const response = await apiClient.post('/generate-essay-qa-from-pdf', formData);
    return response.data;
  },
};
