import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import type { Student, FeeLedgerEntry, ExamMark } from '@/types/erp';
import { calculateStudentLedgerSummary } from './accounting';
import { formatCurrency, formatDate } from './utils';

export function exportToCsv(
  filename: string,
  headers: string[],
  rows: (string | number | boolean | undefined | null)[][]
) {
  const escape = (val: string | number | boolean | undefined | null) => {
    const str = String(val ?? '');
    if (str.includes(',') || str.includes('"') || str.includes('\n')) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };
  const csvContent =
    '\uFEFF' +
    [headers.map(escape).join(','), ...rows.map((r) => r.map(escape).join(','))].join('\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename.endsWith('.csv') ? filename : `${filename}.csv`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function generateStudentProfilePdf(params: {
  student: Student;
  className: string;
  sectionName: string;
  campusName: string;
  groupName: string;
  ledgerEntries: FeeLedgerEntry[];
  marks: ExamMark[];
  subjectMap: Record<string, string>;
  academyName: string;
  currencySymbol: string;
}) {
  const {
    student,
    className,
    sectionName,
    campusName,
    groupName,
    ledgerEntries,
    marks,
    subjectMap,
    academyName,
    currencySymbol,
  } = params;

  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const summary = calculateStudentLedgerSummary(ledgerEntries, student.advanceBalance);

  // Header bar
  doc.setFillColor(11, 23, 54);
  doc.rect(0, 0, 210, 32, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(16);
  doc.text(academyName, 14, 14);
  doc.setFontSize(10);
  doc.text('OFFICIAL STUDENT ACADEMIC & FINANCIAL PROFILE', 14, 22);
  doc.text(`Adm No: ${student.admissionNo}`, 160, 14);
  doc.text(`Roll No: ${student.rollNo}`, 160, 22);

  doc.setTextColor(23, 35, 59);
  doc.setFontSize(13);
  doc.text(`${student.firstName} ${student.lastName}`, 14, 44);
  doc.setFontSize(9.5);
  doc.setTextColor(100, 116, 139);
  doc.text(
    `${className} (${sectionName}) · ${groupName} · ${campusName}`,
    14,
    50
  );

  autoTable(doc, {
    startY: 56,
    head: [['Student Details', 'Value', 'Guardian Details', 'Value']],
    body: [
      ['Date of Birth', formatDate(student.dateOfBirth), 'Father / Guardian', student.guardian.fatherName],
      ['Gender / Blood', `${student.gender} / ${student.bloodGroup}`, 'Contact Phone', student.guardian.guardianPhone],
      ['Admission Date', formatDate(student.admissionDate), 'Emergency Contact', `${student.guardian.emergencyContactName} (${student.guardian.emergencyContactPhone})`],
      ['Status', student.status.toUpperCase(), 'Residential Address', student.guardian.address],
    ],
    theme: 'grid',
    headStyles: { fillColor: [20, 43, 85], fontSize: 8.5 },
    bodyStyles: { fontSize: 8.5 },
  });

  const afterInfoY = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 8;

  autoTable(doc, {
    startY: afterInfoY,
    head: [['Fee Summary Metric', 'Amount']],
    body: [
      ['Total Billed Fees', formatCurrency(summary.totalBilledFees, currencySymbol)],
      ['Previous Outstanding Dues', formatCurrency(summary.previousOutstanding, currencySymbol)],
      ['Discounts & Waivers', formatCurrency(summary.discountsTotal + summary.waiversTotal, currencySymbol)],
      ['Net Cash Collected', formatCurrency(summary.netCashCollected, currencySymbol)],
      ['Remaining Receivable Balance', formatCurrency(summary.remainingBalance, currencySymbol)],
    ],
    theme: 'striped',
    headStyles: { fillColor: [37, 99, 235], fontSize: 8.5 },
    bodyStyles: { fontSize: 8.5 },
  });

  const afterFeeY = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 8;

  if (marks.length > 0) {
    autoTable(doc, {
      startY: afterFeeY,
      head: [['Subject', 'Obtained', 'Max Marks', 'Passing', 'Status']],
      body: marks.map((m) => [
        subjectMap[m.subjectId] ?? m.subjectId,
        m.isAbsent ? 'ABS' : String(m.obtainedMarks),
        String(m.maxMarks),
        String(m.passingMarks),
        m.isAbsent ? 'Absent' : m.obtainedMarks >= m.passingMarks ? 'Pass' : 'Fail',
      ]),
      theme: 'grid',
      headStyles: { fillColor: [11, 23, 54], fontSize: 8.5 },
      bodyStyles: { fontSize: 8.5 },
    });
  }

  doc.save(`${student.admissionNo}_${student.firstName}_${student.lastName}_Profile.pdf`);
}

export function generateStudentIdCardPdf(params: {
  student: Student;
  className: string;
  sectionName: string;
  campusName: string;
  academyName: string;
  validity: string;
}) {
  const { student, className, sectionName, campusName, academyName, validity } = params;
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: [86, 54] });

  doc.setFillColor(11, 23, 54);
  doc.rect(0, 0, 86, 15, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(8.5);
  doc.text(academyName.toUpperCase(), 5, 7);
  doc.setFontSize(6.5);
  doc.setTextColor(6, 182, 212);
  doc.text('STUDENT IDENTITY CARD', 5, 11.5);

  doc.setFillColor(244, 247, 252);
  doc.rect(5, 18, 18, 22, 'F');
  doc.setTextColor(100, 116, 139);
  doc.setFontSize(6);
  doc.text('PHOTO', 10, 30);

  doc.setTextColor(23, 35, 59);
  doc.setFontSize(9.5);
  doc.text(`${student.firstName} ${student.lastName}`, 27, 22);
  doc.setFontSize(7);
  doc.setTextColor(100, 116, 139);
  doc.text(`Adm No: ${student.admissionNo}  |  Roll: ${student.rollNo}`, 27, 27);
  doc.text(`Class: ${className} (${sectionName})`, 27, 31.5);
  doc.text(`Campus: ${campusName}`, 27, 36);
  doc.text(`Emergency: ${student.guardian.emergencyContactPhone}`, 27, 40.5);

  doc.setFillColor(226, 232, 240);
  doc.rect(0, 45, 86, 9, 'F');
  doc.setTextColor(23, 35, 59);
  doc.setFontSize(6.5);
  doc.text(`Valid Until: ${validity}  ·  Blood Group: ${student.bloodGroup}`, 5, 50.5);

  doc.save(`${student.admissionNo}_ID_Card.pdf`);
}

export function generateFeeReceiptPdf(params: {
  academyName: string;
  campusName: string;
  studentName: string;
  fatherName?: string;
  rollNo?: number | string;
  admissionNo: string;
  className: string;
  feeMonth?: string;
  receiptNo: string;
  date: string;
  amount: number;
  method: string;
  transactionRef?: string;
  monthlyFee?: number;
  previousDues?: number;
  discountAmount?: number;
  description: string;
  remainingBalance: number;
  collectedBy: string;
  currencySymbol: string;
  footerNote: string;
}) {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a5' });

  doc.setFillColor(11, 23, 54);
  doc.rect(0, 0, 148, 24, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(13);
  doc.text(params.academyName, 10, 11);
  doc.setFontSize(8.5);
  doc.text(`${params.campusName} · Official Payment Receipt`, 10, 18);

  doc.setTextColor(23, 35, 59);
  doc.setFontSize(10);
  doc.text(`Receipt #: ${params.receiptNo}`, 10, 34);
  doc.text(`Date: ${formatDate(params.date)}`, 98, 34);

  const rows: string[][] = [
    ['Student Name', params.studentName],
    ['Father Name', params.fatherName ?? '—'],
    ['Class / Roll No', `${params.className}${params.rollNo ? ` · Roll #${params.rollNo}` : ''} (${params.admissionNo})`],
    ['Fee Month', params.feeMonth ?? params.date.slice(0, 7)],
    ['Description', params.description],
    ['Payment Method', params.transactionRef ? `${params.method} (Ref: ${params.transactionRef})` : params.method],
  ];

  if (typeof params.monthlyFee === 'number') {
    rows.push(['Monthly Fee', formatCurrency(params.monthlyFee, params.currencySymbol)]);
  }
  if (typeof params.previousDues === 'number' && params.previousDues > 0) {
    rows.push(['Previous Dues', formatCurrency(params.previousDues, params.currencySymbol)]);
  }
  if (typeof params.discountAmount === 'number' && params.discountAmount > 0) {
    rows.push(['Discount / Waiver', `-${formatCurrency(params.discountAmount, params.currencySymbol)}`]);
  }
  rows.push(['Amount Received', formatCurrency(params.amount, params.currencySymbol)]);
  rows.push(['Remaining Balance', formatCurrency(params.remainingBalance, params.currencySymbol)]);
  rows.push(['Received By', params.collectedBy]);

  autoTable(doc, {
    startY: 40,
    head: [['Field', 'Details']],
    body: rows,
    theme: 'grid',
    headStyles: { fillColor: [20, 43, 85], fontSize: 8.5 },
    bodyStyles: { fontSize: 9 },
  });

  const finalY = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 10;
  doc.setFontSize(8);
  doc.setTextColor(100, 116, 139);
  doc.text(params.footerNote, 10, finalY);

  doc.save(`${params.receiptNo}_Receipt.pdf`);
}

export function generateTableReportPdf(params: {
  title: string;
  subtitle: string;
  academyName: string;
  headers: string[];
  rows: (string | number)[][];
  filename: string;
}) {
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
  doc.setFillColor(11, 23, 54);
  doc.rect(0, 0, 297, 22, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(13);
  doc.text(`${params.academyName} — ${params.title}`, 12, 10);
  doc.setFontSize(8.5);
  doc.text(params.subtitle, 12, 17);

  autoTable(doc, {
    startY: 28,
    head: [params.headers],
    body: params.rows.map((r) => r.map((c) => String(c))),
    theme: 'striped',
    headStyles: { fillColor: [20, 43, 85], fontSize: 8 },
    bodyStyles: { fontSize: 8 },
  });

  doc.save(params.filename.endsWith('.pdf') ? params.filename : `${params.filename}.pdf`);
}
