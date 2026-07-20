import apiClient from './client';

export interface Course {
  id: number;
  user_id?: string;
  name: string;
  description?: string;
  created_at: string;
  updated_at?: string;
  contents: CourseContent[];
  quiz_references?: number[];
  flashcard_references?: number[];
  essay_references?: number[];
  mind_map_references?: number[];
}

export interface CourseContent {
  id: number;
  content_type: string;
  name: string;
  content_url?: string;
  content_text?: string;
  file_size?: number;
  uploaded_at: string;
}

export interface CourseCreate {
  name: string;
  description: string;
}

/** Teacher-oriented alias over /student-projects (same backend as Student Hub). */
export const coursesApi = {
  getAll: async (): Promise<{ projects: Course[]; total_count: number }> => {
    const response = await apiClient.get('/student-projects');
    const projects = response.data.projects ?? response.data ?? [];
    return {
      projects,
      total_count: response.data.total_count ?? projects.length,
    };
  },

  getById: async (id: number): Promise<Course> => {
    const response = await apiClient.get(`/student-projects/${id}`);
    return response.data;
  },

  create: async (data: CourseCreate): Promise<Course> => {
    const response = await apiClient.post('/student-projects', data);
    return response.data.project ?? response.data;
  },

  update: async (id: number, data: CourseCreate): Promise<Course> => {
    const response = await apiClient.put(`/student-projects/${id}`, data);
    return response.data;
  },

  delete: async (id: number): Promise<void> => {
    await apiClient.delete(`/student-projects/${id}`);
  },

  uploadPdf: async (
    courseId: number,
    files: File[]
  ): Promise<{ content: CourseContent[]; message?: string }> => {
    const formData = new FormData();
    files.forEach((file) => {
      formData.append('pdf_files', file);
    });
    const response = await apiClient.post(`/student-projects/${courseId}/content`, formData);
    return response.data;
  },

  deleteContent: async (courseId: number, contentId: number): Promise<void> => {
    await apiClient.delete(`/student-projects/${courseId}/content/${contentId}`);
  },

  viewPdf: (courseId: number, contentId: number): string => {
    const base = apiClient.defaults.baseURL || '';
    const normalized = base.endsWith('/') ? base : `${base}/`;
    return `${normalized}student-projects/${courseId}/content/${contentId}/view`;
  },

  chatWithPdfs: async (
    courseId: number,
    message: string,
    contentId?: number
  ): Promise<{ response: string; pdfs_used: string[] }> => {
    const formData = new FormData();
    formData.append('message', message);
    if (contentId !== undefined && contentId !== null) {
      formData.append('content_id', contentId.toString());
    }
    const response = await apiClient.post(`/student-projects/${courseId}/chat`, formData);
    return response.data;
  },

  getGeneratedContent: async (
    courseId: number
  ): Promise<{
    project_id: number;
    project_name: string;
    quizzes: Array<{
      id: number;
      topic: string;
      content_id: number | null;
      creation_timestamp: string | null;
      reference_created_at: string | null;
    }>;
    flashcards: Array<{
      id: number;
      topic: string;
      content_id: number | null;
      creation_timestamp: string | null;
      reference_created_at: string | null;
    }>;
    essays: Array<{
      id: number;
      topic: string;
      content_id: number | null;
      creation_timestamp: string | null;
      reference_created_at: string | null;
    }>;
  }> => {
    const response = await apiClient.get(`/student-projects/${courseId}/generated-content`);
    return response.data;
  },
};
