'use client';

import { use, useState, useEffect } from 'react';
import dynamic from 'next/dynamic';
import { ProtectedRoute } from '@/components/ProtectedRoute';
import { Navigation } from '@/components/Navigation';
import { PdfSidebar } from '@/components/course/PdfSidebar';
import { useAuth } from '@/contexts/AuthContext';
import { useQuery } from '@tanstack/react-query';
import { coursesApi, CourseContent } from '@/lib/api/courses';
import { ArrowLeft, BarChart3 } from 'lucide-react';
import { useRouter } from 'next/navigation';

// Lazy load heavy components for better initial load performance
const ChatViewer = dynamic(() => import('@/components/course/ChatViewer').then(mod => ({ default: mod.ChatViewer })), {
  loading: () => (
    <div className="h-full flex items-center justify-center bg-gray-50 rounded-lg">
      <div className="text-indigo-600 text-sm">Loading chat...</div>
    </div>
  ),
  ssr: false,
});

const GenerationPanel = dynamic(() => import('@/components/course/GenerationPanel').then(mod => ({ default: mod.GenerationPanel })), {
  loading: () => (
    <div className="h-full flex items-center justify-center bg-gray-50 rounded-lg">
      <div className="text-indigo-600 text-sm">Loading panel...</div>
    </div>
  ),
  ssr: false,
});

export default function CourseDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const resolvedParams = use(params);
  const courseId = parseInt(resolvedParams.id);
  const router = useRouter();
  const { isAuthenticated, isLoading: authLoading } = useAuth();
  const [selectedPdf, setSelectedPdf] = useState<CourseContent | null>(null);

  const { data: course, isLoading } = useQuery({
    queryKey: ['course', courseId],
    queryFn: () => coursesApi.getById(courseId),
    enabled: !!courseId && !authLoading && isAuthenticated, // Only run when auth is ready
    staleTime: 2 * 60 * 1000, // 2 minutes - course data changes less frequently
    retry: 1,
  });

  // Auto-select first PDF when course loads
  useEffect(() => {
    if (course && (course.contents?.length ?? 0) > 0 && !selectedPdf) {
      setSelectedPdf(course.contents[0]);
    }
  }, [course, selectedPdf]);

  if (isLoading) {
    return (
      <ProtectedRoute>
        <div className="min-h-screen bg-white">
          <Navigation />
          <div className="flex items-center justify-center h-[calc(100vh-4rem)]">
            <div className="text-indigo-600 text-lg">Loading course...</div>
          </div>
        </div>
      </ProtectedRoute>
    );
  }

  if (!course) {
    return (
      <ProtectedRoute>
        <div className="min-h-screen bg-white">
          <Navigation />
          <div className="flex items-center justify-center h-[calc(100vh-4rem)]">
            <div className="text-red-400">Course not found</div>
          </div>
        </div>
      </ProtectedRoute>
    );
  }

  return (
    <ProtectedRoute>
      <div className="min-h-screen bg-white">
        <Navigation />
        <div className="max-w-[1920px] mx-auto px-4 sm:px-6 lg:px-8 py-6">
          <button
            onClick={() => router.push('/courses')}
            className="flex items-center gap-2 text-gray-500 hover:text-gray-900 mb-4 transition-colors"
          >
            <ArrowLeft className="w-5 h-5" />
            Back to Courses
          </button>

          <div className="mb-6 flex items-start justify-between">
            <div>
              <h1 className="text-3xl font-bold text-gray-900 mb-2">{course.name}</h1>
              {course.description && (
                <p className="text-gray-500">{course.description}</p>
              )}
            </div>
            <button
              onClick={() => router.push(`/courses/${courseId}/results`)}
              className="flex items-center gap-2 px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white font-semibold rounded-lg transition-colors"
            >
              <BarChart3 className="w-5 h-5" />
              View Results
            </button>
          </div>

          <div className="grid grid-cols-12 gap-4 h-[calc(100vh-12rem)]">
            {/* Left Column - PDFs (20%) */}
            <div className="col-span-12 lg:col-span-2">
              <PdfSidebar 
                courseId={courseId} 
                contents={course.contents ?? []}
                onPdfSelect={setSelectedPdf}
                selectedPdf={selectedPdf}
              />
            </div>

            {/* Middle Column - Chat/Viewer (60%) */}
            <div className="col-span-12 lg:col-span-7">
              <ChatViewer 
                courseId={courseId} 
                contents={course.contents ?? []}
                selectedPdf={selectedPdf}
                onPdfDeselect={() => setSelectedPdf(null)}
              />
            </div>

            {/* Right Column - Generation (20%) */}
            <div className="col-span-12 lg:col-span-3">
              <GenerationPanel
                courseId={courseId}
                quizReferences={course.quiz_references ?? []}
                flashcardReferences={course.flashcard_references ?? []}
                essayReferences={course.essay_references ?? []}
                selectedContentId={selectedPdf?.id}
                contents={course.contents ?? []}
              />
            </div>
          </div>
        </div>
      </div>
    </ProtectedRoute>
  );
}

