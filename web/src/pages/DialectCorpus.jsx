import { useState, useEffect, useCallback } from 'react';
import {
  Sparkles,
  CheckCircle,
  Globe,
  Plus,
  Search,
  Pencil,
  Trash2,
  AlertTriangle,
} from 'lucide-react';
import { apiFetch } from '../services/apiService';
import {
  CORPUS_CONTEXTS,
  CORPUS_DIALECTS,
  CORPUS_STATUSES,
  CORPUS_WEIGHTS,
  PARTS_OF_SPEECH,
  SENTIMENT_CATEGORIES,
  getSentimentLabel,
  normalizePos,
} from '../constants/options';
import Modal from '../components/Modal';
import ConfirmDialog from '../components/ConfirmDialog';
import Pagination from '../components/Pagination';
import CardSkeleton from '../components/fallbacks/CardSkeleton';
import TableSkeleton from '../components/fallbacks/TableSkeleton';

const EMPTY_CORPUS_FORM = {
  source_text: '',
  standard_term: '',
  dialect_translation: '',
  language_id: '',
  dialect: 'General Tagalog',
  region: '',
  part_of_speech: 'expression',
  context_tag: 'Regional',
  sentiment_score: 0,
  weight: 1.0,
  status: 'validated',
  allow_duplicate: false,
};

function inferLanguageIdForDialect(dialect, languages) {
  const code = dialect === 'General Cebuano' || dialect === 'Boholano'
    ? 'ceb'
    : dialect === 'English'
      ? 'en'
      : 'tl';
  const match = languages.find((l) => l.code?.toLowerCase() === code);
  return match ? String(match.id) : '';
}

export default function DialectCorpus({ onToast }) {
  const [languages, setLanguages] = useState([]);
  const [rows, setRows] = useState([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [stats, setStats] = useState({
    total: 0,
    validated: 0,
    cebuano_family: 0,
    tagalog_family: 0,
  });
  const [filters, setFilters] = useState({
    q: '',
    dialect: '',
    context_tag: '',
    status: '',
  });
  const [loading, setLoading] = useState(true);

  // Modal state
  const [showModal, setShowModal] = useState(false);
  const [modalMode, setModalMode] = useState('add');
  const [editId, setEditId] = useState(null);
  const [formData, setFormData] = useState(EMPTY_CORPUS_FORM);
  const [duplicates, setDuplicates] = useState([]);
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const limit = 20;

  useEffect(() => {
    apiFetch('/api/languages')
      .then((res) => setLanguages(res.data || []))
      .catch((err) => onToast(err.message, 'error'));
  }, [onToast]);

  const fetchCorpus = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ page: String(page), limit: String(limit) });
      Object.entries(filters).forEach(([k, v]) => {
        if (v) params.set(k, v);
      });
      const res = await apiFetch(`/api/corpus?${params.toString()}`);
      setRows(res.data || []);
      setTotal(res.count || 0);
      if (res.stats) setStats(res.stats);
    } catch (err) {
      onToast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  }, [page, filters, onToast]);

  useEffect(() => {
    const t = setTimeout(fetchCorpus, 250);
    return () => clearTimeout(t);
  }, [fetchCorpus]);

  const checkDuplicates = async (sourceText, dialect) => {
    if (!sourceText.trim() || !dialect) {
      setDuplicates([]);
      return;
    }
    try {
      const params = new URLSearchParams({ source_text: sourceText.trim(), dialect });
      if (editId) params.set('exclude_id', editId);
      const res = await apiFetch(`/api/corpus/check-duplicate?${params.toString()}`);
      setDuplicates(res.data || []);
    } catch {
      setDuplicates([]);
    }
  };

  const openAddModal = () => {
    setModalMode('add');
    setEditId(null);
    const defaultDialect = 'General Cebuano';
    setFormData({
      ...EMPTY_CORPUS_FORM,
      dialect: defaultDialect,
      language_id: inferLanguageIdForDialect(defaultDialect, languages),
    });
    setDuplicates([]);
    setShowModal(true);
  };

  const openEditModal = (row) => {
    setModalMode('edit');
    setEditId(row.id);
    const dialect = CORPUS_DIALECTS.includes(row.dialect) ? row.dialect : 'General Tagalog';
    const roundedScore = Math.round(Number(row.sentiment_score) || 0);
    const validScore = SENTIMENT_CATEGORIES.some((c) => c.score === roundedScore) ? roundedScore : 0;
    const context = CORPUS_CONTEXTS.includes(row.context_tag) ? row.context_tag : 'Other';

    setFormData({
      source_text: row.source_text || '',
      standard_term: row.standard_term || '',
      dialect_translation: row.dialect_translation || '',
      language_id: row.language_id ? String(row.language_id) : inferLanguageIdForDialect(dialect, languages),
      dialect,
      region: row.region || '',
      part_of_speech: normalizePos(row.part_of_speech),
      context_tag: context,
      sentiment_score: validScore,
      weight: Number(row.weight) || 1.0,
      status: CORPUS_STATUSES.includes(row.status) ? row.status : 'validated',
      allow_duplicate: false,
    });
    setDuplicates([]);
    setShowModal(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!formData.source_text.trim()) {
      onToast('Source term is required.', 'error');
      return;
    }

    setSaving(true);
    try {
      const payload = {
        source_text: formData.source_text.trim(),
        standard_term: formData.standard_term.trim() || null,
        dialect_translation: formData.dialect_translation.trim() || null,
        language_id: formData.language_id ? Number(formData.language_id) : null,
        dialect: formData.dialect,
        region: formData.region.trim() || null,
        part_of_speech: formData.part_of_speech,
        context_tag: formData.context_tag,
        sentiment_score: Number(formData.sentiment_score),
        weight: Number(formData.weight),
        status: formData.status,
        allow_duplicate: formData.allow_duplicate,
      };

      if (modalMode === 'add') {
        await apiFetch('/api/corpus', { method: 'POST', body: JSON.stringify(payload) });
        onToast(`Added corpus rule "${payload.source_text}".`);
      } else {
        await apiFetch(`/api/corpus/${editId}`, { method: 'PUT', body: JSON.stringify(payload) });
        onToast(`Updated corpus rule "${payload.source_text}".`);
      }
      setShowModal(false);
      fetchCorpus();
    } catch (err) {
      onToast(err.message, 'error');
    } finally {
      setSaving(false);
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await apiFetch(`/api/corpus/${deleteTarget.id}`, { method: 'DELETE' });
      onToast(`Deleted "${deleteTarget.source_text}" from corpus.`);
      setDeleteTarget(null);
      fetchCorpus();
    } catch (err) {
      onToast(err.message, 'error');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div>
      {/* Stats Strip */}
      <div className="stats-grid" style={{ marginBottom: 20 }}>
        {[
          { icon: Sparkles, label: 'Total Corpus Rules', value: stats.total, color: 'info' },
          { icon: CheckCircle, label: 'Validated Rules', value: stats.validated, color: 'success' },
          { icon: Globe, label: 'Tagalog Family', value: stats.tagalog_family, color: 'warning' },
          { icon: Globe, label: 'Cebuano Family', value: stats.cebuano_family, color: 'info' },
        ].map((s) => (
          <div className="stat-card" key={s.label}>
            <div className="stat-icon" style={{ background: `var(--${s.color}-bg)`, color: `var(--${s.color})` }}>
              <s.icon size={20} />
            </div>
            <div>
              <div className="stat-label">{s.label}</div>
              <div className="stat-value">{Number(s.value).toLocaleString()}</div>
            </div>
          </div>
        ))}
      </div>

      {/* Toolbar */}
      <div className="toolbar" style={{ flexWrap: 'wrap', gap: 10 }}>
        <div className="search-wrapper">
          <span className="search-icon"><Search size={15} /></span>
          <input
            className="input"
            placeholder="Search colloquial or standard term…"
            value={filters.q}
            onChange={(e) => {
              setPage(1);
              setFilters((f) => ({ ...f, q: e.target.value }));
            }}
          />
        </div>
        <select
          className="select"
          value={filters.dialect}
          onChange={(e) => {
            setPage(1);
            setFilters((f) => ({ ...f, dialect: e.target.value }));
          }}
        >
          <option value="">All Dialects</option>
          {CORPUS_DIALECTS.map((d) => (
            <option key={d} value={d}>{d}</option>
          ))}
        </select>
        <select
          className="select"
          value={filters.context_tag}
          onChange={(e) => {
            setPage(1);
            setFilters((f) => ({ ...f, context_tag: e.target.value }));
          }}
        >
          <option value="">All Contexts</option>
          {CORPUS_CONTEXTS.map((c) => (
            <option key={c} value={c}>{c}</option>
          ))}
        </select>
        <select
          className="select"
          value={filters.status}
          onChange={(e) => {
            setPage(1);
            setFilters((f) => ({ ...f, status: e.target.value }));
          }}
        >
          <option value="">All Statuses</option>
          {CORPUS_STATUSES.map((st) => (
            <option key={st} value={st}>{st}</option>
          ))}
        </select>
        <button type="button" className="btn btn-primary" onClick={openAddModal} style={{ marginLeft: 'auto' }}>
          <Plus size={15} /> Add Corpus Rule
        </button>
      </div>

      {loading ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <CardSkeleton />
          <TableSkeleton columns={8} rows={6} />
        </div>
      ) : (
        <>
          <div className="glass-card" style={{ padding: 0 }}>
            <div className="table-wrapper">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Source Term</th>
                    <th>Standard Term</th>
                    <th>Dialect</th>
                    <th>Context</th>
                    <th>Sentiment Category</th>
                    <th>Weight</th>
                    <th>Status</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.length === 0 ? (
                    <tr>
                      <td colSpan="8" style={{ textAlign: 'center', padding: 40, color: 'var(--text-muted)' }}>
                        No corpus entries match your filters.
                      </td>
                    </tr>
                  ) : (
                    rows.map((row) => (
                      <tr key={row.id}>
                        <td style={{ fontWeight: 700, color: 'var(--text-primary)' }}>
                          {row.source_text}
                          {row.promoted_from_submission_id && (
                            <span className="badge badge-verified" style={{ marginLeft: 6, fontSize: '0.68rem' }}>
                              From Wiki
                            </span>
                          )}
                        </td>
                        <td>{row.standard_term || row.dialect_translation || '—'}</td>
                        <td><span className="badge badge-admin">{row.dialect}</span></td>
                        <td style={{ fontSize: '0.82rem' }}>{row.context_tag || '—'}</td>
                        <td style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
                          {getSentimentLabel(row.sentiment_score)}
                        </td>
                        <td style={{ fontSize: '0.82rem', fontVariantNumeric: 'tabular-nums' }}>
                          {Number(row.weight).toFixed(1)}×
                        </td>
                        <td>
                          <span
                            className={`badge ${
                              row.status === 'validated'
                                ? 'badge-verified'
                                : row.status === 'archived'
                                  ? 'badge-rejected'
                                  : 'badge-pending'
                            }`}
                          >
                            {row.status}
                          </span>
                        </td>
                        <td>
                          <div style={{ display: 'flex', gap: 6 }}>
                            <button
                              type="button"
                              className="btn btn-ghost btn-sm"
                              onClick={() => openEditModal(row)}
                            >
                              <Pencil size={13} /> Edit
                            </button>
                            <button
                              type="button"
                              className="btn btn-danger btn-sm"
                              onClick={() => setDeleteTarget(row)}
                              title="Delete corpus rule"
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
          <Pagination page={page} totalCount={total} limit={limit} onPageChange={setPage} />
        </>
      )}

      {/* Add / Edit Corpus Modal */}
      <Modal
        isOpen={showModal}
        title={modalMode === 'add' ? 'Add Dialect Corpus Rule' : `Edit "${formData.source_text}"`}
        subtitle="Define how colloquial or regional expressions map to standardized terms for translation."
        onClose={() => setShowModal(false)}
        maxWidth={640}
      >
        <form onSubmit={handleSave}>
          {duplicates.length > 0 && (
            <div className="info-box warning" style={{ flexDirection: 'column', alignItems: 'flex-start', marginBottom: 14 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 700 }}>
                <AlertTriangle size={15} />
                Matching rule already exists in {formData.dialect}
              </div>
              <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: '0.82rem', cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={formData.allow_duplicate}
                  onChange={(e) => setFormData((f) => ({ ...f, allow_duplicate: e.target.checked }))}
                />
                Save anyway (contextual variant)
              </label>
            </div>
          )}

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
            <div className="form-group">
              <label className="form-label" htmlFor="corp-source">Source / Dialect Term *</label>
              <input
                id="corp-source"
                className="input"
                maxLength={255}
                required
                placeholder="e.g. hinaw, charot, maayong buntag"
                value={formData.source_text}
                onChange={(e) => setFormData((f) => ({ ...f, source_text: e.target.value }))}
                onBlur={() => checkDuplicates(formData.source_text, formData.dialect)}
              />
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="corp-standard">Standard Equivalent</label>
              <input
                id="corp-standard"
                className="input"
                maxLength={255}
                placeholder="e.g. hugas ng kamay, biro lang"
                value={formData.standard_term}
                onChange={(e) => setFormData((f) => ({ ...f, standard_term: e.target.value }))}
              />
            </div>
          </div>

          <div className="form-group">
            <label className="form-label" htmlFor="corp-translation">Dialect / English Gloss</label>
            <input
              id="corp-translation"
              className="input"
              maxLength={1000}
              placeholder="Optional expanded translation or gloss"
              value={formData.dialect_translation}
              onChange={(e) => setFormData((f) => ({ ...f, dialect_translation: e.target.value }))}
            />
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 12 }}>
            <div className="form-group">
              <label className="form-label" htmlFor="corp-dialect">Dialect Variant *</label>
              <select
                id="corp-dialect"
                className="select"
                style={{ width: '100%' }}
                value={formData.dialect}
                onChange={(e) => {
                  const nextDialect = e.target.value;
                  setFormData((f) => ({
                    ...f,
                    dialect: nextDialect,
                    language_id: inferLanguageIdForDialect(nextDialect, languages) || f.language_id,
                  }));
                  checkDuplicates(formData.source_text, nextDialect);
                }}
              >
                {CORPUS_DIALECTS.map((d) => (
                  <option key={d} value={d}>{d}</option>
                ))}
              </select>
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="corp-language">Base Language</label>
              <select
                id="corp-language"
                className="select"
                style={{ width: '100%' }}
                value={formData.language_id}
                onChange={(e) => setFormData((f) => ({ ...f, language_id: e.target.value }))}
              >
                <option value="">Auto-derived</option>
                {languages.map((l) => (
                  <option key={l.id} value={l.id}>{l.name}</option>
                ))}
              </select>
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="corp-pos">Part of Speech</label>
              <select
                id="corp-pos"
                className="select"
                style={{ width: '100%' }}
                value={formData.part_of_speech}
                onChange={(e) => setFormData((f) => ({ ...f, part_of_speech: e.target.value }))}
              >
                {PARTS_OF_SPEECH.map((pos) => (
                  <option key={pos} value={pos}>{pos}</option>
                ))}
              </select>
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
            <div className="form-group">
              <label className="form-label" htmlFor="corp-context">Context Domain *</label>
              <select
                id="corp-context"
                className="select"
                style={{ width: '100%' }}
                value={formData.context_tag}
                onChange={(e) => setFormData((f) => ({ ...f, context_tag: e.target.value }))}
              >
                {CORPUS_CONTEXTS.map((ctx) => (
                  <option key={ctx} value={ctx}>{ctx}</option>
                ))}
              </select>
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="corp-sentiment">Sentiment Category *</label>
              <select
                id="corp-sentiment"
                className="select"
                style={{ width: '100%' }}
                value={formData.sentiment_score}
                onChange={(e) => setFormData((f) => ({ ...f, sentiment_score: Number(e.target.value) }))}
              >
                {SENTIMENT_CATEGORIES.map((s) => (
                  <option key={s.score} value={s.score}>{s.label}</option>
                ))}
              </select>
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 12 }}>
            <div className="form-group">
              <label className="form-label" htmlFor="corp-weight">Priority Weight</label>
              <select
                id="corp-weight"
                className="select"
                style={{ width: '100%' }}
                value={formData.weight}
                onChange={(e) => setFormData((f) => ({ ...f, weight: Number(e.target.value) }))}
              >
                {CORPUS_WEIGHTS.map((w) => (
                  <option key={w.value} value={w.value}>{w.label}</option>
                ))}
              </select>
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="corp-status">Status</label>
              <select
                id="corp-status"
                className="select"
                style={{ width: '100%' }}
                value={formData.status}
                onChange={(e) => setFormData((f) => ({ ...f, status: e.target.value }))}
              >
                {CORPUS_STATUSES.map((st) => (
                  <option key={st} value={st}>{st}</option>
                ))}
              </select>
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="corp-region">Region (Optional)</label>
              <input
                id="corp-region"
                className="input"
                maxLength={100}
                placeholder="e.g. Batangas, Bohol"
                value={formData.region}
                onChange={(e) => setFormData((f) => ({ ...f, region: e.target.value }))}
              />
            </div>
          </div>

          <div className="modal-actions">
            <button type="button" className="btn btn-ghost" onClick={() => setShowModal(false)} disabled={saving}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary" disabled={saving}>
              {saving ? 'Saving…' : modalMode === 'add' ? 'Add Rule' : 'Save Changes'}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        title="Delete Corpus Rule"
        message={`Delete "${deleteTarget?.source_text}" (${deleteTarget?.dialect}) from dialect_corpus?`}
        confirmLabel="Delete Rule"
        loading={deleting}
        onConfirm={confirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
