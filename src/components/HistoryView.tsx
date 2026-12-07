import { useMemo, useState } from 'react';
import { Download, FileEdit, Printer, Search, Trash2 } from 'lucide-react';
import type { OutputMode, ReceiptRecord } from '../types/receipt';
import { exportHistoryToCsv, formatInrAmount } from '../utils/receiptFormat';
import { slugifyAppName } from '../utils/windowsInstaller';

interface HistoryViewProps {
  appName: string;
  records: ReceiptRecord[];
  currencyPrefix: string;
  onLoadRecord: (record: ReceiptRecord) => void;
  onReprintRecord: (record: ReceiptRecord, mode: OutputMode) => void;
  onDeleteRecord: (id: string) => void;
  onCreateNew: () => void;
}

export function HistoryView({
  appName,
  records,
  currencyPrefix,
  onLoadRecord,
  onReprintRecord,
  onDeleteRecord,
  onCreateNew,
}: HistoryViewProps) {
  const [query, setQuery] = useState('');
  const [formatFilter, setFormatFilter] = useState<'all' | OutputMode>('all');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return records.filter((rec) => {
      if (formatFilter !== 'all' && rec.printedMode !== formatFilter) return false;
      if (!q) return true;
      return (
        rec.donorName.toLowerCase().includes(q) ||
        rec.receiptNo.toLowerCase().includes(q) ||
        rec.donorPan.toLowerCase().includes(q) ||
        rec.paymentMode.toLowerCase().includes(q) ||
        rec.receiptDate.toLowerCase().includes(q)
      );
    });
  }, [records, query, formatFilter]);

  const totalAmount = useMemo(
    () => filtered.reduce((sum, r) => sum + r.amountNumeric, 0),
    [filtered],
  );
  const thermalCount = useMemo(
    () => records.filter((r) => r.printedMode === 'thermal').length,
    [records],
  );
  const standardCount = records.length - thermalCount;

  const handleExportCsv = () => {
    const csv = exportHistoryToCsv(filtered);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${slugifyAppName(appName)}-receipts-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="mx-auto max-w-[1380px] px-4 sm:px-6 py-6 sm:py-8">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between border-b border-slate-200 pb-5">
        <div>
          <p className="text-xs font-medium text-slate-500">
            Local Receipt Ledger · Stored offline on this device
          </p>
          <h1 className="mt-1 text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
            Printed Receipt History
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            disabled={filtered.length === 0}
            onClick={handleExportCsv}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-800 hover:bg-slate-50 disabled:opacity-50 transition-colors whitespace-nowrap cursor-pointer"
          >
            <Download className="h-4 w-4 text-slate-600" />
            <span>Export CSV</span>
          </button>
          <button
            type="button"
            onClick={onCreateNew}
            className="inline-flex items-center gap-2 rounded-lg bg-red-700 px-4 py-2 text-sm font-semibold text-white hover:bg-red-800 transition-colors whitespace-nowrap cursor-pointer"
          >
            <span>New Receipt</span>
          </button>
        </div>
      </div>

      {/* Summary Metrics Strip (Flat hairline dividers, no nested cards) */}
      <div className="mt-6 grid grid-cols-2 sm:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-slate-200 rounded-xl border border-slate-200 bg-white">
        <div className="px-5 py-4">
          <div className="text-xs font-medium text-slate-500">Shown Receipts</div>
          <div className="mt-1 font-mono text-2xl font-bold text-slate-900 tabular-nums">
            {filtered.length}
          </div>
        </div>
        <div className="px-5 py-4">
          <div className="text-xs font-medium text-slate-500">Total Donations</div>
          <div className="mt-1 font-mono text-2xl font-bold text-slate-900 tabular-nums">
            {currencyPrefix} {formatInrAmount(totalAmount)}
          </div>
        </div>
        <div className="px-5 py-4">
          <div className="text-xs font-medium text-slate-500">Standard Printouts</div>
          <div className="mt-1 font-mono text-2xl font-bold text-slate-900 tabular-nums">
            {standardCount}
          </div>
        </div>
        <div className="px-5 py-4">
          <div className="text-xs font-medium text-slate-500">Thermal Roll Prints</div>
          <div className="mt-1 font-mono text-2xl font-bold text-slate-900 tabular-nums">
            {thermalCount}
          </div>
        </div>
      </div>

      {/* Search & Format Filter Bar */}
      <div className="mt-6 rounded-xl border border-slate-200 bg-white overflow-hidden">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-200 px-4 sm:px-5 py-3.5">
          <div className="relative flex-1 max-w-md">
            <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
            <label htmlFor="history-search" className="sr-only">
              Search receipts by donor name, receipt number, PAN, or payment mode
            </label>
            <input
              id="history-search"
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search donor, receipt no, PAN, or payment..."
              className="w-full rounded-lg border border-slate-300 bg-white pl-9 pr-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-red-700 focus:outline-none focus:ring-2 focus:ring-red-700/15"
            />
          </div>

          <div
            role="group"
            aria-label="Filter history by print format"
            className="flex items-center gap-1 rounded-lg bg-slate-100 p-1 self-start sm:self-auto"
          >
            {(
              [
                { id: 'all', label: 'All Formats' },
                { id: 'standard', label: 'Standard' },
                { id: 'thermal', label: 'Thermal' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setFormatFilter(opt.id)}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                  formatFilter === opt.id
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {filtered.length === 0 ? (
          <div className="px-6 py-12 text-center">
            <p className="text-sm font-semibold text-slate-900">
              {records.length === 0 ? 'No receipts logged yet' : 'No receipts match your filter'}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              {records.length === 0
                ? 'Receipts saved or printed from the workspace appear here for instant reprinting.'
                : 'Try clearing your search query or switching back to All Formats.'}
            </p>
            {records.length === 0 && (
              <button
                type="button"
                onClick={onCreateNew}
                className="mt-4 rounded-lg bg-red-700 px-4 py-2 text-xs font-semibold text-white hover:bg-red-800 transition-colors cursor-pointer"
              >
                Create First Receipt
              </button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/80 text-xs font-semibold text-slate-600">
                  <th className="py-3 pl-5 pr-3 whitespace-nowrap">Receipt #</th>
                  <th className="py-3 px-3 whitespace-nowrap">Date</th>
                  <th className="py-3 px-3">Donor &amp; PAN</th>
                  <th className="py-3 px-3 whitespace-nowrap">Payment</th>
                  <th className="py-3 px-3 whitespace-nowrap">Format</th>
                  <th className="py-3 px-3 text-right whitespace-nowrap">Amount</th>
                  <th className="py-3 pl-3 pr-5 text-right whitespace-nowrap">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filtered.map((rec) => (
                  <tr key={rec.id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="py-3 pl-5 pr-3 font-mono font-semibold text-slate-900 tabular-nums whitespace-nowrap">
                      #{rec.receiptNo}
                    </td>
                    <td className="py-3 px-3 font-mono text-xs text-slate-600 tabular-nums whitespace-nowrap">
                      {rec.receiptDate}
                    </td>
                    <td className="py-3 px-3">
                      <div className="font-semibold text-slate-900">{rec.donorName}</div>
                      {rec.donorPan && (
                        <div className="font-mono text-xs text-slate-500 tabular-nums">
                          PAN: {rec.donorPan}
                        </div>
                      )}
                    </td>
                    <td className="py-3 px-3 text-xs font-medium text-slate-700 whitespace-nowrap">
                      {rec.paymentMode}
                    </td>
                    <td className="py-3 px-3 text-xs text-slate-600 whitespace-nowrap">
                      {rec.printedMode === 'thermal' ? 'Thermal' : 'Standard'} · {rec.paperLabel}
                    </td>
                    <td className="py-3 px-3 text-right font-mono font-semibold text-slate-900 tabular-nums whitespace-nowrap">
                      {currencyPrefix} {formatInrAmount(rec.amountNumeric)}
                    </td>
                    <td className="py-3 pl-3 pr-5 text-right whitespace-nowrap">
                      <div className="inline-flex items-center justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => onLoadRecord(rec)}
                          aria-label={`Load receipt ${rec.receiptNo} for ${rec.donorName}`}
                          className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                        >
                          <FileEdit className="h-3.5 w-3.5" />
                          <span>Load</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => onReprintRecord(rec, rec.printedMode)}
                          aria-label={`Reprint receipt ${rec.receiptNo} for ${rec.donorName}`}
                          className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-800 hover:bg-slate-50 cursor-pointer"
                        >
                          <Printer className="h-3.5 w-3.5" />
                          <span>Reprint</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteRecord(rec.id)}
                          aria-label={`Delete receipt ${rec.receiptNo} for ${rec.donorName}`}
                          className="inline-flex items-center justify-center rounded-md border border-transparent p-1.5 text-slate-400 hover:border-red-200 hover:bg-red-50 hover:text-red-700 cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
