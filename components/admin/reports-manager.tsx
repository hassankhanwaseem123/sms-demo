'use client';

import * as React from 'react';
import { Download } from 'lucide-react';
import type { ColumnDef } from '@tanstack/react-table';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { DataTable } from '@/components/data-table';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { downloadTablePdf } from '@/lib/pdf';
import { formatCurrency, formatDate } from '@/lib/utils';

export interface FeeReportRow {
  month: string;
  billed: number;
  collected: number;
  outstanding: number;
}

export interface AttendanceReportRow {
  className: string;
  present: number;
  absent: number;
  late: number;
  leave: number;
  percentage: number;
}

export interface ExamReportRow {
  exam: string;
  students: number;
  average: number;
  highest: number;
  passRate: number;
}

export interface PayrollReportRow {
  month: string;
  gross: number;
  paid: number;
  pending: number;
}

export interface StrengthReportRow {
  className: string;
  sections: number;
  students: number;
}

export interface DefaulterRow {
  studentName: string;
  admissionNo: string;
  className: string;
  vouchers: number;
  outstanding: number;
}

export function ReportsManager({
  schoolName,
  currency,
  feeRows,
  attendanceRows,
  examRows,
  payrollRows,
  strengthRows,
  defaulterRows,
}: {
  schoolName: string;
  currency: string;
  feeRows: FeeReportRow[];
  attendanceRows: AttendanceReportRow[];
  examRows: ExamReportRow[];
  payrollRows: PayrollReportRow[];
  strengthRows: StrengthReportRow[];
  defaulterRows: DefaulterRow[];
}) {
  return (
    <Tabs defaultValue="fees">
      <TabsList className="flex-wrap">
        <TabsTrigger value="fees">Fee collection</TabsTrigger>
        <TabsTrigger value="attendance">Attendance</TabsTrigger>
        <TabsTrigger value="exams">Exam performance</TabsTrigger>
        <TabsTrigger value="payroll">Payroll</TabsTrigger>
        <TabsTrigger value="strength">Class strength</TabsTrigger>
        <TabsTrigger value="defaulters">Defaulters</TabsTrigger>
      </TabsList>

      <TabsContent value="fees" className="mt-4">
        <ReportTable
          title="Monthly fee collection"
          description="Billed versus collected amounts for the last six months."
          exportTitle="Fee collection report"
          schoolName={schoolName}
          filename="fee-collection"
          rows={feeRows}
          columns={[
            { header: 'Month', accessor: (r) => r.month },
            { header: 'Billed', accessor: (r) => formatCurrency(r.billed, currency) },
            { header: 'Collected', accessor: (r) => formatCurrency(r.collected, currency) },
            { header: 'Outstanding', accessor: (r) => formatCurrency(r.outstanding, currency) },
          ]}
        />
      </TabsContent>

      <TabsContent value="attendance" className="mt-4">
        <ReportTable
          title="Attendance by class"
          description="Current month attendance percentages per class."
          exportTitle="Attendance report"
          schoolName={schoolName}
          filename="attendance-report"
          rows={attendanceRows}
          columns={[
            { header: 'Class', accessor: (r) => r.className },
            { header: 'Present', accessor: (r) => String(r.present) },
            { header: 'Absent', accessor: (r) => String(r.absent) },
            { header: 'Late', accessor: (r) => String(r.late) },
            { header: 'Leave', accessor: (r) => String(r.leave) },
            { header: 'Attendance %', accessor: (r) => `${r.percentage}%` },
          ]}
        />
      </TabsContent>

      <TabsContent value="exams" className="mt-4">
        <ReportTable
          title="Exam performance"
          description="Average scores and pass rates per exam."
          exportTitle="Exam performance report"
          schoolName={schoolName}
          filename="exam-performance"
          rows={examRows}
          columns={[
            { header: 'Exam', accessor: (r) => r.exam },
            { header: 'Students', accessor: (r) => String(r.students) },
            { header: 'Average %', accessor: (r) => `${r.average}%` },
            { header: 'Highest %', accessor: (r) => `${r.highest}%` },
            { header: 'Pass rate', accessor: (r) => `${r.passRate}%` },
          ]}
        />
      </TabsContent>

      <TabsContent value="payroll" className="mt-4">
        <ReportTable
          title="Payroll summary"
          description="Monthly salary cost and payment status."
          exportTitle="Payroll report"
          schoolName={schoolName}
          filename="payroll-report"
          rows={payrollRows}
          columns={[
            { header: 'Month', accessor: (r) => r.month },
            { header: 'Gross', accessor: (r) => formatCurrency(r.gross, currency) },
            { header: 'Paid', accessor: (r) => formatCurrency(r.paid, currency) },
            { header: 'Pending', accessor: (r) => formatCurrency(r.pending, currency) },
          ]}
        />
      </TabsContent>

      <TabsContent value="strength" className="mt-4">
        <ReportTable
          title="Class strength"
          description="Number of sections and active students per class."
          exportTitle="Class strength report"
          schoolName={schoolName}
          filename="class-strength"
          rows={strengthRows}
          columns={[
            { header: 'Class', accessor: (r) => r.className },
            { header: 'Sections', accessor: (r) => String(r.sections) },
            { header: 'Students', accessor: (r) => String(r.students) },
          ]}
        />
      </TabsContent>

      <TabsContent value="defaulters" className="mt-4">
        <ReportTable
          title="Fee defaulters"
          description="Students with unpaid or partially paid vouchers."
          exportTitle="Fee defaulters report"
          schoolName={schoolName}
          filename="fee-defaulters"
          rows={defaulterRows}
          columns={[
            { header: 'Student', accessor: (r) => r.studentName },
            { header: 'Admission no.', accessor: (r) => r.admissionNo },
            { header: 'Class', accessor: (r) => r.className },
            { header: 'Vouchers', accessor: (r) => String(r.vouchers) },
            { header: 'Outstanding', accessor: (r) => formatCurrency(r.outstanding, currency) },
          ]}
        />
      </TabsContent>
    </Tabs>
  );
}

function ReportTable<T>({
  title,
  description,
  rows,
  columns,
  exportTitle,
  schoolName,
  filename,
}: {
  title: string;
  description: string;
  rows: T[];
  columns: { header: string; accessor: (row: T) => string }[];
  exportTitle: string;
  schoolName: string;
  filename: string;
}) {
  const tableColumns = React.useMemo<ColumnDef<T, any>[]>(
    () =>
      columns.map((column, index) => ({
        id: `col-${index}`,
        header: column.header,
        accessorFn: (row: T) => column.accessor(row),
        cell: ({ getValue }) => <span>{String(getValue() ?? '')}</span>,
      })),
    [columns]
  );

  const exportPdf = () => {
    downloadTablePdf({
      title: exportTitle,
      subtitle: `${rows.length} row(s)`,
      schoolName,
      columns: columns.map((c) => c.header),
      rows: rows.map((row) => columns.map((c) => c.accessor(row))),
      filename,
      orientation: columns.length > 4 ? 'landscape' : 'portrait',
    });
  };

  return (
    <Card>
      <CardHeader className="flex flex-row items-start justify-between gap-3 space-y-0">
        <div>
          <CardTitle>{title}</CardTitle>
          <CardDescription>{description}</CardDescription>
        </div>
        <Button size="sm" variant="outline" onClick={exportPdf} disabled={!rows.length}>
          <Download className="h-4 w-4" /> PDF
        </Button>
      </CardHeader>
      <CardContent>
        <DataTable
          columns={tableColumns}
          data={rows}
          searchPlaceholder="Search report…"
          exportName={filename}
          pageSize={12}
          emptyDescription="No data available for this report yet."
        />
      </CardContent>
    </Card>
  );
}
