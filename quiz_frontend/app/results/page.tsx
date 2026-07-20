'use client';

import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { ProtectedRoute } from '@/components/ProtectedRoute';
import { Layout } from '@/components/Layout';
import { useAuth } from '@/contexts/AuthContext';
import { coursesApi } from '@/lib/api/courses';
import { motion } from 'framer-motion';
import { BarChart3, BookOpen, FileText, Calendar } from 'lucide-react';

export default function ResultsPage() {
  const router = useRouter();
  const { isAuthenticated, isLoading: authLoading } = useAuth();
  const [showAllCourses, setShowAllCourses] = useState(false);

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['courses-for-results'],
    queryFn: () => coursesApi.getAll(),
    enabled: !authLoading && isAuthenticated,
    staleTime: 5 * 60 * 1000,
  });

  const courses = data?.projects || [];
  const sortedCourses = [...courses].sort(
    (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
  );
  const visibleCourses = showAllCourses ? sortedCourses : sortedCourses.slice(0, 9);
  const hasMoreCourses = sortedCourses.length > 9;

  return (
    <ProtectedRoute>
      <Layout>
        {authLoading || isLoading ? (
          <div className="flex items-center justify-center min-h-[50vh]">
            <div className="text-indigo-600 text-lg">Loading courses for results...</div>
          </div>
        ) : error ? (
          <div className="flex flex-col items-center justify-center min-h-[50vh] text-center">
            <BarChart3 className="w-16 h-16 text-red-400 mb-4 opacity-50" />
            <h2 className="text-xl font-semibold text-gray-900 mb-2">Error loading courses</h2>
            <p className="text-gray-500 mb-4">
              {error instanceof Error ? error.message : 'Please try refreshing the page'}
            </p>
            <button
              onClick={() => refetch()}
              className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white font-semibold rounded-lg"
            >
              Retry
            </button>
          </div>
        ) : (
          <>
            <div className="mb-8">
              <h1 className="text-3xl font-bold text-gray-900 mb-2">Results by Course</h1>
              <p className="text-gray-500">Select a course to view quiz results grouped by PDF.</p>
            </div>

            {sortedCourses.length === 0 ? (
              <div className="text-center py-16">
                <BookOpen className="w-16 h-16 text-gray-400 mx-auto mb-4" />
                <h2 className="text-xl font-semibold text-gray-900 mb-2">No courses yet</h2>
                <p className="text-gray-500 mb-6">
                  Create a course and generate quizzes to see results here.
                </p>
                <button
                  onClick={() => router.push('/courses')}
                  className="px-6 py-3 bg-indigo-600 hover:bg-indigo-500 text-white font-semibold rounded-lg"
                >
                  Go to Courses
                </button>
              </div>
            ) : (
              <>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                  {visibleCourses.map((course, index) => (
                    <motion.div
                      key={course.id}
                      initial={{ opacity: 0, y: 20 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: index * 0.05 }}
                      onClick={() => router.push(`/courses/${course.id}/results`)}
                      className="rounded-xl p-6 border border-gray-200 bg-white shadow-sm hover:border-indigo-300 hover:shadow-md cursor-pointer transition-all"
                    >
                      <div className="flex items-start justify-between mb-4">
                        <BarChart3 className="w-8 h-8 text-indigo-600" />
                        <div className="text-xs text-gray-500 inline-flex items-center gap-1">
                          <FileText className="w-4 h-4" />
                          <span>{course.contents?.length ?? 0} PDFs</span>
                        </div>
                      </div>
                      <h3 className="text-xl font-semibold text-gray-900 mb-2">{course.name}</h3>
                      <p className="text-gray-500 text-sm mb-4 line-clamp-2">
                        {course.description || 'No description'}
                      </p>
                      <div className="flex items-center justify-between text-xs text-gray-500">
                        <div className="flex items-center gap-1">
                          <BarChart3 className="w-4 h-4" />
                          <span>{course.quiz_references?.length ?? 0} quizzes</span>
                        </div>
                        <div className="flex items-center gap-1">
                          <Calendar className="w-4 h-4" />
                          <span>{new Date(course.created_at).toLocaleDateString()}</span>
                        </div>
                      </div>
                    </motion.div>
                  ))}
                </div>
                {hasMoreCourses && (
                  <div className="mt-8 flex justify-center">
                    <button
                      onClick={() => setShowAllCourses((prev) => !prev)}
                      className="px-6 py-2 border border-indigo-200 text-indigo-600 hover:bg-indigo-50 rounded-full text-sm font-medium"
                    >
                      {showAllCourses
                        ? 'Show less'
                        : `Show more (${sortedCourses.length - visibleCourses.length})`}
                    </button>
                  </div>
                )}
              </>
            )}
          </>
        )}
      </Layout>
    </ProtectedRoute>
  );
}
