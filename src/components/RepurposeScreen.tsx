import React, { useState, useEffect, useRef } from 'react';
import {
  ArrowLeft,
  Sparkles,
  RotateCcw,
  Copy,
  Check,
  Edit3,
  Layers,
  Instagram,
  Video,
  Youtube,
  Smartphone,
  Globe,
  Share2,
  Package,
  BookOpen,
  X,
  History,
  MessageSquare,
  Sun,
  Heart,
  Save,
  Trash2,
  FileText,
  ClipboardPaste,
  FileSpreadsheet,
  Menu
} from 'lucide-react';
import {
  REPURPOSE_TEMPLATES,
  BRAND_PRODUCTS,
  COPY_BLOCKS,
  DEFAULT_IDEAS,
  VOICE_RULES,
  DEFAULT_ACTIVE_TONES,
  BrandProduct,
  CopyBlock,
  ContentIdea
} from '../data/repurposeTemplates';
import { READY_POSTS, SG_CALENDAR_POSTS } from '../data/readyContent';
import {
  aiRewriteInTones,
  aiRewriteSingleTone,
  aiGenerateIdeas
} from '../services/repurposeAi';
import { Slide } from '../types';
import { appendSavedWriting } from '../utils/studioStorage';
import {
  toSimpleText,
  compileWholeRepurposedText,
  compileRepurposedSimpleText,
  copyTextToClipboard
} from '../utils/textFormatter';

// Platform Icon Renderer using Lucide icons
export const renderPlatformIcon = (platformKey: string, size = 16) => {
  switch (platformKey) {
    case 'instagram-caption':
      return <Instagram style={{ width: size, height: size }} />;
    case 'instagram-carousel':
      return <Layers style={{ width: size, height: size }} />;
    case 'tiktok-hook':
      return <Video style={{ width: size, height: size }} />;
    case 'facebook-post':
      return <Share2 style={{ width: size, height: size }} />;
    case 'youtube-shorts':
      return <Youtube style={{ width: size, height: size }} />;
    case 'story-frames':
      return <Smartphone style={{ width: size, height: size }} />;
    case 'website-blurb':
      return <Globe style={{ width: size, height: size }} />;
    case 'reel-hook':
      return <Sparkles style={{ width: size, height: size }} />;
    default:
      return <Sparkles style={{ width: size, height: size }} />;
  }
};

// Toast notification helper
function useRpToast() {
  const [msg, setMsg] = useState<string | null>(null);
  const show = (t: string) => {
    setMsg(t);
    setTimeout(() => setMsg(null), 2000);
  };
  const Toast = msg ? (
    <div className="fixed bottom-6 left-1/2 -translate-x-1/2 bg-[#361929] text-white px-5 py-2.5 rounded-full text-xs font-bold shadow-2xl z-50 animate-in fade-in zoom-in-95 duration-150 flex items-center gap-2 border border-[#E8C5D8]/30">
      <span>🌸</span>
      <span>{msg}</span>
    </div>
  ) : null;
  return { show, Toast };
}

// ---- Output card component ----
interface RpOutputCardProps {
  key?: React.Key;
  title: string;
  platformKey: string;
  text: string;
  isLoading: boolean;
  assignedTone?: string;
  onChangeTone?: (tone: string) => void;
  onCopy: () => void;
  onCopySimple?: () => void;
  onRegen: () => void;
  onEdit: (newText: string) => void;
  onSendToCarousel?: () => void;
  onExportCanvaCsv?: () => void;
  variants?: string[] | null;
  activeIdx?: number;
  onSwitchVariant?: (idx: number) => void;
}

export const RpOutputCard: React.FC<RpOutputCardProps> = ({
  title,
  platformKey,
  text,
  isLoading,
  assignedTone,
  onChangeTone,
  onCopy,
  onCopySimple,
  onRegen,
  onEdit,
  onSendToCarousel,
  onExportCanvaCsv,
  variants = null,
  activeIdx = 0,
  onSwitchVariant
}) => {
  const [editing, setEditing] = useState(false);
  const [copied, setCopied] = useState(false);
  const [copiedSimple, setCopiedSimple] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const tmpl = REPURPOSE_TEMPLATES[platformKey];
  const bridge = tmpl?.bridge;
  const hasVariants = Array.isArray(variants) && variants.length > 1;

  const handleBlur = () => {
    if (editing && ref.current) {
      onEdit(ref.current.innerText);
      setEditing(false);
    }
  };

  const handleCopyClick = () => {
    onCopy();
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  const handleCopySimpleClick = async () => {
    if (onCopySimple) {
      onCopySimple();
    } else {
      const simple = toSimpleText(text);
      await copyTextToClipboard(simple);
    }
    setCopiedSimple(true);
    setTimeout(() => setCopiedSimple(false), 1500);
  };

  return (
    <div className="bg-white border border-[#E8C5D8] rounded-2xl p-4 sm:p-5 mb-4 shadow-xs transition-all hover:shadow-sm">
      {/* Header bar */}
      <div className="flex flex-wrap sm:flex-nowrap items-center justify-between gap-2 mb-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-xl bg-[#FAF0F5] text-[#C574A9] flex items-center justify-center shrink-0 border border-[#E8C5D8]">
            {renderPlatformIcon(platformKey, 16)}
          </div>
          <div className="flex flex-col min-w-0">
            <h3 className="font-extrabold text-sm sm:text-base text-[#361929] leading-tight truncate">
              {title}
            </h3>
            <div className="flex items-center gap-1.5 min-w-0">
              {assignedTone && onChangeTone && (
                <select
                  aria-label={`Tone for ${title}`}
                  value={assignedTone}
                  disabled={isLoading}
                  onChange={(e) => onChangeTone(e.target.value)}
                  className="text-[11px] font-extrabold text-[#7A2359] bg-[#FAF0F5] hover:bg-[#F3D8E8] border border-[#E8C5D8] rounded-md px-1.5 py-0.5 cursor-pointer focus:outline-none shrink-0"
                  title="Switch tone and rewrite this post"
                >
                  {VOICE_RULES.map((r) => (
                    <option key={r.label} value={r.label}>
                      Tone: {r.label}
                    </option>
                  ))}
                </select>
              )}
              {tmpl?.hint && (
                <span className="text-[10px] text-[#8C5A78] truncate hidden sm:block">
                  {tmpl.hint}
                </span>
              )}
            </div>
          </div>
        </div>

        {!isLoading && text && (
          <div className="flex items-center gap-1.5 flex-wrap sm:flex-nowrap shrink-0 ml-auto">
            {bridge === 'carousel' && onSendToCarousel && (
              <button
                onClick={onSendToCarousel}
                className="h-8 px-2.5 sm:px-3 text-xs font-bold rounded-xl bg-[#F3D8E8] hover:bg-[#E8B8D8] text-[#7A2359] border border-[#D892C2] flex items-center gap-1.5 transition cursor-pointer whitespace-nowrap shadow-2xs"
                title="Open and edit in Write"
              >
                <Layers className="w-3.5 h-3.5 text-[#B85593]" />
                <span>Open in Write</span>
              </button>
            )}

            {bridge === 'carousel' && onExportCanvaCsv && (
              <button
                onClick={onExportCanvaCsv}
                className="h-8 px-2.5 text-xs font-bold rounded-xl bg-white hover:bg-[#FAF0F5] text-[#7A2359] border border-[#E8C5D8] flex items-center gap-1 transition cursor-pointer whitespace-nowrap shadow-2xs"
                title="Export for Canva Bulk Create CSV"
              >
                <FileSpreadsheet className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Canva CSV</span>
              </button>
            )}

            <button
              onClick={() => {
                setEditing(true);
                setTimeout(() => ref.current?.focus(), 0);
              }}
              className="w-8 h-8 rounded-xl bg-white hover:bg-[#FAF0F5] text-[#8C5A78] hover:text-[#7A2359] border border-[#E8C5D8] flex items-center justify-center transition cursor-pointer shadow-2xs"
              title="Edit in place"
            >
              <Edit3 className="w-3.5 h-3.5" />
            </button>

            <button
              onClick={onRegen}
              className="w-8 h-8 rounded-xl bg-white hover:bg-[#FAF0F5] text-[#8C5A78] hover:text-[#7A2359] border border-[#E8C5D8] flex items-center justify-center transition cursor-pointer shadow-2xs"
              title="Regenerate this post"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>

            {/* Copy as Simple Text */}
            <button
              onClick={handleCopySimpleClick}
              className="h-8 px-2.5 rounded-xl bg-white hover:bg-[#FAF0F5] text-[#7A2359] border border-[#E8C5D8] flex items-center gap-1.5 transition cursor-pointer whitespace-nowrap shadow-2xs text-xs font-bold"
              title="Copy as simple plain text (strips markdown, brackets, and script cues)"
            >
              {copiedSimple ? (
                <Check className="w-3.5 h-3.5 text-emerald-600" />
              ) : (
                <FileText className="w-3.5 h-3.5 text-[#B85593]" />
              )}
              <span className="hidden sm:inline">{copiedSimple ? 'Copied' : 'Simple'}</span>
            </button>

            {/* Standard Copy */}
            <button
              onClick={handleCopyClick}
              className="h-8 px-2.5 rounded-xl bg-white hover:bg-[#FAF0F5] text-[#7A2359] border border-[#E8C5D8] flex items-center gap-1.5 transition cursor-pointer whitespace-nowrap shadow-2xs text-xs font-bold"
              title="Copy full formatted post to clipboard"
            >
              {copied ? (
                <Check className="w-3.5 h-3.5 text-emerald-600" />
              ) : (
                <Copy className="w-3.5 h-3.5 text-[#8C5A78]" />
              )}
              <span className="hidden sm:inline">{copied ? 'Copied' : 'Copy'}</span>
            </button>
          </div>
        )}
      </div>

      {/* Variants Switcher Tabs */}
      {hasVariants && (
        <div className="flex items-center gap-1.5 mb-3">
          {variants.map((v, i) => {
            const active = i === activeIdx;
            const isVarLoading = v === '__LOADING__';
            return (
              <button
                key={i}
                onClick={() => onSwitchVariant?.(i)}
                className={`px-3 py-1 rounded-full text-xs font-bold transition cursor-pointer flex items-center gap-1 border ${
                  active
                    ? 'bg-[#361929] text-white border-[#361929]'
                    : 'bg-[#FAF0F5] text-[#7A2359] border-[#E8C5D8] hover:bg-[#F3D8E8]'
                } ${isVarLoading ? 'opacity-60' : 'opacity-100'}`}
              >
                <span>v{i + 1}</span>
                {isVarLoading && <span className="animate-pulse">…</span>}
              </button>
            );
          })}
        </div>
      )}

      {/* Content or Skeleton */}
      {isLoading ? (
        <div className="space-y-2 py-2">
          <div className="h-3 bg-[#FAF0F5] rounded-md animate-pulse w-[92%]" />
          <div className="h-3 bg-[#FAF0F5] rounded-md animate-pulse w-[78%]" />
          <div className="h-3 bg-[#FAF0F5] rounded-md animate-pulse w-[85%]" />
          <div className="h-3 bg-[#FAF0F5] rounded-md animate-pulse w-[60%]" />
        </div>
      ) : (
        <div
          ref={ref}
          contentEditable={editing}
          suppressContentEditableWarning
          onBlur={handleBlur}
          className={`text-sm text-slate-800 leading-relaxed whitespace-pre-wrap rounded-xl p-3 bg-[#FAF0F5]/40 border ${
            editing ? 'border-[#C574A9] bg-white ring-2 ring-[#F3D8E8] outline-none' : 'border-[#E8C5D8]/50'
          } min-h-[48px]`}
        >
          {text || ''}
        </div>
      )}
    </div>
  );
}

// ---- Ideas Modal ----
const ANGLE_META = {
  spotlight: { label: 'Product spotlight', icon: Package, color: 'text-[#C574A9]', bg: 'bg-[#FAF0F5]' },
  education: { label: 'Educational', icon: BookOpen, color: 'text-purple-600', bg: 'bg-purple-50' },
  faq: { label: 'FAQ', icon: MessageSquare, color: 'text-sky-600', bg: 'bg-sky-50' },
  seasonal: { label: 'Seasonal', icon: Sun, color: 'text-amber-600', bg: 'bg-amber-50' },
  personal: { label: 'Personal', icon: Heart, color: 'text-rose-600', bg: 'bg-rose-50' },
  tip: { label: 'Tip', icon: Sparkles, color: 'text-[#7A2359]', bg: 'bg-[#FAF0F5]' }
};

interface IdeasModalProps {
  ideas: ContentIdea[];
  loading: boolean;
  onClose: () => void;
  onPick: (idea: ContentIdea) => void;
  onRegen: () => void;
}

export function IdeasModal({ ideas, loading, onClose, onPick, onRegen }: IdeasModalProps) {
  return (
    <div
      onClick={onClose}
      className="fixed inset-0 bg-black/40 backdrop-blur-xs flex items-center justify-center z-50 p-4 animate-in fade-in duration-150"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="bg-white rounded-3xl max-w-2xl w-full max-h-[85vh] flex flex-col shadow-2xl border border-[#E8C5D8] overflow-hidden"
      >
        {/* Header */}
        <div className="px-6 py-4 border-b border-[#E8C5D8] flex items-center justify-between gap-3 bg-[#FAF0F5]/50">
          <div>
            <span className="text-[10px] font-extrabold text-[#8C5A78] uppercase tracking-wider">
              Ideas Bank
            </span>
            <h2 className="text-lg sm:text-xl font-extrabold text-[#361929]">
              Pick an idea to start writing
            </h2>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={onRegen}
              disabled={loading}
              className="h-8 px-3 rounded-xl text-xs font-bold bg-white hover:bg-[#FAF0F5] text-[#7A2359] border border-[#E8C5D8] flex items-center gap-1.5 transition cursor-pointer"
            >
              <RotateCcw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span>Refresh</span>
            </button>
            <button
              onClick={onClose}
              className="w-8 h-8 rounded-xl bg-white hover:bg-[#FAF0F5] text-[#8C5A78] flex items-center justify-center transition cursor-pointer border border-[#E8C5D8]"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-3">
          {loading ? (
            <div className="grid gap-3">
              {[0, 1, 2, 3, 4].map((i) => (
                <div key={i} className="h-20 bg-[#FAF0F5] rounded-2xl animate-pulse" />
              ))}
            </div>
          ) : (
            <div className="grid gap-3">
              {ideas.map((idea) => {
                const meta = ANGLE_META[idea.angle] || ANGLE_META.tip;
                const IconComp = meta.icon;
                return (
                  <button
                    key={idea.id}
                    onClick={() => onPick(idea)}
                    className="bg-white hover:bg-[#FAF0F5]/60 border border-[#E8C5D8] hover:border-[#C574A9] rounded-2xl p-4 text-left cursor-pointer flex items-start gap-3.5 transition group"
                  >
                    <div
                      className={`w-9 h-9 rounded-xl ${meta.bg} ${meta.color} flex items-center justify-center shrink-0 border border-[#E8C5D8]/60 group-hover:scale-105 transition-transform`}
                    >
                      <IconComp className="w-4 h-4" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2 mb-1">
                        <span className={`text-[10px] uppercase tracking-wider font-extrabold ${meta.color}`}>
                          {meta.label}
                        </span>
                      </div>
                      <h4 className="text-sm font-bold text-[#361929] mb-1 group-hover:text-[#7A2359] transition">
                        {idea.title}
                      </h4>
                      <p className="text-xs text-[#8C5A78] leading-relaxed line-clamp-2">
                        {idea.seed}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// ---- Saved History Modal ----
interface HistoryItem {
  id: string;
  sourceText: string;
  outputs: Record<string, string | string[]>;
  ts: number;
}

interface HistoryModalProps {
  isOpen: boolean;
  onClose: () => void;
  history: HistoryItem[];
  onLoadHistory: (item: HistoryItem) => void;
  onDeleteHistory: (id: string) => void;
}

export function HistoryCalendarModal({
  isOpen,
  onClose,
  history,
  onLoadHistory,
  onDeleteHistory
}: HistoryModalProps) {
  if (!isOpen) return null;

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 bg-black/40 backdrop-blur-xs flex items-center justify-center z-50 p-4 animate-in fade-in duration-150"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="bg-white rounded-3xl max-w-2xl w-full max-h-[85vh] flex flex-col shadow-2xl border border-[#E8C5D8] overflow-hidden"
      >
        {/* Header */}
        <div className="px-6 py-4 border-b border-[#E8C5D8] flex items-center justify-between gap-3 bg-[#FAF0F5]/50">
          <span className="text-sm font-extrabold text-[#361929]">
            Saved History ({history.length})
          </span>

          <button
            onClick={onClose}
            className="w-8 h-8 rounded-xl bg-white hover:bg-[#FAF0F5] text-[#8C5A78] flex items-center justify-center transition cursor-pointer border border-[#E8C5D8]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-5">
          <div className="space-y-3">
            {history.length === 0 ? (
              <div className="text-center py-12 text-[#8C5A78] space-y-2">
                <span className="text-3xl">🌸</span>
                <p className="text-sm font-semibold">No saved repurpose sessions yet.</p>
                <p className="text-xs text-[#8C5A78]/70">When you generate content and tap "Save all", they will be stored here.</p>
              </div>
            ) : (
              history.map((item) => (
                <div
                  key={item.id}
                  className="bg-white border border-[#E8C5D8] rounded-2xl p-4 hover:border-[#C574A9] transition shadow-2xs"
                >
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <span className="text-[11px] font-mono text-[#8C5A78]">
                      {new Date(item.ts).toLocaleDateString()} at {new Date(item.ts).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </span>
                    <div className="flex items-center gap-1.5">
                      <button
                        onClick={() => {
                          onLoadHistory(item);
                          onClose();
                        }}
                        className="px-2.5 py-1 rounded-lg bg-[#FAF0F5] hover:bg-[#F3D8E8] text-[#7A2359] text-xs font-bold border border-[#E8C5D8] transition cursor-pointer"
                      >
                        Load Idea
                      </button>
                      <button
                        onClick={() => onDeleteHistory(item.id)}
                        className="w-7 h-7 rounded-lg hover:bg-rose-50 text-slate-400 hover:text-rose-600 flex items-center justify-center transition cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                  <p className="text-xs text-[#361929] font-medium line-clamp-2 mb-2">
                    "{item.sourceText}"
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {Object.keys(item.outputs).map((p) => (
                      <span
                        key={p}
                        className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-[#FAF0F5] text-[#7A2359] border border-[#E8C5D8]/80"
                      >
                        {REPURPOSE_TEMPLATES[p]?.label || p}
                      </span>
                    ))}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

const LIBRARY_TOTAL = READY_POSTS.length + SG_CALENDAR_POSTS.length;

// ---- Main Repurpose Screen ----
interface RepurposeScreenProps {
  onBackToStudio: () => void;
  onSendToCarousel?: (slides: Slide[], caption?: string) => void;
  onOpenContentLibrary?: () => void;
  defaultInput?: string;
  handle?: string;
}

export function RepurposeScreen({
  onBackToStudio,
  onOpenContentLibrary,
  defaultInput = ''
}: RepurposeScreenProps) {
  const { show: toast, Toast } = useRpToast();

  const [input, setInput] = useState<string>(defaultInput);
  const [outputs, setOutputs] = useState<Record<string, string | string[]>>({});
  const [loading, setLoading] = useState<boolean>(false);
  const [showBlocks, setShowBlocks] = useState<boolean>(false);
  const [showIdeas, setShowIdeas] = useState<boolean>(false);
  const [showHistory, setShowHistory] = useState<boolean>(false);
  const [menuOpen, setMenuOpen] = useState<boolean>(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const [ideas, setIdeas] = useState<ContentIdea[]>(DEFAULT_IDEAS);
  const [ideasLoading, setIdeasLoading] = useState<boolean>(false);
  const [linkedProductId, setLinkedProductId] = useState<string | null>(null);
  const [variantCount, setVariantCount] = useState<number>(1);
  const [aiProvider, setAiProvider] = useState<'built-in' | 'gemini'>('gemini');
  const [selectedVoices, setSelectedVoices] = useState<string[]>(DEFAULT_ACTIVE_TONES);
  const [activeVariant, setActiveVariant] = useState<Record<string, number>>({});

  // History Storage
  const [savedHistory, setSavedHistory] = useState<HistoryItem[]>(() => {
    try {
      return JSON.parse(localStorage.getItem('wonderpads_repurpose_history') || '[]');
    } catch {
      return [];
    }
  });

  const linkedProduct = BRAND_PRODUCTS.find((p) => p.id === linkedProductId) || null;

  // Tones in a stable order (same order as the tone list), limited to the ones picked
  const tones = VOICE_RULES.map((r) => r.label).filter((l) => selectedVoices.includes(l));
  const outputKeys = Object.keys(outputs);
  const labelFor = (key: string) => REPURPOSE_TEMPLATES[key]?.label || key;

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMenuOpen(false);
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  // Restore draft from sessionStorage
  useEffect(() => {
    try {
      const draft = JSON.parse(sessionStorage.getItem('wpr-repurpose-draft') || '{}');
      if (draft.input && !defaultInput) setInput(draft.input);
      // Older drafts stored platform-based outputs, so only restore outputs from the tone-based version
      if (draft.version >= 4 && draft.outputs) setOutputs(draft.outputs);
      if (draft.linkedProductId) setLinkedProductId(draft.linkedProductId);
      if (draft.variantCount) setVariantCount(draft.variantCount);
      if (draft.version >= 4 && draft.activeVariant) setActiveVariant(draft.activeVariant);
      if (draft.version >= 3 && Array.isArray(draft.selectedVoices) && draft.selectedVoices.length > 0) {
        setSelectedVoices(draft.selectedVoices);
      }
      if (draft.version >= 2 && draft.aiProvider) setAiProvider(draft.aiProvider);
    } catch {}
  }, []);

  useEffect(() => {
    sessionStorage.setItem(
      'wpr-repurpose-draft',
      JSON.stringify({
        version: 4,
        input,
        outputs,
        linkedProductId,
        variantCount,
        activeVariant,
        selectedVoices,
        aiProvider
      })
    );
  }, [input, outputs, linkedProductId, variantCount, activeVariant, selectedVoices, aiProvider]);

  const toggleVoice = (label: string) => {
    setSelectedVoices((prev) => {
      if (prev.includes(label)) {
        return prev.length > 1 ? prev.filter((v) => v !== label) : prev;
      }
      return [...prev, label];
    });
  };

  const getActive = (key: string): string => {
    const val = outputs[key];
    if (val === undefined || val === '__LOADING__') return (val as string) || '';
    if (Array.isArray(val)) return val[activeVariant[key] || 0] || val[0] || '';
    return val;
  };

  const runRepurpose = async () => {
    if (!input.trim()) {
      toast('Write your idea first');
      return;
    }
    if (tones.length === 0) {
      toast('Pick at least one tone');
      return;
    }
    setLoading(true);

    const skel: Record<string, string> = {};
    tones.forEach((t) => (skel[t] = '__LOADING__'));
    setOutputs(skel);
    setActiveVariant({});

    try {
      // For variant count > 1, call multiple times
      const runs: Array<Promise<Record<string, string>>> = [];
      for (let i = 0; i < variantCount; i++) {
        runs.push(
          aiRewriteInTones({
            input,
            tones,
            product: linkedProduct,
            provider: aiProvider,
            variantIndex: i
          })
        );
      }

      const allResults = await Promise.all(runs);
      const merged: Record<string, string | string[]> = {};

      for (const t of tones) {
        const variants = allResults
          .map((r) => r[t])
          .filter((v) => v !== undefined && v !== null);
        merged[t] = variants.length === 1 ? variants[0] : variants;
      }

      setOutputs(merged);

      const flatOutputs: Record<string, string> = {};
      for (const [k, v] of Object.entries(merged)) {
        flatOutputs[k] = Array.isArray(v) ? v[0] || '' : v || '';
      }
      appendSavedWriting({
        id: `rp_${Date.now()}`,
        ts: Date.now(),
        kind: 'repurpose',
        title: input.trim().slice(0, 60) || 'Repurposed Idea',
        sourceText: input.trim(),
        productName: linkedProduct?.name,
        outputs: flatOutputs
      });

      toast('Rewritten in your tones & saved! 🌸');
    } catch (e: any) {
      console.error(e);
      toast(e.message || 'Generation failed — try again');
      setOutputs({});
    }
    setLoading(false);
  };

  const regenerateOne = async (tone: string) => {
    const currentIdx = activeVariant[tone] || 0;
    const prevValue = outputs[tone];
    setOutputs((prev) => {
      const val = prev[tone];
      if (Array.isArray(val)) {
        const next = [...val];
        next[currentIdx] = '__LOADING__';
        return { ...prev, [tone]: next };
      }
      return { ...prev, [tone]: '__LOADING__' };
    });

    try {
      const text = await aiRewriteSingleTone({
        input,
        tone,
        product: linkedProduct,
        provider: aiProvider,
        variantIndex: currentIdx + 1
      });

      setOutputs((prev) => {
        const val = prev[tone];
        if (Array.isArray(val)) {
          const next = [...val];
          next[currentIdx] = text;
          return { ...prev, [tone]: next };
        }
        return { ...prev, [tone]: text };
      });
      toast(`Rewrote in ${tone} tone`);
    } catch (e: any) {
      console.error(e);
      toast(e?.message || 'Regeneration failed');
      setOutputs((prev) => {
        const n = { ...prev };
        if (prevValue !== undefined) {
          n[tone] = prevValue;
        } else {
          delete n[tone];
        }
        return n;
      });
    }
  };

  const saveAll = () => {
    if (Object.keys(outputs).length === 0) {
      toast('Nothing to save yet');
      return;
    }
    const entry: HistoryItem = {
      id: 'r_' + Date.now(),
      sourceText: input,
      outputs: { ...outputs },
      ts: Date.now()
    };
    const updated = [entry, ...savedHistory.slice(0, 29)];
    setSavedHistory(updated);
    localStorage.setItem('wonderpads_repurpose_history', JSON.stringify(updated));
    toast('Saved to history! 🌸');
  };

  const insertBlock = (block: CopyBlock) => {
    setInput((prev) => (prev ? prev + '\n\n' : '') + block.content);
    setShowBlocks(false);
    toast(`Added "${block.title}"`);
  };

  const loadIdeas = async () => {
    setShowIdeas(true);
    setIdeasLoading(true);
    try {
      const list = await aiGenerateIdeas({
        provider: aiProvider,
        products: BRAND_PRODUCTS
      });
      setIdeas(list);
    } catch (e) {
      console.error(e);
      toast("Couldn't load ideas — try again");
      setShowIdeas(false);
    }
    setIdeasLoading(false);
  };

  const useIdea = (idea: ContentIdea) => {
    setInput(idea.seed || idea.title || '');
    setShowIdeas(false);
    toast('Idea loaded! ✨');
  };

  const clearAll = () => {
    if (!input && Object.keys(outputs).length === 0) return;
    if (window.confirm('Clear input and outputs?')) {
      setInput('');
      setOutputs({});
      toast('Cleared');
    }
  };

  const handlePasteIdeaInput = async () => {
    try {
      if (navigator.clipboard && typeof navigator.clipboard.readText === 'function') {
        const text = await navigator.clipboard.readText();
        if (text && text.trim()) {
          setInput(text);
          toast('Pasted from clipboard! ✓');
          return;
        } else if (text === '') {
          toast('Clipboard is empty');
          return;
        }
      }
    } catch (e) {
      console.warn('Clipboard read error:', e);
    }
    toast('Press Ctrl+V (or ⌘V) to paste directly into the box');
  };

  const copyOne = async (text: string) => {
    try {
      const ok = await copyTextToClipboard(text);
      if (ok) toast('Copied to clipboard ✓');
      else toast('Copy failed');
    } catch {
      toast('Copy failed');
    }
  };

  const copyOneSimple = async (text: string) => {
    try {
      const simple = toSimpleText(text);
      const ok = await copyTextToClipboard(simple);
      if (ok) toast('Copied as simple text ✓');
      else toast('Copy failed');
    } catch {
      toast('Copy failed');
    }
  };

  const labelMap = (): Record<string, string> => {
    const m: Record<string, string> = {};
    outputKeys.forEach((k) => (m[k] = labelFor(k)));
    return m;
  };

  const copyAllWholeText = async () => {
    const compiled = compileWholeRepurposedText(outputs, outputKeys, activeVariant, labelMap());
    if (!compiled || !compiled.trim()) {
      toast('No generated text to copy');
      return;
    }
    const ok = await copyTextToClipboard(compiled);
    toast(ok ? 'Copied all versions! ✓' : 'Copy failed');
  };

  const copyAllSimpleText = async () => {
    const compiled = compileRepurposedSimpleText(outputs, outputKeys, activeVariant, labelMap());
    if (!compiled || !compiled.trim()) {
      toast('No generated text to copy');
      return;
    }
    const ok = await copyTextToClipboard(compiled);
    toast(ok ? 'Copied all as simple text! ✓' : 'Copy failed');
  };

  return (
    <div className="min-h-screen w-full flex flex-col bg-[#F8EDF5] text-slate-900 font-sans antialiased">
      {Toast}

      {/* Top bar */}
      <div className="sticky top-below-header z-20 h-14 bg-[#FAF0F5]/95 backdrop-blur-md text-slate-900 border-b border-[#E8C5D8] px-3 sm:px-6 lg:px-8 flex items-center justify-between gap-2 sm:gap-4 shrink-0">
        <div className="flex items-center gap-2 sm:gap-3 min-w-0">
          <button
            onClick={onBackToStudio}
            className="h-9 px-3 rounded-xl bg-white hover:bg-[#F3D8E8] text-[#7A2359] border border-[#E8C5D8] flex items-center gap-1.5 transition cursor-pointer text-xs font-bold shadow-2xs whitespace-nowrap shrink-0"
            title="Back to Studio"
          >
            <ArrowLeft className="w-4 h-4 text-[#B85593]" />
            <span>Studio</span>
          </button>
          <div className="h-5 w-[1px] bg-[#E8C5D8] shrink-0" />
          <div className="flex items-center gap-2 min-w-0">
            <Sparkles className="w-4 h-4 text-[#B85593] shrink-0 hidden sm:block" />
            <h1 className="font-extrabold text-sm sm:text-base text-[#361929] leading-tight truncate">
              Content Repurposer
            </h1>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {onOpenContentLibrary && (
            <button
              type="button"
              onClick={onOpenContentLibrary}
              className="h-9 px-3 rounded-xl bg-white hover:bg-[#F3D8E8] text-[#7A2359] border border-[#E8C5D8] flex items-center gap-1.5 transition cursor-pointer text-xs font-bold shadow-2xs whitespace-nowrap shrink-0"
              title={`Browse ${LIBRARY_TOTAL} Wonder Pads posts`}
            >
              <BookOpen className="w-3.5 h-3.5 text-[#B85593]" />
              <span className="hidden sm:inline">{`Library (${LIBRARY_TOTAL})`}</span>
              <span className="sm:hidden">Library</span>
            </button>
          )}
          <button
            onClick={() => setShowHistory(true)}
            className="h-9 px-3 rounded-xl bg-white hover:bg-[#F3D8E8] text-[#7A2359] border border-[#E8C5D8] flex items-center gap-1.5 transition cursor-pointer text-xs font-bold shadow-2xs whitespace-nowrap shrink-0"
            title="Saved Repurpose History"
          >
            <History className="w-3.5 h-3.5 text-[#B85593]" />
            <span>History</span>
          </button>
        </div>
      </div>

      {/* Main scrollable body */}
      <div className="flex-1 w-full max-w-4xl mx-auto px-3.5 sm:px-6 py-4 sm:py-6 space-y-4">
        {/* Hero Header */}
        <div className="space-y-0.5 text-left">
          <span className="text-[11px] font-extrabold text-[#7A2359] uppercase tracking-widest">
            Repurpose Engine
          </span>
          <h2 className="text-2xl sm:text-3xl md:text-4xl font-extrabold text-[#361929] tracking-tight">
            One idea, <span className="text-[#C574A9] italic font-serif">every tone.</span>
          </h2>
          <p className="text-xs sm:text-sm text-[#8C5A78] max-w-xl leading-relaxed">
            Type your thought once. We rewrite the same message in each tone you pick, in your brand voice.
          </p>
        </div>

        {/* Input Section */}
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <label className="block text-xs font-extrabold text-[#7A2359] uppercase tracking-wider">
              Your idea, in your own words
            </label>

            <div className="flex items-center gap-1.5 relative" ref={menuRef}>
              {(linkedProduct || variantCount > 1) && (
                <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-white text-[#7A2359] border border-[#E8C5D8] truncate max-w-[150px]">
                  {[linkedProduct?.name, variantCount > 1 ? `${variantCount} vers.` : null]
                    .filter(Boolean)
                    .join(' · ')}
                </span>
              )}

              <button
                type="button"
                onClick={() => setMenuOpen((v) => !v)}
                className="h-8 px-2.5 rounded-xl bg-white hover:bg-[#FAF0F5] border border-[#E8C5D8] text-[#361929] text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer transition shadow-2xs"
                aria-label="Repurpose options menu"
                title="Ideas, copy blocks, product & variants"
              >
                <Menu className="w-4 h-4 text-[#7A2359]" />
                <span className="hidden sm:inline">Menu</span>
              </button>

              {menuOpen && (
                <div className="absolute right-0 top-full mt-1.5 w-[min(88vw,320px)] bg-white border border-[#E8D5E1] rounded-2xl shadow-xl p-3 z-40 space-y-3">
                  {/* Starters */}
                  <div className="space-y-1">
                    <button
                      type="button"
                      onClick={() => {
                        setMenuOpen(false);
                        loadIdeas();
                      }}
                      className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-extrabold text-[#7A2359] hover:bg-[#FAF0F5] cursor-pointer text-left transition"
                    >
                      <Sparkles className="w-3.5 h-3.5 text-[#B85593] shrink-0" />
                      <span>Give me ideas</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setMenuOpen(false);
                        setShowBlocks((v) => !v);
                      }}
                      className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-bold text-[#361929] hover:bg-[#FAF0F5] cursor-pointer text-left transition"
                    >
                      <BookOpen className="w-3.5 h-3.5 text-[#B85593] shrink-0" />
                      <span>Pull from copy blocks</span>
                    </button>
                  </div>

                  <div className="border-t border-[#F2E4EC]" />

                  {/* Linked Product */}
                  <div className="space-y-1.5 px-1">
                    <span className="text-[10px] font-extrabold text-[#7A2359] uppercase tracking-wider block">
                      Linked Product <span className="font-normal text-[#8C5A78]">(Optional)</span>
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      <button
                        type="button"
                        onClick={() => setLinkedProductId(null)}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition cursor-pointer border ${
                          !linkedProductId
                            ? 'bg-[#F3D8E8] text-[#7A2359] border-[#D892C2]'
                            : 'bg-[#FAF0F5]/60 text-[#8C5A78] border-transparent hover:bg-[#FAF0F5]'
                        }`}
                      >
                        None
                      </button>
                      {BRAND_PRODUCTS.map((p) => {
                        const active = p.id === linkedProductId;
                        return (
                          <button
                            key={p.id}
                            type="button"
                            onClick={() => setLinkedProductId(p.id)}
                            className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition cursor-pointer flex items-center gap-1 border ${
                              active
                                ? 'bg-[#F3D8E8] text-[#7A2359] border-[#D892C2]'
                                : 'bg-[#FAF0F5]/60 text-[#8C5A78] border-transparent hover:bg-[#FAF0F5]'
                            }`}
                            title={`${p.absorbency} • $${p.price}`}
                          >
                            <Package className="w-3 h-3 text-[#B85593] shrink-0" />
                            <span>{p.name}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="border-t border-[#F2E4EC]" />

                  {/* Variants per tone */}
                  <div className="space-y-1.5 px-1">
                    <span className="text-[10px] font-extrabold text-[#7A2359] uppercase tracking-wider block">
                      Versions per tone
                    </span>
                    <div className="bg-[#FAF0F5] border border-[#E8C5D8] rounded-xl p-1 flex items-center gap-1">
                      {[1, 2, 3].map((n) => {
                        const active = n === variantCount;
                        return (
                          <button
                            key={n}
                            type="button"
                            onClick={() => setVariantCount(n)}
                            className={`flex-1 py-1 rounded-lg text-xs font-bold transition cursor-pointer ${
                              active
                                ? 'bg-[#361929] text-white shadow-2xs'
                                : 'text-[#8C5A78] hover:text-[#361929]'
                            }`}
                          >
                            {n === 1 ? '1' : `${n} vers.`}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>

          <textarea
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onPaste={() => toast('Text pasted into box! ✓')}
            placeholder="Paste or type the content you want rewritten, e.g. New organic cotton day pad just dropped with bamboo charcoal core, dual leak-proof snap wings, breathable and washable..."
            rows={5}
            className="w-full p-3.5 sm:p-4 bg-white border border-[#E8C5D8] rounded-2xl text-sm sm:text-base text-[#361929] placeholder-[#8C5A78]/50 focus:outline-none focus:border-[#C574A9] shadow-2xs transition resize-y leading-relaxed"
          />

          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              onClick={handlePasteIdeaInput}
              className="h-8 px-3 rounded-full bg-white hover:bg-[#F3D8E8] text-[#7A2359] border border-[#D892C2] text-xs font-bold flex items-center gap-1.5 transition cursor-pointer shadow-2xs active:scale-95"
              title="Paste text from clipboard"
            >
              <ClipboardPaste className="w-3.5 h-3.5 text-[#B85593]" />
              <span>Paste</span>
            </button>

            {(input || Object.keys(outputs).length > 0) && (
              <button
                type="button"
                onClick={clearAll}
                className="h-8 px-3 rounded-full bg-white hover:bg-rose-50 text-slate-500 hover:text-rose-600 border border-slate-200 text-xs font-bold flex items-center gap-1 transition cursor-pointer ml-auto"
              >
                <X className="w-3.5 h-3.5" />
                <span>Clear</span>
              </button>
            )}
          </div>

          {/* Copy Blocks Dropdown Drawer */}
          {showBlocks && (
            <div className="mt-3 p-4 bg-[#FAF0F5] border border-[#E8C5D8] rounded-2xl space-y-2 animate-in fade-in duration-150">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-extrabold text-[#7A2359] uppercase tracking-wider">
                  Tap a block to insert into your idea:
                </span>
                <button
                  type="button"
                  onClick={() => setShowBlocks(false)}
                  className="text-[#8C5A78] hover:text-[#361929] p-0.5 cursor-pointer"
                  aria-label="Close copy blocks"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="flex flex-wrap gap-2">
                {COPY_BLOCKS.map((block) => (
                  <button
                    key={block.id}
                    type="button"
                    onClick={() => insertBlock(block)}
                    className="px-3 py-1.5 bg-white hover:bg-[#F8EDF5] border border-[#E8C5D8] hover:border-[#C574A9] rounded-xl text-xs font-semibold text-[#361929] transition cursor-pointer shadow-2xs"
                    title={block.content}
                  >
                    {block.title}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Tone chips: pick one or more, no platform needed */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-extrabold text-[#7A2359] uppercase tracking-wider block">
              Rewrite it in…
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setSelectedVoices(VOICE_RULES.map((v) => v.label))}
                className="text-[11px] font-bold text-[#7A2359] hover:underline cursor-pointer"
              >
                Select all
              </button>
              <button
                type="button"
                onClick={() => setSelectedVoices(DEFAULT_ACTIVE_TONES)}
                className="text-[11px] font-bold text-[#8C5A78] hover:text-[#7A2359] cursor-pointer"
              >
                Reset
              </button>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            {VOICE_RULES.map((r) => {
              const active = selectedVoices.includes(r.label);
              return (
                <button
                  key={r.label}
                  type="button"
                  onClick={() => toggleVoice(r.label)}
                  aria-pressed={active}
                  title={r.desc}
                  className={`px-3 py-1.5 rounded-full text-xs font-bold border transition cursor-pointer flex items-center gap-1.5 ${
                    active
                      ? 'bg-[#361929] text-white border-[#361929]'
                      : 'bg-white text-[#7A2359] border-[#E8C5D8] hover:bg-[#FAF0F5]'
                  }`}
                >
                  {active && <Check className="w-3 h-3 stroke-[3]" />}
                  <span>{r.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Gemini Toggle */}
        <div className="flex items-center justify-between gap-2 px-3.5 py-2.5 bg-white border border-[#E8C5D8] rounded-2xl shadow-2xs">
          <button
            type="button"
            role="switch"
            aria-checked={aiProvider === 'gemini'}
            onClick={() =>
              setAiProvider((prev) => (prev === 'gemini' ? 'built-in' : 'gemini'))
            }
            className="flex items-center gap-2.5 cursor-pointer group"
            title={
              aiProvider === 'gemini'
                ? 'Gemini AI active (tap to switch to built-in)'
                : 'Gemini AI off (tap to turn Gemini AI on)'
            }
          >
            <span className="flex items-center gap-1.5 text-xs font-extrabold text-[#361929]">
              <Sparkles
                className={`w-3.5 h-3.5 transition ${
                  aiProvider === 'gemini' ? 'text-[#C574A9]' : 'text-[#8C5A78]/60'
                }`}
              />
              <span>Gemini</span>
            </span>
            <span
              className={`w-9 h-5 rounded-full p-0.5 transition-colors flex items-center ${
                aiProvider === 'gemini' ? 'bg-[#361929]' : 'bg-[#E8D5E1]'
              }`}
            >
              <span
                className={`w-4 h-4 rounded-full bg-white shadow-2xs transition-transform ${
                  aiProvider === 'gemini' ? 'translate-x-4' : 'translate-x-0'
                }`}
              />
            </span>
          </button>
          <span className="text-[11px] font-bold text-[#8C5A78] tabular-nums">
            {tones.length} {tones.length === 1 ? 'tone' : 'tones'} selected
          </span>
        </div>

        {/* Primary Action Button */}
        <button
          onClick={runRepurpose}
          disabled={loading}
          className="w-full py-3.5 px-6 rounded-2xl bg-[#C574A9] hover:bg-[#B35E96] active:bg-[#9E4D82] text-white font-extrabold text-base shadow-md transition-all cursor-pointer flex items-center justify-center gap-2 active:scale-98 disabled:opacity-50"
        >
          <Sparkles className={`w-5 h-5 text-white ${loading ? 'animate-spin' : ''}`} />
          <span>
            {loading
              ? 'Rewriting in your tones…'
              : tones.length === 1
              ? `Rewrite in ${tones[0]} tone`
              : `Rewrite in ${tones.length} tones`}
          </span>
        </button>

        {/* Outputs Feed */}
        {outputKeys.length > 0 && (
          <div className="space-y-4 pt-2">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white border border-[#E8C5D8] p-3.5 sm:p-4 rounded-2xl shadow-xs">
              <div className="flex items-center gap-2">
                <span className="text-xs font-extrabold text-[#7A2359] tracking-tight">
                  Rewritten Versions · <span className="font-mono tabular-nums">{outputKeys.length}</span>
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  onClick={copyAllWholeText}
                  className="h-8 px-3 rounded-xl bg-[#F3D8E8] hover:bg-[#E8B8D8] text-[#7A2359] border border-[#D892C2] text-xs font-bold flex items-center gap-1.5 transition cursor-pointer whitespace-nowrap shadow-2xs"
                  title="Copy every version into one document"
                >
                  <Copy className="w-3.5 h-3.5 text-[#B85593]" />
                  <span>Copy Whole Texts</span>
                </button>

                <button
                  onClick={copyAllSimpleText}
                  className="h-8 px-3 rounded-xl bg-white hover:bg-[#FAF0F5] text-[#7A2359] border border-[#E8C5D8] text-xs font-bold flex items-center gap-1.5 transition cursor-pointer whitespace-nowrap shadow-2xs"
                  title="Copy all versions as clean, simple text"
                >
                  <FileText className="w-3.5 h-3.5 text-[#8C5A78]" />
                  <span>Simple Text</span>
                </button>

                <button
                  onClick={saveAll}
                  className="h-8 px-3 rounded-xl bg-white hover:bg-[#FAF0F5] text-[#8C5A78] hover:text-[#7A2359] border border-[#E8C5D8] text-xs font-bold flex items-center gap-1.5 transition cursor-pointer whitespace-nowrap shadow-2xs"
                  title="Save all versions"
                >
                  <Save className="w-3.5 h-3.5 text-[#8C5A78]" />
                  <span>Save all</span>
                </button>
              </div>
            </div>

            {outputKeys.map((k) => {
              const val = outputs[k];
              const variants = Array.isArray(val) ? val : [val];
              const activeIdx = activeVariant[k] || 0;
              const currentText = variants[activeIdx];
              const isLoading = currentText === '__LOADING__';

              return (
                <RpOutputCard
                  key={k}
                  platformKey={k}
                  title={labelFor(k)}
                  text={currentText}
                  isLoading={isLoading}
                  variants={variants}
                  activeIdx={activeIdx}
                  onSwitchVariant={(i) => setActiveVariant((prev) => ({ ...prev, [k]: i }))}
                  onCopy={() => copyOne(currentText)}
                  onCopySimple={() => copyOneSimple(currentText)}
                  onRegen={() => regenerateOne(k)}
                  onEdit={(newText) =>
                    setOutputs((prev) => {
                      const v = prev[k];
                      if (Array.isArray(v)) {
                        const next = [...v];
                        next[activeIdx] = newText;
                        return { ...prev, [k]: next };
                      }
                      return { ...prev, [k]: newText };
                    })
                  }
                />
              );
            })}
          </div>
        )}

        {/* Empty State */}
        {outputKeys.length === 0 && !loading && (
          <div className="text-center py-12 px-4 bg-white border border-dashed border-[#E8C5D8] rounded-3xl space-y-2">
            <span className="text-4xl">🌸</span>
            <h3 className="text-base font-extrabold text-[#361929]">
              Your rewrites will bloom here.
            </h3>
            <p className="text-xs text-[#8C5A78] max-w-sm mx-auto">
              Add your content above, pick the tones you want, and tap the button to get the same message in each tone.
            </p>
          </div>
        )}
      </div>

      {/* Ideas Modal */}
      {showIdeas && (
        <IdeasModal
          ideas={ideas}
          loading={ideasLoading}
          onClose={() => setShowIdeas(false)}
          onPick={useIdea}
          onRegen={loadIdeas}
        />
      )}

      {/* History Modal */}
      <HistoryCalendarModal
        isOpen={showHistory}
        onClose={() => setShowHistory(false)}
        history={savedHistory}
        onLoadHistory={(item) => {
          setInput(item.sourceText);
          setOutputs(item.outputs);
          setActiveVariant({});
          toast('Loaded saved session! ✨');
        }}
        onDeleteHistory={(id) => {
          const updated = savedHistory.filter((h) => h.id !== id);
          setSavedHistory(updated);
          localStorage.setItem('wonderpads_repurpose_history', JSON.stringify(updated));
        }}
      />
    </div>
  );
}
