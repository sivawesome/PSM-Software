import { useState, type FormEvent } from 'react';
import { Mic, MicOff, Send, Volume2, VolumeX } from 'lucide-react';
import type { VoiceCommandResult } from '../utils/voiceParser';

interface VoiceCommandBarProps {
  isSupported: boolean;
  isListening: boolean;
  continuousMode: boolean;
  speakFeedback: boolean;
  interimTranscript: string;
  lastResult: VoiceCommandResult | null;
  errorMessage: string;
  onStartListening: () => void;
  onStopListening: () => void;
  onToggleContinuous: (val: boolean) => void;
  onToggleSpeakFeedback: (val: boolean) => void;
  onRunPhrase: (phrase: string) => void;
}

const QUICK_VOICE_SAMPLES = [
  {
    label: 'Rajesh · ₹2,500 · ICICI',
    phrase: 'Donor Rajesh, amount 2500, PAN AMTP12345, by ICICI',
  },
  {
    label: 'Lakshmi · ₹5,000 · 80mm Thermal',
    phrase: 'Donor Lakshmi, amount 5000, PAN ABCDE1234F, by UPI, switch to 80mm thermal',
  },
  {
    label: 'Karthik · ₹1,500 · Cash Standard',
    phrase: 'Received from Karthik amount 1500 rupees cash, standard printout',
  },
];

export function VoiceCommandBar({
  isSupported,
  isListening,
  continuousMode,
  speakFeedback,
  interimTranscript,
  lastResult,
  errorMessage,
  onStartListening,
  onStopListening,
  onToggleContinuous,
  onToggleSpeakFeedback,
  onRunPhrase,
}: VoiceCommandBarProps) {
  const [commandInput, setCommandInput] = useState('');

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = commandInput.trim();
    if (!trimmed) return;
    onRunPhrase(trimmed);
    setCommandInput('');
  };

  return (
    <section
      aria-label="Hands-free voice command control"
      className="rounded-xl border border-slate-200 bg-white p-4 sm:p-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-sm font-semibold text-slate-900">Hands-Free Voice Commands</h2>
          <p className="text-xs text-slate-500">
            Speak donor, amount, PAN, payment mode, paper format, or say “print receipt”.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => onToggleSpeakFeedback(!speakFeedback)}
            aria-label={speakFeedback ? 'Mute spoken confirmation' : 'Enable spoken confirmation'}
            aria-pressed={speakFeedback}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
              speakFeedback
                ? 'border-slate-300 bg-slate-50 text-slate-800'
                : 'border-slate-200 bg-white text-slate-500'
            }`}
          >
            {speakFeedback ? <Volume2 className="h-3.5 w-3.5" /> : <VolumeX className="h-3.5 w-3.5" />}
            <span>Audio Reply</span>
          </button>

          <button
            type="button"
            onClick={isListening ? onStopListening : onStartListening}
            className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
              isListening
                ? 'bg-red-700 text-white hover:bg-red-800'
                : 'bg-slate-900 text-white hover:bg-slate-800'
            }`}
          >
            {isListening ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
            <span>{isListening ? 'Stop Listening' : 'Start Voice Mic'}</span>
          </button>
        </div>
      </div>

      {/* Live listening / manual command bar */}
      <form onSubmit={handleSubmit} className="mt-3.5 flex gap-2">
        <label htmlFor="voice-command-input" className="sr-only">
          Type or dictate a voice command
        </label>
        <input
          id="voice-command-input"
          type="text"
          value={commandInput}
          onChange={(e) => setCommandInput(e.target.value)}
          placeholder='Say or type: "Donor Rajesh, amount 2500, by ICICI, print"'
          className="flex-1 min-w-0 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs sm:text-sm text-slate-900 placeholder:text-slate-400 focus:border-red-700 focus:outline-none focus:ring-2 focus:ring-red-700/15"
        />
        <button
          type="submit"
          aria-label="Run voice command"
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Send className="h-3.5 w-3.5" />
          <span>Run</span>
        </button>
      </form>

      {/* Continuous listening toggle & quick voice prompts */}
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs">
        <label className="inline-flex items-center gap-2 text-slate-600 cursor-pointer">
          <input
            type="checkbox"
            checked={continuousMode}
            onChange={(e) => onToggleContinuous(e.target.checked)}
            className="h-3.5 w-3.5 rounded border-slate-300 text-red-700 focus:ring-red-700"
          />
          <span>Continuous hands-free mic</span>
        </label>

        {!isSupported && (
          <span className="text-slate-500">
            Command bar &amp; quick phrases ready
          </span>
        )}
      </div>

      {/* Quick one-tap sample phrases */}
      <div className="mt-2.5 flex flex-wrap gap-1.5">
        {QUICK_VOICE_SAMPLES.map((sample) => (
          <button
            key={sample.label}
            type="button"
            onClick={() => onRunPhrase(sample.phrase)}
            className="rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-medium text-slate-700 hover:border-slate-300 hover:bg-slate-100 transition-colors whitespace-nowrap cursor-pointer"
          >
            {sample.label}
          </button>
        ))}
      </div>

      {/* Live transcript / confirmation output */}
      {isListening && (
        <div
          role="status"
          className="mt-3 rounded-lg border border-red-200 bg-red-50/70 px-3 py-2 text-xs text-red-900"
        >
          Listening for voice command{interimTranscript ? `: “${interimTranscript}”` : '…'}
        </div>
      )}

      {errorMessage && (
        <div
          role="alert"
          className="mt-3 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900"
        >
          {errorMessage}
        </div>
      )}

      {lastResult && !errorMessage && (
        <div
          role="status"
          data-testid="voice-command-feedback"
          className="mt-3 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-700"
        >
          <span className="font-semibold text-slate-900">Voice parsed:</span> {lastResult.summary}
        </div>
      )}
    </section>
  );
}
