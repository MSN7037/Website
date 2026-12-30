import { useRef, useState } from 'react';
import { Download, FolderOpen, Save, Trash2, Upload, Plus } from 'lucide-react';
import { formatBytes } from '../sim/storage';
import type { ExperimentMeta } from '../sim/types';

interface Props {
  experiments: ExperimentMeta[];
  lastAutosaveLabel: string;
  currentCellCount: number;
  currentSimTime: number;
  onSaveAs: (name: string, notes: string) => Promise<void>;
  onLoadExperiment: (id: string) => Promise<void>;
  onDeleteExperiment: (id: string) => Promise<void>;
  onExportExperiment: (id: string) => Promise<void>;
  onExportCurrent: () => void;
  onImportJson: (file: File) => Promise<void>;
  onNewDish: () => void;
}

export function ExperimentsView({
  experiments,
  lastAutosaveLabel,
  currentCellCount,
  currentSimTime,
  onSaveAs,
  onLoadExperiment,
  onDeleteExperiment,
  onExportExperiment,
  onExportCurrent,
  onImportJson,
  onNewDish,
}: Props) {
  const [name, setName] = useState('');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim() || `Experiment ${new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`;
    setSaving(true);
    try {
      await onSaveAs(trimmed, notes.trim());
      setName('');
      setNotes('');
      setFeedback(`Saved "${trimmed}" locally.`);
      setTimeout(() => setFeedback(null), 2600);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="lab-view-enter space-y-5 max-w-5xl mx-auto">
      {/* Save Current Experiment Form */}
      <div className="bg-[#0B1220] border border-slate-800 rounded-lg p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className="text-lg font-semibold text-white">Saved Experiments</h1>
            <p className="text-xs text-slate-400 mt-0.5">
              All simulation states, custom species, nutrient fields, and telemetry are automatically saved in your browser using IndexedDB and restored when you return.
            </p>
          </div>
          <div className="text-right font-mono text-[11px] text-slate-400 tabular-nums shrink-0">
            <div>Autosaved: {lastAutosaveLabel}</div>
            <div>Current: {currentCellCount} cells · t={currentSimTime.toFixed(1)}s</div>
          </div>
        </div>

        <form onSubmit={handleSave} className="grid grid-cols-1 md:grid-cols-[1fr_1fr_auto] gap-3 items-end pt-2 border-t border-slate-800">
          <div className="space-y-1">
            <label htmlFor="exp-name" className="text-[11px] text-slate-400">Experiment Name</label>
            <input
              id="exp-name"
              type="text"
              placeholder="e.g. Antibiotic Resistance Trial #1"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full bg-[#101929] border border-slate-700 rounded-md px-3 py-2 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-sky-500"
            />
          </div>
          <div className="space-y-1">
            <label htmlFor="exp-notes" className="text-[11px] text-slate-400">Lab Notes (optional)</label>
            <input
              id="exp-notes"
              type="text"
              placeholder="Hypothesis or observations..."
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full bg-[#101929] border border-slate-700 rounded-md px-3 py-2 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-sky-500"
            />
          </div>
          <button
            type="submit"
            disabled={saving}
            className="flex items-center justify-center gap-1.5 px-4 py-2 text-sm font-medium bg-sky-600 hover:bg-sky-500 text-white rounded-md transition-colors whitespace-nowrap"
          >
            <Save className="w-4 h-4" aria-hidden="true" />
            Save Snapshot
          </button>
        </form>

        <div className="flex flex-wrap items-center gap-2 pt-1">
          <button
            type="button"
            onClick={onExportCurrent}
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-[#101929] hover:bg-slate-800 text-slate-200 border border-slate-700 rounded-md transition-colors whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            Export Current JSON
          </button>
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-[#101929] hover:bg-slate-800 text-slate-200 border border-slate-700 rounded-md transition-colors whitespace-nowrap"
          >
            <Upload className="w-3.5 h-3.5" aria-hidden="true" />
            Import JSON
          </button>
          <input
            ref={fileRef}
            type="file"
            accept=".json,application/json"
            className="hidden"
            onChange={async (e) => {
              const file = e.target.files?.[0];
              if (file) {
                await onImportJson(file);
                setFeedback(`Imported "${file.name}".`);
                setTimeout(() => setFeedback(null), 2600);
              }
              e.target.value = '';
            }}
          />
          <button
            type="button"
            onClick={onNewDish}
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-[#101929] hover:bg-slate-800 text-slate-300 border border-slate-700 rounded-md transition-colors whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" aria-hidden="true" />
            Start Fresh Dish
          </button>
          {feedback && <span className="text-xs text-emerald-400 ml-2">{feedback}</span>}
        </div>
      </div>

      {/* Saved Slots List */}
      <div className="bg-[#0B1220] border border-slate-800 rounded-lg overflow-hidden">
        {experiments.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-500">
            No named snapshots saved yet. Your active chamber is still autosaved automatically whenever you pause or close the browser.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#070B12] text-slate-400 border-b border-slate-800">
                <tr>
                  <th className="py-2.5 px-4 font-medium">Name</th>
                  <th className="py-2.5 px-3 font-medium">Chamber</th>
                  <th className="py-2.5 px-3 font-medium text-right">Cells</th>
                  <th className="py-2.5 px-3 font-medium text-right">Time</th>
                  <th className="py-2.5 px-3 font-medium text-right">Shannon H′</th>
                  <th className="py-2.5 px-3 font-medium text-right">Size</th>
                  <th className="py-2.5 px-4 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/80">
                {experiments.map((exp) => (
                  <tr key={exp.id} className="hover:bg-[#101929]/70 transition-colors">
                    <td className="py-3 px-4">
                      <div className="font-medium text-slate-100">{exp.name}</div>
                      <div className="text-[11px] text-slate-400">
                        {new Date(exp.savedAt).toLocaleString()}
                        {exp.notes ? ` · ${exp.notes}` : ''}
                      </div>
                    </td>
                    <td className="py-3 px-3 font-mono text-slate-300 tabular-nums whitespace-nowrap">
                      {exp.chamberLabel}
                    </td>
                    <td className="py-3 px-3 font-mono text-slate-200 text-right tabular-nums">
                      {exp.cellCount}
                    </td>
                    <td className="py-3 px-3 font-mono text-slate-300 text-right tabular-nums">
                      {exp.simTime.toFixed(1)}s
                    </td>
                    <td className="py-3 px-3 font-mono text-slate-300 text-right tabular-nums">
                      {exp.shannonH.toFixed(3)}
                    </td>
                    <td className="py-3 px-3 font-mono text-slate-400 text-right tabular-nums whitespace-nowrap">
                      {formatBytes(exp.sizeBytes)}
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => onLoadExperiment(exp.id)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-sky-500/20 hover:bg-sky-500/30 text-sky-300 border border-sky-500/40 text-[11px] font-medium"
                        >
                          <FolderOpen className="w-3 h-3" aria-hidden="true" />
                          Load
                        </button>
                        <button
                          type="button"
                          onClick={() => onExportExperiment(exp.id)}
                          aria-label={`Export ${exp.name}`}
                          className="p-1.5 rounded bg-[#101929] hover:bg-slate-800 text-slate-300 border border-slate-700"
                        >
                          <Download className="w-3 h-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteExperiment(exp.id)}
                          aria-label={`Delete ${exp.name}`}
                          className="p-1.5 rounded bg-[#101929] hover:bg-rose-950/60 text-slate-400 hover:text-rose-300 border border-slate-800"
                        >
                          <Trash2 className="w-3 h-3" />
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
