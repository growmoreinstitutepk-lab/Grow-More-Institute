import { formatCurrency, formatDate } from '@/lib/utils';

export function FeeReceipt({
  academyName,
  logoUrl,
  campusName,
  address,
  phone,
  receiptNo,
  date,
  studentName,
  fatherName,
  rollNo,
  admissionNo,
  classNameLabel,
  feeMonth,
  monthlyFee,
  previousDues,
  discountAmount,
  description,
  paymentMethod,
  transactionRef,
  amount,
  remainingBalance,
  collectedBy,
  currencySymbol,
  footerNote,
}: {
  academyName: string;
  logoUrl?: string;
  campusName: string;
  address: string;
  phone: string;
  receiptNo: string;
  date: string;
  studentName: string;
  fatherName?: string;
  rollNo?: number | string;
  admissionNo: string;
  classNameLabel: string;
  feeMonth?: string;
  monthlyFee?: number;
  previousDues?: number;
  discountAmount?: number;
  description: string;
  paymentMethod: string;
  transactionRef?: string;
  amount: number;
  remainingBalance: number;
  collectedBy: string;
  currencySymbol: string;
  footerNote: string;
}) {
  return (
    <div className="rounded-2xl border border-[#E2E8F0] bg-white p-6 text-[#17233B] print-full-width">
      <div className="flex items-start justify-between gap-4 border-b border-[#E2E8F0] pb-4">
        <div className="flex items-center gap-3">
          {logoUrl && (
            <img
              src={logoUrl}
              alt={academyName}
              referrerPolicy="no-referrer"
              className="h-11 w-11 rounded-xl border border-[#E2E8F0] object-cover"
            />
          )}
          <div>
            <h3 className="font-display text-lg font-bold text-[#0B1736]">{academyName}</h3>
            <p className="text-xs font-medium text-[#2563EB]">{campusName}</p>
            <p className="mt-0.5 text-xs text-[#64748B]">
              {address} · {phone}
            </p>
          </div>
        </div>
        <div className="text-right">
          <p className="text-xs uppercase tracking-wider text-[#64748B]">Official Fee Receipt</p>
          <p className="font-mono text-sm font-semibold text-[#0B1736]">{receiptNo}</p>
          <p className="text-xs text-[#64748B]">{formatDate(date)}</p>
        </div>
      </div>

      <div className="mt-4 grid grid-cols-2 gap-3 text-sm">
        <div>
          <span className="text-xs text-[#64748B]">Student Name</span>
          <p className="font-semibold">{studentName}</p>
        </div>
        <div>
          <span className="text-xs text-[#64748B]">Father Name</span>
          <p className="font-medium">{fatherName ?? '—'}</p>
        </div>
        <div>
          <span className="text-xs text-[#64748B]">Class / Roll No</span>
          <p className="font-medium tabular-nums">
            {classNameLabel} {rollNo ? `· Roll #${rollNo}` : ''} ({admissionNo})
          </p>
        </div>
        <div>
          <span className="text-xs text-[#64748B]">Fee Month</span>
          <p className="font-medium tabular-nums">{feeMonth ?? date.slice(0, 7)}</p>
        </div>
        <div>
          <span className="text-xs text-[#64748B]">Payment Description</span>
          <p className="font-medium">{description}</p>
        </div>
        <div>
          <span className="text-xs text-[#64748B]">Payment Method</span>
          <p className="font-medium">
            {paymentMethod}
            {transactionRef ? (
              <span className="ml-1.5 font-mono text-xs text-[#2563EB]">({transactionRef})</span>
            ) : null}
          </p>
        </div>
      </div>

      <div className="mt-5 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4 space-y-2">
        {typeof monthlyFee === 'number' && (
          <div className="flex items-center justify-between text-xs text-[#64748B]">
            <span>Monthly Fee</span>
            <span className="font-mono tabular-nums text-[#17233B]">
              {formatCurrency(monthlyFee, currencySymbol)}
            </span>
          </div>
        )}
        {typeof previousDues === 'number' && previousDues > 0 && (
          <div className="flex items-center justify-between text-xs text-[#64748B]">
            <span>Previous Dues</span>
            <span className="font-mono tabular-nums text-[#DC2626]">
              {formatCurrency(previousDues, currencySymbol)}
            </span>
          </div>
        )}
        {typeof discountAmount === 'number' && discountAmount > 0 && (
          <div className="flex items-center justify-between text-xs text-[#64748B]">
            <span>Discount / Waiver</span>
            <span className="font-mono tabular-nums text-[#16A34A]">
              -{formatCurrency(discountAmount, currencySymbol)}
            </span>
          </div>
        )}
        <div className="flex items-center justify-between border-t border-[#E2E8F0] pt-2 text-sm">
          <span className="font-semibold text-[#17233B]">Paid Amount</span>
          <span className="font-mono text-lg font-bold text-[#16A34A] tabular-nums">
            {formatCurrency(amount, currencySymbol)}
          </span>
        </div>
        <div className="flex items-center justify-between border-t border-[#E2E8F0] pt-2 text-xs">
          <span className="text-[#64748B]">Remaining Balance</span>
          <span className="font-mono font-semibold text-[#17233B] tabular-nums">
            {formatCurrency(remainingBalance, currencySymbol)}
          </span>
        </div>
      </div>

      <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-dashed border-[#CBD5E1] pt-3 text-xs text-[#64748B]">
        <span>Received by: {collectedBy}</span>
        <span>{footerNote}</span>
      </div>
    </div>
  );
}
