import { useState, useEffect, useRef, useCallback } from 'react';
import {
  getLanguageMetadata,
  getSpeechLocaleForLanguage,
  normalizeLanguageCode,
} from '../utils/indianLanguages';
import { useLanguage } from '../context/LanguageContext';

export interface UseSpeechSynthesisReturn {
  isSpeaking: boolean;
  isPaused: boolean;
  isSupported: boolean;
  currentSpeakingText: string | null;
  errorMessage: string | null;
  voiceNotice: string | null;
  speak: (text: string, langCode?: string) => void;
  pause: () => void;
  resume: () => void;
  stop: () => void;
}

export const useSpeechSynthesis = (): UseSpeechSynthesisReturn => {
  const { t } = useLanguage();
  const [isSpeaking, setIsSpeaking] = useState<boolean>(false);
  const [isPaused, setIsPaused] = useState<boolean>(false);
  const [currentSpeakingText, setCurrentSpeakingText] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [voiceNotice, setVoiceNotice] = useState<string | null>(null);
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);

  const isSupported = typeof window !== 'undefined' && 'speechSynthesis' in window;
  const currentUtteranceRef = useRef<SpeechSynthesisUtterance | null>(null);

  // Load available speech synthesis voices
  useEffect(() => {
    if (!isSupported) return;

    const updateVoices = () => {
      const available = window.speechSynthesis.getVoices();
      setVoices(available);
    };

    updateVoices();
    if (window.speechSynthesis.onvoiceschanged !== undefined) {
      window.speechSynthesis.onvoiceschanged = updateVoices;
    }
    return () => {
      if (window.speechSynthesis.onvoiceschanged === updateVoices) {
        window.speechSynthesis.onvoiceschanged = null;
      }
    };
  }, [isSupported]);

  // Clean markdown for pleasant audio narration
  const cleanMarkdownForSpeech = (rawText: string): string => {
    return rawText
      .replace(/\*\*(.*?)\*\*/g, '$1') // remove bold
      .replace(/\*(.*?)\*/g, '$1')     // remove italic
      .replace(/#{1,6}\s+/g, '')       // remove headings
      .replace(/(^|\s)[•*-]\s+/gm, '$1, ') // list bullets to pauses without breaking 19-19-19
      .replace(/\[(.*?)\]\(.*?\)/g, '$1') // links
      .replace(/`{1,3}.*?`{1,3}/gs, '') // code blocks
      .trim();
  };

  const getBestVoice = (
    lang: string = 'en'
  ): { voice: SpeechSynthesisVoice | null; langCode: string; isExactMatch: boolean } => {
    const normalized = normalizeLanguageCode(lang, 'en');
    const targetLocale = getSpeechLocaleForLanguage(normalized);

    const exactVoice = voices.find((v) => v.lang.toLowerCase() === targetLocale.toLowerCase());
    if (exactVoice) return { voice: exactVoice, langCode: targetLocale, isExactMatch: true };

    const prefixVoice = voices.find((v) =>
      v.lang.toLowerCase().startsWith(normalized.toLowerCase())
    );
    if (prefixVoice) return { voice: prefixVoice, langCode: targetLocale, isExactMatch: true };

    // Devanagari-script languages can cleanly fall back to a Hindi Indic voice when native voice is absent
    const devanagariFallbacks = new Set(['mr', 'ne', 'kok', 'doi', 'brx']);
    if (devanagariFallbacks.has(normalized)) {
      const hiFallback = voices.find(
        (v) => v.lang.toLowerCase() === 'hi-in' || v.lang.toLowerCase().startsWith('hi')
      );
      if (hiFallback) return { voice: hiFallback, langCode: targetLocale, isExactMatch: false };
    }

    if (normalized === 'en') {
      const anyEnVoice = voices.find((v) => v.lang.toLowerCase().startsWith('en'));
      if (anyEnVoice) return { voice: anyEnVoice, langCode: targetLocale, isExactMatch: true };
    }

    return { voice: null, langCode: targetLocale, isExactMatch: false };
  };

  const speak = useCallback(
    (text: string, langCode: string = 'en') => {
      setErrorMessage(null);
      setVoiceNotice(null);

      if (!isSupported) {
        setErrorMessage(
          t('voice.ttsUnsupported', 'Text-to-speech is not supported in this browser. You can still read responses normally.')
        );
        return;
      }

      // Stop any existing playback before assigning new utterance ref
      currentUtteranceRef.current = null;
      window.speechSynthesis.cancel();

      const cleanedText = cleanMarkdownForSpeech(text);
      if (!cleanedText) return;

      const meta = getLanguageMetadata(langCode);
      const { voice, langCode: selectedLang, isExactMatch } = getBestVoice(langCode);

      if (!voice && voices.length > 0) {
        setVoiceNotice(
          t(
            'voice.ttsVoiceUnavailable',
            'Native {name} ({native}) voice is unavailable in this browser. Audio output was skipped; you can read the response above or switch to Hindi/English for spoken playback.',
            { name: meta.name, native: meta.native }
          )
        );
        return;
      }

      if (!isExactMatch && voice) {
        setVoiceNotice(
          t(
            'voice.ttsFallbackNotice',
            'Native {name} voice is unavailable on this device; playing using {fallbackLang} fallback voice.',
            { name: meta.name, fallbackLang: voice.lang }
          )
        );
      }

      try {
        const utterance = new SpeechSynthesisUtterance(cleanedText);
        currentUtteranceRef.current = utterance;

        utterance.lang = selectedLang;
        if (voice) {
          utterance.voice = voice;
        }

        utterance.rate = 0.95; // comfortable cadence
        utterance.pitch = 1.0;

        utterance.onstart = () => {
          if (currentUtteranceRef.current !== utterance) return;
          setIsSpeaking(true);
          setIsPaused(false);
          setCurrentSpeakingText(text);
        };

        utterance.onend = () => {
          if (currentUtteranceRef.current !== utterance) return;
          setIsSpeaking(false);
          setIsPaused(false);
          setCurrentSpeakingText(null);
        };

        utterance.onerror = (e) => {
          if (currentUtteranceRef.current !== utterance) return;
          console.warn('SpeechSynthesis error:', e);
          setIsSpeaking(false);
          setIsPaused(false);
          setCurrentSpeakingText(null);
          setErrorMessage(
            t(
              'voice.ttsPlaybackError',
              'Unable to play {name} voice audio in this browser. Written responses remain available.',
              { name: meta.name }
            )
          );
        };

        utterance.onpause = () => {
          if (currentUtteranceRef.current !== utterance) return;
          setIsPaused(true);
        };

        utterance.onresume = () => {
          if (currentUtteranceRef.current !== utterance) return;
          setIsPaused(false);
        };

        window.speechSynthesis.speak(utterance);
      } catch (err: any) {
        setIsSpeaking(false);
        setIsPaused(false);
        setErrorMessage(t('voice.ttsStartFailed', 'Failed to play audio response.'));
      }
    },
    [isSupported, voices, t]
  );

  const pause = useCallback(() => {
    if (isSupported && isSpeaking && !isPaused) {
      window.speechSynthesis.pause();
      setIsPaused(true);
    }
  }, [isSupported, isSpeaking, isPaused]);

  const resume = useCallback(() => {
    if (isSupported && isSpeaking && isPaused) {
      window.speechSynthesis.resume();
      setIsPaused(false);
    }
  }, [isSupported, isSpeaking, isPaused]);

  const stop = useCallback(() => {
    if (isSupported) {
      window.speechSynthesis.cancel();
    }
    setIsSpeaking(false);
    setIsPaused(false);
    setCurrentSpeakingText(null);
  }, [isSupported]);

  useEffect(() => {
    return () => {
      if (isSupported) {
        window.speechSynthesis.cancel();
      }
    };
  }, [isSupported]);

  return {
    isSpeaking,
    isPaused,
    isSupported,
    currentSpeakingText,
    errorMessage,
    voiceNotice,
    speak,
    pause,
    resume,
    stop,
  };
};
