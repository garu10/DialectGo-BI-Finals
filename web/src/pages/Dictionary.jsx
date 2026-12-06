import { useState, useEffect, useCallback } from 'react';
import {
  BookOpen,
  Link2,
  Unlink,
  CheckCircle,
  Search,
  Plus,
  Pencil,
  Trash2,
  ArrowRight,
  AlertTriangle,
} from 'lucide-react';
import { apiFetch } from '../services/apiService';
import { PARTS_OF_SPEECH, normalizePos } from '../constants/options';
import Modal from '../components/Modal';
import ConfirmDialog from '../components/ConfirmDialog';
import Pagination from '../components/Pagination';
import CardSkeleton from '../components/fallbacks/CardSkeleton';
import TableSkeleton from '../components/fallbacks/TableSkeleton';

const EMPTY_FORM = {
  word_term: '',
  language_id: '',
  part_of_speech: 'noun',
  definition: '',
  example_usage: '',
  allow_duplicate: false,
};

const EMPTY_QUICK_PAIR = {
  enabled: false,
  word_term: '',
  language_id: '',
  part_of_speech: 'noun',
  definition: '',
  context_note: '',
  bidirectional: true,
};

export default function Dictionary({ onToast }) {
  const [subTab, setSubTab] = useState('entries');
  const [languages, setLanguages] = useState([]);
  const [stats, setStats] = useState({
    total_entries: 0,
    total_pairs: 0,
    unlinked_entries: 0,
  });

  // Entries state
  const [entries, setEntries] = useState([]);
  const [entryTotal, setEntryTotal] = useState(0);
  const [entryPage, setEntryPage] = useState(1);
  const [entryFilters, setEntryFilters] = useState({
    q: '',
    language_id: '',
    part_of_speech: '',
    link_status: '',
  });
  const [loadingEntries, setLoadingEntries] = useState(true);

  // Pairs state
  const [pairs, setPairs] = useState([]);
  const [pairTotal, setPairTotal] = useState(0);
  const [pairPage, setPairPage] = useState(1);
  const [pairFilters, setPairFilters] = useState({
    q: '',
    source_language_id: '',
    target_language_id: '',
  });
  const [loadingPairs, setLoadingPairs] = useState(false);

  // Entry + Pair Modal state
  const [showModal, setShowModal] = useState(false);
  const [modalMode, setModalMode] = useState('add');
  const [editId, setEditId] = useState(null);
  const [formData, setFormData] = useState(EMPTY_FORM);
  const [duplicates, setDuplicates] = useState([]);
  const [saving, setSaving] = useState(false);

  // Paired translations inside modal
  const [linkedPairs, setLinkedPairs] = useState([]);
  const [queuedLinks, setQueuedLinks] = useState([]);
  const [pairSearch, setPairSearch] = useState('');
  const [pairCandidates, setPairCandidates] = useState([]);
  const [selectedTarget, setSelectedTarget] = useState(null);
  const [contextNote, setContextNote] = useState('');
  const [bidirectional, setBidirectional] = useState(true);
  const [quickPair, setQuickPair] = useState(EMPTY_QUICK_PAIR);
  const [linkingPair, setLinkingPair] = useState(false);

  // Delete confirmations
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [unlinkTarget, setUnlinkTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const limit = 20;

  useEffect(() => {
    apiFetch('/api/languages')
      .then((res) => setLanguages(res.data || []))
      .catch((err) => onToast(err.message, 'error'));
  }, [onToast]);

  const fetchEntries = useCallback(async () => {
    setLoadingEntries(true);
    try {
      const params = new URLSearchParams({ page: String(entryPage), limit: String(limit) });
      Object.entries(entryFilters).forEach(([k, v]) => {
        if (v) params.set(k, v);
      });
      const res = await apiFetch(`/api/dictionary?${params.toString()}`);
      setEntries(res.data || []);
      setEntryTotal(res.count || 0);
      if (res.stats) setStats(res.stats);
    } catch (err) {
      onToast(err.message, 'error');
    } finally {
      setLoadingEntries(false);
    }
  }, [entryPage, entryFilters, onToast]);

  const fetchPairs = useCallback(async () => {
    setLoadingPairs(true);
    try {
      const params = new URLSearchParams({ page: String(pairPage), limit: String(limit) });
      Object.entries(pairFilters).forEach(([k, v]) => {
        if (v) params.set(k, v);
      });
      const res = await apiFetch(`/api/dictionary/pairs?${params.toString()}`);
      setPairs(res.data || []);
      setPairTotal(res.count || 0);
      if (res.stats) setStats(res.stats);
    } catch (err) {
      onToast(err.message, 'error');
    } finally {
      setLoadingPairs(false);
    }
  }, [pairPage, pairFilters, onToast]);

  useEffect(() => {
    const t = setTimeout(() => {
      if (subTab === 'entries') fetchEntries();
      else fetchPairs();
    }, 250);
    return () => clearTimeout(t);
  }, [subTab, fetchEntries, fetchPairs]);

  // Search target entries in OTHER languages when pairing inside modal
  useEffect(() => {
    if (!showModal || !formData.language_id || pairSearch.trim().length < 2) {
      return undefined;
    }
    let active = true;
    const t = setTimeout(async () => {
      try {
        const params = new URLSearchParams({
          q: pairSearch.trim(),
          exclude_language_id: String(formData.language_id),
          limit: '8',
        });
        const res = await apiFetch(`/api/dictionary?${params.toString()}`);
        if (active) setPairCandidates(res.data || []);
      } catch {
        if (active) setPairCandidates([]);
      }
    }, 250);
    return () => {
      active = false;
      clearTimeout(t);
    };
  }, [showModal, formData.language_id, pairSearch]);

  const runDuplicateCheck = async (term, langId) => {
    if (!term.trim() || !langId) {
      setDuplicates([]);
      return;
    }
    try {
      const params = new URLSearchParams({ term: term.trim(), language_id: String(langId) });
      if (editId) params.set('exclude_id', String(editId));
      const res = await apiFetch(`/api/dictionary/check-duplicate?${params.toString()}`);
      setDuplicates(res.data || []);
    } catch {
      setDuplicates([]);
    }
  };

  const resetModalHelpers = () => {
    setDuplicates([]);
    setLinkedPairs([]);
    setQueuedLinks([]);
    setPairSearch('');
    setPairCandidates([]);
    setSelectedTarget(null);
    setContextNote('');
    setBidirectional(true);
    setQuickPair(EMPTY_QUICK_PAIR);
  };

  const openAddModal = () => {
    setModalMode('add');
    setEditId(null);
    setFormData({
      ...EMPTY_FORM,
      language_id: languages[0]?.id ? String(languages[0].id) : '',
    });
    resetModalHelpers();
    setShowModal(true);
  };

  const openEditModal = async (entry) => {
    setModalMode('edit');
    setEditId(entry.id);
    setFormData({
      word_term: entry.word_term || '',
      language_id: String(entry.language_id || ''),
      part_of_speech: normalizePos(entry.part_of_speech),
      definition: entry.definition || '',
      example_usage: entry.example_usage || '',
      allow_duplicate: false,
    });
    resetModalHelpers();
    setShowModal(true);
    try {
      const res = await apiFetch(`/api/dictionary/${entry.id}`);
      setLinkedPairs(res.data?.pairs || []);
    } catch (err) {
      onToast(err.message, 'error');
    }
  };

  const handleAddLinkInModal = async () => {
    if (!selectedTarget) return;
    if (modalMode === 'add') {
      if (queuedLinks.some((q) => q.target_entry_id === selectedTarget.id)) return;
      setQueuedLinks((prev) => [
        ...prev,
        {
          target_entry_id: selectedTarget.id,
          target_word_term: selectedTarget.word_term,
          target_language_name: selectedTarget.language_name,
          context_note: contextNote.trim() || null,
          bidirectional,
        },
      ]);
      setSelectedTarget(null);
      setPairSearch('');
      setContextNote('');
      return;
    }

    setLinkingPair(true);
    try {
      const res = await apiFetch(`/api/dictionary/${editId}/translations`, {
        method: 'POST',
        body: JSON.stringify({
          target_entry_id: selectedTarget.id,
          context_note: contextNote.trim() || null,
          bidirectional,
        }),
      });
      setLinkedPairs(res.data || []);
      setSelectedTarget(null);
      setPairSearch('');
      setContextNote('');
      onToast(`Paired "${selectedTarget.word_term}" successfully.`);
      fetchEntries();
    } catch (err) {
      onToast(err.message, 'error');
    } finally {
      setLinkingPair(false);
    }
  };

  const handleRemoveLinkInModal = async (pair) => {
    if (modalMode === 'add') {
      setQueuedLinks((prev) => prev.filter((q) => q.target_entry_id !== pair.target_entry_id));
      return;
    }
    try {
      await apiFetch(`/api/dictionary/${editId}/translations/${pair.link_id}`, {
        method: 'DELETE',
      });
      setLinkedPairs((prev) => prev.filter((p) => p.link_id !== pair.link_id));
      onToast('Translation pair removed.');
      fetchEntries();
    } catch (err) {
      onToast(err.message, 'error');
    }
  };

  const handleSaveEntry = async (e) => {
    e.preventDefault();
    if (!formData.word_term.trim() || !formData.language_id) {
      onToast('Word term and language are required.', 'error');
      return;
    }
    if (quickPair.enabled && (!quickPair.word_term.trim() || !quickPair.language_id)) {
      onToast('Quick-paired word term and target language are required.', 'error');
      return;
    }

    setSaving(true);
    try {
      const basePayload = {
        word_term: formData.word_term.trim(),
        language_id: Number(formData.language_id),
        part_of_speech: formData.part_of_speech,
        definition: formData.definition.trim() || null,
        example_usage: formData.example_usage.trim() || null,
        allow_duplicate: formData.allow_duplicate,
      };

      if (modalMode === 'add') {
        const body = {
          ...basePayload,
          links: queuedLinks.map(({ target_entry_id, context_note, bidirectional: bi }) => ({
            target_entry_id,
            context_note,
            bidirectional: bi,
          })),
          quick_pair: quickPair.enabled
            ? {
                word_term: quickPair.word_term.trim(),
                language_id: Number(quickPair.language_id),
                part_of_speech: quickPair.part_of_speech,
                definition: quickPair.definition.trim() || null,
                context_note: quickPair.context_note.trim() || null,
                bidirectional: quickPair.bidirectional,
              }
            : null,
        };
        await apiFetch('/api/dictionary', { method: 'POST', body: JSON.stringify(body) });
        onToast(`Added "${basePayload.word_term}" to dictionary.`);
      } else {
        await apiFetch(`/api/dictionary/${editId}`, {
          method: 'PUT',
          body: JSON.stringify(basePayload),
        });
        onToast(`Updated "${basePayload.word_term}".`);
      }

      setShowModal(false);
      if (subTab === 'entries') fetchEntries();
      else fetchPairs();
    } catch (err) {
      onToast(err.message, 'error');
    } finally {
      setSaving(false);
    }
  };

  const confirmDeleteEntry = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await apiFetch(`/api/dictionary/${deleteTarget.id}`, { method: 'DELETE' });
      onToast(`Deleted "${deleteTarget.word_term}".`);
      setDeleteTarget(null);
      fetchEntries();
    } catch (err) {
      onToast(err.message, 'error');
    } finally {
      setDeleting(false);
    }
  };

  const confirmUnlinkPair = async () => {
    if (!unlinkTarget) return;
    setDeleting(true);
    try {
      await apiFetch(
        `/api/dictionary/${unlinkTarget.source_entry_id}/translations/${unlinkTarget.id}`,
        { method: 'DELETE' }
      );
      onToast(`Unlinked "${unlinkTarget.source_word}" → "${unlinkTarget.target_word}".`);
      setUnlinkTarget(null);
      fetchPairs();
    } catch (err) {
      onToast(err.message, 'error');
    } finally {
      setDeleting(false);
    }
  };

  const otherLanguages = languages.filter((l) => String(l.id) !== String(formData.language_id));

  return (
    <div>
      {/* Stats Strip */}
      <div className="stats-grid" style={{ marginBottom: 20 }}>
        {[
          { icon: BookOpen, label: 'Dictionary Entries', value: stats.total_entries, color: 'info' },
          { icon: Link2, label: 'Translation Pairs', value: stats.total_pairs, color: 'success' },
          {
            icon: CheckCircle,
            label: 'Linked Entries',
            value: Math.max(0, stats.total_entries - stats.unlinked_entries),
            color: 'success',
          },
          { icon: Unlink, label: 'Unlinked Entries', value: stats.unlinked_entries, color: 'warning' },
        ].map((s) => (
          <div className="stat-card" key={s.label}>
            <div className="stat-icon" style={{ background: `var(--${s.color}-bg)`, color: `var(--${s.color})` }}>
              <s.icon size={20} />
            </div>
            <div>
              <div className="stat-label">{s.label}</div>
              <div className="stat-value">{s.value.toLocaleString()}</div>
            </div>
          </div>
        ))}
      </div>

      {/* Sub-tabs */}
      <div className="tab-bar">
        <button
          type="button"
          className={`tab-btn ${subTab === 'entries' ? 'active' : ''}`}
          onClick={() => setSubTab('entries')}
        >
          Entries ({stats.total_entries.toLocaleString()})
        </button>
        <button
          type="button"
          className={`tab-btn ${subTab === 'pairs' ? 'active' : ''}`}
          onClick={() => setSubTab('pairs')}
        >
          Translation Pairs ({stats.total_pairs.toLocaleString()})
        </button>
      </div>

      {subTab === 'entries' ? (
        <>
          <div className="toolbar" style={{ flexWrap: 'wrap', gap: 10 }}>
            <div className="search-wrapper">
              <span className="search-icon"><Search size={15} /></span>
              <input
                className="input"
                placeholder="Search term or definition…"
                value={entryFilters.q}
                onChange={(e) => {
                  setEntryPage(1);
                  setEntryFilters((f) => ({ ...f, q: e.target.value }));
                }}
              />
            </div>
            <select
              className="select"
              value={entryFilters.language_id}
              onChange={(e) => {
                setEntryPage(1);
                setEntryFilters((f) => ({ ...f, language_id: e.target.value }));
              }}
            >
              <option value="">All Languages</option>
              {languages.map((l) => (
                <option key={l.id} value={l.id}>{l.name}</option>
              ))}
            </select>
            <select
              className="select"
              value={entryFilters.part_of_speech}
              onChange={(e) => {
                setEntryPage(1);
                setEntryFilters((f) => ({ ...f, part_of_speech: e.target.value }));
              }}
            >
              <option value="">All POS</option>
              {PARTS_OF_SPEECH.map((pos) => (
                <option key={pos} value={pos}>{pos}</option>
              ))}
            </select>
            <select
              className="select"
              value={entryFilters.link_status}
              onChange={(e) => {
                setEntryPage(1);
                setEntryFilters((f) => ({ ...f, link_status: e.target.value }));
              }}
            >
              <option value="">All Link Status</option>
              <option value="linked">Linked Pairs Only</option>
              <option value="unlinked">Unlinked Only</option>
            </select>
            <button type="button" className="btn btn-primary" onClick={openAddModal} style={{ marginLeft: 'auto' }}>
              <Plus size={15} /> Add Entry &amp; Pair
            </button>
          </div>

          {loadingEntries ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              <CardSkeleton />
              <TableSkeleton columns={6} rows={6} />
            </div>
          ) : (
            <>
              <div className="glass-card" style={{ padding: 0 }}>
                <div className="table-wrapper">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>Word Term</th>
                        <th>Language</th>
                        <th>POS</th>
                        <th>Definition</th>
                        <th>Pairs</th>
                        <th>Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {entries.length === 0 ? (
                        <tr>
                          <td colSpan="6" style={{ textAlign: 'center', padding: 40, color: 'var(--text-muted)' }}>
                            No dictionary entries match your filters.
                          </td>
                        </tr>
                      ) : (
                        entries.map((entry) => (
                          <tr key={entry.id}>
                            <td style={{ fontWeight: 700, color: 'var(--text-primary)' }}>{entry.word_term}</td>
                            <td><span className="badge badge-admin">{entry.language_name}</span></td>
                            <td style={{ fontSize: '0.82rem', textTransform: 'capitalize' }}>
                              {entry.part_of_speech || '—'}
                            </td>
                            <td style={{ maxWidth: 280, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                              {entry.definition || <span style={{ color: 'var(--text-muted)' }}>No definition</span>}
                            </td>
                            <td>
                              <button
                                type="button"
                                className={`badge ${Number(entry.linked_count) > 0 ? 'badge-verified' : 'badge-pending'}`}
                                style={{ cursor: 'pointer' }}
                                onClick={() => openEditModal(entry)}
                                title="Click to view or add paired translations"
                              >
                                <Link2 size={11} /> {entry.linked_count} paired
                              </button>
                            </td>
                            <td>
                              <div style={{ display: 'flex', gap: 6 }}>
                                <button
                                  type="button"
                                  className="btn btn-ghost btn-sm"
                                  onClick={() => openEditModal(entry)}
                                  title="Edit entry & paired translations"
                                >
                                  <Pencil size={13} /> Edit
                                </button>
                                <button
                                  type="button"
                                  className="btn btn-danger btn-sm"
                                  onClick={() => setDeleteTarget(entry)}
                                  title="Delete entry"
                                >
                                  <Trash2 size={13} />
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
              <Pagination
                page={entryPage}
                totalCount={entryTotal}
                limit={limit}
                onPageChange={setEntryPage}
              />
            </>
          )}
        </>
      ) : (
        <>
          <div className="toolbar" style={{ flexWrap: 'wrap', gap: 10 }}>
            <div className="search-wrapper">
              <span className="search-icon"><Search size={15} /></span>
              <input
                className="input"
                placeholder="Search source word, target word, or note…"
                value={pairFilters.q}
                onChange={(e) => {
                  setPairPage(1);
                  setPairFilters((f) => ({ ...f, q: e.target.value }));
                }}
              />
            </div>
            <select
              className="select"
              value={pairFilters.source_language_id}
              onChange={(e) => {
                setPairPage(1);
                setPairFilters((f) => ({ ...f, source_language_id: e.target.value }));
              }}
            >
              <option value="">All Source Languages</option>
              {languages.map((l) => (
                <option key={l.id} value={l.id}>{l.name}</option>
              ))}
            </select>
            <select
              className="select"
              value={pairFilters.target_language_id}
              onChange={(e) => {
                setPairPage(1);
                setPairFilters((f) => ({ ...f, target_language_id: e.target.value }));
              }}
            >
              <option value="">All Target Languages</option>
              {languages.map((l) => (
                <option key={l.id} value={l.id}>{l.name}</option>
              ))}
            </select>
          </div>

          {loadingPairs ? (
            <TableSkeleton columns={5} rows={6} />
          ) : (
            <>
              <div className="glass-card" style={{ padding: 0 }}>
                <div className="table-wrapper">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>Source Entry</th>
                        <th></th>
                        <th>Target Translation</th>
                        <th>Context Note</th>
                        <th>Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {pairs.length === 0 ? (
                        <tr>
                          <td colSpan="5" style={{ textAlign: 'center', padding: 40, color: 'var(--text-muted)' }}>
                            No translation pairs found.
                          </td>
                        </tr>
                      ) : (
                        pairs.map((p) => (
                          <tr key={p.id}>
                            <td>
                              <strong style={{ color: 'var(--text-primary)' }}>{p.source_word}</strong>{' '}
                              <span className="badge badge-admin">{p.source_language_code?.toUpperCase()}</span>
                            </td>
                            <td style={{ color: 'var(--text-muted)' }}><ArrowRight size={14} /></td>
                            <td>
                              <strong style={{ color: 'var(--text-primary)' }}>{p.target_word}</strong>{' '}
                              <span className="badge badge-admin">{p.target_language_code?.toUpperCase()}</span>
                            </td>
                            <td style={{ fontSize: '0.82rem', color: 'var(--text-secondary)' }}>
                              {p.context_note || '—'}
                            </td>
                            <td>
                              <button
                                type="button"
                                className="btn btn-danger btn-sm"
                                onClick={() => setUnlinkTarget(p)}
                              >
                                <Unlink size={13} /> Unlink
                              </button>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
              <Pagination
                page={pairPage}
                totalCount={pairTotal}
                limit={limit}
                onPageChange={setPairPage}
              />
            </>
          )}
        </>
      )}

      {/* Add / Edit Entry + Paired Translations Modal */}
      <Modal
        isOpen={showModal}
        title={modalMode === 'add' ? 'Add Dictionary Entry & Paired Translations' : `Edit "${formData.word_term}"`}
        subtitle="Manage the dictionary entry and link its cross-language equivalents in one place."
        onClose={() => setShowModal(false)}
        maxWidth={720}
      >
        <form onSubmit={handleSaveEntry}>
          {duplicates.length > 0 && (
            <div className="info-box warning" style={{ flexDirection: 'column', alignItems: 'flex-start', marginBottom: 14 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 700 }}>
                <AlertTriangle size={15} />
                Duplicate term detected ({duplicates.length} existing match{duplicates.length > 1 ? 'es' : ''})
              </div>
              <ul style={{ margin: '4px 0 6px 18px', fontSize: '0.8rem' }}>
                {duplicates.slice(0, 3).map((d) => (
                  <li key={d.id}>
                    <strong>{d.word_term}</strong> ({d.part_of_speech || '—'}): {d.definition || 'No definition'}
                  </li>
                ))}
              </ul>
              <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: '0.82rem', cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={formData.allow_duplicate}
                  onChange={(e) => setFormData((f) => ({ ...f, allow_duplicate: e.target.checked }))}
                />
                Save anyway (homonym / distinct sense)
              </label>
            </div>
          )}

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 160px 160px', gap: 12 }}>
            <div className="form-group">
              <label className="form-label" htmlFor="dict-word-term">Word Term *</label>
              <input
                id="dict-word-term"
                className="input"
                maxLength={200}
                required
                placeholder="e.g. Padayon"
                value={formData.word_term}
                onChange={(e) => setFormData((f) => ({ ...f, word_term: e.target.value }))}
                onBlur={() => runDuplicateCheck(formData.word_term, formData.language_id)}
              />
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="dict-language">Language *</label>
              <select
                id="dict-language"
                className="select"
                style={{ width: '100%' }}
                required
                value={formData.language_id}
                onChange={(e) => {
                  const nextLang = e.target.value;
                  setFormData((f) => ({ ...f, language_id: nextLang }));
                  runDuplicateCheck(formData.word_term, nextLang);
                }}
              >
                <option value="">Select…</option>
                {languages.map((l) => (
                  <option key={l.id} value={l.id}>{l.name}</option>
                ))}
              </select>
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="dict-pos">Part of Speech *</label>
              <select
                id="dict-pos"
                className="select"
                style={{ width: '100%' }}
                required
                value={formData.part_of_speech}
                onChange={(e) => setFormData((f) => ({ ...f, part_of_speech: e.target.value }))}
              >
                {PARTS_OF_SPEECH.map((pos) => (
                  <option key={pos} value={pos}>{pos}</option>
                ))}
              </select>
            </div>
          </div>

          <div className="form-group">
            <label className="form-label" htmlFor="dict-definition">Definition</label>
            <textarea
              id="dict-definition"
              className="input"
              rows={2}
              maxLength={2000}
              placeholder="Clear meaning or gloss…"
              value={formData.definition}
              onChange={(e) => setFormData((f) => ({ ...f, definition: e.target.value }))}
            />
          </div>

          <div className="form-group">
            <label className="form-label" htmlFor="dict-example">Example Usage</label>
            <textarea
              id="dict-example"
              className="input"
              rows={2}
              maxLength={1000}
              placeholder="Sample sentence showing usage…"
              value={formData.example_usage}
              onChange={(e) => setFormData((f) => ({ ...f, example_usage: e.target.value }))}
            />
          </div>

          {/* Paired Translations (dictionary_translations) Section */}
          <div
            style={{
              marginTop: 18,
              padding: 16,
              borderRadius: 12,
              background: 'var(--bg-primary)',
              border: '1px solid var(--border-medium)',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
              <div style={{ fontWeight: 700, fontSize: '0.88rem', color: 'var(--text-heading)', display: 'flex', alignItems: 'center', gap: 6 }}>
                <Link2 size={15} /> Paired Translations (<code>dictionary_translations</code>)
              </div>
              {modalMode === 'add' && (
                <button
                  type="button"
                  className="btn btn-ghost btn-xs"
                  onClick={() =>
                    setQuickPair((qp) => ({
                      ...qp,
                      enabled: !qp.enabled,
                      language_id: qp.language_id || (otherLanguages[0]?.id ? String(otherLanguages[0].id) : ''),
                    }))
                  }
                >
                  {quickPair.enabled ? 'Cancel Quick-Create' : '+ Quick-create & pair new word'}
                </button>
              )}
            </div>

            {/* Active / Queued Pair Chips */}
            {(modalMode === 'edit' ? linkedPairs : queuedLinks).length > 0 && (
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 12 }}>
                {(modalMode === 'edit' ? linkedPairs : queuedLinks).map((pair) => (
                  <span
                    key={pair.link_id || pair.target_entry_id}
                    className="badge badge-verified"
                    style={{ gap: 6, padding: '5px 10px' }}
                  >
                    <span>
                      {pair.target_word_term} ({pair.target_language_name})
                      {pair.context_note ? ` · ${pair.context_note}` : ''}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleRemoveLinkInModal(pair)}
                      style={{ background: 'none', border: 'none', color: 'inherit', cursor: 'pointer', fontWeight: 700 }}
                      title="Remove link"
                    >
                      ×
                    </button>
                  </span>
                ))}
              </div>
            )}

            {/* Link an Existing Entry in Another Language */}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr auto', gap: 8, alignItems: 'end' }}>
              <div>
                <label className="form-label" htmlFor="pair-search">Link Existing Target Word (Other Language)</label>
                <input
                  id="pair-search"
                  className="input"
                  placeholder="Type ≥ 2 chars to search target words…"
                  value={selectedTarget ? `${selectedTarget.word_term} (${selectedTarget.language_name})` : pairSearch}
                  onChange={(e) => {
                    const val = e.target.value;
                    setSelectedTarget(null);
                    setPairSearch(val);
                    if (val.trim().length < 2) setPairCandidates([]);
                  }}
                />
              </div>
              <div>
                <label className="form-label" htmlFor="pair-context-note">Context Note (Optional)</label>
                <input
                  id="pair-context-note"
                  className="input"
                  maxLength={255}
                  placeholder="e.g. formal, Batangas usage"
                  value={contextNote}
                  onChange={(e) => setContextNote(e.target.value)}
                />
              </div>
              <button
                type="button"
                className="btn btn-secondary"
                disabled={!selectedTarget || linkingPair}
                onClick={handleAddLinkInModal}
              >
                {linkingPair ? 'Linking…' : 'Link Word'}
              </button>
            </div>

            {pairCandidates.length > 0 && !selectedTarget && (
              <div
                style={{
                  marginTop: 6,
                  background: '#fff',
                  border: '1px solid var(--border-medium)',
                  borderRadius: 8,
                  maxHeight: 150,
                  overflowY: 'auto',
                }}
              >
                {pairCandidates.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => setSelectedTarget(c)}
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      width: '100%',
                      padding: '8px 12px',
                      border: 'none',
                      borderBottom: '1px solid var(--border-subtle)',
                      background: 'transparent',
                      textAlign: 'left',
                      cursor: 'pointer',
                      fontSize: '0.84rem',
                    }}
                  >
                    <span><strong>{c.word_term}</strong> — {c.definition || 'No definition'}</span>
                    <span className="badge badge-admin">{c.language_name}</span>
                  </button>
                ))}
              </div>
            )}

            <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, marginTop: 8, fontSize: '0.78rem', color: 'var(--text-secondary)', cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={bidirectional}
                onChange={(e) => setBidirectional(e.target.checked)}
              />
              Also create reverse link (bidirectional)
            </label>

            {/* Quick-Create & Pair New Target Entry (Add mode) */}
            {modalMode === 'add' && quickPair.enabled && (
              <div style={{ marginTop: 12, paddingTop: 12, borderTop: '1px dashed var(--border-medium)' }}>
                <div style={{ fontSize: '0.8rem', fontWeight: 700, marginBottom: 8, color: 'var(--text-heading)' }}>
                  Quick-Create Target Entry &amp; Link Atomically
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 140px 130px', gap: 8 }}>
                  <input
                    className="input"
                    placeholder="Target word term *"
                    value={quickPair.word_term}
                    onChange={(e) => setQuickPair((qp) => ({ ...qp, word_term: e.target.value }))}
                  />
                  <select
                    className="select"
                    value={quickPair.language_id}
                    onChange={(e) => setQuickPair((qp) => ({ ...qp, language_id: e.target.value }))}
                  >
                    <option value="">Target Lang *</option>
                    {otherLanguages.map((l) => (
                      <option key={l.id} value={l.id}>{l.name}</option>
                    ))}
                  </select>
                  <select
                    className="select"
                    value={quickPair.part_of_speech}
                    onChange={(e) => setQuickPair((qp) => ({ ...qp, part_of_speech: e.target.value }))}
                  >
                    {PARTS_OF_SPEECH.map((pos) => (
                      <option key={pos} value={pos}>{pos}</option>
                    ))}
                  </select>
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginTop: 8 }}>
                  <input
                    className="input"
                    placeholder="Target definition (optional)"
                    value={quickPair.definition}
                    onChange={(e) => setQuickPair((qp) => ({ ...qp, definition: e.target.value }))}
                  />
                  <input
                    className="input"
                    placeholder="Context note (optional)"
                    value={quickPair.context_note}
                    onChange={(e) => setQuickPair((qp) => ({ ...qp, context_note: e.target.value }))}
                  />
                </div>
              </div>
            )}
          </div>

          <div className="modal-actions">
            <button type="button" className="btn btn-ghost" onClick={() => setShowModal(false)} disabled={saving}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary" disabled={saving}>
              {saving ? 'Saving…' : modalMode === 'add' ? 'Save Entry & Pairs' : 'Save Changes'}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        title="Delete Dictionary Entry"
        message={`Delete "${deleteTarget?.word_term}"? Any linked translation pairs referencing this entry will also be removed.`}
        confirmLabel="Delete Entry"
        loading={deleting}
        onConfirm={confirmDeleteEntry}
        onCancel={() => setDeleteTarget(null)}
      />

      <ConfirmDialog
        isOpen={Boolean(unlinkTarget)}
        title="Unlink Translation Pair"
        message={`Remove the translation pair "${unlinkTarget?.source_word}" → "${unlinkTarget?.target_word}"? The dictionary entries themselves will not be deleted.`}
        confirmLabel="Unlink Pair"
        loading={deleting}
        onConfirm={confirmUnlinkPair}
        onCancel={() => setUnlinkTarget(null)}
      />
    </div>
  );
}
