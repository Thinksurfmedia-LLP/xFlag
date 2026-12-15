'use client';

import { useCallback, useEffect, useState } from 'react';
import { formatPrice } from '@/lib/store/catalogUtils';
import { callStoreApi, formatDateTime, jsonInit, type Message } from './CurationTab';
import { refundLinesFrom, type PaymentsData, type RefundLine } from './refundLines';

type PaymentsBody = { success: true; data: PaymentsData };
type RetryBody = { success: true; data: { retried: number } };

const ATTENTION_TITLE = 'Payments needing attention';
const REFUNDS_TITLE = 'Refunds needed';

export default function PaymentsTab() {
  const [data, setData] = useState<PaymentsData | null>(null);
  const [setup, setSetup] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<Message | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  const load = useCallback(async () => {
    const result = await callStoreApi<PaymentsBody>('/api/admin/store/payments');
    if (result.ok) {
      setData(result.body.data);
      setSetup(null);
      setError(null);
      return;
    }
    if (result.status === 503) setSetup(result.error);
    else setError(result.error);
  }, []);

  useEffect(() => {
    let ignore = false;
    callStoreApi<PaymentsBody>('/api/admin/store/payments').then(result => {
      if (ignore) return;
      if (result.ok) {
        setData(result.body.data);
        setSetup(null);
        setError(null);
        return;
      }
      if (result.status === 503) setSetup(result.error);
      else setError(result.error);
    });
    return () => {
      ignore = true;
    };
  }, []);

  async function handleRetry() {
    setBusy('retry');
    setMessage(null);
    const result = await callStoreApi<RetryBody>('/api/admin/store/payments', jsonInit('POST', { action: 'retry' }));
    setBusy(null);
    if (result.ok) {
      setMessage({ type: 'success', text: `Retried ${result.body.data.retried} payment(s).` });
      await load();
      return;
    }
    setMessage({ type: 'error', text: result.error });
  }

  async function handleMarkRefunded(line: RefundLine) {
    const prompt = line.resolveOnly
      ? `Resolve note for order ${line.number} (for example, why PayPal denied the capture). Leave blank if none.`
      : `Refund note for order ${line.number} (for example, the PayPal refund id). Leave blank if none.`;
    const note = window.prompt(prompt, '');
    if (note === null) return;
    setBusy(line.key);
    setMessage(null);
    const result = await callStoreApi<{ success: true }>(
      '/api/admin/store/payments',
      jsonInit('POST', {
        action: 'mark_refunded',
        paymentId: line.paymentId ?? undefined,
        flagmagOrderId: line.flagmagOrderId,
        note: note.trim(),
      }),
    );
    setBusy(null);
    if (result.ok) {
      setMessage({ type: 'success', text: `Order ${line.number} ${line.resolveOnly ? 'marked resolved' : 'marked refunded'}.` });
      await load();
      return;
    }
    setMessage({ type: 'error', text: result.status === 404 ? `No payment found for order ${line.number}.` : result.error });
  }

  const attention = data?.attention ?? [];
  const refundLines = data ? refundLinesFrom(data) : [];

  return (
    <div>
      {setup && (
        <div className="cms-alert cms-alert-info" role="status">
          <span className="cms-alert-icon" aria-hidden="true">ℹ</span>
          {setup}
        </div>
      )}
      {error && (
        <div className="cms-alert cms-alert-error" role="alert">
          <span className="cms-alert-icon" aria-hidden="true">⚠</span>
          {error}
        </div>
      )}
      {data?.refundsError && (
        <div className="cms-alert cms-alert-error" role="alert">
          <span className="cms-alert-icon" aria-hidden="true">⚠</span>
          FlagMag refunds could not be loaded: {data.refundsError}
        </div>
      )}
      {data?.refundsNotice && (
        <div className="cms-alert cms-alert-info" role="status">
          <span className="cms-alert-icon" aria-hidden="true">ℹ</span>
          {data.refundsNotice}
        </div>
      )}
      {message && (
        <div className={`cms-alert cms-alert-${message.type}`} role={message.type === 'error' ? 'alert' : 'status'}>
          <span className="cms-alert-icon" aria-hidden="true">{message.type === 'success' ? '✓' : '⚠'}</span>
          {message.text}
        </div>
      )}

      <section className="cms-panel" aria-labelledby="store-attention-title">
        <div className="cms-panel-header">
          <h2 id="store-attention-title" className="cms-section-title">{ATTENTION_TITLE}</h2>
          <button
            type="button"
            className="cms-btn cms-btn-primary"
            disabled={busy !== null || attention.length === 0}
            onClick={handleRetry}
          >
            {busy === 'retry' ? 'Retrying…' : 'Retry now'}
          </button>
        </div>
        <div className="cms-panel-body">
          {data === null && !setup && !error && <div className="cms-page-loading">Loading…</div>}
          {data && attention.length === 0 && <div className="cms-empty-note">No payments need attention.</div>}
          {attention.length > 0 && (
            <div className="store-admin-table-wrap">
              <table className="store-admin-table">
                <thead>
                  <tr>
                    <th scope="col">Order</th>
                    <th scope="col">Customer</th>
                    <th scope="col">Amount</th>
                    <th scope="col">Status</th>
                    <th scope="col">Attempts</th>
                    <th scope="col">Last error</th>
                    <th scope="col">Updated</th>
                  </tr>
                </thead>
                <tbody>
                  {attention.map(payment => (
                    <tr key={payment.id}>
                      <td>{payment.number || payment.flagmagOrderId}</td>
                      <td>{payment.customerEmail}</td>
                      <td>{formatPrice(payment.amount)}</td>
                      <td><span className="store-admin-badge is-warn">{payment.status}</span></td>
                      <td>{payment.confirmAttempts}</td>
                      <td>{payment.lastConfirmError || payment.lastConfirmCode || '—'}</td>
                      <td>{formatDateTime(payment.updatedAt)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </section>

      <section className="cms-panel" aria-labelledby="store-refunds-title">
        <div className="cms-panel-header">
          <h2 id="store-refunds-title" className="cms-section-title">{REFUNDS_TITLE}</h2>
        </div>
        <div className="cms-panel-body">
          <p className="store-admin-muted">
            Refunds are issued from the PayPal account that took the payment. Mark each one refunded here after you have refunded it.
          </p>
          {data && refundLines.length === 0 && <div className="cms-empty-note">No refunds are waiting.</div>}
          {refundLines.length > 0 && (
            <div className="store-admin-table-wrap">
              <table className="store-admin-table">
                <thead>
                  <tr>
                    <th scope="col">Order</th>
                    <th scope="col">Buyer email</th>
                    <th scope="col">PayPal capture</th>
                    <th scope="col">Amount</th>
                    <th scope="col">Reason</th>
                    <th scope="col">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {refundLines.map(line => (
                    <tr key={line.key}>
                      <td>{line.number || line.flagmagOrderId}</td>
                      <td>{line.customerEmail}</td>
                      <td><code>{line.captureId || '—'}</code></td>
                      <td>{formatPrice(line.amount)}</td>
                      <td>{line.reason}</td>
                      <td>
                        <button
                          type="button"
                          className="cms-btn cms-btn-outline"
                          disabled={busy !== null}
                          onClick={() => handleMarkRefunded(line)}
                        >
                          {busy === line.key ? 'Saving…' : line.resolveOnly ? 'Mark resolved' : 'Mark refunded'}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
