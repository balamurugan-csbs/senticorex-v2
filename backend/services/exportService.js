// ============================================================
// services/exportService.js — SentiCore v6
// Generates CSV and HTML-based PDF reports
// Uses only built-in modules + minimal deps (no puppeteer)
// ============================================================

function generateCSV(analyses) {
  const headers = [
    'Date', 'Type', 'Input', 'Sentiment', 'Emoji', 'Confidence',
    'Is Sarcastic', 'Sarcasm Note', 'Language', 'Insight'
  ];

  const escape = v => {
    if (v === null || v === undefined) return '';
    const s = String(v).replace(/"/g, '""');
    return s.includes(',') || s.includes('"') || s.includes('\n') ? `"${s}"` : s;
  };

  const rows = analyses.map(a => [
    escape(a.created_at?.slice(0, 19) || ''),
    escape(a.type || ''),
    escape((a.input_text || '').slice(0, 150)),
    escape(a.primary_sentiment || ''),
    escape(a.primary_emoji || ''),
    escape(a.confidence || 0),
    escape(a.is_sarcastic ? 'Yes' : 'No'),
    escape(a.sarcasm_note || ''),
    escape(a.detected_language || ''),
    escape((a.insight || '').slice(0, 300))
  ]);

  return [headers.join(','), ...rows.map(r => r.join(','))].join('\r\n');
}

function generateHTMLReport(analyses, user) {
  const total    = analyses.length;
  const avgConf  = total ? Math.round(analyses.reduce((s, a) => s + (a.confidence || 0), 0) / total) : 0;
  const sarcCount= analyses.filter(a => a.is_sarcastic).length;

  // Top emotions
  const emotionCounts = {};
  analyses.forEach(a => {
    const k = a.primary_sentiment || 'UNKNOWN';
    emotionCounts[k] = (emotionCounts[k] || 0) + 1;
  });
  const topEmotions = Object.entries(emotionCounts)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5);

  const rows = analyses.slice(0, 100).map(a => `
    <tr>
      <td>${(a.created_at || '').slice(0, 16)}</td>
      <td><span class="badge badge-${a.type}">${a.type}</span></td>
      <td>${htmlEscape((a.input_text || 'Image/Voice').slice(0, 80))}</td>
      <td>${a.primary_emoji || ''} ${htmlEscape(a.primary_sentiment || '')}</td>
      <td><div class="conf-bar"><div style="width:${a.confidence || 0}%"></div></div> ${a.confidence || 0}%</td>
      <td>${a.is_sarcastic ? '⚡ Yes' : '—'}</td>
      <td>${htmlEscape((a.insight || '').slice(0, 100))}${(a.insight || '').length > 100 ? '…' : ''}</td>
    </tr>`).join('');

  return `<!DOCTYPE html>
<html>
<head>
<meta charset="UTF-8">
<title>SentiCore Report — ${user?.name || 'User'}</title>
<style>
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body { font-family: 'Segoe UI', Arial, sans-serif; background: #f0f4f8; color: #1a2332; }
  .header { background: linear-gradient(135deg, #00d2b4, #0ea5e9); color: #000; padding: 40px 48px; }
  .header h1 { font-size: 32px; font-weight: 900; }
  .header p { opacity: .7; margin-top: 6px; font-size: 15px; }
  .content { padding: 32px 48px; }
  .stats-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 16px; margin-bottom: 32px; }
  .stat-card { background: #fff; border-radius: 12px; padding: 20px; border: 1px solid #e2e8f0; }
  .stat-card .value { font-size: 32px; font-weight: 900; color: #00b4a0; }
  .stat-card .label { font-size: 13px; color: #64748b; margin-top: 4px; }
  h2 { font-size: 18px; margin-bottom: 16px; color: #0f172a; }
  .top-emotions { display: flex; gap: 12px; margin-bottom: 32px; flex-wrap: wrap; }
  .emo-pill { background: #fff; border: 1px solid #e2e8f0; border-radius: 24px; padding: 8px 18px; font-size: 14px; font-weight: 600; }
  table { width: 100%; border-collapse: collapse; background: #fff; border-radius: 12px; overflow: hidden; border: 1px solid #e2e8f0; }
  th { background: #f8fafc; padding: 12px 16px; text-align: left; font-size: 12px; text-transform: uppercase; letter-spacing: .5px; color: #64748b; }
  td { padding: 12px 16px; border-top: 1px solid #f1f5f9; font-size: 13px; vertical-align: top; }
  tr:hover td { background: #f8fafc; }
  .badge { padding: 3px 10px; border-radius: 20px; font-size: 11px; font-weight: 700; text-transform: uppercase; }
  .badge-text  { background: #dbeafe; color: #1d4ed8; }
  .badge-image { background: #dcfce7; color: #15803d; }
  .badge-voice { background: #fef9c3; color: #a16207; }
  .conf-bar { display: inline-block; width: 60px; height: 6px; background: #e2e8f0; border-radius: 3px; vertical-align: middle; margin-right: 6px; }
  .conf-bar div { height: 100%; background: linear-gradient(90deg, #00d2b4, #0ea5e9); border-radius: 3px; }
  .footer { text-align: center; padding: 24px; color: #94a3b8; font-size: 12px; }
  @media print { body { background: #fff; } .header { -webkit-print-color-adjust: exact; } }
</style>
</head>
<body>
<div class="header">
  <h1>🧠 SentiCore Emotion Report</h1>
  <p>Generated for: <strong>${htmlEscape(user?.name || 'User')}</strong> &nbsp;|&nbsp; ${new Date().toLocaleDateString('en-US', { year:'numeric', month:'long', day:'numeric' })} &nbsp;|&nbsp; ${total} analyses</p>
</div>
<div class="content">
  <div class="stats-grid">
    <div class="stat-card"><div class="value">${total}</div><div class="label">Total Analyses</div></div>
    <div class="stat-card"><div class="value">${avgConf}%</div><div class="label">Avg Confidence</div></div>
    <div class="stat-card"><div class="value">${sarcCount}</div><div class="label">Sarcasm Detected</div></div>
    <div class="stat-card"><div class="value">${topEmotions[0]?.[0] || '—'}</div><div class="label">Top Emotion</div></div>
  </div>

  <h2>Top Emotions</h2>
  <div class="top-emotions">
    ${topEmotions.map(([e, c]) => `<div class="emo-pill">${e} <span style="color:#00b4a0">(${c})</span></div>`).join('')}
  </div>

  <h2>Analysis History${total > 100 ? ' (showing first 100)' : ''}</h2>
  <table>
    <thead><tr>
      <th>Date</th><th>Type</th><th>Input</th><th>Sentiment</th>
      <th>Confidence</th><th>Sarcasm</th><th>AI Insight</th>
    </tr></thead>
    <tbody>${rows}</tbody>
  </table>
</div>
<div class="footer">SentiCore v6 — Emotion Intelligence Platform · Powered by Groq AI · ${new Date().getFullYear()}</div>
</body>
</html>`;
}

function htmlEscape(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

module.exports = { generateCSV, generateHTMLReport };
