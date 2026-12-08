import React, { useState, useEffect, useCallback } from 'react';

function shortAddr(a) {
  if (!a) return '';
  if (a.length <= 16) return a;
  return `${a.slice(0, 10)}…${a.slice(-4)}`;
}

function fmtKas(v) {
  const n = Number(v) || 0;
  return n.toLocaleString(undefined, { maximumFractionDigits: 4 });
}

function fmtUsd(v) {
  const n = Number(v) || 0;
  return n.toLocaleString(undefined, { style: 'currency', currency: 'USD', minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

export default function WalletWidget({ wallet }) {
  const {
    state, connect, createWallet, importWallet, exportMnemonic, exportPrivateKey,
    receiveQR, receiveURI, usd, price, loading, error,
  } = wallet;

  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState('receive');
  const [seed, setSeed] = useState('');
  const [importVal, setImportVal] = useState('');
  const [localMsg, setLocalMsg] = useState('');
  const [secret, setSecret] = useState(null); // {kind,value}
  const [qr, setQr] = useState('');
  const [qrErr, setQrErr] = useState('');
  const [qrBusy, setQrBusy] = useState(false);
  const [copied, setCopied] = useState('');

  const connected = state && state.connected;
  const address = state && state.address;
  const isWatch = state && state.mode === 'watch';

  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape') { setOpen(false); setSecret(null); } };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  // Load the receive QR when the panel opens on the Receive tab.
  useEffect(() => {
    let active = true;
    if (open && tab === 'receive' && connected) {
      setQrBusy(true);
      setQrErr('');
      (async () => {
        try {
          const q = await receiveQR();
          if (active) setQr(q || '');
        } catch (e) {
          if (active) setQrErr(e && e.message ? e.message : 'Could not generate QR.');
        } finally {
          if (active) setQrBusy(false);
        }
      })();
    }
    return () => { active = false; };
  }, [open, tab, connected, address, receiveQR]);

  const close = useCallback(() => {
    setOpen(false);
    setSecret(null);
    setSeed('');
    setLocalMsg('');
    setCopied('');
  }, []);

  const toggle = () => setOpen((o) => !o);

  const doConnect = async () => {
    setLocalMsg('');
    try { await connect(); } catch (e) { /* surfaced via error */ }
  };

  const doCreate = async () => {
    setLocalMsg('');
    setSeed('');
    try {
      const res = await createWallet();
      if (res && res.mnemonic) setSeed(res.mnemonic);
    } catch (e) { /* surfaced */ }
  };

  const doImport = async () => {
    setLocalMsg('');
    const m = importVal.trim();
    if (!m) { setLocalMsg('Enter your seed phrase.'); return; }
    try {
      await importWallet(m);
      setImportVal('');
      setTab('receive');
    } catch (e) { /* surfaced */ }
  };

  const revealSecret = async (kind) => {
    setLocalMsg('');
    try {
      let value = '';
      if (kind === 'seed') value = await exportMnemonic();
      else value = exportPrivateKey ? await exportPrivateKey() : '';
      if (!value) { setLocalMsg('Not available for this wallet.'); return; }
      setSecret({ kind, value });
    } catch (e) {
      setLocalMsg(e && e.message ? e.message : 'Export failed.');
    }
  };

  const copy = (text, label) => {
    if (!text) return;
    try {
      navigator.clipboard.writeText(text);
      setCopied(label);
      setTimeout(() => setCopied(''), 1800);
    } catch (e) {
      setLocalMsg('Copy failed — select manually.');
    }
  };

  const TABS = connected ? ['receive', 'export'] : ['receive'];

  return (
    <div className="wallet-widget">
      <button
        data-ttt-wallet
        className="pill"
        onClick={toggle}
        aria-expanded={open}
        aria-label="TTT Kaspa wallet"
      >
        <span className="pill-dot" aria-hidden="true" />
        {connected
          ? <span className="pill-text">{shortAddr(address)} · {fmtKas(state.balance)} KAS</span>
          : <span className="pill-text">TTT Kaspa · Connect</span>}
      </button>

      {open && (
        <>
          <div style={{ position: 'fixed', inset: 0, zIndex: 40 }} onClick={close} />
          <div
            className="wallet-panel"
            data-ttt-wallet
            style={{ position: 'absolute', top: '100%', right: 0, width: 320, maxHeight: '80vh', overflowY: 'auto', zIndex: 50 }}
          >
            <div className="wallet-panel-head" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 'var(--sp-3)' }}>
              <strong>TTT Kaspa</strong>
              <button className="icon-btn" onClick={close} aria-label="Close">✕</button>
            </div>

            {error && (
              <div style={{ color: 'var(--danger)', fontSize: 'var(--fs-sm)', marginBottom: 'var(--sp-3)' }}>{error}</div>
            )}

            {!connected ? (
              <div>
                <p style={{ color: 'var(--muted)', fontSize: 'var(--fs-sm)', marginBottom: 'var(--sp-3)' }}>
                  Create a new wallet or import an existing seed phrase.
                </p>
                <button className="btn btn-accent" style={{ width: '100%', marginBottom: 'var(--sp-3)' }} onClick={doConnect} disabled={loading}>
                  {loading ? 'Connecting…' : 'Connect / Create wallet'}
                </button>
                <button className="btn" style={{ width: '100%', marginBottom: 'var(--sp-3)' }} onClick={doCreate} disabled={loading}>
                  New wallet
                </button>
                <label className="field-label" style={{ fontSize: 'var(--fs-sm)', color: 'var(--muted)' }}>Import seed phrase</label>
                <textarea
                  className="input"
                  rows={2}
                  placeholder="word1 word2 word3 …"
                  value={importVal}
                  onChange={(e) => setImportVal(e.target.value)}
                  style={{ width: '100%', resize: 'vertical', marginTop: 4 }}
                />
                <button className="btn" style={{ width: '100%', marginTop: 'var(--sp-2)' }} onClick={doImport} disabled={loading}>
                  Import
                </button>

                {seed && (
                  <div style={{ marginTop: 'var(--sp-4)', padding: 'var(--sp-3)', border: '1px solid var(--accent)', borderRadius: 'var(--radius-sm)' }}>
                    <div style={{ color: 'var(--accent)', fontSize: 'var(--fs-sm)', fontWeight: 600, marginBottom: 6 }}>Save this seed phrase</div>
                    <div style={{ wordBreak: 'break-word', fontFamily: 'ui-monospace, monospace', fontSize: 'var(--fs-sm)' }}>{seed}</div>
                    <div style={{ color: 'var(--muted)', fontSize: 'var(--fs-xs)', marginTop: 6 }}>It cannot be recovered. Write it down now.</div>
                    <button className="btn" style={{ width: '100%', marginTop: 'var(--sp-2)' }} onClick={() => copy(seed, 'Seed')}>
                      {copied === 'Seed' ? 'Copied!' : 'Copy seed phrase'}
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <div>
                {/* Live balance */}
                <div style={{ textAlign: 'center', marginBottom: 'var(--sp-4)' }}>
                  <div style={{ fontSize: 'var(--fs-xl)', fontWeight: 700, letterSpacing: '-0.02em' }}>
                    {fmtKas(state.balance)} <span style={{ color: 'var(--muted)', fontSize: 'var(--fs-md)' }}>KAS</span>
                  </div>
                  <div style={{ color: 'var(--accent)', fontSize: 'var(--fs-sm)' }}>
                    {price ? `≈ ${fmtUsd(usd)}` : 'USD price unavailable'}
                  </div>
                </div>

                {/* Tabs */}
                <div className="tabs" role="tablist" style={{ display: 'flex', gap: 'var(--sp-2)', marginBottom: 'var(--sp-3)' }}>
                  {TABS.map((t) => (
                    <button
                      key={t}
                      role="tab"
                      aria-selected={tab === t}
                      className={`tab${tab === t ? ' active' : ''}`}
                      style={{ flex: 1, textTransform: 'capitalize' }}
                      onClick={() => setTab(t)}
                    >
                      {t}
                    </button>
                  ))}
                </div>

                {tab === 'receive' && (
                  <div style={{ textAlign: 'center' }}>
                    {qrBusy && !qr ? (
                      <div className="skeleton" style={{ width: 160, height: 160, margin: '0 auto', borderRadius: 14 }} />
                    ) : qr ? (
                      <img src={qr} alt="Address QR" width={160} height={160} style={{ borderRadius: 14, background: '#fff', padding: 6, display: 'block', margin: '0 auto' }} />
                    ) : !qrErr ? (
                      <div style={{ color: 'var(--muted)', padding: 'var(--sp-4)' }}>QR unavailable</div>
                    ) : null}

                    {qrErr && (
                      <div style={{ color: 'var(--danger)', fontSize: 'var(--fs-sm)', marginTop: 'var(--sp-2)' }}>
                        {qrErr} <button className="pill" style={{ marginLeft: 6 }} onClick={() => setTab('receive')}>Retry</button>
                      </div>
                    )}

                    <div style={{ marginTop: 'var(--sp-3)', wordBreak: 'break-all', overflowWrap: 'anywhere', fontFamily: 'ui-monospace, monospace', fontSize: 'var(--fs-xs)', color: 'var(--text)' }}>
                      {address}
                    </div>
                    <button className="btn btn-accent" style={{ width: '100%', marginTop: 'var(--sp-3)' }} onClick={() => copy(address, 'Addr')}>
                      {copied === 'Addr' ? 'Copied!' : 'Copy address'}
                    </button>
                    <p style={{ color: 'var(--muted)', fontSize: 'var(--fs-xs)', marginTop: 'var(--sp-3)', lineHeight: 1.5 }}>
                      Share this to receive KAS. Balance updates automatically when funds arrive.
                    </p>
                  </div>
                )}

                {tab === 'export' && (
                  <div>
                    {isWatch ? (
                      <p style={{ color: 'var(--muted)', fontSize: 'var(--fs-sm)' }}>Export not available for watch-only wallets.</p>
                    ) : (
                      <>
                        <button className="btn" style={{ width: '100%', marginBottom: 'var(--sp-2)' }} onClick={() => revealSecret('seed')}>Export seed phrase</button>
                        <button className="btn" style={{ width: '100%' }} onClick={() => revealSecret('key')}>Export private key</button>
                      </>
                    )}

                    {secret && (
                      <div style={{ marginTop: 'var(--sp-3)', padding: 'var(--sp-3)', border: '1px solid var(--danger)', borderRadius: 'var(--radius-sm)' }}>
                        <div style={{ color: 'var(--danger)', fontSize: 'var(--fs-sm)', fontWeight: 600, marginBottom: 6 }}>
                          Keep this secret — never share it.
                        </div>
                        <div style={{ wordBreak: 'break-all', overflowWrap: 'anywhere', fontFamily: 'ui-monospace, monospace', fontSize: 'var(--fs-xs)' }}>{secret.value}</div>
                        <button className="btn" style={{ width: '100%', marginTop: 'var(--sp-2)' }} onClick={() => copy(secret.value, 'Secret')}>
                          {copied === 'Secret' ? 'Copied!' : 'Copy'}
                        </button>
                        <button className="pill" style={{ marginTop: 'var(--sp-2)', width: '100%' }} onClick={() => setSecret(null)}>Hide</button>
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}

            {localMsg && (
              <div style={{ color: 'var(--accent)', fontSize: 'var(--fs-sm)', marginTop: 'var(--sp-3)' }}>{localMsg}</div>
            )}

            <p style={{ color: 'var(--muted)', fontSize: 'var(--fs-xs)', marginTop: 'var(--sp-4)', lineHeight: 1.5 }}>
              Keys generated locally in this browser. Never sent to any server.
            </p>
          </div>
        </>
      )}
    </div>
  );
}
