import { useCallback, useEffect, useRef, useState } from 'react';
import { parseVoiceCommand, type VoiceCommandResult } from '../utils/voiceParser';

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  length: number;
  [index: number]: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: {
    length: number;
    [index: number]: SpeechRecognitionResultLike;
  };
}

interface SpeechRecognitionLike {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((e: SpeechRecognitionEventLike) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

type SpeechRecognitionCtor = new () => SpeechRecognitionLike;

export function useVoiceCommands(onCommand: (cmd: VoiceCommandResult) => void) {
  const [isSupported, setIsSupported] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [continuousMode, setContinuousMode] = useState(true);
  const [speakFeedback, setSpeakFeedback] = useState(true);
  const [interimTranscript, setInterimTranscript] = useState('');
  const [lastResult, setLastResult] = useState<VoiceCommandResult | null>(null);
  const [errorMessage, setErrorMessage] = useState('');

  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const onCommandRef = useRef(onCommand);
  const speakFeedbackRef = useRef(speakFeedback);

  useEffect(() => {
    onCommandRef.current = onCommand;
  }, [onCommand]);

  useEffect(() => {
    speakFeedbackRef.current = speakFeedback;
  }, [speakFeedback]);

  useEffect(() => {
    const win = window as unknown as {
      SpeechRecognition?: SpeechRecognitionCtor;
      webkitSpeechRecognition?: SpeechRecognitionCtor;
    };
    setIsSupported(Boolean(win.SpeechRecognition || win.webkitSpeechRecognition));
    return () => {
      try {
        recognitionRef.current?.stop();
      } catch {
        // ignore cleanup error
      }
    };
  }, []);

  const speak = useCallback((text: string) => {
    if (!speakFeedbackRef.current || typeof window === 'undefined' || !('speechSynthesis' in window)) {
      return;
    }
    try {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(text);
      utter.lang = 'en-IN';
      utter.rate = 1.05;
      window.speechSynthesis.speak(utter);
    } catch {
      // ignore synthesis restrictions
    }
  }, []);

  const executePhrase = useCallback(
    (phrase: string) => {
      const parsed = parseVoiceCommand(phrase);
      setLastResult(parsed);
      setErrorMessage('');
      onCommandRef.current(parsed);
      if (parsed.matchedFields.length > 0) {
        speak(parsed.summary);
      }
      return parsed;
    },
    [speak],
  );

  const stopListening = useCallback(() => {
    try {
      recognitionRef.current?.stop();
    } catch {
      // ignore
    }
    setIsListening(false);
    setInterimTranscript('');
  }, []);

  const startListening = useCallback(() => {
    const win = window as unknown as {
      SpeechRecognition?: SpeechRecognitionCtor;
      webkitSpeechRecognition?: SpeechRecognitionCtor;
    };
    const Ctor = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!Ctor) {
      setErrorMessage(
        'Microphone speech recognition is not supported in this browser. Use the quick voice command input below.',
      );
      return;
    }

    try {
      recognitionRef.current?.stop();
    } catch {
      // ignore
    }

    setErrorMessage('');
    const recognition = new Ctor();
    recognition.continuous = continuousMode;
    recognition.interimResults = true;
    recognition.lang = 'en-IN';

    recognition.onresult = (event) => {
      let interim = '';
      let finalChunk = '';
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const res = event.results[i];
        const text = res[0]?.transcript || '';
        if (res.isFinal) {
          finalChunk += ` ${text}`;
        } else {
          interim += ` ${text}`;
        }
      }
      setInterimTranscript(interim.trim());
      if (finalChunk.trim()) {
        executePhrase(finalChunk.trim());
        setInterimTranscript('');
      }
    };

    recognition.onerror = (e) => {
      if (e.error === 'not-allowed') {
        setErrorMessage('Microphone permission denied. Allow microphone access or use command text.');
      } else if (e.error !== 'no-speech') {
        setErrorMessage(`Voice recognition error: ${e.error}`);
      }
      setIsListening(false);
    };

    recognition.onend = () => {
      setIsListening(false);
    };

    recognitionRef.current = recognition;
    try {
      recognition.start();
      setIsListening(true);
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Unable to start microphone.');
      setIsListening(false);
    }
  }, [continuousMode, executePhrase]);

  return {
    isSupported,
    isListening,
    continuousMode,
    setContinuousMode,
    speakFeedback,
    setSpeakFeedback,
    interimTranscript,
    lastResult,
    errorMessage,
    startListening,
    stopListening,
    executePhrase,
  };
}
