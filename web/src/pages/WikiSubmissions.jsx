import { useState, useEffect, useCallback } from 'react';
import {
  FileText,
  Clock,
  CheckCircle,
  XCircle,
  Search,
  Plus,
  Check,
  X,
  Pencil,
  Trash2,
  ArrowUpRight,
} from 'lucide-react';
import { apiFetch } from '../services/apiService';
import { WIKI_CATEGORIES, WIKI_SENTIMENT_TAGS, WIKI_TYPES } from '../constants/options';
import Modal from '../components/Modal';
import ConfirmDialog from '../components/ConfirmDialog';
import ReasonDialog from '../components/ReasonDialog';
import Pagination from '../components/Pagination';
import CardSkeleton from '../components/fallbacks/CardSkeleton';
import TableSkeleton from '../components/fallbacks/TableSkeleton';

const EMPTY_WIKI_FORM = {
  source_term: '',
  translation: '',
  language_id: '',
  region: '',
  category: 'Slang',
  type: 'Term',
  usage_example: '',
  sentiment_tag: 'Neutral',
};

export default function WikiSubmissions({ onToast, onNavigate }) {
  const [languages, setLanguages] = useState([]);
  const [rows, setRows] = useState([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [stats, setStats] = useState({ total: 0, pending: 0, verified: 0, rejected: 0 });
  const [filters, setFilters] = useState({ q: '', status: '', language_id: '', category: '' });
  const [loading, setLoading] = useState(true);

  // Modals & dialogs
  const [showModal, setShowModal] = useState(false);
  const [modalMode, setModalMode] = useState('add');
  const [editTarget, setEditTarget] = useState(null);
  const [formData, setFormData] = useState(EMPTY_WIKI_FORM);
  const [saving, setSaving] = useState(false);

  const [rejectTarget, setRejectTarget] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [busyAction, setBusyAction] = useState(false);

  const limit = 20;

  useEffect(() => {
    apiFetch('/api/languages')
      .then((res) => setLanguages(res.data || []))
      .catch((err) => onToast(err.message, 'error'));
  }, [onToast]);

  const fetchSubmissions = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ page: String(page), limit: String(limit) });
      Object.entries(filters).forEach(([k, v]) => {
        if (v) params.set(k, v);
      });
      const res = await apiFetch(`/api/wiki?${params.toString()}`);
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
    const t = setTimeout(fetchSubmissions, 250);
    return () => clearTimeout(t);
  }, [fetchSubmissions]);

  const openAddModal = () => {
    setModalMode('add');
    setEditTarget(null);
    setFormData({
      ...EMPTY_WIKI_FORM,
      language_id: languages.find((l) => l.code === 'ceb')?.id
        ? String(languages.find((l) => l.code === 'ceb').id)
        : '',
    });
    setShowModal(true);
  };

  const openEditModal = (sub) => {
    setModalMode('edit');
    setEditTarget(sub);
    setFormData({
      source_term: sub.source_term || '',
      translation: sub.translation || '',
      language_id: sub.language_id ? String(sub.language_id) : '',
      region: sub.region || '',
      category: WIKI_CATEGORIES.includes(sub.category) ? sub.category : 'Other',
      type: WIKI_TYPES.includes(sub.type) ? sub.type : 'Term',
      usage_example: sub.usage_example || '',
      sentiment_tag: WIKI_SENTIMENT_TAGS.includes(sub.sentiment_tag) ? sub.sentiment_tag : 'Neutral',
    });
    setShowModal(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!formData.source_term.trim() || !formData.translation.trim()) {
      onToast('Source term and translation are required.', 'error');
      return;
    }

    setSaving(true);
    try {
      const payload = {
        ...formData,
        source_term: formData.source_term.trim(),
        translation: formData.translation.trim(),
        language_id: formData.language_id ? Number(formData.language_id) : null,
        region: formData.region.trim() || null,
        usage_example: formData.usage_example.trim() || null,
      };
      if (modalMode === 'add') {
        await apiFetch('/api/wiki', { method: 'POST', body: JSON.stringify(payload) });
        onToast(`Added "${payload.source_term}" to Wiki queue.`);
      } else {
        await apiFetch(`/api/wiki/${editTarget.id}`, { method: 'PUT', body: JSON.stringify(payload) });
        onToast(`Updated "${payload.source_term}".`);
      }
      setShowModal(false);
      fetchSubmissions();
    } catch (err) {
      onToast(err.message, 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleVerify = async (sub) => {
    setBusyAction(true);
    try {
      await apiFetch(`/api/wiki/${sub.id}/review`, {
        method: 'PATCH',
        body: JSON.stringify({ decision: 'verified' }),
      });
      onToast(`Verified "${sub.source_term}".`);
      fetchSubmissions();
    } catch (err) {
      onToast(err.message, 'error');
    } finally {
      setBusyAction(false);
    }
  };

  const handleRejectSubmit = async (reason) => {
    if (!rejectTarget) return;
    setBusyAction(true);
    try {
      await apiFetch(`/api/wiki/${rejectTarget.id}/review`, {
        method: 'PATCH',
        body: JSON.stringify({ decision: 'rejected', rejection_reason: reason }),
      });
      onToast(`Rejected "${rejectTarget.source_term}".`);
      setRejectTarget(null);
      fetchSubmissions();
    } catch (err) {
      onToast(err.message, 'error');
    } finally {
      setBusyAction(false);
    }
  };

  const handlePromote = async (sub) => {
    setBusyAction(true);
    try {
      await apiFetch(`/api/wiki/${sub.id}/promote`, {
        method: 'POST',
        body: JSON.stringify({}),
      });
      onToast(`Promoted "${sub.source_term}" into Dialect Corpus.`);
      fetchSubmissions();
    } catch (err) {
      onToast(err.message, 'error');
    } finally {
      setBusyAction(false);
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setBusyAction(true);
    try {
      await apiFetch(`/api/wiki/${deleteTarget.id}`, { method: 'DELETE' });
      onToast(`Deleted "${deleteTarget.source_term}".`);
      setDeleteTarget(null);
      fetchSubmissions();
    } catch (err) {
      onToast(err.message, 'error');
    } finally {
      setBusyAction(false);
    }
  };

  return (
    <div>
      {/* Stats Strip */}
      <div className="stats-grid" style={{ marginBottom: 20 }}>
        {[
          { icon: FileText, label: 'Total Submissions', value: stats.total, color: 'info' },
          { icon: Clock, label: 'Pending Review', value: stats.pending, color: 'warning' },
          { icon: CheckCircle, label: 'Verified', value: stats.verified, color: 'success' },
          { icon: XCircle, label: 'Rejected', value: stats.rejected, color: 'danger' },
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

      {/* Status Tabs */}
      <div className="tab-bar">
        {[
          { label: `All (${stats.total})`, value: '' },
          { label: `Pending (${stats.pending})`, value: 'pending' },
          { label: `Verified (${stats.verified})`, value: 'verified' },
          { label: `Rejected (${stats.rejected})`, value: 'rejected' },
        ].map((tab) => (
          <button
            key={tab.value || 'all'}
            type="button"
            className={`tab-btn ${filters.status === tab.value ? 'active' : ''}`}
            onClick={() => {
              setPage(1);
              setFilters((f) => ({ ...f, status: tab.value }));
            }}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Toolbar */}
      <div className="toolbar" style={{ flexWrap: 'wrap', gap: 10 }}>
        <div className="search-wrapper">
          <span className="search-icon"><Search size={15} /></span>
          <input
            className="input"
            placeholder="Search term, translation, or region…"
            value={filters.q}
            onChange={(e) => {
              setPage(1);
              setFilters((f) => ({ ...f, q: e.target.value }));
            }}
          />
        </div>
        <select
          className="select"
          value={filters.language_id}
          onChange={(e) => {
            setPage(1);
            setFilters((f) => ({ ...f, language_id: e.target.value }));
          }}
        >
          <option value="">All Languages</option>
          {languages.map((l) => (
            <option key={l.id} value={l.id}>{l.name}</option>
          ))}
        </select>
        <select
          className="select"
          value={filters.category}
          onChange={(e) => {
            setPage(1);
            setFilters((f) => ({ ...f, category: e.target.value }));
          }}
        >
          <option value="">All Categories</option>
          {WIKI_CATEGORIES.map((c) => (
            <option key={c} value={c}>{c}</option>
          ))}
        </select>
        <button type="button" className="btn btn-primary" onClick={openAddModal} style={{ marginLeft: 'auto' }}>
          <Plus size={15} /> Add Submission
        </button>
      </div>

      {loading ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <CardSkeleton />
          <TableSkeleton columns={8} rows={5} />
        </div>
      ) : (
        <>
          <div className="glass-card" style={{ padding: 0 }}>
            <div className="table-wrapper">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Source Term</th>
                    <th>Translation</th>
                    <th>Region / Lang</th>
                    <th>Category</th>
                    <th>Contributor</th>
                    <th>Upvotes / Age</th>
                    <th>Status</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.length === 0 ? (
                    <tr>
                      <td colSpan="8" style={{ textAlign: 'center', padding: 40, color: 'var(--text-muted)' }}>
                        No wiki submissions found for this filter.
                      </td>
                    </tr>
                  ) : (
                    rows.map((sub) => {
                      const contributor = sub.contributor_name?.trim() || sub.contributor_username || 'Community';
                      return (
                        <tr key={sub.id}>
                          <td style={{ fontWeight: 700, color: 'var(--text-primary)' }}>
                            {sub.source_term}
                            <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', fontWeight: 500 }}>
                              {sub.type}
                            </div>
                          </td>
                          <td style={{ maxWidth: 220 }}>{sub.translation}</td>
                          <td style={{ fontSize: '0.82rem' }}>
                            {sub.language_name ? <span className="badge badge-admin">{sub.language_name}</span> : null}{' '}
                            {sub.region || '—'}
                          </td>
                          <td style={{ fontSize: '0.82rem' }}>{sub.category || '—'}</td>
                          <td style={{ fontSize: '0.82rem' }}>{contributor}</td>
                          <td style={{ fontSize: '0.8rem', fontVariantNumeric: 'tabular-nums' }}>
                            ▲ {sub.upvotes ?? 0} &middot; {sub.age_days ?? 0}d
                          </td>
                          <td>
                            <span className={`badge badge-${sub.status || 'pending'}`}>
                              {sub.status || 'pending'}
                            </span>
                            {sub.rejection_reason && (
                              <div style={{ fontSize: '0.72rem', color: 'var(--danger)', marginTop: 3 }}>
                                {sub.rejection_reason}
                              </div>
                            )}
                          </td>
                          <td>
                            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                              {sub.status === 'pending' && (
                                <>
                                  <button
                                    type="button"
                                    className="btn btn-success btn-sm"
                                    disabled={busyAction}
                                    onClick={() => handleVerify(sub)}
                                  >
                                    <Check size={13} /> Verify
                                  </button>
                                  <button
                                    type="button"
                                    className="btn btn-danger btn-sm"
                                    disabled={busyAction}
                                    onClick={() => setRejectTarget(sub)}
                                  >
                                    <X size={13} /> Reject
                                  </button>
                                </>
                              )}
                              {sub.status === 'verified' &&
                                String(sub.type).toLowerCase() !== 'question' &&
                                !sub.promoted_corpus_id && (
                                  <button
                                    type="button"
                                    className="btn btn-primary btn-sm"
                                    disabled={busyAction}
                                    onClick={() => handlePromote(sub)}
                                    title="Promote verified entry into dialect_corpus"
                                  >
                                    <ArrowUpRight size={13} /> Promote
                                  </button>
                                )}
                              {sub.promoted_corpus_id && (
                                <button
                                  type="button"
                                  className="badge badge-verified"
                                  style={{ cursor: 'pointer' }}
                                  onClick={() => onNavigate?.('Dialect Corpus')}
                                  title="View in Dialect Corpus"
                                >
                                  In Corpus ✓
                                </button>
                              )}
                              <button
                                type="button"
                                className="btn btn-ghost btn-sm"
                                onClick={() => openEditModal(sub)}
                                title="Edit submission"
                              >
                                <Pencil size={13} />
                              </button>
                              <button
                                type="button"
                                className="btn btn-danger btn-sm"
                                onClick={() => setDeleteTarget(sub)}
                                title="Delete submission"
                              >
                                <Trash2 size={13} />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
          <Pagination page={page} totalCount={total} limit={limit} onPageChange={setPage} />
        </>
      )}

      {/* Add / Edit Wiki Submission Modal */}
      <Modal
        isOpen={showModal}
        title={modalMode === 'add' ? 'Add Wiki Submission' : `Edit "${editTarget?.source_term}"`}
        subtitle={
          modalMode === 'edit' && editTarget?.status !== 'pending'
            ? 'Note: editing a reviewed submission returns its status to Pending.'
            : 'Add or update a community dialect term for moderation.'
        }
        onClose={() => setShowModal(false)}
        maxWidth={580}
      >
        <form onSubmit={handleSave}>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
            <div className="form-group">
              <label className="form-label" htmlFor="wiki-source">Source Term *</label>
              <input
                id="wiki-source"
                className="input"
                maxLength={255}
                required
                placeholder="e.g. Puhon"
                value={formData.source_term}
                onChange={(e) => setFormData((f) => ({ ...f, source_term: e.target.value }))}
              />
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="wiki-language">Language</label>
              <select
                id="wiki-language"
                className="select"
                style={{ width: '100%' }}
                value={formData.language_id}
                onChange={(e) => setFormData((f) => ({ ...f, language_id: e.target.value }))}
              >
                <option value="">Unspecified</option>
                {languages.map((l) => (
                  <option key={l.id} value={l.id}>{l.name}</option>
                ))}
              </select>
            </div>
          </div>

          <div className="form-group">
            <label className="form-label" htmlFor="wiki-translation">Translation / Meaning *</label>
            <textarea
              id="wiki-translation"
              className="input"
              rows={2}
              maxLength={2000}
              required
              placeholder="Clear meaning or standard equivalent…"
              value={formData.translation}
              onChange={(e) => setFormData((f) => ({ ...f, translation: e.target.value }))}
            />
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 12 }}>
            <div className="form-group">
              <label className="form-label" htmlFor="wiki-category">Category *</label>
              <select
                id="wiki-category"
                className="select"
                style={{ width: '100%' }}
                value={formData.category}
                onChange={(e) => setFormData((f) => ({ ...f, category: e.target.value }))}
              >
                {WIKI_CATEGORIES.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="wiki-type">Type</label>
              <select
                id="wiki-type"
                className="select"
                style={{ width: '100%' }}
                value={formData.type}
                onChange={(e) => setFormData((f) => ({ ...f, type: e.target.value }))}
              >
                {WIKI_TYPES.map((t) => (
                  <option key={t} value={t}>{t}</option>
                ))}
              </select>
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="wiki-sentiment">Tone</label>
              <select
                id="wiki-sentiment"
                className="select"
                style={{ width: '100%' }}
                value={formData.sentiment_tag}
                onChange={(e) => setFormData((f) => ({ ...f, sentiment_tag: e.target.value }))}
              >
                {WIKI_SENTIMENT_TAGS.map((tag) => (
                  <option key={tag} value={tag}>{tag}</option>
                ))}
              </select>
            </div>
          </div>

          <div className="form-group">
            <label className="form-label" htmlFor="wiki-region">Region (Optional)</label>
            <input
              id="wiki-region"
              className="input"
              maxLength={100}
              placeholder="e.g. Cebu, Batangas"
              value={formData.region}
              onChange={(e) => setFormData((f) => ({ ...f, region: e.target.value }))}
            />
          </div>

          <div className="form-group">
            <label className="form-label" htmlFor="wiki-example">Usage Example (Optional)</label>
            <textarea
              id="wiki-example"
              className="input"
              rows={2}
              maxLength={1000}
              placeholder="Sample sentence…"
              value={formData.usage_example}
              onChange={(e) => setFormData((f) => ({ ...f, usage_example: e.target.value }))}
            />
          </div>

          <div className="modal-actions">
            <button type="button" className="btn btn-ghost" onClick={() => setShowModal(false)} disabled={saving}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary" disabled={saving}>
              {saving ? 'Saving…' : modalMode === 'add' ? 'Add Submission' : 'Save Changes'}
            </button>
          </div>
        </form>
      </Modal>

      <ReasonDialog
        isOpen={Boolean(rejectTarget)}
        title={`Reject "${rejectTarget?.source_term}"`}
        subtitle="Provide a clear reason so contributors know why this entry was declined."
        loading={busyAction}
        onSubmit={handleRejectSubmit}
        onCancel={() => setRejectTarget(null)}
      />

      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        title="Delete Wiki Submission"
        message={`Delete "${deleteTarget?.source_term}" from dialect_submissions?`}
        confirmLabel="Delete Submission"
        loading={busyAction}
        onConfirm={confirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
