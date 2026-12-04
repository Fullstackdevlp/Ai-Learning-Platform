
'use client';

import { useEffect, useRef, useState } from 'react';
import {
  ArrowUp,
  BookOpen,
  BrainCircuit,
  CheckCircle2,
  FileText,
  FileVideo,
  GraduationCap,
  Library,
  MessageCircle,
  Plus,
  Search,
  Sparkles,
  UploadCloud,
  Video,
  Trash2,
  X,
  Play,
  AlertCircle,
} from 'lucide-react';

const API =
  process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';

type Material = {
  id: string;
  name: string;
  type: string;
  mime_type?: string;
  status: string;
  created_at?: string;
};

type Source = {
  materialName: string;
  chunkText: string;
  timestampStart?: number;
  timestampEnd?: number;
  similarity?: number;
};

type Message = {
  role: 'assistant' | 'user';
  content: string;
  sources?: Source[];
};

const starterQuestions = [
  'Summarise the main ideas in this lesson',
  'Explain this topic in simple words',
  'Create 5 revision questions from the materials',
];

function isMaterialReady(status: string) {
  return status?.trim().toLowerCase() === 'ready';
}

export default function Home() {
  const [materials, setMaterials] = useState<Material[]>([]);

  const [messages, setMessages] = useState<Message[]>([
    {
      role: 'assistant',
      content:
        "Hey there! I'm your AI study partner. Ask me anything about your uploaded lessons, and I'll find the relevant explanation from your course materials.",
    },
  ]);

  const [question, setQuestion] = useState('');
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const [active, setActive] = useState('All materials');
  const [search, setSearch] = useState('');
  const [notice, setNotice] = useState('');
  const [materialToDelete, setMaterialToDelete] =
    useState<Material | null>(null);

  const [videoErrors, setVideoErrors] = useState<
    Record<string, boolean>
  >({});

  const fileRef = useRef<HTMLInputElement>(null);
  const bottomRef = useRef<HTMLDivElement>(null);

  // LOAD MATERIALS
  async function refresh() {
    try {
      const response = await fetch(`${API}/api/materials`);

      if (!response.ok) {
        throw new Error('Failed to load materials');
      }

      const data = await response.json();
      setMaterials(data);
    } catch (error) {
      console.error('Materials loading error:', error);
    }
  }

  useEffect(() => {
    refresh();
  }, []);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({
      behavior: 'smooth',
    });
  }, [messages, busy]);

  // UPLOAD MATERIALS
  async function upload(files: FileList | null) {
    if (!files?.length) return;

    setUploading(true);
    setNotice('');

    try {
      for (const file of Array.from(files)) {
        const form = new FormData();
        form.append('file', file);

        const response = await fetch(
          `${API}/api/materials/upload`,
          {
            method: 'POST',
            body: form,
          }
        );

        const data = await response.json();

        if (!response.ok) {
          throw new Error(data.error || 'Upload failed');
        }

        setNotice(`${file.name} uploaded successfully.`);
      }

      await refresh();
    } catch (error) {
      setNotice(
        error instanceof Error
          ? error.message
          : 'Upload failed'
      );

      await refresh();
    } finally {
      setUploading(false);

      if (fileRef.current) {
        fileRef.current.value = '';
      }
    }
  }

  // OPEN DELETE CONFIRMATION
  function openDeleteConfirmation(material: Material) {
    setMaterialToDelete(material);
  }

  // CLOSE DELETE CONFIRMATION
  function closeDeleteConfirmation() {
    if (deletingId) return;
    setMaterialToDelete(null);
  }

  // DELETE MATERIAL
  async function confirmDeleteMaterial() {
    if (!materialToDelete || deletingId) return;

    const material = materialToDelete;

    setDeletingId(material.id);
    setNotice('');

    try {
      const response = await fetch(
        `${API}/api/materials/${encodeURIComponent(material.id)}`,
        {
          method: 'DELETE',
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.error || 'Failed to delete material'
        );
      }

      setMaterials((current) =>
        current.filter((item) => item.id !== material.id)
      );

      setVideoErrors((current) => {
        const updated = { ...current };
        delete updated[material.id];
        return updated;
      });

      setMaterialToDelete(null);
      setNotice(`${material.name} deleted successfully.`);
    } catch (error) {
      setNotice(
        error instanceof Error
          ? error.message
          : 'Failed to delete material'
      );

      await refresh();
    } finally {
      setDeletingId(null);
    }
  }

  // ASK AI
  async function ask(q = question) {
    if (!q.trim() || busy) return;

    setMessages((current) => [
      ...current,
      {
        role: 'user',
        content: q,
      },
    ]);

    setQuestion('');
    setBusy(true);

    try {
      const response = await fetch(`${API}/api/chat`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          question: q,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.error || 'Could not get an answer'
        );
      }

      setMessages((current) => [
        ...current,
        {
          role: 'assistant',
          content: data.answer,
          sources: data.sources || [],
        },
      ]);
    } catch (error) {
      setMessages((current) => [
        ...current,
        {
          role: 'assistant',
          content:
            error instanceof Error
              ? error.message
              : 'Something went wrong. Check that the backend is running.',
        },
      ]);
    } finally {
      setBusy(false);
    }
  }

  // FILTER MATERIALS
  const filtered = materials.filter(
    (material) =>
      (active === 'All materials' ||
        (active === 'Videos' && material.type === 'video') ||
        (active === 'Documents' && material.type === 'document')) &&
      material.name.toLowerCase().includes(search.toLowerCase())
  );

  const videoMaterials = filtered.filter(
    (material) => material.type === 'video'
  );

  const documentMaterials = filtered.filter(
    (material) => material.type === 'document'
  );

  // LIBRARY CONTENT
  function LibraryContent() {
    return (
      <>
        <div className="mb-5">
          <div className="text-sm font-semibold">
            Learning library
          </div>

          <div className="mt-1 text-xs text-slate-500">
            {materials.length} materials uploaded
          </div>
        </div>

        {/* UPLOAD AREA */}
        <button
          onClick={() => fileRef.current?.click()}
          disabled={uploading}
          className="mb-5 flex w-full flex-col items-center rounded-2xl border border-dashed border-violet-400/30 bg-violet-500/[.06] px-4 py-6 text-center hover:bg-violet-500/10 disabled:opacity-50"
        >
          <div className="mb-3 grid h-10 w-10 place-items-center rounded-xl bg-violet-500/15 text-violet-300">
            {uploading ? (
              <span className="animate-pulse">...</span>
            ) : (
              <UploadCloud size={20} />
            )}
          </div>

          <div className="text-xs font-semibold">
            {uploading ? 'Uploading materials...' : 'Upload materials'}
          </div>

          <div className="mt-1 text-[10px] text-slate-500">
            PDF, DOCX, TXT, MP4, MOV, WEBM
          </div>
        </button>

        {notice && (
          <div className="mb-4 break-words rounded-xl border border-cyan-400/15 bg-cyan-400/[.06] p-3 text-xs text-cyan-200">
            {notice}
          </div>
        )}

        {/* SEARCH */}
        <div className="relative mb-3">
          <Search
            size={14}
            className="absolute left-3 top-3 text-slate-500"
          />

          <input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search materials..."
            className="w-full rounded-xl border border-white/10 bg-white/[.03] py-2.5 pl-9 pr-3 text-xs outline-none placeholder:text-slate-600 focus:border-violet-400/40"
          />
        </div>

        {/* FILTERS */}
        <div className="mb-3 grid grid-cols-3 gap-1 rounded-xl bg-white/[.04] p-1">
          {['All materials', 'Videos', 'Documents'].map((value) => (
            <button
              key={value}
              onClick={() => setActive(value)}
              className={`rounded-lg px-1 py-2 text-[10px] transition ${
                active === value
                  ? 'bg-violet-500/20 text-violet-200'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              {value === 'All materials' ? 'All' : value}
            </button>
          ))}
        </div>

        {/* MATERIAL LIST */}
        <div className="space-y-2">
          {filtered.map((material) => (
            <div
              key={material.id}
              className="flex min-w-0 items-center gap-3 rounded-xl border border-white/[.06] bg-white/[.02] p-3"
            >
              <div
                className={`grid h-9 w-9 shrink-0 place-items-center rounded-lg ${
                  material.type === 'video'
                    ? 'bg-rose-400/10 text-rose-300'
                    : 'bg-cyan-400/10 text-cyan-300'
                }`}
              >
                {material.type === 'video' ? (
                  <FileVideo size={17} />
                ) : (
                  <FileText size={17} />
                )}
              </div>

              <div className="min-w-0 flex-1">
                <div className="truncate text-xs font-medium text-slate-200">
                  {material.name}
                </div>

                <div className="mt-1 text-[10px] text-slate-500">
                  {material.status || 'Uploaded'}
                </div>
              </div>

              <button
                onClick={() => openDeleteConfirmation(material)}
                disabled={deletingId === material.id}
                title="Delete material"
                aria-label={`Delete ${material.name}`}
                className="grid h-9 w-9 shrink-0 place-items-center rounded-lg text-slate-500 transition hover:bg-red-500/10 hover:text-red-400 disabled:opacity-40"
              >
                <Trash2 size={16} />
              </button>
            </div>
          ))}

          {!filtered.length && (
            <div className="rounded-xl border border-white/[.06] p-4 text-center text-xs leading-5 text-slate-500">
              No materials found. Upload a video or document to start learning.
            </div>
          )}
        </div>

        {/* STUDY TIP */}
        <div className="mt-8 rounded-2xl border border-white/[.07] p-4">
          <div className="flex items-center gap-2 text-xs font-semibold">
            <Sparkles size={15} className="text-amber-300" />
            Study tip
          </div>

          <p className="mt-2 text-xs leading-5 text-slate-500">
            Try asking the AI to compare two concepts from your lecture or create a quick quiz to test your understanding.
          </p>
        </div>
      </>
    );
  }

  return (
    <main className="min-h-[100dvh] overflow-x-hidden bg-[#090d18] text-white">
      <div className="pointer-events-none fixed inset-0 grid-bg opacity-40" />

      <div className="relative mx-auto flex min-h-[100dvh] max-w-[1600px] flex-col lg:flex-row">

        {/* SIDEBAR */}
        <aside className="w-full shrink-0 border-b border-white/[.07] bg-[#0b1120]/90 p-4 lg:flex lg:w-[230px] lg:flex-col lg:border-b-0 lg:border-r lg:p-5">

          <div className="mb-5 flex items-center gap-3 lg:mb-10">
            <div className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-gradient-to-br from-violet-500 to-cyan-400">
              <BrainCircuit size={22} />
            </div>

            <div>
              <div className="text-lg font-bold tracking-tight">
                learnflow<span className="text-cyan-300">.ai</span>
              </div>

              <div className="text-[10px] uppercase tracking-[.22em] text-slate-500">
                your AI study space
              </div>
            </div>
          </div>

          <div className="mb-2 px-3 text-[10px] font-semibold uppercase tracking-[.2em] text-slate-500">
            Workspace
          </div>

          <button className="mb-2 flex w-full items-center gap-3 rounded-xl bg-violet-500/15 px-3 py-3 text-left text-sm font-medium text-violet-200">
            <MessageCircle size={17} />
            AI Study Chat
          </button>

          <button
            onClick={() =>
              document.getElementById('learning-library')?.scrollIntoView({
                behavior: 'smooth',
              })
            }
            className="mb-4 flex w-full items-center gap-3 rounded-xl px-3 py-3 text-left text-sm text-slate-400 hover:bg-white/5"
          >
            <Library size={17} />
            My library
          </button>

          <div className="mb-3 px-3 text-[10px] font-semibold uppercase tracking-[.2em] text-slate-500">
            Your materials
          </div>

          {['All materials', 'Videos', 'Documents'].map((value, index) => (
            <button
              key={value}
              onClick={() => {
                setActive(value);
                document.getElementById('learning-materials')?.scrollIntoView({
                  behavior: 'smooth',
                });
              }}
              className={`mb-1 flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm ${
                active === value
                  ? 'bg-white/[.07] text-white'
                  : 'text-slate-400 hover:bg-white/5'
              }`}
            >
              {index === 0 ? (
                <Library size={16} />
              ) : index === 1 ? (
                <Video size={16} />
              ) : (
                <FileText size={16} />
              )}

              {value}
            </button>
          ))}

          <div className="mt-5 rounded-2xl border border-violet-400/15 bg-gradient-to-br from-violet-500/15 to-cyan-500/5 p-4 lg:mt-auto">
            <Sparkles className="mb-3 text-violet-300" size={20} />

            <div className="text-sm font-semibold">
              Learn beyond the lesson
            </div>

            <p className="mt-1 text-xs leading-5 text-slate-400">
              Ask questions, explore ideas and revise with your own course content.
            </p>
          </div>

          <div className="mt-5 flex items-center gap-3 border-t border-white/[.07] pt-5">
            <div className="grid h-9 w-9 place-items-center rounded-full bg-slate-800">
              <GraduationCap size={18} />
            </div>

            <div>
              <div className="text-sm font-medium">
                Student workspace
              </div>

              <div className="text-xs text-slate-500">
                Personal learning
              </div>
            </div>
          </div>
        </aside>

        {/* MAIN CONTENT */}
        <section className="flex min-w-0 flex-1 flex-col">

          {/* HEADER */}
          <header className="sticky top-0 z-20 flex h-[66px] shrink-0 items-center justify-between border-b border-white/[.07] bg-[#090d18]/95 px-3 backdrop-blur-xl sm:h-[76px] sm:px-5 md:px-8">

            <div className="min-w-0">
              <div className="truncate text-sm font-semibold">
                AI Study Chat
              </div>

              <div className="hidden text-xs text-slate-500 sm:block">
                Your materials. One curious mind.
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-2">
              <span className="hidden items-center gap-2 rounded-full border border-emerald-400/15 bg-emerald-400/[.07] px-3 py-1.5 text-xs text-emerald-300 md:flex">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                AI tutor ready
              </span>

              <button
                onClick={() => fileRef.current?.click()}
                disabled={uploading}
                className="flex items-center gap-2 rounded-xl bg-white px-3 py-2.5 text-xs font-semibold text-slate-900 hover:bg-slate-200 disabled:opacity-50"
              >
                <Plus size={15} />
                <span className="hidden sm:inline">Add materials</span>
                <span className="sm:hidden">Add</span>
              </button>
            </div>
          </header>

          {/* CHAT AND LIBRARY */}
          <div className="grid min-w-0 flex-1 grid-cols-1 xl:grid-cols-[minmax(0,1fr)_320px]">

            {/* CHAT AREA */}
            <div className="flex min-h-[600px] min-w-0 flex-col">
              <div className="mx-auto flex w-full max-w-[850px] flex-1 flex-col px-3 pb-4 pt-6 sm:px-5 sm:pt-8 md:px-8">

                <div className="mb-6 sm:mb-7">
                  <div className="mb-3 inline-flex max-w-full items-center gap-2 rounded-full border border-violet-400/20 bg-violet-400/[.08] px-3 py-1.5 text-[9px] font-medium text-violet-200 sm:text-[11px]">
                    <Sparkles size={13} className="shrink-0" />
                    YOUR PERSONAL AI LEARNING COMPANION
                  </div>

                  <h1 className="text-2xl font-semibold leading-tight tracking-tight sm:text-3xl md:text-[38px]">
                    Learn anything.{' '}
                    <span className="bg-gradient-to-r from-violet-300 to-cyan-300 bg-clip-text text-transparent">
                      Understand everything.
                    </span>
                  </h1>

                  <p className="mt-3 max-w-xl text-xs leading-6 text-slate-400 sm:text-sm">
                    Ask questions about your lecture videos and documents. Get answers grounded in the content you're studying.
                  </p>
                </div>

                {/* CENTER LEARNING MATERIALS */}
                <section
                  id="learning-materials"
                  className="mb-8 scroll-mt-24"
                >
                  <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h2 className="text-base font-semibold">
                        Your learning materials
                      </h2>

                      <p className="mt-1 text-xs text-slate-500">
                        Watch your uploaded lessons and access your documents here.
                      </p>
                    </div>

                    <span className="rounded-full border border-white/10 bg-white/[.04] px-3 py-1.5 text-[10px] text-slate-400">
                      {filtered.length} materials
                    </span>
                  </div>

                  {!filtered.length ? (
                    <div className="rounded-2xl border border-dashed border-white/10 bg-white/[.02] px-5 py-8 text-center">
                      <div className="mx-auto mb-3 grid h-12 w-12 place-items-center rounded-2xl bg-violet-500/10 text-violet-300">
                        <UploadCloud size={22} />
                      </div>

                      <h3 className="text-sm font-medium text-slate-200">
                        Your learning space is empty
                      </h3>

                      <p className="mx-auto mt-2 max-w-sm text-xs leading-5 text-slate-500">
                        Upload a video or document. Your uploaded materials will appear here.
                      </p>

                      <button
                        onClick={() => fileRef.current?.click()}
                        disabled={uploading}
                        className="mt-4 inline-flex items-center gap-2 rounded-xl bg-violet-500 px-4 py-2.5 text-xs font-semibold text-white hover:bg-violet-400 disabled:opacity-50"
                      >
                        <Plus size={15} />
                        Upload materials
                      </button>
                    </div>
                  ) : (
                    <div className="space-y-6">

                      {/* VIDEO SECTION */}
                      {videoMaterials.length > 0 && (
                        <div>
                          <div className="mb-3 flex items-center gap-2">
                            <div className="grid h-7 w-7 place-items-center rounded-lg bg-rose-400/10 text-rose-300">
                              <Video size={15} />
                            </div>

                            <h3 className="text-sm font-semibold text-slate-200">
                              Video lessons
                            </h3>

                            <span className="text-[10px] text-slate-500">
                              {videoMaterials.length}
                            </span>
                          </div>

                          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                            {videoMaterials.map((material) => {
                              const ready = isMaterialReady(material.status);
                              const videoUrl =
                                `${API}/api/materials/${encodeURIComponent(material.id)}/file`;

                              return (
                                <article
                                  key={material.id}
                                  className="min-w-0 overflow-hidden rounded-2xl border border-white/[.08] bg-[#101827] shadow-lg shadow-black/10"
                                >
                                  <div className="relative aspect-video bg-black">
                                    {ready && !videoErrors[material.id] ? (
                                      <video
                                        key={material.id}
                                        controls
                                        preload="metadata"
                                        playsInline
                                        className="h-full w-full object-contain"
                                        onError={() =>
                                          setVideoErrors((current) => ({
                                            ...current,
                                            [material.id]: true,
                                          }))
                                        }
                                        onLoadedData={() =>
                                          setVideoErrors((current) => ({
                                            ...current,
                                            [material.id]: false,
                                          }))
                                        }
                                      >
                                        <source
                                          src={videoUrl}
                                          type={material.mime_type || 'video/mp4'}
                                        />
                                        Your browser does not support video playback.
                                      </video>
                                    ) : (
                                      <div className="flex h-full flex-col items-center justify-center gap-3 px-4 text-center">
                                        {videoErrors[material.id] ? (
                                          <>
                                            <AlertCircle
                                              size={30}
                                              className="text-rose-300"
                                            />
                                            <span className="text-xs text-rose-200">
                                              Unable to play this video.
                                            </span>
                                            <button
                                              onClick={() =>
                                                setVideoErrors((current) => ({
                                                  ...current,
                                                  [material.id]: false,
                                                }))
                                              }
                                              className="rounded-lg bg-white/10 px-3 py-2 text-[10px] text-white hover:bg-white/20"
                                            >
                                              Try again
                                            </button>
                                          </>
                                        ) : (
                                          <>
                                            <FileVideo
                                              size={30}
                                              className="text-rose-300"
                                            />
                                            <span className="text-xs text-slate-400">
                                              {material.status?.toLowerCase() === 'processing'
                                                ? 'Processing video...'
                                                : `Video status: ${material.status}`}
                                            </span>
                                          </>
                                        )}
                                      </div>
                                    )}
                                  </div>

                                  <div className="flex min-w-0 items-center gap-3 p-3">
                                    <div className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-rose-400/10 text-rose-300">
                                      <Play size={17} />
                                    </div>

                                    <div className="min-w-0 flex-1">
                                      <h3
                                        title={material.name}
                                        className="truncate text-xs font-semibold text-slate-200"
                                      >
                                        {material.name}
                                      </h3>

                                      <p className="mt-1 text-[10px] text-slate-500">
                                        Video lesson · {material.status}
                                      </p>
                                    </div>

                                    <button
                                      onClick={() => openDeleteConfirmation(material)}
                                      title="Delete video"
                                      aria-label={`Delete ${material.name}`}
                                      className="grid h-9 w-9 shrink-0 place-items-center rounded-lg text-slate-500 hover:bg-red-500/10 hover:text-red-400"
                                    >
                                      <Trash2 size={15} />
                                    </button>
                                  </div>
                                </article>
                              );
                            })}
                          </div>
                        </div>
                      )}

                      {/* DOCUMENT SECTION */}
                      {documentMaterials.length > 0 && (
                        <div>
                          <div className="mb-3 flex items-center gap-2">
                            <div className="grid h-7 w-7 place-items-center rounded-lg bg-cyan-400/10 text-cyan-300">
                              <FileText size={15} />
                            </div>

                            <h3 className="text-sm font-semibold text-slate-200">
                              Documents
                            </h3>

                            <span className="text-[10px] text-slate-500">
                              {documentMaterials.length}
                            </span>
                          </div>

                          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                            {documentMaterials.map((material) => (
                              <article
                                key={material.id}
                                className="group flex min-w-0 items-center gap-3 rounded-2xl border border-white/[.08] bg-[#101827] p-4 transition hover:border-cyan-400/20 hover:bg-[#131e30]"
                              >
                                <div className="grid h-12 w-12 shrink-0 place-items-center rounded-xl border border-cyan-400/10 bg-cyan-400/[.08] text-cyan-300">
                                  <FileText size={23} />
                                </div>

                                <div className="min-w-0 flex-1">
                                  <h3
                                    title={material.name}
                                    className="break-words text-xs font-semibold leading-5 text-slate-200"
                                  >
                                    {material.name}
                                  </h3>

                                  <div className="mt-2 flex flex-wrap items-center gap-2">
                                    <span className="rounded-full bg-white/[.05] px-2 py-1 text-[9px] text-slate-400">
                                      {isMaterialReady(material.status)
                                        ? 'Ready to study'
                                        : material.status}
                                    </span>

                                    <span className="text-[9px] text-slate-600">
                                      Document
                                    </span>
                                  </div>
                                </div>

                                <button
                                  onClick={() => openDeleteConfirmation(material)}
                                  title="Delete document"
                                  aria-label={`Delete ${material.name}`}
                                  className="grid h-9 w-9 shrink-0 place-items-center rounded-lg text-slate-500 transition hover:bg-red-500/10 hover:text-red-400"
                                >
                                  <Trash2 size={15} />
                                </button>
                              </article>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </section>

                {/* STARTER QUESTIONS */}
                {messages.length === 1 && (
                  <div className="mb-6">
                    <h2 className="mb-3 text-xs font-semibold text-slate-400">
                      Try asking
                    </h2>

                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
                      {starterQuestions.map((value, index) => (
                        <button
                          key={value}
                          onClick={() => ask(value)}
                          className="panel rounded-2xl p-3 text-left transition hover:border-violet-400/30 sm:p-4"
                        >
                          <div className="mb-2 grid h-8 w-8 place-items-center rounded-xl bg-violet-500/15 text-violet-300 sm:mb-3">
                            {index === 0 ? (
                              <BookOpen size={16} />
                            ) : index === 1 ? (
                              <Sparkles size={16} />
                            ) : (
                              <CheckCircle2 size={16} />
                            )}
                          </div>

                          <div className="text-xs leading-5 text-slate-300">
                            {value}
                          </div>
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {/* CHAT MESSAGES */}
                <div className="flex-1 space-y-5">
                  {messages.map((message, index) => (
                    <div
                      key={index}
                      className={`flex min-w-0 gap-2 sm:gap-3 ${
                        message.role === 'user' ? 'justify-end' : ''
                      }`}
                    >
                      {message.role === 'assistant' && (
                        <div className="grid h-8 w-8 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-violet-500 to-cyan-500">
                          <BrainCircuit size={16} />
                        </div>
                      )}

                      <div
                        className={`min-w-0 max-w-[90%] rounded-2xl px-3 py-3 sm:max-w-[88%] sm:px-4 ${
                          message.role === 'assistant'
                            ? 'panel'
                            : 'bg-violet-600/90'
                        }`}
                      >
                        <div className="whitespace-pre-wrap break-words text-xs leading-6 text-slate-100 sm:text-sm">
                          {message.content}
                        </div>

                        {!!message.sources?.length && (
                          <div className="mt-4 border-t border-white/10 pt-3">
                            <div className="mb-2 text-[10px] font-semibold uppercase tracking-widest text-slate-500">
                              Sources from your materials
                            </div>

                            {message.sources.map((source, sourceIndex) => (
                              <div
                                key={sourceIndex}
                                className="mb-2 flex min-w-0 items-start gap-2 text-xs text-slate-300"
                              >
                                <FileText
                                  size={14}
                                  className="mt-0.5 shrink-0 text-cyan-300"
                                />

                                <div className="min-w-0">
                                  <span className="break-words font-medium">
                                    {source.materialName}
                                  </span>

                                  {typeof source.timestampStart === 'number' && (
                                    <span className="ml-2 text-cyan-300">
                                      at{' '}
                                      {Math.floor(source.timestampStart / 60)}
                                      :
                                      {String(
                                        Math.floor(source.timestampStart % 60)
                                      ).padStart(2, '0')}
                                    </span>
                                  )}

                                  <p className="mt-1 line-clamp-2 break-words text-slate-500">
                                    {source.chunkText}
                                  </p>
                                </div>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>

                      {message.role === 'user' && (
                        <div className="grid h-8 w-8 shrink-0 place-items-center rounded-xl bg-slate-700">
                          <GraduationCap size={16} />
                        </div>
                      )}
                    </div>
                  ))}

                  {busy && (
                    <div className="flex gap-3">
                      <div className="grid h-8 w-8 shrink-0 place-items-center rounded-xl bg-violet-500">
                        <BrainCircuit size={16} />
                      </div>

                      <div className="panel rounded-2xl px-4 py-3 text-xs text-slate-400 sm:text-sm">
                        Searching your learning materials
                        <span className="animate-pulse">...</span>
                      </div>
                    </div>
                  )}

                  <div ref={bottomRef} />
                </div>

                {/* CHAT INPUT */}
                <div className="panel mt-6 rounded-2xl p-2 shadow-2xl shadow-black/20">
                  <textarea
                    value={question}
                    onChange={(event) => setQuestion(event.target.value)}
                    onKeyDown={(event) => {
                      if (
                        event.key === 'Enter' &&
                        !event.shiftKey
                      ) {
                        event.preventDefault();
                        ask();
                      }
                    }}
                    placeholder="Ask anything about your videos and documents..."
                    rows={2}
                    className="w-full resize-none bg-transparent px-3 py-2 text-xs text-white outline-none placeholder:text-slate-500 sm:text-sm"
                  />

                  <div className="flex flex-wrap items-center justify-between gap-2 px-2 pb-1">
                    <span className="text-[9px] text-slate-500 sm:text-[11px]">
                      Answers are based on your uploaded materials
                    </span>

                    <button
                      disabled={!question.trim() || busy}
                      onClick={() => ask()}
                      className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-violet-500 text-white transition hover:bg-violet-400 disabled:opacity-40"
                    >
                      <ArrowUp size={18} />
                    </button>
                  </div>
                </div>

                <p className="mt-3 text-center text-[9px] text-slate-600 sm:text-[10px]">
                  AI can make mistakes. Check important information against the original lesson.
                </p>
              </div>
            </div>

            {/* LEARNING LIBRARY */}
            <aside
              id="learning-library"
              className="min-w-0 border-t border-white/[.07] bg-[#0b1120]/40 p-4 sm:p-5 xl:border-l xl:border-t-0"
            >
              <LibraryContent />
            </aside>
          </div>
        </section>
      </div>

      {/* DELETE CONFIRMATION MODAL */}
      {materialToDelete && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              closeDeleteConfirmation();
            }
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="delete-title"
            className="w-full max-w-[420px] rounded-2xl border border-white/10 bg-[#111827] p-5 shadow-2xl shadow-black/50"
          >
            <div className="mb-4 flex items-center justify-between">
              <div className="grid h-11 w-11 place-items-center rounded-xl bg-red-500/10 text-red-400">
                <Trash2 size={21} />
              </div>

              <button
                onClick={closeDeleteConfirmation}
                disabled={!!deletingId}
                aria-label="Close dialog"
                className="grid h-9 w-9 place-items-center rounded-lg text-slate-400 hover:bg-white/5 hover:text-white disabled:opacity-40"
              >
                <X size={18} />
              </button>
            </div>

            <h2
              id="delete-title"
              className="text-base font-semibold text-white"
            >
              Delete this material?
            </h2>

            <p className="mt-2 text-xs leading-5 text-slate-400">
              Are you sure you want to delete this material? Its associated learning chunks and embeddings will also be deleted.
            </p>

            <div className="mt-4 flex min-w-0 items-center gap-3 rounded-xl border border-white/[.07] bg-white/[.03] p-3">
              <div className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-white/[.05] text-slate-300">
                {materialToDelete.type === 'video' ? (
                  <FileVideo size={19} />
                ) : (
                  <FileText size={19} />
                )}
              </div>

              <div className="min-w-0 flex-1">
                <div className="truncate text-xs font-medium text-slate-200">
                  {materialToDelete.name}
                </div>

                <div className="mt-1 text-[10px] capitalize text-slate-500">
                  {materialToDelete.type}
                </div>
              </div>
            </div>

            <div className="mt-5 flex gap-3">
              <button
                onClick={closeDeleteConfirmation}
                disabled={!!deletingId}
                className="flex-1 rounded-xl border border-white/10 px-4 py-3 text-xs font-semibold text-slate-300 transition hover:bg-white/5 disabled:opacity-40"
              >
                Cancel
              </button>

              <button
                onClick={confirmDeleteMaterial}
                disabled={!!deletingId}
                className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-red-500 px-4 py-3 text-xs font-semibold text-white transition hover:bg-red-400 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {deletingId ? (
                  <>
                    <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-white/30 border-t-white" />
                    Deleting...
                  </>
                ) : (
                  <>
                    <Trash2 size={14} />
                    Delete material
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* HIDDEN FILE INPUT */}
      <input
        ref={fileRef}
        type="file"
        multiple
        accept=".pdf,.docx,.txt,.mp4,.mov,.webm,.mkv"
        className="hidden"
        onChange={(event) => upload(event.target.files)}
      />
    </main>
  );
}
