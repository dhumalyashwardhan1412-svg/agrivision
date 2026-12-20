import React, { useState, useRef, useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import {
  Bot,
  Send,
  X,
  Sparkles,
  User as UserIcon,
  RefreshCw,
  Volume2,
  AlertCircle,
  Mic,
  Zap,
  Sprout,
  Stethoscope,
  FlaskConical,
  CloudSun,
  TrendingUp,
  ShieldCheck,
  SquarePen,
  ArrowUpRight
} from 'lucide-react';
import { aiApi } from '../../services/aiApi';
import { AIChatMessage } from '../../types';
import { useLanguage } from '../../context/LanguageContext';
import { useSpeechRecognition } from '../../hooks/useSpeechRecognition';
import { useSpeechSynthesis } from '../../hooks/useSpeechSynthesis';
import { VoiceInputButton } from '../voice/VoiceInputButton';
import { VoiceOutputControl } from '../voice/VoiceOutputControl';
import { LanguageSelector } from '../common/LanguageSelector';
import { useDialogAccessibility } from '../../hooks/useDialogAccessibility';
import { formatTimeOnly } from '../../utils/formatters';

interface AgriGuideDrawerProps {
  farmId?: number;
}

/**
 * Render inline **bold**, *italic*, and `code` segments safely as React elements without HTML injection.
 */
function renderInlineFormatting(text: string): React.ReactNode[] {
  const segments = text.split(/(\*\*[^*]+\*\*|\*[^*\n]+\*|`[^`]+`)/g);
  return segments.map((seg, idx) => {
    if (seg.startsWith('**') && seg.endsWith('**') && seg.length > 4) {
      return (
        <strong key={idx} className="font-semibold text-slate-900">
          {seg.slice(2, -2)}
        </strong>
      );
    }
    if (seg.startsWith('*') && seg.endsWith('*') && seg.length > 2) {
      return (
        <em key={idx} className="italic text-slate-700">
          {seg.slice(1, -1)}
        </em>
      );
    }
    if (seg.startsWith('`') && seg.endsWith('`') && seg.length > 2) {
      return (
        <code
          key={idx}
          className="px-1.5 py-0.5 rounded-md bg-emerald-50 text-emerald-900 border border-emerald-200/70 font-mono text-[11px]"
        >
          {seg.slice(1, -1)}
        </code>
      );
    }
    return <React.Fragment key={idx}>{seg}</React.Fragment>;
  });
}

/**
 * Lightweight bespoke Nature-Tech botanical AI emblem for the AgriGuide welcome experience.
 */
const AgriGuideEmblem: React.FC = () => (
  <div className="relative inline-flex items-center justify-center w-20 h-20 mx-auto">
    <span
      className="absolute inset-0 rounded-full bg-emerald-200/35 blur-md"
      aria-hidden="true"
    />
    <span
      className="absolute inset-1 rounded-3xl bg-gradient-to-br from-emerald-100/80 via-white to-teal-50/90 border border-emerald-200/70 shadow-sm rotate-6"
      aria-hidden="true"
    />
    <div className="relative w-14 h-14 rounded-2xl bg-gradient-to-br from-emerald-500 via-emerald-600 to-[#08442f] text-white shadow-lg shadow-emerald-900/20 border border-emerald-300/40 flex items-center justify-center agriguide-avatar-glow">
      <svg
        viewBox="0 0 32 32"
        className="w-7 h-7"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
      >
        <path
          d="M16 25V13"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
        />
        <path
          d="M16 18C16 13.5 19.5 10 24.5 10C24.5 15 21 18.5 16 18.5"
          stroke="currentColor"
          strokeWidth="1.9"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M16 15.5C16 11.5 12.8 8.5 8 8.5C8 13 11.2 16 16 16"
          stroke="currentColor"
          strokeWidth="1.9"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <circle cx="24" cy="6" r="1.6" fill="#A7F3D0" />
        <circle cx="9.5" cy="23.5" r="1.1" fill="#6EE7B7" />
      </svg>
    </div>
  </div>
);

/**
 * Format assistant messages into readable paragraphs, bulleted lists, and numbered lists.
 */
function renderFormattedMessage(text: string, isUser: boolean): React.ReactNode {
  if (isUser) {
    return <p className="whitespace-pre-line break-words">{text}</p>;
  }

  const lines = text.replace(/\r\n/g, '\n').split('\n');
  const blocks: React.ReactNode[] = [];
  let listItems: { ordered: boolean; text: string }[] = [];
  let listType: 'ul' | 'ol' | null = null;

  const flushList = (keyPrefix: string | number) => {
    if (!listItems.length || !listType) return;
    if (listType === 'ol') {
      blocks.push(
        <ol key={`ol-${keyPrefix}`} className="list-decimal pl-4 space-y-1 my-1.5 text-slate-700">
          {listItems.map((item, i) => (
            <li key={i} className="pl-0.5 leading-relaxed">
              {renderInlineFormatting(item.text)}
            </li>
          ))}
        </ol>
      );
    } else {
      blocks.push(
        <ul key={`ul-${keyPrefix}`} className="space-y-1 my-1.5 text-slate-700">
          {listItems.map((item, i) => (
            <li key={i} className="flex items-start gap-2 leading-relaxed">
              <span className="mt-1.5 w-1.5 h-1.5 rounded-full bg-emerald-500 shrink-0" aria-hidden="true" />
              <span>{renderInlineFormatting(item.text)}</span>
            </li>
          ))}
        </ul>
      );
    }
    listItems = [];
    listType = null;
  };

  lines.forEach((rawLine, index) => {
    const line = rawLine.trim();
    if (!line) {
      flushList(index);
      return;
    }

    const headingMatch = line.match(/^#{1,3}\s+(.*)$/);
    const bulletMatch = line.match(/^(?:[-*•])\s+(.*)$/);
    const numberMatch = line.match(/^\d+[.)]\s+(.*)$/);

    if (headingMatch) {
      flushList(index);
      blocks.push(
        <h4 key={`h-${index}`} className="font-bold text-slate-900 pt-1 text-xs sm:text-sm leading-snug">
          {renderInlineFormatting(headingMatch[1])}
        </h4>
      );
    } else if (bulletMatch) {
      if (listType === 'ol') flushList(index);
      listType = 'ul';
      listItems.push({ ordered: false, text: bulletMatch[1] });
    } else if (numberMatch) {
      if (listType === 'ul') flushList(index);
      listType = 'ol';
      listItems.push({ ordered: true, text: numberMatch[1] });
    } else {
      flushList(index);
      blocks.push(
        <p key={`p-${index}`} className="leading-relaxed break-words">
          {renderInlineFormatting(line)}
        </p>
      );
    }
  });

  flushList('end');
  return <div className="space-y-1.5">{blocks}</div>;
}

export const AgriGuideDrawer: React.FC<AgriGuideDrawerProps> = ({ farmId }) => {
  const { language, preferredLanguage, t } = useLanguage();
  const location = useLocation();
  const isRegisterPage = location.pathname === '/register';
  const [isOpen, setIsOpen] = useState<boolean>(false);
  const [isMobileKeyboardOpen, setIsMobileKeyboardOpen] = useState<boolean>(false);
  const drawerRef = useRef<HTMLDivElement | null>(null);
  useDialogAccessibility(
    isOpen,
    () => {
      setIsOpen(false);
    },
    drawerRef
  );

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const handleViewportResize = () => {
      if (!window.visualViewport) return;
      const isCompact = window.innerWidth < 1280;
      const keyboardLikelyOpen = window.visualViewport.height < window.innerHeight * 0.76;
      setIsMobileKeyboardOpen(isCompact && keyboardLikelyOpen);
    };
    const handleFocusIn = (e: FocusEvent) => {
      if (
        isRegisterPage &&
        window.innerWidth < 1280 &&
        e.target instanceof HTMLElement &&
        ['INPUT', 'TEXTAREA', 'SELECT'].includes(e.target.tagName)
      ) {
        setIsMobileKeyboardOpen(true);
      }
    };
    const handleFocusOut = () => {
      if (!isRegisterPage) return;
      window.setTimeout(() => {
        const active = document.activeElement;
        const stillInField =
          active instanceof HTMLElement && ['INPUT', 'TEXTAREA', 'SELECT'].includes(active.tagName);
        if (!stillInField) {
          setIsMobileKeyboardOpen(false);
        }
      }, 120);
    };
    window.visualViewport?.addEventListener('resize', handleViewportResize);
    document.addEventListener('focusin', handleFocusIn);
    document.addEventListener('focusout', handleFocusOut);
    return () => {
      window.visualViewport?.removeEventListener('resize', handleViewportResize);
      document.removeEventListener('focusin', handleFocusIn);
      document.removeEventListener('focusout', handleFocusOut);
    };
  }, [isRegisterPage]);

  const [messages, setMessages] = useState<AIChatMessage[]>([]);
  const [input, setInput] = useState<string>('');
  const [isLoading, setIsLoading] = useState<boolean>(false);

  // Voice Output hook
  const {
    isSpeaking,
    isPaused,
    currentSpeakingText,
    errorMessage: ttsError,
    voiceNotice: ttsNotice,
    speak,
    pause,
    resume,
    stop
  } = useSpeechSynthesis();
  const [speakingMessageId, setSpeakingMessageId] = useState<string | null>(null);

  // Voice Input hook
  const {
    isListening,
    interimTranscript,
    voiceState,
    errorMessage: voiceError,
    startListening,
    stopListening,
    resetTranscript
  } = useSpeechRecognition((finalText) => {
    if (finalText && finalText.trim()) {
      handleSend(finalText.trim());
    }
  });

  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (isOpen) {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, isOpen, interimTranscript, isLoading]);

  const handleSend = async (queryText?: string) => {
    const textToSend = (queryText ?? input).trim();
    if (!textToSend || isLoading) return;

    if (isListening) {
      stopListening();
    }
    resetTranscript();

    const userMsg: AIChatMessage = {
      id: Date.now().toString(),
      sender: 'user',
      text: textToSend,
      timestamp: formatTimeOnly(new Date(), language)
    };

    setMessages((prev) => [...prev, userMsg]);
    setInput('');
    setIsLoading(true);

    try {
      const res = await aiApi.chat(textToSend, farmId, undefined, preferredLanguage);
      const assistantMsg: AIChatMessage = {
        id: (Date.now() + 1).toString(),
        sender: 'assistant',
        text: res.response,
        timestamp: formatTimeOnly(new Date(), language),
        suggested_actions: res.suggested_actions,
        source: res.source
      };
      setMessages((prev) => [...prev, assistantMsg]);
    } catch (err) {
      console.error('Chat error', err);
      const errorMsg: AIChatMessage = {
        id: (Date.now() + 1).toString(),
        sender: 'assistant',
        text: t(
          'agriGuide.serviceFallbackMsg',
          'AgriGuide AI is temporarily unable to reach the server. Please verify your network connection.'
        ),
        timestamp: formatTimeOnly(new Date(), language)
      };
      setMessages((prev) => [...prev, errorMsg]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleMicToggle = () => {
    if (isListening) {
      stopListening();
    } else {
      stop();
      startListening(preferredLanguage);
    }
  };

  const handleNewConversation = () => {
    if (isListening) {
      stopListening();
    }
    resetTranscript();
    stop();
    setSpeakingMessageId(null);
    setInput('');
    setMessages([]);
    setTimeout(() => inputRef.current?.focus(), 50);
  };

  const suggestionCards = [
    {
      id: 'disease',
      title: t('agriGuide.cards.diseaseTitle', 'Crop Disease Detection'),
      desc: t('agriGuide.cards.diseaseDesc', 'Symptoms & effective remedies'),
      prompt: t(
        'agriGuide.cards.diseasePrompt',
        'How do I identify common crop diseases early and treat them effectively?'
      ),
      icon: Stethoscope,
      accent: 'bg-emerald-50 text-emerald-700 border-emerald-200/80 group-hover:bg-emerald-100'
    },
    {
      id: 'soil',
      title: t('agriGuide.cards.soilTitle', 'Soil Health & Fertilizers'),
      desc: t('agriGuide.cards.soilDesc', 'NPK balance, pH & nutrients'),
      prompt: t(
        'agriGuide.cards.soilPrompt',
        'How can I improve soil health and balance NPK fertilizers for better yield?'
      ),
      icon: FlaskConical,
      accent: 'bg-teal-50 text-teal-700 border-teal-200/80 group-hover:bg-teal-100'
    },
    {
      id: 'weather',
      title: t('agriGuide.cards.weatherTitle', 'Weather & Farming Advice'),
      desc: t('agriGuide.cards.weatherDesc', 'Irrigation & seasonal care'),
      prompt: t(
        'agriGuide.cards.weatherPrompt',
        'What seasonal irrigation and weather precautions should I take for my crops?'
      ),
      icon: CloudSun,
      accent: 'bg-emerald-50/90 text-emerald-800 border-emerald-200/80 group-hover:bg-emerald-100'
    },
    {
      id: 'mandi',
      title: t('agriGuide.cards.mandiTitle', "Today's Mandi Prices"),
      desc: t('agriGuide.cards.mandiDesc', 'Market trends & selling tips'),
      prompt: t(
        'agriGuide.cards.mandiPrompt',
        'What are the current mandi market trends and smart strategies for selling crops?'
      ),
      icon: TrendingUp,
      accent: 'bg-teal-50/90 text-teal-800 border-teal-200/80 group-hover:bg-teal-100'
    },
    {
      id: 'cropRec',
      title: t('agriGuide.cards.cropRecTitle', 'Crop Recommendations'),
      desc: t('agriGuide.cards.cropRecDesc', 'Best crops for soil & season'),
      prompt: t(
        'agriGuide.cards.cropRecPrompt',
        'Which profitable crops are best suited for the current season and soil type?'
      ),
      icon: Sprout,
      accent: 'bg-emerald-50 text-emerald-700 border-emerald-200/80 group-hover:bg-emerald-100'
    },
    {
      id: 'pest',
      title: t('agriGuide.cards.pestTitle', 'Organic Pest Management'),
      desc: t('agriGuide.cards.pestDesc', 'Neem & eco-friendly sprays'),
      prompt: t(
        'agriGuide.cards.pestPrompt',
        'What are the best organic pest management practices to protect crops naturally?'
      ),
      icon: ShieldCheck,
      accent: 'bg-teal-50 text-emerald-700 border-emerald-200/80 group-hover:bg-emerald-100'
    }
  ];

  return (
    <>
      {/* Premium Floating Action Button */}
      <button
        type="button"
        onClick={() => setIsOpen(true)}
        aria-label={t('agriGuide.title', 'Ask AgriGuide AI')}
        title={t('agriGuide.title', 'Ask AgriGuide AI')}
        className={`fixed z-40 group flex items-center justify-center bg-gradient-to-r from-[#063D2E] via-[#075E45] to-[#079B70] text-white font-bold shadow-xl shadow-[#063D2E]/25 hover:shadow-[#079B70]/35 hover:-translate-y-0.5 hover:scale-[1.03] active:scale-[0.98] transition-all duration-200 motion-reduce:transform-none motion-reduce:transition-none border border-emerald-300/30 focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400 rounded-full ${
          isRegisterPage
            ? 'bottom-[max(0.75rem,env(safe-area-inset-bottom))] right-3 xl:bottom-6 xl:right-6 w-10 h-10 p-0 xl:w-auto xl:h-auto xl:gap-2.5 xl:pl-2.5 xl:pr-4 xl:py-2'
            : 'bottom-[max(1rem,env(safe-area-inset-bottom))] right-4 sm:bottom-6 sm:right-6 gap-2.5 pl-2.5 pr-4 py-2'
        } ${
          isMobileKeyboardOpen
            ? 'opacity-0 pointer-events-none scale-90'
            : 'opacity-100'
        }`}
      >
        <span className="relative w-8 h-8 rounded-full bg-gradient-to-br from-emerald-400 to-teal-500 text-[#063D2E] flex items-center justify-center shadow-inner shrink-0 agriguide-avatar-glow">
          <Sparkles className="w-4 h-4 fill-[#063D2E]/10" aria-hidden="true" />
          <span
            className="absolute -top-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-lime-300 ring-2 ring-[#063D2E]"
            aria-hidden="true"
          />
        </span>
        <span
          className={`text-xs sm:text-sm tracking-tight whitespace-nowrap ${
            isRegisterPage ? 'hidden xl:inline' : ''
          }`}
        >
          {t('agriGuide.title', 'Ask AgriGuide AI')}
        </span>
      </button>

      {/* Slide-over AI Drawer */}
      {isOpen && (
        <div
          className="fixed inset-0 z-50 flex justify-end overflow-hidden"
          role="dialog"
          aria-modal="true"
          aria-label={t('agriGuide.drawerAria', 'AgriGuide AI Assistant')}
        >
          {/* Glass Backdrop */}
          <div
            className="fixed inset-0 bg-slate-950/45 backdrop-blur-[2px] animate-in fade-in duration-200 motion-reduce:animate-none"
            onClick={() => setIsOpen(false)}
            aria-hidden="true"
          />

          {/* Drawer Container */}
          <div
            ref={drawerRef}
            tabIndex={-1}
            className="relative w-full max-w-full sm:max-w-[480px] md:max-w-[510px] h-[100dvh] bg-white sm:rounded-l-3xl shadow-2xl border-l border-emerald-900/10 flex flex-col z-10 overflow-hidden animate-in slide-in-from-right duration-300 motion-reduce:animate-none focus:outline-none"
          >
            {/* Redesigned Forest-Emerald Header */}
            <header className="relative px-3.5 py-3 sm:px-5 sm:py-4 bg-gradient-to-br from-[#052419] via-[#083324] to-[#0b3d2b] text-white border-b border-emerald-400/20 shrink-0 overflow-hidden">
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top_right,rgba(16,185,129,0.22),transparent_65%)]"
              />
              <div className="relative flex items-center justify-between gap-2 min-w-0">
                {/* Brand Avatar + Title + Online Status */}
                <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
                  <div className="relative w-10 h-10 rounded-2xl bg-gradient-to-br from-emerald-400 via-emerald-500 to-teal-600 text-white flex items-center justify-center shadow-lg shadow-emerald-950/50 border border-white/25 shrink-0 agriguide-avatar-glow">
                    <Sprout className="w-5 h-5" aria-hidden="true" />
                    <span
                      className="absolute -bottom-0.5 -right-0.5 flex h-3 w-3"
                      aria-hidden="true"
                    >
                      <span className="animate-ping motion-reduce:animate-none absolute inline-flex h-full w-full rounded-full bg-emerald-300 opacity-75" />
                      <span className="relative inline-flex rounded-full h-3 w-3 bg-emerald-400 border-2 border-[#072d21]" />
                    </span>
                  </div>

                  <div className="min-w-0">
                    <div className="flex items-center gap-2 min-w-0">
                      <h2 className="text-sm sm:text-base font-extrabold tracking-tight text-white truncate">
                        {t('agriGuide.headerTitle', 'AgriGuide AI')}
                      </h2>
                      <span className="hidden sm:inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-400/15 border border-emerald-300/25 text-[10px] font-semibold text-emerald-100 shrink-0">
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" aria-hidden="true" />
                        <span>{t('agriGuide.onlineStatus', 'Online')}</span>
                      </span>
                    </div>
                    <p className="text-[11px] sm:text-xs text-emerald-100/80 font-medium leading-tight mt-0.5">
                      {t('agriGuide.subtitleCompanion', 'Your Intelligent Farming Companion')}
                    </p>
                  </div>
                </div>

                {/* Header Action Controls */}
                <div className="flex items-center gap-1.5 shrink-0">
                  <LanguageSelector variant="dark" />

                  <button
                    type="button"
                    onClick={handleNewConversation}
                    aria-label={t('agriGuide.newConversation', 'New conversation')}
                    title={t('agriGuide.newConversation', 'New conversation')}
                    className="min-w-[36px] min-h-[36px] p-2 rounded-xl bg-white/10 hover:bg-white/20 text-emerald-50 border border-white/15 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400 flex items-center justify-center"
                  >
                    <SquarePen className="w-4 h-4" aria-hidden="true" />
                  </button>

                  <button
                    type="button"
                    onClick={() => setIsOpen(false)}
                    aria-label={t('agriGuide.closeDrawerAria', 'Close AgriGuide drawer')}
                    title={t('agriGuide.closeDrawerAria', 'Close AgriGuide drawer')}
                    className="min-w-[36px] min-h-[36px] p-2 rounded-xl bg-white/10 hover:bg-rose-500/25 hover:border-rose-300/30 text-white border border-white/15 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400 flex items-center justify-center"
                  >
                    <X className="w-4 h-4" aria-hidden="true" />
                  </button>
                </div>
              </div>
            </header>

            {/* Main Chat Surface with subtle natural mint background treatment */}
            <div className="relative flex-1 min-h-0 overflow-y-auto overflow-x-hidden bg-gradient-to-b from-[#f3faf6] via-[#f9fcfb] to-white px-3.5 pt-4 pb-6 sm:px-5 sm:pt-5">
              {/* Subtle Organic Aura Accent (non-intrusive backdrop) */}
              <div
                aria-hidden="true"
                className="pointer-events-none fixed sm:absolute inset-0 overflow-hidden"
              >
                <div className="absolute -top-16 -right-16 w-56 h-56 rounded-full bg-emerald-200/20 blur-3xl" />
                <div className="absolute bottom-12 -left-16 w-48 h-48 rounded-full bg-teal-100/25 blur-3xl" />
              </div>

              <div className="relative z-10">
              {messages.length === 0 ? (
                <div className="flex flex-col justify-start gap-5 pt-1 sm:pt-3 agriguide-msg-enter">
                  {/* Welcome Hero */}
                  <div className="text-center pt-1 sm:pt-3 px-2 space-y-3">
                    <AgriGuideEmblem />
                    <div className="space-y-1.5">
                      <h3 className="text-lg sm:text-[21px] font-extrabold text-slate-900 tracking-tight">
                        {t('agriGuide.welcomeHeading', 'Namaste! Welcome to AgriGuide AI')}
                      </h3>
                      <p className="text-xs sm:text-sm text-slate-600 leading-relaxed max-w-sm mx-auto">
                        {t(
                          'agriGuide.welcomeSubheading',
                          'Your intelligent farming companion is here to help you make smarter agricultural decisions.'
                        )}
                      </p>
                    </div>
                  </div>

                  {/* Six Interactive Suggestion Cards */}
                  <div className="space-y-2.5 pb-1">
                    <div className="flex items-center gap-2 px-1">
                      <Zap className="w-3.5 h-3.5 text-emerald-600 shrink-0" aria-hidden="true" />
                      <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                        {t('agriGuide.quickTopicsTitle', 'Choose a topic to get started')}
                      </span>
                    </div>

                    <div className="grid grid-cols-1 min-[360px]:grid-cols-2 gap-2.5">
                      {suggestionCards.map((card) => {
                        const IconComponent = card.icon;
                        return (
                          <button
                            key={card.id}
                            type="button"
                            onClick={() => handleSend(card.prompt)}
                            disabled={isLoading}
                            className="group relative h-full flex flex-col justify-between items-start text-left p-3.5 rounded-2xl bg-white/95 hover:bg-emerald-50/55 border border-emerald-950/[0.08] hover:border-emerald-400/60 shadow-[0_2px_10px_-4px_rgba(6,78,59,0.08)] hover:shadow-[0_10px_22px_-8px_rgba(6,78,59,0.16)] hover:-translate-y-0.5 transition-all duration-200 motion-reduce:transform-none motion-reduce:transition-none focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 min-w-0"
                          >
                            <div className="w-full flex items-center justify-between gap-2 mb-2.5">
                              <span
                                className={`w-8 h-8 rounded-xl border flex items-center justify-center shrink-0 transition-transform duration-200 group-hover:scale-105 motion-reduce:transform-none ${card.accent}`}
                              >
                                <IconComponent className="w-4 h-4" aria-hidden="true" />
                              </span>
                              <ArrowUpRight
                                className="w-3.5 h-3.5 text-slate-300 group-hover:text-emerald-600 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-all shrink-0 motion-reduce:transform-none"
                                aria-hidden="true"
                              />
                            </div>
                            <div className="w-full space-y-1">
                              <span className="block text-[12.5px] sm:text-[13px] font-bold text-slate-800 group-hover:text-emerald-950 leading-snug line-clamp-2">
                                {card.title}
                              </span>
                              <span className="block text-[11px] text-slate-500 leading-snug line-clamp-2">
                                {card.desc}
                              </span>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              ) : (
                <div className="space-y-4">
                  {messages.map((m) => {
                    const isUser = m.sender === 'user';
                    const isThisSpeaking =
                      isSpeaking &&
                      (speakingMessageId ? speakingMessageId === m.id : currentSpeakingText === m.text);

                    return (
                      <div
                        key={m.id}
                        className={`flex flex-col agriguide-msg-enter ${
                          isUser ? 'items-end' : 'items-start'
                        }`}
                      >
                        <div
                          className={`flex items-start gap-2.5 w-full ${
                            isUser ? 'justify-end' : 'justify-start'
                          }`}
                        >
                          {!isUser && (
                            <div
                              aria-hidden="true"
                              className="w-8 h-8 rounded-xl bg-gradient-to-br from-emerald-600 to-teal-700 text-white shadow-sm flex items-center justify-center shrink-0 mt-0.5 border border-emerald-500/30"
                            >
                              <Bot className="w-4 h-4" />
                            </div>
                          )}

                          <div className={`min-w-0 max-w-[85%] ${isUser ? 'items-end flex flex-col' : 'flex-1'}`}>
                            <div
                              className={`px-3.5 py-2.5 sm:px-4 sm:py-3 rounded-2xl text-xs sm:text-[13.5px] leading-relaxed ${
                                isUser
                                  ? 'bg-gradient-to-br from-emerald-600 via-emerald-700 to-agri-800 text-white rounded-tr-md shadow-md shadow-emerald-950/10'
                                  : 'bg-white/95 text-slate-800 rounded-tl-md border border-emerald-100/90 shadow-sm'
                              }`}
                            >
                              {renderFormattedMessage(m.text, isUser)}
                            </div>

                            {/* Metadata & Voice Output Controls */}
                            <div
                              className={`flex flex-wrap items-center gap-2 mt-1.5 px-1 ${
                                isUser ? 'justify-end' : 'justify-between'
                              }`}
                            >
                              <div className="flex flex-wrap items-center gap-1.5 text-[10px] text-slate-400">
                                <span>{m.timestamp}</span>
                                {!isUser && m.source && (
                                  <span className="inline-flex items-center gap-1 text-emerald-700/80 font-medium">
                                    <span aria-hidden="true">•</span>
                                    <span>{m.source}</span>
                                  </span>
                                )}
                              </div>

                              {!isUser && (
                                <VoiceOutputControl
                                  text={m.text}
                                  isSpeakingThis={isThisSpeaking}
                                  isPaused={isPaused}
                                  onSpeak={() => {
                                    setSpeakingMessageId(m.id);
                                    speak(m.text, preferredLanguage);
                                  }}
                                  onPause={pause}
                                  onResume={resume}
                                  onStop={() => {
                                    setSpeakingMessageId(null);
                                    stop();
                                  }}
                                />
                              )}
                            </div>
                          </div>

                          {isUser && (
                            <div
                              aria-hidden="true"
                              className="w-8 h-8 rounded-xl bg-emerald-100 text-emerald-800 border border-emerald-200 flex items-center justify-center shrink-0 mt-0.5 shadow-sm"
                            >
                              <UserIcon className="w-4 h-4" />
                            </div>
                          )}
                        </div>

                        {/* Suggested Follow-up Chips */}
                        {!isUser && m.suggested_actions && m.suggested_actions.length > 0 && (
                          <div className="mt-2.5 flex flex-wrap gap-1.5 pl-10 max-w-full">
                            {m.suggested_actions.map((chip, idx) => (
                              <button
                                key={idx}
                                type="button"
                                onClick={() => handleSend(chip)}
                                disabled={isLoading}
                                className="inline-flex items-center gap-1.5 text-[11px] font-semibold bg-emerald-50/90 hover:bg-emerald-100 text-emerald-900 border border-emerald-200/90 px-2.5 py-1.5 rounded-full transition-all shadow-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 text-left"
                              >
                                <Zap className="w-3 h-3 text-emerald-600 shrink-0" aria-hidden="true" />
                                <span className="break-words">{chip}</span>
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                    );
                  })}

                  {/* Typing Indicator Bubble */}
                  {isLoading && (
                    <div className="flex items-start gap-2.5 agriguide-msg-enter" role="status" aria-live="polite">
                      <div
                        aria-hidden="true"
                        className="w-8 h-8 rounded-xl bg-gradient-to-br from-emerald-600 to-teal-700 text-white shadow-sm flex items-center justify-center shrink-0"
                      >
                        <Bot className="w-4 h-4" />
                      </div>
                      <div className="px-4 py-3 rounded-2xl rounded-tl-md bg-white border border-emerald-100 shadow-sm inline-flex items-center gap-3">
                        <div className="flex items-center gap-1" aria-hidden="true">
                          <span className="w-1.5 h-1.5 rounded-full bg-emerald-600 agriguide-typing-dot" />
                          <span className="w-1.5 h-1.5 rounded-full bg-emerald-600 agriguide-typing-dot" />
                          <span className="w-1.5 h-1.5 rounded-full bg-emerald-600 agriguide-typing-dot" />
                        </div>
                        <span className="text-xs font-medium text-slate-500">
                          {t('agriGuide.typingLabel', 'AgriGuide AI is thinking...')}
                        </span>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Active Voice Recording / Processing Visual Banner */}
              {isListening && (
                <div
                  role="status"
                  aria-live="polite"
                  className="mt-4 p-3 bg-gradient-to-r from-rose-50 via-white to-emerald-50 border border-rose-200 rounded-2xl text-xs text-rose-900 space-y-1.5 shadow-sm agriguide-msg-enter"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 font-bold">
                      <span className="relative flex h-2.5 w-2.5" aria-hidden="true">
                        <span className="animate-ping motion-reduce:animate-none absolute inline-flex h-full w-full rounded-full bg-rose-500 opacity-75" />
                        <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-rose-600" />
                      </span>
                      <span>{t('agriGuide.voiceRecordingActive', 'Listening... Speak clearly into your microphone')}</span>
                    </div>
                    <div className="flex items-center gap-0.5 h-4 shrink-0" aria-hidden="true">
                      <span className="w-0.5 h-3 bg-rose-500 rounded-full agriguide-voice-bar" />
                      <span
                        className="w-0.5 h-4 bg-rose-500 rounded-full agriguide-voice-bar"
                        style={{ animationDelay: '0.15s' }}
                      />
                      <span
                        className="w-0.5 h-2.5 bg-rose-500 rounded-full agriguide-voice-bar"
                        style={{ animationDelay: '0.3s' }}
                      />
                      <span
                        className="w-0.5 h-3.5 bg-rose-500 rounded-full agriguide-voice-bar"
                        style={{ animationDelay: '0.45s' }}
                      />
                    </div>
                  </div>
                  {interimTranscript && (
                    <p className="italic text-slate-700 pl-4 break-words">"{interimTranscript}"</p>
                  )}
                </div>
              )}

              {voiceState === 'PROCESSING' && !isListening && (
                <div
                  role="status"
                  aria-live="polite"
                  className="mt-4 p-2.5 bg-amber-50 border border-amber-200 rounded-2xl text-xs text-amber-900 flex items-center gap-2 shadow-sm"
                >
                  <RefreshCw className="w-3.5 h-3.5 animate-spin motion-reduce:animate-none text-amber-600 shrink-0" aria-hidden="true" />
                  <span className="font-medium">
                    {t('agriGuide.voiceProcessingActive', 'Processing your voice query...')}
                  </span>
                </div>
              )}

              {/* Voice Input / TTS Fallback Notification */}
              {(voiceError || ttsError || ttsNotice) && (
                <div
                  role="status"
                  className="mt-4 p-3 bg-amber-50/90 border border-amber-200 rounded-2xl text-xs text-amber-900 flex items-start gap-2 shadow-sm"
                >
                  <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" aria-hidden="true" />
                  <span className="leading-relaxed break-words">{voiceError || ttsError || ttsNotice}</span>
                </div>
              )}

              <div ref={messagesEndRef} />
              </div>
            </div>

            {/* Bottom Floating-Style Message Composer */}
            <div className="px-3.5 pt-2.5 pb-3 sm:px-5 sm:pb-4 bg-gradient-to-t from-white via-white/95 to-emerald-50/15 backdrop-blur-md border-t border-emerald-950/[0.06] space-y-2 shrink-0">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  handleSend();
                }}
                className="flex items-center gap-1.5 sm:gap-2 p-1.5 rounded-[20px] bg-white border border-emerald-950/10 shadow-[0_8px_24px_-6px_rgba(6,78,59,0.12)] focus-within:border-emerald-500 focus-within:ring-4 focus-within:ring-emerald-500/10 transition-all duration-200 min-w-0"
              >
                <VoiceInputButton
                  isListening={isListening}
                  voiceState={voiceState}
                  onStart={handleMicToggle}
                  onStop={handleMicToggle}
                  size="md"
                  disabled={isLoading}
                />

                <input
                  ref={inputRef}
                  type="text"
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  placeholder={t('agriGuide.composerPlaceholder', 'Ask AgriGuide anything about farming...')}
                  aria-label={t('agriGuide.composerPlaceholder', 'Ask AgriGuide anything about farming...')}
                  className="flex-1 min-w-0 w-full bg-transparent border-0 px-2 py-2 text-xs sm:text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none"
                />

                <button
                  type="submit"
                  disabled={!input.trim() || isLoading}
                  aria-label={t('agriGuide.send', 'Send')}
                  className="shrink-0 inline-flex items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-emerald-600 to-[#0a5438] hover:from-emerald-500 hover:to-emerald-600 disabled:from-slate-200 disabled:to-slate-200 disabled:text-slate-400 disabled:cursor-not-allowed text-white font-bold text-xs px-3.5 py-2.5 min-h-[40px] shadow-sm transition-all duration-200 hover:scale-[1.02] active:scale-[0.98] motion-reduce:transform-none focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500"
                >
                  <Send className="w-3.5 h-3.5" aria-hidden="true" />
                  <span className="hidden min-[380px]:inline">{t('agriGuide.send', 'Send')}</span>
                </button>
              </form>

              <div className="flex flex-wrap items-center justify-between gap-2 text-[10px] text-slate-400 px-1">
                <span className="inline-flex items-center gap-1">
                  <Mic className="w-3 h-3 text-emerald-600/70" aria-hidden="true" />
                  <span>{t('agriGuide.tapToSpeak', 'Tap to Speak')}</span>
                </span>
                <span className="inline-flex items-center gap-1">
                  <Volume2 className="w-3 h-3 text-emerald-600/70" aria-hidden="true" />
                  <span>{t('agriGuide.listenAnswers', 'Listen to answers')}</span>
                </span>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
