'use client';

import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { Headphones, Plus, Trash2, Sparkles, FileText, ExternalLink } from 'lucide-react';
import { ProtectedRoute } from '@/components/ProtectedRoute';
import { Layout } from '@/components/Layout';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Alert } from '@/components/ui/Alert';
import { LoadingSpinner } from '@/components/ui/LoadingSpinner';
import { learningApi, type LearningLanguage, type LearningSession } from '@/lib/api/learning';

export default function LearningPage() {
  return (
    <ProtectedRoute>
      <LearningHubContent />
    </ProtectedRoute>
  );
}

function LearningHubContent() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [title, setTitle] = useState('');
  const [topicFocus, setTopicFocus] = useState('');
  const [language, setLanguage] = useState<LearningLanguage>('en');
  const [error, setError] = useState<string | null>(null);

  const { data: sessions, isLoading } = useQuery({
    queryKey: ['learning-sessions'],
    queryFn: learningApi.listSessions,
  });

  const { data: health } = useQuery({
    queryKey: ['learning-health'],
    queryFn: learningApi.getHealth,
    retry: 1,
  });

  const createMutation = useMutation({
    mutationFn: () =>
      learningApi.createSession({
        title: title.trim() || 'Learning session',
        topic_focus: topicFocus.trim() || undefined,
        language,
      }),
    onSuccess: (session) => {
      queryClient.invalidateQueries({ queryKey: ['learning-sessions'] });
      setTitle('');
      setTopicFocus('');
      setError(null);
      router.push(`/learning/${session.id}`);
    },
    onError: (err: Error) => {
      setError(err.message || 'Could not create learning session');
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: number) => learningApi.deleteSession(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['learning-sessions'] });
    },
  });

  return (
    <Layout>
      <div className="relative min-h-[calc(100vh-4rem)] overflow-hidden">
        <div
          className="pointer-events-none absolute inset-0 opacity-90"
          style={{
            background:
              'radial-gradient(ellipse 80% 50% at 10% -10%, rgba(39,86,199,0.18), transparent 55%), radial-gradient(ellipse 60% 40% at 90% 0%, rgba(30,67,157,0.12), transparent 50%), linear-gradient(180deg, #f7f8fb 0%, #ffffff 45%, #eef1f8 100%)',
          }}
        />

        <div className="relative px-4 sm:px-6 lg:px-8 py-10 max-w-5xl mx-auto">
          <header className="mb-10">
            <p className="text-sm font-semibold tracking-[0.18em] uppercase text-[#2756c7] mb-3">
              Progrezz Learning
            </p>
            <h1 className="text-4xl sm:text-5xl font-semibold text-[#0e1f47] tracking-tight mb-3">
              Learning
            </h1>
            <p className="text-lg text-[#596078] max-w-2xl">
              Choose study PDFs from the fixed library, then talk with a Gemma 4 tutor — by voice
              or text — grounded in those materials.
            </p>
          </header>

          {health && (
            <Card className="mb-6 border border-[#d6def5] bg-white/80 backdrop-blur">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div
                    className={`h-2.5 w-2.5 rounded-full ${
                      health.ollama?.reachable ? 'bg-emerald-500' : 'bg-amber-500'
                    }`}
                  />
                  <div>
                    <p className="text-sm font-medium text-[#0e1f47]">
                      Ollama · {health.model}
                      {health.is_cloud ? ' (cloud)' : ' (local)'}
                    </p>
                    <p className="text-xs text-[#7a8094]">
                      {health.ollama?.reachable
                        ? `Connected to ${health.host}`
                        : health.ollama?.error || 'Ollama not reachable — check OLLAMA_HOST / API key'}
                    </p>
                  </div>
                </div>
                <a
                  href="https://ollama.com/library/gemma4"
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 text-sm text-[#2756c7] hover:text-[#1e439d]"
                >
                  gemma4 docs <ExternalLink className="w-3.5 h-3.5" />
                </a>
              </div>
            </Card>
          )}

          <div className="grid lg:grid-cols-[1.1fr_0.9fr] gap-6 mb-10">
            <Card className="border border-[#d6def5] bg-white/90">
              <div className="flex items-center gap-2 mb-4">
                <Sparkles className="w-5 h-5 text-[#2756c7]" />
                <h2 className="text-lg font-semibold text-[#0e1f47]">Start a session</h2>
              </div>
              {error && (
                <Alert type="error" className="mb-4">
                  {error}
                </Alert>
              )}
              <div className="space-y-4">
                <Input
                  label="Session title"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. Biology midterm review"
                />
                <Input
                  label="Focus (optional)"
                  value={topicFocus}
                  onChange={(e) => setTopicFocus(e.target.value)}
                  placeholder="e.g. cell respiration"
                />
                <div>
                  <p className="block text-sm font-medium text-gray-700 mb-1">Language</p>
                  <div className="flex gap-2">
                    <Button
                      type="button"
                      variant={language === 'en' ? 'primary' : 'outline'}
                      size="sm"
                      onClick={() => setLanguage('en')}
                    >
                      English
                    </Button>
                    <Button
                      type="button"
                      variant={language === 'de' ? 'primary' : 'outline'}
                      size="sm"
                      onClick={() => setLanguage('de')}
                    >
                      Deutsch
                    </Button>
                  </div>
                </div>
                <Button
                  variant="primary"
                  size="lg"
                  className="w-full"
                  isLoading={createMutation.isPending}
                  onClick={() => createMutation.mutate()}
                >
                  <Plus className="w-4 h-4 mr-2" />
                  Create & open tutor
                </Button>
              </div>
            </Card>

            <Card className="border border-[#d6def5] bg-[#0e1f47] text-white">
              <div className="flex items-center gap-2 mb-4">
                <Headphones className="w-5 h-5 text-[#9aacdf]" />
                <h2 className="text-lg font-semibold">How it works</h2>
              </div>
              <ol className="space-y-3 text-sm text-[#d6def5] list-decimal list-inside">
                <li>Create a Learning session</li>
                <li>Select one or more PDFs from the curated library</li>
                <li>Talk or type — Gemma 4 teaches from your files</li>
                <li>Ask it to quiz you, explain slowly, or go deeper</li>
              </ol>
              <p className="mt-5 text-xs text-[#9aacdf]">
                Powered by{' '}
                <a
                  className="underline underline-offset-2"
                  href="https://ollama.com/library/gemma4"
                  target="_blank"
                  rel="noreferrer"
                >
                  Ollama gemma4
                </a>
                . Voice uses your browser mic + speaker.
              </p>
            </Card>
          </div>

          <section>
            <h2 className="text-xl font-semibold text-[#0e1f47] mb-4">Your sessions</h2>
            {isLoading ? (
              <div className="flex justify-center py-12">
                <LoadingSpinner />
              </div>
            ) : !sessions?.length ? (
              <Card className="text-center py-12 border border-dashed border-[#b8c5ec]">
                <FileText className="w-10 h-10 text-[#9aacdf] mx-auto mb-3" />
                <p className="text-[#596078]">No learning sessions yet. Create one to begin.</p>
              </Card>
            ) : (
              <ul className="space-y-3">
                {sessions.map((session: LearningSession) => (
                  <li key={session.id}>
                    <Card className="border border-[#e6e6e6] hover:border-[#9aacdf] transition-colors">
                      <div className="flex items-center justify-between gap-4">
                        <Link href={`/learning/${session.id}`} className="flex-1 min-w-0">
                          <p className="font-medium text-[#0e1f47] truncate">{session.title}</p>
                          <p className="text-sm text-[#7a8094] mt-1">
                            {session.document_count} PDF
                            {session.document_count === 1 ? '' : 's'} · {session.message_count}{' '}
                            messages
                            {session.topic_focus ? ` · Focus: ${session.topic_focus}` : ''}
                          </p>
                        </Link>
                        <div className="flex items-center gap-2 shrink-0">
                          <Button
                            variant="primary"
                            size="sm"
                            onClick={() => router.push(`/learning/${session.id}`)}
                          >
                            Open
                          </Button>
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => {
                              if (confirm('Delete this learning session?')) {
                                deleteMutation.mutate(session.id);
                              }
                            }}
                            aria-label="Delete session"
                          >
                            <Trash2 className="w-4 h-4" />
                          </Button>
                        </div>
                      </div>
                    </Card>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </div>
    </Layout>
  );
}
