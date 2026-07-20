'use client';

import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { ProtectedRoute } from '@/components/ProtectedRoute';
import { Layout } from '@/components/Layout';
import { useAuth } from '@/contexts/AuthContext';
import { coursesApi, Course } from '@/lib/api/courses';
import { motion } from 'framer-motion';
import { Plus, BookOpen, Trash2, FileText, Calendar, Loader2 } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { format } from 'date-fns';

export default function CoursesPage() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { isAuthenticated, isLoading: authLoading } = useAuth();
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [courseName, setCourseName] = useState('');
  const [courseDescription, setCourseDescription] = useState('');
  const [showAllCourses, setShowAllCourses] = useState(false);

  const { data, isLoading, error } = useQuery({
    queryKey: ['courses'],
    queryFn: () => coursesApi.getAll(),
    enabled: !authLoading && isAuthenticated,
    staleTime: 5 * 60 * 1000,
  });

  const createMutation = useMutation({
    mutationFn: (payload: { name: string; description: string }) => coursesApi.create(payload),
    onMutate: async (newCourseData) => {
      await queryClient.cancelQueries({ queryKey: ['courses'] });
      const previousData = queryClient.getQueryData(['courses']);
      queryClient.setQueryData(['courses'], (oldData: { projects: Course[]; total_count: number } | undefined) => {
        if (!oldData) return oldData;
        const optimisticCourse: Course = {
          id: Date.now(),
          user_id: '',
          name: newCourseData.name,
          description: newCourseData.description || '',
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
          contents: [],
          quiz_references: [],
          flashcard_references: [],
          essay_references: [],
          mind_map_references: [],
        };
        return {
          ...oldData,
          projects: [optimisticCourse, ...oldData.projects],
          total_count: oldData.total_count + 1,
        };
      });
      return { previousData };
    },
    onSuccess: () => {
      setShowCreateModal(false);
      setCourseName('');
      setCourseDescription('');
      queryClient.invalidateQueries({ queryKey: ['courses'] });
    },
    onError: (_err, _variables, context) => {
      if (context?.previousData) {
        queryClient.setQueryData(['courses'], context.previousData);
      }
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: number) => coursesApi.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['courses'] });
    },
  });

  const handleCreate = () => {
    if (courseName.trim()) {
      createMutation.mutate({
        name: courseName,
        description: courseDescription,
      });
    }
  };

  const handleDelete = (id: number, e: React.MouseEvent) => {
    e.stopPropagation();
    if (confirm('Are you sure you want to delete this course?')) {
      deleteMutation.mutate(id);
    }
  };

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
            <div className="text-indigo-600 text-lg">Loading courses...</div>
          </div>
        ) : error ? (
          <div className="flex items-center justify-center min-h-[50vh]">
            <div className="text-red-500">Error loading courses</div>
          </div>
        ) : (
          <>
            <div className="flex items-center justify-between mb-8">
              <div>
                <h1 className="text-3xl font-bold text-gray-900 mb-2">Courses</h1>
                <p className="text-gray-500">Create courses, upload PDFs, and generate study materials</p>
              </div>
              <button
                onClick={() => setShowCreateModal(true)}
                className="flex items-center gap-2 px-6 py-3 bg-indigo-600 hover:bg-indigo-500 text-white font-semibold rounded-lg transition-colors"
              >
                <Plus className="w-5 h-5" />
                Create Course
              </button>
            </div>

            {sortedCourses.length === 0 ? (
              <div className="text-center py-16">
                <BookOpen className="w-16 h-16 text-gray-400 mx-auto mb-4" />
                <h2 className="text-xl font-semibold text-gray-900 mb-2">No courses yet</h2>
                <p className="text-gray-500 mb-6">Create your first course to get started</p>
                <button
                  onClick={() => setShowCreateModal(true)}
                  className="px-6 py-3 bg-indigo-600 hover:bg-indigo-500 text-white font-semibold rounded-lg"
                >
                  Create Course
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
                      onClick={() => router.push(`/courses/${course.id}`)}
                      className="rounded-xl p-6 border border-gray-200 bg-white shadow-sm hover:border-indigo-300 hover:shadow-md cursor-pointer transition-all"
                    >
                      <div className="flex items-start justify-between mb-4">
                        <BookOpen className="w-8 h-8 text-indigo-600" />
                        <button
                          onClick={(e) => handleDelete(course.id, e)}
                          className="p-1 text-gray-400 hover:text-red-500"
                          aria-label="Delete course"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                      <h3 className="text-xl font-semibold text-gray-900 mb-2">{course.name}</h3>
                      <p className="text-gray-500 text-sm mb-4 line-clamp-2">
                        {course.description || 'No description'}
                      </p>
                      <div className="flex items-center gap-4 text-xs text-gray-500">
                        <div className="flex items-center gap-1">
                          <FileText className="w-4 h-4" />
                          <span>{course.contents?.length ?? 0} PDFs</span>
                        </div>
                        <div className="flex items-center gap-1">
                          <Calendar className="w-4 h-4" />
                          <span>{format(new Date(course.created_at), 'MMM d, yyyy')}</span>
                        </div>
                      </div>
                    </motion.div>
                  ))}
                </div>
                {hasMoreCourses && (
                  <div className="mt-8 flex justify-center">
                    <button
                      onClick={() => setShowAllCourses((prev) => !prev)}
                      className="px-6 py-2 border border-indigo-200 text-indigo-600 hover:bg-indigo-50 rounded-full text-sm font-medium transition-colors"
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

        {showCreateModal && (
          <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              className="bg-white rounded-xl p-6 w-full max-w-md border border-gray-200 shadow-xl"
            >
              <h2 className="text-2xl font-bold text-gray-900 mb-4">Create New Course</h2>
              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-600 mb-2">Course Name</label>
                  <input
                    type="text"
                    value={courseName}
                    onChange={(e) => setCourseName(e.target.value)}
                    placeholder="e.g., Introduction to Python"
                    className="w-full px-4 py-2 bg-gray-50 border border-gray-200 rounded-lg text-gray-900 placeholder:text-gray-400 focus:outline-none focus:border-indigo-500"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-600 mb-2">
                    Description (optional)
                  </label>
                  <textarea
                    value={courseDescription}
                    onChange={(e) => setCourseDescription(e.target.value)}
                    placeholder="Course description..."
                    rows={3}
                    className="w-full px-4 py-2 bg-gray-50 border border-gray-200 rounded-lg text-gray-900 placeholder:text-gray-400 focus:outline-none focus:border-indigo-500"
                  />
                </div>
                <div className="flex gap-3">
                  <button
                    onClick={() => {
                      setShowCreateModal(false);
                      setCourseName('');
                      setCourseDescription('');
                    }}
                    className="flex-1 px-4 py-2 bg-gray-100 hover:bg-gray-200 text-gray-900 rounded-lg transition-colors"
                  >
                    Cancel
                  </button>
                  <button
                    onClick={handleCreate}
                    disabled={!courseName.trim() || createMutation.isPending}
                    className="flex-1 px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white font-semibold rounded-lg transition-colors disabled:opacity-50 flex items-center justify-center gap-2"
                  >
                    {createMutation.isPending ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        Creating...
                      </>
                    ) : (
                      'Create'
                    )}
                  </button>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </Layout>
    </ProtectedRoute>
  );
}
