import React, { useState, useEffect, useCallback, useRef } from 'react';

function shortAddr(a) {
  if (!a) return '';
  if (a.length <= 24) return a;
  return `${a.slice(0, 14)}…${a.slice(-8)}`;
}

export default function ReceiveTab({ state, receiveQR, receiveURI, connect }) {
  const connected = state && state.connected;
  const address = state && state.address;

  const [amount, setAmount] = useState('');
  const [qr, setQr] = useState('');
  const [uri, setUri] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState('');

  const copyTimer = useRef(null);
  const debounceTimer = useRef(null);
  const mounted = useRef(true);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      if (copyTimer.current) clearTimeout(copyTimer.current);
      if (debounceTimer.current) clearTimeout(debounceTimer.current);
    };
  }, []);

  const amtNum = parseFloat(amount);
  const amtValid = amount === '' || (amtNum > 0);

  const generate = useCallback(async () => {
    if (!connected) return;
    const amt = amount !== '' && amtNum > 0 ? amtNum : undefined;
    setBusy(true);
    setErr('');
    try {
      const [q, u] = await Promise.all([
        receiveQR(amt),
        receiveURI(amt).catch(() => ''),
      ]);
      if (!mounted.current) return;
      setQr(q || '');
      setUri(u || '');
    } catch (e) {
      if (mounted.current) setErr(e && e.message ? e.message : 'Could not generate QR code.');
    } finally {
      if (mounted.current) setBusy(false);
    }
  }, [connected, amount, amtNum, receiveQR, receiveURI]);

  // Regenerate QR/URI when connection, address or amount changes (debounced).
  useEffect(() => {
    if (!connected) return;
    if (!amtValid) return; // don't fire on an invalid amount
    if (debounceTimer.current) clearTimeout(debounceTimer.current);
    debounceTimer.current = setTimeout(() => { generate(); }, 300);
    return () => { if (debounceTimer.current) clearTimeout(debounceTimer.current); };
  }, [connected, address, amount, amtValid, generate]);

  const copy = (text, label) => {
    if (!text) return;
    const done = () => {
      setCopied(label);
      if (copyTimer.current) clearTimeout(copyTimer.current);
      copyTimer.current = setTimeout(() => { if (mounted.current) setCopied(''); }, 1800);
    };
    try {
      navigator.clipboard.writeText(text).then(done).catch(() => setCopied('Copy failed'));
    } catch (e) {
      setCopied('Copy failed');
    }
  };

  if (!connected) {
    return (
      <div className="card" style={{ textAlign: 'center' }}>
        <p style={{ color: 'var(--muted)', marginBottom: 'var(--sp-4)' }}>
          Connect a wallet to receive KAS.
        </p>
        <button className="btn btn-accent" onClick={connect}>Connect wallet</button>
      </div>
    );
  }

  return (
    <div className="card" style={{ textAlign: 'center' }}>
      <div className="balance-label" style={{ marginBottom: 'var(--sp-4)' }}>Receive KAS</div>

      {busy && !qr ? (
        <div className="skeleton" style={{ width: 200, height: 200, margin: '0 auto', borderRadius: 16 }} />
      ) : qr ? (
        <img
          src={qr}
          alt="Kaspa address QR code"
          width={200}
          height={200}
          style={{ borderRadius: 16, background: '#fff', padding: 8, display: 'block', margin: '0 auto', opacity: busy ? 0.6 : 1, transition: 'opacity 0.2s var(--ease)' }}
        />
      ) : !err ? (
        <div style={{ color: 'var(--muted)', padding: 'var(--sp-5)' }}>QR unavailable</div>
      ) : null}

      {err && (
        <div style={{ color: 'var(--danger)', fontSize: 'var(--fs-sm)', marginTop: 'var(--sp-3)' }}>
          {err}
          <div style={{ marginTop: 'var(--sp-3)' }}>
            <button className="btn" onClick={generate}>Retry</button>
          </div>
        </div>
      )}

      {/* Full address (monospace, wrap-anywhere) */}
      <div
        style={{
          marginTop: 'var(--sp-5)',
          wordBreak: 'break-all',
          overflowWrap: 'anywhere',
          fontSize: 'var(--fs-xs)',
          color: 'var(--text)',
          fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
          background: 'rgba(255,255,255,0.03)',
          border: '1px solid var(--border)',
          borderRadius: 'var(--radius-sm)',
          padding: 'var(--sp-3)',
          lineHeight: 1.5,
        }}
      >
        {address}
      </div>

      {/* Truncated label */}
      <div style={{ marginTop: 'var(--sp-2)', color: 'var(--muted)', fontSize: 'var(--fs-sm)', fontFamily: 'ui-monospace, monospace' }} title={address}>
        {shortAddr(address)}
      </div>

      {/* Optional amount */}
      <div style={{ marginTop: 'var(--sp-4)', textAlign: 'left' }}>
        <label htmlFor="recv-amount" className="field-label" style={{ color: 'var(--muted)', fontSize: 'var(--fs-sm)', display: 'block', marginBottom: 6 }}>
          Request amount (optional)
        </label>
        <input
          id="recv-amount"
          className="input"
          type="number"
          min="0"
          step="any"
          inputMode="decimal"
          placeholder="Amount in KAS"
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
        />
        {!amtValid && (
          <div style={{ color: 'var(--danger)', fontSize: 'var(--fs-xs)', marginTop: 4 }}>
            Enter an amount greater than 0.
          </div>
        )}
      </div>

      {/* kaspa: URI line */}
      {uri && (
        <div
          style={{
            marginTop: 'var(--sp-4)',
            wordBreak: 'break-all',
            overflowWrap: 'anywhere',
            fontSize: 'var(--fs-xs)',
            color: 'var(--accent)',
            fontFamily: 'ui-monospace, monospace',
          }}
          title={uri}
        >
          {uri}
        </div>
      )}

      <div style={{ display: 'flex', gap: 'var(--sp-2)', marginTop: 'var(--sp-4)', flexWrap: 'wrap', justifyContent: 'center' }}>
        <button className="btn btn-accent" onClick={() => copy(address, 'Address')}>
          {copied === 'Address' ? 'Copied!' : 'Copy address'}
        </button>
        {uri && (
          <button className="btn" onClick={() => copy(uri, 'URI')}>
            {copied === 'URI' ? 'Copied!' : 'Copy URI'}
          </button>
        )}
      </div>

      {copied === 'Copy failed' && (
        <div style={{ color: 'var(--danger)', fontSize: 'var(--fs-sm)', marginTop: 'var(--sp-3)' }}>
          Copy failed — select the address manually.
        </div>
      )}

      <p style={{ color: 'var(--muted)', fontSize: 'var(--fs-xs)', marginTop: 'var(--sp-5)', lineHeight: 1.5 }}>
        Share this address or QR to receive KAS. Balance updates automatically when funds arrive.
      </p>
    </div>
  );
}
