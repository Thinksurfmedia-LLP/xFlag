'use client';

import { useEffect, useState } from 'react';
import { formatPrice } from '@/lib/store/catalogUtils';
import type { LedgerRow, LedgerTotals, ListMeta, SettlementStatus } from '@/lib/store/types';
import { callStoreApi, formatDateTime, Pager } from './CurationTab';

type LedgerBody = { success: true; data: LedgerRow[]; meta: ListMeta; totals: LedgerTotals };
type StatusFilter = 'all' | 'unsettled' | 'settled' | 'void' | 'refunds';

const STATUS_OPTIONS: { value: StatusFilter; label: string }[] = [
  { value: 'all', label: 'All orders' },
  { value: 'unsettled', label: 'Unsettled' },
  { value: 'settled', label: 'Settled' },
  { value: 'void', label: 'Void' },
  { value: 'refunds', label: 'Cancelled with a PayPal capture' },
];

const SETTLEMENT_LABELS: Record<SettlementStatus, string> = {
  none: 'None',
  unsettled: 'Unsettled',
  settled: 'Settled',
  void: 'Void',
};

type TotalCardProps = { label: string; count: number; amount?: number };

function TotalCard({ label, count, amount }: TotalCardProps) {
  return (
    <div className="cms-panel store-admin-total">
      <div className="cms-panel-body">
        <div className="store-admin-muted">{label}</div>
        <div className="store-admin-total-value">{amount === undefined ? count : formatPrice(amount)}</div>
        {amount !== undefined && <div className="store-admin-muted">{count} orders</div>}
      </div>
    </div>
  );
}

function TotalsCards({ totals }: { totals: LedgerTotals }) {
  return (
    <div className="store-admin-totals" aria-label="Settlement totals">
      <TotalCard label="Unsettled" count={totals.unsettled.count} amount={totals.unsettled.amount} />
      <TotalCard label="Settled" count={totals.settled.count} amount={totals.settled.amount} />
      <TotalCard label="Void" count={totals.void.count} amount={totals.void.amount} />
      <TotalCard label="Cancelled after settlement" count={totals.cancelledAfterSettlement} />
      <TotalCard label="Refunds to check" count={totals.refunds} />
    </div>
  );
}

export default function SettlementTab() {
  const [status, setStatus] = useState<StatusFilter>('all');
  const [page, setPage] = useState(1);
  const [rows, setRows] = useState<LedgerRow[]>([]);
  const [meta, setMeta] = useState<ListMeta | null>(null);
  const [totals, setTotals] = useState<LedgerTotals | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [setup, setSetup] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let ignore = false;
    const params = new URLSearchParams({ status, page: String(page) });
    callStoreApi<LedgerBody>(`/api/admin/store/settlement?${params.toString()}`).then(result => {
      if (ignore) return;
      setLoaded(true);
      if (result.ok) {
        setRows(result.body.data);
        setMeta(result.body.meta);
        setTotals(result.body.totals);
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
  }, [status, page]);

  function handleStatusChange(next: StatusFilter) {
    setStatus(next);
    setPage(1);
  }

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

      {totals && <TotalsCards totals={totals} />}

      <p className="store-admin-muted">
        Settlement is recorded in FlagMag. This view is read-only.
      </p>

      <div className="store-admin-filters">
        <label>
          Status
          <select
            className="cms-input"
            value={status}
            onChange={event => handleStatusChange(event.target.value as StatusFilter)}
          >
            {STATUS_OPTIONS.map(option => (
              <option key={option.value} value={option.value}>{option.label}</option>
            ))}
          </select>
        </label>
      </div>

      <div className="store-admin-table-wrap">
        <table className="store-admin-table">
          <thead>
            <tr>
              <th scope="col">Order</th>
              <th scope="col">Paid</th>
              <th scope="col">Customer</th>
              <th scope="col">Total</th>
              <th scope="col">Amount owed</th>
              <th scope="col">Commission</th>
              <th scope="col">Settlement</th>
              <th scope="col">Reference</th>
              <th scope="col">Notes</th>
            </tr>
          </thead>
          <tbody>
            {rows.map(row => (
              <tr key={row.orderId}>
                <td>{row.number}</td>
                <td>{formatDateTime(row.paidAt)}</td>
                <td>
                  <div className="store-admin-stack">
                    <span>{row.customerName || '—'}</span>
                    <span className="store-admin-muted">{row.customerEmail}</span>
                  </div>
                </td>
                <td>{formatPrice(row.total)}</td>
                <td>{formatPrice(row.amountOwed)}</td>
                <td>{row.commissionPercent}%</td>
                <td>{SETTLEMENT_LABELS[row.settlementStatus] ?? row.settlementStatus}</td>
                <td>{row.reference || '—'}</td>
                <td>
                  {row.cancelledAfterSettlement ? (
                    <span className="store-admin-badge is-warn">Cancelled after settlement</span>
                  ) : (
                    <span className="store-admin-muted">{row.orderStatus}</span>
                  )}
                </td>
              </tr>
            ))}
            {loaded && rows.length === 0 && !error && !setup && (
              <tr>
                <td colSpan={9}>
                  <div className="cms-empty-note">No orders match this filter.</div>
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {meta && meta.pageCount > 1 && (
        <Pager page={meta.page} pageCount={meta.pageCount} onPage={setPage} />
      )}
    </div>
  );
}
