/* ============================================================
   AIRI-16 · Supabase 匿名统计客户端
   零依赖原生 fetch，支持幂等防重与聚合统计读取
   ============================================================ */

window.AIRI_STATS = (() => {
  const SUBMITTED_KEY = 'airi16_submitted_tokens_v1';
  let cachedStats = null;
  let cachedAt = 0;

  function getConfig() {
    const cfg = window.AIRI_CONFIG || {};
    const url = (cfg.SUPABASE_URL || '').trim().replace(/\/+$/, '');
    const key = (cfg.SUPABASE_ANON_KEY || '').trim();
    return { url, key };
  }

  function isEnabled() {
    const { url, key } = getConfig();
    return Boolean(url && key);
  }

  function getSubmittedSet() {
    try {
      const arr = JSON.parse(localStorage.getItem(SUBMITTED_KEY) || '[]');
      return new Set(Array.isArray(arr) ? arr : []);
    } catch {
      return new Set();
    }
  }

  function markSubmitted(token) {
    try {
      const set = getSubmittedSet();
      set.add(token);
      // Keep last 50 tokens
      const list = Array.from(set).slice(-50);
      localStorage.setItem(SUBMITTED_KEY, JSON.stringify(list));
    } catch { /* ignore */ }
  }

  function generateToken() {
    if (window.crypto && crypto.randomUUID) {
      return crypto.randomUUID();
    }
    return `airi_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
  }

  function buildHeaders(key, extra = {}) {
    const headers = {
      'Content-Type': 'application/json',
      apikey: key,
      ...extra
    };
    // Legacy anon keys are 3-part JWTs; new sb_publishable_ keys are not JWTs
    if (key.split('.').length === 3) {
      headers.Authorization = `Bearer ${key}`;
    }
    return headers;
  }

  async function submitResult(result, clientToken) {
    if (!isEnabled() || !result || !clientToken) return { ok: false, skipped: true };

    const submitted = getSubmittedSet();
    if (submitted.has(clientToken)) {
      return { ok: true, duplicate: true };
    }

    const { url, key } = getConfig();
    const payload = {
      client_token: clientToken,
      core_code: result.coreCode,
      family: result.family.id,
      su_code: result.suCode,
      lc_code: result.lcCode,
      full_code: result.fullCode,
      has_mixed: Boolean(result.hasCoreMixed),
      or_pct: result.axes.OR.leftPct,
      mc_pct: result.axes.MC.leftPct,
      gi_pct: result.axes.GI.leftPct,
      at_pct: result.axes.AT.leftPct,
      su_pct: result.axes.SU.leftPct,
      lc_pct: result.axes.LC.leftPct,
      tags: Array.isArray(result.tags) ? result.tags : [],
      philosophy_title: result.philosophy ? result.philosophy.title : null,
      trolley_choices: result.trolleyAnswers || {}
    };

    try {
      const res = await fetch(`${url}/rest/v1/airi16_submissions`, {
        method: 'POST',
        headers: buildHeaders(key, { Prefer: 'return=minimal' }),
        body: JSON.stringify(payload)
      });

      if (res.ok || res.status === 409) {
        markSubmitted(clientToken);
        cachedStats = null; // Bust cache so new count reflects immediately
        return { ok: true, duplicate: res.status === 409 };
      }
      return { ok: false, status: res.status };
    } catch {
      return { ok: false, offline: true };
    }
  }

  async function fetchStats(force = false) {
    if (!isEnabled()) return null;
    if (!force && cachedStats && Date.now() - cachedAt < 15000) {
      return cachedStats;
    }

    const { url, key } = getConfig();
    try {
      const res = await fetch(`${url}/rest/v1/rpc/get_airi16_stats`, {
        method: 'POST',
        headers: buildHeaders(key),
        body: '{}'
      });

      if (!res.ok) return null;
      const data = await res.json();
      if (!data || typeof data.total !== 'number') return null;

      cachedStats = data;
      cachedAt = Date.now();
      return data;
    } catch {
      return null;
    }
  }

  return {
    isEnabled,
    generateToken,
    submitResult,
    fetchStats
  };
})();
