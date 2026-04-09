 'use client';

import { Layout } from '@/components/Layout';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import Link from 'next/link';
import { 
  GraduationCap, 
  BookOpen, 
  FileText, 
  ArrowRight, 
  CheckCircle2,
  FolderOpen,
  Sparkles,
  BookOpenCheck,
  ClipboardList,
  PlusCircle,
  Brain,
  Network,
  Star,
  Upload,
  Zap,
} from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';

export function LoggedInHome() {
  const { user } = useAuth();

  const quickActions = [
    {
      title: 'Go to Student Hub',
      description: 'Pick up where you left off with your PDFs and generators.',
      href: '/student-hub',
      icon: FolderOpen,
      cta: 'Open Hub',
    },
    {
      title: 'Create a New Project',
      description: 'Upload a PDF or paste text to spin up quizzes and flashcards.',
      href: '/student-hub',
      icon: PlusCircle,
      cta: 'New Project',
    },
    {
      title: 'Review Recent Quizzes',
      description: 'Jump straight into editing questions or checking feedback.',
      href: '/quizzes',
      icon: ClipboardList,
      cta: 'Review Quizzes',
    },
  ];

  return (
    <Layout>
      <div className="min-h-screen bg-gradient-to-b from-white via-indigo-50/40 to-white">
        <section className="py-20 border-b border-gray-100">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
              <div>
                <p className="text-sm uppercase tracking-widest text-indigo-500 font-semibold mb-3 flex items-center gap-2">
                  <Sparkles className="w-4 h-4" /> Welcome back
                </p>
                <h1 className="text-4xl sm:text-5xl font-bold text-gray-900 mb-4">
                  Ready to keep building, {user?.first_name || 'friend'}?
                </h1>
                <p className="text-lg text-gray-600 max-w-2xl">
                  Resume active generations, jump into Student Hub, or start something fresh—all from one place.
                </p>
              </div>
              <div className="flex gap-3">
                <Link href="/student-hub">
                  <Button variant="primary" size="lg">
                    Continue in Student Hub
                    <ArrowRight className="w-4 h-4 ml-2" />
                  </Button>
                </Link>
                <Link href="/dashboard">
                  <Button variant="outline" size="lg">
                    View Dashboard
                  </Button>
                </Link>
              </div>
            </div>
          </div>
        </section>

        <section className="py-16 border-b border-gray-100 bg-white">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {quickActions.map((action) => (
                <Card key={action.title} className="p-6 border border-gray-200 shadow-sm hover:shadow-md transition-shadow">
                  <div className="flex items-center gap-3 mb-4">
                    <action.icon className="w-6 h-6 text-indigo-600" />
                    <h3 className="text-lg font-semibold text-gray-900">{action.title}</h3>
                  </div>
                  <p className="text-sm text-gray-600 mb-6">
                    {action.description}
                  </p>
                  <Link href={action.href}>
                    <Button variant="primary" className="w-full">
                      {action.cta}
                      <ArrowRight className="w-4 h-4 ml-2" />
                    </Button>
                  </Link>
                </Card>
              ))}
            </div>
          </div>
        </section>

        <section className="py-16 bg-white">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
              <Card className="p-6 border border-gray-200 h-full flex">
                <div className="space-y-4 flex-1">
                  <div className="flex items-center gap-3 text-indigo-600 font-semibold text-sm uppercase tracking-wide">
                    <BookOpenCheck className="w-5 h-5" />
                    Quick reminders
                  </div>
                  <div className="space-y-3 text-sm text-gray-700">
                    <p>• You can upload PDFs or text directly from Student Hub.</p>
                    <p>• All generation progress now notifies you from anywhere in the app.</p>
                    <p>• Revisit recent quizzes or essays to keep improving your sets.</p>
                  </div>
                </div>
              </Card>
              <Card className="p-6 border border-gray-200 h-full">
                <div className="space-y-4">
                  <h3 className="text-xl font-semibold text-gray-900">
                    Need inspiration?
                  </h3>
                  <p className="text-gray-600">
                    Check the latest release notes or reach out if you want a custom workflow set up for your class.
                  </p>
                  <div className="flex gap-3">
                    <Link href="/student-hub">
                      <Button variant="primary">Open Student Hub</Button>
                    </Link>
                    <Link href="/dashboard">
                      <Button variant="secondary">View Updates</Button>
                    </Link>
                  </div>
                </div>
              </Card>
            </div>
          </div>
        </section>
      </div>
    </Layout>
  );
}

export default function Home() {
  const { isAuthenticated } = useAuth();
  if (isAuthenticated) {
    return <LoggedInHome />;
  }

  const features = [
    {
      icon: GraduationCap,
      title: 'Interactive Quizzes',
      description: 'Generate multiple-choice quizzes in a click. AI feedback pinpoints exactly which concepts need work.',
      bullets: ['Auto-graded with instant concept-level feedback', 'Adaptive difficulty per topic'],
      href: '/quizzes',
      cta: 'Create Quiz',
    },
    {
      icon: BookOpen,
      title: 'Smart Flashcards',
      description: 'Spaced-repetition cards built from your quiz performance—so every session targets your real weak spots.',
      bullets: ['Automatically synced with your quiz results', 'Mobile-friendly and distraction-free'],
      href: '/flashcards',
      cta: 'Create Flashcards',
    },
    {
      icon: FileText,
      title: 'Essay Q&A',
      description: 'Practice long-form answers with model responses and AI-highlighted key points.',
      bullets: ['Structured outlines with bullet breakdowns', 'Detailed AI scoring per answer'],
      href: '/essays',
      cta: 'Create Essays',
    },
    {
      icon: Network,
      title: 'Mind Maps',
      description: 'Visualise connections between concepts with auto-generated mind maps from your notes.',
      bullets: ['Visual concept linkages at a glance', 'Export and share with your study group'],
      href: '/mind-maps',
      cta: 'Generate Mind Map',
    },
  ];

  const steps = [
    {
      number: '1',
      icon: Upload,
      title: 'Upload your material',
      description: 'Drop in any PDF or paste your notes. Progrezz reads and understands your content instantly.',
    },
    {
      number: '2',
      icon: Zap,
      title: 'Generate in seconds',
      description: 'Pick what you need—quizzes, flashcards, essays, or mind maps—and get them in one click.',
    },
    {
      number: '3',
      icon: Brain,
      title: 'Learn from AI feedback',
      description: 'Every attempt is analysed. New content automatically targets the gaps in your knowledge.',
    },
  ];

  const testimonials = [
    {
      text: "I uploaded my biology notes and had 40 quiz questions in under 2 minutes. My exam score went up significantly.",
      name: "Sarah M.",
      role: "Biology student",
      stars: 5,
    },
    {
      text: "The feedback loop is genuinely different. It figured out I kept missing key topics and drilled them until I got it right.",
      name: "Tom K.",
      role: "Pre-med, Year 2",
      stars: 5,
    },
    {
      text: "My study group all upload the same lecture slides and review the AI-generated sets together. Massive time saver.",
      name: "Priya R.",
      role: "Law student",
      stars: 5,
    },
  ];

  return (
    <Layout>
      <div className="min-h-screen bg-white">

        {/* Announcement Banner */}
        <div className="bg-[#2756c7] text-white py-2.5 px-4 text-center text-sm font-medium">
          <span className="opacity-90">New: Mind Maps are now available on all plans.</span>
          <Link href="/mind-maps" className="ml-2 underline underline-offset-2 font-semibold hover:opacity-80 transition-opacity cursor-pointer">
            Try it free →
          </Link>
        </div>

        {/* Hero */}
        <section className="relative bg-white pt-20 pb-24 sm:pt-28 sm:pb-32 overflow-hidden">
          {/* Subtle background blobs */}
          <div className="absolute inset-0 pointer-events-none overflow-hidden" aria-hidden="true">
            <div className="absolute -top-40 -right-40 w-[32rem] h-[32rem] bg-indigo-50 rounded-full opacity-60 blur-3xl" />
            <div className="absolute top-1/2 -left-20 w-72 h-72 bg-indigo-50 rounded-full opacity-40 blur-3xl" />
          </div>

          <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="max-w-3xl mx-auto text-center">
              {/* Badge */}
              <div className="inline-flex items-center gap-2 bg-indigo-50 text-[#2756c7] text-sm font-semibold px-4 py-1.5 rounded-full mb-8 border border-indigo-100">
                <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                AI-powered study assistant
              </div>

              {/* Headline */}
              <h1 className="text-5xl sm:text-6xl lg:text-7xl font-bold text-[#0e1f47] mb-6 leading-[1.08] tracking-tight">
                Turn any PDF into{' '}
                <span className="text-[#2756c7]">exam-ready</span>{' '}
                practice
              </h1>

              {/* Sub-headline */}
              <p className="text-xl sm:text-2xl text-gray-600 mb-10 leading-relaxed max-w-2xl mx-auto">
                Upload once. Get quizzes, flashcards, essays, and mind maps in seconds—with AI feedback that targets exactly what you missed.
              </p>

              {/* CTAs */}
              <div className="flex flex-col sm:flex-row gap-4 justify-center mb-12">
                <Link href="/register">
                  <Button variant="primary" size="lg" className="text-base px-8 py-3.5 font-semibold shadow-lg shadow-indigo-200 hover:shadow-indigo-300 transition-all duration-200">
                    Start for Free
                    <ArrowRight className="ml-2 w-5 h-5" aria-hidden="true" />
                  </Button>
                </Link>
                <Link href="/login">
                  <Button variant="secondary" size="lg" className="text-base px-8 py-3.5 font-semibold">
                    Sign In
                  </Button>
                </Link>
              </div>

              {/* Trust chips */}
              <div className="flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-sm text-gray-500">
                {['No credit card required', 'Ready in 60 seconds', 'Free generations included'].map((item) => (
                  <span key={item} className="flex items-center gap-1.5">
                    <CheckCircle2 className="w-4 h-4 text-[#2756c7] flex-shrink-0" aria-hidden="true" />
                    {item}
                  </span>
                ))}
              </div>
            </div>

            {/* App preview mockup */}
            <div className="mt-20 max-w-4xl mx-auto">
              <div className="bg-white rounded-2xl border border-gray-200 shadow-2xl shadow-gray-200/70 overflow-hidden">
                {/* Browser chrome */}
                <div className="bg-gray-50 border-b border-gray-200 px-4 py-3 flex items-center gap-3">
                  <div className="flex gap-1.5" aria-hidden="true">
                    <div className="w-3 h-3 rounded-full bg-red-400" />
                    <div className="w-3 h-3 rounded-full bg-yellow-400" />
                    <div className="w-3 h-3 rounded-full bg-green-400" />
                  </div>
                  <div className="flex-1 bg-white rounded-md px-3 py-1 text-xs text-gray-400 border border-gray-200 max-w-xs">
                    app.progrezz.com/student-hub
                  </div>
                </div>
                {/* Mockup content */}
                <div className="p-6 bg-gray-50/50">
                  <div className="grid grid-cols-3 gap-4">
                    {/* Sidebar */}
                    <div className="col-span-1 space-y-2">
                      <div className="text-xs font-semibold text-gray-400 uppercase tracking-wider px-1 mb-3">Projects</div>
                      {[
                        { name: 'Biology Notes', emoji: '🧬', count: '5 quizzes', active: true },
                        { name: 'History Essay', emoji: '📜', count: '12 flashcards', active: false },
                        { name: 'Math Revision', emoji: '📐', count: '3 mind maps', active: false },
                      ].map((p) => (
                        <div
                          key={p.name}
                          className={`rounded-lg p-2.5 border cursor-pointer transition-colors ${p.active ? 'bg-indigo-50 border-indigo-200' : 'bg-white border-gray-200 hover:border-indigo-200'}`}
                          aria-hidden="true"
                        >
                          <div className="flex items-center gap-2">
                            <span className="text-base">{p.emoji}</span>
                            <div>
                              <div className="text-xs font-semibold text-[#0e1f47]">{p.name}</div>
                              <div className="text-[11px] text-gray-400">{p.count}</div>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                    {/* Main panel */}
                    <div className="col-span-2 bg-white rounded-xl border border-gray-200 p-4 shadow-sm" aria-hidden="true">
                      <div className="flex items-center justify-between mb-4">
                        <span className="font-semibold text-[#0e1f47] text-sm">Biology Notes — Quiz</span>
                        <span className="text-xs bg-green-100 text-green-700 px-2 py-0.5 rounded-full font-medium">AI Generated</span>
                      </div>
                      <p className="text-sm text-gray-700 font-medium mb-3">Q: What is the primary function of mitochondria?</p>
                      <div className="space-y-2">
                        {[
                          { label: 'A. Energy production via ATP synthesis', correct: true },
                          { label: 'B. Protein synthesis and folding', correct: false },
                          { label: 'C. DNA replication control', correct: false },
                          { label: 'D. Cell membrane regulation', correct: false },
                        ].map((opt) => (
                          <div
                            key={opt.label}
                            className={`text-xs px-3 py-2 rounded-lg border ${opt.correct ? 'bg-green-50 border-green-300 text-green-800 font-semibold' : 'border-gray-200 text-gray-500'}`}
                          >
                            {opt.label}
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Stats bar */}
        <section className="border-y border-gray-100 bg-gray-50 py-10">
          <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="grid grid-cols-3 gap-8 text-center divide-x divide-gray-200">
              {[
                { value: '60s', label: 'From upload to first quiz' },
                { value: '4 tools', label: 'Quiz, Cards, Essays, Mind Maps' },
                { value: '100%', label: 'AI-powered feedback loop' },
              ].map((stat) => (
                <div key={stat.label} className="px-4">
                  <div className="text-3xl sm:text-4xl font-bold text-[#0e1f47] mb-1">{stat.value}</div>
                  <div className="text-sm text-gray-500">{stat.label}</div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Features Grid */}
        <section className="py-24 sm:py-28 bg-white border-b border-gray-100">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="text-center mb-16">
              <p className="text-sm font-semibold text-[#2756c7] uppercase tracking-[0.2em] mb-3">What you get</p>
              <h2 className="text-4xl sm:text-5xl font-bold text-[#0e1f47] mb-5 tracking-tight">
                One upload, four study tools
              </h2>
              <p className="text-lg text-gray-600 max-w-2xl mx-auto">
                Everything you need to go from raw material to true mastery—without switching tabs.
              </p>
            </div>

            <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
              {features.map((f) => (
                <div
                  key={f.title}
                  className="group bg-white border border-gray-200 rounded-2xl p-6 hover:border-[#2756c7]/30 hover:shadow-lg hover:shadow-indigo-50 transition-all duration-200 flex flex-col"
                >
                  <div className="w-12 h-12 bg-indigo-50 rounded-xl flex items-center justify-center mb-5 group-hover:bg-[#2756c7] transition-colors duration-200">
                    <f.icon className="w-6 h-6 text-[#2756c7] group-hover:text-white transition-colors duration-200" aria-hidden="true" />
                  </div>
                  <h3 className="text-lg font-bold text-[#0e1f47] mb-2">{f.title}</h3>
                  <p className="text-sm text-gray-600 leading-relaxed mb-4 flex-1">{f.description}</p>
                  <ul className="space-y-1.5 mb-5">
                    {f.bullets.map((b) => (
                      <li key={b} className="flex items-start gap-2 text-xs text-gray-500">
                        <CheckCircle2 className="w-3.5 h-3.5 text-[#2756c7] flex-shrink-0 mt-0.5" aria-hidden="true" />
                        {b}
                      </li>
                    ))}
                  </ul>
                  <Link href={f.href} className="mt-auto">
                    <Button
                      variant="outline"
                      size="sm"
                      className="w-full group-hover:bg-[#2756c7] group-hover:text-white group-hover:border-[#2756c7] transition-all duration-200 cursor-pointer"
                    >
                      {f.cta}
                      <ArrowRight className="ml-1.5 w-3.5 h-3.5" aria-hidden="true" />
                    </Button>
                  </Link>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* How It Works / Feedback Loop */}
        <section className="py-24 sm:py-28 bg-gradient-to-b from-indigo-50/50 via-white to-white border-b border-gray-100">
          <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="text-center mb-16">
              <p className="text-sm font-semibold text-[#2756c7] uppercase tracking-[0.2em] mb-3">The feedback loop</p>
              <h2 className="text-4xl sm:text-5xl font-bold text-[#0e1f47] mb-5 tracking-tight">
                Every session makes the next one smarter
              </h2>
              <p className="text-lg text-gray-600 max-w-2xl mx-auto">
                Most study tools show you content. Progrezz learns what you don't know and automatically creates new content to close the gap.
              </p>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              {steps.map((step, index) => (
                <div
                  key={step.number}
                  className="relative bg-white border border-gray-200 rounded-2xl p-8 hover:border-[#2756c7]/30 hover:shadow-lg hover:shadow-indigo-50 transition-all duration-200 text-center"
                >
                  {/* Step number badge */}
                  <div className="inline-flex items-center justify-center w-7 h-7 rounded-full bg-[#2756c7] text-white text-xs font-bold mb-5">
                    {step.number}
                  </div>
                  <div className="w-16 h-16 bg-indigo-50 rounded-2xl flex items-center justify-center mx-auto mb-5">
                    <step.icon className="w-8 h-8 text-[#2756c7]" aria-hidden="true" />
                  </div>
                  <h3 className="text-xl font-bold text-[#0e1f47] mb-3">{step.title}</h3>
                  <p className="text-gray-600 leading-relaxed text-sm">{step.description}</p>
                  {/* Arrow between cards on large screens */}
                  {index < steps.length - 1 && (
                    <div className="hidden lg:block absolute -right-4 top-1/2 -translate-y-1/2 z-10 bg-white border border-gray-200 rounded-full p-1 shadow-sm">
                      <ArrowRight className="w-4 h-4 text-[#2756c7]" aria-hidden="true" />
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Student Hub */}
        <section className="py-24 sm:py-28 bg-white border-b border-gray-100">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 items-center">
              <div>
                <p className="text-sm font-semibold text-[#2756c7] uppercase tracking-[0.2em] mb-3">Student Hub</p>
                <h2 className="text-4xl font-bold text-[#0e1f47] mb-5 leading-tight tracking-tight">
                  All your study materials in one workspace
                </h2>
                <p className="text-lg text-gray-600 mb-8 leading-relaxed">
                  Organise PDFs into projects, launch any generator, and review all your outputs—without leaving your workspace.
                </p>
                <ul className="space-y-4 mb-8">
                  {[
                    'Inline PDF viewer — read and generate side by side',
                    'AI chat — ask questions directly about your documents',
                    'Version history — track every generation over time',
                    'One-click regeneration with updated AI feedback',
                  ].map((item) => (
                    <li key={item} className="flex items-start gap-3">
                      <CheckCircle2 className="w-5 h-5 text-[#2756c7] flex-shrink-0 mt-0.5" aria-hidden="true" />
                      <span className="text-gray-700">{item}</span>
                    </li>
                  ))}
                </ul>
                <Link href="/student-hub">
                  <Button variant="primary" size="lg" className="shadow-md shadow-indigo-200 hover:shadow-indigo-300 transition-all duration-200 cursor-pointer">
                    Explore Student Hub
                    <ArrowRight className="ml-2 w-5 h-5" aria-hidden="true" />
                  </Button>
                </Link>
              </div>

              {/* Mockup card */}
              <div className="relative">
                <div className="absolute inset-0 bg-indigo-50 rounded-3xl -m-4 opacity-60" aria-hidden="true" />
                <div className="relative bg-white rounded-2xl shadow-xl border border-gray-200 p-6">
                  <div className="flex items-center justify-between mb-5">
                    <span className="font-bold text-[#0e1f47]">My Projects</span>
                    <span className="text-xs text-gray-400">3 active</span>
                  </div>
                  <div className="space-y-3">
                    <div className="flex items-center gap-4 p-3.5 rounded-xl border bg-indigo-50 border-indigo-100">
                      <div className="w-9 h-9 bg-indigo-100 rounded-lg flex items-center justify-center flex-shrink-0">
                        <FolderOpen className="w-5 h-5 text-[#2756c7]" aria-hidden="true" />
                      </div>
                      <div>
                        <div className="font-semibold text-[#0e1f47] text-sm">Biology Notes</div>
                        <div className="text-xs text-gray-500 mt-0.5">3 PDFs · 5 Quizzes · 20 Flashcards</div>
                      </div>
                    </div>
                    <div className="flex items-center gap-4 p-3.5 rounded-xl border bg-gray-50 border-gray-200">
                      <div className="w-9 h-9 bg-gray-100 rounded-lg flex items-center justify-center flex-shrink-0">
                        <BookOpen className="w-5 h-5 text-[#1e439d]" aria-hidden="true" />
                      </div>
                      <div>
                        <div className="font-semibold text-[#0e1f47] text-sm">History Essay Project</div>
                        <div className="text-xs text-gray-500 mt-0.5">2 PDFs · 8 Flashcards · 2 Essays</div>
                      </div>
                    </div>
                    <div className="flex items-center gap-4 p-3.5 rounded-xl border bg-gray-50 border-gray-200">
                      <div className="w-9 h-9 bg-gray-100 rounded-lg flex items-center justify-center flex-shrink-0">
                        <FileText className="w-5 h-5 text-[#163172]" aria-hidden="true" />
                      </div>
                      <div>
                        <div className="font-semibold text-[#0e1f47] text-sm">Maths Revision Pack</div>
                        <div className="text-xs text-gray-500 mt-0.5">4 PDFs · 12 Quizzes · 3 Mind Maps</div>
                      </div>
                    </div>
                  </div>
                  <div className="mt-4 pt-4 border-t border-gray-100 flex items-center justify-between text-xs text-gray-400">
                    <span>Last active: 2 mins ago</span>
                    <span className="flex items-center gap-1.5 text-green-600 font-medium">
                      <span className="w-1.5 h-1.5 bg-green-500 rounded-full" aria-hidden="true" />
                      Live sync
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Testimonials */}
        <section className="py-24 sm:py-28 bg-gray-50 border-b border-gray-100">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="text-center mb-14">
              <p className="text-sm font-semibold text-[#2756c7] uppercase tracking-[0.2em] mb-3">What students say</p>
              <h2 className="text-4xl font-bold text-[#0e1f47] tracking-tight">
                Built for students who want results
              </h2>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {testimonials.map((t) => (
                <div
                  key={t.name}
                  className="bg-white rounded-2xl border border-gray-200 p-6 shadow-sm hover:shadow-md transition-shadow duration-200 flex flex-col"
                >
                  <div className="flex gap-0.5 mb-4" aria-label={`${t.stars} out of 5 stars`}>
                    {Array.from({ length: t.stars }).map((_, i) => (
                      <Star key={i} className="w-4 h-4 text-yellow-400 fill-yellow-400" aria-hidden="true" />
                    ))}
                  </div>
                  <p className="text-gray-700 leading-relaxed mb-6 text-sm flex-1">"{t.text}"</p>
                  <div className="flex items-center gap-3">
                    <div className="w-9 h-9 rounded-full bg-indigo-100 flex items-center justify-center text-[#2756c7] font-bold text-sm flex-shrink-0" aria-hidden="true">
                      {t.name[0]}
                    </div>
                    <div>
                      <div className="font-semibold text-[#0e1f47] text-sm">{t.name}</div>
                      <div className="text-xs text-gray-400">{t.role}</div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Final CTA */}
        <section className="py-24 sm:py-28 bg-[#0e1f47] relative overflow-hidden">
          <div className="absolute inset-0 pointer-events-none" aria-hidden="true">
            <div className="absolute top-0 left-1/4 w-96 h-96 bg-[#2756c7]/25 rounded-full blur-3xl" />
            <div className="absolute bottom-0 right-1/4 w-96 h-96 bg-[#163172]/50 rounded-full blur-3xl" />
          </div>
          <div className="relative max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
            <h2 className="text-4xl sm:text-5xl font-bold text-white mb-6 tracking-tight leading-tight">
              Ready to study smarter?
            </h2>
            <p className="text-xl text-indigo-200 mb-10 max-w-2xl mx-auto leading-relaxed">
              Join students who turned passive reading into active learning—with AI that keeps getting smarter as you study.
            </p>
            <div className="flex flex-col sm:flex-row gap-4 justify-center mb-8">
              <Link href="/register">
                <Button
                  variant="secondary"
                  size="lg"
                  className="text-base px-10 py-3.5 bg-white text-[#163172] hover:bg-gray-50 font-semibold shadow-xl shadow-black/20 transition-all duration-200 cursor-pointer"
                >
                  Get Started — It's Free
                  <ArrowRight className="ml-2 w-5 h-5" aria-hidden="true" />
                </Button>
              </Link>
              <Link href="/login">
                <Button
                  variant="outline"
                  size="lg"
                  className="text-base px-10 py-3.5 border-2 border-white/30 text-white hover:bg-white/10 font-semibold transition-all duration-200 cursor-pointer"
                >
                  Sign In
                </Button>
              </Link>
            </div>
            <p className="text-sm text-indigo-300/70">No credit card required · Free generations included · Cancel anytime</p>
          </div>
        </section>

      </div>
    </Layout>
  );
}
