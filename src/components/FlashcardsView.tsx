import React, { useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Layers,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  Shuffle,
  Trash2,
} from 'lucide-react';
import type { FlashcardStatus, FormulaFlashcard, MathChapter } from '../types/math';
import { validateFlashcardDraft } from '../utils/mathMetrics';
import { ScrollReveal } from './ScrollReveal';

interface FlashcardsViewProps {
  flashcards: FormulaFlashcard[];
  chapters: MathChapter[];
  onSaveFlashcard: (card: FormulaFlashcard, isNew: boolean) => void;
  onDeleteFlashcard: (id: string) => void;
  onUpdateFlashcardStatus: (id: string, status: FlashcardStatus, incrementReview?: boolean) => void;
}

const MATH_SYMBOLS = [
  '∑',
  '∫',
  '∂',
  '√',
  'π',
  'θ',
  'λ',
  'Δ',
  '∞',
  '≤',
  '≥',
  '≠',
  '≈',
  '→',
  '∈',
  '±',
  '²',
  '³',
  'ⁿ',
  '×',
  '÷',
  '·',
] as const;

type FilterStatus = 'all' | FlashcardStatus;

export const FlashcardsView: React.FC<FlashcardsViewProps> = ({
  flashcards,
  chapters,
  onSaveFlashcard,
  onDeleteFlashcard,
  onUpdateFlashcardStatus,
}) => {
  // Creation / Edit Form State (intentionally starts completely blank — no example formulas)
  const [editingCardId, setEditingCardId] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [formula, setFormula] = useState('');
  const [topic, setTopic] = useState('');
  const [notes, setNotes] = useState('');
  const [formError, setFormError] = useState<string | null>(null);

  const formulaRef = useRef<HTMLTextAreaElement | null>(null);

  // Study Stage State
  const [filterStatus, setFilterStatus] = useState<FilterStatus>('all');
  const [filterTopic, setFilterTopic] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [studyIndex, setStudyIndex] = useState(0);
  const [isStudyFlipped, setIsStudyFlipped] = useState(false);
  const [shuffledIds, setShuffledIds] = useState<string[] | null>(null);

  // Library Inline Flip State
  const [flippedLibraryIds, setFlippedLibraryIds] = useState<Record<string, boolean>>({});

  const availableTopics = useMemo(() => {
    const set = new Set<string>();
    for (const card of flashcards) {
      if (card.topic.trim()) set.add(card.topic.trim());
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [flashcards]);

  const chapterSuggestions = useMemo(() => {
    const set = new Set<string>();
    for (const ch of chapters) {
      if (ch.topic.trim()) set.add(ch.topic.trim());
      if (ch.title.trim()) set.add(ch.title.trim());
    }
    return Array.from(set);
  }, [chapters]);

  const memorizedCount = useMemo(
    () => flashcards.filter((c) => c.status === 'memorized').length,
    [flashcards],
  );
  const learningCount = flashcards.length - memorizedCount;

  const filteredCards = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return flashcards.filter((card) => {
      if (filterStatus !== 'all' && card.status !== filterStatus) return false;
      if (filterTopic !== 'all' && card.topic.trim() !== filterTopic) return false;
      if (q) {
        const hay = `${card.title} ${card.formula} ${card.topic} ${card.notes}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [flashcards, filterStatus, filterTopic, searchQuery]);

  const studyDeck = useMemo(() => {
    if (!shuffledIds || shuffledIds.length === 0) return filteredCards;
    const byId = new Map(filteredCards.map((c) => [c.id, c]));
    const ordered: FormulaFlashcard[] = [];
    for (const id of shuffledIds) {
      const match = byId.get(id);
      if (match) {
        ordered.push(match);
        byId.delete(id);
      }
    }
    for (const remaining of byId.values()) {
      ordered.push(remaining);
    }
    return ordered;
  }, [filteredCards, shuffledIds]);

  const safeStudyIndex = studyDeck.length > 0 ? Math.min(studyIndex, studyDeck.length - 1) : 0;
  const activeStudyCard = studyDeck[safeStudyIndex] ?? null;

  const resetForm = () => {
    setEditingCardId(null);
    setTitle('');
    setFormula('');
    setTopic('');
    setNotes('');
    setFormError(null);
  };

  const handleInsertSymbol = (symbol: string) => {
    const el = formulaRef.current;
    if (!el) {
      setFormula((prev) => `${prev}${symbol}`);
      return;
    }
    const start = el.selectionStart ?? formula.length;
    const end = el.selectionEnd ?? formula.length;
    const next = `${formula.slice(0, start)}${symbol}${formula.slice(end)}`;
    setFormula(next);
    requestAnimationFrame(() => {
      el.focus();
      const caret = start + symbol.length;
      el.setSelectionRange(caret, caret);
    });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const validationErr = validateFlashcardDraft({
      title,
      formula,
      topic,
      notes,
    });
    if (validationErr) {
      setFormError(validationErr);
      return;
    }

    const nowIso = new Date().toISOString();
    const existing = editingCardId ? flashcards.find((c) => c.id === editingCardId) : undefined;

    const card: FormulaFlashcard = {
      id: existing?.id ?? `fc_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
      title: title.trim(),
      formula: formula.trim(),
      topic: topic.trim(),
      notes: notes.trim(),
      status: existing?.status ?? 'learning',
      reviewCount: existing?.reviewCount ?? 0,
      createdAt: existing?.createdAt ?? nowIso,
      updatedAt: nowIso,
    };

    onSaveFlashcard(card, !existing);
    resetForm();
  };

  const handleStartEdit = (card: FormulaFlashcard) => {
    setEditingCardId(card.id);
    setTitle(card.title);
    setFormula(card.formula);
    setTopic(card.topic);
    setNotes(card.notes);
    setFormError(null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleShuffleDeck = () => {
    if (studyDeck.length <= 1) return;
    const ids = studyDeck.map((c) => c.id);
    for (let i = ids.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      [ids[i], ids[j]] = [ids[j], ids[i]];
    }
    setShuffledIds(ids);
    setStudyIndex(0);
    setIsStudyFlipped(false);
  };

  const handleStepStudy = (delta: number) => {
    if (studyDeck.length === 0) return;
    setIsStudyFlipped(false);
    setStudyIndex((prev) => (prev + delta + studyDeck.length) % studyDeck.length);
  };

  const handleRateCard = (status: FlashcardStatus) => {
    if (!activeStudyCard) return;
    onUpdateFlashcardStatus(activeStudyCard.id, status, true);
    if (studyDeck.length > 1) {
      setIsStudyFlipped(false);
      setStudyIndex((prev) => (prev + 1) % studyDeck.length);
    }
  };

  const toggleLibraryFlip = (id: string) => {
    setFlippedLibraryIds((prev) => ({
      ...prev,
      [id]: !prev[id],
    }));
  };

  return (
    <div className="space-y-6">
      {/* Header & Deck Summary */}
      <ScrollReveal variant="up">
      <section className="pro-card bg-white dark:bg-[#101726] border border-slate-200/90 dark:border-slate-800/90 rounded-xl p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Layers className="w-4 h-4 text-indigo-600 dark:text-indigo-400" aria-hidden="true" />
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Formula Flashcards
            </h2>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Create your own interactive formula cards and flip through them for active recall
          </p>
        </div>

        <div className="flex items-center gap-4 text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
          <span>
            <strong className="text-slate-900 dark:text-slate-100">{flashcards.length}</strong> Total
          </span>
          <span aria-hidden="true">·</span>
          <span>
            <strong className="text-emerald-600 dark:text-emerald-400">{memorizedCount}</strong> Memorized
          </span>
          <span aria-hidden="true">·</span>
          <span>
            <strong className="text-indigo-600 dark:text-indigo-400">{learningCount}</strong> Learning
          </span>
        </div>
      </section>
      </ScrollReveal>

      {/* Main Two-Column Setup: Manual Creation Form + Interactive Study Card */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Manual Flashcard Creation Panel */}
        <ScrollReveal variant="left" delayMs={40} className="lg:col-span-5">
        <section
          aria-label="Create Formula Flashcard"
          className="pro-card bg-white dark:bg-[#101726] border border-slate-200/90 dark:border-slate-800/90 rounded-xl p-5 space-y-4"
        >
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              {editingCardId ? 'Edit Flashcard' : 'Create Flashcard'}
            </h3>
            {editingCardId && (
              <button
                type="button"
                onClick={resetForm}
                className="text-xs font-medium text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100"
              >
                Cancel Edit
              </button>
            )}
          </div>

          <form onSubmit={handleSubmit} className="space-y-3.5">
            <div>
              <label
                htmlFor="flashcard-title"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
              >
                Front · Prompt or Formula Name
              </label>
              <input
                id="flashcard-title"
                type="text"
                maxLength={140}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Enter formula name or question prompt"
                className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-slate-900/80 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/40 focus:border-indigo-500"
              />
            </div>

            <div>
              <label
                htmlFor="flashcard-formula"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
              >
                Back · Formula or Answer
              </label>
              <textarea
                ref={formulaRef}
                id="flashcard-formula"
                rows={4}
                maxLength={1000}
                value={formula}
                onChange={(e) => setFormula(e.target.value)}
                placeholder="Write the formula or expression you want to remember"
                className="w-full px-3 py-2 text-sm font-mono bg-slate-50 dark:bg-slate-900/80 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 placeholder:font-sans placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/40 focus:border-indigo-500"
              />

              {/* Math Symbol Quick-Insert Toolbar */}
              <div className="mt-2">
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mb-1.5">
                  Insert math symbols
                </p>
                <div className="flex flex-wrap gap-1">
                  {MATH_SYMBOLS.map((sym) => (
                    <button
                      key={sym}
                      type="button"
                      onClick={() => handleInsertSymbol(sym)}
                      aria-label={`Insert symbol ${sym}`}
                      className="w-7 h-7 flex items-center justify-center text-xs font-mono bg-slate-100 dark:bg-slate-800/90 hover:bg-indigo-50 dark:hover:bg-indigo-950/60 hover:text-indigo-700 dark:hover:text-indigo-300 text-slate-700 dark:text-slate-300 border border-slate-200/80 dark:border-slate-700/80 rounded-md transition-colors"
                    >
                      {sym}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="flashcard-topic"
                  className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
                >
                  Topic / Chapter (optional)
                </label>
                <input
                  id="flashcard-topic"
                  type="text"
                  list="flashcard-topic-suggestions"
                  maxLength={80}
                  value={topic}
                  onChange={(e) => setTopic(e.target.value)}
                  placeholder="Optional topic"
                  className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-900/80 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/40 focus:border-indigo-500"
                />
                {chapterSuggestions.length > 0 && (
                  <datalist id="flashcard-topic-suggestions">
                    {chapterSuggestions.map((s) => (
                      <option key={s} value={s} />
                    ))}
                  </datalist>
                )}
              </div>

              <div>
                <label
                  htmlFor="flashcard-notes"
                  className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
                >
                  Hint / Conditions (optional)
                </label>
                <input
                  id="flashcard-notes"
                  type="text"
                  maxLength={400}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Optional reminder"
                  className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-900/80 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/40 focus:border-indigo-500"
                />
              </div>
            </div>

            {formError && (
              <p role="alert" className="text-xs text-rose-600 dark:text-rose-400">
                {formError}
              </p>
            )}

            <button
              type="submit"
              className="pro-btn w-full inline-flex items-center justify-center gap-1.5 px-4 py-2.5 text-xs font-semibold bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg shadow-xs whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              {editingCardId ? 'Save Flashcard' : 'Add Flashcard'}
            </button>
          </form>
        </section>
        </ScrollReveal>

        {/* Interactive Flip Study Deck */}
        <ScrollReveal variant="right" delayMs={80} className="lg:col-span-7">
        <section
          aria-label="Interactive Flashcard Practice"
          className="pro-card bg-white dark:bg-[#101726] border border-slate-200/90 dark:border-slate-800/90 rounded-xl p-5 space-y-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Interactive Study Deck
            </h3>

            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-900 rounded-lg">
                {(
                  [
                    { id: 'all', label: 'All' },
                    { id: 'learning', label: 'Learning' },
                    { id: 'memorized', label: 'Memorized' },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => {
                      setFilterStatus(tab.id);
                      setStudyIndex(0);
                      setIsStudyFlipped(false);
                    }}
                    className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                      filterStatus === tab.id
                        ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-xs'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              {availableTopics.length > 0 && (
                <select
                  aria-label="Filter flashcards by topic"
                  value={filterTopic}
                  onChange={(e) => {
                    setFilterTopic(e.target.value);
                    setStudyIndex(0);
                    setIsStudyFlipped(false);
                  }}
                  className="px-2.5 py-1.5 text-xs bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-700 dark:text-slate-200"
                >
                  <option value="all">All Topics</option>
                  {availableTopics.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
              )}

              <button
                type="button"
                onClick={handleShuffleDeck}
                disabled={studyDeck.length <= 1}
                className="pro-btn inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-40 whitespace-nowrap"
              >
                <Shuffle className="w-3.5 h-3.5" aria-hidden="true" />
                Shuffle
              </button>
            </div>
          </div>

          {!activeStudyCard ? (
            <div className="min-h-[280px] flex flex-col items-center justify-center text-center px-6 py-10 border border-dashed border-slate-200 dark:border-slate-800 rounded-xl bg-slate-50/50 dark:bg-slate-900/30">
              <Layers className="w-7 h-7 text-slate-400 dark:text-slate-500 mb-3" aria-hidden="true" />
              <h4 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                {flashcards.length === 0 ? 'Your formula deck is empty' : 'No matching flashcards'}
              </h4>
              <p className="text-xs text-slate-500 dark:text-slate-400 max-w-sm mt-1">
                {flashcards.length === 0
                  ? 'Add your first formula flashcard on the left. Click any card to flip between the prompt and formula.'
                  : 'Adjust your status, topic, or search filters to view cards.'}
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {/* Interactive 3D Flip Card */}
              <div className="flashcard-scene">
                <button
                  type="button"
                  onClick={() => setIsStudyFlipped((f) => !f)}
                  aria-pressed={isStudyFlipped}
                  aria-label={isStudyFlipped ? 'Show card front prompt' : 'Flip card to reveal formula'}
                  className="w-full text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 rounded-xl"
                >
                  <div className={`flashcard-inner min-h-[260px] ${isStudyFlipped ? 'is-flipped' : ''}`}>
                    {/* Front Face */}
                    <div className="flashcard-face absolute inset-0 rounded-xl border border-slate-200 dark:border-slate-700/90 bg-slate-50/70 dark:bg-slate-900/70 p-6 flex flex-col justify-between">
                      <div className="flex items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
                        <span>
                          Front
                          {activeStudyCard.topic ? ` · ${activeStudyCard.topic}` : ''}
                        </span>
                        <span className="font-mono tabular-nums">
                          {safeStudyIndex + 1} / {studyDeck.length}
                        </span>
                      </div>

                      <div className="my-auto py-4 text-center space-y-2">
                        <p className="font-display text-xl sm:text-2xl font-semibold text-slate-900 dark:text-slate-50 text-balance break-words">
                          {activeStudyCard.title}
                        </p>
                      </div>

                      <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                        <span>
                          {activeStudyCard.status === 'memorized' ? 'Memorized' : 'Still Learning'}
                          {activeStudyCard.reviewCount > 0
                            ? ` · Reviewed ${activeStudyCard.reviewCount}×`
                            : ''}
                        </span>
                        <span className="text-indigo-600 dark:text-indigo-400 font-medium">
                          Click to reveal formula
                        </span>
                      </div>
                    </div>

                    {/* Back Face */}
                    <div className="flashcard-face flashcard-face-back absolute inset-0 rounded-xl border border-indigo-200 dark:border-indigo-900/80 bg-indigo-50/50 dark:bg-indigo-950/35 p-6 flex flex-col justify-between">
                      <div className="flex items-center justify-between gap-2 text-xs text-indigo-700 dark:text-indigo-300">
                        <span>
                          Formula
                          {activeStudyCard.topic ? ` · ${activeStudyCard.topic}` : ''}
                        </span>
                        <span className="font-mono tabular-nums">
                          {safeStudyIndex + 1} / {studyDeck.length}
                        </span>
                      </div>

                      <div className="my-auto py-4 text-center space-y-3">
                        <p className="font-mono text-lg sm:text-xl font-medium text-slate-900 dark:text-slate-50 whitespace-pre-wrap break-words">
                          {activeStudyCard.formula}
                        </p>
                        {activeStudyCard.notes && (
                          <p className="text-xs text-slate-600 dark:text-slate-300 pt-2 border-t border-indigo-200/70 dark:border-indigo-900/60 max-w-md mx-auto">
                            {activeStudyCard.notes}
                          </p>
                        )}
                      </div>

                      <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                        <span>{activeStudyCard.title}</span>
                        <span className="text-indigo-600 dark:text-indigo-400 font-medium">
                          Click to show prompt
                        </span>
                      </div>
                    </div>
                  </div>
                </button>
              </div>

              {/* Navigation & Recall Rating Bar */}
              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleStepStudy(-1)}
                    disabled={studyDeck.length <= 1}
                    aria-label="Previous flashcard"
                    className="pro-btn inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-40 whitespace-nowrap"
                  >
                    <ChevronLeft className="w-3.5 h-3.5" aria-hidden="true" />
                    Prev
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsStudyFlipped((f) => !f)}
                    className="pro-btn inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap"
                  >
                    <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                    Flip
                  </button>
                  <button
                    type="button"
                    onClick={() => handleStepStudy(1)}
                    disabled={studyDeck.length <= 1}
                    aria-label="Next flashcard"
                    className="pro-btn inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-40 whitespace-nowrap"
                  >
                    Next
                    <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleRateCard('learning')}
                    className="pro-btn px-3 py-1.5 text-xs font-medium border border-amber-300 dark:border-amber-800 text-amber-800 dark:text-amber-300 bg-amber-50/70 dark:bg-amber-950/40 hover:bg-amber-100/80 dark:hover:bg-amber-950/70 rounded-lg whitespace-nowrap"
                  >
                    Needs Review
                  </button>
                  <button
                    type="button"
                    onClick={() => handleRateCard('memorized')}
                    className="pro-btn inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg shadow-xs whitespace-nowrap"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                    Memorized
                  </button>
                </div>
              </div>
            </div>
          )}
        </section>
        </ScrollReveal>
      </div>

      {/* Created Flashcards Library Grid */}
      {flashcards.length > 0 && (
        <ScrollReveal variant="up" delayMs={50}>
        <section
          aria-label="Your Formula Flashcards"
          className="pro-card bg-white dark:bg-[#101726] border border-slate-200/90 dark:border-slate-800/90 rounded-xl p-5 space-y-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Your Flashcards ({filteredCards.length})
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Click any card below to flip between its prompt and formula
              </p>
            </div>

            <div className="relative w-full sm:w-64">
              <Search
                className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="search"
                aria-label="Search flashcards"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search flashcards..."
                className="w-full pl-8 pr-3 py-1.5 text-xs bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 placeholder:text-slate-400"
              />
            </div>
          </div>

          {filteredCards.length === 0 ? (
            <p className="text-xs text-slate-500 dark:text-slate-400 py-4 text-center">
              No flashcards match your current search or filter.
            </p>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
              {filteredCards.map((card, idx) => {
                const flipped = Boolean(flippedLibraryIds[card.id]);
                return (
                  <ScrollReveal key={card.id} variant="up" delayMs={(idx % 3) * 55}>
                  <article
                    className={`h-full rounded-xl border transition-colors flex flex-col justify-between ${
                      flipped
                        ? 'border-indigo-200 dark:border-indigo-900/80 bg-indigo-50/40 dark:bg-indigo-950/25'
                        : 'border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-900/50'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => toggleLibraryFlip(card.id)}
                      aria-pressed={flipped}
                      className="w-full text-left p-4 space-y-2.5 flex-1 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 rounded-t-xl"
                    >
                      <div className="flex items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400">
                        <span className="truncate">
                          {flipped ? 'Formula' : 'Prompt'}
                          {card.topic ? ` · ${card.topic}` : ''}
                        </span>
                        <span
                          className={
                            card.status === 'memorized'
                              ? 'text-emerald-600 dark:text-emerald-400 font-medium shrink-0'
                              : 'text-amber-600 dark:text-amber-400 font-medium shrink-0'
                          }
                        >
                          {card.status === 'memorized' ? 'Memorized' : 'Learning'}
                        </span>
                      </div>

                      {flipped ? (
                        <div className="space-y-1.5 py-1">
                          <p className="font-mono text-sm font-medium text-slate-900 dark:text-slate-50 whitespace-pre-wrap break-words">
                            {card.formula}
                          </p>
                          {card.notes && (
                            <p className="text-xs text-slate-500 dark:text-slate-400">
                              {card.notes}
                            </p>
                          )}
                        </div>
                      ) : (
                        <p className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100 py-1 break-words">
                          {card.title}
                        </p>
                      )}
                    </button>

                    <div className="px-4 py-2.5 border-t border-slate-200/70 dark:border-slate-800/80 flex items-center justify-between gap-2 text-xs">
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateFlashcardStatus(
                            card.id,
                            card.status === 'memorized' ? 'learning' : 'memorized',
                            false,
                          )
                        }
                        className="text-xs font-medium text-indigo-600 dark:text-indigo-400 hover:underline whitespace-nowrap"
                      >
                        {card.status === 'memorized' ? 'Mark Learning' : 'Mark Memorized'}
                      </button>

                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => handleStartEdit(card)}
                          aria-label={`Edit flashcard ${card.title}`}
                          className="p-1.5 text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100 rounded-md hover:bg-slate-200/60 dark:hover:bg-slate-800"
                        >
                          <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteFlashcard(card.id)}
                          aria-label={`Delete flashcard ${card.title}`}
                          className="p-1.5 text-slate-500 hover:text-rose-600 dark:text-slate-400 dark:hover:text-rose-400 rounded-md hover:bg-rose-50 dark:hover:bg-rose-950/40"
                        >
                          <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                  </article>
                  </ScrollReveal>
                );
              })}
            </div>
          )}
        </section>
        </ScrollReveal>
      )}
    </div>
  );
};
