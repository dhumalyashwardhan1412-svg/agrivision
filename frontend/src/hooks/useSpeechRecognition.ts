import { useState, useEffect, useRef, useCallback } from 'react';
import { getLanguageMetadata, getSpeechLocaleForLanguage } from '../utils/indianLanguages';
import { useLanguage } from '../context/LanguageContext';

// SpeechRecognition type declarations for browsers
interface SpeechRecognitionErrorEvent extends Event {
  error: string;
  message?: string;
}

interface SpeechRecognitionEvent extends Event {
  resultIndex: number;
  results: SpeechRecognitionResultList;
}

export type VoiceInputState = 'IDLE' | 'LISTENING' | 'PROCESSING' | 'ERROR';

export interface UseSpeechRecognitionReturn {
  isListening: boolean;
  transcript: string;
  interimTranscript: string;
  voiceState: VoiceInputState;
  errorMessage: string | null;
  isSupported: boolean;
  startListening: (langCode?: string) => void;
  stopListening: () => void;
  resetTranscript: () => void;
}

export const useSpeechRecognition = (
  onFinalTranscript?: (text: string) => void
): UseSpeechRecognitionReturn => {
  const { t } = useLanguage();
  const [isListening, setIsListening] = useState<boolean>(false);
  const [transcript, setTranscript] = useState<string>('');
  const [interimTranscript, setInterimTranscript] = useState<string>('');
  const [voiceState, setVoiceState] = useState<VoiceInputState>('IDLE');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const recognitionRef = useRef<any>(null);
  const onFinalTranscriptRef = useRef(onFinalTranscript);

  useEffect(() => {
    onFinalTranscriptRef.current = onFinalTranscript;
  }, [onFinalTranscript]);

  // Check browser support
  const isSupported = typeof window !== 'undefined' && ('SpeechRecognition' in window || 'webkitSpeechRecognition' in window);

  // Language mapping across all supported Indian regional languages
  const getSpeechLangCode = (lang: string = 'en'): string => {
    return getSpeechLocaleForLanguage(lang);
  };

  const startListening = useCallback(
    (langCode: string = 'en') => {
      setErrorMessage(null);
      setTranscript('');
      setInterimTranscript('');

      if (!isSupported) {
        setVoiceState('ERROR');
        setErrorMessage(
          t('voice.unsupportedBrowser', 'Voice input is not supported in this browser. You can still type your question.')
        );
        return;
      }

      try {
        const SpeechRecognitionConstructor =
          (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;

        if (recognitionRef.current) {
          const prev = recognitionRef.current;
          recognitionRef.current = null;
          try {
            prev.abort();
          } catch {
            // ignore
          }
        }

        const recognition = new SpeechRecognitionConstructor();
        recognitionRef.current = recognition;

        recognition.continuous = false;
        recognition.interimResults = true;
        recognition.lang = getSpeechLangCode(langCode);
        recognition.maxAlternatives = 1;

        recognition.onstart = () => {
          if (recognitionRef.current !== recognition) return;
          setIsListening(true);
          setVoiceState('LISTENING');
        };

        recognition.onresult = (event: SpeechRecognitionEvent) => {
          if (recognitionRef.current !== recognition) return;
          let currentInterim = '';
          let finalTrans = '';

          for (let i = event.resultIndex; i < event.results.length; ++i) {
            const res = event.results[i];
            if (res.isFinal) {
              finalTrans += res[0].transcript;
            } else {
              currentInterim += res[0].transcript;
            }
          }

          if (currentInterim) {
            setInterimTranscript(currentInterim);
          }

          if (finalTrans) {
            setTranscript(finalTrans);
            setVoiceState('PROCESSING');
            if (onFinalTranscriptRef.current) {
              onFinalTranscriptRef.current(finalTrans);
            }
          }
        };

        recognition.onerror = (event: SpeechRecognitionErrorEvent) => {
          if (recognitionRef.current !== recognition) return;
          setIsListening(false);
          setVoiceState('ERROR');

          switch (event.error) {
            case 'not-allowed':
              setErrorMessage(t('voice.micPermissionRequired', 'Microphone permission is required for voice input.'));
              break;
            case 'no-speech':
              setErrorMessage(t('voice.noSpeechDetected', 'No speech detected. Please try again.'));
              break;
            case 'audio-capture':
              setErrorMessage(t('voice.noMicrophoneFound', 'No microphone was found on this device.'));
              break;
            case 'network':
              setErrorMessage(t('voice.networkError', 'Network error occurred during speech recognition.'));
              break;
            case 'language-not-supported':
            case 'service-not-allowed': {
              const langMeta = getLanguageMetadata(langCode);
              setErrorMessage(
                t(
                  'voice.languageUnavailable',
                  'Speech recognition for {name} ({native}) is unavailable in this browser. You can still type your question or switch to Hindi/English.',
                  { name: langMeta.name, native: langMeta.native }
                )
              );
              break;
            }
            default:
              setErrorMessage(t('voice.couldNotUnderstand', 'Could not understand speech. Please try again or type your question.'));
              break;
          }
        };

        recognition.onend = () => {
          if (recognitionRef.current !== recognition) return;
          setIsListening(false);
          setVoiceState((prev) => (prev === 'ERROR' ? 'ERROR' : 'IDLE'));
        };

        recognition.start();
      } catch (err: any) {
        setIsListening(false);
        setVoiceState('ERROR');
        setErrorMessage(t('voice.micStartFailed', 'Failed to start microphone. Please try again.'));
      }
    },
    [isSupported, t]
  );

  const stopListening = useCallback(() => {
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch (e) {
        // ignore
      }
    }
    setIsListening(false);
    setVoiceState('IDLE');
  }, []);

  const resetTranscript = useCallback(() => {
    setTranscript('');
    setInterimTranscript('');
    setErrorMessage(null);
    setVoiceState('IDLE');
  }, []);

  useEffect(() => {
    return () => {
      if (recognitionRef.current) {
        try {
          recognitionRef.current.abort();
        } catch (e) {
          // ignore
        }
      }
    };
  }, []);

  return {
    isListening,
    transcript,
    interimTranscript,
    voiceState,
    errorMessage,
    isSupported,
    startListening,
    stopListening,
    resetTranscript
  };
};
