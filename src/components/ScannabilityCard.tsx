import React from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Info,
  ScanLine,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import type { ScannabilityReport } from '../types/qr';
import type { VerificationResult } from '../lib/scanner';

interface ScannabilityCardProps {
  report: ScannabilityReport;
  verification?: VerificationResult | null;
  verifying?: boolean;
  onVerify?: () => void;
}

const STATUS_META = {
  excellent: { label: 'Excellent', badge: 'badge-mint', color: 'var(--mint-600)' },
  good: { label: 'Good', badge: 'badge-mint', color: 'var(--mint-600)' },
  caution: { label: 'Caution', badge: 'badge-amber', color: 'var(--amber-600)' },
  risk: { label: 'Scan Risk', badge: 'badge-danger', color: 'var(--danger-600)' },
};

export const ScannabilityCard: React.FC<ScannabilityCardProps> = ({
  report,
  verification,
  verifying,
  onVerify,
}) => {
  const meta = STATUS_META[report.status];

  return (
    <div className="card" style={{ padding: 14, display: 'flex', flexDirection: 'column', gap: 11 }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          {report.status === 'risk' || report.status === 'caution' ? (
            <ShieldAlert size={17} color={meta.color} />
          ) : (
            <ShieldCheck size={17} color={meta.color} />
          )}
          <span style={{ fontWeight: 700, fontSize: 13 }}>Scannability</span>
          <span className={`badge ${meta.badge}`}>{meta.label}</span>
        </div>
        <span style={{ fontWeight: 800, fontSize: 14, color: meta.color }}>{report.score}/100</span>
      </div>

      <div className="progress-track" aria-label={`Scannability score ${report.score} out of 100`}>
        <div
          className="progress-fill"
          style={{
            width: `${report.score}%`,
            background:
              report.status === 'risk'
                ? 'var(--danger-500)'
                : report.status === 'caution'
                  ? 'var(--amber-500)'
                  : 'linear-gradient(90deg, var(--violet-500), var(--mint-500))',
          }}
        />
      </div>

      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 12, color: 'var(--charcoal-500)' }}>
        <span>Contrast ratio: <strong style={{ color: 'var(--charcoal-900)' }}>{report.contrastRatio}:1</strong></span>
        {onVerify && (
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={onVerify}
            disabled={verifying}
          >
            <ScanLine size={13} />
            {verifying ? 'Scanning…' : 'Verify Scan'}
          </button>
        )}
      </div>

      {verification && (
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 8,
            padding: '8px 10px',
            borderRadius: 'var(--radius-xs)',
            fontSize: 12,
            background: verification.matches ? 'var(--mint-50)' : 'var(--danger-100)',
            color: verification.matches ? 'var(--mint-700)' : 'var(--danger-600)',
            border: `1px solid ${verification.matches ? 'rgba(34,197,158,0.28)' : 'rgba(220,74,74,0.25)'}`,
          }}
        >
          {verification.matches ? <CheckCircle2 size={15} /> : <AlertTriangle size={15} />}
          <span style={{ fontWeight: 600 }}>
            {verification.matches
              ? 'Local decoder verified exact payload match.'
              : verification.error || 'Could not verify generated QR code.'}
          </span>
        </div>
      )}

      {report.issues.length > 0 && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          {report.issues.map((issue) => {
            const bg =
              issue.level === 'error'
                ? 'var(--danger-100)'
                : issue.level === 'warning'
                  ? 'var(--amber-100)'
                  : 'var(--violet-50)';
            const fg =
              issue.level === 'error'
                ? 'var(--danger-600)'
                : issue.level === 'warning'
                  ? 'var(--amber-600)'
                  : 'var(--violet-700)';
            return (
              <div
                key={issue.code}
                style={{
                  display: 'flex',
                  gap: 8,
                  alignItems: 'flex-start',
                  padding: '7px 10px',
                  borderRadius: 'var(--radius-xs)',
                  background: bg,
                  color: fg,
                  fontSize: 11.5,
                }}
              >
                {issue.level === 'info' ? (
                  <Info size={14} style={{ flexShrink: 0, marginTop: 1 }} />
                ) : (
                  <AlertTriangle size={14} style={{ flexShrink: 0, marginTop: 1 }} />
                )}
                <div>
                  <div style={{ fontWeight: 700 }}>{issue.title}</div>
                  <div style={{ opacity: 0.9 }}>{issue.detail}</div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
